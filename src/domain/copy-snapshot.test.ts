import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { computeBalances } from './balances';
import { COPY_SUFFIX, copyName, copySnapshotAsGroup } from './copy-snapshot';
import { createSnapshot, snapshotToGroup, type Snapshot } from './snapshot';
import { groupArb } from './test-utils/arbitraries';
import { makeGroup, NOW } from './test-utils/fixtures';
import { suggestTransfers } from './transfers';
import { MAX_GROUP_NAME_LENGTH, getGroupIssues } from './validation';
import type { Group, Split } from './types';

const COPIED_AT = '2026-12-02T10:00:00.000Z';

/** Predictable ids: n1, n2, n3... */
function counter(prefix = 'n') {
  let n = 0;
  return () => `${prefix}${(n += 1)}`;
}

function copyOf(snapshot: Snapshot, newId = counter()) {
  const result = copySnapshotAsGroup(snapshot, { newId, now: COPIED_AT });
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
}

function idsOf(group: Group): string[] {
  return [
    group.id,
    ...group.members.map((m) => m.id),
    ...group.expenses.map((e) => e.id),
    ...group.payments.map((p) => p.id),
  ];
}

/** The per-participant values of a custom split (`{}` for equal). */
function valuesOf(split: Split): Record<string, number> {
  switch (split.type) {
    case 'exact':
      return split.amounts;
    case 'percent':
      return split.basisPoints;
    case 'shares':
      return split.parts;
    default:
      return {};
  }
}

// Snapshot members are m0 Ana, m1 Beto, m2 Carla (ids by position).
const splits: Record<Split['type'], Split> = {
  equal: { type: 'equal', participantIds: ['m0', 'm1'] },
  exact: {
    type: 'exact',
    participantIds: ['m0', 'm1'],
    amounts: { m0: 7_000, m1: 3_000 },
  },
  percent: {
    type: 'percent',
    participantIds: ['m0', 'm1'],
    basisPoints: { m0: 3_333, m1: 6_667 },
  },
  shares: {
    type: 'shares',
    participantIds: ['m0', 'm1'],
    parts: { m0: 2, m1: 1 },
  },
};

function snapshotWith(split: Split): Snapshot {
  const names = ['Ana', 'Beto', 'Carla'];
  const toName = (id: string) => names[Number(id.slice(1))];
  const named: Split = {
    ...split,
    participantIds: split.participantIds.map(toName),
  } as Split;
  const rename = (record: Record<string, number>) =>
    Object.fromEntries(Object.entries(record).map(([k, v]) => [toName(k), v]));
  if (named.type === 'exact') named.amounts = rename(named.amounts);
  if (named.type === 'percent') named.basisPoints = rename(named.basisPoints);
  if (named.type === 'shares') named.parts = rename(named.parts);
  return createSnapshot(
    makeGroup({
      name: 'Viaje',
      members: names,
      expenses: [
        {
          amount: 10_000,
          payer: 'Carla',
          among: named.participantIds,
          split: named,
          date: '2026-03-10',
          createdAt: '2026-03-10T15:00:00.000Z',
        },
      ],
      payments: [
        {
          from: 'Beto',
          to: 'Carla',
          amount: 2_000,
          date: '2026-03-12',
          createdAt: '2026-03-12T10:00:00.000Z',
        },
      ],
    }),
    '2026-11-24T13:42:10.123Z'
  );
}

describe('copySnapshotAsGroup', () => {
  it('copia miembros, gastos y pagos con ids nuevos y los mismos datos', () => {
    const snapshot = snapshotWith(splits.equal);
    const { group, memberIdMap } = copyOf(snapshot);

    expect(group.name).toBe('Viaje (copia)');
    expect(group.currency).toBe(snapshot.currency);
    expect(group.createdAt).toBe(COPIED_AT);
    expect(group.updatedAt).toBe(COPIED_AT);
    expect(group.members.map((m) => m.name)).toEqual(['Ana', 'Beto', 'Carla']);
    expect(group.members.map((m) => m.avatar)).toEqual(
      snapshot.members.map((m) => m.avatar)
    );
    expect(memberIdMap.size).toBe(3);

    const [expense] = group.expenses;
    expect(expense.description).toBe(snapshot.expenses[0].description);
    expect(expense.amount).toBe(10_000);
    expect(expense.date).toBe('2026-03-10');
    expect(expense.createdAt).toBe('2026-03-10T15:00:00.000Z');
    expect(expense.payerId).toBe(memberIdMap.get('m2'));
    expect(expense.split.participantIds).toEqual([
      memberIdMap.get('m0'),
      memberIdMap.get('m1'),
    ]);

    const [payment] = group.payments;
    expect(payment.fromId).toBe(memberIdMap.get('m1'));
    expect(payment.toId).toBe(memberIdMap.get('m2'));
    expect(payment.amount).toBe(2_000);
    expect(getGroupIssues(group)).toEqual([]);
  });

  it.each(['exact', 'percent', 'shares'] as const)(
    'reasigna las claves de una división %s',
    (type) => {
      const snapshot = snapshotWith(splits[type]);
      const { group, memberIdMap } = copyOf(snapshot);
      const a = memberIdMap.get('m0') as string;
      const b = memberIdMap.get('m1') as string;
      const split = group.expenses[0].split;
      const values = valuesOf(split);
      const original = valuesOf(snapshot.expenses[0].split);
      expect(split.type).toBe(type);
      expect(Object.keys(values).sort()).toEqual([a, b].sort());
      expect(values[a]).toBe(original['m0']);
      expect(values[b]).toBe(original['m1']);
      expect(getGroupIssues(group)).toEqual([]);
    }
  );

  it('un grupo vacío (sin gastos ni pagos) también se copia', () => {
    const snapshot = createSnapshot(
      makeGroup({ members: ['Ana', 'Beto'], currency: 'USD' }),
      NOW
    );
    const { group } = copyOf(snapshot);
    expect(group.expenses).toEqual([]);
    expect(group.payments).toEqual([]);
    expect(group.currency).toBe('USD');
    expect(group.members).toHaveLength(2);
  });

  it('salta los ids que ya usa la captura y los repetidos', () => {
    const snapshot = snapshotWith(splits.equal);
    const used = ['m0', 'e0', snapshot.sourceGroupId];
    const queue = [...used, 'x', 'x', 'y'];
    let n = 0;
    const { group } = copyOf(snapshot, () => queue[n++] ?? `z${n}`);
    expect(group.id).toBe('x');
    expect(new Set(idsOf(group)).size).toBe(idsOf(group).length);
    for (const id of idsOf(group)) expect(used).not.toContain(id);
  });

  it('dos copias de la misma captura no comparten ids', () => {
    const snapshot = snapshotWith(splits.equal);
    const first = copyOf(snapshot, counter('a'));
    const second = copyOf(snapshot, counter('b'));
    const all = [...idsOf(first.group), ...idsOf(second.group)];
    expect(new Set(all).size).toBe(all.length);
  });

  it('rechaza una captura inválida', () => {
    const snapshot = { ...snapshotWith(splits.equal), name: '' };
    const result = copySnapshotAsGroup(snapshot, {
      newId: counter(),
      now: COPIED_AT,
    });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe('invalid_snapshot');
  });
});

describe('copySnapshotAsGroup y registrar pagos (ADR 0014)', () => {
  it('la copia de una captura con pagos los registra', () => {
    const snapshot = createSnapshot(
      makeGroup({
        members: ['A', 'B'],
        payments: [{ from: 'A', to: 'B', amount: 100 }],
      }),
      COPIED_AT
    );
    expect(copyOf(snapshot).group.recordPayments).toBe(true);
  });

  it('la copia de una captura sin pagos nace con los pagos apagados', () => {
    const snapshot = createSnapshot(
      makeGroup({ members: ['A', 'B'], recordPayments: true }),
      COPIED_AT
    );
    expect(copyOf(snapshot).group.recordPayments).toBe(false);
  });
});

describe('copyName', () => {
  it.each([
    ['Viaje', 'Viaje (copia)'],
    ['A'.repeat(32), `${'A'.repeat(32)}${COPY_SUFFIX}`],
    ['A'.repeat(33), `${'A'.repeat(32)}${COPY_SUFFIX}`],
    ['A'.repeat(40), `${'A'.repeat(32)}${COPY_SUFFIX}`],
    [`${'A'.repeat(31)} ${'C'.repeat(8)}`, `${'A'.repeat(31)}${COPY_SUFFIX}`],
  ])('%s -> %s', (name, expected) => {
    expect(copyName(name)).toBe(expected);
    expect(copyName(name).length).toBeLessThanOrEqual(MAX_GROUP_NAME_LENGTH);
  });
});

describe('copySnapshotAsGroup (propiedades)', () => {
  const balancesOf = (group: Group) =>
    computeBalances(group).map((b) => [b.memberId, b.balance] as const);

  it('misma plata: saldos y transferencias de la copia son los de la captura', () => {
    fc.assert(
      fc.property(
        groupArb({
          minMembers: 2,
          splits: ['equal', 'exact', 'percent', 'shares'],
        }),
        (source) => {
          const snapshot = createSnapshot(source, NOW);
          const original = snapshotToGroup(snapshot);
          const { group, memberIdMap } = copyOf(snapshot);
          const map = (id: string) => memberIdMap.get(id) as string;

          expect(getGroupIssues(group)).toEqual([]);
          expect(balancesOf(group)).toEqual(
            balancesOf(original).map(([id, b]) => [map(id), b])
          );
          expect(
            suggestTransfers(group).map((t) => [t.fromId, t.toId, t.amount])
          ).toEqual(
            suggestTransfers(original).map((t) => [
              map(t.fromId),
              map(t.toId),
              t.amount,
            ])
          );
        }
      )
    );
  });

  it('ningún id de la copia es de la captura, y no hay ids repetidos', () => {
    fc.assert(
      fc.property(
        groupArb({ splits: ['equal', 'exact', 'percent', 'shares'] }),
        (source) => {
          const snapshot = createSnapshot(source, NOW);
          const theirs = new Set(idsOf(snapshotToGroup(snapshot)));
          const mine = idsOf(copyOf(snapshot).group);
          expect(new Set(mine).size).toBe(mine.length);
          for (const id of mine) expect(theirs.has(id)).toBe(false);
        }
      )
    );
  });
});
