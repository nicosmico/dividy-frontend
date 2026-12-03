import { act, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { makeGroup } from '@/domain/test-utils/fixtures';
import { track } from '@/lib/analytics';
import { renderWithProviders } from '@/test/render-with-providers';
import { captureInstallPrompt } from './install-store';
import { VISITS_KEY } from './invite-storage';

vi.mock('@/lib/analytics', () => ({ track: vi.fn() }));

const IPHONE_SAFARI =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1';

const group = () =>
  makeGroup({
    name: 'Viaje',
    members: ['Ana', 'Beto'],
    expenses: [{ amount: 1000, payer: 'Ana', among: ['Ana', 'Beto'] }],
  });

let stopCapture: (() => void) | undefined;

beforeEach(() => {
  window.localStorage.clear();
  vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(IPHONE_SAFARI);
  stopCapture = captureInstallPrompt();
});

afterEach(() => {
  stopCapture?.();
  vi.restoreAllMocks();
  vi.mocked(track).mockReset();
  window.localStorage.clear();
});

describe('medición de la invitación a instalar', () => {
  it('la tarjeta se mide una vez al mostrarse y otra al descartarse', async () => {
    window.localStorage.setItem(VISITS_KEY, '2');
    const { user } = renderWithProviders(undefined, { groups: [group()] });
    await user.click(await screen.findByRole('button', { name: 'Ahora no' }));
    expect(vi.mocked(track).mock.calls).toEqual([
      ['install_card_shown'],
      ['install_card_dismissed'],
    ]);
  });

  it('la tarjeta no se mide si no se muestra (primera sesión)', async () => {
    renderWithProviders(undefined, { groups: [group()] });
    await screen.findByRole('heading', { name: 'Mis grupos' });
    expect(track).not.toHaveBeenCalledWith('install_card_shown');
  });

  it('«Ver cómo» de la tarjeta mide install_clicked con la plataforma y el origen', async () => {
    window.localStorage.setItem(VISITS_KEY, '2');
    const { user } = renderWithProviders(undefined, { groups: [group()] });
    await user.click(await screen.findByRole('button', { name: 'Ver cómo' }));
    expect(track).toHaveBeenCalledWith('install_clicked', {
      platform: 'ios-safari',
      source: 'card',
    });
  });

  it('el ícono del encabezado mide origen «header»', async () => {
    const { user } = renderWithProviders();
    await user.click(
      await screen.findByRole('button', { name: 'Instalar app' })
    );
    expect(track).toHaveBeenCalledWith('install_clicked', {
      platform: 'ios-safari',
      source: 'header',
    });
  });

  it('el botón de Preguntas frecuentes mide origen «faq»', async () => {
    const { user } = renderWithProviders(undefined, {
      route: '/preguntas#instalar',
    });
    await screen.findByText('¿Se puede instalar como app?');
    await user.click(
      await vi.waitFor(() =>
        within(document.getElementById('instalar')!).getByRole('button', {
          name: 'Ver cómo',
        })
      )
    );
    expect(track).toHaveBeenCalledWith('install_clicked', {
      platform: 'ios-safari',
      source: 'faq',
    });
  });

  it('un clic solo no mide app_installed ni first_opened_as_app', async () => {
    const { user } = renderWithProviders();
    await user.click(
      await screen.findByRole('button', { name: 'Instalar app' })
    );
    expect(vi.mocked(track).mock.calls.map(([name]) => name)).toEqual([
      'install_clicked',
    ]);
  });

  it.each(['accepted', 'dismissed'] as const)(
    'la respuesta «%s» del diálogo del navegador mide install_prompt_answered',
    async (outcome) => {
      vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(
        'Mozilla/5.0 (Linux; Android 14) Chrome/126 Mobile Safari/537.36'
      );
      const event = new Event('beforeinstallprompt', { cancelable: true });
      Object.assign(event, {
        prompt: vi.fn().mockResolvedValue(undefined),
        userChoice: Promise.resolve({ outcome }),
      });
      const { user } = renderWithProviders();
      act(() => {
        window.dispatchEvent(event);
      });
      await user.click(
        await screen.findByRole('button', { name: 'Instalar app' })
      );
      await vi.waitFor(() =>
        expect(track).toHaveBeenCalledWith('install_prompt_answered', {
          outcome,
          source: 'header',
        })
      );
      expect(track).toHaveBeenCalledWith('install_clicked', {
        platform: 'android-prompt',
        source: 'header',
      });
      // Answering the dialog is not the browser confirming the install.
      expect(track).not.toHaveBeenCalledWith('app_installed');
    }
  );

  it('appinstalled mide app_installed', () => {
    act(() => {
      window.dispatchEvent(new Event('appinstalled'));
    });
    expect(track).toHaveBeenCalledWith('app_installed');
  });
});
