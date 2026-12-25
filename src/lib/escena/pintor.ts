// Dibuja la historia en el lienzo: de las curvas de nivel a las observaciones, y de ahí al histograma.
import { ALTURA, CIMA, MARGENES } from './datos';
import { desfase, mezcla, suave, tramo, type estado } from './guion.mjs';

const INCL = 0.42, ALTO = 1.12, GIRO = -0.3; // Los mismos de scripts/relieve-geometria.mjs.
/** Niveles de opacidad de los puntos: cada uno se dibuja junto. */
const NIVELES = 11;

export interface Datos {
  M: number;
  P: Float32Array;
  R: Float32Array;
  curvas: { l: number; seg: number[] }[];
}

interface Geo { W: number; H: number; m: boolean; E: number; cx: number; cy: number }

// Parte de la cuenta que hace Relieve.astro en CSS.
function geometria(W: number, H: number): Geo {
  const m = W < 700, baja = m && H < 600 && H > 500;
  return { W, H, m, E: m ? W / (baja ? 5.6 : 4.4) : Math.min(W / 6.9, H * 0.27), cx: (m ? 0.5 : 0.62) * W, cy: (baja ? 0.95 : m ? 0.86 : 0.8) * H };
}
/** El zoom parte de la cima (px, py), que no se mueve de su sitio al abrir la otra dimensión. */
const CO = Math.cos(GIRO), SI = Math.sin(GIRO), RX = CIMA[0] * CO - CIMA[1] * SI, RY = (CIMA[0] * SI + CIMA[1] * CO) * INCL - ALTURA * ALTO;

export function crearPintor(lienzo: HTMLCanvasElement, { M, P, R, curvas }: Datos) {
  const cx = lienzo.getContext('2d')!;
  const pos = [0, 1, 2].map(() => new Float32Array(M * 2));
  const cubos = Array.from({ length: NIVELES }, () => new Float32Array(M * 2)), llenos = new Int32Array(NIVELES);
  // Un punto ya dibujado: copiarlo cuesta menos que trazar cada uno en cada cuadro.
  const punto = document.createElement('canvas');
  let g: Geo, D = 1, tinta = '', letra = '', lado = 0;
  let eje: { ppp: number; base: number; cx: number };

  /** `bajo` es dónde termina el texto en móvil: el histograma no lo pisa. */
  function medir(ancho: number, alto: number, bajo: number, color: string, fuente: string) {
    g = geometria(ancho, alto);
    D = Math.min(devicePixelRatio || 1, g.m ? 2 : 1.5);
    lienzo.width = Math.round(g.W * D); lienzo.height = Math.round(g.H * D);
    tinta = color; letra = `400 16px ${fuente}`;
    lado = Math.ceil((g.m ? 2.3 : 3) * D) + 2;
    punto.width = punto.height = lado;
    const p = punto.getContext('2d')!;
    p.fillStyle = tinta; p.beginPath(); p.arc(lado / 2, lado / 2, (lado - 2) / 2, 0, 2 * Math.PI); p.fill();

    // Histograma de puntos: un punto por encuesta, apilados según su resultado.
    const ppp = g.m ? Math.min(12, g.W / 34) : Math.min((30 * g.W) / 1280, 38), porColumna = g.m ? 4 : 8, paso = ppp / porColumna;
    const base = g.H * (g.m ? 0.81 : 0.85), centro = g.m ? g.W / 2 : g.W * 0.64;
    const cuenta = new Map<number, number>();
    let pico = 0;
    for (let i = 0; i < M; i++) { const k = Math.round(R[i * 3 + 2]! / 0.25), n = (cuenta.get(k) ?? 0) + 1; cuenta.set(k, n); pico = Math.max(pico, n); }
    const libre = g.m ? Math.max(56, base - 22 - bajo) : 0.52 * g.H;
    const sube = Math.min(paso, libre / Math.ceil(pico / (porColumna / 4)));
    eje = { ppp, base, cx: centro };
    pos.forEach((Q, j) => {
      const b = [1, 0.5, 0.25][j]!, col = porColumna / 2 ** j;
      cuenta.clear();
      for (let i = 0; i < M; i++) {
        const k = Math.round(R[i * 3 + j]! / b), n = cuenta.get(k) ?? 0;
        cuenta.set(k, n + 1);
        Q[i * 2] = centro + k * b * ppp + ((n % col) - (col - 1) / 2) * paso;
        Q[i * 2 + 1] = base - 6 - Math.floor(n / col) * sube;
      }
    });
  }

  /** Dibuja un momento del guion y devuelve cuántas observaciones se ven. */
  function pintar(e: ReturnType<typeof estado>) {
    const { gira, orden, a4, a16, tamano } = e;
    const giro = GIRO + 1.25 * gira, inc = INCL + 0.12 * gira, Z = 1.3, dy = -(g.m ? 0.16 : 0.06) * g.H;
    const co = Math.cos(giro), si = Math.sin(giro), px = g.cx + RX * g.E, py = g.cy + RY * g.E;
    // Coeficientes de proyección sueltos: evita crear un vector por punto en cada cuadro.
    const ax = px + (g.cx - px) * Z, ay = py + (g.cy - py) * Z + dy, ez = g.E * Z;
    const cuantos = Math.round(e.nube * M);

    cx.setTransform(D, 0, 0, D, 0, 0);
    cx.clearRect(0, 0, g.W, g.H);
    cx.strokeStyle = cx.fillStyle = tinta;

    if (e.curvas > 0) {
      cx.lineWidth = 1;
      for (const { l, seg } of curvas) {
        cx.globalAlpha = 0.34 * e.curvas * (0.55 + (0.45 * l) / ALTURA);
        cx.beginPath();
        for (let i = 0; i < seg.length; i += 2) {
          const x = seg[i]!, y = seg[i + 1]!, u = ax + (x * co - y * si) * ez, v = ay + ((x * si + y * co) * inc - l * ALTO) * ez;
          if (i & 2) cx.lineTo(u, v); else cx.moveTo(u, v);
        }
        cx.stroke();
      }
    }

    const limite = MARGENES[tamano]!, [h0, h1, h2] = pos as [Float32Array, Float32Array, Float32Array];
    llenos.fill(0);
    for (let i = 0; i < cuantos; i++) {
      const r = P[i * 4 + 3]!;
      let x = 0, y = 0, alfa = 0;
      if (orden < 1) {
        const X = P[i * 4]!, Y = P[i * 4 + 1]!, ry = X * si + Y * co;
        x = ax + (X * co - Y * si) * ez; y = ay + (ry * inc - P[i * 4 + 2]! * ALTO) * ez;
        alfa = 0.42 + 0.125 * Math.min(4, Math.max(0, 2 - ry));
      }
      if (orden > 0) {
        const k4 = desfase(a4, r), k16 = desfase(a16, r), t = orden < 1 ? desfase(orden, r) : 1, n = i * 2;
        let hx = h0[n]! + (h1[n]! - h0[n]!) * k4, hy = h0[n + 1]! + (h1[n + 1]! - h0[n + 1]!) * k4;
        hx += (h2[n]! - hx) * k16; hy += (h2[n + 1]! - hy) * k16;
        x += (hx - x) * t; y += (hy - y) * t;
        alfa += ((Math.abs(R[i * 3 + tamano]!) <= limite ? 0.95 : 0.38) - alfa) * t;
      }
      const c = (alfa * 10 + 0.5) | 0, B = cubos[c]!, n = llenos[c]!;
      B[n] = x; B[n + 1] = y; llenos[c] = n + 2;
    }
    const d = lado / D, medio = d / 2;
    for (let c = 0; c < NIVELES; c++) {
      const B = cubos[c]!, n = llenos[c]!;
      cx.globalAlpha = c / 10;
      for (let i = 0; i < n; i += 2) cx.drawImage(punto, B[i]! - medio, B[i + 1]! - medio, d, d);
    }

    if (orden > 0.4) {
      const o = tramo(orden, 0.4, 1), mm = mezcla(mezcla(MARGENES[0], MARGENES[1], suave(a4)), MARGENES[2], suave(a16)), { ppp, base: y, cx: X } = eje;
      const x1 = X - mm * ppp, x2 = X + mm * ppp;
      cx.globalAlpha = o; cx.lineWidth = 1.5; cx.beginPath();
      cx.moveTo(x1, y + 10); cx.lineTo(x2, y + 10); cx.moveTo(x1, y + 4); cx.lineTo(x1, y + 16); cx.moveTo(x2, y + 4); cx.lineTo(x2, y + 16);
      cx.stroke();
      cx.font = letra; cx.textAlign = 'center'; cx.globalAlpha = o * 0.85;
      for (let v = 40; v <= 60; v += g.m ? 10 : 5) cx.fillText(`${v}\u00a0%`, X + (v - 50) * ppp, y + 40);
    }
    return cuantos;
  }

  return { medir, pintar, tamanoDe: () => g };
}
