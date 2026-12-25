// La historia de Inicio: de las curvas de nivel (el modelo) a sus observaciones, y de ahí a la encuesta.
// Todo depende de `s`, el avance, que sale directamente del desplazamiento: sin frenos ni paradas.

/** Avance al entrar, al salir y en cada tamaño de encuesta. */
const INICIO = 1, FINAL = 3.45, TAMANOS = [2.3, 2.88, FINAL] as const;
const INCL = 0.42, ALTO = 1.12, GIRO = -0.3; // Los mismos de scripts/relieve-geometria.mjs.
const PASO = 0.115;

const mezcla = (a: number, b: number, t: number) => a + (b - a) * t;
const tramo = (v: number, a: number, b: number) => Math.min(1, Math.max(0, (v - a) / (b - a)));
const suave = (t: number) => t * t * (3 - 2 * t);

// Tres normales bivariadas: media x, media y, desviación x, desviación y, correlación y la fracción acumulada de
// observaciones que le toca, según su volumen (peso × desviaciones × √(1 − r²)).
const MEZ = [[-0.9, 0.15, 0.62, 0.5, 0.35, 0.4841], [0.75, -0.35, 0.5, 0.62, -0.3, 0.8883], [0.2, 1.15, 0.42, 0.38, 0, 1]] as const;
// Escrita entera, con los números ya operados: se llama miles de veces al abrir.
function densidad(x: number, y: number) {
  const a = (x + 0.9) / 0.62, b = (y - 0.15) / 0.5, c = (x - 0.75) / 0.5, d = (y + 0.35) / 0.62, e = (x - 0.2) / 0.42, f = (y - 1.15) / 0.38;
  return Math.exp((a * a - 0.7 * a * b + b * b) / -1.755) + 0.82 * Math.exp((c * c + 0.6 * c * d + d * d) / -1.82) + 0.42 * Math.exp((e * e + f * f) / -2);
}
const CIMA = [-0.88, 0.16] as const, ALTURA = densidad(...CIMA);

// Generador con semilla: la misma nube en cada visita.
let semilla = 1977;
function entero() {
  semilla = (semilla + 0x6d2b79f5) | 0;
  let t = Math.imul(semilla ^ (semilla >>> 15), 1 | semilla);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return t ^ (t >>> 14);
}
const azar = () => (entero() >>> 0) / 4294967296;
const normal = () => Math.sqrt(-2 * Math.log(1 - azar())) * Math.cos(2 * Math.PI * azar());

interface Geo { W: number; H: number; m: boolean; E: number; cx: number; cy: number }
interface Camara { co: number; si: number; inc: number; Z: number; dy: number; px: number; py: number }

// La misma cuenta que hace Relieve.astro en CSS.
function geometria(W: number, H: number): Geo {
  const m = W < 700, baja = m && H < 600 && H > 500;
  return { W, H, m, E: m ? W / (baja ? 5.6 : 4.4) : Math.min(W / 6.9, H * 0.27), cx: (m ? 0.5 : 0.62) * W, cy: (baja ? 0.95 : m ? 0.86 : 0.8) * H };
}
/** El zoom parte de la cima (px, py), que no se mueve de su sitio al abrir la otra dimensión. */
const CO = Math.cos(GIRO), SI = Math.sin(GIRO), RX = CIMA[0] * CO - CIMA[1] * SI, RY = (CIMA[0] * SI + CIMA[1] * CO) * INCL - ALTURA * ALTO;
const camara = (g: Geo, giro = GIRO, inc = INCL, Z = 1, dy = 0): Camara => ({ co: Math.cos(giro), si: Math.sin(giro), inc, Z, dy, px: g.cx + RX * g.E, py: g.cy + RY * g.E });

/** Curvas de nivel como segmentos sueltos x1, y1, x2, y2. */
function trazarCurvas(n: number) {
  const o = -3.3, p = 6.6 / n, F = n + 1, V = new Float32Array(F * F), niveles: { l: number; seg: number[] }[] = [];
  for (let i = 0; i < F; i++) for (let j = 0; j < F; j++) V[i * F + j] = densidad(o + i * p, o + j * p);
  for (let l = PASO; l < ALTURA; l += PASO) {
    const seg: number[] = [];
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const q = i * F + j, v0 = V[q]! - l, v1 = V[q + F]! - l, v2 = V[q + F + 1]! - l, v3 = V[q + 1]! - l;
      const caso = +(v0 < 0) + +(v1 < 0) + +(v2 < 0) + +(v3 < 0);
      if (caso === 0 || caso === 4) continue;
      if (v0 < 0 !== v1 < 0) seg.push(o + (i + v0 / (v0 - v1)) * p, o + j * p);
      if (v1 < 0 !== v2 < 0) seg.push(o + (i + 1) * p, o + (j + v1 / (v1 - v2)) * p);
      if (v2 < 0 !== v3 < 0) seg.push(o + (i + 1 - v2 / (v2 - v3)) * p, o + (j + 1) * p);
      if (v3 < 0 !== v0 < 0) seg.push(o + i * p, o + (j + 1 - v3 / (v3 - v0)) * p);
    }
    niveles.push({ l, seg });
  }
  return niveles;
}

/** Observaciones de la misma mezcla que dibuja el relieve: x, y, altura y un retraso propio. */
function sembrar(M: number) {
  const P = new Float32Array(M * 4);
  for (let i = 0; i < M * 4; i += 4) {
    const u = azar(), [mx, my, p, q, r] = MEZ.find((m) => u <= m[5])!, z1 = normal(), x = mx + p * z1, y = my + q * (r * z1 + Math.sqrt(1 - r * r) * normal());
    P[i] = x; P[i + 1] = y; P[i + 2] = densidad(x, y); P[i + 3] = azar();
  }
  return P;
}
/** Unos en un entero de 32 bits. */
function unos(v: number) {
  v -= (v >>> 1) & 0x55555555; v = (v & 0x33333333) + ((v >>> 2) & 0x33333333);
  return Math.imul((v + (v >>> 4)) & 0x0f0f0f0f, 0x01010101) >>> 24;
}
/**
 * Cada encuesta pregunta a 100 personas y sigue hasta 400 y 1600. Cada bit al azar es una respuesta de sí o no:
 * se simulan todas, de 32 en 32. Guarda la distancia al 50 % en cada tamaño.
 */
function encuestar(M: number) {
  const R = new Float32Array(M * 3);
  for (let i = 0; i < M; i++) {
    let si = 0, hechas = 0;
    [100, 400, 1600].forEach((n, j) => {
      for (; hechas < n; ) { const k = Math.min(32, n - hechas); si += unos(entero() >>> (32 - k)); hechas += k; }
      R[i * 3 + j] = (si * 100) / n - 50;
    });
  }
  return R;
}
/** 1,96 errores típicos, 196·√(0,25/n), con 100, 400 y 1600 personas. */
const MARGENES = [9.8, 4.9, 2.45] as const;
const desfase = (t: number, r: number) => { const v = t * 1.45 - r * 0.45; return v <= 0 ? 0 : v >= 1 ? 1 : suave(v); };

/** Deja respirar al navegador entre cálculos: en un celular modesto juntos serían una sola tarea larga. */
const pausa = () => new Promise((listo) => setTimeout(listo));

export async function iniciarEscena(pista: HTMLElement) {
  const q = <T extends HTMLElement = HTMLElement>(sel: string) => pista.querySelector<T>(sel)!;
  const viva = document.documentElement.classList.contains('escena-viva');
  const marco = q('.es-marco'), lienzo = q<HTMLCanvasElement>('.es-puntos');
  const uno = q('.es-uno'), dos = q('.es-dos'), num = q('.es-num'), dentro = q('.es-dentro');
  const cx = lienzo.getContext('2d')!;
  const botones = [...pista.querySelectorAll<HTMLButtonElement>('[data-n]')], textos = [...pista.querySelectorAll<HTMLElement>('[data-margen]')];

  const movil = innerWidth < 700;
  const M = movil ? 1100 : 2400;
  const curvas = trazarCurvas(movil ? 56 : 76);
  await pausa(); const P = sembrar(M);
  await pausa(); const R = encuestar(M);
  await pausa();

  let g: Geo, D = 1, tinta = '', letra = '', muestra = -1;
  let eje: { ppp: number; base: number; cx: number; sd: number; alto: number };
  const pos = [0, 1, 2].map(() => new Float32Array(M * 2));
  const cubos = Array.from({ length: 11 }, () => new Float32Array(M * 2)), llenos = new Int32Array(11);

  // Escribir solo lo que cambia: cada estilo de más obliga al navegador a revisar la página.
  const previo = new Map<unknown, Map<string, string>>();
  const pon = (e: HTMLElement, prop: string, v: string) => {
    const p = previo.get(e) ?? new Map<string, string>();
    if (p.get(prop) !== v) e.style.setProperty(prop, v);
    previo.set(e, p.set(prop, v));
  };
  const verSi = (e: HTMLElement, o: number) => { pon(e, 'opacity', o.toFixed(3)); pon(e, 'visibility', o > 0 ? 'visible' : 'hidden'); };

  function medir() {
    g = geometria(marco.clientWidth, lienzo.clientHeight);
    D = Math.min(devicePixelRatio || 1, 1.5);
    lienzo.width = Math.round(g.W * D); lienzo.height = Math.round(g.H * D);
    const estilo = getComputedStyle(marco);
    tinta = estilo.color; letra = `400 16px ${estilo.fontFamily}`;
    // Histograma de puntos: un punto por encuesta, apilados según su resultado.
    const ppp = g.m ? Math.min(12, g.W / 34) : Math.min((30 * g.W) / 1280, 38), porColumna = g.m ? 4 : 8, ancho = ppp / porColumna;
    const base = g.H * (g.m ? 0.81 : 0.85), centro = g.m ? g.W / 2 : g.W * 0.64;
    const cuenta = new Map<number, number>();
    let pico = 0;
    for (let i = 0; i < M; i++) { const k = Math.round(R[i * 3 + 2]! / 0.25), n = (cuenta.get(k) ?? 0) + 1; cuenta.set(k, n); pico = Math.max(pico, n); }
    const filas = Math.ceil(pico / (porColumna / 4));
    const libre = g.m ? Math.max(56, base - 22 - (viva ? dos.offsetTop + dos.offsetHeight : 0)) : 0.52 * g.H;
    const sube = Math.min(ancho, libre / filas);
    eje = { ppp, base, cx: centro, sd: 1.25 * ppp, alto: filas * sube };
    pos.forEach((Q, j) => {
      const b = [1, 0.5, 0.25][j]!, col = porColumna / 2 ** j;
      cuenta.clear();
      for (let i = 0; i < M; i++) {
        const k = Math.round(R[i * 3 + j]! / b), n = cuenta.get(k) ?? 0;
        cuenta.set(k, n + 1);
        Q[i * 2] = centro + k * b * ppp + ((n % col) - (col - 1) / 2) * ancho;
        Q[i * 2 + 1] = base - 6 - Math.floor(n / col) * sube;
      }
    });
    muestra = -1;
  }

  function pintar(s: number) {
    const gira = suave(tramo(s, 0.8, 2)), orden = tramo(s, 1.62, 2.12), a4 = tramo(s, 2.42, 2.74), a16 = tramo(s, 3.02, 3.34);
    const k = camara(g, GIRO + 1.25 * gira, INCL + 0.12 * gira, 1.3, -(g.m ? 0.04 : 0.06) * g.H * suave(tramo(s, 0.8, 1.5)));

    if (viva) {
      const v1 = 1 - suave(tramo(s, 1.62, 1.78)), v2 = suave(tramo(s, 1.86, 2.08));
      verSi(uno, v1); pon(uno, 'transform', `translateY(${((v1 - 1) * 24).toFixed(1)}px)`);
      verSi(dos, v2); pon(dos, 'transform', `translateY(${((1 - v2) * 24).toFixed(1)}px)`);
    }

    cx.setTransform(D, 0, 0, D, 0, 0);
    cx.clearRect(0, 0, g.W, g.H);
    const cuantos = Math.round(mezcla(0.15, 1, suave(tramo(s, INICIO, 1.5))) * M);
    // De diez en diez: escribir en cada cuadro obligaría a recolocar el texto cada vez.
    const cifra = (cuantos - (cuantos % 10)).toLocaleString('es-EC');
    if (s < 1.8 && num.textContent !== cifra) num.textContent = cifra;
    cx.strokeStyle = cx.fillStyle = tinta;

    // Coeficientes de proyección sueltos: evita crear un vector por punto en cada cuadro.
    const { co, si, inc } = k, ax = k.px + (g.cx - k.px) * k.Z, ay = k.py + (g.cy - k.py) * k.Z + k.dy, ez = g.E * k.Z;
    if (orden < 1) {
      cx.lineWidth = 1;
      for (const { l, seg } of curvas) {
        cx.globalAlpha = 0.34 * (1 - orden) * (0.55 + (0.45 * l) / ALTURA);
        cx.beginPath();
        for (let i = 0; i < seg.length; i += 2) {
          const x = seg[i]!, y = seg[i + 1]!, u = ax + (x * co - y * si) * ez, v = ay + ((x * si + y * co) * inc - l * ALTO) * ez;
          if (i & 2) cx.lineTo(u, v); else cx.moveTo(u, v);
        }
        cx.stroke();
      }
    }
    const j = a16 >= 0.5 ? 2 : a4 >= 0.5 ? 1 : 0, limite = MARGENES[j], [h0, h1, h2] = pos as [Float32Array, Float32Array, Float32Array];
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
        alfa += ((Math.abs(R[i * 3 + j]!) <= limite ? 0.95 : 0.38) - alfa) * t;
      }
      const c = (alfa * 10 + 0.5) | 0, B = cubos[c]!, n = llenos[c]!;
      B[n] = x; B[n + 1] = y; llenos[c] = n + 2;
    }
    // Un trazo por nivel de opacidad. El desplazamiento mínimo es porque un segmento de largo cero puede no dibujarse.
    cx.lineCap = 'round'; cx.lineWidth = g.m ? 2.3 : 3;
    cubos.forEach((B, c) => {
      const n = llenos[c]!;
      if (!n) return;
      cx.globalAlpha = c / 10; cx.beginPath();
      for (let i = 0; i < n; i += 2) { cx.moveTo(B[i]!, B[i + 1]!); cx.lineTo(B[i]! + 0.01, B[i + 1]!); }
      cx.stroke();
    });

    if (orden > 0.4) {
      const o = tramo(orden, 0.4, 1), mm = mezcla(mezcla(MARGENES[0], MARGENES[1], suave(a4)), MARGENES[2], suave(a16)), { ppp, base: y, cx: X } = eje;
      const x1 = X - mm * ppp, x2 = X + mm * ppp;
      cx.globalAlpha = o; cx.lineWidth = 1.5; cx.beginPath();
      cx.moveTo(x1, y + 10); cx.lineTo(x2, y + 10); cx.moveTo(x1, y + 4); cx.lineTo(x1, y + 16); cx.moveTo(x2, y + 4); cx.lineTo(x2, y + 16);
      cx.stroke();
      cx.font = letra; cx.textAlign = 'center'; cx.globalAlpha = o * 0.85;
      for (let v = 40; v <= 60; v += g.m ? 10 : 5) cx.fillText(`${v}\u00a0%`, X + (v - 50) * ppp, y + 40);
    }
    if (j !== muestra) {
      muestra = j;
      let caen = 0;
      for (let i = 0; i < M; i++) if (Math.abs(R[i * 3 + j]!) <= limite) caen++;
      botones.forEach((e, i) => { e.ariaPressed = `${i === j}`; });
      textos.forEach((e, i) => e.classList.toggle('es-on', i === j));
      dentro.textContent = `${caen.toLocaleString('es-EC')} de las ${M.toLocaleString('es-EC')} encuestas cayeron dentro de ese margen.`;
    }
  }

  num.parentElement!.hidden = false;
  if (!viva) {
    const fija = () => { medir(); pintar(FINAL); };
    fija();
    document.fonts.ready.then(fija);
    addEventListener('resize', () => { if (marco.clientWidth !== g.W) fija(); });
    return;
  }

  let S = -1, cuadro = 0;
  /** Píxeles de desplazamiento que dura la vista fija, y cuántos van recorridos. */
  const tramoFijo = () => {
    const arriba = parseFloat(getComputedStyle(marco).top) || 0;
    return [pista.offsetHeight - marco.offsetHeight, arriba - pista.getBoundingClientRect().top] as const;
  };
  const paso = () => {
    cuadro = 0;
    const [largo, va] = tramoFijo(), s = mezcla(INICIO, FINAL, Math.min(1, Math.max(0, va / largo)));
    if (s === S) return;
    S = s; pintar(s);
  };
  const andar = () => { cuadro ||= requestAnimationFrame(paso); };
  const rehacer = () => { medir(); S = -1; andar(); };

  rehacer();
  document.fonts.ready.then(rehacer);
  addEventListener('scroll', andar, { passive: true });
  botones.forEach((e, i) => e.addEventListener('click', () => {
    const [largo, va] = tramoFijo();
    scrollTo({ top: scrollY - va + (largo * (TAMANOS[i]! - INICIO)) / (FINAL - INICIO), behavior: 'smooth' });
  }));

  let espera = 0;
  addEventListener('resize', () => {
    clearTimeout(espera);
    espera = window.setTimeout(() => { if (marco.clientWidth !== g.W || lienzo.clientHeight !== g.H) rehacer(); }, 120);
  });
}
