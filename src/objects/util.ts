/** Small motion and texture helpers for the desk objects. Nothing here allocates per frame. */
import * as THREE from 'three';
import { reducedMotion } from '../shared/store';

/** Critically damped follower: no overshoot, about `settle` seconds to arrive. Jumps when motion is reduced. */
export class Follow {
  v = 0;
  target: number;
  constructor(public x = 0, public settle = 0.45) { this.target = x; }
  /** returns true while the value is still changing */
  step(dt: number): boolean {
    if (this.x === this.target && this.v === 0) return false;
    if (reducedMotion.peek()) { this.x = this.target; this.v = 0; return true; }
    const w = 5.8 / this.settle;
    const d = this.x - this.target;
    const k = Math.exp(-w * dt);
    const c = this.v + w * d;
    this.x = this.target + (d + c * dt) * k;
    this.v = (this.v - w * c * dt) * k;
    if (Math.abs(this.x - this.target) < 1e-5 && Math.abs(this.v) < 1e-4) { this.x = this.target; this.v = 0; }
    return true;
  }
  jump(x = this.target) { this.x = this.target = x; this.v = 0; }
}

/** draw on a canvas and hand back a texture; `redraw` repaints it in place */
export function canvasTexture(w: number, h: number, draw: (c: CanvasRenderingContext2D, w: number, h: number) => void) {
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  const g = canvas.getContext('2d')!;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  const redraw = () => { g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, w, h); draw(g, w, h); texture.needsUpdate = true; };
  redraw();
  // live type may arrive after the first paint
  let alive = true;
  document.fonts?.load('600 40px "Archivo Variable"').then(() => { if (alive) redraw(); }, () => {});
  return { texture, redraw, dispose: () => { alive = false; texture.dispose(); } };
}

export const FONT = '"Archivo Variable", "Helvetica Neue", Arial, sans-serif';

export function eachMesh(root: THREE.Object3D | undefined, fn: (m: THREE.Mesh) => void) {
  root?.traverse((o) => { if ((o as THREE.Mesh).isMesh) fn(o as THREE.Mesh); });
}
