// Pure pieces of the prerender (scripts/prerender.mjs): turning the clean app
// shell (dist/app.html) into the static HTML of a public page. No file system,
// no browser, so scripts/prerender.test.mjs can test it.
import {
  absoluteUrl,
  OG_IMAGE_ALT,
  OG_IMAGE_PATH,
  SITE_LOCALE,
  SITE_NAME,
  SITE_URL,
} from '../src/lib/seo/site.mjs';

const escapeHtml = (text) =>
  text
    .replaceAll('&', '&amp;')
    .replaceAll('"', '&quot;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');

/** JSON inside a <script>: `<` is escaped so no text can close the tag. */
export function jsonLdScript(data) {
  const json = JSON.stringify(data).replaceAll('<', '\\u003c');
  return `<script type="application/ld+json">${json}</script>`;
}

/**
 * Inline in the head of the prerendered home, before first paint: whoever has
 * groups or saved snapshots must not see the welcome screen while the app
 * loads. Marks <html> and hides the prerendered content; src/app/prerendered.ts
 * then discards it. The key is STORAGE_KEY (src/data/local-storage-store.ts).
 */
export const RETURNING_USER_HEAD = `<script>
      // Keep the key in sync with STORAGE_KEY (src/data/local-storage-store.ts).
      try {
        var saved = JSON.parse(localStorage.getItem('divizy'));
        if (saved && ((saved.groups || []).length || (saved.snapshots || []).length)) {
          document.documentElement.setAttribute('data-returning', '');
        }
      } catch (error) {}
    </script>
    <style>
      html[data-returning] #root > * {
        display: none;
      }
    </style>`;

/** The SEO tags of a public page: canonical, Open Graph, Twitter card, JSON-LD. */
export function renderSeoTags(page, jsonLd) {
  const url = absoluteUrl(page.path);
  const image = `${SITE_URL}${OG_IMAGE_PATH}`;
  const meta = (attribute, name, content) =>
    `<meta ${attribute}="${name}" content="${escapeHtml(content)}" />`;
  return [
    `<link rel="canonical" href="${url}" />`,
    meta('property', 'og:type', 'website'),
    meta('property', 'og:site_name', SITE_NAME),
    meta('property', 'og:locale', SITE_LOCALE),
    meta('property', 'og:title', page.title),
    meta('property', 'og:description', page.description),
    meta('property', 'og:url', url),
    meta('property', 'og:image', image),
    meta('property', 'og:image:width', '1200'),
    meta('property', 'og:image:height', '630'),
    meta('property', 'og:image:alt', OG_IMAGE_ALT),
    meta('name', 'twitter:card', 'summary_large_image'),
    meta('name', 'twitter:title', page.title),
    meta('name', 'twitter:description', page.description),
    meta('name', 'twitter:image', image),
    meta('name', 'twitter:image:alt', OG_IMAGE_ALT),
    jsonLdScript(jsonLd),
  ];
}

function replaceOnce(html, pattern, replacement, what) {
  if (!pattern.test(html)) {
    throw new Error(`El shell no tiene ${what}: ¿cambió index.html?`);
  }
  return html.replace(pattern, () => replacement);
}

/**
 * The static HTML of a public page from the clean shell: its own title and
 * description, the SEO tags, no `noindex`, and the rendered app inside #root.
 */
export function buildPageHtml(
  shell,
  { page, jsonLd, rootHtml, guardReturningUsers = false }
) {
  let html = shell;
  html = replaceOnce(
    html,
    /<title>[^<]*<\/title>/,
    `<title>${escapeHtml(page.title)}</title>`,
    '<title>'
  );
  html = replaceOnce(
    html,
    /<meta\s+name="description"\s+content="[^"]*"\s*\/>/,
    [
      `<meta name="description" content="${escapeHtml(page.description)}" />`,
      ...renderSeoTags(page, jsonLd),
      ...(guardReturningUsers ? [RETURNING_USER_HEAD] : []),
    ].join('\n    '),
    'la meta description'
  );
  // The shell is noindex (every route that is not a public page); these are not.
  html = replaceOnce(
    html,
    /\s*<meta\s+name="robots"\s+content="noindex"\s*\/>/,
    '',
    'la meta robots noindex'
  );
  return replaceOnce(
    html,
    /<div id="root"><\/div>/,
    `<div id="root">${rootHtml}</div>`,
    '<div id="root"></div>'
  );
}

const BLOCKS = new Set([
  'P',
  'LI',
  'UL',
  'OL',
  'DIV',
  'BR',
  'H1',
  'H2',
  'H3',
  'H4',
]);

/** Visible text of an element as plain text: one line per block, no screen-reader-only text. */
export function plainText(element) {
  let text = '';
  const walk = (node) => {
    if (node.nodeType === 3) {
      text += node.textContent;
      return;
    }
    if (node.nodeType !== 1) return;
    const hidden =
      node.classList?.contains('sr-only') ||
      node.getAttribute('aria-hidden') === 'true';
    if (hidden) return;
    const block = BLOCKS.has(node.tagName);
    if (block) text += '\n';
    for (const child of node.childNodes) walk(child);
    if (block) text += '\n';
  };
  walk(element);
  return text
    .split('\n')
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .filter(Boolean)
    .join('\n')
    .replace(/\s+([.,;:])/g, '$1');
}

/** `{ id, question, answer }` of every question of the rendered FAQ page. */
export function extractFaqEntries(root) {
  return [...root.querySelectorAll('main details')].map((item) => {
    const summary = item.querySelector('summary');
    const answer = summary?.nextElementSibling;
    if (!summary || !answer) {
      throw new Error(
        `La pregunta #${item.id} no tiene la estructura esperada.`
      );
    }
    return {
      id: item.id,
      question: plainText(summary),
      answer: plainText(answer),
    };
  });
}
