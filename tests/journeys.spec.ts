import { LINKED, content, linkLastTrack, links } from './content';
import recorded from '../src/shared/sounds.json' with { type: 'json' };
import { active, expect, focusSettled, headingFocused, still, tabTo, test } from './helpers';

test.beforeEach(({ page }) => still(page));
const first = content.projects[0];
const path = (page: { url(): string }) => new URL(page.url()).pathname;

test('Come aboard swaps the ship for the cabin and keeps the visitor on the same page', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('.backdrop img')).toHaveAttribute('src', /ship/);
  await tabTo(page, (a) => /come aboard/i.test(a.text)); await page.keyboard.press('Enter');
  await expect(page.locator('.backdrop img')).toHaveAttribute('src', /still/);
  await headingFocused(page);
  expect(path(page)).toBe('/');
  // the way back out is in the menu too
  await page.getByRole('button', { name: /^menu$/i }).filter({ visible: true }).first().click();
  await page.getByRole('button', { name: /view ship/i }).filter({ visible: true }).last().click();
  await expect(page.getByRole('button', { name: /come aboard/i })).toBeVisible();
});

test('one click opens a project from the first screen', async ({ page }) => {
  await page.goto('/');
  // a named project on the first screen, or the Projects link when it is not
  const direct = page.locator(`a[href="/projects/${first.slug}"]:visible`).first();
  if (await direct.count()) await direct.click();
  else { await page.getByRole('link', { name: /^projects$/i }).first().click(); await expect(page).toHaveURL(/\/projects$/); return; }
  await expect(page.getByRole('heading', { level: 1 })).toContainText(first.title);
});

for (const way of ['Back', 'Escape', 'Back to cabin'] as const) {
  test(`${way} leaves a view and gives focus back to what opened it`, async ({ page }) => {
    await page.goto('/');
    const opener = page.getByRole('link', { name: /^about/i }).filter({ visible: true }).first();
    const href = await opener.getAttribute('href');
    await opener.focus(); await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/about$/);
    await focusSettled(page);
    if (way === 'Back') await page.goBack();
    else if (way === 'Escape') await page.keyboard.press('Escape');
    else await page.getByRole('link', { name: /back to cabin/i }).filter({ visible: true }).first().click();
    await expect.poll(() => path(page)).toBe('/');
    await expect.poll(async () => (await active(page)).href).toBe(href);
    // no way out may add history: forward still leads to the page just left
    if (way !== 'Back') { await page.goForward(); await expect.poll(() => path(page)).toBe('/about'); }
  });
}

test('Escape from a case study opened directly goes up one level at a time', async ({ page }) => {
  await page.goto(`/projects/${first.slug}`);
  await focusSettled(page).catch(() => {});
  await page.keyboard.press('Escape');
  await expect.poll(() => path(page)).toBe('/projects');
  await page.keyboard.press('Escape');
  await expect.poll(() => path(page)).toBe('/');
});

test('whole journey with the keyboard only', async ({ page }) => {
  await linkLastTrack(page);
  await page.goto('/');
  await tabTo(page, (a) => a.href === '/projects'); await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/projects$/); await headingFocused(page);
  await tabTo(page, (a) => a.href === `/projects/${first.slug}`); await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { level: 1 })).toContainText(first.title); await headingFocused(page);
  await page.keyboard.press('Escape'); await expect(page).toHaveURL(/\/projects$/);
  await expect.poll(async () => (await active(page)).href).toBe(`/projects/${first.slug}`);
  await page.keyboard.press('Escape'); await expect.poll(() => path(page)).toBe('/'); await focusSettled(page);

  // the menu opens from anywhere and leads to the playlist
  await tabTo(page, (a) => /^menu$/i.test(a.text)); await page.keyboard.press('Enter');
  const menu = page.getByRole('dialog');
  await expect(menu).toBeVisible(); await focusSettled(page);
  expect(await menu.evaluate((d) => d.contains(document.activeElement))).toBe(true);
  await tabTo(page, (a) => a.href === '/playlist'); await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/playlist$/); await expect(menu).toBeHidden(); await headingFocused(page);

  const track = { vinylId: LINKED.album };
  let at = 0;
  await tabTo(page, (a) => /find/i.test(a.text) && !!a.href?.includes(`/albums/${track.vinylId}`) && ++at > 0);
  const scroll = () => page.evaluate(() => Math.max(0, ...[...document.querySelectorAll('main, main *')].map((e) => e.scrollTop)));
  const before = await scroll(), rowBefore = await page.evaluate(() => document.activeElement!.getBoundingClientRect().top);
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(new RegExp(`/albums/${track.vinylId}$`)); await headingFocused(page);
  const back = page.getByRole('link', { name: /back to playlist/i }).or(page.getByRole('button', { name: /back to playlist/i })).filter({ visible: true }).first();
  await expect(back).toBeVisible();
  await tabTo(page, (a) => /back to playlist/i.test(a.text)); await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/playlist$/);
  await expect.poll(async () => (await active(page)).href).toBe(`/albums/${track.vinylId}`);
  await expect.poll(scroll).toBe(before);
  expect(Math.abs(await page.evaluate(() => document.activeElement!.getBoundingClientRect().top) - rowBefore)).toBeLessThan(2);

  await page.keyboard.press('Escape'); await expect.poll(() => path(page)).toBe('/'); await focusSettled(page);
  await tabTo(page, (a) => a.href === '/contact'); await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/contact$/); await headingFocused(page);
});

test('the menu holds focus, closes with Escape and returns focus', async ({ page }) => {
  await page.goto('/projects');
  const button = page.getByRole('button', { name: /^menu$/i }).filter({ visible: true }).first();
  await button.focus(); await page.keyboard.press('Enter');
  const menu = page.getByRole('dialog');
  await expect(menu).toBeVisible();
  for (let i = 0; i < 40; i++) {
    await page.keyboard.press('Tab');
    expect(await menu.evaluate((d) => d.contains(document.activeElement) || document.activeElement === document.body), 'focus left the open menu').toBe(true);
  }
  await page.keyboard.press('Escape');
  await expect(menu).toBeHidden();
  await expect(page, 'Escape closes only the menu').toHaveURL(/\/projects$/);
  await expect(button).toBeFocused();
});

test('the résumé downloads as a PDF', async ({ page }) => {
  await page.goto('/resume');
  const link = page.locator('a[download]');
  await expect(link).toBeVisible();
  const file = await page.request.get((await link.getAttribute('href'))!);
  expect(file.ok() && (await file.body()).subarray(0, 5).toString()).toBe('%PDF-');
});

test('résumé offers no download without a file', async ({ page }) => {
  await page.route('**/*.pdf', (r) => r.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html>' }));
  await page.goto('/resume');
  await expect(page.locator('h1:visible')).toHaveCount(1);
  expect(await page.locator('a[download],a[href$=".pdf"]').count()).toBe(0);
});

test('contact copies the address, and says so when the browser refuses', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/contact');
  await page.getByRole('button', { name: /copy/i }).first().click();
  await expect(page.getByRole('status').filter({ hasText: /copied/i })).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(content.email);
  await expect(page.locator('form')).toHaveCount(0); // no delivery endpoint is configured, so no form may pretend
  await page.reload();
  await page.evaluate(() => { navigator.clipboard.writeText = () => Promise.reject(new Error('blocked')); document.execCommand = () => false; });
  await page.getByRole('button', { name: /copy/i }).first().click();
  await expect(page.getByRole('status').filter({ hasText: /blocked|select/i })).toBeVisible();
});

test('every contact detail has its own copy button, and only a press makes a sound', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.addInitScript(() => {
    const w = window as unknown as { __made: number; __peak: () => number }; w.__made = 0;
    const O = AudioContext; let peak = 0;
    window.AudioContext = new Proxy(O, { construct(t, a) { w.__made++; return Reflect.construct(t, a) as object; } });
    const connect = AudioNode.prototype.connect as (this: AudioNode, ...a: unknown[]) => unknown;
    AudioNode.prototype.connect = function (this: AudioNode, ...a: unknown[]) {
      if (a[0] instanceof AudioDestinationNode) { 
        // a click is over in a tenth of a second: each look covers the last two thirds of one, so a busy page misses nothing
        const t = this.context.createAnalyser(), d = new Float32Array(32768); t.fftSize = 32768; connect.call(this, t);
        setInterval(() => { t.getFloatTimeDomainData(d); for (const v of d) peak = Math.max(peak, Math.abs(v)); }, 60);
      }
      return connect.apply(this, a);
    } as typeof AudioNode.prototype.connect;
    w.__peak = () => peak;
  });
  await page.goto('/contact');
  const made = () => page.evaluate(() => (window as unknown as { __made: number }).__made);
  expect(await made(), 'silent until something is pressed').toBe(0);
  const wanted: [string, string][] = [['Copy email', content.email!], ...links.map((l): [string, string] => [`Copy ${l.label} link`, l.url])];
  for (const [name, text] of wanted) {
    await page.evaluate(() => navigator.clipboard.writeText(''));
    await page.getByRole('button', { name, exact: true }).click();
    await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe(text);
    await expect(page.getByRole('status').filter({ hasText: /^copied$/i }), 'only the pressed one says so').toHaveCount(1);
  }
  // until the recordings are made the site is silent, and then it must not open an audio device either
  if (!recorded.sounds.key.files.length) { expect(await made(), 'no recordings, no sound').toBe(0); return; }
  expect(await made(), 'one sound source for all of them').toBe(1);
  const loudest = () => page.evaluate(() => (window as unknown as { __peak: () => number }).__peak());
  await expect.poll(loudest, { message: 'audible' }).toBeGreaterThan(0.08);
  await page.waitForTimeout(400);
  expect(await loudest(), 'not distorted').toBeLessThan(0.95);
});

test('nothing on the site is still a sample', async ({ page }) => {
  for (const p of ['/', `/projects/${first.slug}`, '/log', '/about', '/albums/stick-season', '/manga/vagabond', '/playlist', '/contact']) {
    await page.goto(p); await expect(page.locator('h1').first()).toBeAttached(); await expect(page.getByText(/^sample/i), p).toHaveCount(0);
    expect(await page.locator('a[href*="example.com"]').count(), p).toBe(0);
  }
});
