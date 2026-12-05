import { describe, expect, it } from 'vitest';

import {
  absoluteUrl,
  faqPageJsonLd,
  findSeoPage,
  renderRobots,
  renderSitemap,
  SEO_PAGES,
  SITE_URL,
  webApplicationJsonLd,
} from './site.mjs';

describe('SITE_URL', () => {
  it('es la dirección de producción, sin barra final', () => {
    expect(SITE_URL).toBe('https://divizy.web.app');
  });

  it.each([
    ['/', 'https://divizy.web.app/'],
    ['/preguntas', 'https://divizy.web.app/preguntas'],
  ])('%s -> %s', (path, url) => {
    expect(absoluteUrl(path)).toBe(url);
  });
});

describe('páginas públicas', () => {
  it('son solo el inicio y las preguntas', () => {
    expect(SEO_PAGES.map((page) => page.path)).toEqual(['/', '/preguntas']);
  });

  it('el inicio tiene el título y una descripción de largo útil', () => {
    const home = SEO_PAGES[0];
    expect(home.title).toBe(
      'Divizy · Divide gastos entre amigos, gratis y sin cuentas'
    );
    expect(home.description.length).toBeGreaterThanOrEqual(120);
    expect(home.description.length).toBeLessThanOrEqual(160);
  });

  it('las preguntas mantienen su título', () => {
    expect(SEO_PAGES[1].title).toBe('Preguntas frecuentes · Divizy');
    expect(SEO_PAGES[1].description.length).toBeLessThanOrEqual(160);
  });

  it.each([
    ['/', '/'],
    ['/preguntas', '/preguntas'],
    ['/preguntas/', '/preguntas'],
  ])('findSeoPage(%s)', (pathname, path) => {
    expect(findSeoPage(pathname)?.path).toBe(path);
  });

  it.each(['/groups', '/groups/abc/expenses', '/shared', '/otra'])(
    '%s no es una página pública',
    (pathname) => {
      expect(findSeoPage(pathname)).toBeUndefined();
    }
  );
});

describe('sitemap.xml', () => {
  const xml = renderSitemap('2026-12-05');

  it('lista solo las dos páginas públicas con la fecha del build', () => {
    expect([...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1])).toEqual([
      'https://divizy.web.app/',
      'https://divizy.web.app/preguntas',
    ]);
    expect(xml.match(/<lastmod>2026-12-05<\/lastmod>/g)).toHaveLength(2);
  });

  it('no incluye rutas privadas', () => {
    expect(xml).not.toMatch(/groups|shared/);
  });
});

describe('robots.txt', () => {
  const lines = renderRobots().split('\n');

  it('permite todo menos grupos y links compartidos', () => {
    expect(lines).toEqual([
      'User-agent: *',
      'Allow: /',
      'Disallow: /groups',
      'Disallow: /shared',
      '',
      'Sitemap: https://divizy.web.app/sitemap.xml',
      '',
    ]);
  });
});

describe('JSON-LD', () => {
  it('WebApplication del inicio', () => {
    expect(webApplicationJsonLd()).toEqual({
      '@context': 'https://schema.org',
      '@type': 'WebApplication',
      name: 'Divizy',
      url: 'https://divizy.web.app/',
      description: SEO_PAGES[0].description,
      applicationCategory: 'FinanceApplication',
      operatingSystem: 'Web',
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'CLP' },
      inLanguage: 'es-CL',
    });
  });

  it('FAQPage con una pregunta y su respuesta por entrada', () => {
    const data = faqPageJsonLd([{ question: '¿Q?', answer: 'R.' }]);
    expect(data).toEqual({
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: [
        {
          '@type': 'Question',
          name: '¿Q?',
          acceptedAnswer: { '@type': 'Answer', text: 'R.' },
        },
      ],
    });
  });
});
