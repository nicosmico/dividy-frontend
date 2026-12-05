export const SITE_URL: string;
export const SITE_NAME: string;
export const SITE_LOCALE: string;
export const DEFAULT_TITLE: string;
export const DEFAULT_DESCRIPTION: string;
export const OG_IMAGE_PATH: string;
export const OG_IMAGE_ALT: string;
export const DISALLOWED_PATHS: string[];

export interface SeoPage {
  path: string;
  title: string;
  description: string;
}

export const SEO_PAGES: SeoPage[];
export function absoluteUrl(path: string): string;
export function findSeoPage(pathname: string): SeoPage | undefined;
export function renderSitemap(lastmod: string): string;
export function renderRobots(): string;
export function webApplicationJsonLd(): Record<string, unknown>;
export function faqPageJsonLd(
  entries: { question: string; answer: string }[]
): Record<string, unknown>;
