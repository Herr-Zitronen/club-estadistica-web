// La tabla de Galton: cada bola decide al azar en cada clavo y, juntas, dibujan la curva normal. Sigue al
// desplazamiento sin retenerlo. Sin recorrido fijo (movimiento reducido o pantalla baja) se ve terminada.
const FILAS = 10;

export function galton(caja: HTMLElement) {
  const lienzo = caja.querySelector('canvas')!, marco = lienzo.parentElement!, g = lienzo.getContext('2d')!;
  const quieto = matchMedia('(prefers-reduced-motion:reduce)');
  let semilla = 11;
  const azar = () => (semilla = (semilla * 16807) % 2147483647) / 2147483647;
  const total = innerWidth < 700 ? 240 : 420;
  // Con rueda se alcanza más despacio, para que sus saltos se deslicen.
  const suavizado = matchMedia('(pointer:fine)').matches ? 220 : 120;
  const cuenta = new Map<number, number>();
  const bolas = Array.from({ length: total }, (_, i) => {
    let k = 0;
    const camino = [0];
    for (let f = 0; f < FILAS; f++) { k += azar() < 0.5 ? -0.5 : 0.5; camino.push(k); }
    const n = cuenta.get(k) ?? 0;
    cuenta.set(k, n + 1);
    return { sale: (i / total) * 0.68, camino, k, n };
  });
  const tope = Math.max(...cuenta.values());

  let w = 0, h = 0, arriba = 0, S = 0, p = -1, cuadro = 0, ultimo = 0;
  function pintar(s: number) {
    const dx = Math.min(w / 12, 72), y0 = h * 0.08, paso = h * 0.056, base = h * 0.94;
    const fila = Math.min((base - y0 - paso * FILAS - h * 0.02) / Math.ceil(tope / 5), dx * 0.17), r = Math.max(1.4, Math.min(dx * 0.08, fila * 0.47));
    g.clearRect(0, 0, w, h);
    g.fillStyle = '#4a8894';
    for (let f = 0; f < FILAS; f++) for (let j = 0; j <= f; j++) g.fillRect(w / 2 + (j - f / 2) * dx - 2, y0 + f * paso + paso / 2 - 2, 4, 4);
    g.fillStyle = '#c2d8db';
    g.beginPath();
    for (const b of bolas) {
      const e = (s - b.sale) / 0.17;
      if (e < 0) continue;
      let x: number, y: number;
      if (e < 0.65) {
        const q = (e / 0.65) * FILAS, f = Math.min(FILAS - 1, q | 0), t = q - f;
        x = w / 2 + (b.camino[f]! + (b.camino[f + 1]! - b.camino[f]!) * t * t * (3 - 2 * t)) * dx;
        y = y0 + (f + t) * paso - Math.sin(t * Math.PI) * paso * 0.35;
      } else {
        const t = Math.min(1, (e - 0.65) / 0.35), meta = base - ((b.n / 5) | 0) * fila - r;
        x = w / 2 + b.k * dx + ((b.n % 5) - 2) * r * 2.1;
        y = y0 + FILAS * paso + (meta - y0 - FILAS * paso) * t * t;
      }
      // Cada bola crece al salir: no aparece de golpe.
      const rb = r * Math.min(1, e * 8);
      g.moveTo(x + rb, y);
      g.arc(x, y, rb, 0, 7);
    }
    g.fill();
    const lineas = Math.min(1, Math.max(0, (s - 0.78) / 0.14));
    if (!lineas) return;
    g.strokeStyle = '#f0f5f6';
    g.lineWidth = 2;
    g.beginPath();
    // Termina justo en el avance, no en el paso anterior: la línea crece sin saltos.
    for (let u = -5, fin = -5 + 10 * lineas; ; u += 0.2) {
      const v = Math.min(u, fin);
      g.lineTo(w / 2 + v * dx, base - ((total * Math.sqrt(2 / (Math.PI * FILAS)) * Math.exp((-2 * v * v) / FILAS)) / 5) * fila - r);
      if (v === fin) break;
    }
    g.stroke();
  }

  // Empieza cuando la tabla ya ocupa casi toda la pantalla y termina al 85 % del tramo fijo.
  const meta = (r: DOMRect) => {
    const fijo = r.height - marco.offsetHeight;
    if (quieto.matches || fijo <= 0) return 1;
    const de = innerHeight * 0.15;
    return Math.min(1, Math.max(0, (de - r.top) / (de - arriba + fijo * 0.85)));
  };
  const andar = () => { cuadro ||= requestAnimationFrame(paso); };
  function paso(t: number) {
    cuadro = 0;
    const r = caja.getBoundingClientRect(), m = meta(r);
    // Fuera de la pantalla va directo; a la vista, alcanza al desplazamiento en unas décimas.
    S = p < 0 || r.bottom < 0 || r.top > innerHeight ? m : S + (m - S) * (1 - Math.exp(-(ultimo ? Math.min(64, t - ultimo) : 16) / suavizado));
    if (Math.abs(m - S) < 0.002) S = m;
    ultimo = S === m ? 0 : t;
    if (S !== m) andar();
    if (S === p) return;
    pintar((p = S));
  }
  const medir = () => {
    const d = Math.min(devicePixelRatio || 1, 2);
    w = lienzo.clientWidth; h = lienzo.clientHeight;
    arriba = parseFloat(getComputedStyle(marco).top) || 0;
    lienzo.width = w * d; lienzo.height = h * d;
    g.setTransform(d, 0, 0, d, 0, 0);
    p = -1;
    andar();
  };
  new ResizeObserver(medir).observe(lienzo);
  // Solo escucha el desplazamiento mientras está cerca de la pantalla.
  new IntersectionObserver(([e]) => {
    if (e?.isIntersecting) addEventListener('scroll', andar, { passive: true });
    else removeEventListener('scroll', andar);
    andar();
  }, { rootMargin: '20% 0px' }).observe(caja);
  quieto.addEventListener('change', andar);
}
