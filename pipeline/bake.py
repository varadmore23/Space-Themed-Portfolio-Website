"""Cycles lighting: device choice, lights, lightmap UVs, lightmap bakes, reflection environment.

What is baked, per atlas ('room', 'desk'), into UV1:
  A  lamp only, INDIRECT pass      -> the bounce of the task lamp, never its direct light or its shadows
  B  everything else, DIRECT + INDIRECT (window glow, ceiling strip, tiny practicals)
A + B is denoised and stored as sRGB webp; scene.json holds the scale. dyn_* objects are hidden while baking, so no
moving thing leaves a shadow behind. The live lamp in src/objects/lamp.ts supplies all direct lamp light.
"""
import math, os, time
import bpy, bmesh
import numpy as np
from mathutils import Matrix, Vector
import lib
from lib import v, ASSETS, CACHE

DEVICE = 'CPU'
PLATE_GAIN = 1 / .35           # blackhole-plate.webp stores linear light x 0.35
LAMP_LUX, LAMP_CONE, LAMP_PENUMBRA = lib.live_lamp()    # read from src/objects/lamp.ts, stop 'projects'
LAMP_RGB = (1.0, .5647, .2542)                          # 0xffc68a linear, about 2900 K
FILL_RGB, FILL_RADIANCE = (.90, .945, 1.0), 2.1            # rear fill panel, see lights()
FILL_POS, FILL_AIM = (.2, 2.75, 2.05), (.1, .70, -.15)
STRIP_RGB = (.82, .91, 1.0)                             # about 7500 K
WINDOW_GAIN = 11.0             # art direction: the disc lights the room a little more than the plate alone would
RES = {'room': 1024, 'desk': 2048}


def device():
    """Prefer OptiX, then CUDA, then CPU. Prints and returns what is really used."""
    global DEVICE
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'
    p = bpy.context.preferences.addons['cycles'].preferences
    DEVICE = ''
    for t in ('OPTIX', 'CUDA'):
        if DEVICE or os.environ.get('LP_CPU'):
            break
        try:
            p.compute_device_type = t; p.get_devices()
            gpus = [d for d in p.devices if d.type == t]
            if gpus:
                for d in p.devices: d.use = d.type == t
                sc.cycles.device = 'GPU'; DEVICE = f'{t}: {gpus[0].name}'
        except Exception as e:
            print('no', t, e)
    if not DEVICE:
        sc.cycles.device = 'CPU'; DEVICE = 'CPU'
    print('CYCLES DEVICE:', DEVICE, flush=True)
    return DEVICE


def _arr(im):
    a = np.empty(im.size[0] * im.size[1] * 4, np.float32); im.pixels.foreach_get(a); return a.reshape(im.size[1], im.size[0], 4)


def plate_path():
    for p in (os.path.join(lib.ROOT, 'pipeline', 'blackhole-plate.webp'), os.path.join(ASSETS, 'blackhole-plate.webp')):
        if os.path.exists(p): return p
    return None


def plate_stats():
    """mean linear radiance of the exterior plate, or a plausible constant while there is none"""
    p = plate_path()
    if not p: return np.array([.09, .045, .015])
    from PIL import Image
    a = np.asarray(Image.open(p).convert('RGB').resize((512, 368)), np.float32) / 255
    a = np.where(a <= .04045, a / 12.92, ((a + .055) / 1.055) ** 2.4) * PLATE_GAIN
    return a.reshape(-1, 3).mean(0)


# the exterior plate: perpendicular to eye -> (0.5, 1.6, -1.6), tangent half extents 0.78 x 0.56, 10 m away
EYE, AIM, DIST, TX, TY = Vector((0, 1.2, 1.6)), Vector((.5, 1.6, -1.6)), 10.0, .78, .56


def plate_frame():
    f = (AIM - EYE).normalized(); r = f.cross(Vector((0, 1, 0))).normalized(); u = r.cross(f); return f, r, u


def add_plate():
    """Emissive picture plane outside the window. Visible to camera and reflections, not used as a light source."""
    f, r, u = plate_frame(); c = EYE + f * DIST; a, b = r * TX * DIST, u * TY * DIST
    me = bpy.data.meshes.new('tmp_plate'); me.from_pydata([v(c - a - b), v(c + a - b), v(c + a + b), v(c - a + b)], [], [(0, 1, 2, 3)])
    l = me.uv_layers.new(name='UVMap'); l.data.foreach_set('uv', [0, 0, 1, 0, 1, 1, 0, 1])
    m = bpy.data.materials.new('tmp_plate'); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear()
    o = nt.nodes.new('ShaderNodeOutputMaterial'); e = nt.nodes.new('ShaderNodeEmission'); e.inputs[1].default_value = PLATE_GAIN
    nt.links.new(e.outputs[0], o.inputs[0])
    p = plate_path()
    if p:
        t = nt.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(p, check_existing=True); t.interpolation = 'Cubic'; nt.links.new(t.outputs[0], e.inputs[0])
    else:
        e.inputs[0].default_value = (.03, .014, .005, 1)
    m.cycles.emission_sampling = 'NONE'
    me.materials.append(m); ob = bpy.data.objects.new('tmp_plate', me); bpy.context.scene.collection.objects.link(ob)
    ob.visible_diffuse = False; ob.visible_shadow = False
    return ob


def _light(name, kind, pos, rgb, energy):
    d = bpy.data.lights.new('tmp_' + name, kind); d.color = rgb; d.energy = energy; ob = bpy.data.objects.new('tmp_' + name, d)
    bpy.context.scene.collection.objects.link(ob); ob.location = v(pos); return ob


def _look(ob, frm, to, roll=0):
    ob.rotation_euler = ((v(to) - v(frm)).to_track_quat('-Z', 'Y').to_matrix() @ Matrix.Rotation(roll, 3, 'Z')).to_euler()


def lights(layout):
    """returns {'lamp': [...], 'other': [...], 'lamp_cd': candela}"""
    # window: an area light the size and slant of the disc, 10 m out, carrying the plate's own mean colour and power
    lumw = np.array([.2126, .7152, .0722])
    f, r, u = plate_frame(); c = EYE + f * (DIST - .1); mean = plate_stats(); A = 4 * TX * TY * DIST * DIST
    col = .55 * mean / max(mean.max(), 1e-6) + .45 * np.array([1, .62, .33])   # pulled toward 3800 K
    col = col / (col @ lumw); flux = (mean @ lumw) * A * math.pi * WINDOW_GAIN    # Lambertian emitter: P = L * A * pi
    w = _light('window', 'AREA', c, tuple(col / col.max()), flux * col.max()); w.data.shape = 'ELLIPSE'; w.data.size, w.data.size_y = 11, 3.2
    _look(w, c, EYE + Vector((.1, -.3, -1.6)), math.radians(17)); w.visible_camera = False; w.visible_glossy = False
    print('lamp', LAMP_LUX, 'lux, cone', LAMP_CONE, 'penumbra', LAMP_PENUMBRA); print('window mean radiance', mean.round(4), 'colour', (col / col.max()).round(3))
    # ceiling service strip, very low
    p = (layout['window']['center'][0], 3.16, -.35)
    s = _light('strip', 'AREA', p, STRIP_RGB, 5.0); s.data.shape = 'RECTANGLE'; s.data.size, s.data.size_y = 1.6, .10
    _look(s, p, (p[0], 0, p[2] - .001)); s.visible_camera = False
    # low fill from behind and above the seat: a dim, slightly cold service panel. Seen in reflections, never by the opening camera.
    p = FILL_POS; fl = _light('fill', 'AREA', p, FILL_RGB, FILL_RADIANCE * math.pi * 2.6 * .6); fl.data.shape = 'RECTANGLE'; fl.data.size, fl.data.size_y = 2.6, .6
    _look(fl, p, FILL_AIM); fl.data.spread = math.radians(130)
    # task lamp at rest, aimed like the live one
    b = bpy.data.objects['anchor_lamp_bulb']; pos = Vector(lib.world3(b)); aim = Vector(layout['objects']['finder']['ringCenter']) + Vector((0, -.04, 0))
    d = (aim - pos).length; I = LAMP_LUX * d * d
    l = _light('lamp', 'SPOT', pos, LAMP_RGB, I * 4 * math.pi); l.data.spot_size = 2 * LAMP_CONE; l.data.spot_blend = LAMP_PENUMBRA; l.data.shadow_soft_size = .014
    _look(l, pos, aim)
    return {'lamp': [l], 'other': [w, s, fl], 'lamp_cd': I}


def _bsdf(m):
    return m.node_tree.nodes.get('Principled BSDF') if m.node_tree else None


def emission(on):
    """scale practicals (LEDs, key, strip, bulb) without losing the exported values"""
    for m in bpy.data.materials:
        b = _bsdf(m)
        if b:
            if m.name not in _em: _em[m.name] = b.inputs['Emission Strength'].default_value
            b.inputs['Emission Strength'].default_value = _em[m.name] * on


def matte(on):
    """Bake-time stand-in materials: metals bounce as diffuse of the same reflectance and normal maps are dropped,
    so the DIFFUSE pass returns incoming light for every surface. Restored before export."""
    N = ('Metallic', 'Normal', 'Roughness')
    for m in bpy.data.materials:
        b = _bsdf(m)
        if not b: continue
        nt = m.node_tree
        if on:
            links = [l for n in N for l in b.inputs[n].links]
            _saved[m.name] = ([(l.from_socket, l.to_socket) for l in links], b.inputs['Metallic'].default_value, b.inputs['Specular IOR Level'].default_value)
            for l in links: nt.links.remove(l)
            b.inputs['Metallic'].default_value = 0; b.inputs['Specular IOR Level'].default_value = 0
        elif m.name in _saved:
            st, me, sp = _saved.pop(m.name)
            for a, c in st: nt.links.new(a, c)
            b.inputs['Metallic'].default_value = me; b.inputs['Specular IOR Level'].default_value = sp


_saved, _em = {}, {}


# ---------------------------------------------------------------- lightmap UVs
def lightmap_uvs(atlas):
    """UV1 for all stat_* meshes of an atlas. Fasteners get one planar island each, turned and swept parts reuse
    their exact unrolling, everything else gets a smart projection."""
    obs = [o for o in bpy.data.objects if o.type == 'MESH' and o.name.startswith('stat_') and o.get('atlas') == atlas and o.name != 'stat_glass']
    for ob in obs:
        me = ob.data
        if len(me.uv_layers) < 2: me.uv_layers.new(name='UV1')
        me.uv_layers.active_index = 1; me.uv_layers[0].active_render = True
        bm = bmesh.new(); bm.from_mesh(me); bm.faces.ensure_lookup_table(); uv = bm.loops.layers.uv['UV1']
        uv0 = bm.loops.layers.uv[me.uv_layers[0].name]; roll = bm.faces.layers.int.get('unrolled'); tile = float(ob.data.materials[0].get('tile', .25))
        for f in bm.faces: f.select = True
        seen = set()
        for f0 in bm.faces:
            if f0.index in seen: continue
            comp, st = [], [f0]; seen.add(f0.index)
            while st:
                f = st.pop(); comp.append(f)
                for e in f.edges:
                    for g in e.link_faces:
                        if g.index not in seen: seen.add(g.index); st.append(g)
            cs = np.array([w.co for f in comp for w in f.verts]); ext = np.ptp(cs, axis=0)
            if np.linalg.norm(ext) < .032:
                nn = np.abs(np.array([f.normal * f.calc_area() for f in comp])).sum(0); k = int(np.argmax(nn)); a, b = [i for i in range(3) if i != k]
                for f in comp:
                    f.select = False
                    for l in f.loops: l[uv].uv = (l.vert.co[a] - cs[:, a].min() + f0.index * .05, l.vert.co[b] - cs[:, b].min())
            elif roll and f0[roll]:   # turned and swept parts: unroll, cut into lengths of at most 1.2 m
                for f in comp:
                    f.select = False; q = [l[uv0].uv * tile for l in f.loops]; k = int(max(x for x, _ in q) / 1.2 - 1e-6)
                    if len(f.verts) > 4:      # flat end caps of tubes have no unrolling
                        n = f.normal; i = int(np.argmax(np.abs(n))); a, b = [j for j in range(3) if j != i]; q = [(l.vert.co[a] - 90, l.vert.co[b] - 90 - f.index) for l in f.loops]; k = 0
                    for l, (x, y) in zip(f.loops, q): l[uv].uv = (x, y + k * 20)
        bm.to_mesh(me); bm.free()
    for o in bpy.data.objects: o.select_set(o in obs)
    bpy.context.view_layer.objects.active = obs[0]
    ts = bpy.context.scene.tool_settings; ts.use_uv_select_sync = False
    bpy.ops.object.mode_set(mode='EDIT')
    ts.mesh_select_mode = (False, False, True)
    bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=0, area_weight=.3, correct_aspect=False, scale_to_bounds=False)
    bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT')
    bpy.ops.uv.average_islands_scale()
    bpy.ops.uv.pack_islands(rotate=True, scale=True, margin=1.6 / RES[atlas], margin_method='FRACTION', shape_method='AABB')
    bpy.ops.object.mode_set(mode='OBJECT')
    return obs


# ---------------------------------------------------------------- baking
def bake_pass(obs, atlas, pf, samples):
    sc = bpy.context.scene; n = RES[atlas]; im = bpy.data.images.new('bake', n, n, float_buffer=True, alpha=True); im.colorspace_settings.name = 'Non-Color'
    added = []
    for m in {m for o in obs for m in o.data.materials}:
        nt = m.node_tree; nd = nt.nodes.new('ShaderNodeTexImage'); nd.image = im; u = nt.nodes.new('ShaderNodeUVMap'); u.uv_map = 'UV1'; nt.links.new(u.outputs[0], nd.inputs[0])
        nt.nodes.active = nd; added.append((m, nd, u))
    for o in bpy.data.objects: o.select_set(o in obs)
    bpy.context.view_layer.objects.active = obs[0]
    sc.cycles.samples = samples; t = time.time()
    bpy.ops.object.bake(type='DIFFUSE', pass_filter=pf, use_clear=True, margin=6, margin_type='EXTEND', uv_layer='UV1')
    a = _arr(im)[..., :3].copy(); print(f'  {atlas} {sorted(pf)} {samples} spp {time.time() - t:.0f}s mean {a.mean():.4f} p99 {np.percentile(a, 99):.3f}', flush=True)
    for m, x, u in added: m.node_tree.nodes.remove(x); m.node_tree.nodes.remove(u)
    bpy.data.images.remove(im); return a


def coverage(obs, n):
    """texels covered by UV1 triangles (bottom row first): used to filter only inside islands"""
    from PIL import Image, ImageDraw
    im = Image.new('L', (n, n)); d = ImageDraw.Draw(im)
    for o in obs:
        me = o.data; uv = np.empty(len(me.loops) * 2, np.float32); me.uv_layers['UV1'].data.foreach_get('uv', uv); uv = uv.reshape(-1, 2) * n - .5
        for p in me.polygons: d.polygon([tuple(uv[i]) for i in p.loop_indices], fill=255, outline=255)
    return np.asarray(im) > 0


def denoise(a, mask, passes=2, sigma=1.6, k=2.2):
    """Edge-aware filter confined to covered texels (joint bilateral on log luminance)."""
    r = 3; out = np.where(mask[..., None], a, 0); m = mask.astype(np.float32)
    for _ in range(passes):
        L = np.log(out @ np.array([.3, .6, .1], np.float32) + .004); acc = np.zeros_like(out); ws = np.zeros(m.shape, np.float32)
        for dy in range(-r, r + 1):
            for dx in range(-r, r + 1):
                sh = lambda q: np.roll(np.roll(q, dy, 0), dx, 1)
                w = sh(m) * math.exp(-(dx * dx + dy * dy) / (2 * sigma ** 2)) * np.exp(-((sh(L) - L) * k) ** 2)
                acc += sh(out) * w[..., None]; ws += w
        out = np.where(((ws > 1e-5) & mask)[..., None], acc / np.maximum(ws, 1e-5)[..., None], 0)
    return out


def dilate(a, mask, n=8):
    m = mask.copy(); a = np.where(m[..., None], a, 0)
    for _ in range(n):
        acc = np.zeros_like(a); c = np.zeros(m.shape, np.float32)
        for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0), (1, 1), (-1, -1), (1, -1), (-1, 1)):
            s = np.roll(np.roll(m, dy, 0), dx, 1); acc += np.roll(np.roll(a, dy, 0), dx, 1) * s[..., None]; c += s
        new = (~m) & (c > 0); a[new] = acc[new] / c[new][:, None]; m |= new
    a[~m] = np.median(a[mask], axis=0); return a


def encode(a, path, scale, quality=90, seed=1):
    """linear -> value / scale -> sRGB -> triangular dither -> webp (top row first)"""
    from PIL import Image
    x = np.clip(a / scale, 0, 1); x = np.where(x <= .0031308, x * 12.92, 1.055 * np.maximum(x, 1e-9) ** (1 / 2.4) - .055) * 255
    rng = np.random.default_rng(seed); g = rng.random(x.shape[:2]) - rng.random(x.shape[:2])
    Image.fromarray(np.clip(x + g[..., None] * .5 + .5, 0, 255).astype(np.uint8)[::-1]).save(path, quality=quality, method=6)
    print('  wrote', os.path.basename(path), os.path.getsize(path) // 1024, 'KB  scale', round(scale, 4), flush=True)


def settings(samples):
    c = bpy.context.scene.cycles; c.samples = samples; c.use_adaptive_sampling = True; c.adaptive_threshold = .015
    c.max_bounces = 8; c.diffuse_bounces = 6; c.glossy_bounces = 4; c.transmission_bounces = 6; c.transparent_max_bounces = 12
    c.sample_clamp_indirect = 3; c.caustics_reflective = False; c.caustics_refractive = False; c.use_denoising = False


def set_hidden(objs, h):
    for o in objs: o.hide_render = h


def run(samples=0):
    layout = lib.load_layout(); device(); settings(256); L = lights(layout); plate = add_plate()
    dyn = [o for o in bpy.data.objects if o.type == 'MESH' and not o.name.startswith(('stat_', 'tmp_'))]
    glass = [o for o in bpy.data.objects if o.name == 'stat_glass']
    man = {'device': DEVICE, 'lampCandela': round(L['lamp_cd'], 3), 'lightmaps': {}}
    set_hidden(dyn + glass + [plate], True); matte(True)
    for atlas in ('room', 'desk'):
        t = time.time(); obs = lightmap_uvs(atlas); print(atlas, len(obs), 'objects, uv', f'{time.time() - t:.0f}s', flush=True)
        emission(0); set_hidden(L['other'], True); set_hidden(L['lamp'], False)
        A = bake_pass(obs, atlas, {'INDIRECT'}, samples or 512)
        emission(1); set_hidden(L['other'], False); set_hidden(L['lamp'], True)
        B = bake_pass(obs, atlas, {'DIRECT', 'INDIRECT'}, samples or 384)
        mask = coverage(obs, RES[atlas]); a = dilate(denoise(A, mask) + denoise(B, mask), mask)
        np.savez_compressed(os.path.join(CACHE, f'lm-{atlas}.npz'), A=A.astype(np.float16), B=B.astype(np.float16), mask=mask)
        sc = float(np.percentile(a[mask].max(1), 99.7)); encode(a, os.path.join(ASSETS, f'lm-{atlas}.webp'), sc)
        man['lightmaps'][atlas] = {'file': f'lm-{atlas}.webp', 'scale': round(sc, 5)}
        print(f'  coverage {mask.mean():.2f}', flush=True)
    matte(False); emission(1); set_hidden(dyn + glass + [plate] + L['lamp'], False)
    man['env'] = environment()
    for o in [o for o in bpy.data.objects if o.name.startswith('tmp_')]: bpy.data.objects.remove(o)
    return man


def _fill_panel():
    """Visible stand-in for the rear fill: Cycles area lights cannot be seen by camera rays, so the capture would miss it."""
    p, to = Vector(FILL_POS), Vector(FILL_AIM); f = (to - p).normalized(); r = f.cross(Vector((0, 1, 0))).normalized(); u = r.cross(f)
    a, b = r * 1.3, u * .3; me = bpy.data.meshes.new('tmp_panel'); me.from_pydata([v(p - a - b), v(p + a - b), v(p + a + b), v(p - a + b)], [], [(0, 1, 2, 3)])
    m = bpy.data.materials.new('tmp_panel'); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear(); o = nt.nodes.new('ShaderNodeOutputMaterial'); e = nt.nodes.new('ShaderNodeEmission')
    e.inputs[0].default_value = (*FILL_RGB, 1); e.inputs[1].default_value = FILL_RADIANCE; nt.links.new(e.outputs[0], o.inputs[0]); m.cycles.emission_sampling = 'NONE'
    me.materials.append(m); ob = bpy.data.objects.new('tmp_panel', me); bpy.context.scene.collection.objects.link(ob)
    ob.visible_diffuse = ob.visible_glossy = ob.visible_shadow = False; return ob   # the area light already does the lighting


def environment_only():
    layout = lib.load_layout(); device(); settings(256); lights(layout); add_plate(); return environment()


def environment(samples=256):
    """Equirectangular capture from just above the desk; the lamp itself is hidden, what it lights is not."""
    sc = bpy.context.scene; cam = bpy.data.cameras.new('tmp_env'); ob = bpy.data.objects.new('tmp_env', cam); sc.collection.objects.link(ob); sc.camera = ob
    cam.type = 'PANO'; cam.panorama_type = 'EQUIRECTANGULAR'
    # looks along +x: camera right = three.js +z = Blender -y, camera up = Blender +z, camera back = Blender -x
    ob.matrix_world = Matrix.Translation(v((0, 1.1, 0))) @ Matrix(((0, 0, -1, 0), (-1, 0, 0, 0), (0, 1, 0, 0), (0, 0, 0, 1)))
    hid = [o for o in bpy.data.objects if o.name.startswith(('dyn_lamp', 'stat_lamp'))]; set_hidden(hid, True); _fill_panel()
    settings(samples); a = render(1024, 512); set_hidden(hid, False)
    s = 4.0; encode(a, os.path.join(ASSETS, 'env.webp'), s, 88); return {'file': 'env.webp', 'scale': s}


def render(w, h):
    """denoised (OpenImageDenoise) linear RGB, bottom row first"""
    sc = bpy.context.scene; sc.render.resolution_x, sc.render.resolution_y, sc.render.resolution_percentage = w, h, 100
    sc.cycles.use_denoising = True; sc.cycles.denoiser = 'OPENIMAGEDENOISE'; sc.view_settings.view_transform = 'Standard'
    p = os.path.join(CACHE, 'render.exr'); sc.render.image_settings.file_format = 'OPEN_EXR'; sc.render.image_settings.color_depth = '32'; sc.render.filepath = p
    t = time.time(); bpy.ops.render.render(write_still=True); print(f'  render {w}x{h} {sc.cycles.samples} spp {time.time() - t:.0f}s', flush=True)
    im = bpy.data.images.load(p); im.colorspace_settings.name = 'Non-Color'; a = _arr(im)[..., :3].copy(); bpy.data.images.remove(im); return a
