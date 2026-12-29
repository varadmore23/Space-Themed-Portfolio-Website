import { test as base, expect, type Page } from '@playwright/test';

export { expect };
export const SIZES = [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'tablet', width: 820, height: 1180 },
  { name: 'phone', width: 390, height: 844 },
] as const;

export interface Watch { external: string[]; errors: string[] }

/** Every page in the suite blocks and records requests that leave the site, and collects console errors. */
export const test = base.extend<{ watch: Watch; allowErrors: RegExp | null }>({
  allowErrors: [null, { option: true }],
  watch: [async ({ context, baseURL, allowErrors }, use) => {
    const watch: Watch = { external: [], errors: [] };
    const origin = new URL(baseURL!).origin;
    await context.route((u) => /^(https?|wss?):$/.test(u.protocol) && u.origin !== origin, (r) => { watch.external.push(r.request().url()); return r.abort(); });
    context.on('console', (m) => { if (m.type() === 'error') watch.errors.push(`${m.text()} ${m.location().url}`); });
    context.on('weberror', (e) => watch.errors.push(String(e.error())));
    await use(watch);
    expect(watch.external, 'requests that left the site').toEqual([]);
    expect(watch.errors.filter((e) => !allowErrors?.test(e)), 'console errors').toEqual([]);
  }, { auto: true }],
});

/** HTML only: the visitor's own "still view" preference, which survives reloads. */
export const still = (page: Page) => page.addInitScript(() => sessionStorage.setItem('view', 'still'));

export interface Active { tag: string; text: string; href: string | null; id: string; heading: boolean; visible: boolean; outlined: boolean; inView: boolean }
export const active = (page: Page): Promise<Active> => page.evaluate(() => {
  const e = document.activeElement as HTMLElement;
  const r = e.getBoundingClientRect();
  // the ring may be drawn on a child, as the hotspots do
  const ring = [e, ...e.querySelectorAll('*')].some((n) => { const s = getComputedStyle(n); return s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) > 0; });
  return {
    tag: e.tagName, text: (e.getAttribute('aria-label') || e.innerText || '').trim().slice(0, 80), href: e.getAttribute('href'), id: e.id,
    heading: e.hasAttribute('data-view-heading'), visible: r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden', outlined: ring,
    inView: r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth,
  };
});

/** Presses Tab until `match` has focus. Fails if focus is ever invisible, off screen or lost to the body. */
export async function tabTo(page: Page, match: (a: Active) => boolean, max = 60): Promise<Active> {
  const seen: string[] = [];
  for (let i = 0; i < max; i++) {
    await page.keyboard.press('Tab');
    const a = await active(page);
    seen.push(`${a.tag}:${a.text}`);
    if (a.tag === 'BODY' || a.tag === 'HTML') continue; // browser chrome comes between the last and the first control
    expect(a.visible && a.outlined && a.inView, `focus must be visible on ${a.tag} "${a.text}" ${JSON.stringify(a)}`).toBe(true);
    if (match(a)) return a;
  }
  throw new Error(`not reachable with Tab. Order was:\n${seen.join('\n')}`);
}

/** The app moves focus after rendering; the body must not hold it once that has settled. */
export const focusSettled = (page: Page) => expect.poll(async () => (await active(page)).tag).not.toBe('BODY');
/** A newly opened view puts focus on its heading. */
export const headingFocused = (page: Page) => expect.poll(async () => (await active(page)).heading).toBe(true);
