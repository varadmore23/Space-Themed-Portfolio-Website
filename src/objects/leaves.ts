/** The leaves of the logbook: one for each section but the last, turned over the spine and bent by the hand that turns them. */
import * as THREE from 'three';
import type { LogTab, SiteContent, Stage } from '../shared/contract';
import { LOG_TABS } from '../ui/nav';
import { reducedMotion } from '../shared/store';
import { sound } from '../shared/sound';
import { wrap } from './badgeArt';
import { FONT, canvasTexture } from './util';

const NX = 28, NZ = 8, TURN = 0.95;
const ease = (t: number) => t * t * (3 - 2 * t);

export function drawPage(c: CanvasRenderingContext2D, w: number, h: number, content: SiteContent, tab: LogTab | null) {
  c.fillStyle = '#d6cbb4'; c.fillRect(0, 0, w, h);
  // darker toward the spine, where the page dips
  const g = c.createLinearGradient(tab ? 0 : w, 0, tab ? w * 0.16 : w * 0.84, 0); g.addColorStop(0, 'rgba(60,44,24,.42)'); g.addColorStop(1, 'rgba(60,44,24,0)'); c.fillStyle = g; c.fillRect(0, 0, w, h);
  const m = w * 0.09, line = h / 24;
  c.strokeStyle = 'rgba(70,84,98,.28)'; c.lineWidth = 1.5; c.beginPath();
  for (let y = line * 4; y < h - line; y += line) { c.moveTo(m, y); c.lineTo(w - m, y); }
  c.stroke();
  if (!tab) return;
  c.strokeStyle = 'rgba(150,70,50,.35)'; c.beginPath(); c.moveTo(m * 2.6, line * 1.4); c.lineTo(m * 2.6, h - line); c.stroke();
  c.fillStyle = '#0d0b08'; c.textBaseline = 'alphabetic';
  c.font = `640 ${line * 1.25}px ${FONT}`; c.fillText(LOG_TABS.find((t) => t.tab === tab)!.label, m * 4, line * 2.7, w - m * 5);
  let y = line * 5 - line * 0.28;
  for (const e of content.log.filter((x) => x.tab === tab)) {
    c.font = `660 ${line * 0.8}px ${FONT}`; const rows = wrap(c, e.title, w - m * 5);
    if (y + line * rows.length > h - line * 1.2) break; // the page beside the book lists them all
    c.font = `540 ${line * 0.58}px ${FONT}`; c.fillStyle = '#2f291f'; c.fillText(e.start, m * 0.8, y, m * 1.4);
    c.font = `660 ${line * 0.8}px ${FONT}`; c.fillStyle = '#0d0b08'; for (const r of rows) { c.fillText(r, m * 4, y); y += line; } y -= line;
    c.font = `500 ${line * 0.7}px ${FONT}`; c.fillStyle = '#2f291f'; c.fillText(wrap(c, e.org, w - m * 5)[0], m * 4, y + line);
    y += line * 3;
  }
}

export interface Leaves { /** section that should lie open, counted from 0 */ show(i: number): void; /** `open` is how far the cover is up, 0 to 1 */ step(dt: number, open: number): void; dispose(): void }
/** `page` is the box of the printed sheet in the closed book, in world space; the spine is its left edge. */
export function makeLeaves(stage: Stage, content: SiteContent, page: THREE.Box3): Leaves {
  const n = LOG_TABS.length - 1, W = page.max.x - page.min.x, D = page.max.z - page.min.z, root = new THREE.Group();
  root.position.set(page.min.x, page.max.y, (page.min.z + page.max.z) / 2); root.name = 'log_leaves'; stage.scene.add(root);
  const th = 1024, tw = Math.round((th * W) / D), trash: { dispose(): void }[] = [];
  const blank = canvasTexture(tw, th, (c) => drawPage(c, tw, th, content, null)); trash.push(blank);
  const backMat = new THREE.MeshStandardMaterial({ map: blank.texture, roughness: 0.93, side: THREE.BackSide }); trash.push(backMat);
  const index: number[] = [];
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const a = j * (NX + 1) + i, b = a + 1, c = a + NX + 1, d = c + 1; index.push(a, c, b, b, c, d); }
  const leaves = Array.from({ length: n }, (_, i) => {
    const count = (NX + 1) * (NZ + 1), front = new THREE.BufferGeometry(), pos = new THREE.BufferAttribute(new Float32Array(count * 3), 3), nor = new THREE.BufferAttribute(new Float32Array(count * 3), 3), uv = new Float32Array(count * 2), uvBack = new Float32Array(count * 2);
    for (let j = 0; j <= NZ; j++) for (let k = 0; k <= NX; k++) { const o = (j * (NX + 1) + k) * 2; uv[o] = k / NX; uvBack[o] = 1 - k / NX; uv[o + 1] = uvBack[o + 1] = 1 - j / NZ; }
    front.setAttribute('position', pos); front.setAttribute('normal', nor); front.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); front.setIndex(index);
    const back = new THREE.BufferGeometry(); back.setAttribute('position', pos); back.setAttribute('normal', nor); back.setAttribute('uv', new THREE.BufferAttribute(uvBack, 2)); back.setIndex(index);
    const art = canvasTexture(tw, th, (c) => drawPage(c, tw, th, content, LOG_TABS[i].tab)), mat = new THREE.MeshStandardMaterial({ map: art.texture, roughness: 0.93, side: THREE.FrontSide });
    const a = new THREE.Mesh(front, mat), b = new THREE.Mesh(back, backMat);
    for (const m of [a, b]) { m.frustumCulled = false; m.receiveShadow = true; m.name = `log_leaf_${i}`; root.add(m); }
    a.castShadow = true; trash.push(front, back, art, mat);
    return { front, pos, nor, k: 0, was: -1 };
  });
  /** the sheet as a chain of short straight pieces: each leans a little further, or less, than the one before */
  function bend(i: number, k: number) {
    const l = leaves[i]; if (l.was === k) return; l.was = k;
    const p = l.pos.array as Float32Array, turned = ease(k), sway = Math.sin(k * Math.PI * 2) * 0.95, belly = Math.sin(k * Math.PI) * 0.35;
    const lie = 0.0004 + (n - i) * 0.00035 * (1 - turned) + i * 0.00035 * turned;
    for (let j = 0; j <= NZ; j++) {
      // the corner that is held goes first
      const near = j / NZ - 0.5, lead = 1 + near * 0.55; let x = 0, y = lie;
      for (let s = 0; s <= NX; s++) {
        const o = (j * (NX + 1) + s) * 3; p[o] = x; p[o + 1] = Math.max(lie, y) - (k === 1 ? Math.sin((s / NX) * Math.PI) * 0.0035 : 0); p[o + 2] = (j / NZ - 0.5) * D;
        const u = s / NX, a = Math.min(Math.PI, Math.max(0, turned * Math.PI + sway * lead * (u - 0.35) - belly * (u - 0.5) * (u - 0.5)));
        x += Math.cos(a) * (W / NX); y += Math.sin(a) * (W / NX);
      }
    }
    l.pos.needsUpdate = true; l.front.computeVertexNormals(); l.nor.needsUpdate = true;
  }
  let goal = 0, wasOpen = false;
  leaves.forEach((_, i) => bend(i, 0));
  return {
    show(i) { goal = Math.min(n, Math.max(0, i)); },
    step(dt, open) {
      root.visible = open > 0.02;
      // nothing turns until the cover is out of the way, and the leaves are back before it falls
      const ready = open > 0.86, room = Math.max(0, (open - 0.12) / 0.88);
      for (let i = 0; i < n; i++) {
        const l = leaves[i], to = i < goal && (ready || wasOpen) ? 1 : 0, before = l.k;
        if (reducedMotion.peek()) l.k = i < goal && open > 0.5 ? 1 : 0;
        else if (to > l.k) { if (i === 0 || leaves[i - 1].k > 0.2) l.k = Math.min(1, l.k + dt / TURN); }
        else if (to < l.k) { if (i === n - 1 || leaves[i + 1].k < 0.8) l.k = Math.max(0, l.k - dt / TURN); }
        if (!ready) l.k = Math.min(l.k, room);
        if (ready && ((before === 0 && l.k > 0) || (before === 1 && l.k < 1))) sound('page');
        bend(i, l.k);
      }
      wasOpen = ready;
    },
    dispose() { stage.scene.remove(root); for (const t of trash) t.dispose(); },
  };
}
