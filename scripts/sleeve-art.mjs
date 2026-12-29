// npm run dev, then: node scripts/sleeve-art.mjs [baseUrl]
// Saves the drawn front of the first album for pipeline/hero.py, which stands it on the desk in the still pictures.
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
const base = process.argv[2] ?? 'http://127.0.0.1:5190', dir = 'node_modules/.cache/listening-post';
const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 2 });
await p.goto(base + '/albums?still'); await p.locator('.pick-list a').first().click();
const c = p.locator('canvas.sleeve-face'); await c.waitFor(); await p.waitForTimeout(1500);
mkdirSync(dir, { recursive: true });
writeFileSync(`${dir}/first-sleeve.png`, Buffer.from((await c.evaluate((e) => e.toDataURL('image/png'))).split(',')[1], 'base64'));
await b.close();
