// El modelo del relieve y los datos simulados que dibuja la historia.

// Tres normales bivariadas: media x, media y, desviación x, desviación y, correlación y la fracción acumulada de
// observaciones que le toca, según su volumen (peso × desviaciones × √(1 − r²)).
const MEZ = [[-0.9, 0.15, 0.62, 0.5, 0.35, 0.4841], [0.75, -0.35, 0.5, 0.62, -0.3, 0.8883], [0.2, 1.15, 0.42, 0.38, 0, 1]] as const;
// Escrita entera, con los números ya operados: se llama miles de veces al abrir.
function densidad(x: number, y: number) {
  const a = (x + 0.9) / 0.62, b = (y - 0.15) / 0.5, c = (x - 0.75) / 0.5, d = (y + 0.35) / 0.62, e = (x - 0.2) / 0.42, f = (y - 1.15) / 0.38;
  return Math.exp((a * a - 0.7 * a * b + b * b) / -1.755) + 0.82 * Math.exp((c * c + 0.6 * c * d + d * d) / -1.82) + 0.42 * Math.exp((e * e + f * f) / -2);
}
export const CIMA = [-0.88, 0.16] as const, ALTURA = densidad(...CIMA);
const PASO = 0.115;

// Generador con semilla: la misma nube en cada visita.
let semilla = 1977;
function entero() {
  semilla = (semilla + 0x6d2b79f5) | 0;
  let t = Math.imul(semilla ^ (semilla >>> 15), 1 | semilla);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return t ^ (t >>> 14);
}
const azar = () => (entero() >>> 0) / 4294967296;
const normal = () => Math.sqrt(-2 * Math.log(1 - azar())) * Math.cos(2 * Math.PI * azar());

/** Curvas de nivel como segmentos sueltos x1, y1, x2, y2. */
export function trazarCurvas(n: number) {
  const o = -3.3, p = 6.6 / n, F = n + 1, V = new Float32Array(F * F), niveles: { l: number; seg: number[] }[] = [];
  for (let i = 0; i < F; i++) for (let j = 0; j < F; j++) V[i * F + j] = densidad(o + i * p, o + j * p);
  for (let l = PASO; l < ALTURA; l += PASO) {
    const seg: number[] = [];
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const q = i * F + j, v0 = V[q]! - l, v1 = V[q + F]! - l, v2 = V[q + F + 1]! - l, v3 = V[q + 1]! - l;
      const caso = +(v0 < 0) + +(v1 < 0) + +(v2 < 0) + +(v3 < 0);
      if (caso === 0 || caso === 4) continue;
      if (v0 < 0 !== v1 < 0) seg.push(o + (i + v0 / (v0 - v1)) * p, o + j * p);
      if (v1 < 0 !== v2 < 0) seg.push(o + (i + 1) * p, o + (j + v1 / (v1 - v2)) * p);
      if (v2 < 0 !== v3 < 0) seg.push(o + (i + 1 - v2 / (v2 - v3)) * p, o + (j + 1) * p);
      if (v3 < 0 !== v0 < 0) seg.push(o + i * p, o + (j + 1 - v3 / (v3 - v0)) * p);
    }
    niveles.push({ l, seg });
  }
  return niveles;
}

/** Observaciones de la misma mezcla que dibuja el relieve: x, y, altura y un retraso propio. */
export function sembrar(M: number) {
  const P = new Float32Array(M * 4);
  for (let i = 0; i < M * 4; i += 4) {
    const u = azar(), [mx, my, p, q, r] = MEZ.find((m) => u <= m[5])!, z1 = normal(), x = mx + p * z1, y = my + q * (r * z1 + Math.sqrt(1 - r * r) * normal());
    P[i] = x; P[i + 1] = y; P[i + 2] = densidad(x, y); P[i + 3] = azar();
  }
  return P;
}

/** Unos en un entero de 32 bits. */
function unos(v: number) {
  v -= (v >>> 1) & 0x55555555; v = (v & 0x33333333) + ((v >>> 2) & 0x33333333);
  return Math.imul((v + (v >>> 4)) & 0x0f0f0f0f, 0x01010101) >>> 24;
}
/**
 * Cada encuesta pregunta a 100 personas y sigue hasta 400 y 1600. Cada bit al azar es una respuesta de sí o no:
 * se simulan todas, de 32 en 32. Guarda la distancia al 50 % en cada tamaño.
 */
export function encuestar(M: number) {
  const R = new Float32Array(M * 3);
  for (let i = 0; i < M; i++) {
    let si = 0, hechas = 0;
    [100, 400, 1600].forEach((n, j) => {
      for (; hechas < n; ) { const k = Math.min(32, n - hechas); si += unos(entero() >>> (32 - k)); hechas += k; }
      R[i * 3 + j] = (si * 100) / n - 50;
    });
  }
  return R;
}
/** 1,96 errores típicos, 196·√(0,25/n), con 100, 400 y 1600 personas. */
export const MARGENES = [9.8, 4.9, 2.45] as const;
