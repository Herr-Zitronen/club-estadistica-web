// Barra de Inicio (Barra.astro): cuándo se ve, qué sección nombra y su índice. Se importa y actúa.
const raiz = document.documentElement;
const quieto = matchMedia('(prefers-reduced-motion:reduce)');
const barra = document.querySelector<HTMLElement>('[data-barra]');
const indice = barra?.querySelector('details');
const titulo = barra?.querySelector('[data-actual]');

if (barra && indice && titulo) {
  const secciones = new Map<Element, HTMLAnchorElement>();
  for (const a of indice.querySelectorAll<HTMLAnchorElement>('a[href^="#"]')) {
    // «Inicio» es la portada, no todo el contenido.
    const el = a.hash === '#contenido' ? document.querySelector('[data-portada]') : document.getElementById(a.hash.slice(1));
    if (el) secciones.set(el.closest('section') ?? el, a);
  }
  const avance = barra.querySelector<HTMLElement>('[data-avance]');
  // Aparece cuando la cabecera de la portada sale de la pantalla, y desde ahí se queda.
  const cabecera = document.querySelector('header');
  // Medir al cambiar de tamaño, no al desplazarse: medir en cada gesto obliga a recalcular la página.
  let fin = 0, alto = 0, cuadro = 0;
  const pinta = () => {
    cuadro = 0;
    barra.classList.toggle('visible', scrollY > alto || indice.open);
    if (avance) avance.style.transform = `scaleX(${fin > 0 ? Math.min(1, Math.max(0, scrollY / fin)) : 0})`;
  };
  const andar = () => { cuadro ||= requestAnimationFrame(pinta); };
  const medir = () => { fin = raiz.scrollHeight - innerHeight; alto = cabecera?.offsetHeight ?? 0; andar(); };

  barra.hidden = false;
  new ResizeObserver(medir).observe(document.body);
  addEventListener('resize', medir);
  addEventListener('scroll', andar, { passive: true });

  const vigia = new IntersectionObserver((entradas) => {
    for (const { isIntersecting, target } of entradas) {
      const a = isIntersecting && secciones.get(target);
      if (!a) continue;
      for (const otro of secciones.values()) otro.removeAttribute('aria-current');
      a.setAttribute('aria-current', 'true');
      if (titulo.textContent === a.textContent) continue;
      titulo.textContent = a.textContent;
      // El nombre entra con suavidad en lugar de saltar de un texto a otro.
      if (!quieto.matches) titulo.animate({ opacity: [0, 1], transform: ['translateY(6px)', 'none'] }, { duration: 220, easing: 'ease-out' });
    }
  }, { rootMargin: '-20% 0px -79%' });
  for (const s of secciones.keys()) vigia.observe(s);

  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || !indice.open) return;
    indice.open = false;
    indice.querySelector('summary')?.focus();
  });
  document.addEventListener('pointerdown', (e) => {
    if (!indice.contains(e.target as Node)) indice.open = false;
  });
  indice.addEventListener('focusout', (e) => {
    if (e.relatedTarget && !indice.contains(e.relatedTarget as Node)) indice.open = false;
  });

  indice.addEventListener('click', (e) => {
    if ((e.target as Element).closest('a')) indice.open = false;
  });
}

export {};
