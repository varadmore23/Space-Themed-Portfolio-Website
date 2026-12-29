/**
 * Original manga jackets. Drawn in millimetres as one sheet laid flat, outside up: front | spine | back.
 * These volumes are bound on the right, as the originals would be, so the spine sits at the right edge of the front.
 */
import type { Manga } from '../shared/contract';
import type { MangaView } from '../shared/store';
import { type Ctx, type Stretch, block, fit, font, hash, inkOn, loadImage, mix, rng, wear } from './art';

export const COVER_W = 128;
export const COVER_H = 182;
/** cover size of this volume in mm */
export const sizeOf = (m: Manga): [number, number] => m.sizeMm ?? [COVER_W, COVER_H];
/** width of the flat sheet for a height of 1 */
export const sheetRatio = (m: Manga) => (sizeOf(m)[0] * 2 + m.spineMm) / sizeOf(m)[1];

interface Art { a: string; ink: string; hot: string; r: () => number }
type Draw = (c: Ctx, art: Art) => void;
const W = COVER_W, H = COVER_H;
const disc = (c: Ctx, x: number, y: number, r: number) => { c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };
const poly = (c: Ctx, pts: number[]) => { c.beginPath(); for (let i = 0; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]); c.closePath(); c.fill(); };
/** Printer's screentone: dots whose size follows `f` in 0..1. */
function tone(c: Ctx, x0: number, y0: number, w: number, h: number, step: number, f: (x: number, y: number) => number) {
  for (let j = 0; j * step <= h; j++) for (let i = 0; i * step <= w; i++) {
    const x = x0 + (i + (j % 2) / 2) * step, y = y0 + j * step, v = f((x - x0) / w, (y - y0) / h);
    if (v > 0.06) { c.beginPath(); c.arc(x, y, step * 0.62 * Math.min(1, v), 0, 7); c.fill(); }
  }
}

const lighthouse: Draw = (c, { a, ink, hot }) => {
  c.fillStyle = ink; c.fillRect(0, 62, W, H - 62);
  c.fillStyle = a; poly(c, [70, 92, 0, 66, 0, 106]); c.fillStyle = hot; poly(c, [70, 92, W, 72, W, 120]);
  c.fillStyle = a; poly(c, [61, 100, 79, 100, 86, 168, 54, 168]);
  c.fillStyle = ink; for (const y of [112, 132, 152]) poly(c, [59.5 - (y - 100) * 0.09, y, 80.5 + (y - 100) * 0.09, y, 81.5 + (y - 100) * 0.09, y + 8, 58.5 - (y - 100) * 0.09, y + 8]);
  c.fillStyle = a; c.fillRect(57, 97, 26, 2.5); c.fillRect(63, 86, 14, 11); poly(c, [61, 86, 79, 86, 70, 77]);
  c.fillStyle = ink; c.fillRect(66, 88, 8, 8); c.fillStyle = hot; disc(c, 70, 92, 3);
  // the sea, ruled like an account book
  c.strokeStyle = a; c.lineWidth = 0.4; for (let y = 160; y < H; y += 3.6) { c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); }
};
const waves: Draw = (c, { a, ink, hot }) => {
  c.fillStyle = hot; disc(c, 88, 86, 17);
  for (let k = 0; k < 6; k++) {
    const y = 96 + k * 15;
    c.fillStyle = k % 2 ? mix(a, '#000000', 0.18) : ink; c.beginPath(); c.moveTo(0, H);
    for (let x = 0; x <= W; x += 1) { const p = (x + k * 17) % 43 / 43; c.lineTo(x, y - Math.pow(Math.sin(p * Math.PI), 0.6) * 11 * (p < 0.7 ? 1 : 0.75) + k); }
    c.lineTo(W, H); c.fill();
    c.strokeStyle = k % 2 ? ink : a; c.lineWidth = 0.55;
    for (let q = 1; q < 4; q++) { c.beginPath(); for (let x = 0; x <= W; x += 1) { const p = (x + k * 17) % 43 / 43; const yy = y + q * 2.7 - Math.pow(Math.sin(p * Math.PI), 0.6) * 11 * (1 - q * 0.17) + k; if (p < 0.01) c.moveTo(x, yy); else c.lineTo(x, yy); } c.stroke(); }
  }
  c.fillStyle = ink; c.fillRect(33.4, 74, 1.2, 34); poly(c, [26, 108, 42, 108, 39, 113, 29, 113]);
  c.strokeStyle = hot; c.lineWidth = 1; for (let q = 1; q < 4; q++) { c.beginPath(); c.arc(34, 74, q * 4.4, -0.9, 0.9); c.stroke(); c.beginPath(); c.arc(34, 74, q * 4.4, 2.24, 4.04); c.stroke(); }
};
const crows: Draw = (c, { a, ink, hot, r }) => {
  c.fillStyle = ink; disc(c, 70, 104, 47); c.fillStyle = a;
  const crow = (x: number, y: number, s: number, f = 1) => { c.save(); c.translate(x, y); c.scale(s * f, s); c.beginPath(); c.moveTo(-12, 3); c.quadraticCurveTo(-4, -4, 2, -6); c.quadraticCurveTo(5, -11, 9, -9); c.lineTo(15, -7); c.lineTo(10, -5.5); c.quadraticCurveTo(10, 3, 1, 5); c.lineTo(-13, 7.5); c.closePath(); c.fill(); c.fillRect(-0.4, 4, 0.8, 5); c.fillRect(3, 3.4, 0.8, 5.4); c.restore(); };
  c.fillRect(0, 138, W, 1.3); c.fillRect(0, 153, W, 1.3);
  crow(38, 129.2, 1); crow(64, 129.2, 1.05, -1); crow(91, 129.2, 0.95); crow(54, 145, 0.85); crow(102, 145, 0.85, -1);
  c.fillStyle = hot; crow(78, 98, 2.1); c.fillStyle = ink; disc(c, 93, 81.5, 0.9);
  c.fillStyle = ink; tone(c, 0, 158, W, 26, 2.6, (_, y) => y * 0.8); void r;
};
const umbrella: Draw = (c, { a, ink, hot, r }) => {
  c.strokeStyle = ink; c.lineWidth = 0.55; for (let i = 0; i < 230; i++) { const x = r() * 150, y = 50 + r() * 130, l = 4 + r() * 12; c.beginPath(); c.moveTo(x, y); c.lineTo(x - l * 0.22, y + l); c.stroke(); }
  const x = 66, y = 118, R = 42; c.fillStyle = a; poly(c, [x - R, y, x + R, y, x + R - 9, H, x - R - 9, H]);
  c.fillStyle = hot; c.beginPath(); c.arc(x, y, R, Math.PI, 0); for (let k = 4; k > 0; k--) { const xx = x - R + (k - 0.5) * (R / 2); c.arc(xx, y, R / 4, 0, Math.PI, true); } c.fill();
  c.strokeStyle = a; c.lineWidth = 0.8; for (const k of [-0.5, 0, 0.5]) { c.beginPath(); c.moveTo(x, y - R); c.quadraticCurveTo(x + k * R * 1.12, y - R * 0.6, x + k * R, y - 1); c.stroke(); }
  c.fillStyle = ink; c.fillRect(x - 0.8, y - R - 4, 1.6, R + 46); c.strokeStyle = ink; c.lineWidth = 1.8; c.beginPath(); c.arc(x + 4, y + 42, 4.8, 0, Math.PI); c.stroke();
  c.fillRect(0, 174, W, 0.8); c.beginPath(); c.ellipse(x + 3, 174, 26, 2.1, 0, 0, 7); c.fill();
};
const kiln: Draw = (c, { a, ink, hot }) => {
  for (let k = 0; k < 9; k++) {
    const on = k === 4, x = 25 + (k % 3) * 39, y = 86 + Math.floor(k / 3) * 34;
    c.fillStyle = on ? ink : hot; c.beginPath(); c.arc(x, y, 16.5, Math.PI, 0); c.lineTo(x + 16.5, y + 13); c.lineTo(x - 16.5, y + 13); c.fill();
    c.fillStyle = on ? a : mix(hot, a, 0.6); c.beginPath(); c.arc(x, y + 4, 8, Math.PI, 0); c.lineTo(x + 8, y + 13); c.lineTo(x - 8, y + 13); c.fill();
    if (on) { c.fillStyle = ink; c.beginPath(); c.moveTo(x - 3, y + 13); c.quadraticCurveTo(x - 7, y + 7, x - 2, y + 3); c.lineTo(x + 2, y + 3); c.quadraticCurveTo(x + 7, y + 7, x + 3, y + 13); c.fill(); }
  }
  c.fillStyle = hot; tone(c, 0, 52, W, 18, 2.4, (_, y) => (1 - y) * 0.75);
};
const platform: Draw = (c, { ink, hot }) => {
  c.fillStyle = ink; poly(c, [0, 182, 0, 118, 60, 92, 68, 92, W, 118, W, 182]);
  c.fillStyle = hot; c.beginPath(); c.roundRect(36, 70, 56, 74, [13, 13, 3, 3]); c.fill();
  c.fillStyle = ink; c.beginPath(); c.roundRect(41, 80, 21, 25, 3); c.roundRect(66, 80, 21, 25, 3); c.fill(); c.fillRect(36, 113, 56, 3.4);
  c.beginPath(); c.arc(64, 97, 33, 0, 7); c.lineWidth = 0; disc(c, 46, 128, 4.4); disc(c, 82, 128, 4.4); c.fillStyle = hot; disc(c, 46, 128, 2.2); disc(c, 82, 128, 2.2);
  c.strokeStyle = hot; c.lineWidth = 1.6; c.beginPath(); c.moveTo(47, 144); c.lineTo(14, 182); c.moveTo(81, 144); c.lineTo(114, 182); c.stroke();
  c.lineWidth = 1; for (let k = 0; k < 6; k++) { const y = 149 + k * k * 1.05 + k, s = (y - 144) * 0.87; c.beginPath(); c.moveTo(45 - s, y); c.lineTo(83 + s, y); c.stroke(); }
  c.fillStyle = ink; c.fillRect(52, 72.5, 24, 5.4); c.fillStyle = hot; c.textAlign = 'center'; font(c, 5, 800, 'expanded'); c.fillText('0', 64, 77); c.textAlign = 'left';
};
const tanuki: Draw = (c, { a, ink, hot }) => {
  c.lineJoin = 'round'; c.fillStyle = ink; c.beginPath(); c.moveTo(38, 88); c.lineTo(41, 68); c.lineTo(54, 76); c.quadraticCurveTo(64, 73, 74, 76); c.lineTo(87, 68); c.lineTo(90, 88);
  c.bezierCurveTo(98, 104, 106, 118, 105, 138); c.bezierCurveTo(104, 166, 24, 166, 23, 138); c.bezierCurveTo(22, 118, 30, 104, 38, 88); c.fill();
  c.fillStyle = a; c.beginPath(); c.ellipse(50, 95, 9.5, 6.4, 0.5, 0, 7); c.ellipse(78, 95, 9.5, 6.4, -0.5, 0, 7); c.fill();
  c.fillStyle = hot; disc(c, 51, 95, 2.6); disc(c, 77, 95, 2.6); c.fillStyle = a; c.beginPath(); c.ellipse(64, 104, 3.4, 2.4, 0, 0, 7); c.fill();
  c.fillStyle = hot; c.beginPath(); c.arc(64, 136, 23, 0, 7); c.fill(); c.fillStyle = ink; c.beginPath(); c.arc(64, 136, 18, 0.2, 2.9); c.fill();
  c.strokeStyle = a; c.lineWidth = 1.5; c.lineCap = 'round'; c.beginPath(); c.moveTo(32, 118); c.bezierCurveTo(27, 128, 28, 142, 34, 149); c.moveTo(37, 112); c.lineTo(35.6, 114.6); c.stroke(); c.lineCap = 'butt';
};
const machines: Draw = (c, { a, ink, hot }) => {
  c.save(); c.beginPath(); c.rect(0, 58, W, H - 58); c.clip();
  const gear = (x: number, y: number, r: number, n: number, col: string, hub: string) => { c.fillStyle = col; c.beginPath(); for (let i = 0; i < n * 4; i++) { const t = (i / (n * 4)) * Math.PI * 2, R = i % 4 < 2 ? r : r * 0.87; c.lineTo(x + Math.cos(t) * R, y + Math.sin(t) * R); } c.closePath(); c.fill(); c.fillStyle = hub; disc(c, x, y, r * 0.62); c.fillStyle = col; disc(c, x, y, r * 0.22); for (let k = 0; k < 5; k++) { c.save(); c.translate(x, y); c.rotate((k / 5) * Math.PI * 2); c.fillRect(-r * 0.05, 0, r * 0.1, r * 0.7); c.restore(); } };
  gear(36, 152, 45, 22, ink, a); gear(96, 101, 31, 15, hot, a); gear(112, 158, 23, 11, ink, a); c.restore();
  c.strokeStyle = ink; c.lineWidth = 0.7; c.beginPath(); c.moveTo(0, 58); c.lineTo(W, 58); c.stroke();
};
const street: Draw = (c, { a, ink, hot, r }) => {
  c.fillStyle = hot; disc(c, 94, 72, 10); c.fillStyle = ink;
  poly(c, [0, 84, 34, 97, 34, 182, 0, 182]); poly(c, [W, 88, 98, 100, 98, 182, W, 182]);
  c.fillStyle = a; for (let k = 0; k < 4; k++) { c.fillRect(6, 98 + k * 19, 8, 11); c.fillRect(20, 103 + k * 18, 7, 9); c.fillRect(106, 106 + k * 18, 6, 9); }
  c.fillStyle = hot; c.fillRect(20, 121, 7, 9);
  c.fillStyle = mix(a, ink, 0.82);
  for (const [x, y, s] of [[66, 156, 1.35], [48, 138, 0.75], [84, 134, 0.65]] as const) { c.save(); c.translate(x, y); c.scale(s, s); c.beginPath(); c.arc(0, -12, 9, Math.PI, 0); c.lineTo(9, 12); for (let k = 3; k > 0; k--) c.arc(-9 + (k - 0.5) * 6, 12, 3, 0, Math.PI, k % 2 === 0); c.closePath(); c.fill(); c.fillStyle = a; disc(c, -3, -12, 1.3); disc(c, 3.4, -12, 1.3); c.fillStyle = mix(a, ink, 0.82); c.restore(); }
  c.strokeStyle = ink; c.lineWidth = 1.5; c.beginPath(); c.moveTo(0, 66); c.bezierCurveTo(24, 58, 38, 74, 62, 62); c.stroke(); c.fillStyle = hot; for (let i = 0; i < 9; i++) { const x = 5 + i * 6.4, y = 64 + (r() - 0.5) * 7; for (let p = 0; p < 5; p++) disc(c, x + Math.cos(p * 1.257) * 1.5, y + Math.sin(p * 1.257) * 1.5, 1.15); }
};

/** A straw hat on a post, a small ship and a very large sea. */
const voyage: Draw = (c, { a, ink, hot, r }) => {
  tone(c, 0, 62, W, 50, 2.6, (_x, y) => (112 - y) / 95);
  c.fillStyle = hot; disc(c, 86, 88, 15);
  c.fillStyle = ink; c.save(); c.translate(37, 116); c.rotate(-0.07);
  poly(c, [-25, 0, 24, 0, 18, 11, -18, 11]); c.fillRect(-1, -42, 2, 43);
  c.beginPath(); c.moveTo(2, -40); c.quadraticCurveTo(29, -27, 20, -6); c.lineTo(2, -6); c.fill();
  c.beginPath(); c.moveTo(-2, -34); c.quadraticCurveTo(-21, -20, -17, -6); c.lineTo(-2, -6); c.fill();
  c.fillStyle = hot; poly(c, [1, -42, 14, -46, 1, -50]); c.restore();
  for (let k = 0; k < 7; k++) {
    const y = 122 + k * 9.5; c.fillStyle = k % 2 ? mix(a, ink, 0.24) : mix(a, '#000000', 0.16 + k * 0.03);
    c.beginPath(); c.moveTo(0, H); for (let x = 0; x <= W; x += 2) c.lineTo(x, y + Math.sin(x * 0.085 + k * 1.9) * (2 + k * 0.45)); c.lineTo(W, H); c.fill();
    c.fillStyle = ink; for (let i = 0; i < 5; i++) { const x = r() * W; c.fillRect(x, y + 3 + Math.sin(x * 0.085 + k * 1.9) * 2, 4 + r() * 9, 0.6); }
  }
  // the hat, near enough to pick up
  c.fillStyle = ink; c.beginPath(); c.ellipse(80, 159, 30, 7.5, -0.12, 0, 7); c.fill();
  c.beginPath(); c.ellipse(79, 154, 16, 14.5, -0.12, Math.PI, 0); c.fill();
  c.strokeStyle = hot; c.lineWidth = 4.4; c.beginPath(); c.ellipse(79.4, 154.6, 15.4, 4.4, -0.12, 0.1, Math.PI - 0.1); c.stroke();
  c.strokeStyle = mix(ink, a, 0.45); c.lineWidth = 0.4; for (let i = 1; i < 4; i++) { c.beginPath(); c.ellipse(80, 159, 30 - i * 3.4, 7.5 - i * 0.9, -0.12, 0.2, Math.PI - 0.2); c.stroke(); }
};
/** One loaded brush: a stroke, a blade of grass, and a lot of paper. */
const brush: Draw = (c, { ink, hot, r }) => {
  const stroke = (x0: number, y0: number, cx: number, cy: number, x1: number, y1: number, w: number, dry: number) => {
    for (let k = 0; k < 60; k++) {
      const o = (k / 59 - 0.5) * w, stop = 1 - r() * dry; c.strokeStyle = ink; c.globalAlpha = 0.5 + r() * 0.5; c.lineWidth = 0.35 + r() * (w / 26);
      c.beginPath(); for (let i = 0; i <= 40 * stop; i++) { const t = i / 40, q = 1 - t; c.lineTo(q * q * x0 + 2 * q * t * cx + t * t * x1 + o * (0.45 + Math.sin(t * 3.1) * 0.75), q * q * y0 + 2 * q * t * cy + t * t * y1 + o * 0.42); } c.stroke();
    }
    c.globalAlpha = 1;
  };
  c.fillStyle = hot; disc(c, 82, 78, 11.5);
  stroke(16, 74, 34, 128, 100, 168, 17, 0.42); stroke(104, 96, 74, 134, 22, 158, 5.5, 0.3);
  c.strokeStyle = ink; c.lineCap = 'round';
  for (let i = 0; i < 26; i++) { const x = 4 + r() * 58, h = 12 + r() * 30; c.lineWidth = 0.4 + r() * 0.8; c.beginPath(); c.moveTo(x, H); c.quadraticCurveTo(x + 2, H - h * 0.6, x + 5 + r() * 9, H - h); c.stroke(); }
  c.fillStyle = ink; for (let i = 0; i < 34; i++) disc(c, 20 + r() * 88, 78 + r() * 88, 0.25 + r() * r() * 1.5);
};
/** The back door after closing: one lamp, two small lights. */
const backDoor: Draw = (c, { a, ink, hot, r }) => {
  c.fillStyle = mix(a, '#000000', 0.32); c.fillRect(0, 150, W, H - 150);
  c.strokeStyle = mix(a, ink, 0.13); c.lineWidth = 0.4; for (let y = 78; y < 150; y += 6) { c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); for (let x = (y % 12) * 1.2; x < W; x += 14) { c.beginPath(); c.moveTo(x, y); c.lineTo(x, y + 6); c.stroke(); } }
  c.fillStyle = mix(a, hot, 0.42); poly(c, [58, 84, 70, 84, 106, 166, 22, 166]);
  c.fillStyle = mix(a, ink, 0.62); c.fillRect(47, 98, 34, 53); c.fillStyle = mix(a, ink, 0.4); c.fillRect(50, 102, 28, 49); c.fillStyle = ink; disc(c, 74, 128, 1.1);
  c.fillStyle = hot; c.beginPath(); c.arc(64, 85, 7.5, 0, Math.PI); c.fill(); c.fillStyle = ink; c.fillRect(55.5, 83, 17, 2.4);
  // two people, a little apart
  const night = mix(a, '#000000', 0.62);
  for (const [x, s, side] of [[32, 1, 1], [95, 0.92, -1]] as const) {
    c.fillStyle = night; c.save(); c.translate(x, 163); c.scale(s * side, s);
    disc(c, 0, -52, 5.4); c.beginPath(); c.moveTo(-8, -42); c.quadraticCurveTo(0, -48, 8, -42); c.lineTo(7, -19); c.lineTo(6, 0); c.lineTo(1, 0); c.lineTo(0, -18); c.lineTo(-1, 0); c.lineTo(-6, 0); c.lineTo(-7, -19); c.fill();
    c.strokeStyle = night; c.lineWidth = 3; c.lineCap = 'round'; c.beginPath(); c.moveTo(7, -40); c.lineTo(13, -33); c.lineTo(9.5, -47); c.stroke();
    c.fillStyle = hot; disc(c, 10.6, -50, 1.25); c.restore();
    c.strokeStyle = mix(a, ink, 0.5); c.lineWidth = 0.8; c.beginPath(); let sx = x + 10.6 * side * s; c.moveTo(sx, 111); for (let y = 108; y > 74; y -= 3) { sx += (r() - 0.45) * 2.2 * side; c.lineTo(sx + Math.sin(y * 0.3) * 1.3, y); } c.stroke();
  }
  c.fillStyle = mix(a, ink, 0.24); c.fillRect(0, 166, W, 0.7);
};

const DRAW: Draw[] = [lighthouse, waves, crows, umbrella, kiln, platform, tanuki, machines, street, voyage, brush, backDoor];
const CHOSEN: Record<string, number> = {
  'the-lighthouse-accountant': 0, 'salt-and-signal': 1, 'crow-school': 2, 'borrowed-umbrella': 3, 'the-ninth-kiln': 4,
  'platform-zero': 5, 'glass-tanuki': 6, 'quiet-machines': 7, 'plum-street-ghosts': 8,
  'one-piece': 9, vagabond: 10, 'smoking-behind-the-supermarket': 11,
};
const FACES: { weight: number; stretch: Stretch }[] = [
  { weight: 800, stretch: 'condensed' }, { weight: 600, stretch: 'semi-expanded' }, { weight: 800, stretch: 'extra-condensed' },
  { weight: 500, stretch: 'normal' }, { weight: 800, stretch: 'semi-condensed' }, { weight: 800, stretch: 'expanded' },
];

export async function drawJacket(el: HTMLCanvasElement, m: Manga, index: number, fine = false) {
  const c = el.getContext('2d')!, [w, h] = sizeOf(m), total = w * 2 + m.spineMm;
  c.setTransform(el.width / total, 0, 0, el.height / h, 0, 0);
  const sides = m.jacket ? await Promise.all((fine ? ['', '-spine', '-back'] : ['-sheet']).map((s) => loadImage(`${m.jacket}${s}.webp`))) : [];
  if (sides.length === 1 && sides[0]) { c.drawImage(sides[0], 0, 0, total, h); creases(c, m); return; }
  c.save(); c.scale(w / W, h / H); drawSheet(c, m, index, W / w); c.restore();
  if (sides.length === 3) [[0, w], [w, m.spineMm], [w + m.spineMm, w]].forEach(([x, wide], i) => { const im = sides[i]; if (im) c.drawImage(im, x, 0, wide, h); });
  creases(c, m);
}
/** shade where the jacket turns the corner */
function creases(c: Ctx, m: Manga) {
  const [w, h] = sizeOf(m);
  for (const x of [w, w + m.spineMm]) { c.fillStyle = 'rgba(0,0,0,.16)'; c.fillRect(x - 0.35, 0, 0.35, h); c.fillStyle = 'rgba(255,248,230,.18)'; c.fillRect(x, 0, 0.3, h); }
}
/** One side, for the reading pages. */
export async function drawMangaSide(el: HTMLCanvasElement, m: Manga, index: number, side: MangaView) {
  const c = el.getContext('2d')!, [w] = sizeOf(m), im = m.jacket ? await loadImage(`${m.jacket}${side === 'front' ? '' : `-${side}`}.webp`) : null;
  if (im) { c.drawImage(im, 0, 0, el.width, el.height); return; }
  const wide = side === 'spine' ? m.spineMm : w, from = side === 'front' ? 0 : side === 'spine' ? w : w + m.spineMm;
  c.setTransform((el.width / wide) * (w / W), 0, 0, el.height / H, (-from * el.width) / wide, 0);
  drawSheet(c, m, index, W / w);
}

/** `sx` undoes the horizontal scale for the thickness of the spine, which is in true millimetres. */
function drawSheet(c: Ctx, m: Manga, index: number, sx: number) {
  const [a, second, hot] = m.palette, sp = m.spineMm * sx, total = W * 2 + sp, n = CHOSEN[m.id] ?? index % DRAW.length;
  const ink = inkOn(a, [second]), art: Art = { a, ink: second, hot, r: rng(hash(m.id)) }, face = FACES[n % FACES.length];
  c.fillStyle = a; c.fillRect(0, 0, total, H);

  // front
  c.save(); c.beginPath(); c.rect(0, 0, W, H); c.clip();
  {
    DRAW[n](c, art);
    c.fillStyle = ink;
    const b = block(c, m.title, W - 16, 38, 25, face.weight, face.stretch, 0.92);
    b.lines.forEach((l, i) => c.fillText(l, 8, 9 + b.px * 0.76 + i * b.lead));
    const y = 9 + b.px * 0.76 + (b.lines.length - 1) * b.lead;
    font(c, 4.6, 600); c.fillText(m.author, 8.3, y + 7.6);
    if (m.volume) { c.fillStyle = hot; c.fillRect(W - 21, H - 21, 13, 13); c.fillStyle = inkOn(hot, [a, second]); c.textAlign = 'center'; font(c, 10, 800, 'condensed'); c.fillText(String(m.volume), W - 14.5, H - 10.9); c.textAlign = 'left'; }
  }
  c.restore();

  // spine: title reads downward, volume at the top, author at the foot
  c.save(); c.translate(W, 0);
  const band = index % 3;
  if (band === 1) { c.fillStyle = second; c.fillRect(0, 0, sp, 27); }
  if (band === 2) { c.fillStyle = hot; c.fillRect(0, H - 40, sp, 40); }
  if (m.volume) {
    const bg = band === 1 ? second : a; c.fillStyle = inkOn(bg, [a, second]); c.textAlign = 'center';
    font(c, Math.min(13, sp * 0.72), 800, 'condensed'); c.fillText(String(m.volume), sp / 2, 19); c.textAlign = 'left';
  }
  c.save(); c.translate(sp / 2, 33); c.rotate(Math.PI / 2); c.fillStyle = ink; c.textBaseline = 'middle';
  fit(c, m.title, 102, sp * 0.7, face.weight, face.stretch); c.fillText(m.title, 0, 0.4); c.restore();
  const foot = band === 2 ? hot : a;
  c.save(); c.translate(sp / 2, H - 38); c.rotate(Math.PI / 2); c.fillStyle = inkOn(foot, [second, a]); c.textBaseline = 'middle';
  fit(c, m.author, 33, Math.min(4.8, sp * 0.3), 600, 'condensed'); c.fillText(m.author, 0, 0.2); c.restore();
  c.restore();
  // back
  const bx = W + sp;
  c.fillStyle = hot; c.fillRect(bx + 12, 14, 34, 34);
  { c.save(); c.beginPath(); c.rect(bx + 12, 14, 34, 34); c.clip(); c.translate(bx - 6, -20); c.scale(0.5, 0.5); c.fillStyle = a; c.fillRect(0, 0, W, H); DRAW[n](c, art); c.restore(); }
  c.fillStyle = ink; const t = block(c, m.title, W - 66, 34, 11, face.weight, face.stretch, 1);
  t.lines.forEach((l, i) => c.fillText(l, bx + 54, 14 + t.px * 0.78 + i * t.lead));
  c.fillRect(bx + 12, 58, W - 24, 0.5); font(c, 5, 500); if (m.favoriteArc) c.fillText(m.favoriteArc, bx + 12, 66); c.fillText(m.author, bx + 12, H - 14);
  wear(c, total, H, hash(m.id) + 9, 0.7);
}
