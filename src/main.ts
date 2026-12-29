import { mountApp } from './ui/App';
import { aboard, sceneStatus } from './shared/store';
import { route } from './shared/router';

// The front page opens outside the ship. Every other address, and /?inside, starts in the cabin.
if (route.peek().page === 'home' && !new URLSearchParams(location.search).has('inside')) aboard.value = false;

mountApp(document.getElementById('app')!);

// HTML first: the 3D cabin is a separate chunk that starts after the first screen has painted.
const canvas = document.getElementById('stage') as HTMLCanvasElement;
const wantsStill = new URLSearchParams(location.search).has('still') || sessionStorage.getItem('view') === 'still';
let dispose: (() => void) | null = null;
let starting = false;
/** raised whenever the visitor changes their mind, so a start that is still loading knows it is out of date */
let run = 0;

export async function startCabin() {
  if (dispose || starting) return;
  starting = true;
  const mine = run;
  sceneStatus.value = 'loading';
  try {
    const probe = document.createElement('canvas').getContext('webgl2');
    if (!probe) { sceneStatus.value = 'still'; return; }
    probe.getExtension('WEBGL_lose_context')?.loseContext();
    const { createStage } = await import('./stage');
    const end = await createStage(canvas, () => { dispose = null; sceneStatus.value = 'failed'; canvas.style.visibility = 'hidden'; });
    if (mine !== run) { end(); return; }
    dispose = end;
    canvas.style.visibility = 'visible';
    sceneStatus.value = 'ready';
  } catch (err) {
    if (mine !== run) return;
    console.error('Cabin failed to start', err);
    sceneStatus.value = 'failed';
    canvas.style.visibility = 'hidden';
  } finally {
    starting = false;
    // Cabin view was chosen again while the abandoned start was finishing
    if (mine !== run && sceneStatus.value === 'loading') void startCabin();
  }
}
export function stopCabin() {
  run++;
  dispose?.(); dispose = null;
  canvas.style.visibility = 'hidden';
  sceneStatus.value = 'still';
}
// The view switch in the index dispatches these.
addEventListener('cabin:still', () => { sessionStorage.setItem('view', 'still'); stopCabin(); });
addEventListener('cabin:live', () => {
  sessionStorage.removeItem('view');
  if (starting) sceneStatus.value = 'loading';
  void startCabin();
});

if (wantsStill) sceneStatus.value = 'still';
else requestAnimationFrame(() => setTimeout(startCabin, 0));
