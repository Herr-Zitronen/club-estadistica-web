// Fechas y horas del club, siempre de Ecuador. Sin Node ni DOM. `ahora` siempre llega como parámetro.

// Ecuador continental no cambia de hora. Con un desfase fijo no dependemos de la zona del equipo.
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];

/** AAAA-MM-DD que existe en el calendario. */
export function esFechaValida(texto) {
  if (typeof texto !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(texto)) return false;
  // Date convierte 2026-02-30 en marzo sin avisar; por eso se compara la vuelta.
  const d = new Date(`${texto}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === texto;
}

/** HH:MM en formato de 24 horas. */
export const esHoraValida = (texto) => typeof texto === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(texto);

/** Instante exacto de una fecha y hora de Ecuador. */
export function instanteEcuador(fecha, hora = '00:00') {
  if (!esFechaValida(fecha) || !esHoraValida(hora)) throw new RangeError(`Fecha u hora no válida: ${fecha} ${hora}`);
  return new Date(`${fecha}T${hora}:00-05:00`);
}

/**
 * Instante en que ese día termina en Ecuador, o null si no hay una fecha válida. Lo que ocurre un día
 * sigue vigente hasta entonces, aunque su hora ya haya pasado.
 */
export const finDelDia = (fecha) => (esFechaValida(fecha) ? new Date(instanteEcuador(fecha).getTime() + 86_400_000) : null);

/** «sábado, 5 de diciembre de 2026». La fecha es un día del calendario, no un instante: no se convierte de zona. */
export function formatearFecha(fecha) {
  if (!esFechaValida(fecha)) throw new RangeError(`Fecha no válida: ${fecha}`);
  const [a, m, d] = fecha.split('-').map(Number);
  return `${DIAS[new Date(`${fecha}T00:00:00Z`).getUTCDay()]}, ${d} de ${MESES[m - 1]} de ${a}`;
}
