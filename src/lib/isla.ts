// La isla de navegación (Isla.astro): se oculta al bajar y, al llegar desde ella, rebota y la caja de la página
// actual se desliza desde la anterior. Se importa y actúa.
const quieto = matchMedia('(prefers-reduced-motion:reduce)');
const riel = document.querySelector<HTMLElement>('[data-isla]');
const nav = riel?.querySelector('nav');

if (riel && nav) {
  const enlaces = [...nav.querySelectorAll<HTMLElement>('li:not(.unirme) a')];
  const actual = enlaces.findIndex((a) => a.hasAttribute('aria-current'));
  const ver = () => riel.classList.remove('oculta');

  nav.addEventListener('focusin', ver);
  nav.addEventListener('click', (e) => {
    if (!(e.target as Element).closest('a') || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    // La página siguiente sabrá que se llegó desde aquí.
    sessionStorage['isla'] = actual;
  });

  // Al bajar se oculta; al subir vuelve. Cerca del principio o con el foco del teclado, se queda.
  let previo = scrollY, suma = 0;
  addEventListener('scroll', () => {
    const y = Math.max(0, scrollY), d = y - previo;
    previo = y;
    suma = d * suma > 0 ? suma + d : d;
    if (quieto.matches || y < 80 || suma < -12) ver();
    else if (suma > 24 && !nav.querySelector(':focus-visible')) riel.classList.add('oculta');
  }, { passive: true });

  // Al llegar desde la isla. Va al final: con el almacenamiento bloqueado, leerlo falla y así todo lo demás ya
  // está puesto.
  const de: string | undefined = sessionStorage['isla'];
  delete sessionStorage['isla'];
  if (de && !quieto.matches) {
    const antes = enlaces[+de], ahora = enlaces[actual];
    // La caja sale del sitio y el ancho del enlace anterior: solo se anima «transform», sin recalcular la página.
    if (antes && ahora && antes !== ahora) {
      const a = antes.getBoundingClientRect(), b = ahora.getBoundingClientRect();
      ahora.animate(
        { transform: [`translate(${a.left - b.left}px,${a.top - b.top}px) scaleX(${a.width / b.width})`, 'none'] },
        { pseudoElement: '::before', duration: 700, easing: getComputedStyle(nav).getPropertyValue('--muelle').trim() },
      );
    }
    nav.classList.add('bota');
  }
}

export {};
