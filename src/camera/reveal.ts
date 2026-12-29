/** Lets HTML ask the rig to turn toward a point without loading three.js. */
import type { V3 } from '../shared/stations';

let handler: ((p: V3 | null, centre: boolean) => void) | null = null;
export const onReveal = (fn: ((p: V3 | null, centre: boolean) => void) | null) => { handler = fn; };
/** Turn the cabin view just enough to show a world point. Null lets it rest again. */
export const reveal = (p: V3 | null) => handler?.(p, false);
/** turn the cabin view until a world point is in the middle, as far as the validated angles allow */
export const face = (p: V3) => handler?.(p, true);

let arrival: ((rush: boolean) => void) | null = null;
export const onEnter = (fn: ((rush: boolean) => void) | null) => { arrival = fn; };
/** The opening has just handed over: start wide and a step back, then settle into the seat. */
export const enter = (rush: boolean) => arrival?.(rush);
