/**
 * Where the camera goes for each station, and where its hotspot sits.
 * Everything is derived from layout.json, so moving an object on the desk moves its close-up with it.
 * Owner: camera and interaction.
 */
import layout from './layout.json';
import type { StationId } from './contract';

export type V3 = readonly [number, number, number];
export type ObjectId = keyof typeof layout.objects;

export interface Pose {
  pos: V3;
  look: V3;
  /** vertical angle in degrees that has to fit inside the free part of the screen */
  fov: number;
  /** horizontal angle in degrees that has to fit inside the free part of the screen */
  fovX: number;
}
export interface Station {
  id: StationId;
  /** short name used on the hotspot and in the guide */
  label: string;
  href: string;
  wide: Pose;
  phone: Pose;
  /** world position of the hotspot marker in the cabin view */
  anchor: V3;
  /** which side of the marker the label sits on */
  side: 'above' | 'below' | 'left' | 'right';
  /** layout objects that open this station when clicked in the cabin view */
  objects: ObjectId[];
}

/** a point relative to an object's footprint centre */
const near = (id: ObjectId, dx = 0, dy = 0, dz = 0): V3 => {
  const p = layout.objects[id].pos;
  return [p[0] + dx, p[1] + dy, p[2] + dz];
};
/** centre and size of the box an object fills in the cabin view; the log's layout size is for the open book */
export function boxOf(id: ObjectId): { pos: V3; size: V3 } {
  const o = layout.objects[id] as { pos: number[]; size?: number[] };
  const [x, y, z] = o.pos, [w, h, d] = o.size ?? [0.1, 0.1, 0.1];
  if (id === 'log') return { pos: [x + w / 4, y + h / 2, z], size: [w / 2, h, d] };
  return { pos: [x, y + h / 2, z], size: [w, h, d] };
}
const ring = layout.objects.finder.ringCenter as unknown as V3;
const eye = layout.eye as unknown as V3;
const win = layout.window.center as unknown as V3;

export const CABIN = {
  eye,
  /** degrees; negative looks down at the desk */
  pitch: -1.6,
  fovWide: 46,
  fovPhone: 66,
  /** furthest direction the edge of the picture may show, in degrees from straight ahead */
  edge: { left: 56, right: 56, up: 33, down: 36 },
} as const;

/** cabin vertical FOV: 46 on landscape screens, 66 on a tall phone, blended between */
export function cabinFov(aspect: number): number {
  const k = Math.min(1, Math.max(0, (1.45 - aspect) / (1.45 - 0.5)));
  return CABIN.fovWide + (CABIN.fovPhone - CABIN.fovWide) * k;
}

/**
 * The point from which the finder ring sits exactly around the black hole, `back` metres in front of the ring.
 * The hole is effectively at infinity, so its direction is the one seen from the seat through `hole` on the window plane.
 * The window rim encloses both, a little off centre.
 */
export function concentricPoint(hole: { x: number; y: number; z: number }, back = 0.42): V3 {
  const d = [hole.x - eye[0], hole.y - eye[1], hole.z - eye[2]];
  const l = Math.hypot(d[0], d[1], d[2]);
  return [ring[0] - (d[0] / l) * back, ring[1] - (d[1] / l) * back, ring[2] - (d[2] / l) * back];
}

const cabinPose = (fov: number): Pose => ({
  pos: eye,
  look: [eye[0], eye[1] + Math.tan((CABIN.pitch * Math.PI) / 180) * 2, eye[2] - 2],
  fov,
  fovX: 1,
});

export const STATIONS: Record<StationId, Station> = {
  cabin: {
    id: 'cabin', label: 'Cabin', href: '/', anchor: win, side: 'above', objects: [],
    wide: cabinPose(CABIN.fovWide), phone: cabinPose(CABIN.fovPhone),
  },
  projects: {
    id: 'projects', label: 'Projects', href: '/projects', side: 'above', objects: ['finder'],
    anchor: [ring[0], ring[1] + 0.2, ring[2]],
    wide: { pos: [ring[0] + 0.08, ring[1] + 0.08, ring[2] + 0.78], look: [ring[0], ring[1] - 0.03, ring[2]], fov: 34, fovX: 34 },
    phone: { pos: [ring[0] + 0.06, ring[1] + 0.06, ring[2] + 0.74], look: [ring[0], ring[1] - 0.01, ring[2]], fov: 32, fovX: 32 },
  },
  log: {
    id: 'log', label: 'Experience', href: '/log', side: 'below', objects: ['log'],
    anchor: near('log', 0.08, 0.02, 0.09),
    wide: { pos: near('log', -0.02, 0.62, 0.46), look: near('log', -0.02, 0.02, -0.02), fov: 34, fovX: 40 },
    phone: { pos: near('log', -0.02, 0.6, 0.4), look: near('log', -0.015, 0.02, 0), fov: 32, fovX: 40 },
  },
  about: {
    id: 'about', label: 'About', href: '/about', side: 'above', objects: ['cabinet', 'badge'],
    anchor: near('badge', 0, 0.2, 0),
    wide: { pos: near('cabinet', 0.14, 0.64, 0.74), look: near('cabinet', 0.0, 0.09, 0.11), fov: 33, fovX: 30 },
    phone: { pos: near('cabinet', 0.12, 0.62, 0.68), look: near('cabinet', 0, 0.1, 0.11), fov: 32, fovX: 30 },
  },
  albums: {
    id: 'albums', label: 'Albums', href: '/albums', side: 'above', objects: ['crate', 'turntable', 'leaningSleeve'],
    anchor: near('crate', -0.16, 0.33, 0.05),
    wide: { pos: near('crate', -0.26, 0.52, 1.02), look: near('crate', -0.09, 0.22, 0.08), fov: 38, fovX: 38 },
    phone: { pos: near('crate', -0.2, 0.52, 0.98), look: near('crate', -0.04, 0.24, 0.06), fov: 36, fovX: 34 },
  },
  manga: {
    id: 'manga', label: 'Manga', href: '/manga', side: 'above', objects: ['shelf'],
    anchor: near('shelf', 0.04, 0.24, 0.05),
    wide: { pos: near('shelf', 0.14, 0.3, 0.9), look: near('shelf', 0, 0.13, 0), fov: 28, fovX: 43 },
    phone: { pos: near('shelf', 0.12, 0.28, 0.84), look: near('shelf', 0, 0.13, 0), fov: 26, fovX: 40 },
  },
  playlist: {
    id: 'playlist', label: 'Playlist', href: '/playlist', side: 'above', objects: ['webb'],
    anchor: near('webb', 0, 0.36, 0),
    wide: { pos: near('webb', -0.1, 0.32, 0.88), look: near('webb', 0, 0.2, 0), fov: 36, fovX: 32 },
    phone: { pos: near('webb', -0.08, 0.3, 0.84), look: near('webb', 0, 0.18, 0), fov: 30, fovX: 30 },
  },
  contact: {
    id: 'contact', label: 'Contact', href: '/contact', side: 'below', objects: ['console'],
    anchor: near('console', 0.0, 0.01, 0.13),
    wide: { pos: near('console', -0.08, 0.44, 0.52), look: near('console', 0, 0.04, -0.01), fov: 30, fovX: 36 },
    phone: { pos: near('console', -0.06, 0.42, 0.48), look: near('console', 0, 0.04, 0), fov: 28, fovX: 36 },
  },
  // close-ups without a page beside them, so the object has the whole screen
  rocky: {
    id: 'rocky', label: 'Rocky', href: '/rocky', side: 'above', objects: ['rocky'],
    anchor: near('rocky', 0, 0.11),
    wide: { pos: near('rocky', -0.027, 0.255, 0.458), look: near('rocky', 0, 0.071), fov: 35, fovX: 45 },
    phone: { pos: near('rocky', -0.03, 0.28, 0.52), look: near('rocky', 0, 0.079), fov: 32, fovX: 39 },
  },
  tray: {
    id: 'tray', label: 'Side tray', href: '/tray', side: 'below', objects: ['tray'],
    anchor: near('tray', -0.03, 0.01, 0.13),
    wide: { pos: near('tray', -0.13, 0.34, 0.62), look: near('tray', 0, 0.045, 0), fov: 26, fovX: 46 },
    phone: { pos: near('tray', -0.13, 0.34, 0.6), look: near('tray', 0, 0.045, 0), fov: 26, fovX: 51 },
  },
  guide: {
    id: 'guide', label: 'Guide', href: '/guide', side: 'below', objects: ['chart'],
    anchor: near('chart', -0.04, 0.01, 0.08),
    wide: { pos: near('chart', 0.04, 0.42, 0.54), look: near('chart', 0, 0.06, 0.03), fov: 30, fovX: 38 },
    phone: { pos: near('chart', 0.03, 0.4, 0.5), look: near('chart', 0, 0.06, 0.03), fov: 28, fovX: 38 },
  },
};

/** hotspot and tab order: work first, then the person, then what they enjoy */
export const HOTSPOT_ORDER: readonly StationId[] = ['projects', 'log', 'about', 'albums', 'manga', 'playlist', 'contact', 'guide'];
/** opened by a click on the object only: nothing on screen or in the menu names it */
export const UNNAMED: readonly StationId[] = ['tray', 'rocky'];
/** the résumé has no object of its own: its name hangs on the drawer it is filed in */
export const RESUME_ANCHOR: V3 = near('cabinet', 0.02, 0.0, 0.17);
export const LAYOUT = layout;
