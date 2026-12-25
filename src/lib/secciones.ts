// Inicio avanza por secciones: cada gesto de rueda o tecla lleva a la siguiente parada.
// En táctil no actúa: lo hace el navegador con scroll-snap (Escena.astro).
// Una sección más alta que la pantalla se recorre libre y solo al llegar a su borde se pasa a la otra.

export function porSecciones() {
  // Las cinco de la escena y las secciones, en el orden de la página.
  const paradas = [...document.querySelectorAll('.es-parada,main>section[id]')];
  let ocupado = 0, ultimo = 0, minimo = 0, gastado = false;

  const irA = (y: number, directo: boolean) => {
    const desde = scrollY, dura = directo ? 1 : 800;
    // Dentro de la escena la página salta sin que se vea: lo que se mueve es la escena, a su ritmo.
    const inicio = performance.now();
    ocupado = inicio + 850;
    const paso = (t: number) => {
      const p = Math.min(1, Math.max(0, t - inicio) / dura), q = 1 - (1 - p) ** 2;
      scrollTo({ top: desde + (y - desde) * q * q * (3 - 2 * q), behavior: 'instant' });
      if (p < 1) requestAnimationFrame(paso);
    };
    requestAnimationFrame(paso);
  };

  /** `n`: lo que movería el navegador por su cuenta; `nuevo`: no es la inercia del gesto anterior. */
  const mover = (e: Event, sentido: number, n: number, nuevo: boolean) => {
    // Lo que sobra de un gesto que ya cambió de sección no mueve la siguiente.
    if (performance.now() < ocupado || (gastado && !nuevo)) return e.preventDefault();
    // Distancias desde aquí, hacia donde se avanza, al principio y al final de cada tramo libre.
    // Las paradas de la escena miden 1 px: en ellas coinciden. Los últimos 56 px de una sección son solo aire.
    const queda = document.documentElement.scrollHeight - innerHeight - scrollY;
    let borde = 0, meta = Infinity, cima = 0;
    paradas.forEach((s, i, todos) => {
      const { top, bottom } = s.getBoundingClientRect(), a = Math.min(queda, top), b = i === todos.length - 1 ? queda : Math.max(a, bottom - innerHeight - 56);
      const [desde, hasta] = sentido > 0 ? [a, b] : [-b, -a];
      if (i === 5) cima = a;
      if (desde < 3 && hasta > 2) borde = hasta;
      if (desde > 2) meta = Math.min(meta, desde);
    });
    gastado = !borde;
    if (borde > n || (gastado && meta === Infinity)) return;
    e.preventDefault();
    const d = (borde || meta) * sentido;
    if (nuevo || borde) irA(scrollY + d, Math.max(0, d) <= cima + 2);
  };

  addEventListener('wheel', (e) => {
    // Sin consultar deltaMode, Firefox también da píxeles. La hora es la del gesto, no la de este aviso: puede llegar tarde.
    const n = Math.abs(e.deltaY), t = e.timeStamp;
    if (e.ctrlKey || Math.abs(e.deltaX) >= n || (e.target as Element).closest('[data-barra]')) return;
    // La inercia del panel táctil llega seguida y decrece. Un ratón repite el mismo valor mientras se gira.
    // Se compara con su mínimo, y con holgura: si la página se atrasa, varios avisos llegan sumados.
    const nuevo = t - ultimo > 240 || n > minimo * 3 + 30 || (n >= 80 && n >= minimo && t > ocupado + 200);
    minimo = nuevo ? n : Math.min(minimo, n); ultimo = t;
    mover(e, Math.sign(e.deltaY), n, nuevo);
  }, { passive: false });

  addEventListener('keydown', (e) => {
    const sentido = { ArrowDown: 1, PageDown: 1, ArrowUp: -1, PageUp: -1, ' ': e.shiftKey ? -1 : 1 }[e.key];
    // La barra espaciadora pulsa el botón que tenga el foco: ahí no desplaza.
    if (!sentido || e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || (e.target as Element).closest(e.key === ' ' ? 'a,button,summary' : '[data-barra]')) return;
    mover(e, sentido, e.key[0] === 'A' ? 40 : innerHeight * 0.9, !e.repeat);
  });
}
