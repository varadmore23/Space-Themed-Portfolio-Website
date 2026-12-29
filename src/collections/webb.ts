/**
 * The Webb model. It turns slowly on its stand. Opening the playlist folds it to its launch shape and deploys it again in
 * the order the real one used: sunshield pallets, tower, booms, layer tension, secondary mirror, then the two mirror wings.
 * The sunshield is real geometry throughout: every vertex is carried by the pallet, boom or spreader that would hold it.
 */
import * as THREE from 'three';
import { effect } from '@preact/signals';
import type { Stage, StageModule } from '../shared/contract';
import { route } from '../shared/router';
import { reducedMotion, webbFolded } from '../shared/store';
import { sound } from '../shared/sound';
import { telescopeStudio } from './studio';
import { LAYOUT } from '../shared/stations';
import { Follow, eachMesh } from '../objects/util';
import { drawCatalogue } from './playlistArt';
import { Art, part, turnByHand } from './three-util';

const RAD = Math.PI / 180;
/** [node, hinge axis, angle when open, start and end of its share of the movement] */
const LEAVES = [
  ['dyn_pedestal_front', 'x', 96, 0.12, 0.72],
  ['dyn_pedestal_left', 'y', 112, 0.3, 0.95],
  ['dyn_pedestal_right', 'y', -112, 0.34, 1],
] as const;
/** Direction of the whole telescope when the playlist opens, in degrees; the mirror itself leans back 10 more. */
const SHOWN = { pitch: 6, yaw: -12 };
/** seconds to deploy, and to fold away */
const DEPLOY = 6.2, STOW = 1.5;
/** pipeline/collections.py: PALLET_HINGE, LAYER_Y - .0032, and how far each pallet can fold before it meets the optics */
const HINGE = 0.043, FLOOR = 0.0093, FOLD = { fore: 80 * RAD, aft: 66 * RAD };
/** how far the tower holds the optics down for launch */
const TOWER = 0.018;

interface Sheet { geo: THREE.BufferGeometry; pos: Float32Array; nor: Float32Array; k: number; hw: number; hl: number; /** last pose drawn, so a sheet at rest costs nothing */ was: string }

/** Satin silver film: tinted blue because all it reflects is amber.
 *  The five sheets sit 7 mm apart, less than twice the lamp's shadow offset, so sheets that shadow each other flicker
 *  into shreds. Only the top one casts; the gaps are darkened here instead, by how far in from the edge a point lies. */
function separateSheets(stage: Stage, sheets: Sheet[]): () => void {
  const undo: (() => void)[] = [], made = new Map<THREE.Material, THREE.MeshStandardMaterial>();
  const last = 4;
  for (let k = 0; k <= last; k++) eachMesh(stage.node(`dyn_webb_layer_${k}`), (m) => {
    m.castShadow = k === last;
    m.frustumCulled = false;
    const source = m.geometry, p = source.attributes.position, n = source.attributes.normal, old = m.material as THREE.MeshStandardMaterial;
    const g = new THREE.BufferGeometry(), pos = new Float32Array(p.count * 3), nor = new Float32Array(p.count * 3), c = new Float32Array(p.count * 3);
    source.computeBoundingBox();
    const hw = source.boundingBox!.max.x, hl = source.boundingBox!.max.z, tip = 0.11 * hl;
    for (let i = 0; i < p.count; i++) {
      pos.set([p.getX(i), p.getY(i), p.getZ(i)], i * 3); nor.set([n.getX(i), n.getY(i), n.getZ(i)], i * 3);
      const z = Math.abs(p.getZ(i)), w = hw + ((tip - hw) * z) / hl;
      const inside = Math.max(0, Math.min(hl - z, (w - Math.abs(p.getX(i))) * 0.83));
      const open = n.getY(i) > 0.5 ? k === last : n.getY(i) < -0.5 ? k === 0 : true;
      c.fill(open ? 1 : 0.1 + 0.9 * Math.exp(-inside / 0.009), i * 3, i * 3 + 3);
    }
    g.setAttribute('position', new THREE.BufferAttribute(pos.slice(), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(nor.slice(), 3));
    g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    g.setIndex(source.index);
    let mat = made.get(old);
    if (!mat) { mat = old.clone(); mat.vertexColors = true; mat.color.set(k ? 0x7f8da8 : 0x8a8496); mat.metalness = 0.92; mat.roughness = 0.2; made.set(old, mat); }
    m.material = mat; m.geometry = g;
    sheets.push({ geo: g, pos, nor, k, hw, hl, was: '0 0 1 1' });
    undo.push(() => { m.material = old; m.geometry = source; g.dispose(); });
  });
  return () => { for (const f of undo) f(); for (const m of made.values()) m.dispose(); };
}

/** Smooth normals, weighted by area like BufferGeometry.computeVertexNormals, but straight on the arrays: this runs for five sheets on every frame of the unfolding. */
function shadeSheet(p: Float32Array, n: Float32Array, index: ArrayLike<number>) {
  n.fill(0);
  for (let i = 0; i < index.length; i += 3) {
    const a = index[i] * 3, b = index[i + 1] * 3, c = index[i + 2] * 3;
    const ux = p[c] - p[b], uy = p[c + 1] - p[b + 1], uz = p[c + 2] - p[b + 2], vx = p[a] - p[b], vy = p[a + 1] - p[b + 1], vz = p[a + 2] - p[b + 2];
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
    n[a] += x; n[a + 1] += y; n[a + 2] += z; n[b] += x; n[b + 1] += y; n[b + 2] += z; n[c] += x; n[c + 1] += y; n[c + 2] += z;
  }
  for (let i = 0; i < n.length; i += 3) {
    const l = Math.sqrt(n[i] * n[i] + n[i + 1] * n[i + 1] + n[i + 2] * n[i + 2]) || 1;
    n[i] /= l; n[i + 1] /= l; n[i + 2] /= l;
  }
}

/** Lay one sheet out for pallet angles `fore` and `aft` (0 = flat), boom extension `wide` and layer tension `apart`, both 0..1. */
function drape(s: Sheet, fore: number, aft: number, wide: number, apart: number) {
  const pose = `${fore} ${aft} ${wide} ${apart}`;
  if (pose === s.was) return;
  s.was = pose;
  const p = s.geo.attributes.position as THREE.BufferAttribute, out = p.array as Float32Array, n = s.geo.attributes.normal as THREE.BufferAttribute;
  if (!fore && !aft && wide === 1 && apart === 1) { out.set(s.pos); (n.array as Float32Array).set(s.nor); p.needsUpdate = n.needsUpdate = true; return; }
  const cf = Math.cos(fore), sf = Math.sin(fore), ca = Math.cos(aft), sa = Math.sin(aft), tip = 0.11 * s.hl;
  const rest = FLOOR + 0.002 + s.k * 0.0009, limit = 0.0125 + (s.hw - 0.0125) * wide;
  for (let i = 0; i < out.length; i += 3) {
    const x = s.pos[i], y = s.pos[i + 1], z = s.pos[i + 2], az = Math.abs(z);
    // film the booms have not drawn out yet lies in pleats along the pallets
    const w = s.hw + ((tip - s.hw) * az) / s.hl, k = Math.min(1, limit / w), slack = 1 - k;
    const pleat = Math.abs((((Math.abs(x) * 95) % 1) + 1) % 1 - 0.5) * 2;
    let py = rest + (y - rest) * apart + slack * pleat * 0.0062, pz = z;
    if (az > HINGE) {
      const up = py - FLOOR, along = az - HINGE, c = z > 0 ? cf : ca, q = z > 0 ? sf : sa;
      py = FLOOR + along * q + up * c; pz = Math.sign(z) * (HINGE + along * c - up * q);
    }
    out[i] = x * k; out[i + 1] = py; out[i + 2] = pz;
  }
  p.needsUpdate = true;
  shadeSheet(out, n.array as Float32Array, s.geo.index!.array);
  n.needsUpdate = true;
}

/** how strongly each finish takes the studio light */
const SHINE: Record<string, number> = { gold: 1.75, foil_sunside: 0.72, foil_membrane: 0.72, silver_foil: 1.3, aluminium: 1.25, aluminium_dark: 1.1, graphite: 0.8, steel: 1.1, brass: 1.2 };
function lightTelescope(stage: Stage): () => void {
  const studio = telescopeStudio(stage.renderer), undo: (() => void)[] = [], made = new Map<THREE.Material, THREE.MeshStandardMaterial>();
  eachMesh(stage.node('dyn_webb'), (m) => {
    const old = m.material as THREE.MeshStandardMaterial;
    if (Array.isArray(old) || !old.isMeshStandardMaterial) return;
    let mat = made.get(old);
    if (!mat) {
      // cabin parts share some of these finishes, so the telescope gets its own copies
      mat = old.clone(); mat.envMap = studio.map; mat.envMapIntensity = SHINE[old.name] ?? 0.6;
      if (old.name === 'gold') { mat.roughness = 0.07; mat.color.setRGB(1, 0.6, 0.15); }
      made.set(old, mat);
    }
    m.material = mat;
    undo.push(() => { m.material = old; });
  });
  return () => { for (const f of undo) f(); for (const m of made.values()) m.dispose(); studio.dispose(); };
}

export const webb: StageModule = (stage, content) => {
  const sheets: Sheet[] = [];
  const offs: (() => void)[] = [separateSheets(stage, sheets)];
  offs.unshift(lightTelescope(stage)); // undone first, before the sheets give their own materials back
  const spin = stage.node('dyn_webb_spin'), tilt = stage.node('dyn_webb');
  let film = stage.node('dyn_catalog');
  const [px, py, pz] = LAYOUT.objects.webb.pos;

  if (!film) { // model not loaded yet or incomplete: a plain stand-in keeps the page's object in place
    const g = new THREE.PlaneGeometry(0.19, 0.1155), m = new THREE.MeshStandardMaterial({ color: 0x0d0c0a });
    const plane = new THREE.Mesh(g, m);
    plane.position.set(px, py + 0.075, pz + 0.05);
    stage.scene.add(plane); film = plane;
    offs.push(() => { stage.scene.remove(plane); g.dispose(); m.dispose(); });
  }
  const fromModel = !!stage.node('dyn_catalog');

  const sheet = new THREE.MeshStandardMaterial({ color: 0x080706, roughness: 0.95, emissive: 0xffffff, emissiveIntensity: 0 });
  // a blank picture until the real one is drawn: going from none to one would build a new shader while the page opens
  const blank = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1);
  blank.colorSpace = THREE.SRGBColorSpace; blank.needsUpdate = true;
  sheet.emissiveMap = blank;
  offs.push(() => { sheet.dispose(); blank.dispose(); });
  eachMesh(film, (m) => { const old = m.material; m.material = sheet; m.castShadow = false; offs.push(() => { m.material = old; }); });
  let art: Art | null = null;
  const develop = () => {
    if (art) return;
    const w = stage.quality === 'high' ? 1536 : 1024;
    art = new Art(w, Math.round((w * 0.1155) / 0.19), '#0d0c0a', (el) => drawCatalogue(el, content.playlist), 8);
    if (fromModel) art.texture.flipY = false;
    sheet.emissiveMap = art.texture;
  };
  offs.push(() => art?.dispose());

  // light that leaves the film and falls on the open leaf in front of it
  const spill = new THREE.PointLight(0xffd9a0, 0, 0.42, 2);
  spill.position.set(px, py + 0.085, pz + 0.11);
  stage.scene.add(spill);
  offs.push(() => { stage.scene.remove(spill); spill.dispose(); });

  /* ---------- pedestal ---------- */
  const leaves = LEAVES.flatMap(([name, axis, deg, a, b]) => {
    const node = stage.node(name);
    return node ? [{ node, rest: node.quaternion.clone(), axis: new THREE.Vector3(axis === 'x' ? 1 : 0, axis === 'y' ? 1 : 0, 0), angle: deg * RAD, a, b }] : [];
  });
  const open = new Follow(0, 1.25), q = new THREE.Quaternion(), restPitch = tilt?.rotation.x ?? 0;
  const pose = () => {
    const k = open.x;
    if (tilt) tilt.rotation.x = restPitch + (SHOWN.pitch * RAD - restPitch) * k;
    for (const l of leaves) l.node.quaternion.copy(l.rest).multiply(q.setFromAxisAngle(l.axis, l.angle * part(k, l.a, l.b)));
    const lit = part(k, 0.5, 0.95);
    sheet.emissiveIntensity = lit * 1.6;
    spill.intensity = lit * 0.05;
  };

  /* ---------- deployment ---------- */
  const fore = stage.node('dyn_webb_pallet_fore'), aft = stage.node('dyn_webb_pallet_aft'), optics = stage.node('dyn_webb_optics');
  const booms = [stage.node('dyn_webb_boom_left'), stage.node('dyn_webb_boom_right')], tips = [stage.node('dyn_webb_tip_left'), stage.node('dyn_webb_tip_right')];
  const wings = [stage.node('dyn_webb_wing_left'), stage.node('dyn_webb_wing_right')], tripod = stage.node('dyn_webb_tripod');
  const tipX = tips.map((t) => t?.position.x ?? 0), opticsAt = optics?.position.clone();
  /** 0 = folded for launch, 1 = deployed; runs at a constant rate, each part eases inside its own window */
  let stateAt = 1, goal = 1, demo = false;
  const deploy = (t: number) => {
    const up = (a: number, b: number, angle: number) => (1 - part(t, a, b)) * angle;
    const f = up(0, 0.17, FOLD.fore), r = up(0.05, 0.22, FOLD.aft), raised = part(t, 0.2, 0.33), wide = part(t, 0.31, 0.54);
    if (fore) fore.rotation.x = -f;
    if (aft) aft.rotation.x = r;
    if (optics && opticsAt) optics.position.y = opticsAt.y - (1 - raised) * TOWER;
    for (const b of booms) if (b) b.scale.x = 0.06 + 0.94 * wide;
    let apart = 0;
    for (const s of sheets) { const t0 = 0.54 + s.k * 0.022; const k = part(t, t0, t0 + 0.09); apart = Math.max(apart, k); drape(s, f, r, wide, k); }
    tips.forEach((n, i) => { if (n) { n.position.x = Math.sign(tipX[i]) * (0.0125 + (Math.abs(tipX[i]) - 0.0125) * wide); n.scale.y = 0.12 + 0.88 * apart; n.scale.x = 0.2 + 0.8 * apart; } });
    if (tripod) tripod.scale.z = 0.16 + 0.84 * part(t, 0.7, 0.82);
    if (wings[0]) wings[0].rotation.y = -(1 - part(t, 0.8, 0.91)) * 94 * RAD;
    if (wings[1]) wings[1].rotation.y = (1 - part(t, 0.88, 1)) * 94 * RAD;
  };

  /* ---------- turning ---------- */
  let turn = spin?.rotation.y ?? 0, thrown = 0, held = false, face: number | null = null;
  if (spin) offs.push(turnByHand(stage, {
    object: () => (route.peek().station === 'playlist' ? spin : null), pivot: () => spin, axis: new THREE.Vector3(0, 1, 0),
    turn: (r) => { held = true; face = null; turn += r; spin.rotation.y = turn; },
    release: (v) => { held = false; thrown = THREE.MathUtils.clamp(v, -5, 5); },
  }));

  let was = '';
  offs.push(effect(() => {
    const here = route.value.station === 'playlist' && !!content.playlist, folded = webbFolded.value;
    open.target = here ? 1 : 0;
    if (here) {
      develop();
      if (was !== 'here') {
        // face the visitor by the shortest way, then show the whole deployment once
        const aim = SHOWN.yaw * RAD;
        face = aim + Math.round((turn - aim) / (2 * Math.PI)) * 2 * Math.PI;
        if (!reducedMotion.peek() && !folded) { demo = true; if (was === '') stateAt = 0; }
      }
    } else if (was === 'here') { demo = false; webbFolded.value = false; }
    goal = here && folded ? 0 : 1;
    if (folded) demo = false;
    was = here ? 'here' : 'away';
  }));

  /** what is heard follows what moves, from wherever it sets off: 1 opening, -1 folding, 0 still */
  let heard = 0, quiet = () => {};
  const hear = (way: number) => {
    if (route.peek().station !== 'playlist' || demo) way = 0; // folding up to show the unfolding is silent
    if (way === heard) return;
    // a sound that has run to its end fades by itself; one that is cut short is stopped
    if (way || (stateAt !== 0 && stateAt !== 1)) quiet();
    heard = way; if (way) quiet = way > 0 ? sound('unfold', { from: stateAt * DEPLOY }) : sound('fold', { from: (1 - stateAt) * STOW });
  };
  offs.push(() => quiet());

  open.jump(); pose(); deploy(stateAt);
  if (spin && reducedMotion.peek() && face !== null) { turn = face; spin.rotation.y = turn; }
  offs.push(stage.onFrame((dt) => {
    if (open.step(dt)) pose();
    const still = reducedMotion.peek(), to = demo ? 0 : goal;
    hear(still ? 0 : Math.sign(to - stateAt));
    if (stateAt !== to) {
      stateAt = still ? to : to > stateAt ? Math.min(to, stateAt + dt / DEPLOY) : Math.max(to, stateAt - dt / STOW);
      deploy(stateAt);
    }
    if (demo && stateAt === 0) demo = false;
    if (!spin || held) return;
    if (face !== null) {
      turn += (face - turn) * (still ? 1 : 1 - Math.exp(-3.2 * dt));
      if (Math.abs(face - turn) < 0.004 && (stateAt === 1 || goal === 0)) face = null;
    } else if (!still) {
      // it stands still unless you push it, and a push dies away
      if (!thrown) return;
      thrown *= Math.exp(-1.6 * dt);
      if (Math.abs(thrown) < 0.01) thrown = 0;
      turn += thrown * dt;
    } else return;
    spin.rotation.y = turn;
  }));
  return () => { for (const f of offs) f(); };
};
