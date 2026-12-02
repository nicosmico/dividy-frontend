import { useEffect } from 'react';
import { useLocation } from 'react-router';

import { track } from '@/lib/analytics';

/**
 * One `$pageview` per route change. Only the path counts (not the query or
 * the hash: filters and shared links live there), and the address that
 * leaves the device is a route template (see `lib/analytics/sanitize.ts`).
 * The timeout lets a redirect (`/groups/x` to `/groups/x/expenses`) replace
 * the page before it is counted, so it is one view and not two.
 */
export function PageviewTracker() {
  const { pathname } = useLocation();
  useEffect(() => {
    const timer = window.setTimeout(() => track('$pageview'), 0);
    return () => window.clearTimeout(timer);
  }, [pathname]);
  return null;
}
