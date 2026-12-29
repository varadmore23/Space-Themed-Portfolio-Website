/**
 * Plays the recordings in public/sounds. Nothing is loaded or created before the visitor's first press, and a sound that has no
 * recording is simply not heard. The list, with the text each one was made from, is in sounds.json.
 */
import { signal } from '@preact/signals';
import list from './sounds.json';

export type SoundName = keyof typeof list.sounds;
interface Entry { files: string[]; gain: number; lazy?: boolean }
const all = list.sounds as unknown as Record<SoundName, Entry>;

const KEPT = 'listening-post-sound';
const kept = () => { try { return localStorage.getItem(KEPT) !== 'off'; } catch { return true; } };
export const soundOn = signal(kept());
export function setSound(on: boolean) { soundOn.value = on; try { localStorage.setItem(KEPT, on ? 'on' : 'off'); } catch { /* the choice lasts for this visit */ } if (!on) for (const s of [...playing]) s.stop(); }

let ctx: AudioContext | null = null, out: GainNode | null = null;
const loaded = new Map<string, Promise<AudioBuffer | null>>(), last = new Map<string, number>(), playing = new Set<AudioBufferSourceNode>();

function ready(): AudioContext | null {
  try {
    if (!ctx) {
      ctx = new AudioContext(); out = ctx.createGain();
      const guard = ctx.createDynamicsCompressor(); guard.threshold.value = -8; guard.ratio.value = 6; guard.attack.value = 0.002; guard.release.value = 0.1;
      // the guard lifts what it has pressed down, so there has to be room above it
      const room = ctx.createGain(); room.gain.value = 0.7;
      out.connect(guard).connect(room).connect(ctx.destination);
    }
    void ctx.resume().catch(() => {});
    return ctx;
  } catch { return null; }
}
function load(file: string): Promise<AudioBuffer | null> {
  let p = loaded.get(file);
  if (!p) { p = fetch(`/sounds/${file}`).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status))))).then((b) => ctx!.decodeAudioData(b)).catch(() => null); loaded.set(file, p); }
  return p;
}
// the first press fetches common sounds, so the sound it causes is only a moment behind
const files = Object.values(all).filter((e) => !e.lazy).flatMap((e) => e.files);
if (typeof addEventListener === 'function' && files.length) {
  const first = () => { removeEventListener('pointerdown', first, true); removeEventListener('keydown', first, true); if (soundOn.peek() && ready()) for (const f of files) void load(f); };
  addEventListener('pointerdown', first, true); addEventListener('keydown', first, true);
}

export interface Play { gain?: number; /** 1 is as recorded */ rate?: number; /** seconds from now */ wait?: number; loop?: boolean; /** seconds into the recording */ from?: number;
  /** Fired after decoding with the actual Web Audio start time, including any requested wait. */
  onScheduled?: (context: BaseAudioContext, start: number) => void;
}
const nothing = () => {};
/** Returns a function that fades the sound out. */
export function sound(name: SoundName, { gain = 1, rate = 1, wait = 0, loop = false, from = 0, onScheduled }: Play = {}): () => void {
  const e = all[name];
  // browsers allow no sound before a press, and nobody expects one
  if (!soundOn.peek() || !e.files.length || !navigator.userActivation?.hasBeenActive || document.hidden || !ready()) return nothing;
  // never the same take twice in a row
  let i = Math.floor(Math.random() * e.files.length); if (e.files.length > 1 && i === last.get(name)) i = (i + 1) % e.files.length; last.set(name, i);
  const asked = performance.now(); let g: GainNode | null = null, s: AudioBufferSourceNode | null = null, ended = false;
  void load(e.files[i]).then((b) => {
    // a click that arrives late is worse than none
    if (!b || ended || !soundOn.peek() || document.hidden || (!e.lazy && !loop && performance.now() - asked > 600)) return;
    s = ctx!.createBufferSource(); g = ctx!.createGain(); s.buffer = b; s.loop = loop; s.playbackRate.value = rate; g.gain.value = e.gain * gain;
    const start = ctx!.currentTime + wait;
    s.connect(g).connect(out!); s.start(start, from); playing.add(s); s.onended = () => playing.delete(s!);
    onScheduled?.(ctx!, start);
  });
  return () => { ended = true; if (!s || !g || !ctx) return; const t = ctx.currentTime; g.gain.setTargetAtTime(0, t, 0.05); try { s.stop(t + 0.3); } catch { /* already over */ } };
}
export const buttonSound = () => { sound('key'); };
