import { expect, test } from '@playwright/test';

// La web se construye una vez y el visitante llega después: se adelanta su reloj, no se reconstruye.
const casos = [
  { dia: '2099-03-09', proximo: 'Evento completo', realizados: ['Evento cancelado', 'Evento pasado'], abierta: false },
  { dia: '2099-03-11', proximo: 'Evento de varios días', realizados: ['Evento completo', 'Evento cancelado', 'Evento pasado'], abierta: false },
  { dia: '2099-05-01', proximo: null, realizados: ['Evento de varios días', 'Evento completo', 'Evento cancelado', 'Evento pasado'], abierta: false },
  { dia: '2099-02-01', proximo: 'Evento completo', realizados: ['Evento pasado'], abierta: true },
];

for (const { dia, proximo, realizados, abierta } of casos) {
  test(`visita del ${dia}`, async ({ page }) => {
    await page.clock.setFixedTime(new Date(`${dia}T12:00:00-05:00`));

    await page.goto('/');
    const hoja = page.locator('[data-hoja-evento]:visible');
    if (proximo) await expect(hoja.getByRole('heading')).toHaveText([proximo]);
    else {
      await expect(hoja).toHaveCount(0);
      await expect(page.locator('[data-vacio]')).toBeVisible();
    }

    await page.goto('/eventos/');
    await expect(page.getByRole('region', { name: 'Realizados' }).getByRole('heading', { level: 3 })).toHaveText(realizados);

    await page.goto('/eventos/completo/');
    await expect(page.getByRole('link', { name: /Inscribirme/ })).toBeVisible({ visible: abierta });
  });
}

test('el cambio de estado no mueve la página', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2099-03-11T12:00:00-05:00'));
  for (const ruta of ['/', '/eventos/']) {
    await page.goto(ruta);
    const salto = await page.evaluate(() => new Promise<number>((listo) => {
      let suma = 0;
      new PerformanceObserver((l) => { for (const e of l.getEntries()) suma += (e as PerformanceEntry & { value: number }).value; }).observe({ type: 'layout-shift', buffered: true });
      // El observador avisa más tarde: sin esta espera la prueba pasaría sin haber medido nada.
      setTimeout(() => listo(suma), 500);
    }));
    expect(salto).toBeLessThanOrEqual(0.05);
  }
});
