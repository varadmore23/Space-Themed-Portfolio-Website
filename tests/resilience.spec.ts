import { content } from './content';
import { expect, still, test } from './helpers';

const pages = ['/', '/projects', `/projects/${content.projects[0].slug}`, '/log', '/about', '/resume', '/albums/stick-season', '/manga/vagabond', '/playlist', '/contact', '/tray', '/guide'];

test.describe('reduced motion', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } });
  test('nothing animates on any page', async ({ page }) => {
    await still(page);
    for (const p of pages) {
      await page.goto(p); await expect(page.locator('h1:visible')).toHaveCount(1);
      const moving = await page.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running' && Number(a.effect?.getComputedTiming().duration) > 20).map((a) => (a as CSSAnimation).animationName ?? 'transition'));
      expect(moving, p).toEqual([]);
    }
  });
});

test.describe('without WebGL', () => {
  // The browser reports the failure itself on some systems.
  test.use({ allowErrors: /webgl/i });
  test('every page reads completely and the still picture stands in', async ({ page }) => {
    await page.addInitScript(() => {
      const get = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, k: string, ...a: unknown[]) { return /webgl/.test(k) ? null : (get as (...x: unknown[]) => unknown).call(this, k, ...a); } as typeof get;
    });
    for (const p of pages) {
      await page.goto(p);
      await expect(page.locator('h1:visible'), p).toHaveCount(1);
      expect((await page.locator('body').innerText()).length, p).toBeGreaterThan(80);
    }
    await page.goto('/');
    const pictures = await page.evaluate(async () => {
      await new Promise((r) => setTimeout(r, 400));
      return [...document.images].filter((i) => i.checkVisibility() && i.naturalWidth > 600).length
        + [...document.querySelectorAll('*')].filter((e) => /url\(.*still/.test(getComputedStyle(e).backgroundImage)).length;
    });
    expect(pictures, 'a still picture of the cabin').toBeGreaterThan(0);
    await page.goto(`/albums/${content.albums[0].id}`);
    for (const t of content.albums[0].tracks!) await expect(page.locator('main')).toContainText(t);
  });
});
