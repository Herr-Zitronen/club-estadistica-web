// Dibuja la historia con la tarjeta gráfica (WebGL): de las curvas de nivel a las observaciones, y de ahí al
// histograma. Los puntos se suben una vez; en cada cuadro solo cambian unos pocos números y los mueve la gráfica.
import { ALTURA, CIMA, MARGENES } from './datos';
import { suave, type estado } from './guion.mjs';

const INCL = 0.42, ALTO = 1.12, GIRO = -0.3; // Los mismos de scripts/relieve-geometria.mjs.
/** El color entra en los datos cuando se vuelven encuestas: del blanco al petróleo claro. */
const TINTA = [240, 245, 246], DATO = [134, 186, 196];

export interface Datos {
  M: number;
  P: Float32Array;
  R: Float32Array;
  curvas: { l: number; seg: number[] }[];
}

/** Dónde va el eje del histograma: centro, base y píxeles por punto porcentual. */
export interface Eje { x: number; y: number; ppp: number; m: boolean }

interface Geo { W: number; H: number; m: boolean; E: number; cx: number; cy: number }

// Parte de la cuenta que hace Relieve.astro en CSS.
function geometria(W: number, H: number): Geo {
  const m = W < 700, baja = m && H < 600 && H > 500;
  return { W, H, m, E: m ? W / (baja ? 5.6 : 4.4) : Math.min(W / 6.9, H * 0.27), cx: (m ? 0.5 : 0.62) * W, cy: (baja ? 0.95 : m ? 0.86 : 0.8) * H };
}
/** El zoom parte de la cima (px, py), que no se mueve de su sitio al abrir la otra dimensión. */
const CO = Math.cos(GIRO), SI = Math.sin(GIRO), RX = CIMA[0] * CO - CIMA[1] * SI, RY = (CIMA[0] * SI + CIMA[1] * CO) * INCL - ALTURA * ALTO;

/** Color de los datos en un momento del guion, de 0 a 255. */
export const colorDato = (orden: number) => TINTA.map((c, i) => Math.round(c + (DATO[i]! - c) * suave(orden)));

// Del modelo (x, y, altura) a la pantalla, en píxeles CSS.
const PROYECTA = `uniform vec2 res;uniform vec3 giro;uniform vec3 camara;
vec2 proyecta(float x,float y,float h){float ry=x*giro.y+y*giro.x;return camara.xy+vec2(x*giro.x-y*giro.y,ry*giro.z-h*${ALTO})*camara.z;}
vec4 pantalla(vec2 p){return vec4(p.x/res.x*2.0-1.0,1.0-p.y/res.y*2.0,0.0,1.0);}`;

const PUNTOS = `attribute vec4 modelo;attribute vec4 antes;attribute vec2 despues;attribute vec3 dentro;
uniform vec3 paso;uniform vec3 elegido;uniform mediump float grosor;varying float alfa;
${PROYECTA}
float desfase(float t,float r){float v=clamp(t*1.45-r*0.45,0.0,1.0);return v*v*(3.0-2.0*v);}
void main(){
float r=modelo.w;
vec2 p=proyecta(modelo.x,modelo.y,modelo.z);
float a=0.42+0.125*clamp(2.0-(modelo.x*giro.y+modelo.y*giro.x),0.0,4.0);
float t=desfase(paso.x,r);
vec2 h=mix(mix(antes.xy,antes.zw,desfase(paso.y,r)),despues,desfase(paso.z,r));
p=mix(p,h,t);
alfa=mix(a,mix(0.38,0.95,dot(dentro,elegido)),t);
gl_Position=pantalla(p);gl_PointSize=grosor;}`;

const REDONDO = `precision mediump float;uniform vec3 color;uniform float grosor;varying float alfa;
void main(){float a=alfa*clamp(grosor*0.5-length(gl_PointCoord-0.5)*grosor,0.0,1.0);gl_FragColor=vec4(color*a,a);}`;

const CURVAS = `attribute vec3 modelo;uniform float fuerza;varying float alfa;
${PROYECTA}
void main(){alfa=fuerza*(0.55+0.45*modelo.z/${ALTURA.toFixed(4)});gl_Position=pantalla(proyecta(modelo.x,modelo.y,modelo.z));}`;

const LISO = `precision mediump float;uniform vec3 color;varying float alfa;
void main(){gl_FragColor=vec4(color*alfa,alfa);}`;

function programa(gl: WebGLRenderingContext, vertices: string, fragmentos: string) {
  const p = gl.createProgram()!;
  for (const [tipo, fuente] of [[gl.VERTEX_SHADER, vertices], [gl.FRAGMENT_SHADER, fragmentos]] as const) {
    const s = gl.createShader(tipo)!;
    gl.shaderSource(s, fuente); gl.compileShader(s); gl.attachShader(p, s);
  }
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(`Sombreador: ${gl.getProgramInfoLog(p)}`);
  const atributos = new Map<string, number>(), u = new Map<string, WebGLUniformLocation | null>();
  return {
    p,
    a: (n: string) => atributos.get(n) ?? atributos.set(n, gl.getAttribLocation(p, n)).get(n)!,
    u: (n: string) => (u.has(n) ? u.get(n)! : u.set(n, gl.getUniformLocation(p, n)).get(n)!),
  };
}

/** Devuelve null si el navegador no ofrece WebGL. */
export function crearPintor(lienzo: HTMLCanvasElement, { M, P, R, curvas }: Datos) {
  const gl = lienzo.getContext('webgl', { antialias: false, alpha: true, powerPreference: 'low-power' });
  if (!gl) return null;

  // Por observación: modelo (4), histograma con 100 y 400 (4), con 1600 (2) y si cae dentro de cada margen (3).
  const CAMPOS = 13, puntos = new Float32Array(M * CAMPOS);
  for (let i = 0; i < M; i++) {
    puntos.set(P.subarray(i * 4, i * 4 + 4), i * CAMPOS);
    for (let j = 0; j < 3; j++) puntos[i * CAMPOS + 10 + j] = Math.abs(R[i * 3 + j]!) <= MARGENES[j]! ? 1 : 0;
  }
  const trazos: number[] = [];
  for (const { l, seg } of curvas) for (let i = 0; i < seg.length; i += 2) trazos.push(seg[i]!, seg[i + 1]!, l);
  const vertices = new Float32Array(trazos);

  let g: Geo, D = 1;
  let gpu: ReturnType<typeof preparar>;

  function preparar() {
    const pp = programa(gl!, PUNTOS, REDONDO), pc = programa(gl!, CURVAS, LISO);
    const bp = gl!.createBuffer(), bc = gl!.createBuffer();
    gl!.bindBuffer(gl!.ARRAY_BUFFER, bc);
    gl!.bufferData(gl!.ARRAY_BUFFER, vertices, gl!.STATIC_DRAW);
    gl!.enable(gl!.BLEND);
    gl!.blendFunc(gl!.ONE, gl!.ONE_MINUS_SRC_ALPHA);
    return { pp, pc, bp, bc };
  }
  gpu = preparar();

  const subir = () => { gl.bindBuffer(gl.ARRAY_BUFFER, gpu.bp); gl.bufferData(gl.ARRAY_BUFFER, puntos, gl.STATIC_DRAW); };

  /** `bajo` es dónde termina el texto en móvil: el histograma no lo pisa. */
  function medir(ancho: number, alto: number, bajo: number): Eje {
    g = geometria(ancho, alto);
    // En celular, 1,5 basta para puntos redondos y son casi la mitad de píxeles.
    D = Math.min(devicePixelRatio || 1, g.m ? 1.5 : 2);
    lienzo.width = Math.round(g.W * D); lienzo.height = Math.round(g.H * D);

    // Histograma de puntos: un punto por encuesta, apilados según su resultado.
    const ppp = g.m ? Math.min(12, g.W / 34) : Math.min((30 * g.W) / 1280, 38), porColumna = g.m ? 4 : 8, paso = ppp / porColumna;
    const base = g.H * (g.m ? 0.81 : 0.85), centro = g.m ? g.W / 2 : g.W * 0.64;
    const cuenta = new Map<number, number>();
    let pico = 0;
    for (let i = 0; i < M; i++) { const k = Math.round(R[i * 3 + 2]! / 0.25), n = (cuenta.get(k) ?? 0) + 1; cuenta.set(k, n); pico = Math.max(pico, n); }
    const libre = g.m ? Math.max(56, base - 22 - bajo) : 0.52 * g.H;
    const sube = Math.min(paso, libre / Math.ceil(pico / (porColumna / 4)));
    for (let j = 0; j < 3; j++) {
      const b = [1, 0.5, 0.25][j]!, col = porColumna / 2 ** j;
      cuenta.clear();
      for (let i = 0; i < M; i++) {
        const k = Math.round(R[i * 3 + j]! / b), n = cuenta.get(k) ?? 0;
        cuenta.set(k, n + 1);
        puntos[i * CAMPOS + 4 + j * 2] = centro + k * b * ppp + ((n % col) - (col - 1) / 2) * paso;
        puntos[i * CAMPOS + 5 + j * 2] = base - 6 - Math.floor(n / col) * sube;
      }
    }
    subir();
    return { x: centro, y: base, ppp, m: g.m };
  }

  function apuntar(donde: number, tamano: number, salto: number, desde: number) {
    if (donde < 0) return;
    gl!.enableVertexAttribArray(donde);
    gl!.vertexAttribPointer(donde, tamano, gl!.FLOAT, false, salto * 4, desde * 4);
  }

  /** Dibuja un momento del guion y devuelve cuántas observaciones se ven. */
  function pintar(e: ReturnType<typeof estado>) {
    const { gira, orden, a4, a16, tamano } = e;
    const giro = GIRO + 1.25 * gira, inc = INCL + 0.12 * gira, Z = 1.3, dy = -(g.m ? 0.16 : 0.06) * g.H;
    const px = g.cx + RX * g.E, py = g.cy + RY * g.E;
    const cuantos = Math.round(e.nube * M);
    const color = colorDato(orden).map((c) => c / 255) as [number, number, number];
    const comun = (p: ReturnType<typeof programa>) => {
      gl!.useProgram(p.p);
      gl!.uniform2f(p.u('res'), g.W, g.H);
      gl!.uniform3f(p.u('giro'), Math.cos(giro), Math.sin(giro), inc);
      gl!.uniform3f(p.u('camara'), px + (g.cx - px) * Z, py + (g.cy - py) * Z + dy, g.E * Z);
      gl!.uniform3f(p.u('color'), ...color);
      for (let i = 0; i < 4; i++) gl!.disableVertexAttribArray(i);
    };

    gl!.viewport(0, 0, lienzo.width, lienzo.height);
    gl!.clear(gl!.COLOR_BUFFER_BIT);

    if (e.curvas > 0) {
      const { pc, bc } = gpu;
      comun(pc);
      gl!.bindBuffer(gl!.ARRAY_BUFFER, bc);
      apuntar(pc.a('modelo'), 3, 3, 0);
      // Las líneas miden un píxel de la pantalla, más finas que en CSS: se compensa con opacidad.
      gl!.uniform1f(pc.u('fuerza'), 0.34 * Math.min(D, 1.7) * e.curvas);
      gl!.drawArrays(gl!.LINES, 0, vertices.length / 3);
    }

    const { pp, bp } = gpu;
    comun(pp);
    gl!.bindBuffer(gl!.ARRAY_BUFFER, bp);
    apuntar(pp.a('modelo'), 4, CAMPOS, 0);
    apuntar(pp.a('antes'), 4, CAMPOS, 4);
    apuntar(pp.a('despues'), 2, CAMPOS, 8);
    apuntar(pp.a('dentro'), 3, CAMPOS, 10);
    gl!.uniform3f(pp.u('paso'), orden, a4, a16);
    gl!.uniform3f(pp.u('elegido'), +(tamano === 0), +(tamano === 1), +(tamano === 2));
    gl!.uniform1f(pp.u('grosor'), (g.m ? 2.8 : 3.4) * D);
    gl!.drawArrays(gl!.POINTS, 0, cuantos);
    return cuantos;
  }

  return {
    medir,
    pintar,
    tamanoDe: () => g,
    /** Safari puede soltar la gráfica en segundo plano: al recuperarla se vuelve a subir todo. */
    recuperar: () => { gpu = preparar(); subir(); },
  };
}
