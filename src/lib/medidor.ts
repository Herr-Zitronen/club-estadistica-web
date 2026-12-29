// Diagnóstico temporal de fluidez: solo se carga con «?medir» en la dirección. Quitar al cerrar la medición.
// Mide el intervalo entre cuadros mientras la página se desplaza o se anima, separado por la sección que está
// en el centro de la pantalla. «?sin=a,b» apaga partes sospechosas para comparar.
const APAGAR: Record<string, string> = {
  lienzos: 'canvas{visibility:hidden!important}',
  relieve: '[data-relieve],[data-relieve] *{filter:none!important;mix-blend-mode:normal!important}',
  sombras: '*,::before,::after{box-shadow:none!important}',
  entradas: '[data-titular],[data-entra]{opacity:1!important;transform:none!important}.titular>span{animation:none!important}',
  // Las curvas entre bloques se redibujan con el desplazamiento (Divisor.astro).
  bordes: '.borde path{animation:none!important;transform:scaleY(.7)!important}',
};
const sin = (new URLSearchParams(location.search).get('sin') ?? '').split(',').filter((s) => s in APAGAR);

// Hoja construida desde JavaScript: la política de seguridad no la bloquea, como sí haría con <style>.
const hoja = new CSSStyleSheet();
hoja.replaceSync(sin.map((s) => APAGAR[s]).join(''));
document.adoptedStyleSheets = [hoja];
// Ocultos no basta: se anulan también las órdenes de dibujo.
if (sin.includes('lienzos')) {
  for (const { prototype } of [CanvasRenderingContext2D, WebGLRenderingContext]) {
    for (const m of ['clearRect', 'fill', 'fillRect', 'stroke', 'drawImage', 'clear', 'drawArrays']) if (m in prototype) Object.assign(prototype, { [m]() {} });
  }
}

const secciones = [...document.querySelectorAll<HTMLElement>('main>*,body>footer')].filter((e) => e.offsetHeight > 99);
/** Por sección: cuadros, de más de 25 ms, de más de 50 ms y el peor. */
const datos = secciones.map(() => [0, 0, 0, 0] as [number, number, number, number]);
const intervalos: number[] = [];
let tramos: number[] = [], centro = 0, hasta = 0, antes = 0, escrito = 0, id = 0;

const caja = document.createElement('details'), titulo = document.createElement('summary'), texto = document.createElement('pre'), enlaces = document.createElement('div');
caja.open = true;
titulo.textContent = 'Medición';
caja.style.cssText = 'position:fixed;z-index:99;left:4px;right:4px;bottom:4px;max-height:45%;overflow:auto;padding:6px 8px;background:#fff;color:#000;border:1px solid #888;font:12px/1.4 ui-monospace,monospace;contain:content';
for (const s of Object.keys(APAGAR)) {
  const a = document.createElement('a'), puesto = sin.includes(s);
  a.href = `?medir&sin=${puesto ? sin.filter((x) => x !== s) : [...sin, s]}`;
  a.textContent = `[${puesto ? 'x' : ' '}] sin ${s}`;
  a.style.cssText = 'display:inline-block;padding:8px 10px 8px 0';
  enlaces.append(a);
}
caja.append(titulo, texto, enlaces);
document.body.append(caja);

const escribir = () => {
  const orden = [...intervalos].sort((a, b) => a - b), corto = orden[orden.length >> 3];
  texto.textContent = [
    `${innerWidth}×${innerHeight} dpr ${devicePixelRatio} · ${corto ? Math.round(1000 / corto) : '?'} Hz · ${navigator.hardwareConcurrency} núcleos`,
    `apagado: ${sin.join(', ') || 'nada'}`,
    'sección      cuadros >25ms >50ms  peor',
    ...secciones.map((e, i) => {
      const [n, lentos, muy, peor] = datos[i]!, pc = (x: number) => `${n ? Math.round((100 * x) / n) : 0}%`.padStart(6);
      return `${(e.id || e.classList[0] || e.tagName).slice(0, 12).padEnd(12)}${`${n}`.padStart(8)}${pc(lentos)}${pc(muy)}${`${Math.round(peor)}`.padStart(6)}`;
    }),
  ].join('\n');
};

const cuadro = (t: number) => {
  const dt = t - antes;
  if (antes && dt < 1000) {
    let i = 0;
    while (i + 1 < tramos.length && tramos[i + 1]! <= centro) i++;
    const d = datos[i]!;
    d[0]++;
    if (dt > 25) d[1]++;
    if (dt > 50) d[2]++;
    d[3] = Math.max(d[3], dt);
    if (intervalos.push(dt) > 300) intervalos.shift();
  }
  antes = t;
  id = performance.now() < hasta ? requestAnimationFrame(cuadro) : 0;
  if (!id || t - escrito > 500) {
    escrito = t;
    escribir();
  }
};
/** Mide durante los próximos `ms`. Quieta, la página no pide cuadros. */
const medir = (ms: number) => {
  hasta = Math.max(hasta, performance.now() + ms);
  if (id) return;
  // Las posiciones se leen al empezar, no en cada cuadro.
  tramos = secciones.map((e) => e.getBoundingClientRect().top + scrollY);
  centro = scrollY + innerHeight / 2;
  antes = 0;
  id = requestAnimationFrame(cuadro);
};
addEventListener('scroll', () => { medir(200); centro = scrollY + innerHeight / 2; }, { passive: true });
for (const tipo of ['animationstart', 'transitionrun', 'click']) addEventListener(tipo, () => medir(1000), true);
escribir();
medir(3000);

export {};
