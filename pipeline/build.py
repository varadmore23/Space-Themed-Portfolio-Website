"""Build everything: python pipeline/build.py [--no-bake] [--env] [--samples N]

1. cabin.build(ctx) and collections.build(ctx) create the scene     3. bake.py makes lightmaps and the environment
2. stat_* meshes are merged by material and given lightmap UVs       4. glTF export, then meshopt + webp via gltf-transform
--no-bake exports geometry only and removes stale lightmaps, because lightmap UVs change with the geometry.
"""
import os, sys
_here = os.path.dirname(os.path.abspath(__file__))
sys.path[:] = [p for p in sys.path if os.path.abspath(p or '.') != _here] + [_here]  # keep the stdlib ahead of pipeline/collections.py
import argparse, importlib.util, json, subprocess, time
import bpy
import numpy as np
import lib, materials, cabin
from mathutils import Matrix


def load_collections():
    """pipeline/collections.py, loaded by path because the name belongs to the standard library."""
    p = os.path.join(lib.ROOT, 'pipeline', 'collections.py')
    if not os.path.exists(p):
        return None
    spec = importlib.util.spec_from_file_location('lp_collections', p); m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)
    return m


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.unit_settings.system = 'METRIC'
    sc.world = bpy.data.worlds.new('w'); sc.world.use_nodes = True
    sc.world.node_tree.nodes['Background'].inputs[1].default_value = 0


def build_scene(strict=False):
    reset()
    ctx = lib.Ctx(lib.load_layout(), materials)
    t = time.time(); cabin.build(ctx); print(f'cabin {time.time() - t:.1f}s')
    col = load_collections()
    if col:
        try:
            t = time.time(); col.build(ctx); print(f'collections {time.time() - t:.1f}s')
        except Exception:
            import traceback; traceback.print_exc(); print('!! collections.build failed; continuing without the rest of it')
            if strict: raise
    return ctx


def atlas_of(ob):
    return ob.get('atlas') or ('room' if ob.name.startswith('stat_room') else 'desk')


def merge_static():
    """Bake transforms into stat_* meshes and join them per atlas and material."""
    bpy.context.view_layer.update()
    groups = {}
    for ob in list(bpy.data.objects):  # anything living under a stat_ empty goes back to world space first
        if ob.parent and ob.parent.name.startswith('stat_') and not ob.name.startswith('stat_'):
            m = ob.matrix_world.copy(); ob.parent = None; ob.matrix_basis = m
    stat = [o for o in bpy.data.objects if o.name.startswith('stat_') and o.type == 'MESH']
    mats = {o: o.matrix_world.copy() for o in stat}
    for ob in stat:
        if ob.data.users > 1: ob.data = ob.data.copy()
        m = mats[ob]; ob.parent = None; ob.matrix_basis = Matrix.Identity(4)
        nor = np.empty(len(ob.data.loops) * 3, np.float32); ob.data.corner_normals.foreach_get('vector', nor)
        ob.data.transform(m)
        n3 = nor.reshape(-1, 3) @ np.array(m.to_3x3().inverted_safe()); n3 /= np.maximum(np.linalg.norm(n3, axis=1, keepdims=True), 1e-9)
        if m.determinant() < 0: ob.data.flip_normals()
        ob.data.normals_split_custom_set(n3)
        for uv in list(ob.data.uv_layers)[1:]: ob.data.uv_layers.remove(uv)
        if ob.data.uv_layers: ob.data.uv_layers[0].name = 'UVMap'
        if ob.get('keep') or len(ob.data.materials) != 1: ob['atlas'] = atlas_of(ob); continue
        groups.setdefault((atlas_of(ob), ob.data.materials[0].name), []).append(ob)
    for (a, m), obs in groups.items():
        j = lib.join(f'stat_{a}_{m}__', obs); j.name = f'stat_{a}_{m}'; j['atlas'] = a
    for ob in list(bpy.data.objects):
        if ob.name.startswith('stat_') and ob.type == 'EMPTY': bpy.data.objects.remove(ob)
    for me in list(bpy.data.meshes):
        if not me.users: bpy.data.meshes.remove(me)


def is_glass(ob):
    ms = [m for m in ob.data.materials if m]
    return any(m.node_tree.nodes['Principled BSDF'].inputs['Alpha'].default_value < 1 for m in ms if m.node_tree.nodes.get('Principled BSDF'))


def export(path):
    keep = [o for o in bpy.data.objects if o.type in ('MESH', 'EMPTY') and not o.name.startswith('tmp_')]
    for o in bpy.data.objects: o.select_set(o in keep)
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_yup=True, export_apply=False,
                              export_extras=True, export_cameras=False, export_lights=False, export_animations=False,
                              export_image_format='AUTO', export_texcoords=True, export_normals=True, export_tangents=False)


OPT = r"""
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions';
import { dedup, prune, weld, reorder, quantize, textureCompress } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer';
import sharp from 'sharp';
await MeshoptEncoder.ready; await MeshoptDecoder.ready;
const [src, dst] = process.argv.slice(-2);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
const doc = await io.read(src);
// UV0 is dead weight on static parts whose material has no textures
for (const n of doc.getRoot().listNodes()) if (n.getName().startsWith('stat_') && n.getMesh()) for (const p of n.getMesh().listPrimitives()) {
  const m = p.getMaterial();
  if (m && !m.getBaseColorTexture() && !m.getNormalTexture() && !m.getMetallicRoughnessTexture()) p.setAttribute('TEXCOORD_0', null);
}
await doc.transform(dedup(), prune({ keepLeaves: true, keepAttributes: true, keepExtras: true }), weld(),
  textureCompress({ encoder: sharp, targetFormat: 'webp', slots: /normal/i, quality: 68 }),
  textureCompress({ encoder: sharp, targetFormat: 'webp', slots: /^(?!.*normal).*$/i, quality: 80 }),
  // round floats to a 15 micron grid (UVs to 1/2048 tile): invisible, and the byte codec packs them far better
  (d) => {
    const seen = new Set();
    for (const m of d.getRoot().listMeshes()) for (const p of m.listPrimitives()) for (const [sem, k] of [['POSITION', 65536], ['TEXCOORD_0', 2048]]) {
      const a = p.getAttribute(sem);
      if (!a || seen.has(a) || !(a.getArray() instanceof Float32Array)) continue;
      seen.add(a); a.setArray(a.getArray().map((x) => Math.round(x * k) / k));
    }
  },
  weld(), reorder({ encoder: MeshoptEncoder, target: 'size' }),
  // positions stay float: quantising them moves node origins, and dyn_ origins are hinges
  quantize({ pattern: /^(NORMAL|TEXCOORD_1)$/, quantizeNormal: 10, quantizeTexcoord: 14 }));
doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
await io.write(dst, doc);
"""


def optimise(src, dst):
    p = os.path.join(lib.ROOT, 'node_modules', '.cache', 'listening-post', 'opt.mjs'); os.makedirs(os.path.dirname(p), exist_ok=True)
    with open(p, 'w', encoding='utf8') as f: f.write(OPT)
    subprocess.run(['node', p, src, dst], check=True, cwd=lib.ROOT)


def report():
    n = sum(lib.tris(o) for o in bpy.data.objects); d = sum(1 for o in bpy.data.objects if o.type == 'MESH')
    print(f'triangles {n}  mesh objects {d}'); return n


if __name__ == '__main__':
    ap = argparse.ArgumentParser(); ap.add_argument('--no-bake', action='store_true'); ap.add_argument('--env', action='store_true'); ap.add_argument('--samples', type=int, default=0); a = ap.parse_args()
    os.makedirs(lib.ASSETS, exist_ok=True); os.makedirs(lib.CACHE, exist_ok=True)
    build_scene()
    if a.env:  # refresh the reflections only; geometry and lightmaps stay as they are
        import bake
        p = os.path.join(lib.ASSETS, 'scene.json'); man = json.load(open(p, encoding='utf8')); man['env'] = bake.environment_only()
        with open(p, 'w', encoding='utf8') as f: json.dump(man, f, indent=1)
        sys.exit()
    merge_static(); n = report()
    man = {'triangles': n}
    if a.no_bake:
        for f in ('lm-room.webp', 'lm-desk.webp'):
            if os.path.exists(os.path.join(lib.ASSETS, f)): os.remove(os.path.join(lib.ASSETS, f))
    else:
        import bake
        man.update(bake.run(a.samples))
    raw = os.path.join(lib.CACHE, 'cabin-raw.glb'); export(raw)
    out = os.path.join(lib.ASSETS, 'cabin.glb'); optimise(raw, out)
    with open(os.path.join(lib.ASSETS, 'scene.json'), 'w', encoding='utf8') as f: json.dump(man, f, indent=1)
    print('raw', os.path.getsize(raw) // 1024, 'KB  final', os.path.getsize(out) // 1024, 'KB')
