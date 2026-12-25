import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as c from './contenido.mjs';

// Pages CMS borra al guardar los campos que no están en .pages.yml: si falta uno, se pierden datos.
test('el editor conoce todos los campos del contrato, y ninguno más', () => {
  const yml = readFileSync(new URL('../../.pages.yml', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
  const bloques = yml.slice(yml.indexOf('\ncontent:')).split(/\n {2}- name: /).slice(1);
  const validos = (r) => r.errores.find((e) => e.ruta.endsWith('desconocido')).mensaje.match(/son: (.+)\.$/)[1].split(', ').sort();
  const malo = { desconocido: 1 };
  const contrato = {
    sitio: c.validarSitio(malo), privacidad: c.validarPrivacidad(malo),
    integrantes: c.validarIntegrantes([malo]), eventos: c.validarEventos([malo]), actividades: c.validarActividades([malo]),
    proyectos: c.validarProyectos([malo]),
  };
  assert.deepEqual(bloques.map((b) => b.split('\n')[0]).sort(), Object.keys(contrato).sort());
  for (const b of bloques) {
    const nombre = b.split('\n')[0];
    assert.deepEqual([...b.matchAll(/\n {6}- name: (\w+)/g)].map((m) => m[1]).sort(), validos(contrato[nombre]), nombre);
  }
});
