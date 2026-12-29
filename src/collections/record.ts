/** One 12-inch record: grooves that stretch the highlight, a rim, and a paper label with real type. */
import * as THREE from 'three';
import type { Album } from '../shared/contract';
import { hash, makeCanvas, rng } from './art';
import { drawLabel } from './covers';
import { drawPressing, isClear } from './pressing';
import { Art } from './three-util';

export const DISC_R = 0.1505;
const LABEL_R = 0.05, HALF = 0.0009;

/** Flat ring facing +Z. UV u runs outward and v around. The material turns its
 *  anisotropy a quarter turn from u, so the highlight gathers into the two bright wedges of a real record. */
function ring(r0: number, r1: number, z: number, segs = 128): THREE.BufferGeometry {
  const pos: number[] = [], nor: number[] = [], uv: number[] = [], idx: number[] = [], steps = 4;
  const s = Math.sign(z);
  for (let j = 0; j <= steps; j++) for (let i = 0; i <= segs; i++) {
    const r = r0 + ((r1 - r0) * j) / steps, a = (i / segs) * Math.PI * 2;
    pos.push(Math.cos(a) * r, Math.sin(a) * r, z); nor.push(0, 0, s); uv.push(j / steps, i / segs);
    if (j < steps && i < segs) {
      const p = j * (segs + 1) + i, q = p + segs + 1;
      if (s > 0) idx.push(p, q, q + 1, p, q + 1, p + 1); else idx.push(p, q + 1, q, p, p + 1, q + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  // a second, flat set for the colour of the pressing
  g.setAttribute('uv1', new THREE.Float32BufferAttribute(Array.from({ length: pos.length / 3 }, (_, i) => [pos[i * 3] / (2 * DISC_R) + 0.5, pos[i * 3 + 1] / (2 * DISC_R) + 0.5]).flat(), 2));
  g.setIndex(idx);
  return g;
}

/** Green channel is roughness: louder passages are rougher, the gaps between tracks are smooth. */
function grooves(album: Album): THREE.CanvasTexture {
  const W = 512, H = 1024, [el, c] = makeCanvas(W, H), r = rng(hash(album.id) + 40);
  const bands = Math.max(3, Math.min(8, album.tracks?.length ?? 5)), edges = [0.035];
  const lens = Array.from({ length: bands }, () => 0.7 + r() * 0.7), total = lens.reduce((a, b) => a + b, 0);
  lens.reduce((x, l) => { const e = x + (l / total) * 0.94; edges.push(e); return e; }, 0.035);
  for (let x = 0; x < W; x++) {
    const u = x / W, gap = edges.some((e) => Math.abs(e - u) < 0.006) || u < 0.035 || u > 0.978;
    const base = gap ? 96 : 150 + r() * 46;
    c.fillStyle = `rgb(0,${base | 0},0)`; c.fillRect(x, 0, 1, H);
    if (gap) continue;
    // loudness changes along the groove, so the shine flickers as the disc turns
    for (let k = 0; k < 7; k++) { c.fillStyle = `rgba(0,${r() > 0.5 ? 255 : 60},0,${0.05 + r() * 0.12})`; c.fillRect(x, r() * H, 1, 30 + r() * 200); }
  }
  for (let k = 0; k < 26; k++) { // hairlines from handling
    c.strokeStyle = `rgba(0,${r() > 0.4 ? 40 : 250},0,.45)`; c.lineWidth = 0.8;
    const x = r() * W, y = r() * H; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + (r() - 0.5) * 90, y + 20, x + (r() - 0.5) * 160, y + r() * 60); c.stroke();
  }
  const t = new THREE.CanvasTexture(el);
  t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
  return t;
}

export interface Disc { object: THREE.Group; dispose(): void }
export function createDisc(album: Album, quality: 'high' | 'low'): Disc {
  const object = new THREE.Group();
  object.name = 'record';
  const segs = quality === 'high' ? 160 : 80;
  const rough = grooves(album);
  const label = new Art(quality === 'high' ? 1024 : 512, quality === 'high' ? 1024 : 512, album.labelColor ?? album.palette[2], (el) => drawLabel(el, album), 8);
  const vinyl = new THREE.MeshPhysicalMaterial({ color: 0x0b0b0c, roughness: 0.62, roughnessMap: rough, metalness: 0, ior: 1.62, anisotropy: 0.94, anisotropyRotation: Math.PI / 2, envMapIntensity: 1.3 });
  const plain = new THREE.MeshStandardMaterial({ color: 0x0c0c0d, roughness: 0.28 });
  const p = album.pressing, clear = isClear(p), flat = p ? new Art(1024, 1024, p.colors[0], (el) => drawPressing(el, album), 8) : null;
  if (p && flat) {
    flat.texture.channel = 1;
    vinyl.map = flat.texture; vinyl.color.set(0x9a9a9a); plain.color.set(p.colors[0]).multiplyScalar(0.7);
    if (clear) for (const m of [vinyl, plain]) { m.transparent = true; m.opacity = 0.62; }
  }
  const paper = new THREE.MeshStandardMaterial({ map: label.texture, roughness: 0.62 });
  const hole = new THREE.MeshStandardMaterial({ color: 0x030303, roughness: 0.9 });
  const geos: THREE.BufferGeometry[] = [];
  const add = (g: THREE.BufferGeometry, m: THREE.Material, shadow = false) => {
    geos.push(g);
    const mesh = new THREE.Mesh(g, m);
    mesh.castShadow = shadow; mesh.receiveShadow = true;
    object.add(mesh);
    return mesh;
  };
  for (const z of [HALF, -HALF]) add(ring(LABEL_R - 0.001, 0.1478, z, segs), vinyl);
  // raised rim, slightly thicker than the grooves
  const rim = [[0.1476, -HALF], [0.1484, -HALF - 0.0003], [0.1498, -HALF - 0.0002], [DISC_R, 0], [0.1498, HALF + 0.0002], [0.1484, HALF + 0.0003], [0.1476, HALF]];
  add(new THREE.LatheGeometry(rim.map(([x, y]) => new THREE.Vector2(x, y)), segs).rotateX(Math.PI / 2), plain, true);
  const shade = add(new THREE.CylinderGeometry(0.148, 0.148, 0.0012, 48).rotateX(Math.PI / 2), hole, true);
  shade.name = 'record_core';
  const core = new THREE.MeshStandardMaterial({ color: p ? new THREE.Color(p.colors[0]).multiplyScalar(0.5) : 0x030303, roughness: 0.9 });
  // see-through vinyl keeps its shadow but not its black core
  if (clear) core.colorWrite = core.depthWrite = false;
  shade.material = core;
  for (const s of [1, -1]) {
    const g = new THREE.CircleGeometry(LABEL_R, 72); if (s < 0) g.rotateY(Math.PI);
    add(g, paper).position.z = s * (HALF + 0.00012);
    const h = new THREE.CircleGeometry(0.0037, 24); if (s < 0) h.rotateY(Math.PI);
    add(h, hole).position.z = s * (HALF + 0.0002);
  }
  return {
    object,
    dispose() {
      object.removeFromParent();
      for (const g of geos) g.dispose();
      for (const m of [vinyl, plain, paper, hole, core]) m.dispose();
      rough.dispose(); label.dispose(); flat?.dispose();
    },
  };
}
