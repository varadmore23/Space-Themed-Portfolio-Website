/** Transmission console: an amber key for each contact detail copies it, and an LED matrix keeps the details moving. */
import * as THREE from 'three';
import { effect } from '@preact/signals';
import type { SiteContent, Stage, StageModule } from '../shared/contract';
import { copied, copyText } from '../shared/copy';
import { reducedMotion } from '../shared/store';
import { route } from '../shared/router';
import { Matrix, plain, widthOf } from './pixels';
import { Follow, canvasTexture, eachMesh } from './util';

const PRESS = 0.0034;
const COLS = 96, ROWS = 18;
/** lamps per second: five letters a second, slow enough to read */
const SPEED = 30, FRAME = 1 / 30;
/** row of the second line: the lowest two rows are hidden by the frame when seen from above */
const VALUE = 8;

/** The same facts the Contact page lists, in the same order. Sample links have no real address, so only their name appears. */
export function details(c: SiteContent): { label: string; value: string }[] {
  const me = c.identity, out: { label: string; value: string }[] = [];
  if (me.role) out.push({ label: 'Role', value: me.role });
  if (me.email) out.push({ label: 'Email', value: me.email });
  for (const l of c.links) out.push({ label: l.label, value: l.sample ? 'address not set' : l.url.replace(/^(https?:\/\/)?(www\.)?/, '').replace(/\/$/, '') });
  if (me.location) out.push({ label: 'Based in', value: me.location });
  return out.map((d) => ({ label: plain(d.label), value: plain(d.value) }));
}

function display(stage: Stage, content: SiteContent): (() => void) | void {
  const screen = stage.node('dyn_console_screen');
  if (!screen) return;
  const m = new Matrix(COLS, ROWS), items = details(content), name = plain(content.identity.name);
  const tex = new THREE.DataTexture(m.data as Uint8Array<ArrayBuffer>, COLS, ROWS);
  tex.colorSpace = THREE.NoColorSpace; tex.magFilter = tex.minFilter = THREE.NearestFilter;
  const mat = new THREE.MeshStandardMaterial({ color: 0x0b0907, roughness: 0.42, emissive: 0xff7a14, emissiveIntensity: 2.6, emissiveMap: tex });
  mat.onBeforeCompile = (s) => {
    // each texel is one round lamp; far away the dots melt into their average instead of shimmering
    s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', `
      vec2 lampAt = vEmissiveMapUv * vec2( ${COLS}.0, ${ROWS}.0 ), cell = fract( lampAt ) - 0.5;
      float grain = max( length( fwidth( lampAt ) ), 1e-4 ), r = length( cell );
      float lampDot = 1.0 - smoothstep( 0.37 - grain * 0.5, 0.37 + grain * 0.5, r );
      float lit = texture2D( emissiveMap, vEmissiveMapUv ).r;
      float glow = lit * exp( -r * r * 9.0 ) * 0.22;
      totalEmissiveRadiance *= mix( lampDot * mix( 0.012, 1.0, lit ) + glow, lit * 0.5, smoothstep( 0.45, 1.1, grain ) );`);
  };
  const restore: (() => void)[] = [];
  eachMesh(screen, (o) => { const old = o.material; o.material = mat; o.castShadow = false; restore.push(() => { o.material = old; }); });

  // one long tape: every value with a gap after it, so the label above can follow the value being read
  const GAP = 26;
  let length = 0;
  const tape = items.map((d) => { const at = length; length += widthOf(d.value) + GAP; return { ...d, at }; });
  let t = 0, due = 0, page = 0, wait = 0, notice = 0, seen = copied.peek()?.n ?? 0;
  const meter = (time: number, moving: boolean) => {
    for (let i = 0; i < 6; i++) {
      const v = moving ? 0.5 + 0.5 * Math.sin(time * (1.7 + i * 0.63) + i * 1.9) * Math.sin(time * 0.9 + i) : 0.4 + 0.1 * (i % 3), h = 1 + Math.round(v * 6);
      for (let y = 0; y < h; y++) { m.set(COLS - 13 + i * 2, 6 - y, 190); }
    }
  };
  const draw = () => {
    m.clear();
    const still = reducedMotion.peek();
    if (notice > 0) {
      const c = copied.peek()!;
      m.text(c.ok ? 'Copied' : 'Not copied', 1, 0); m.text(plain(c.label).slice(0, 16), 1, VALUE); tex.needsUpdate = true; return;
    }
    if (!tape.length) { m.text(name, 1, 0); tex.needsUpdate = true; return; }
    let label: string;
    if (still) {
      const d = tape[page % tape.length];
      label = d.label; m.text(d.value.slice(0, 16), 1, VALUE);
    } else {
      const head = (t * SPEED) % length;
      // enters at the right edge, leaves at the left
      for (const d of tape) for (const x of [d.at - head, d.at - head + length]) if (x < COLS) m.text(d.value, Math.round(x), VALUE);
      const reading = (head + COLS * 0.45) % length;
      label = [...tape].reverse().find((d) => d.at <= reading)?.label ?? tape[0].label;
    }
    m.text(label.slice(0, 13), 1, 0, 150);
    meter(t, !still);
    tex.needsUpdate = true;
  };
  draw();
  const stop = stage.onFrame((dt) => {
    due += dt;
    if (notice > 0) { notice -= dt; if (notice <= 0) draw(); return; }
    if (reducedMotion.peek()) { wait += dt; if (wait > 5) { wait = 0; page++; draw(); } return; }
    t += dt;
    if (due < FRAME) return;
    due = 0; draw();
  });
  const off = effect(() => { reducedMotion.value; draw(); });
  // what was copied, by a key or by a button on the page
  const offCopy = effect(() => { const c = copied.value; if (c && c.n !== seen) { seen = c.n; notice = 2.4; draw(); } });
  return () => { stop(); off(); offCopy(); for (const r of restore) r(); tex.dispose(); mat.dispose(); };
}

/* The model has one key and three switches here. They give way to a plate with a key for each thing that can be copied.
   Everything is placed in the frame of the sloped face: x across, y up the slope, z out of it. */
const FACE = { from: [-0.04, -0.066, 0.0002], to: [0.1085, -0.007, 0.03] } as const;
const PLATE = { x: 0.0345, y: -0.0355, w: 0.147, h: 0.058, z: 0.0048, r: 0.005 }, KEY_Y = -0.0325;

/** takes the triangles that lie wholly inside the box out of the fixed parts */
function clearSpace(stage: Stage, face: THREE.Matrix4, skip: Set<THREE.Object3D>) {
  const box = new THREE.Box3(new THREE.Vector3(...FACE.from), new THREE.Vector3(...FACE.to)), near = box.clone().applyMatrix4(face);
  const inv = face.clone().invert(), m = new THREE.Matrix4(), v = new THREE.Vector3(), own = new THREE.Box3();
  stage.scene.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh || skip.has(mesh) || !mesh.geometry.index || (mesh as THREE.InstancedMesh).isInstancedMesh) return;
    if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
    if (!own.copy(mesh.geometry.boundingBox!).applyMatrix4(mesh.matrixWorld).intersectsBox(near)) return;
    const pos = mesh.geometry.attributes.position, index = mesh.geometry.index, inside = new Uint8Array(pos.count);
    m.multiplyMatrices(inv, mesh.matrixWorld);
    let any = false;
    for (let i = 0; i < pos.count; i++) if (box.containsPoint(v.fromBufferAttribute(pos, i).applyMatrix4(m))) { inside[i] = 1; any = true; }
    if (!any) return;
    // squashed to a point instead of removed, so draw ranges stay as they are
    for (let i = 0; i < index.count; i += 3) if (inside[index.getX(i)] && inside[index.getX(i + 1)] && inside[index.getX(i + 2)]) { const a = index.getX(i); index.setX(i + 1, a); index.setX(i + 2, a); }
    index.needsUpdate = true;
  });
}

interface Key { node: THREE.Object3D; mat: THREE.MeshStandardMaterial; down: Follow; rest: THREE.Vector3; text: string; hover: boolean; until: number }

export const consoleKey: StageModule = (stage, content) => {
  const closeDisplay = display(stage, content);
  const model = stage.node('dyn_console_key'), screen = stage.node('dyn_console_screen');
  const things = [
    ...(content.identity.email ? [{ label: 'Email', text: content.identity.email }] : []),
    ...content.links.filter((l) => !l.sample).map((l) => ({ label: l.label, text: l.url })),
  ].slice(0, 4);
  if (!model || !screen || !things.length) return closeDisplay;
  model.updateWorldMatrix(true, false); screen.updateWorldMatrix(true, false);
  // the screen sits at (0, 0.033, 0.0029) in the frame of the face
  const face = screen.matrixWorld.clone().multiply(new THREE.Matrix4().makeTranslation(0, -0.033, -0.0029));
  const own = new Set<THREE.Object3D>(); for (const n of [model, screen]) n.traverse((o) => own.add(o));
  clearSpace(stage, face, own);

  const group = new THREE.Group(); group.name = 'console_keys';
  group.applyMatrix4(face); stage.scene.add(group);
  const trash: { dispose(): void }[] = [], offs: (() => void)[] = [];
  const { w, h, r } = PLATE, s = new THREE.Shape();
  s.moveTo(-w / 2 + r, -h / 2).lineTo(w / 2 - r, -h / 2).quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r).lineTo(w / 2, h / 2 - r).quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2)
    .lineTo(-w / 2 + r, h / 2).quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r).lineTo(-w / 2, -h / 2 + r).quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2);
  const plateGeo = new THREE.ExtrudeGeometry(s, { depth: PLATE.z - 0.0008 - 0.001, bevelEnabled: true, bevelSize: 0.0008, bevelThickness: 0.0008, bevelSegments: 3, curveSegments: 8 });
  const metal = new THREE.MeshStandardMaterial({ color: 0x211e1a, metalness: 0.55, roughness: 0.5 });
  const plate = new THREE.Mesh(plateGeo, metal); plate.position.set(PLATE.x, PLATE.y, 0.001); plate.castShadow = plate.receiveShadow = true; group.add(plate);

  const gap = w / things.length, at = (i: number) => PLATE.x - w / 2 + gap * (i + 0.5), scale = Math.min(1, (gap - 0.009) / 0.0385);
  const K = 9000, ink = canvasTexture(Math.round(w * K), Math.round(h * K), (c, W, H) => {
    c.fillStyle = '#e9e0cc'; c.textAlign = 'center'; c.textBaseline = 'middle';
    const y = (v: number) => H / 2 - (v - PLATE.y) * K;
    c.font = '600 60px "Archivo Variable", sans-serif'; c.fillText('Copy', W / 2, y(-0.0138));
    c.globalAlpha = 0.55; for (const k of [-1, 1]) c.fillRect(W / 2 + k * 90 - (k < 0 ? W * 0.36 : 0), y(-0.0138) - 2, W * 0.36, 3); c.globalAlpha = 1;
    things.forEach((t, i) => { c.font = `600 ${Math.min(62, (gap * K * 1.55) / Math.max(4, t.label.length))}px "Archivo Variable", sans-serif`; c.fillText(t.label, W / 2 + (at(i) - PLATE.x) * K, y(-0.0535)); });
  });
  const inkGeo = new THREE.PlaneGeometry(w, h), inkMat = new THREE.MeshStandardMaterial({ map: ink.texture, transparent: true, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -2 });
  const print = new THREE.Mesh(inkGeo, inkMat); print.position.set(PLATE.x, PLATE.y, PLATE.z + 0.0001); print.receiveShadow = true; group.add(print);
  const ringMat = new THREE.MeshStandardMaterial({ color: 0x0a0908, roughness: 0.6 }), ringGeo = new THREE.BoxGeometry(0.0385 * scale + 0.0032, 0.0237, 0.0012);
  const zone = new THREE.BoxGeometry(Math.min(gap - 0.001, 0.047), 0.042, 0.006), nothing = new THREE.MeshBasicMaterial({ visible: false });
  trash.push(plateGeo, metal, ink, inkGeo, inkMat, ringMat, ringGeo, zone, nothing);

  const turnUp = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2);
  const keys: Key[] = things.map((t, i) => {
    const node = model.clone(true); node.name = `console_key_${i}`;
    node.quaternion.copy(turnUp); node.scale.set(scale, 1, 1); node.position.set(at(i), KEY_Y, 0.0075);
    let mat!: THREE.MeshStandardMaterial;
    eachMesh(node, (m) => { mat = (m.material as THREE.MeshStandardMaterial).clone(); mat.emissive.set('#e39a3b'); m.material = mat; m.castShadow = m.receiveShadow = true; });
    trash.push(mat);
    const well = new THREE.Mesh(ringGeo, ringMat); well.position.set(at(i), KEY_Y, PLATE.z);
    const area = new THREE.Mesh(zone, nothing); area.userData.noPick = true; area.position.set(at(i), KEY_Y - 0.006, 0.011);
    const k: Key = { node, mat, down: new Follow(0, 0.11), rest: node.position.clone(), text: t.text, hover: false, until: 0 };
    const pick = new THREE.Group(); pick.name = `console_copy_${i}`; pick.add(node, area); group.add(well, pick);
    offs.push(stage.pickable({ object: pick, label: `Copy ${t.label}`, at: 'contact', onHover: (on) => { k.hover = on; dirty = true; }, onActivate: () => void copyText(t.text, t.label, t.label === 'Email' ? 'email-address' : undefined) }));
    return k;
  });
  group.updateMatrixWorld(true);
  model.visible = false;

  let now = 0, dirty = true, here = false;
  offs.push(effect(() => { here = route.value.station === 'contact'; dirty = true; }));
  let seen = copied.peek()?.n ?? 0;
  offs.push(effect(() => {
    const c = copied.value; if (!c || c.n === seen) return;
    seen = c.n; const k = keys.find((x) => x.text === c.text);
    if (k) { k.down.target = 1; k.until = now + 0.16; dirty = true; }
  }));
  offs.push(stage.onFrame((dt) => {
    now += dt;
    for (const k of keys) {
      if (k.down.target && now > k.until) { k.down.target = 0; k.down.settle = 0.26; } else if (k.down.target) k.down.settle = 0.09;
      const moved = k.down.step(dt);
      if (!moved && !dirty) continue;
      k.node.position.z = k.rest.z - k.down.x * PRESS;
      k.mat.emissiveIntensity = (here ? 0.22 : 0.1) + (k.hover ? 0.5 : 0) + k.down.x * 1.2;
    }
    dirty = false;
  }));
  return () => { for (const f of offs) f(); closeDisplay?.(); group.removeFromParent(); model.visible = true; for (const t of trash) t.dispose(); };
};
