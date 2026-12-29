import * as THREE from 'three';
import { effect } from '@preact/signals';
import type { Stage } from '../shared/contract';
import { attention, named } from '../shared/store';
import { route } from '../shared/router';
import { STATIONS, boxOf, type ObjectId } from '../shared/stations';
import { NAMES, els, focus, live } from './Hotspots';

/** keeps the links on their objects; hides the ones behind something */
export function track(stage: Stage): () => void {
  const { camera } = stage;
  const canvas = stage.renderer.domElement;
  const n = NAMES.length;
  const anchors = NAMES.map((s) => new THREE.Vector3().fromArray(s.anchor));
  // Hidden or not is decided with one box per desk object: exact enough for a marker, and nearly free.
  const solid = (['finder', 'webb', 'turntable', 'crate', 'shelf', 'cabinet', 'console', 'leaningSleeve'] as ObjectId[]).map((o) => {
    const { pos: p, size: s } = boxOf(o);
    const box = new THREE.Box3().setFromCenterAndSize(new THREE.Vector3(...p), new THREE.Vector3(...s));
    return { box, owner: NAMES.filter((s) => STATIONS[s.station].objects.includes(o)) };
  });
  const lastX = new Float32Array(n).fill(-1e4), lastY = new Float32Array(n).fill(-1e4);
  const state = new Int8Array(n).fill(-1), hidden = new Uint8Array(n);
  const ray = new THREE.Ray(), p = new THREE.Vector3(), at = new THREE.Vector3();
  let W = canvas.clientWidth, H = canvas.clientHeight, clock = 1;
  const ro = new ResizeObserver(() => { W = canvas.clientWidth; H = canvas.clientHeight; });
  ro.observe(canvas);
  live.value = true;

  const stop = stage.onFrame((dt) => {
    if (route.peek().station !== 'cabin' || !els.size) return;
    const rocky = document.getElementById('rocky-name');
    if (rocky && (attention.peek() === 'rocky' || document.activeElement === rocky)) {
      p.fromArray(STATIONS.rocky.anchor).project(camera);
      const x = THREE.MathUtils.clamp((p.x * 0.5 + 0.5) * W, 58, W - 58);
      const y = THREE.MathUtils.clamp((0.5 - p.y * 0.5) * H, 44, H - 20);
      rocky.style.transform = `translate(${x}px,${y}px) translate(-50%, -100%)`;
    }
    clock += dt;
    if (clock > 0.2) {
      clock = 0;
      ray.origin.copy(camera.position);
      for (let i = 0; i < n; i++) {
        ray.direction.copy(anchors[i]).sub(camera.position);
        const dist = ray.direction.length();
        ray.direction.divideScalar(dist);
        hidden[i] = 0;
        for (const s of solid) {
          if (!s.owner.includes(NAMES[i]) && ray.intersectBox(s.box, at) && at.distanceTo(camera.position) < dist) { hidden[i] = 1; break; }
        }
      }
    }
    for (let i = 0; i < n; i++) {
      const key = NAMES[i].key, el = els.get(key);
      if (!el) continue;
      p.copy(anchors[i]).project(camera);
      let x = (p.x * 0.5 + 0.5) * W, y = (0.5 - p.y * 0.5) * H;
      const side = 52;
      // close to the edge the label would be cut in half
      const off = p.z > 1 || x < side || x > W - side || y < 32 || y > H - 32;
      // the link in use, or the object under the pointer: its name always shows
      const isFocused = focus.key === key || named.peek() === key;
      if (isFocused) {
        // never let the focused link leave the screen
        x = Math.min(W - 64, Math.max(64, p.z > 1 ? W - x : x)); y = Math.min(H - 64, Math.max(64, y));
      } else if (off) { x = Math.min(W - 24, Math.max(24, x)); y = Math.min(H - 24, Math.max(24, y)); }
      if (Math.abs(x - lastX[i]) > 0.2 || Math.abs(y - lastY[i]) > 0.2 || state[i] < 0) {
        lastX[i] = x; lastY[i] = y;
        el.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0)`;
      }
      const s = !isFocused && (off || hidden[i]) ? 1 : 0;
      if (s !== state[i]) { state[i] = s; el.toggleAttribute('data-away', s === 1); }
    }
  });
  // a remounted list starts at the origin, so place everything again
  const offRoute = effect(() => { route.value; state.fill(-1); });
  return () => { stop(); offRoute(); ro.disconnect(); live.value = false; };
}
