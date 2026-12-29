/** Shared state. HTML controls and 3D objects both read and write these signals; neither calls the other. */
import { signal, computed } from '@preact/signals';
import type { StationId } from './contract';

const mq = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;
export const reducedMotion = signal(mq?.matches ?? false);
mq?.addEventListener('change', (e) => (reducedMotion.value = e.matches));

export type SceneStatus = 'loading' | 'ready' | 'still' | 'failed';
/** 'still' = visitor chose the still view or WebGL is missing; 'failed' = load error, offer retry */
export const sceneStatus = signal<SceneStatus>('loading');

export const rockyGreeting = signal(0);
export const rockyWords = signal(0);
export const indexOpen = signal(false);

/** star finder: slug under the viewer */
export const projectFocus = signal<string | null>(null);
/** skill whose projects light up on the finder ring */
export const skillId = signal<string | null>(null);
export const drawerOpen = signal(false);
export const badgeFlipped = signal(false);

export const albumFocus = signal<string | null>(null);
export type AlbumView = 'front' | 'back' | 'record';
export const albumView = signal<AlbumView>('front');
/** radians, turned by hand */
export const recordAngle = signal(0);

export const mangaFocus = signal<string | null>(null);
/** volume under the pointer or keyboard focus: it slides half out of the shelf */
export const mangaHover = signal<string | null>(null);
export type MangaView = 'front' | 'spine' | 'back';
/** side of the chosen volume that faces the visitor: buttons, a click and a drag all set it */
export const mangaView = signal<MangaView>('front');
/** the telescope on the playlist page is folded for launch */
export const webbFolded = signal(false);
/** false only on the opening shot, while the visitor is still outside the ship */
export const aboard = signal(true);
/** counts requests to fly in; the opening module plays the warp and then sets `aboard` */
export const boarding = signal(0);

/** set by "Find on shelf"; "Back to playlist" restores it */
export const playlistReturn = signal<{ index: number; scrollTop: number } | null>(null);

/** stations opened in this session, drives pencil ticks on the chart */
export const visited = signal<ReadonlySet<StationId>>(new Set());
/** object under keyboard focus or pointer in the cabin view; the lamp aims at it */
export const attention = signal<StationId | null>(null);
/** which name over the desk is meant, when two belong to one object: the drawer holds both About and the résumé */
export const named = signal<string | null>(null);
/** true while the camera travels; any click or key sets skipMove */
export const moving = signal(false);
export const skipMove = signal(0);
/** things on the side tray; a key press asks for one to be used, counting up */
export const TRAY = ['cradle', 'gyro', 'well'] as const;
export type TrayId = (typeof TRAY)[number];
export const trayPlay = signal<{ id: TrayId; n: number } | null>(null);
/** the thing under the pointer in a close-up: its name is shown beside it */
export const deskHover = signal<TrayId | null>(null);
export const isStill = computed(() => sceneStatus.value === 'still' || sceneStatus.value === 'failed');
/** Fraction of the viewport not covered by a reading panel. UI writes it, the camera rig frames objects inside it. */
/** lower edge of the site header in CSS pixels; its links wrap differently in every window */
export const headerBottom = signal(110);
export const freeArea = signal({ x: 0, y: 0, w: 1, h: 1 });
