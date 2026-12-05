// Generates public/og-image.png (1200x630): the picture that WhatsApp, X and
// friends show when a Divizy link is shared (og:image, twitter:image).
//   npm run build && PW_CHROMIUM_PATH=/path/to/chrome node scripts/generate-og-image.mjs
// Composes an HTML page with the light theme tokens of src/index.css, the logo
// (public/favicon.svg) and the three faces of the real welcome screen: it
// opens the built app (dist/) and screenshots its HeroScene. The output is
// committed; run it only if the logo, the colors or the welcome change.
import { chromium } from '@playwright/test';
import { readFileSync, statSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { SHELL_FILE } from './hosting-routes.mjs';

const dist = fileURLToPath(new URL('../dist/', import.meta.url));
const output = fileURLToPath(
  new URL('../public/og-image.png', import.meta.url)
);
const logo = readFileSync(
  new URL('../public/favicon.svg', import.meta.url),
  'utf8'
);

// Tokens of src/index.css (:root, light theme).
const colors = {
  background: '#f4f7f2',
  foreground: '#10213f',
  muted: '#5b6b82',
  brand: '#14305f',
  accent: '#d6fec2',
  border: '#dce4d6',
};

const TYPES = {
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webmanifest': 'application/manifest+json',
};

// dist/ as a SPA: files as they are, every other path is the clean shell.
const server = createServer((req, res) => {
  const path = (req.url ?? '/').split(/[?#]/)[0];
  const file = path.includes('.') ? join(dist, path) : join(dist, SHELL_FILE);
  try {
    const ext = file.slice(file.lastIndexOf('.'));
    res.writeHead(200, { 'content-type': TYPES[ext] ?? 'text/html' });
    res.end(readFileSync(file));
  } catch {
    res.writeHead(404).end();
  }
});
await new Promise((resolve) => server.listen(0, 'localhost', resolve));
const origin = `http://localhost:${server.address().port}`;

const browser = await chromium.launch({
  executablePath: process.env.PW_CHROMIUM_PATH || undefined,
});
try {
  // 1. The faces: the HeroScene of the welcome screen, with reduced motion.
  const app = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 4,
    reducedMotion: 'reduce',
    colorScheme: 'light',
    serviceWorkers: 'block',
  });
  const appPage = await app.newPage();
  await appPage.route(
    (url) => url.origin !== origin,
    (route) => route.abort()
  );
  await appPage.goto(origin);
  await appPage
    .getByRole('heading', { level: 1, name: 'Divide gastos sin enredos' })
    .waitFor();
  await appPage.waitForLoadState('networkidle');
  const hero = await appPage
    .locator('main section [aria-hidden="true"].relative')
    .first()
    .screenshot({ omitBackground: true });
  await app.close();

  // 2. The card.
  const title = 'Divide gastos sin enredos';
  const subtitle =
    'Anota quién pagó qué y Divizy te dice quién le transfiere a quién.';
  const html = `<!doctype html><html lang="es"><body style="margin:0">
<style>
  * { box-sizing: border-box; }
  .card {
    width: 1200px; height: 630px; padding: 72px 80px;
    background: ${colors.background}; color: ${colors.foreground};
    font-family: Inter, ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif;
    display: grid; grid-template-columns: 1fr 400px; column-gap: 40px; align-items: center;
    border-bottom: 14px solid ${colors.brand};
  }
  .brand { display: flex; align-items: center; gap: 20px; margin-bottom: 48px;
    font-size: 44px; font-weight: 800; letter-spacing: -0.02em; color: ${colors.brand}; }
  .brand svg { width: 76px; height: 76px; }
  h1 { margin: 0 0 24px; font-size: 80px; line-height: 1.04; font-weight: 800; letter-spacing: -0.03em; }
  p { margin: 0; font-size: 33px; line-height: 1.35; color: ${colors.muted}; }
  .tags { display: flex; gap: 14px; margin-top: 40px; }
  .tags span { padding: 10px 22px; border-radius: 999px; font-size: 26px; font-weight: 700;
    background: ${colors.accent}; color: ${colors.brand}; }
  .hero { width: 400px; height: auto; }
</style>
<div class="card">
  <div>
    <div class="brand">${logo.replace('<svg ', '<svg width="76" height="76" ')}Divizy</div>
    <h1>${title}</h1>
    <p>${subtitle}</p>
    <div class="tags"><span>Gratis</span><span>Sin cuentas</span><span>Sin anuncios</span></div>
  </div>
  <img class="hero" alt="" src="data:image/png;base64,${hero.toString('base64')}">
</div></body></html>`;
  const card = await browser.newPage({
    viewport: { width: 1200, height: 630 },
  });
  await card.setContent(html);
  await card.evaluate(() => document.fonts.ready);
  const png = await card.screenshot({ type: 'png' });
  writeFileSync(output, png);
  console.log(
    `public/og-image.png (1200x630, ${(statSync(output).size / 1024).toFixed(0)} kB)`
  );
} finally {
  await browser.close();
  server.close();
}
