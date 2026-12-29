/**
 * The opening: the visitor's first sight is the ship from outside, with the black hole behind it. "Come aboard" flies the
 * camera into the lit docking port, through a warp, and hands over to the cabin rig already looking the same way.
 * It has its own scene and camera; only the sky is shared with the cabin.
 */
import * as THREE from 'three';
import { effect, untracked } from '@preact/signals';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import type { SiteContent } from '../shared/contract';
import { aboard, boarding, moving, reducedMotion } from '../shared/store';
import { route } from '../shared/router';
import { enter } from '../camera/reveal';
import { FONT, canvasTexture, eachMesh } from '../objects/util';
import { STREAK_FRAG, STREAK_VERT } from './streaks';

/** seconds: the flight to the port, the flash at the end of it, and the glow that clears inside */
const FLIGHT = 3.4, CLEAR = 0.9;
/** ship heading: the bow points away to the right, toward the hole */
const YAW = 0.6, PITCH = 0.07, ROLL = -0.05;

export interface Opening {
  /** true while the outside view is on screen */
  readonly outside: boolean;
  camera: THREE.PerspectiveCamera;
  scene: THREE.Scene;
  load(): Promise<void>;
  step(dt: number): void;
  dispose(): void;
}

interface Options { renderer: THREE.WebGLRenderer; cabin: THREE.Scene; sky: THREE.Object3D; ready: Promise<void>; quality: 'high' | 'low'; content: SiteContent; canvas: HTMLCanvasElement }

const smooth = (t: number) => t * t * (3 - 2 * t);
const part = (t: number, a: number, b: number) => smooth(Math.min(1, Math.max(0, (t - a) / (b - a))));

export function createOpening({ renderer, cabin, sky, ready, quality, content, canvas }: Options): Opening {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(38, 1, 0.05, 80), offs: (() => void)[] = [];
  scene.background = new THREE.Color(0x000000);

  /* ---------- light: the disc from behind, a cold distant star over the visitor's shoulder ---------- */
  const key = new THREE.DirectionalLight(0xe9efff, 3.3), rim = new THREE.DirectionalLight(0xffa04a, 6), low = new THREE.DirectionalLight(0xff8a3c, 0.7);
  const ship = new THREE.Group();
  ship.rotation.set(PITCH, YAW, ROLL, 'YXZ');
  // without its own shadow the disc's light would shine through the hull and out of every seam
  for (const l of [key, rim]) {
    l.castShadow = true; l.shadow.autoUpdate = false;
    l.shadow.mapSize.setScalar(quality === 'high' ? 2048 : 1024);
    Object.assign(l.shadow.camera, { left: -7.6, right: 7.6, top: 7.6, bottom: -7.6, near: 1, far: 30 });
    l.shadow.bias = -0.0004; l.shadow.normalBias = 0.015;
  }
  scene.add(ship, key, key.target, rim, rim.target, low, low.target);

  let ring: THREE.Object3D | undefined, port: THREE.Object3D | undefined;
  const fire: THREE.MeshStandardMaterial[] = [];
  let loading: Promise<void> | null = null, env: THREE.Texture | null = null;

  /* ---------- streaks ---------- */
  const COUNT = quality === 'high' ? 1100 : 520;
  const quad = new THREE.InstancedBufferGeometry();
  quad.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3));
  quad.setIndex([0, 1, 2, 0, 2, 3]);
  const seed = new Float32Array(COUNT * 4);
  for (let i = 0; i < seed.length; i++) seed[i] = Math.random();
  quad.setAttribute('seed', new THREE.InstancedBufferAttribute(seed, 4));
  quad.instanceCount = COUNT;
  const streakMat = new THREE.ShaderMaterial({
    vertexShader: STREAK_VERT, fragmentShader: STREAK_FRAG, transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { uTravel: { value: 0 }, uLength: { value: 0 }, uAlpha: { value: 0 } },
  });
  const streaks = new THREE.Mesh(quad, streakMat);
  streaks.frustumCulled = false; streaks.renderOrder = 50; streaks.visible = false; streaks.raycast = () => {};
  scene.add(streaks);

  /** the light of the port, over everything; carries the cut from one scene to the other */
  const flash = document.createElement('div');
  flash.className = 'warp-flash'; flash.setAttribute('aria-hidden', 'true');
  document.body.append(flash);
  let glare = 0;
  const shine = (v: number) => { if (v !== glare) { glare = v; flash.style.opacity = String(v); flash.style.visibility = v > 0 ? 'visible' : 'hidden'; } };

  /* ---------- framing ---------- */
  const base = { pos: new THREE.Vector3(), look: new THREE.Vector3(), fov: 38 };
  function frame() {
    const a = innerWidth / innerHeight, tall = a < 1;
    camera.aspect = a;
    // the black hole is the subject: large, off centre, nothing in front of its shadow. The ship crosses below it.
    if (tall) { base.fov = 56; ship.position.set(4.75, -3.75, -27.5); base.look.set(1.72, 0.93, -10); }
    else { base.fov = 31; ship.position.set(1.3, -1.75, -27.5); base.look.set(0.73, 1.35, -10); }
    base.pos.set(0, 0, 0);
    // both lights keep their direction relative to the ship
    key.position.copy(ship.position).add(new THREE.Vector3(-7, 8, 11)); key.target.position.copy(ship.position);
    rim.position.copy(ship.position).add(new THREE.Vector3(2.2, 3.2, -10)); rim.target.position.copy(ship.position);
    low.position.copy(ship.position).add(new THREE.Vector3(-8, -3, -3)); low.target.position.copy(ship.position);
    scene.updateMatrixWorld(true);
    key.shadow.needsUpdate = rim.shadow.needsUpdate = true;
  }
  addEventListener('resize', frame); offs.push(() => removeEventListener('resize', frame));

  async function load() {
    const gltf = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync('/assets/ship.glb');
    ship.add(gltf.scene);
    ring = gltf.scene.getObjectByName('dyn_ring'); port = gltf.scene.getObjectByName('anchor_port');
    // the lamps round the docking port light the tunnel and the plates beside it
    for (const [z, power] of [[-0.12, 0.9], [0.5, 2.2]]) { const lamp = new THREE.PointLight(0xffcf94, power, 3, 2); lamp.position.z = z; port?.add(lamp); }
    const label = canvasTexture(1024, 256, (c, w, h) => {
      c.clearRect(0, 0, w, h); // paint on the plates, so the seams run through it
      c.fillStyle = '#b8431a'; c.fillRect(w * 0.04, h - 40, w * 0.92, 14);
      c.fillStyle = '#17150f'; c.textAlign = 'center'; c.textBaseline = 'middle';
      let size = 150;
      do { c.font = `760 ${size}px ${FONT}`; (c as CanvasRenderingContext2D & { fontStretch?: string }).fontStretch = 'expanded'; size -= 6; } while (c.measureText(content.identity.name).width > w * 0.92 && size > 40);
      c.fillText(content.identity.name, w / 2, h * 0.43);
    });
    label.texture.flipY = false; label.redraw();
    offs.push(label.dispose);
    const aniso = renderer.capabilities.getMaxAnisotropy();
    eachMesh(gltf.scene, (m) => {
      const mat = m.material as THREE.MeshStandardMaterial;
      m.castShadow = m.receiveShadow = true;
      if (mat.map) mat.map.anisotropy = Math.min(8, aniso);
      if (m.name.startsWith('ship_name')) { Object.assign(mat, { map: label.texture, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, roughness: 0.6 }); mat.color.set(0xffffff); mat.needsUpdate = true; m.castShadow = false; }
      if (mat.name === 'glow_engine') { fire.push(mat); m.castShadow = false; }
      offs.push(() => { m.geometry.dispose(); mat.map?.dispose(); mat.dispose(); });
    });
    frame();
    // the hull reflects the real sky, so take the picture once the disc has been integrated
    void ready.then(() => {
      if (dead) return;
      const only = new THREE.Scene(), home = sky.parent, gen = new THREE.PMREMGenerator(renderer);
      only.add(sky);
      env = gen.fromScene(only, 0, 0.1, 60).texture; gen.dispose();
      home?.add(sky);
      scene.environment = env; scene.environmentIntensity = 0.9;
    });
  }
  let dead = false;

  /* ---------- state ---------- */
  let outside = false, flight = -1, clearing = -1, clock = 0, seen = boarding.peek(), pending = false;
  let turn = 0, shadowAge = 0; // the two shadows take turns; the ring moves their edges by under a pixel between redraws
  let px = 0, py = 0, pxTo = 0, pyTo = 0;
  const goOut = () => {
    if (outside) return;
    outside = true; flight = clearing = -1; scene.add(sky); frame(); shine(0);
    streaks.visible = false;
  };
  const goIn = (glow: boolean) => {
    if (!outside) return;
    outside = false; flight = -1; cabin.add(sky); streaks.visible = false;
    if (moving.peek()) moving.value = false;
    aboard.value = true;
    if (glow && !reducedMotion.peek()) { clearing = 0; shine(1); } else shine(0);
  };
  const start = () => {
    if (!outside || flight >= 0) return;
    if (!port) { pending = true; return; }
    if (reducedMotion.peek()) { goIn(false); return; }
    flight = 0; moving.value = true;
  };
  offs.push(effect(() => {
    const out = !aboard.value;
    untracked(() => { if (out) { loading ??= load().catch((e) => { console.warn('Ship missing; opening in the cabin', e); outside = true; goIn(false); }); goOut(); } });
  }));
  offs.push(effect(() => { const n = boarding.value; if (n !== seen) { seen = n; untracked(start); } }));
  // a link from the opening goes straight to its page: a short glow, no flight
  offs.push(effect(() => { if (route.value.page !== 'home' && !aboard.value) untracked(() => goIn(true)); }));

  /* ---------- input ---------- */
  const onMove = (e: PointerEvent) => { if (e.pointerType === 'mouse' && !reducedMotion.peek()) { pxTo = e.clientX / innerWidth - 0.5; pyTo = e.clientY / innerHeight - 0.5; } };
  const onWheel = (e: WheelEvent) => { if (outside && e.deltaY > 0 && !document.querySelector('dialog[open]')) start(); };
  const onDown = () => { if (outside && flight > 0.25) skip(); };
  const onKey = (e: KeyboardEvent) => { if (outside && flight > 0.25 && !e.repeat && !['Shift', 'Control', 'Alt', 'Meta', 'Tab'].includes(e.key)) skip(); };
  const skip = () => { goIn(true); enter(false); };
  const onClick = () => { if (outside) start(); };
  addEventListener('pointermove', onMove, { passive: true }); addEventListener('wheel', onWheel, { passive: true });
  addEventListener('pointerdown', onDown, true); addEventListener('keydown', onKey, true); canvas.addEventListener('click', onClick);
  offs.push(() => {
    removeEventListener('pointermove', onMove); removeEventListener('wheel', onWheel); removeEventListener('pointerdown', onDown, true);
    removeEventListener('keydown', onKey, true); canvas.removeEventListener('click', onClick);
  });

  /* ---------- frame ---------- */
  const gate = new THREE.Vector3(), normal = new THREE.Vector3(), mid = new THREE.Vector3(), end = new THREE.Vector3(), look = new THREE.Vector3(), q = new THREE.Quaternion();
  function step(dt: number) {
    if (!outside) {
      if (clearing >= 0) { clearing += dt / CLEAR; shine(clearing >= 1 ? 0 : (1 - clearing) ** 1.6); if (clearing >= 1) clearing = -1; }
      return;
    }
    if (pending && port) { pending = false; start(); if (!outside) return; }
    const still = reducedMotion.peek();
    if (!still) clock += dt;
    if (ring && !still) { ring.rotation.x += dt * (0.16 + (flight >= 0 ? flight * 2.4 : 0)); if ((shadowAge += dt) > 0.03) { shadowAge = 0; (turn = !turn ? 1 : 0) ? (key.shadow.needsUpdate = true) : (rim.shadow.needsUpdate = true); } }
    const k = 1 - Math.exp(-3 * dt);
    px += (pxTo - px) * k; py += (pyTo - py) * k;
    camera.position.copy(base.pos);
    camera.position.x += Math.sin(clock * 0.11) * 0.55 + px * 0.9; camera.position.y += Math.sin(clock * 0.083 + 1) * 0.28 - py * 0.5;
    look.copy(base.look); camera.fov = base.fov; camera.up.set(0, 1, 0);
    for (const m of fire) m.emissiveIntensity = 2.6 + Math.sin(clock * 21) * 0.2 + (flight >= 0 ? flight * 20 : 0);
    if (flight >= 0 && port) {
      flight += dt / FLIGHT;
      const t = Math.min(1, flight);
      port.getWorldPosition(gate); port.getWorldQuaternion(q); normal.set(0, 0, 1).applyQuaternion(q);
      // a breath backward, then a hard run at the port along its own axis
      const back = part(t, 0, 0.24) * (1 - part(t, 0.24, 0.5)), run = Math.pow(Math.max(0, (t - 0.16) / 0.84), 2.1);
      mid.copy(gate).addScaledVector(normal, 4.6); end.copy(gate).addScaledVector(normal, 0.5);
      const a = (1 - run) * (1 - run), b = 2 * run * (1 - run), c = run * run;
      const from = camera.position.clone();
      camera.position.set(0, 0, 0).addScaledVector(from, a).addScaledVector(mid, b).addScaledVector(end, c);
      camera.position.z += back * 0.9;
      look.lerp(gate, part(t, 0.08, 0.62));
      camera.fov = base.fov - back * 4 + part(t, 0.5, 1) * 62;
      const rush = part(t, 0.28, 0.85);
      streaks.visible = rush > 0;
      streakMat.uniforms.uTravel.value += dt * (6 + 90 * rush * rush); streakMat.uniforms.uLength.value = 0.05 + 9 * rush * rush; streakMat.uniforms.uAlpha.value = rush;
      camera.up.set(Math.sin(part(t, 0.3, 1) * 0.5), Math.cos(part(t, 0.3, 1) * 0.5), 0);
      shine(Math.pow(part(t, 0.8, 1), 1.6));
      if (t >= 1) { goIn(true); enter(true); return; }
    }
    camera.lookAt(look);
    camera.updateProjectionMatrix(); camera.updateMatrixWorld();
  }

  return {
    get outside() { return outside; },
    camera, scene, step,
    load: async () => { await loading; },
    dispose() {
      dead = true;
      for (const f of offs) f();
      flash.remove(); quad.dispose(); streakMat.dispose(); env?.dispose(); key.dispose(); rim.dispose(); low.dispose();
    },
  };
}
