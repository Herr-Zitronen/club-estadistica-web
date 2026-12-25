import { expect, test } from '@playwright/test';

// La web se construye una vez y el visitante llega después: se adelanta su reloj, no se reconstruye.
// La reunión de prueba es el 10 de marzo de 2099 a las 18:30.
const casos = [
  { momento: '2099-03-09T12:00', anunciada: true },
  // Sigue anunciada todo su día, aunque la hora ya haya pasado.
  { momento: '2099-03-10T23:00', anunciada: true },
  { momento: '2099-03-11T00:00', anunciada: false },
];

for (const { momento, anunciada } of casos) {
  test(`visita del ${momento}`, async ({ page }) => {
    await page.clock.setFixedTime(new Date(`${momento}:00-05:00`));
    await page.goto('/');
    const linea = page.locator('#proxima p:visible');
    await expect(linea).toHaveCount(1);
    await expect(linea).toContainText(anunciada ? 'Taller de muestreo' : 'fecha por confirmar');
  });
}

test('el cambio de estado no mueve la página', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2099-03-11T12:00:00-05:00'));
  await page.goto('/');
  const salto = await page.evaluate(() => new Promise<number>((listo) => {
    let suma = 0;
    new PerformanceObserver((l) => { for (const e of l.getEntries()) suma += (e as PerformanceEntry & { value: number }).value; }).observe({ type: 'layout-shift', buffered: true });
    // El observador avisa más tarde: sin esta espera la prueba pasaría sin haber medido nada.
    setTimeout(() => listo(suma), 500);
  }));
  expect(salto).toBeLessThanOrEqual(0.05);
});
