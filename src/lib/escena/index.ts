// La historia de Inicio: enlaza el desplazamiento y los botones con el guion (guion.mjs) y el dibujo (pintor.ts).
import { MARGENES, encuestar, sembrar, trazarCurvas } from './datos';
import { FINAL, TAMANOS, avance, estado, posicion } from './guion.mjs';
import { crearPintor } from './pintor';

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
    const estilo = getComputedStyle(marco);
    pintor.medir(marco.clientWidth, lienzo.clientHeight, viva ? dos.offsetTop + dos.offsetHeight : 0, estilo.color, estilo.fontFamily);
    muestra = -1;
  }

  function pintar(s: number) {
    const e = estado(s);
    if (viva) {
      ver(uno, e.texto1, (e.texto1 - 1) * 24);
      ver(dos, e.texto2, (1 - e.texto2) * 24);
    }
    const cuantos = pintor.pintar(e);
    if (e.texto1 > 0) {
      // De diez en diez: escribir en cada cuadro obligaría a recolocar el texto cada vez.
      const cifra = miles.format(cuantos - (cuantos % 10));
      if (num.textContent !== cifra) num.textContent = cifra;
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

  num.parentElement!.hidden = false;
  if (!viva) {
    const fija = () => { medir(); pintar(FINAL); };
    fija();
    document.fonts.ready.then(fija);
    addEventListener('resize', () => { if (cambio()) fija(); });
    return;
  }

  let anota: ((s: number, ms: number) => void) | undefined;
  if (location.search.includes('medir')) import('../medidor').then((m) => { anota = m.crearMedidor(pista); });

  let S = -1, cuadro = 0;
  const va = () => arriba - pista.getBoundingClientRect().top;
  const paso = () => {
    cuadro = 0;
    const s = avance(va(), largo);
    if (s === S) return;
    S = s;
    const antes = performance.now();
    pintar(s);
    anota?.(s, performance.now() - antes);
  };
  const andar = () => { cuadro ||= requestAnimationFrame(paso); };
  const rehacer = () => { medir(); S = -1; andar(); };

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
