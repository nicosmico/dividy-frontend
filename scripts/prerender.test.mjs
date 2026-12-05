import { describe, expect, it } from 'vitest';

import { fileForPath } from './hosting-routes.mjs';
import {
  buildPageHtml,
  jsonLdScript,
  renderSeoTags,
} from './prerender-lib.mjs';
import { SEO_PAGES } from '../src/lib/seo/site.mjs';

const SHELL = `<!doctype html>
<html lang="es">
  <head>
    <meta
      name="description"
      content="Genérica."
    />
    <meta name="robots" content="noindex" />
    <title>Divizy</title>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/assets/index.js"></script>
  </body>
</html>`;

const home = SEO_PAGES[0];
const build = (page = home, rootHtml = '<h1>Hola</h1>') =>
  buildPageHtml(SHELL, { page, jsonLd: { '@type': 'X' }, rootHtml });

describe('buildPageHtml', () => {
  const html = build();

  it('pone título, descripción y canonical de la página', () => {
    expect(html).toContain(`<title>${home.title}</title>`);
    expect(html).toContain(
      `<meta name="description" content="${home.description}" />`
    );
    expect(html).toContain(
      '<link rel="canonical" href="https://divizy.web.app/" />'
    );
    expect(html).not.toContain('Genérica');
  });

  it('trae Open Graph y Twitter card', () => {
    for (const tag of [
      '<meta property="og:type" content="website" />',
      '<meta property="og:locale" content="es_CL" />',
      '<meta property="og:site_name" content="Divizy" />',
      `<meta property="og:title" content="${home.title}" />`,
      '<meta property="og:url" content="https://divizy.web.app/" />',
      '<meta property="og:image" content="https://divizy.web.app/og-image.png" />',
      '<meta property="og:image:width" content="1200" />',
      '<meta property="og:image:height" content="630" />',
      '<meta name="twitter:card" content="summary_large_image" />',
    ]) {
      expect(html).toContain(tag);
    }
    expect(html).toMatch(/og:image:alt/);
  });

  it('quita el noindex del shell y deja el contenido dentro de #root', () => {
    expect(html).not.toContain('noindex');
    expect(html).toContain('<div id="root"><h1>Hola</h1></div>');
    expect(html).toContain('<script type="module" src="/assets/index.js">');
  });

  it('el canonical de las preguntas es /preguntas', () => {
    expect(build(SEO_PAGES[1])).toContain(
      'href="https://divizy.web.app/preguntas"'
    );
  });

  it('falla si el shell cambió y ya no calza', () => {
    expect(() =>
      buildPageHtml('<html></html>', { page: home, jsonLd: {}, rootHtml: '' })
    ).toThrow(/shell/);
  });
});

describe('JSON-LD en el HTML', () => {
  it('escapa < para que ningún texto cierre la etiqueta', () => {
    const script = jsonLdScript({ text: '</script><b>' });
    expect(script.match(/<\/script>/g)).toHaveLength(1);
    expect(
      JSON.parse(script.replace(/^<script[^>]*>|<\/script>$/g, '')).text
    ).toBe('</script><b>');
  });

  it('renderSeoTags termina con el JSON-LD', () => {
    expect(renderSeoTags(home, { a: 1 }).at(-1)).toBe(
      '<script type="application/ld+json">{"a":1}</script>'
    );
  });
});

describe('fileForPath (qué archivo recibe cada ruta)', () => {
  const built = () => true;
  it.each([
    ['/', 'index.html'],
    ['/preguntas', 'preguntas.html'],
    ['/preguntas/', 'preguntas.html'],
    ['/groups/new', 'app.html'],
    ['/groups/abc/expenses', 'app.html'],
    ['/groups', 'app.html'],
    ['/shared', 'app.html'],
    ['/shared/abc/balances', 'app.html'],
    ['/no-existe', 'app.html'],
  ])('%s -> %s', (path, file) => {
    expect(fileForPath(path, built)).toBe(file);
  });

  it('un archivo real (con punto) no se reescribe', () => {
    expect(fileForPath('/assets/index-abc.js')).toBeUndefined();
    expect(fileForPath('/sw.js')).toBeUndefined();
  });

  it('sin la página prerenderizada, todo recibe el shell', () => {
    expect(fileForPath('/', () => false)).toBe('app.html');
    expect(fileForPath('/preguntas', () => false)).toBe('app.html');
  });
});
