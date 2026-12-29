/** Cabin view: one unseen box per object so whole objects open their page, even where the model is merged. */
import * as THREE from 'three';
import type { StageModule } from '../shared/contract';
import { HOTSPOT_ORDER, STATIONS, UNNAMED, boxOf } from '../shared/stations';

export const proxies: StageModule = (stage) => {
  const mat = new THREE.MeshBasicMaterial({ visible: false });
  const geo = new THREE.BoxGeometry(1, 1, 1);
  const group = new THREE.Group();
  group.name = 'pick_proxies';
  const offs = [...HOTSPOT_ORDER, ...UNNAMED].map((id) => {
    const s = STATIONS[id], set = new THREE.Group();
    for (const o of s.objects) {
      const { pos: p, size } = boxOf(o);
      const m = new THREE.Mesh(geo, mat);
      m.scale.set(size[0] + 0.02, Math.max(size[1], 0.02) + 0.01, size[2] + 0.02);
      m.position.set(p[0], p[1] + 0.005, p[2]);
      m.userData.noPick = true;
      set.add(m);
    }
    group.add(set);
    return stage.pickable({ object: set, label: s.label, href: s.href });
  });
  stage.scene.add(group);
  group.updateMatrixWorld(true);
  return () => { for (const f of offs) f(); stage.scene.remove(group); geo.dispose(); mat.dispose(); };
};
