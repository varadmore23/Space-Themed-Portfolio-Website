/** The names that float over the objects on the desk: the main way around. Real links, free of three.js, because the first screen loads this file. */
import { signal } from '@preact/signals';
import type { StageModule } from '../shared/contract';
import { aboard, attention, isStill, moving, named } from '../shared/store';
import { route } from '../shared/router';
import { RESUME_ANCHOR, STATIONS, type V3 } from '../shared/stations';
import { SECTIONS, type Section } from '../ui/nav';
import { reveal } from '../camera/reveal';
import './hotspots.css';

export interface Name extends Section { anchor: V3; side: 'above' | 'below' | 'left' | 'right' }
export const NAMES: Name[] = SECTIONS.map((s) => (s.key === 'resume'
  ? { ...s, anchor: RESUME_ANCHOR, side: 'below' }
  : { ...s, anchor: STATIONS[s.station].anchor, side: STATIONS[s.station].side }));

export const els = new Map<string, HTMLAnchorElement>();
/** set once a stage is drawing; without one there is nothing to point at */
export const live = signal(false);
/** name that holds keyboard focus */
export const focus: { key: string | null } = { key: null };

/** lights the object, and the right name over it */
export function point(s: Section) { attention.value = s.station; named.value = s.key; }
export function unpoint(s: Section) {
  if (named.peek() !== s.key) return;
  named.value = null;
  if (attention.peek() === s.station) attention.value = null;
}
export const isLit = (s: Section) => (named.value ? named.value === s.key : attention.value === s.station && s.key !== 'resume');

function onFocus(s: Name) {
  focus.key = s.key;
  point(s);
  // only for keyboard focus: a tap or a restored focus must not turn the view
  if (els.get(s.key)?.matches(':focus-visible')) reveal(s.anchor);
}
function onBlur(s: Name) {
  if (focus.key === s.key) focus.key = null;
  unpoint(s);
}

export function Hotspots() {
  if (isStill.value || !live.value) return null;
  const show = aboard.value && route.value.station === 'cabin' && route.value.page !== 'missing';
  return (
    <nav class="hotspots" aria-label="Objects in the cabin" hidden={!show} data-moving={moving.value || undefined}>
      {NAMES.map((s, i) => (
        <a
          key={s.key} href={s.href} class="hotspot" data-focus-key={`hotspot-${s.key}`} data-side={s.side} data-station={s.key} style={{ '--n': i }}
          data-lit={isLit(s) || undefined} draggable={false} aria-label={s.label}
          ref={(el: HTMLAnchorElement | null) => { if (el) els.set(s.key, el); else els.delete(s.key); }}
          onFocus={() => onFocus(s)} onBlur={() => onBlur(s)}
          onPointerEnter={(e: PointerEvent) => { if (e.pointerType === 'mouse') point(s); }}
          onPointerLeave={() => { if (focus.key !== s.key) unpoint(s); }}
        >
          <span class="hotspot-stem" aria-hidden="true" />
          <span class="hotspot-label"><span class="hotspot-name">{s.label}</span><span class="hotspot-note">{s.note}</span></span>
        </a>
      ))}
      <a id="rocky-name" href="/rocky" class="desk-name rocky-name"
        data-lit={attention.value === 'rocky' || undefined}
        onFocus={() => reveal(STATIONS.rocky.anchor)}>Rocky</a>
    </nav>
  );
}

/** Projects the links every frame. The three.js part loads with the stage, never with the first screen. */
export const hotspots: StageModule = (stage) => {
  let off: (() => void) | null = null, dead = false;
  void import('./track').then((m) => { if (!dead) off = m.track(stage); });
  return () => { dead = true; off?.(); };
};
export const updateHotspots = hotspots;
