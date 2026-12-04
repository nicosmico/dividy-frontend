import { useMemo } from 'react';

import { formatAmount, suggestTransfers, type Group } from '@/domain';
import { MemberAvatar } from '@/features/members';

/**
 * The picture on top of the welcome cover (decision 239): the people of the
 * example below, sad who owes and happy the rest, and the one suggested
 * transfer of that example travelling as a coin from who pays to who gets
 * it. Decorative: the title and the example say the same in words. With
 * reduced motion everything stays still, the coin in the middle. On short
 * screens (a 320x568 phone) it is hidden, so the button and "Ver cómo
 * funciona" still fit in the first screen.
 */
export function HeroScene({ group }: { group: Group }) {
  const transfer = useMemo(() => suggestTransfers(group)[0], [group]);
  const member = (id: string) => group.members.find((m) => m.id === id);
  const from = transfer && member(transfer.fromId);
  const to = transfer && member(transfer.toId);
  const third = group.members.find(
    (m) => m.id !== transfer?.fromId && m.id !== transfer?.toId
  );
  if (!transfer || !from || !to || !third) return null;

  return (
    <div
      aria-hidden='true'
      className='relative mx-auto h-28 w-64 [@media(max-height:620px)]:hidden'
    >
      <div className='absolute top-0 left-1/2 -translate-x-1/2'>
        <div className='animate-hero-pop [animation-delay:150ms] motion-reduce:animate-none'>
          <MemberAvatar member={third} decorative className='size-14' />
        </div>
      </div>
      <div className='absolute bottom-0 left-0 animate-hero-pop [animation-delay:300ms] motion-reduce:animate-none'>
        <MemberAvatar member={from} mood='sad' decorative className='size-14' />
      </div>
      <div className='absolute right-0 bottom-0 animate-hero-pop [animation-delay:450ms] motion-reduce:animate-none'>
        <MemberAvatar member={to} decorative className='size-14' />
      </div>
      <div className='absolute right-16 bottom-7 left-16 border-t-2 border-dashed border-border' />
      <span className='absolute bottom-4 left-1/2 flex h-7 -translate-x-1/2 animate-hero-coin items-center rounded-full bg-primary px-2.5 text-xs font-bold whitespace-nowrap text-primary-foreground shadow-soft motion-reduce:animate-none'>
        {formatAmount(transfer.amount, group.currency)}
      </span>
    </div>
  );
}
