// Revisa la web ya construida, sin navegador. Usa la misma variable PUBLICAR que la construcción.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, posix, relative, resolve, sep } from 'node:path';
import { gzipSync } from 'node:zlib';
import sharp from 'sharp';
import { marcadoresEnTexto } from '../src/lib/contenido.mjs';

const DIST = resolve(import.meta.dirname, '../dist');
const PUBLICAR = process.env.PUBLICAR === '1';
const MAX_HTML = 15 * 1024;
const MAX_JS = 10 * 1024;

assert.ok(existsSync(DIST), 'No hay carpeta dist: ejecuta antes npm run build.');
const archivos = readdirSync(DIST, { recursive: true, withFileTypes: true })
  .filter((e) => e.isFile()).map((e) => relative(DIST, join(e.parentPath, e.name)).split(sep).join('/'));
const conjunto = new Set(archivos);
const leer = (ruta) => readFileSync(join(DIST, ruta));

const decodificar = (t) => t.replace(/&#x([\da-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16))).replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, '\u00a0').replace(/&amp;/g, '&');
const atributos = (etiqueta) => Object.fromEntries([...etiqueta.matchAll(/\s([^\s=>"'/]+)(?:="([^"]*)"|='([^']*)'|=([^\s>]+))?/g)].map(([, k, a, b, c]) => [k, decodificar(a ?? b ?? c ?? '')]));

const paginas = archivos.filter((a) => a.endsWith('.html')).map((ruta) => {
  const html = leer(ruta).toString();
  const bloques = [...html.matchAll(/<(script|style)\b([^>]*)>([\s\S]*?)<\/\1>/g)].map(([, tipo, resto, codigo]) => ({ tipo, at: atributos(resto), codigo }));
  const marcado = html.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/g, '');
  const etiquetas = [...html.matchAll(/<([a-z][\w-]*)((?:"[^"]*"|'[^']*'|[^>"'])*)>/g)].map(([, nombre, resto]) => ({ nombre, at: atributos(resto) }));
  return { ruta, url: `/${ruta.replace(/index\.html$/, '')}`, html, marcado, bloques, etiquetas };
});
const ids = (p) => p.etiquetas.map((e) => e.at.id).filter(Boolean);
const ejecutables = (p) => p.bloques.filter((b) => b.tipo === 'script' && !b.at.src && !/json/.test(b.at.type ?? ''));

/** Archivo de dist que sirve una dirección interna, o null si es externa. */
function destino(url, desde) {
  const base = new URL(desde.url, 'https://interno.invalid');
  const canonica = desde.etiquetas.find((e) => e.at.rel === 'canonical')?.at.href;
  const u = new URL(url, base);
  if (u.origin !== base.origin && !(canonica && u.origin === new URL(canonica).origin)) return null;
  const ruta = decodeURIComponent(u.pathname).slice(1);
  return { archivo: ruta === '' || ruta.endsWith('/') ? `${ruta}index.html` : ruta, ancla: decodeURIComponent(u.hash.slice(1)) };
}

test('hay páginas y están todas las previstas', () => {
  for (const p of ['index.html', 'eventos/index.html', 'equipo/index.html', 'unirme/index.html', 'privacidad/index.html', '404.html', 'robots.txt', '_headers', 'sitemap-index.xml']) assert.ok(conjunto.has(p), `falta ${p}`);
});

test('no hay enlaces ni archivos internos rotos', () => {
  const rotos = [];
  for (const p of paginas) {
    const direcciones = p.etiquetas.flatMap(({ nombre, at }) => [
      at.href, at.src,
      ...(at.srcset ?? '').split(',').map((s) => s.trim().split(/\s+/)[0]),
      ...(nombre === 'meta' && at.property === 'og:image' ? [at.content] : []),
    ]).filter((d) => d !== undefined && d !== '' && !/^(mailto|tel|data):/.test(d));
    for (const d of direcciones) {
      const t = destino(d, p);
      if (!t) continue;
      if (!conjunto.has(t.archivo)) rotos.push(`${p.url} → ${d}`);
      else if (t.ancla) {
        const otra = paginas.find((x) => x.ruta === t.archivo);
        if (otra && !ids(otra).includes(t.ancla)) rotos.push(`${p.url} → ${d} (no existe ese punto)`);
      }
    }
    for (const { at } of p.etiquetas) if (at.href === '' || at.href === '#') rotos.push(`${p.url} → enlace vacío`);
  }
  assert.deepEqual(rotos, []);
});

test('cada página tiene un h1, título, descripción, idioma e identificadores únicos', () => {
  for (const p of paginas) {
    const cuenta = (n) => p.etiquetas.filter((e) => e.nombre === n).length;
    assert.equal(cuenta('h1'), 1, `${p.url}: h1`);
    assert.equal(cuenta('main'), 1, `${p.url}: main`);
    assert.match(p.html, /<html lang="es-EC"/, p.url);
    assert.match(p.html, /<title>[^<]+<\/title>/, p.url);
    assert.ok(p.etiquetas.some((e) => e.at.name === 'description' && e.at.content), `${p.url}: descripción`);
    assert.equal(new Set(ids(p)).size, ids(p).length, `${p.url}: identificadores repetidos`);
    const niveles = p.etiquetas.filter((e) => /^h[1-6]$/.test(e.nombre)).map((e) => +e.nombre[1]);
    niveles.forEach((n, i) => assert.ok(i === 0 || n <= niveles[i - 1] + 1, `${p.url}: salta de h${niveles[i - 1]} a h${n}`));
  }
});

test('ninguna palabra queda pegada a un enlace', () => {
  for (const p of paginas) assert.doesNotMatch(p.marcado, /[\p{L}\d]<a\b|<\/a>[\p{L}\d]/u, p.url);
});

test('peso: HTML de 15 KB y JS de 10 KB como máximo, con gzip', (t) => {
  for (const p of paginas) {
    const html = gzipSync(p.html).length;
    // Se siguen también los módulos que importa cada archivo.
    const vistos = new Set();
    const pendientes = p.etiquetas.filter((e) => (e.nombre === 'script' && e.at.src) || e.at.rel === 'modulepreload').map((e) => destino(e.at.src ?? e.at.href, p)?.archivo).filter(Boolean);
    while (pendientes.length) {
      const a = pendientes.pop();
      if (vistos.has(a)) continue;
      vistos.add(a);
      for (const [, r] of leer(a).toString().matchAll(/(?:from|import)\s*\(?["'](\.{1,2}\/[^"']+)["']/g)) pendientes.push(posix.join(posix.dirname(a), r));
    }
    const enLinea = ejecutables(p).map((b) => b.codigo).join('\n');
    const js = [...vistos].reduce((s, a) => s + gzipSync(leer(a)).length, enLinea ? gzipSync(enLinea).length : 0);
    t.diagnostic(`${p.url}  HTML ${(html / 1024).toFixed(1)} KB · JS ${(js / 1024).toFixed(1)} KB`);
    assert.ok(html <= MAX_HTML, `${p.url}: el HTML pesa ${html} bytes`);
    assert.ok(js <= MAX_JS, `${p.url}: el JS pesa ${js} bytes`);
  }
});

test(`noindex y mapa del sitio (${PUBLICAR ? 'publicación' : 'borrador'})`, () => {
  const mapa = archivos.filter((a) => /^sitemap-\d+\.xml$/.test(a)).map((a) => leer(a).toString()).join('');
  assert.doesNotMatch(mapa, /404/);
  for (const p of paginas) {
    const robots = p.etiquetas.find((e) => e.at.name === 'robots')?.at.content ?? '';
    const es404 = p.ruta === '404.html';
    assert.equal(robots.includes('noindex'), !PUBLICAR || es404, `${p.url}: noindex`);
    const canonica = p.etiquetas.find((e) => e.at.rel === 'canonical')?.at.href;
    if (es404) assert.equal(canonica, undefined);
    else {
      assert.equal(new URL(canonica).pathname, p.url);
      assert.ok(mapa.includes(`<loc>${canonica}</loc>`), `${p.url} no está en el mapa`);
      if (PUBLICAR) assert.notEqual(new URL(canonica).hostname, 'example.pages.dev');
    }
  }
});

test('los marcadores no llegan a enlaces, fechas ni datos estructurados, y al publicar no queda ninguno', () => {
  for (const p of paginas) {
    for (const { at } of p.etiquetas) for (const campo of ['href', 'src', 'srcset', 'datetime', 'id']) assert.deepEqual(marcadoresEnTexto(at[campo] ?? ''), [], `${p.url}: ${campo}`);
    for (const b of p.bloques.filter((x) => x.at.type === 'application/ld+json')) {
      const textos = [];
      JSON.parse(b.codigo, (_, v) => { if (typeof v === 'string') textos.push(v); return v; });
      assert.deepEqual(textos.flatMap(marcadoresEnTexto), [], `${p.url}: datos estructurados`);
    }
    if (PUBLICAR) assert.deepEqual(marcadoresEnTexto(decodificar(p.marcado)), [], p.url);
  }
  for (const a of archivos.filter((x) => x.endsWith('.ics'))) assert.match(leer(a).toString(), /^BEGIN:VCALENDAR\r\n[\s\S]*\r\nEND:VCALENDAR\r\n$/, a);
});

test('la política de seguridad permite cada bloque en línea y solo esos', () => {
  for (const p of paginas) {
    const politica = p.etiquetas.find((e) => e.at['http-equiv']?.toLowerCase() === 'content-security-policy')?.at.content;
    assert.ok(politica, `${p.url}: no tiene política`);
    const de = (n) => politica.split(';').map((d) => d.trim()).find((d) => d.startsWith(`${n} `)) ?? '';
    const huella = (codigo) => `'sha256-${createHash('sha256').update(codigo.replace(/\r\n?/g, '\n')).digest('base64')}'`;
    const guiones = de('script-src-elem') || de('script-src');
    const estilos = de('style-src-elem') || de('style-src');
    assert.ok(!/unsafe-inline/.test(guiones + estilos), `${p.url}: unsafe-inline anula las huellas`);
    for (const b of ejecutables(p)) assert.ok(guiones.includes(huella(b.codigo)), `${p.url}: script sin huella: ${b.codigo.slice(0, 60)}`);
    for (const b of p.bloques.filter((x) => x.tipo === 'style')) assert.ok(estilos.includes(huella(b.codigo)), `${p.url}: estilo sin huella`);
    for (const { nombre, at } of p.etiquetas) {
      if ('style' in at) assert.match(de('style-src-attr'), /'unsafe-inline'/, `${p.url}: atributo style bloqueado`);
      assert.ok(!Object.keys(at).some((k) => /^on[a-z]+$/.test(k)), `${p.url}: <${nombre}> usa un atributo on…, que la política bloquea`);
    }
  }
});

test('imágenes: sin metadatos, con tamaño declarado y sin originales publicados', async () => {
  const usadas = paginas.map((p) => p.html).join('');
  // Las que pide el CSS o el JS externo también cuentan como usadas.
  const codigo = archivos.filter((a) => /\.(css|m?js)$/.test(a)).map((a) => leer(a).toString()).join('');
  for (const a of archivos.filter((x) => /^_astro\/.*\.(jpe?g|png|webp|avif)$/i.test(x))) {
    assert.ok((usadas + codigo).includes(posix.basename(a)), `${a} se publica pero ninguna página la usa: puede ser una foto original con su ubicación.`);
    const { exif, xmp } = await sharp(join(DIST, a)).metadata();
    assert.ok(!exif && !xmp, `${a} conserva metadatos.`);
  }
  for (const p of paginas) for (const { at } of p.etiquetas.filter((e) => e.nombre === 'img')) {
    assert.ok(at.width && at.height, `${p.url}: ${at.src} sin tamaño`);
    assert.ok('alt' in at, `${p.url}: ${at.src} sin texto alternativo`);
    assert.ok(statSync(join(DIST, destino(at.src, p).archivo)).size <= 100 * 1024, `${p.url}: ${at.src} pasa de 100 KB`);
  }
});
