import type { Page } from '@playwright/test';
import { content, links } from './content';
import { active, expect, test } from './helpers';

/* The opening shot, the flight aboard, and the moving parts added with it. Runs on the GPU, one worker. */
interface Live { stats: { frames: number[] }; stage: import('../src/shared/contract').Stage; opening: import('../src/opening').Opening }
const open = async (page: Page, path = '/') => {
  await page.goto(path);
  await page.waitForFunction(() => { const c = (window as unknown as { __cabin?: Live }).__cabin; return !!c && c.stats.frames.length > 10; }, null, { timeout: 30_000 });
};
const outside = (page: Page) => page.evaluate(() => (window as unknown as { __cabin: Live }).__cabin.opening.outside);
const node = (page: Page, name: string) => page.evaluate((n) => {
  const o = (window as unknown as { __cabin: Live }).__cabin.stage.scene.getObjectByName(n)!; o.updateWorldMatrix(true, false);
  const e = o.matrixWorld.elements; return { p: [e[12], e[13], e[14]], r: [o.rotation.x, o.rotation.y, o.rotation.z] };
}, name);

test('the front page opens outside the ship and flies in on request', async ({ page }) => {
  await open(page);
  expect(await outside(page)).toBe(true);
  expect(await page.locator('.hotspots:visible').count(), 'no cabin markers in space').toBe(0);
  const seen = await page.evaluate(() => { const c = (window as unknown as { __cabin: Live }).__cabin.opening; let n = 0; c.scene.traverse((o) => { if (/^(hull|ring)_|ship_name|exterior/.test(o.name)) n++; }); return n; });
  expect(seen, 'hull, ring, name plate and sky').toBeGreaterThan(8);
  await page.getByRole('button', { name: 'Come aboard' }).click();
  await expect.poll(() => outside(page), { timeout: 8000 }).toBe(false);
  await expect.poll(() => page.locator('.warp-flash').evaluate((e) => getComputedStyle(e).visibility)).toBe('hidden');
  await expect.poll(async () => (await active(page)).heading).toBe(true);
  await expect(page.locator('.hero a, .hero button'), 'nothing laid over the cabin').toHaveCount(0);
  // and back out to the opening shot
  await page.getByRole('button', { name: 'View ship' }).click();
  await expect.poll(() => outside(page)).toBe(true);
  await expect(page.getByRole('button', { name: 'Come aboard' })).toBeVisible();
});

test('a key ends the flight at once', async ({ page }) => {
  await open(page);
  await page.getByRole('button', { name: 'Come aboard' }).click();
  await page.waitForTimeout(1000);
  expect(await outside(page)).toBe(true);
  await page.keyboard.press('Space');
  await expect.poll(() => outside(page), { timeout: 700 }).toBe(false);
});

test('a link in the menu of the opening goes straight to its page', async ({ page }) => {
  await open(page);
  await page.getByRole('button', { name: 'Menu', exact: true }).click();
  await page.getByRole('dialog').getByRole('link', { name: 'Projects', exact: true }).click();
  await expect(page).toHaveURL(/\/projects$/);
  await expect.poll(() => outside(page)).toBe(false);
  await page.keyboard.press('Escape');
  await expect.poll(() => new URL(page.url()).pathname).toBe('/');
  expect(await outside(page), 'coming home means the cabin, not space').toBe(false);
});

for (const [w, h] of [[1920, 950], [1536, 730], [1280, 640], [1100, 700], [390, 844]]) test(`a chosen book and album stay clear of all text at ${w}x${h}`, async ({ page }) => {
  await page.setViewportSize({ width: w, height: h });
  const m = content.manga, a = content.albums;
  for (const [path, name] of [[`/manga/${m[0].id}`, `book_${m[0].id}`], [`/manga/${m[m.length - 1].id}`, `book_${m[m.length - 1].id}`], [`/albums/${a[0].id}`, `sleeve_${a[0].id}`]]) {
    await open(page, path); await page.waitForTimeout(1800);
    const r = await page.evaluate((n) => {
      const { stage } = (window as unknown as { __cabin: Live }).__cabin, b = { x0: 1e9, x1: -1e9, y0: 1e9, y1: -1e9 };
      stage.scene.getObjectByName(n)!.traverse((o) => {
        const g = (o as import('three').Mesh).geometry; if (!g || !o.visible) return;
        g.computeBoundingBox(); o.updateWorldMatrix(true, false);
        for (let i = 0; i < 8; i++) {
          const q = g.boundingBox!, v = q.min.clone().set(i & 1 ? q.max.x : q.min.x, i & 2 ? q.max.y : q.min.y, i & 4 ? q.max.z : q.min.z).applyMatrix4(o.matrixWorld).project(stage.camera);
          const x = (v.x * 0.5 + 0.5) * innerWidth, y = (0.5 - v.y * 0.5) * innerHeight; b.x0 = Math.min(b.x0, x); b.x1 = Math.max(b.x1, x); b.y0 = Math.min(b.y0, y); b.y1 = Math.max(b.y1, y);
        }
      });
      const words = [...document.querySelectorAll('header a, header button')].filter((e) => !e.matches('.skip') && (e as HTMLElement).offsetParent).map((e) => { const s = document.createRange(); s.selectNodeContents(e); return s.getBoundingClientRect().bottom; });
      const panel = document.querySelector('.panel-in')!.getBoundingClientRect();
      return { ...b, text: Math.max(...words), panelX: panel.left, panelY: panel.top, side: panel.left > innerWidth * 0.05 };
    }, name);
    expect(r.y0, `${path} below the menu`).toBeGreaterThan(r.text);
    expect(r.x0, `${path} inside the left edge`).toBeGreaterThan(0);
    if (r.side) { expect(r.x1, `${path} left of the panel`).toBeLessThan(r.panelX); expect(r.y1, path).toBeLessThan(h); }
    else expect(r.y1, `${path} above the panel`).toBeLessThan(r.panelY + 12);
    expect(r.y1 - r.y0, `${path} still large`).toBeGreaterThan(h * 0.13);
  }
});

test('a volume comes out and tips forward under the pointer, and goes back', async ({ page }) => {
  await open(page, '/manga');
  await page.waitForTimeout(400);
  const book = `book_${content.manga[1].id}`, a = await node(page, book);
  const at = await page.evaluate((n) => {
    const { stage } = (window as unknown as { __cabin: Live }).__cabin, o = stage.scene.getObjectByName(n)!, v = o.getWorldPosition(o.position.clone());
    v.y += 0.09; v.project(stage.camera); return [(v.x * 0.5 + 0.5) * innerWidth, (0.5 - v.y * 0.5) * innerHeight];
  }, book);
  await page.mouse.move(at[0], at[1] + 3); await page.mouse.move(at[0], at[1]);
  await expect.poll(async () => (await node(page, book)).r[0]).toBeGreaterThan(0.3);
  await page.waitForTimeout(700);
  const b = await node(page, book);
  expect(b.r[0], 'head towards the visitor, and it stays out under a still pointer').toBeGreaterThan(0.3);
  expect(b.p[2] - a.p[2], 'comes out').toBeGreaterThan(0.04);
  expect(Math.abs(b.r[1]) + Math.abs(b.r[2]) + Math.abs(b.p[0] - a.p[0]), 'straight up and down, between its neighbours').toBeLessThan(0.001);
  await page.mouse.move(at[0], 860);
  await expect.poll(async () => { const n = await node(page, book); return Math.abs(n.p[2] - a.p[2]) + Math.abs(n.r[0]); }).toBeLessThan(0.002);
  await page.getByRole('link', { name: new RegExp(content.manga[1].title) }).first().focus();
  await expect.poll(async () => (await node(page, book)).r[0], { message: 'keyboard focus does the same' }).toBeGreaterThan(0.3);
});

test('a chosen volume turns over by button, click and drag', async ({ page }) => {
  await open(page, `/manga/${content.manga[2].id}`);
  await page.waitForTimeout(1800);
  // which way the front cover (the volume's -X face) looks: 1 = at the visitor, -1 = away
  const facing = () => page.evaluate((n) => {
    const { stage } = (window as unknown as { __cabin: Live }).__cabin, o = stage.scene.getObjectByName(n)!, v = o.position.clone().set(-1, 0, 0).applyQuaternion(o.quaternion);
    return v.dot(stage.camera.position.clone().sub(o.position).normalize());
  }, `book_${content.manga[2].id}`);
  const pressed = (name: string) => expect(page.getByRole('button', { name, exact: true })).toHaveAttribute('aria-pressed', 'true');
  expect(await facing()).toBeGreaterThan(0.75);
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await expect.poll(facing).toBeLessThan(-0.75);
  await page.getByRole('button', { name: 'Spine', exact: true }).click();
  await expect.poll(async () => Math.abs(await facing())).toBeLessThan(0.45);
  await page.getByRole('button', { name: 'Front', exact: true }).click();
  await expect.poll(facing).toBeGreaterThan(0.75);
  const at = await page.evaluate((n) => {
    const { stage } = (window as unknown as { __cabin: Live }).__cabin, o = stage.scene.getObjectByName(n)!, v = o.position.clone().set(0, 0.09, -0.06).applyQuaternion(o.quaternion).add(o.position).project(stage.camera);
    return [(v.x * 0.5 + 0.5) * innerWidth, (0.5 - v.y * 0.5) * innerHeight];
  }, `book_${content.manga[2].id}`);
  await page.waitForTimeout(500);
  await page.mouse.click(at[0], at[1]);
  await expect.poll(facing, { message: 'a click turns it over' }).toBeLessThan(-0.75);
  await pressed('Back');
  await page.waitForTimeout(700);
  await page.mouse.move(at[0], at[1]); await page.mouse.down(); await page.mouse.move(at[0] + 390, at[1], { steps: 12 }); await page.waitForTimeout(150); await page.mouse.up();
  await expect.poll(facing, { message: 'a drag to the right brings the front back' }).toBeGreaterThan(0.75);
  await pressed('Front');
});

test('the telescope folds for launch, deploys again and turns', async ({ page }) => {
  await open(page, '/playlist');
  const flat = () => node(page, 'dyn_webb_pallet_fore').then((n) => Math.abs(n.r[0]));
  await expect.poll(flat, { timeout: 12_000 }).toBeLessThan(0.001);
  await page.waitForTimeout(7000);
  const y0 = (await node(page, 'dyn_webb_spin')).r[1]; await page.waitForTimeout(1500);
  expect(Math.abs((await node(page, 'dyn_webb_spin')).r[1] - y0), 'stands still by itself').toBeLessThan(0.001);
  await page.getByRole('button', { name: 'Fold telescope' }).click();
  await expect.poll(flat).toBeGreaterThan(1.3);
  expect(Math.abs((await node(page, 'dyn_webb_wing_left')).r[1]), 'mirror wings back').toBeGreaterThan(1.5);
  await page.getByRole('button', { name: 'Unfold telescope' }).click();
  await expect.poll(flat, { timeout: 12_000 }).toBeLessThan(0.001);
});

const lamps = (page: Page) => page.evaluate(() => {
  let sum = '', on = 0;
  (window as unknown as { __cabin: Live }).__cabin.stage.scene.getObjectByName('dyn_console_screen')!.traverse((o) => {
    const t = (o as unknown as { material?: { emissiveMap?: { image: { data: Uint8Array } } } }).material?.emissiveMap;
    if (t) for (let i = 0; i < t.image.data.length; i += 4) { sum += t.image.data[i] ? 1 : 0; if (t.image.data[i]) on++; }
  });
  return { sum, on };
});
test('each key on the radio copies its own detail and goes down', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await open(page, '/contact');
  await page.waitForTimeout(400);
  const wanted = [content.email, ...links.map((l) => l.url)];
  for (const [i, text] of wanted.entries()) {
    await page.evaluate(() => navigator.clipboard.writeText(''));
    const at = await page.evaluate((n) => {
      const { stage } = (window as unknown as { __cabin: Live }).__cabin, o = stage.scene.getObjectByName(n)!, v = o.getWorldPosition(o.position.clone()).project(stage.camera);
      return [(v.x * 0.5 + 0.5) * innerWidth, (0.5 - v.y * 0.5) * innerHeight];
    }, `console_key_${i}`);
    const rest = (await node(page, `console_key_${i}`)).p[1];
    await page.evaluate((n) => {
      const w = window as unknown as { __cabin: Live; __low: number }, o = w.__cabin.stage.scene.getObjectByName(n)!; w.__low = Infinity;
      const look = () => { w.__low = Math.min(w.__low, o.matrixWorld.elements[13]); requestAnimationFrame(look); }; look();
    }, `console_key_${i}`);
    await page.mouse.click(at[0], at[1]);
    await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe(text);
    await expect.poll(() => page.evaluate(() => (window as unknown as { __low: number }).__low), { message: 'the key goes down' }).toBeLessThan(rest - 0.0015);
    await expect.poll(async () => (await node(page, `console_key_${i}`)).p[1], { message: 'and comes back' }).toBeGreaterThan(rest - 0.0002);
    await expect(page.getByRole('status').filter({ hasText: /^copied$/i })).toHaveCount(1);
  }
});

test('the radio display keeps the contact details moving', async ({ page }) => {
  await open(page, '/contact');
  const a = await lamps(page); await page.waitForTimeout(600); const b = await lamps(page);
  expect(a.on, 'something is written').toBeGreaterThan(60);
  expect(b.sum).not.toBe(a.sum);
});

test.describe('reduced motion', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } });
  test('no flight, no spin, and a display that holds still', async ({ page }) => {
    await open(page);
    await page.getByRole('button', { name: 'Come aboard' }).click();
    await expect.poll(() => outside(page), { timeout: 500 }).toBe(false);
    const y = (await node(page, 'dyn_webb_spin')).r[1], a = await lamps(page); await page.waitForTimeout(900);
    expect((await node(page, 'dyn_webb_spin')).r[1]).toBe(y);
    expect((await lamps(page)).sum).toBe(a.sum);
  });
});
