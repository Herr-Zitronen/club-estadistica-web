import test from 'node:test';
import assert from 'node:assert/strict';
import { instanteEcuador, proximoEvento, separarEventos } from './eventos.mjs';
import { GUION_VIGENCIA, agenda, turnos, vigencia } from './vigencia.mjs';

const construccion = instanteEcuador('2026-12-05', '10:00');
const eventos = [
  { id: 'viejo', fecha: '2026-11-01' },
  { id: 'largo', fecha: '2026-12-04', fechaFin: '2026-12-08' },
  { id: 'dentro', fecha: '2026-12-06' },
  { id: 'cancelado', fecha: '2026-12-09', cancelado: true },
  { id: 'ultimo', fecha: '2026-12-10', hora: '18:00' },
];

// Ejecuta el guion real sobre elementos mínimos, con el reloj que se indique.
function navegador(atributos, ahora) {
  const elementos = atributos.map((a) => ({ hidden: a.hidden, dataset: { ...(a['data-desde'] !== undefined && { desde: String(a['data-desde']) }), ...(a['data-hasta'] !== undefined && { hasta: String(a['data-hasta']) }) } }));
  new Function('document', 'Date', GUION_VIGENCIA)({ querySelectorAll: () => elementos }, { now: () => ahora.getTime() });
  return elementos.map((e) => !e.hidden);
}
const visibles = (lista, limites, ahora) => lista.filter((_, i) => navegador(lista.map((x) => vigencia(limites(x), construccion)), ahora)[i]).map((x) => x.evento.id);

test('el navegador llega a las mismas listas que el servidor, sea cual sea el día', () => {
  for (const dia of ['2026-12-05', '2026-12-07', '2026-12-09', '2026-12-10', '2026-12-11', '2027-01-01']) {
    const ahora = instanteEcuador(dia, '12:00');
    const a = agenda(eventos, construccion);
    const esperado = separarEventos(eventos, ahora);
    assert.deepEqual(visibles(a.proximos, ({ hasta }) => ({ hasta }), ahora), esperado.proximos.map((e) => e.id), dia);
    assert.deepEqual(visibles(a.realizados, ({ desde }) => ({ desde }), ahora), esperado.pasados.map((e) => e.id), dia);
    assert.equal(ahora >= a.sinProximosDesde, esperado.proximos.length === 0, dia);
    const t = turnos(eventos, construccion);
    assert.deepEqual(visibles(t.lista, (x) => x, ahora), [proximoEvento(eventos, ahora)?.id].filter(Boolean), dia);
    assert.equal(ahora >= t.vacioDesde, proximoEvento(eventos, ahora) === null, dia);
  }
});

test('con uno por confirmar nunca se dice que no hay próximos', () => {
  assert.equal(agenda([...eventos, { id: 'sin-fecha' }], construccion).sinProximosDesde, null);
});

test('sin eventos, el estado vacío se ve desde el principio', () => {
  const a = agenda([], construccion);
  assert.deepEqual([a.proximos, a.realizados, a.primerRealizado], [[], [], null]);
  assert.equal(vigencia({ desde: a.sinProximosDesde }, construccion).hidden, false);
  assert.equal(vigencia({ desde: turnos([], construccion).vacioDesde }, construccion).hidden, false);
});
