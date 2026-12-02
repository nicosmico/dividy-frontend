import type { UsageContext } from '@/lib/analytics';
import { isStandaloneNow } from './install-store';
import { readVisits } from './invite-storage';

/** Visits are counted up to here; more is "10+". */
const MAX_VISIT_NUMBER = 10;

/**
 * What every analytics event says about the device, without an identifier:
 * how many sessions this device has opened (the counter of the install
 * invitation) and whether it runs as an installed app.
 */
export function getUsageContext(): UsageContext {
  const visits = readVisits();
  return {
    visit_number:
      visits === 0
        ? 'unknown'
        : visits >= MAX_VISIT_NUMBER
          ? `${MAX_VISIT_NUMBER}+`
          : String(visits),
    standalone: isStandaloneNow(),
  };
}
