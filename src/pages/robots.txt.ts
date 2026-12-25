import type { APIRoute } from 'astro';

// Se genera porque el mapa del sitio exige la dirección completa. En un borrador tampoco se bloquea
// el rastreo: si el buscador no puede leer la página, no ve su noindex.
export const GET: APIRoute = ({ site }) => new Response(`User-agent: *\nAllow: /\n\nSitemap: ${new URL('/sitemap-index.xml', site).href}\n`);
