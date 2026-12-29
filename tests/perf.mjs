// node tests/perf.mjs [baseURL] [--integrated] [--run=desktop|cpu4|phone] [--headed]
// Numbers from a built preview on the real GPU. Prints JSON.
import { chromium } from '@playwright/test';
const base = process.argv.slice(2).find((a) => a.startsWith('http')) ?? 'http://127.0.0.1:4190';
const only = process.argv.find((a) => a.startsWith('--run='))?.slice(6);
const headed = process.argv.includes('--headed');
const args = ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu', process.argv.includes('--integrated') ? '--force_low_power_gpu' : '--force_high_performance_gpu'];
const stops = ['/', '/projects', '/log', '/about', '/albums/stick-season', '/manga/vagabond', '/playlist', '/contact', '/tray', '/guide'];
const q = (l, p) => { const s = [...l].sort((a, b) => a - b); return s.length ? +s[Math.min(s.length - 1, Math.floor(s.length * p))].toFixed(1) : null; };
const out = {};
for (const run of [{ key: 'desktop', name: 'desktop', w: 1440, h: 900, cpu: 1 }, { key: 'cpu4', name: 'desktop, CPU 4x slower', w: 1440, h: 900, cpu: 4 }, { key: 'phone', name: 'phone size, DPR 3, touch', w: 390, h: 844, cpu: 1, phone: true }].filter((r) => !only || r.key === only)) {
  const b = await chromium.launch({ channel: 'chromium', headless: !headed, args });
  const ctx = await b.newContext({ viewport: { width: run.w, height: run.h }, ...(run.phone ? { deviceScaleFactor: 3, isMobile: true, hasTouch: true } : {}) });
  const page = await ctx.newPage(), cdp = await ctx.newCDPSession(page);
  await cdp.send('Network.enable'); await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
  if (run.cpu > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: run.cpu });
  const files = new Map(), urls = new Map(); 
  cdp.on('Network.requestWillBeSent', (e) => urls.set(e.requestId, e.request.url));
  cdp.on('Network.loadingFinished', (e) => files.set(e.requestId, { url: urls.get(e.requestId), bytes: e.encodedDataLength }));
  await page.addInitScript(() => {
    window.__long = [];
    new PerformanceObserver((l) => l.getEntries().forEach((e) => window.__long.push([Math.round(e.startTime), Math.round(e.duration)]))).observe({ type: 'longtask', buffered: true });
    const t = setInterval(() => { const c = document.getElementById('stage'); if (window.__cabin && c && getComputedStyle(c).visibility === 'visible') window.__ready ??= performance.now();
      let hole = 0; for (const s of window.__cabin ? [window.__cabin.stage.scene, window.__cabin.opening.scene] : []) s.traverse((m) => { const u = m.material?.uniforms?.uReady; if (u) hole = u.value; });
      if (hole >= 1) { window.__hole = performance.now(); clearInterval(t); } }, 10);
  });
  await page.goto(base + '/', { waitUntil: 'commit' });
  await page.locator('h1:visible').waitFor(); 
  await page.waitForFunction(() => window.__hole, null, { timeout: 60000 }).catch(() => {});
  await page.waitForTimeout(2500);
  const r = await page.evaluate(() => ({ fcp: Math.round(performance.getEntriesByName('first-contentful-paint')[0]?.startTime ?? -1), cabinVisibleMs: Math.round(window.__ready ?? -1), blackHoleVisibleMs: Math.round(window.__hole ?? -1), longTasks: window.__long, gpu: window.__cabin?.stats.gpu, quality: window.__cabin?.stats.quality }));
  const opening = await page.evaluate(() => { const a = [...window.__cabin.stats.frames].sort((x, y) => x - y); return { median: a[a.length >> 1], p95: a[Math.floor(a.length * 0.95)], calls: window.__cabin.stats.calls, triangles: window.__cabin.stats.triangles }; });
  await page.goto(base + '/?inside'); await page.waitForFunction(() => window.__cabin?.stats.frames.length > 60, null, { timeout: 60000 });
  const all = [...files.values()];
  const first = all.filter((f) => /\/$|\/index-[^/]*\.(js|css)$|\.woff2$|favicon/.test(new URL(f.url).pathname)); // what the first screen needs
  r.htmlFirstKB = +(first.reduce((n, f) => n + f.bytes, 0) / 1024).toFixed(0); r.htmlFirstWithoutFontsKB = +(first.filter((f) => !/woff2/.test(f.url)).reduce((n, f) => n + f.bytes, 0) / 1024).toFixed(0); r.totalKB = +(all.reduce((n, f) => n + f.bytes, 0) / 1024).toFixed(0);
  r.largest = all.sort((a, b) => b.bytes - a.bytes).slice(0, 8).map((f) => `${new URL(f.url).pathname} ${(f.bytes / 1024).toFixed(0)} KB`);
  r.opening = opening;
  r.stops = {};
  for (const s of stops) {
    await page.evaluate((p) => { const a = document.createElement('a'); a.href = p; document.body.append(a); a.click(); a.remove(); }, s);
    await page.waitForTimeout(2200);
    const m = await page.evaluate(() => new Promise((done) => {
      if (!window.__cabin) return done(null);
      const { stage, stats } = window.__cabin, r = stage.renderer, own = r.render, draw = own.bind(r), gl = r.getContext();
      const gaps = [], cpu = []; let last = 0, n = 0;
      r.render = (a, b) => { const t = performance.now(); draw(a, b); cpu.push(performance.now() - t); };
      const tick = (t) => { if (last) gaps.push(t - last); last = t; if (++n < 180) requestAnimationFrame(tick); else {
        r.render = own;
        // GPU included: draw and wait for the result
        const full = []; const px = new Uint8Array(4);
        for (let i = 0; i < 20; i++) { const t0 = performance.now(); draw(stage.scene, stage.camera); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); full.push(performance.now() - t0); }
        done({ gaps, cpu, full, calls: stats.calls, triangles: stats.triangles, dpr: stats.dpr });
      } };
      requestAnimationFrame(tick);
    }));
    r.stops[s] = m && { frameMedian: q(m.gaps, 0.5), frameP95: q(m.gaps, 0.95), renderCpuMedian: q(m.cpu, 0.5), renderAndGpuMedian: q(m.full, 0.5), renderAndGpuP95: q(m.full, 0.95), calls: m.calls, triangles: m.triangles, dpr: +m.dpr.toFixed(2) };
  }
  out[run.name] = r; await b.close();
}
console.log(JSON.stringify(out, null, 1));
