"""Original pictures for the four sample projects.

Path traced with Cycles: undertow, undertow-weave, strata, night-line, halfstep, halfstep-keys.
Drawn as pages and photographed with Playwright: strata-editor, night-line-sheet (also the texture of the folded timetable).

Usage, from the project folder, with a Python that can `import bpy` (5.x):
    python -P pipeline/project_art.py                 everything, final quality
    python -P pipeline/project_art.py strata halfstep only these scenes
    python -P pipeline/project_art.py --preview ...   small and noisy, written to the work folder only
    python -P pipeline/project_art.py --cpu ...       do not use the GPU
(-P keeps this folder off the import path: pipeline/collections.py would hide the standard module of that name.)
Output: public/content/projects/*.webp, each below 180 KB.
"""
import argparse, json, math, os, subprocess, sys, tempfile
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'public' / 'content' / 'projects'
WORK = Path(os.environ.get('ART_WORK', Path(tempfile.gettempdir()) / 'listening-post-art'))
FONT = ROOT / 'node_modules/@fontsource-variable/archivo/files/archivo-latin-standard-normal.woff2'
LIMIT = 178_000

import bpy  # noqa: E402
from mathutils import Vector  # noqa: E402

A = None  # parsed arguments


# ---------------------------------------------------------------- helpers
def reset(w=1600, h=1000, samples=256, exposure=0.0, look='AgX - Medium High Contrast'):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.engine = 'CYCLES'
    c = s.cycles
    if not A.cpu:
        prefs = bpy.context.preferences.addons['cycles'].preferences
        for kind in ('OPTIX', 'CUDA', 'HIP', 'ONEAPI', 'METAL'):
            try:
                prefs.compute_device_type = kind
                prefs.get_devices()
            except TypeError:
                continue
            gpus = [d for d in prefs.devices if d.type == kind]
            if gpus:
                for d in prefs.devices:
                    d.use = d.type == kind
                c.device = 'GPU'
                break
    c.samples = 48 if A.preview else samples
    c.use_adaptive_sampling = True
    c.adaptive_threshold = 0.02
    c.use_denoising = True
    c.max_bounces, c.transmission_bounces, c.transparent_max_bounces = 10, 10, 16
    c.sample_clamp_indirect = 6
    k = 0.45 if A.preview else 1
    s.render.resolution_x, s.render.resolution_y = int(w * k), int(h * k)
    s.view_settings.view_transform = 'AgX'
    s.view_settings.look = look
    s.view_settings.exposure = exposure
    s.world = bpy.data.worlds.new('w')
    return s


def world(color, strength):
    n = bpy.context.scene.world
    n.use_nodes = True
    bg = n.node_tree.nodes['Background']
    bg.inputs[0].default_value = (*color, 1)
    bg.inputs[1].default_value = strength


def camera(at, look, lens=50, fstop=None, focus=None):
    cam = bpy.data.cameras.new('cam')
    cam.lens = lens
    ob = bpy.data.objects.new('cam', cam)
    bpy.context.collection.objects.link(ob)
    ob.location = at
    ob.rotation_euler = (Vector(look) - Vector(at)).to_track_quat('-Z', 'Y').to_euler()
    if fstop:
        cam.dof.use_dof = True
        cam.dof.aperture_fstop = fstop
        cam.dof.focus_distance = (Vector(focus or look) - Vector(at)).length
    bpy.context.scene.camera = ob
    return ob


def area(at, look, size, power, color=(1, 1, 1), size_y=None, spread=180):
    d = bpy.data.lights.new('area', 'AREA')
    d.energy, d.color, d.size = power, color, size
    if size_y:
        d.shape, d.size_y = 'RECTANGLE', size_y
    d.spread = math.radians(spread)
    ob = bpy.data.objects.new('area', d)
    bpy.context.collection.objects.link(ob)
    ob.location = at
    ob.rotation_euler = (Vector(look) - Vector(at)).to_track_quat('-Z', 'Y').to_euler()
    return ob


def material(name, color, rough=0.5, metal=0.0, **extra):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*color, 1)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    for k, v in extra.items():
        b.inputs[k.replace('_', ' ')].default_value = v
    return m


def noise_bump(m, scale, strength, distance=0.001, detail=6, stretch=None):
    t = m.node_tree
    b = t.nodes['Principled BSDF']
    co, n, bump = t.nodes.new('ShaderNodeTexCoord'), t.nodes.new('ShaderNodeTexNoise'), t.nodes.new('ShaderNodeBump')
    n.inputs['Scale'].default_value, n.inputs['Detail'].default_value = scale, detail
    bump.inputs['Strength'].default_value, bump.inputs['Distance'].default_value = strength, distance
    src = co.outputs['Object']
    if stretch:
        mp = t.nodes.new('ShaderNodeMapping')
        mp.inputs['Scale'].default_value = stretch
        t.links.new(src, mp.inputs[0])
        src = mp.outputs[0]
    t.links.new(src, n.inputs['Vector'])
    t.links.new(n.outputs[0], bump.inputs['Height'])
    t.links.new(bump.outputs[0], b.inputs['Normal'])
    return n


def grid_mesh(name, P, mat=None, uv=None, smooth=True):
    """P: array [rows, cols, 3]"""
    r, c, _ = P.shape
    i = np.arange(r * c).reshape(r, c)
    q = np.stack([i[:-1, :-1], i[:-1, 1:], i[1:, 1:], i[1:, :-1]], -1).reshape(-1, 4)
    me = bpy.data.meshes.new(name)
    me.vertices.add(r * c)
    me.vertices.foreach_set('co', P.reshape(-1).astype(np.float32))
    me.loops.add(q.size)
    me.loops.foreach_set('vertex_index', q.reshape(-1).astype(np.int32))
    me.polygons.add(len(q))
    me.polygons.foreach_set('loop_start', np.arange(0, q.size, 4, dtype=np.int32))
    if uv is not None:
        layer = me.uv_layers.new()
        layer.data.foreach_set('uv', uv.reshape(-1, 2)[q.reshape(-1)].reshape(-1).astype(np.float32))
    me.update(calc_edges=True)
    if smooth:
        me.polygons.foreach_set('use_smooth', np.ones(len(q), dtype=bool))
    ob = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(ob)
    if mat:
        me.materials.append(mat)
    return ob


def value_noise(x, y, seed=0):
    """Smooth 2D noise in -1..1 for arrays."""
    rnd = np.random.default_rng(seed).uniform(-1, 1, (256, 256))
    xi, yi = np.floor(x).astype(int), np.floor(y).astype(int)
    fx, fy = x - xi, y - yi
    fx, fy = fx * fx * fx * (fx * (fx * 6 - 15) + 10), fy * fy * fy * (fy * (fy * 6 - 15) + 10)
    g = lambda a, b: rnd[a % 256, b % 256]
    return (g(xi, yi) * (1 - fx) + g(xi + 1, yi) * fx) * (1 - fy) + (g(xi, yi + 1) * (1 - fx) + g(xi + 1, yi + 1) * fx) * fy


def fbm(x, y, octaves=5, seed=0, gain=0.5):
    out, amp, total = 0, 1.0, 0
    for o in range(octaves):
        out = out + amp * value_noise(x * 2 ** o + 13.7 * o, y * 2 ** o - 7.1 * o, seed + o)
        total += amp
        amp *= gain
    return out / total


def render(name):
    WORK.mkdir(parents=True, exist_ok=True)
    png = WORK / f'{name}{"-preview" if A.preview else ""}.png'
    s = bpy.context.scene
    s.render.image_settings.file_format = 'PNG'
    s.render.filepath = str(png)
    bpy.ops.render.render(write_still=True)
    print('rendered', png, flush=True)
    if not A.preview:
        publish(png, name)


def publish(png, name, width=1600):
    from PIL import Image
    im = Image.open(png).convert('RGB')
    if im.width != width:
        im = im.resize((width, round(im.height * width / im.width)), Image.LANCZOS)
    OUT.mkdir(parents=True, exist_ok=True)
    dst = OUT / f'{name}.webp'
    for q in range(88, 40, -4):
        im.save(dst, 'WEBP', quality=q, method=6)
        if dst.stat().st_size <= LIMIT:
            break
    print('saved', dst, im.size, dst.stat().st_size, 'quality', q, flush=True)


def photograph(html, name, w, h, scale=1.0):
    """Renders a page of our own HTML with the project's Playwright. No network is used."""
    WORK.mkdir(parents=True, exist_ok=True)
    src, png = WORK / f'{name}.html', WORK / f'{name}.png'
    face = f"@font-face{{font-family:A;src:url('{FONT.as_uri()}') format('woff2');font-weight:100 900;font-stretch:62% 125%}}"
    src.write_text(html.replace('/*FONT*/', face), encoding='utf8')
    js = f"""
    const {{ chromium }} = require('@playwright/test');
    (async () => {{ const b = await chromium.launch(); const p = await b.newPage({{ viewport: {{ width: {w}, height: {h} }}, deviceScaleFactor: {scale} }});
    await p.goto({json.dumps(src.as_uri())}); await p.evaluate(() => document.fonts.ready); await p.screenshot({{ path: {json.dumps(str(png))} }}); await b.close(); }})();"""
    subprocess.run(['node', '-e', js], check=True, cwd=ROOT)
    return png


# ---------------------------------------------------------------- Undertow: red cloth over dark sand
def streaming_cloth(cols, rows):
    """A long cloth in the wind, built so that it never stretches.

    Every cross section is a curve of fixed length: its direction swings from side to side, and summing the
    direction gives real folds that lean over and hide behind one another, which a displaced sheet cannot do.
    """
    L, W = 4.9, 2.15
    u, v = np.linspace(0, 1, cols), np.linspace(0, 1, rows)
    U, S = np.meshgrid(u, v, indexing='xy')
    # pleats start tight at the held end and loosen, bend and merge downwind
    drift = 1.15 * fbm(U * 2.6 + 3, S * 1.6, 3, 101) + 0.32 * fbm(U * 7, S * 4 + 9, 3, 131)
    phase = 2 * math.pi * (6.4 * S + drift + 0.5 * U)
    swing = 0.42 + 1.35 * np.clip(0.5 + 1.1 * fbm(U * 2.2 + 11, S * 2.4, 3, 151), 0, 1)
    swing = swing * (0.62 + 0.38 * np.cos(np.clip(U * 1.25, 0, 1) * math.pi) ** 2) + 0.35 * np.exp(-U * 5)
    theta = swing * np.sin(phase) + 0.32 * np.sin(phase * 2.3 + 5 * U) * fbm(U * 5, S * 5, 2, 171) + 0.10 * fbm(U * 26, S * 22, 3, 181)
    ds = W / (rows - 1)
    across, out = np.cumsum(np.cos(theta), 0) * ds, np.cumsum(np.sin(theta), 0) * ds
    across -= across.mean(0)
    out -= out.mean(0)
    # the whole length rises and falls more the further it is from the held end
    a = -0.02 + (0.14 + 0.30 * u) * np.sin(2 * math.pi * (1.30 * u + 0.36))
    b = 0.20 * np.sin(2 * math.pi * (0.8 * u + 0.1))
    dl = L / (cols - 1)
    cx, cz = np.cumsum(np.cos(a) * np.cos(b)) * dl - 2.55, np.cumsum(np.sin(a)) * dl
    cy = np.cumsum(np.cos(a) * np.sin(b)) * dl
    T = np.stack([np.cos(a) * np.cos(b), np.cos(a) * np.sin(b), np.sin(a)], -1)
    roll = math.radians(52) + math.radians(26) * np.sin(2 * math.pi * (0.85 * u + 0.55))
    up = np.array([0, 0, 1.0])
    side = np.cross(up, T)
    side /= np.linalg.norm(side, axis=1, keepdims=True)
    top = np.cross(T, side)
    B = side * np.cos(roll)[:, None] + top * np.sin(roll)[:, None]
    N = np.cross(T, B)
    P = np.stack([cx, cy, cz], -1)[None] + across[..., None] * B[None] + out[..., None] * N[None]
    # the loose end snaps
    flap = np.clip((U - 0.62) / 0.38, 0, 1) ** 2
    P += (flap * 0.16 * np.sin(2 * math.pi * (3.1 * U + 0.9 * S)))[..., None] * N[None]
    P[..., 1] += 0.85
    P[..., 2] += 0.045 - P[..., 2].min() + 0.02
    return P


def undertow():
    s = reset(samples=320, exposure=0.25, look='AgX - Punchy')
    world((0.02, 0.026, 0.035), 0.35)

    # wind ripples: long crests that bend, split and lean downwind
    n = 1500 if not A.preview else 700
    x, y = np.meshgrid(np.linspace(-4.2, 4.2, n), np.linspace(-2.2, 6.5, n), indexing='xy')
    warp = 0.55 * fbm(x * 0.55, y * 0.55, 4, 3) + 0.10 * fbm(x * 2.4, y * 2.4, 3, 9)
    phase = (y * 0.94 + x * 0.34 + warp) / 0.17
    f = phase - np.floor(phase)
    crest = np.where(f < 0.68, f / 0.68, (1 - f) / 0.32)
    crest = crest * crest * (3 - 2 * crest)
    amp = 0.017 * (0.75 + 0.5 * fbm(x * 0.9, y * 0.9, 3, 21))
    z = amp * crest + 0.13 * fbm(x * 0.28, y * 0.28, 3, 5) + 0.0012 * fbm(x * 40, y * 40, 2, 31)
    sand = material('sand', (0.015, 0.013, 0.0125), 0.85, Specular_IOR_Level=0.12)
    noise_bump(sand, 900, 0.55, 0.002, 2)
    ground = grid_mesh('sand', np.stack([x, y, z], -1), sand)

    cloth_shape = streaming_cloth(*((1500, 900) if not A.preview else (620, 380)))
    m = bpy.data.materials.new('cloth')
    m.use_nodes = True
    t = m.node_tree
    t.nodes.remove(t.nodes['Principled BSDF'])
    out = t.nodes['Material Output']
    tr, di, gl, tp = (t.nodes.new(k) for k in ('ShaderNodeBsdfTranslucent', 'ShaderNodeBsdfDiffuse', 'ShaderNodeBsdfGlossy', 'ShaderNodeBsdfTransparent'))
    tr.inputs[0].default_value = (0.80, 0.010, 0.008, 1)
    di.inputs[0].default_value = (0.42, 0.006, 0.006, 1)
    gl.inputs[0].default_value = (1.0, 0.42, 0.34, 1)
    gl.inputs['Roughness'].default_value = 0.42
    tp.inputs[0].default_value = (0.95, 0.10, 0.06, 1)
    mix = lambda a, b, k: (lambda q: (setattr(q.inputs[0], 'default_value', k), t.links.new(a.outputs[0], q.inputs[1]), t.links.new(b.outputs[0], q.inputs[2]), q)[-1])(t.nodes.new('ShaderNodeMixShader'))
    body = mix(mix(di, tr, 0.66), tp, 0.20)
    t.links.new(mix(body, gl, 0.04).outputs[0], out.inputs[0])
    rows, cols = cloth_shape.shape[:2]
    uv = np.stack(np.meshgrid(np.linspace(0, 1, cols), np.linspace(0, 1, rows), indexing='xy'), -1)
    # threads: slubs along and across the weave change how much light one layer passes
    co, ramp = t.nodes.new('ShaderNodeTexCoord'), t.nodes.new('ShaderNodeMath')
    ramp.operation = 'MULTIPLY_ADD'
    threads = []
    for scale in ((14, 900, 1), (1900, 6, 1)):
        mp, no = t.nodes.new('ShaderNodeMapping'), t.nodes.new('ShaderNodeTexNoise')
        mp.inputs['Scale'].default_value = scale
        no.inputs['Scale'].default_value, no.inputs['Detail'].default_value = 1.0, 2
        t.links.new(co.outputs['UV'], mp.inputs[0])
        t.links.new(mp.outputs[0], no.inputs['Vector'])
        threads.append(no.outputs[0])
    add = t.nodes.new('ShaderNodeMath')
    t.links.new(threads[0], add.inputs[0])
    t.links.new(threads[1], add.inputs[1])
    t.links.new(add.outputs[0], ramp.inputs[0])
    ramp.inputs[1].default_value, ramp.inputs[2].default_value = 0.55, -0.42
    ramp.use_clamp = True
    t.links.new(ramp.outputs[0], body.inputs[0])
    grid_mesh('cloth', cloth_shape, m, uv)

    # light from behind passes through the cloth; the sand mostly gets what the cloth lets through
    area((0.9, 4.6, 2.5), (0.0, 0.9, 0.8), 1.3, 120, (1.0, 0.85, 0.72), 0.8, 70)
    area((-3.4, 3.2, 0.8), (0.2, 0.6, 0.1), 0.8, 16, (0.55, 0.74, 1.0))
    area((0.8, -2.6, 2.6), (0.2, 0.9, 0.8), 2.0, 6, (1.0, 0.9, 0.82))
    area((3.6, -0.6, 0.55), (0.0, -0.9, 0.0), 0.5, 34, (0.62, 0.78, 1.0), 0.3, 70)
    camera((-0.1, -3.7, 0.95), (0.10, 0.9, 0.72), 36, 4.0, (0.1, 0.5, 0.85))
    render('undertow')
    if A.preview and not A.all:
        return
    camera((-0.2, -1.6, 0.95), (-0.35, 0.9, 0.78), 58, 5.6, (-0.3, 0.6, 0.8))
    render('undertow-weave')


# ---------------------------------------------------------------- contour tracing for Strata
def terrain(n=360):
    """Height field in 0..1 over a 1.6 x 1 board."""
    x, y = np.meshgrid(np.linspace(0, 1.6, int(n * 1.6)), np.linspace(0, 1, n), indexing='xy')
    ridge = 1 - np.abs(fbm(x * 2.0 + 4, y * 2.0 + 1.3, 4, 40, 0.45)) * 1.9
    base = 0.55 + 0.5 * fbm(x * 1.5 + 1, y * 1.5 + 5, 3, 77)
    peak = np.exp(-(((x - 1.08) / 0.40) ** 2 + ((y - 0.60) / 0.33) ** 2))
    lake = np.exp(-(((x - 0.44) / 0.27) ** 2 + ((y - 0.36 - 0.25 * (x - 0.44)) / 0.17) ** 2))
    h = 0.34 * base + 0.24 * ridge + 0.62 * peak - 0.52 * lake
    h = (h - h.min()) / (h.max() - h.min())
    return x, y, h


def contours(h, level):
    """Closed loops of h == level by marching squares, in array coordinates (col, row). The border is closed."""
    H = np.pad(h, 1, constant_values=-1.0)
    rows, cols = H.shape
    b = H > level
    edges = {}

    def pt(r, c, r2, c2):
        a, d = H[r, c], H[r2, c2]
        k = min(0.98, max(0.02, (level - a) / (d - a)))
        return (c + (c2 - c) * k, r + (r2 - r) * k)
    code = b[:-1, :-1] * 8 + b[:-1, 1:] * 4 + b[1:, 1:] * 2 + b[1:, :-1] * 1
    T, R, B, L = 0, 1, 2, 3
    table = {1: [(L, B)], 2: [(B, R)], 3: [(L, R)], 4: [(R, T)], 5: [(L, T), (R, B)], 6: [(B, T)], 7: [(L, T)],
             8: [(T, L)], 9: [(T, B)], 10: [(T, R), (B, L)], 11: [(T, R)], 12: [(R, L)], 13: [(R, B)], 14: [(B, L)]}
    key = lambda r, c, e: {T: ('h', r, c), B: ('h', r + 1, c), L: ('v', r, c), R: ('v', r, c + 1)}[e]
    for r, c in np.argwhere((code > 0) & (code < 15)):
        for a, d in table[int(code[r, c])]:
            edges[key(r, c, a)] = key(r, c, d)
    pos = lambda k: pt(k[1], k[2], k[1], k[2] + 1) if k[0] == 'h' else pt(k[1], k[2], k[1] + 1, k[2])
    loops = []
    while edges:
        start, nxt = edges.popitem()
        loop = [pos(start)]
        while nxt != start and nxt in edges:
            loop.append(pos(nxt))
            nxt = edges.pop(nxt)
        if len(loop) > 24:
            loops.append(np.array(loop) - 1)
    return loops


def smooth(loop, k=3):
    for _ in range(k):
        loop = (np.roll(loop, 1, 0) + 2 * loop + np.roll(loop, -1, 0)) / 4
    return loop


LEVELS = 18


def strata():
    reset(samples=256, exposure=0.1)
    world((0.62, 0.72, 0.85), 0.28)
    x, y, h = terrain(300 if A.preview else 420)
    n = h.shape[0] - 1
    th = 0.0165
    blues = [(0.030, 0.10, 0.17), (0.050, 0.17, 0.26), (0.085, 0.26, 0.36), (0.17, 0.39, 0.47)]
    for i in range(LEVELS):
        lev = -0.5 if i == 0 else (i - 0.35) / LEVELS
        cu = bpy.data.curves.new(f'sheet{i}', 'CURVE')
        cu.dimensions, cu.fill_mode = '2D', 'BOTH'
        cu.extrude = th / 2 * 0.94
        cu.bevel_depth, cu.bevel_resolution = 0.0008, 1
        for loop in contours(h, lev):
            p = smooth(loop)[::2] / n
            sp = cu.splines.new('POLY')
            sp.points.add(len(p) - 1)
            co = np.zeros((len(p), 4), np.float32)
            co[:, 0], co[:, 1], co[:, 3] = p[:, 0] - 0.8, p[:, 1] - 0.5, 1
            sp.points.foreach_set('co', co.reshape(-1))
            sp.use_cyclic_u = True
        ob = bpy.data.objects.new(f'sheet{i}', cu)
        bpy.context.collection.objects.link(ob)
        # hand stacked: tiny shifts and turns
        g = np.random.default_rng(i)
        ob.location = (*(g.uniform(-1, 1, 2) * 0.0016), th * (i + 0.5))
        ob.rotation_euler[2] = g.uniform(-1, 1) * 0.0016
        tone = 0.72 + 0.05 * g.uniform(-1, 1)
        col = blues[i] if i < 4 else (tone, tone * 0.955, tone * 0.865)
        m = material(f'paper{i}', col, 0.88, Specular_IOR_Level=0.25)
        noise_bump(m, 260, 0.35, 0.0009, 5)
        cu.materials.append(m)
    # one red registration pin: scale, and the only bright accent
    bpy.ops.mesh.primitive_cylinder_add(radius=0.0045, depth=0.13, location=(0.283, 0.112, th * LEVELS + 0.05))
    bpy.context.object.data.materials.append(material('steel', (0.7, 0.7, 0.72), 0.25, 1.0))
    bpy.ops.mesh.primitive_uv_sphere_add(radius=0.019, location=(0.283, 0.112, th * LEVELS + 0.12), segments=48, ring_count=24)
    bpy.ops.object.shade_smooth()
    bpy.context.object.data.materials.append(material('pin', (0.62, 0.035, 0.02), 0.28, Coat_Weight=0.6))
    bpy.ops.mesh.primitive_plane_add(size=12)
    felt = material('table', (0.085, 0.088, 0.088), 0.95)
    noise_bump(felt, 420, 0.6, 0.002, 4)
    bpy.context.object.data.materials.append(felt)
    area((-2.1, 1.25, 0.85), (0.1, 0, 0.1), 0.42, 105, (1.0, 0.86, 0.68))
    area((1.8, -1.6, 2.2), (0, 0, 0), 2.2, 13, (0.72, 0.84, 1.0))
    camera((-0.55, -1.78, 1.34), (0.0, -0.035, 0.07), 43, 5.6, (0.1, -0.05, 0.2))
    render('strata')


def strata_editor():
    x, y, h = terrain(300)
    n = h.shape[0] - 1
    path = lambda loop: 'M' + 'L'.join(f'{p[0]:.1f} {p[1]:.1f}' for p in smooth(loop)[::2] / n * 640) + 'Z'
    lines, pick = [], 8
    fills = ['#234c60', '#2f6279', '#4b8095', '#8fb2bb'] + ['#ece6d8'] * 20
    for i in range(1, LEVELS):
        d = ''.join(path(l) for l in contours(h, (i - 0.35) / LEVELS))
        lines.append(f'<path d="{d}" fill="{"#d9552f" if i == pick else fills[i]}" fill-rule="evenodd" stroke="{"#8d2c11" if i == pick else "#55503f"}" stroke-width="{1.6 if i == pick else .7}"/>')
    sheets = ''.join(f'<li class="{"on" if i == pick else ""}"><i style="background:{fills[i] if i < 4 else "#ece6d8"}"></i><span>Sheet {i + 1}</span><b>{h_ * 20 + 340} m</b></li>' for i, h_ in reversed(list(zip(range(LEVELS), range(LEVELS)))))
    html = f"""<!doctype html><meta charset=utf8><style>/*FONT*/
    *{{box-sizing:border-box;margin:0;padding:0}}body{{width:1600px;height:1000px;font:500 19px/1.35 A;color:#23211c;background:#cfc9ba;display:grid;grid-template:66px 1fr/270px 1fr 330px}}
    header{{grid-column:1/-1;display:flex;align-items:center;gap:34px;padding:0 26px;background:#23211c;color:#f1ecdf}}header b{{font-stretch:120%;font-weight:700;font-size:23px}}header em{{font-style:normal;margin-left:auto;background:#f1ecdf;color:#23211c;padding:9px 18px;border-radius:4px;font-weight:620}}
    ul{{list-style:none;background:#e6e0d2;padding:14px 0;border-right:1px solid #a9a290}}li{{display:flex;align-items:center;gap:13px;height:49px;padding:0 24px}}li i{{width:34px;height:22px;border:1px solid #6b6553}}li b{{margin-left:auto;font-weight:460;color:#5b5545;font-size:17px}}li.on{{background:#23211c;color:#f1ecdf}}li.on b{{color:#d8d1c0}}li.on i{{background:#d9552f!important;border-color:#f1ecdf}}
    main{{display:grid;place-items:center;background:#bdb7a7}}svg{{width:930px;height:auto;background:#1f4558;box-shadow:0 2px 0 #8d8674,0 18px 34px #0003}}
    aside{{background:#e6e0d2;padding:26px 26px;border-left:1px solid #a9a290}}h2{{font-size:25px;font-stretch:115%;font-weight:680;margin-bottom:20px}}dl{{display:grid;gap:18px}}dt{{color:#5b5545;font-size:17px}}dd{{font-weight:600;font-size:21px}}.bar{{height:6px;background:#a9a290;margin-top:10px;border-radius:3px}}.bar i{{display:block;width:58%;height:100%;background:#23211c;border-radius:3px}}
    .note{{margin-top:30px;padding:18px 0;border-top:1px solid #a9a290;font-size:18px}}.note b{{display:block;margin-bottom:4px;font-weight:680}}.check{{margin-top:12px;display:flex;gap:12px;align-items:center}}.check i{{width:24px;height:24px;border-radius:3px;background:#23211c;position:relative}}.check i:after{{content:'';position:absolute;left:8px;top:3px;width:6px;height:12px;border:solid #f1ecdf;border-width:0 3px 3px 0;transform:rotate(42deg)}}</style>
    <header><b>Strata</b><span>File</span><span>Sheets</span><span>Cutting</span><em>Export {LEVELS} sheets</em></header><ul>{sheets}</ul>
    <main><svg viewBox="0 0 1024 640">{''.join(lines)}<g stroke="#f1ecdf" stroke-width="2" fill="none"><path d="M20 34H48M34 20V48M976 34H1004M990 20V48M20 606H48M34 592V620M976 606H1004M990 592V620"/></g></svg></main>
    <aside><h2>Sheet {pick + 1}</h2><dl><div><dt>Paper</dt><dd>Off-white board, 2 mm</dd></div><div><dt>Simplify the outline</dt><div class=bar><i></i></div></div><div><dt>Smallest island kept</dt><dd>6 mm across</dd></div></dl>
    <div class=check><i></i>Draw the outline of sheet {pick + 2}</div><div class=check><i></i>Number each piece</div><p class=note><b>One island is hard to handle</b>It is smaller than 6 mm. Merge it with sheet {pick}, or keep it as drawn.</p></aside>"""
    png = photograph(html, 'strata-editor', 1600, 1000)
    if not A.preview:
        publish(png, 'strata-editor')


# ---------------------------------------------------------------- Night Line
GREEN, CREAM = '#123c30', '#efe8d4'


def night_line_html(columns=6):
    stops = [('Harbour Steps', 0), ('Cattle Market', 6), ('Old Exchange', 11), ('Hospital', 17), ('Mill Bridge', 24), ('Ring Road East', 32)]
    # minutes after 23:00 at the first stop; each later stop adds its running time
    first = [5, 25, 45, 65, 85, 110, 140, 170, 200, 230, 260, 290, 315, 340]
    cols = ''
    for name, off in stops[:columns]:
        rows = ''
        for k in range(6):
            mins = ''.join(f'<b>{(t + off) % 60:02d}</b>' for t in first if (t + off) // 60 == k)
            rows += f'<tr><th>{(23 + k) % 24:02d}</th><td>{mins}</td></tr>'
        cols += f'<section><h2>{name}</h2><table>{rows}</table></section>'
    return f"""<!doctype html><meta charset=utf8><style>/*FONT*/
    *{{box-sizing:border-box;margin:0;padding:0}}body{{width:2400px;height:1500px;background:{GREEN};color:{CREAM};font-family:A;display:grid;grid-template:270px 1fr/repeat({columns},400px)}}
    header{{grid-column:1/-1;display:flex;align-items:flex-end;padding:0 38px 34px;border-bottom:5px solid {CREAM}}}header h1{{font-size:112px;line-height:.86;font-weight:760;font-stretch:112%;letter-spacing:-3px;width:362px}}header p{{font-size:45px;line-height:1.16;font-weight:520;width:760px;padding-left:38px}}header strong{{font-size:236px;line-height:.76;font-weight:780;font-stretch:80%;margin-left:auto}}
    section{{padding:26px 24px 0 38px;border-right:2px solid #efe8d455}}h2{{font-size:43px;line-height:1.05;font-weight:680;height:74px}}table{{border-collapse:collapse;width:100%}}tr{{border-top:2px solid #efe8d466}}th{{font-size:35px;font-weight:480;text-align:left;vertical-align:top;padding:21px 24px 0 0;color:#c9d3bd}}td{{height:178px;vertical-align:top;padding-top:8px;white-space:nowrap}}td b{{font-size:82px;line-height:.95;font-weight:680;font-stretch:78%;margin-right:15px;display:inline-block;font-variant-numeric:tabular-nums}}</style>
    <header><h1>Night<br>Line</h1><p>Every night, after the last ordinary bus. Read down for the hour, across for the minutes.</p><strong>N4</strong></header>{cols}"""


def night_line():
    sheet = photograph(night_line_html(), 'night-line-sheet', 2400, 1500, 1.0)
    if not A.preview:
        publish(sheet, 'night-line-sheet')
    reset(samples=224, exposure=0.15)
    world((0.55, 0.66, 0.85), 0.10)

    m = material('print', (1, 1, 1), 0.62, Specular_IOR_Level=0.3)
    t = m.node_tree
    img = t.nodes.new('ShaderNodeTexImage')
    img.image = bpy.data.images.load(str(sheet))
    img.interpolation = 'Cubic'
    geo, back, mix = t.nodes.new('ShaderNodeNewGeometry'), t.nodes.new('ShaderNodeRGB'), t.nodes.new('ShaderNodeMix')
    back.outputs[0].default_value = (0.77, 0.73, 0.60, 1)
    mix.data_type = 'RGBA'
    t.links.new(geo.outputs['Backfacing'], mix.inputs[0])
    t.links.new(img.outputs[0], mix.inputs[6])
    t.links.new(back.outputs[0], mix.inputs[7])
    t.links.new(mix.outputs[2], t.nodes['Principled BSDF'].inputs['Base Color'])

    # concertina: each panel turns the other way, with a soft crease and a little curl
    panels, W, H = 6, 0.10, 0.375
    per = 26
    xs, ys, us = [], [], []
    px, py = 0.0, 0.0
    ang = [27, -33, 30, -29, 34, -24]
    for i in range(panels):
        a = math.radians(ang[i])
        for k in range(per + (i == panels - 1)):
            f = k / per
            bow = math.sin(f * math.pi) * 0.0035 * (1 if i % 2 else -1)
            xs.append(px + math.cos(a) * W * f - math.sin(a) * bow)
            ys.append(py + math.sin(a) * W * f + math.cos(a) * bow)
            us.append((i + f) / panels)
        px, py = px + math.cos(a) * W, py + math.sin(a) * W
    xs, ys, us = map(np.array, (xs, ys, us))
    v = np.linspace(0, 1, 40)
    lean = lambda v: 0.010 * v ** 2
    P = np.stack([np.broadcast_to(xs - xs.mean(), (40, len(xs))), ys[None] - ys.mean() + lean(v)[:, None], np.broadcast_to(v[:, None] * H, (40, len(xs)))], -1)
    uv = np.stack([np.broadcast_to(us, (40, len(us))), np.broadcast_to(v[:, None], (40, len(us)))], -1)
    ob = grid_mesh('timetable', P, m, uv, smooth=False)
    sol = ob.modifiers.new('thick', 'SOLIDIFY')
    sol.thickness = 0.0004

    # a second copy, folded shut, lying in front
    stack = material('edge', (0.72, 0.68, 0.56), 0.8)
    for k in range(6):
        bpy.ops.mesh.primitive_cube_add(size=1, location=(0.225 + 0.0006 * (k % 2), -0.225 - 0.0005 * k, 0.0011 + 0.0021 * k), rotation=(0, 0, math.radians(-62) + 0.002 * (k % 3)))
        o = bpy.context.object
        o.scale = (0.100, 0.200, 0.0017)
        o.data.materials.append(stack)
    top = np.array([[[-0.05, -0.10, 0], [0.05, -0.10, 0]], [[-0.05, 0.10, 0], [0.05, 0.10, 0]]], float)
    cover = grid_mesh('cover', top, m, np.array([[[0.0, 0.47], [0.1667, 0.47]], [[0.0, 1.0], [0.1667, 1.0]]]), smooth=False)
    cover.location, cover.rotation_euler = (0.225, -0.227, 0.0129), (0, 0, math.radians(-62))

    # a wall behind, so the table does not end in a horizon
    bpy.ops.mesh.primitive_plane_add(size=6, location=(0, 1.15, 0), rotation=(math.radians(90), 0, 0))
    wall = material('wall', (0.16, 0.125, 0.095), 0.9)
    noise_bump(wall, 90, 0.25, 0.002, 6)
    bpy.context.object.data.materials.append(wall)
    bpy.ops.mesh.primitive_plane_add(size=6)
    table = material('table', (0.075, 0.052, 0.036), 0.36)
    noise_bump(table, 14, 0.35, 0.002, 9, (1, 16, 1))
    bpy.context.object.data.materials.append(table)
    area((-0.80, -0.62, 0.80), (0, 0, 0.16), 0.26, 24, (1.0, 0.85, 0.66))
    area((0.9, -0.5, 0.7), (0.1, 0, 0.15), 0.8, 3.0, (0.68, 0.82, 1.0))
    area((0.55, 0.75, 0.9), (0.2, 1.15, 0.25), 0.3, 7, (1.0, 0.72, 0.42))
    camera((-0.20, -1.22, 0.40), (0.022, 0, 0.178), 55, 4.0, (0.0, -0.01, 0.2))
    render('night-line')


# ---------------------------------------------------------------- Halfstep
def rounded_box(name, size, r, mat, at, seg=6):
    bpy.ops.mesh.primitive_cube_add(size=1, location=at)
    o = bpy.context.object
    o.name = name
    o.scale = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    b = o.modifiers.new('b', 'BEVEL')
    b.width, b.segments, b.limit_method = r, seg, 'NONE'
    bpy.ops.object.shade_smooth()
    o.data.materials.append(mat)
    return o


def lathe(name, profile, mat, at, seg=128):
    p = np.array(profile, float)
    a = np.linspace(0, 2 * math.pi, seg + 1)
    P = np.stack([p[:, 0, None] * np.cos(a), p[:, 0, None] * np.sin(a), np.broadcast_to(p[:, 1, None], (len(p), seg + 1))], -1)
    o = grid_mesh(name, P[::-1], mat)
    o.location = at
    return o


def halfstep():
    reset(samples=256, exposure=0.0)
    world((0.60, 0.68, 0.78), 0.22)
    alu = material('aluminium', (0.60, 0.61, 0.62), 0.36, 1.0)
    noise_bump(alu, 5200, 0.10, 0.0002, 2)
    glaze = material('glaze', (0.74, 0.725, 0.68), 0.16, Coat_Weight=0.7, Coat_Roughness=0.06)
    noise_bump(glaze, 55, 0.12, 0.0015, 3)
    ink = material('ink glaze', (0.012, 0.050, 0.085), 0.14, Coat_Weight=0.9, Coat_Roughness=0.05)
    noise_bump(ink, 48, 0.16, 0.0015, 3)
    dark = material('gap', (0.012, 0.012, 0.013), 0.7)
    top = 0.030

    rounded_box('body', (0.420, 0.150, 0.026), 0.0055, alu, (0, 0, 0.017))
    rounded_box('well', (0.322, 0.118, 0.004), 0.0015, dark, (-0.036, 0, top - 0.0012), 2)
    # seven flat keys
    pitch = 0.0452
    x0 = -0.036 - 3 * pitch
    for i in range(7):
        g = np.random.default_rng(i)
        rounded_box(f'flat{i}', (pitch - 0.0026, 0.112, 0.012), 0.0030, glaze, (x0 + i * pitch, 0, top + 0.0042 + g.uniform(-1, 1) * 0.00025))
    # five raised keys with a dished top
    R, hgt = 0.0142, 0.0135
    prof = [(0.0001, hgt - 0.0042)]
    prof += [(R * 0.80 * k / 14, hgt - 0.0042 + 0.0042 * (k / 14) ** 2) for k in range(1, 15)]
    prof += [(R * (0.80 + 0.20 * math.sin(k / 8 * math.pi / 2)), hgt - 0.0030 * (1 - math.cos(k / 8 * math.pi / 2)) + 0.0004 * math.sin(k / 8 * math.pi)) for k in range(1, 9)]
    prof += [(R, 0.0), (R, -0.004)]
    for i in (0, 1, 3, 4, 5):
        lathe(f'raised{i}', prof, ink, (x0 + (i + 0.5) * pitch, 0.0265, top + 0.0098))
    # dial
    kn = []
    for z, r in ((0.0, 0.0168), (0.0150, 0.0168), (0.0162, 0.0156), (0.0162, 0.0001)):
        kn.append((r, z))
    seg = 720
    a = np.linspace(0, 2 * math.pi, seg + 1)
    k = np.array(kn[::-1])
    groove = 1 + 0.018 * np.sign(np.sin(a * 60)) * (k[:, 0, None] > 0.0165)
    P = np.stack([k[:, 0, None] * groove * np.cos(a), k[:, 0, None] * groove * np.sin(a), np.broadcast_to(k[:, 1, None], (4, seg + 1))], -1)
    d = grid_mesh('dial', P, alu, smooth=False)
    d.location = (0.166, 0.024, top)
    rounded_box('mark', (0.0014, 0.0095, 0.0006), 0.0002, dark, (0.166 + 0.0052, 0.024 + 0.0082, top + 0.0163), 2).rotation_euler[2] = math.radians(-32)
    for i in range(7):   # range marks around the dial
        an = math.radians(210 - i * 40)
        lathe(f'dot{i}', [(0.0001, 0.0002), (0.0011, 0.0002), (0.0011, 0)], dark, (0.166 + 0.0232 * math.cos(an), 0.024 + 0.0232 * math.sin(an), top), 24)
    for sx in (-1, 1):   # screws that hold the plate
        for sy in (-1, 1):
            lathe('screw', [(0.0001, 0.0006), (0.0013, 0.0006), (0.0014, 0.0012), (0.0030, 0.0010), (0.0033, 0)], alu, (sx * 0.2015, sy * 0.0665, top), 48)

    # seamless paper sweep
    v = np.linspace(0, 1, 60)
    yy = np.where(v < 0.5, -1.2 + v * 4, 0.8 + 0.7 * np.sin(np.clip((v - 0.5) * 2, 0, 1) * math.pi / 2))
    zz = np.where(v < 0.5, 0, 0.9 * (1 - np.cos(np.clip((v - 0.5) * 2, 0, 1) * math.pi / 2)))
    xs = np.linspace(-2.5, 2.5, 4)
    S = np.stack([np.broadcast_to(xs, (60, 4)), np.broadcast_to(yy[:, None], (60, 4)), np.broadcast_to(zz[:, None], (60, 4))], -1)
    paper = material('sweep', (0.23, 0.255, 0.27), 0.9)
    noise_bump(paper, 700, 0.3, 0.001, 3)
    grid_mesh('sweep', S, paper)

    area((-0.55, 0.62, 0.62), (0, 0.02, 0.02), 0.75, 13, (1.0, 0.94, 0.86), 0.28)
    area((0.75, -0.15, 0.42), (0.05, 0, 0.02), 0.35, 1.7, (0.72, 0.84, 1.0))
    area((0, -0.9, 0.9), (0, 0, 0), 0.9, 1.6)
    camera((-0.27, -0.68, 0.48), (-0.004, 0.0, 0.010), 60, 8, (0, 0, 0.035))
    render('halfstep')
    if A.preview and not A.all:
        return
    camera((-0.235, -0.165, 0.150), (-0.098, 0.012, 0.032), 55, 16, (-0.105, 0.020, 0.044))
    render('halfstep-keys')


SCENES = {'undertow': undertow, 'strata': strata, 'strata-editor': strata_editor, 'night-line': night_line, 'halfstep': halfstep}

if __name__ == '__main__':
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('scenes', nargs='*', help=', '.join(SCENES))
    ap.add_argument('--preview', action='store_true')
    ap.add_argument('--all', action='store_true', help='with --preview, include the gallery cameras')
    ap.add_argument('--cpu', action='store_true')
    A = ap.parse_args()
    for name in A.scenes or SCENES:
        SCENES[name]()
    sys.stdout.flush()
