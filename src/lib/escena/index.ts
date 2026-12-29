// La historia de Inicio: enlaza el desplazamiento y los botones con el guion (guion.mjs) y el dibujo (pintor.ts).
import { MARGENES, encuestar, sembrar, trazarCurvas } from './datos';
import { FINAL, TAMANOS, avance, estado, posicion, tramo } from './guion.mjs';
import { crearPersonas } from './personas';
import { crearEje } from './eje';
import { crearPintor } from './pintor';

/** Constante de tiempo con la que la historia alcanza al desplazamiento. Con el dedo disimula un cuadro perdido
 * sin sentirse lenta; con rueda, más larga, para que sus saltos se deslicen. */
const SUAVIZADO = matchMedia('(pointer:fine)').matches ? 220 : 100;

/** Deja respirar al navegador entre cálculos: en un celular modesto juntos serían una sola tarea larga. */
const pausa = () => new Promise((listo) => setTimeout(listo));
const miles = new Intl.NumberFormat('es-EC');

export async function iniciarEscena(pista: HTMLElement) {
  const q = <T extends HTMLElement = HTMLElement>(sel: string) => pista.querySelector<T>(sel)!;
  const viva = document.documentElement.classList.contains('escena-viva');
  const marco = q('.es-marco'), lienzo = q<HTMLCanvasElement>('.es-puntos');
  const uno = q('.es-uno'), dos = q('.es-dos'), num = q('.es-num'), dentro = q('.es-dentro');
  const botones = [...pista.querySelectorAll<HTMLButtonElement>('[data-n]')], textos = [...pista.querySelectorAll<HTMLElement>('[data-margen]')];

  const movil = innerWidth < 700;
  const M = movil ? 1100 : 2400;
  const curvas = trazarCurvas(movil ? 44 : 72);
  await pausa(); const P = sembrar(M);
  await pausa(); const R = encuestar(M);
  await pausa();
  const pintor = crearPintor(lienzo, { M, P, R, curvas });
  if (!pintor) {
    // Sin gráfica quedan las dos partes de texto, una debajo de la otra.
    document.documentElement.classList.remove('escena-viva');
    lienzo.parentElement!.hidden = true;
    return;
  }
  await pausa();
  const eje = crearEje(q('.es-eje'));
  const personas = crearPersonas(q<HTMLCanvasElement>('.es-personas'));
  const franjas = [...pista.querySelectorAll<HTMLElement>('.es-franja')];
  // Diagnóstico temporal: «sin=dibujo» deja el mismo recorrido sin pintar, para saber si el tirón viene del lienzo.
  const sinDibujo = location.search.includes('sin=dibujo');

  // Las medidas se toman una vez: durante el desplazamiento solo se lee dónde está la sección.
  let arriba = 0, largo = 0, muestra = -1;

  // Escribir solo lo que cambia: cada estilo de más obliga al navegador a revisar la página.
  const previo = new Map<HTMLElement, string>();
  const ver = (e: HTMLElement, o: number, y: number) => {
    const clave = `${o.toFixed(3)} ${y.toFixed(1)}`;
    if (previo.get(e) === clave) return;
    previo.set(e, clave);
    e.style.opacity = o.toFixed(3);
    e.style.visibility = o > 0 ? 'visible' : 'hidden';
    e.style.transform = `translateY(${y.toFixed(1)}px)`;
  };

  function medir() {
    arriba = parseFloat(getComputedStyle(marco).top) || 0;
    largo = pista.offsetHeight - marco.offsetHeight;
    eje.medir(pintor!.medir(marco.clientWidth, lienzo.clientHeight, viva ? dos.offsetTop + dos.offsetHeight : 0));
    if (viva) personas.medir(uno.offsetTop + uno.offsetHeight);
    muestra = -1;
  }

  function pintar(s: number) {
    const e = estado(s);
    if (viva) {
      ver(uno, e.texto1, (e.texto1 - 1) * 24);
      ver(dos, e.texto2, (1 - e.texto2) * 24);
    }
    // Mientras los puntos no se ven no se dibujan; tras medir sí, para que la gráfica quede preparada.
    const paso = viva ? tramo(s, 1.55, 1.9) : 1;
    if (!sinDibujo) { if (paso || muestra < 0) pintor!.pintar(e); eje.pintar(e); }
    // Primer acto: de una persona a 1600. Después se funde con las encuestas.
    let n = 1600;
    if (viva) {
      n = personas.pintar(tramo(s, 1, 1.55), 1 - paso);
      lienzo.style.opacity = paso.toFixed(3);
      const f = `scaleY(${(Math.min(tramo(s, 1, 1.1), 1 - paso)).toFixed(3)})`;
      for (const franja of franjas) franja.style.transform = f;
    }
    // Sin recorrido fijo el primer texto se queda a la vista con la cifra final.
    if (!viva || e.texto1 > 0) {
      const cifra = miles.format(n);
      if (num.textContent !== cifra) {
        num.textContent = cifra;
        num.nextSibling!.textContent = n === 1 ? ' persona simulada' : ' personas simuladas';
      }
    }
    if (e.tamano === muestra) return;
    muestra = e.tamano;
    let caen = 0;
    for (let i = 0; i < M; i++) if (Math.abs(R[i * 3 + muestra]!) <= MARGENES[muestra]!) caen++;
    botones.forEach((b, i) => { b.ariaPressed = `${i === muestra}`; });
    textos.forEach((t, i) => t.classList.toggle('es-on', i === muestra));
    dentro.textContent = `${miles.format(caen)} de las ${miles.format(M)} encuestas cayeron dentro de ese margen.`;
  }

  /** Si cambió el tamaño desde la última medida. */
  const cambio = () => marco.clientWidth !== pintor.tamanoDe().W || lienzo.clientHeight !== pintor.tamanoDe().H;
  lienzo.addEventListener('webglcontextlost', (e) => e.preventDefault());

  num.parentElement!.hidden = false;
  if (!viva) {
    const fija = () => { medir(); pintar(FINAL); };
    fija();
    document.fonts.ready.then(fija);
    addEventListener('resize', () => { if (cambio()) fija(); });
    lienzo.addEventListener('webglcontextrestored', () => { pintor.recuperar(); fija(); });
    return;
  }

  let anota: ((s: number, ms: number) => void) | undefined;
  if (location.search.includes('medir')) import('../medidor').then((m) => { anota = m.crearMedidor(pista); });

  let S = -1, cuadro = 0, ultimo = 0;
  const va = () => arriba - pista.getBoundingClientRect().top;
  const paso = (t: number) => {
    cuadro = 0;
    const r = pista.getBoundingClientRect(), meta = avance(arriba - r.top, largo);
    // Al empezar, tras medir o fuera de la pantalla va directo; a la vista, alcanza al dedo en unas décimas.
    const directo = S < 0 || r.bottom < 0 || r.top > innerHeight;
    let s = directo ? meta : S + (meta - S) * (1 - Math.exp(-(ultimo ? Math.min(64, t - ultimo) : 16) / SUAVIZADO));
    if (Math.abs(meta - s) < 0.002) s = meta;
    ultimo = s === meta ? 0 : t;
    if (s !== meta) cuadro = requestAnimationFrame(paso);
    if (s === S) return;
    S = s;
    const antes = performance.now();
    pintar(s);
    anota?.(s, performance.now() - antes);
  };
  const andar = () => { cuadro ||= requestAnimationFrame(paso); };
  const rehacer = () => { medir(); S = -1; andar(); };
  lienzo.addEventListener('webglcontextrestored', () => { pintor.recuperar(); rehacer(); });

  rehacer();
  document.fonts.ready.then(rehacer);
  addEventListener('scroll', andar, { passive: true });
  botones.forEach((b, i) => b.addEventListener('click', () => {
    scrollTo({ top: scrollY - va() + posicion(TAMANOS[i]!, largo), behavior: 'smooth' });
  }));

  let espera = 0;
  addEventListener('resize', () => {
    clearTimeout(espera);
    espera = window.setTimeout(() => { if (cambio()) rehacer(); }, 120);
  });
}
