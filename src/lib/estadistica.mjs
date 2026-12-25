// Cálculos del club: funciones puras, sin DOM ni Math.random.
// Todo lo aleatorio recibe un generador creado con crearAzar(semilla), y así se puede repetir.

const MODULO = 2147483647;

/** Generador con semilla (Lehmer). Cambiarlo altera las cifras publicadas. */
export function crearAzar(semilla) {
  // Con 0 o un múltiplo del módulo, la secuencia sería siempre cero.
  if (!Number.isSafeInteger(semilla) || semilla <= 0 || semilla >= MODULO) {
    throw new RangeError(`La semilla debe ser un entero entre 1 y ${MODULO - 1}.`);
  }
  let s = semilla;
  return () => (s = (s * 16807) % MODULO) / MODULO;
}

function exigirEntero(n, nombre, minimo = 0) {
  if (!Number.isSafeInteger(n) || n < minimo) throw new RangeError(`${nombre} debe ser un entero mayor o igual que ${minimo}.`);
}

/** Índices de 0 a n−1 en orden aleatorio (Fisher-Yates). */
export function barajar(n, azar) {
  exigirEntero(n, 'n');
  const a = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(azar() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Muestra de k elementos sin reemplazo. */
export function muestraSinReemplazo(lista, k, azar) {
  exigirEntero(k, 'k');
  if (k > lista.length) throw new RangeError(`No se pueden sacar ${k} elementos distintos de ${lista.length}.`);
  // Se baraja todo aunque k sea menor: así el generador avanza siempre lo mismo.
  return barajar(lista.length, azar).slice(0, k).map((i) => lista[i]);
}

// ---------- Normal ----------

export const densidadNormal = (z) => Math.exp((-z * z) / 2) / Math.sqrt(2 * Math.PI);

/** Los n cuantiles normales de probabilidad (i + 0,5)/n, integrando la densidad en pasos finos. */
export function cuantilesNormales(n) {
  exigirEntero(n, 'n');
  const q = [];
  const h = 1e-3;
  let acumulada = 0;
  for (let z = -6; q.length < n && z < 6; z += h) {
    acumulada += densidadNormal(z + h / 2) * h;
    while (q.length < n && acumulada >= (q.length + 0.5) / n) q.push(z + h);
  }
  if (q.length < n) throw new RangeError('n es demasiado grande para la precisión de este cálculo.');
  return q;
}

/** Curva [z, altura]. Con `escala` = n · ancho de columna queda a la altura de los puntos apilados. */
export function campana({ limite = 3.25, tramos = 78, escala = 1 } = {}) {
  exigirEntero(tramos, 'tramos', 1);
  return Array.from({ length: tramos + 1 }, (_, i) => {
    const z = -limite + (2 * limite * i) / tramos;
    return [z, escala * densidadNormal(z)];
  });
}

/** Columna y fila de cada valor al apilar puntos en columnas de un ancho dado. */
export function apilar(valores, ancho) {
  if (!(ancho > 0)) throw new RangeError('El ancho de columna debe ser mayor que 0.');
  const alturas = new Map();
  return valores.map((v) => {
    const columna = Math.floor(v / ancho);
    const fila = alturas.get(columna) ?? 0;
    alturas.set(columna, fila + 1);
    return { columna, fila };
  });
}

// ---------- Resúmenes ----------
// Sin datos suficientes devuelven null: la interfaz muestra un estado vacío, nunca NaN.

export function media(valores) {
  return valores.length ? valores.reduce((a, v) => a + v, 0) / valores.length : null;
}

/** Desviación estándar poblacional (÷ n). Con { muestral: true } divide entre n − 1. */
export function desviacion(valores, { muestral = false } = {}) {
  const divisor = valores.length - (muestral ? 1 : 0);
  if (divisor < 1) return null;
  const m = media(valores);
  return Math.sqrt(valores.reduce((a, v) => a + (v - m) ** 2, 0) / divisor);
}

// Se comparan los valores y no la suma de cuadrados: por redondeo, 0,1 repetido da una suma mayor que 0.
const varia = (valores) => valores.some((v) => v !== valores[0]);

function sumas(xs, ys) {
  if (xs.length !== ys.length) throw new RangeError('Las dos variables deben tener la misma cantidad de datos.');
  const mx = media(xs);
  const my = media(ys);
  let sxy = 0;
  let sxx = 0;
  let syy = 0;
  xs.forEach((x, i) => {
    sxy += (x - mx) * (ys[i] - my);
    sxx += (x - mx) ** 2;
    syy += (ys[i] - my) ** 2;
  });
  return { mx, my, sxy, sxx, syy };
}

/** Correlación de Pearson; null si alguna variable no varía. */
export function correlacion(xs, ys) {
  const { sxy, sxx, syy } = sumas(xs, ys);
  return varia(xs) && varia(ys) ? sxy / Math.sqrt(sxx * syy) : null;
}

/** Recta y = ordenada + pendiente · x por mínimos cuadrados; null si x no varía. */
export function minimosCuadrados(xs, ys) {
  const { mx, my, sxy, sxx } = sumas(xs, ys);
  if (!varia(xs)) return null;
  const pendiente = sxy / sxx;
  return { pendiente, ordenada: my - pendiente * mx };
}

// ---------- Los 120 puntos de la portada ----------

/**
 * Datos simulados y cifras que citan los textos. El orden de los barajados (ruido, celdas,
 * muestra) sobre un mismo generador es parte del contrato: alterarlo cambia la muestra de 22 de 30.
 */
export function modelo120() {
  const n = 120;
  const azar = crearAzar(11);
  const z = cuantilesNormales(n);
  const ruido = barajar(n, azar).map((k) => z[k]);
  const pila = apilar(z, 0.25);
  const puntos = z.map((x, i) => ({
    x,
    y: 0.75 * x + 0.66 * ruido[i],
    ...pila[i],
    dentro: Math.abs(x) < 1,
    celda: 0,
    enMuestra: false,
  }));
  barajar(n, azar).forEach((k, i) => { puntos[k].celda = i; });
  const muestra = muestraSinReemplazo(puntos, 30, azar);
  for (const p of muestra) p.enMuestra = true;
  const xs = puntos.map((p) => p.x);
  const ys = puntos.map((p) => p.y);
  const contar = (lista) => lista.filter((p) => p.dentro).length;
  return {
    puntos,
    r: correlacion(xs, ys),
    recta: minimosCuadrados(xs, ys),
    dentro: contar(puntos),
    total: n,
    dentroEnMuestra: contar(muestra),
    tamanoMuestra: muestra.length,
  };
}

// ---------- Máquina de Galton ----------

/**
 * Recorrido de una bola. Cada decisión es 0 (izquierda) o 1 (derecha).
 * `posiciones` va en anchos de compartimento desde el centro e incluye la salida.
 */
export function recorridoGalton(decisiones) {
  const posiciones = [0];
  let compartimento = 0;
  for (const d of decisiones) {
    if (d !== 0 && d !== 1) throw new RangeError('Cada decisión debe ser 0 (izquierda) o 1 (derecha).');
    compartimento += d;
    posiciones.push(posiciones.at(-1) + (d ? 0.5 : -0.5));
  }
  return { posiciones, compartimento };
}

/** Decisiones al azar de una bola, con probabilidad p de ir a la derecha. */
export function decisionesAlAzar(filas, azar, p = 0.5) {
  exigirEntero(filas, 'filas');
  return Array.from({ length: filas }, () => (azar() < p ? 1 : 0));
}

/** Suelta n bolas y devuelve cuántas caen en cada uno de los filas + 1 compartimentos. */
export function simularGalton(n, filas, azar, p = 0.5) {
  exigirEntero(n, 'n');
  const conteos = Array(filas + 1).fill(0);
  for (let i = 0; i < n; i++) conteos[recorridoGalton(decisionesAlAzar(filas, azar, p)).compartimento]++;
  return conteos;
}

/** Total, media y desviación poblacional a partir de los conteos por compartimento. */
export function resumirConteos(conteos) {
  const total = conteos.reduce((a, c) => a + c, 0);
  if (!total) return { total: 0, media: null, desviacion: null };
  const m = conteos.reduce((a, c, i) => a + c * i, 0) / total;
  return { total, media: m, desviacion: Math.sqrt(conteos.reduce((a, c, i) => a + c * (i - m) ** 2, 0) / total) };
}

/** Binomial teórica: probabilidad de cada compartimento, media y desviación. */
export function binomial(filas, p = 0.5) {
  exigirEntero(filas, 'filas');
  if (!(p >= 0 && p <= 1)) throw new RangeError('p debe estar entre 0 y 1.');
  let combinaciones = 1;
  const probabilidades = Array.from({ length: filas + 1 }, (_, k) => {
    if (k) combinaciones = (combinaciones * (filas - k + 1)) / k;
    return combinaciones * p ** k * (1 - p) ** (filas - k);
  });
  return { probabilidades, media: filas * p, desviacion: Math.sqrt(filas * p * (1 - p)) };
}

// ---------- Densidad 2D ----------

/**
 * Densidad por núcleo gaussiano en los centros de una rejilla, por filas (de yMin a yMax).
 * `ancho` es [hx, hy]; si falta se usa la regla de Scott, que necesita datos que varíen.
 */
export function densidad2D(puntos, { limites, columnas = 40, filas = 40, ancho }) {
  exigirEntero(columnas, 'columnas', 1);
  exigirEntero(filas, 'filas', 1);
  const [xMin, xMax, yMin, yMax] = limites;
  if (!(xMax > xMin && yMax > yMin)) throw new RangeError('Los límites deben ser [xMin, xMax, yMin, yMax], de menor a mayor.');
  const valores = new Float64Array(columnas * filas);
  const dx = (xMax - xMin) / columnas;
  const dy = (yMax - yMin) / filas;
  if (!puntos.length) return { valores, columnas, filas, dx, dy, ancho: ancho ?? null };

  const scott = (eje) => {
    const v = puntos.map((p) => p[eje]);
    return varia(v) ? desviacion(v, { muestral: true }) * puntos.length ** (-1 / 6) : 0;
  };
  const [hx, hy] = ancho ?? [scott(0), scott(1)];
  if (!(hx > 0 && hy > 0)) throw new RangeError('Con un solo punto o datos que no varían hay que indicar el ancho [hx, hy].');

  for (let f = 0; f < filas; f++) {
    for (let c = 0; c < columnas; c++) {
      const x = xMin + (c + 0.5) * dx;
      const y = yMin + (f + 0.5) * dy;
      let suma = 0;
      for (const [px, py] of puntos) suma += densidadNormal((x - px) / hx) * densidadNormal((y - py) / hy);
      valores[f * columnas + c] = suma / (puntos.length * hx * hy);
    }
  }
  return { valores, columnas, filas, dx, dy, ancho: [hx, hy] };
}

// ---------- Cumpleaños ----------

/** Probabilidad de que al menos dos de n personas cumplan el mismo día, con días equiprobables. */
export function probabilidadCumpleanos(n, dias = 365) {
  exigirEntero(n, 'n');
  exigirEntero(dias, 'dias', 1);
  if (n > dias) return 1;
  let todosDistintos = 1;
  for (let i = 1; i < n; i++) todosDistintos *= (dias - i) / dias;
  return 1 - todosDistintos;
}
