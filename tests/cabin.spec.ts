import type { Page } from '@playwright/test';
import { content } from './content';
import { SIZES, expect, test as base } from './helpers';

/* Runs on the GPU with one worker. Reads window.__cabin, which src/stage.ts publishes. */
type Obj = import('three').Object3D;
interface Cabin { stats: { frames: number[]; shadows: number; calls: number; triangles: number; dpr: number; gpu: string }; stage: import('../src/shared/contract').Stage; opening: import('../src/opening').Opening }
declare global { interface Window { __cabin: Cabin } }

/** /?inside skips the opening, which has its own suite in opening.spec.ts */
const ready = async (page: Page, path = '/?inside') => {
  await page.goto(path);
  await page.waitForFunction(() => !!window.__cabin && getComputedStyle(document.getElementById('stage')!).visibility === 'visible', null, { timeout: 30_000 });
};
const settle = (page: Page, ms = 1300) => page.waitForTimeout(ms);
const eye = (page: Page) => page.evaluate(() => window.__cabin.stage.camera.getWorldPosition(window.__cabin.stage.camera.position.clone()).toArray());
const dist = (a: number[], b: number[]) => Math.hypot(...a.map((v, i) => v - b[i]));
const go = async (page: Page, path: string) => { await page.evaluate((p) => { const a = document.createElement('a'); a.href = p; document.body.append(a); a.click(); a.remove(); }, path); };

/**
 * One cabin shared by every test that only looks at it: loading it is the slow part.
 * Camera jumps (reduced motion) keep the suite short; travel itself is checked in the block "with motion".
 */
const shared = { external: [] as string[], errors: [] as string[] };
const test = base.extend<object, { cabin: Page }>({
  cabin: [async ({ browser }, use, info) => {
    const { baseURL } = info.project.use;
    const context = await browser.newContext({ baseURL, viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
    await context.route((u) => /^(https?|wss?):$/.test(u.protocol) && u.origin !== new URL(baseURL!).origin, (r) => { shared.external.push(r.request().url()); return r.abort(); });
    context.on('console', (m) => { if (m.type() === 'error') shared.errors.push(m.text()); });
    context.on('weberror', (e) => shared.errors.push(String(e.error())));
    const page = await context.newPage();
    await ready(page); await settle(page);
    await use(page);
    await context.close();
  }, { scope: 'worker' }],
});
/** the shared cabin, back at the seat or at `path` */
const at = async (page: Page, path = '/') => {
  await page.setViewportSize({ width: 1440, height: 900 }); await page.mouse.move(2, 700);
  if (new URL(page.url()).pathname !== path) await go(page, path);
  await settle(page, 350);
};
test.afterEach(() => { expect(shared.external.splice(0)).toEqual([]); expect(shared.errors.splice(0)).toEqual([]); });

test('runs on the real GPU and every station has its own view', async ({ cabin: page }) => {
  await at(page);
  const gpu = await page.evaluate(() => window.__cabin.stats.gpu);
  test.info().annotations.push({ type: 'gpu', description: gpu });
  const home = await eye(page), seen: Record<string, number[]> = {};
  for (const p of ['/projects', '/log', '/about', '/albums', '/manga', '/playlist', '/contact', '/tray', '/guide']) {
    await go(page, p); await settle(page, 350);
    seen[p] = await eye(page);
    expect(dist(seen[p], home), p).toBeGreaterThan(0.3);
  }
  const all = Object.values(seen);
  for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) expect(dist(all[i], all[j])).toBeGreaterThan(0.05);
  await go(page, '/'); await settle(page, 350);
  expect(dist(await eye(page), home)).toBeLessThan(0.05);
});

test('every name over the desk opens its page with a real click', async ({ cabin: page }) => {
  await at(page); await settle(page, 700);
  const names = await page.locator('.hotspot').evaluateAll((l) => l.map((a) => a.getAttribute('href')!));
  expect(names).toHaveLength(9);
  const failed: string[] = [];
  for (const href of names) {
    await settle(page, 700); // one visibility ray per object
    const at = await page.locator(`.hotspot[href="${href}"]`).evaluate((a) => {
      const r = a.querySelector('.hotspot-name')!.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2, top = document.elementFromPoint(x, y);
      return { x, y, away: a.hasAttribute('data-away'), hit: a.contains(top), by: top?.id || top?.className };
    });
    if (at.away || !at.hit) { failed.push(`${href}: ${at.away ? 'hidden' : `covered by ${at.by}`}`); continue; }
    await page.mouse.click(at.x, at.y);
    const opened = await expect(page).toHaveURL(new RegExp(`${href}$`), { timeout: 1500 }).then(() => true, () => false);
    if (!opened) failed.push(`${href}: click opened ${new URL(page.url()).pathname}`);
    await page.goBack().catch(() => {});
  }
  expect(failed).toEqual([]);
});

test('names never cover each other, at any window size', async ({ cabin: page }) => {
  await at(page); const bad: string[] = [];
  for (const [w, h] of [[1920, 1080], [1440, 900], [1024, 700], [820, 1180], [390, 844], [844, 390]]) {
    await page.setViewportSize({ width: w, height: h }); await settle(page, 700);
    bad.push(...await page.evaluate((s) => {
      const l = [...document.querySelectorAll('.hotspot:not([data-away]) .hotspot-name')].map((e) => ({ t: e.textContent, b: e.getBoundingClientRect() })), out: string[] = [];
      for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) {
        const p = l[i].b, q = l[j].b;
        if (Math.min(p.right, q.right) - Math.max(p.left, q.left) > 2 && Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top) > 2) out.push(`${s} ${l[i].t} and ${l[j].t}`);
      }
      return out;
    }, `${w}x${h}`));
  }
  expect(bad).toEqual([]);
});

test('on a phone nothing lies below the cabin, and dragging brings every name into view', async ({ cabin: page }) => {
  await at(page); await page.setViewportSize({ width: 390, height: 844 }); await settle(page, 600);
  await expect(page.locator('.corner')).toBeVisible();
  const seen = new Set<string>();
  const look = async () => { await settle(page, 500); for (const k of await page.locator('.hotspot:not([data-away])').evaluateAll((l) => l.map((a) => (a as HTMLElement).dataset.station!))) seen.add(k); };
  const drag = async (dx: number) => { await page.mouse.move(195, 760); await page.mouse.down(); await page.mouse.move(195 + dx, 760, { steps: 6 }); await page.mouse.up(); await look(); };
  await look();
  for (let i = 0; i < 4; i++) await drag(130);
  for (let i = 0; i < 9; i++) await drag(-130);
  expect([...seen].sort()).toEqual(['about', 'albums', 'contact', 'guide', 'log', 'manga', 'playlist', 'projects', 'resume']);
  for (let i = 0; i < 4; i++) await drag(130);
  await page.locator('.hotspot[data-station=projects] .hotspot-label').click();
  await expect(page).toHaveURL(/\/projects$/);
  await expect(page.getByRole('button', { name: 'Menu', exact: true })).toBeInViewport();
});

test('objects themselves can be clicked in the canvas', async ({ cabin: page }) => {
  await at(page);
  // a grid of real clicks: every station has to be reachable by clicking its object
  const grid = await page.evaluate(() => {
    const { stage } = window.__cabin, v = stage.camera.position.clone(), out: { id: string; x: number; y: number }[] = [];
    const pts: Record<string, number[][]> = {
      '/projects': [[-0.3, 1.1, -0.36], [-0.3, 0.82, -0.3], [-0.13, 0.98, -0.38]], '/log': [[-0.02, 0.78, 0.1], [0.08, 0.78, 0.15]], '/about': [[-0.84, 0.95, -0.12], [-0.84, 0.82, -0.03]],
      '/albums': [[1.3, 0.95, -0.35], [0.76, 0.87, -0.3], [0.47, 0.95, -0.13]], '/manga': [[-1.3, 0.87, -0.52], [-1.2, 0.87, -0.52]], '/playlist': [[0.2, 1.0, -0.6], [0.2, 0.8, -0.52]],
      '/contact': [[0.46, 0.8, 0.05], [0.4, 0.79, 0.08]], '/guide': [[-0.46, 0.745, 0.12], [-0.4, 0.745, 0.18]], '/tray': [[0.76, 0.75, 0.12], [0.9, 0.79, 0.04]],
    };
    for (const [id, l] of Object.entries(pts)) for (const p of l) { v.fromArray(p).project(stage.camera); out.push({ id, x: (v.x * 0.5 + 0.5) * innerWidth, y: (0.5 - v.y * 0.5) * innerHeight }); }
    return out;
  });
  const opened = new Set<string>(), wrong: string[] = [];
  for (const g of grid) {
    if (opened.has(g.id) || g.x < 5 || g.y < 5 || g.x > 1435 || g.y > 895) continue;
    const free = await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.id === 'stage', g);
    if (!free) continue;
    await page.mouse.click(g.x, g.y);
    await page.waitForTimeout(250);
    const at = new URL(page.url()).pathname;
    if (at === g.id) opened.add(g.id); else if (at !== '/') wrong.push(`${g.id} opened ${at}`);
    if (at !== '/') { await go(page, '/'); await settle(page, 350); }
  }
  test.info().annotations.push({ type: 'canvas', description: `opened ${[...opened].join(' ')}; wrong ${wrong.join(', ') || 'none'}` });
  expect(wrong).toEqual([]);
  expect([...opened].sort()).toEqual(['/about', '/albums', '/contact', '/guide', '/log', '/manga', '/playlist', '/projects', '/tray']);
});

/** World positions of every named object, to see what moved between two states. */
const poses = (page: Page) => page.evaluate(() => {
  const out: Record<string, { p: number[]; q: number[]; shadow: boolean }> = {}; const { stage } = window.__cabin;
  const p = stage.camera.position.clone(), q = stage.camera.quaternion.clone();
  stage.scene.traverse((o: Obj) => {
    if (!o.name) return;
    let shadow = false; o.traverse((c) => { shadow ||= !!(c as unknown as { isMesh?: boolean }).isMesh && c.castShadow; });
    out[o.name] = { p: o.getWorldPosition(p).toArray(), q: o.getWorldQuaternion(q).toArray(), shadow };
  });
  return out;
});
type Poses = Awaited<ReturnType<typeof poses>>;
const moved = (a: Poses, b: Poses, by = 0.03) => Object.keys(b).filter((k) => a[k] && dist(a[k].p, b[k].p) > by);
const turned = (a: Poses, b: Poses, k: string) => { if (!a[k] || !b[k]) return 0; const d = Math.abs(a[k].q.reduce((s, v, i) => s + v * b[k].q[i], 0)); return (2 * Math.acos(Math.min(1, d)) * 180) / Math.PI; };

test('a chosen sleeve slides out and casts a shadow', async ({ cabin: page }) => {
  await at(page, '/albums');
  const a = await poses(page);
  await go(page, `/albums/${content.albums[2].id}`); await settle(page, 350);
  const b = await poses(page), m = moved(a, b).filter((k) => !/lamp|bulb/i.test(k));
  expect(m.length, 'something in the crate moved').toBeGreaterThan(0);
  expect(m.some((k) => b[k].shadow), `casts a shadow: ${m.join(' ')}`).toBe(true);
});

test('a chosen book leaves its slot and casts a shadow', async ({ cabin: page }) => {
  await at(page, '/manga');
  const a = await poses(page);
  await go(page, `/manga/${content.manga[2].id}`); await settle(page, 350);
  const b = await poses(page), m = moved(a, b).filter((k) => !/lamp|bulb/i.test(k));
  expect(m.length).toBeGreaterThan(0);
  expect(m.some((k) => b[k].shadow), m.join(' ')).toBe(true);
  // a click ray along the empty slot must not meet the moved volume or a leftover copy
  const book = m.find((k) => b[k].shadow)!;
  expect(dist(a[book].p, b[book].p), 'far enough to leave a gap').toBeGreaterThan(0.08);
  const left = Object.keys(b).filter((k) => k !== book && !m.includes(k) && a[k].shadow && dist(b[k].p, a[book].p) < 0.003 && !/shelf|anchor|cabin/i.test(k));
  expect(left, 'nothing remains where the book stood').toEqual([]);
});

test('the telescope tilts and its pedestal unfolds on /playlist', async ({ cabin: page }) => {
  await at(page);
  const a = await poses(page);
  await go(page, '/playlist'); await settle(page, 350);
  const b = await poses(page);
  expect(turned(a, b, 'dyn_webb'), 'degrees of tilt').toBeGreaterThan(5);
  expect(Math.max(...['dyn_pedestal_front', 'dyn_pedestal_left', 'dyn_pedestal_right'].map((k) => turned(a, b, k)))).toBeGreaterThan(30);
  expect(Object.keys(b).filter((k) => /^dyn_webb_segment_\d+$/.test(k))).toHaveLength(18);
});

test('one shadow-casting lamp follows the station', async ({ cabin: page }) => {
  await at(page, '/albums');
  const lamp = () => page.evaluate(() => {
    const l: { p: number[]; t: number[]; cast: boolean }[] = []; const { scene, camera } = window.__cabin.stage, v = camera.position.clone();
    scene.traverse((o: Obj) => { const s = o as unknown as import('three').SpotLight; if (s.isSpotLight) l.push({ p: s.getWorldPosition(v).toArray(), t: s.target.getWorldPosition(v).toArray(), cast: s.castShadow }); });
    return l;
  });
  const a = (await lamp()).filter((l) => l.cast);
  expect(a.length).toBeGreaterThan(0);
  await go(page, '/manga'); await settle(page, 350);
  const b = (await lamp()).filter((l) => l.cast);
  expect(Math.max(...a.map((l, i) => dist(l.t, b[i].t)))).toBeGreaterThan(0.5);
});

test('the disc is hidden by the wall and frame, not drawn over them', async ({ cabin: page }) => {
  await at(page);
  // pixels left of the window must not change when the exterior is switched off
  const probe = () => page.evaluate(() => {
    const { stage } = window.__cabin, c = document.createElement('canvas'); c.width = innerWidth; c.height = innerHeight;
    stage.renderer.render(stage.scene, stage.camera);
    const g = c.getContext('2d')!; g.drawImage(stage.renderer.domElement, 0, 0, c.width, c.height);
    const v = stage.camera.position.clone(), [cx, cy, cz] = [0.38, 1.5, -1.6], out: number[][] = [];
    // ring of points on the wall just outside the window
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2; v.set(cx + Math.cos(a) * 1.3, cy + Math.sin(a) * 1.3, cz).project(stage.camera);
      const x = (v.x * 0.5 + 0.5) * c.width, y = (0.5 - v.y * 0.5) * c.height;
      if (x > 0 && y > 0 && x < c.width && y < c.height) out.push([...g.getImageData(x, y, 1, 1).data]);
    }
    return out;
  });
  const on = await probe();
  await page.evaluate(() => window.__cabin.stage.scene.traverse((o: Obj) => { if (/exterior/i.test(o.name)) o.visible = false; }));
  const off = await probe();
  await page.evaluate(() => window.__cabin.stage.scene.traverse((o: Obj) => { if (/exterior/i.test(o.name)) o.visible = true; }));
  expect(on.length).toBeGreaterThan(5);
  const leak = on.filter((p, i) => Math.max(...[0, 1, 2].map((k) => Math.abs(p[k] - off[i][k]))) > 12).length;
  expect(leak, 'wall pixels that show the exterior').toBe(0);
});

test('the camera jumps with reduced motion', async ({ cabin: page }) => {
  await at(page);
  const home = await eye(page);
  await go(page, '/manga'); await page.waitForTimeout(150);
  const soon = await eye(page); await settle(page, 350);
  expect(dist(soon, home)).toBeGreaterThan(0.3);
  expect(dist(soon, await eye(page))).toBeLessThan(0.01);
});

test.describe('with motion', () => {
  test.use({ contextOptions: { reducedMotion: 'no-preference' } });
  test('the camera travels, arrives, and a key ends the move at once', async ({ page }) => {
    await ready(page); await settle(page, 600);
    const home = await eye(page);
    await go(page, '/manga'); await page.waitForTimeout(250);
    const mid = await eye(page); await settle(page, 1600);
    const end = await eye(page);
    expect(dist(mid, home)).toBeGreaterThan(0.005); expect(dist(mid, end)).toBeGreaterThan(0.05);
    await go(page, '/albums'); await page.waitForTimeout(120); await page.keyboard.press('Shift'); await page.keyboard.press('ArrowDown'); await page.waitForTimeout(120);
    const cut = await eye(page); await settle(page, 1200);
    expect(dist(cut, await eye(page)), 'a key skips the rest').toBeLessThan(0.02);
  });
});

test('no sleeve passes through another in any view', async ({ cabin: page }) => {
  await at(page, '/albums');
  const bad: string[] = [];
  for (const a of content.albums) {
    await go(page, `/albums/${a.id}`); await settle(page, 150);
    for (const view of ['Front', 'Back', 'Record']) {
      await page.getByRole('button', { name: view, exact: true }).click(); await settle(page, 120);
      bad.push(...(await page.evaluate(({ id, view }) => {
        const { scene, camera } = window.__cabin.stage, V = camera.position.clone(), S = 0.315, out: string[] = [];
        const all: Obj[] = []; scene.traverse((o: Obj) => { if (o.name.startsWith('sleeve_')) { o.updateWorldMatrix(true, false); all.push(o); } });
        // an edge of one card that crosses the plane of the other inside its square (2 mm of slack)
        const edges = [[0, 0, 1, 0], [1, 0, 1, 1], [1, 1, 0, 1], [0, 1, 0, 0]];
        const cuts = (a: Obj, b: Obj) => edges.some(([x0, y0, x1, y1]) => {
          const p = b.worldToLocal(a.localToWorld(V.clone().set((x0 - 0.5) * S, y0 * S, 0))), q = b.worldToLocal(a.localToWorld(V.clone().set((x1 - 0.5) * S, y1 * S, 0)));
          if (p.z * q.z >= 0 || Math.min(Math.abs(p.z), Math.abs(q.z)) < 0.002) return false;
          p.lerp(q, p.z / (p.z - q.z)); return Math.abs(p.x) < S / 2 - 0.004 && p.y > 0.004 && p.y < S - 0.004;
        });
        const me = all.find((o) => o.name === `sleeve_${id}`); if (!me) return [`${id}: no sleeve`];
        for (const o of all) if (o !== me && (cuts(me, o) || cuts(o, me))) out.push(`${id} (${view}) cuts ${o.name}`);
        return out;
      }, { id: a.id, view })));
    }
  }
  expect(bad).toEqual([]);
});

test('the drawer stands open at About and lifts the tool for a chosen skill', async ({ cabin: page }) => {
  await at(page);
  const z = (n: string, k: 'y' | 'z') => page.evaluate(([n, k]) => window.__cabin.stage.node(n)!.position[k as 'y'], [n, k]);
  const shut = await z('dyn_drawer', 'z');
  await at(page, '/about');
  expect(await z('dyn_drawer', 'z') - shut).toBeGreaterThan(0.1);
  const down = await z('dyn_tool_1', 'y');
  await page.getByRole('button', { name: content.skills[1].name }).click(); await settle(page, 350);
  expect(await z('dyn_tool_1', 'y') - down).toBeGreaterThan(0.03);
  await page.getByRole('button', { name: content.skills[1].name }).click();
});

test('the record slides out of its sleeve and turns by button', async ({ cabin: page }) => {
  await at(page, '/albums/the-great-impersonator');
  await page.getByRole('button', { name: 'Record', exact: true }).click(); await settle(page, 500);
  const discs = () => page.evaluate(() => { const o: { x: number; q: number[] }[] = []; window.__cabin.stage.scene.getObjectByName('sleeve_the-great-impersonator')!.children.forEach((c: Obj) => o.push({ x: c.position.x, q: c.quaternion.toArray() })); return o; });
  const a = await discs();
  expect(Math.max(...a.map((d) => Math.abs(d.x))), 'disc is out by a good part of its width').toBeGreaterThan(0.1);
  const turnedBy = () => page.evaluate(() => { const l: number[] = []; window.__cabin.stage.scene.getObjectByName('sleeve_the-great-impersonator')!.traverse((c: Obj) => { l.push(...c.quaternion.toArray()); }); return l; });
  const before = await turnedBy();
  await page.getByRole('button', { name: /turn record/i }).click(); await settle(page, 500);
  const after = await turnedBy();
  expect(Math.max(...after.map((v, i) => Math.abs(v - before[i])))).toBeGreaterThan(0.1);
});

for (const s of SIZES.filter((x) => x.name !== 'tablet')) test(`header text stays readable over the live picture, ${s.name}`, async ({ cabin: page }) => {
  await at(page); await page.setViewportSize(s); const low: string[] = [];
  for (const p of ['/', '/projects', '/log', '/about', '/albums', '/albums/stick-season', '/manga', '/manga/one-piece', '/playlist', '/contact', '/guide']) {
    await go(page, p); await settle(page, 350);
    const boxes = await page.locator('.top a:visible, .hero-line:visible, .hotspot:not([data-away]) .hotspot-name').evaluateAll((l) => l.filter((e) => !e.matches('.skip, .btn')).map((e) => {
      const r = document.createRange(); r.selectNodeContents(e); const b = r.getBoundingClientRect(); return { t: e.textContent!.slice(0, 24), x: b.x, y: b.y, w: b.width, h: b.height };
    }));
    // the ground alone: glyphs hidden, their shadow kept
    const style = await page.addStyleTag({ content: '.top *, .hero *, .hotspot * { color: transparent !important; -webkit-text-stroke: 0 !important; animation: none !important; }' });
    const png = (await page.screenshot()).toString('base64');
    await style.evaluate((e) => (e as HTMLElement).remove());
    low.push(...(await page.evaluate(async ({ png, boxes, p }) => {
      const img = new Image(); img.src = `data:image/png;base64,${png}`; await img.decode();
      const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const g = c.getContext('2d')!; g.drawImage(img, 0, 0);
      const lin = (v: number) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
      const Y = (r: number, gg: number, b: number) => 0.2126 * lin(r) + 0.7152 * lin(gg) + 0.0722 * lin(b), text = Y(239, 231, 214);
      return boxes.filter((b) => b.w > 0).flatMap((b) => {
        const d = g.getImageData(b.x, b.y, Math.max(1, b.w), Math.max(1, b.h)).data, l: number[] = [];
        for (let i = 0; i < d.length; i += 4) l.push(Y(d[i], d[i + 1], d[i + 2]));
        l.sort((a, z) => a - z);
        const ratio = (text + 0.05) / (l[Math.floor(l.length * 0.9)] + 0.05); // a tenth of the ground may be brighter
        return ratio < 4.5 ? [`${p} "${b.t}" ${ratio.toFixed(1)}:1`] : [];
      });
    }, { png, boxes, p })));
  }
  expect(low).toEqual([]);
});

test.describe('when things go wrong', () => {
  test.use({ allowErrors: /cabin|load|context|fetch/i });
  test('a lost context leaves complete pages and a retry', async ({ page }) => {
    await ready(page); await settle(page, 500);
    await page.evaluate(() => window.__cabin.stage.renderer.getContext().getExtension('WEBGL_lose_context')!.loseContext());
    await expect(page.locator('#stage')).toBeHidden();
    await expect(page.getByRole('heading', { level: 1 })).toContainText(content.name);
    await expect(page.getByRole('button', { name: /try again|retry|reload|load.*cabin/i }).filter({ visible: true }).first()).toBeVisible();
    await page.getByRole('link', { name: /^projects$/i }).first().click();
    await expect(page.locator('h1:visible')).toHaveCount(1);
  });
  test('Try again brings the cabin back once the browser restores the context', async ({ page }) => {
    await ready(page); await settle(page, 300);
    await page.evaluate(async () => {
      const x = window.__cabin.stage.renderer.getContext().getExtension('WEBGL_lose_context')!;
      x.loseContext(); await new Promise((r) => setTimeout(r, 300)); x.restoreContext(); await new Promise((r) => setTimeout(r, 300));
    });
    await page.getByRole('button', { name: /try again/i }).click();
    await expect(page.locator('#stage')).toBeVisible({ timeout: 20_000 });
  });
  test('choosing the still view while the cabin loads is respected', async ({ page }) => {
    await page.route('**/cabin.glb*', async (r) => { await new Promise((d) => setTimeout(d, 2000)); await r.continue(); });
    await page.goto('/');
    await page.waitForTimeout(700);
    await page.evaluate(() => dispatchEvent(new Event('cabin:still')));
    await page.waitForTimeout(8000);
    await expect(page.locator('#stage')).toBeHidden();
  });
  test('a missing or slow cabin.glb never blocks the first screen', async ({ page }) => {
    await page.route('**/cabin.glb*', async (r) => { await new Promise((d) => setTimeout(d, 1500)); await r.abort(); });
    await page.goto('/');
    await page.getByRole('link', { name: /^projects$/i }).filter({ visible: true }).first().click({ timeout: 5000 });
    await expect(page.locator('h1:visible')).toHaveText(/projects/i);
    await page.goto('/');
    await page.waitForTimeout(3500);
    await expect(page.getByRole('heading', { level: 1 })).toContainText(content.name);
    await expect(page.getByRole('button', { name: /try again|retry|reload|load.*cabin/i }).filter({ visible: true }).first()).toBeVisible();
  });
});

test('the cabin and the black hole are up within 15 s in a cold browser', async ({ playwright, baseURL }, info) => {
  const { channel, launchOptions } = info.project.use;
  // a new browser profile without a shader cache is what a first visit looks like
  const browser = await playwright.chromium.launch({ channel, args: [...(launchOptions?.args ?? []), '--disable-gpu-shader-disk-cache'] });
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    await page.addInitScript(() => {
      const w = window as unknown as { __long: number[] }; w.__long = [];
      new PerformanceObserver((l) => l.getEntries().forEach((e) => w.__long.push(Math.round(e.duration)))).observe({ type: 'longtask', buffered: true });
    });
    await page.goto(`${baseURL}/`, { waitUntil: 'commit' });
    await page.waitForFunction(() => {
      let hole = 0; for (const s of window.__cabin ? [window.__cabin.stage.scene, window.__cabin.opening.scene] : []) s.traverse((o: Obj) => { hole ||= (o as unknown as { material?: { uniforms?: { uReady?: { value: number } } } }).material?.uniforms?.uReady?.value ?? 0; });
      return hole >= 1 && getComputedStyle(document.getElementById('stage')!).visibility === 'visible';
    }, null, { timeout: 30_000, polling: 50 });
    const { at, longest } = await page.evaluate(() => ({ at: performance.now(), longest: Math.max(0, ...(window as unknown as { __long: number[] }).__long) }));
    info.annotations.push({ type: 'cold start', description: `complete after ${Math.round(at)} ms, longest main thread block ${longest} ms` });
    console.log(`cold start: complete after ${Math.round(at)} ms, longest main thread block ${longest} ms`);
    expect(at).toBeLessThan(15_000);
  } finally { await browser.close(); }
});

test('five loads in a row, live and still in turn, never crash the page', async ({ page }) => {
  let crashed = 0; page.on('crash', () => crashed++);
  for (let i = 0; i < 5; i++) {
    if (i % 2) { await page.goto('/?still'); await expect(page.getByRole('heading', { level: 1 })).toContainText(content.name); await page.waitForTimeout(500); expect(await page.evaluate(() => !!window.__cabin), 'no cabin behind ?still').toBe(false); }
    else await ready(page, i ? '/?inside' : '/');
  }
  expect(crashed).toBe(0);
});

for (const s of SIZES) test(`draws at ${s.name} size without errors`, async ({ cabin: page }) => {
  await at(page); await page.setViewportSize(s);
  const lit = await page.evaluate(() => {
    const { stage } = window.__cabin, c = document.createElement('canvas'); c.width = 160; c.height = 100;
    stage.renderer.render(stage.scene, stage.camera);
    const g = c.getContext('2d')!; g.drawImage(stage.renderer.domElement, 0, 0, 160, 100);
    const d = g.getImageData(0, 0, 160, 100).data; let n = 0;
    for (let i = 0; i < d.length; i += 4) if (d[i] + d[i + 1] + d[i + 2] > 60) n++;
    return n / 16000;
  });
  expect(lit).toBeGreaterThan(0.08);
});

// The part of the picture under a page is not drawn. Its edge must stay hidden behind the page at every size.
for (const s of [...SIZES, { name: 'ultrawide', width: 2200, height: 900 }]) test(`nothing you can see is left undrawn beside a page, ${s.name}`, async ({ cabin: page }) => {
  await at(page); await page.setViewportSize({ width: s.width, height: s.height }); await go(page, '/playlist'); await settle(page, 2200);
  const cropped = (await page.screenshot()).toString('base64');
  const saved = await page.evaluate(() => { const r = window.__cabin.stage.renderer, on = r.getScissorTest(), set = r.setScissorTest; (window as unknown as { was: unknown }).was = set; set.call(r, false); r.setScissorTest = () => {}; return on; });
  await settle(page, 200);
  const whole = (await page.screenshot()).toString('base64');
  await page.evaluate(() => { window.__cabin.stage.renderer.setScissorTest = (window as unknown as { was: (on: boolean) => void }).was; });
  const worst = await page.evaluate(async (pics) => {
    const [a, b] = await Promise.all(pics.map(async (p) => {
      const i = new Image(); i.src = 'data:image/png;base64,' + p; await i.decode();
      const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const g = c.getContext('2d')!; g.drawImage(i, 0, 0);
      return g.getImageData(0, 0, c.width, c.height).data;
    }));
    let n = 0; for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 30) n++;
    return n / (a.length / 4);
  }, [cropped, whole]);
  expect(saved, 'the covered part is skipped').toBe(true);
  expect(worst).toBeLessThan(0.0005);
});

test('the lamp redraws its shadow when something moves, and only then', async ({ cabin: page }) => {
  await at(page); await settle(page, 1500);
  const count = () => page.evaluate(() => window.__cabin.stats.shadows);
  const before = await count(); await settle(page, 700);
  expect(await count()).toBe(before);
  await go(page, '/contact'); await settle(page, 700);
  expect(await count()).toBeGreaterThan(before);
});

test.describe('things on the desk without a name', () => {
  test.use({ reducedMotion: 'no-preference' } as object);
  const px = (page: Page, name: string) => page.evaluate((n) => { const { stage } = window.__cabin, v = stage.scene.getObjectByName(n)!.getWorldPosition(stage.camera.position.clone()).project(stage.camera); return { x: (v.x * 0.5 + 0.5) * innerWidth, y: (0.5 - v.y * 0.5) * innerHeight }; }, name);
  const angles = (page: Page) => page.evaluate(() => [0, 1, 2, 3, 4].map((i) => window.__cabin.stage.scene.getObjectByName(`cradle_${i}`)!.rotation.z));
  test.beforeEach(({ page }) => page.setViewportSize({ width: 1440, height: 900 }));

  test('Rocky zooms in, moves and replays the greeting without another download', async ({ page }) => {
    const clips: string[] = [];
    page.on('response', (r) => { if (r.url().endsWith('/sounds/amaze.mp3')) clips.push(String(r.status())); });
    await page.addInitScript(() => {
      const start = AudioBufferSourceNode.prototype.start;
      AudioBufferSourceNode.prototype.start = function (...args) {
        if (!this.loop && Math.abs((this.buffer?.duration ?? 0) - 1.176) < 0.025) {
          const data = document.documentElement.dataset;
          data.plays = String(Number(data.plays ?? 0) + 1);
        }
        return start.apply(this, args);
      };
    });
    await ready(page); await settle(page);
    const home = await eye(page), p = await px(page, 'rocky_shell');
    expect(clips).toEqual([]);
    await page.mouse.click(p.x, p.y);
    await expect(page).toHaveURL(/\/rocky$/);
    await expect(page.locator('html')).toHaveAttribute('data-plays', '1');
    await settle(page, 1600);
    expect(dist(home, await eye(page))).toBeGreaterThan(0.8);
    const before = await px(page, 'rocky_shell');
    await expect.poll(async () => Math.abs((await px(page, 'rocky_shell')).x - before.x)).toBeGreaterThan(5);
    const replay = page.getByRole('button', { name: 'Replay Amaze! Amaze! Amaze!' });
    await page.mouse.move(4, 400);
    await expect(replay).toHaveCSS('opacity', '0');
    const shell = await px(page, 'rocky_shell');
    await page.mouse.move(shell.x, shell.y);
    await expect(replay).toHaveCSS('opacity', '0');
    await expect(replay).toHaveCSS('background-image', 'none');
    // Capture even the short beats between Playwright's polling intervals.
    const beats = replay.evaluate(el => new Promise<number[]>(resolve => {
      const seen: number[] = [];
      const observer = new MutationObserver(() => {
        const count = el.querySelectorAll('[data-spoken]').length;
        if (count && getComputedStyle(el.querySelectorAll('.rocky-bang')[count - 1]).animationName !== 'rocky-accent') return;
        seen.push(count);
        if (!count) { observer.disconnect(); resolve(seen); }
      });
      observer.observe(el, { subtree: true, attributeFilter: ['data-spoken'] });
    }));
    await page.mouse.click(shell.x, shell.y);
    await expect(page.locator('html')).toHaveAttribute('data-plays', '2');
    expect(await beats).toEqual([1, 2, 3, 0]);
    await expect(replay).toHaveCSS('opacity', '0');
    expect(clips).toEqual(['200']);
    await page.keyboard.press('Escape');
    await expect(page).toHaveURL(/\/\?inside$/);
  });

  test('a click on the tray goes to it, and there is nothing else on the desk', async ({ page }) => {
    await ready(page); await settle(page, 1200);
    expect(await page.evaluate(() => !!window.__cabin.stage.scene.getObjectByName('probe'))).toBe(false);
    const p = await px(page, 'gyro_ring_0'); await page.mouse.click(p.x, p.y);
    await expect(page).toHaveURL(/\/tray$/); await expect(page.locator('.panel')).toHaveCount(0);
  });

  test('a marble circles the well inside the bowl, drops at the end of its recording and comes back', async ({ page }) => {
    await ready(page, '/tray'); await settle(page, 1500);
    const r = await page.evaluate(() => new Promise<{ fell: number; back: number; out: number; low: number }>((done) => {
      const { stage } = window.__cabin, m = stage.scene.getObjectByName('marble_0')!, rest = m.position.clone(), t0 = performance.now(); let fell = 0, out = 0, low = 1;
      document.getElementById('desk-well')!.click();
      const off = stage.onFrame(() => { const t = (performance.now() - t0) / 1000;
        if (!fell && t > 0.3) { if (!m.visible) fell = t; else { out = Math.max(out, Math.hypot(m.position.x, m.position.z)); low = Math.min(low, m.position.y); } }
        if ((fell && m.visible && m.position.distanceTo(rest) < 1e-5) || t > 9) { off(); done({ fell, back: t, out, low }); } });
    }));
    expect(r.out).toBeLessThan(0.056); expect(r.fell).toBeGreaterThan(3.7); expect(r.fell).toBeLessThan(4.6); expect(r.back).toBeLessThan(6);
  });

  test('on the tray, names appear only under the pointer, and nothing in the menu mentions it', async ({ page }) => {
    await ready(page, '/tray'); await settle(page, 1500);
    const name = page.locator('#desk-gyro'); await expect(name).toHaveCSS('opacity', '0');
    const p = await px(page, 'gyro_ring_0'); await page.mouse.move(p.x, p.y); await expect(name).toHaveCSS('opacity', '1');
    await page.mouse.move(700, 860); await expect(name).toHaveCSS('opacity', '0');
    await page.getByRole('button', { name: 'Menu', exact: true }).click();
    await expect(page.getByRole('dialog')).not.toContainText(/toy|tray|gyro|quibb/i);
  });

  test('a planet can be pulled back and let go, and the shadow follows every frame', async ({ page }) => {
    await ready(page, '/tray'); await settle(page, 3000);
    const a = await px(page, 'cradle_ball_0');
    await page.mouse.move(a.x, a.y); await page.mouse.down(); await page.mouse.move(a.x - 60, a.y - 12, { steps: 6 });
    await settle(page, 120); const held = await angles(page);
    expect(held[0]).toBeLessThan(-0.3); expect(Math.max(...held.slice(1).map(Math.abs))).toBeLessThan(0.02);
    await page.mouse.up();
    const r = await page.evaluate(() => new Promise<{ frames: number; shadows: number; far: number }>((done) => {
      const { stats, stage } = window.__cabin, s0 = stats.shadows; let frames = 0, far = 0; const t0 = performance.now();
      const off = stage.onFrame(() => { frames++; far = Math.max(far, stage.scene.getObjectByName('cradle_4')!.rotation.z); if (performance.now() - t0 > 1500) { off(); done({ frames, shadows: stats.shadows - s0, far }); } });
    }));
    expect(r.far, 'the far planet takes the knock').toBeGreaterThan(0.25);
    expect(r.shadows).toBeGreaterThanOrEqual(r.frames - 2);
  });

  test('everything on the tray works with the keyboard', async ({ page }) => {
    await ready(page, '/tray'); await settle(page, 1500);
    const ring = () => page.evaluate(() => window.__cabin.stage.scene.getObjectByName('gyro_ring_0')!.rotation.y), [r0, m0] = [await ring(), await px(page, 'marble_0')];
    for (const id of ['gyro', 'well', 'cradle']) { await page.locator(`#desk-${id}`).focus(); await page.keyboard.press('Enter'); }
    await settle(page, 700);
    expect(Math.abs(await ring() - r0)).toBeGreaterThan(0.5);
    const m1 = await px(page, 'marble_0'); expect(Math.hypot(m1.x - m0.x, m1.y - m0.y)).toBeGreaterThan(10);
  });

  test('the logbook turns a leaf for each section, and back', async ({ page }) => {
    await ready(page, '/log'); await settle(page, 2500);
    // how far left of the spine the free edge of each leaf lies, as a share of its width
    const turned = () => page.evaluate(() => [0, 1, 2, 3].flatMap((i) => { const m = window.__cabin.stage.scene.getObjectByName(`log_leaf_${i}`) as import('three').Mesh | undefined; if (!m) return []; const p = m.geometry.attributes.position; return [Math.sign(p.getX(28)) * Number(Math.abs(p.getX(28)) > 0.15)]; }));
    const n = await page.getByRole('tab').count(); expect(await turned()).toEqual(Array(n - 1).fill(1));
    await page.getByRole('tab').nth(1).click(); await settle(page, 300);
    const mid = await page.evaluate(() => { const p = (window.__cabin.stage.scene.getObjectByName('log_leaf_0') as import('three').Mesh).geometry.attributes.position; return Math.max(...Array.from({ length: 29 }, (_, i) => p.getY(i))); });
    expect(mid, 'it rises on the way over').toBeGreaterThan(0.03);
    await settle(page, 1300); expect(await turned()).toEqual([-1, ...Array(n - 2).fill(1)]);
    await page.getByRole('tab').nth(n - 1).click(); await settle(page, 2200); expect(await turned()).toEqual(Array(n - 1).fill(-1));
    await page.getByRole('tab').nth(0).click(); await settle(page, 2200); expect(await turned()).toEqual(Array(n - 1).fill(1));
  });
});
