import { screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { RECORD_PAYMENTS_LOCKED_MESSAGE } from '@/domain';
import { makeGroup } from '@/domain/test-utils/fixtures';
import { track } from '@/lib/analytics';
import { renderWithProviders } from '@/test/render-with-providers';

vi.mock('@/lib/analytics', () => ({ track: vi.fn(), captureError: vi.fn() }));

beforeEach(() => vi.mocked(track).mockReset());
afterEach(() => vi.restoreAllMocks());

type User = ReturnType<typeof renderWithProviders>['user'];

async function openEdit(user: User) {
  await user.click(
    await screen.findByRole('button', { name: 'Opciones del grupo' })
  );
  await user.click(
    await screen.findByRole('menuitem', { name: /Editar grupo/ })
  );
  return screen.findByRole('dialog', { name: 'Editar grupo' });
}

describe('Editar grupo: Registrar pagos', () => {
  it('crear un grupo no ofrece el interruptor y nace apagado', async () => {
    const { user, repository } = renderWithProviders(undefined, {
      route: '/groups/new',
    });
    await user.type(await screen.findByLabelText('Nombre del grupo'), 'Asado');
    expect(
      screen.queryByRole('switch', { name: 'Registrar pagos' })
    ).toBeNull();
    await user.type(screen.getByLabelText('Miembros'), 'Ana{Enter}');
    await user.type(screen.getByLabelText('Miembros'), 'Beto{Enter}');
    await user.click(screen.getByRole('button', { name: 'Crear grupo' }));
    await waitFor(async () =>
      expect((await repository.list())[0]?.recordPayments).toBe(false)
    );
  });

  it('se enciende desde el diálogo, con su descripción, y mide el origen', async () => {
    const { user, repository } = renderWithProviders(undefined, {
      route: '/groups/g1/expenses',
      groups: [makeGroup({ members: ['Ana', 'Beto'], name: 'Viaje' })],
    });
    const dialog = await openEdit(user);
    const toggle = within(dialog).getByRole('switch', {
      name: 'Registrar pagos',
    });
    expect(toggle).not.toBeChecked();
    expect(toggle).toBeEnabled();
    expect(
      within(dialog).getByText(
        'Anota las transferencias que ya se hicieron para que los saldos queden al día. Útil en viajes largos o en la casa.'
      )
    ).toBeInTheDocument();
    await user.click(toggle);
    await user.click(within(dialog).getByRole('button', { name: 'Guardar' }));
    await waitFor(async () =>
      expect((await repository.get('g1'))?.recordPayments).toBe(true)
    );
    expect(track).toHaveBeenCalledWith('payments_enabled', {
      source: 'group_settings',
    });
  });

  it('se puede apagar sin pagos, y eso no mide nada', async () => {
    const { user, repository } = renderWithProviders(undefined, {
      route: '/groups/g1/expenses',
      groups: [makeGroup({ members: ['Ana', 'Beto'], recordPayments: true })],
    });
    const dialog = await openEdit(user);
    const toggle = within(dialog).getByRole('switch', {
      name: 'Registrar pagos',
    });
    expect(toggle).toBeChecked();
    await user.click(toggle);
    await user.click(within(dialog).getByRole('button', { name: 'Guardar' }));
    await waitFor(async () =>
      expect((await repository.get('g1'))?.recordPayments).toBe(false)
    );
    expect(track).not.toHaveBeenCalled();
  });

  it('con pagos registrados está encendido, deshabilitado y explica por qué', async () => {
    const { user, repository } = renderWithProviders(undefined, {
      route: '/groups/g1/expenses',
      groups: [
        {
          ...makeGroup({
            members: ['Ana', 'Beto'],
            payments: [{ from: 'Ana', to: 'Beto', amount: 500 }],
          }),
          recordPayments: false,
        },
      ],
    });
    const dialog = await openEdit(user);
    const toggle = within(dialog).getByRole('switch', {
      name: 'Registrar pagos',
    });
    expect(toggle).toBeChecked();
    expect(toggle).toBeDisabled();
    expect(
      within(dialog).getByText(new RegExp(RECORD_PAYMENTS_LOCKED_MESSAGE))
    ).toBeInTheDocument();
    expect(toggle).toHaveAccessibleDescription(
      new RegExp(RECORD_PAYMENTS_LOCKED_MESSAGE)
    );
    await user.click(within(dialog).getByRole('button', { name: 'Guardar' }));
    await waitFor(async () =>
      expect((await repository.get('g1'))?.recordPayments).toBe(true)
    );
    expect(track).not.toHaveBeenCalled();
  });
});
