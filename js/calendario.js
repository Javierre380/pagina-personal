/**
 * calendario.js
 * Gestiona exámenes y entregas guardados en localStorage.
 * Los datos viven solo en este navegador: no se envían a ningún servidor ni a GitHub.
 */

const CLAVE_STORAGE = "calendario-v1";
const VERSION_COPIA = 1;
const DIA_MS = 24 * 60 * 60 * 1000;
const TIPOS_VALIDOS = ["examen", "entrega"];
const REGEX_FECHA = /^\d{4}-\d{2}-\d{2}$/;

const el = {
  form: document.getElementById("form-evento"),
  asignatura: document.getElementById("asignatura"),
  tipo: document.getElementById("tipo"),
  fecha: document.getElementById("fecha"),
  nota: document.getElementById("nota"),
  btnGuardar: document.getElementById("btn-guardar"),
  btnCancelar: document.getElementById("btn-cancelar"),
  estado: document.getElementById("estado-calendario"),
  lista: document.getElementById("lista-eventos"),
  sinEventos: document.getElementById("sin-eventos"),
  plantilla: document.getElementById("plantilla-evento"),
  btnExportar: document.getElementById("btn-exportar"),
  btnImportar: document.getElementById("btn-importar"),
  inputImportar: document.getElementById("input-importar"),
};

const formatoFecha = new Intl.DateTimeFormat("es-ES", {
  weekday: "short",
  day: "numeric",
  month: "short",
  year: "numeric",
});

// Estas variables se declaran antes de cargar los datos, porque cargarEventos() usa mostrarEstado().
let temporizadorEstado = null;
let eventos = cargarEventos();
let idEnEdicion = null;

/* ---------- Fechas ---------- */

/** Convierte "AAAA-MM-DD" en una fecha local. Devuelve null si el texto no es una fecha real. */
function parsearFecha(texto) {
  if (typeof texto !== "string" || !REGEX_FECHA.test(texto)) return null;
  const [anio, mes, dia] = texto.split("-").map(Number);
  const fecha = new Date(anio, mes - 1, dia);
  return fecha.getMonth() === mes - 1 ? fecha : null;
}

function hoyLocal() {
  const hoy = new Date();
  return new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate());
}

function fechaHoyTexto() {
  const hoy = hoyLocal();
  const mes = String(hoy.getMonth() + 1).padStart(2, "0");
  const dia = String(hoy.getDate()).padStart(2, "0");
  return `${hoy.getFullYear()}-${mes}-${dia}`;
}

function diasHasta(textoFecha) {
  return Math.round((parsearFecha(textoFecha) - hoyLocal()) / DIA_MS);
}

/** Devuelve la clase de estado que usa el CSS según los días que faltan. */
function estadoDeFecha(dias) {
  if (dias < 0) return "pasado";
  if (dias <= 6) return "urgente";
  if (dias <= 13) return "proximo";
  return "";
}

function textoRelativo(dias) {
  if (dias < 0) return "ya pasó";
  if (dias === 0) return "hoy";
  if (dias === 1) return "mañana";
  return `en ${dias} días`;
}

/* ---------- Validación ---------- */

function esDatosValidos(datos) {
  return (
    typeof datos.asignatura === "string" &&
    datos.asignatura.trim() !== "" &&
    TIPOS_VALIDOS.includes(datos.tipo) &&
    parsearFecha(datos.fecha) !== null &&
    (datos.nota === undefined || typeof datos.nota === "string")
  );
}

function esEventoValido(evento) {
  return (
    evento !== null &&
    typeof evento === "object" &&
    typeof evento.id === "string" &&
    esDatosValidos(evento)
  );
}

/* ---------- Almacenamiento ---------- */

function cargarEventos() {
  try {
    const guardado = localStorage.getItem(CLAVE_STORAGE);
    if (!guardado) return [];
    const datos = JSON.parse(guardado);
    return Array.isArray(datos) ? datos.filter(esEventoValido) : [];
  } catch (error) {
    console.error("No se pudieron leer los eventos guardados:", error);
    return [];
  }
}

function guardarEventos() {
  try {
    localStorage.setItem(CLAVE_STORAGE, JSON.stringify(eventos));
    return true;
  } catch (error) {
    console.error("No se pudieron guardar los eventos:", error);
    mostrarEstado("No se han podido guardar los cambios en este navegador.");
    return false;
  }
}

function generarId() {
  if (crypto?.randomUUID) return crypto.randomUUID();
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

/* ---------- Mensajes ---------- */

function mostrarEstado(texto) {
  clearTimeout(temporizadorEstado);
  el.estado.textContent = texto;
  if (texto) {
    temporizadorEstado = setTimeout(() => {
      el.estado.textContent = "";
    }, 4000);
  }
}

/* ---------- Pintar la lista ---------- */

function crearElemento(evento) {
  const nodo = el.plantilla.content.firstElementChild.cloneNode(true);
  const dias = diasHasta(evento.fecha);
  const estado = estadoDeFecha(dias);

  nodo.dataset.id = evento.id;
  if (estado) nodo.classList.add(estado);

  nodo.querySelector(".evento-asignatura").textContent = evento.asignatura;

  const tipo = nodo.querySelector(".evento-tipo");
  tipo.textContent = evento.tipo === "entrega" ? "Entrega" : "Examen";
  tipo.classList.toggle("entrega", evento.tipo === "entrega");

  const fecha = nodo.querySelector(".evento-fecha");
  fecha.dateTime = evento.fecha;
  fecha.textContent = `${formatoFecha.format(parsearFecha(evento.fecha))} · ${textoRelativo(dias)}`;

  const nota = nodo.querySelector(".evento-nota");
  nota.textContent = evento.nota ?? "";
  nota.hidden = !evento.nota;

  return nodo;
}

function renderizar() {
  const ordenados = [...eventos].sort((a, b) => a.fecha.localeCompare(b.fecha));
  el.lista.replaceChildren(...ordenados.map(crearElemento));
  el.sinEventos.hidden = ordenados.length > 0;
}

/* ---------- Formulario: añadir, editar, borrar ---------- */

function salirDeEdicion() {
  idEnEdicion = null;
  el.form.reset();
  el.btnGuardar.textContent = "Añadir";
  el.btnCancelar.hidden = true;
}

function iniciarEdicion(id) {
  const evento = eventos.find((e) => e.id === id);
  if (!evento) return;

  idEnEdicion = id;
  el.asignatura.value = evento.asignatura;
  el.tipo.value = evento.tipo;
  el.fecha.value = evento.fecha;
  el.nota.value = evento.nota ?? "";
  el.btnGuardar.textContent = "Guardar cambios";
  el.btnCancelar.hidden = false;
  el.form.scrollIntoView({ behavior: "smooth", block: "center" });
  el.asignatura.focus();
}

function gestionarEnvio(evento) {
  evento.preventDefault();
  if (!el.form.reportValidity()) return;

  const datos = {
    asignatura: el.asignatura.value.trim(),
    tipo: el.tipo.value,
    fecha: el.fecha.value,
    nota: el.nota.value.trim(),
  };

  if (!esDatosValidos(datos)) {
    mostrarEstado("Revisa los datos del formulario.");
    return;
  }

  if (idEnEdicion) {
    eventos = eventos.map((e) => (e.id === idEnEdicion ? { id: e.id, ...datos } : e));
    mostrarEstado("Cambios guardados.");
  } else {
    eventos.push({ id: generarId(), ...datos });
    mostrarEstado("Evento añadido.");
  }

  if (guardarEventos()) {
    salirDeEdicion();
  }
  renderizar();
}

function borrarEvento(id) {
  const evento = eventos.find((e) => e.id === id);
  if (!evento) return;
  if (!confirm(`¿Borrar "${evento.asignatura}"?`)) return;

  eventos = eventos.filter((e) => e.id !== id);
  if (idEnEdicion === id) salirDeEdicion();
  if (guardarEventos()) mostrarEstado("Evento borrado.");
  renderizar();
}

/* ---------- Exportar e importar ---------- */

function exportarCopia() {
  const copia = {
    version: VERSION_COPIA,
    exportado: new Date().toISOString(),
    eventos,
  };

  const blob = new Blob([JSON.stringify(copia, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);

  const enlace = document.createElement("a");
  enlace.href = url;
  enlace.download = `copia-calendario-${fechaHoyTexto()}.exportado.json`;
  document.body.append(enlace);
  enlace.click();
  enlace.remove();

  setTimeout(() => URL.revokeObjectURL(url), 1000);
  mostrarEstado("Copia descargada.");
}

async function importarCopia(evento) {
  const archivo = evento.target.files[0];
  el.inputImportar.value = "";
  if (!archivo) return;

  let copia;
  try {
    copia = JSON.parse(await archivo.text());
  } catch {
    mostrarEstado("El archivo no es un JSON válido.");
    return;
  }

  const lista = Array.isArray(copia?.eventos) ? copia.eventos : null;
  if (!lista) {
    mostrarEstado("El archivo no contiene un calendario válido.");
    return;
  }

  const validos = lista.filter(esEventoValido);
  if (validos.length === 0) {
    mostrarEstado("No hay eventos válidos en el archivo.");
    return;
  }

  const mensaje = `Se reemplazarán los ${eventos.length} eventos actuales por ${validos.length} del archivo. ¿Continuar?`;
  if (!confirm(mensaje)) return;

  const descartados = lista.length - validos.length;
  eventos = validos;
  salirDeEdicion();

  if (guardarEventos()) {
    mostrarEstado(
      descartados
        ? `Importados ${validos.length} eventos. ${descartados} no eran válidos.`
        : `Importados ${validos.length} eventos.`
    );
  }
  renderizar();
}

/* ---------- Eventos ---------- */

el.form.addEventListener("submit", gestionarEnvio);

el.btnCancelar.addEventListener("click", () => {
  salirDeEdicion();
  mostrarEstado("");
});

// Delegación: un solo listener para todos los botones de la lista
el.lista.addEventListener("click", (evento) => {
  const boton = evento.target.closest("button");
  const id = evento.target.closest(".evento")?.dataset.id;
  if (!boton || !id) return;

  if (boton.classList.contains("boton-editar")) iniciarEdicion(id);
  if (boton.classList.contains("boton-borrar")) borrarEvento(id);
});

el.btnExportar.addEventListener("click", exportarCopia);
el.btnImportar.addEventListener("click", () => el.inputImportar.click());
el.inputImportar.addEventListener("change", importarCopia);

renderizar();