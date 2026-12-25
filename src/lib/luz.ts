// Mueve la luz del relieve mezclando la opacidad de sus tres capas, que siempre suma 1.
const quieto = matchMedia('(prefers-reduced-motion:reduce)');

export function luz(relieve: HTMLElement, zona: HTMLElement | null = relieve.parentElement): { pon(x: number): void } {
  const capas = ['izquierda', 'frente', 'derecha'].map((c) => relieve.querySelector<HTMLElement>(`[data-capa=${c}]`));
  let valor = 0, meta = 0, id = 0, antes = 0;

  const cuadro = (t: number) => {
    valor += (meta - valor) * (1 - Math.exp(-(antes ? Math.min(50, t - antes) : 16) / 260));
    antes = t;
    const fin = quieto.matches || Math.abs(meta - valor) < 0.003;
    if (fin) valor = meta;
    const izquierda = Math.max(0, 1 - 2 * valor), derecha = Math.max(0, 2 * valor - 1);
    [izquierda, 1 - izquierda - derecha, derecha].forEach((o, i) => { const c = capas[i]; if (c) c.style.opacity = `${o}`; });
    id = fin ? 0 : requestAnimationFrame(cuadro);
  };
  const pon = (x: number) => {
    // Sin llegar a 1: con la luz del todo a la derecha el relieve pierde volumen.
    meta = Math.max(0, Math.min(1, x)) * 0.82;
    if (id || meta === valor) return;
    antes = 0;
    quieto.matches ? cuadro(0) : (id = requestAnimationFrame(cuadro));
  };

  if (zona && matchMedia('(hover:hover)').matches) {
    // Se mide una vez por visita: medir en cada movimiento obligaría a recalcular la página.
    let caja: DOMRect | undefined;
    zona.addEventListener('pointermove', (e) => {
      caja ??= zona.getBoundingClientRect();
      pon((e.clientX - caja.left) / caja.width);
    });
    zona.addEventListener('pointerleave', () => { caja = undefined; pon(0); });
  }
  return { pon };
}
