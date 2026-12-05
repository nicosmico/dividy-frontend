import { screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { SEO_PAGES } from '@/lib/seo/site.mjs';
import { renderWithProviders } from '@/test/render-with-providers';

const metaContent = (name: string) =>
  document.head.querySelector(`meta[name="${name}"]`)?.getAttribute('content');
const canonical = () =>
  document.head.querySelector('link[rel="canonical"]')?.getAttribute('href');

// The shell (index.html) is what every route starts from.
beforeEach(() => {
  document.head.innerHTML =
    '<meta name="robots" content="noindex" /><meta name="description" content="Genérica" />';
});
afterEach(() => {
  document.head.innerHTML = '';
});

describe('usePageMeta', () => {
  it.each(SEO_PAGES)(
    '$path pone su título, descripción y canonical, sin noindex',
    async ({ path, title, description }) => {
      renderWithProviders(undefined, { route: path });
      await waitFor(() => expect(document.title).toBe(title));
      expect(metaContent('description')).toBe(description);
      expect(canonical()).toBe(
        `https://divizy.web.app${path === '/' ? '/' : path}`
      );
      expect(metaContent('robots')).toBeUndefined();
    }
  );

  it('una ruta de la app tiene el título genérico, noindex y sin canonical', async () => {
    renderWithProviders(undefined, { route: '/groups/new' });
    await screen.findByRole('heading', { name: 'Crear grupo' });
    expect(document.title).toBe('Divizy');
    expect(canonical()).toBeUndefined();
    expect(metaContent('robots')).toBe('noindex');
  });

  it('una ruta que no existe también es noindex', async () => {
    renderWithProviders(undefined, { route: '/no-existe' });
    await screen.findByRole('heading', { name: 'Página no encontrada' });
    expect(document.title).toBe('Divizy');
    expect(metaContent('robots')).toBe('noindex');
  });

  it('al navegar de una página pública a otra cambia todo', async () => {
    const { user } = renderWithProviders(undefined, { route: '/preguntas' });
    await waitFor(() =>
      expect(document.title).toBe('Preguntas frecuentes · Divizy')
    );
    await user.click(await screen.findByRole('link', { name: 'Volver' }));
    await waitFor(() => expect(document.title).toBe(SEO_PAGES[0].title));
    expect(canonical()).toBe('https://divizy.web.app/');
  });
});
