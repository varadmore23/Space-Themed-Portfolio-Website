import type { Page } from '@playwright/test';
import { content, exactly } from './content';
import { SIZES, expect, still, test } from './helpers';

const routes: { path: string; has: RegExp }[] = [
  { path: '/', has: new RegExp(content.name) },
  { path: '/projects', has: /projects/i },
  ...content.projects.map((p) => ({ path: `/projects/${p.slug}`, has: exactly(p.title) })),
  { path: '/log', has: /experience|education|log/i },
  { path: '/log/education', has: /experience|education|log/i }, { path: '/log/roles', has: /experience|roles|log/i },
  { path: '/log/certifications', has: /experience|certifications|log/i },
  { path: '/about', has: /about|varad/i }, { path: '/resume', has: /résumé|varad/i },
  { path: '/albums', has: /albums/i }, ...content.albums.map((a) => ({ path: `/albums/${a.id}`, has: exactly(a.title) })),
  { path: '/manga', has: /manga/i }, ...content.manga.map((m) => ({ path: `/manga/${m.id}`, has: exactly(m.title) })),
  { path: '/playlist', has: new RegExp(`playlist|${content.playlist.title}`, 'i') },
  { path: '/contact', has: /contact/i }, { path: '/tray', has: /on the desk/i }, { path: '/guide', has: /guide|cabin/i }, { path: '/nowhere', has: /./ },
];

/** Counts every attempt to make a sound, before any page script runs. */
const listen = (page: Page) => page.addInitScript(() => {
  const w = window as unknown as Record<string, unknown>; w.__audio = 0;
  for (const k of ['AudioContext', 'webkitAudioContext', 'Audio']) {
    const O = w[k] as new (...a: unknown[]) => object; if (O) w[k] = new Proxy(O, { construct(t, a) { (w.__audio as number)++; return Reflect.construct(t, a); } });
  }
});
const known = new Set(routes.map((r) => r.path));
const PLAYBACK = /\b(play|pause|stop|resume playback|now playing|listen now|shuffle|skip track|next track|previous track|volume (up|down))\b/i;

test('the mobile title clears the corner controls outside and inside the ship', async ({ page }) => {
  await still(page);
  for (const path of ['/', '/?inside']) {
    await page.goto(path);
    await page.locator('.hero h1').waitFor();
    await page.evaluate(() => document.fonts.ready);
    for (const [width, height] of [[320, 568], [375, 667], [390, 844], [430, 932], [500, 320], [844, 390], [820, 1180]]) {
      await page.setViewportSize({ width, height });
      const clear = await page.evaluate(() => {
        const title = document.querySelector('.hero h1')!.getBoundingClientRect();
        const controls = document.querySelector('.corner')!.getBoundingClientRect();
        return title.top >= controls.bottom || title.right <= controls.left;
      });
      expect(clear, `${path} at ${width} × ${height}`).toBe(true);
    }
  }
});

for (const size of SIZES) {
  test.describe(size.name, () => {
    test.use({ viewport: { width: size.width, height: size.height } });
    test.beforeEach(async ({ page }) => { await still(page); await listen(page); });

    // every address at desktop size; on smaller screens one of each kind of album and volume page, the longest title
    const seen = size.name === 'desktop' ? routes : routes.filter((r) => !/^\/(albums|manga)\/./.test(r.path) || /stick-season|one-piece/.test(r.path));
    for (const r of seen) {
      test(`${r.path} loads directly, fits, and is silent`, async ({ page, request }) => {
        await page.goto(r.path);
        const h1 = page.locator('h1:visible');
        await expect(h1).toHaveCount(1);
        await expect(h1).toHaveText(r.has);
        if (r.path === '/') await expect(page).toHaveTitle(`${content.name} Portfolio`);
        else await expect(page).not.toHaveTitle('Portfolio');
        if (r.path !== '/' && r.path !== '/nowhere') {
          // the title has to tell two tabs apart
          const words = (await h1.innerText()).toLowerCase().match(/[\p{L}]{3,}/gu) ?? [];
          const title = (await page.title()).toLowerCase();
          expect(words.some((w) => title.includes(w)), `title "${title}" names the page`).toBe(true);
        }
        const layout = await page.evaluate(() => {
          const W = innerWidth, H = innerHeight, bad: string[] = [];
          const shown = (e: Element) => (e as HTMLElement).checkVisibility({ opacityProperty: true, visibilityProperty: true });
          const name = (e: Element) => `${e.tagName.toLowerCase()} "${(e.getAttribute('aria-label') || e.textContent || '').trim().slice(0, 30)}"`;
          if (document.documentElement.scrollWidth > W) bad.push(`page is ${document.documentElement.scrollWidth}px wide in ${W}px`);
          for (const p of document.querySelectorAll('[data-panel]')) if (p.scrollWidth > p.clientWidth + 1) bad.push(`panel scrolls sideways: ${p.scrollWidth} in ${p.clientWidth}`);
          const box = (e: Element) => e.getBoundingClientRect();
          const controls = [...document.querySelectorAll('a[href],button')].filter((e) => shown(e) && !e.closest('.hotspots') && !e.classList.contains('sr-only') && box(e).width > 2);
          // controls outside the scrolling panel are pinned, so they must be wholly on screen
          for (const e of controls.filter((c) => !c.closest('[data-panel]') && !/skip/i.test(c.textContent ?? ''))) {
            const b = box(e);
            if (b.left < -1 || b.right > W + 1 || b.top < -1 || b.bottom > H + 1) bad.push(`off screen: ${name(e)}`);
            // nothing else may sit on top of its centre
            const top = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2);
            if (top && !e.contains(top) && !top.contains(e)) bad.push(`covered: ${name(e)} by ${name(top)}`);
          }
          for (let i = 0; i < controls.length; i++) for (let j = i + 1; j < controls.length; j++) {
            const a = controls[i], b = controls[j];
            if (a.contains(b) || b.contains(a) || !!a.closest('[data-panel]') !== !!b.closest('[data-panel]')) continue;
            const p = box(a), q = box(b);
            const w = Math.min(p.right, q.right) - Math.max(p.left, q.left), h = Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top);
            if (w > 3 && h > 3) bad.push(`overlap ${Math.round(w)}x${Math.round(h)}: ${name(a)} and ${name(b)}`);
          }
          // text cut off by its own box
          for (const e of document.querySelectorAll('h1,h2,h3,a,button,li,p,dt,dd')) {
            if (!shown(e) || e.matches('.sr-only,.skip')) continue; // the skip link shows itself on focus
            const s = getComputedStyle(e);
            if (s.overflowX === 'hidden' && e.scrollWidth > e.clientWidth + 1) bad.push(`text cut: ${name(e)}`);
          }
          return bad;
        });
        expect(layout).toEqual([]);
        // end of the content must be reachable
        const last = await page.evaluate(() => {
          const p = document.querySelector('[data-panel]'); if (!p) return true;
          p.scrollTop = p.scrollHeight;
          const all = [...p.querySelectorAll('a[href],button,p,li')].filter((e) => (e as HTMLElement).checkVisibility() && !e.classList.contains('sr-only'));
          const b = all.at(-1)?.getBoundingClientRect(); if (!b) return true;
          const bars = [...document.querySelectorAll('nav')].filter((n) => !p.contains(n) && getComputedStyle(n).position === 'fixed' && n.getBoundingClientRect().top > innerHeight / 2);
          return b.bottom <= Math.min(innerHeight, ...bars.map((n) => n.getBoundingClientRect().top)) + 1;
        });
        expect(last, 'last line of the panel is on screen').toBe(true);

        // silent: no media, no embeds, no playback words in controls
        expect(await page.locator('audio,video,iframe,embed,object').count()).toBe(0);
        const names = await page.locator('a[href],button,[role=button],[role=slider]').evaluateAll((l) => l.map((e) => `${e.getAttribute('aria-label') ?? ''} ${e.textContent}`));
        expect(names.filter((n) => PLAYBACK.test(n))).toEqual([]);
        expect(await page.locator('body').innerText()).not.toMatch(/now playing/i);
        expect(await page.evaluate(() => (window as unknown as { __audio: number }).__audio)).toBe(0);
        if (size.name !== 'desktop') return;

        // links lead to pages that exist, images are images
        const links = await page.locator('a[href^="/"]').evaluateAll((l) => l.map((a) => a.getAttribute('href')!.replace(/[?#].*/, '')));
        expect(links.filter((l) => !known.has(l) && !l.endsWith('.pdf'))).toEqual([]);
        await expect(page.locator('.picture-missing')).toHaveCount(0);
        for (const src of new Set(await page.locator('img[src^="/"]').evaluateAll((l) => l.map((i) => i.getAttribute('src')!)))) {
          const res = await request.get(src);
          expect(res.ok() && /^image\//.test(res.headers()['content-type'] ?? ''), src).toBe(true);
        }
      });
    }

    test('the first screen offers every way in', async ({ page }) => {
      await page.goto('/');
      await expect(page.getByRole('heading', { level: 1 })).toContainText(content.name);
      await expect(page.getByText(content.role).first()).toBeVisible();
      for (const n of [/^projects$/i, /^résumé/i, /^contact$/i]) await expect(page.getByRole('link', { name: n }).filter({ visible: true }).first()).toBeInViewport();
      await expect(page.getByRole('button', { name: /^menu$/i }).filter({ visible: true }).first()).toBeInViewport();
    });

    if (size.name !== 'desktop') test('touch targets are at least 44 px', async ({ page }) => {
      const small: string[] = [];
      for (const path of ['/', '/projects', '/playlist', '/albums/stick-season', '/contact']) {
        await page.goto(path); await expect(page.locator('h1:visible')).toHaveCount(1);
        small.push(...await page.evaluate((at) => [...document.querySelectorAll('a[href],button')]
          .filter((e) => (e as HTMLElement).checkVisibility({ opacityProperty: true }) && !e.closest('p'))
          .map((e) => ({ e, b: e.getBoundingClientRect() })).filter(({ b }) => b.width > 2 && Math.min(b.width, b.height) < 43.5)
          .map(({ e, b }) => `${at} ${(e.getAttribute('aria-label') || e.textContent)?.trim().slice(0, 30)} ${Math.round(b.width)}x${Math.round(b.height)}`), path));
      }
      expect(small).toEqual([]);
    });
  });
}
