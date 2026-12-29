/** Geometry of one bound volume: a paper block inside a wrapped jacket. Spine faces +Z, origin bottom centre of the spine. */
import * as THREE from 'three';

const MM = 0.001;
export const DEPTH = 0.128;

/** Group 0 is the outside of the jacket (UV over the flat sheet: front, spine, back). Group 1 is paper: jacket lining and pages. */
export function volumeGeometry(spineMm: number, height: number, depth = DEPTH, curl = 1): THREE.BufferGeometry {
  const T = spineMm * MM, half = T / 2, R = Math.min(0.0016, half * 0.4), skin = 0.00045, sheet = depth * 2 + T;
  // outside path seen from above: front fore-edge, along the front, round the spine, along the back
  const path: [number, number][] = [];
  const steps = 7;
  for (let i = 0; i <= steps; i++) { const t = i / steps; path.push([-half - curl * 0.0009 * (1 - t) ** 3, -depth + (depth - R) * t]); }
  for (let i = 1; i <= 3; i++) { const a = (i / 3) * (Math.PI / 2); path.push([-half + R - Math.cos(a) * R, -R + Math.sin(a) * R]); }
  for (let i = 1; i < 6; i++) { const t = i / 6; path.push([-half + R + (T - 2 * R) * t, Math.sin(t * Math.PI) * 0.0005]); }
  for (let i = 0; i <= 3; i++) { const a = (i / 3) * (Math.PI / 2); path.push([half - R + Math.sin(a) * R, -R + Math.cos(a) * R]); }
  for (let i = 1; i <= steps; i++) { const t = i / steps; path.push([half + curl * 0.0009 * t ** 3, -R - (depth - R) * t]); }

  const n = path.length, normals = path.map((_, i) => {
    const a = path[Math.max(0, i - 1)], b = path[Math.min(n - 1, i + 1)], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1;
    return [-dz / l, dx / l] as const;
  });
  // sheet position by arc length, pinned so that the printed creases land on the corners
  const len = [0];
  for (let i = 1; i < n; i++) len.push(len[i - 1] + Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]));
  const u = len.map((l) => l / len[n - 1]);

  const pos: number[] = [], nor: number[] = [], uv: number[] = [], out: number[] = [], paper: number[] = [];
  const vert = (x: number, y: number, z: number, nx: number, ny: number, nz: number, s: number, t: number) => { pos.push(x, y, z); nor.push(nx, ny, nz); uv.push(s, t); return pos.length / 3 - 1; };
  const quad = (list: number[], a: number, b: number, c: number, d: number) => list.push(a, b, c, a, c, d);
  const H = height, rows = [0, 0.0012, H - 0.0012, H];
  for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < n - 1; i++) {
    // the last millimetre bends in a little, as a handled jacket does at head and foot
    const at = (k: number, y: number) => { const soft = y === 0 || y === H ? 0.0003 : 0, [nx, nz] = normals[k]; return vert(path[k][0] - nx * soft, y, path[k][1] - nz * soft, nx, 0, nz, u[k], y / H); };
    quad(out, at(i, rows[j]), at(i + 1, rows[j]), at(i + 1, rows[j + 1]), at(i, rows[j + 1]));
  }
  for (let i = 0; i < n - 1; i++) {
    const inn = (k: number, y: number) => { const [nx, nz] = normals[k]; return vert(path[k][0] - nx * skin, y, path[k][1] - nz * skin, -nx, 0, -nz, 0.5, 0.5); };
    quad(paper, inn(i + 1, 0), inn(i, 0), inn(i, H), inn(i + 1, H));
    for (const [y, s] of [[H, 1], [0, -1]] as const) {
      const e = (k: number, inset: number) => { const [nx, nz] = normals[k]; return vert(path[k][0] - nx * inset, y, path[k][1] - nz * inset, 0, s, 0, 0.5, 0.5); };
      const a = e(i, 0.0003), b = e(i + 1, 0.0003), c = e(i + 1, skin), d = e(i, skin);
      if (s > 0) quad(paper, a, b, c, d); else quad(paper, d, c, b, a);
    }
  }
  // pages: shorter and narrower than the jacket, so the jacket overhangs on three sides
  const x = half - 0.0008, y0 = 0.0015, y1 = H - 0.0015, z0 = -depth + 0.0025, z1 = -0.0012, K = 1 / 0.02;
  const box = (p: number[][], nx: number, ny: number, nz: number, c: number[][]) => quad(paper, ...(p.map((q, i) => vert(q[0], q[1], q[2], nx, ny, nz, c[i][0], c[i][1])) as [number, number, number, number]));
  const s = T * K; // leaves run along v; u counts across the thickness
  box([[x, y0, z0], [-x, y0, z0], [-x, y1, z0], [x, y1, z0]], 0, 0, -1, [[s, 0], [0, 0], [0, H * 4], [s, H * 4]]);
  box([[-x, y1, z1], [x, y1, z1], [x, y1, z0], [-x, y1, z0]], 0, 1, 0, [[0, 0], [s, 0], [s, depth * 4], [0, depth * 4]]);
  box([[-x, y0, z0], [x, y0, z0], [x, y0, z1], [-x, y0, z1]], 0, -1, 0, [[0, 0], [s, 0], [s, depth * 4], [0, depth * 4]]);
  void sheet;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex([...out, ...paper]);
  g.addGroup(0, out.length, 0); g.addGroup(out.length, paper.length, 1);
  return g;
}
