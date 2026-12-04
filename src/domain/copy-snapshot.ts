import { fail, ok } from './result';
import { snapshotToGroup, getSnapshotIssues, type Snapshot } from './snapshot';
import type { Expense, Group, MemberId, Payment, Result, Split } from './types';
import { MAX_GROUP_NAME_LENGTH, validateGroupName } from './validation';

/** Added to the name of an editable copy. */
export const COPY_SUFFIX = ' (copia)';

export interface CopySnapshotOptions {
  /** Id generator (injected so tests are deterministic). Called until every id is unused. */
  newId: () => string;
  /** ISO timestamp for `createdAt` / `updatedAt` of the new group. */
  now: string;
}

export interface SnapshotCopy {
  group: Group;
  /** Snapshot member id -> member id in the copy, to carry over "who am I" (ADR 0007). */
  memberIdMap: ReadonlyMap<MemberId, MemberId>;
}

/** The snapshot's name plus " (copia)", cut so it fits a group name. */
export function copyName(name: string): string {
  const room = MAX_GROUP_NAME_LENGTH - COPY_SUFFIX.length;
  const base = name.length > room ? name.slice(0, room).trimEnd() : name;
  return `${base}${COPY_SUFFIX}`;
}

function remapSplit(split: Split, map: ReadonlyMap<MemberId, MemberId>): Split {
  const to = (id: MemberId) => map.get(id) as MemberId;
  const participantIds = split.participantIds.map(to);
  const moveKeys = (record: Record<MemberId, number>) =>
    Object.fromEntries(
      split.participantIds.map((id) => [to(id), record[id]])
    ) as Record<MemberId, number>;
  switch (split.type) {
    case 'equal':
      return { type: 'equal', participantIds };
    case 'exact':
      return {
        type: 'exact',
        participantIds,
        amounts: moveKeys(split.amounts),
      };
    case 'percent':
      return {
        type: 'percent',
        participantIds,
        basisPoints: moveKeys(split.basisPoints),
      };
    default:
      return {
        type: 'shares',
        participantIds,
        parts: moveKeys(split.parts),
      };
  }
}

/**
 * An editable copy of a snapshot as a brand-new group of your own (ADR 0013).
 * The group, its members, expenses and payments all get new ids (never one
 * the snapshot already uses, nor one given twice), and every reference (payer,
 * participants, split values, payments) points to the new ids. Names, avatars,
 * currency, amounts, splits, dates and `createdAt` are kept, so the copy has
 * the same balances. The group is called "<name> (copia)".
 *
 * The copy has no link to the snapshot: nothing here is synchronized.
 */
export function copySnapshotAsGroup(
  snapshot: Snapshot,
  { newId, now }: CopySnapshotOptions
): Result<SnapshotCopy> {
  if (getSnapshotIssues(snapshot).length > 0) {
    return fail(
      'invalid_snapshot',
      'Esta captura no se puede copiar porque tiene datos dañados.'
    );
  }
  const name = validateGroupName(copyName(snapshot.name));
  if (!name.ok) return name;

  const taken = new Set<string>([
    snapshot.sourceGroupId,
    ...snapshot.members.map((m) => m.id),
    ...snapshot.expenses.map((e) => e.id),
    ...snapshot.payments.map((p) => p.id),
  ]);
  const fresh = (): string => {
    for (let attempt = 0; attempt < 1000; attempt += 1) {
      const id = newId();
      if (id.length > 0 && !taken.has(id)) {
        taken.add(id);
        return id;
      }
    }
    throw new Error('newId did not produce an unused id');
  };

  const source = snapshotToGroup(snapshot);
  const groupId = fresh();
  const memberIdMap = new Map<MemberId, MemberId>(
    source.members.map((m) => [m.id, fresh()])
  );
  const to = (id: MemberId) => memberIdMap.get(id) as MemberId;

  const expenses: Expense[] = source.expenses.map((e) => ({
    id: fresh(),
    description: e.description,
    amount: e.amount,
    payerId: to(e.payerId),
    split: remapSplit(e.split, memberIdMap),
    date: e.date,
    createdAt: e.createdAt,
  }));
  const payments: Payment[] = source.payments.map((p) => ({
    id: fresh(),
    fromId: to(p.fromId),
    toId: to(p.toId),
    amount: p.amount,
    date: p.date,
    createdAt: p.createdAt,
  }));

  return ok({
    group: {
      id: groupId,
      name: name.value,
      currency: source.currency,
      recordPayments: source.recordPayments,
      members: source.members.map((m) => ({
        id: to(m.id),
        name: m.name,
        avatar: { color: m.avatar.color, seed: m.avatar.seed },
      })),
      expenses,
      payments,
      createdAt: now,
      updatedAt: now,
    },
    memberIdMap,
  });
}
