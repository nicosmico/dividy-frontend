import { expect, test, type APIRequestContext } from '@playwright/test';

import { sampleGroups, seedGroups } from './seed';

// These read the RAW HTML (what a crawler or a link preview gets before any
// JavaScript runs), not the rendered page. The server is `vite preview` with
// the same routing as firebase.json (scripts/hosting.test.mjs keeps them equal).

const SITE = 'https://divizy.web.app';
const HOME_TITLE = 'Divizy · Divide gastos entre amigos, gratis y sin cuentas';

async function raw(request: APIRequestContext, path: string) {
  const response = await request.get(path);
  expect(response.ok()).toBe(true);
  return response.text();
}

const metaContent = (html: string, key: string, name: string) =>
  new RegExp(`<meta\\s+${key}="${name}"\\s+content="([^"]*)"`).exec(html)?.[1];

function jsonLd(html: string): Record<string, unknown>[] {
  return [
    ...html.matchAll(/<script type="application\/ld\+json">([^<]*)<\/script>/g),
  ].map((match) => JSON.parse(match[1]) as Record<string, unknown>);
}

test.describe('HTML estático de las páginas públicas', () => {
  test('/ trae título, descripción, canonical, Open Graph y JSON-LD', async ({
    request,
  }) => {
    const html = await raw(request, '/');
    expect(html).toMatch(/<h1[^>]*>Divide gastos sin enredos<\/h1>/);
    expect(html).toContain(`<title>${HOME_TITLE}</title>`);
    const description = metaContent(html, 'name', 'description')!;
    expect(description).toMatch(/quién le transfiere a quién/);
    expect(description.length).toBeGreaterThan(120);
    expect(description.length).toBeLessThanOrEqual(160);
    expect(html).toContain(`<link rel="canonical" href="${SITE}/" />`);
    expect(html).not.toContain('noindex');
    expect(html).toContain('name="google-site-verification"');

    expect(metaContent(html, 'property', 'og:title')).toBe(HOME_TITLE);
    expect(metaContent(html, 'property', 'og:description')).toBe(description);
    expect(metaContent(html, 'property', 'og:url')).toBe(`${SITE}/`);
    expect(metaContent(html, 'property', 'og:type')).toBe('website');
    expect(metaContent(html, 'property', 'og:locale')).toBe('es_CL');
    expect(metaContent(html, 'property', 'og:site_name')).toBe('Divizy');
    expect(metaContent(html, 'property', 'og:image')).toBe(
      `${SITE}/og-image.png`
    );
    expect(metaContent(html, 'property', 'og:image:width')).toBe('1200');
    expect(metaContent(html, 'property', 'og:image:height')).toBe('630');
    expect(metaContent(html, 'property', 'og:image:alt')).toBeTruthy();
    expect(metaContent(html, 'name', 'twitter:card')).toBe(
      'summary_large_image'
    );

    expect(jsonLd(html)).toEqual([
      {
        '@context': 'https://schema.org',
        '@type': 'WebApplication',
        name: 'Divizy',
        url: `${SITE}/`,
        description,
        applicationCategory: 'FinanceApplication',
        operatingSystem: 'Web',
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'CLP' },
        inLanguage: 'es-CL',
      },
    ]);
  });

  test('/preguntas trae su título, canonical, Open Graph y las preguntas en JSON-LD', async ({
    request,
    page,
  }) => {
    const html = await raw(request, '/preguntas');
    expect(html).toMatch(/<h1[^>]*>Preguntas frecuentes<\/h1>/);
    expect(html).toContain('<title>Preguntas frecuentes · Divizy</title>');
    expect(metaContent(html, 'name', 'description')).toBeTruthy();
    expect(html).toContain(`<link rel="canonical" href="${SITE}/preguntas" />`);
    expect(html).not.toContain('noindex');
    expect(metaContent(html, 'property', 'og:url')).toBe(`${SITE}/preguntas`);
    expect(metaContent(html, 'property', 'og:title')).toBe(
      'Preguntas frecuentes · Divizy'
    );
    expect(metaContent(html, 'property', 'og:image')).toBe(
      `${SITE}/og-image.png`
    );
    expect(metaContent(html, 'name', 'twitter:card')).toBe(
      'summary_large_image'
    );

    const [faq] = jsonLd(html) as {
      '@type': string;
      mainEntity: {
        name: string;
        acceptedAnswer: { '@type': string; text: string };
      }[];
    }[];
    expect(faq['@type']).toBe('FAQPage');

    // The questions of the structured data are the ones people see.
    await page.goto('/preguntas');
    const visible = await page
      .locator('main details > summary')
      .allInnerTexts();
    expect(faq.mainEntity.map((q) => q.name)).toEqual(
      visible.map((text) => text.trim())
    );
    for (const { acceptedAnswer } of faq.mainEntity) {
      expect(acceptedAnswer['@type']).toBe('Answer');
      expect(acceptedAnswer.text.length).toBeGreaterThan(20);
    }
  });

  test('robots.txt y sitemap.xml', async ({ request }) => {
    const robots = await raw(request, '/robots.txt');
    expect(robots).toContain('Disallow: /groups');
    expect(robots).toContain('Disallow: /shared');
    expect(robots).toContain(`Sitemap: ${SITE}/sitemap.xml`);

    const sitemap = await raw(request, '/sitemap.xml');
    expect(
      [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1])
    ).toEqual([`${SITE}/`, `${SITE}/preguntas`]);
    expect(sitemap).toMatch(/<lastmod>\d{4}-\d{2}-\d{2}<\/lastmod>/);
  });

  test('la imagen para compartir existe y mide 1200x630', async ({
    request,
  }) => {
    const response = await request.get('/og-image.png');
    expect(response.ok()).toBe(true);
    const png = await response.body();
    expect(png.readUInt32BE(16)).toBe(1200);
    expect(png.readUInt32BE(20)).toBe(630);
    expect(png.length).toBeLessThan(200_000);
  });
});

test.describe('las rutas de la app reciben el shell limpio', () => {
  for (const path of [
    '/groups',
    '/groups/new',
    '/groups/abc/expenses',
    '/shared',
    '/shared/abc/balances',
    '/no-existe',
  ]) {
    test(`${path}: sin bienvenida, sin canonical, noindex y #root vacío`, async ({
      request,
    }) => {
      const html = await raw(request, path);
      expect(html).toContain('<div id="root"></div>');
      expect(html).not.toContain('Divide gastos sin enredos');
      expect(html).not.toContain('rel="canonical"');
      expect(html).not.toContain('og:title');
      expect(html).not.toContain('application/ld+json');
      expect(html).toContain('<meta name="robots" content="noindex" />');
      expect(html).toContain('<title>Divizy</title>');
    });
  }
});

test.describe('al abrir una página prerenderizada', () => {
  test('React toma el relevo sin errores y sin dejar la copia estática', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text());
    });
    await page.goto('/');
    await expect(page.locator('[data-prerendered]')).toHaveCount(0);
    await expect(
      page.getByRole('heading', { level: 1, name: 'Divide gastos sin enredos' })
    ).toBeVisible();
    await expect(page).toHaveTitle(HOME_TITLE);
    await expect(page.locator('h1')).toHaveCount(1);
    expect(errors).toEqual([]);
  });

  test('quien tiene grupos nunca ve la bienvenida prerenderizada', async ({
    page,
  }) => {
    await seedGroups(page, sampleGroups());
    // The welcome must not be visible at ANY moment between first paint and the app.
    await page.addInitScript(() => {
      const w = window as unknown as { __welcome: boolean };
      w.__welcome = false;
      new MutationObserver(() => {
        const visible = [...document.querySelectorAll('h1')].some(
          (h1) =>
            h1.textContent === 'Divide gastos sin enredos' &&
            h1.checkVisibility()
        );
        if (visible) w.__welcome = true;
      }).observe(document, { subtree: true, childList: true });
    });
    await page.goto('/');
    await expect(
      page.getByRole('heading', { name: 'Mis grupos' })
    ).toBeVisible();
    expect(
      await page.evaluate(
        () => (window as unknown as { __welcome: boolean }).__welcome
      )
    ).toBe(false);
  });

  test('navegar dentro de la app actualiza título, canonical y robots', async ({
    page,
  }) => {
    await page.goto('/');
    await page
      .getByRole('link', { name: 'Preguntas frecuentes' })
      .first()
      .click();
    await expect(page).toHaveTitle('Preguntas frecuentes · Divizy');
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      'href',
      `${SITE}/preguntas`
    );
    await page.goto('/groups/new');
    await expect(page).toHaveTitle('Divizy');
    await expect(page.locator('link[rel="canonical"]')).toHaveCount(0);
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
      'content',
      'noindex'
    );
  });
});
