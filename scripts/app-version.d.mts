export function formatVersion(options: {
  headDate: string;
  firstParentDates: string[];
  timeZone?: string;
}): string;

export function getAppVersion(env?: Record<string, string | undefined>): string;
