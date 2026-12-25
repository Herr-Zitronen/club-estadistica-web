import test from 'node:test';
import assert from 'node:assert/strict';
import * as f from './fechas.mjs';

test('las fechas no se corren un día, sea cual sea la zona del equipo', () => {
  const original = process.env.TZ;
  const desfases = new Set();
  try {
    for (const zona of ['UTC', 'America/Guayaquil', 'Asia/Tokyo', 'Pacific/Honolulu']) {
      process.env.TZ = zona;
      desfases.add(new Date(2026, 0, 1).getTimezoneOffset());
      assert.equal(f.formatearFecha('2026-12-05'), 'sábado, 5 de diciembre de 2026');
      assert.equal(f.finDelDia('2026-12-05').toISOString(), '2026-12-06T05:00:00.000Z');
    }
  } finally {
    if (original === undefined) delete process.env.TZ; else process.env.TZ = original;
  }
  assert.equal(desfases.size, 4, 'la prueba no llegó a cambiar de zona horaria');
});

test('la hora es la de Ecuador', () => {
  // Las 19:00 de Ecuador son las 00:00 UTC del día siguiente.
  assert.equal(f.instanteEcuador('2026-12-05', '19:00').toISOString(), '2026-12-06T00:00:00.000Z');
});

test('fechas y horas imposibles se rechazan', () => {
  for (const mala of ['2026-02-30', '2026-13-01', '2027-02-29', '5/12/2026', '2026-1-5', '', null, undefined, 20261205]) assert.equal(f.esFechaValida(mala), false, String(mala));
  assert.equal(f.esFechaValida('2028-02-29'), true);
  for (const mala of ['24:00', '9:00', '18:60', null]) assert.equal(f.esHoraValida(mala), false, String(mala));
  assert.throws(() => f.formatearFecha('2026-02-30'), RangeError);
  assert.equal(f.finDelDia('[Fecha]'), null);
});
