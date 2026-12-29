/**
 * The project pictures: one dashboard for each project, drawn as a page and photographed at 1600 x 1000.
 *   node pipeline/project_dashboards.mjs            all of them
 *   node pipeline/project_dashboards.mjs ledger     only the ones named
 * Numbers come from dashboards/data.json (the HR file, the debate game's own test results, one reading of the public feeds),
 * from the supply chain notebook's printed output, from Ledger's sample entries and from the auction's live demo.
 * The DCF picture is worked out below from made-up inputs and says so in the picture.
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const here = new URL('.', import.meta.url), at = (p) => fileURLToPath(new URL(p, here));
const data = JSON.parse(readFileSync(at('dashboards/data.json'), 'utf8'));
const uri = (p, type) => `data:${type};base64,${readFileSync(at(p)).toString('base64')}`;
const img = (n) => uri(`dashboards/${n}.webp`, 'image/webp');
const font = uri('../node_modules/@fontsource-variable/archivo/files/archivo-latin-standard-normal.woff2', 'font/woff2');
const n0 = (n) => Math.round(n).toLocaleString('en-US'), inr = (n) => `₹${Math.round(n).toLocaleString('en-IN')}`;
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');

let c; // colours of the picture being drawn
const T = (x, y, s, t, { w = 450, f = c.ink, a = 'start', wide = 100 } = {}) => `<text x="${x}" y="${y}" font-size="${s}" font-weight="${w}" fill="${f}" text-anchor="${a}" style="font-stretch:${wide}%">${esc(t)}</text>`;
const R = (x, y, w, h, f, r = 0, o = '') => `<rect x="${x}" y="${y}" width="${Math.max(0, w)}" height="${h}" rx="${r}" fill="${f}" ${o}/>`;
const L = (x1, y1, x2, y2, s = c.grid, w = 2, o = '') => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${s}" stroke-width="${w}" ${o}/>`;
/** bar with a rounded end, square at its foot */
const H = (x, y, w, h, f) => (w < 1 ? '' : `<path d="M${x} ${y}h${Math.max(0, w - 5)}q5 0 5 5v${h - 10}q0 5 -5 5h${-Math.max(0, w - 5)}z" fill="${f}"/>`);
const V = (x, y, w, h, f) => `<path d="M${x} ${y + h}v${-Math.max(0, h - 5)}q0 -5 5 -5h${w - 10}q5 0 5 5v${Math.max(0, h - 5)}z" fill="${f}"/>`;
/** a tile and its heading; `draw` gets the inner left edge, top and width */
const tile = (x, y, w, h, title, draw, fill = c.tile) => R(x, y, w, h, fill, 10) + (title ? T(x + 32, y + 52, 30, title, { w: 650, f: fill === c.tile ? c.ink : c.on }) : '') + draw(x + 32, y, w - 64);
const head = (title, sub) => T(56, 104, 66, title, { w: 720, wide: 92 }) + T(56, 152, 28, sub, { f: c.mute });
const out = {};
const page = (name, colours, body, defs = '') => { c = colours; out[name] = `<!doctype html><meta charset="utf-8"><style>@font-face{font-family:A;src:url(${font});font-weight:100 900;font-stretch:62% 125%}body{margin:0;background:${c.bg}}svg{display:block;font-family:A;font-variant-numeric:tabular-nums}</style><svg width="1600" height="1000" viewBox="0 0 1600 1000"><defs>${defs}</defs>${body()}</svg>`; };

page('supply-chain', { bg: '#e9ede7', tile: '#ffffff', ink: '#17241f', mute: '#56645d', grid: '#d5dcd6', main: '#1f7264', soft: '#bcd3cb', hot: '#c4532d', on: '#ffffff' }, () => {
  const modes = [['Standard Class', 'promised in 4 days', 60.2], ['Same Day', 'promised the same day', 52.2], ['Second Class', 'promised in 2 days', 20.3], ['First Class', 'promised in 1 day, took 2', 0]];
  const regions = [60.7, 58.5, 58.5, 58.1, 58.0, 58.0, 57.5, 57.5, 57.4, 57.2, 57.2, 57.1, 57.1, 56.7, 56.7, 56.7, 56.6, 56.4, 56.3, 56.1, 55.9, 55.0, 51.9];
  const profit = [['Fishing', 756], ['Cleats', 495], ['Camping & Hiking', 427], ['Cardio Equipment', 383], ['Women’s Apparel', 350]];
  return head('More orders arrive late than on time', 'DataCo supply chain data, 180,519 order lines')
    + tile(56, 196, 470, 352, 'Arrived on time', (x, y, w) => T(x - 6, y + 194, 146, '42.7%', { w: 740, f: c.on, wide: 88 }) + R(x, y + 232, w, 26, '#ffffff40', 5) + R(x, y + 232, w * 0.427, 26, '#ffffff', 5) + T(x, y + 310, 27, 'The rest came a day or more late', { f: '#dcebe6' }), c.main)
    + tile(550, 196, 994, 352, 'On time by shipping mode', (x, y) => modes.map(([n, d, v], i) => { const t = y + 80 + i * 66; return T(x, t + 24, 27, n, { w: 620 }) + T(x, t + 52, 24, d, { f: c.mute }) + H(x + 322, t + 6, v * 8, 40, c.main) + T(x + 322 + v * 8 + (v ? 14 : 4), t + 37, 30, v ? `${v}%` : '0%', { w: 680, f: v ? c.ink : c.hot }); }).join('') + L(x + 321, y + 78, x + 321, y + 330, '#9aa8a1'))
    + tile(56, 572, 730, 372, 'Late lines by region', (x, y, w) => {
      const X = (v) => x + ((v - 50) / 12) * w, seen = {};
      return [50, 53, 56, 59, 62].map((v) => L(X(v), y + 92, X(v), y + 290, c.grid) + T(X(v), y + 330, 24, `${v}%`, { f: c.mute, a: v === 50 ? 'start' : v === 62 ? 'end' : 'middle' })).join('')
        + regions.map((v) => { const k = Math.round(v * 2.2), n = (seen[k] = (seen[k] ?? -1) + 1); return `<circle cx="${X(k / 2.2)}" cy="${y + 268 - n * 29}" r="13" fill="${c.hot}" stroke="${c.tile}" stroke-width="2"/>`; }).join('')
        + T(X(51.9), y + 226, 25, 'Canada', { a: 'middle', w: 600 }) + T(X(60.7), y + 198, 25, 'Central', { a: 'middle', w: 600 }) + T(X(60.7), y + 228, 25, 'Africa', { a: 'middle', w: 600 });
    })
    + tile(810, 572, 734, 372, 'Profit by category, thousand dollars', (x, y) => profit.map(([n, v], i) => { const t = y + 88 + i * 54; return T(x, t + 27, 27, n) + H(x + 260, t, v * 0.44, 36, i ? c.soft : c.main) + T(x + 274 + v * 0.44, t + 28, 27, v, { w: 650 }); }).join(''));
});

page('hr-analytics', { bg: '#141a24', tile: '#1e2633', ink: '#eff1f4', mute: '#a9b2bf', grid: '#38424f', main: '#f2a65e', soft: '#7f8b9c', on: '#1b1206' }, () => head('Who leaves, and when', 'IBM’s sample HR data, 1,470 employees')
  + tile(56, 196, 440, 352, 'Left the company', (x, y) => T(x - 5, y + 190, 132, '16.1%', { w: 740, f: c.on, wide: 88 }) + Array.from({ length: 50 }, (_, i) => `<circle cx="${x + 8 + (i % 25) * 15.1}" cy="${y + 230 + Math.floor(i / 25) * 22}" r="6" fill="${i < 8 ? c.on : '#1b120640'}"/>`).join('') + T(x, y + 312, 27, 'About 8 people in every 50', { f: c.on }), c.main)
  + tile(520, 196, 560, 352, 'By years at the company', (x, y, w) => { const b = w / 11; return data.hr.years.map(([v], i) => V(x + i * b + 2, y + 292 - v * 4.7, b - 5, v * 4.7, i < 2 ? c.main : c.soft) + T(x + i * b + b / 2, y + 326, 24, i === 10 ? '10+' : i, { a: 'middle', f: c.mute })).join('') + L(x, y + 293, x + w, y + 293) + T(x + b * 2 + 14, y + 148, 27, 'Over a third of people', { w: 620 }) + T(x + b * 2 + 14, y + 182, 27, 'with less than two years', { w: 620 }); })
  + tile(56, 572, 1024, 372, 'Higher with overtime at every age', (x, y, w) => {
    const X = (v) => x + 190 + (v / 70) * (w - 230);
    return T(X(22.6), y + 98, 25, 'No overtime', { a: 'middle', f: c.mute }) + T(X(64.1), y + 98, 25, 'Overtime', { a: 'middle', f: c.main, w: 620 })
      + ['18 to 25', '26 to 35', '36 to 45', '46 to 60'].map((a, i) => { const t = y + 136 + i * 62, { No: [n], Yes: [o] } = data.hr.age[a]; return T(x, t + 9, 27, `Aged ${a}`) + L(X(0), t, X(70), t, c.grid, 1) + L(X(n), t, X(o), t, c.main, 5) + `<circle cx="${X(n)}" cy="${t}" r="12" fill="${c.soft}"/><circle cx="${X(o)}" cy="${t}" r="13" fill="${c.main}"/>` + T(X(n) - 22, t + 9, 26, `${Math.round(n)}%`, { a: 'end', f: c.mute }) + T(X(o) + 24, t + 9, 26, `${Math.round(o)}%`, { w: 680 }); }).join('');
  })
  + tile(1104, 196, 440, 748, 'By job', (x, y, w) => data.hr.roles.map(([n, v], i) => { const t = y + 92 + i * 72; return T(x, t + 14, 26, n, { wide: 86 }) + T(x + w, t + 14, 26, `${v}%`, { a: 'end', w: 650 }) + R(x, t + 28, w, 12, '#ffffff12', 4) + R(x, t + 28, (v / 45) * w, 12, i ? c.soft : c.main, 4); }).join('')));

{ // Ledger's own sample entries (src/examples.ts), all dated in one month
  const E = [['Income', 92000, 1], ['Housing', -22500, 2], ['Groceries', -2570, 4], ['Travel', -850, 5], ['Dining', -1340, 6], ['Utilities', -999, 7], ['Shopping', -2830, 8], ['Health', -1480, 9], ['Dining', -1760, 10], ['Groceries', -3180, 11], ['Entertainment', -1100, 12], ['Income', 13500, 13], ['Travel', -3450, 14], ['Dining', -2020, 15], ['Utilities', -2390, 16], ['Dining', -1490, 18], ['Shopping', -5440, 19], ['Groceries', -2450, 21], ['Travel', -920, 23], ['Entertainment', -699, 24], ['Dining', -1430, 26], ['Groceries', -2200, 28]];
  const sum = {}; for (const [k, v] of E) sum[k] = (sum[k] ?? 0) + Math.abs(v);
  const income = sum.Income, spent = Object.entries(sum).filter(([k]) => k !== 'Income').sort((a, b) => b[1] - a[1]), total = spent.reduce((a, b) => a + b[1], 0);
  const limits = [['Dining', 5200], ['Travel', 5500], ['Groceries', 10500], ['Shopping', 9800], ['Housing', 22500]];
  page('ledger', { bg: '#f1f2ec', tile: '#ffffff', ink: '#10251f', mute: '#5a6a63', grid: '#dfe4dd', main: '#15705a', soft: '#a9cdbf', hot: '#c8642a', on: '#ffffff' }, () => head('Where December went', 'Ledger’s sample data, in rupees')
    + tile(56, 196, 500, 352, 'Kept this month', (x, y, w) => T(x - 4, y + 174, 112, inr(income - total), { w: 740, f: c.on, wide: 88 }) + R(x, y + 212, w, 22, '#ffffff38', 5) + R(x, y + 212, (w * (income - total)) / income, 22, '#c9f2a5', 5) + T(x, y + 282, 28, `${inr(income)} in`, { f: '#d8ebe3' }) + T(x, y + 320, 28, `${inr(total)} out`, { f: '#d8ebe3' }), '#12463a')
    + tile(580, 196, 964, 352, 'Spending by category', (x, y) => [...spent.slice(0, 5), ['Everything else', spent.slice(5).reduce((a, b) => a + b[1], 0)]].map(([k, v], i) => { const t = y + 78 + i * 43; return T(x, t + 24, 27, k) + H(x + 236, t, v * 0.0228, 30, i ? c.soft : c.main) + T(x + 250 + v * 0.0228, t + 25, 27, inr(v), { w: 640 }); }).join(''))
    + tile(56, 572, 800, 372, 'Spending calendar', (x, y, w) => {
      const by = {}; for (const [, v, d] of E) if (v < 0) by[d] = -v; const cw = w / 7, ch = 52, step = (v) => (!v ? '#eef1ec' : v < 1200 ? '#d3e8de' : v < 2500 ? '#96c9b5' : v < 6000 ? '#43947c' : '#0f5443');
      return ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d, i) => T(x + i * cw + 2, y + 88, 24, d, { f: c.mute })).join('') + Array.from({ length: 31 }, (_, i) => { const d = i + 1, k = i + 1, X = x + (k % 7) * cw, Y = y + 100 + Math.floor(k / 7) * (ch - 1), v = by[d]; return R(X, Y, cw - 5, ch - 6, step(v), 6) + T(X + 13, Y + 32, 24, d, { f: v >= 2500 ? '#fff' : c.ink, w: v ? 640 : 420 }); }).join('');
    })
    + tile(880, 572, 664, 372, 'Budgets', (x, y, w) => limits.map(([k, m], i) => { const v = sum[k], t = y + 98 + i * 54, over = v > m; return T(x, t, 26, k) + T(x + w, t, 26, over ? `${inr(v - m)} over` : `${inr(m - v)} left`, { a: 'end', w: 640, f: over ? '#a94a15' : c.ink }) + R(x, t + 12, w, 11, '#e6eae4', 4) + R(x, t + 12, w * Math.min(1, v / m), 11, over ? c.hot : c.main, 4); }).join('')));
}

page('vani-stream', { bg: '#ecdfc6', tile: '#f8f1e1', ink: '#2a211a', mute: '#6d5f4d', grid: '#d8c9ab', main: '#b5381f', soft: '#c9b796', on: '#fff4e6' }, () => {
  let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const wave = Array.from({ length: 98 }, (_, i) => { const h = 10 + Math.abs(Math.sin(i * 0.21) * Math.sin(i * 0.067 + 1)) * 150 * (0.5 + r() * 0.6); return R(88 + i * 14.6, 316 - h / 2, 7, h, i > 34 && i < 50 ? '#ffd9a8' : '#ffffff70', 3.5); }).join('');
  const subjects = ['Politics', 'Economy', 'Science & Technology', 'Sports', 'International', 'Defence & Security', 'Health', 'Environment', 'Society & Culture', 'Other'];
  const line = (x, y, w, f = c.ink) => R(x, y, w, 11, f, 3);
  return head('How a bulletin becomes an answer', 'Settings read from the project’s code')
    + tile(56, 196, 1488, 224, '', () => wave, c.main)
    + `<path d="M296 420v30M800 420v30M1304 420v30" stroke="${c.main}" stroke-width="4"/>`
    + tile(56, 450, 480, 494, 'Repeats are left out', (x, y, w) => T(x - 4, y + 172, 112, '0.85', { w: 740, f: c.main, wide: 88 }) + R(x, y + 212, w, 22, c.soft, 5) + R(x + w * 0.85, y + 212, w * 0.15, 22, c.main, 5) + T(x, y + 270, 25, 'Different', { f: c.mute }) + T(x + w, y + 270, 25, 'Identical', { a: 'end', f: c.mute }) + ['A sentence this similar to one', 'already stored is skipped, so an', 'hourly headline is kept once.'].map((t, i) => T(x, y + 344 + i * 38, 27, t)).join(''))
    + tile(560, 450, 480, 494, 'Filed under ten subjects', (x, y) => subjects.map((t, i) => R(x, y + 88 + i * 38, 14, 14, i === 9 ? c.soft : c.main, 3) + T(x + 32, y + 103 + i * 38, 27, t)).join(''))
    + tile(1064, 450, 480, 494, 'Answers name their source', (x, y, w) => line(x, y + 92, w * 0.96) + line(x, y + 122, w * 0.88) + line(x, y + 152, w * 0.55) + Array.from({ length: 5 }, (_, i) => { const t = y + 206 + i * 44; return `<circle cx="${x + 16}" cy="${t}" r="16" fill="${i ? c.soft : c.main}"/>` + T(x + 16, t + 8, 22, i + 1, { a: 'middle', w: 700, f: i ? c.ink : c.on }) + line(x + 48, t - 6, w * [0.7, 0.58, 0.74, 0.5, 0.64][i], c.soft); }).join('') + T(x, y + 446, 27, 'Up to five passages, each', {}) + T(x, y + 478, 27, 'with its date and subject', {}));
});

{ // a complete small valuation with made-up inputs, in millions
  const F0 = 100, debt = 200, shares = 50, value = (g, w, t) => { let pv = 0, f = F0; const years = []; for (let i = 1; i <= 5; i++) { f *= 1 + g; years.push(f / (1 + w) ** i); pv += f / (1 + w) ** i; } const end = (f * (1 + t)) / (w - t) / (1 + w) ** 5; return { years, end, share: (pv + end - debt) / shares }; };
  const cases = [['Bear', 0.02], ['Base', 0.07], ['Bull', 0.12]].map(([n, g]) => ({ n, g, ...value(g, 0.1, 0.03) })), base = cases[1];
  console.log('dcf', cases.map((k) => [k.n, k.share.toFixed(2)]), 'terminal share', base.end / (base.end + base.years.reduce((a, b) => a + b)));
  page('dcf-valuation', { bg: '#dfe6dc', tile: '#f8faf5', ink: '#15251c', mute: '#54645a', grid: '#d0d9cf', main: '#256446', soft: '#9dc0ac', hot: '#b5562a', on: '#ffffff' }, () => head('One company, three possible values', 'Worked example. The inputs are made up to show the method.')
    + tile(56, 196, 500, 352, 'Value of one share', (x, y, w) => { const lo = 21, hi = 42, X = (v) => x + ((v - lo) / (hi - lo)) * w; return T(x - 4, y + 176, 118, `$${base.share.toFixed(0)}`, { w: 740, f: c.on, wide: 88 }) + T(x + 206, y + 176, 28, 'in the base case', { f: '#d5e8dc' }) + L(X(cases[0].share), y + 248, X(cases[2].share), y + 248, '#ffffff66', 10, 'stroke-linecap="round"') + cases.map((k, i) => `<circle cx="${X(k.share)}" cy="${y + 248}" r="${i === 1 ? 15 : 11}" fill="#fff"/>` + T(X(k.share), y + 296, 26, k.n, { a: 'middle', f: '#fff', w: 620 }) + T(X(k.share), y + 328, 26, `$${k.share.toFixed(0)}`, { a: 'middle', f: '#d5e8dc' })).join(''); }, c.main)
    + tile(580, 196, 964, 352, 'Cash flow forecast, million dollars', (x, y, w) => {
      const X = (i) => x + 20 + i * ((w - 210) / 5), Y = (v) => y + 298 - (v - 80) * 1.9, pts = (g) => Array.from({ length: 6 }, (_, i) => [X(i), Y(F0 * (1 + g) ** i)]);
      return [100, 140].map((v) => L(X(0), Y(v), X(5), Y(v)) ).join('') + `<path d="M${pts(0.12).join('L')}L${pts(0.02).reverse().join('L')}Z" fill="${c.main}" opacity=".1"/>` + cases.map((k) => `<path d="M${pts(k.g).join('L')}" fill="none" stroke="${c.main}" stroke-width="${k.n === 'Base' ? 7 : 4}" stroke-linejoin="round"/>` + T(X(5) + 18, Y(F0 * (1 + k.g) ** 5) + 9, 27, `${k.n} ${n0(F0 * (1 + k.g) ** 5)}`, { w: 640 })).join('') + `<circle cx="${X(0)}" cy="${Y(100)}" r="10" fill="${c.ink}"/>` + [0, 1, 2, 3, 4, 5].map((i) => T(X(i), y + 332, 24, i ? `Year ${i}` : 'Now', { a: i ? 'middle' : 'start', f: c.mute })).join('');
    })
    + tile(56, 572, 930, 372, 'If the two big guesses change', (x, y) => {
      const ws = [0.08, 0.09, 0.1, 0.11, 0.12], ts = [0.02, 0.025, 0.03, 0.035], cw = 118, ox = x + 262, all = ts.flatMap((t) => ws.map((w) => value(0.07, w, t).share)), lo = Math.min(...all), hi = Math.max(...all), mix = (k) => ['#e6efe6', '#c4dccb', '#92bfa4', '#4f9070', '#1f5b3f'][Math.min(4, Math.floor(k * 5))];
      return T(x, y + 104, 25, 'Discount rate', { f: c.mute }) + ws.map((w, i) => T(ox + i * cw + cw / 2, y + 104, 25, `${(w * 100).toFixed(0)}%`, { a: 'middle', f: c.mute })).join('') + ts.map((t, j) => T(x, y + 156 + j * 56, 25, `Growth after ${(t * 100).toFixed(1)}%`, { f: c.mute }) + ws.map((w, i) => { const v = value(0.07, w, t).share, k = (v - lo) / (hi - lo + 0.001), b = w === 0.1 && t === 0.03; return R(ox + i * cw, y + 122 + j * 56, cw - 4, 52, mix(k), 5, b ? `stroke="${c.hot}" stroke-width="5"` : '') + T(ox + i * cw + cw / 2 - 2, y + 157 + j * 56, 27, `$${v.toFixed(0)}`, { a: 'middle', w: 640, f: k >= 0.6 ? '#fff' : c.ink }); }).join('')).join('');
    })
    + tile(1010, 572, 534, 372, 'Where the value comes from', (x, y, w) => { const pv = base.years.reduce((a, b) => a + b), all = pv + base.end, k = pv / all; return R(x, y + 98, w * k - 2, 84, c.soft, 6) + R(x + w * k + 2, y + 98, w * (1 - k) - 2, 84, c.main, 6) + T(x + 18, y + 151, 32, `${Math.round(k * 100)}%`, { w: 700 }) + T(x + w * k + 22, y + 151, 32, `${Math.round((1 - k) * 100)}%`, { w: 700, f: '#fff' }) + T(x, y + 226, 26, 'First five years') + T(x + w, y + 226, 26, 'Everything after', { a: 'end' }) + ['Most of the answer rests on the', 'years nobody can forecast.'].map((t, i) => T(x, y + 294 + i * 36, 27, t, { f: c.mute })).join(''); }));
}

page('fallacy-sparring-partner', { bg: '#efe5d0', tile: '#fbf6ea', ink: '#1c1916', mute: '#665c4e', grid: '#d9cdb5', main: '#1c1916', soft: '#cfc2a8', hot: '#c33a26', on: '#fbf6ea' }, () => {
  const names = [...new Set(data.nib.map(([k]) => k))].filter((k) => k !== 'near' && k !== 'negative'), nice = (k) => (k === 'burden-of-proof-shift' ? 'Burden of proof' : k === 'post-hoc' ? 'Post hoc' : k[0].toUpperCase() + k.slice(1).replaceAll('-', ' ')).replace('scotsman', 'Scotsman');
  const kind = ([k, p]) => (k === 'near' || k === 'negative' ? (p.length ? 2 : 1) : p.includes(k) ? 0 : 3), order = [...data.nib].map(kind).sort(), n = [0, 1, 2, 3].map((k) => order.filter((o) => o === k).length); console.log('nib', n);
  return head('Nib’s test: 60 messages', 'Each one labelled first, then checked with Gemini 3.1 Flash-Lite')
    + tile(56, 196, 500, 352, 'Fallacies found', (x, y) => T(x - 4, y + 200, 142, `${n[0]}`, { w: 740, f: c.on, wide: 88 }) + T(x + 172, y + 200, 44, `of ${n[0] + n[3]}`, { f: '#d8cdb8' }) + T(x, y + 270, 28, 'Every planted fallacy was caught', { f: '#e9dfcb' }) + T(x, y + 308, 28, `and ${n[1]} fair arguments left alone`, { f: '#e9dfcb' }), c.main)
    + tile(580, 196, 640, 352, 'Every message', (x, y, w) => order.map((k, i) => { const s = w / 12, X = x + (i % 12) * s, Y = y + 82 + Math.floor(i / 12) * 38; return R(X + 1, Y, s - 9, 29, k === 0 ? c.main : k === 2 ? c.hot : c.soft, 5); }).join('') + [['Fallacy, found', c.main, 0], ['Fair', c.soft, 234], ['False alarm', c.hot, 346]].map(([t, f, X]) => R(x + X, y + 293, 22, 22, f, 5) + T(x + X + 34, y + 313, 26, t)).join(''))
    + R(1244, 196, 300, 352, '#f6f0e4', 10) + `<image href="${img('nib')}" x="1246" y="224" width="296" height="296"/>`
    + tile(56, 572, 960, 372, 'Eighteen kinds, two of each', (x, y, w) => names.map((k, i) => { const X = x + Math.floor(i / 6) * (w / 3 + 4), Y = y + 104 + (i % 6) * 45; return R(X, Y - 18, 10, 20, c.main, 2) + R(X + 14, Y - 18, 10, 20, c.main, 2) + T(X + 38, Y, 25, nice(k)); }).join(''))
    + tile(1040, 572, 504, 372, 'The one false alarm', (x, y) => ['“Did you change the', 'report, and if so, why?”'].map((t, i) => T(x, y + 118 + i * 44, 35, t, { w: 640 })).join('') + L(x, y + 200, x + 440, y + 200, c.grid) + ['Marked as a loaded question.', 'It is a fair one. Players can', 'dispute a mark like this.'].map((t, i) => T(x, y + 246 + i * 37, 27, t, { f: i ? c.mute : c.hot, w: i ? 450 : 620 })).join(''));
});

page('needle', { bg: '#0d0b0b', tile: '#1c1817', ink: '#f7f0ec', mute: '#b3a69f', grid: '#3a312e', main: '#ff5c3d', soft: '#5d4a44', on: '#220a04' }, () => `<image href="${img('needle-start')}" x="56" y="48" width="1488" height="541" preserveAspectRatio="xMidYMid slice"/>`
  + tile(56, 613, 730, 339, 'From a mood to a playlist', (x, y, w) => { const st = [['Ask', 'in plain words'], ['Pick', 'in two passes'], ['Check', 'your library'], ['Save', 'in one batch']], g = w / 4; return L(x + 22, y + 142, x + g * 3 + 22, y + 142, c.main, 4) + st.map(([a, b], i) => `<circle cx="${x + i * g + 22}" cy="${y + 142}" r="22" fill="${i === 2 ? c.main : c.tile}" stroke="${c.main}" stroke-width="4"/>` + T(x + i * g, y + 214, 25, a, { w: 650 }) + T(x + i * g, y + 248, 24, b, { f: c.mute })).join('') + T(x, y + 304, 25, 'A song you do not own cannot get in.', { f: c.mute }); })
  + tile(810, 613, 355, 339, 'Songs in a draft', (x, y) => T(x - 3, y + 178, 112, '1–30', { w: 740, f: c.on, wide: 88 }) + T(x, y + 246, 26, 'Each with a note on why', { f: c.on }) + T(x, y + 280, 26, 'it was picked', { f: c.on }), c.main)
  + tile(1189, 613, 355, 339, 'Drafts remembered', (x, y) => T(x - 3, y + 178, 112, '25', { w: 740, wide: 88 }) + T(x, y + 246, 26, 'So a repeated prompt', { f: c.mute }) + T(x, y + 280, 26, 'brings new songs', { f: c.mute })));

page('live-dashboards', { bg: '#0e141a', tile: '#18212a', ink: '#eef2ef', mute: '#9fadb5', grid: '#33404a', main: '#4fb3c0', soft: '#3c5561', hot: '#f2914a', on: '#06191c' }, () => {
  const b = data.bikes, a = data.alerts, tr = data.traffic, ny = (t, o) => new Intl.DateTimeFormat('en-GB', { timeZone: 'America/New_York', ...o }).format(t), when = b.at * 1000;
  const pts = b.stations, k = Math.cos((40.72 * Math.PI) / 180), la = pts.map((p) => p[0]), lo = pts.map((p) => p[1]), [x0, x1, y0, y1] = [Math.min(...lo), Math.max(...lo), Math.min(...la), Math.max(...la)], box = [84, 270, 470, 560], sc = Math.min(box[2] / ((x1 - x0) * k), box[3] / (y1 - y0));
  const ramp = ['#4a5a65', '#2f7d90', '#4fb3c0', '#a9dfdc', '#f2fff6'], cls = (n) => (n === 0 ? 0 : n <= 5 ? 1 : n <= 12 ? 2 : n <= 22 ? 3 : 4), px = (p) => [box[0] + (box[2] - (x1 - x0) * k * sc) / 2 + (p[1] - x0) * k * sc, box[1] + (y1 - p[0]) * sc];
  const sev = [['Extreme', 'Extreme'], ['Severe', 'Severe'], ['Moderate', 'Moderate'], ['Minor', 'Minor'], ['Not rated', 'Unknown']], days = Math.floor((when - Date.parse(`${tr.last}-05:00`)) / 864e5);
  return head('Three public feeds, one reading', `Read on ${ny(when, { day: 'numeric', month: 'long', year: 'numeric' })} at ${ny(when, { hour: '2-digit', minute: '2-digit' })}, New York time`)
    + tile(56, 196, 540, 748, 'Bikes at each station', () => [...pts].sort((p, q) => p[2] - q[2]).map((p) => { const [x, y] = px(p); return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${2.6 + cls(p[2]) * 0.4}" fill="${ramp[cls(p[2])]}"/>`; }).join('') + ['0', '1–5', '6–12', '13–22', '23+'].map((t, i) => `<circle cx="${98 + [0, 62, 160, 270, 394][i]}" cy="902" r="10" fill="${ramp[i]}"/>` + T(115 + [0, 62, 160, 270, 394][i], 911, 25, t)).join(''))
    + tile(620, 196, 440, 352, 'Bikes to rent', (x, y, w) => T(x - 4, y + 176, 112, n0(b.bikes), { w: 740, f: c.on, wide: 86 }) + R(x, y + 214, w, 24, '#ffffff55', 5) + R(x, y + 214, (w * b.electric) / b.bikes, 24, c.on, 5) + T(x, y + 284, 27, `${n0(b.electric)} are electric`, { f: c.on, w: 600 }) + T(x, y + 320, 27, `at ${n0(pts.length)} stations`, { f: c.on }), c.main)
    + tile(1084, 196, 460, 352, 'Stations to avoid', (x, y, w) => [['With no bikes', b.noBikes], ['With no free dock', b.noDocks]].map(([t, v], i) => T(x, y + 144 + i * 126, 76, v, { w: 720, wide: 90 }) + T(x + 168, y + 138 + i * 126, 28, t, { f: c.mute }) + (i ? '' : L(x, y + 182, x + w, y + 182))).join(''))
    + tile(620, 572, 440, 372, 'City traffic', (x, y) => T(x - 3, y + 158, 92, `${days} days`, { w: 740, f: c.hot, wide: 88 }) + T(x, y + 204, 28, 'since the last reading', { w: 600 }) + ['The feed has stopped, so the', 'report says so and does not', `show old speeds for ${tr.links} roads.`].map((t, i) => T(x, y + 264 + i * 36, 26, t, { f: c.mute })).join(''))
    + tile(1084, 572, 460, 372, 'US weather alerts', (x, y, w) => T(x - 3, y + 146, 84, a.total, { w: 740, wide: 88 }) + T(x + 158, y + 146, 28, 'active', { f: c.mute }) + sev.map(([t, id], i) => { const s = y + 172 + i * 38, v = a.severity[id] ?? 0; return T(x, s + 23, 26, t) + H(x + 138, s, Math.max(4, v * 0.7), 28, i < 2 ? c.hot : c.soft) + T(x + 152 + Math.max(4, v * 0.7), s + 24, 26, v, { w: 650 }); }).join(''));
});

{ // read from the public demo on 28 December 2026: simulated bidders, play money
  const bids = [[0, 14500], [1.98, 14700], [4.07, 14950], [7.4, 15950]], paddles = [['668', 'ishaan77'], ['491', 'the_kolkata_shelf'], ['940', 'farhan_s']];
  page('auction-system', { bg: '#0b2d24', tile: '#f0f5ef', ink: '#10241d', mute: '#53665d', grid: '#d3ded5', main: '#1c7d5f', soft: '#a8cdbd', hot: '#ffb81c', on: '#f4f8f3' }, () => `<image href="${img('auction-lot')}" x="56" y="56" width="690" height="516" preserveAspectRatio="xMidYMid slice" clip-path="url(#lot)"/>`
    + T(802, 100, 28, 'Closes in 2:32', { f: '#d2e3da' }) + T(1544, 100, 26, 'Live demo, play money', { f: '#9fbdb0', a: 'end' }) + T(800, 168, 54, 'Brass-horn', { w: 700, f: c.on, wide: 116 }) + T(800, 230, 54, 'gramophone, 1930s', { w: 700, f: c.on, wide: 116 }) + T(796, 344, 108, '₹15,950', { w: 780, f: c.on, wide: 116 }) + T(802, 392, 28, '3 bids, led by farhan_s', { f: '#d2e3da' })
    + paddles.map(([n], i) => { const x = 806 + i * 128, up = i === 2, y = up ? 432 : 466; return (up ? R(x + 40, y + 84, 14, 56, '#d8a35c') : R(x + 40, y + 84, 14, 22, '#d8a35c')) + R(x, y, 94, 88, up ? c.hot : '#f4f8f3', 26) + T(x + 47, y + 58, 36, n, { a: 'middle', w: 760, wide: 108 }); }).join('')
    + tile(56, 604, 690, 340, 'How the price moved', (x, y, w) => { const X = (t) => x + (t / 7.4) * (w - 128), Y = (v) => y + 270 - ((v - 14500) / 1500) * 170; let d = `M${X(0)} ${Y(14500)}`; bids.slice(1).forEach(([t, v]) => { d += `H${X(t)}V${Y(v)}`; }); return `<path d="${d}V${Y(14500)}Z" fill="${c.soft}" opacity=".45"/><path d="${d}" fill="none" stroke="${c.main}" stroke-width="6" stroke-linejoin="round"/>` + bids.slice(1).map(([t, v]) => `<circle cx="${X(t)}" cy="${Y(v)}" r="10" fill="${c.main}" stroke="${c.tile}" stroke-width="3"/>`).join('') + T(X(7.4) + 20, Y(15950) + 10, 27, '₹15,950', { w: 680 }) + T(x, Y(14500) - 16, 25, '₹14,500', { f: c.mute }) + T(x, y + 310, 24, '9:27 pm', { f: c.mute }) + T(X(7.4), y + 310, 24, '9:34 pm', { a: 'middle', f: c.mute }); })
    + tile(770, 604, 774, 340, 'Three servers, one result', (x, y, w) => [['Server 1', 4257, 4], ['Server 2', 4256, 4], ['Server 3', 4255, 5]].map(([n, k, o], i) => { const X = x + i * (w / 3 + 5); return `<circle cx="${X + 10}" cy="${y + 107}" r="10" fill="${c.main}"/>` + T(X + 32, y + 117, 28, n, { w: 660 }) + T(X, y + 188, 54, n0(k), { w: 740 }) + T(X, y + 224, 25, 'logical clock', { f: c.mute }) + T(X, y + 262, 25, `${o} connections`, { f: c.mute }) + (i === 2 ? R(X - 2, y + 280, 158, 38, c.hot, 7) + T(X + 77, y + 308, 25, 'Coordinator', { a: 'middle', w: 640 }) : ''); }).join(''))
    , '<clipPath id="lot"><rect x="56" y="56" width="690" height="516" rx="10"/></clipPath>');
}

const want = process.argv.slice(2), dir = at('../public/content/projects/'); mkdirSync(dir, { recursive: true });
const browser = await chromium.launch(), context = await browser.newContext({ viewport: { width: 1600, height: 1000 } });
await Promise.all(Object.entries(out).filter(([n]) => !want.length || want.includes(n)).map(async ([name, html]) => {
  const p = await context.newPage(); await p.setContent(html); await p.evaluate(() => document.fonts.ready);
  const png = (await p.screenshot()).toString('base64');
  const webp = await p.evaluate(async (b) => { const i = new Image(); i.src = `data:image/png;base64,${b}`; await i.decode(); const k = document.createElement('canvas'); k.width = 1600; k.height = 1000; k.getContext('2d').drawImage(i, 0, 0); return k.toDataURL('image/webp', 0.9).split(',')[1]; }, png);
  const over = await p.evaluate(() => [...document.querySelectorAll('text')].filter((t) => { const b = t.getBBox(); return b.x < 40 || b.x + b.width > 1560 || b.y + b.height > 990; }).map((t) => t.textContent));
  writeFileSync(`${dir}${name}.webp`, Buffer.from(webp, 'base64')); console.log(name, Math.round((webp.length * 0.75) / 1024), 'KB', over.length ? `outside the edge: ${over}` : '');
}));
await browser.close();
