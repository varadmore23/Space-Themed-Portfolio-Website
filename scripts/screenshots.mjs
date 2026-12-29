// npm run build && npm run preview, then: node scripts/screenshots.mjs [baseUrl]
// Writes docs/screenshots. Uses the real GPU (Windows, D3D11).
import { chromium } from '@playwright/test';
const base = process.argv[2] ?? 'http://127.0.0.1:4190';
const b = await chromium.launch({ channel: 'chromium', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu', '--force_high_performance_gpu'] });
const wide = { viewport: { width: 1600, height: 1000 } };
const phone = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
const click = (name) => (p) => p.getByRole('button', { name }).first().click();
const set = [
  ['01-opening', wide, '/'], ['02-warp', wide, '/', async (p) => { await click('Come aboard')(p); await p.waitForTimeout(2850); }, 0], ['03-cabin', wide, '/?inside'],
  ['04-project', wide, '/projects/supply-chain-kpi-tracker'], ['05-webb-unfolding', wide, '/playlist', (p) => p.waitForTimeout(1500), 0], ['06-webb-playlist', wide, '/playlist', (p) => p.waitForTimeout(7500)],
  ['07-vinyl', wide, '/albums/the-great-impersonator', (p) => p.getByRole('radio', { name: 'Record' }).or(p.getByRole('button', { name: 'Record', exact: true })).first().click()],
  ['08-manga-hover', wide, '/manga', (p) => p.getByRole('link', { name: /Vagabond/ }).first().hover()], ['09-manga', wide, '/manga/one-piece'],
  ['10-drawer', wide, '/about'], ['11-radio', wide, '/contact'],
  ['12-phone-opening', phone, '/'], ['13-phone-project', phone, '/projects/supply-chain-kpi-tracker'], ['14-phone-radio', phone, '/contact'],
];
for (const [name, opts, path, act, wait = 1800] of set) {
  const p = await b.newPage(opts);
  p.on('pageerror', (e) => console.log(name, 'error', e.message));
  await p.goto(base + path);
  await p.waitForFunction(() => window.__cabin?.stats.frames.length > 40, null, { timeout: 20000 });
  if (act) await act(p);
  await p.waitForTimeout(wait);
  await p.screenshot({ path: `docs/screenshots/${name}.png` });
  console.log(name);
  await p.close();
}
await b.close();
