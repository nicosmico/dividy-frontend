import type { Page } from '@playwright/test';

/**
 * Fires a synthetic `beforeinstallprompt` (an Event with `prompt()` and
 * `userChoice`) and counts the calls to `prompt()` in `window.__prompted`.
 */
export async function emitInstallPrompt(page: Page) {
  await page.evaluate(() => {
    const w = window as unknown as { __prompted?: number };
    w.__prompted = 0;
    const event = new Event('beforeinstallprompt', { cancelable: true });
    Object.assign(event, {
      prompt: () => {
        w.__prompted = (w.__prompted ?? 0) + 1;
        return Promise.resolve();
      },
      userChoice: Promise.resolve({ outcome: 'accepted' }),
    });
    window.dispatchEvent(event);
  });
}

export function promptedCount(page: Page): Promise<number> {
  return page.evaluate(
    () => (window as unknown as { __prompted?: number }).__prompted ?? 0
  );
}

/** Reloads as a new browser session (the visit counter goes up by one). */
export async function reloadAsNewSession(page: Page) {
  await page.evaluate(() => window.sessionStorage.clear());
  await page.reload();
}
