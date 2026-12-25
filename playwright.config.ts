import { defineConfig, devices } from '@playwright/test';

// Se ejecuta solo en la CI, sobre la web construida con el contenido de prueba (pruebas/contenido).
const anchos = [
  { name: '1440', viewport: { width: 1440, height: 900 }, tactil: false },
  { name: '1000', viewport: { width: 1000, height: 800 }, tactil: false },
  { name: '390', viewport: { width: 390, height: 844 }, tactil: true },
  { name: '320', viewport: { width: 320, height: 640 }, tactil: true },
];
const enCI = !!process.env['CI'];

export default defineConfig({
  testDir: './e2e',
  forbidOnly: enCI,
  retries: enCI ? 1 : 0,
  reporter: [['html', { open: 'never' }], ['list']],
  use: { baseURL: 'http://localhost:4321', trace: 'retain-on-failure', screenshot: 'only-on-failure' },
  projects: anchos.map(({ name, viewport, tactil }) => ({
    name,
    use: { ...devices['Desktop Chrome'], viewport, hasTouch: tactil, isMobile: tactil },
  })),
  webServer: { command: 'npm run preview', url: 'http://localhost:4321', reuseExistingServer: !enCI },
});
