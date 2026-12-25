// Única puerta al contenido del club: lo lee, lo valida y lo entrega listo para las páginas.
import { agruparIntegrantes, comprobarConstruccion, limpiar, sinPendientes, validarContenido } from './contenido.mjs';

export interface Imagen { ruta: string; alt: string }
export interface Enlace { texto: string; url?: string }
export interface Sitio {
  nombre: string; institucion: string; descripcion: string; periodo: string;
  /** Texto visible. Para enlazarlo, usa `correoEnlace`: no existe mientras haya un marcador. */
  correo: string; correoEnlace?: string;
  formulario?: string; instagram?: string; imagenCompartir?: Imagen;
  ingreso: { quienes: string; tiempo: string; responde: string; plazo: string };
}
export interface Integrante { tipo: 'directiva' | 'docente'; nombre: string; cargo: string; frase: string; orden: number; area?: string; foto?: Imagen; enlaces: Enlace[] }
export interface Reunion { titulo?: string; fecha?: string; hora?: string; lugar?: string }
export interface Actividad { nombre: string; descripcion: string; orden: number; frecuencia?: string }
export interface Proyecto {
  id: string; titulo: string; resumen: string; periodo: string; enlace?: string;
  pregunta: string; datos: string; metodo: string; resultado: string; autores: string[];
  figura: { pie: string; unidad: string; datos: { etiqueta: string; valor: number }[] };
}
export interface Privacidad { actualizado?: string; secciones: { titulo: string; texto: string }[] }

/** Con PUBLICAR=1 se exige contenido completo; sin ella, la web es un borrador que no se indexa. */
export const publicar = process.env['PUBLICAR'] === '1';

const juego = process.env['CONTENIDO'];
const dePrueba = juego === 'prueba';
// «muestra» es la vista previa para enseñar el diseño: se puede subir a mano, pero nunca como versión oficial.
if (juego === 'muestra' && publicar) throw new Error('CONTENIDO=muestra son datos de ejemplo: no se puede publicar con PUBLICAR=1.');
if (dePrueba && process.env['CF_PAGES']) throw new Error('CONTENIDO=prueba usa personas, proyectos y una reunión inventados: no se puede desplegar. Quita esa variable en Cloudflare.');

const archivos = import.meta.glob<unknown>(['/contenido/*.json', '/pruebas/contenido/*.json', '/muestra/contenido/*.json'], { eager: true, import: 'default' });
const leer = (nombre: string) => archivos[`${dePrueba ? '/pruebas' : juego === 'muestra' ? '/muestra' : ''}/contenido/${nombre}.json`];

const crudo = { sitio: leer('sitio'), integrantes: leer('integrantes'), reunion: leer('reunion'), actividades: leer('actividades'), privacidad: leer('privacidad'), proyectos: leer('proyectos') };
const revision = validarContenido(crudo);
comprobarConstruccion(revision, { publicar, direccion: process.env['SITE_URL']?.trim() });
if (!publicar && revision.bloqueos.length) console.warn(`[contenido] Borrador: faltan ${revision.bloqueos.length} datos o permisos para poder publicar.`);

/** Queda algún dato por completar: solo puede pasar en un borrador. */
export const incompleto = revision.bloqueos.length > 0;
/** Instante de la construcción: el mismo para todas las páginas. */
export const ahora = new Date();

type Objeto = Record<string, unknown>;
// Ya está validado: aquí solo se quitan los vacíos y los campos con formato que siguen pendientes.
const lista = (v: unknown) => (limpiar(v) ?? []) as Objeto[];
const foto = (v: unknown): { ruta: string; alt: string } | undefined => {
  const limpia = v ? sinPendientes(v as Objeto, ['ruta']) as Partial<Imagen> : {};
  return limpia.ruta && limpia.alt ? { ruta: limpia.ruta, alt: limpia.alt } : undefined;
};

const s = limpiar(crudo.sitio) as Objeto;
const fotoSitio = foto(s['imagenCompartir']);
const { correo: correoEnlace } = sinPendientes(s, ['correo']) as { correo?: string };
const { imagenCompartir: _, ...restoSitio } = sinPendientes(s, ['formulario', 'instagram']) as Objeto;
export const sitio = {
  ...restoSitio,
  ...(correoEnlace && { correoEnlace }),
  ...(fotoSitio && { imagenCompartir: fotoSitio }),
} as unknown as Sitio;

const integrantes = lista(crudo.integrantes).map((p) => {
  const { foto: original, enlaces, ...resto } = p;
  const retrato = foto(original);
  return { ...resto, ...(retrato && { foto: retrato }), enlaces: ((enlaces ?? []) as Objeto[]).map((e) => sinPendientes(e, ['url'])) } as unknown as Integrante;
});
export const { directiva, docentes } = agruparIntegrantes(integrantes) as { directiva: Integrante[]; docentes: Integrante[] };

export const reunion = sinPendientes((limpiar(crudo.reunion) ?? {}) as Objeto, ['fecha', 'hora']) as Reunion;

export const actividades = (lista(crudo.actividades) as unknown as Actividad[]).sort((a, b) => a.orden - b.orden);
export const proyectos = lista(crudo.proyectos).map((p, i) => ({
  // Un borrador puede tener el id pendiente y aun así necesita una dirección.
  id: `pendiente-${i + 1}`,
  autores: [],
  ...sinPendientes(p, ['id', 'enlace']),
}) as unknown as Proyecto);
export const privacidad = { secciones: [], ...sinPendientes(limpiar(crudo.privacidad) as Objeto, ['actualizado']) } as Privacidad;
