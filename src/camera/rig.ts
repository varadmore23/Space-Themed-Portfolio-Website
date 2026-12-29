/**
 * Camera rig. Follows the route, frames each object inside `freeArea` with a lens shift,
 * and never blocks: a click or key ends any move at once.
 */
import * as THREE from 'three';
import { effect } from '@preact/signals';
import type { StageModule, StationId } from '../shared/contract';
import { aboard, freeArea, headerBottom, moving, reducedMotion, skipMove } from '../shared/store';
import { route } from '../shared/router';
import { HOLE_ON_WINDOW } from '../exterior';
import { PHONE_WIDTH, lensFor } from './lens';
import { onEnter, onReveal } from './reveal';
import { CABIN, STATIONS, concentricPoint, type Pose } from '../shared/stations';

const RAD = Math.PI / 180;
const PARALLAX_X = 0.022, PARALLAX_Y = 0.012;
const PASS_TIME = 1.2, PASS_AT = 0.54, PASS_SLOPE = 0.38;

/** time stamp of the pointer event that ended a move, so the same click does not also open something */
export const lastSkip = { at: -1 };
/** look-around in the cabin view, radians from the resting direction (yaw to the left is positive) */
const look = { yaw: 0, pitch: 0, toYaw: 0, toPitch: 0 };
/** where the visitor was looking before opening an object */
const held = { yaw: 0, pitch: 0 };

const _d = new THREE.Vector3();

const smoother = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
/** cubic from 0 to 1 with chosen end slopes */
const hermite = (t: number, m0: number, m1: number) => {
  const t2 = t * t, t3 = t2 * t;
  return (t3 - 2 * t2 + t) * m0 + (3 * t2 - 2 * t3) + (t3 - t2) * m1;
};
const damp = (dt: number, settle: number) => 1 - Math.exp((-4.6 / settle) * dt);

/** Control point of the travel curve: lifted and drawn back toward the seat, away from the desk objects. */
export function curveControl(from: THREE.Vector3, to: THREE.Vector3, out: THREE.Vector3): THREE.Vector3 {
  const dist = from.distanceTo(to);
  out.addVectors(from, to).multiplyScalar(0.5);
  // moves that end or start at the seat already come from above; sideways moves need the arc
  const sideways = Math.abs(from.x - to.x) / Math.max(dist, 1e-3);
  out.z += 0.42 * dist * sideways;
  out.y += 0.1 * dist;
  return out;
}

export const rig: StageModule = (stage) => {
  const { camera } = stage;
  const canvas = stage.renderer.domElement;
  camera.near = Math.min(camera.near, 0.04);

  let W = 1, H = 1;
  let station: StationId = route.peek().station;
  const pos = new THREE.Vector3(), aim = new THREE.Vector3();
  const from = new THREE.Vector3(), fromAim = new THREE.Vector3(), mid = new THREE.Vector3();
  const to = new THREE.Vector3(), toAim = new THREE.Vector3();
  const pass = new THREE.Vector3().fromArray(concentricPoint(HOLE_ON_WINDOW));
  const passAim = new THREE.Vector3().fromArray(STATIONS.projects.anchor).setY(STATIONS.projects.anchor[1] - 0.2);
  const v0 = new THREE.Vector3(), v1 = new THREE.Vector3();
  let travel = 0, duration = 0, startedAt = 0, viaPass = false;
  /** lens: tangent of half the vertical FOV, and the picture centre as a fraction of the screen */
  let tan = 0.42, cx = 0.5, cy = 0.5;
  let tan0 = tan, cx0 = cx, cy0 = cy, tanTo = tan, cxTo = cx, cyTo = cy;
  let px = 0, py = 0, pxTo = 0, pyTo = 0;
  let settled = false;
  /** metres behind the seat while arriving from the opening */
  let behind = 0;

  const pose = (): Pose => (W < PHONE_WIDTH ? STATIONS[station].phone : STATIONS[station].wide);

  function limits() {
    const half = Math.atan(tanTo), halfX = Math.atan(tanTo * (W / H)), e = CABIN.edge;
    const y = CABIN.pitch * RAD;
    return {
      left: Math.max(0, e.left * RAD - halfX), right: Math.max(0, e.right * RAD - halfX),
      up: Math.max(0, e.up * RAD - half - y), down: Math.max(0, e.down * RAD - half + y),
    };
  }
  let lim = { left: 0, right: 0, up: 0, down: 0 };
  function clampLook() {
    look.toYaw = Math.min(lim.left, Math.max(-lim.right, look.toYaw));
    look.toPitch = Math.min(lim.up, Math.max(-lim.down, look.toPitch));
  }

  /** where the lens should end up for the current station, screen and panel */
  function lens() { const l = lensFor(station, W, H); tanTo = l.tan; cxTo = l.cx; cyTo = l.cy; }
  /** destination point and aim; the cabin aim includes the look-around angles */
  function goal() {
    const p = pose();
    to.fromArray(p.pos);
    if (station !== 'cabin') { toAim.fromArray(p.look); return; }
    const yaw = look.yaw, pitch = CABIN.pitch * RAD + look.pitch, c = Math.cos(pitch) * 2;
    toAim.set(to.x - Math.sin(yaw) * c, to.y + Math.sin(pitch) * 2, to.z - Math.cos(yaw) * c);
  }
  function apply() {
    camera.position.copy(pos);
    camera.up.set(0, 1, 0);
    camera.lookAt(aim);
    camera.fov = (2 * Math.atan(tan)) / RAD;
    camera.aspect = W / H;
    // lens shift: the picture centre moves into the free area without cropping or turning the camera
    const ox = (0.5 - cx) * W, oy = (0.5 - cy) * H;
    if (Math.abs(ox) < 0.5 && Math.abs(oy) < 0.5) { if (camera.view?.enabled) camera.clearViewOffset(); else camera.updateProjectionMatrix(); }
    else camera.setViewOffset(W, H, ox, oy, W, H);
    camera.updateMatrixWorld();
  }
  function arrive() {
    travel = 0; duration = 0;
    goal();
    pos.copy(to); aim.copy(toAim); tan = tanTo; cx = cxTo; cy = cyTo;
    px = pxTo; py = pyTo;
    settled = false;
    if (moving.peek()) moving.value = false;
  }
  function go(next: StationId) {
    const prev = station;
    behind = 0;
    if (prev === 'cabin') { held.yaw = look.toYaw; held.pitch = look.toPitch; }
    station = next;
    const back = next === 'cabin' && aboard.peek();
    look.yaw = look.toYaw = back ? held.yaw : 0;
    look.pitch = look.toPitch = back ? held.pitch : 0;
    lens(); lim = limits();
    if (reducedMotion.peek() || prev === next) { arrive(); apply(); return; }
    goal();
    from.copy(camera.position);
    camera.getWorldDirection(_d);
    fromAim.copy(from).addScaledVector(_d, Math.max(0.5, from.distanceTo(toAim)));
    tan0 = tan; cx0 = cx; cy0 = cy;
    px = py = pxTo = pyTo = 0;
    const dist = from.distanceTo(to);
    viaPass = next === 'projects';
    curveControl(from, to, mid);
    if (viaPass) {
      // tangents for a smooth curve through the concentric point
      v0.subVectors(pass, from).multiplyScalar(1);
      v1.subVectors(to, from).multiplyScalar(0.5);
    }
    duration = viaPass ? PASS_TIME : Math.min(1.05, 0.62 + dist * 0.2);
    startedAt = performance.now(); travel = 1;
    if (!moving.peek()) moving.value = true;
  }
  function along(out: THREE.Vector3, p0: THREE.Vector3, p1: THREE.Vector3, m0: THREE.Vector3 | null, m1: THREE.Vector3 | null, t: number, k: number) {
    const t2 = t * t, t3 = t2 * t;
    out.set(0, 0, 0).addScaledVector(p0, 2 * t3 - 3 * t2 + 1).addScaledVector(p1, 3 * t2 - 2 * t3);
    if (m0) out.addScaledVector(m0, (t3 - 2 * t2 + t) * k);
    if (m1) out.addScaledVector(m1, (t3 - t2) * k);
  }
  /** t in 0..1 of the move's time */
  function sample(t: number) {
    let e: number;
    if (viaPass) {
      if (t < PASS_AT) {
        const u = hermite(t / PASS_AT, 0, PASS_SLOPE);
        along(pos, from, pass, v0, v1, u, 0.6);
        aim.lerpVectors(fromAim, passAim, Math.min(1, u * 1.02));
        e = u * 0.5;
      } else {
        const u = hermite((t - PASS_AT) / (1 - PASS_AT), PASS_SLOPE, 0);
        along(pos, pass, to, v1, null, u, 0.6 * 0.4);
        aim.lerpVectors(passAim, toAim, u);
        e = 0.5 + u * 0.5;
      }
    } else {
      e = smoother(t);
      const a = (1 - e) * (1 - e), b = 2 * e * (1 - e), c = e * e;
      pos.set(0, 0, 0).addScaledVector(from, a).addScaledVector(mid, b).addScaledVector(to, c);
      aim.lerpVectors(fromAim, toAim, e);
    }
    tan = tan0 + (tanTo - tan0) * e; cx = cx0 + (cxTo - cx0) * e; cy = cy0 + (cyTo - cy0) * e;
  }

  function resize() {
    const w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight;
    if (w === W && h === H) return;
    W = w; H = h;
    lens(); lim = limits(); clampLook();
    // a rotated phone reframes at once; easing a new aspect ratio looks like a glitch
    if (!travel) arrive(); else goal();
    apply();
  }
  resize();
  lens(); lim = limits(); arrive(); apply();
  const ro = new ResizeObserver(resize);
  ro.observe(canvas);
  addEventListener('resize', resize);

  const offs = [
    effect(() => { const s = route.value.station; if (s !== station) go(s); }),
    effect(() => { freeArea.value; headerBottom.value; lens(); settled = false; }),
    effect(() => { canvas.style.touchAction = aboard.value && route.value.station === 'cabin' ? 'none' : ''; }),
    effect(() => { if (!aboard.value) { look.toYaw = look.toPitch = held.yaw = held.pitch = 0; settled = false; } }),
    effect(() => { if (skipMove.value && travel) { arrive(); apply(); } }),
    effect(() => { if (reducedMotion.value) { pxTo = pyTo = 0; if (travel) arrive(); settled = false; } }),
  ];

  onReveal((p, centre) => {
    if (station !== 'cabin') return;
    if (!p) return;
    _d.set(p[0] - CABIN.eye[0], p[1] - CABIN.eye[1], p[2] - CABIN.eye[2]);
    const yaw = Math.atan2(-_d.x, -_d.z), pitch = Math.atan2(_d.y, Math.hypot(_d.x, _d.z)) - CABIN.pitch * RAD;
    if (centre) { look.toYaw = yaw; look.toPitch = 0; clampLook(); settled = false; return; }
    const tx = tanTo * (W / H), dy = yaw - look.toYaw, dp = pitch - look.toPitch;
    // points already on screen leave the view alone
    if (Math.abs(dy) > Math.atan(tx * 0.95)) look.toYaw = yaw - Math.sign(dy) * Math.atan(tx * 0.6);
    if (Math.abs(dp) > Math.atan(tanTo * 0.9)) look.toPitch = pitch - Math.sign(dp) * Math.atan(tanTo * 0.6);
    clampLook(); settled = false;
  });

  onEnter((rush) => {
    if (station !== 'cabin' || travel || reducedMotion.peek()) return;
    behind = rush ? 0.42 : 0.12; tan = tanTo * (rush ? 2.3 : 1.25); settled = false;
  });

  /* ---------- input ---------- */
  const skip = (e: Event) => {
    if (!travel) return;
    lastSkip.at = e.timeStamp;
    skipMove.value++;
  };
  const free = () => aboard.peek() && station === 'cabin' && !travel;
  const ARROWS: Record<string, [number, number]> = { ArrowLeft: [1, 0], ArrowRight: [-1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] };
  const onKey = (e: KeyboardEvent) => {
    if (!e.repeat && !['Shift', 'Control', 'Alt', 'Meta'].includes(e.key)) skip(e);
    const a = ARROWS[e.key];
    if (!a || !free() || e.altKey || e.ctrlKey || e.metaKey || e.defaultPrevented) return;
    if ((e.target as Element | null)?.closest?.('input,textarea,select,[contenteditable],[role=tablist],[role=dialog],dialog')) return;
    e.preventDefault();
    look.toYaw += a[0] * 5 * RAD; look.toPitch += a[1] * 4 * RAD;
    clampLook(); settled = false;
  };
  let drag = -1, lastX = 0, lastY = 0, moved = 0;
  const onDown = (e: PointerEvent) => {
    if (!free() || !e.isPrimary || e.button) return;
    drag = e.pointerId; lastX = e.clientX; lastY = e.clientY; moved = 0;
  };
  const fine = matchMedia('(hover: hover) and (pointer: fine)');
  const onMove = (e: PointerEvent) => {
    if (e.pointerId === drag) {
      const dx = e.clientX - lastX, dy = e.clientY - lastY;
      lastX = e.clientX; lastY = e.clientY; moved += Math.abs(dx) + Math.abs(dy);
      if (moved < 6 || !free()) return;
      // the picture stays under the finger
      const perPx = (2 * tanTo) / H;
      look.toYaw += dx * perPx; look.toPitch += dy * perPx;
      clampLook(); settled = false;
    }
    if (e.pointerType === 'mouse' && fine.matches && !reducedMotion.peek() && station === 'cabin') {
      pxTo = (e.clientX / W - 0.5) * 2 * PARALLAX_X; pyTo = -(e.clientY / H - 0.5) * 2 * PARALLAX_Y;
      settled = false;
    }
  };
  const onEnd = (e: PointerEvent) => { if (e.pointerId === drag) drag = -1; };
  addEventListener('keydown', onKey, true);
  addEventListener('pointerdown', skip, true);
  canvas.addEventListener('pointerdown', onDown);
  addEventListener('pointermove', onMove, { passive: true });
  addEventListener('pointerup', onEnd);
  addEventListener('pointercancel', onEnd);

  /* ---------- frame ---------- */
  const stop = stage.onFrame((dt) => {
    if (travel) {
      const t = Math.min(1, (performance.now() - startedAt) / (duration * 1000));
      if (t >= 1) arrive(); else sample(t);
      apply();
      return;
    }
    if (settled) return;
    const cut = reducedMotion.peek();
    if (behind) behind = cut || behind < 5e-4 ? 0 : behind * Math.exp(-2.6 * dt);
    const k = cut ? 1 : damp(dt, behind ? 1.5 : drag >= 0 ? 0.12 : 0.4), kp = cut ? 1 : damp(dt, 0.7);
    look.yaw += (look.toYaw - look.yaw) * k; look.pitch += (look.toPitch - look.pitch) * k;
    px += (pxTo - px) * kp; py += (pyTo - py) * kp;
    tan += (tanTo - tan) * k; cx += (cxTo - cx) * k; cy += (cyTo - cy) * k;
    goal();
    pos.copy(to); aim.copy(toAim);
    if (station === 'cabin') { pos.x += px; pos.y += py; pos.z += behind; }
    apply();
    settled = !behind && Math.abs(look.toYaw - look.yaw) + Math.abs(look.toPitch - look.pitch) < 2e-5
      && Math.abs(pxTo - px) + Math.abs(pyTo - py) < 1e-5
      && Math.abs(tanTo - tan) + Math.abs(cxTo - cx) + Math.abs(cyTo - cy) < 2e-5;
  });

  return () => {
    stop(); ro.disconnect(); onReveal(null); onEnter(null);
    for (const off of offs) off();
    removeEventListener('resize', resize);
    removeEventListener('keydown', onKey, true);
    removeEventListener('pointerdown', skip, true);
    canvas.removeEventListener('pointerdown', onDown);
    removeEventListener('pointermove', onMove);
    removeEventListener('pointerup', onEnd);
    removeEventListener('pointercancel', onEnd);
    camera.clearViewOffset();
    if (moving.peek()) moving.value = false;
  };
};
