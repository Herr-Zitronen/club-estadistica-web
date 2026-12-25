import test from 'node:test';
import assert from 'node:assert/strict';
import { calendarioEvento, escaparTexto, plegar } from './calendario.mjs';

const opciones = { url: 'https://ejemplo.test/eventos/prueba/', sello: new Date('2026-12-01T12:34:56.789Z') };
const evento = (extra = {}) => ({ id: 'prueba', titulo: 'Evento de prueba', resumen: 'Resumen.', fecha: '2026-12-05', ...extra });
const lineas = (extra) => calendarioEvento(evento(extra), opciones).replace(/\r\n /g, '').split('\r\n');
const tiene = (extra, ...esperadas) => { const l = lineas(extra); for (const e of esperadas) assert.ok(l.includes(e), `falta ${e} en:\n${l.join('\n')}`); };

test('con hora se exporta en UTC', () => {
  tiene({ hora: '18:30', horaFin: '20:00' }, 'DTSTART:20261205T233000Z', 'DTEND:20261206T010000Z', 'DTSTAMP:20261201T123456Z', 'UID:prueba@eventos.club-estadistica', 'STATUS:CONFIRMED');
});

test('sin hora ocupa el día entero y el final es exclusivo, también al cambiar de año', () => {
  tiene({}, 'DTSTART;VALUE=DATE:20261205', 'DTEND;VALUE=DATE:20261206');
  tiene({ fecha: '2026-12-30', fechaFin: '2026-12-31' }, 'DTSTART;VALUE=DATE:20261230', 'DTEND;VALUE=DATE:20270101');
});

test('sin hora de fin dura una hora, en el último día, y lo dice', () => {
  tiene({ hora: '18:30' }, 'DTEND:20261206T003000Z');
  tiene({ hora: '18:30', fechaFin: '2026-12-07' }, 'DTSTART:20261205T233000Z', 'DTEND:20261208T003000Z');
  assert.match(lineas({ hora: '18:30' }).find((l) => l.startsWith('DESCRIPTION')), /aproximada/);
});

test('un evento cancelado conserva su identificador', () => tiene({ cancelado: true }, 'STATUS:CANCELLED', 'UID:prueba@eventos.club-estadistica'));

test('los marcadores no llegan al calendario y sin fecha válida no hay archivo', () => {
  assert.ok(!lineas({ lugar: '[Lugar]' }).some((l) => l.startsWith('LOCATION')));
  assert.throws(() => calendarioEvento(evento({ fecha: '[Fecha]' }), opciones), RangeError);
});

test('escapa los caracteres reservados', () => {
  assert.equal(escaparTexto('a\\b; c, d\r\ne\nf'), 'a\\\\b\\; c\\, d\\ne\\nf');
});

test('pliega a 75 octetos sin romper caracteres y termina siempre en CRLF', () => {
  const texto = 'Estadística y señales 📈 '.repeat(20);
  const plegado = plegar(texto);
  for (const l of plegado.split('\r\n')) assert.ok(Buffer.byteLength(l) <= 75 && !l.includes('\uFFFD'));
  assert.equal(plegado.replace(/\r\n /g, ''), texto);
  const ics = calendarioEvento(evento({ titulo: texto }), opciones);
  assert.ok(ics.endsWith('END:VCALENDAR\r\n'));
  assert.ok(!/[^\r]\n/.test(ics));
});
