// Validación del contenido que edita el club, sin dependencias. Más adelante se traduce a Zod.
// Hay dos niveles, y solo se publica si ambos están vacíos:
//   errores  → un dato mal escrito o que falta. Se corrige.
//   bloqueos → está bien escrito, pero pendiente: marcadores [ ] y consentimientos.
import { esFechaValida, esHoraValida } from './eventos.mjs';

const TIPOS_INTEGRANTE = ['directiva', 'docente'];
const MODALIDADES = ['presencial', 'en línea', 'híbrida'];

// ---------- Marcadores ----------

const LIMITE = String.raw`\s*[-−+]?(?:\d+(?:[.,]\d+)?\s*[σμπ%]?|[σμπ∞])\s*`;
const INTERVALO = new RegExp(`^${LIMITE}[,;]${LIMITE}$`);

/** Marcadores de un texto. No cuentan los enlaces de Markdown ni los intervalos numéricos como [0, 1]. */
export function marcadoresEnTexto(texto) {
  return [...texto.matchAll(/\[([^[\]]*)\](?!\((?:https?:|mailto:|\/|#))/g)]
    .filter(([, interior]) => !INTERVALO.test(interior))
    .map(([completo]) => completo);
}

/** Recorre cualquier contenido y devuelve [{ ruta, marcador }]. */
export function buscarMarcadores(valor, ruta = []) {
  if (typeof valor === 'string') return marcadoresEnTexto(valor).map((marcador) => ({ ruta: escribirRuta(ruta), marcador }));
  if (valor && typeof valor === 'object') return Object.entries(valor).flatMap(([k, v]) => buscarMarcadores(v, [...ruta, Array.isArray(valor) ? Number(k) : k]));
  return [];
}

const conMarcador = (v) => typeof v === 'string' && marcadoresEnTexto(v).length > 0;

// ---------- Rutas legibles ----------

const ETIQUETAS = {
  institucion: 'institución', descripcion: 'descripción', direccionWeb: 'dirección web', area: 'área',
  titulo: 'título', fechaFin: 'fecha de fin', horaFin: 'hora de fin', inscripcion: 'enlace de inscripción',
  limiteInscripcion: 'límite de inscripción', quienes: 'quiénes', actualizado: 'fecha de actualización', alt: 'texto alternativo', imagenCompartir: 'imagen para compartir',
};
const etiqueta = (paso) => (typeof paso === 'number' ? `${paso + 1}.º` : ETIQUETAS[paso] ?? paso);
const escribirRuta = (ruta) => ruta.map(etiqueta).join(' › ');

// ---------- Comprobaciones ----------
// Cada una recibe (valor, ruta, anotar). `anotar` guarda un error en esa ruta.

const esObjeto = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
// Los formularios de edición guardan "" o null en lo que se deja en blanco: es lo mismo que no ponerlo.
const vacio = (v) => v === undefined || v === null || (typeof v === 'string' && !v.trim()) || (esObjeto(v) && Object.values(v).every(vacio));

const texto = (maximo = Infinity) => (v, ruta, anotar) => {
  if (typeof v !== 'string') anotar(ruta, 'debe ser un texto entre comillas.');
  else if (v.length > maximo) anotar(ruta, `tiene ${v.length} caracteres y el máximo es ${maximo}. Acórtalo.`);
};

// Un marcador en un campo con formato no es un error: ya se informa como bloqueo.
const formato = (valido, mensaje) => (v, ruta, anotar) => {
  if (typeof v !== 'string') anotar(ruta, 'debe ser un texto entre comillas.');
  else if (!conMarcador(v) && !valido(v)) anotar(ruta, `${mensaje} Se escribió «${v}».`);
};

function esHttps(v) {
  if (!/^https:\/\/\S+$/.test(v)) return false;
  try { return new URL(v).hostname.includes('.'); } catch { return false; }
}
const esCorreo = (v) => /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/.test(v);

const enlaceWeb = formato(esHttps, 'debe ser un enlace completo que empiece por https://.');
const correo = formato(esCorreo, 'debe ser un correo, como nombre@dominio.com.');
const enlacePersonal = formato(
  (v) => esHttps(v) || (v.startsWith('mailto:') && esCorreo(v.slice(7))),
  'debe empezar por https:// o, si es un correo, por mailto:.',
);
const fecha = formato(esFechaValida, 'debe ser una fecha que exista, con la forma AAAA-MM-DD (por ejemplo, 2026-12-05).');
const hora = formato(esHoraValida, 'debe ser una hora de 24 horas con la forma HH:MM (por ejemplo, 18:30).');
const identificador = formato((v) => /^[a-z0-9]+(-[a-z0-9]+)*$/.test(v), 'forma la dirección de la página: solo minúsculas sin tildes, números y guiones.');
const opcion = (lista) => formato((v) => lista.includes(v), `solo admite: ${lista.join(', ')}.`);
const rutaImagen = formato(
  (v) => /^\/(?!\/).+\.(jpe?g|png|webp|avif)$/i.test(v) && !v.includes('..'),
  'debe ser una ruta que empiece por / y termine en .jpg, .png, .webp o .avif. Las fotos .heic del iPhone hay que convertirlas antes.',
);

const orden = (v, ruta, anotar) => {
  if (!Number.isInteger(v) || v < 0) anotar(ruta, 'debe ser un número entero, sin comillas: 0, 1, 2…');
};
const cantidad = (v, ruta, anotar) => {
  if (!Number.isFinite(v) || v < 0) anotar(ruta, 'debe ser un número de 0 en adelante, sin comillas y con punto para los decimales: 12 o 4.5.');
};
const siONo = (v, ruta, anotar) => {
  if (typeof v !== 'boolean') anotar(ruta, 'debe ser true (sí) o false (no), sin comillas.');
};

/** `campos`: { nombre: [comprobación, 'obligatorio' | 'opcional'] }. `extra` revisa relaciones entre campos. */
const objeto = (campos, extra) => (v, ruta, anotar) => {
  if (!esObjeto(v)) return anotar(ruta, 'debe ser un grupo de campos entre llaves { }.');
  for (const clave of Object.keys(v)) {
    if (!Object.hasOwn(campos, clave)) anotar([...ruta, clave], `este campo no existe. Revisa cómo está escrito; los válidos son: ${Object.keys(campos).join(', ')}.`);
  }
  for (const [clave, [comprobar, presencia]] of Object.entries(campos)) {
    if (!vacio(v[clave])) comprobar(v[clave], [...ruta, clave], anotar);
    else if (presencia === 'obligatorio') anotar([...ruta, clave], 'falta este dato y es obligatorio.');
  }
  extra?.(v, ruta, anotar);
};

const lista = (comprobar, extra) => (v, ruta, anotar) => {
  if (!Array.isArray(v)) return anotar(ruta, 'debe ser una lista entre corchetes, aunque esté vacía: [].');
  v.forEach((elemento, i) => comprobar(elemento, [...ruta, i], anotar));
  extra?.(v, ruta, anotar);
};
// En las listas interiores, una fila añadida en el formulario y dejada en blanco no cuenta.
const listaConFilasVacias = (comprobar) => lista((v, ruta, anotar) => { if (!vacio(v)) comprobar(v, ruta, anotar); });

const imagen = objeto({ ruta: [rutaImagen, 'obligatorio'], alt: [texto(200), 'obligatorio'] });

// ---------- Contrato ----------

const sitio = objeto({
  nombre: [texto(80), 'obligatorio'],
  institucion: [texto(120), 'obligatorio'],
  descripcion: [texto(160), 'obligatorio'],
  periodo: [texto(40), 'obligatorio'],
  direccionWeb: [enlaceWeb, 'obligatorio'],
  correo: [correo, 'obligatorio'],
  // Opcional: si falta, Unirme dice que la inscripción está cerrada.
  formulario: [enlaceWeb, 'opcional'],
  instagram: [enlaceWeb, 'opcional'],
  imagenCompartir: [imagen, 'opcional'],
  // Lo que Unirme responde antes de pedir datos.
  ingreso: [objeto({
    quienes: [texto(160), 'obligatorio'],
    tiempo: [texto(240), 'obligatorio'],
    responde: [texto(80), 'obligatorio'],
    plazo: [texto(40), 'obligatorio'],
  }), 'obligatorio'],
});

const integrante = objeto({
  tipo: [opcion(TIPOS_INTEGRANTE), 'obligatorio'],
  nombre: [texto(80), 'obligatorio'],
  cargo: [texto(80), 'obligatorio'],
  frase: [texto(240), 'obligatorio'],
  orden: [orden, 'obligatorio'],
  // Si falta no es un error de escritura: se trata como «no ha aceptado» y bloquea.
  consentimiento: [siONo, 'opcional'],
  foto: [imagen, 'opcional'],
  enlaces: [listaConFilasVacias(objeto({ texto: [texto(40), 'obligatorio'], url: [enlacePersonal, 'obligatorio'] })), 'opcional'],
  area: [texto(60), 'opcional'],
});

const evento = objeto({
  id: [identificador, 'obligatorio'],
  titulo: [texto(100), 'obligatorio'],
  resumen: [texto(160), 'obligatorio'],
  cancelado: [siONo, 'opcional'],
  fecha: [fecha, 'opcional'],
  fechaFin: [fecha, 'opcional'],
  hora: [hora, 'opcional'],
  horaFin: [hora, 'opcional'],
  lugar: [texto(120), 'opcional'],
  modalidad: [opcion(MODALIDADES), 'opcional'],
  descripcion: [texto(), 'opcional'],
  requisitos: [texto(240), 'opcional'],
  inscripcion: [enlaceWeb, 'opcional'],
  limiteInscripcion: [fecha, 'opcional'],
  programa: [listaConFilasVacias(objeto({ hora: [hora, 'opcional'], titulo: [texto(100), 'obligatorio'], detalle: [texto(240), 'opcional'] })), 'opcional'],
}, (e, ruta, anotar) => {
  if (vacio(e.fecha)) {
    for (const campo of ['fechaFin', 'hora']) if (!vacio(e[campo])) anotar([...ruta, campo], 'no se puede usar sin una fecha. Añade la fecha o deja este campo vacío.');
  }
  if (vacio(e.hora) && !vacio(e.horaFin)) anotar([...ruta, 'horaFin'], 'no se puede usar sin una hora de inicio.');
  if (esFechaValida(e.fecha)) {
    if (esFechaValida(e.fechaFin) && e.fechaFin < e.fecha) anotar([...ruta, 'fechaFin'], 'es anterior a la fecha de inicio.');
    if (esFechaValida(e.limiteInscripcion) && e.limiteInscripcion > (esFechaValida(e.fechaFin) ? e.fechaFin : e.fecha)) anotar([...ruta, 'limiteInscripcion'], 'es posterior al evento.');
  }
  const mismoDia = vacio(e.fechaFin) || e.fechaFin === e.fecha;
  if (mismoDia && esHoraValida(e.hora) && esHoraValida(e.horaFin) && e.horaFin <= e.hora) anotar([...ruta, 'horaFin'], 'debe ser posterior a la hora de inicio. Si termina otro día, añade la fecha de fin.');
});

const actividad = objeto({
  nombre: [texto(80), 'obligatorio'],
  descripcion: [texto(280), 'obligatorio'],
  frecuencia: [texto(60), 'opcional'],
  orden: [orden, 'obligatorio'],
});

const privacidad = objeto({
  actualizado: [fecha, 'opcional'],
  secciones: [lista(objeto({ titulo: [texto(100), 'obligatorio'], texto: [texto(2000), 'obligatorio'] })), 'obligatorio'],
});

const figura = objeto({
  pie: [texto(160), 'obligatorio'],
  unidad: [texto(20), 'obligatorio'],
  datos: [listaConFilasVacias(objeto({ etiqueta: [texto(40), 'obligatorio'], valor: [cantidad, 'obligatorio'] })), 'obligatorio'],
}, (f, ruta, anotar) => {
  if (Array.isArray(f.datos) && f.datos.every(vacio)) anotar([...ruta, 'datos'], 'necesita al menos una barra.');
});

const proyecto = objeto({
  id: [identificador, 'obligatorio'],
  titulo: [texto(100), 'obligatorio'],
  resumen: [texto(240), 'obligatorio'],
  periodo: [texto(40), 'obligatorio'],
  figura: [figura, 'obligatorio'],
  enlace: [enlaceWeb, 'opcional'],
});

const sinRepetir = (repetido) => (elementos, ruta, anotar) => {
  const vistos = new Set();
  elementos.forEach((e, i) => {
    if (!esObjeto(e) || vacio(e.id)) return;
    if (vistos.has(e.id)) anotar([...ruta, i, 'id'], repetido(e.id));
    vistos.add(e.id);
  });
};

// ---------- Resultado ----------

function validar(comprobar, valor, nombre, masBloqueos = () => []) {
  const errores = [];
  comprobar(valor, [nombre], (ruta, mensaje) => errores.push({ ruta: escribirRuta(ruta), mensaje }));
  const bloqueos = [
    ...buscarMarcadores(valor, [nombre]).map(({ ruta, marcador }) => ({ ruta, mensaje: `queda el marcador ${marcador}. Cámbialo por el dato real.` })),
    ...masBloqueos(valor),
  ];
  return { errores, bloqueos, publicable: !errores.length && !bloqueos.length };
}

const sinConsentimiento = (personas) => (Array.isArray(personas) ? personas : []).flatMap((p, i) =>
  esObjeto(p) && p.consentimiento !== true
    ? [{ ruta: escribirRuta(['integrantes', i, 'consentimiento']), mensaje: 'esta persona no ha confirmado que acepta aparecer en la web. Pídele permiso o quítala de la lista.' }]
    : []);

export const validarSitio = (v) => validar(sitio, v, 'sitio');
export const validarIntegrantes = (v) => validar(lista(integrante), v, 'integrantes', sinConsentimiento);
export const validarEventos = (v) => validar(lista(evento, sinRepetir((id) => `ya lo usa otro evento: «${id}». Dos páginas no pueden tener la misma dirección.`)), v, 'eventos');
export const validarProyectos = (v) => validar(lista(proyecto, sinRepetir((id) => `ya lo usa otro proyecto: «${id}». Cada uno necesita el suyo.`)), v, 'proyectos');
export const validarActividades = (v) => validar(lista(actividad), v, 'actividades');
export const validarPrivacidad = (v) => validar(privacidad, v, 'privacidad');

/** Valida todo el contenido: { sitio, integrantes, eventos, actividades, privacidad, proyectos }. */
export function validarContenido(contenido) {
  const partes = [
    validarSitio(contenido.sitio),
    validarIntegrantes(contenido.integrantes),
    validarEventos(contenido.eventos),
    validarActividades(contenido.actividades),
    validarPrivacidad(contenido.privacidad),
    validarProyectos(contenido.proyectos),
  ];
  const errores = partes.flatMap((p) => p.errores);
  const bloqueos = partes.flatMap((p) => p.bloqueos);
  return { errores, bloqueos, publicable: !errores.length && !bloqueos.length };
}

/**
 * Decide si la construcción sigue. Los errores la detienen siempre; los bloqueos, solo al publicar.
 * `direccion` es SITE_URL: sin ella, las direcciones canónicas de producción apuntarían a un sitio de ejemplo.
 */
export function comprobarConstruccion({ errores, bloqueos }, { publicar, direccion }) {
  const faltaDireccion = publicar && !(direccion && esHttps(direccion));
  exigirPublicable({
    errores: faltaDireccion ? [...errores, { ruta: 'SITE_URL', mensaje: 'falta esta variable en el alojamiento o no es una dirección con https://.' }] : errores,
    bloqueos: publicar ? bloqueos : [],
  });
}

/** Detiene la publicación con un mensaje que explica cada punto. */
export function exigirPublicable({ errores, bloqueos }) {
  if (!errores.length && !bloqueos.length) return;
  const seccion = (titulo, puntos) => (puntos.length ? [`${titulo} (${puntos.length}):`, ...puntos.map((p) => `  · ${p.ruta}: ${p.mensaje}`)] : []);
  throw new Error(['No se puede publicar todavía.', ...seccion('Hay que corregir', errores), ...seccion('Falta completar', bloqueos)].join('\n'));
}

/** Quita textos en blanco, null y grupos vacíos: así las páginas solo preguntan si el dato existe. */
export function limpiar(v) {
  if (typeof v === 'string') return v.trim() || undefined;
  if (Array.isArray(v)) return v.map(limpiar).filter((x) => x !== undefined);
  if (!esObjeto(v)) return v ?? undefined;
  const pares = Object.entries(v).map(([k, x]) => [k, limpiar(x)]).filter(([, x]) => x !== undefined);
  return pares.length ? Object.fromEntries(pares) : undefined;
}

/** El texto si es un dato real; undefined si falta o tiene un marcador. Para enlaces, fechas y rutas. */
export const real = (v) => (typeof v === 'string' && v.trim() && !conMarcador(v) ? v : undefined);

/** Copia sin los `campos` que aún tienen un marcador. */
export const sinPendientes = (objeto, campos) => Object.fromEntries(Object.entries(objeto).filter(([k, v]) => !campos.includes(k) || real(v)));

/** Directiva y docentes por separado, según `orden` y, si empatan, por nombre. */
export function agruparIntegrantes(integrantes) {
  const grupo = (tipo) => integrantes.filter((p) => p.tipo === tipo).sort((a, b) => a.orden - b.orden || a.nombre.localeCompare(b.nombre, 'es'));
  return { directiva: grupo('directiva'), docentes: grupo('docente') };
}
