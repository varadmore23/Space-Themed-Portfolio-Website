/** Builds the live cabin and wires every 3D module together. Loaded lazily by main.ts. */
import * as THREE from 'three';
import { effect } from '@preact/signals';
import type { Stage } from './shared/contract';
import { freeArea, moving, reducedMotion } from './shared/store';
import { route } from './shared/router';
import { createExterior } from './exterior';
import { loadCabin } from './scene';
import { createShadowWatch } from './scene/shadows';
import { createOpening } from './opening';
import { rig } from './camera/rig';
import { createPicker } from './interaction/picking';
import { hotspots } from './interaction/Hotspots';
import { objectModules } from './objects';
import { collectionModules } from './collections';
import { content } from './content';

export async function createStage(canvas: HTMLCanvasElement, onLost: () => void): Promise<() => void> {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  const gl = renderer.getContext();
  const dbg = gl.getExtension('WEBGL_debug_renderer_info');
  const gpu = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)) : '';
  const coarse = matchMedia('(pointer: coarse)').matches;
  const soft = /swiftshader|llvmpipe|software|basic render/i.test(gpu);
  const quality: 'high' | 'low' = coarse || soft || (navigator.hardwareConcurrency ?? 8) < 6 ? 'low' : 'high';

  // Chrome on Windows usually gives a page the chip that drives the screen, also when a faster one is asked for
  const shared = /intel|iris|uhd graphics|radeon\(tm\) (graphics|vega)|radeon graphics|adreno|mali/i.test(gpu) && !/\barc\b.*\ba\d/i.test(gpu);

  renderer.toneMapping = THREE.AgXToneMapping;
  renderer.toneMappingExposure = 1;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  let dpr = Math.min(devicePixelRatio, quality === 'high' ? 2 : 1.5);
  renderer.setPixelRatio(dpr);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x000000);
  const camera = new THREE.PerspectiveCamera(46, innerWidth / innerHeight, 0.03, 60);

  const frames = new Set<(dt: number, t: number) => void>();
  const cleanups: (() => void)[] = [];
  const exterior = createExterior(renderer, scene, quality, soft);
  cleanups.push(() => exterior.dispose());

  const shaders = exterior.prepare();
  const opening = createOpening({ renderer, cabin: scene, sky: scene.getObjectByName('exterior')!, ready: exterior.ready, quality, content, canvas });
  cleanups.push(() => opening.dispose());
  const cabin = await loadCabin({ renderer, scene, quality });
  cleanups.push(() => cabin.dispose());
  scene.environment = cabin.env;

  const picker = createPicker(canvas, camera);
  cleanups.push(() => picker.dispose());

  const stage: Stage = {
    scene, camera, renderer, quality,
    node: (name) => cabin.nodes.get(name),
    onFrame(fn) { frames.add(fn); return () => frames.delete(fn); },
    pickable: (p) => picker.pickable(p),
    env: cabin.env,
    lampAim: { target: new THREE.Vector3(-0.3, 0.98, -0.38) },
    lensPulse: () => exterior.pulse(stage.node('dyn_finder_viewer')?.getWorldPosition(new THREE.Vector3())),
  };
  // hand the main thread back between modules so clicks and keys keep working while the cabin is set up
  const breathe = () => new Promise<void>((r) => setTimeout(r, 0));
  for (const mod of [...objectModules, ...collectionModules, rig, hotspots]) {
    await breathe();
    try { const off = mod(stage, content); if (off) cleanups.push(off); }
    catch (err) { console.error('Module failed; the HTML pages still work', err); }
  }

  // window light bends once when a case study opens
  let last = '';
  cleanups.push(effect(() => {
    const r = route.value, key = r.page === 'projects' && r.param ? r.param : '';
    if (key && key !== last) stage.lensPulse();
    last = key;
  }));

  const resize = () => {
    renderer.setSize(innerWidth, innerHeight, false);
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
  };
  addEventListener('resize', resize); resize();
  cleanups.push(() => removeEventListener('resize', resize));

  const stats = { frames: [] as number[], calls: 0, triangles: 0, shadows: 0, dpr, quality, gpu, shared };
  const lampLight = scene.getObjectByName('lamp_light') as THREE.SpotLight | undefined;
  // filling a large shadow map is what a chip without its own memory is slowest at; half the size with half the radius is as soft
  if (lampLight && shared && lampLight.shadow.mapSize.x > 2048) { lampLight.shadow.mapSize.setScalar(2048); lampLight.shadow.radius /= 2; }
  const watchShadows = lampLight ? createShadowWatch(scene, lampLight) : null;
  scene.matrixWorldAutoUpdate = false; // done below, once, because the shadow check needs it first

  /**
   * A page is a black circle over part of the picture. Once it has finished growing, what lies under it is not drawn.
   * The circle bows back by 6.9% of the height (width on phones), see --bow in ui/tokens.css.
   */
  let covered = 0;
  cleanups.push(effect(() => { const f = freeArea.value; covered = f.w < 1 || f.h < 0.6 ? performance.now() + 1000 : 0; }));
  const crop = () => {
    const f = freeArea.peek(), W = innerWidth, H = innerHeight;
    if (!covered || performance.now() < covered) { renderer.setScissorTest(false); return 1; }
    const w = f.w < 1 ? Math.min(W, Math.ceil(f.w * W + H * 0.075 + 4)) : W, h = f.w < 1 ? H : Math.min(H, Math.ceil(f.h * H + W * 0.075 + 4));
    renderer.setScissor(0, H - h, w, h); // counted from the bottom edge
    renderer.setScissorTest(true);
    return (w / W) * 2 - 1;
  };
  const step = (dt: number, t: number) => {
    opening.step(dt);
    if (opening.outside) { renderer.setScissorTest(false); exterior.update(dt, opening.camera); renderer.render(opening.scene, opening.camera); return; }
    for (const f of frames) f(dt, t);
    const right = crop();
    exterior.update(dt, camera, right);
    scene.updateMatrixWorld();
    if (watchShadows?.()) stats.shadows++;
    renderer.render(scene, camera);
  };
  // compile and integrate before revealing the canvas
  await shaders;
  await renderer.compileAsync(scene, camera).catch(() => {});
  await opening.load();
  if (opening.outside) await renderer.compileAsync(opening.scene, opening.camera).catch(() => {});
  // upload textures one at a time instead of all inside the first frame
  const seen = new Set<THREE.Texture>();
  scene.traverse((o) => {
    const m = (o as THREE.Mesh).material;
    for (const mat of m ? (Array.isArray(m) ? m : [m]) : [])
      for (const v of Object.values(mat)) if (v instanceof THREE.Texture && !v.isRenderTargetTexture && v.image) seen.add(v);
  });
  let mark = performance.now();
  for (const t of seen) {
    renderer.initTexture(t);
    if (performance.now() - mark > 30) { await breathe(); mark = performance.now(); }
  }

  // behind the opening, draw the cabin once: the warp must not stop at the cut while shadows and buffers are set up
  if (opening.outside) { for (const f of frames) f(0, 0); scene.updateMatrixWorld(); renderer.render(scene, camera); await breathe(); }

  // finish the window before the poster gives way, but never keep a slow GPU waiting for long
  const settle = performance.now() + 4000;
  let complete = false;
  void exterior.ready.then(() => (complete = true));
  while (!complete && performance.now() < settle) {
    step(1 / 60, 0);
    await new Promise<void>((r) => (document.hidden ? setTimeout(r, 16) : requestAnimationFrame(() => r())));
  }

  const clock = new THREE.Timer();
  let slow = 0, n = 0, disposed = false;
  (window as unknown as { __cabin: unknown }).__cabin = { stats, stage, opening, step };
  renderer.setAnimationLoop((now) => {
    clock.update(now);
    const raw = clock.getDelta(), dt = Math.min(raw, 0.05);
    step(dt, clock.getElapsed());
    stats.calls = renderer.info.render.calls; stats.triangles = renderer.info.render.triangles;
    if (stats.frames.push(raw * 1000) > 240) stats.frames.shift();
    // drop resolution rather than frames when the device cannot keep up
    if (document.hidden || moving.value) return;
    n++; if (raw > 0.026) slow++;
    if (n === 90) {
      if (slow > 45 && dpr > 0.8) { dpr = Math.max(0.75, dpr * 0.8); renderer.setPixelRatio(dpr); resize(); stats.dpr = dpr; }
      n = slow = 0;
    }
  });
  void reducedMotion;

  const end = () => {
    if (disposed) return; disposed = true;
    renderer.setAnimationLoop(null);
    for (const c of cleanups.reverse()) c();
    canvas.removeEventListener('webglcontextlost', lost);
    renderer.dispose();
  };
  const lost = (e: Event) => { e.preventDefault(); end(); onLost(); };
  canvas.addEventListener('webglcontextlost', lost);
  return end;
}
