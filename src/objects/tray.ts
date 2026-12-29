/**
 * The tray of things to fiddle with: a cradle of planets, a gyroscope and a gravity well with marbles. Everything is built here, moves only when it is played with,
 * and makes a sound only after a press.
 */
import * as THREE from 'three';
import { effect } from '@preact/signals';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { StageModule } from '../shared/contract';
import { TRAY, deskHover, reducedMotion, trayPlay, type TrayId } from '../shared/store';
import { route } from '../shared/router';
import { LAYOUT } from '../shared/stations';
import { sound } from '../shared/sound';
import { canvasTexture } from './util';

const T = Math.PI * 2;
export const NAMES: Record<TrayId, string> = { cradle: 'Planet cradle', gyro: 'Gyroscope', well: 'Gravity well' };
/** where each toy stands on the tray, and the box that is pressed: x, z, width, height, depth */
const SPOT: Record<TrayId, readonly [number, number, number, number, number]> = {
  cradle: [-0.158, -0.004, 0.13, 0.115, 0.075], gyro: [-0.006, -0.012, 0.095, 0.125, 0.085],
  well: [0.15, -0.006, 0.13, 0.066, 0.13],
};
const at = (g: THREE.BufferGeometry, x: number, y: number, z: number) => g.translate(x, y, z);
/** a thin rod from a to b */
function rod(a: THREE.Vector3, b: THREE.Vector3, r: number, sides = 8) {
  const d = b.clone().sub(a), g = new THREE.CylinderGeometry(r, r, d.length(), sides, 1);
  return g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())).translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
}
const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

export const tray: StageModule = (stage) => {
  const offs: (() => void)[] = [], { pos, size, turn } = LAYOUT.objects.tray, fine = stage.quality === 'high' ? 1 : 0.5;
  const base = new THREE.Group(); base.name = 'tray';
  base.position.set(pos[0], pos[1], pos[2]); base.rotation.y = turn;
  const own: { dispose(): void }[] = [];
  const keep = <X extends { dispose(): void }>(x: X) => { own.push(x); return x; };
  const std = (o: THREE.MeshPhysicalMaterialParameters) => keep(new THREE.MeshPhysicalMaterial(o));
  const mesh = (g: THREE.BufferGeometry, m: THREE.Material, parent: THREE.Object3D, casts = true) => { const o = new THREE.Mesh(keep(g), m); o.castShadow = casts; o.receiveShadow = true; parent.add(o); return o; };
  const paint = (w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) => { const t = canvasTexture(w, h, draw); own.push(t); return t.texture; };

  // the polishing cloth lay here; the tray takes its place
  const cloth = stage.scene.getObjectByName('stat_desk_cloth_ochre');
  if (cloth) { cloth.visible = false; offs.push(() => { cloth.visible = true; }); }
  // the mug moves over to the right of it, with a soft shadow of its own; its parts belong to several baked meshes
  const mugAt = v(0.8, pos[1], 0.115), MUG = v(0.435, 0, -0.045);
  stage.scene.traverse((o) => {
    const m = o as THREE.Mesh; if (!m.isMesh || !/^stat_desk/.test(m.name) && !/^stat_desk/.test(m.parent?.name ?? '')) return;
    m.updateWorldMatrix(true, false);
    const p = m.geometry.attributes.position, w = new THREE.Vector3(), inv = m.matrixWorld.clone().invert(); let n = 0;
    for (let i = 0; i < p.count; i++) {
      w.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld);
      if (Math.abs(w.x - 0.82) > 0.075 || Math.abs(w.z - 0.118) > 0.055 || w.y < pos[1] + 0.0004 || w.y > pos[1] + 0.12) continue;
      w.add(MUG).applyMatrix4(inv); p.setXYZ(i, w.x, w.y, w.z); n++;
    }
    if (n) { p.needsUpdate = true; m.geometry.computeBoundingSphere(); m.geometry.computeBoundingBox(); }
  });

  const brass = std({ color: 0xd9a24a, metalness: 1, roughness: 0.24 }), steel = std({ color: 0xc9ccd2, metalness: 1, roughness: 0.2 });
  const navy = std({ color: 0x16244d, roughness: 0.42, clearcoat: 0.5, clearcoatRoughness: 0.3 }), orange = std({ color: 0xe8641f, roughness: 0.45, clearcoat: 0.4 });

  /* ---------- the tray ---------- */
  const [W, , D] = size, LIP = 0.009, FLOOR = 0.004;
  const outline = (w: number, d: number, r: number, p: THREE.Path) => { const x = w / 2, y = d / 2; p.moveTo(-x + r, -y); p.lineTo(x - r, -y); p.absarc(x - r, -y + r, r, -T / 4, 0, false); p.lineTo(x, y - r); p.absarc(x - r, y - r, r, 0, T / 4, false); p.lineTo(-x + r, y); p.absarc(-x + r, y - r, r, T / 4, T / 2, false); p.lineTo(-x, -y + r); p.absarc(-x + r, -y + r, r, T / 2, T * 0.75, false); return p; };
  const lip = outline(W, D, 0.024, new THREE.Shape()) as THREE.Shape; lip.holes.push(outline(W - 0.009, D - 0.009, 0.0195, new THREE.Path()));
  mesh(new THREE.ExtrudeGeometry(lip, { depth: LIP - 0.0016, bevelEnabled: true, bevelSize: 0.0008, bevelThickness: 0.0008, bevelSegments: 2, curveSegments: 10 }).rotateX(-T / 4).translate(0, 0.0008, 0), orange, base);
  const felt = paint(1024, 440, (c) => {
    c.fillStyle = '#20242e'; c.fillRect(0, 0, 1024, 440);
    for (let i = 0; i < 9000; i++) { c.fillStyle = i % 2 ? 'rgba(255,255,255,.035)' : 'rgba(0,0,0,.09)'; c.fillRect((i * 397.13) % 1024, (i * 211.7) % 440, 2, 2); }
    c.strokeStyle = 'rgba(232,176,76,.4)'; c.lineWidth = 2.2; for (const r of [120, 210, 300, 390, 480]) { c.beginPath(); c.ellipse(512, 500, r * 1.5, r, 0, 0, T); c.stroke(); }
    // each toy darkens the mat where it stands
    for (const [x, z, w, , d] of Object.values(SPOT)) { const X = (x / W + 0.5) * 1024, Y = (z / D + 0.5) * 440, r = Math.max(w, d) * 1150; c.save(); c.translate(X, Y); c.scale(1, d / w); const g = c.createRadialGradient(0, 0, 0, 0, 0, r); g.addColorStop(0, 'rgba(0,0,0,.6)'); g.addColorStop(0.6, 'rgba(0,0,0,.42)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(-r, -r, r * 2, r * 2); c.restore(); }
  });
  const floor = new THREE.ShapeGeometry(outline(W - 0.008, D - 0.008, 0.02, new THREE.Shape()) as THREE.Shape, 10);
  { const p = floor.attributes.position, uv = floor.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / W + 0.5, p.getY(i) / D + 0.5); }
  mesh(floor.rotateX(-T / 4).translate(0, FLOOR, 0), std({ map: felt, roughness: 0.95 }), base, false);
  const dark = paint(128, 64, (c) => { c.filter = 'blur(7px)'; c.fillStyle = 'rgba(0,0,0,.85)'; c.beginPath(); c.roundRect(16, 14, 96, 36, 8); c.fill(); });
  const under = mesh(new THREE.PlaneGeometry(W * 1.3, D * 1.6).rotateX(-T / 4).translate(0, 0.0006, 0), keep(new THREE.MeshBasicMaterial({ map: dark, transparent: true, depthWrite: false, toneMapped: false })), base, false);
  under.receiveShadow = false; under.userData.noPick = true;

  const pool = paint(128, 128, (c) => { const f = c.createRadialGradient(64, 64, 20, 64, 64, 62); f.addColorStop(0, 'rgba(0,0,0,.8)'); f.addColorStop(0.45, 'rgba(0,0,0,.5)'); f.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = f; c.fillRect(0, 0, 128, 128); });
  const wet = new THREE.Mesh(keep(new THREE.PlaneGeometry(0.15, 0.15).rotateX(-T / 4)), keep(new THREE.MeshBasicMaterial({ map: pool, transparent: true, depthWrite: false, toneMapped: false })));
  wet.position.copy(mugAt).add(MUG).setY(pos[1] + 0.0006); wet.userData.noPick = true; stage.scene.add(wet); offs.push(() => stage.scene.remove(wet));

  const stand = {} as Record<TrayId, THREE.Group>, press = {} as Record<TrayId, THREE.Mesh>;
  const unseen = keep(new THREE.MeshBasicMaterial({ visible: false }));
  for (const id of TRAY) {
    const [x, z, w, h, d] = SPOT[id], g = new THREE.Group(); g.position.set(x, FLOOR, z); base.add(g); stand[id] = g;
    const p = new THREE.Mesh(keep(new THREE.BoxGeometry(w, h, d).translate(0, h / 2, 0)), unseen); p.userData.noPick = true; g.add(p); press[id] = p;
  }

  /* ---------- the cradle ---------- */
  const BALL = 0.0102, HANG = 0.066, TOP = 0.094, HALF = 0.03;
  {
    const g = stand.cradle, parts: THREE.BufferGeometry[] = [at(new THREE.BoxGeometry(0.128, 0.007, 0.074), 0, 0.0035, 0)];
    mesh(mergeGeometries(parts)!, navy, g); parts.forEach((p) => p.dispose());
    const wire: THREE.BufferGeometry[] = [];
    for (const s of [-1, 1]) {
      const z = s * HALF, x = 0.057; wire.push(rod(v(-x, 0.006, z), v(-x, TOP, z), 0.0017, 12), rod(v(x, 0.006, z), v(x, TOP, z), 0.0017, 12), rod(v(-x, TOP, z), v(x, TOP, z), 0.0017, 12));
      for (const k of [-1, 1]) wire.push(at(new THREE.SphereGeometry(0.0017, 12, 8), k * x, TOP, z));
    }
    mesh(mergeGeometries(wire)!, brass, g); wire.forEach((p) => p.dispose());
  }
  const rnd = (seed: number) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const bands = (list: string[]) => (c: CanvasRenderingContext2D) => { const r = rnd(9); for (let y = 0; y < 128; y++) { const k = (y / 128) * list.length + Math.sin(y * 0.33) * 0.25; c.fillStyle = list[Math.max(0, Math.min(list.length - 1, Math.floor(k)))]; c.fillRect(0, y, 256, 1); } for (let i = 0; i < 90; i++) { c.fillStyle = `rgba(255,255,255,${r() * 0.12})`; c.beginPath(); c.ellipse(r() * 256, r() * 128, 8 + r() * 24, 1 + r() * 1.6, 0, 0, T); c.fill(); } };
  const spots = (ground: string, tones: string[], n: number, big: number) => (c: CanvasRenderingContext2D) => { const r = rnd(23); c.fillStyle = ground; c.fillRect(0, 0, 256, 128); for (let i = 0; i < n; i++) { c.fillStyle = tones[i % tones.length]; const x = r() * 256, y = 14 + r() * 100, s = 2 + r() * big; for (const o of [-256, 0, 256]) { c.beginPath(); c.ellipse(x + o, y, s * 1.5, s, r() * 3, 0, T); c.fill(); } } };
  const planets = [
    spots('#a08f80', ['rgba(60,50,44,.45)', 'rgba(224,210,196,.4)'], 70, 7), bands(['#e8c98e', '#d8a35c', '#f1dcae', '#c98a48', '#e9c58a', '#d39a56']),
    (c: CanvasRenderingContext2D) => { spots('#1f62b8', ['#3f8f4f', '#5aa35a', '#b59a5c'], 26, 17)(c); c.fillStyle = '#f2f6fa'; c.fillRect(0, 0, 256, 10); c.fillRect(0, 118, 256, 10); const r = rnd(5); c.fillStyle = 'rgba(255,255,255,.62)'; for (let i = 0; i < 26; i++) { c.beginPath(); c.ellipse(r() * 256, r() * 128, 10 + r() * 20, 1.6 + r() * 2.2, 0, 0, T); c.fill(); } },
    (c: CanvasRenderingContext2D) => { spots('#c5552c', ['rgba(110,40,20,.45)', 'rgba(240,160,100,.4)'], 40, 13)(c); c.fillStyle = '#f5ece4'; c.fillRect(0, 0, 256, 8); }, bands(['#2f55c8', '#3f6fe0', '#2a49b0', '#4f86ee', '#3059cc']),
  ];
  const hang = planets.map((draw, i) => {
    const g = new THREE.Group(); g.position.set((i - 2) * BALL * 2.004, TOP, 0); stand.cradle.add(g);
    g.name = `cradle_${i}`;
    const ball = mesh(new THREE.SphereGeometry(BALL, 40 * fine, 24 * fine), std({ map: paint(256, 128, draw), roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.08 }), g); ball.name = `cradle_ball_${i}`; ball.position.y = -HANG; ball.rotation.set(0.2, i * 1.3, 0.25);
    const two = [rod(v(0, -HANG + BALL * 0.95, 0), v(0, 0, HALF), 0.00035, 5), rod(v(0, -HANG + BALL * 0.95, 0), v(0, 0, -HALF), 0.00035, 5)]; mesh(mergeGeometries(two)!, steel, g); two.forEach((p) => p.dispose());
    return g;
  });
  /** angle and speed of each ball; to the right is positive */
  const th = new Float64Array(5), om = new Float64Array(5);
  let swinging = false, held = -1, quiet = 0;
  const showCradle = () => hang.forEach((g, i) => { g.rotation.z = th[i]; });
  function swing(dt: number) {
    const n = Math.max(1, Math.ceil(dt * 480)), h = dt / n; let hit = 0, energy = 0;
    for (let s = 0; s < n; s++) {
      for (let i = 0; i < 5; i++) if (i !== held) { om[i] -= (9.81 / HANG) * 0.62 * Math.sin(th[i]) * h; om[i] *= 1 - (0.1 + (Math.abs(om[i]) < 0.5 ? 0.5 : 0)) * h; th[i] += om[i] * h; }
      // equal balls: a knock hands the whole speed on, through as many neighbours as touch
      for (let pass = 0; pass < 5; pass++) { let any = false; for (let i = 0; i < 4; i++) if (th[i] >= th[i + 1] - 1e-4 && om[i] > om[i + 1] + 1e-6 && i !== held && i + 1 !== held) { const a = om[i], b = om[i + 1]; hit = Math.max(hit, a - b); om[i] = b + (a - b) * 0.012; om[i + 1] = a - (a - b) * 0.012; any = true; } if (!any) break; }
    }
    if (held >= 0) { for (let i = held - 1; i >= 0; i--) if (th[i] > th[i + 1]) { th[i] = th[i + 1]; om[i] = 0; } for (let i = held + 1; i < 5; i++) if (th[i] < th[i - 1]) { th[i] = th[i - 1]; om[i] = 0; } }
    for (let i = 0; i < 5; i++) energy = Math.max(energy, Math.abs(om[i]) + Math.abs(th[i]) * 10);
    quiet += dt;
    if (hit > 0.35 && quiet > 0.05 && near()) { quiet = 0; const hard = Math.min(1, hit / 9); sound('clack', { gain: 0.06 + 0.94 * hard * hard, rate: 0.97 + hard * 0.05 }); }
    if (energy < 0.06 && held < 0) { th.fill(0); om.fill(0); swinging = false; }
    showCradle();
  }

  /* ---------- the gyroscope ---------- */
  const rings: THREE.Object3D[] = []; const rotor = new THREE.Group();
  {
    const g = stand.gyro, C = 0.074;
    const foot = new THREE.LatheGeometry([[0, 0], [0.029, 0], [0.029, 0.003], [0.024, 0.006], [0.007, 0.009], [0.004, 0.014], [0.0035, 0.026], [0.0055, 0.0285], [0, 0.0295]].map(([x, y]) => new THREE.Vector2(x, y)), 48 * fine);
    mesh(foot, navy, g);
    let parent: THREE.Object3D = new THREE.Group(); parent.position.y = C; parent.rotation.z = 0.12; g.add(parent);
    [[0.0425, 0.0021, orange], [0.0355, 0.0018, brass], [0.029, 0.0016, steel]].forEach(([r, w, m], i) => {
      const hub = new THREE.Group(); parent.add(hub); rings.push(hub); hub.name = `gyro_ring_${i}`;
      const pins = i ? [rod(v(0, r as number, 0), v(0, (r as number) + 0.0068, 0), 0.0011), rod(v(0, -(r as number), 0), v(0, -(r as number) - 0.0068, 0), 0.0011)] : [rod(v(0, -(r as number) - 0.0035, 0), v(0, -(r as number), 0), 0.0022)];
      const hoop = new THREE.TorusGeometry(r as number, w as number, 12, 72 * fine).toNonIndexed(), all = [hoop, ...pins.map((p) => p.toNonIndexed())];
      mesh(mergeGeometries(all)!, m as THREE.Material, hub); [...all, ...pins].forEach((p) => p.dispose());
      const next = new THREE.Group(); next.rotation.z = T / 4; hub.add(next); parent = next; // each ring hangs across the last
    });
    parent.add(rotor);
    mesh(new THREE.SphereGeometry(0.0125, 32 * fine, 20 * fine), std({ map: paint(256, 128, bands(['#f7a23b', '#fff0cf', '#e8641f', '#ffd28a', '#c23f14', '#ffb75c'])), roughness: 0.3, clearcoat: 1, emissive: 0xff8a30, emissiveIntensity: 0.12 }), rotor);
    const disc = mesh(new THREE.TorusGeometry(0.0205, 0.0026, 10, 64 * fine).scale(1, 1, 0.5).rotateX(T / 4), brass, rotor); disc.userData.round = 'y';
    mesh(rod(v(0, -0.029, 0), v(0, 0.029, 0), 0.0009), steel, rotor);
  }
  let spin = 0, turned = 0.5;
  const showGyro = () => { rings[0].rotation.y = turned; rings[1].rotation.y = 0.9 + turned * 0.72; rings[2].rotation.y = 0.6 + turned * 1.31; rotor.rotation.y = turned * 3.4; };
  showGyro();

  /* ---------- the gravity well ---------- */
  // shallow and wide enough that the hole is seen from the chair
  const R = 0.056, IN = 0.0118, RIM = 0.05, DEEP = 0.0172, M = 0.0042;
  const sink = (r: number) => RIM - DEEP * ((r ** -0.5 - R ** -0.5) / (IN ** -0.5 - R ** -0.5));
  {
    const g = stand.well, bowl: THREE.Vector2[] = [];
    for (let i = 0; i <= 56; i++) { const r = IN + (R - IN) * (i / 56) ** 1.5; bowl.push(new THREE.Vector2(r, sink(r))); }
    // the sheet of space around a black hole, drawn as the bright gas that falls in
    const sheet = paint(1024, 512, (c) => {
      const f = c.createLinearGradient(0, 512, 0, 0); f.addColorStop(0, '#fff6e2'); f.addColorStop(0.05, '#ffcf8a'); f.addColorStop(0.13, '#f08a2c'); f.addColorStop(0.27, '#8f3414'); f.addColorStop(0.48, '#3a2058'); f.addColorStop(0.7, '#1a1c4c'); f.addColorStop(1, '#0c1233'); c.fillStyle = f; c.fillRect(0, 0, 1024, 512);
      c.strokeStyle = 'rgba(190,212,255,.3)'; c.lineWidth = 2.6; for (let i = 0; i < 24; i++) { c.beginPath(); c.moveTo((i / 24) * 1024, 0); c.lineTo((i / 24) * 1024, 512); c.stroke(); }
      c.lineWidth = 3.4; for (let i = 0; i < 7; i++) { c.beginPath(); c.moveTo(0, i * 58 + 6); c.lineTo(1024, i * 58 + 6); c.stroke(); }
    });
    mesh(new THREE.LatheGeometry(bowl, 96 * fine), std({ map: sheet, emissiveMap: sheet, emissive: 0xffffff, emissiveIntensity: 0.42, roughness: 0.42, clearcoat: 0.6, clearcoatRoughness: 0.16, side: THREE.DoubleSide }), g, false);
    mesh(new THREE.CircleGeometry(IN * 1.03, 48).rotateX(-T / 4).translate(0, sink(IN) + 0.0002, 0), keep(new THREE.MeshBasicMaterial({ color: 0 })), g, false);
    // a turned foot in one smooth curve
    const foot = new THREE.CatmullRomCurve3([[0.0335, 0.0008], [0.034, 0.004], [0.0305, 0.0085], [0.0275, 0.016], [0.0315, 0.0275], [0.044, 0.0385], [R - 0.0002, RIM - 0.0025]].map(([x, y]) => v(x, y, 0))).getPoints(40).map((q) => new THREE.Vector2(q.x, q.y));
    mesh(new THREE.LatheGeometry(foot, 96 * fine), std({ color: 0x16244d, roughness: 0.42, clearcoat: 0.5, shadowSide: THREE.BackSide }), g);
    mesh(new THREE.TorusGeometry(R + 0.0008, 0.0024, 12, 96 * fine).rotateX(T / 4).translate(0, RIM, 0), brass, g);
  }
  const steep = (r: number) => (DEEP * 0.5 * r ** -1.5) / (IN ** -0.5 - R ** -0.5);
  /** seconds from the rim to the hole; the recording is cut to the same length */
  const FALL = 3.86, START = R - 0.003;
  interface Marble { o: THREE.Mesh; rest: THREE.Vector3; r: number; a: number; /** 0 lying, 1 rolling round, 2 dropping through the hole, 3 coming back */ state: 0 | 1 | 2 | 3; k: number }
  const marbles: Marble[] = [0x4fd3c4, 0xf4d35e, 0xe94f64].map((color, i) => {
    const o = mesh(new THREE.SphereGeometry(M, 24, 16), std({ color, roughness: 0.08, clearcoat: 1, emissive: color, emissiveIntensity: 0.16 }), stand.well);
    o.name = `marble_${i}`;
    const rest = v(-0.03 + i * 0.011, M, 0.066 + i * 0.001); o.position.copy(rest);
    return { o, rest, r: 0, a: 0, state: 0, k: 0 };
  });
  function launch() {
    const m = marbles.find((x) => !x.state); if (!m) return;
    if (reducedMotion.peek()) { sound('marbleSet'); return; }
    hush(); hush = sound('marble'); last = m; m.state = 1; m.k = 0; m.a = 2.2; rolling = true;
  }
  let rolling = false, last: Marble | null = null, hush = () => {};
  function roll(dt: number) {
    rolling = false;
    for (const m of marbles) {
      if (!m.state) continue;
      rolling = true;
      if (m.state === 1) {
        // r is where it touches the sheet: it drifts in steadily, and circles as fast as the slope there can hold it
        for (let left = dt; left > 0 && m.k < 1; left -= 0.002) {
          const h = Math.min(0.002, left); m.k = Math.min(1, m.k + h / FALL); m.r = START - (START - IN) * (0.72 * m.k + 0.28 * m.k * m.k);
          const w = Math.sqrt((9.81 * steep(m.r)) / m.r); m.a -= (w / (1 + w / 42)) * h;
        }
        const s = steep(m.r), n = M / Math.hypot(1, s); m.o.position.set(Math.cos(m.a) * (m.r - s * n), sink(m.r) + n, Math.sin(m.a) * (m.r - s * n));
        if (m.k === 1) { m.state = 2; m.k = 0; if (last === m) { hush(); if (near()) sound('marbleDrop'); } }
      } else if (m.state === 2) {
        m.k += dt / 0.09; m.o.position.multiplyScalar(0.8); m.o.position.y = sink(IN) - m.k * M * 2.2;
        if (m.k >= 1) { m.state = 3; m.k = 0; m.o.visible = false; }
      } else {
        // a moment under the bowl, then out at the front and back to its place
        m.k = Math.min(1, m.k + dt / 0.8); const k = 1 - (1 - Math.max(0, (m.k - 0.12) / 0.88)) ** 2.4;
        m.o.visible = m.k > 0.12; m.o.position.set(m.rest.x * k, M, 0.032 + (m.rest.z - 0.032) * k);
        if (m.k === 1) { m.state = 0; if (near()) sound('marbleSet'); }
      }
    }
  }

  /* ---------- playing ---------- */
  const near = () => route.peek().station === 'tray' && !document.hidden;
  let whirr = () => {};
  const play: Record<TrayId, () => void> = {
    cradle: () => { if (reducedMotion.peek()) { sound('clack', { gain: 0.6 }); return; } th.fill(0); om.fill(0); th[0] = -0.85; swinging = true; quiet = 0; },
    gyro: () => { whirr(); whirr = sound('gyro'); if (reducedMotion.peek()) { turned += 0.6; showGyro(); return; } spin = Math.min(16, spin + 7); },
    well: launch,
  };
  for (const id of TRAY) {
    offs.push(stage.pickable({ object: press[id], label: 'Side tray', href: '/tray' }));
    offs.push(stage.pickable({ object: press[id], label: NAMES[id], at: 'tray', onActivate: play[id], onHover: (on) => { if (on) deskHover.value = id; else if (deskHover.peek() === id) deskHover.value = null; } }));
  }
  let seen = trayPlay.peek()?.n ?? 0;
  offs.push(effect(() => { const p = trayPlay.value; if (p && p.n !== seen) { seen = p.n; play[p.id](); } }));
  // leaving takes the sounds with it
  offs.push(effect(() => { if (route.value.station !== 'tray') { hush(); whirr(); deskHover.value = null; } }));

  // pull a ball of the cradle, or flick the gyroscope
  const canvas = stage.renderer.domElement, ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), local = new THREE.Vector3(), plane = new THREE.Plane(), hitAt = new THREE.Vector3(), axis = new THREE.Vector3();
  let drag: { id: number; toy: 'cradle' | 'gyro'; x: number; x0: number; t: number; moved: boolean; from: number } | null = null;
  const cast = (e: PointerEvent) => { const b = canvas.getBoundingClientRect(); ndc.set(((e.clientX - b.left) / b.width) * 2 - 1, 1 - ((e.clientY - b.top) / b.height) * 2); ray.setFromCamera(ndc, stage.camera); };
  const onCradle = () => { axis.set(0, 0, 1).applyQuaternion(stand.cradle.getWorldQuaternion(new THREE.Quaternion())); plane.setFromNormalAndCoplanarPoint(axis, stand.cradle.getWorldPosition(hitAt)); return ray.ray.intersectPlane(plane, local) ? stand.cradle.worldToLocal(local) : null; };
  const down = (e: PointerEvent) => {
    if (!e.isPrimary || e.button || drag || !near() || reducedMotion.peek()) return;
    cast(e); const hit = ray.intersectObjects(TRAY.map((t) => press[t]), false)[0]; if (!hit) return;
    const toy = hit.object === press.cradle ? 'cradle' : hit.object === press.gyro ? 'gyro' : null; if (!toy) return;
    let from = 0; if (toy === 'cradle') { const p = onCradle(); if (!p) return; from = Math.min(4, Math.max(0, Math.round(p.x / (BALL * 2) + 2))); }
    drag = { id: e.pointerId, toy, x: e.clientX, x0: e.clientX, t: e.timeStamp, moved: false, from }; canvas.setPointerCapture(e.pointerId);
  };
  const move = (e: PointerEvent) => {
    if (!drag || e.pointerId !== drag.id) return;
    if (!drag.moved && Math.abs(e.clientX - drag.x0) < 6) return;
    drag.moved = true;
    if (drag.toy === 'gyro') { const d = (e.clientX - drag.x) * 0.018, dt = Math.max(4, e.timeStamp - drag.t) / 1000; spin = THREE.MathUtils.clamp(spin + (d / dt - spin) * 0.35, -22, 22); drag.x = e.clientX; drag.t = e.timeStamp; return; }
    cast(e); const p = onCradle(); if (!p) return;
    held = drag.from; swinging = true; th[held] = THREE.MathUtils.clamp(Math.atan2(p.x - (held - 2) * BALL * 2, Math.max(0.012, TOP - p.y)), -1.05, 1.05); om[held] = 0;
  };
  const up = (e: PointerEvent) => { if (drag?.id !== e.pointerId) return; if (drag.toy === 'gyro' && drag.moved && Math.abs(spin) > 3) { whirr(); whirr = sound('gyro'); } drag = null; held = -1; };
  const touch = (e: TouchEvent) => { if (drag) e.preventDefault(); };
  canvas.addEventListener('pointerdown', down); canvas.addEventListener('pointermove', move); canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up); canvas.addEventListener('touchmove', touch, { passive: false });
  offs.push(() => { canvas.removeEventListener('pointerdown', down); canvas.removeEventListener('pointermove', move); canvas.removeEventListener('pointerup', up); canvas.removeEventListener('pointercancel', up); canvas.removeEventListener('touchmove', touch); });

  const top = new THREE.Vector3();
  offs.push(stage.onFrame((dt) => {
    const step = Math.min(dt, 0.05);
    if (swinging) swing(step);
    if (spin) {
      turned += spin * step; spin *= Math.exp(-0.42 * step); showGyro();
      if (Math.abs(spin) < 0.12) spin = 0;
    }
    if (rolling) roll(step);
    // names stay beside their things
    if (route.peek().station === 'tray') for (const id of TRAY) {
      const el = document.getElementById(`desk-${id}`); if (!el) continue;
      top.set(0, SPOT[id][3] + 0.006, 0).applyMatrix4(stand[id].matrixWorld).project(stage.camera);
      el.style.transform = `translate(${((top.x * 0.5 + 0.5) * canvas.clientWidth).toFixed(1)}px, ${((0.5 - top.y * 0.5) * canvas.clientHeight).toFixed(1)}px) translate(-50%, -100%)`;
    }
  }));

  stage.scene.add(base); base.updateMatrixWorld(true);
  offs.push(() => { stage.scene.remove(base); own.forEach((x) => x.dispose()); });
  return () => { for (const f of offs) f(); };
};
