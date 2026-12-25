// Mide y revisa la web ya construida (dist/) con un solo Chrome sin ventana. Antes: npm run build.
//
//   node pruebas/movil.mjs fluidez [ancho=390] [--freno=4]   carga y desplazamiento de la escena (hitos M2 y M3)
//   node pruebas/movil.mjs vistas <carpeta> [--ancho=390] [--solo=inicio|interiores]   capturas, fuera del repositorio
//   node pruebas/movil.mjs revision [--ancho=390]   desbordes, letra, zonas pulsables, errores y política de seguridad (M1 y M6)
//
// Las cifras con freno son una aproximación: el freno solo ralentiza el procesador de esta computadora y no
// imita la gráfica, la memoria ni el calor de un celular real. M3 y M5 se confirman en los teléfonos.
// Cada orden se corta a los 55 s y cierra siempre el navegador y el servidor.
import { chromium } from '@playwright/test';
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { parseArgs } from 'node:util';

const RAIZ = resolve(import.meta.dirname, '..');
const DIST = join(RAIZ, 'dist');
const LIMITE = 55_000;
const ALTOS = { 320: 640, 360: 740, 390: 844, 430: 932, 1280: 800 };
const TIPOS = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.avif': 'image/avif', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon',
  '.woff2': 'font/woff2', '.ics': 'text/calendar; charset=utf-8', '.xml': 'application/xml', '.txt': 'text/plain; charset=utf-8', '.json': 'application/json',
};
// Límites de src/lib/escena.ts, en fracción del recorrido (allí el avance va de 0 a 4,2).
const TRAMOS = [['cruce', 0.85 / 4.2], ['giro', 2.1 / 4.2], ['encuesta', 3.58 / 4.2], ['regreso', 1]];
const ANCHOS_REVISION = [320, 360, 390, 430, 1280];
const SECCIONES = ['proxima', 'equipo', 'actividades', 'unirse'];

const espera = (ms) => new Promise((listo) => setTimeout(listo, ms));
const cifra = (n, d = 1) => n.toFixed(d).replace('.', ',');
class Aviso extends Error {}

// ---------- Servidor ----------

function servir() {
  const servidor = createServer((pedido, respuesta) => {
    const envia = (estado, archivo) => {
      respuesta.writeHead(estado, { 'Content-Type': TIPOS[extname(archivo).toLowerCase()] ?? 'application/octet-stream', 'X-Content-Type-Options': 'nosniff' });
      respuesta.end(readFileSync(archivo));
    };
    try {
      const ruta = decodeURIComponent(new URL(pedido.url, 'http://interno.invalid').pathname);
      const archivo = resolve(DIST, `.${ruta}${ruta.endsWith('/') ? 'index.html' : ''}`);
      if (archivo.startsWith(DIST + sep) && existsSync(archivo) && statSync(archivo).isFile()) return envia(200, archivo);
      envia(404, join(DIST, '404.html'));
    } catch {
      if (!respuesta.headersSent) respuesta.writeHead(400);
      respuesta.end();
    }
  });
  return new Promise((listo, falla) => {
    servidor.once('error', falla);
    servidor.listen(0, '127.0.0.1', () => listo(servidor));
  });
}

/** Direcciones de todas las páginas de dist; la 404 se visita con una que no existe. */
const paginas = () => readdirSync(DIST, { recursive: true }).map((r) => r.split(sep).join('/')).filter((r) => r.endsWith('.html'))
  .map((r) => (r === '404.html' ? '/no-existe/' : `/${r.replace(/index\.html$/, '')}`)).sort();

const contexto = (navegador, ancho, densidad, mas = {}) => navegador.newContext({
  viewport: { width: ancho, height: ALTOS[ancho] ?? 844 }, deviceScaleFactor: densidad, isMobile: ancho < 700, hasTouch: ancho < 700, locale: 'es-EC', ...mas,
});

/**
 * Principio y recorrido de la escena, en px. `viva`: tiene la vista fija; sin ella son dos partes apiladas.
 * `lista`: src/lib/escena.ts terminó de prepararla y muestra su cuenta. Null si la página no la tiene.
 */
const medirEscena = (page) => page.evaluate(() => {
  const e = document.querySelector('[data-escena]');
  if (!e) return null;
  const r = e.getBoundingClientRect();
  return { inicio: r.top + scrollY, recorrido: r.height - innerHeight, pantalla: innerHeight,
    viva: document.documentElement.classList.contains('escena-viva'), lista: !e.querySelector('.es-cuenta')?.hidden };
});
async function escenaViva(page) {
  let e = await medirEscena(page);
  for (let i = 0; e && !e.lista && i < 12; i++) { await espera(250); e = await medirEscena(page); }
  if (!e) throw new Aviso('Inicio no tiene [data-escena]: dist es antiguo. Ejecuta npm run build.');
  if (!e.viva || !e.lista) throw new Aviso('La escena no arrancó, así que no hay nada que medir: mira los errores con «revision».');
  return e;
}
const irA = (page, y) => page.evaluate((top) => scrollTo({ top, behavior: 'instant' }), y);

// ---------- fluidez ----------

/** Se instala antes de cargar la página. */
function instalarMedidas() {
  const m = { largas: [], cls: 0, lcp: 0, fcp: 0, cuadros: [] }, observadores = [];
  let graba = false;
  const mira = (type, anota) => {
    const o = new PerformanceObserver((l) => l.getEntries().forEach(anota));
    o.observe({ type, buffered: true });
    observadores.push([o, anota]);
  };
  mira('longtask', (e) => m.largas.push([e.startTime, e.duration]));
  mira('layout-shift', (e) => { if (!e.hadRecentInput) m.cls += e.value; });
  mira('largest-contentful-paint', (e) => { m.lcp = e.startTime; });
  mira('paint', (e) => { if (e.name === 'first-contentful-paint') m.fcp = e.startTime; });
  const cuadro = (t) => { if (!graba) return; m.cuadros.push([t, scrollY]); requestAnimationFrame(cuadro); };
  window.__movil = {
    lee() { observadores.forEach(([o, anota]) => o.takeRecords().forEach(anota)); return m; },
    empieza() { m.cuadros = []; if (!graba) { graba = true; requestAnimationFrame(cuadro); } },
    termina() { graba = false; return this.lee(); },
  };
}

async function gesto(page, cdp, distancia, tactil) {
  const { width, height } = page.viewportSize();
  let reloj;
  const tope = new Promise((_, falla) => { reloj = setTimeout(() => falla(new Error('el gesto no terminó')), 10_000); });
  const hecho = cdp.send('Input.synthesizeScrollGesture', {
    x: Math.round(width / 2), y: Math.round(height * 0.75), yDistance: -Math.round(distancia), xDistance: 0,
    speed: 1200, preventFling: true, gestureSourceType: tactil ? 'touch' : 'mouse',
  });
  hecho.catch(() => {});
  try { await Promise.race([hecho, tope]); } finally { clearTimeout(reloj); }
}
async function rueda(page, distancia) {
  const { width, height } = page.viewportSize(), t0 = performance.now();
  await page.mouse.move(width / 2, height / 2);
  for (let dado = 0; dado < distancia;) {
    const paso = Math.min(distancia, (performance.now() - t0) * 1.2) - dado;
    if (paso >= 1) { await page.mouse.wheel(0, paso); dado += paso; }
    if (distancia - dado < 1) break;
    await espera(8);
  }
}

/** Recorre la escena y comprueba que la página se movió: si no, los cuadros saldrían perfectos sin medir nada. */
async function recorrer(page, cdp, escena, tactil) {
  const fin = escena.inicio + escena.recorrido;
  const intentos = [[tactil ? 'gesto táctil' : 'rueda (gesto)', () => gesto(page, cdp, fin + 20, tactil)], ['rueda (alternativa)', () => rueda(page, fin + 20)]];
  for (const [nombre, mueve] of intentos) {
    await irA(page, 0);
    await espera(400);
    await page.evaluate(() => window.__movil.empieza());
    await mueve().catch((e) => console.log(`  ${nombre}: ${e.message.split('\n')[0]}`));
    await espera(400);
    const datos = await page.evaluate(() => window.__movil.termina());
    if ((datos.cuadros.at(-1)?.[1] ?? 0) >= escena.inicio + escena.recorrido * 0.97) return { nombre, datos };
    console.log(`  El ${nombre} no llegó al final de la escena.`);
  }
  throw new Aviso('No se pudo recorrer la escena: no hay cifras de fluidez.');
}

const mediana = (v) => { const o = [...v].sort((a, b) => a - b), k = o.length >> 1; return !o.length ? NaN : o.length % 2 ? o[k] : (o[k - 1] + o[k]) / 2; };
function resumir(intervalos, largas) {
  const o = [...intervalos].sort((a, b) => a - b);
  return {
    cuadros: o.length, mediana: mediana(o), p95: o[Math.max(0, Math.ceil(o.length * 0.95) - 1)] ?? NaN, maximo: o.at(-1) ?? NaN,
    lentos: o.length ? (100 * o.filter((x) => x > 33).length) / o.length : NaN, largas: largas.length, peor: Math.max(0, ...largas),
  };
}

function analizar({ cuadros, largas }, { inicio, recorrido }) {
  // Solo cuenta desde el cuadro en que empieza a moverse hasta el último movimiento.
  const primero = Math.max(1, cuadros.findIndex(([, y]) => y > cuadros[0][1] + 0.5));
  const ultimo = cuadros.findLastIndex(([, y], i) => i > 0 && y !== cuadros[i - 1][1]);
  const partes = TRAMOS.map(() => ({ intervalos: [], largas: [] }));
  const parte = (y) => { const a = (y - inicio) / recorrido, i = TRAMOS.findIndex(([, hasta]) => a <= hasta); return partes[i < 0 ? partes.length - 1 : i]; };
  for (let i = primero; i <= ultimo; i++) parte(cuadros[i][1]).intervalos.push(cuadros[i][0] - cuadros[i - 1][0]);
  for (const [t, dura] of largas) {
    if (t + dura < cuadros[primero - 1][0] || t > cuadros[ultimo][0]) continue;
    // Pertenece al primer cuadro que retrasó.
    parte((cuadros.find(([c], i) => i >= primero && c >= t) ?? cuadros[ultimo])[1]).largas.push(dura);
  }
  return {
    total: resumir(partes.flatMap((p) => p.intervalos), partes.flatMap((p) => p.largas)),
    ...Object.fromEntries(partes.map((p, i) => [TRAMOS[i][0], resumir(p.intervalos, p.largas)])),
  };
}

async function fluidez(navegador, base, { ancho, freno }) {
  const escritorio = ancho >= 700, pasadas = [];
  console.log(`Inicio a ${escritorio ? '1280 × 800, con rueda' : `${ancho} × ${ALTOS[ancho] ?? 844}, táctil`}; procesador frenado ${cifra(freno, freno % 1 ? 1 : 0)} veces; 3 pasadas.`);
  for (let i = 1; i <= 3; i++) {
    const ctx = await contexto(navegador, escritorio ? 1280 : ancho, escritorio ? 1 : 3);
    const page = await ctx.newPage(), cdp = await ctx.newCDPSession(page);
    await page.addInitScript(instalarMedidas);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: freno });
    await page.goto(base);
    await espera(1500); // La escena se prepara después de cargar.
    const escena = await escenaViva(page);
    const carga = await page.evaluate(() => window.__movil.lee());
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: freno }); // Por si se perdió al navegar.
    const { nombre, datos } = await recorrer(page, cdp, escena, !escritorio);
    pasadas.push({ carga, clsTotal: datos.cls, tramos: analizar(datos, escena) });
    console.log(`  Pasada ${i}: ${nombre}, ${Math.round(escena.recorrido)} px.`);
    await ctx.close();
  }

  const med = (f) => mediana(pasadas.map(f)), peor = (f) => Math.max(...pasadas.map(f));
  const peorTarea = (p) => Math.max(0, ...p.carga.largas.map(([, d]) => d));
  console.log('\nCarga (mediana de 3)');
  console.log(`  FCP ${Math.round(med((p) => p.carga.fcp))} ms · LCP ${Math.round(med((p) => p.carga.lcp))} ms · CLS ${cifra(med((p) => p.carga.cls), 3)} (con el recorrido, ${cifra(med((p) => p.clsTotal), 3)})`);
  console.log(`  Tareas de más de 50 ms: ${med((p) => p.carga.largas.length)}; la más larga, ${Math.round(med(peorTarea))} ms (peor pasada, ${Math.round(peor(peorTarea))} ms)`);

  console.log('\nRecorrido de la escena (mediana de 3, en ms)');
  const fila = (c) => console.log(`  ${c[0].padEnd(10)}${c.slice(1).map((x) => String(x).padStart(10)).join('')}`);
  fila(['tramo', 'cuadros', 'mediana', 'p95', 'máximo', '% > 33', 'tareas', 'peor']);
  const de = (tramo, campo) => med((p) => p.tramos[tramo][campo]);
  for (const t of ['total', ...TRAMOS.map(([n]) => n)]) {
    fila([t, Math.round(de(t, 'cuadros')), ...['mediana', 'p95', 'maximo', 'lentos'].map((k) => cifra(de(t, k))), de(t, 'largas'), Math.round(de(t, 'peor'))]);
  }

  const di = (bien, texto) => console.log(`  ${bien ? 'cumple   ' : 'NO CUMPLE'}  ${texto}`);
  console.log(`\nHitos${freno === 4 ? '' : ' (piden un freno de 4: esta medida no los decide)'}`);
  di(peor(peorTarea) <= 50, `M2: ninguna tarea de más de 50 ms al cargar (peor: ${Math.round(peor(peorTarea))})`);
  di(peor((p) => p.clsTotal) <= 0.05, `M2: CLS de 0,05 o menos (peor: ${cifra(peor((p) => p.clsTotal), 3)})`);
  di(Math.round(de('total', 'mediana') * 10) <= 167, `M3: mediana de 16,7 ms o menos (${cifra(de('total', 'mediana'))})`);
  di(de('total', 'lentos') < 5, `M3: menos del 5 % por encima de 33 ms (${cifra(de('total', 'lentos'))} %)`);
  console.log('  no medido  M2: que la portada se lea antes que la escena · M3: sin tirones a la vista en el iPhone');
}

// ---------- vistas ----------

/** Espera a que actúen las entradas y las lleva a su final, para no capturar a medias. */
async function asentar(page, ms = 250) {
  await espera(ms);
  await page.evaluate(() => document.getAnimations().forEach((a) => { try { a.finish(); } catch { /* sin final */ } }));
  await espera(100);
}

async function vistas(navegador, base, { carpeta, anchos, solo }) {
  mkdirSync(carpeta, { recursive: true });
  const detalle = paginas().find((r) => /^\/eventos\/[^/]+\/$/.test(r));
  if (!detalle) console.log('No hay ninguna página de detalle de evento.');
  const interiores = [['eventos', '/eventos/'], ...(detalle ? [['evento', detalle]] : []), ['equipo', '/equipo/'], ['unirme', '/unirme/'], ['privacidad', '/privacidad/'], ['404', '/no-existe/']];
  let hechas = 0;
  for (const ancho of anchos) {
    const ctx = await contexto(navegador, ancho, ancho < 700 ? 2 : 1), page = await ctx.newPage();
    const foto = async (nombre, mas) => { await page.screenshot({ path: join(carpeta, `${ancho}-${nombre}.png`), ...mas }); hechas++; };
    if (solo !== 'interiores') {
      await page.goto(base);
      await asentar(page, 700);
      const { inicio, recorrido, pantalla } = await escenaViva(page);
      for (const a of [0, 0.25, 0.5, 0.75, 0.95]) {
        await irA(page, a ? inicio + recorrido * a : 0);
        await asentar(page, 550);
        await foto(`inicio-escena-${String(a * 100).padStart(2, '0')}`);
      }
      for (const id of SECCIONES) {
        const caja = await page.evaluate((i) => {
          const e = document.getElementById(i), r = (e?.closest('section') ?? e)?.getBoundingClientRect();
          return r ? { y: r.top + scrollY, alto: r.height } : null;
        }, id);
        if (!caja) { console.log(`Aviso: en Inicio falta #${id}.`); continue; }
        // Una captura por pantalla; se omite la última si solo asoma un resto.
        const partes = Math.min(4, Math.max(1, Math.ceil(caja.alto / pantalla - 0.15)));
        for (let p = 0; p < partes; p++) {
          await irA(page, caja.y + p * pantalla);
          await asentar(page);
          await foto(`inicio-${id}${partes > 1 ? `-${p + 1}` : ''}`);
        }
      }
    }
    if (solo !== 'inicio') for (const [nombre, ruta] of interiores) {
      await page.goto(new URL(ruta, base).href);
      // Se recorre antes: lo que entra al bajar saldría en blanco en la captura completa.
      const alto = await page.evaluate(() => document.documentElement.scrollHeight), paso = page.viewportSize().height;
      for (let y = paso; y < alto; y += paso) { await irA(page, y); await espera(60); }
      await irA(page, 0);
      await asentar(page);
      await foto(nombre, { fullPage: true });
    }
    await ctx.close();
  }
  console.log(`${hechas} capturas en ${carpeta}`);
}

// ---------- revision ----------

/** Se ejecuta dentro de la página, también sin JavaScript: no puede usar temporizadores ni promesas. */
function examinar(soloDesborde) {
  const raiz = document.documentElement, ancho = raiz.clientWidth, fallos = [];
  const nombre = (e) => {
    const texto = (e.textContent || e.getAttribute('aria-label') || '').replace(/\s+/g, ' ').trim().slice(0, 40);
    const clases = [...e.classList].filter((c) => !c.startsWith('astro-')).map((c) => `.${c}`).join('');
    return `<${e.localName}${clases}>${texto ? ` «${texto}»` : ''}`;
  };
  const visible = (e) => e.checkVisibility({ visibilityProperty: true });
  const recorta = (e) => getComputedStyle(e).overflowX !== 'visible';

  const sobra = raiz.scrollWidth - ancho, oculto = recorta(raiz) || recorta(document.body);
  if (sobra > 0) fallos.push(['Desborde horizontal', 'la página es más ancha que la pantalla', `${sobra} px`]);
  if (sobra > 0 || oculto) {
    const sale = (e) => e.getBoundingClientRect().right > ancho + 1;
    const dentroDeRecorte = (e) => { for (let p = e.parentElement; p && p !== document.body; p = p.parentElement) if (recorta(p)) return true; return false; };
    // Si html o body recortan, el desborde no se nota en scrollWidth: ahí importa el texto que se corta.
    [...document.body.querySelectorAll('*')].filter((e) => visible(e) && sale(e) && !dentroDeRecorte(e) && (sobra > 0 || e.textContent.trim()))
      .filter((e, _, todos) => !todos.includes(e.parentElement)).slice(0, 6)
      .forEach((e) => fallos.push(['Desborde horizontal', `sobresale ${nombre(e)}`, `${Math.round(e.getBoundingClientRect().right - ancho)} px`]));
  }
  if (soloDesborde) return fallos;

  // La opacidad no cuenta: lo que aún no ha entrado también se leerá.
  const vistos = new Set(), textos = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (textos.nextNode()) {
    const e = textos.currentNode.parentElement;
    if (!textos.currentNode.data.trim() || vistos.has(e)) continue;
    vistos.add(e);
    if (e.closest('script,style,noscript,template,.solo-lector,svg title,svg desc') || !visible(e)) continue;
    const matriz = e instanceof SVGGraphicsElement ? e.getScreenCTM() : null;
    const px = parseFloat(getComputedStyle(e).fontSize) * (matriz ? Math.hypot(matriz.a, matriz.b) : 1);
    if (px < 15.95) fallos.push(['Texto de menos de 16 px', nombre(e), `${px.toFixed(1)} px`]);
  }

  for (const e of document.querySelectorAll('a[href],button,summary,[role=button]')) {
    const caja = e.getBoundingClientRect();
    if (!visible(e) || caja.width <= 1 || caja.height <= 1 || e.closest('.solo-lector')) continue;
    // Un enlace en medio de una frase queda fuera; uno que está solo en su párrafo, no.
    const bloque = e.closest('p,li,dd,td,blockquote');
    if (bloque && getComputedStyle(e).display === 'inline') {
      let resto = '';
      if (bloque.localName === 'p') { const copia = bloque.cloneNode(true); copia.querySelectorAll('a,button').forEach((x) => x.remove()); resto = copia.textContent; }
      else resto = [...bloque.childNodes].filter((n) => n.nodeType === 3).map((n) => n.data).join('');
      if (/\p{L}/u.test(resto)) continue;
    }
    // La zona pulsable puede ampliarse con un ::before o ::after superpuesto.
    const alto = Math.max(caja.height, ...['::before', '::after'].map((s) => { const c = getComputedStyle(e, s); return c.content !== 'none' && c.position === 'absolute' ? parseFloat(c.height) || 0 : 0; }));
    if (alto < 43.5) fallos.push(['Zona pulsable de menos de 44 px de alto', nombre(e), `${alto.toFixed(1)} px`]);
  }
  return fallos;
}

/** Lo que debe verse en Inicio sin JavaScript y con movimiento reducido. Devuelve lo que falta. */
function faltaEsencial() {
  const seVe = (e) => {
    if (!e || e.closest('.solo-lector') || !e.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return false;
    for (let p = e; p; p = p.parentElement) if (getComputedStyle(p).clipPath.startsWith('inset(100%')) return false;
    const r = e.getBoundingClientRect();
    return r.width > 2 && r.height > 2 && r.left < document.documentElement.clientWidth && r.right > 0;
  };
  const falta = seVe(document.querySelector('h1')) ? [] : ['el h1'];
  for (const [cifras, patron] of [['9,8', /(?<![\d,])9,8(?!\d)/], ['4,9', /(?<![\d,])4,9(?!\d)/], ['2,5', /(?<![\d,])2,5(?!\d)/]]) {
    const textos = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let hay = false;
    while (!hay && textos.nextNode()) hay = patron.test(textos.currentNode.data) && seVe(textos.currentNode.parentElement);
    if (!hay) falta.push(`el margen «${cifras}»`);
  }
  return falta;
}

async function revision(navegador, base, { ancho: solo }, estado) {
  const grupos = new Map(), rutas = paginas();
  const anota = (grupo, que, medida, lugar) => {
    if (!grupos.has(grupo)) grupos.set(grupo, new Map());
    const g = grupos.get(grupo);
    if (!g.has(que)) g.set(que, new Map());
    // Solo cuenta una vez por lugar, aunque se mire en varios puntos de la página.
    if (!g.get(que).has(lugar)) g.get(que).set(lugar, medida);
  };
  let visitas = 0;
  const modos = [
    ...ANCHOS_REVISION.map((ancho) => ({ ancho, nombre: `${ancho}` })),
    { ancho: 390, nombre: '390 con texto al 200 %', doble: true },
    { ancho: 390, nombre: '390 con movimiento reducido', esencial: true, opciones: { reducedMotion: 'reduce' } },
    { ancho: 390, nombre: '390 sin JavaScript', esencial: true, sinJs: true, opciones: { javaScriptEnabled: false } },
  ].filter((m) => !solo || m.ancho === solo);
  // También sirve si se corta por tiempo: enseña lo encontrado hasta entonces.
  estado.alCerrar = () => {
    let total = 0;
    for (const [grupo, casos] of grupos) {
      console.log(`\n${grupo}`);
      for (const [que, lugares] of casos) {
        total++;
        const lista = [...lugares].map(([lugar, medida]) => (medida ? `${lugar} (${medida})` : lugar));
        console.log(`  - ${que}\n      ${lista.slice(0, 8).join(' · ')}${lista.length > 8 ? ` · y ${lista.length - 8} más` : ''}`);
      }
    }
    console.log(`\n${visitas} de ${modos.length * rutas.length} visitas (${rutas.length} páginas): ${total ? `${total} fallos distintos.` : 'sin fallos.'}`);
    if (total) process.exitCode = 1;
  };

  for (const { ancho, nombre, doble, esencial, sinJs, opciones } of modos) {
    const ctx = await contexto(navegador, ancho, 1, opciones);
    await ctx.addInitScript(() => {
      window.__politica = [];
      addEventListener('securitypolicyviolation', (e) => window.__politica.push(`${e.effectiveDirective} bloqueó ${e.blockedURI || 'un bloque en línea'}`));
    });
    for (const ruta of rutas) {
      const page = await ctx.newPage(), lugar = `${ruta} a ${nombre}`;
      page.on('pageerror', (e) => anota('Error de JavaScript', e.message.split('\n')[0], '', lugar));
      page.on('console', (m) => {
        if (m.type() !== 'error') return;
        const de = m.location().url && URL.canParse(m.location().url) ? new URL(m.location().url).pathname : '';
        if (m.text().includes('404') && ['/no-existe/', '/favicon.ico'].includes(de)) return;
        anota(/content.security.policy/i.test(m.text()) ? 'Política de seguridad' : 'Error en la consola', `${m.text().split('\n')[0].slice(0, 200)}${de && de !== ruta ? ` [${de}]` : ''}`, '', lugar);
      });
      if (doble) await (await ctx.newCDPSession(page)).send('Page.setFontSizes', { fontSizes: { standard: 32 } });
      const respuesta = await page.goto(new URL(ruta, base).href), debe = ruta === '/no-existe/' ? 404 : 200;
      if (respuesta?.status() !== debe) anota('Estado inesperado', `${respuesta?.status()} en vez de ${debe}`, '', lugar);
      // Si la página fija su tamaño raíz, el ajuste del navegador no la cambia: se fuerza.
      if (doble) await page.evaluate(() => { if (parseFloat(getComputedStyle(document.documentElement).fontSize) < 31) document.documentElement.style.fontSize = '200%'; });
      await espera(100);

      const mirar = async () => { for (const [grupo, que, medida] of await page.evaluate(examinar, !!doble)) anota(grupo, que, medida, lugar); };
      await mirar();
      if (ruta === '/') {
        const escena = await medirEscena(page);
        if (!escena) anota('Escena', 'Inicio no tiene [data-escena]: ¿dist es antiguo?', '', lugar);
        // Los controles de la escena solo existen a mitad del recorrido.
        else if (escena.viva && !esencial) for (const a of [0.35, 0.7]) {
          await irA(page, escena.inicio + escena.recorrido * a);
          await espera(400);
          await mirar();
        } else if (!esencial && !doble) anota('Escena', 'no arrancó: quedan las dos partes apiladas', '', lugar);
        if (esencial) for (const que of await page.evaluate(faltaEsencial)) anota('Contenido esencial que no se ve', que, '', lugar);
      }
      // Al final y un poco hacia arriba aparece la barra; se mira también con su índice abierto.
      if (ruta === '/' && !sinJs) {
        const fin = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
        await irA(page, fin);
        await espera(120);
        await irA(page, Math.max(0, fin - 200));
        await espera(150);
        await page.evaluate(() => { const d = document.querySelector('[data-barra] details'); if (d) d.open = true; });
        await espera(50);
        await mirar();
      }
      if (!sinJs) for (const v of await page.evaluate(() => window.__politica)) anota('Política de seguridad', v, '', lugar);
      visitas++;
      await page.close();
    }
    await ctx.close();
  }
}

// ---------- Arranque ----------

function leerOrden() {
  const uso = 'Uso: node pruebas/movil.mjs fluidez [ancho] [--freno=4] | vistas <carpeta> [--ancho=390] [--solo=inicio|interiores] | revision [--ancho=390]';
  const mal = (m) => { throw new Aviso(`${m}\n${uso}`); };
  let leido;
  try {
    leido = parseArgs({ allowPositionals: true, options: { freno: { type: 'string' }, ancho: { type: 'string' }, solo: { type: 'string' } } });
  } catch { mal('Opción desconocida o sin valor.'); }
  const { values: v, positionals: [orden, dato, ...resto] } = leido;
  const numero = (texto, nombre, min, max) => { const n = Number(texto); return n >= min && n <= max ? n : mal(`${nombre} debe ser un número entre ${min} y ${max}.`); };
  const admite = (...claves) => { for (const k of Object.keys(v)) if (!claves.includes(k)) mal(`--${k} no sirve con «${orden}».`); };
  if (resto.length) mal('Sobran datos.');
  if (orden === 'fluidez') {
    admite('freno');
    return [fluidez, { ancho: Math.round(numero(dato ?? 390, 'El ancho', 280, 4000)), freno: numero(v.freno ?? 4, 'El freno', 1, 20) }];
  }
  if (orden === 'vistas') {
    admite('ancho', 'solo');
    if (!dato) mal('Falta la carpeta de las capturas.');
    const carpeta = resolve(dato), desde = relative(RAIZ, carpeta);
    if (desde !== '..' && !desde.startsWith(`..${sep}`) && !isAbsolute(desde)) mal('La carpeta debe estar fuera del repositorio.');
    if (v.solo && !['inicio', 'interiores'].includes(v.solo)) mal('--solo admite inicio o interiores.');
    return [vistas, { carpeta, solo: v.solo, anchos: v.ancho ? [Math.round(numero(v.ancho, 'El ancho', 280, 4000))] : [320, 390, 1280] }];
  }
  if (orden === 'revision') {
    admite('ancho');
    if (dato) mal('El ancho de «revision» se indica con --ancho.');
    if (v.ancho && !ANCHOS_REVISION.includes(Number(v.ancho))) mal(`El ancho debe ser uno de estos: ${ANCHOS_REVISION.join(', ')}.`);
    return [revision, { ancho: Number(v.ancho ?? 0) }];
  }
  return mal(orden ? `No existe la orden «${orden}».` : 'Falta la orden.');
}

let servidor, navegador, reloj;
const estado = { alCerrar: () => {} };
try {
  const [orden, opciones] = leerOrden();
  if (!existsSync(join(DIST, 'index.html')) || !existsSync(join(DIST, '404.html'))) throw new Aviso('No hay una web construida en dist: ejecuta antes npm run build.');
  const corte = new Promise((_, falla) => { reloj = setTimeout(() => falla(new Aviso('Se pasó de 55 s y se cortó: el resultado está incompleto. Con «vistas» y «revision», repite por partes con --ancho.')), LIMITE); });
  const trabajo = (async () => {
    servidor = await servir();
    navegador = await chromium.launch({ channel: 'chrome', headless: true, timeout: 20_000 });
    await orden(navegador, `http://127.0.0.1:${servidor.address().port}/`, opciones, estado);
  })();
  trabajo.catch(() => {}); // Si se corta por tiempo, falla después al cerrarse el navegador.
  await Promise.race([trabajo, corte]);
} catch (e) {
  console.error(e instanceof Aviso ? e.message : e);
  process.exitCode = 1;
} finally {
  clearTimeout(reloj);
  estado.alCerrar();
  await Promise.race([navegador?.close().catch(() => {}), espera(4000)]);
  servidor?.closeAllConnections();
  servidor?.close();
  // Playwright cierra a la fuerza el navegador que quede al salir.
  process.exit();
}
