// Prerenders the public pages after `vite build` (ADR 0015):
//   node scripts/prerender.mjs                (npm run build runs it)
//   PW_CHROMIUM_PATH=/path/to/chrome node scripts/prerender.mjs
//   SKIP_PRERENDER=1 npm run build            (no browser: every route gets the shell)
//
// dist/app.html is the clean app shell (empty #root, `noindex`). This script
// serves dist/, opens `/` and `/preguntas` in Chromium (reduced motion, light
// theme, empty storage: no groups, so `/` is the welcome screen), waits for
// the real content, and writes dist/index.html and dist/preguntas.html: the
// shell plus the rendered #root plus title, description, canonical, Open
// Graph, Twitter card and JSON-LD. The shell itself is never modified.
import { chromium } from '@playwright/test';
import { JSDOM } from 'jsdom';
import { readFile, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  faqPageJsonLd,
  SEO_PAGES,
  webApplicationJsonLd,
} from '../src/lib/seo/site.mjs';
import { PRERENDERED_FILES, SHELL_FILE } from './hosting-routes.mjs';
import { buildPageHtml, extractFaqEntries } from './prerender-lib.mjs';

if (process.env.SKIP_PRERENDER === '1') {
  console.log(
    'SKIP_PRERENDER=1: sin páginas prerenderizadas (todas las rutas reciben el shell).'
  );
  process.exit(0);
}

const dist = fileURLToPath(new URL('../dist/', import.meta.url));
const shell = await readFile(join(dist, SHELL_FILE), 'utf8').catch(() => {
  throw new Error(
    `No existe dist/${SHELL_FILE}: corre \`vite build\` primero (npm run build).`
  );
});

const TYPES = {
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webmanifest': 'application/manifest+json',
};

/** dist/ as the hosting serves it BEFORE prerendering: every route is the shell. */
function serveShell() {
  const server = createServer((req, res) => {
    void (async () => {
      const pathname = decodeURIComponent((req.url ?? '/').split(/[?#]/)[0]);
      const isFile = pathname.includes('.');
      const file = isFile ? normalize(join(dist, pathname)) : null;
      try {
        if (file && !file.startsWith(dist)) throw new Error('outside dist');
        const body = await readFile(file ?? join(dist, SHELL_FILE));
        res.writeHead(200, {
          'content-type': file
            ? (TYPES[extname(file)] ?? 'application/octet-stream')
            : 'text/html; charset=utf-8',
        });
        res.end(body);
      } catch {
        res.writeHead(404).end();
      }
    })();
  });
  return new Promise((resolve) =>
    server.listen(0, 'localhost', () => resolve(server))
  );
}

const server = await serveShell();
const origin = `http://localhost:${server.address().port}`;
const browser = await chromium.launch({
  executablePath: process.env.PW_CHROMIUM_PATH || undefined,
});

/** What each page waits for (its H1) and its structured data. */
const PAGES = {
  '/': {
    heading: 'Divide gastos sin enredos',
    // The welcome screen is only for people without groups.
    guardReturningUsers: true,
    jsonLd: () => webApplicationJsonLd(),
  },
  '/preguntas': {
    heading: 'Preguntas frecuentes',
    jsonLd: (rootHtml) => {
      const { document } = new JSDOM(rootHtml).window;
      const entries = extractFaqEntries(document);
      if (entries.length === 0) throw new Error('/preguntas sin preguntas');
      return faqPageJsonLd(entries);
    },
  },
};

try {
  for (const page of SEO_PAGES) {
    const { heading, jsonLd, guardReturningUsers } = PAGES[page.path];
    // Fresh context per page: empty storage, no service worker, no network
    // beyond our own server (nothing external can change the output).
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      reducedMotion: 'reduce',
      colorScheme: 'light',
      locale: 'es-CL',
      timezoneId: 'America/Santiago',
      serviceWorkers: 'block',
    });
    await context.route(
      (url) => url.origin !== origin,
      (route) => route.abort()
    );
    const tab = await context.newPage();
    const problems = [];
    tab.on('pageerror', (error) => problems.push(error.message));
    tab.on('console', (message) => {
      if (message.type() === 'error') problems.push(message.text());
    });
    await tab.goto(`${origin}${page.path}`);
    await tab
      .getByRole('heading', { level: 1, name: heading })
      .waitFor({ timeout: 15_000 });
    await tab.waitForLoadState('networkidle');
    // No skeletons left: the lazy chunks of the page finished loading.
    await tab.waitForFunction(
      () =>
        !document.querySelector(
          '[aria-busy="true"], [role="status"][aria-label="Cargando"]'
        )
    );
    if (problems.length > 0) {
      throw new Error(`${page.path} escribió errores:\n${problems.join('\n')}`);
    }
    const rootHtml = await tab.evaluate(
      () => document.getElementById('root').innerHTML
    );
    await context.close();

    const html = buildPageHtml(shell, {
      page,
      jsonLd: jsonLd(rootHtml),
      rootHtml,
      guardReturningUsers,
    });
    const file = PRERENDERED_FILES[page.path];
    await writeFile(join(dist, file), html);
    console.log(
      `dist/${file}  ${page.path}  ${(Buffer.byteLength(html) / 1024).toFixed(1)} kB`
    );
  }
} finally {
  await browser.close();
  server.close();
}
