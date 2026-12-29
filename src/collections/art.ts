/** Drawing helpers shared by sleeve, jacket and catalogue artwork. Everything is original and drawn at runtime. */
export type Ctx = CanvasRenderingContext2D;
export type Stretch = 'extra-condensed' | 'condensed' | 'semi-condensed' | 'normal' | 'semi-expanded' | 'expanded';
const FAMILY = '"Archivo Variable", Archivo, "Arial Narrow", Arial, sans-serif';

export function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function rgb(hex: string): [number, number, number] {
  let h = hex.replace('#', '');
  if (h.length === 3) h = [...h].map((c) => c + c).join('');
  const n = parseInt(h, 16) || 0;
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
export function lum(hex: string): number {
  const [r, g, b] = rgb(hex).map((v) => (v / 255) ** 2.2);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
export function mix(a: string, b: string, t: number): string {
  const x = rgb(a), y = rgb(b);
  return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join('');
}
export function contrast(a: string, b: string): number {
  const x = lum(a), y = lum(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}
/** The palette colour that reads best on `bg`, or a warm black or ivory when none reaches 4.5:1. */
export function inkOn(bg: string, options: readonly string[] = []): string {
  const best = [...options].sort((a, b) => contrast(b, bg) - contrast(a, bg))[0];
  if (best && contrast(best, bg) >= 4.5) return best;
  return contrast('#14120f', bg) > contrast('#f3ecdc', bg) ? '#14120f' : '#f3ecdc';
}

export function font(c: Ctx, px: number, weight = 700, stretch: Stretch = 'normal') {
  c.font = `${weight} ${px}px ${FAMILY}`;
  // Setting font resets nothing else, but stretch must follow it in some engines.
  if ('fontStretch' in c) c.fontStretch = stretch;
}
/** Largest size, up to `max`, at which `text` fits `width`. */
export function fit(c: Ctx, text: string, width: number, max: number, weight = 700, stretch: Stretch = 'normal'): number {
  font(c, 100, weight, stretch);
  const px = Math.min(max, (width / Math.max(1, c.measureText(text).width)) * 100);
  font(c, px, weight, stretch);
  return px;
}
export function wrap(c: Ctx, text: string, width: number): string[] {
  const out: string[] = [];
  let line = '';
  for (const w of text.split(/\s+/)) {
    const next = line ? `${line} ${w}` : w;
    if (line && c.measureText(next).width > width) { out.push(line); line = w; } else line = next;
  }
  if (line) out.push(line);
  return out;
}
/** Break a title over lines and find one size that fills the box. */
export function block(c: Ctx, text: string, w: number, h: number, max: number, weight: number, stretch: Stretch, lead = 0.92) {
  let px = max, lines: string[] = [];
  for (; px > 10; px *= 0.94) {
    font(c, px, weight, stretch);
    lines = wrap(c, text, w);
    if (lines.length * px * lead <= h && lines.every((l) => c.measureText(l).width <= w)) break;
  }
  return { px, lines, lead: px * lead };
}
export function drawBlock(c: Ctx, text: string, x: number, y: number, w: number, h: number, max: number, weight: number, stretch: Stretch, lead = 0.92): number {
  const b = block(c, text, w, h, max, weight, stretch, lead);
  b.lines.forEach((l, i) => c.fillText(l, x, y + b.px * 0.78 + i * b.lead));
  return y + b.px * 0.78 + (b.lines.length - 1) * b.lead + b.px * 0.22;
}

/** Handling marks: rubbed edges, soft corners, a faint paper tooth. Coordinates are in the caller's units. */
export function wear(c: Ctx, w: number, h: number, seed: number, amount = 1) {
  const r = rng(seed);
  c.save();
  for (let i = 0; i < 260 * amount; i++) {
    const side = Math.floor(r() * 4), along = r(), depth = (r() ** 4) * w * 0.006;
    const len = w * (0.002 + r() ** 3 * 0.02);
    c.fillStyle = `rgba(238,230,212,${0.06 + r() * 0.26})`;
    if (side === 0) c.fillRect(along * w, 0, len, depth);
    else if (side === 1) c.fillRect(along * w, h - depth, len, depth);
    else if (side === 2) c.fillRect(0, along * h, depth, len);
    else c.fillRect(w - depth, along * h, depth, len);
  }
  for (const [x, y] of [[0, 0], [w, 0], [0, h], [w, h]] as const) {
    for (let i = 0; i < 22 * amount; i++) {
      const a = r() * Math.PI * 2, d = r() ** 2 * w * 0.026;
      c.fillStyle = `rgba(232,223,203,${0.25 + r() * 0.5})`;
      c.beginPath();
      c.ellipse(x + Math.cos(a) * d, y + Math.sin(a) * d, w * (0.002 + r() * 0.006), w * (0.001 + r() * 0.003), a, 0, 7);
      c.fill();
    }
  }
  for (let i = 0; i < 2600 * amount; i++) {
    c.fillStyle = r() > 0.5 ? 'rgba(255,250,235,.045)' : 'rgba(0,0,0,.05)';
    c.fillRect(r() * w, r() * h, w * 0.0016 * (1 + r() * 3), w * 0.0016);
  }
  c.restore();
}
/** The faint circle a record presses into a sleeve that has been shelved for years. */
export function ringWear(c: Ctx, s: number, seed: number) {
  const r = rng(seed);
  c.save();
  c.lineCap = 'round';
  for (let i = 0; i < 46; i++) {
    const a = r() * Math.PI * 2;
    c.strokeStyle = `rgba(240,232,214,${0.02 + r() * 0.07})`;
    c.lineWidth = s * (0.0008 + r() * 0.003);
    c.beginPath();
    c.arc(s / 2, s / 2, s * (0.468 + r() * 0.012), a, a + 0.05 + r() * 0.5);
    c.stroke();
  }
  c.restore();
}

export function makeCanvas(w: number, h: number): [HTMLCanvasElement, Ctx] {
  const el = document.createElement('canvas');
  el.width = Math.max(1, Math.round(w));
  el.height = Math.max(1, Math.round(h));
  return [el, el.getContext('2d')!];
}

let fonts: Promise<unknown> | undefined;
/** Resolves when the display face can be drawn. Never rejects: fallbacks are acceptable. */
export function fontsReady(): Promise<unknown> {
  return (fonts ??= Promise.all(
    [400, 600, 800].map((w) => document.fonts.load(`${w} 40px "Archivo Variable"`)),
  ).catch(() => undefined));
}
const images = new Map<string, Promise<HTMLImageElement | null>>();
/** Same-origin images only: a remote path is ignored so that browsing never makes an external request. */
export function loadImage(path: string): Promise<HTMLImageElement | null> {
  let p = images.get(path);
  if (!p) {
    p = new Promise((done) => {
      if (new URL(path, location.href).origin !== location.origin) return done(null);
      const im = new Image();
      im.onload = () => done(im);
      im.onerror = () => done(null);
      im.src = path;
    });
    images.set(path, p);
  }
  return p;
}
/** Draw an image to fill a rectangle, cropping the overflow. */
export function coverImage(c: Ctx, im: HTMLImageElement, x: number, y: number, w: number, h: number) {
  const k = Math.max(w / im.naturalWidth, h / im.naturalHeight);
  const sw = w / k, sh = h / k;
  c.drawImage(im, (im.naturalWidth - sw) / 2, (im.naturalHeight - sh) / 2, sw, sh, x, y, w, h);
}
