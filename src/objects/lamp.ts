/**
 * The task lamp: the one light in the cabin that casts live shadows.
 * The arm is solved as a real two-link linkage, so the joints turn and the tubes keep their length.
 */
import * as THREE from 'three';
import { effect } from '@preact/signals';
import type { StageModule, StationId } from '../shared/contract';
import { attention, reducedMotion } from '../shared/store';
import { route } from '../shared/router';
import { LAYOUT, type V3 } from '../shared/stations';
import { Follow, eachMesh } from './util';

/** 2900 K tungsten as seen by a camera balanced a little warm of daylight */
const COLOR = 0xffd8ae;
/** `lux`: light wanted at the aimed spot. The finder gets the most. The lamp turns up a little for far objects. */
interface Stop { head: V3; aim: V3; lux: number; /** half angle of the beam; a narrow one spends the whole shadow map on a small object */ cone?: number }
const CONE = 0.78;
const o = LAYOUT.objects;
const R = o.finder.ringCenter;
export const STOPS: Record<Exclude<StationId, 'cabin'>, Stop> = {
  projects: { head: [R[0] - 0.2, R[1] + 0.37, R[2] + 0.1], aim: [R[0], R[1] - 0.04, R[2]], lux: 27 },
  log: { head: [-0.36, 1.33, -0.24], aim: [o.log.pos[0] - 0.05, 0.76, o.log.pos[2]], lux: 8.5 },
  about: { head: [-0.72, 1.36, -0.34], aim: [o.cabinet.pos[0], 0.86, o.cabinet.pos[2] + 0.1], lux: 18 },
  albums: { head: [-0.02, 1.36, 0.06], aim: [1.2, 0.92, -0.32], lux: 10.5 },
  manga: { head: [-0.92, 1.2, 0.02], aim: [o.shelf.pos[0], 0.86, o.shelf.pos[2] + 0.06], lux: 12 },
  playlist: { head: [-0.16, 1.36, -0.12], aim: [o.webb.pos[0], 0.86, o.webb.pos[2] + 0.06], lux: 7, cone: 0.46 },
  contact: { head: [-0.18, 1.38, -0.34], aim: [o.console.pos[0], 0.78, o.console.pos[2]], lux: 17 },
  rocky: { head: [-0.36, 1.3, 0.085], aim: [o.rocky.pos[0], 0.83, o.rocky.pos[2]], lux: 8.4, cone: 0.49 },
  tray: { head: [0.02, 1.38, 0.1], aim: [o.tray.pos[0] - 0.02, 0.77, o.tray.pos[2]], lux: 15, cone: 0.5 },
  guide: { head: [-0.52, 1.34, -0.24], aim: [o.chart.pos[0], 0.78, o.chart.pos[2]], lux: 8.5 },
};
type StopId = keyof typeof STOPS;
const IDS = Object.keys(STOPS) as StopId[];

interface Solved { base: THREE.Quaternion; upper: THREE.Quaternion }

export const lamp: StageModule = (stage) => {
  const { scene, quality, lampAim } = stage;
  const base = stage.node('dyn_lamp_base_arm'), upper = stage.node('dyn_lamp_upper_arm'), head = stage.node('dyn_lamp_head');
  const bulb = stage.node('anchor_lamp_bulb');
  const rigged = !!(base && upper && head && bulb && base.parent);

  const light = new THREE.SpotLight(COLOR, 1, 5, CONE, 0.85, 2);
  light.name = 'lamp_light';
  light.castShadow = true;
  const size = quality === 'high' ? 4096 : 1024;
  light.shadow.mapSize.set(size, size);
  light.shadow.radius = quality === 'high' ? 2.6 : 2;
  light.shadow.bias = -0.0006;
  light.shadow.normalBias = 0.004;
  light.shadow.camera.near = 0.06;
  light.shadow.camera.far = 3.2;
  scene.add(light, light.target);

  // the light sits inside the shade; the shade is what the cone angle stands for
  eachMesh(head, (m) => { m.castShadow = false; m.receiveShadow = false; });
  // what the bulb does to its own reflector, which the spotlight cannot reach
  const restore: (() => void)[] = [];
  eachMesh(head, (m) => {
    const old = m.material as THREE.MeshStandardMaterial;
    if (Array.isArray(old) || !/lamp_inner|bulb/i.test(old.name)) return;
    const mat = old.clone();
    mat.emissive.set(COLOR); mat.emissiveIntensity = /bulb/i.test(old.name) ? 14 : 1.6;
    m.material = mat;
    restore.push(() => { m.material = old; mat.dispose(); });
  });
  for (const arm of [base, upper]) eachMesh(arm, (m) => { let inHead = false; for (let p: THREE.Object3D | null = m; p; p = p.parent) if (p === head) inHead = true; if (!inHead) m.castShadow = true; });

  const solved = new Map<StopId, Solved>();
  const aim = new THREE.Vector3(), headAt = new THREE.Vector3(), headFrom = new THREE.Vector3(), headTo = new THREE.Vector3();
  const lastTarget = new THREE.Vector3(NaN), bulbAt = new THREE.Vector3();
  const q = new THREE.Quaternion(), qParent = new THREE.Quaternion(), turn = new THREE.Quaternion();
  const beam = new THREE.Vector3(), want = new THREE.Vector3();
  const fromB = new THREE.Quaternion(), fromU = new THREE.Quaternion(), headRest = new THREE.Quaternion(), headLocal = new THREE.Quaternion();
  const beamLocal = new THREE.Vector3(0, -1, 0);

  if (rigged) solve();
  function solve() {
    base!.updateWorldMatrix(true, true);
    const S = base!.getWorldPosition(new THREE.Vector3()), E = upper!.getWorldPosition(new THREE.Vector3()), W = head!.getWorldPosition(new THREE.Vector3());
    const l1 = S.distanceTo(E), l2 = E.distanceTo(W);
    const parentQ = base!.parent!.getWorldQuaternion(new THREE.Quaternion()).invert();
    const baseQ = base!.getWorldQuaternion(new THREE.Quaternion()), upperQ = upper!.getWorldQuaternion(new THREE.Quaternion());
    headRest.copy(head!.quaternion);
    beamLocal.set(0, -1, 0).applyQuaternion(bulb!.getWorldQuaternion(new THREE.Quaternion())).applyQuaternion(head!.getWorldQuaternion(new THREE.Quaternion()).invert()).normalize();
    const up = new THREE.Vector3(0, 1, 0);
    // frame of a link: along it, and across the plane the arm folds in. Turning frame to frame never twists a joint.
    const frame = (dir: THREE.Vector3, side: THREE.Vector3) => {
      const x = dir.clone().normalize(), z = side.clone().addScaledVector(x, -side.dot(x)).normalize();
      return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, new THREE.Vector3().crossVectors(z, x), z));
    };
    const sideOf = (to: THREE.Vector3) => {
      const s = new THREE.Vector3().crossVectors(new THREE.Vector3(to.x - S.x, 0, to.z - S.z), up);
      return s.lengthSq() < 1e-6 ? new THREE.Vector3(0, 0, 1) : s.normalize();
    };
    const d1 = E.clone().sub(S), d2 = W.clone().sub(E), restSide = sideOf(W);
    const f1 = frame(d1, restSide).invert(), f2 = frame(d2, restSide).invert();
    for (const id of IDS) {
      const goal = new THREE.Vector3().fromArray(STOPS[id].head);
      const reach = goal.clone().sub(S);
      const len = THREE.MathUtils.clamp(reach.length(), Math.abs(l1 - l2) + 0.03, (l1 + l2) * 0.985);
      reach.setLength(len);
      const side = sideOf(goal), fwd = new THREE.Vector3().crossVectors(up, side).normalize();
      const pitch = Math.atan2(reach.y, reach.dot(fwd));
      const bend = Math.acos(THREE.MathUtils.clamp((l1 * l1 + len * len - l2 * l2) / (2 * l1 * len), -1, 1));
      const a = pitch + bend; // elbow on the upper side, like a balanced arm lamp
      const n1 = fwd.clone().multiplyScalar(Math.cos(a)).addScaledVector(up, Math.sin(a));
      const n2 = reach.clone().addScaledVector(n1, -l1);
      const wBase = frame(n1, side).multiply(f1).multiply(baseQ);
      const wUpper = frame(n2, side).multiply(f2).multiply(upperQ);
      solved.set(id, { base: parentQ.clone().multiply(wBase), upper: wBase.clone().invert().multiply(wUpper) });
    }
  }

  const goStop = new Follow(1, 0.7), power = new Follow(1, 0.5), beamWidth = new Follow(CONE, 0.9);
  let stop: StopId = 'projects', timer = 0, first = true, dirty = true;

  function toward(id: StopId) {
    if (id === stop && !first) return;
    stop = id;
    if (rigged) { fromB.copy(base!.quaternion); fromU.copy(upper!.quaternion); headLocal.copy(head!.quaternion); }
    headFrom.copy(headAt);
    headTo.fromArray(STOPS[id].head);
    lampAim.target.fromArray(STOPS[id].aim);
    beamWidth.target = STOPS[id].cone ?? CONE;
    goStop.x = 0; goStop.v = 0; goStop.target = 1;
    if (first) { first = false; goStop.jump(1); beamWidth.jump(); aim.copy(lampAim.target); }
    dirty = true;
  }
  const offs = [
    effect(() => {
      const s = route.value.station, a = attention.value;
      clearTimeout(timer);
      const id = (s !== 'cabin' ? s : a && a !== 'cabin' ? a : 'projects') as StopId;
      // a pointer sweeping across the desk should not whip the arm around
      if (s === 'cabin' && !first && !reducedMotion.peek()) timer = window.setTimeout(() => toward(id), a ? 140 : 500);
      else toward(id);
    }),
  ];

  function place(k: number) {
    if (rigged) {
      const s = solved.get(stop)!;
      base!.quaternion.slerpQuaternions(fromB, s.base, k);
      upper!.quaternion.slerpQuaternions(fromU, s.upper, k);
      base!.updateMatrixWorld(true);
      head!.getWorldPosition(headAt);
      // head joint: from its resting angle, turn just enough to put the beam on the aim point
      upper!.getWorldQuaternion(qParent);
      q.copy(qParent).multiply(headRest);
      beam.copy(beamLocal).applyQuaternion(q);
      want.copy(aim).sub(headAt).normalize();
      turn.setFromUnitVectors(beam, want);
      head!.quaternion.copy(qParent.invert()).multiply(turn).multiply(q);
      head!.updateMatrixWorld(true);
      bulb!.getWorldPosition(bulbAt);
    } else { headAt.lerpVectors(headFrom, headTo, k); bulbAt.copy(headAt); }
    light.position.copy(bulbAt);
    light.target.position.copy(aim);
    light.target.updateMatrixWorld();
    const d = Math.max(0.3, bulbAt.distanceTo(aim));
    power.target = STOPS[stop].lux * d * d;
  }
  place(1); power.jump(); headFrom.copy(headAt);

  const off = stage.onFrame((dt) => {
    // other modules may move the aim point, for example to a sleeve sliding forward
    if (!lastTarget.equals(lampAim.target)) { lastTarget.copy(lampAim.target); dirty = true; }
    const moved = goStop.step(dt), lit = power.step(dt);
    if (beamWidth.step(dt)) light.angle = beamWidth.x;
    if (lit) light.intensity = power.x;
    if (!dirty && !moved) return;
    const k = reducedMotion.peek() ? 1 : 1 - Math.exp(-7 * dt);
    aim.lerp(lampAim.target, k);
    dirty = aim.distanceToSquared(lampAim.target) > 1e-7;
    if (!dirty) aim.copy(lampAim.target);
    place(goStop.x);
  });
  light.intensity = power.x; light.angle = beamWidth.x;
  return () => {
    off(); clearTimeout(timer);
    for (const f of offs) f();
    scene.remove(light, light.target);
    for (const r of restore) r();
    light.dispose();
  };
};
