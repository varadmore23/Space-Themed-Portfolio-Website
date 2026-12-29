/** The black circle behind every reading page. It grows out of the black hole when a page opens and falls back into it when the page closes. */
import { useLayoutEffect, useRef } from 'preact/hooks';
import layout from '../shared/layout.json';
import { CABIN, cabinFov } from '../shared/stations';
import { sceneStatus } from '../shared/store';

/** where the hole sits on the window plane, seen from the seat; the same point src/exterior draws it at */
const HOLE = [0.5, 1.6, layout.window.center[2]] as const;
/** tangent of half the angle its shadow covers */
const SHADOW = 0.135;
type M4 = ArrayLike<number>;
const mul = (m: M4, v: number[]) => [0, 1, 2, 3].map((r) => m[r] * v[0] + m[r + 4] * v[1] + m[r + 8] * v[2] + m[r + 12] * v[3]);
interface Spot { x: number; y: number; r: number }

/** the hole as the visitor sees it: from the live camera while it is in the cabin, otherwise from the seat */
function spot(outside: boolean, now: boolean): Spot {
  const W = innerWidth, H = innerHeight;
  if (outside) return W > H ? { x: W * 0.6, y: H * 0.47, r: H * 0.25 } : { x: W * 0.49, y: H * 0.444, r: W * 0.27 };
  if (now && sceneStatus.peek() === 'ready') {
    const cam = (window as unknown as { __cabin?: { stage: { camera: { projectionMatrix: { elements: M4 }; matrixWorldInverse: { elements: M4 } } } } }).__cabin?.stage.camera;
    if (cam) {
      const v = mul(cam.projectionMatrix.elements, mul(cam.matrixWorldInverse.elements, [...HOLE, 1]));
      if (v[3] > 0) return { x: (v[0] / v[3] + 1) * 0.5 * W, y: (1 - v[1] / v[3]) * 0.5 * H, r: SHADOW * cam.projectionMatrix.elements[5] * 0.5 * H };
    }
  }
  const t = Math.tan((cabinFov(W / H) * Math.PI) / 360), p = (CABIN.pitch * Math.PI) / 180;
  const x = HOLE[0] - CABIN.eye[0], y = HOLE[1] - CABIN.eye[1], z = CABIN.eye[2] - HOLE[2];
  const deep = z * Math.cos(p) + y * Math.sin(p), up = y * Math.cos(p) - z * Math.sin(p);
  return { x: W / 2 + ((x / deep) * H) / (2 * t), y: H / 2 - ((up / deep) * H) / (2 * t), r: (SHADOW * H) / (2 * t) };
}

export function Horizon({ open, outside }: { open: boolean; outside: boolean }) {
  const ref = useRef<HTMLDivElement>(null), was = useRef<boolean | null>(null), space = useRef(outside);
  useLayoutEffect(() => {
    const el = ref.current!, first = was.current === null, from = space.current;
    space.current = outside;
    if (was.current === open) return;
    was.current = open;
    const place = (s: Spot) => {
      el.style.setProperty('--hx', `${s.x.toFixed(1)}px`); el.style.setProperty('--hy', `${s.y.toFixed(1)}px`);
      el.style.setProperty('--hs', String((2 * s.r) / el.offsetWidth));
    };
    // a page that opens from the desk waits for its circle; one that follows another page does not
    document.documentElement.style.setProperty('--enter', open && !first ? '0.3s' : '0s');
    if (open) {
      const later = setTimeout(() => document.documentElement.style.setProperty('--enter', '0s'), 700);
      if (!first && Number(getComputedStyle(el).opacity) < 0.05) {
        el.style.transition = 'none'; el.classList.remove('open');
        place(spot(from, true));
        void getComputedStyle(el).transform;
        el.style.transition = '';
        el.classList.add('open');
      }
      return () => clearTimeout(later);
    }
    place(spot(outside, false));
  }, [open, outside]);
  return <div ref={ref} class={`horizon${open ? ' open' : ''}`} aria-hidden="true" />;
}
