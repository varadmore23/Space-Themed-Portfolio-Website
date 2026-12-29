// node scripts/startup.mjs [baseUrl] : startup timing on each GPU, cold cache
import { chromium } from '@playwright/test';
const base = process.argv[2] ?? 'http://127.0.0.1:4190';
const common = ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu'];
for (const [name, args] of [['discrete', ['--force_high_performance_gpu']], ['integrated', ['--force_low_power_gpu']]]) {
  const b = await chromium.launch({ channel: 'chromium', args: [...common, ...args] });
  const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
  let bytes = 0; const c = await p.context().newCDPSession(p); await c.send('Network.enable');
  c.on('Network.loadingFinished', (e) => (bytes += e.encodedDataLength));
  await p.addInitScript(() => { new PerformanceObserver((l) => (window.__long = [...(window.__long ?? []), ...l.getEntries().map((e) => [Math.round(e.startTime), Math.round(e.duration)])])).observe({ type: 'longtask', buffered: true }); });
  const t = Date.now(); await p.goto(base + '/');
  await p.waitForFunction(() => window.__cabin?.stats.frames.length > 5, null, { timeout: 30000 }).catch(() => {});
  const cabin = Date.now() - t; await p.waitForTimeout(2500);
  console.log(name, JSON.stringify(await p.evaluate(() => ({ fcp: Math.round(performance.getEntriesByName('first-contentful-paint')[0]?.startTime), long: window.__long, gpu: window.__cabin?.stats.gpu.slice(0, 45), med: [...(window.__cabin?.stats.frames ?? [])].sort((a, b) => a - b)[60] }))), 'cabinMs', cabin, 'KB', Math.round(bytes / 1024));
  await b.close();
}
