// node tests/perf-opening.mjs [baseURL] [--integrated] : the opening shot and the flight, from a built preview on the real GPU
import { chromium } from '@playwright/test';
const base = process.argv.slice(2).find((a) => a.startsWith('http')) ?? 'http://127.0.0.1:4190', slow = process.argv.includes('--integrated');
const b = await chromium.launch({ channel: 'chromium', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu', slow ? '--force_low_power_gpu' : '--force_high_performance_gpu'] });
const p = await b.newPage({ viewport: { width: 1440, height: 900 } }), cdp = await p.context().newCDPSession(p);
let bytes = 0; await cdp.send('Network.enable'); cdp.on('Network.loadingFinished', (e) => (bytes += e.encodedDataLength));
await p.addInitScript(() => { const t = setInterval(() => { const c = document.getElementById('stage'); if (window.__cabin && c && getComputedStyle(c).visibility === 'visible') { window.__ship = performance.now(); clearInterval(t); } }, 10); });
await p.goto(base + '/'); await p.waitForFunction(() => window.__ship, null, { timeout: 60000 }); await p.waitForTimeout(3000);
await p.evaluate(() => { window.frames = () => { const l = []; let last = 0, on = true; const f = (t) => { if (last) l.push(t - last); last = t; if (on) requestAnimationFrame(f); }; requestAnimationFrame(f); return () => { on = false; l.sort((a, b) => a - b); return { n: l.length, median: +l[l.length >> 1].toFixed(1), p95: +l[Math.floor(l.length * 0.95)].toFixed(1), worst: +l[l.length - 1].toFixed(0) }; }; }; });
const out = await p.evaluate(async () => {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms)), { stats } = window.__cabin;
  let stop = window.frames(); await wait(4000); const outside = stop(), triangles = stats.triangles;
  stop = window.frames(); [...document.querySelectorAll('button')].find((e) => e.textContent === 'Come aboard').click(); await wait(4800);
  return { gpu: stats.gpu, quality: stats.quality, firstPaint: Math.round(performance.getEntriesByName('first-contentful-paint')[0].startTime), shipOnScreen: Math.round(window.__ship), outside, flight: stop(), triangles, dpr: stats.dpr };
});
console.log(JSON.stringify({ ...out, totalMB: +(bytes / 1048576).toFixed(1) })); await b.close();
