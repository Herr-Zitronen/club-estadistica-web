import test from 'node:test';
import assert from 'node:assert/strict';
import * as ev from './eventos.mjs';

const ahora = ev.instanteEcuador('2026-12-05', '10:00');
const ids = (lista) => lista.map((x) => x.id);

test('las fechas no se corren un día, sea cual sea la zona del equipo', () => {
  const original = process.env.TZ;
  const desfases = new Set();
  try {
    for (const zona of ['UTC', 'America/Guayaquil', 'Asia/Tokyo', 'Pacific/Honolulu']) {
      process.env.TZ = zona;
      desfases.add(new Date(2026, 0, 1).getTimezoneOffset());
      assert.equal(ev.formatearFecha('2026-12-05'), 'sábado, 5 de diciembre de 2026');
      assert.equal(ev.diaEcuador(ev.instanteEcuador('2026-12-05')), '2026-12-05');
      assert.equal(ev.diaEcuador(ev.instanteEcuador('2026-12-05', '23:59')), '2026-12-05');
      assert.equal(ev.estadoEvento({ fecha: '2026-12-05' }, ahora), 'próximo');
    }
  } finally {
    if (original === undefined) delete process.env.TZ; else process.env.TZ = original;
  }
  assert.equal(desfases.size, 4, 'la prueba no llegó a cambiar de zona horaria');
});

test('el día de Ecuador cambia a las 05:00 UTC', () => {
  assert.equal(ev.diaEcuador(new Date('2026-12-06T04:59:59Z')), '2026-12-05');
  assert.equal(ev.diaEcuador(new Date('2026-12-06T05:00:00Z')), '2026-12-06');
  // Las 19:00 de Ecuador son las 00:00 UTC del día siguiente.
  assert.equal(ev.instanteEcuador('2026-12-05', '19:00').toISOString(), '2026-12-06T00:00:00.000Z');
});

test('un evento de hoy sigue próximo hasta que acaba el día', () => {
  const hoy = { fecha: '2026-12-05', hora: '08:00' };
  assert.equal(ev.estadoEvento(hoy, new Date('2026-12-06T04:59:59Z')), 'próximo');
  assert.equal(ev.estadoEvento(hoy, new Date('2026-12-06T05:00:00Z')), 'realizado');
});

test('un evento de varios días termina con su último día', () => {
  assert.equal(ev.estadoEvento({ fecha: '2026-12-03', fechaFin: '2026-12-05' }, ahora), 'próximo');
  assert.equal(ev.estadoEvento({ fecha: '2026-12-03', fechaFin: '2026-12-04' }, ahora), 'realizado');
});

test('fechas y horas imposibles se rechazan', () => {
  for (const mala of ['2026-02-30', '2026-13-01', '2027-02-29', '5/12/2026', '2026-1-5', '', null, undefined, 20261205]) assert.equal(ev.esFechaValida(mala), false, String(mala));
  assert.equal(ev.esFechaValida('2028-02-29'), true);
  for (const mala of ['24:00', '9:00', '18:60', null]) assert.equal(ev.esHoraValida(mala), false, String(mala));
  assert.throws(() => ev.formatearFecha('2026-02-30'), RangeError);
});

test('ordena y separa sin modificar la lista', () => {
  const lista = [
    { id: 'sin-fecha' }, { id: 'viejo', fecha: '2026-01-10' }, { id: 'lejano', fecha: '2027-02-01' },
    { id: 'hoy-sin-hora', fecha: '2026-12-05' }, { id: 'reciente', fecha: '2026-12-04' },
    { id: 'hoy-tarde', fecha: '2026-12-05', hora: '18:00' }, { id: 'hoy-temprano', fecha: '2026-12-05', hora: '09:00' },
  ];
  const copia = structuredClone(lista);
  const { proximos, pasados } = ev.separarEventos(lista, ahora);
  assert.deepEqual(ids(proximos), ['hoy-temprano', 'hoy-tarde', 'hoy-sin-hora', 'lejano', 'sin-fecha']);
  assert.deepEqual(ids(pasados), ['reciente', 'viejo']);
  assert.equal(ev.proximoEvento(lista, ahora).id, 'hoy-temprano');
  assert.deepEqual(lista, copia);
});

test('sin eventos, o solo con eventos por confirmar o pasados, no hay próximo evento', () => {
  assert.deepEqual(ev.separarEventos([], ahora), { proximos: [], pasados: [] });
  assert.equal(ev.proximoEvento([], ahora), null);
  assert.equal(ev.proximoEvento([{ id: 'a' }, { id: 'b', fecha: '2026-01-01' }], ahora), null);
  assert.equal(ev.estadoEvento({ fecha: '[Fecha]' }, ahora), 'por confirmar');
});

test('un evento cancelado conserva su sitio por fecha, pero nunca es el próximo', () => {
  const cancelado = { id: 'c', fecha: '2026-12-06', cancelado: true };
  const antiguo = { id: 'a', fecha: '2026-12-01', cancelado: true };
  const lista = [cancelado, antiguo, { id: 'n', fecha: '2026-12-10', cancelado: false }];
  assert.equal(ev.estadoEvento(cancelado, ahora), 'cancelado');
  assert.equal(ev.estadoEvento({ cancelado: true }, ahora), 'cancelado');
  const { proximos, pasados } = ev.separarEventos(lista, ahora);
  assert.deepEqual([ids(proximos), ids(pasados)], [['c', 'n'], ['a']]);
  assert.equal(ev.proximoEvento(lista, ahora).id, 'n');
});

test('la inscripción cierra al acabar el día límite o, si no hay, el evento', () => {
  assert.equal(ev.cierreInscripcion({ fecha: '2026-12-05', limiteInscripcion: '2026-12-03' }).toISOString(), '2026-12-04T05:00:00.000Z');
  assert.equal(ev.cierreInscripcion({ fecha: '2026-12-05', fechaFin: '2026-12-06' }).toISOString(), '2026-12-07T05:00:00.000Z');
  assert.equal(ev.cierreInscripcion({}), null);
});

test('textos de fecha y hora', () => {
  assert.equal(ev.textoDias({ fecha: '2026-12-05' }), 'Sábado, 5 de diciembre de 2026');
  assert.match(ev.textoDias({ fecha: '2026-12-05', fechaFin: '2026-12-06' }), /^Del sábado, 5 .* al domingo, 6 /);
  assert.equal(ev.textoDias({}), 'Fecha por confirmar');
  assert.equal(ev.textoHoras({ fecha: '2026-12-05', hora: '18:00', horaFin: '20:00' }), 'De 18:00 a 20:00');
  assert.equal(ev.textoHoras({ fecha: '2026-12-05', hora: '18:00' }), '18:00');
  assert.equal(ev.textoHoras({ fecha: '2026-12-05' }), null);
});
