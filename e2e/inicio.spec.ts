import { expect, test, type Page } from '@playwright/test';

const posicion = (page: Page) => page.evaluate(() => scrollY);
const irA = (page: Page, y: number) => page.evaluate((top) => scrollTo({ top, behavior: 'instant' }), y);
const arribaDe = (page: Page, selector: string) => page.locator(selector).evaluate((e) => e.getBoundingClientRect().top + scrollY);
/** Distancia a un punto de la página. Se consulta repetidamente: el navegador tarda en colocarla. */
const lejosDe = (page: Page, y: number) => async () => Math.abs((await posicion(page)) - y);

test('la barra vuelve al subir, y su índice se maneja con el teclado', async ({ page }) => {
  await page.goto('/');
  const barra = page.locator('[data-barra]'), boton = barra.locator('summary');
  const indice = page.getByRole('navigation', { name: 'Índice de Inicio' });
  await expect(barra).toBeHidden();

  const equipo = await arribaDe(page, '#equipo');
  await irA(page, equipo + 300);
  await page.waitForTimeout(400);
  await expect(barra).toBeHidden();
  await irA(page, equipo + 100);
  await expect(barra).toBeVisible();
  await expect(barra).toBeInViewport();

  await boton.focus();
  await page.keyboard.press('Enter');
  await expect(indice).toBeVisible();
  await page.keyboard.press('Tab');
  await expect(indice.getByRole('link').first()).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(indice).toBeHidden();
  await expect(boton).toBeFocused();
});

test('saltar la escena lleva a la próxima reunión, y «atrás» devuelve al mismo punto', async ({ page }) => {
  await page.goto('/');
  const punto = await page.locator('[data-escena]').evaluate((e) => Math.round((e.getBoundingClientRect().height - innerHeight) * 0.4));
  expect(punto, 'la escena tiene recorrido').toBeGreaterThan(400);
  await irA(page, punto);
  const enlace = page.locator('[data-escena] a[href="#proxima"]');
  await expect(enlace).toBeVisible();
  const antes = await posicion(page);
  await enlace.click();
  await expect(page).toHaveURL(/#proxima$/);
  // Se admite el hueco que deja la barra.
  await expect.poll(() => page.locator('#proxima').evaluate((e) => Math.abs(e.getBoundingClientRect().top))).toBeLessThanOrEqual(120);
  await page.goBack();
  await expect.poll(lejosDe(page, antes)).toBeLessThanOrEqual(100);
});

test('recargar a mitad de la página conserva la posición', async ({ page }) => {
  await page.goto('/');
  await irA(page, (await arribaDe(page, '#equipo')) + 100);
  // El navegador guarda la posición un momento después de desplazarse.
  await page.waitForTimeout(600);
  const antes = await posicion(page);
  await page.reload();
  await expect.poll(lejosDe(page, antes)).toBeLessThanOrEqual(50);
  // Y no se mueve cuando la escena termina de prepararse.
  await page.waitForTimeout(600);
  expect(await lejosDe(page, antes)()).toBeLessThanOrEqual(50);
});

test('con movimiento reducido se ven los tres márgenes', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  for (const cifra of ['9,8', '4,9', '2,5']) {
    const margen = page.locator('[data-escena] [data-margen]').filter({ hasText: cifra });
    await expect(margen).toHaveCount(1);
    await margen.scrollIntoViewIfNeeded();
    await expect(margen).toBeInViewport();
    // toBeVisible no tiene en cuenta la opacidad.
    expect(await margen.evaluate((e) => e.checkVisibility({ opacityProperty: true, visibilityProperty: true })), cifra).toBe(true);
  }
});

test('las flechas cambian de persona en el directorio', async ({ page }) => {
  await page.goto('/equipo/');
  const personas = page.locator('[data-directorio] button[aria-expanded]');
  await expect(personas).toHaveCount(3);
  const elegida = async (i: number) => {
    await expect(personas.nth(i)).toBeFocused();
    await expect(personas.nth(i)).toHaveAttribute('aria-expanded', 'true');
    await expect(page.locator('[data-directorio] button[aria-expanded="true"]')).toHaveCount(1);
  };
  await personas.first().focus();
  await page.keyboard.press('ArrowDown');
  await elegida(1);
  await page.keyboard.press('ArrowUp');
  await elegida(0);
});
