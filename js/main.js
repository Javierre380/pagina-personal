/**
 * main.js
 * Carga data/noticias.json y pinta las noticias en el diario.
 * Las noticias las genera el script de Python, así que aquí solo se leen.
 */

const RUTA_NOTICIAS = "data/noticias.json";
const MAX_NOTICIAS = 12;

const el = {
  lista: document.getElementById("lista-noticias"),
  estado: document.getElementById("estado-noticias"),
  plantilla: document.getElementById("plantilla-noticia"),
  actualizacion: document.getElementById("fecha-actualizacion"),
};

const formatoFecha = new Intl.DateTimeFormat("es-ES", {
  day: "numeric",
  month: "short",
  year: "numeric",
});

const formatoActualizacion = new Intl.DateTimeFormat("es-ES", {
  dateStyle: "medium",
  timeStyle: "short",
});

/** Solo aceptamos enlaces http o https para evitar URLs peligrosas. */
function esUrlSegura(url) {
  try {
    const { protocol } = new URL(url);
    return protocol === "https:" || protocol === "http:";
  } catch {
    return false;
  }
}

function esFechaValida(texto) {
  return typeof texto === "string" && !Number.isNaN(Date.parse(texto));
}

function esNoticiaValida(noticia) {
  return (
    noticia !== null &&
    typeof noticia === "object" &&
    typeof noticia.titulo === "string" &&
    typeof noticia.enlace === "string" &&
    typeof noticia.fuente === "string" &&
    typeof noticia.resumen === "string" &&
    esFechaValida(noticia.fecha)
  );
}

/** Clona la plantilla y rellena los datos. Usamos textContent, nunca innerHTML. */
function crearTarjeta(noticia) {
  const nodo = el.plantilla.content.firstElementChild.cloneNode(true);
  const enlace = nodo.querySelector(".noticia-enlace");
  const fecha = nodo.querySelector(".noticia-fecha");

  enlace.textContent = noticia.titulo;
  if (esUrlSegura(noticia.enlace)) {
    enlace.href = noticia.enlace;
  } else {
    enlace.removeAttribute("href");
  }

  nodo.querySelector(".noticia-fuente").textContent = noticia.fuente;
  fecha.dateTime = noticia.fecha;
  fecha.textContent = formatoFecha.format(new Date(noticia.fecha));
  nodo.querySelector(".noticia-resumen").textContent = noticia.resumen;

  return nodo;
}

function mostrarActualizacion(fechaIso) {
  if (!esFechaValida(fechaIso)) return;
  el.actualizacion.dateTime = fechaIso;
  el.actualizacion.textContent = formatoActualizacion.format(new Date(fechaIso));
}

async function cargarNoticias() {
  try {
    const respuesta = await fetch(RUTA_NOTICIAS, { cache: "no-cache" });
    if (!respuesta.ok) {
      throw new Error(`Respuesta HTTP ${respuesta.status}`);
    }

    const datos = await respuesta.json();
    const noticias = (Array.isArray(datos.noticias) ? datos.noticias : [])
      .filter(esNoticiaValida)
      .sort((a, b) => Date.parse(b.fecha) - Date.parse(a.fecha))
      .slice(0, MAX_NOTICIAS);

    el.lista.replaceChildren(...noticias.map(crearTarjeta));
    el.estado.textContent = noticias.length ? "" : "Todavía no hay noticias.";
    mostrarActualizacion(datos.actualizado);
  } catch (error) {
    console.error("No se pudieron cargar las noticias:", error);
    el.estado.textContent = "No se han podido cargar las noticias. Inténtalo más tarde.";
  }
}

cargarNoticias();