import { expect, test, type Page } from '@playwright/test';

const isla = (page: Page) => page.getByRole('navigation', { name: 'Principal' });
const nombres = ['Inicio', 'Proyectos', 'El club', 'Unirme'];
const enlace = (page: Page, nombre: string) => isla(page).getByRole('link', { name: nombre, exact: true });
const irA = (page: Page, y: number) => page.evaluate((top) => scrollTo({ top, behavior: 'instant' }), y);

const tactil = () => !!test.info().project.use.hasTouch;
/** Abre como lo haría la persona: con el dedo, un toque; con ratón, pasar por encima. */
async function abrirIsla(page: Page) {
  const boton = isla(page).getByRole('button');
  if (tactil()) return boton.tap();
  // Sin «hover()»: al abrirse, el botón deja pasar el puntero y la comprobación de Playwright no lo encontraría.
  const r = (await boton.boundingBox())!;
  await page.mouse.move(r.x + r.width / 2, r.y + r.height / 2);
}
const fuera = (page: Page) => (tactil() ? page.touchscreen.tap(5, 400) : page.mouse.click(5, 400));
const pulsar = (page: Page, nombre: string) => (tactil() ? enlace(page, nombre).tap() : enlace(page, nombre).click());

/** Fuera de lo alto, donde se recoge, pero sin llegar a ocultarse. */
async function bajarUnPoco(page: Page) {
  await irA(page, 60);
  await expect(isla(page).getByRole('button')).toBeVisible();
}

/** Recogida: solo la página actual y «Unirme». */
async function recogida(page: Page, si: boolean) {
  const boton = isla(page).getByRole('button');
  await expect(boton).toHaveAttribute('aria-expanded', `${!si}`);
  await expect(isla(page).getByRole('link')).toHaveCount(si ? 2 : 4);
}

test('recogida muestra la página actual y «Unirme», y se abre y cierra con el teclado', async ({ page }) => {
  await page.goto('/el-club/');
  await bajarUnPoco(page);
  await recogida(page, true);
  const boton = isla(page).getByRole('button', { name: 'El club: ver las páginas' });
  await expect(enlace(page, 'El club')).toHaveAttribute('aria-current', 'page');

  // Tras el salto al contenido, el botón es la primera parada: al llegar con el teclado se abre.
  // El foco se pone sin desplazar: tabular hasta el salto subiría al principio, donde la isla no se recoge.
  await page.getByRole('link', { name: 'Saltar al contenido' }).evaluate((a: HTMLElement) => a.focus({ preventScroll: true }));
  await page.keyboard.press('Tab');
  await expect(boton).toBeFocused();
  await recogida(page, false);
  for (const nombre of nombres) {
    await page.keyboard.press('Tab');
    await expect(enlace(page, nombre)).toBeFocused();
  }
  await page.keyboard.press('Escape');
  await recogida(page, true);
  await expect(boton).toBeFocused();
  // Cerrada, Intro vuelve a abrir y el foco no se mueve.
  await page.keyboard.press('Enter');
  await recogida(page, false);
  await expect(boton).toBeFocused();
  await page.keyboard.press('Enter');
  await recogida(page, true);
});

test('en lo alto de la página se abre sola, y al bajar se recoge', async ({ page }) => {
  await page.goto('/el-club/');
  await expect(isla(page).getByRole('link')).toHaveCount(4);
  await expect(isla(page).getByRole('button')).toHaveCount(0);
  await fuera(page);
  await expect(isla(page).getByRole('link')).toHaveCount(4);
  await bajarUnPoco(page);
  await recogida(page, true);
  await irA(page, 0);
  await expect(isla(page).getByRole('link')).toHaveCount(4);
});

test('al salir el foco se recoge', async ({ page }) => {
  await page.goto('/');
  await bajarUnPoco(page);
  await enlace(page, 'Unirme').focus();
  await page.keyboard.press('Shift+Tab');
  await recogida(page, false);
  await page.locator('main a').first().focus();
  await recogida(page, true);
});

test('un toque o el ratón en la página actual abre; fuera, cierra; en otra, navega', async ({ page }) => {
  await page.goto('/');
  await bajarUnPoco(page);
  await abrirIsla(page);
  await recogida(page, false);
  await fuera(page);
  await recogida(page, true);
  await abrirIsla(page);
  await pulsar(page, 'Proyectos');
  await expect(page).toHaveURL(/\/proyectos\/$/);
  await expect(enlace(page, 'Proyectos')).toHaveAttribute('aria-current', 'page');
});

test('en un proyecto, «Proyectos» queda marcado y lleva a la lista', async ({ page }) => {
  await page.goto('/proyectos/estudio/');
  await bajarUnPoco(page);
  await abrirIsla(page);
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

test('con movimiento reducido no se oculta', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await irA(page, 500);
  await irA(page, 1200);
  await page.waitForTimeout(300);
  await expect(isla(page)).toBeInViewport();
});

test('cabe en pantalla abierta, con botones de 44 px como mínimo', async ({ page }) => {
  await page.goto('/proyectos/');
  await bajarUnPoco(page);
  await abrirIsla(page);
  for (const nombre of nombres) await expect(enlace(page, nombre)).toBeVisible();
  // Se espera a que termine el muelle.
  await page.waitForTimeout(900);
  const ancho = page.viewportSize()!.width;
  for (const nombre of nombres) {
    const r = (await enlace(page, nombre).boundingBox())!;
    expect(Math.min(r.width, r.height), nombre).toBeGreaterThanOrEqual(43.5);
    expect(r.x, nombre).toBeGreaterThanOrEqual(0);
    expect(r.x + r.width, nombre).toBeLessThanOrEqual(ancho);
  }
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
