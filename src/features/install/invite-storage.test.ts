import { beforeEach, describe, expect, it } from 'vitest';

import {
  dismissInvite,
  DISMISSED_KEY,
  isDismissed,
  readVisits,
  recordVisit,
  VISITS_KEY,
} from './invite-storage';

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

describe('visitas', () => {
  let local: Storage;
  let session: Storage;
  beforeEach(() => {
    local = memoryStorage();
    session = memoryStorage();
  });

  it('cuenta una vez por sesión, aunque se llame varias veces', () => {
    recordVisit(local, session);
    recordVisit(local, session);
    expect(readVisits(local)).toBe(1);
  });

  it('una sesión nueva suma una visita más', () => {
    recordVisit(local, session);
    recordVisit(local, memoryStorage());
    expect(local.getItem(VISITS_KEY)).toBe('2');
  });

  it('un valor roto cuenta como cero', () => {
    local.setItem(VISITS_KEY, 'abc');
    expect(readVisits(local)).toBe(0);
  });

  it('sin almacenamiento no lanza y cuenta cero', () => {
    expect(() => recordVisit(blocked, blocked)).not.toThrow();
    expect(readVisits(blocked)).toBe(0);
  });
});

describe('descartar', () => {
  it('queda guardado', () => {
    const local = memoryStorage();
    expect(isDismissed(local)).toBe(false);
    dismissInvite(local);
    expect(local.getItem(DISMISSED_KEY)).toBe('1');
    expect(isDismissed(local)).toBe(true);
  });

  it('sin almacenamiento no lanza', () => {
    expect(() => dismissInvite(blocked)).not.toThrow();
    expect(isDismissed(blocked)).toBe(false);
  });
});
