import { expect, test, type Page } from '@playwright/test';

const posicion = (page: Page) => page.evaluate(() => scrollY);
const irA = (page: Page, y: number) => page.evaluate((top) => scrollTo({ top, behavior: 'instant' }), y);
const arribaDe = (page: Page, selector: string) => page.locator(selector).evaluate((e) => e.getBoundingClientRect().top + scrollY);
/** Distancia a un punto de la página. Se consulta repetidamente: el navegador tarda en colocarla. */
const lejosDe = (page: Page, y: number) => async () => Math.abs((await posicion(page)) - y);

test('la barra aparece tras la portada, se queda al bajar y su índice se maneja con el teclado', async ({ page }) => {
  await page.goto('/');
  const barra = page.locator('[data-barra]'), boton = barra.locator('summary');
  const indice = page.getByRole('navigation', { name: 'Índice de Inicio' });
  await expect(barra).toBeHidden();

  const proyectos = await arribaDe(page, '#proyectos');
  await irA(page, proyectos);
  await expect(barra).toBeInViewport();
  await irA(page, proyectos + 300);
  await expect(barra).toBeInViewport();
  await expect(boton).toContainText('Proyectos');

  await boton.focus();
  await page.keyboard.press('Enter');
  await expect(indice).toBeVisible();
  await page.keyboard.press('Tab');
  await expect(indice.getByRole('link').first()).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(indice).toBeHidden();
  await expect(boton).toBeFocused();
});

test('el índice lleva a una sección, y «atrás» devuelve al mismo punto', async ({ page }) => {
  await page.goto('/');
  await irA(page, await arribaDe(page, '#encuesta'));
  const barra = page.locator('[data-barra]');
  await barra.locator('summary').click();
  const antes = await posicion(page);
  await barra.locator('a[href="#el-club"]').click();
  await expect(page).toHaveURL(/#el-club$/);
  // Se admite el hueco que deja la barra.
  await expect.poll(() => page.locator('#el-club').evaluate((e) => Math.abs(e.getBoundingClientRect().top))).toBeLessThanOrEqual(120);
  // «Atrás» en pleno desplazamiento suave no restaura la posición: se espera a que termine.
  await expect.poll(async () => {
    const y = await posicion(page);
    await page.waitForTimeout(200);
    return (await posicion(page)) - y;
  }).toBe(0);
  await page.goBack();
  await expect.poll(lejosDe(page, antes)).toBeLessThanOrEqual(100);
});

test('recargar a mitad de la página conserva la posición', async ({ page }) => {
  await page.goto('/');
  await irA(page, (await arribaDe(page, '#el-club')) + 100);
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
  await page.goto('/el-club/');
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

// Safari 26 parece teñir sus barras con el fondo de lo que está fijo junto a los bordes. Esto solo vigila esa
// condición: el tinte en sí no se ve en ningún navegador de pruebas y se comprueba en un iPhone.
test('nada fijo con fondo oscuro queda junto a los bordes de la pantalla', async ({ page }) => {
  await page.goto('/');
  const revisar = () => page.evaluate(() => [...document.querySelectorAll<HTMLElement>('body *')].filter((e) => {
    const s = getComputedStyle(e), r = e.getBoundingClientRect();
    if ((s.position !== 'fixed' && s.position !== 'sticky') || s.visibility === 'hidden' || r.height === 0) return false;
    const [rojo = 0, verde = 0, azul = 0, alfa = 1] = (s.backgroundColor.match(/[\d.]+/g) ?? []).map(Number);
    const oscuro = alfa > 0 && 0.2126 * rojo + 0.7152 * verde + 0.0722 * azul < 128;
    return oscuro && (r.top < 80 && r.bottom > 0 || r.bottom > innerHeight - 80 && r.top < innerHeight);
  }).map((e) => e.className));
  const fin = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
  const paradas = Array.from({ length: Math.ceil(fin / 300) + 1 }, (_, i) => Math.min(fin, i * 300));
  for (const y of [...paradas, ...paradas.toReversed()]) {
    await irA(page, y);
    expect(await revisar(), `en ${y} px`).toEqual([]);
  }
});
