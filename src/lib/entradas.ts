// Entradas al bajar: [data-titular] sube por líneas y [data-entra], 18 px. Se importa y actúa.
const crea = (padre: HTMLElement, clase = '') => {
  const s = document.createElement('span');
  s.className = clase;
  padre.append(s);
  return s;
};

/** Parte el texto en los renglones que ya se ven, con .titular (base.css), que los recorta y anima. */
const subeLineas = (el: HTMLElement, texto: Text) => {
  const rango = new Range(), caja = document.createElement('span');
  let linea = caja, y = -1e6, n = 0;
  for (const { 0: palabra, index } of texto.data.matchAll(/\S+/g)) {
    rango.setStart(texto, index);
    rango.setEnd(texto, index + palabra.length);
    const { top } = rango.getBoundingClientRect();
    if (top > y + 9) {
      linea = crea(crea(caja, 'titular'));
      linea.style.animationDelay = n++ * 90 + 'ms';
      y = top;
    }
    linea.append(palabra, ' ');
  }
  // La última línea en llegar devuelve el texto original.
  linea.onanimationend = () => el.replaceChildren(texto);
  caja.ariaHidden = 'true';
  caja.style.cssText = 'display:grid;white-space:nowrap';
  el.replaceChildren(caja);
  crea(el, 'solo-lector').textContent = texto.data;
};

if (!matchMedia('(prefers-reduced-motion:reduce)').matches) {
  // Arriba, el margen enorme cuenta como visto lo que un salto o una posición recuperada dejó atrás.
  // Abajo, 20 px: menos que el pie y que una línea de texto, así el final y el foco también lo activan.
  const vigia = new IntersectionObserver((es) => es.forEach(({ isIntersecting, target, boundingClientRect }) => {
    if (!isIntersecting) return;
    vigia.unobserve(target);
    const el = target as HTMLElement, texto = el.firstChild as Text | null;
    el.style.opacity = '';
    if (boundingClientRect.bottom < 0) return;
    // Un titular con otras etiquetas dentro no se parte: sube entero.
    if ('titular' in el.dataset && texto?.data && !texto.nextSibling) subeLineas(el, texto);
    else el.animate({ opacity: [0, 1], transform: ['translateY(18px)', 'none'] }, { duration: 600, easing: 'cubic-bezier(.22,.8,.24,1)' });
  }), { rootMargin: '999999px 0px -20px' });

  [...document.querySelectorAll<HTMLElement>('[data-titular],[data-entra]')]
    .filter((el) => el.getBoundingClientRect().top >= innerHeight)
    // Con opacity y no visibility: así los lectores de pantalla lo siguen encontrando.
    .forEach((el) => { vigia.observe(el); el.style.opacity = '0'; });
}

export {};
