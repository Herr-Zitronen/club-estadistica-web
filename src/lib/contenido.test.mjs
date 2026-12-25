import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as c from './contenido.mjs';

const leer = (nombre) => JSON.parse(readFileSync(new URL(`../../contenido/${nombre}.json`, import.meta.url), 'utf8'));
// Valores de prueba, no datos del club.
const persona = (extra = {}) => ({ tipo: 'directiva', nombre: 'Persona de prueba', cargo: 'Cargo de prueba', frase: 'Frase de prueba.', orden: 1, consentimiento: true, ...extra });
const reunion = (extra = {}) => ({ titulo: 'Reunión de prueba', fecha: '2026-12-05', hora: '18:00', lugar: 'Aula de prueba', ...extra });
const sitio = (extra = {}) => ({ nombre: 'Club de prueba', institucion: 'Institución de prueba', descripcion: 'Descripción de prueba.', periodo: 'Periodo de prueba', direccionWeb: 'https://ejemplo.test', correo: 'prueba@ejemplo.test', formulario: 'https://ejemplo.test/formulario', ingreso: { quienes: 'estudiantes de prueba', tiempo: 'Una hora.', responde: 'Prueba', plazo: 'tres días' }, ...extra });
const privacidad = { secciones: [{ titulo: 'Título de prueba', texto: 'Texto de prueba.' }] };
const actividad = { nombre: 'Actividad de prueba', descripcion: 'Descripción de prueba.', orden: 1 };

const proyecto = (extra = {}) => ({ id: 'prueba', titulo: 'Proyecto de prueba', resumen: 'Resumen de prueba.', periodo: '2026', pregunta: '¿Pregunta?', datos: 'Datos de prueba.', metodo: 'Método de prueba.', resultado: 'Resultado de prueba.', figura: { pie: 'Pie de prueba.', unidad: 'u', datos: [{ etiqueta: 'A', valor: 0 }] }, ...extra });

const bien = (r) => assert.deepEqual(r, { errores: [], bloqueos: [], publicable: true });
function falla(r, ruta, mensaje) {
  const e = r.errores.find((x) => x.ruta === ruta);
  assert.ok(e, `no hay error en «${ruta}»: ${JSON.stringify(r.errores)}`);
  assert.match(e.mensaje, mensaje);
  assert.equal(r.publicable, false);
}

test('los ejemplos cumplen el contrato, pero sus marcadores impiden publicar', () => {
  const r = c.validarContenido({ sitio: leer('sitio'), integrantes: leer('integrantes'), reunion: leer('reunion'), actividades: leer('actividades'), privacidad: leer('privacidad'), proyectos: leer('proyectos') });
  assert.deepEqual(r.errores, []);
  assert.ok(r.bloqueos.length > 0);
  assert.equal(r.publicable, false);
  assert.throws(() => c.exigirPublicable(r), /No se puede publicar todavía[\s\S]*integrantes › 1\.º › cargo: queda el marcador \[Cargo 1\]/);
});

test('contenido completo y listas vacías se pueden publicar', () => {
  const r = c.validarContenido({ sitio: sitio(), integrantes: [persona()], reunion: {}, actividades: [actividad], privacidad, proyectos: [proyecto()] });
  bien(r);
  assert.doesNotThrow(() => c.exigirPublicable(r));
});

test('marcadores: se detectan en cualquier nivel', () => {
  assert.deepEqual(c.buscarMarcadores({ a: [{ titulo: 'El [Fecha] y [ ]' }], b: 3, d: null }), [
    { ruta: 'a › 1.º › título', marcador: '[Fecha]' }, { ruta: 'a › 1.º › título', marcador: '[ ]' },
  ]);
  for (const si of ['[Nombre] (opcional)', '[Texto](pendiente)', '[texto]([enlace])', '[2026]', '[Fecha, hora]', '[]']) assert.ok(c.marcadoresEnTexto(si).length, si);
});

test('marcadores: no confunde enlaces de Markdown ni intervalos', () => {
  for (const no of ['[la guía](https://ejemplo.test)', '[inicio](/)', 'entre [0, 1]', '[-1; 1]', '[0,5, 0,9]', '[−3σ, 3σ]', '[0, ∞]', '[95 %, 99 %]', 'sin corchetes']) assert.deepEqual(c.marcadoresEnTexto(no), [], no);
});

test('integrante: sin foto es válido; con foto, el texto alternativo es obligatorio', () => {
  bien(c.validarIntegrantes([persona()]));
  bien(c.validarIntegrantes([persona({ foto: { ruta: '', alt: '' }, area: '', enlaces: [{ texto: '', url: null }] })]));
  bien(c.validarIntegrantes([persona({ foto: { ruta: '/fotos/prueba.jpg', alt: 'Retrato' } })]));
  falla(c.validarIntegrantes([persona({ foto: { ruta: '/fotos/prueba.jpg' } })]), 'integrantes › 1.º › foto › texto alternativo', /falta este dato/);
  falla(c.validarIntegrantes([persona({ foto: { ruta: '/fotos/IMG_1.HEIC', alt: 'Retrato' } })]), 'integrantes › 1.º › foto › ruta', /heic del iPhone/);
});

test('integrante: sin consentimiento se bloquea la publicación, sin contarlo como error', () => {
  for (const consentimiento of [false, undefined, null]) {
    const r = c.validarIntegrantes([persona({ consentimiento })]);
    assert.deepEqual(r.errores, []);
    assert.match(r.bloqueos[0].mensaje, /no ha confirmado/);
    assert.equal(r.publicable, false);
  }
  falla(c.validarIntegrantes([persona({ consentimiento: 'sí' })]), 'integrantes › 1.º › consentimiento', /true/);
});

test('integrante: tipo, enlaces y campos mal escritos', () => {
  falla(c.validarIntegrantes([persona({ tipo: 'profesor' })]), 'integrantes › 1.º › tipo', /directiva, docente/);
  falla(c.validarIntegrantes([persona({ carjo: 'x' })]), 'integrantes › 1.º › carjo', /no existe/);
  bien(c.validarIntegrantes([persona({ enlaces: [{ texto: 'Correo', url: 'mailto:prueba@ejemplo.test' }] })]));
  for (const url of ['javascript:alert(1)', 'http://ejemplo.test', 'ejemplo.test', 'mailto:nada']) {
    falla(c.validarIntegrantes([persona({ enlaces: [{ texto: 'Red', url }] })]), 'integrantes › 1.º › enlaces › 1.º › url', /https/);
  }
});

test('directiva y docentes se separan y se ordenan', () => {
  const g = c.agruparIntegrantes([persona({ nombre: 'B', orden: 2 }), persona({ nombre: 'D', tipo: 'docente' }), persona({ nombre: 'C' }), persona({ nombre: 'A', orden: 2 })]);
  assert.deepEqual(g.directiva.map((p) => p.nombre), ['C', 'A', 'B']);
  assert.deepEqual(g.docentes.map((p) => p.nombre), ['D']);
});

test('reunión: sin fecha es válida y publicable, pero no con hora suelta', () => {
  bien(c.validarReunion({ titulo: '', fecha: '', hora: null, lugar: '' }));
  bien(c.validarReunion({}));
  bien(c.validarReunion(reunion()));
  falla(c.validarReunion(reunion({ fecha: '' })), 'reunión › hora', /sin una fecha/);
  falla(c.validarReunion(reunion({ fecha: '2026-02-30' })), 'reunión › fecha', /exista.*2026-02-30/);
  falla(c.validarReunion(reunion({ hora: '6pm' })), 'reunión › hora', /HH:MM/);
});

test('sitio: datos que faltan o con formato incorrecto', () => {
  bien(c.validarSitio(sitio()));
  falla(c.validarSitio(sitio({ nombre: '  ' })), 'sitio › nombre', /obligatorio/);
  falla(c.validarSitio(sitio({ correo: 'prueba@' })), 'sitio › correo', /nombre@dominio/);
  falla(c.validarSitio(sitio({ instagram: '@club' })), 'sitio › instagram', /https/);
  falla(c.validarSitio(sitio({ descripcion: 'a'.repeat(161) })), 'sitio › descripción', /161.*160/);
});

test('un archivo ausente o con otra forma da un mensaje, no una excepción', () => {
  const r = c.validarContenido({ integrantes: {}, proyectos: [null], actividades: [actividad] });
  falla(r, 'sitio', /grupo de campos/);
  falla(r, 'integrantes', /lista/);
  falla(r, 'proyectos › 1.º', /grupo de campos/);
});

test('los campos que el editor guarda vacíos no son errores', () => {
  bien(c.validarSitio(sitio({ formulario: '', instagram: null, imagenCompartir: { ruta: '', alt: null } })));
  bien(c.validarProyectos([proyecto({ autores: [], enlace: null })]));
  bien(c.validarProyectos([proyecto({ autores: ['', null] })], []));
});

test('sitio y privacidad: los textos de Unirme y del aviso pasan por la misma compuerta', () => {
  falla(c.validarSitio(sitio({ ingreso: { quienes: 'x', tiempo: 'x', responde: 'x' } })), 'sitio › ingreso › plazo', /falta/);
  const r = c.validarPrivacidad({ secciones: [{ titulo: 'Plazo', texto: 'Se guardan [plazo].' }] });
  assert.deepEqual(r.errores, []);
  assert.equal(r.bloqueos.length, 1);
});

test('construcción: los errores detienen siempre; los bloqueos y la dirección, solo al publicar', () => {
  const error = { ruta: 'a', mensaje: 'b' };
  const borrador = { publicar: false, direccion: undefined };
  const produccion = { publicar: true, direccion: 'https://ejemplo.test' };
  assert.doesNotThrow(() => c.comprobarConstruccion({ errores: [], bloqueos: [error] }, borrador));
  assert.doesNotThrow(() => c.comprobarConstruccion({ errores: [], bloqueos: [] }, produccion));
  assert.throws(() => c.comprobarConstruccion({ errores: [error], bloqueos: [] }, borrador), /Hay que corregir/);
  assert.throws(() => c.comprobarConstruccion({ errores: [], bloqueos: [error] }, produccion), /Falta completar/);
  assert.throws(() => c.comprobarConstruccion({ errores: [], bloqueos: [] }, { publicar: true, direccion: '' }), /SITE_URL/);
});

test('limpiar y sinPendientes dejan solo datos utilizables', () => {
  assert.deepEqual(c.limpiar({ a: ' x ', b: '', c: null, d: { e: '' }, f: [{ g: '' }, 'y'], h: false, i: 0 }), { a: 'x', f: ['y'], h: false, i: 0 });
  assert.deepEqual(c.sinPendientes({ fecha: '[Fecha]', hora: '18:00', titulo: '[Título]' }, ['fecha', 'hora']), { hora: '18:00', titulo: '[Título]' });
  assert.equal(c.real('[Correo]'), undefined);
  assert.equal(c.real('prueba@ejemplo.test'), 'prueba@ejemplo.test');
});

test('proyecto: figura con barras, números e identificadores', () => {
  bien(c.validarProyectos([proyecto({ enlace: '' })]));
  const figura = (datos) => proyecto({ figura: { pie: 'Pie.', unidad: 'u', datos } });
  bien(c.validarProyectos([figura([{ etiqueta: 'A', valor: 4.5 }, { etiqueta: '', valor: null }])]));
  for (const datos of [[], [{ etiqueta: '', valor: null }]]) falla(c.validarProyectos([figura(datos)]), 'proyectos › 1.º › figura › datos', /al menos una/);
  for (const valor of ['12', -1, NaN]) falla(c.validarProyectos([figura([{ etiqueta: 'A', valor }])]), 'proyectos › 1.º › figura › datos › 1.º › valor', /número/);
  falla(c.validarProyectos([proyecto({ enlace: 'ejemplo.test' })]), 'proyectos › 1.º › enlace', /https/);
  falla(c.validarProyectos([proyecto(), proyecto()]), 'proyectos › 2.º › id', /otro proyecto/);
});

test('los proyectos de ejemplo detienen la publicación, cada uno', () => {
  const ejemplos = leer('proyectos');
  for (const p of ejemplos) {
    assert.match(p.titulo, /^Ejemplo: /);
    const r = c.validarProyectos([p]);
    assert.deepEqual(r.errores, []);
    assert.equal(r.publicable, false);
  }
});

test('proyecto: pregunta, datos, método y resultado son obligatorios', () => {
  for (const [campo, etiqueta] of [['pregunta', 'pregunta'], ['datos', 'datos'], ['metodo', 'método'], ['resultado', 'resultado']]) {
    falla(c.validarProyectos([proyecto({ [campo]: '' })]), `proyectos › 1.º › ${etiqueta}`, /obligatorio/);
  }
});

test('proyecto: un autor fuera del equipo o sin permiso bloquea la publicación', () => {
  const equipo = [persona({ nombre: 'Con Permiso' }), persona({ nombre: 'Sin Permiso', consentimiento: false })];
  bien(c.validarProyectos([proyecto({ autores: [' Con Permiso '] })], equipo));
  for (const autor of ['Sin Permiso', 'Desconocida']) {
    const r = c.validarProyectos([proyecto({ autores: [autor] })], equipo);
    assert.deepEqual(r.errores, []);
    assert.equal(r.bloqueos[0].ruta, 'proyectos › 1.º › autores › 1.º');
    assert.match(r.bloqueos[0].mensaje, new RegExp(autor));
    assert.equal(r.publicable, false);
  }
  const todo = c.validarContenido({ sitio: sitio(), integrantes: [], reunion: {}, actividades: [], privacidad, proyectos: [proyecto({ autores: ['Desconocida'] })] });
  assert.equal(todo.publicable, false);
});
