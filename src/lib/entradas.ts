// Entradas al bajar: los [data-titular] y [data-entra] de cada sección suben al llegar.
// Se importa y actúa. Sin JavaScript o con movimiento reducido todo se ve desde el principio.
const SALIDA = 'cubic-bezier(.22,.8,.24,1)';

if (!matchMedia('(prefers-reduced-motion:reduce)').matches) {
  // Arriba, el margen enorme cuenta como visto lo que un salto o una posición recuperada dejó atrás.
  // Abajo, 20 px: menos que el pie y que una línea de texto, así el final y el foco también lo activan.
  const vigia = new IntersectionObserver((es) => es.forEach(({ isIntersecting, target, boundingClientRect }) => {
    if (!isIntersecting) return;
    vigia.unobserve(target);
    const el = target as HTMLElement;
    el.style.opacity = '';
    if (boundingClientRect.bottom < 0) return;
    el.animate({ opacity: [0, 1], transform: ['translateY(16px)', 'none'] }, { duration: 600, easing: SALIDA, fill: 'backwards' });
  }), { rootMargin: '999999px 0px -20px' });

  [...document.querySelectorAll<HTMLElement>('[data-titular],[data-entra]')]
    .filter((el) => el.getBoundingClientRect().top >= innerHeight)
    .forEach((el) => {
      vigia.observe(el);
      // Con opacity y no visibility: así los lectores de pantalla lo siguen encontrando.
      el.style.opacity = '0';
    });
}

export {};
