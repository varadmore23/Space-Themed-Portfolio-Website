/** Flight log: the cover opens on its spine when the visitor reads it, and a leaf turns for every section. */
import * as THREE from 'three';
import { effect } from '@preact/signals';
import type { StageModule } from '../shared/contract';
import { route } from '../shared/router';
import { LOG_TABS } from '../ui/nav';
import { Follow, canvasTexture, eachMesh } from './util';
import { fromGltf } from './finder';
import { drawPage, makeLeaves, type Leaves } from './leaves';

const OPEN = 174 * (Math.PI / 180);

export const log: StageModule = (stage, content) => {
  const cover = stage.node('dyn_log_cover');
  const found = stage.node('dyn_log_page') as THREE.Mesh | undefined;
  const page = found?.isMesh ? found : undefined;
  const offs: (() => void)[] = [];
  const open = new Follow(0, 0.75);
  let leaves: Leaves | null = null;

  if (page && LOG_TABS.length) {
    page.updateWorldMatrix(true, false);
    const box = new THREE.Box3().setFromObject(page), h = 1024, w = Math.round((h * (box.max.x - box.min.x)) / (box.max.z - box.min.z));
    // the sheet that never turns carries the last section; the others are leaves on top of it
    const art = canvasTexture(w, h, (c) => drawPage(c, w, h, content, LOG_TABS[LOG_TABS.length - 1].tab));
    art.texture.flipY = !fromGltfFlat(page);
    const mat = new THREE.MeshStandardMaterial({ map: art.texture, roughness: 0.93, side: THREE.DoubleSide });
    const old = page.material;
    page.material = mat; page.receiveShadow = true;
    offs.push(() => { page.material = old; mat.dispose(); art.dispose(); });
    // the ribbon lies flat between the leaves instead of standing up through them
    const v = new THREE.Vector3();
    eachMesh(stage.node('dyn_log_pages'), (m) => {
      if (m === page) return;
      m.updateWorldMatrix(true, false); const p = m.geometry.attributes.position, inv = m.matrixWorld.clone().invert(); let n = 0;
      for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld); if (v.y <= box.max.y + 0.0003) continue; v.y = box.max.y + 0.0003; v.applyMatrix4(inv); p.setXYZ(i, v.x, v.y, v.z); n++; }
      if (n) p.needsUpdate = true;
    });
    leaves = makeLeaves(stage, content, box);
    offs.push(() => leaves!.dispose());
    offs.push(effect(() => {
      const r = route.value;
      if (r.station === 'log') leaves!.show(Math.max(0, LOG_TABS.findIndex((t) => t.tab === r.param)));
    }));
  }
  if (cover) {
    const rest = cover.quaternion.clone(), turn = new THREE.Quaternion(), axis = new THREE.Vector3(0, 0, 1);
    const box = new THREE.Box3().setFromObject(cover), mid = box.getCenter(new THREE.Vector3()), hinge = cover.getWorldPosition(new THREE.Vector3());
    // the free edge lifts first, whichever side the spine is on
    const sign = mid.x >= hinge.x ? 1 : -1;
    const set = () => { cover.quaternion.copy(rest).multiply(turn.setFromAxisAngle(axis, sign * open.x * OPEN)); };
    offs.push(effect(() => { open.target = route.value.station === 'log' ? 1 : 0; }));
    open.jump(); set();
    offs.push(stage.onFrame((dt) => { if (open.step(dt)) set(); leaves?.step(Math.min(dt, 0.05), open.x); }));
  }
  return () => { for (const f of offs) f(); };
};

/** same test as `fromGltf` for a sheet that lies flat: its far edge (small z) is the top of the page */
export function fromGltfFlat(m: THREE.Mesh): boolean {
  m.geometry.computeBoundingBox();
  const s = m.geometry.boundingBox!;
  if (s.max.y - s.min.y > 0.02) return fromGltf(m);
  const pos = m.geometry.attributes.position, uv = m.geometry.attributes.uv;
  if (!pos || !uv) return true;
  let far = 0, near = 0;
  for (let i = 1; i < pos.count; i++) { if (pos.getZ(i) < pos.getZ(far)) far = i; if (pos.getZ(i) > pos.getZ(near)) near = i; }
  return uv.getY(far) < uv.getY(near);
}
