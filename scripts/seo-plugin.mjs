// Vite plugin for search engines (ADR 0015): at build it emits robots.txt and
// sitemap.xml from src/lib/seo/site.mjs, and renames the app's index.html to
// app.html (the clean shell: Workbox navigateFallback and the Firebase rewrite
// for every app route). scripts/prerender.mjs then writes the prerendered
// pages to index.html and preguntas.html. `vite preview` routes like Firebase.
import { existsSync } from 'node:fs';
import { join } from 'node:path';

import { renderRobots, renderSitemap } from '../src/lib/seo/site.mjs';
import { fileForPath, SHELL_FILE } from './hosting-routes.mjs';

/** `YYYY-MM-DD` of the build (UTC). */
export function buildDate(now = new Date()) {
  return now.toISOString().slice(0, 10);
}

export function seoPlugin() {
  let outDir = 'dist';
  return {
    name: 'divizy-seo',
    enforce: 'post',
    configResolved(config) {
      outDir = config.build.outDir;
    },
    generateBundle(_options, bundle) {
      const html = bundle['index.html'];
      if (html) {
        delete bundle['index.html'];
        this.emitFile({
          type: 'asset',
          fileName: SHELL_FILE,
          source: html.source,
        });
      }
      this.emitFile({
        type: 'asset',
        fileName: 'robots.txt',
        source: renderRobots(),
      });
      this.emitFile({
        type: 'asset',
        fileName: 'sitemap.xml',
        source: renderSitemap(buildDate()),
      });
    },
    configurePreviewServer(server) {
      const root = join(server.config.root, outDir);
      // Before Vite's own SPA fallback (which would serve index.html everywhere).
      server.middlewares.use((req, _res, next) => {
        const pathname = (req.url ?? '/').split(/[?#]/)[0];
        const file = fileForPath(pathname, (name) =>
          existsSync(join(root, name))
        );
        if (file && existsSync(join(root, file))) {
          req.url = `/${file}${(req.url ?? '').slice(pathname.length)}`;
        }
        next();
      });
    },
  };
}
