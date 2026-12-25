// Diagnóstico temporal de fluidez: solo se carga con «?medir» en la dirección. Quitar al cerrar la medición.
// Mide el intervalo entre cuadros mientras la historia está a la vista y se desplaza, y lo que tarda cada dibujo.
// El tiempo de dibujo es el de dar las órdenes al lienzo; lo que tarda la tarjeta gráfica se ve en el intervalo.

export function crearMedidor(pista: HTMLElement) {
  // Plegado: no tapa el gráfico mientras se prueba. Se abre para leer el resultado.
  const caja = document.createElement('details'), titulo = document.createElement('summary');
  titulo.textContent = 'Medición'; titulo.style.cssText = 'cursor:pointer;min-height:24px';
  caja.style.cssText = 'position:fixed;right:8px;top:64px;max-width:calc(100% - 16px);z-index:99;padding:8px 10px;background:#fff;color:#111;border:1px solid #999;font:12px/1.4 ui-monospace,monospace;white-space:pre-wrap';
  const texto = document.createElement('div'), boton = document.createElement('button');
  boton.type = 'button'; boton.textContent = 'Reiniciar'; boton.style.cssText = 'margin-top:6px;min-height:32px;padding:0 12px';
  caja.append(titulo, texto, boton); document.body.append(caja);

  let cuadros: { dt: number; ms: number; s: number }[] = [];
  let antes = 0, movido = 0, escrito = 0, dibujo = 0, avance = 0;
  boton.addEventListener('click', () => { cuadros = []; escrito = 0; });
  addEventListener('scroll', () => { movido = performance.now(); }, { passive: true });

  const cuantil = (v: number[], q: number) => v[Math.min(v.length - 1, Math.floor(v.length * q))] ?? 0;
  const mas = (v: number[], ms: number) => ((100 * v.filter((x) => x > ms).length) / v.length).toFixed(1);
  const informe = () => {
    if (cuadros.length < 10) return 'Desliza por la historia (bajar y subir).';
    const dt = cuadros.map((c) => c.dt).sort((a, b) => a - b), ms = cuadros.filter((c) => c.ms).map((c) => c.ms).sort((a, b) => a - b);
    const tipico = cuantil(dt, 0.5), perdidos = dt.filter((d) => d > tipico * 1.5).length;
    const peores = [...cuadros].sort((a, b) => b.dt - a.dt).slice(0, 3);
    return [
      `cuadros ${cuadros.length} · típico ${tipico.toFixed(0)} ms (${Math.round(1000 / tipico)} fps)`,
      `lentos ${perdidos} (${((100 * perdidos) / dt.length).toFixed(1)} %) · p95 ${cuantil(dt, 0.95).toFixed(0)} ms`,
      `de más de 20 ms: ${mas(dt, 20)} % · de más de 33 ms: ${mas(dt, 33)} %`,
      `dibujo: típico ${cuantil(ms, 0.5).toFixed(1)} · p95 ${cuantil(ms, 0.95).toFixed(1)} · máx ${(ms.at(-1) ?? 0).toFixed(1)} ms`,
      `peores: ${peores.map((c) => `${c.dt.toFixed(0)} ms en ${c.s.toFixed(2)}`).join(' | ')}`,
    ].join('\n');
  };

  const cuadro = (t: number) => {
    const caja = pista.getBoundingClientRect(), dt = t - antes;
    antes = t;
    if (t - movido < 150 && dt < 500 && caja.top < innerHeight && caja.bottom > 0) cuadros.push({ dt, ms: dibujo, s: avance });
    dibujo = 0;
    if (t - escrito > 500) { escrito = t; texto.textContent = informe(); }
    requestAnimationFrame(cuadro);
  };
  requestAnimationFrame(cuadro);

  return (s: number, ms: number) => { avance = s; dibujo = ms; };
}
