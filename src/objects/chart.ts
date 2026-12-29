/**
 * The pencilled plan of the cabin. Used on the paper sheet on the desk and by the HTML guide page.
 * No three.js in this file, so the guide page can load it on its own.
 */
import type { StationId } from '../shared/contract';
import { HOTSPOT_ORDER, LAYOUT, STATIONS, type ObjectId } from '../shared/stations';

/** metres shown on the sheet: x from left to right, z from window to seat */
const VIEW = { x0: -1.92, x1: 1.92, z0: -1.72, z1: 0.99 };
export const CHART_ASPECT = (VIEW.x1 - VIEW.x0) / (VIEW.z1 - VIEW.z0);

function seeded(seed: number) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}
/** where each name goes, in metres, clear of the drawing next to it */
const NAMES: Partial<Record<StationId, { at: [number, number]; align: CanvasTextAlign }>> = {
  projects: { at: [-0.3, -0.66], align: 'center' },
  log: { at: [0.02, 0.4], align: 'center' },
  about: { at: [-1.06, -0.1], align: 'right' },
  albums: { at: [1.36, -0.83], align: 'center' },
  manga: { at: [-1.3, -0.86], align: 'center' },
  playlist: { at: [0.26, -0.86], align: 'center' },
  contact: { at: [0.7, 0.22], align: 'left' },
  guide: { at: [-0.68, 0.22], align: 'right' },
};

export function drawChart(canvas: HTMLCanvasElement, visited: ReadonlySet<StationId>): void {
  const c = canvas.getContext('2d');
  if (!c) return;
  const W = canvas.width, H = canvas.height;
  const k = Math.min(W / (VIEW.x1 - VIEW.x0), H / (VIEW.z1 - VIEW.z0));
  const ox = (W - k * (VIEW.x1 - VIEW.x0)) / 2, oy = (H - k * (VIEW.z1 - VIEW.z0)) / 2;
  const X = (x: number) => ox + (x - VIEW.x0) * k, Y = (z: number) => oy + (z - VIEW.z0) * k;
  const rnd = seeded(41);
  const u = k / 300; // pencil scale

  c.setTransform(1, 0, 0, 1, 0, 0);
  c.fillStyle = '#e2d9c6'; c.fillRect(0, 0, W, H);
  // printed grid, very pale
  c.strokeStyle = 'rgba(86,104,116,.17)'; c.lineWidth = Math.max(0.6, u);
  c.beginPath();
  for (let x = Math.ceil(VIEW.x0 / 0.16) * 0.16; x < VIEW.x1; x += 0.16) { c.moveTo(X(x), Y(VIEW.z0) + 6 * u); c.lineTo(X(x), Y(VIEW.z1) - 6 * u); }
  for (let z = Math.ceil(VIEW.z0 / 0.16) * 0.16; z < VIEW.z1; z += 0.16) { c.moveTo(X(VIEW.x0) + 6 * u, Y(z)); c.lineTo(X(VIEW.x1) - 6 * u, Y(z)); }
  c.stroke();

  c.lineCap = 'round'; c.lineJoin = 'round';
  /** one pencil stroke: two light passes that do not quite agree */
  const stroke = (pts: [number, number][], w = 2, a = 0.7) => {
    for (let pass = 0; pass < 2; pass++) {
      c.strokeStyle = `rgba(48,46,43,${a * (pass ? 0.5 : 0.85)})`;
      c.lineWidth = w * u * (0.8 + rnd() * 0.4);
      c.beginPath();
      pts.forEach(([x, z], i) => {
        const jx = (rnd() - 0.5) * 2.4 * u, jy = (rnd() - 0.5) * 2.4 * u;
        if (i) c.lineTo(X(x) + jx, Y(z) + jy); else c.moveTo(X(x) + jx, Y(z) + jy);
      });
      c.stroke();
    }
  };
  const line = (x0: number, z0: number, x1: number, z1: number, w?: number, a?: number) => {
    const n = Math.max(2, Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 0.09));
    stroke(Array.from({ length: n + 1 }, (_, i): [number, number] => [x0 + ((x1 - x0) * i) / n, z0 + ((z1 - z0) * i) / n]), w, a);
  };
  const rect = (x: number, z: number, w: number, d: number, lw?: number) => {
    const l = x - w / 2, r = x + w / 2, t = z - d / 2, b = z + d / 2, e = 0.012;
    line(l - e, t, r + e, t, lw); line(r, t - e, r, b + e, lw); line(r + e, b, l - e, b, lw); line(l, b + e, l, t - e, lw);
  };
  const arc = (x: number, z: number, rad: number, a0 = 0, a1 = Math.PI * 2.03, lw?: number, a?: number) => {
    const n = Math.max(10, Math.ceil((Math.abs(a1 - a0) * rad) / 0.03));
    stroke(Array.from({ length: n + 1 }, (_, i): [number, number] => { const t = a0 + ((a1 - a0) * i) / n; return [x + Math.cos(t) * rad, z + Math.sin(t) * rad]; }), lw, a);
  };
  const hatch = (x: number, z: number, w: number, d: number, gap = 0.035) => {
    for (let i = gap; i < w; i += gap) line(x - w / 2 + i, z + d / 2 - 0.01, x - w / 2 + Math.min(w, i + d * 0.4), z - d / 2 + 0.01, 1, 0.3);
  };

  // hull, window and desk
  arc(0, 0.55, 1.86, Math.PI * 0.98, Math.PI * 2.02, 2.6, 0.55);
  const win = LAYOUT.window;
  line(win.center[0] - win.radius, -1.24, win.center[0] + win.radius, -1.24, 3.4, 0.8);
  line(win.center[0] - win.radius, -1.2, win.center[0] + win.radius, -1.2, 1.4, 0.5);
  arc(0, 0.72, 1.5, Math.PI * 1.03, Math.PI * 1.97, 1.6, 0.42);
  // seat
  arc(0, 0.74, 0.17, 0, Math.PI * 2.03, 1.6, 0.45);

  const ob = LAYOUT.objects;
  const boxOf = (id: ObjectId) => {
    const o = ob[id] as { pos: number[]; size?: number[] };
    return { x: o.pos[0], z: o.pos[2], w: o.size?.[0] ?? 0.1, d: o.size?.[2] ?? 0.1 };
  };
  let b = boxOf('finder'); arc(b.x, b.z, 0.15, 0, undefined, 2.4, 0.85); arc(b.x, b.z, 0.105, 0, undefined, 1.4); line(b.x, b.z - 0.19, b.x, b.z - 0.11, 2.4);
  b = boxOf('log'); rect(b.x, b.z, b.w, b.d); line(b.x - b.w / 2 + 0.03, b.z - b.d / 2, b.x - b.w / 2 + 0.03, b.z + b.d / 2, 1.4);
  b = boxOf('cabinet'); rect(b.x, b.z, b.w, b.d); line(b.x - 0.05, b.z + b.d / 2 - 0.03, b.x + 0.05, b.z + b.d / 2 - 0.03, 2.6);
  b = boxOf('turntable'); rect(b.x, b.z, b.w, b.d); arc(ob.turntable.platterCenter[0], ob.turntable.platterCenter[2], ob.turntable.platterRadius); arc(ob.turntable.platterCenter[0], ob.turntable.platterCenter[2], 0.045, 0, undefined, 1.2);
  b = boxOf('crate'); rect(b.x, b.z, b.w, b.d); for (let i = 1; i < 8; i++) line(b.x - b.w / 2 + 0.02, b.z - b.d / 2 + (i * b.d) / 8, b.x + b.w / 2 - 0.02, b.z - b.d / 2 + (i * b.d) / 8, 1.1, 0.5);
  b = boxOf('shelf'); rect(b.x, b.z, b.w, b.d); hatch(b.x, b.z, b.w, b.d, 0.045);
  b = boxOf('webb'); stroke([0, 1, 2, 3, 4, 5, 6].map((i): [number, number] => [b.x + Math.cos((i * Math.PI) / 3) * 0.1, b.z + Math.sin((i * Math.PI) / 3) * 0.1]), 2); stroke([[b.x - 0.18, b.z], [b.x, b.z - 0.13], [b.x + 0.18, b.z], [b.x, b.z + 0.13], [b.x - 0.18, b.z]], 1.4, 0.55);
  b = boxOf('console'); rect(b.x, b.z, b.w, b.d); arc(b.x + 0.07, b.z, 0.022, 0, undefined, 2.2);
  b = boxOf('tray'); rect(b.x, b.z, b.w, b.d); arc(b.x + 0.16, b.z, 0.055, 0, undefined, 1.4); arc(b.x - 0.04, b.z - 0.02, 0.04, 0, undefined, 1.4); line(b.x - 0.22, b.z, b.x - 0.12, b.z, 2.2);
  b = boxOf('chart'); rect(b.x, b.z, b.w, b.d, 1.6);
  const lampAt = ob.lamp.pos; arc(lampAt[0], lampAt[2], 0.06, 0, undefined, 1.4, 0.5);

  // names, and a tick beside each object already opened
  const size = Math.max(11, 0.093 * k);
  c.font = `560 ${size}px "Archivo Variable", "Helvetica Neue", Arial, sans-serif`;
  c.textBaseline = 'middle';
  for (const id of HOTSPOT_ORDER) {
    const n = NAMES[id];
    if (!n) continue;
    const text = STATIONS[id].label;
    c.textAlign = n.align; c.fillStyle = 'rgba(40,38,35,.88)';
    c.fillText(text, X(n.at[0]), Y(n.at[1]));
    if (id === 'guide' || !visited.has(id)) continue; // reading the guide is not finding an object
    const tw = c.measureText(text).width / k;
    const left = n.align === 'center' ? n.at[0] - tw / 2 : n.align === 'left' ? n.at[0] : n.at[0] - tw;
    const x = left - 0.115, z = n.at[1];
    stroke([[x, z + 0.005], [x + 0.03, z + 0.04], [x + 0.045, z + 0.02], [x + 0.09, z - 0.055]], 4.2, 0.95);
  }
}
