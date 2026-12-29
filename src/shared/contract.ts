/** Shared contracts. Owner: integration lead. Ask before changing; do not edit from another module. */
import type { Object3D, PerspectiveCamera, Scene, WebGLRenderer, Vector3, Texture } from 'three';

/* ---------- content ---------- */
export interface Sampled { sample?: boolean }
export interface Identity extends Sampled {
  name: string; role: string; /** one plain sentence */ line: string;
  bio: string[]; location?: string; email?: string; resumePdf?: string; portrait?: string;
}
export interface SocialLink extends Sampled { label: string; url: string }
export interface ProjectImage { src: string; alt: string; caption?: string }
export interface Project extends Sampled {
  slug: string; title: string; /** two to four plain words, shown beside the name */ kind?: string; summary: string; role: string; year: string; team?: string;
  problem: string; decisions: { title: string; body: string }[]; stack: string[]; outcome?: string;
  image: ProjectImage; gallery?: ProjectImage[]; liveUrl?: string; sourceUrl?: string;
}
export type LogTab = 'education' | 'roles' | 'awards' | 'certifications';
export interface LogEntry extends Sampled {
  id: string; tab: LogTab; title: string; /** institution or employer */ org: string;
  start: string; end?: string; detail?: string; projects?: string[]; url?: string;
}
export interface Skill extends Sampled { id: string; name: string; note?: string; projects: string[] }
/** a real edition of the record on coloured vinyl */
export interface Pressing {
  name: string; /** format, shop or run */ detail?: string;
  /** main colour, then the second and third for patterned vinyl */ colors: [string, string?, string?];
  style: 'solid' | 'clear' | 'splatter' | 'marble' | 'wave' | 'split'; /** where the edition was looked up; not shown */ source?: string;
}
export interface Album extends Sampled {
  id: string; title: string; artist: string; year: number; favoriteTrack?: string; note?: string; pressing?: Pressing;
  tracks?: string[]; coverPath?: string; palette: [string, string, string]; labelColor?: string;
}
export interface Manga extends Sampled {
  id: string; title: string; author: string; favoriteArc?: string; note?: string; volume?: number;
  /** picture name without its ending; front, -spine, -back and -sheet belong to it */ jacket?: string;
  palette: [string, string, string]; /** spine width in mm */ spineMm: number; /** width and height of the cover in mm */ sizeMm?: [number, number];
}
export interface PlaylistTrack { title: string; artist: string; vinylId?: string }
export interface Playlist extends Sampled {
  title: string; description?: string; coverPath?: string; appleMusicUrl?: string; tracks: PlaylistTrack[];
}
export interface SiteContent {
  identity: Identity; links: SocialLink[]; projects: Project[]; log: LogEntry[]; skills: Skill[];
  albums: Album[]; manga: Manga[]; playlist: Playlist | null;
  /** optional endpoint that returns 2xx only when a message was delivered */
  contactEndpoint?: string;
}

/* ---------- stations and routes ---------- */
export type StationId = 'cabin' | 'projects' | 'log' | 'about' | 'albums' | 'manga' | 'playlist' | 'contact' | 'rocky' | 'tray' | 'guide';
/**
 * /                         cabin
 * /projects  /projects/:slug
 * /log  /log/:tab           (education | roles | awards | certifications)
 * /about  /resume
 * /albums  /albums/:id
 * /manga   /manga/:id
 * /playlist  /contact  /tray  /rocky  /guide
 */
export interface Route { path: string; station: StationId; page: string; param?: string }

/* ---------- scene ---------- */
export interface Pickable {
  /** root object; children are hit-tested */ object: Object3D;
  label: string;
  /** only pickable while at this station (omit = pickable from the cabin view) */
  at?: StationId;
  /** a route to open, or an action */ href?: string; onActivate?: () => void;
  /** a mouse or pressed finger came onto or left the object */ onHover?: (on: boolean) => void;
}
export interface Stage {
  scene: Scene; camera: PerspectiveCamera; renderer: WebGLRenderer;
  /** GLB nodes by name, see docs/NODES.md. Undefined while greyboxed or missing: always guard. */
  node(name: string): Object3D | undefined;
  onFrame(fn: (dt: number, t: number) => void): () => void;
  pickable(p: Pickable): () => void;
  /** environment map path traced from the cabin */ env: Texture | null;
  /** aim the lamp's live spotlight at a world position; owned by src/objects/lamp.ts */
  lampAim: { target: Vector3 };
  /** 0..1: brief lensing pulse in the exterior light, set by the exterior module */
  lensPulse(): void;
  quality: 'high' | 'low';
}
/** Every 3D module exports a function of this shape. Return a disposer. */
export type StageModule = (stage: Stage, content: SiteContent) => (() => void) | void;
