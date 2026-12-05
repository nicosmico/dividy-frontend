import { render, screen } from '@testing-library/react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

import {
  extractFaqEntries,
  plainText,
} from '../../../scripts/prerender-lib.mjs';
import { renderWithProviders } from '@/test/render-with-providers';
import { QUESTIONS } from './questions';

vi.mock('@/lib/app-version', () => ({ APP_VERSION: '2026.12.01.2' }));

// scripts/prerender.mjs builds the FAQPage JSON-LD of /preguntas from the
// rendered page with extractFaqEntries: these tests keep it equal to QUESTIONS.
describe('FAQPage JSON-LD', () => {
  async function entries() {
    renderWithProviders(undefined, { route: '/preguntas' });
    await screen.findByRole('heading', { name: 'Preguntas frecuentes' });
    return extractFaqEntries(document);
  }

  it('tiene todas las preguntas, en el mismo orden', async () => {
    const found = await entries();
    expect(found.map((e) => e.id)).toEqual(QUESTIONS.map((q) => q.id));
    expect(found.map((e) => e.question)).toEqual(
      QUESTIONS.map((q) => q.question)
    );
  });

  it('cada respuesta es el texto de la respuesta de questions.tsx', async () => {
    const found = await entries();
    for (const question of QUESTIONS) {
      // The install answer depends on the device (a button or a hint): it
      // only has to have text; the rest are compared to their own markup.
      const entry = found.find((e) => e.id === question.id)!;
      expect(entry.answer.length).toBeGreaterThan(20);
      if (question.id === 'instalar') continue;
      const { container } = render(
        <div
          dangerouslySetInnerHTML={{
            __html: renderToStaticMarkup(<>{question.answer}</>),
          }}
        />
      );
      expect(entry.answer).toBe(plainText(container));
    }
  });

  it('el texto no lleva etiquetas ni el aviso solo para lectores', async () => {
    for (const { answer } of await entries()) {
      expect(answer).not.toMatch(/[<>]/);
      expect(answer).not.toContain('se abre en otra pestaña');
    }
  });

  it('una respuesta con lista queda con una línea por ítem', () => {
    document.body.innerHTML =
      '<div><p>Intro:</p><ul><li>Uno</li><li>Dos</li></ul><p>Fin <a href="#">link<span class="sr-only"> (oculto)</span></a>.</p></div>';
    expect(plainText(document.body)).toBe('Intro:\nUno\nDos\nFin link.');
  });
});
