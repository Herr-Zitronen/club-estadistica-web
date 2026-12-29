import { expect, test, type Page } from '@playwright/test';

const isla = (page: Page) => page.getByRole('navigation', { name: 'Principal' });
const nombres = ['Inicio', 'Proyectos', 'El club', 'Unirme'];
const enlace = (page: Page, nombre: string) => isla(page).getByRole('link', { name: nombre, exact: true });
const irA = (page: Page, y: number) => page.evaluate((top) => scrollTo({ top, behavior: 'instant' }), y);

const pulsar = (page: Page, nombre: string) => (test.info().project.use.hasTouch ? enlace(page, nombre).tap() : enlace(page, nombre).click());
/** El fondo de la caja que señala la página actual. */
const caja = (page: Page, nombre: string) => enlace(page, nombre).evaluate((a) => getComputedStyle(a, '::before').backgroundColor);

/** Apunta cada animación pedida desde el código: a qué enlace y qué propiedades mueve. */
const espiarAnimaciones = (page: Page) => page.addInitScript(() => {
  const animar = Element.prototype.animate;
  const visto: string[] = [];
  Object.assign(window, { animado: visto });
  Element.prototype.animate = function (cuadros, opciones) {
    visto.push(`${this.textContent}: ${Object.keys(cuadros ?? {}).join()}`);
    return animar.call(this, cuadros, opciones);
  };
});
const animado = (page: Page) => page.evaluate(() => (window as unknown as { animado: string[] }).animado);

test('todos los enlaces se ven arriba y al volver a subir, sin botones', async ({ page }) => {
  await page.goto('/el-club/');
  const todos = async () => {
    for (const nombre of nombres) await expect(enlace(page, nombre)).toBeInViewport();
    await expect(isla(page).getByRole('button')).toHaveCount(0);
  };
  await todos();
  await irA(page, 400);
  await irA(page, 700);
  await expect(isla(page)).not.toBeInViewport();
  await irA(page, 600);
  await todos();
  await irA(page, 0);
  await todos();
});

test('con el teclado se recorren los cuatro enlaces', async ({ page }) => {
  await page.goto('/el-club/');
  await page.getByRole('link', { name: 'Saltar al contenido' }).focus();
  for (const nombre of nombres) {
    await page.keyboard.press('Tab');
    await expect(enlace(page, nombre)).toBeFocused();
  }
});

test('la página actual va marcada, y al navegar la caja se desliza solo con «transform»', async ({ page }) => {
  await espiarAnimaciones(page);
  await page.goto('/');
  await expect(enlace(page, 'Inicio')).toHaveAttribute('aria-current', 'page');
  expect(await caja(page, 'Inicio')).not.toBe('rgba(0, 0, 0, 0)');
  expect(await animado(page)).toEqual([]);
  await pulsar(page, 'El club');
  await expect(page).toHaveURL(/\/el-club\/$/);
  await expect(enlace(page, 'El club')).toHaveAttribute('aria-current', 'page');
  await expect(isla(page).locator('[aria-current]')).toHaveCount(1);
  expect(await caja(page, 'El club')).not.toBe('rgba(0, 0, 0, 0)');
  await expect.poll(() => animado(page)).toEqual(['El club: transform']);
  await expect(isla(page)).toHaveClass(/bota/);
});

test('en un proyecto, «Proyectos» queda marcado y lleva a la lista', async ({ page }) => {
  await page.goto('/proyectos/estudio/');
  await expect(enlace(page, 'Proyectos')).toHaveAttribute('aria-current', 'true');
  await pulsar(page, 'Proyectos');
  await expect(page).toHaveURL(/\/proyectos\/$/);
});

for (const ruta of ['/', '/el-club/']) {
  test(`${ruta}: se oculta al bajar y vuelve al subir o al recibir el foco`, async ({ page }) => {
    await page.goto(ruta);
    const nav = isla(page);
    await expect(nav).toBeInViewport();
    await irA(page, 400);
    await irA(page, 700);
    await expect(nav).not.toBeInViewport();
    await irA(page, 600);
    await expect(nav).toBeInViewport();
    await irA(page, 900);
    await expect(nav).not.toBeInViewport();
    await enlace(page, 'Unirme').focus();
    await expect(nav).toBeInViewport();
  });
}

test('con movimiento reducido no se oculta ni se desliza', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await espiarAnimaciones(page);
  await page.goto('/');
  await pulsar(page, 'El club');
  await expect(page).toHaveURL(/\/el-club\/$/);
  await irA(page, 500);
  await irA(page, 1200);
  await page.waitForTimeout(300);
  await expect(isla(page)).toBeInViewport();
  await expect(isla(page)).not.toHaveClass(/bota/);
  expect(await animado(page)).toEqual([]);
});

test('cabe en pantalla, con enlaces de 44 px como mínimo, también con la letra al doble', async ({ page }) => {
  await page.goto('/proyectos/');
  const medir = async () => {
    const ancho = page.viewportSize()!.width;
    for (const nombre of nombres) {
      await expect(enlace(page, nombre)).toBeVisible();
      const r = (await enlace(page, nombre).boundingBox())!;
      expect(Math.min(r.width, r.height), nombre).toBeGreaterThanOrEqual(43.5);
      expect(r.x, nombre).toBeGreaterThanOrEqual(0);
      expect(r.x + r.width, nombre).toBeLessThanOrEqual(ancho);
    }
  };
  await medir();
  await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
  await medir();
});

test('sin JavaScript se ven y funcionan todos los enlaces', async ({ browser }) => {
  const contexto = await browser.newContext({ javaScriptEnabled: false });
  const page = await contexto.newPage();
  for (const ruta of ['/', '/proyectos/', '/proyectos/estudio/', '/el-club/', '/unirme/', '/privacidad/']) {
    await page.goto(ruta);
    for (const nombre of nombres) await expect(enlace(page, nombre), `${ruta} ${nombre}`).toBeVisible();
    await expect(isla(page).getByRole('button')).toHaveCount(0);
    await expect(page.getByRole('contentinfo').getByRole('link', { name: 'Privacidad' })).toBeVisible();
  }
  await page.goto('/');
  await enlace(page, 'El club').click();
  await expect(page).toHaveURL(/\/el-club\/$/);
  await contexto.close();
});

test('los encabezados cuentan lo que hay en el contenido', async ({ page }) => {
  await page.goto('/proyectos/');
  await expect(page.locator('.dato')).toHaveText('3 proyectos publicados');
  await page.goto('/el-club/');
  await expect(page.locator('.dato')).toHaveText('1 actividad del club');
  await page.goto('/unirme/');
  await expect(page.locator('.dato')).toHaveCount(0);
});
