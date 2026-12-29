/**
 * Decide si la escena tiene recorrido fijo ANTES de pintar: así la página nace con su alto final y no salta
 * al recargar a mitad ni al abrir un enlace a una sección. En línea; astro.config.mjs calcula su huella.
 * Si el módulo de la escena no carga, se retira y quedan las dos partes una debajo de la otra.
 */
export const GUION_ESCENA = "(function(){var c=document.documentElement.classList,w=innerWidth,h=innerHeight;if(matchMedia('(prefers-reduced-motion:reduce)').matches||(navigator.connection||{}).saveData||h<(w<h?500:560))return;c.add('escena-viva','tabla-viva');if(!location.hash)c.add('abre');addEventListener('error',function(e){if(e.target.tagName==='SCRIPT')c.remove('escena-viva','tabla-viva')},true)})()";
