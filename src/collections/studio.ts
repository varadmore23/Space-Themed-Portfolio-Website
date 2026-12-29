/**
 * What the telescope's gold and foil reflect. The cabin's own environment is taken at the desk and is mostly dark wall, which
 * leaves polished metal looking brown. This one is laid out for the telescope: the lamp's shade large in front, the disc's
 * amber light behind, a weak cold fill, a dark desk below. Rendered once while loading, so it costs nothing per frame.
 */
import * as THREE from 'three';

export function telescopeStudio(renderer: THREE.WebGLRenderer): { map: THREE.Texture; dispose(): void } {
  const room = new THREE.Scene(), junk: { dispose(): void }[] = [];
  const shape = (g: THREE.BufferGeometry, color: THREE.Color, at: [number, number, number]) => {
    const m = new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide }), o = new THREE.Mesh(g, m);
    o.position.set(...at).normalize().multiplyScalar(4); o.lookAt(0, 0, 0); room.add(o); junk.push(g, m); return o;
  };
  const glow = (r: number, g: number, b: number, k: number) => new THREE.Color(r * k, g * k, b * k);
  // dark room, a little lighter overhead, brown where the desk is
  const shell = new THREE.SphereGeometry(8, 32, 16), tint = new Float32Array(shell.attributes.position.count * 3);
  for (let i = 0; i < tint.length / 3; i++) {
    const y = shell.attributes.position.getY(i) / 8, up = Math.max(0, y), low = Math.max(0, -y);
    tint.set([0.035 + up * 0.09 + low * 0.2, 0.034 + up * 0.095 + low * 0.13, 0.036 + up * 0.11 + low * 0.075], i * 3);
  }
  shell.setAttribute('color', new THREE.BufferAttribute(tint, 3));
  const wall = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide });
  room.add(new THREE.Mesh(shell, wall)); junk.push(shell, wall);
  // key: a tall soft panel, brighter at its heart, just left of where the mirror sends the visitor's eye
  shape(new THREE.PlaneGeometry(3.4, 3.2), glow(1, 0.84, 0.6, 1.1), [-0.72, 0.62, 0.8]);
  shape(new THREE.PlaneGeometry(1.7, 1.9), glow(1, 0.86, 0.64, 3.6), [-0.86, 0.72, 0.74]).position.multiplyScalar(0.98);
  // the window behind: the disc as a tilted bar and its ring
  const bar = shape(new THREE.PlaneGeometry(6.5, 0.7), glow(1, 0.6, 0.27, 6), [0.1, 0.34, -1]); bar.rotateZ(0.33);
  shape(new THREE.RingGeometry(0.9, 1.35, 48), glow(1, 0.66, 0.34, 5), [0.1, 0.42, -1]);
  shape(new THREE.PlaneGeometry(1.1, 3), glow(0.66, 0.8, 1, 0.9), [1, 0.25, 0.35]);
  // narrow bright strips: what makes polished metal glint instead of glow
  shape(new THREE.PlaneGeometry(0.22, 3.6), glow(1, 0.95, 0.86, 13), [-0.2, 0.55, 1]).rotateZ(0.3);
  shape(new THREE.PlaneGeometry(0.14, 3), glow(0.86, 0.93, 1, 9), [0.62, 0.5, 0.9]).rotateZ(-0.24);
  const gen = new THREE.PMREMGenerator(renderer), target = gen.fromScene(room, 0.012);
  gen.dispose(); for (const j of junk) j.dispose();
  return { map: target.texture, dispose: () => target.dispose() };
}
