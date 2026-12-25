// Lo que cambia con el paso del tiempo, sin volver a construir la web.
// Al construir se escribe en cada elemento desde cuándo (data-desde) y hasta cuándo (data-hasta) se ve,
// con instantes calculados por eventos.mjs. El navegador solo compara esos números con su reloj.
import { finEvento, ordenarEventos, separarEventos } from './eventos.mjs';

/**
 * Se inserta en línea y justo después de lo que afecta: así corre antes de que se pinte y no hay parpadeo.
 * Un módulo normal llegaría tarde, porque espera a que termine el documento.
 * astro.config.mjs calcula su huella para la política de seguridad.
 */
export const GUION_VIGENCIA = "(function(){var a=Date.now();document.querySelectorAll('[data-desde],[data-hasta]').forEach(function(e){var d=e.dataset;e.hidden=!(a>=(d.desde||0)&&a<(d.hasta||Infinity))})})()";

/**
 * Atributos de un elemento que se ve entre dos instantes. Sin límites no añade nada.
 * @param {{ desde?: Date | null, hasta?: Date | null }} limites
 * @param {Date} ahora
 */
export function vigencia({ desde, hasta }, ahora) {
  if (!desde && !hasta) return {};
  return {
    ...(desde && { 'data-desde': desde.getTime() }),
    ...(hasta && { 'data-hasta': hasta.getTime() }),
    hidden: !((!desde || ahora >= desde) && (!hasta || ahora < hasta)),
  };
}

const extremo = (elegir, fechas) => (fechas.length ? new Date(elegir(...fechas.map(Number))) : null);

/**
 * Página de eventos. Un evento con fecha aparece en ambas listas y solo se ve en una:
 * al terminar se oculta en `proximos` y se muestra en `realizados`, ya en su orden.
 * `proximos` se reparte entre `hojas` (el destacado, por turnos) y `filas` (el resto, hasta que les toque la hoja).
 */
export function agenda(eventos, ahora) {
  const { proximos } = separarEventos(eventos, ahora);
  const conFecha = eventos.filter(finEvento);
  const porConfirmar = proximos.some((e) => !finEvento(e));
  const hojas = turnos(eventos, ahora).lista;
  const filas = proximos.flatMap((evento) => {
    const turno = hojas.find((h) => h.evento === evento);
    // El primero ya empieza en la hoja: no necesita fila.
    if (turno && !turno.desde) return [];
    return [{ evento, hasta: turno ? turno.desde : finEvento(evento) }];
  });
  return {
    hojas,
    filas,
    // Cuándo se vacía la lista de filas: null si nunca.
    filasHasta: filas.some((f) => !f.hasta) ? null : extremo(Math.max, filas.map((f) => f.hasta)),
    proximos: proximos.map((evento) => ({ evento, hasta: finEvento(evento) })),
    realizados: ordenarEventos(conFecha).reverse().map((evento) => ({ evento, desde: finEvento(evento) })),
    // Cuándo se queda sin próximos: null si nunca (hay alguno por confirmar) y ahora mismo si ya no hay.
    sinProximosDesde: porConfirmar ? null : extremo(Math.max, proximos.map(finEvento)) ?? new Date(0),
    primerRealizado: extremo(Math.min, conFecha.map(finEvento)),
  };
}

/**
 * Los últimos `cuantos` eventos que se hicieron, el más reciente primero. Incluye los que aún no terminan,
 * ocultos: cada uno aparece al acabar y sale cuando ya terminaron otros `cuantos`, sin reconstruir la web.
 *
 * @template {{ cancelado?: boolean }} T
 * @param {T[]} eventos
 * @param {Date} ahora
 * @param {number} cuantos
 */
export function recientes(eventos, ahora, cuantos) {
  const hechos = eventos
    .flatMap((evento) => (finEvento(evento) && evento.cancelado !== true ? [{ evento, desde: finEvento(evento) }] : []))
    .sort((a, b) => a.desde - b.desde);
  const lista = hechos
    .map((e, i) => ({ ...e, hasta: hechos[i + cuantos]?.desde ?? null }))
    .filter((e) => !e.hasta || ahora < e.hasta)
    .reverse();
  // `primero`: desde cuándo hay algo que mostrar; null si nunca.
  return { lista, primero: hechos[0]?.desde ?? null };
}

/** Los candidatos a «próximo evento», cada uno con el turno en que se muestra. */
export function turnos(eventos, ahora) {
  let desde = null;
  const lista = [];
  for (const evento of separarEventos(eventos, ahora).proximos) {
    const hasta = finEvento(evento);
    // Uno que acaba antes que el anterior nunca llega a ser el primero.
    if (!hasta || evento.cancelado === true || (desde && hasta <= desde)) continue;
    lista.push({ evento, desde, hasta });
    desde = hasta;
  }
  return { lista, vacioDesde: desde ?? new Date(0) };
}
