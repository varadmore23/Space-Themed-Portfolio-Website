/** The turntable is parked. The platter can be turned by hand; the tonearm never leaves its rest. */
import * as THREE from 'three';
import type { StageModule } from '../shared/contract';
import { route } from '../shared/router';
import { reducedMotion } from '../shared/store';
import { eachMesh } from '../objects/util';
import { turnByHand } from './three-util';

export const turntable: StageModule = (stage) => {
  const platter = stage.node('dyn_platter');
  const offs: (() => void)[] = [];

  // smoked acrylic: a dark tint you see through, with crisp reflections on both faces
  eachMesh(stage.node('dyn_lid'), (m) => {
    const old = m.material as THREE.MeshStandardMaterial;
    if (Array.isArray(m.material) || !old.transparent) return;
    const acrylic = new THREE.MeshPhysicalMaterial({
      name: 'acrylic_smoked_live', color: 0x0d0b09, roughness: 0.07, metalness: 0, transparent: true, opacity: 0.44, depthWrite: false,
      side: THREE.DoubleSide, forceSinglePass: true, clearcoat: 1, clearcoatRoughness: 0.04, envMapIntensity: 1.6,
    });
    m.material = acrylic; m.renderOrder = 10;
    offs.push(() => { m.material = old; acrylic.dispose(); });
  });
  if (platter) {
    let speed = 0;
    offs.push(turnByHand(stage, {
      object: () => (/^(cabin|albums)$/.test(route.peek().station) ? platter : null),
      pivot: () => platter,
      axis: new THREE.Vector3(0, 1, 0),
      turn: (d) => { speed = 0; platter.rotateY(d); },
      // it is heavy but unpowered: a push dies away within a second
      release: (v) => { speed = reducedMotion.peek() ? 0 : THREE.MathUtils.clamp(v, -6, 6); },
    }));
    offs.push(stage.onFrame((dt) => {
      if (!speed) return;
      platter.rotateY(speed * dt);
      speed *= Math.exp(-3.4 * dt);
      if (Math.abs(speed) < 0.02) speed = 0;
    }));
  }
  return () => { for (const f of offs) f(); };
};
