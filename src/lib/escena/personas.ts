// Primer acto de la historia: la cámara se aleja de una persona hasta 1600. La cuadrícula se dibuja una sola vez
// fuera de pantalla y en cada cuadro solo se amplía un recorte: cuesta lo mismo con una que con 1600. De cerca,
// donde ampliar se vería borroso, los pocos puntos a la vista se dibujan uno a uno.
const LADO = 40, CELDA = 16;

export function crearPersonas(lienzo: HTMLCanvasElement) {
  const g = lienzo.getContext('2d')!;
  const todas = document.createElement('canvas');
  todas.width = todas.height = LADO * CELDA;
  const t = todas.getContext('2d')!;
  let semilla = 23;
  const colores = Array.from({ length: LADO * LADO }, () => ((semilla = (semilla * 16807) % 2147483647) % 2 ? '#f0f5f6' : '#4a8894'));
  const punto = (c: CanvasRenderingContext2D, f: number, col: number, tam: number, ox: number, oy: number) => {
    c.fillStyle = colores[f * LADO + col]!;
    c.beginPath();
    c.arc(ox + (col + 0.5) * tam, oy + (f + 0.5) * tam, tam * 0.36, 0, 7);
    c.fill();
  };
  for (let i = 0; i < LADO * LADO; i++) punto(t, (i / LADO) | 0, i % LADO, CELDA, 0, 0);
  let x = 0, y = 0, lado = 0, limpio = false;
  return {
    /** `bajo` es dónde termina el texto en móvil: la cuadrícula va debajo. */
    medir(bajo: number) {
      const w = lienzo.clientWidth, h = lienzo.clientHeight, d = Math.min(devicePixelRatio || 1, w < 700 ? 1.5 : 2), movil = w < 861;
      lienzo.width = w * d; lienzo.height = h * d;
      g.setTransform(d, 0, 0, d, 0, 0);
      const libre = movil ? h - bajo - 80 : h * 0.72;
      lado = Math.max(120, Math.min(movil ? w * 0.82 : w * 0.4, libre));
      x = movil ? (w - lado) / 2 : w * 0.72 - lado / 2;
      y = movil ? bajo + 16 : (h - lado) / 2;
    },
    /** Devuelve cuántas personas se ven. */
    pintar(avance: number, opacidad: number) {
      const cuantas = Math.pow(LADO * LADO, avance), porLado = Math.sqrt(cuantas), corte = porLado * CELDA;
      // Ya oculto y en blanco, no se vuelve a borrar: borrar el lienzo entero en cada cuadro cuesta.
      if (opacidad > 0 || !limpio) g.clearRect(0, 0, lienzo.clientWidth, lienzo.clientHeight);
      limpio = opacidad <= 0;
      if (opacidad > 0) {
        g.globalAlpha = opacidad;
        if (porLado > 16) g.drawImage(todas, 0, 0, corte, corte, x, y, lado, lado);
        else {
          g.save();
          g.beginPath();
          g.rect(x, y, lado, lado);
          g.clip();
          for (let f = 0; f < porLado; f++) for (let c = 0; c < porLado; c++) punto(g, f, c, lado / porLado, x, y);
          g.restore();
        }
        g.globalAlpha = 1;
      }
      return Math.round(cuantas);
    },
  };
}
