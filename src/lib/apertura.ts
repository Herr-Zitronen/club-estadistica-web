// La apertura: las observaciones se elevan hasta formar el relieve mientras la cámara se inclina, y el último
// cuadro coincide con la imagen fija, que la releva. La gráfica hace el trabajo: en cada cuadro cambia un número.
import { sembrar, trazarCurvas, ALTURA } from './escena/datos';

const DURA = 2600;
const VERTICES = `attribute vec4 m;uniform vec2 res;uniform vec3 camara;uniform float t,grosor,linea;varying float a;
void main(){
float k=linea>0.0?t:clamp(t*1.6-m.w*0.6,0.0,1.0);k=k*k*(3.0-2.0*k);
float giro=mix(-1.25,-0.3,k),incl=mix(1.0,0.42,k),x=m.x*cos(giro)-m.y*sin(giro),y=m.x*sin(giro)+m.y*cos(giro);
vec2 p=camara.xy+vec2(x,y*incl-m.z*1.12*k)*camara.z*mix(1.35,1.0,k);
gl_Position=vec4(p.x/res.x*2.0-1.0,1.0-p.y/res.y*2.0,0.0,1.0);gl_PointSize=grosor;
a=(linea>0.0?linea*smoothstep(0.55,1.0,t):0.45+0.5*m.z/${ALTURA.toFixed(4)})*smoothstep(0.0,24.0,p.y);}`;
const FRAGMENTOS = 'precision mediump float;varying float a;void main(){gl_FragColor=vec4(vec3(0.76,0.85,0.86)*a,a);}';

export function abrir(portada: HTMLElement) {
  const raiz = document.documentElement;
  const terminar = () => raiz.classList.remove('abre');
  const lienzo = portada.querySelector<HTMLCanvasElement>('canvas');
  const caja = portada.querySelector<HTMLElement>('picture.caja');
  if (!raiz.classList.contains('abre')) return;
  const gl = lienzo?.getContext('webgl', { antialias: false, powerPreference: 'low-power' });
  if (!lienzo || !caja || !gl || scrollY > 40) return terminar();

  const movil = innerWidth < 700, D = Math.min(devicePixelRatio || 1, movil ? 1.5 : 2);
  const marco = lienzo.getBoundingClientRect(), r = caja.getBoundingClientRect(), estilo = getComputedStyle(caja);
  const v = (n: string) => parseFloat(estilo.getPropertyValue(n));
  const k = r.width / v('--ancho');
  lienzo.width = marco.width * D; lienzo.height = marco.height * D;
  // El contexto nace con el tamaño por defecto del lienzo: sin esto se dibuja en una esquina.
  gl.viewport(0, 0, lienzo.width, lienzo.height);

  const M = movil ? 1400 : 3000;
  const puntos = sembrar(M);
  const trazos: number[] = [];
  for (const { l, seg } of trazarCurvas(movil ? 44 : 72)) for (let i = 0; i < seg.length; i += 2) trazos.push(seg[i]!, seg[i + 1]!, l, 0);

  const p = gl.createProgram()!;
  for (const [tipo, fuente] of [[gl.VERTEX_SHADER, VERTICES], [gl.FRAGMENT_SHADER, FRAGMENTOS]] as const) {
    const s = gl.createShader(tipo)!;
    gl.shaderSource(s, fuente); gl.compileShader(s); gl.attachShader(p, s);
  }
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return terminar();
  gl.useProgram(p);
  const u = (n: string) => gl.getUniformLocation(p, n);
  const [t, linea] = [u('t'), u('linea')];
  gl.uniform2f(u('res'), marco.width, marco.height);
  gl.uniform3f(u('camara'), r.left - marco.left + v('--ox') * k, r.top - marco.top + v('--oy') * k, v('--escala') * k);
  gl.uniform1f(u('grosor'), 1.8 * D);
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  const buffer = (datos: Float32Array) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, datos, gl.STATIC_DRAW); return b; };
  const nube = buffer(puntos), curvas = buffer(new Float32Array(trazos));
  const donde = gl.getAttribLocation(p, 'm');
  gl.enableVertexAttribArray(donde);

  let inicio = 0, antes = 0, lentos = 0;
  const fin = () => { terminar(); lienzo.classList.add('hecho'); };
  const paso = (ahora: number) => {
    inicio ||= ahora;
    // Si el equipo no da la talla, no se insiste: se muestra la imagen fija.
    if (antes && ahora - antes > 45 && ++lentos > 5) return fin();
    antes = ahora;
    const s = Math.min(1, (ahora - inicio) / DURA);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform1f(t, s);
    for (const [b, n, modo, fuerza] of [[curvas, trazos.length / 4, gl.LINES, 0.3], [nube, M, gl.POINTS, 0]] as const) {
      gl.bindBuffer(gl.ARRAY_BUFFER, b);
      gl.vertexAttribPointer(donde, 4, gl.FLOAT, false, 0, 0);
      gl.uniform1f(linea, fuerza);
      gl.drawArrays(modo, 0, n);
    }
    if (s < 1 && scrollY < innerHeight) requestAnimationFrame(paso);
    else fin();
  };
  requestAnimationFrame(paso);
}
