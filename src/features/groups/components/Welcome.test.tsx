import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { Welcome } from './Welcome';

describe('Welcome', () => {
  const scrollIntoView = vi.fn();

  beforeEach(() => {
    Element.prototype.scrollIntoView = scrollIntoView;
  });
  afterEach(() => {
    scrollIntoView.mockReset();
    vi.unstubAllGlobals();
  });

  const renderWelcome = () =>
    render(
      <MemoryRouter>
        <Welcome />
      </MemoryRouter>
    );

  it('la portada muestra título, botón, razones y «Ver cómo funciona»', () => {
    renderWelcome();
    expect(
      screen.getByRole('heading', {
        level: 1,
        name: 'Divide gastos sin enredos',
      })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'Crear mi primer grupo' })
    ).toHaveAttribute('href', '/groups/new');
    expect(
      screen.getByRole('list', { name: 'Por qué Divizy' })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Ver cómo funciona' })
    ).toBeInTheDocument();
  });

  it('«Ver cómo funciona» baja al ejemplo con scroll suave y enfoca su título', async () => {
    renderWelcome();
    await userEvent.click(
      screen.getByRole('button', { name: 'Ver cómo funciona' })
    );
    const heading = screen.getByRole('heading', {
      name: 'Así se calcula, con un ejemplo',
    });
    expect(heading).toHaveFocus();
    expect(heading).toHaveAttribute('id', 'como-funciona');
    expect(scrollIntoView).toHaveBeenCalledTimes(1);
    expect(scrollIntoView).toHaveBeenCalledWith({
      behavior: 'smooth',
      block: 'start',
    });
    expect(scrollIntoView.mock.contexts[0]).toBe(heading.closest('section'));
  });

  it('con reduced motion baja sin animación', async () => {
    vi.stubGlobal(
      'matchMedia',
      (query: string) =>
        ({
          matches: query.includes('prefers-reduced-motion'),
          addEventListener: () => {},
          removeEventListener: () => {},
        }) as unknown as MediaQueryList
    );
    renderWelcome();
    await userEvent.click(
      screen.getByRole('button', { name: 'Ver cómo funciona' })
    );
    expect(scrollIntoView).toHaveBeenCalledWith({
      behavior: 'auto',
      block: 'start',
    });
  });
});
