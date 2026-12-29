/** The sounds of things that move because the visitor did something. The tray, the telescope, the book and the copy keys play their own. */
import { effect } from '@preact/signals';
import type { StageModule } from '../shared/contract';
import { sound, soundOn, type SoundName } from '../shared/sound';
import { aboard, albumFocus, albumView, badgeFlipped, boarding, drawerOpen, indexOpen, mangaFocus, mangaHover, mangaView, projectFocus, reducedMotion } from '../shared/store';
import { route } from '../shared/router';

export const sounds: StageModule = () => {
  const offs: (() => void)[] = [];
  /** calls back with the old and the new value, never for the value it starts with */
  const on = <V>(read: () => V, then: (now: V, was: V) => void) => { let was: V, first = true; offs.push(effect(() => { const now = read(); if (first) { first = false; was = now; return; } if (now === was) return; const old = was; was = now; then(now, old); })); };
  const say = (n: SoundName, wait = 0) => { sound(n, { wait }); };

  on(() => route.value.station, (now, was) => {
    if (was === 'log') say('bookClose', 0.35); if (now === 'log') say('bookOpen', 0.25);
    if (now === 'guide' || was === 'guide') say('paper', 0.2);
  });
  on(() => drawerOpen.value, (open) => say(open ? 'drawerOpen' : 'drawerClose', open ? 0.25 : 0));
  on(() => badgeFlipped.value, () => { if (route.peek().page === 'about') say('card'); });
  on(() => mangaFocus.value, (now) => say(now ? 'mangaOut' : 'mangaIn'));
  // a volume that tips out under the pointer; the one that is already open stays quiet
  on(() => (route.value.station === 'manga' ? mangaHover.value : null), (now) => { if (now && now !== mangaFocus.peek()) say('mangaPeek'); });
  on(() => mangaView.value, () => { if (mangaFocus.peek()) say('paperback'); });
  on(() => albumFocus.value, () => say('sleeve'));
  on(() => albumView.value, (now) => { if (albumFocus.peek()) say(now === 'record' ? 'record' : 'sleeve'); });
  on(() => (route.value.station === 'projects' ? projectFocus.value : null), (now) => { if (now) say('ring'); });
  on(() => indexOpen.value, () => say('switch'));
  on(() => boarding.value, () => { if (!reducedMotion.peek()) say('warp'); });
  // the air in the cabin, from the first press on
  let air = () => {}, going = false;
  const breathe = () => { const want = aboard.value && soundOn.value; if (want === going) return; if (!want) { air(); going = false; } else if (navigator.userActivation?.hasBeenActive) { air = sound('cabin', { loop: true }); going = true; } };
  offs.push(effect(breathe)); const kick = () => breathe(); addEventListener('pointerup', kick); addEventListener('keyup', kick);
  offs.push(() => { removeEventListener('pointerup', kick); removeEventListener('keyup', kick); air(); });
  return () => { for (const f of offs) f(); };
};
