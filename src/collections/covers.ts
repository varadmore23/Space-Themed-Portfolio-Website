/** Original sleeve artwork. One composition per album, drawn from its three palette colours in a 1000-unit square. */
import type { Album } from '../shared/contract';
import { type Ctx, block, coverImage, drawBlock, fit, font, hash, inkOn, loadImage, makeCanvas, mix, ringWear, rng, wear, wrap } from './art';

interface Art { title: string; artist: string; year: number; tracks: string[]; favorite?: string; a: string; b: string; c: string; r: () => number }
type Design = (c: Ctx, art: Art) => void;
const S = 1000;
const fill = (c: Ctx, color: string) => { c.fillStyle = color; c.fillRect(0, 0, S, S); };

/** Horizontal rules that thicken where a disc passes behind them. */
const tide: Design = (c, { title, artist, a, b, c: hot }) => {
  fill(c, a);
  const cx = 610, cy = 455, R = 330;
  for (let i = 0; i < 47; i++) {
    const y = 70 + i * 17;
    const d = Math.abs(y - cy) < R ? Math.sqrt(R * R - (y - cy) ** 2) : 0;
    c.fillStyle = b;
    c.fillRect(60, y, 880, 2.4);
    if (d) {
      const k = 1 - Math.abs(y - cy) / R;
      const slip = Math.sin(i * 0.62) * 26 * (y > cy ? 1 : 0.15);
      c.fillStyle = y > cy + 120 ? hot : b;
      c.fillRect(cx - d + slip, y - 5 * k, d * 2, 2.4 + 10.5 * k);
    }
  }
  c.fillStyle = inkOn(a, [b, hot]);
  drawBlock(c, title, 60, 872, 620, 74, 74, 800, 'expanded');
  c.textAlign = 'right'; font(c, 27, 500); c.fillText(artist, 940, 930); c.textAlign = 'left';
};

/** A cropped halftone body, title running up the edge. */
const halftone: Design = (c, { title, artist, a, b, c: hot }) => {
  fill(c, b);
  c.fillStyle = a;
  const step = 21;
  for (let y = 0; y < S + step; y += step) for (let x = 0; x < S + step; x += step) {
    const px = x + ((y / step) % 2) * (step / 2);
    const dx = (px - 290) / 540, dy = (y - 650) / 540, rr = dx * dx + dy * dy;
    if (rr >= 1) continue;
    const z = Math.sqrt(1 - rr), light = Math.max(0, dx * 0.55 - dy * 0.62 + z * 0.5);
    const rad = step * 0.74 * (1 - light * 0.93);
    if (rad > 1) { c.beginPath(); c.arc(px, y, rad, 0, 7); c.fill(); }
  }
  c.fillStyle = hot; c.beginPath(); c.arc(812, 176, 62, 0, 7); c.fill();
  c.save(); c.translate(944, 940); c.rotate(-Math.PI / 2); c.fillStyle = inkOn(b, [a]);
  fit(c, title, 690, 92, 800, 'condensed'); c.fillText(title, 0, 0); c.restore();
  font(c, 28, 600); c.fillStyle = inkOn(b, [a]); c.fillText(artist, 56, 80);
};

/** The title, struck again and again as the press runs dry. */
const echo: Design = (c, { title, artist, a, b, c: hot }) => {
  fill(c, a);
  const rows = [0.2, 0.32, 0.5, 0.78, 1.15, 1.7];
  let y = 60;
  const total = rows.reduce((s, v) => s + v, 0), unit = 745 / total;
  rows.forEach((v, i) => {
    const h = unit * v;
    c.save(); c.translate(56, y + h * 0.93);
    font(c, 100, 800, 'semi-condensed');
    const w = c.measureText(title).width;
    c.scale(888 / w, h / 74);
    c.fillStyle = i === rows.length - 2 ? hot : b;
    c.fillText(title, 0, 0); c.restore();
    y += h + 13;
  });
  c.fillStyle = inkOn(a, [b]); font(c, 34, 600); c.fillText(artist, 56, 944);
};

/** Survey contours around an unnamed island. */
const contour: Design = (c, { title, artist, a, b, c: hot, r }) => {
  fill(c, a);
  const hills = Array.from({ length: 7 }, () => ({ x: 180 + r() * 700, y: 120 + r() * 620, s: 90 + r() * 190, h: 0.4 + r() * 0.8 }));
  hills[0] = { x: 610, y: 370, s: 150, h: 1.6 };
  const f = (x: number, y: number) => hills.reduce((v, k) => v + k.h * Math.exp(-((x - k.x) ** 2 + (y - k.y) ** 2) / (2 * k.s * k.s)), 0);
  const n = 126, g = S / n, grid = Array.from({ length: (n + 1) ** 2 }, (_, i) => f((i % (n + 1)) * g, Math.floor(i / (n + 1)) * g));
  const at = (i: number, j: number) => grid[j * (n + 1) + i];
  for (let l = 0; l < 19; l++) {
    const v = 0.14 + l * 0.108;
    c.beginPath();
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const q = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)];
      const pt: [number, number][] = [];
      const e = (p: number, k: number, x0: number, y0: number, x1: number, y1: number) => {
        if (q[p] > v !== q[k] > v) { const t = (v - q[p]) / (q[k] - q[p]); pt.push([(i + x0 + (x1 - x0) * t) * g, (j + y0 + (y1 - y0) * t) * g]); }
      };
      e(0, 1, 0, 0, 1, 0); e(1, 2, 1, 0, 1, 1); e(2, 3, 1, 1, 0, 1); e(3, 0, 0, 1, 0, 0);
      for (let k = 0; k + 1 < pt.length; k += 2) { c.moveTo(...pt[k]); c.lineTo(...pt[k + 1]); }
    }
    c.strokeStyle = l > 14 ? hot : b; c.lineWidth = l % 5 === 0 ? 4.4 : 1.9; c.stroke();
  }
  c.fillStyle = b; c.fillRect(56, 742, 470, 202);
  c.fillStyle = inkOn(b, [a]);
  drawBlock(c, title, 80, 764, 424, 116, 72, 800, 'semi-expanded', 0.96);
  font(c, 26, 500); c.fillText(artist, 80, 920);
};

/** A set of printer's tiles. */
const tiles: Design = (c, { title, artist, a, b, c: hot, r }) => {
  fill(c, b);
  const n = 5, g = 176, o = 60, inks = [a, hot, a, mix(a, b, 0.55)];
  for (let j = 0; j < 4; j++) for (let i = 0; i < n; i++) {
    const x = o + i * g, y = o + j * g, k = Math.floor(r() * 5), q = Math.floor(r() * 4);
    c.save(); c.beginPath(); c.rect(x, y, g + 0.5, g + 0.5); c.clip();
    c.translate(x + g / 2, y + g / 2); c.rotate((q * Math.PI) / 2); c.fillStyle = inks[Math.floor(r() * inks.length)];
    c.beginPath();
    if (k === 0) { c.moveTo(-g / 2, -g / 2); c.arc(-g / 2, -g / 2, g, 0, Math.PI / 2); }
    else if (k === 1) { c.arc(0, 0, g / 2, 0, 7); }
    else if (k === 2) { c.arc(-g / 2, 0, g / 2, -Math.PI / 2, Math.PI / 2); }
    else if (k === 3) { c.moveTo(-g / 2, -g / 2); c.lineTo(g / 2 + 1, -g / 2); c.lineTo(-g / 2, g / 2 + 1); }
    else { for (let s = 0; s < 4; s++) c.rect(-g / 2, -g / 2 + s * (g / 4), g, g / 8); }
    c.fill();
    if (k === 1) { c.fillStyle = b; c.beginPath(); c.arc(0, 0, g / 5, 0, 7); c.fill(); }
    c.restore();
  }
  c.fillStyle = inkOn(b, [a]);
  fit(c, title, 620, 84, 800, 'condensed'); c.fillText(title, 58, 868);
  font(c, 28, 500); c.fillText(artist, 60, 930);
};

/** Torn sheets, one over the other. */
const torn: Design = (c, { title, artist, a, b, c: hot, r }) => {
  fill(c, b);
  const sheet = (y: number, tilt: number, color: string) => {
    c.beginPath(); c.moveTo(-10, S + 10); c.lineTo(-10, y);
    let v = 0;
    for (let x = -10; x <= 1010; x += 9) { v += (r() - 0.5) * 13; v *= 0.93; c.lineTo(x, y + tilt * x + v + Math.sin(x * 0.009 + y) * 34); }
    c.lineTo(1010, S + 10); c.closePath();
    c.save(); c.shadowColor = 'rgba(0,0,0,.34)'; c.shadowBlur = 15; c.shadowOffsetY = -5; c.fillStyle = mix(color, '#fff8ea', 0.62); c.fill(); c.restore();
    c.save(); c.translate(0, 9); c.fillStyle = color; c.fill(); c.restore();
  };
  c.fillStyle = hot; c.beginPath(); c.arc(700, 300, 168, 0, 7); c.fill();
  sheet(345, 0.13, mix(a, b, 0.5)); sheet(548, -0.12, mix(a, hot, 0.42)); sheet(700, 0.07, a);
  c.fillStyle = inkOn(a, [b, hot]);
  drawBlock(c, title, 58, 806, 884, 92, 104, 800, 'expanded');
  c.fillStyle = inkOn(b, [a]); font(c, 28, 600); c.fillText(artist, 58, 82);
};

/** Two sets of rings, a little out of register. */
const rings: Design = (c, { title, artist, a, b, c: hot }) => {
  fill(c, a);
  c.lineWidth = 6.2;
  for (const [x, y, col] of [[455, 430, b], [560, 482, hot]] as const) {
    c.strokeStyle = col;
    for (let k = 1; k < 27; k++) { c.beginPath(); c.arc(x, y, k * 14.6, 0, 7); c.stroke(); }
  }
  c.fillStyle = a; c.fillRect(0, 872, S, 128);
  c.fillStyle = inkOn(a, [b]);
  font(c, 46, 800, 'expanded'); const w = c.measureText(title).width;
  if (w > 560) fit(c, title, 560, 46, 800, 'expanded');
  c.fillText(title, 56, 938);
  c.textAlign = 'right'; font(c, 28, 500); c.fillText(artist, 944, 938); c.textAlign = 'left';
};

/** Light from an open door across an empty floor. */
const doorway: Design = (c, { title, artist, a, b, c: hot }) => {
  fill(c, a);
  c.fillStyle = mix(a, '#000000', 0.34); c.fillRect(0, 640, S, 360);
  c.fillStyle = b; c.fillRect(628, 250, 176, 390);
  c.beginPath(); c.moveTo(628, 640); c.lineTo(804, 640); c.lineTo(560, 1000); c.lineTo(96, 1000); c.closePath();
  c.fillStyle = mix(b, a, 0.2); c.fill();
  c.fillStyle = hot; c.fillRect(628, 250, 13, 390);
  // a chair, and its long shadow
  c.strokeStyle = mix(a, '#000000', 0.72); c.lineWidth = 11; c.lineJoin = 'round';
  c.beginPath(); c.moveTo(500, 560); c.lineTo(506, 742); c.moveTo(500, 662); c.lineTo(586, 662); c.lineTo(590, 748); c.moveTo(506, 700); c.lineTo(588, 700); c.stroke();
  c.lineWidth = 9; c.globalAlpha = 0.5;
  c.beginPath(); c.moveTo(506, 742); c.lineTo(300, 930); c.moveTo(590, 748); c.lineTo(420, 940); c.moveTo(405, 834); c.lineTo(505, 846); c.stroke(); c.globalAlpha = 1;
  c.fillStyle = inkOn(a, [b]);
  const end = drawBlock(c, title, 58, 62, 520, 260, 96, 700, 'semi-condensed', 0.94);
  font(c, 28, 500); c.fillText(artist, 60, end + 40);
};

/** One line that never lifts from the paper. */
const thread: Design = (c, { title, artist, a, b, c: hot }) => {
  fill(c, b);
  const path = (from: number, to: number) => {
    c.beginPath();
    for (let i = from; i <= to; i++) {
      const t = (i / 900) * Math.PI * 2;
      const x = 500 + 345 * Math.sin(3 * t), y = 415 + 295 * Math.sin(4 * t);
      if (i === from) c.moveTo(x, y); else c.lineTo(x, y);
    }
  };
  c.lineCap = 'round'; c.lineJoin = 'round';
  for (let i = 0; i < 900; i += 50) {
    path(i, i + 53); c.strokeStyle = b; c.lineWidth = 62; c.lineCap = 'butt'; c.stroke();
    path(i, i + 53); c.strokeStyle = i >= 300 && i < 400 ? hot : a; c.lineWidth = 40; c.stroke();
  }
  c.fillStyle = inkOn(b, [a]);
  c.textAlign = 'center'; fit(c, title, 860, 78, 800, 'semi-expanded'); c.fillText(title, 500, 880);
  font(c, 28, 500); c.fillText(artist, 500, 930); c.textAlign = 'left';
};

/** The running order is the cover. */
const ledger: Design = (c, { title, artist, favorite, tracks, a, b, c: hot }) => {
  fill(c, a);
  c.fillStyle = hot; c.fillRect(56, 56, 888, 20);
  c.fillStyle = inkOn(a, [b]);
  let y = drawBlock(c, title, 54, 104, 892, 250, 190, 800, 'extra-condensed', 0.86) + 26;
  font(c, 30, 600); c.fillText(artist, 58, y + 14); y += 58;
  const list = tracks.length ? tracks : favorite ? [favorite] : [], h = Math.min(74, (930 - y) / Math.max(1, list.length));
  list.forEach((t, i) => {
    const on = t === favorite;
    if (on) { c.fillStyle = b; c.fillRect(56, y + i * h, 888, h); }
    c.fillStyle = on ? inkOn(b, [a]) : b; c.fillRect(56, y + i * h, 888, on ? 0 : 2);
    c.fillStyle = on ? inkOn(b, [a]) : inkOn(a, [b]);
    fit(c, t, 850, h * 0.56, on ? 800 : 500, 'normal'); c.fillText(t, on ? 72 : 58, y + i * h + h * 0.7);
  });
};

/** A stair that keeps climbing. */
const stair: Design = (c, { title, artist, a, b, c: hot }) => {
  fill(c, hot);
  const u = 92;
  for (let i = 0; i < 11; i++) {
    const x = -20 + i * u, y = 860 - i * 67;
    c.fillStyle = b; c.beginPath(); c.moveTo(x, y); c.lineTo(x + u, y - 20); c.lineTo(x + u + 330, y + 98); c.lineTo(x + 330, y + 118); c.closePath(); c.fill();
    c.fillStyle = a; c.beginPath(); c.moveTo(x, y); c.lineTo(x + 330, y + 118); c.lineTo(x + 330, y + 218); c.lineTo(x, y + 90); c.closePath(); c.fill();
  }
  const ink = inkOn(hot, [a, b]); c.fillStyle = ink;
  const end = drawBlock(c, title, 56, 58, 560, 280, 118, 800, 'condensed', 0.9);
  font(c, 28, 600); c.fillText(artist, 58, end + 36);
};

/** Nine lamps in a row of windows; one is still on. */
const lamps: Design = (c, { title, artist, a, b, c: hot }) => {
  fill(c, b);
  for (let k = 0; k < 9; k++) {
    const x = 60 + (k % 3) * 300, y = 60 + Math.floor(k / 3) * 236, on = k === 3;
    c.fillStyle = on ? a : mix(b, a, 0.13); c.fillRect(x, y, 280, 216);
    c.save(); c.beginPath(); c.rect(x, y, 280, 216); c.clip();
    if (on) { c.fillStyle = hot; c.beginPath(); c.moveTo(x + 122, y + 82); c.lineTo(x + 158, y + 82); c.lineTo(x + 262, y + 216); c.lineTo(x + 18, y + 216); c.closePath(); c.fill(); }
    c.fillStyle = on ? b : a; c.globalAlpha = on ? 1 : 0.72;
    c.fillRect(x + 137, y, 6, 42);
    c.beginPath(); c.moveTo(x + 124, y + 40); c.lineTo(x + 156, y + 40); c.lineTo(x + 192, y + 88); c.lineTo(x + 88, y + 88); c.closePath(); c.fill();
    c.restore();
  }
  c.fillStyle = inkOn(b, [hot, a]);
  fit(c, title, 880, 104, 800, 'semi-condensed'); c.fillText(title, 56, 872);
  font(c, 28, 500); c.fillText(artist, 60, 932);
};

const DESIGNS: Record<string, Design> = { tide, halftone, echo, contour, tiles, torn, rings, doorway, thread, ledger, stair, lamps };
/** A new album takes the next composition in this list, by its place in the crate. */
const ORDER = ['tide', 'halftone', 'ledger', 'contour', 'doorway', 'tiles', 'rings', 'echo', 'torn', 'thread', 'stair', 'lamps'];
const CHOSEN: Record<string, string> = {
  'mind-of-mine': 'echo', 'icarus-falls': 'tide', 'nobody-is-listening': 'rings', 'room-under-the-stairs': 'stair', konnakol: 'contour',
  'zach-bryan': 'torn', 'the-great-american-bar-scene': 'lamps', 'young-manhood': 'ledger', idols: 'halftone', four: 'tiles', 'stick-season': 'torn',
  busyhead: 'thread', 'aalas-ka-pedh': 'contour', sincere: 'tide', 'all-4-nothing': 'echo', 'piss-in-the-wind': 'halftone', 'harrys-house': 'doorway',
  'harry-styles': 'rings', 'fine-line': 'thread', 'the-great-impersonator': 'tiles', traveller: 'ledger', 'hit-me-hard-and-soft': 'doorway', uns: 'lamps',
};

function artOf(album: Album): Art {
  const [a, b, c] = album.palette;
  return { title: album.title, artist: album.artist, year: album.year, tracks: album.tracks ?? [], favorite: album.favoriteTrack, a, b, c, r: rng(hash(album.id)) };
}
const designFor = (album: Album, i: number) => DESIGNS[CHOSEN[album.id] ?? ORDER[i % ORDER.length]];

/** Draw at the canvas's own size. `index` is the album's place in the collection and picks the composition. */
export async function drawFront(el: HTMLCanvasElement, album: Album, index: number) {
  const im = album.coverPath ? await loadImage(album.coverPath) : null;
  const c = el.getContext('2d')!;
  c.setTransform(el.width / S, 0, 0, el.height / S, 0, 0);
  c.save();
  if (im) coverImage(c, im, 0, 0, S, S);
  else designFor(album, index)(c, artOf(album));
  c.restore();
  ringWear(c, S, hash(album.id) + 1);
  wear(c, S, S, hash(album.id) + 2);
}

export async function drawBack(el: HTMLCanvasElement, album: Album, index: number) {
  const art = artOf(album), c = el.getContext('2d')!;
  // a tile of the front, drawn small, ties the two faces together
  const [tile, tc] = makeCanvas(el.width * 0.42, el.width * 0.42);
  const im = album.coverPath ? await loadImage(album.coverPath) : null;
  tc.setTransform(tile.width / S, 0, 0, tile.width / S, 0, 0);
  if (im) coverImage(tc, im, 0, 0, S, S); else designFor(album, index)(tc, art);
  c.setTransform(el.width / S, 0, 0, el.height / S, 0, 0);
  const paper = mix(art.b, '#efe7d6', 0.35), ink = inkOn(paper, [art.a]);
  fill(c, paper);
  const flip = index % 2 === 1, tx = flip ? 588 : 60, lx = flip ? 60 : 500, lw = flip ? 480 : 440;
  c.save(); c.beginPath(); c.rect(tx, 60, 352, 352); c.clip(); c.drawImage(tile, tx - 60, 0, 700, 700); c.restore();
  c.fillStyle = ink;
  let y = drawBlock(c, album.title, lx, 60, lw, 190, 66, 800, 'semi-condensed', 0.98) + 14;
  font(c, 27, 500); c.fillText(album.artist, lx, y + 20);
  y = 476; c.fillRect(60, y, 880, 3); y += 20;
  const list = album.tracks?.length ? album.tracks : album.favoriteTrack ? [album.favoriteTrack] : [];
  const h = Math.min(62, 330 / Math.ceil(list.length / (list.length > 6 ? 2 : 1))), half = list.length > 6 ? Math.ceil(list.length / 2) : list.length;
  list.forEach((t, i) => {
    const col = i >= half ? 1 : 0, w = list.length > 6 ? 420 : 880, x = 60 + col * 460, yy = y + (i % half) * h + h * 0.64;
    fit(c, t, w, Math.min(34, h * 0.56), t === album.favoriteTrack ? 800 : 500); c.fillText(t, x, yy);
  });
  c.fillRect(60, 856, 880, 3);
  font(c, 24, 500); c.fillText(`${album.artist}, ${album.year}`, 60, 906);
  c.fillStyle = art.c; c.beginPath(); c.arc(908, 912, 30, 0, 7); c.fill();
  wear(c, S, S, hash(album.id) + 5);
}

/** Centre label. Real type, so turning the record brings it the right way up. */
export function drawLabel(el: HTMLCanvasElement, album: Album) {
  const c = el.getContext('2d')!, [a, b, hot] = album.palette;
  const base = album.labelColor ?? hot, ink = inkOn(base, [a, b]);
  c.setTransform(el.width / S, 0, 0, el.height / S, 0, 0);
  fill(c, base);
  c.fillStyle = mix(base, ink, 0.12); c.fillRect(0, 0, 500, S);
  c.strokeStyle = ink; c.lineWidth = 4; c.beginPath(); c.arc(500, 500, 462, 0, 7); c.stroke();
  // title and artist fill the half that stands out of the sleeve; the small print is on the hidden half
  c.fillStyle = ink; c.textAlign = 'left';
  const b1 = block(c, album.title, 350, 400, 170, 800, 'extra-condensed', 0.9);
  const y0 = 440 - (b1.lines.length * b1.lead) / 2 + b1.lead * 0.62;
  b1.lines.forEach((l, i) => c.fillText(l, 572, y0 + i * b1.lead));
  font(c, 86, 700, 'extra-condensed');
  wrap(c, album.artist, 290).slice(0, 2).forEach((l, i) => c.fillText(l, 572, y0 + (b1.lines.length - 1) * b1.lead + 100 + i * 80));
  c.textAlign = 'right';
  font(c, 40, 600); c.fillText('Side one', 430, 400); c.fillText(String(album.year), 430, 450);
  const small = album.favoriteTrack ?? album.tracks?.[0];
  if (small) { fit(c, small, 330, 40, 500); c.fillText(small, 430, 570); }
  font(c, 32, 500); c.fillText('33⅓ rpm', 430, 620);
  c.textAlign = 'left';
}
