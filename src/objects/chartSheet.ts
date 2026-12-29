/** The flight chart on the desk: lies flat, stands up toward the reader at /guide. */
import * as THREE from 'three';
import { effect } from '@preact/signals';
import type { StageModule } from '../shared/contract';
import { visited } from '../shared/store';
import { route } from '../shared/router';
import { LAYOUT } from '../shared/stations';
import { drawChart } from './chart';
import { fromGltfFlat } from './log';
import { Follow } from './util';

const TILT = 0.72;

export const chart: StageModule = (stage) => {
  const offs: (() => void)[] = [];
  const found = stage.node('dyn_chart');
  let node: THREE.Object3D, sheet: THREE.Mesh | undefined;
  const { pos, size } = LAYOUT.objects.chart;
  if (found) {
    node = found;
    found.traverse((o) => { if (!sheet && (o as THREE.Mesh).isMesh) sheet = o as THREE.Mesh; });
  } else {
    const g = new THREE.PlaneGeometry(size[0], size[2]).rotateX(-Math.PI / 2).translate(0, 0, size[2] / 2);
    sheet = new THREE.Mesh(g); node = sheet;
    node.position.set(pos[0], pos[1] + 0.001, pos[2] - size[2] / 2);
    stage.scene.add(node);
    offs.push(() => { stage.scene.remove(node); g.dispose(); });
  }
  if (sheet) {
    const canvas = document.createElement('canvas');
    canvas.width = 1360; canvas.height = Math.round((1360 * size[2]) / size[0]);
    const t = new THREE.CanvasTexture(canvas);
    t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.flipY = !fromGltfFlat(sheet);
    const mat = new THREE.MeshStandardMaterial({ map: t, color: 0xdcdad6, roughness: 0.94, side: THREE.DoubleSide });
    const target = sheet, old = sheet.material;
    sheet.material = mat; sheet.receiveShadow = true; sheet.castShadow = true;
    const paint = () => { drawChart(canvas, visited.peek()); t.needsUpdate = true; };
    offs.push(effect(() => { visited.value; paint(); }));
    let alive = true;
    document.fonts?.load('560 40px "Archivo Variable"').then(() => { if (alive) paint(); }, () => {});
    offs.push(() => { alive = false; target.material = old; mat.dispose(); t.dispose(); });
  }

  const up = new Follow(0, 0.7);
  const rest = node.quaternion.clone(), at = node.position.clone(), turn = new THREE.Quaternion(), X = new THREE.Vector3(1, 0, 0);
  // the paper hangs from its far edge: raise that edge and let the near edge stay on the desk
  node.updateWorldMatrix(true, true);
  const depth = new THREE.Box3().setFromObject(node).max.z - node.getWorldPosition(new THREE.Vector3()).z;
  const set = () => {
    const a = up.x * TILT;
    node.quaternion.copy(rest).multiply(turn.setFromAxisAngle(X, a));
    node.position.set(at.x, at.y + Math.sin(a) * depth, at.z + (1 - Math.cos(a)) * depth);
  };
  offs.push(effect(() => { up.target = route.value.station === 'guide' ? 1 : 0; }));
  up.jump(); set();
  offs.push(stage.onFrame((dt) => { if (up.step(dt)) set(); }));
  return () => { for (const f of offs) f(); };
};
