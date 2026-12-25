// Archivo .ics de un evento (RFC 5545), para «Añadir al calendario».
import { esFechaValida, esHoraValida, instanteEcuador } from './eventos.mjs';
import { real } from './contenido.mjs';

// El identificador no lleva el dominio de la web: cuando cambie al de la institución, volver a
// importar el evento debe actualizarlo, no duplicarlo.
const SUFIJO_UID = 'eventos.club-estadistica';
const HORA_MS = 3_600_000;
const DIA_MS = 24 * HORA_MS;

/** Escapa un texto. La barra va primero; si no, escaparía las que añaden los otros reemplazos. */
export const escaparTexto = (t) => t.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r\n|\r|\n/g, '\\n');

/** Parte una línea en tramos de 75 octetos como máximo, sin cortar ningún carácter. */
export function plegar(linea) {
  const tramos = [];
  let tramo = '';
  let octetos = 0;
  for (const caracter of linea) {
    const n = Buffer.byteLength(caracter);
    if (octetos + n > 75) {
      tramos.push(tramo);
      tramo = ' '; // el espacio inicial marca la continuación y también cuenta
      octetos = 1;
    }
    tramo += caracter;
    octetos += n;
  }
  return [...tramos, tramo].join('\r\n');
}

const instanteIcs = (d) => d.toISOString().replace(/[-:]|\.\d{3}/g, '');
const diaIcs = (fecha) => fecha.replaceAll('-', '');
const diaSiguiente = (fecha) => new Date(Date.parse(`${fecha}T00:00:00Z`) + DIA_MS).toISOString().slice(0, 10);

function periodo(e) {
  const ultimo = esFechaValida(e.fechaFin) ? e.fechaFin : e.fecha;
  // Sin hora ocupa el día entero. DTEND no se incluye en el evento: por eso es el día siguiente.
  if (!esHoraValida(e.hora)) return { lineas: [`DTSTART;VALUE=DATE:${diaIcs(e.fecha)}`, `DTEND;VALUE=DATE:${diaIcs(diaSiguiente(ultimo))}`], estimado: false };
  const estimado = !esHoraValida(e.horaFin);
  // Sin hora de fin se reserva una hora: sin DTEND duraría cero y muchos calendarios apenas lo muestran.
  const fin = estimado ? new Date(instanteEcuador(ultimo, e.hora).getTime() + HORA_MS) : instanteEcuador(ultimo, e.horaFin);
  return { lineas: [`DTSTART:${instanteIcs(instanteEcuador(e.fecha, e.hora))}`, `DTEND:${instanteIcs(fin)}`], estimado };
}

/** `url` es la página del evento y `sello`, el instante de construcción (DTSTAMP). */
export function calendarioEvento(evento, { url, sello }) {
  if (!esFechaValida(evento.fecha)) throw new RangeError(`El evento «${evento.id}» no tiene una fecha válida.`);
  const { lineas, estimado } = periodo(evento);
  const descripcion = [real(evento.resumen), estimado && 'La hora de fin es aproximada.', url].filter(Boolean).join('\n');
  const lugar = real(evento.lugar) ?? (evento.modalidad === 'en línea' ? 'En línea' : undefined);
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Club de Estadistica//Web//ES',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${evento.id}@${SUFIJO_UID}`,
    `DTSTAMP:${instanteIcs(sello)}`,
    ...lineas,
    `SUMMARY:${escaparTexto(evento.titulo)}`,
    `DESCRIPTION:${escaparTexto(descripcion)}`,
    ...(lugar ? [`LOCATION:${escaparTexto(lugar)}`] : []),
    `URL:${url}`,
    `STATUS:${evento.cancelado === true ? 'CANCELLED' : 'CONFIRMED'}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ].map(plegar).join('\r\n') + '\r\n';
}
