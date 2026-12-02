/**
 * PostHog settings (ADR 0012). The project key is public by design (it is in
 * the page of every site that uses PostHog), it is not a secret. If it is
 * ever empty, analytics stay completely off. Even with a key, only published
 * builds load PostHog (see `gating.ts`).
 */
export const POSTHOG_KEY = 'phc_rjRMBLoQ7gomAUQaRP4QBPUCyeB2eQp8SiBksTMpZdbT';

/**
 * Ingestion host of the EU cloud. The US cloud would be
 * `https://us.i.posthog.com`.
 */
export const POSTHOG_HOST = 'https://eu.i.posthog.com';

/** Every event carries this, because the PostHog project is shared with other apps. */
export const APP_NAME = 'divizy';
