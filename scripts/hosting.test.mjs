import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

import {
  fileForPath,
  PRERENDERED_FILES,
  SHELL_FILE,
} from './hosting-routes.mjs';

// Vitest runs from the repository root.
const { hosting } = JSON.parse(readFileSync('firebase.json', 'utf8'));

/** What Firebase does with a path: a real file first, then the first rewrite that matches. */
function firebaseFile(pathname, files) {
  if (files.has(pathname === '/' ? '/index.html' : pathname)) {
    return pathname === '/' ? 'index.html' : pathname.slice(1);
  }
  for (const rewrite of hosting.rewrites) {
    const matches = rewrite.source
      ? rewrite.source === pathname
      : new RegExp(rewrite.regex).test(pathname);
    if (matches) return rewrite.destination.slice(1);
  }
  return undefined;
}

describe('firebase.json', () => {
  const files = new Set([
    '/index.html',
    '/preguntas.html',
    '/app.html',
    '/sw.js',
    '/assets/index-abc.js',
  ]);

  it.each([
    '/',
    '/preguntas',
    '/groups',
    '/groups/new',
    '/groups/abc/expenses',
    '/shared',
    '/shared/abc/balances',
    '/no-existe',
  ])(
    '%s recibe el mismo archivo que en vite preview y en los tests',
    (path) => {
      expect(firebaseFile(path, files)).toBe(fileForPath(path));
    }
  );

  it('los archivos reales (con punto) no se reescriben', () => {
    expect(firebaseFile('/sw.js', files)).toBe('sw.js');
    expect(firebaseFile('/robots.txt', files)).toBeUndefined();
  });

  it('el shell y las páginas prerenderizadas son archivos distintos', () => {
    expect(
      new Set([SHELL_FILE, ...Object.values(PRERENDERED_FILES)]).size
    ).toBe(3);
  });

  it('las rutas privadas llevan X-Robots-Tag: noindex', () => {
    const rule = hosting.headers.find((h) =>
      h.headers.some((x) => x.key === 'X-Robots-Tag')
    );
    expect(rule.headers).toEqual([{ key: 'X-Robots-Tag', value: 'noindex' }]);
    // Firebase brace globs: /groups, /groups/**, /shared and /shared/**
    expect(rule.source).toBe('{/groups,/groups/**,/shared,/shared/**}');
  });

  it('conserva las cabeceras de seguridad y de caché', () => {
    const keys = hosting.headers.flatMap((h) => h.headers.map((x) => x.key));
    expect(keys).toEqual(
      expect.arrayContaining([
        'X-Content-Type-Options',
        'X-Frame-Options',
        'Referrer-Policy',
        'Cache-Control',
      ])
    );
  });
});
