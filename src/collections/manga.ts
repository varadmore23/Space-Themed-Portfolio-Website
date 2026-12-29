/**
 * The reading shelf. A volume under the pointer comes half out and tips forward, head first, as if a finger pulled it by its top edge.
 * A chosen one comes up to the visitor, larger than it was on the shelf, and can be turned over: drag it, click it, or use
 * the buttons on the page. All three write `mangaView`.
 * Its slot is really empty: nothing is painted behind it, and the next volume leans a little into the gap.
 */
import * as THREE from 'three';
import { effect } from '@preact/signals';
import type { Manga, StageModule } from '../shared/contract';
import { freeArea, headerBottom, mangaFocus, mangaHover, mangaView, reducedMotion, type MangaView } from '../shared/store';
import { route } from '../shared/router';
import { LAYOUT, STATIONS } from '../shared/stations';
import { STOPS } from '../objects/lamp';
import { holdUp } from '../camera/lens';
import { Follow } from '../objects/util';
import { hash, makeCanvas, rng } from './art';
import { drawJacket, sheetRatio, sizeOf } from './jackets';
import { volumeGeometry } from './volume';
import { Art, anchor, facing, isPhone, part } from './three-util';

/** a hovered volume: share of its depth that comes out, and how far its head tips towards you, in radians */
const PULL = 0.42, TIP = 0.36;
/** angle of the held volume for each side; the front is 0 and turning it to the left brings the spine round */
const SIDE: Record<MangaView, number> = { front: 0, spine: Math.PI / 2 + 0.42, back: Math.PI };
const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);

interface Book {
  m: Manga; index: number; group: THREE.Group; mat: THREE.MeshStandardMaterial; art: Art; fine: Art | null; timer: number;
  /** place in the row, height, how far back it stands, thickness, depth from spine to fore-edge */
  x: number; h: number; back: number; w: number; d: number; mesh: THREE.Mesh; slot: THREE.Object3D; out: Follow; peek: Follow; lean: Follow;
}

export const manga: StageModule = (stage, content) => {
  const list = content.manga;
  if (!list.length) return;
  const offs: (() => void)[] = [], high = stage.quality === 'high';
  const { pos, size } = LAYOUT.objects.shelf;
  const origin = anchor(stage, 'anchor_shelf', new THREE.Vector3(pos[0] - size[0] / 2 + 0.012, pos[1] + 0.022, pos[2] + size[2] / 2 - 0.021));
  const inner = size[0] - 0.024;
  const root = new THREE.Group();
  root.name = 'manga';
  stage.scene.add(root);

  // paper block seen from outside: fine leaves, slightly toned with age
  const [edge, c] = makeCanvas(128, 128), pr = rng(5);
  c.fillStyle = '#d9ccb0'; c.fillRect(0, 0, 128, 128);
  for (let x = 0; x < 128; x++) { c.fillStyle = `rgba(${pr() > 0.55 ? '92,74,46' : '255,248,228'},${0.06 + pr() * 0.26})`; c.fillRect(x, 0, 1, 128); }
  for (let k = 0; k < 60; k++) { c.fillStyle = `rgba(110,84,48,${pr() * 0.08})`; c.fillRect(0, pr() * 128, 128, 1 + pr() * 5); }
  const leaves = new THREE.CanvasTexture(edge);
  leaves.colorSpace = THREE.SRGBColorSpace; leaves.wrapS = leaves.wrapT = THREE.RepeatWrapping; leaves.anisotropy = 4;
  const pages = new THREE.MeshStandardMaterial({ map: leaves, roughness: 0.95 });
  offs.push(() => { leaves.dispose(); pages.dispose(); });

  /* ---------- volumes from content, in the middle of the shelf ---------- */
  const books: Book[] = [], nothing = new THREE.MeshBasicMaterial({ visible: false });
  let current: Book | null = null, dirty = true, dragged = false, /** pointer that turns the held volume */ drag = -1;
  const angles = new Map<Book, number>();
  offs.push(() => nothing.dispose());
  let used = 0;
  const shown = list.filter((m) => { const w = m.spineMm / 1000 + 0.0011; if (used + w > inner - 0.01) return false; used += w; return true; });
  const left = Math.max(0, Math.min((inner - used) * 0.42, 0.17));
  let x = origin.x + left;
  shown.forEach((m) => {
    const index = list.indexOf(m), r = rng(hash(m.id)), w = m.spineMm / 1000;
    const px = high ? 512 : 384, ratio = sheetRatio(m), [wide, tall] = sizeOf(m), d = wide / 1000;
    const art = new Art(px * ratio, px, m.palette[0], (el) => drawJacket(el, m, index), high ? 8 : 2);
    const mat = new THREE.MeshPhysicalMaterial({ map: art.texture, specularIntensity: 0.12, color: 0xc4c4c4, roughness: 0.74, envMapIntensity: 0.45 });
    const h = tall / 1000 + (m.sizeMm ? 0 : (r() - 0.62) * 0.009);
    const geo = volumeGeometry(m.spineMm, h, d);
    const mesh = new THREE.Mesh(geo, [mat, pages]);
    mesh.castShadow = mesh.receiveShadow = true;
    const group = new THREE.Group();
    group.name = `book_${m.id}`;
    group.add(mesh); root.add(group);
    // The pointer is tested against the place in the row, not the volume that has moved out of it: otherwise a slanted
    // volume would slip from under the pointer, fall back, and start again.
    const slot = new THREE.Mesh(new THREE.BoxGeometry(w + 0.0011, h, d), nothing);
    slot.position.set(x + w / 2, origin.y + h / 2, origin.z - d / 2);
    slot.updateMatrixWorld(); root.add(slot);
    const solid = mesh.raycast.bind(mesh);
    mesh.raycast = (ray, hits) => { if (b === current) solid(ray, hits); };
    const b: Book = { m, index, group, mat, art, fine: null, timer: 0, x: x + w / 2, h, w, d, mesh, slot, back: r() * 0.0035, out: new Follow(0, 1.25), peek: new Follow(0, 0.5), lean: new Follow(0, 0.6) };
    x += w + 0.0011;
    books.push(b);
    offs.push(stage.pickable({ object: group, label: `Turn ${m.title} over`, at: 'manga', onActivate: () => { if (!dragged) mangaView.value = mangaView.peek() === 'front' ? 'back' : 'front'; } }));
    offs.push(stage.pickable({ object: slot, label: `${m.title} by ${m.author}`, at: 'manga', href: `/manga/${encodeURIComponent(m.id)}`,
      onHover: (on) => { if (on) mangaHover.value = m.id; else if (mangaHover.peek() === m.id) mangaHover.value = null; } }));
    offs.push(() => { clearTimeout(b.timer); b.fine?.dispose(); art.dispose(); mat.dispose(); geo.dispose(); slot.geometry.dispose(); });
  });

  /* ---------- plain cloth-bound books either side: no titles, shorter, not selectable ---------- */
  const tones = ['#2b2a26', '#453f34', '#20262a', '#574a37', '#33291f', '#374039'];
  const cloth = new THREE.MeshStandardMaterial({ roughness: 0.92 });
  const fr = rng(31), spots: { x: number; mm: number; h: number; lean: number }[] = [];
  const fill = (from: number, to: number, count: number) => {
    let at = from;
    for (let i = 0; i < count; i++) { const mm = 15 + Math.floor(fr() * 17); if (at + mm / 1000 > to) break; spots.push({ x: at + mm / 2000, mm, h: 0.146 + fr() * 0.02, lean: 0 }); at += mm / 1000 + 0.0008; }
    return at;
  };
  // left group stands against the first volume, so work out its width before placing it
  const start = spots.length, end = fill(0, left - 0.001, 12), shift = origin.x + left - 0.001 - end;
  for (let i = start; i < spots.length; i++) spots[i].x += shift;
  const last = fill(x, origin.x + inner - 0.055, 24);
  if (origin.x + inner - last > 0.05) spots.push({ x: last + 0.0335, mm: 17, h: 0.158, lean: 0.155 });
  for (const tone of tones) {
    const mine = spots.filter((_, i) => tones[i % tones.length] === tone);
    if (!mine.length) continue;
    const mat = cloth.clone(); mat.color.set(tone);
    offs.push(() => mat.dispose());
    for (const s of mine) {
      const g = volumeGeometry(s.mm, s.h, 0.118, 0), mesh = new THREE.Mesh(g, [mat, pages]);
      mesh.position.set(s.x, origin.y + (s.lean ? Math.sin(s.lean) * s.mm / 2000 : 0), origin.z - 0.004 - fr() * 0.004);
      mesh.rotation.z = s.lean;
      mesh.castShadow = mesh.receiveShadow = true;
      root.add(mesh);
      offs.push(() => g.dispose());
    }
  }
  offs.push(() => cloth.dispose());

  /* ---------- where the chosen volume is held ---------- */
  const heldAt = new THREE.Vector3(), away = new THREE.Vector3(), heldQ = new THREE.Quaternion(), eye = new THREE.Vector3(), lamp = new THREE.Vector3(), q = new THREE.Quaternion();
  const hold = (b: Book) => {
    const phone = isPhone(), side = b.x < pos[0] ? 1 : -1;
    // under the header and off to one side, so its empty slot and the other spines stay in view
    holdUp('manga', { w: b.d, h: b.h, tall: phone ? 0.86 : 0.62, wide: 0.6, across: 0.5 + side * (phone ? 0.2 : 0.1), within: 0.62 }, heldAt);
    eye.fromArray(phone ? STATIONS.manga.phone.pos : STATIONS.manga.wide.pos).sub(heldAt).normalize();
    away.copy(eye).negate();
    lamp.fromArray(STOPS.manga.head).sub(heldAt).normalize();
    facing(eye.addScaledVector(lamp, 0.42), heldQ);
  };

  const light = (b: Book) => stage.lampAim.target.set(heldAt.x * 0.8 + b.x * 0.2, heldAt.y - 0.03, heldAt.z * 0.85 + pos[2] * 0.15);

  /* ---------- turning the held volume over ---------- */
  const turn = new Follow(0, 0.95), canvas = stage.renderer.domElement, ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  /** the nearest angle that shows `v`, so it never goes the long way round */
  const nearest = (v: MangaView, from: number) => { const a = SIDE[v], T = Math.PI * 2; return a + Math.round((from - a) / T) * T; };
  offs.push(effect(() => { const v = mangaView.value; if (drag < 0) turn.target = nearest(v, turn.target); }));
  let lastX = 0, lastAt = 0, speed = 0, startX = 0;
  const down = (e: PointerEvent) => {
    dragged = false;
    if (!current || route.peek().station !== 'manga' || !e.isPrimary || e.button || drag >= 0) return;
    const box = canvas.getBoundingClientRect();
    ndc.set(((e.clientX - box.left) / box.width) * 2 - 1, 1 - ((e.clientY - box.top) / box.height) * 2);
    ray.setFromCamera(ndc, stage.camera);
    if (!ray.intersectObject(current.mesh).length) return;
    drag = e.pointerId; lastX = startX = e.clientX; lastAt = e.timeStamp; speed = 0;
    canvas.setPointerCapture(drag);
  };
  const move = (e: PointerEvent) => {
    if (e.pointerId !== drag) return;
    // half a turn for a third of the window's shorter side
    const d = ((lastX - e.clientX) * Math.PI) / (Math.min(innerWidth, innerHeight) * 0.42), dt = Math.max(1, e.timeStamp - lastAt) / 1000;
    lastX = e.clientX; lastAt = e.timeStamp;
    if (Math.abs(e.clientX - startX) > 6) dragged = true;
    speed += (d / dt - speed) * 0.4;
    turn.x += d; turn.target = turn.x; turn.v = 0; dirty = true;
  };
  const up = (e: PointerEvent) => {
    if (e.pointerId !== drag) return;
    drag = -1;
    if (!dragged) { turn.target = nearest(mangaView.peek(), turn.x); return; }
    // settles on the side it was heading for
    const throwTo = e.type === 'pointerup' && e.timeStamp - lastAt < 80 && !reducedMotion.peek() ? THREE.MathUtils.clamp(speed * 0.14, -1.2, 1.2) : 0;
    const at = turn.x + throwTo, far = (v: MangaView) => Math.abs(nearest(v, at) - at);
    const v = (Object.keys(SIDE) as MangaView[]).reduce((a, b) => (far(b) < far(a) ? b : a));
    mangaView.value = v; turn.target = nearest(v, at);
  };
  const touch = (e: TouchEvent) => { if (drag >= 0) e.preventDefault(); };
  canvas.addEventListener('pointerdown', down); canvas.addEventListener('pointermove', move); canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('touchstart', touch, { passive: false }); canvas.addEventListener('touchmove', touch, { passive: false });
  offs.push(() => {
    canvas.removeEventListener('pointerdown', down); canvas.removeEventListener('pointermove', move); canvas.removeEventListener('pointerup', up); canvas.removeEventListener('pointercancel', up);
    canvas.removeEventListener('touchstart', touch); canvas.removeEventListener('touchmove', touch);
  });

  offs.push(effect(() => {
    const id = mangaFocus.value, next = books.find((b) => b.m.id === id) ?? null;
    if (next !== current) {
      const prev = current;
      current = next;
      if (prev) { prev.slot.visible = true; angles.set(prev, turn.x); }
      if (next) { next.slot.visible = false; turn.jump(0); }
      if (prev && high) { clearTimeout(prev.timer); prev.timer = window.setTimeout(() => { prev.mat.map = prev.art.texture; prev.fine?.dispose(); prev.fine = null; }, 1600); }
      if (next && high) {
        clearTimeout(next.timer);
        if (!next.fine) next.timer = window.setTimeout(() => {
          const f = new Art(1024 * sheetRatio(next.m), 1024, next.m.palette[0], (el) => drawJacket(el, next.m, next.index, true), 8);
          next.fine = f;
          void f.ready.then(() => { if (next.fine === f) next.mat.map = f.texture; });
        }, 260);
      }
    }
    const i = next ? books.indexOf(next) : -1;
    books.forEach((b, k) => {
      b.out.target = b === next ? 1 : 0;
      b.lean.target = i >= 0 && k === i + 1 ? Math.min(0.045, (next!.w / b.h) * 0.4) : 0;
    });
    if (route.peek().station === 'manga') {
      if (next) { hold(next); light(next); }
      else stage.lampAim.target.fromArray(STOPS.manga.aim);
    }
    dirty = true;
  }));
  offs.push(effect(() => {
    const over = route.value.station === 'manga' ? mangaHover.value : null;
    for (const b of books) b.peek.target = b.m.id === over && b.m.id !== mangaFocus.value ? 1 : 0;
  }));
  const again = () => { if (current) { hold(current); if (route.peek().station === 'manga') light(current); dirty = true; } };
  offs.push(effect(() => { freeArea.value; headerBottom.value; again(); }));
  addEventListener('resize', again);
  offs.push(() => removeEventListener('resize', again));

  /* ---------- pose ---------- */
  const p = new THREE.Vector3(), a = new THREE.Vector3(), centre = new THREE.Vector3(), qt = new THREE.Quaternion(), qh = new THREE.Quaternion(), q1 = new THREE.Quaternion();
  const heldFor = new Map<Book, { at: THREE.Vector3; q: THREE.Quaternion; away: THREE.Vector3 }>();
  const pose = (b: Book) => {
    const k = b.out.x, g = b.group;
    const home = p.set(b.x, origin.y, origin.z - b.back);
    // drawn straight out over the low nosing; the neighbours grip it a little, so it rises a hair at the head
    // it tips about the foot of the spine, so it stays between its neighbours; it starts to come out a little before it tips
    const calm = 1 - part(k, 0, 0.35), slant = part(b.peek.x, 0.12, 1) * calm;
    home.z += part(b.peek.x, 0, 0.85) * calm * b.d * PULL;
    if (k < 1e-4) {
      heldFor.delete(b);
      g.quaternion.setFromAxisAngle(Z, b.lean.x);
      if (slant > 0) {
        g.quaternion.multiply(q1.setFromAxisAngle(X, TIP * slant));
        home.y += 0.006 * slant;
      }
      // lean about the lower left corner, which stays on the board
      g.position.copy(home); g.position.x += (Math.cos(b.lean.x) - 1) * b.w / 2; g.position.y += Math.sin(b.lean.x) * b.w / 2;
      return;
    }
    if (b === current) { const h = heldFor.get(b); if (h) { h.at.copy(heldAt); h.q.copy(heldQ); h.away.copy(away); } else heldFor.set(b, { at: heldAt.clone(), q: heldQ.clone(), away: away.clone() }); }
    const held = heldFor.get(b);
    if (!held) return;
    // 1. straight out along the board   2. clear of its neighbours, the head tips toward you   3. up, turning the cover to you
    const go = part(k, 0, 0.42), tip = part(k, 0.26, 0.5) * (1 - part(k, 0.55, 0.85)) * 0.22, show = part(k, 0.4, 1);
    qt.setFromAxisAngle(X, tip);
    a.copy(home); a.y += part(k, 0.34, 0.6) * 0.03; a.z = Math.max(home.z, origin.z - b.back + go * (b.d + 0.03));
    // held position is given for the cover's centre
    const angle = b === current ? turn.x : angles.get(b) ?? 0;
    // the front cover is the volume's -X face
    qh.copy(held.q).multiply(q1.setFromAxisAngle(Y, Math.PI / 2 - angle));
    centre.set(0, b.h / 2, -b.d / 2).applyQuaternion(qh);
    // edge on, half its depth would come nearer and run into the header, so it backs away by as much
    p.copy(held.at).addScaledVector(held.away, Math.abs(Math.sin(angle)) * b.d * 0.6).sub(centre);
    g.position.lerpVectors(a, p, show);
    g.quaternion.copy(qt).slerp(qh, show);
  };
  const step = (dt: number) => {
    if (turn.step(dt)) dirty = true;
    for (const b of books) {
      const o = b.out.step(dt), l = b.lean.step(dt), h = b.peek.step(dt);
      if (o || l || h || dirty) pose(b);
    }
    dirty = false;
  };
  for (const b of books) { b.out.jump(); b.lean.jump(); }
  step(0);
  offs.push(stage.onFrame(step));
  return () => { for (const f of offs.reverse()) f(); stage.scene.remove(root); };
};
