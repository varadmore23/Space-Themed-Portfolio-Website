/** Exact ray test for clicks: is something solid in the way. */
import * as THREE from 'three';

const GLASS = /glass|acrylic|lid|pane|exterior|sky|star|blackhole|black_hole|disc_/i;
interface Cache { root: THREE.Object3D; at: number; meshes: THREE.Mesh[] }
let cache: Cache | null = null;
const hits: THREE.Intersection[] = [];

const matOf = (m: THREE.Mesh) => (Array.isArray(m.material) ? m.material[0] : m.material) as THREE.MeshPhysicalMaterial | undefined;

export function seeThrough(m: THREE.Mesh): boolean {
  if (m.userData.noPick || GLASS.test(m.name)) return true;
  const mat = matOf(m);
  if (!mat || mat.visible === false) return true;
  if (GLASS.test(mat.name)) return true;
  return mat.transparent === true || (mat.transmission ?? 0) > 0 || (mat as unknown as THREE.ShaderMaterial).isShaderMaterial === true;
}
export function shown(o: THREE.Object3D | null): boolean {
  for (; o; o = o.parent) if (!o.visible) return false;
  return true;
}
export function rootOf(o: THREE.Object3D): THREE.Object3D {
  while (o.parent) o = o.parent;
  return o;
}
export function isInside(o: THREE.Object3D | null, root: THREE.Object3D): boolean {
  for (; o; o = o.parent) if (o === root) return true;
  return false;
}
/** solid meshes in the scene, refreshed at most once a second */
function solids(root: THREE.Object3D): THREE.Mesh[] {
  const now = performance.now();
  if (cache && cache.root === root && now - cache.at < 1000) return cache.meshes;
  const meshes: THREE.Mesh[] = [];
  root.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && !seeThrough(m)) meshes.push(m); });
  cache = { root, at: now, meshes };
  return meshes;
}
/** true when a solid surface that `own` does not claim lies between the ray origin and `far` */
export function blocked(root: THREE.Object3D, ray: THREE.Raycaster, far: number, own?: (o: THREE.Object3D, point: THREE.Vector3) => boolean): boolean {
  const keep = ray.far;
  ray.far = far;
  let result = false;
  for (const m of solids(root)) {
    if (!shown(m)) continue;
    hits.length = 0;
    m.raycast(ray, hits);
    for (const h of hits) if (h.distance > ray.near && h.distance < far && !(own && own(m, h.point))) { result = true; break; }
    if (result) break;
  }
  hits.length = 0;
  ray.far = keep;
  return result;
}
