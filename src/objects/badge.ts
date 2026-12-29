/** Access card: photograph, name, role and chip on the front, magnetic stripe and bar code on the back. */
import * as THREE from 'three';
import { effect } from '@preact/signals';
import type { StageModule } from '../shared/contract';
import { badgeFlipped } from '../shared/store';
import { route } from '../shared/router';
import { LAYOUT, STATIONS } from '../shared/stations';
import { H, W, drawBack, drawFoil, drawFront } from './badgeArt';
import { Follow, canvasTexture, eachMesh } from './util';

/** the print is drawn at twice its unit size */
const K = 2;
/** at the About page the card comes off its hook a little: closer, larger and square to the visitor */
const LIFT = { up: -0.012, out: 0.105, grow: 1.5 };

export const badge: StageModule = (stage, content) => {
  const me = content.identity;
  const offs: (() => void)[] = [];
  let node = stage.node('dyn_badge');
  let portrait: HTMLImageElement | null = null, scene: HTMLImageElement | null = null;

  const sheet = (draw: (c: CanvasRenderingContext2D) => void) => canvasTexture(W * K, H * K, (c) => { c.setTransform(K, 0, 0, K, 0, 0); draw(c); });
  const front = sheet((c) => drawFront(c, me, portrait, scene)), back = sheet((c) => drawBack(c, me));
  const foils = (['front', 'back'] as const).map((side) => { const t = canvasTexture(W, H, (c) => drawFoil(c, side)); t.texture.colorSpace = THREE.NoColorSpace; return t; });
  if (!me.portrait) {
    // no photograph of the wearer: the ship they serve on
    const img = new Image(); img.onload = () => { scene = img; front.redraw(); }; img.src = '/assets/ship-wide.webp';
  }
  if (me.portrait) {
    const img = new Image();
    img.onload = () => { portrait = img; front.redraw(); };
    img.src = me.portrait;
  }
  offs.push(() => { front.dispose(); back.dispose(); foils.forEach((f) => f.dispose()); });
  // The chip is real metal and the magnetic stripe is glossier than the card. The print also carries a little light of its
  // own, turned up at the About page, because the lamp stands behind it.
  const mats = [front, back].map((t, i) => new THREE.MeshPhysicalMaterial({
    map: t.texture, emissiveMap: t.texture, emissive: 0xffffff, emissiveIntensity: 0.03, roughness: 1, metalness: 1, roughnessMap: foils[i].texture, metalnessMap: foils[i].texture,
    iridescence: 1, iridescenceMap: foils[i].texture, iridescenceIOR: 1.75, iridescenceThicknessRange: [260, 420], clearcoat: 0.6, clearcoatRoughness: 0.16, envMapIntensity: 1.4,
  }));
  offs.push(() => mats.forEach((m) => m.dispose()));

  if (node) {
    let used = 0;
    eachMesh(node, (m) => {
      const list = Array.isArray(m.material) ? m.material : [m.material];
      const swapped = list.map((mat) => {
        const i = /badge_front/i.test(mat.name) ? 0 : /badge_back/i.test(mat.name) ? 1 : -1;
        if (i < 0) return mat;
        used++; return mats[i];
      });
      if (swapped.some((x, i) => x !== list[i])) {
        const old = m.material;
        m.material = Array.isArray(old) ? swapped : swapped[0];
        offs.push(() => { m.material = old; });
      }
    });
    if (used) for (const t of [front, back, ...foils]) { t.texture.flipY = false; t.redraw(); }
  } else {
    // no badge in the model yet: a plain card in the same place
    const { pos, size } = LAYOUT.objects.badge;
    const g = new THREE.BoxGeometry(size[0], size[1], 0.0022);
    const edge = new THREE.MeshStandardMaterial({ color: 0xcfc6b3, roughness: 0.6 });
    const card = new THREE.Mesh(g, [edge, edge, edge, edge, mats[0], mats[1]]);
    card.position.set(pos[0], pos[1] + size[1] / 2, pos[2]);
    card.castShadow = card.receiveShadow = true; card.name = 'dyn_badge';
    stage.scene.add(card); node = card;
    offs.push(() => { stage.scene.remove(card); g.dispose(); edge.dispose(); });
  }

  const flip = new Follow(0, 0.7), lift = new Follow(0, 0.8);
  const rest = node.quaternion.clone(), home = node.position.clone(), size = node.scale.clone(), turn = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0);
  const eye = new THREE.Vector3(), out = new THREE.Vector3(), faced = new THREE.Quaternion(), look = new THREE.Matrix4(), base = new THREE.Quaternion();
  const set = () => {
    const pose = STATIONS.about[innerWidth < 900 ? 'phone' : 'wide'].pos, k = lift.x;
    eye.fromArray(pose); out.copy(eye).sub(home).normalize();
    faced.setFromRotationMatrix(look.lookAt(out, new THREE.Vector3(), Y));
    base.copy(rest).slerp(faced, k * 0.8);
    node!.position.copy(home).addScaledVector(out, LIFT.out * k); node!.position.y += LIFT.up * k;
    node!.scale.copy(size).multiplyScalar(1 + (LIFT.grow - 1) * k);
    node!.quaternion.copy(base).multiply(turn.setFromAxisAngle(Y, flip.x * Math.PI));
    for (const m of mats) m.emissiveIntensity = 0.05 + 0.46 * k;
  };
  offs.push(effect(() => { flip.target = badgeFlipped.value ? 1 : 0; }));
  offs.push(effect(() => { lift.target = route.value.page === 'about' ? 1 : 0; }));
  flip.jump(); lift.jump(); set();
  offs.push(stage.onFrame((dt) => { const a = flip.step(dt), b = lift.step(dt); if (a || b) set(); }));
  offs.push(stage.pickable({ object: node, label: 'Turn the badge over', at: 'about', onActivate: () => { badgeFlipped.value = !badgeFlipped.peek(); } }));
  return () => { for (const f of offs) f(); };
};
