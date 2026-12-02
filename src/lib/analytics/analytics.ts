import type { PostHog, PostHogConfig } from 'posthog-js';

import { APP_VERSION } from '@/lib/app-version';
import { APP_NAME, POSTHOG_HOST, POSTHOG_KEY } from './config';
import type { AnalyticsEventName, TrackArgs, UsageContext } from './events';
import { isAnalyticsEnabled } from './gating';
import { routeTemplate, sanitizeEvent } from './sanitize';

/** Events fired before posthog-js finishes loading wait here (oldest are dropped). */
export const MAX_QUEUED = 30;
/** If the browser is never idle, load anyway after this long. */
const IDLE_TIMEOUT_MS = 4000;

type Queued =
  | { kind: 'event'; event: AnalyticsEventName; props: Record<string, unknown> }
  | { kind: 'error'; error: unknown };

type State = 'off' | 'waiting' | 'ready';

export interface AnalyticsDeps {
  version: string;
  key: string;
  host: string;
  webdriver: boolean | undefined;
  /** Downloads posthog-js (its own chunk). */
  loadPosthog: () => Promise<PostHog>;
  /** Runs `callback` when the browser is idle. */
  whenIdle: (callback: () => void) => void;
  /** Where the page is, now (for the `$pageview` route). */
  getLocation: () => { origin: string; pathname: string };
}

/**
 * The analytics port. `track` and `captureError` do nothing while disabled.
 * Everything that reaches posthog-js goes through here, and `before_send`
 * (`sanitizeEvent`) checks it again on the way out.
 */
export function createAnalytics(deps: AnalyticsDeps) {
  let state: State = 'off';
  let queue: Queued[] = [];
  let getContext: () => UsageContext | null = () => null;
  let posthog: PostHog | null = null;

  function send(item: Queued, ph: PostHog) {
    try {
      if (item.kind === 'event') ph.capture(item.event, item.props);
      else ph.captureException(item.error);
    } catch {
      // Measuring must never break the app.
    }
  }

  function enqueue(item: Queued) {
    if (state === 'ready' && posthog) {
      send(item, posthog);
      return;
    }
    queue.push(item);
    if (queue.length > MAX_QUEUED) queue = queue.slice(-MAX_QUEUED);
  }

  function config(): Partial<PostHogConfig> {
    return {
      api_host: deps.host,
      // No cookies, no stored id: every visit is an anonymous, separate one.
      persistence: 'memory',
      person_profiles: 'never',
      autocapture: false,
      capture_pageview: false,
      capture_pageleave: false,
      capture_heatmaps: false,
      capture_dead_clicks: false,
      rageclick: false,
      capture_performance: false,
      disable_scroll_properties: true,
      disable_external_dependency_loading: true,
      disable_session_recording: true,
      disable_surveys: true,
      disable_product_tours: true,
      disable_conversations: true,
      advanced_disable_flags: true,
      mask_personal_data_properties: true,
      respect_dnt: true,
      capture_exceptions: {
        capture_unhandled_errors: true,
        capture_unhandled_rejections: true,
        capture_console_errors: false,
      },
      before_send: (capture) => sanitizeEvent(capture, deps.version),
      loaded: (ph) => ph.register({ app: APP_NAME, version: deps.version }),
    };
  }

  async function load() {
    try {
      const ph = await deps.loadPosthog();
      ph.init(deps.key, config());
      posthog = ph;
      state = 'ready';
      const pending = queue;
      queue = [];
      for (const item of pending) send(item, ph);
    } catch {
      // Blocked or offline: stay silent and forget what was waiting.
      state = 'off';
      queue = [];
    }
  }

  return {
    /**
     * Decides whether analytics run and, if so, schedules the download of
     * posthog-js for when the browser is idle. Call once, after rendering.
     * `context` adds the visit number and display mode to every event.
     */
    init(context?: () => UsageContext): boolean {
      if (state !== 'off') return true;
      if (
        !isAnalyticsEnabled({
          version: deps.version,
          key: deps.key,
          webdriver: deps.webdriver,
        })
      ) {
        return false;
      }
      if (context) getContext = context;
      state = 'waiting';
      deps.whenIdle(() => void load());
      return true;
    },

    track<E extends AnalyticsEventName>(event: E, ...args: TrackArgs<E>) {
      if (state === 'off') return;
      const props: Record<string, unknown> = {
        ...(args[0] as Record<string, unknown> | undefined),
      };
      try {
        Object.assign(props, getContext());
        if (event === '$pageview') {
          // Computed now: a queued pageview must say where the person was then.
          const { origin, pathname } = deps.getLocation();
          const route = routeTemplate(pathname);
          props.$current_url = `${origin}${route}`;
          props.$pathname = route;
        }
      } catch {
        // Without context the event still counts.
      }
      enqueue({ kind: 'event', event, props });
    },

    captureError(error: unknown) {
      if (state === 'off') return;
      enqueue({ kind: 'error', error });
    },

    /** For tests. */
    get state() {
      return state;
    },
    get queued() {
      return queue.length;
    },
  };
}

function idle(callback: () => void) {
  if (typeof window.requestIdleCallback === 'function') {
    window.requestIdleCallback(callback, { timeout: IDLE_TIMEOUT_MS });
  } else {
    window.setTimeout(callback, 2000);
  }
}

const analytics = createAnalytics({
  version: APP_VERSION,
  key: POSTHOG_KEY,
  host: POSTHOG_HOST,
  webdriver: typeof navigator === 'undefined' ? undefined : navigator.webdriver,
  loadPosthog: () => import('posthog-js').then((m) => m.default),
  whenIdle: idle,
  getLocation: () => ({
    origin: window.location.origin,
    pathname: window.location.pathname,
  }),
});

export const initAnalytics = analytics.init;
export const track = analytics.track;
export const captureError = analytics.captureError;
