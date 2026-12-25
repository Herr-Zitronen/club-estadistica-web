// Convierte la ruta que guarda el editor (/medios/foto.jpg) en una imagen que Astro puede optimizar.
import type { ImageMetadata } from 'astro';

// Las fotos de celular suelen terminar en .JPG, y la búsqueda distingue mayúsculas.
const fotos = import.meta.glob<ImageMetadata>(
  ['/src/medios/**/*.{jpg,jpeg,png,webp,avif,JPG,JPEG,PNG,WEBP,AVIF}', '/pruebas/contenido/medios/**/*.jpg'],
  { import: 'default' },
);

export async function buscarFoto(ruta: string): Promise<ImageMetadata> {
  const carpeta = process.env['CONTENIDO'] === 'prueba' ? '/pruebas/contenido' : '/src';
  const cargar = fotos[`${carpeta}${ruta.startsWith('/medios/') ? '' : '/medios'}${ruta}`];
  if (!cargar) throw new Error(`No existe la foto «${ruta}». Súbela desde el editor o revisa el nombre: debe estar en src/medios y coincidir también en mayúsculas.`);
  return cargar();
}
