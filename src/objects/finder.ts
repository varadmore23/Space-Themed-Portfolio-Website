/** Star finder: the ring turns the chosen project's mark under the index, the viewer shows its picture. */
import * as THREE from 'three';
import { effect } from '@preact/signals';
import type { StageModule } from '../shared/contract';
import { projectFocus, reducedMotion, skillId } from '../shared/store';
import { navigate, route } from '../shared/router';
import { LAYOUT } from '../shared/stations';
import { Follow } from './util';

const TAU = Math.PI * 2;
const IVORY = new THREE.Color('#cfc5ae');
/** surround of a lit mark, dark so the amber reads against bright brass */
const LIT = new THREE.Color('#0d0b08');
/** an indicator, not a lit surface: drawn as this exact colour, because the film curve turns bright amber into tan */
const AMBER = '#f28a00';

export const finder: StageModule = (stage, content) => {
  const projects = content.projects;
  const n = projects.length;
  const ring = stage.node('dyn_finder_ring');
  const viewer = stage.node('dyn_finder_viewer') as THREE.Mesh | undefined;
  if (!n) return;
  const slugs = projects.map((p) => p.slug);
  const offs: (() => void)[] = [];
  const at = (slug: string | null) => Math.max(0, slug ? slugs.indexOf(slug) : 0);

  /* ---------- ring and marks ---------- */
  // on the open inner band of the ring, clear of the fixed carrier, rollers and index
  const radius = LAYOUT.objects.finder.ringRadius - 0.0255;
  const marks: THREE.Mesh<THREE.BoxGeometry, THREE.MeshStandardMaterial>[] = [];
  const lenses: THREE.Mesh<THREE.BoxGeometry, THREE.MeshBasicMaterial>[] = [];
  const glow = projects.map(() => new Follow(0, 0.3));
  const spin = new Follow(0, 0.9);
  const step = TAU / n;
  /** the fixed index sits at the top of the frame */
  const angleOf = (i: number) => Math.PI / 2 - i * step;
  const rest = new THREE.Quaternion(), turn = new THREE.Quaternion(), Z = new THREE.Vector3(0, 0, 1);
  if (ring) {
    rest.copy(ring.quaternion);
    ring.updateWorldMatrix(true, true);
    const box = new THREE.Box3().setFromObject(ring);
    const frontWorld = ring.getWorldPosition(new THREE.Vector3()).setZ(box.max.z);
    const front = ring.worldToLocal(frontWorld).z;
    const geo = new THREE.BoxGeometry(0.0065, 0.0155, 0.0022);
    const lensGeo = new THREE.BoxGeometry(0.0046, 0.0136, 0.001);
    offs.push(() => { geo.dispose(); lensGeo.dispose(); });
    projects.forEach((_, i) => {
      const mat = new THREE.MeshStandardMaterial({ color: IVORY, roughness: 0.8 });
      const m = new THREE.Mesh(geo, mat);
      const a = angleOf(i);
      m.position.set(Math.cos(a) * radius, Math.sin(a) * radius, front + 0.0016);
      m.rotation.z = a - Math.PI / 2;
      m.receiveShadow = true;
      m.name = `finder_mark_${i}`;
      const lens = new THREE.Mesh(lensGeo, new THREE.MeshBasicMaterial({ color: AMBER, toneMapped: false, transparent: true, opacity: 0 }));
      lens.position.z = 0.0012; lens.visible = false;
      m.add(lens); lenses.push(lens);
      ring.add(m);
      marks.push(m);
      offs.push(() => { ring.remove(m); mat.dispose(); lens.material.dispose(); });
    });
  }
  function turnTo(i: number) {
    const want = i * step;
    // shortest way round
    const turns = Math.round((spin.target - want) / TAU);
    spin.target = want + turns * TAU;
    if (spin.target - spin.x > Math.PI) spin.target -= TAU;
    else if (spin.x - spin.target > Math.PI) spin.target += TAU;
  }
  const next = () => {
    const slug = slugs[(at(projectFocus.peek()) + 1) % n];
    if (route.peek().param) navigate(`/projects/${slug}`, { replace: true });
    else projectFocus.value = slug;
  };

  /* ---------- viewer picture ---------- */
  const loader = new THREE.TextureLoader();
  const cache = new Map<string, THREE.Texture>();
  const screen = new THREE.MeshStandardMaterial({ color: 0x0c0c0b, roughness: 0.32, metalness: 0, emissive: 0xffffff, emissiveIntensity: 0 });
  screen.name = 'finder_viewer_picture';
  const fade = new Follow(0, 0.4);
  let pending: THREE.Texture | null = null, wanted = '', dead = false;
  function fit(t: THREE.Texture) {
    const img = t.image as { width: number; height: number };
    const have = img.width / img.height, want = 1.6;
    t.repeat.set(have > want ? want / have : 1, have > want ? 1 : have / want);
    t.offset.set((1 - t.repeat.x) / 2, (1 - t.repeat.y) / 2);
  }
  function show(i: number) {
    const src = projects[i].image?.src;
    if (!src || !viewer) return;
    wanted = src;
    const ready = cache.get(src);
    if (ready) { swap(ready); return; }
    loader.load(src, (t) => {
      if (dead) { t.dispose(); return; }
      t.colorSpace = THREE.SRGBColorSpace; t.flipY = flip; t.anisotropy = 8; fit(t); t.needsUpdate = true;
      cache.set(src, t);
      if (wanted === src) swap(t);
    }, undefined, () => { /* the project page still shows its own picture and text */ });
  }
  function swap(t: THREE.Texture) {
    if (screen.emissiveMap === t) { pending = null; fade.target = 1; return; }
    pending = t; fade.target = 0;
    if (!screen.emissiveMap || reducedMotion.peek()) commit();
  }
  function commit() {
    if (!pending) return;
    const had = !!screen.emissiveMap;
    screen.map = screen.emissiveMap = pending;
    screen.color.set(0x8c8a86);
    if (!had) screen.needsUpdate = true;
    pending = null; fade.target = 1;
  }
  let flip = true;
  if (viewer?.isMesh) {
    flip = !fromGltf(viewer);
    const old = viewer.material;
    viewer.material = screen;
    viewer.castShadow = false;
    offs.push(() => { viewer.material = old; });
  }

  offs.push(effect(() => { const i = at(projectFocus.value); turnTo(i); show(i); }));
  offs.push(effect(() => {
    const skill = content.skills.find((s) => s.id === skillId.value);
    slugs.forEach((slug, i) => { glow[i].target = skill?.projects.includes(slug) ? 1 : 0; });
  }));
  spin.jump();

  if (ring) offs.push(stage.pickable({ object: ring, label: 'Turn to the next project', at: 'projects', onActivate: next }));
  if (viewer) offs.push(stage.pickable({
    object: viewer, label: 'Open this project', at: 'projects',
    onActivate: () => navigate(`/projects/${slugs[at(projectFocus.peek())]}`),
  }));

  const setRing = () => { if (ring) ring.quaternion.copy(rest).multiply(turn.setFromAxisAngle(Z, spin.x)); };
  setRing();
  offs.push(stage.onFrame((dt) => {
    if (spin.step(dt)) setRing();
    for (let i = 0; i < marks.length; i++) if (glow[i].step(dt)) {
      lenses[i].material.opacity = glow[i].x; lenses[i].visible = glow[i].x > 0;
      marks[i].material.color.lerpColors(IVORY, LIT, glow[i].x);
    }
    if (fade.step(dt)) screen.emissiveIntensity = fade.x * 0.55;
    if (pending && fade.x < 0.02) commit();
  }));
  return () => {
    dead = true;
    for (const f of offs) f();
    for (const t of cache.values()) t.dispose();
    screen.dispose();
  };
};

/** glTF UVs start at the top left. A plane made in three.js starts at the bottom left. */
export function fromGltf(m: THREE.Mesh): boolean {
  const pos = m.geometry.attributes.position, uv = m.geometry.attributes.uv;
  if (!pos || !uv) return true;
  let top = 0, low = 0;
  for (let i = 1; i < pos.count; i++) {
    if (pos.getY(i) > pos.getY(top)) top = i;
    if (pos.getY(i) < pos.getY(low)) low = i;
  }
  return pos.getY(top) - pos.getY(low) < 1e-4 || uv.getY(top) < uv.getY(low);
}
