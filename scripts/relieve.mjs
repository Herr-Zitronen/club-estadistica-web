// Genera las imágenes del relieve en src/assets/relieve/. Uso: npm run imagenes
import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { ENCUADRES, LUCES, MEZCLA, capaLuz, curvas, rasterizar } from './relieve-geometria.mjs';

const DESTINO = new URL('../src/assets/relieve/', import.meta.url);
const MUESTRAS = 3; // supermuestreo por lado: 9 muestras por píxel
const LINEA = { color: [13, 70, 83], alfa: 0.28 };
const CALIDAD = {
  luz: { avif: { quality: 90, effort: 6 } },
  lineas: { avif: { quality: 85, effort: 6 } },
  // Por debajo de 90, WebP reduce los niveles de alfa y aparecen bandas.
  fijo: { webp: { quality: 70, alphaQuality: 90, effort: 6 } },
  ficha: { avif: { quality: 80, effort: 6, chromaSubsampling: '4:4:4' }, webp: { quality: 90, effort: 6 } },
};
const LIMITE = { ancho: 70, estrecho: 40, ficha: 15 }; // KB por formato
// WebP no cabe en el límite con tres luces sin bandas: es un respaldo de una sola
// imagen fija (luz izquierda y curvas) a este ancho, para navegadores sin AVIF.
const ANCHO_FIJO = { ancho: 1200, estrecho: 760 };

sharp.concurrency(2);
const byte = (v) => Math.max(0, Math.min(255, Math.round(v)));

/**
 * Pasa de premultiplicado a RGBA de 8 bits. Los píxeles transparentes toman el
 * color de sus vecinos (promedios a mitades sucesivas): con negro, el códec con
 * pérdida dejaría un borde oscuro alrededor de las cimas.
 */
function aRGBA(pre, w, h) {
  const niveles = [{ d: pre, w, h }];
  for (let n = niveles[0]; n.w > 1 || n.h > 1; n = niveles.at(-1)) {
    const W = Math.ceil(n.w / 2), H = Math.ceil(n.h / 2), d = new Float32Array(W * H * 4);
    for (let j = 0; j < n.h; j++) for (let i = 0; i < n.w; i++) for (let c = 0; c < 4; c++) {
      d[((j >> 1) * W + (i >> 1)) * 4 + c] += n.d[(j * n.w + i) * 4 + c] / 4;
    }
    niveles.push({ d, w: W, h: H });
  }
  const sal = Buffer.alloc(w * h * 4);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const k = (j * w + i) * 4;
    const n = niveles.find((q, e) => q.d[((j >> e) * q.w + (i >> e)) * 4 + 3] > 0.002) ?? niveles.at(-1);
    const e = niveles.indexOf(n), q = ((j >> e) * n.w + (i >> e)) * 4, a = n.d[q + 3] || 1;
    for (let c = 0; c < 3; c++) sal[k + c] = byte((n.d[q + c] / a) * 255);
    sal[k + 3] = byte(pre[k + 3] * 255);
  }
  return sal;
}

function lineasRGBA(cob) {
  const sal = Buffer.alloc(cob.length * 4);
  cob.forEach((c, p) => sal.set([...LINEA.color, byte(c * LINEA.alfa * 255)], p * 4));
  return sal;
}

/** Imagen opaca: fondo + luz + curvas, en ese orden. */
function componer(luz, cob, fondo, color, alfa) {
  const sal = Buffer.alloc(cob.length * 3);
  for (let p = 0; p < cob.length; p++) for (let c = 0; c < 3; c++) {
    const v = luz[p * 4 + c] * 255 + fondo[c] * (1 - luz[p * 4 + 3]);
    sal[p * 3 + c] = byte(v + (color[c] - v) * cob[p] * alfa);
  }
  return sal;
}

/** Comprueba el archivo ya codificado: el borde debe ser del todo transparente. */
async function revisarBorde(nombre, datos) {
  const { data, info } = await sharp(datos).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  let max = 0;
  for (let j = 0; j < info.height; j++) for (let i = 0; i < info.width; i++) {
    if (i > 3 && j > 3 && i < info.width - 4 && j < info.height - 4) continue;
    max = Math.max(max, data[(j * info.width + i) * 4 + 3]);
  }
  if (max > 0) throw new Error(`${nombre}: el borde no es transparente (alfa ${max})`);
}

async function guardar(nombre, crudo, o, canales, calidad) {
  const pesos = {};
  for (const formato of Object.keys(calidad)) {
    const datos = await sharp(crudo, { raw: { width: o.ancho, height: o.alto, channels: canales } })[formato](calidad[formato]).toBuffer();
    if (canales === 4) await revisarBorde(`${nombre}.${formato}`, datos);
    await writeFile(new URL(`${nombre}.${formato}`, DESTINO), datos);
    pesos[formato] = datos.length;
    console.log(`${nombre}.${formato}  ${o.ancho}x${o.alto}  ${(datos.length / 1000).toFixed(1)} KB`);
  }
  return pesos;
}

function vigilar(nombre, pesos) {
  for (const formato of Object.keys(pesos[0])) {
    const kb = pesos.reduce((s, p) => s + p[formato], 0) / 1000;
    console.log(`  total ${nombre} ${formato}: ${kb.toFixed(1)} KB (límite ${LIMITE[nombre]})`);
    if (kb > LIMITE[nombre]) throw new Error(`${nombre} ${formato} supera el límite de peso`);
  }
}

await mkdir(DESTINO, { recursive: true });

for (const nombre of ['ancho', 'estrecho']) {
  const o = ENCUADRES[nombre], r = rasterizar(MEZCLA, o, MUESTRAS);
  const pesos = [await guardar(`${nombre}-lineas`, lineasRGBA(curvas(r, o)), o, 4, CALIDAD.lineas)];
  for (const [luz, L] of Object.entries(LUCES)) {
    pesos.push(await guardar(`${nombre}-luz-${luz}`, aRGBA(capaLuz(r, MEZCLA, o, L), o.ancho, o.alto), o, 4, CALIDAD.luz));
  }
  vigilar(nombre, pesos);

  const f = ANCHO_FIJO[nombre] / o.ancho, p = { ...o };
  for (const c of ['ancho', 'alto', 'escala', 'origenX', 'origenY', 'grosor']) p[c] *= f;
  p.alto = Math.round(p.alto);
  const q = rasterizar(MEZCLA, p, MUESTRAS), pre = capaLuz(q, MEZCLA, p, LUCES.izquierda);
  curvas(q, p).forEach((c, k) => {
    const a = c * LINEA.alfa;
    for (let e = 0; e < 4; e++) pre[k * 4 + e] = pre[k * 4 + e] * (1 - a) + (e < 3 ? LINEA.color[e] / 255 : 1) * a;
  });
  vigilar(nombre, [await guardar(`${nombre}-fijo`, aRGBA(pre, p.ancho, p.alto), p, 4, CALIDAD.fijo)]);
}

{
  const o = ENCUADRES.ficha, r = rasterizar(MEZCLA, o, MUESTRAS);
  const luz = capaLuz(r, MEZCLA, o, LUCES.izquierda, { luz: [92, 134, 145], sombra: [5, 27, 33] });
  const crudo = componer(luz, curvas(r, o), [13, 70, 83], [255, 255, 255], 0.1);
  vigilar('ficha', [await guardar('ficha', crudo, o, 3, CALIDAD.ficha)]);
}

{
  const o = ENCUADRES.compartir, r = rasterizar(MEZCLA, o, MUESTRAS);
  const crudo = componer(capaLuz(r, MEZCLA, o, LUCES.izquierda), curvas(r, o), [228, 233, 234], LINEA.color, LINEA.alfa);
  const info = await sharp(crudo, { raw: { width: o.ancho, height: o.alto, channels: 3 } })
    .jpeg({ quality: 88, mozjpeg: true, chromaSubsampling: '4:4:4' })
    .toFile(fileURLToPath(new URL('compartir.jpg', DESTINO)));
  console.log(`compartir.jpg  ${o.ancho}x${o.alto}  ${(info.size / 1000).toFixed(1)} KB`);
}
