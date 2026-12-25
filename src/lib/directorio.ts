// Directorio con ficha: convierte cada nombre en botón y cambia de persona. La disposición es del CSS.

const lista = document.querySelector<HTMLElement>('[data-directorio]');
// Sin esta consulta el CSS tampoco oculta fichas: los navegadores antiguos conservan la lista completa.
if (lista && matchMedia('(scripting:enabled)').matches) {
  const personas = [...lista.children].flatMap((li) => {
    const ficha = li.querySelector('[data-ficha]'), rotulo = li.querySelector('[data-rotulo]'), capa = li.querySelector('[data-capa]');
    if (!ficha || !rotulo || !capa) return [];
    const boton = document.createElement('button');
    boton.type = 'button';
    boton.append(...rotulo.childNodes);
    boton.setAttribute('aria-controls', ficha.id);
    boton.setAttribute('aria-expanded', String(li.hasAttribute('data-activa')));
    rotulo.replaceWith(boton);
    return [{ li, boton, capa, textos: [...ficha.querySelectorAll('[data-texto]>*')] }];
  });
  let elegida = 0;
  let animaciones: Animation[] = [];

  const elige = (i: number) => {
    const antes = personas[elegida], ahora = personas[i];
    if (!antes || !ahora || antes === ahora) return;
    const mueve = !matchMedia('(prefers-reduced-motion:reduce)').matches;
    const lado = i > elegida ? 1 : -1;
    const altura = () => ahora.boton.getBoundingClientRect().top;
    const previa = altura();
    // Si aún estaba entrando, sale desde donde va y no desde el final.
    const { transform } = getComputedStyle(antes.capa);
    animaciones.forEach((a) => a.cancel());
    elegida = i;
    for (const p of personas) {
      p.li.toggleAttribute('data-activa', p === ahora);
      p.li.toggleAttribute('data-sale', mueve && p === antes);
      p.boton.setAttribute('aria-expanded', String(p === ahora));
    }
    // En celular se cierra otra ficha: el nombre pulsado se queda donde estaba.
    scrollBy({ top: altura() - previa, behavior: 'instant' });
    if (!mueve) return;
    const opciones = { duration: 520, easing: 'cubic-bezier(.22,.8,.24,1)', fill: 'backwards' } as const;
    const entra = ahora.capa.animate([{ transform: `translateY(${lado * 100}%)` }, { transform: 'none' }], opciones);
    entra.onfinish = () => antes.li.removeAttribute('data-sale');
    animaciones = [
      entra,
      antes.capa.animate([{ transform }, { transform: `translateY(${lado * -30}%)` }], opciones),
      ...ahora.textos.map((t, j) => t.animate(
        [{ opacity: 0, transform: `translateY(${lado * 14}px)` }, { opacity: 1, transform: 'none' }],
        { ...opciones, duration: 380, delay: 70 + j * 35 },
      )),
    ];
  };

  personas.forEach(({ boton }, i) => {
    boton.onclick = () => elige(i);
    boton.onkeydown = (e) => {
      const paso = { ArrowDown: 1, ArrowUp: -1 }[e.key];
      if (!paso) return;
      e.preventDefault();
      const destino = (i + paso + personas.length) % personas.length;
      elige(destino);
      personas[destino]?.boton.focus();
    };
  });
  lista.dataset['listo'] = '';
}
