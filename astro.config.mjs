// @ts-check
import { createHash } from 'node:crypto';
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import { GUION_ESCENA } from './src/lib/escena-arranque.mjs';
import { GUION_VIGENCIA } from './src/lib/vigencia.mjs';

// La dirección cambia con el alojamiento, no con el código: por eso llega en una variable.
const SITE = process.env.SITE_URL?.trim() || 'https://example.pages.dev';

export default defineConfig({
  site: SITE,
  output: 'static',
  integrations: [sitemap({ filter: (pagina) => !/^\/404\/?$/.test(new URL(pagina).pathname) })],
  // CSS dentro del HTML: el sitio es pequeño y así el primer pintado no espera otra descarga.
  build: { inlineStylesheets: 'always' },
  // Una fuente incrustada en ese CSS viajaría de nuevo con cada página, sin caché.
  vite: { build: { assetsInlineLimit: (archivo) => (/\.woff2?$/.test(archivo) ? false : undefined) } },
  // Sin prefetch: añade JS a cada página para adelantar documentos de pocos KB.
  security: {
    // Astro escribe en cada página la huella de sus scripts y estilos en línea: el navegador solo
    // ejecuta esos. Las cabeceras que no caben en una etiqueta <meta> están en public/_headers.
    csp: {
      directives: ["default-src 'self'", "img-src 'self' data:", "font-src 'self'", "connect-src 'self'", "object-src 'none'", "base-uri 'self'", "form-action 'self'"],
      scriptDirective: {
        resources: ["'self'"],
        // Astro no calcula la huella de los scripts con is:inline.
        hashes: [GUION_VIGENCIA, GUION_ESCENA].map((g) => /** @type {const} */ (`sha256-${createHash('sha256').update(g).digest('base64')}`)),
      },
      styleDirective: {
        // Se permite el atributo style="--variable: …"; las etiquetas <style> siguen exigiendo huella.
        resources: ["'self'", { resource: "'unsafe-inline'", kind: 'attribute' }],
      },
    },
  },
});
