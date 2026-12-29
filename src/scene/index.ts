/**
 * Loads the cabin: geometry, path-traced lightmaps, path-traced environment, ambient and window light.
 * Lighting model (docs/PIPELINE.md):
 *  - stat_* meshes take ALL window, ceiling and bounced light from lightmaps (UV1). They ignore directional lights
 *    and the environment's diffuse part, so nothing is counted twice.
 *  - everything else is lit by the environment map and one faint directional "window" light.
 *  - the task lamp is a live spotlight owned by src/objects/lamp.ts and lights both groups. It is never baked.
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import layout from '../shared/layout.json';

export const STILL = { wide: '/assets/still-wide.webp', tall: '/assets/still-tall.webp' };
const BASE = '/assets/';

interface Encoded { file: string; /** linear value = decoded texel * scale */ scale: number }
interface Manifest { triangles: number; lightmaps?: Record<string, Encoded>; env?: Encoded }
export interface CabinOptions { renderer: THREE.WebGLRenderer; scene: THREE.Scene; quality: 'high' | 'low' }
export interface Cabin { nodes: Map<string, THREE.Object3D>; env: THREE.Texture | null; dispose(): void }

const soft = <T>(p: Promise<T>): Promise<T | null> => p.catch((e) => { console.warn('Cabin asset missing', e); return null; });

/** Baked surfaces: drop directional lights and environment diffuse, and let the lightmap occlude reflections. */
function bakedShader(mat: THREE.MeshStandardMaterial, scale: number) {
  mat.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader
      .replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin.replaceAll('NUM_DIR_LIGHTS > 0', 'NUM_DIR_LIGHTS > 999'))
      .replace('#include <lights_fragment_maps>', THREE.ShaderChunk.lights_fragment_maps
        .replaceAll('irradiance += getIBLIrradiance( geometryNormal );', '')
        .replaceAll('iblIrradiance += getIBLIrradiance( geometryNormal );', '')
        .replace('radiance += iblRadiance;', `
          float bakedLight = dot( lightMapIrradiance, vec3( 0.2126, 0.7152, 0.0722 ) );
          radiance += iblRadiance * smoothstep( 0.0, ${(0.11 * scale).toFixed(4)}, bakedLight );`));
  };
  mat.customProgramCacheKey = () => 'baked' + scale.toFixed(3);
}

export async function loadCabin({ renderer, scene, quality }: CabinOptions): Promise<Cabin> {
  const manager = new THREE.LoadingManager();
  const tex = new THREE.TextureLoader(manager);
  const manifest: Manifest = (await soft(fetch(BASE + 'scene.json').then((r) => (r.ok ? r.json() : Promise.reject(r.status))))) ?? { triangles: 0 };
  const loader = new GLTFLoader(manager).setMeshoptDecoder(MeshoptDecoder);

  const maps = Object.entries(manifest.lightmaps ?? {});
  const [gltf, envMap, ...lms] = await Promise.all([
    loader.loadAsync(BASE + 'cabin.glb'),
    manifest.env ? soft(tex.loadAsync(BASE + manifest.env.file)) : Promise.resolve(null),
    ...maps.map(([, m]) => soft(tex.loadAsync(BASE + m.file))),
  ]);

  const owned: { dispose(): void }[] = [];
  const light: Record<string, { map: THREE.Texture; scale: number }> = {};
  maps.forEach(([name, m], i) => {
    const t = lms[i];
    if (!t) return;
    t.flipY = false; t.channel = 1; t.colorSpace = THREE.SRGBColorSpace;
    t.generateMipmaps = false; t.minFilter = THREE.LinearFilter;
    light[name] = { map: t, scale: m.scale * Math.PI };
    owned.push(t);
  });

  const root = gltf.scene;
  root.name = 'cabin';
  const nodes = new Map<string, THREE.Object3D>();
  const baked = new Map<string, THREE.MeshStandardMaterial>();
  const aniso = Math.min(quality === 'high' ? 8 : 2, renderer.capabilities.getMaxAnisotropy());
  root.updateMatrixWorld(true);
  root.traverse((o) => {
    if (o.name) nodes.set(o.name, o);
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    let top: THREE.Object3D = mesh;
    while (top.parent && top.parent !== root) top = top.parent;
    const mat = mesh.material as THREE.MeshStandardMaterial;
    for (const k of ['map', 'normalMap', 'roughnessMap'] as const) if (mat[k]) mat[k]!.anisotropy = aniso;
    const glass = mat.transparent;
    if (glass) { mat.depthWrite = false; mesh.renderOrder = 10; }
    mesh.castShadow = !glass;
    mesh.receiveShadow = !glass;
    mat.dithering = true;
    if (!top.name.startsWith('stat_') || glass) return;
    mesh.matrixAutoUpdate = false;
    const atlas = (top.userData.atlas as string) ?? 'desk';
    const lm = light[atlas];
    // the shell is outside the lamp's shadow frustum and never throws a visible shadow
    if (atlas === 'room') mesh.castShadow = false;
    if (!lm || !mesh.geometry.attributes.uv1) return;
    const key = atlas + mat.uuid;
    let m = baked.get(key);
    if (!m) {
      m = mat.clone(); m.lightMap = lm.map; m.lightMapIntensity = lm.scale;
      bakedShader(m, lm.scale); baked.set(key, m); owned.push(m);
    }
    mesh.material = m;
  });
  scene.add(root);

  // the environment was path traced from the seat at desk height; PMREM blurs it per roughness
  let env: THREE.Texture | null = null;
  const pmrem = new THREE.PMREMGenerator(renderer);
  if (envMap && manifest.env) {
    envMap.mapping = THREE.EquirectangularReflectionMapping; envMap.colorSpace = THREE.SRGBColorSpace;
    env = pmrem.fromEquirectangular(envMap).texture;
    scene.environmentIntensity = manifest.env.scale;
    envMap.dispose();
  }
  pmrem.dispose();
  scene.environment = env;

  const lights = new THREE.Group();
  lights.name = 'cabin-lights';
  const c = layout.window.center;
  const window = new THREE.DirectionalLight(new THREE.Color().setRGB(1, 0.62, 0.32), env ? 0.1 : 0.5); // about 3800 K, dynamic objects only
  window.position.set(c[0] + 0.2, c[1] + 0.5, c[2] - 1);
  window.target.position.set(0, layout.deskTopY, 0);
  lights.add(window, window.target);
  // the rear fill panel is already in the environment map; this only gives moving objects some of its direction
  const fill = new THREE.DirectionalLight(new THREE.Color().setRGB(0.9, 0.945, 1), env ? 0.14 : 0.4);
  fill.position.set(0.2, 2.75, 2.05);
  fill.target.position.set(0.1, layout.deskTopY, -0.15);
  lights.add(fill, fill.target);
  if (!env) lights.add(new THREE.HemisphereLight(0xa9bdcb, 0x2a2018, 0.7)); // readable until lighting is baked
  scene.add(lights);

  return {
    nodes, env,
    dispose() {
      scene.remove(root, lights);
      root.traverse((o) => {
        const m = o as THREE.Mesh;
        if (!m.isMesh) return;
        m.geometry.dispose();
        for (const x of [m.material].flat() as THREE.MeshStandardMaterial[]) {
          x.map?.dispose(); x.normalMap?.dispose(); x.roughnessMap?.dispose(); x.dispose();
        }
      });
      for (const d of owned) d.dispose();
      env?.dispose(); window.dispose(); fill.dispose();
      if (scene.environment === env) scene.environment = null;
    },
  };
}
