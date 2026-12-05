const LOADING = '[aria-busy="true"], [role="status"][aria-label="Cargando"]';
const GIVE_UP_MS = 5000;

/**
 * Pages built by scripts/prerender.mjs arrive with the screen already inside
 * #root. `createRoot` would replace it with a skeleton while the screen's
 * chunk loads (a visible jump), so that content is moved into a cover that
 * stays on top and is removed, in the same frame, once the app shows real
 * content. Call it before the first render.
 */
export function holdPrerenderedPage(root: HTMLElement): void {
  if (root.childElementCount === 0) return;
  // Someone with saved groups would see the welcome screen: do not show it
  // (the prerendered home sets this before first paint; ADR 0015).
  if (document.documentElement.hasAttribute('data-returning')) {
    root.replaceChildren();
    // Its CSS rule hides #root's children: it is only for the prerendered ones.
    document.documentElement.removeAttribute('data-returning');
    return;
  }

  const cover = document.createElement('div');
  cover.dataset.prerendered = '';
  cover.setAttribute('aria-hidden', 'true');
  cover.inert = true;
  cover.style.cssText =
    'position:absolute;top:0;left:0;right:0;z-index:50;min-height:100svh;background:var(--background)';
  cover.append(...root.childNodes);
  document.body.append(cover);

  const release = () => {
    observer.disconnect();
    clearTimeout(giveUp);
    cover.remove();
  };
  const observer = new MutationObserver(() => {
    if (root.querySelector('main') && !root.querySelector(LOADING)) release();
  });
  observer.observe(root, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: ['aria-busy'],
  });
  const giveUp = setTimeout(release, GIVE_UP_MS);
}
