/** Placement, textures and turning by hand, shared by the sleeves, volumes, platter and telescope. */
import * as THREE from 'three';
import type { Stage } from '../shared/contract';
import { fontsReady, makeCanvas } from './art';

/** A canvas texture that starts blank in `ground` and repaints when its artwork is ready. */
export class Art {
  readonly texture: THREE.CanvasTexture;
  private canvas: HTMLCanvasElement;
  private dead = false;
  /** resolves when the first drawing is on the canvas */
  readonly ready: Promise<void>;
  constructor(w: number, h: number, ground: string, draw: (el: HTMLCanvasElement) => void | Promise<void>, anisotropy = 4) {
    const [el, c] = makeCanvas(w, h);
    c.fillStyle = ground; c.fillRect(0, 0, el.width, el.height);
    this.canvas = el;
    this.texture = new THREE.CanvasTexture(el);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.anisotropy = anisotropy;
    this.ready = fontsReady().then(async () => {
      if (this.dead) return;
      await draw(el);
      if (!this.dead) this.texture.needsUpdate = true;
    });
  }
  dispose() {
    this.dead = true;
    this.texture.dispose();
    this.canvas.width = this.canvas.height = 1;
  }
}

/** Orientation whose +Z looks along `n` with +Y as upright as possible. */
export function facing(n: THREE.Vector3, out = new THREE.Quaternion()): THREE.Quaternion {
  const z = n.clone().normalize(), x = new THREE.Vector3(0, 1, 0).cross(z).normalize();
  return out.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, z.clone().cross(x), z));
}

/** Position on the curve from a to b that leaves a along `via`. */
export function arc(a: THREE.Vector3, via: THREE.Vector3, b: THREE.Vector3, k: number, out: THREE.Vector3): THREE.Vector3 {
  const u = 1 - k;
  return out.set(0, 0, 0).addScaledVector(a, u * u).addScaledVector(via, 2 * u * k).addScaledVector(b, k * k);
}
export const ease = (k: number) => { const t = Math.min(1, Math.max(0, k)); return t * t * (3 - 2 * t); };
/** progress of k through the window a..b, eased */
export const part = (k: number, a: number, b: number) => ease((k - a) / (b - a));

export interface Turnable {
  /** what the pointer has to touch; null when turning is not possible now */
  object: () => THREE.Object3D | null;
  /** node whose local `axis` is the spindle */
  pivot: () => THREE.Object3D | null;
  axis: THREE.Vector3;
  turn: (radians: number) => void;
  release?: (radiansPerSecond: number) => void;
}
/** Turn a disc by dragging anywhere on it: the point that was touched stays under the pointer. */
export function turnByHand(stage: Stage, t: Turnable): () => void {
  const canvas = stage.renderer.domElement;
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), plane = new THREE.Plane();
  const c = new THREE.Vector3(), n = new THREE.Vector3(), u = new THREE.Vector3(), v = new THREE.Vector3(), p = new THREE.Vector3(), q = new THREE.Quaternion();
  let id = -1, last = 0, at = 0, speed = 0;
  const aim = (e: PointerEvent) => {
    const b = canvas.getBoundingClientRect();
    ndc.set(((e.clientX - b.left) / b.width) * 2 - 1, 1 - ((e.clientY - b.top) / b.height) * 2);
    ray.setFromCamera(ndc, stage.camera);
  };
  const angle = (): number | null => {
    const node = t.pivot();
    if (!node) return null;
    node.getWorldPosition(c);
    // the parent frame does not spin, so the measured angle is not disturbed by the turn itself
    (node.parent ?? node).getWorldQuaternion(q);
    n.copy(t.axis).applyQuaternion(q).normalize();
    u.set(Math.abs(n.y) > 0.9 ? 1 : 0, Math.abs(n.y) > 0.9 ? 0 : 1, 0).cross(n).normalize(); v.crossVectors(n, u);
    if (!ray.ray.intersectPlane(plane.setFromNormalAndCoplanarPoint(n, c), p)) return null;
    p.sub(c);
    return p.length() < 0.008 ? null : Math.atan2(p.dot(v), p.dot(u));
  };
  const down = (e: PointerEvent) => {
    const o = t.object();
    if (!o || !e.isPrimary || e.button || id >= 0) return;
    aim(e);
    if (!ray.intersectObject(o, true).length) return;
    const a = angle();
    if (a === null) return;
    id = e.pointerId; last = a; at = e.timeStamp; speed = 0;
    canvas.setPointerCapture(id);
  };
  const move = (e: PointerEvent) => {
    if (e.pointerId !== id) return;
    aim(e);
    const a = angle();
    if (a === null) return;
    const d = Math.atan2(Math.sin(a - last), Math.cos(a - last)), dt = Math.max(1, e.timeStamp - at) / 1000;
    last = a; at = e.timeStamp;
    speed += (d / dt - speed) * 0.4;
    t.turn(d);
  };
  const up = (e: PointerEvent) => {
    if (e.pointerId !== id) return;
    id = -1;
    t.release?.(e.timeStamp - at < 60 ? speed : 0);
  };
  const touch = (e: TouchEvent) => { if (id >= 0) e.preventDefault(); };
  canvas.addEventListener('pointerdown', down);
  canvas.addEventListener('pointermove', move);
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('touchstart', touch, { passive: false });
  canvas.addEventListener('touchmove', touch, { passive: false });
  return () => {
    canvas.removeEventListener('pointerdown', down);
    canvas.removeEventListener('pointermove', move);
    canvas.removeEventListener('pointerup', up);
    canvas.removeEventListener('pointercancel', up);
    canvas.removeEventListener('touchstart', touch);
    canvas.removeEventListener('touchmove', touch);
  };
}

/** World position of an anchor from the model, or a stated fallback while the model lacks it. */
export function anchor(stage: Stage, name: string, fallback: THREE.Vector3): THREE.Vector3 {
  const n = stage.node(name);
  if (!n) return fallback;
  n.updateWorldMatrix(true, false);
  return n.getWorldPosition(new THREE.Vector3());
}
export const isPhone = () => innerWidth < 900;
