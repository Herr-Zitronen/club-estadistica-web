// El eje del histograma y su margen, en HTML sobre el lienzo. En cada cuadro solo cambian transformaciones y
// opacidad, que el navegador compone sin volver a colocar ni a pintar la página.
import { MARGENES } from './datos';
import { mezcla, suave, tramo, type estado } from './guion.mjs';
import { colorDato, type Eje } from './pintor';

export function crearEje(caja: HTMLElement) {
  const [raya, izquierda, derecha] = [...caja.querySelectorAll<HTMLElement>('i')] as [HTMLElement, HTMLElement, HTMLElement];
  let ppp = 0, color = '';

  function medir(e: Eje) {
    ppp = e.ppp;
    caja.style.transform = `translate(${e.x}px,${e.y}px)`;
    caja.querySelectorAll('span').forEach((s) => s.remove());
    for (let v = 40; v <= 60; v += e.m ? 10 : 5) {
      const s = document.createElement('span');
      s.textContent = `${v}\u00a0%`;
      s.style.left = `${(v - 50) * ppp}px`;
      caja.append(s);
    }
  }

  function pintar({ orden, a4, a16 }: ReturnType<typeof estado>) {
    const o = tramo(orden, 0.4, 1);
    caja.style.opacity = o.toFixed(3);
    if (!o) return;
    const x = mezcla(mezcla(MARGENES[0], MARGENES[1], suave(a4)), MARGENES[2], suave(a16)) * ppp;
    raya.style.transform = `scaleX(${(x / 50).toFixed(4)})`;
    izquierda.style.transform = `translateX(${(-x).toFixed(1)}px)`;
    derecha.style.transform = `translateX(${x.toFixed(1)}px)`;
    // En pocos pasos: cada cambio de color obliga a volver a pintar los rótulos.
    const nuevo = `rgb(${colorDato(Math.round(orden * 6) / 6).join(' ')})`;
    if (nuevo !== color) caja.style.color = color = nuevo;
  }

  return { medir, pintar };
}
