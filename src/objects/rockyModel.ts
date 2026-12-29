import * as THREE from 'three';

// Cross sections in millimetres: height along the bone, two radii, offset from its axis.
type Ring = [number, number, number, number?];
const TAU = Math.PI * 2;
const stone = 0xb29379, sand = 0xc6ad91, seam = 0x584335, copper = 0x457563;

/** Build all the interlocking plates of a rigid segment in one vertex buffer. */
function sculpt(seed: number) {
  const positions: number[] = [], uv: number[] = [], colors: number[] = [], indices: number[] = [];
  const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  function plate(rings: Ring[], tint: number, yaw = 0, sides = 10, rough = 0.08, cap = false) {
    const first = positions.length / 3, base = new THREE.Color(tint);
    const u = random(), v = random(), stride = sides + 1;
    const width = Math.max(...rings.map(r => r[1])) * TAU;
    const shape = Array.from({ length: sides }, () => random() - 0.5);
    rings.forEach(([y, rx, rz, z = 0], row) => {
      for (let j = 0; j <= sides; j++) {
        const angle = (j % sides) * TAU / sides, chip = shape[j % sides];
        const r = 1 + rough * (chip + Math.sin(23 * angle + row * 4) * 0.6);
        const a = Math.sin(angle) * rx * r, b = z + Math.cos(angle) * rz * r;
        positions.push(a * Math.cos(yaw) + b * Math.sin(yaw), y + chip * rough * rx, b * Math.cos(yaw) - a * Math.sin(yaw));
        const edge = row === 0 || row === rings.length - 1;
        const light = (edge ? 0.54 : 1) * (0.94 + 0.2 * chip);
        colors.push(base.r * light, base.g * light, base.b * light);
        // Project the crown from above so the stone grain doesn't converge at each tip.
        if (cap) uv.push(u + a / 115, v + b / 115);
        else uv.push(u + j / sides * width / 115, v + (y + b * 0.35) / 115);
        if (row && j) {
          const n = first + row * stride + j;
          indices.push(n - stride - 1, n - stride, n, n - stride - 1, n, n - 1);
        }
      }
    });
  }
  function finish() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(indices);
    g.computeVertexNormals();
    // Keep a little of each facet even on the worn edges of the stone.
    const flat = g.toNonIndexed(), normal = flat.getAttribute('normal');
    const p = flat.getAttribute('position'), a = new THREE.Vector3(), b = a.clone(), c = a.clone(), face = a.clone();
    for (let i = 0; i < p.count; i += 3) {
      THREE.Triangle.getNormal(a.fromBufferAttribute(p, i), b.fromBufferAttribute(p, i + 1), c.fromBufferAttribute(p, i + 2), face);
      for (let j = i; j < i + 3; j++) {
        a.fromBufferAttribute(normal, j).lerp(face, 0.33).normalize();
        normal.setXYZ(j, a.x, a.y, a.z);
      }
    }
    g.dispose();
    return flat;
  }
  return { plate, finish };
}

export function shell() {
  const { plate, finish } = sculpt(19);
  plate([[-55,0,0],[-49,20,20],[-25,31,31],[10,39,39],[24,37,37],[34,0,0]], seam, 0, 15);
  for (let i = 0; i < 5; i++) {
    const y = i * TAU / 5;
    // Five buttresses taper into the ventral seal. The cap overlaps each shoulder.
    plate([[-49,0,0,16],[-46,11,5,16],[-28,19,10,24],[-12,22,11,29],
      [9,26,13,32],[20,25,12,31],[25,19,8,29],[26,0,0,29]], i % 2 ? stone : 0xb99a81, y, 9, 0.13);
    // Fine horizontal splits along the growth lines of the breastplate.
    plate([[-30,0,0,30],[-27,12,3,31],[-21,16,5,34],[-16,17,5,35],[-15,0,0,35]], stone, y, 11, 0.1);
    plate([[-16,0,0,35],[-14,17,5,36],[-4,20,6,38],[1,19,5,40],[2,0,0,40]], 0xbfa187, y, 11, 0.1);
    plate([[1,0,0,37],[3,18,6,39],[14,21,7,39],[20,18,5,38],[22,0,0,35]], 0xb6997d, y, 11, 0.1);
    plate([[20,0,0,27],[22,24,13,27],[28,23,14,26],[36,15,12,20],[39,0,0,16]], sand, y, 9, 0.12, true);
    plate([[-29,0,0,28],[-20,5,5,32],[2,8,7,37],[15,5,6,39],[19,0,0,37]], copper, y + TAU / 10, 7);
  }
  plate([[31,0,0],[34,21,21],[39,19,19],[41,10,10],[42,0,0]], 0xc5ab8a, 0, 10, 0.08, true);
  plate([[-56,0,0],[-54,16,16],[-49,20,20],[-46,0,0]], 0x997e63);
  return finish();
}

export function upperArm() {
  const { plate, finish } = sculpt(34);
  plate([[-8,0,0],[0,12,12],[14,11,11],[56,10,10],[68,11,11],[75,0,0]], seam);
  plate([[57,0,0],[59,10,10],[62,12,12],[66,11,11],[68,9,9],[71,0,0]], 0x886c52, 0, 12);
  plate([[0,0,0],[4,11,12],[11,14,14],[22,14,14],[26,0,0]], copper);
  plate([[7,0,0],[9,12,14],[18,16,17],[34,16,16],[53,13,14],[64,10,10],[65,0,0]], stone, 0, 10, 0.12);
  plate([[10,0,0,-11],[16,10,6,-12],[30,13,7,-12],[46,10,6,-11],[60,0,0,-10]], sand);
  return finish();
}

export function forearm() {
  const { plate, finish } = sculpt(52);
  plate([[-4,0,0],[3,10,9],[24,14,12],[52,10,9],[65,7,6],[67,0,0]], seam);
  plate([[0,0,0],[3,12,12],[10,17,16],[22,16,16],[37,14,13],[56,10,10],[62,8,8],[63,0,0]], stone, 0, 9, 0.13);
  plate([[-4,0,0,-8],[2,10,7,-9],[14,14,7,-11],[23,12,5,-12],[26,0,0,-10]], sand);
  plate([[23,0,0,-10],[26,12,5,-12],[34,11,5,-10],[47,0,0,-10]], 0xb79c83);
  for (const side of [-1, 1]) {
    plate([[7,0,0,9],[12,6,4,14],[25,5,4,13],[41,4,4,10],[57,0,0,8]], 0xad8767, side * 1.75, 7, 0.12);
  }
  for (let i = 0; i < 3; i++) {
    plate([[57,0,0,4],[60,5,5,5],[68,4,4,7],[76,3,3,9],[78,0,0,9]], 0xba9d84, i * TAU / 3, 6);
  }
  return finish();
}
