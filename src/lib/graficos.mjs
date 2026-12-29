// Decide, con los datos, cómo se dibuja la figura de un proyecto y cuántas semanas marca una actividad.

// «Menos de 5», «De 5 a 10», «11-15», «Más de 15»: tramos ordenados de una misma medida.
const TRAMO = /^(menos de|más de|hasta|desde|de|entre)\s+\d|^[<>≤≥]\s*\d|^\d+([.,]\d+)?\s*(-|–|a)\s*\d/i;
// Lo que se mide, no se cuenta: no tiene sentido repartirlo en puntos.
const MEDIDA = /^(%|‰|ms|s|seg|segundos|min|minutos|h|horas|días|años|m|cm|km|g|kg|l|°c|puntos)$/i;
const PASOS = [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000];
const MAX_PUNTOS = 30;

/**
 * Histograma si las etiquetas son tramos; puntos si son conteos que se reparten sin redondear; si no, piruleta.
 * @param {{ unidad: string, datos: { etiqueta: string, valor: number }[] }} figura
 * @returns {{ tipo: 'histograma' | 'piruleta' } | { tipo: 'puntos', paso: number }}
 */
export function grafico({ unidad, datos }) {
  const n = datos.length;
  if (n >= 2 && n <= 5 && datos.every((d) => TRAMO.test(d.etiqueta.trim()))) return { tipo: 'histograma' };
  const maximo = Math.max(0, ...datos.map((d) => d.valor));
  if (n <= 5 && maximo > 0 && !MEDIDA.test(unidad.trim())) {
    const paso = PASOS.find((p) => maximo / p <= MAX_PUNTOS && datos.every((d) => Number.isInteger(d.valor / p)));
    if (paso) return { tipo: 'puntos', paso };
  }
  return { tipo: 'piruleta' };
}

export const SEMANAS = 16;
const RITMOS = [
  [/^(cada semana|semanal(mente)?|una vez (a la|por) semana)$/, 1],
  [/^(cada (dos semanas|15 días|quince días)|quincenal(mente)?)$/, 2],
  [/^(cada mes|mensual(mente)?|una vez al mes)$/, 4],
  [/^(cada semestre|semestral(mente)?|una vez (al|por) semestre)$/, SEMANAS],
];

/**
 * Qué semanas de un semestre quedan marcadas. Solo para frecuencias que se entienden sin suponer nada.
 * @param {string | undefined} frecuencia
 * @returns {boolean[] | null}
 */
export function semanas(frecuencia) {
  const texto = (frecuencia ?? '').trim().replace(/\.$/, '').toLowerCase();
  const cada = RITMOS.find(([patron]) => patron.test(texto))?.[1];
  return cada ? Array.from({ length: SEMANAS }, (_, i) => (i + 1) % cada === 0) : null;
}
