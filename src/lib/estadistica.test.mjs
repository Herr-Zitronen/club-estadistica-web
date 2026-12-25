import test from 'node:test';
import assert from 'node:assert/strict';
import * as e from './estadistica.mjs';

const cerca = (real, esperado, tolerancia = 1e-9) => assert.ok(Math.abs(real - esperado) <= tolerancia, `${real} no está a menos de ${tolerancia} de ${esperado}`);
const suma = (lista) => lista.reduce((a, v) => a + v, 0);

test('portada: 82 de 120 dentro de ±1 σ y 22 de 30 en la muestra', () => {
  const m = e.modelo120();
  assert.deepEqual([m.dentro, m.total, m.dentroEnMuestra, m.tamanoMuestra], [82, 120, 22, 30]);
  assert.equal(m.puntos.filter((p) => p.enMuestra).length, 30);
  assert.equal(new Set(m.puntos.map((p) => p.celda)).size, 120);
});

test('portada: r y recta por mínimos cuadrados iguales a los valores de referencia', () => {
  const m = e.modelo120();
  cerca(m.r, 0.7355985611264881, 1e-12);
  cerca(m.recta.pendiente, 0.7157174074129696, 1e-12);
  cerca(m.recta.ordenada, 0.00034714129652829853, 1e-12);
});

test('correlación y recta con un caso resuelto a mano', () => {
  // Medias 2 y 3; Sxy = 1, Sxx = 2, Syy = 2.
  cerca(e.correlacion([1, 2, 3], [2, 4, 3]), 0.5);
  assert.deepEqual(e.minimosCuadrados([1, 2, 3], [2, 4, 3]), { pendiente: 0.5, ordenada: 2 });
  assert.equal(e.correlacion([0.1, 0.1, 0.1], [1, 2, 3]), null);
  assert.equal(e.minimosCuadrados([0.1, 0.1, 0.1], [1, 2, 3]), null);
  assert.equal(e.correlacion([], []), null);
  assert.throws(() => e.correlacion([1], [1, 2]), /misma cantidad/);
});

test('media y desviación, poblacional y muestral', () => {
  const v = [2, 4, 4, 4, 5, 5, 7, 9];
  assert.equal(e.media(v), 5);
  assert.equal(e.desviacion(v), 2);
  cerca(e.desviacion(v, { muestral: true }), Math.sqrt(32 / 7));
  assert.equal(e.media([]), null);
  assert.equal(e.desviacion([]), null);
  assert.equal(e.desviacion([3], { muestral: true }), null);
});

test('cuantiles normales: valores de tabla y simetría', () => {
  cerca(e.cuantilesNormales(1)[0], 0, 0.002);
  const q = e.cuantilesNormales(20); // el primero y el último son los percentiles 2,5 y 97,5
  cerca(q[0], -1.95996, 0.002);
  cerca(q[19], 1.95996, 0.002);
  assert.deepEqual(e.cuantilesNormales(0), []);
});

test('campana: simétrica, con área cercana a 1', () => {
  const c = e.campana({ limite: 4, tramos: 800 });
  cerca(c[0][1], c.at(-1)[1]);
  cerca(suma(c.map(([, y]) => y)) * (8 / 800), 1, 1e-3);
  cerca(e.campana({ tramos: 2, escala: 30 })[1][1], 30 / Math.sqrt(2 * Math.PI));
});

test('apilar coloca cada valor sobre los anteriores de su columna', () => {
  assert.deepEqual(e.apilar([0.1, 0.2, -0.1, 0.3], 0.25), [
    { columna: 0, fila: 0 }, { columna: 0, fila: 1 }, { columna: -1, fila: 0 }, { columna: 1, fila: 0 },
  ]);
});

test('el generador se repite con la misma semilla y rechaza las que no sirven', () => {
  const a = e.crearAzar(5), b = e.crearAzar(5);
  for (let i = 0; i < 100; i++) { const v = a(); assert.equal(v, b()); assert.ok(v > 0 && v < 1); }
  for (const mala of [0, -1, 1.5, 2147483647, NaN]) assert.throws(() => e.crearAzar(mala), RangeError);
});

test('muestra sin reemplazo: sin repetidos y sin tocar la lista original', () => {
  const lista = ['a', 'b', 'c', 'd'];
  const todos = e.muestraSinReemplazo(lista, 4, e.crearAzar(3));
  assert.deepEqual([...todos].sort(), lista);
  assert.deepEqual(lista, ['a', 'b', 'c', 'd']);
  assert.deepEqual(e.muestraSinReemplazo(lista, 0, e.crearAzar(3)), []);
  assert.throws(() => e.muestraSinReemplazo(lista, 5, e.crearAzar(3)), RangeError);
});

test('Galton: el recorrido sigue las decisiones dadas', () => {
  assert.deepEqual(e.recorridoGalton([1, 0, 1]), { posiciones: [0, 0.5, 0, 0.5], compartimento: 2 });
  assert.deepEqual(e.recorridoGalton([]), { posiciones: [0], compartimento: 0 });
  assert.equal(e.recorridoGalton(Array(12).fill(1)).posiciones.at(-1), 6);
  assert.throws(() => e.recorridoGalton([2]), RangeError);
});

test('Galton: la simulación conserva las bolas, se repite y se acerca a la teoría', () => {
  const conteos = e.simularGalton(20000, 12, e.crearAzar(7));
  assert.deepEqual(conteos, e.simularGalton(20000, 12, e.crearAzar(7)));
  assert.equal(conteos.length, 13);
  const r = e.resumirConteos(conteos);
  assert.equal(r.total, 20000);
  cerca(r.media, 6, 0.05); // el error estándar de la media es 0,012
  cerca(r.desviacion, Math.sqrt(3), 0.05);
  assert.deepEqual(e.resumirConteos(e.simularGalton(0, 12, e.crearAzar(7))), { total: 0, media: null, desviacion: null });
});

test('binomial teórica', () => {
  const b = e.binomial(12);
  cerca(suma(b.probabilidades), 1);
  cerca(b.probabilidades[6], 924 / 4096);
  assert.equal(b.media, 6);
  cerca(b.desviacion, Math.sqrt(3));
  assert.deepEqual(e.binomial(3, 1).probabilidades, [0, 0, 0, 1]);
});

test('densidad 2D: integra 1, tiene el máximo en el punto y exige ancho cuando no hay variación', () => {
  const opciones = { limites: [-5, 5, -5, 5], columnas: 51, filas: 51 };
  const integral = (d) => suma([...d.valores]) * d.dx * d.dy;
  const uno = e.densidad2D([[0, 0]], { ...opciones, ancho: [0.5, 0.5] });
  cerca(integral(uno), 1, 1e-3);
  assert.equal(uno.valores.indexOf(Math.max(...uno.valores)), 25 * 51 + 25);
  cerca(integral(e.densidad2D([[0, 0], [1, 1], [-1, 0.5]], opciones)), 1, 0.01);
  assert.equal(integral(e.densidad2D([], opciones)), 0);
  assert.throws(() => e.densidad2D([[0, 0]], opciones), /ancho/);
  assert.throws(() => e.densidad2D([[0.1, 1], [0.1, 2], [0.1, 3]], opciones), /ancho/);
});

test('cumpleaños compartido: 23 personas bastan para superar el 50 %', () => {
  assert.equal(e.probabilidadCumpleanos(0), 0);
  assert.equal(e.probabilidadCumpleanos(1), 0);
  assert.ok(e.probabilidadCumpleanos(22) < 0.5);
  cerca(e.probabilidadCumpleanos(23), 0.507297, 1e-6);
  assert.equal(e.probabilidadCumpleanos(366), 1);
});
