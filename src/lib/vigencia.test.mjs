import test from 'node:test';
import assert from 'node:assert/strict';
import { finDelDia, instanteEcuador } from './fechas.mjs';
import { GUION_VIGENCIA, vigencia } from './vigencia.mjs';

const construccion = instanteEcuador('2026-12-05', '10:00');

// Ejecuta el guion real sobre elementos mínimos, con el reloj que se indique.
function navegador(atributos, ahora) {
  const elementos = atributos.map((a) => ({ hidden: a.hidden, dataset: { ...(a['data-desde'] !== undefined && { desde: String(a['data-desde']) }), ...(a['data-hasta'] !== undefined && { hasta: String(a['data-hasta']) }) } }));
  new Function('document', 'Date', GUION_VIGENCIA)({ querySelectorAll: () => elementos }, { now: () => ahora.getTime() });
  return elementos.map((e) => !e.hidden);
}

test('una fecha pasada se oculta en el navegador, sin reconstruir, al acabar su día en Ecuador', () => {
  const fin = finDelDia('2026-12-06');
  const lineas = [vigencia({ hasta: fin }, construccion), vigencia({ desde: fin }, construccion)];
  assert.deepEqual(lineas.map((l) => !l.hidden), [true, false]);
  for (const [dia, hora, esperado] of [['2026-12-05', '10:00', [true, false]], ['2026-12-06', '23:59', [true, false]], ['2026-12-07', '00:00', [false, true]]]) {
    assert.deepEqual(navegador(lineas, instanteEcuador(dia, hora)), esperado, `${dia} ${hora}`);
  }
});

test('sin límites no se añade ningún atributo', () => {
  assert.deepEqual(vigencia({ desde: null, hasta: null }, construccion), {});
});
