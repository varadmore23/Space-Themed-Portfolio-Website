// npm run dev, then: node scripts/ship-stills.mjs [baseUrl]
// Photographs the live opening for the loading picture and the still view: public/assets/ship-wide.webp and ship-tall.webp.
// Run it again after changing the ship, its lighting or its framing.
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
const base = process.argv[2] ?? 'http://127.0.0.1:5190';
const b = await chromium.launch({ channel: 'chromium', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu', '--force_high_performance_gpu'] });
for (const [name, width, height] of [['wide', 1920, 1080], ['tall', 1080, 1920]]) {
  const p = await b.newPage({ viewport: { width, height } });
  await p.goto(base + '/');
  await p.waitForFunction(() => window.__cabin?.stats.frames.length > 60, null, { timeout: 25000 });
  const url = await p.evaluate(() => { const { stage, step } = window.__cabin; stage.renderer.setAnimationLoop(null); step(1 / 60, 0); return stage.renderer.domElement.toDataURL('image/webp', 0.86); });
  const data = Buffer.from(url.split(',')[1], 'base64');
  writeFileSync(`public/assets/ship-${name}.webp`, data); console.log(name, Math.round(data.length / 1024), 'KB');
  await p.close();
}
await b.close();
