import test from 'node:test';
import assert from 'node:assert/strict';
import { grafico, semanas } from './graficos.mjs';

const figura = (unidad, ...pares) => ({ unidad, datos: pares.map(([etiqueta, valor]) => ({ etiqueta, valor })) });

test('el tipo de gráfico sale de los datos', () => {
  assert.deepEqual(grafico(figura('personas', ['Menos de 5 horas', 8], ['De 5 a 10 horas', 27], ['Más de 15 horas', 7])), { tipo: 'histograma' });
  assert.deepEqual(grafico(figura('visitas', ['Lunes', 120], ['Miércoles', 95], ['Viernes', 60])), { tipo: 'puntos', paso: 5 });
  assert.deepEqual(grafico(figura('min', ['Bus', 42.5], ['Auto', 24])), { tipo: 'piruleta' });
  // Una medida no se reparte en puntos, aunque sea entera; tampoco lo que obligaría a redondear.
  assert.deepEqual(grafico(figura('min', ['Bus', 40], ['Auto', 25])), { tipo: 'piruleta' });
  assert.deepEqual(grafico(figura('votos', ['A', 997], ['B', 13])), { tipo: 'piruleta' });
  assert.deepEqual(grafico(figura('votos', ['A', 0])), { tipo: 'piruleta' });
});

test('las semanas solo se marcan con una frecuencia conocida', () => {
  const cuantas = (f) => semanas(f)?.filter(Boolean).length ?? null;
  assert.equal(cuantas('Cada semana'), 16);
  assert.equal(cuantas('cada quince días.'), 8);
  assert.equal(cuantas('Cada mes'), 4);
  assert.equal(cuantas('Cada semestre'), 1);
  for (const f of [undefined, '', 'Dos veces por semana', 'Cuando haga falta', '[Cada cuánto]']) assert.equal(semanas(f), null, String(f));
});
