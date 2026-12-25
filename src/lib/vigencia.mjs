// Lo que cambia con el paso del tiempo, sin volver a construir la web.
// Al construir se escribe en cada elemento desde cuándo (data-desde) y hasta cuándo (data-hasta) se ve,
// con instantes calculados por fechas.mjs. El navegador solo compara esos números con su reloj.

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
