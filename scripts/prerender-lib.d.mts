import type { SeoPage } from '../src/lib/seo/site.mjs';

export const RETURNING_USER_HEAD: string;
export function jsonLdScript(data: unknown): string;
export function renderSeoTags(page: SeoPage, jsonLd: unknown): string[];
export function buildPageHtml(
  shell: string,
  options: {
    page: SeoPage;
    jsonLd: unknown;
    rootHtml: string;
    guardReturningUsers?: boolean;
  }
): string;
export function plainText(element: Element): string;
export function extractFaqEntries(
  root: ParentNode
): { id: string; question: string; answer: string }[];
