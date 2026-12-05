import { useEffect } from 'react';
import { useLocation } from 'react-router';

import {
  absoluteUrl,
  DEFAULT_DESCRIPTION,
  DEFAULT_TITLE,
  findSeoPage,
} from '@/lib/seo/site.mjs';

function headElement<K extends 'meta' | 'link'>(
  tag: K,
  attribute: string,
  value: string
): HTMLElementTagNameMap[K] {
  const selector = `${tag}[${attribute}="${value}"]`;
  let element = document.head.querySelector<HTMLElementTagNameMap[K]>(selector);
  if (!element) {
    element = document.createElement(tag);
    element.setAttribute(attribute, value);
    document.head.append(element);
  }
  return element;
}

/**
 * Title, description, canonical and robots of the current route. The public
 * pages (`SEO_PAGES`) carry their own; every other route (groups, shared
 * links, 404) gets the generic title and is `noindex`. The static HTML of the
 * public pages already has the same values (scripts/prerender.mjs): this keeps
 * them right while navigating inside the app.
 */
export function usePageMeta() {
  const { pathname } = useLocation();
  useEffect(() => {
    const page = findSeoPage(pathname);
    document.title = page?.title ?? DEFAULT_TITLE;
    headElement('meta', 'name', 'description').content =
      page?.description ?? DEFAULT_DESCRIPTION;
    if (page) {
      headElement('link', 'rel', 'canonical').href = absoluteUrl(page.path);
      document.head.querySelector('meta[name="robots"]')?.remove();
    } else {
      document.head.querySelector('link[rel="canonical"]')?.remove();
      headElement('meta', 'name', 'robots').content = 'noindex';
    }
  }, [pathname]);
}
