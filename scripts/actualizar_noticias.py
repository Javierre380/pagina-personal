"""
actualizar_noticias.py
Lee varios feeds RSS o Atom, une las noticias y escribe data/noticias.json.
Usa solo la biblioteca estándar de Python, así que no hace falta instalar nada.
"""

import html
import json
import os
import re
import sys
import urllib.error
import urllib.request
import xml.etree.ElementTree as ET
from datetime import datetime, timezone
from email.utils import parsedate_to_datetime
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
SALIDA = RAIZ / "data" / "noticias.json"

# Añade o quita feeds aquí. Comprueba que la URL devuelve XML válido en el navegador.
FEEDS = [
    {"fuente": "BBC Mundo", "url": "https://feeds.bbci.co.uk/mundo/rss.xml"},
]

MAX_NOTICIAS = 30
MAX_RESUMEN = 300
TIMEOUT = 15
USER_AGENT = "pagina-personal-noticias/1.0"

ATOM = "{http://www.w3.org/2005/Atom}"
DC = "{http://purl.org/dc/elements/1.1/}"


def descargar(url):
    peticion = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
    with urllib.request.urlopen(peticion, timeout=TIMEOUT) as respuesta:
        return respuesta.read()


def limpiar_texto(texto):
    """Quita etiquetas HTML, decodifica entidades y recorta el resumen."""
    if not texto:
        return ""
    sin_etiquetas = re.sub(r"<[^>]+>", " ", texto)
    limpio = " ".join(html.unescape(sin_etiquetas).split())
    if len(limpio) > MAX_RESUMEN:
        limpio = limpio[:MAX_RESUMEN].rsplit(" ", 1)[0] + "…"
    return limpio


def normalizar_fecha(texto):
    """Devuelve la fecha en UTC, o None si no se puede interpretar."""
    if not texto:
        return None
    texto = texto.strip()
    try:
        fecha = parsedate_to_datetime(texto)  # Formato RSS: "Sun, 29 Nov 2026 10:00:00 GMT"
    except (TypeError, ValueError):
        try:
            fecha = datetime.fromisoformat(texto.replace("Z", "+00:00"))  # Formato Atom
        except ValueError:
            return None
    if fecha.tzinfo is None:
        fecha = fecha.replace(tzinfo=timezone.utc)
    return fecha.astimezone(timezone.utc)


def texto_de(elemento, *rutas):
    """Devuelve el texto del primer hijo que exista y tenga contenido."""
    for ruta in rutas:
        nodo = elemento.find(ruta)
        if nodo is not None and nodo.text and nodo.text.strip():
            return nodo.text.strip()
    return ""


def extraer_rss(item):
    return {
        "titulo": texto_de(item, "title"),
        "enlace": texto_de(item, "link"),
        "resumen": texto_de(item, "description"),
        "fecha": texto_de(item, "pubDate", DC + "date"),
    }


def extraer_atom(entrada):
    enlace_nodo = entrada.find(ATOM + "link[@rel='alternate']")
    if enlace_nodo is None:
        enlace_nodo = entrada.find(ATOM + "link")
    enlace = enlace_nodo.get("href", "") if enlace_nodo is not None else ""
    return {
        "titulo": texto_de(entrada, ATOM + "title"),
        "enlace": enlace,
        "resumen": texto_de(entrada, ATOM + "summary", ATOM + "content"),
        "fecha": texto_de(entrada, ATOM + "published", ATOM + "updated"),
    }


def construir_noticia(datos, fuente):
    """Valida una noticia. Descarta las que no tengan título, enlace http(s) o fecha válida."""
    titulo = limpiar_texto(datos["titulo"])
    enlace = datos["enlace"].strip()
    fecha = normalizar_fecha(datos["fecha"])

    if not titulo or not enlace.startswith(("http://", "https://")) or fecha is None:
        return None

    return {
        "titulo": titulo,
        "enlace": enlace,
        "fuente": fuente,
        "fecha": fecha.isoformat(timespec="seconds").replace("+00:00", "Z"),
        "resumen": limpiar_texto(datos["resumen"]),
    }


def recoger_feed(feed):
    """Descarga un feed. Si falla, avisa y devuelve lista vacía sin detener el resto."""
    try:
        raiz = ET.fromstring(descargar(feed["url"]))
        brutas = [extraer_rss(item) for item in raiz.iter("item")]
        brutas += [extraer_atom(entrada) for entrada in raiz.iter(ATOM + "entry")]
        noticias = [n for n in (construir_noticia(d, feed["fuente"]) for d in brutas) if n]
        print(f"OK {feed['fuente']}: {len(noticias)} noticias válidas")
        return noticias
    except (urllib.error.URLError, OSError, ET.ParseError, ValueError) as error:
        print(f"AVISO {feed['fuente']}: {error}", file=sys.stderr)
        return []


def cargar_actual():
    if not SALIDA.exists():
        return []
    try:
        return json.loads(SALIDA.read_text(encoding="utf-8")).get("noticias", [])
    except (json.JSONDecodeError, AttributeError):
        return []


def guardar(noticias):
    ahora = datetime.now(timezone.utc).isoformat(timespec="seconds").replace("+00:00", "Z")
    datos = {"actualizado": ahora, "noticias": noticias}

    SALIDA.parent.mkdir(parents=True, exist_ok=True)
    temporal = SALIDA.with_suffix(".tmp")
    temporal.write_text(json.dumps(datos, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    os.replace(temporal, SALIDA)  # Escritura atómica: nunca queda un JSON a medias


def main():
    todas = []
    for feed in FEEDS:
        todas.extend(recoger_feed(feed))

    if not todas:
        print("No se obtuvo ninguna noticia. No se modifica el archivo.", file=sys.stderr)
        return 1

    # Quita duplicados por enlace, ordena de más nueva a más antigua y recorta
    vistos = set()
    unicas = []
    for noticia in sorted(todas, key=lambda n: n["fecha"], reverse=True):
        if noticia["enlace"] not in vistos:
            vistos.add(noticia["enlace"])
            unicas.append(noticia)
    unicas = unicas[:MAX_NOTICIAS]

    # Si no hay cambios en las noticias, no reescribimos el archivo
    if unicas == cargar_actual():
        print("Sin cambios en las noticias.")
        return 0

    guardar(unicas)
    print(f"Guardadas {len(unicas)} noticias en {SALIDA.relative_to(RAIZ)}")
    return 0


if __name__ == "__main__":
    sys.exit(main())