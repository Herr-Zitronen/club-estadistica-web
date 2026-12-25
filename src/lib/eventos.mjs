// Reglas de eventos. Sin Node ni DOM: se usan al construir y otra vez en el navegador,
// para que un evento pasado no siga como próximo si nadie vuelve a publicar.
// `ahora` siempre llega como parámetro.

// Ecuador continental no cambia de hora. Con una resta fija no dependemos de la zona del equipo.
const DESFASE_MS = 5 * 3_600_000;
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

/** Día de Ecuador (AAAA-MM-DD) en un instante dado. */
export const diaEcuador = (instante) => new Date(instante.getTime() - DESFASE_MS).toISOString().slice(0, 10);

/** Instante exacto de una fecha y hora de Ecuador. */
export function instanteEcuador(fecha, hora = '00:00') {
  if (!esFechaValida(fecha) || !esHoraValida(hora)) throw new RangeError(`Fecha u hora no válida: ${fecha} ${hora}`);
  return new Date(`${fecha}T${hora}:00-05:00`);
}

/** «sábado, 5 de diciembre de 2026». La fecha es un día del calendario, no un instante: no se convierte de zona. */
export function formatearFecha(fecha) {
  if (!esFechaValida(fecha)) throw new RangeError(`Fecha no válida: ${fecha}`);
  const [a, m, d] = fecha.split('-').map(Number);
  return `${DIAS[new Date(`${fecha}T00:00:00Z`).getUTCDay()]}, ${d} de ${MESES[m - 1]} de ${a}`;
}

const siguienteDia = (fecha) => new Date(instanteEcuador(fecha).getTime() + 86_400_000);
const ultimoDia = (e) => (esFechaValida(e.fechaFin) ? e.fechaFin : e.fecha);

/**
 * Instante en que el evento pasa a realizado, o null si no tiene fecha válida.
 * Es la única regla: la usan el servidor (estadoEvento) y, ya calculada, el navegador (vigencia.mjs).
 * Sigue próximo durante todo su último día, aunque su hora ya haya pasado.
 */
export const finEvento = (evento) => (esFechaValida(evento.fecha) ? siguienteDia(ultimoDia(evento)) : null);

/** Instante en que deja de ofrecerse la inscripción: al acabar el día límite o, si no hay, el evento. */
export const cierreInscripcion = (evento) => (esFechaValida(evento.limiteInscripcion) ? siguienteDia(evento.limiteInscripcion) : finEvento(evento));

/**
 * 'cancelado' | 'por confirmar' | 'próximo' | 'realizado'.
 * Una fecha ausente o con marcador queda por confirmar; de las mal escritas se encarga contenido.mjs.
 */
export function estadoEvento(evento, ahora) {
  if (evento.cancelado === true) return 'cancelado';
  const fin = finEvento(evento);
  if (!fin) return 'por confirmar';
  return ahora >= fin ? 'realizado' : 'próximo';
}

const mayuscula = (t) => t[0].toUpperCase() + t.slice(1);

/** Texto del día o los días: «Sábado, 5 de diciembre de 2026» o «Del … al …». */
export function textoDias(evento) {
  if (!esFechaValida(evento.fecha)) return 'Fecha por confirmar';
  const fin = ultimoDia(evento);
  return fin === evento.fecha ? mayuscula(formatearFecha(fin)) : `Del ${formatearFecha(evento.fecha)} al ${formatearFecha(fin)}`;
}

/** Texto del horario, o null si no hay hora. En varios días, cada hora corresponde a su extremo. */
export function textoHoras(evento) {
  if (!esFechaValida(evento.fecha) || !esHoraValida(evento.hora)) return null;
  if (!esHoraValida(evento.horaFin)) return ultimoDia(evento) === evento.fecha ? evento.hora : `Empieza a las ${evento.hora}`;
  return ultimoDia(evento) === evento.fecha ? `De ${evento.hora} a ${evento.horaFin}` : `Empieza a las ${evento.hora} y termina a las ${evento.horaFin} del último día`;
}

// Sin hora va al final de su día; sin fecha, al final de todo.
const clave = (e) => `${esFechaValida(e.fecha) ? e.fecha : '9999-99-99'} ${esHoraValida(e.hora) ? e.hora : '99:99'}`;
const comparar = (a, b) => (clave(a) < clave(b) ? -1 : clave(a) > clave(b) ? 1 : 0);

/** Copia ordenada del más cercano al más lejano. */
export const ordenarEventos = (eventos) => [...eventos].sort(comparar);

/** Próximos del más cercano al más lejano, con los «por confirmar» al final; pasados del más reciente al más antiguo. */
export function separarEventos(eventos, ahora) {
  // Por fecha y no por estado: un evento cancelado también deja de ser próximo cuando pasa su día.
  const pasado = (e) => { const fin = finEvento(e); return fin !== null && ahora >= fin; };
  return {
    proximos: ordenarEventos(eventos.filter((e) => !pasado(e))),
    pasados: eventos.filter(pasado).sort((a, b) => comparar(b, a)),
  };
}

/** El próximo evento con fecha, o null. Uno «por confirmar» o cancelado nunca se destaca como el próximo. */
export function proximoEvento(eventos, ahora) {
  return ordenarEventos(eventos).find((e) => estadoEvento(e, ahora) === 'próximo') ?? null;
}
