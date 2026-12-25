// Barra de Inicio (Barra.astro): cuándo se ve, qué sección nombra y su índice. Se importa y actúa.
const raiz = document.documentElement;
const barra = document.querySelector<HTMLElement>('[data-barra]');
const indice = barra?.querySelector('details');
const titulo = barra?.querySelector('[data-actual]');

if (barra && indice && titulo) {
  const secciones = new Map<Element, HTMLAnchorElement>();
  for (const a of indice.querySelectorAll<HTMLAnchorElement>('a[href^="#"]:not([href="#contenido"])')) {
    const el = document.getElementById(a.hash.slice(1));
    if (el) secciones.set(el.closest('section') ?? el, a);
  }
  const [primera] = secciones.keys();
  // Desde dónde puede verse la barra y hasta dónde se desplaza la página. Se miden solo si cambia el tamaño.
  let limite = Infinity;
  let fin = 0;
  let y = scrollY;
  let sube = false;
  let saltando = 0;

  const pinta = () => barra.classList.toggle('visible',
    (sube && scrollY >= limite) || indice.open || !!barra.querySelector(':focus-visible'));

  const medir = () => {
    // La escena puede solaparse con lo que sigue: cuenta dónde empieza la primera sección, no dónde acaba ella.
    if (primera) limite = primera.getBoundingClientRect().top + scrollY - barra.offsetHeight * 1.5;
    fin = raiz.scrollHeight - innerHeight;
    pinta();
  };

  // Tras un salto se muestra, aunque el desplazamiento suave vaya hacia abajo.
  const salto = () => {
    sube = true;
    saltando = performance.now() + 1200;
    pinta();
  };

  barra.hidden = false;
  new ResizeObserver(medir).observe(document.body);
  addEventListener('resize', medir);
  addEventListener('hashchange', salto);
  if (location.hash) salto();

  addEventListener('scroll', () => {
    // Sin el rebote de iOS, que pasa de los extremos y vuelve.
    const n = Math.max(0, Math.min(scrollY, fin));
    if (Math.abs(n - y) > 8) {
      sube = n < y || performance.now() < saltando;
      y = n;
    }
    pinta();
  }, { passive: true });

  const vigia = new IntersectionObserver((entradas) => {
    for (const { isIntersecting, target } of entradas) {
      const a = isIntersecting && secciones.get(target);
      if (!a) continue;
      for (const otro of secciones.values()) otro.removeAttribute('aria-current');
      a.setAttribute('aria-current', 'true');
      titulo.textContent = a.textContent;
    }
  }, { rootMargin: '-40% 0px -59%' });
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

  // El salto lo hace el navegador, que así guarda el historial y lleva el foco. Aquí solo se decide si es suave.
  document.addEventListener('click', (e) => {
    const a = (e.target as Element).closest('a');
    if (!a) return;
    if (indice.contains(a)) indice.open = false;
    const el = a.getAttribute('href')?.startsWith('#') && document.getElementById(a.hash.slice(1));
    if (!el || e.defaultPrevented || e.ctrlKey || e.metaKey || e.shiftKey) return;
    if (!el.matches('a,button,[tabindex]')) el.tabIndex = -1;
    // Todo lo que queda por encima del límite es la escena.
    if (Math.min(scrollY, el.getBoundingClientRect().top + scrollY) < limite) {
      raiz.style.scrollBehavior = 'auto';
      // Dos fotogramas: Chrome desplaza después del primero.
      requestAnimationFrame(() => requestAnimationFrame(() => { raiz.style.scrollBehavior = ''; }));
    }
    salto();
  });
}

export {};
