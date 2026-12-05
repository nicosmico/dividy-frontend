import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react-swc';
import { fileURLToPath } from 'node:url';
import { VitePWA } from 'vite-plugin-pwa';
import { defineConfig } from 'vitest/config';

import { getAppVersion } from './scripts/app-version.mjs';
import { SHELL_FILE } from './scripts/hosting-routes.mjs';
import { seoPlugin } from './scripts/seo-plugin.mjs';

// https://vite.dev/config/
export default defineConfig({
  define: { __APP_VERSION__: JSON.stringify(getAppVersion(process.env)) },
  plugins: [
    react(),
    tailwindcss(),
    seoPlugin(),
    VitePWA({
      // 'prompt': a new version never reloads the page by itself (it could
      // discard a half-filled expense); the app shows a toast with a button.
      registerType: 'prompt',
      // Icons and manifest are committed in public/ and linked from index.html.
      includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'Divizy',
        short_name: 'Divizy',
        description:
          'Divide los gastos de un grupo y descubre quién le debe cuánto a quién, con números que cuadran al peso.',
        lang: 'es-CL',
        dir: 'ltr',
        display: 'standalone',
        orientation: 'portrait',
        start_url: '/',
        scope: '/',
        theme_color: '#F4F7F2',
        background_color: '#F4F7F2',
        categories: ['finance', 'utilities'],
        icons: [
          { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
          {
            src: '/icon-maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        // App shell: every built asset (all route chunks, CSS, icons), so the
        // app opens and works offline. Data lives in localStorage anyway.
        globPatterns: ['**/*.{js,css,html,svg,png,webmanifest}'],
        // Any navigation (deep links such as /groups/abc/expenses) gets the
        // CLEAN shell (app.html), never a prerendered page (ADR 0015).
        navigateFallback: SHELL_FILE,
        // The share image is for crawlers, not for the app.
        globIgnores: ['og-image.png'],
        cleanupOutdatedCaches: true,
      },
    }),
  ],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}', 'scripts/**/*.test.mjs'],
    css: false,
    pool: 'vmThreads',
    coverage: {
      provider: 'v8',
      include: ['src/**/*.{ts,tsx}'],
      exclude: [
        'src/**/*.test.{ts,tsx}',
        'src/**/*.contract.ts',
        'src/test/**',
        'src/domain/test-utils/**',
        'src/vite-env.d.ts',
      ],
      reporter: ['text', 'html'],
      thresholds: {
        'src/domain/**': {
          statements: 95,
          branches: 95,
          functions: 95,
          lines: 95,
        },
      },
    },
  },
});
