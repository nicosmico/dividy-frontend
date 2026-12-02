import { screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { createSnapshot, type Snapshot } from '@/domain';
import { makeGroup } from '@/domain/test-utils/fixtures';
import { currentPath, renderWithProviders } from '@/test/render-with-providers';
import { encodeSnapshot } from './snapshot-codec';

const TAKEN = '2026-11-24T15:00:00.000Z';
const QUIET = { 'snapshot:trip-1': { none: true as const } };

const snapshot = (): Snapshot =>
  createSnapshot(
    {
      ...makeGroup({
        name: 'Viaje a Pucón',
        members: ['Ana', 'Beto', 'Carla'],
        expenses: [
          {
            id: 'e1',
            description: 'Supermercado',
            amount: 10_000,
            payer: 'Ana',
            among: ['Ana', 'Beto', 'Carla'],
          },
          {
            id: 'e2',
            description: 'Taxi',
            amount: 3_000,
            payer: 'Beto',
            among: ['Ana', 'Beto'],
          },
        ],
        payments: [{ id: 'p1', from: 'Beto', to: 'Ana', amount: 500 }],
      }),
      id: 'trip-1',
    },
    TAKEN
  );

async function linkRoute(value: Snapshot) {
  return `/shared/expenses#${await encodeSnapshot(value)}`;
}

describe('copia editable de una captura', () => {
  it('pide confirmación con el texto de la copia aparte y Cancelar no crea nada', async () => {
    const { user, repository } = renderWithProviders(undefined, {
      viewers: QUIET,
      route: await linkRoute(snapshot()),
    });
    await user.click(
      await screen.findByRole('button', { name: 'Hacer una copia editable' })
    );
    const dialog = await screen.findByRole('dialog', {
      name: '¿Hacer una copia editable?',
    });
    expect(dialog).toHaveTextContent(
      'Es una copia aparte: lo que cambies no le llega a quien te compartió el link, y lo que cambie esa persona no aparece en tu copia.'
    );
    await user.click(within(dialog).getByRole('button', { name: 'Cancelar' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(await repository.list()).toEqual([]);
  });

  it('crea un grupo propio, va a sus gastos y avisa; la captura guardada queda igual', async () => {
    const saved = snapshot();
    const { user, repository, snapshotRepository } = renderWithProviders(
      undefined,
      { viewers: QUIET, snapshots: [saved], route: '/shared/trip-1' }
    );
    await user.click(
      await screen.findByRole('button', { name: 'Hacer una copia editable' })
    );
    await user.click(
      await screen.findByRole('button', { name: 'Hacer copia' })
    );

    expect(
      await screen.findByText(
        'Copia creada. Los cambios que hagas aquí son solo tuyos.'
      )
    ).toBeInTheDocument();
    const [copy] = await repository.list();
    expect(copy.name).toBe('Viaje a Pucón (copia)');
    expect(copy.id).not.toBe('trip-1');
    expect(copy.expenses).toHaveLength(2);
    expect(copy.payments).toHaveLength(1);
    await waitFor(() =>
      expect(currentPath()).toBe(`/groups/${copy.id}/expenses`)
    );
    expect(await snapshotRepository.get('trip-1')).toEqual(saved);
  });

  it('lleva "quién eres" de la captura al miembro de la copia', async () => {
    const { user, repository, viewerRepository } = renderWithProviders(
      undefined,
      {
        viewers: { 'snapshot:trip-1': { memberId: 'm1' } },
        route: await linkRoute(snapshot()),
      }
    );
    await user.click(
      await screen.findByRole('button', { name: 'Hacer una copia editable' })
    );
    await user.click(
      await screen.findByRole('button', { name: 'Hacer copia' })
    );
    await screen.findByText(/Copia creada/);
    const [copy] = await repository.list();
    expect(copy.members[1].name).toBe('Beto');
    expect(await viewerRepository.get({ kind: 'group', id: copy.id })).toEqual({
      memberId: copy.members[1].id,
    });
    expect(
      await viewerRepository.get({ kind: 'snapshot', id: 'trip-1' })
    ).toEqual({ memberId: 'm1' });
  });
});
