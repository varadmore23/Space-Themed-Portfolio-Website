/**
 * Sleeves in the crate. Browsing tips the ones in front toward you, as hands would; the chosen sleeve
 * rises out of the crate, turns over, or lets its record slide halfway out.
 */
import * as THREE from 'three';
import { effect } from '@preact/signals';
import type { Album, StageModule } from '../shared/contract';
import { albumFocus, albumView, freeArea, headerBottom, recordAngle } from '../shared/store';
import { route } from '../shared/router';
import { LAYOUT, STATIONS } from '../shared/stations';
import { STOPS } from '../objects/lamp';
import { holdUp } from '../camera/lens';
import { Follow } from '../objects/util';
import { hash, makeCanvas, rng } from './art';
import { drawBack, drawFront } from './covers';
import { type Disc, createDisc } from './record';
import { Art, anchor, arc, ease, facing, isPhone, turnByHand } from './three-util';

export const SLEEVE = 0.315;
const THICK = 0.0042;
const BACK_LEAN = -0.125, FORWARD_LEAN = 0.285;
const FIRST = 0.052, STEP = 0.0125;

/** Card slab: soft corners, a rolled edge, front and back side by side in one texture. Origin bottom centre, front +Z. */
export function sleeveGeometry(seed: number): THREE.BufferGeometry {
  const r = rng(seed), w = SLEEVE, t = THICK / 2, outline: [number, number][] = [];
  const corner = [0, 1, 2, 3].map(() => 0.0014 + r() * 0.0032);
  [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]].forEach(([sx, sy, q], k) => {
    const c = corner[k];
    for (let i = 0; i <= 4; i++) {
      const a = (q + i / 4) * (Math.PI / 2);
      outline.push([sx * (w / 2 - c) + Math.cos(a) * c, sy * (w / 2 - c) + Math.sin(a) * c]);
    }
  });
  const n = outline.length, pos: number[] = [], uv: number[] = [], idx: number[] = [];
  const at = (x: number, y: number, z: number, back: boolean) => {
    pos.push(x, y + w / 2, z);
    const u = Math.min(0.997, Math.max(0.003, x / w + 0.5)), v = Math.min(0.997, Math.max(0.003, y / w + 0.5));
    uv.push(back ? 0.5 + (1 - u) / 2 : u / 2, v);
    return pos.length / 3 - 1;
  };
  const loop = (inset: number, z: number, back: boolean) => outline.map(([x, y]) => at(x * (1 - inset / (w / 2)), y * (1 - inset / (w / 2)), z, back));
  const face = (back: boolean) => {
    const z = back ? -t : t, c = at(0, 0, z, back), l = loop(0.0007, z, back);
    for (let i = 0; i < n; i++) { const a = l[i], b = l[(i + 1) % n]; idx.push(c, ...(back ? [b, a] : [a, b])); }
  };
  const band = (a: number[], b: number[]) => { for (let i = 0; i < n; i++) { const j = (i + 1) % n; idx.push(a[i], b[i], b[j], a[i], b[j], a[j]); } };
  face(false); face(true);
  band(loop(0.0007, t, false), loop(0, t - 0.0007, false));
  band(loop(0, t - 0.0007, false), loop(0, 0, false));
  band(loop(0, 0, true), loop(0, -t + 0.0007, true));
  band(loop(0, -t + 0.0007, true), loop(0.0007, -t, true));
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Front on the left half, back on the right half. */
function jacketArt(album: Album, index: number, size: number, anisotropy: number): Art {
  return new Art(size * 2, size, album.palette[0], async (el) => {
    const [f] = makeCanvas(size, size), [b] = makeCanvas(size, size);
    await Promise.all([drawFront(f, album, index), drawBack(b, album, index)]);
    const c = el.getContext('2d')!;
    c.drawImage(f, 0, 0); c.drawImage(b, size, 0);
    f.width = b.width = 1;
  }, anisotropy);
}

interface Sleeve {
  album: Album; index: number; group: THREE.Group; mat: THREE.MeshStandardMaterial; art: Art; fine: Art | null; fineTimer: number;
  home: THREE.Vector3; spin: THREE.Quaternion; leaning: boolean;
  lift: Follow; lean: Follow; turn: Follow; slide: Follow;
}
const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0);

export const vinyl: StageModule = (stage, content) => {
  const { albums, playlist } = content;
  if (!albums.length) return;
  const offs: (() => void)[] = [];
  const crate = LAYOUT.objects.crate, high = stage.quality === 'high';
  const cx = crate.pos[0], cy = crate.pos[1], cz = crate.pos[2];
  const origin = anchor(stage, 'anchor_crate', new THREE.Vector3(cx - crate.size[0] / 2 + 0.012, cy + 0.0156, cz + crate.size[2] / 2 - 0.012));
  const root = new THREE.Group();
  root.name = 'vinyl';
  stage.scene.add(root);

  // the sleeve left out on the desk: one that no playlist row points to, so "Find on shelf" always starts at the crate
  const linked = new Set(playlist?.tracks.map((t) => t.vinylId));
  const out = albums.length > 1 ? albums.find((a) => !linked.has(a.id)) ?? null : null;
  const inCrate = albums.filter((a) => a !== out);
  /** a crate holds about 22 of these; the rest stay in the written list */
  const room = Math.floor((crate.size[2] - 0.024 - FIRST - 0.03) / STEP);

  const sleeves: Sleeve[] = [];
  const slot = new THREE.MeshStandardMaterial({ color: 0x090807, roughness: 1 });
  const slotGeo = new THREE.PlaneGeometry(0.0024, SLEEVE * 0.965).rotateY(Math.PI / 2).translate(SLEEVE / 2 + 0.00008, SLEEVE / 2, 0);
  albums.forEach((album, index) => {
    const place = inCrate.indexOf(album);
    if (place >= room) return;
    const r = rng(hash(album.id));
    const art = jacketArt(album, index, high ? 512 : 256, high ? 8 : 2);
    const mat = new THREE.MeshPhysicalMaterial({ map: art.texture, specularIntensity: 0.12, color: 0xc4c4c4, roughness: 0.86, envMapIntensity: 0.8 });
    const geo = sleeveGeometry(hash(album.id));
    const group = new THREE.Group();
    group.name = `sleeve_${album.id}`;
    const card = new THREE.Mesh(geo, mat), gap = new THREE.Mesh(slotGeo, slot);
    card.castShadow = card.receiveShadow = true;
    group.add(card, gap);
    root.add(group);
    const leaning = album === out;
    const home = leaning
      ? new THREE.Vector3(LAYOUT.objects.leaningSleeve.pos[0] - 0.058, cy + 0.0052, LAYOUT.objects.leaningSleeve.pos[2] + 0.028)
      : new THREE.Vector3(origin.x + crate.size[0] / 2 - 0.012 + (r() - 0.5) * 0.012, origin.y, origin.z - FIRST - place * STEP);
    const spin = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, leaning ? 0.02 : (r() - 0.5) * 0.02, leaning ? 0 : (r() - 0.5) * 0.012));
    const s: Sleeve = {
      album, index, group, mat, art, fine: null, fineTimer: 0, home, spin, leaning,
      lift: new Follow(0, 0.85), lean: new Follow(leaning ? -0.227 : BACK_LEAN, 0.5), turn: new Follow(0, 0.75), slide: new Follow(0, 0.75),
    };
    sleeves.push(s);
    const by = `${album.title} by ${album.artist}`;
    offs.push(stage.pickable({
      object: group, label: by, at: 'albums', href: `/albums/${encodeURIComponent(album.id)}`,
      onActivate: () => {
        if (albumFocus.peek() !== album.id) return;
        albumView.value = albumView.peek() === 'front' ? 'back' : 'front';
      },
    }));
    offs.push(() => { clearTimeout(s.fineTimer); s.fine?.dispose(); art.dispose(); mat.dispose(); geo.dispose(); });
  });
  offs.push(() => { slot.dispose(); slotGeo.dispose(); });

  // plain inner sleeves and dividers fill the back of the crate; they carry no type and cannot be opened
  const behind = FIRST + Math.min(inCrate.length, room) * STEP + 0.03, spare = Math.floor((crate.size[2] - 0.024 - 0.048 - behind) / 0.0085);
  if (spare > 0) {
    const geo = new THREE.BoxGeometry(0.309, 0.309, 0.0034).translate(0, 0.1545, 0), mat = new THREE.MeshStandardMaterial({ roughness: 0.85 });
    const pack = new THREE.InstancedMesh(geo, mat, spare), m = new THREE.Matrix4(), q = new THREE.Quaternion(), r = rng(77), col = new THREE.Color();
    const tones = ['#b59a72', '#d9d0bd', '#8d7a5c', '#cfc6b4', '#5a5144', '#c3b08c'];
    for (let i = 0; i < spare; i++) {
      q.setFromEuler(new THREE.Euler(BACK_LEAN, (r() - 0.5) * 0.016, (r() - 0.5) * 0.012));
      const tall = i % 7 === 3 ? 1.035 : 0.985 + r() * 0.02;
      m.compose(new THREE.Vector3(origin.x + crate.size[0] / 2 - 0.012 + (r() - 0.5) * 0.014, origin.y, origin.z - behind - i * 0.0085), q, new THREE.Vector3(1, tall, 1));
      pack.setMatrixAt(i, m); pack.setColorAt(i, col.set(tones[Math.floor(r() * tones.length)]));
    }
    pack.castShadow = pack.receiveShadow = true;
    root.add(pack);
    offs.push(() => { pack.dispose(); geo.dispose(); mat.dispose(); });
  }

  /* ---------- where the chosen sleeve is held ---------- */
  const heldAt = new THREE.Vector3(), heldQ = new THREE.Quaternion(), recordQ = new THREE.Quaternion(), recordAt = new THREE.Vector3(), aim = new THREE.Vector3();
  /** the lamp follows the chosen sleeve wherever this window puts it */
  const light = () => { if (route.peek().station === 'albums' && albumFocus.peek()) stage.lampAim.target.copy(aim.copy(heldAt).setY(heldAt.y - 0.05)); };
  const place = () => {
    const phone = isPhone(), eye = new THREE.Vector3().fromArray(phone ? STATIONS.albums.phone.pos : STATIONS.albums.wide.pos);
    // under the header, and clear of the sleeves tipped forward over the front wall
    holdUp('albums', { w: SLEEVE, h: SLEEVE, tall: phone ? 0.9 : 0.72, wide: 0.72, across: phone ? 0.42 : 0.44, within: 0.72 }, heldAt);
    const view = eye.sub(heldAt).normalize(), lamp = new THREE.Vector3().fromArray(STOPS.albums.head).sub(heldAt).normalize();
    // held between the visitor and the lamp, so the cover is lit and still easy to read
    // the record faces you more squarely: away from the mirror angle its grooves are black, with two bright wedges
    facing(view.clone().addScaledVector(lamp, 0.14), recordQ);
    facing(view.addScaledVector(lamp, 0.55), heldQ);
    // half of the record stands out to the right, so the pair is centred together
    holdUp('albums', { w: SLEEVE * 1.5, h: SLEEVE, tall: 0.72, wide: 0.92, across: 0.5, within: 0.72 }, recordAt);
    recordAt.add(aim.set(-SLEEVE / 4, 0, 0).applyQuaternion(recordQ));
    if (phone) { // much closer, with the middle of the label in the middle of the picture, so its type can be read
      const from = new THREE.Vector3().fromArray(STATIONS.albums.phone.pos), look = new THREE.Vector3().fromArray(STATIONS.albums.phone.look);
      const toward = look.sub(from).normalize();
      facing(toward.clone().negate().addScaledVector(lamp, 0.1), recordQ);
      recordAt.copy(from).addScaledVector(toward, 0.35).add(new THREE.Vector3(-SLEEVE / 2 - 0.02, 0, 0).applyQuaternion(recordQ));
    }
  };
  place();
  offs.push(effect(() => { freeArea.value; headerBottom.value; place(); light(); }));
  addEventListener('resize', place);
  offs.push(() => removeEventListener('resize', place));

  /* ---------- the record: one at a time, made when it is first asked for ---------- */
  let disc: Disc | null = null, discOf: Sleeve | null = null;
  const spinTo = new Follow(recordAngle.peek(), 0.3);
  const showDisc = (s: Sleeve) => {
    if (discOf === s) return;
    disc?.dispose();
    disc = createDisc(s.album, stage.quality); discOf = s;
    disc.object.position.set(0, SLEEVE / 2, 0);
    s.group.add(disc.object);
  };
  const dropDisc = () => { disc?.dispose(); disc = null; discOf = null; };
  offs.push(dropDisc);

  const sharpen = (s: Sleeve, on: boolean) => {
    clearTimeout(s.fineTimer);
    if (!high) return;
    if (on && !s.fine) s.fineTimer = window.setTimeout(() => {
      const f = jacketArt(s.album, s.index, 1024, 8);
      s.fine = f;
      void f.ready.then(() => { if (s.fine === f) { s.mat.map = f.texture; } });
    }, 260);
    else if (!on && s.fine) s.fineTimer = window.setTimeout(() => { s.mat.map = s.art.texture; s.fine?.dispose(); s.fine = null; }, 1400);
  };

  let current: Sleeve | null = null, dirty = true;
  offs.push(effect(() => {
    const id = albumFocus.value, view = albumView.value;
    const next = sleeves.find((s) => s.album.id === id) ?? null;
    if (next !== current) {
      if (current) sharpen(current, false);
      if (next) sharpen(next, true);
      current = next;
    }
    const at = next ? next.home.z : -Infinity;
    for (const s of sleeves) {
      const on = s === next;
      s.lift.target = on ? 1 : 0;
      s.turn.target = on && view === 'back' ? 1 : 0;
      s.slide.target = on && view === 'record' ? 1 : 0;
      // browsing: everything in front of the chosen sleeve is tipped forward
      if (!s.leaning) s.lean.target = next && !next.leaning && s.home.z > at ? FORWARD_LEAN : BACK_LEAN;
    }
    if (next && view === 'record') showDisc(next);
    dirty = true;
  }));
  // the lamp follows the chosen sleeve, then returns to the crate
  offs.push(effect(() => {
    const id = albumFocus.value;
    if (route.peek().station !== 'albums') return;
    if (id && sleeves.some((s) => s.album.id === id)) stage.lampAim.target.copy(aim.copy(heldAt).add(new THREE.Vector3(0, -0.05, 0)));
    else stage.lampAim.target.fromArray(STOPS.albums.aim);
  }));
  offs.push(effect(() => { spinTo.target = recordAngle.value; }));

  offs.push(turnByHand(stage, {
    object: () => (disc && discOf === current && albumView.peek() === 'record' ? disc.object : null),
    pivot: () => disc?.object ?? null,
    axis: new THREE.Vector3(0, 0, 1),
    turn: (d) => { recordAngle.value += d; spinTo.jump(recordAngle.peek()); if (disc) disc.object.rotation.z = spinTo.x; },
  }));

  /* ---------- pose ---------- */
  const a = new THREE.Vector3(), via = new THREE.Vector3(), b = new THREE.Vector3(), qa = new THREE.Quaternion(), qt = new THREE.Quaternion(), up = new THREE.Vector3();
  const pose = (s: Sleeve) => {
    const k = s.lift.x, g = s.group;
    qa.copy(s.spin).multiply(qt.setFromAxisAngle(X, s.lean.x));
    if (k < 1e-4) { g.position.copy(s.home); g.quaternion.copy(qa); return; }
    const turned = ease(k);
    // out along its own plane first, so it clears its neighbours, then over to the light
    up.set(0, 1, 0).applyQuaternion(qa);
    a.copy(s.home); via.copy(s.home).addScaledVector(up, s.leaning ? 0.34 : 0.4);
    b.lerpVectors(heldAt, recordAt, s.slide.x);
    qt.slerpQuaternions(heldQ, recordQ, s.slide.x);
    up.set(0, 1, 0).applyQuaternion(qt);
    b.addScaledVector(up, -SLEEVE / 2);
    arc(a, via, b, k, g.position);
    g.quaternion.copy(qa).slerp(qt, Math.max(0, (turned - 0.35) / 0.65));
    if (s.turn.x) g.quaternion.multiply(qt.setFromAxisAngle(Y, s.turn.x * Math.PI));
  };
  const step = (dt: number) => {
    for (const s of sleeves) {
      // short-circuiting would skip steps, so each follower is advanced on its own line
      const l = s.lift.step(dt), n = s.lean.step(dt), t = s.turn.step(dt), d = s.slide.step(dt);
      if (l || n || t || d || dirty) pose(s);
    }
    dirty = false;
    if (!disc || !discOf) return;
    disc.object.position.x = (SLEEVE / 2) * discOf.slide.x;
    disc.object.visible = discOf.slide.x > 0.002;
    if (spinTo.step(dt)) disc.object.rotation.z = spinTo.x;
    if (!disc.object.visible && discOf.slide.target === 0) dropDisc();
  };
  for (const s of sleeves) for (const f of [s.lift, s.lean, s.turn, s.slide]) f.jump();
  step(0);
  offs.push(stage.onFrame(step));
  return () => { for (const f of offs.reverse()) f(); stage.scene.remove(root); };
};
