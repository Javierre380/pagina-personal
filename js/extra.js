/**
 * extra.js
 * Bloc de notas que se guarda automáticamente en este navegador.
 */

const CLAVE_NOTAS = "notas-v1";

const area = document.getElementById("notas");
const estado = document.getElementById("estado-notas");
let temporizador = null;

function mostrarEstado(texto) {
  clearTimeout(temporizador);
  estado.textContent = texto;
  temporizador = setTimeout(() => {
    estado.textContent = "";
  }, 1500);
}

function cargarNotas() {
  try {
    area.value = localStorage.getItem(CLAVE_NOTAS) ?? "";
  } catch (error) {
    console.error("No se pudieron leer las notas:", error);
  }
}

area.addEventListener("input", () => {
  try {
    localStorage.setItem(CLAVE_NOTAS, area.value);
    mostrarEstado("Guardado");
  } catch (error) {
    console.error("No se pudieron guardar las notas:", error);
    mostrarEstado("No se ha podido guardar");
  }
});

cargarNotas();