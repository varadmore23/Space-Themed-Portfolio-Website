// Renders src/exterior to pipeline/blackhole-plate.webp for the offline Cycles stills. Needs `npm run dev`.
import { chromium } from '@playwright/test';
import { writeFileSync } from 'node:fs';
const b = await chromium.launch({ channel: 'chromium', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu', '--force_high_performance_gpu'] });
const p = await b.newPage({ viewport: { width: 2048, height: 1470 } });
await p.goto('http://127.0.0.1:5190/scripts/bh.html?plate=1'); await p.waitForTimeout(2500);
const data = await p.evaluate(() => document.getElementById('c').toDataURL('image/webp', 0.92));
writeFileSync('pipeline/blackhole-plate.webp', Buffer.from(data.split(',')[1], 'base64'));
await b.close();
