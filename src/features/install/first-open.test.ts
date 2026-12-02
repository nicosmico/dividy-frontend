import { beforeEach, describe, expect, it, vi } from 'vitest';

import { track } from '@/lib/analytics';
import { FIRST_APP_OPEN_KEY, trackFirstOpenAsApp } from './first-open';

vi.mock('@/lib/analytics', () => ({ track: vi.fn() }));

function memoryStorage(): Storage {
  const data = new Map<string, string>();
  return {
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, v),
  } as Storage;
}

const blocked = {
  getItem() {
    throw new Error('blocked');
  },
  setItem() {
    throw new Error('blocked');
  },
};

beforeEach(() => {
  vi.mocked(track).mockReset();
});

describe('first_opened_as_app', () => {
  it('se envía una sola vez por dispositivo al abrir como app', () => {
    const local = memoryStorage();
    trackFirstOpenAsApp(local, true);
    trackFirstOpenAsApp(local, true);
    expect(vi.mocked(track).mock.calls).toEqual([['first_opened_as_app']]);
    expect(local.getItem(FIRST_APP_OPEN_KEY)).toBe('1');
  });

  it('abierta en el navegador no se envía ni se marca', () => {
    const local = memoryStorage();
    trackFirstOpenAsApp(local, false);
    expect(track).not.toHaveBeenCalled();
    expect(local.getItem(FIRST_APP_OPEN_KEY)).toBeNull();
  });

  it('sin almacenamiento no se envía (se repetiría en cada inicio)', () => {
    trackFirstOpenAsApp(blocked, true);
    expect(track).not.toHaveBeenCalled();
  });
});
