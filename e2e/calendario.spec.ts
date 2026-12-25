import { expect, test } from '@playwright/test';

test('el calendario se sirve con su tipo y sin cambiar los saltos de línea', async ({ request }) => {
  const r = await request.get('/eventos/completo.ics');
  expect(r.status()).toBe(200);
  expect(r.headers()['content-type']).toContain('text/calendar');
  const texto = await r.text();
  expect(texto).toContain('DTSTART:20990310T233000Z\r\n');
  expect(texto).toContain('SUMMARY:Evento completo\r\n');
});
