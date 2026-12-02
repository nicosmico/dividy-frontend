/** Production builds are versioned `AAAA.MM.DD.N`; previews, "desarrollo" and the like are not. */
const PRODUCTION_VERSION = /^\d{4}\.\d{2}\.\d{2}\.\d+$/;

/**
 * Analytics run only in a real, published build, with a project key, and never
 * in an automated browser (the e2e builds have a production-looking version).
 */
export function isAnalyticsEnabled({
  version,
  key,
  webdriver,
}: {
  version: string;
  key: string;
  webdriver: boolean | undefined;
}): boolean {
  return PRODUCTION_VERSION.test(version) && key !== '' && webdriver !== true;
}
