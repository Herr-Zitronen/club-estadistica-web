import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FINAL, INICIO, TAMANOS, avance, desfase, estado, posicion } from './guion.mjs';

test('el avance sigue al desplazamiento y no se sale de sus extremos', () => {
  assert.equal(avance(-50, 1000), INICIO);
  assert.equal(avance(2000, 1000), FINAL);
  assert.equal(avance(posicion(2.5, 1000), 1000), 2.5);
  assert.equal(avance(0, 0), FINAL);
});

test('cada botón lleva a su tamaño de encuesta ya completo', () => {
  const [a, b, c] = TAMANOS.map(estado);
  assert.deepEqual([a.tamano, b.tamano, c.tamano], [0, 1, 2]);
  assert.deepEqual([a.orden, a.a4, b.a4, b.a16, c.a16], [1, 0, 1, 0, 1]);
});

test('no hay tramos muertos: algo cambia en cada paso del recorrido', () => {
  let quietos = 0, peor = 0;
  for (let s = INICIO, antes = estado(s); s < FINAL; s += 0.01) {
    const ahora = estado(s + 0.01);
    quietos = ['nube', 'orden', 'a4', 'a16'].every((k) => ahora[k] === antes[k]) ? quietos + 1 : 0;
    peor = Math.max(peor, quietos);
    antes = ahora;
  }
  assert.ok(peor <= 6, `${peor / 100} de avance sin movimiento`);
});

test('las curvas ya no se dibujan cuando los puntos terminan de ordenarse', () => {
  assert.equal(estado(2.25).curvas, 0);
  assert.equal(estado(INICIO).curvas, 1);
});

test('el retraso de cada punto empieza en cero y termina en uno', () => {
  for (const r of [0, 0.5, 1]) assert.deepEqual([desfase(0, r), desfase(1, r)], [0, 1]);
});
