import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { VISITS_KEY } from './invite-storage';
import { getUsageContext } from './usage-context';

function setStandalone(value: boolean) {
  vi.stubGlobal(
    'matchMedia',
    (query: string) =>
      ({
        matches: value && query.includes('standalone'),
        addEventListener: () => {},
        removeEventListener: () => {},
      }) as unknown as MediaQueryList
  );
}

beforeEach(() => {
  window.localStorage.clear();
  setStandalone(false);
});

afterEach(() => {
  vi.unstubAllGlobals();
  window.localStorage.clear();
});

describe('getUsageContext', () => {
  it.each([
    [undefined, 'unknown'],
    ['0', 'unknown'],
    ['1', '1'],
    ['9', '9'],
    ['10', '10+'],
    ['250', '10+'],
  ])('visitas %j -> visit_number %j', (stored, expected) => {
    if (stored !== undefined) window.localStorage.setItem(VISITS_KEY, stored);
    expect(getUsageContext().visit_number).toBe(expected);
  });

  it('standalone sigue el modo de pantalla de la app', () => {
    expect(getUsageContext().standalone).toBe(false);
    setStandalone(true);
    expect(getUsageContext().standalone).toBe(true);
  });

  it('no usa el id ni nada que identifique al dispositivo', () => {
    expect(Object.keys(getUsageContext()).sort()).toEqual([
      'standalone',
      'visit_number',
    ]);
  });
});
