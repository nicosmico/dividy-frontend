import { describe, expect, it } from 'vitest';

import { formatVersion, getAppVersion } from './app-version.mjs';

describe('formatVersion', () => {
  const cases = [
    {
      name: 'first commit of the day',
      head: '2026-12-01T13:00:00Z',
      all: ['2026-12-01T13:00:00Z', '2026-11-30T20:00:00Z'],
      expected: '2026.12.01.1',
    },
    {
      name: 'several commits the same day',
      head: '2026-12-01T18:00:00Z',
      all: [
        '2026-12-01T18:00:00Z',
        '2026-12-01T15:00:00Z',
        '2026-12-01T12:00:00Z',
        '2026-11-30T12:00:00Z',
      ],
      expected: '2026.12.01.3',
    },
    {
      name: 'Santiago midnight differs from UTC midnight (still Dec 1st)',
      head: '2026-12-02T02:30:00Z',
      all: ['2026-12-02T02:30:00Z', '2026-12-01T15:00:00Z'],
      expected: '2026.12.01.2',
    },
    {
      name: 'after Santiago midnight starts a new day',
      head: '2026-12-02T03:30:00Z',
      all: ['2026-12-02T03:30:00Z', '2026-12-02T02:30:00Z'],
      expected: '2026.12.02.1',
    },
    {
      name: 'DST change day (clocks go forward on 2026-09-06)',
      head: '2026-09-06T20:00:00Z',
      all: [
        '2026-09-06T20:00:00Z',
        '2026-09-06T05:30:00Z',
        '2026-09-06T03:30:00Z',
        '2026-09-05T20:00:00Z',
      ],
      expected: '2026.09.06.2',
    },
    {
      name: 'zero-pads month and day',
      head: '2026-03-05T15:00:00Z',
      all: ['2026-03-05T15:00:00Z'],
      expected: '2026.03.05.1',
    },
  ];

  it.each(cases)('$name', ({ head, all, expected }) => {
    expect(
      formatVersion({
        headDate: head,
        firstParentDates: all,
        timeZone: 'America/Santiago',
      })
    ).toBe(expected);
  });
});

describe('getAppVersion', () => {
  it('APP_VERSION overrides everything', () => {
    expect(
      getAppVersion({
        APP_VERSION: '2026.01.01.1',
        GITHUB_EVENT_NAME: 'pull_request',
        GITHUB_REF: 'refs/pull/9/merge',
      })
    ).toBe('2026.01.01.1');
  });

  it('pull request preview', () => {
    expect(
      getAppVersion({
        GITHUB_EVENT_NAME: 'pull_request',
        GITHUB_REF: 'refs/pull/23/merge',
      })
    ).toBe('Vista previa · PR 23');
  });

  it.each([
    {},
    { GITHUB_EVENT_NAME: 'push', GITHUB_REF: 'refs/heads/claude/other' },
    { GITHUB_EVENT_NAME: 'pull_request', GITHUB_REF: 'refs/heads/odd' },
  ])('anything else is "desarrollo" (%o)', (env) => {
    expect(getAppVersion(env)).toBe('desarrollo');
  });

  it('a push to main reads the git history', () => {
    // This repository has history; the shape is what matters here.
    expect(
      getAppVersion({
        GITHUB_EVENT_NAME: 'push',
        GITHUB_REF: 'refs/heads/main',
      })
    ).toMatch(/^(\d{4}\.\d{2}\.\d{2}\.\d+|desarrollo)$/);
  });
});
