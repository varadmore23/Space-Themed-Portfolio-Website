/** Opens a case study by growing the project image from the star finder's viewer into the page. */
import { reducedMotion, sceneStatus } from '../shared/store';

export interface Box { left: number; top: number; width: number; height: number }
let fromDom: { box: Box; at: number } | null = null;

/** Call on click when the page itself shows the image that should grow. */
export function rememberSource(el: Element | null | undefined) {
  if (!el) return;
  const { left, top, width, height } = el.getBoundingClientRect();
  fromDom = width ? { box: { left, top, width, height }, at: performance.now() } : null;
}

type M4 = ArrayLike<number>;
const mul = (m: M4, [x, y, z, w]: number[]) => [0, 1, 2, 3].map((r) => m[r] * x + m[r + 4] * y + m[r + 8] * z + m[r + 12] * w);

/** Where the finder's viewer is on screen right now, from the live camera. No three.js import: this file ships with the first screen. */
function viewerBox(): Box | null {
  if (sceneStatus.value !== 'ready') return null;
  try {
    const stage = (window as any).__cabin?.stage;
    let mesh = stage?.node('dyn_finder_viewer');
    if (mesh && !mesh.geometry) mesh.traverse((o: any) => { if (o.geometry && !mesh.geometry) mesh = o; });
    if (!mesh?.geometry) return null;
    mesh.geometry.computeBoundingBox();
    const { min, max } = mesh.geometry.boundingBox;
    const xs: number[] = [], ys: number[] = [];
    for (const x of [min.x, max.x]) for (const y of [min.y, max.y]) for (const z of [min.z, max.z]) {
      const v = mul(stage.camera.projectionMatrix.elements, mul(stage.camera.matrixWorldInverse.elements, mul(mesh.matrixWorld.elements, [x, y, z, 1])));
      if (v[3] <= 0) return null;
      xs.push((v[0] / v[3] + 1) * 0.5 * innerWidth);
      ys.push((1 - v[1] / v[3]) * 0.5 * innerHeight);
    }
    const left = Math.min(...xs), top = Math.min(...ys), width = Math.max(...xs) - left, height = Math.max(...ys) - top;
    const seen = left < innerWidth && top < innerHeight && left + width > 0 && top + height > 0;
    return seen && width > 8 && width < innerWidth * 1.5 ? { left, top, width, height } : null;
  } catch { return null; }
}

export function openingBox(): Box | null {
  if (reducedMotion.value) return null;
  const dom = fromDom && performance.now() - fromDom.at < 800 ? fromDom.box : null;
  fromDom = null;
  return dom ?? viewerBox();
}

/** Runs the move on a copy, because the reading panel clips its own content. Returns a cleanup. */
export function grow(img: HTMLImageElement, from: Box): () => void {
  let copy: HTMLImageElement | null = null, over = false;
  const finish = () => {
    if (over) return; over = true;
    img.style.visibility = '';
    copy?.remove();
    for (const ev of ['wheel', 'keydown', 'pointerdown'] as const) removeEventListener(ev, finish, true);
  };
  img.style.visibility = 'hidden';
  const start = () => {
    if (over) return;
    const to = img.getBoundingClientRect();
    if (!to.width || !img.naturalWidth) return finish();
    copy = img.cloneNode() as HTMLImageElement;
    copy.removeAttribute('id'); copy.alt = ''; copy.setAttribute('aria-hidden', 'true');
    Object.assign(copy.style, {
      position: 'fixed', left: `${to.left}px`, top: `${to.top}px`, width: `${to.width}px`, height: `${to.height}px`, maxWidth: 'none', margin: '0',
      visibility: 'visible', zIndex: '15', transformOrigin: '0 0', pointerEvents: 'none', objectFit: 'cover',
    });
    document.body.append(copy);
    const a = copy.animate(
      [{ transform: `translate(${from.left - to.left}px, ${from.top - to.top}px) scale(${from.width / to.width}, ${from.height / to.height})` }, { transform: 'none' }],
      { duration: 600, easing: 'cubic-bezier(0.3, 0.05, 0.1, 1)', fill: 'both' },
    );
    a.finished.then(finish, finish);
    for (const ev of ['wheel', 'keydown', 'pointerdown'] as const) addEventListener(ev, finish, { capture: true, passive: true });
  };
  // the picture is normally cached already; do not hold the page for it
  Promise.race([img.decode().catch(() => {}), new Promise((r) => setTimeout(r, 250))]).then(start);
  return finish;
}
