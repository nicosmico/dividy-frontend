import { useMemo } from 'react';

import { computeBalances, type Group, type MemberId } from '@/domain';
import type { AvatarMood } from './avatar-uri';

/**
 * Decision 237 (revises 93 and 110): sad only when the member owes money
 * (balance < 0); happy when they are owed money (balance > 0) or even.
 */
export function moodForBalance(balance: number): AvatarMood {
  return balance < 0 ? 'sad' : 'happy';
}

/** Mood of every member of the group, from the domain balances. */
export function computeMemberMoods(group: Group): Map<MemberId, AvatarMood> {
  return new Map(
    computeBalances(group).map((b) => [b.memberId, moodForBalance(b.balance)])
  );
}

/**
 * `Map<MemberId, mood>` for the group, recalculated only when it changes.
 * Use it wherever a member avatar is shown: `mood={moods.get(member.id)}`.
 */
export function useMemberMoods(group: Group): Map<MemberId, AvatarMood> {
  return useMemo(() => computeMemberMoods(group), [group]);
}
