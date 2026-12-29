// La isla de navegación (Isla.astro): se recoge y se abre, se oculta al bajar y rebota al cambiar de página.
// Se importa y actúa.
const quieto = matchMedia('(prefers-reduced-motion:reduce)');
const riel = document.querySelector<HTMLElement>('[data-isla]');
const nav = riel?.querySelector('nav');

if (riel && nav) {
  const boton = nav.querySelector('button');
  const items = [...nav.querySelectorAll('li')], unirme = items.pop()!;
  const enlaces = items.map((li) => li.querySelector('a')!);
  const actual = items.findIndex((li) => li.classList.contains('actual'));
  const enfocada = () => !!nav.querySelector(':focus-visible');
  let abierta = false, donde = actual;

  // La caja se coloca con las medidas finales, no con las de mitad de la transición.
  const colocar = (en = actual) => {
    if (en < 0) return;
    const anchos = enlaces.map((a, i) => (!boton || abierta || i === actual ? a.offsetWidth : 0));
    const suma = (desde: number, hasta?: number) => anchos.slice(desde, hasta).reduce((a, b) => a + b, 0);
    const izq = suma(0, en), der = suma(en + 1) + unirme.offsetWidth + 4;
    if (en !== donde) nav.classList.toggle('atras', en < donde);
    donde = en;
    // Los leen la caja y el botón.
    nav.style.cssText = `--izq:${izq}px;--der:${der}px`;
  };
  const abrir = (si: boolean) => {
    if (!boton) return;
    // En lo alto de la página está siempre abierta.
    const tope = scrollY < 40;
    si ||= tope;
    abierta = si;
    nav.classList.toggle('abierta', si);
    boton.ariaExpanded = `${si}`;
    // Recogida, la parada de teclado es el botón que cubre la página actual.
    enlaces[actual]!.tabIndex = si ? 0 : -1;
    // Allí no hay nada que abrir ni cerrar: el botón sobra.
    boton.hidden = tope && boton !== document.activeElement;
    colocar();
    if (si) riel.classList.remove('oculta');
  };
  const sinMovimiento = (hacer: () => void) => {
    nav.classList.add('quieta');
    hacer();
    void nav.offsetWidth;
    nav.classList.remove('quieta');
  };
  const medir = () => sinMovimiento(() => {
    enlaces.forEach((a, i) => items[i]!.style.setProperty('--ancho', `${a.offsetWidth}px`));
    colocar();
  });
  const botar = () => {
    nav.classList.remove('bota');
    void nav.offsetWidth;
    nav.classList.add('bota');
  };

  if (boton) {
    boton.addEventListener('click', () => abrir(!abierta));
    // Solo sobre la página actual: abrir al pasar por «Unirme» lo movería bajo el cursor.
    boton.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') abrir(true); });
    nav.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse' && !enfocada()) abrir(false); });
  }
  nav.classList.add('viva');
  medir();
  abrir(false);
  document.fonts.ready.then(medir);
  addEventListener('resize', medir);

  nav.addEventListener('focusin', (e) => {
    riel.classList.remove('oculta');
    // Solo al llegar desde fuera con el teclado: dentro, mandan el botón y Escape.
    if (!nav.contains(e.relatedTarget as Node | null) && (e.target as Element).matches(':focus-visible')) abrir(true);
  });
  nav.addEventListener('focusout', (e) => {
    if (e.relatedTarget && !nav.contains(e.relatedTarget as Node)) abrir(false);
  });
  document.addEventListener('pointerdown', (e) => {
    if (!nav.contains(e.target as Node)) abrir(false);
  });
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || !abierta) return;
    if (nav.contains(document.activeElement)) boton?.focus();
    abrir(false);
  });

  nav.addEventListener('click', (e) => {
    const a = (e.target as Element).closest('a');
    if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const i = enlaces.indexOf(a);
    if (abierta && i >= 0) colocar(i);
    // La página siguiente sabrá que se llegó desde aquí.
    sessionStorage['isla'] = actual;
  });

  // «Atrás» puede devolver la página tal como se dejó.
  addEventListener('pageshow', (e) => { if (e.persisted) abrir(false); });

  // Al bajar se oculta; al subir vuelve. Cerca del principio, abierta o con el foco, se queda.
  let previo = scrollY, suma = 0;
  addEventListener('scroll', () => {
    const y = Math.max(0, scrollY), d = y - previo;
    previo = y;
    if (boton && y < 40 !== boton.hidden) abrir(enfocada());
    suma = d * suma > 0 ? suma + d : d;
    if (quieto.matches || y < 80 || suma < -12) riel.classList.remove('oculta');
    else if (suma > 24 && !abierta && !enfocada()) riel.classList.add('oculta');
  }, { passive: true });

  // Al llegar desde la isla: rebota y la caja se desliza desde la página anterior. Va al final: con el
  // almacenamiento bloqueado, leerlo falla y así todo lo demás ya está puesto.
  const de: string | undefined = sessionStorage['isla'];
  delete sessionStorage['isla'];
  if (de && !quieto.matches) {
    botar();
    if (boton && +de >= 0) {
      sinMovimiento(() => { abrir(true); colocar(+de); });
      colocar();
      setTimeout(() => { if (!nav.matches(':hover') && !enfocada()) abrir(false); }, 750);
    }
  }
}

export {};
