import { renderHook } from '@testing-library/react';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { makeGroup } from '@/domain/test-utils/fixtures';
import {
  computeMemberMoods,
  moodForBalance,
  useMemberMoods,
} from './member-moods';

describe('caritas según el saldo', () => {
  it.each([
    [0, 'happy'],
    [1, 'happy'],
    [-1, 'sad'],
    [15000, 'happy'],
    [-15000, 'sad'],
  ] as const)('saldo %i → %s', (balance, mood) => {
    expect(moodForBalance(balance)).toBe(mood);
  });

  it('propiedad: triste si y solo si el saldo es negativo', () => {
    fc.assert(
      fc.property(fc.integer({ min: -10_000_000, max: 10_000_000 }), (b) => {
        expect(moodForBalance(b) === 'sad').toBe(b < 0);
      })
    );
  });

  it('triste solo si debe; feliz si le deben o está al día', () => {
    const group = makeGroup({
      members: ['Ana', 'Beto', 'Caro'],
      expenses: [{ amount: 3000, payer: 'Ana', among: ['Ana', 'Beto'] }],
    });
    const moods = computeMemberMoods(group);
    expect(moods.get('Ana')).toBe('happy'); // le deben
    expect(moods.get('Beto')).toBe('sad'); // debe
    expect(moods.get('Caro')).toBe('happy'); // no participa
  });

  it('todos felices cuando el grupo está al día', () => {
    const group = makeGroup({
      members: ['Ana', 'Beto'],
      expenses: [{ amount: 3000, payer: 'Ana', among: ['Ana', 'Beto'] }],
      payments: [{ from: 'Beto', to: 'Ana', amount: 1500 }],
    });
    expect([...computeMemberMoods(group).values()]).toEqual(['happy', 'happy']);
  });

  it('un grupo sin gastos deja a todos felices', () => {
    const group = makeGroup({ members: ['Ana', 'Beto'] });
    expect([...computeMemberMoods(group).values()]).toEqual(['happy', 'happy']);
  });

  it('useMemberMoods devuelve el mismo mapa mientras el grupo no cambia', () => {
    const group = makeGroup({ members: ['Ana', 'Beto'] });
    const { result, rerender } = renderHook(() => useMemberMoods(group));
    const first = result.current;
    rerender();
    expect(result.current).toBe(first);
  });
});
