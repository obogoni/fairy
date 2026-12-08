import { readFileSync } from 'node:fs';
import { dentist, expect, phoneOnly, test } from './support.js';

const ICONS = [
  { path: '/assets/app/icon-192.png', file: 'icon-192.png', size: 192 },
  { path: '/assets/app/icon-512.png', file: 'icon-512.png', size: 512 },
  { path: '/assets/app/apple-touch-icon.png', file: 'apple-touch-icon.png', size: 180 },
];

/** The width and height a PNG states in its header. */
function pngSize(bytes: Buffer): { width: number; height: number } {
  expect(bytes.subarray(1, 4).toString('latin1')).toBe('PNG');
  return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
}

test('the manifest and its icons are served as door 1 says', async ({ page }) => {
  phoneOnly();
  // Public: asked with no session.
  const response = await page.request.get('/assets/app/manifest.webmanifest');

  expect(response.status()).toBe(200);
  expect(response.headers()['content-type']).toMatch(/^application\/manifest\+json/);
  expect(await response.json()).toStrictEqual({
    id: '/',
    name: 'Siso',
    short_name: 'Siso',
    lang: 'pt-BR',
    display: 'standalone',
    start_url: '/',
    scope: '/',
    theme_color: '#7C5CFF',
    background_color: '#F7F4FF',
    icons: [
      { src: '/assets/app/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/assets/app/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/assets/app/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  });

  for (const icon of ICONS) {
    const served = await page.request.get(icon.path);
    expect(served.status()).toBe(200);
    expect(served.headers()['content-type']).toBe('image/png');
    const bytes = await served.body();
    expect(pngSize(bytes)).toEqual({ width: icon.size, height: icon.size });
    // The source's file, byte for byte; tests/repo/agenda-slice.test.ts holds it to the design's.
    // Not the design's file here: docs-only pull requests skip this gate (ADR 0019).
    expect(bytes.equals(readFileSync(`src/client/public/assets/app/${icon.file}`))).toBe(true);
  }
});

test('index.html carries the manifest, the touch icon, the theme colour and the app title', async ({
  page,
}) => {
  phoneOnly();
  const html = await (await page.request.get('/')).text();

  expect(html).toContain('<link rel="manifest" href="/assets/app/manifest.webmanifest"');
  expect(html).toContain('<link rel="apple-touch-icon" href="/assets/app/apple-touch-icon.png"');
  expect(html).toContain('<meta name="theme-color" content="#7C5CFF"');
  expect(html).toContain('<meta name="apple-mobile-web-app-title" content="Siso"');

  // And the browser reads them from the page.
  await page.goto('/entrar');
  await expect(page.locator('head link[rel="manifest"]')).toHaveAttribute(
    'href',
    '/assets/app/manifest.webmanifest',
  );
  await expect(page.locator('head link[rel="apple-touch-icon"]')).toHaveAttribute(
    'href',
    '/assets/app/apple-touch-icon.png',
  );
  await expect(page.locator('head meta[name="theme-color"]')).toHaveAttribute('content', '#7C5CFF');
  await expect(page.locator('head meta[name="apple-mobile-web-app-title"]')).toHaveAttribute(
    'content',
    'Siso',
  );
});

test('the launch screen shows until the app renders', async ({ page, browser }) => {
  phoneOnly();
  // With scripts disabled the app never renders, so the launch screen stays.
  const plain = await browser.newContext({
    javaScriptEnabled: false,
    viewport: { width: 390, height: 844 },
  });
  const stillPage = await plain.newPage();
  await stillPage.goto('/');
  const launch = stillPage.locator('[data-launch]');
  await expect(launch).toBeVisible();
  await expect(launch.getByRole('img', { name: 'Siso' })).toBeVisible();
  await expect(launch.getByText('siso', { exact: true })).toBeVisible();
  await expect(launch).toHaveCSS('background-color', 'rgb(247, 244, 255)');
  await expect(stillPage.locator('body')).toHaveCSS('background-color', 'rgb(247, 244, 255)');
  // Centred on the screen.
  const icon = await launch.getByRole('img', { name: 'Siso' }).boundingBox();
  expect((icon?.x ?? 0) + (icon?.width ?? 0) / 2).toBeCloseTo(195, 0);
  const text = await launch.getByText('siso', { exact: true }).boundingBox();
  const middle = ((icon?.y ?? 0) + (text?.y ?? 0) + (text?.height ?? 0)) / 2;
  expect(Math.abs(middle - 422)).toBeLessThan(2);
  await plain.close();

  // Once the app renders, that markup is gone.
  await page.goto('/');
  await expect(page.getByRole('link', { name: 'Entrar com Google' })).toBeVisible();
  await expect(page.locator('[data-launch]')).toHaveCount(0);
});

test('no service worker is registered', async ({ page }) => {
  phoneOnly();
  await dentist(page, ['Clínica Bela Vista']);

  expect(
    await page.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).length),
  ).toBe(0);
  expect(await page.evaluate(() => navigator.serviceWorker.controller)).toBeNull();
});
