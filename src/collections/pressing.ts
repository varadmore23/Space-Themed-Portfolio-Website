/** The colour of a record, drawn flat: the same picture goes on the 3D disc and on the page. */
import type { Album, Pressing } from '../shared/contract';
import { hash, rng } from './art';

const S = 1000;
const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const tint = (h: string, k: number) => `rgb(${rgb(h).map((v) => Math.max(0, Math.min(255, Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k)))).join(',')})`;
export const isClear = (p?: Pressing) => p?.style === 'clear';

export function drawPressing(el: HTMLCanvasElement, album: Album) {
  const c = el.getContext('2d')!, p = album.pressing, r = rng(hash(album.id) + 90), [a, b = a, d = b] = p?.colors ?? ['#0c0c0d'];
  c.setTransform(el.width / S, 0, 0, el.height / S, 0, 0);
  c.fillStyle = a; c.fillRect(0, 0, S, S);
  if (!p) return;
  c.lineCap = 'round'; c.lineJoin = 'round';
  const cloud = (color: string, n: number, big: number, alpha: number) => {
    for (let i = 0; i < n; i++) {
      const x = r() * S, y = r() * S, s = big * (0.35 + r()), g = c.createRadialGradient(x, y, 0, x, y, s), [R, G, B] = rgb(color);
      g.addColorStop(0, `rgba(${R},${G},${B},${alpha})`); g.addColorStop(1, `rgba(${R},${G},${B},0)`); c.fillStyle = g; c.fillRect(x - s, y - s, s * 2, s * 2);
    }
  };
  if (p.style === 'split') {
    c.fillStyle = b; c.beginPath(); c.moveTo(-10, -10);
    for (let y = -10; y <= S + 10; y += 20) c.lineTo(500 + Math.sin(y * 0.011) * 26 + (r() - 0.5) * 10, y);
    c.lineTo(-10, S + 10); c.fill(); c.globalAlpha = 0.5; cloud(a, 10, 90, 0.35); c.globalAlpha = 1;
  } else if (p.style === 'wave') {        // dark smoke pulled round by the press
    c.save(); c.translate(500, 500);
    for (let k = 0; k < 150; k++) {
      const at = r() * 7, q = 90 + r() * 420, len = 0.3 + r() * 1.3; c.strokeStyle = b; c.globalAlpha = 0.07 + r() * 0.3; c.lineWidth = 6 + r() * 46;
      c.beginPath(); for (let i = 0; i <= 14; i++) { const t = at + (len * i) / 14, w = q + Math.sin(t * 3 + k) * 26; c.lineTo(Math.cos(t) * w, Math.sin(t) * w); } c.stroke();
    }
    c.restore(); c.globalAlpha = 1;
  } else if (p.style === 'marble') { cloud(b, 46, 190, 0.5); cloud(d, 24, 120, 0.4); }
  else if (p.style === 'splatter') {
    if (p.colors.length > 2) cloud(b, 26, 260, 0.75);
    const ink = p.colors.length > 2 ? d : b;
    for (let k = 0; k < 210; k++) {       // thrown from the middle, so every streak points outward
      const t = r() * Math.PI * 2, q = 150 + r() ** 0.7 * 350, len = 14 + r() * r() * 150, w = 2 + r() * r() * 15, x = Math.cos(t), y = Math.sin(t);
      c.fillStyle = ink; c.globalAlpha = 0.6 + r() * 0.4; c.beginPath();
      c.moveTo(500 + x * q - y * w, 500 + y * q + x * w); c.quadraticCurveTo(500 + x * (q + len * 0.6) - y * w * 0.4, 500 + y * (q + len * 0.6) + x * w * 0.4, 500 + x * (q + len), 500 + y * (q + len));
      c.quadraticCurveTo(500 + x * (q + len * 0.6) + y * w * 0.4, 500 + y * (q + len * 0.6) - x * w * 0.4, 500 + x * q + y * w, 500 + y * q - x * w); c.arc(500 + x * q, 500 + y * q, w, 0, 7); c.fill();
      if (k % 3 === 0) { c.beginPath(); c.arc(500 + x * (q + len + 12), 500 + y * (q + len + 12), 1.5 + r() * 5, 0, 7); c.fill(); }
    }
    c.globalAlpha = 1;
  }
  // the bead at the edge and the well round the label hold more plastic, so they are deeper in colour
  const g = c.createRadialGradient(500, 500, 160, 500, 500, 500), deep = tint(a, -0.55).replace('rgb', 'rgba').replace(')', ',');
  g.addColorStop(0, `${deep}.35)`); g.addColorStop(0.12, `${deep}0)`); g.addColorStop(0.9, `${deep}0)`); g.addColorStop(1, `${deep}.5)`);
  c.fillStyle = g; c.fillRect(0, 0, S, S);
}
