import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { ENCUADRES, LUCES, MEZCLA, capaLuz, curvas, densidad, exceso, rasterizar } from './relieve-geometria.mjs';

// Encuadre reducido: misma composición, una fracción del coste.
const reducir = (o, f = 0.2) => ({
  ...o, ancho: Math.round(o.ancho * f), alto: Math.round(o.alto * f), malla: [240, 200],
  escala: o.escala * f, origenX: o.origenX * f, origenY: o.origenY * f,
});

test('el gradiente analítico coincide con diferencias finitas', () => {
  const h = 1e-5;
  for (const [x, y] of [[-0.6, 0.3], [0.9, -0.8], [0.2, 1]]) {
    const [, gx, gy] = densidad(x, y, MEZCLA);
    const f = (a, b) => densidad(a, b, MEZCLA)[0];
    assert.ok(Math.abs(gx - (f(x + h, y) - f(x - h, y)) / (2 * h)) < 1e-6);
    assert.ok(Math.abs(gy - (f(x, y + h) - f(x, y - h)) / (2 * h)) < 1e-6);
  }
});

test('el plano no recibe luz ni sombra', () => {
  for (const L of Object.values(LUCES)) assert.ok(Math.abs(exceso(0, 0, L)) < 1e-12);
});

for (const nombre of ['ancho', 'estrecho']) {
  test(`${nombre}: tamaño, bordes transparentes y resultado determinista`, () => {
    const o = reducir(ENCUADRES[nombre]), r = rasterizar(MEZCLA, o, 2), cob = curvas(r, o);
    assert.equal(cob.length, o.ancho * o.alto);
    assert.deepEqual(curvas(rasterizar(MEZCLA, o, 2), o), cob);
    for (const L of Object.values(LUCES)) {
      const c = capaLuz(r, MEZCLA, o, L);
      assert.equal(c.length, o.ancho * o.alto * 4);
      assert.deepEqual(capaLuz(r, MEZCLA, o, L), c);
      let max = 0;
      for (let j = 0; j < o.alto; j++) for (let i = 0; i < o.ancho; i++) {
        const k = j * o.ancho + i, a = c[k * 4 + 3];
        max = Math.max(max, a);
        if (i && j && i < o.ancho - 1 && j < o.alto - 1) continue;
        assert.equal(Math.round(a * 255), 0, `borde ${i},${j}`);
        assert.equal(cob[k], 0);
      }
      assert.ok(max > 0.3 && max <= 1);
    }
  });
}

test('los archivos generados tienen el tamaño del encuadre', async (t) => {
  const ruta = (n) => fileURLToPath(new URL(`../src/assets/relieve/${n}`, import.meta.url));
  if (!existsSync(ruta('ancho-lineas.avif'))) return t.skip('ejecuta antes: npm run imagenes');
  const { default: sharp } = await import('sharp');
  const archivos = { 'ficha.avif': 'ficha', 'ficha.webp': 'ficha', 'compartir.jpg': 'compartir' };
  for (const e of ['ancho', 'estrecho']) for (const c of ['lineas', ...Object.keys(LUCES).map((l) => `luz-${l}`)]) archivos[`${e}-${c}.avif`] = e;
  for (const [archivo, e] of Object.entries(archivos)) {
    const { width, height } = await sharp(ruta(archivo)).metadata();
    assert.deepEqual([width, height], [ENCUADRES[e].ancho, ENCUADRES[e].alto], archivo);
  }
});
