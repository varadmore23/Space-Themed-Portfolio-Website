import * as THREE from 'three';
import { effect } from '@preact/signals';
import { reducedMotion } from '../shared/store';
import layout from '../shared/layout.json';
import { DISC, EDGES, FULLSCREEN, GEODESIC, PATTERN, SKY_FRAG, SKY_VERT } from './shaders';

/** Where the hole sits on the window plane, seen from the seated eye. */
export const HOLE_ON_WINDOW = new THREE.Vector3(0.5, 1.6, layout.window.center[2]);
const HALF = new THREE.Vector2(0.78, 0.56);
const DIST = 21, ELEV = 0.062, ROLL = 0.33, INNER = 2.6, OUTER = 17;

export interface Exterior {
  /** `right`: edge of the part of the picture that is not under a page, -1 to 1 */
  update(dt: number, camera: THREE.Camera, right?: number): void;
  /** bend the window light around a world-space point for a moment */
  pulse(around?: THREE.Vector3): void;
  ready: Promise<void>;
  /** compile the heavy shaders off the main thread before the first frame */
  prepare(): Promise<void>;
  dispose(): void;
}

export function createExterior(renderer: THREE.WebGLRenderer, scene: THREE.Scene, quality: 'high' | 'low', soft = false): Exterior {
  const W = quality === 'high' ? 1792 : quality === 'low' && !soft ? 1280 : 512, H = Math.round((W * HALF.y) / HALF.x);
  const lut = new THREE.WebGLRenderTarget(W, H, {
    count: 4, type: THREE.HalfFloatType, format: THREE.RGBAFormat, depthBuffer: false,
    minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter,
  });
  lut.textures[3].minFilter = lut.textures[3].magFilter = THREE.LinearFilter;
  if (renderer.extensions.has('OES_texture_float_linear')) lut.textures[3].type = THREE.FloatType; // steadier stars
  const disc = new THREE.WebGLRenderTarget(W, H, {
    type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: true,
    minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter,
  });

  // the stored pattern of the gas: one for the present stretch of time, one for the next, faded from one to the other
  const grain = quality === 'high' ? 2048 : 1024;
  const patterns = [0, 1].map(() => new THREE.WebGLRenderTarget(grain, grain, { depthBuffer: false, wrapS: THREE.RepeatWrapping, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }));
  const edges = new THREE.WebGLRenderTarget(W, H, { depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });

  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  quad.frustumCulled = false;
  const pass = new THREE.Scene().add(quad), passCam = new THREE.Camera();
  const mk = (fragmentShader: string, uniforms: Record<string, THREE.IUniform>) =>
    new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: FULLSCREEN, fragmentShader, uniforms, depthTest: false, depthWrite: false, toneMapped: false });
  const geodesic = mk(GEODESIC, {
    uHalf: { value: HALF }, uDist: { value: DIST }, uElev: { value: ELEV }, uRoll: { value: ROLL }, uOuter: { value: OUTER },
  });
  const shade = mk(DISC, {
    tHit1: { value: lut.textures[0] }, tHit2: { value: lut.textures[1] }, tHit3: { value: lut.textures[2] }, tEdges: { value: edges.texture }, tPatternA: { value: patterns[0].texture }, tPatternB: { value: patterns[1].texture }, 
    uTime: { value: 40 }, uInner: { value: INNER }, uOuter: { value: OUTER }, uBoost: { value: 0.5 },
  });


  const pattern = mk(PATTERN, { uSeed: { value: 0 } });
  const findEdges = mk(EDGES, { tHit1: { value: lut.textures[0] }, tHit2: { value: lut.textures[1] }, tHit3: { value: lut.textures[2] }, uOuter: { value: OUTER } });

  const eye = new THREE.Vector3().fromArray(layout.eye);
  const z = HOLE_ON_WINDOW.clone().sub(eye).normalize();
  const x = new THREE.Vector3().crossVectors(z, new THREE.Vector3(0, 1, 0)).normalize();
  const y = new THREE.Vector3().crossVectors(x, z);
  const toHole = new THREE.Matrix3().set(x.x, x.y, x.z, y.x, y.y, y.z, z.x, z.y, z.z);

  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(30, 32, 16),
    new THREE.ShaderMaterial({
      vertexShader: SKY_VERT.replace('out vec3', 'varying vec3'), fragmentShader: SKY_FRAG.replace('in vec3 vDir', 'varying vec3 vDir'),
      side: THREE.BackSide, depthWrite: false,
      uniforms: {
        tDisc: { value: disc.texture }, tExit: { value: lut.textures[3] }, uToHole: { value: toHole }, uHalf: { value: HALF },
        uExposure: { value: 1 }, uElev: { value: ELEV }, uRoll: { value: ROLL }, uReady: { value: 0 }, uPulse: { value: new THREE.Vector4(0, 0, 0, 0) },
      },
    }),
  );
  sky.name = 'exterior';
  sky.renderOrder = 5; // after opaque cabin geometry so the room rejects most of its pixels
  sky.frustumCulled = false;
  sky.raycast = () => {};
  scene.add(sky);
  const u = (sky.material as THREE.ShaderMaterial).uniforms;

  const run = (mat: THREE.Material, target: THREE.WebGLRenderTarget) => {
    const prev = renderer.getRenderTarget(), auto = renderer.autoClear;
    renderer.autoClear = false;
    quad.material = mat;
    renderer.setRenderTarget(target);
    renderer.render(pass, passCam);
    renderer.setRenderTarget(prev);
    renderer.autoClear = auto;
  };

  // The integration is spread over strips so a slow GPU never blocks the first screen.
  const STRIPS = quality === 'high' ? 8 : 12;
  let strip = 0, resolveReady!: () => void;
  const ready = new Promise<void>((r) => (resolveReady = r));
  let since = 1, pulseT = -1;
  const interval = quality === 'high' ? 1 / 30 : 1 / 12;
  let dirty = true;
  /** the pattern changes completely every 18 units of time; the next one is drawn in strips while it is still invisible */
  const SPAN = 18, SHARES = 16;
  let span = Math.floor(shade.uniforms.uTime.value / SPAN), share = 0;
  const strew = (target: THREE.WebGLRenderTarget, n: number, i: number) => {
    const y0 = Math.floor((i * grain) / SHARES), y1 = Math.floor(((i + 1) * grain) / SHARES);
    target.scissorTest = true; target.scissor.set(0, y0, grain, y1 - y0);
    pattern.uniforms.uSeed.value = n * 3.7;
    run(pattern, target);
  };
  /** One picture of the gas is drawn in small pieces over several frames, so no single frame has to wait for all of it. */
  const PIECES = 6;
  let piece = PIECES, owed = 0;
  const draw = (i: number) => {
    const y0 = Math.floor((i * H) / PIECES), y1 = Math.floor(((i + 1) * H) / PIECES);
    disc.scissorTest = true; disc.scissor.set(0, y0, W, y1 - y0);
    // the smaller copies are made once, from the finished picture
    disc.texture.generateMipmaps = i === PIECES - 1;
    run(shade, disc);
  };
  // the plate as the camera sees it: when it is off screen, or under a page, its gas can wait
  const corner = new THREE.Vector3();
  const seen = (camera: THREE.Camera, right: number) => {
    let x0 = 9, x1 = -9, y0 = 9, y1 = -9;
    for (let i = 0; i < 4; i++) {
      corner.copy(z).addScaledVector(x, (i & 1 ? 1 : -1) * HALF.x).addScaledVector(y, (i & 2 ? 1 : -1) * HALF.y).multiplyScalar(28).add(camera.position).applyMatrix4(camera.matrixWorldInverse);
      if (corner.z > -0.1) return true; // partly behind the visitor: do not guess
      corner.applyMatrix4(camera.projectionMatrix);
      x0 = Math.min(x0, corner.x); x1 = Math.max(x1, corner.x); y0 = Math.min(y0, corner.y); y1 = Math.max(y1, corner.y);
    }
    return x0 < right && x1 > -1 && y0 < 1 && y1 > -1;
  };
  const stop = effect(() => { reducedMotion.value; dirty = true; });
  const v = new THREE.Vector3();

  return {
    ready,
    async prepare() {
      for (const mat of [geodesic, pattern, findEdges, shade]) {
        quad.material = mat;
        await renderer.compileAsync(pass, passCam).catch(() => {});
      }
    },
    update(dt, camera, right = 1) {
      if (strip === STRIPS && share < SHARES) {
        // set-up, second half: both patterns, and the map of edges
        for (let i = 0; i < 2; i++) { strew(patterns[0], span, share); strew(patterns[1], span + 1, share); share++; }
        if (share === SHARES) run(findEdges, edges);
        return;
      }
      if (strip < STRIPS) {
        const y0 = Math.floor((strip * H) / STRIPS), y1 = Math.floor(((strip + 1) * H) / STRIPS);
        lut.scissorTest = true;
        lut.scissor.set(0, y0, W, y1 - y0);
        run(geodesic, lut);
        if (++strip === STRIPS) { lut.scissorTest = false; geodesic.dispose(); }
        return;
      }
      since += dt;
      if (dirty) {
        // first picture, or motion was switched off: all of it at once
        dirty = false; since = 0; piece = PIECES; owed = 0;
        for (let i = 0; i < PIECES; i++) draw(i);
        resolveReady();
      } else if (!reducedMotion.value) {
        if (piece >= PIECES && seen(camera, right)) {
          shade.uniforms.uTime.value += Math.min(since, 0.1) * 0.22;
          since = 0; piece = 0;
          const n = Math.floor(shade.uniforms.uTime.value / SPAN);
          if (n !== span) {
            span = n; patterns.reverse(); share = 100;
            shade.uniforms.tPatternA.value = patterns[0].texture; shade.uniforms.tPatternB.value = patterns[1].texture;
          }
        }
        if (share >= 100) { strew(patterns[1], span + 1, share - 100); if (++share === 100 + SHARES) share = SHARES; }
        // evenly over the time one picture is meant to last
        if (piece < PIECES) for (owed = Math.min(owed + (dt / interval) * PIECES, PIECES); owed >= 1 && piece < PIECES; owed--) draw(piece++);
      }
      u.uReady.value = Math.min(1, u.uReady.value + (reducedMotion.value ? 1 : dt * 1.4));
      if (pulseT >= 0) {
        pulseT += dt / 1.1;
        u.uPulse.value.z = pulseT >= 1 ? 0 : 0.2 * Math.sin(Math.PI * Math.pow(pulseT, 0.6));
        if (pulseT >= 1) pulseT = -1;
      }
    },
    pulse(around) {
      if (reducedMotion.value) return;
      v.copy(around ?? HOLE_ON_WINDOW).sub(eye).normalize().applyMatrix3(toHole);
      u.uPulse.value.set(v.x / Math.max(v.z, 0.1), v.y / Math.max(v.z, 0.1), 0, 0);
      pulseT = 0;
    },
    dispose() { stop(); lut.dispose(); edges.dispose(); pattern.dispose(); findEdges.dispose(); for (const l of patterns) l.dispose(); disc.dispose(); shade.dispose(); sky.geometry.dispose(); (sky.material as THREE.Material).dispose(); scene.remove(sky); },
  };
}
