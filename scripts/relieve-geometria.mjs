// Geometría y sombreado del relieve. Sin dependencias ni efectos al importarlo.
// La superficie es la densidad de una mezcla de tres normales bivariadas.

/** Cada componente: [media x, media y, desviación x, desviación y, correlación, peso]. */
export const MEZCLA = [
  [-0.9, 0.15, 0.62, 0.5, 0.35, 1],
  [0.75, -0.35, 0.5, 0.62, -0.3, 0.82],
  [0.2, 1.15, 0.42, 0.38, 0, 0.42],
];

const GIRO = -0.3;
// Sin perspectiva: la escena de Inicio proyecta sus puntos igual y deben caer sobre la imagen.
const PERSPECTIVA = 0;
const ENFASIS = 1.25; // exagera la pendiente solo para iluminar
const CO = Math.cos(GIRO);
const SI = Math.sin(GIRO);

// Direcciones de luz en coordenadas de pantalla (derecha, hacia quien mira, arriba).
// La izquierda es la original; la derecha es su espejo exacto. La frontal
// hace de paso intermedio: mezclar solo izquierda y derecha apaga las dos laderas.
const aVista = ([x, y, z]) => [x * CO - y * SI, x * SI + y * CO, z];
const aObjeto = ([x, y, z]) => [x * CO + y * SI, -x * SI + y * CO, z];
const izquierda = [-0.62, -0.38, 0.69];
const vista = aVista(izquierda);
export const LUCES = {
  izquierda,
  frente: aObjeto([0, 0.05, 0.8]),
  derecha: aObjeto([-vista[0], vista[1], vista[2]]),
};

const portada = { inclinacion: 0.42, altura: 1.12, dominio: [-5, 4.5, -4, 4], malla: [950, 800], paso: 0.115, niveles: 9 };

/**
 * Encuadres. `escala` son píxeles de imagen por unidad de la superficie y
 * (origenX, origenY) es el centro de la composición, que en el diseño caía en
 * 62 % / 80 % del lienzo (escritorio) y 50 % / 86 % (celular).
 */
export const ENCUADRES = {
  ancho: { ...portada, ancho: 1600, alto: 720, escala: 265, origenX: 942, origenY: 363, grosor: 1.4 },
  estrecho: { ...portada, ancho: 1080, alto: 490, escala: 179, origenX: 636, origenY: 247, grosor: 2 },
  compartir: { ...portada, ancho: 1200, alto: 630, escala: 205, origenX: 710, origenY: 320, grosor: 1.4 },
  ficha: { ...portada, ancho: 900, alto: 720, escala: 184, origenX: 520, origenY: 350, grosor: 2 },
};

/** Escribe en `s` la densidad y su gradiente analítico: [z, dz/dx, dz/dy]. */
export function densidad(x, y, mezcla, s = new Float64Array(3)) {
  let z = 0, gx = 0, gy = 0;
  for (const [a, b, p, q, r, w] of mezcla) {
    const u = (x - a) / p, v = (y - b) / q, c = 1 - r * r;
    const f = w * Math.exp(-(u * u - 2 * r * u * v + v * v) / (2 * c));
    z += f;
    gx -= (f * (u - r * v)) / (c * p);
    gy -= (f * (v - r * u)) / (c * q);
  }
  s[0] = z; s[1] = gx; s[2] = gy;
  return s;
}

/** Punto (x, y, z) → [píxel x, píxel y, profundidad]. Más profundidad = más cerca. */
export function proyectar(x, y, z, o) {
  const rx = x * CO - y * SI, ry = x * SI + y * CO, k = o.escala / (1 - ry * PERSPECTIVA);
  return [o.origenX + rx * k, o.origenY + (ry * o.inclinacion - z * o.altura) * k, ry];
}

/** Exceso de luz respecto del plano: 0 en llano, positivo hacia la luz, negativo en sombra. */
export function exceso(gx, gy, L) {
  const a = gx * ENFASIS, b = gy * ENFASIS;
  return (-a * L[0] - b * L[1] + L[2]) / (Math.sqrt(a * a + b * b + 1) * L[2]) - 1;
}

// Arranque gradual: evita la arista visible donde la luz pasa a sombra.
const arranque = (t, e) => (t * t) / (t + e);
export const alfaLuz = (s) => Math.min(1, 1.6 * arranque(s, 0.05));
// Tope gradual: las laderas en sombra conservan modelado en vez de saturarse.
export const alfaSombra = (s) => 0.94 * (1 - Math.exp(-1.9 * arranque(-s, 0.12)));

/**
 * Rasteriza la malla con búfer de profundidad. Devuelve, por muestra, las
 * coordenadas (x, y) de la superficie visible; las normales se evalúan después
 * de forma analítica en ese punto, así que no hay facetas.
 */
export function rasterizar(mezcla, o, m) {
  const W = o.ancho * m, H = o.alto * m, n = W * H;
  const prof = new Float32Array(n).fill(-Infinity), sx = new Float32Array(n), sy = new Float32Array(n);
  const [x0, x1, y0, y1] = o.dominio, nx = o.malla[0], ny = o.malla[1];
  const hx = (x1 - x0) / nx, hy = (y1 - y0) / ny, d = new Float64Array(3);
  const fila = nx + 1, V = new Float64Array(fila * (ny + 1) * 6);
  for (let j = 0, k = 0; j <= ny; j++) for (let i = 0; i <= nx; i++, k += 6) {
    const x = x0 + i * hx, y = y0 + j * hy, z = densidad(x, y, mezcla, d)[0], p = proyectar(x, y, z, o);
    V[k] = p[0] * m; V[k + 1] = p[1] * m; V[k + 2] = p[2]; V[k + 3] = x; V[k + 4] = y; V[k + 5] = z;
  }
  const tri = (a, b, c) => {
    a *= 6; b *= 6; c *= 6;
    const ax = V[a], ay = V[a + 1], bx = V[b], by = V[b + 1], cx = V[c], cy = V[c + 1];
    const area = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
    if (Math.abs(area) < 1e-12) return;
    const ia = Math.max(0, Math.ceil(Math.min(ax, bx, cx) - 0.5)), ib = Math.min(W - 1, Math.floor(Math.max(ax, bx, cx) - 0.5));
    const ja = Math.max(0, Math.ceil(Math.min(ay, by, cy) - 0.5)), jb = Math.min(H - 1, Math.floor(Math.max(ay, by, cy) - 0.5));
    for (let j = ja; j <= jb; j++) for (let i = ia; i <= ib; i++) {
      const px = i + 0.5, py = j + 0.5;
      const u = ((px - ax) * (cy - ay) - (py - ay) * (cx - ax)) / area;
      const v = ((bx - ax) * (py - ay) - (by - ay) * (px - ax)) / area;
      if (u < -1e-9 || v < -1e-9 || u + v > 1 + 1e-9) continue;
      const w = 1 - u - v, q = w * V[a + 2] + u * V[b + 2] + v * V[c + 2], k = j * W + i;
      if (q > prof[k]) {
        prof[k] = q;
        sx[k] = w * V[a + 3] + u * V[b + 3] + v * V[c + 3];
        sy[k] = w * V[a + 4] + u * V[b + 4] + v * V[c + 4];
      }
    }
  };
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const a = j * fila + i;
    tri(a, a + 1, a + fila + 1);
    tri(a, a + fila + 1, a + fila);
  }
  return { W, H, m, prof, sx, sy, V, fila };
}

/**
 * Capa de una luz como RGBA premultiplicado en coma flotante (0 a 1), ya
 * promediado por píxel. Promediar premultiplicado evita halos en las cimas.
 */
export function capaLuz(r, mezcla, o, L, { luz = [255, 255, 255], sombra = [9, 54, 65] } = {}) {
  const { W, H, m, prof, sx, sy } = r, w = W / m, sal = new Float32Array(w * (H / m) * 4), d = new Float64Array(3);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const k = j * W + i;
    if (prof[k] === -Infinity) continue;
    densidad(sx[k], sy[k], mezcla, d);
    const s = exceso(d[1], d[2], L), a = s > 0 ? alfaLuz(s) : alfaSombra(s), c = s > 0 ? luz : sombra;
    const q = (((j / m) | 0) * w + ((i / m) | 0)) * 4, f = a / (m * m);
    sal[q] += (c[0] / 255) * f; sal[q + 1] += (c[1] / 255) * f; sal[q + 2] += (c[2] / 255) * f; sal[q + 3] += f;
  }
  return sal;
}

/** Curvas de nivel: cobertura por píxel (0 a 1), ocultas donde la superficie las tapa. */
export function curvas(r, o) {
  const { W, H, m, prof, V, fila } = r, cob = new Float32Array(W * H), radio = (o.grosor * m) / 2;
  const HOLGURA = 0.06; // tolerancia de profundidad: la curva está sobre la propia superficie
  const trazo = (a, b) => {
    const dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy || 1e-9, e = radio + 1;
    const ia = Math.max(0, Math.floor(Math.min(a[0], b[0]) - e)), ib = Math.min(W - 1, Math.ceil(Math.max(a[0], b[0]) + e));
    const ja = Math.max(0, Math.floor(Math.min(a[1], b[1]) - e)), jb = Math.min(H - 1, Math.ceil(Math.max(a[1], b[1]) + e));
    for (let j = ja; j <= jb; j++) for (let i = ia; i <= ib; i++) {
      const px = i + 0.5 - a[0], py = j + 0.5 - a[1], t = Math.max(0, Math.min(1, (px * dx + py * dy) / l2));
      const c = Math.min(1, radio + 0.5 - Math.hypot(px - t * dx, py - t * dy)), k = j * W + i;
      if (c > cob[k] && prof[k] <= a[2] + (b[2] - a[2]) * t + HOLGURA) cob[k] = c;
    }
  };
  const celdas = V.length / 6 / fila - 1;
  for (let j = 0; j < celdas; j++) for (let i = 0; i < fila - 1; i++) {
    const a = j * fila + i, tris = [[a, a + 1, a + fila + 1], [a, a + fila + 1, a + fila]];
    for (const t of tris) {
      const z = t.map((v) => V[v * 6 + 5]), min = Math.min(...z), max = Math.max(...z);
      for (let n = Math.max(1, Math.ceil(min / o.paso)); n * o.paso < max && n <= o.niveles; n++) {
        const h = n * o.paso, q = [];
        for (let e = 0; e < 3; e++) {
          const u = t[e] * 6, v = t[(e + 1) % 3] * 6, zu = V[u + 5] - h, zv = V[v + 5] - h;
          if (zu < 0 === zv < 0) continue;
          const f = zu / (zu - zv);
          q.push([0, 1, 2].map((c) => V[u + c] + (V[v + c] - V[u + c]) * f));
        }
        if (q.length === 2) trazo(q[0], q[1]);
      }
    }
  }
  const w = W / m, sal = new Float32Array((w * H) / m);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) sal[((j / m) | 0) * w + ((i / m) | 0)] += cob[j * W + i] / (m * m);
  return sal;
}
