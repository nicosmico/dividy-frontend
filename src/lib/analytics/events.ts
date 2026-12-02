import type { CurrencyCode, SplitType } from '@/domain';

/** Where the person tapped "install". */
export type InstallSource = 'header' | 'card' | 'faq';

/**
 * Same values as `InstallPlatform` (features/install). Repeated here so `lib`
 * does not import a feature: the compiler checks the install code passes
 * values that fit.
 */
export type InstallPlatformName =
  | 'installed'
  | 'android-prompt'
  | 'ios-safari'
  | 'ios-chrome'
  | 'ios-other'
  | 'in-app'
  | 'android-other'
  | 'unsupported';

/**
 * The only events Divizy sends, with the exact properties each one may carry.
 * There is deliberately no free-form field: a name, an amount or a description
 * cannot be passed by accident because no event has a place for them.
 * `undefined` means "no properties".
 */
export interface AnalyticsEvents {
  $pageview: undefined;
  group_created: { currency: CurrencyCode; member_count: number };
  expense_added: { split_mode: SplitType; member_count: number };
  payment_recorded: undefined;
  share_link_created: undefined;
  shared_link_opened: undefined;
  snapshot_copied: undefined;
  summary_shared: undefined;
  install_card_shown: undefined;
  install_card_dismissed: undefined;
  install_started: { platform: InstallPlatformName; source: InstallSource };
  app_installed: undefined;
}

export type AnalyticsEventName = keyof AnalyticsEvents;

/** Rest arguments of `track`: nothing for events without properties. */
export type TrackArgs<E extends AnalyticsEventName> =
  AnalyticsEvents[E] extends undefined ? [] : [props: AnalyticsEvents[E]];

/** What `posthog-js` itself may send besides our events. Anything else is dropped. */
export const ALLOWED_EVENT_NAMES: ReadonlySet<string> = new Set<string>([
  '$pageview',
  '$exception',
  'group_created',
  'expense_added',
  'payment_recorded',
  'share_link_created',
  'shared_link_opened',
  'snapshot_copied',
  'summary_shared',
  'install_card_shown',
  'install_card_dismissed',
  'install_started',
  'app_installed',
] satisfies (AnalyticsEventName | '$exception')[]);

/** Properties added to every event, from the device (see `getUsageContext`). */
export interface UsageContext {
  /** `'1'` to `'9'`, `'10+'`, or `'unknown'` when the device cannot count. */
  visit_number: string;
  /** Opened as an installed app. */
  standalone: boolean;
}
