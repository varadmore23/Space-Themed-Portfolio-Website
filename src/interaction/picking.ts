/** Click, tap and hover on 3D objects. The nearest solid thing wins; glass does not count. */
import * as THREE from 'three';
import type { Pickable, StationId } from '../shared/contract';
import { aboard, attention, moving } from '../shared/store';
import { navigate, parse, route } from '../shared/router';
import { blocked, isInside, rootOf, shown } from './occlusion';
import { lastSkip } from '../camera/rig';

const MOUSE_SLOP = 6;
const TOUCH_SLOP = 14;
const HOLD_MS = 700;
const HOVER_MS = 60;
/** extra samples around a fingertip, in CSS pixels */
const FINGER: readonly (readonly [number, number])[] = [
  [0, -12], [12, 0], [0, 12], [-12, 0], [17, -17], [17, 17], [-17, 17], [-17, -17], [0, -28], [28, 0], [0, 28], [-28, 0],
];

export function createPicker(canvas: HTMLCanvasElement, camera: THREE.PerspectiveCamera) {
  const items = new Set<Pickable>();
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const found: THREE.Intersection[] = [];
  let down: { id: number; x: number; y: number; at: number; swallowed: boolean } | null = null;
  let hoverX = 0, hoverY = 0, hoverTimer = 0;
  let hoverStation: StationId | null = null;
  let hovered: Pickable | null = null;

  const live = (p: Pickable) => aboard.peek() && (p.at ?? 'cabin') === route.peek().station && shown(p.object);

  /** `exact` also tests every solid mesh in the cabin (about 20 ms), so it is kept for real clicks, not hovering */
  function at(x: number, y: number, exact: boolean): Pickable | null {
    const box = canvas.getBoundingClientRect();
    if (!box.width || !box.height) return null;
    ndc.set(((x - box.left) / box.width) * 2 - 1, 1 - ((y - box.top) / box.height) * 2);
    if (Math.abs(ndc.x) > 1 || Math.abs(ndc.y) > 1) return null;
    ray.setFromCamera(ndc, camera);
    ray.near = camera.near;
    let best: Pickable | null = null, near = Infinity, depth = -1;
    for (const p of items) {
      if (!live(p)) continue;
      found.length = 0;
      ray.intersectObject(p.object, true, found);
      for (const h of found) {
        if (h.distance > near + 1e-6 || !shown(h.object)) continue;
        // with equal distance the more deeply nested pickable is the specific one
        let d = 0;
        for (let o: THREE.Object3D | null = p.object; o; o = o.parent) d++;
        if (h.distance < near - 1e-6 || d > depth) { best = p; near = h.distance; depth = d; }
        break;
      }
    }
    found.length = 0;
    if (!best || !exact) return best;
    const own = best.object;
    return blocked(rootOf(own), ray, near - 0.004, (o) => isInside(o, own)) ? null : best;
  }
  function find(x: number, y: number, touch: boolean, exact = true): Pickable | null {
    const hit = at(x, y, exact);
    if (hit || !touch) return hit;
    for (const [dx, dy] of FINGER) { const near = at(x + dx, y + dy, exact); if (near) return near; }
    return null;
  }
  const stationOf = (p: Pickable | null): StationId | null => {
    if (!p?.href || route.peek().station !== 'cabin') return null;
    const s = parse(p.href).station;
    return s === 'cabin' ? null : s;
  };
  function setHover(p: Pickable | null) {
    canvas.style.cursor = p ? 'pointer' : '';
    if (p !== hovered) { hovered?.onHover?.(false); hovered = p; p?.onHover?.(true); }
    const s = stationOf(p);
    if (s === hoverStation) return;
    // only clear what this module set, a focused link may own `attention`
    if (s) attention.value = s;
    else if (attention.peek() === hoverStation) attention.value = null;
    hoverStation = s;
  }
  function hover() {
    hoverTimer = 0;
    setHover(moving.peek() || down ? null : find(hoverX, hoverY, false, false));
  }
  const onMove = (e: PointerEvent) => {
    if (e.pointerType === 'touch') return;
    hoverX = e.clientX; hoverY = e.clientY;
    if (!hoverTimer) hoverTimer = window.setTimeout(hover, HOVER_MS);
  };
  const onLeave = () => { clearTimeout(hoverTimer); hoverTimer = 0; setHover(null); };
  const onDown = (e: PointerEvent) => {
    if (!e.isPrimary || e.button) return;
    down = { id: e.pointerId, x: e.clientX, y: e.clientY, at: e.timeStamp, swallowed: moving.peek() || lastSkip.at === e.timeStamp };
    // a pressed finger names the object, like hovering does
    if (e.pointerType !== 'mouse' && !down.swallowed) setHover(find(e.clientX, e.clientY, true, false));
  };
  const onUp = (e: PointerEvent) => {
    const d = down;
    if (!d || e.pointerId !== d.id) return;
    down = null;
    if (e.pointerType !== 'mouse') setHover(null);
    const touch = e.pointerType !== 'mouse';
    if (d.swallowed || e.timeStamp - d.at > HOLD_MS) return;
    if (Math.hypot(e.clientX - d.x, e.clientY - d.y) > (touch ? TOUCH_SLOP : MOUSE_SLOP)) return;
    const p = find(e.clientX, e.clientY, touch);
    if (!p) return;
    setHover(null);
    if (p.onActivate) p.onActivate();
    if (p.href) navigate(p.href);
  };
  const onCancel = () => { down = null; setHover(null); };

  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerleave', onLeave);
  canvas.addEventListener('pointerdown', onDown);
  addEventListener('pointerup', onUp);
  addEventListener('pointercancel', onCancel);

  return {
    pickable(p: Pickable) { items.add(p); return () => { items.delete(p); }; },
    /** what a click at these client coordinates would open; used by tests */
    probe: (x: number, y: number, touch = false) => find(x, y, touch)?.label ?? null,
    dispose() {
      clearTimeout(hoverTimer);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerleave', onLeave);
      canvas.removeEventListener('pointerdown', onDown);
      removeEventListener('pointerup', onUp);
      removeEventListener('pointercancel', onCancel);
      canvas.style.cursor = '';
      items.clear();
    },
  };
}
