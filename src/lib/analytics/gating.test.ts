import { describe, expect, it } from 'vitest';

import { isAnalyticsEnabled } from './gating';

const KEY = 'phc_abc';

describe('isAnalyticsEnabled', () => {
  it.each([
    ['2026.12.01.2', KEY, undefined, true],
    ['2026.12.01.12', KEY, false, true],
    // Not a published build.
    ['desarrollo', KEY, undefined, false],
    ['Vista previa · PR 12', KEY, undefined, false],
    ['2026.12.01', KEY, undefined, false],
    ['2026.12.01.2-rc', KEY, undefined, false],
    ['v2026.12.01.2', KEY, undefined, false],
    ['', KEY, undefined, false],
    // No project key yet.
    ['2026.12.01.2', '', undefined, false],
    // Automated browser (the e2e build has a production-looking version).
    ['2026.01.01.1', KEY, true, false],
  ])(
    'versión %j, clave %j, webdriver %j -> %j',
    (version, key, webdriver, expected) => {
      expect(isAnalyticsEnabled({ version, key, webdriver })).toBe(expected);
    }
  );
});
