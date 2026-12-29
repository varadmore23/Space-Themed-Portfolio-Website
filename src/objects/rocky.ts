import * as THREE from 'three';
import { effect } from '@preact/signals';
import type { StageModule } from '../shared/contract';
import { route } from '../shared/router';
import { LAYOUT } from '../shared/stations';
import { reducedMotion, rockyGreeting, rockyWords } from '../shared/store';
import { sound, soundOn } from '../shared/sound';
import { Follow, canvasTexture } from './util';
import { forearm, shell, upperArm } from './rockyModel';

const { sin, cos, hypot, atan2, acos, PI } = Math;
const { lerp, clamp } = THREE.MathUtils;
const upper = 68, lower = 78;

export const rocky: StageModule = (stage) => {
  const root = new THREE.Group();
  root.name = 'Rocky';
  root.position.fromArray(LAYOUT.objects.rocky.pos);
  root.scale.setScalar(0.001);
  const grain = new THREE.TextureLoader().load('/assets/rocky.webp');
  grain.wrapS = grain.wrapT = THREE.RepeatWrapping;
  grain.colorSpace = THREE.SRGBColorSpace;
  const material = new THREE.MeshStandardMaterial({
    map: grain, vertexColors: true, roughness: 0.88,
    bumpMap: stage.quality === 'high' ? grain : null, bumpScale: 0.0014,
  });
  const torso = shell(), arm = upperArm(), hand = forearm();
  const body = new THREE.Mesh(torso, material);
  body.name = 'rocky_shell';
  body.castShadow = body.receiveShadow = true;
  root.add(body);
  // One draw per segment type. A fixed bound covers every pose, including the raised hands.
  function piece(geometry: THREE.BufferGeometry) {
    const m = new THREE.InstancedMesh(geometry, material, 5);
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    m.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 100, 0), 225);
    m.castShadow = m.receiveShadow = true;
    root.add(m);
    return m;
  }
  const arms = piece(arm), hands = piece(hand);
  const shoulder = new THREE.Object3D(), elbow = new THREE.Object3D();
  // The dark, engraved band on the left supporting arm, just below the shoulder.
  const etching = canvasTexture(512, 64, (ctx, w, h) => {
    ctx.fillStyle = '#48484a'; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#c2aa83';
    for (const y of [3, 8, 54, 59]) ctx.fillRect(0, y, w, 2);
    for (let x = 0; x < w; x += 32) {
      ctx.fillRect(x, 15, 2, 34);
      ctx.fillRect(x + 8, 20, 15, 2);
      ctx.fillRect(x + 8, 42, 15, 2);
      ctx.fillRect(x + 14, 26, 3, 11);
    }
  });
  const band = new THREE.Mesh(new THREE.CylinderGeometry(17.8, 18.8, 11, 32),
    new THREE.MeshStandardMaterial({ map: etching.texture, roughness: 0.44, metalness: 0.58 }));
  band.receiveShadow = band.castShadow = true;
  root.add(band);
  // Soft occlusion where the shell shields the desk from ambient cabin light.
  const shade = canvasTexture(128, 128, (ctx) => {
    const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'rgba(0,0,0,0.53)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
  });
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(230, 210),
    new THREE.MeshBasicMaterial({ map: shade.texture, transparent: true, depthWrite: false }));
  shadow.rotation.x = -PI / 2;
  shadow.position.y = 0.45;
  shadow.raycast = () => {};
  root.add(shadow);
  const raise = new Follow(0, 0.84);
  const limbs = [-36, 36, -108, 108, 180].map((degrees) => {
    const yaw = degrees * PI / 180;
    return { x: sin(yaw), z: cos(yaw) };
  });

  // Two-link inverse kinematics keeps the supporting claws planted as the shell shifts.
  function pose(t: number, greeting: number) {
    const wave = raise.x;
    const sway = sin(t * 1.54);
    body.position.set(18 * sway, 108 + 4 * sin(t * 3.08) + wave * 6, -5 * sin(t * 1.12));
    shadow.position.x = body.position.x;
    body.rotation.set(0.08 * sin(t * 2), 0.18 * sway, -0.1 * sway);
    for (let i = 0; i < limbs.length; i++) {
      const { x, z } = limbs[i];
      const lift = i < 2 ? wave : 0;
      const side = Math.sign(x);
      const origin = shoulder.position.set(x * 39, 0, z * 39).applyQuaternion(body.quaternion).add(body.position);
      const dx = x * 105 - origin.x, dz = z * 105 - origin.z;
      const radial = hypot(dx, dz), length = hypot(radial, origin.y);
      const tilt = atan2(origin.y, radial);
      const bend = acos(clamp((upper ** 2 + length ** 2 - lower ** 2) / (2 * upper * length), -1, 1));
      const direction = lerp(atan2(dx, dz), side * 1.08, lift);
      // The emphases in the supplied recording land at 0.24, 0.50 and 0.76 seconds.
      const pulse = cos((greeting - 0.24) * 2 * PI / 0.26 + i * 0.35)
        * THREE.MathUtils.smoothstep(greeting, 0, 0.16) * (1 - THREE.MathUtils.smoothstep(greeting, 0.78, 1.05));
      const a = lerp(tilt - bend, -0.28 - 0.064 * pulse, lift);
      const b = lerp(atan2(origin.y - upper * sin(a), radial - upper * cos(a)), -1.38 - 0.15 * pulse, lift);
      shoulder.rotation.set(PI / 2 + a, direction, 0, 'YXZ');
      elbow.position.set(0, upper, 0).applyQuaternion(shoulder.quaternion).add(origin);
      elbow.rotation.set(PI / 2 + b, direction, 0, 'YXZ');
      if (i === 2) {
        band.position.copy(origin).lerp(elbow.position, 0.51);
        band.quaternion.copy(shoulder.quaternion);
      }
      shoulder.updateMatrix();
      elbow.updateMatrix();
      arms.setMatrixAt(i, shoulder.matrix);
      hands.setMatrixAt(i, elbow.matrix);
    }
    arms.instanceMatrix.needsUpdate = hands.instanceMatrix.needsUpdate = true;
  }
  pose(0, 0);
  stage.scene.add(root);
  root.updateMatrixWorld(true);

  const silent = () => {};
  let time = 0, stop = silent;
  let elapsed: (() => number) | null = null;
  function greet() {
    stop();
    const wait = reducedMotion.peek() ? 0 : time === 0 ? 0.6 : 0.28;
    rockyWords.value = 0;
    // Keep the visual greeting available with sound disabled. When enabled, wait for decode.
    const start = performance.now() / 1000 + wait;
    elapsed = soundOn.peek() && navigator.userActivation?.hasBeenActive
      ? null : () => performance.now() / 1000 - start;
    stop = sound('amaze', { wait, onScheduled: (context, when) => {
      elapsed = () => context.currentTime - when;
    } });
  }
  const unpick = stage.pickable({
    object: root, at: 'rocky', label: 'Rocky', onActivate: greet,
  });
  const unwatch = effect(() => {
    if (route.value.station === 'rocky') {
      void rockyGreeting.value;
      greet();
    } else if (time || stop !== silent) {
      elapsed = null;
      rockyWords.value = 0;
      stop();
      stop = silent;
      time = 0;
      raise.jump(0);
      pose(0, 0);
    }
  });
  const unframe = stage.onFrame((dt) => {
    if (route.peek().station !== 'rocky') return;
    // Speech starts just before the three stressed syllables at 0.24, 0.50 and 0.76 s.
    const greeting = elapsed?.() ?? 2;
    if (greeting >= 2) elapsed = null;
    rockyWords.value = greeting < 0.07 || greeting >= 0.98 ? 0 : greeting < 0.34 ? 1 : greeting < 0.61 ? 2 : 3;
    if (reducedMotion.peek()) {
      if (time) { time = 0; raise.jump(0); pose(0, 0); }
      return;
    }
    time += dt;
    raise.target = greeting < 1.23 ? 1 : 0;
    raise.step(dt);
    pose(time, greeting);
  });
  return () => {
    rockyWords.value = 0;
    unframe(); unwatch(); unpick(); stop();
    stage.scene.remove(root);
    shadow.geometry.dispose(); shadow.material.dispose(); shade.dispose();
    band.geometry.dispose(); band.material.dispose(); etching.dispose();
    arms.dispose(); hands.dispose();
    torso.dispose(); arm.dispose(); hand.dispose(); material.dispose(); grain.dispose();
  };
};
