// El guion de la historia: qué se ve en cada punto del recorrido. Cuentas puras, sin página ni lienzo.
// `s` es el avance y sale directamente del desplazamiento: sin frenos ni paradas.

/** Avance al entrar y al salir. */
export const INICIO = 1, FINAL = 3.45;
/** Avance al que llevan los botones de 100, 400 y 1600: el primero con su tamaño ya completo. */
export const TAMANOS = [2.28, 2.88, FINAL];
// Cambios largos y casi seguidos: con huecos entre ellos se sentía como arrancar y frenar.
const ORDEN = [1.5, 2.25], A400 = [2.3, 2.85], A1600 = [2.9, 3.42];

export const mezcla = (a, b, t) => a + (b - a) * t;
export const tramo = (v, a, b) => Math.min(1, Math.max(0, (v - a) / (b - a)));
export const suave = (t) => t * t * (3 - 2 * t);
/** Cada punto sale un poco antes o después: `r` es su retraso propio, de 0 a 1. */
export const desfase = (t, r) => {
  const v = t * 1.45 - r * 0.45;
  return v <= 0 ? 0 : v >= 1 ? 1 : suave(v);
};

/** Avance para `va` píxeles recorridos de un tramo de `largo`. */
export const avance = (va, largo) => mezcla(INICIO, FINAL, largo > 0 ? Math.min(1, Math.max(0, va / largo)) : 1);
/** Píxeles de desplazamiento que corresponden a un avance. */
export const posicion = (s, largo) => (largo * (s - INICIO)) / (FINAL - INICIO);

export function estado(s) {
  const orden = tramo(s, ...ORDEN), a4 = tramo(s, ...A400), a16 = tramo(s, ...A1600);
  return {
    gira: suave(tramo(s, 0.8, 2)),
    orden, a4, a16,
    /** Fracción de las observaciones que ya se ven. */
    nube: mezcla(0.15, 1, suave(tramo(s, INICIO, 1.45))),
    /** Las curvas se retiran antes de que los puntos terminen de ordenarse: no compiten ni cuestan. */
    curvas: 1 - Math.min(1, orden * 1.8),
    texto1: 1 - suave(tramo(s, 1.55, 1.75)),
    texto2: suave(tramo(s, 1.8, 2.08)),
    /** Tamaño de encuesta que se muestra: 0, 1 o 2. */
    tamano: a16 >= 0.5 ? 2 : a4 >= 0.5 ? 1 : 0,
  };
}
