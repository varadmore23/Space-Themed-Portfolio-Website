/** Where a station's picture lands on the screen. The rig frames with it, and held objects are placed with it. */
import * as THREE from 'three';
import type { StationId } from '../shared/contract';
import { freeArea, headerBottom } from '../shared/store';
import { STATIONS, cabinFov } from '../shared/stations';

const RAD = Math.PI / 180;
/** widest full-frame vertical FOV a close-up may use */
const MAX_FOV = 74;
export const PHONE_WIDTH = 900;
/** degrees the finder's viewer and its frame take up from the phone pose */
const VIEWER_FOV = { y: 14, x: 18 };

export interface Lens { /** tangent of half the vertical FOV */ tan: number; /** picture centre as a fraction of the screen */ cx: number; cy: number }

/** the lens a station ends up with for the current screen, header and panel */
export function lensFor(station: StationId, W: number, H: number): Lens {
  if (station === 'cabin') return { tan: Math.tan((cabinFov(W / H) * RAD) / 2), cx: 0.5, cy: 0.5 };
  const p = W < PHONE_WIDTH ? STATIONS[station].phone : STATIONS[station].wide, f = freeArea.peek();
  const top = Math.max(0, headerBottom.peek() / H - f.y), w = Math.max(f.w, 0.2), h = Math.max(f.h - top, 0.1);
  // a case study on a phone leaves only a strip: show the finder's picture, not the whole instrument
  const strip = station === 'projects' && f.h < 0.4;
  const fov = strip ? VIEWER_FOV.y : p.fov, fovX = strip ? VIEWER_FOV.x : p.fovX;
  const need = Math.max(Math.tan((fov * RAD) / 2) / h, Math.tan((fovX * RAD) / 2) / (w * (W / H)));
  return { tan: Math.min(need, Math.tan((MAX_FOV * RAD) / 2)), cx: f.x + f.w / 2, cy: f.y + top + (f.h - top) / 2 };
}

export interface Hold {
  /** size of the thing in metres */ w: number; h: number;
  /** most of the free height and width it may take, 0..1 */ tall: number; wide: number;
  /** where its middle goes across the free width, 0..1 */ across: number;
  /** nearest it must stay to the visitor along the view, so it clears what stands behind it */ within: number;
}
const SHADE = 8, _f = new THREE.Vector3(), _r = new THREE.Vector3(), _u = new THREE.Vector3();
/**
 * World position for an object held up to the visitor: just under the header, inside the part of the screen no text
 * covers, whatever the window's shape. Returns its distance along the view.
 */
export function holdUp(station: StationId, o: Hold, out: THREE.Vector3): number {
  const W = innerWidth, H = innerHeight, l = lensFor(station, W, H), p = W < PHONE_WIDTH ? STATIONS[station].phone : STATIONS[station].wide, f = freeArea.peek();
  const top = f.y + (headerBottom.peek() + SHADE) / H, free = Math.max(0.12, f.y + f.h - 0.03 - top), slack = 1.1; // it is tilted a little
  const part = Math.min(o.tall * free, (o.wide * f.w * (W / H) * o.h) / o.w);
  const d = Math.min((o.h * slack) / (part * 2 * l.tan), o.within), high = (o.h * slack) / (d * 2 * l.tan);
  const x = (f.x + f.w * o.across - l.cx) * 2 * l.tan * (W / H), y = -(top + high / 2 - l.cy) * 2 * l.tan;
  _f.fromArray(p.look).sub(out.fromArray(p.pos)).normalize(); _r.crossVectors(_f, _u.set(0, 1, 0)).normalize(); _u.crossVectors(_r, _f);
  out.addScaledVector(_f, d).addScaledVector(_r, x * d).addScaledVector(_u, y * d);
  return d;
}
