// Genera src/assets/relieve/persona-1..8.avif, el relieve de quien no tiene foto. Uso: node scripts/relieve-personas.mjs
// Son imágenes y no un dibujo en el navegador: así Inicio cabe en su límite de JS.
import { writeFile } from 'node:fs/promises';
import sharp from 'sharp';

const ANCHO = 880, ALTO = 704, CUANTOS = 8;
const FONDO = [22, 84, 99], LUZ = [146, 192, 204, 0.55], SOMBRA = [4, 22, 27, 1], LINEA = [255, 255, 255, 0.2]; // tokens de noche

function dibujar(semilla) {
  const w = ANCHO * 2, h = ALTO * 2, D = Buffer.alloc(w * h * 3);
  for (let i = 0; i < D.length; i++) D[i] = FONDO[i % 3];
  const { exp, sqrt, min, max, ceil, abs } = Math;
  const k = semilla * 1.7 + 0.4, s = Math.sin(k), cy = Math.cos(k) * 0.5, E = w / 4.2, co = Math.cos(0.3), si = -Math.sin(0.3), r = Math.sin(k * 2) * 0.5, n = 1 / (1 - r * r);
  let gx = 0, gy = 0;
  const altura = (rx, ry) => {
    const x = rx * co + ry * si, y = ry * co - rx * si, u = (x - s * 0.9) / 0.8, v = (y - cy) / 0.6, c = (x + s * 1.2) / 0.6, d = (y + 0.4) / 0.8;
    const a = 0.8 * exp(((2 * r * u * v - u * u - v * v) * n) / 2), b = 0.5 * exp((-c * c - d * d) / 2);
    gx = (a * (r * v - u) * n) / 0.8 - (b * c) / 0.6;
    gy = (a * (r * u - v) * n) / 0.6 - (b * d) / 0.8;
    return a + b;
  };
  const mezclar = (i, [R, G, B], a) => [R, G, B].forEach((c, j) => { D[i + j] += (c - D[i + j]) * a; });
  // Cada columna, de adelante hacia atrás: solo se pinta lo que asoma sobre lo anterior.
  for (let X = 0; X < w; X++) {
    const rx = (X - w / 2) / E;
    let borde = h, antesY = h, antesR = 2.6;
    for (let ry = 2.6; ry > -3.4; ry -= 0.02) {
      const Y = h * 0.6 + (ry * 0.6 - altura(rx, ry) * 0.7) * E;
      for (let p = min(borde, ceil(antesY)) - 1; p >= max(0, Y); p--) {
        const z = altura(rx, antesR + ((ry - antesR) * (antesY - p)) / (antesY - Y)), ax = gx * 1.25, ay = gy * 1.25, i = (p * w + X) * 3;
        const l = (ax * 0.62 + ay * 0.38 + 0.69) / sqrt(ax * ax + ay * ay + 1) / 0.69 - 1;
        if (l > 0) mezclar(i, LUZ, min(1, l * 1.5) * LUZ[3]); else mezclar(i, SOMBRA, min(1, (-l) ** 0.8 * 0.92));
        const nivel = Math.round(z / 0.115), jx = gx * co - gy * si, jy = gx * si + gy * co, m = jy / max(0.12, abs(0.6 - jy * 0.7));
        if (nivel) mezclar(i, LINEA, max(0, min(1, 1.6 - (abs(z - nivel * 0.115) * E) / (sqrt(jx * jx + m * m) || 1))) * LINEA[3]);
      }
      borde = min(borde, max(0, ceil(Y)));
      antesY = Y; antesR = ry;
    }
  }
  return sharp(D, { raw: { width: w, height: h, channels: 3 } }).resize(ANCHO, ALTO).avif({ quality: 72, effort: 4 }).toBuffer();
}

for (let i = 0; i < CUANTOS; i++) {
  const datos = await dibujar(i);
  await writeFile(new URL(`../src/assets/relieve/persona-${i + 1}.avif`, import.meta.url), datos);
  console.log(`persona-${i + 1}.avif  ${(datos.length / 1000).toFixed(1)} KB`);
}
