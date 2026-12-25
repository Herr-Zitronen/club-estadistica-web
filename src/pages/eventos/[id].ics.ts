import type { APIRoute, GetStaticPaths } from 'astro';
import { calendarioEvento } from '../../lib/calendario.mjs';
import { ahora, eventos, type Evento } from '../../lib/datos';

// Sin fecha válida no hay archivo: datos.ts ya quitó las que tenían un marcador.
export const getStaticPaths = (() => eventos.filter((e) => e.fecha).map((evento) => ({ params: { id: evento.id }, props: { evento } }))) satisfies GetStaticPaths;

export const GET: APIRoute<{ evento: Evento }> = ({ props, site }) =>
  new Response(calendarioEvento(props.evento, { url: new URL(`/eventos/${props.evento.id}/`, site).href, sello: ahora }), {
    headers: { 'Content-Type': 'text/calendar; charset=utf-8' },
  });
