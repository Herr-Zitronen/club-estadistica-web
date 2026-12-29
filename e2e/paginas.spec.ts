import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const PAGINAS = ['/', '/proyectos/', '/proyectos/estudio/', '/proyectos/biblioteca/', '/el-club/', '/unirme/', '/privacidad/', '/no-existe/'];

for (const ruta of PAGINAS) {
  test(`${ruta}: accesible, sin desbordes y sin errores`, async ({ page }) => {
    const errores: string[] = [];
    page.on('pageerror', (e) => errores.push(e.message));
    // Los bloqueos de la política de seguridad también salen por la consola.
    page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('404 (Not Found)')) errores.push(m.text()); });
    const respuesta = await page.goto(ruta);
    expect(respuesta?.status()).toBe(ruta === '/no-existe/' ? 404 : 200);
    await expect(page.locator('h1')).toHaveCount(1);

    const sobra = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(sobra).toBeLessThanOrEqual(0);

    const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
    expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
    expect(errores).toEqual([]);
  });
}

test('el primer tabulador lleva al contenido', async ({ page }) => {
  await page.goto('/');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Saltar al contenido' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('main')).toBeFocused();
});

test('sin JavaScript se lee todo lo esencial', async ({ browser }) => {
  const contexto = await browser.newContext({ javaScriptEnabled: false });
  const page = await contexto.newPage();
  await page.goto('/el-club/');
  await expect(page.locator('[data-directorio] > li')).toHaveCount(3);
  await page.goto('/unirme/');
  await expect(page.getByRole('link', { name: 'Abrir el formulario' })).toHaveAttribute('href', /^https:/);
  await page.goto('/proyectos/estudio/');
  await expect(page.getByRole('heading', { name: 'Método' })).toBeVisible();
  await contexto.close();
});

test('toda la tarjeta de un proyecto lleva a su ficha y muestra sus cifras', async ({ page }) => {
  await page.goto('/proyectos/');
  const tarjeta = page.locator('li.hoja').filter({ has: page.locator('[data-grafico="puntos"]') });
  await expect(tarjeta.getByRole('link')).toHaveCount(1);
  for (const cifra of ['120', '95', '60']) await expect(tarjeta.getByText(cifra, { exact: false }).first()).toBeVisible();
  const caja = await tarjeta.locator('figure').boundingBox();
  if (!caja) throw new Error('sin gráfico');
  await tarjeta.locator('figure').click({ position: { x: caja.width / 2, y: caja.height / 2 }, force: true });
  await expect(page).toHaveURL(/\/proyectos\/biblioteca\/$/);
});
