/**
 * The access card's print, 512 x 804 units: a white PVC card like the ones agencies issue. Photograph, name, role, a few
 * plain fields, a contact chip, and a bar code that really reads as the email address. The mark and the name on it are the
 * site's own; no agency's emblem is used.
 */
import type { Identity } from '../shared/contract';
import { FONT } from './util';

type C = CanvasRenderingContext2D;
export const W = 512, H = 804;
const INK = '#10141c', GREY = '#4a515d', NAVY = '#0c1a33', RED = '#d8431f', PAPER = '#fbfbf9', X = 40;
const T = Math.PI * 2;
export const PHOTO = [X, 172, W - X * 2, 262] as const;
const CHIP = [X, 634, 82, 64] as const;

export function wrap(c: C, text: string, width: number): string[] {
  const out: string[] = []; let row = '';
  for (const word of text.split(/\s+/)) { const next = row ? `${row} ${word}` : word; if (row && c.measureText(next).width > width) { out.push(row); row = word; } else row = next; }
  if (row) out.push(row);
  return out;
}
const font = (c: C, px: number, weight: number) => { c.font = `${weight} ${px}px ${FONT}`; };

/** the site's mark: the ring of light around the hole and the disc across it, in two strokes */
function mark(c: C, x: number, y: number, r: number, ring: string, bar: string) {
  c.save(); c.translate(x, y); c.lineCap = 'round';
  c.strokeStyle = ring; c.lineWidth = r * 0.2; c.beginPath(); c.arc(0, 0, r * 0.72, 0, T); c.stroke();
  c.rotate(-0.36); c.strokeStyle = bar; c.lineWidth = r * 0.17; c.beginPath(); c.moveTo(-r * 1.25, 0); c.lineTo(r * 1.25, 0); c.stroke(); c.restore();
}
function card(c: C) {
  c.fillStyle = PAPER; c.fillRect(0, 0, W, H);
  // security print: hairline waves, only visible close up
  c.strokeStyle = 'rgba(36,62,110,.075)'; c.lineWidth = 0.9;
  for (let k = 0; k < 46; k++) { c.beginPath(); for (let x = 0; x <= W; x += 8) { const y = 420 + k * 9 + Math.sin(x * 0.021 + k * 0.32) * 11; if (x) c.lineTo(x, y); else c.moveTo(x, y); } c.stroke(); }
}
function head(c: C) {
  c.fillStyle = NAVY; c.fillRect(0, 0, W, 146); c.fillStyle = RED; c.fillRect(0, 146, W, 6);
  mark(c, X + 19, 118, 16, '#fff', '#ff6a3d');
  c.fillStyle = '#fff'; c.textAlign = 'left'; c.textBaseline = 'middle'; font(c, 27, 650); c.fillText('The Listening Post', X + 52, 119);
  c.fillStyle = '#05080f'; c.beginPath(); c.roundRect(W / 2 - 58, 26, 116, 26, 13); c.fill();
}
const field = (c: C, label: string, value: string, x: number, y: number, w: number) => { font(c, 17, 540); c.fillStyle = GREY; c.fillText(label, x, y); font(c, 22, 640); c.fillStyle = INK; c.fillText(value, x, y + 25, w); };

const CODE128 = '212222222122222221121223121322131222122213122312132212221213221312231212112232122132122231113222123122123221223211221132221231213212223112312131311222321122321221312212322112322211212123212321232121111323131123131321112313132113132311211313231113231311112133112331132131113123113321133121313121211331231131213113213311213131311123311321331121312113312311332111314111221411431111111224111422121124121421141122141221112214112412122114122411142112142211241211221114413111241112134111111242121142121241114212124112124211411212421112421211212141214121412121111143111341131141114113114311411113411311113141114131311141411131211412211214211232'.match(/.{6}/g)!;
/** Code 128, set B */
function barcode(c: C, text: string, x: number, y: number, w: number, h: number) {
  const v = [104, ...[...text].map((ch) => ch.charCodeAt(0) - 32)]; v.push(v.reduce((a, b, i) => a + b * Math.max(1, i), 0) % 103);
  const bars = v.map((k) => CODE128[k]).join('') + '2331112', n = [...bars].reduce((a, b) => a + +b, 0), u = w / n; let at = x;
  c.fillStyle = '#000'; [...bars].forEach((b, i) => { if (i % 2 === 0) c.fillRect(at, y, +b * u, h); at += +b * u; });
}
function chip(c: C) {
  const [x, y, w, h] = CHIP; c.fillStyle = '#d9b566'; c.beginPath(); c.roundRect(x, y, w, h, 11); c.fill();
  c.strokeStyle = 'rgba(74,50,10,.75)'; c.lineWidth = 1.8; c.beginPath(); c.roundRect(x + w * 0.33, y + h * 0.26, w * 0.34, h * 0.48, 7);
  for (const k of [0.26, 0.5, 0.74]) { c.moveTo(x, y + h * k); c.lineTo(x + w * 0.33, y + h * k); c.moveTo(x + w * 0.67, y + h * k); c.lineTo(x + w, y + h * k); }
  c.moveTo(x + w / 2, y); c.lineTo(x + w / 2, y + h * 0.26); c.moveTo(x + w / 2, y + h * 0.74); c.lineTo(x + w / 2, y + h); c.stroke();
}

export function drawFront(c: C, me: Identity, photo: HTMLImageElement | null, scene: HTMLImageElement | null) {
  card(c); head(c);
  const [x, y, w, h] = PHOTO; c.fillStyle = '#05060a'; c.fillRect(x, y, w, h);
  const img = photo ?? scene;
  if (img) {
    const k = Math.max(w / img.width, h / img.height) * (photo ? 1 : 1.12), sw = w / k, sh = h / k;
    c.drawImage(img, photo ? (img.width - sw) / 2 : Math.min(img.width - sw, img.width * 0.2), photo ? (img.height - sh) * 0.3 : img.height - sh, sw, sh, x, y, w, h);
  }
  c.textAlign = 'left'; c.textBaseline = 'alphabetic';
  let px = 64; do font(c, --px, 720); while (c.measureText(me.name).width > w && px > 30);
  c.fillStyle = INK; c.fillText(me.name, x - 2, 502);
  font(c, 25, 500); c.fillStyle = '#2b3240'; wrap(c, me.role, w).slice(0, 2).forEach((l, i) => c.fillText(l, x, 540 + i * 31));
  c.fillStyle = 'rgba(16,20,28,.2)'; c.fillRect(x, 604, w, 1.4);
  chip(c);
  if (me.location) field(c, 'Based in', me.location, x + 112, 650, w - 112);
  if (me.email) field(c, 'Email', me.email, x + 112, 704, w - 112);
  c.fillStyle = RED; c.fillRect(0, H - 26, W, 26); c.fillStyle = NAVY; c.fillRect(0, H - 26, W * 0.62, 26);
}
export function drawBack(c: C, me: Identity) {
  card(c); c.fillStyle = '#05080f'; c.beginPath(); c.roundRect(W / 2 - 58, 26, 116, 26, 13); c.fill();
  const g = c.createLinearGradient(0, 92, 0, 188); g.addColorStop(0, '#0c0b0b'); g.addColorStop(0.5, '#221f1e'); g.addColorStop(1, '#0c0b0b'); c.fillStyle = g; c.fillRect(0, 92, W, 96);
  c.textAlign = 'left'; c.textBaseline = 'alphabetic'; c.fillStyle = INK; font(c, 25, 500);
  wrap(c, me.line || me.bio[0] || '', W - X * 2).slice(0, 5).forEach((l, i) => c.fillText(l, X, 246 + i * 35));
  if (me.email) {
    c.fillStyle = '#fff'; c.fillRect(X - 12, 474, W - X * 2 + 24, 132); barcode(c, me.email, X, 486, W - X * 2, 84);
    font(c, 19, 560); c.fillStyle = INK; c.textAlign = 'center'; c.fillText(me.email, W / 2, 595, W - X * 2); c.textAlign = 'left';
    font(c, 19, 480); c.fillStyle = GREY; wrap(c, 'If you find this card, please write to the address above.', W - X * 2).forEach((l, i) => c.fillText(l, X, 646 + i * 26));
  }
  mark(c, X + 19, 732, 15, NAVY, RED); font(c, 20, 640); c.fillStyle = INK; c.textBaseline = 'middle'; c.fillText('The Listening Post', X + 48, 733);
}
/** green: how rough; blue: how metallic */
export function drawFoil(c: C, side: 'front' | 'back') {
  c.fillStyle = side === 'front' ? 'rgb(0,104,0)' : 'rgb(0,120,0)'; c.fillRect(0, 0, W, H);
  if (side === 'back') { c.fillStyle = 'rgb(0,70,0)'; c.fillRect(0, 92, W, 96); return; }
  const [x, y, w, h] = CHIP; c.fillStyle = 'rgb(0,64,255)'; c.beginPath(); c.roundRect(x, y, w, h, 11); c.fill();
}
