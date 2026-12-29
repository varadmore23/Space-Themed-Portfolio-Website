"""PBR material factory and the shared material library.

    M.get('brass')                     a library material (see LIB below for every name)
    M.pbr('sleeve_edge', '#d8cdb4', rough=.8, metal=0, tex='paper')   a new one; same name returns the same material

`color` is an sRGB hex string. `tex` adds one of the tiling surface textures made here from numpy (no downloads):
    'twill' spread-tow carbon, 'brushed' worn metal, 'patina' handled brass, 'paper' fibres, 'cloth' plain weave,
    'grain' rubber or powder coat, 'wood' ply and dowel ('brushed' on a non-metal also means wood grain). Each has a real-world tile size, so UV0 in metres always looks right.
`image` (path) uses a picture as base colour on UV 0..1. alpha < 1 makes glass-like blended surfaces.
emit = (hex, strength).
"""
import os
import bpy
import numpy as np
from lib import CACHE

TILE = {'twill': .08, 'wood': .16, 'brushed': .10, 'patina': .16, 'paper': .11, 'cloth': .024, 'grain': .07}
SIZE = {'twill': 512, 'wood': 512, 'brushed': 512, 'patina': 512, 'paper': 512, 'cloth': 256, 'grain': 512}
NSTR = {'twill': .35, 'wood': .25, 'brushed': .12, 'patina': .12, 'paper': .35, 'cloth': .7, 'grain': .35}

LIB = {
    # name: (colour, roughness, metalness, texture, extra)
    'carbon':        ('#322f2b', .52, 0, 'twill', {}),
    'carbon_rib':    ('#2f2d29', .46, 0, 'grain', {}),
    'floor':         ('#23221f', .85, 0, 'grain', {}),
    'desk':          ('#46423b', .46, 0, 'grain', {}),
    'rubber':        ('#262523', .82, 0, 'grain', {}),
    'gasket':        ('#0d0d0c', .7, 0, None, {}),
    'aluminium':     ('#b9b6ae', .42, 1, 'brushed', {}),
    'aluminium_dark': ('#5a5853', .45, 1, 'brushed', {}),
    'anodised':      ('#4a4844', .40, .5, 'brushed', {}),
    'steel':         ('#c4c4c0', .28, 1, 'brushed', {}),
    'screw':         ('#8d8a83', .35, 1, None, {}),
    'brass':         ('#c69a4e', .3, 1, 'patina', {}),
    'brass_dial':    ('#cdb078', .5, 1, 'patina', {}),
    'brass_dark':    ('#6e5228', .45, 1, 'patina', {}),
    'gold':          ('#ffe39e', .18, 1, None, {}),
    'silver_foil':   ('#cfcfd2', .25, 1, None, {}),
    'black_plastic': ('#211f1d', .42, 0, 'grain', {}),
    'enamel':        ('#d9d2c2', .35, 0, None, {}),
    'enamel_dark':   ('#3d423f', .35, 0, 'grain', {}),
    'ink':           ('#12100d', .6, 0, None, {}),
    'paper':         ('#e2d9c6', .9, 0, 'paper', {}),
    'page_edge':     ('#d3c7ae', .95, 0, 'paper', {}),
    'card':          ('#b79f78', .9, 0, 'paper', {}),
    'cloth_navy':    ('#26303a', .95, 0, 'cloth', {}),
    'cloth_ochre':   ('#a06a2c', .95, 0, 'cloth', {}),
    'cloth_grey':    ('#6d6a62', .95, 0, 'cloth', {}),
    'felt':          ('#1c1b19', 1, 0, 'cloth', {}),
    'foam':          ('#201f1d', .97, 0, 'grain', {}),
    'ceramic':       ('#cfc6b4', .3, 0, None, {}),
    'pencil':        ('#a8432a', .4, 0, None, {}),
    'wood':          ('#b98f5d', .7, 0, 'wood', {}),
    'graphite':      ('#2b2a2a', .5, .2, None, {}),
    'cable':         ('#1f1d1b', .5, 0, None, {}),
    'cable_red':     ('#6b241a', .55, 0, None, {}),
    'acrylic_smoked': ('#0b0a09', .06, 0, None, {'alpha': .42}),
    'glass':         ('#0a0b0c', .02, 0, None, {'alpha': .06}),
    'glass_clear':   ('#ffffff', .04, 0, None, {'alpha': .1}),
    'amber_key':     ('#c8761f', .35, 0, None, {'emit': ('#e39a3b', .30)}),
    'led_amber':     ('#e39a3b', .4, 0, None, {'emit': ('#e39a3b', 1.2)}),
    'lamp_inner':    ('#e9e4d8', .55, 0, None, {}),
    'bulb':          ('#fff2dc', .5, 0, None, {'emit': ('#ffc98a', 6)}),
    'strip':         ('#cfd8e0', .5, 0, None, {'emit': ('#cfe0ff', .35)}),
}


def lin(hexs):
    c = np.array([int(hexs[i:i + 2], 16) / 255 for i in (1, 3, 5)])
    return tuple(float(x) for x in np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4))


def srgb(x):
    x = np.maximum(x, 0)
    return np.where(x <= .0031308, x * 12.92, 1.055 * np.maximum(x, 1e-9) ** (1 / 2.4) - .055)


# ---------- textures ----------
def noise(n, scales, seed=0):
    """Tileable band-limited noise via FFT; scales = [(cycles_x, cycles_y, amplitude)]"""
    rng = np.random.default_rng(seed); f = np.fft.fftfreq(n) * n
    fx, fy = np.meshgrid(f, f); out = np.zeros((n, n))
    for sx, sy, amp in scales:
        w = np.exp(-((fx / sx) ** 2 + (fy / sy) ** 2)); w[0, 0] = 0
        a = np.fft.ifft2(np.fft.fft2(rng.standard_normal((n, n))) * w).real
        out += amp * a / (a.std() + 1e-9)
    return out


def _height(kind, n):
    """returns height 0..1, albedo multiplier, roughness multiplier"""
    y, x = np.mgrid[0:n, 0:n] / n
    one = np.ones((n, n))
    if kind == 'twill':
        k = 8; i = np.floor(x * k).astype(int); j = np.floor(y * k).astype(int)
        warp = ((i + j) % 4) < 2; fx, fy = x * k % 1, y * k % 1
        crown = np.where(warp, 1 - (2 * fx - 1) ** 4, 1 - (2 * fy - 1) ** 4)
        fib = np.where(warp, noise(n, [(200, 4, 1)], 1), noise(n, [(4, 200, 1)], 2))
        return crown * .8 + fib * .04, 1 + np.where(warp, .13, -.13) + fib * .05, 1 + np.where(warp, -.1, .08) + fib * .04
    if kind == 'brushed':
        b = noise(n, [(1.5, 900, 1)], 3); s = noise(n, [(3, 3, 1)], 4)   # hairline streaks along u, one or two texels wide
        rng = np.random.default_rng(5); scr = np.zeros((n, n))
        for _ in range(22):
            x0, y0, a, L = rng.random() * n, rng.random() * n, rng.normal(0, .5), rng.integers(20, 160)
            t = np.arange(L); scr[(y0 + t * np.sin(a)).astype(int) % n, (x0 + t * np.cos(a)).astype(int) % n] = rng.random()
        return .5 + b * .025 - scr * .12, 1 + b * .008, 1 + b * .07 + s * .035 + scr * .18
    if kind == 'patina':
        s = noise(n, [(4, 4, 1), (14, 14, .5)], 6); b = noise(n, [(1.5, 700, 1)], 7)
        return .5 + b * .012, 1 + np.minimum(s, 0) * .04, 1 + s * .07 + b * .04
    if kind == 'paper':
        rng = np.random.default_rng(8); fib = np.zeros((n, n))
        for _ in range(2600):
            x0, y0, a, L = rng.random() * n, rng.random() * n, rng.random() * 6.28, rng.integers(8, 30)
            t = np.arange(L); aa = a + t * rng.normal(0, .03)
            fib[(y0 + np.cumsum(np.sin(aa))).astype(int) % n, (x0 + np.cumsum(np.cos(aa))).astype(int) % n] += rng.normal(0, 1)
        m = noise(n, [(40, 40, 1)], 9)
        return .5 + fib * .14 + m * .1, 1 + fib * .025 + m * .02, one
    if kind == 'wood':
        b = noise(n, [(2.5, 90, 1)], 13); s = noise(n, [(1.5, 9, 1)], 14)
        return .5 + b * .1, 1 + b * .05 + s * .07, 1 + b * .06
    if kind == 'cloth':
        k = 16; i = np.floor(x * k).astype(int); j = np.floor(y * k).astype(int); fx, fy = x * k % 1, y * k % 1
        over = (i + j) % 2 == 0
        h = np.where(over, np.sin(np.pi * fx) * (.6 + .4 * np.sin(np.pi * fy)), np.sin(np.pi * fy) * (.6 + .4 * np.sin(np.pi * fx)))
        return h, .72 + h * .4 + noise(n, [(16, 16, 1)], 10) * .05, one
    m = noise(n, [(120, 120, 1)], 11); s = noise(n, [(30, 30, 1)], 12)
    return .5 + m * .16, 1 + s * .03, 1 + s * .07 + m * .03


def save_image(name, rgb, is_srgb):
    """0..1 array -> PNG in the cache -> Blender image"""
    from PIL import Image
    os.makedirs(CACHE, exist_ok=True); p = os.path.join(CACHE, name + '.png')
    Image.fromarray((np.clip(rgb, 0, 1) * 255 + .5).astype(np.uint8)).save(p)
    im = bpy.data.images.load(p, check_existing=True); im.name = name
    im.colorspace_settings.name = 'sRGB' if is_srgb else 'Non-Color'
    return im


_tex = {}


def textures(kind):
    if kind not in _tex:
        n = SIZE[kind]; h, a, r = _height(kind, n); s = n * .012
        dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * s; dy = -(np.roll(h, -1, 0) - np.roll(h, 1, 0)) * s
        l = np.sqrt(dx * dx + dy * dy + 1)
        nm = np.stack([-dx / l, -dy / l, 1 / l], -1) * .5 + .5
        _tex[kind] = (np.clip(a, 0, 2), np.clip(r, 0, 2), save_image('tx_' + kind + '_n', nm, False))
    return _tex[kind]


# ---------- factory ----------
def pbr(name, color='#808080', rough=.5, metal=0, tex=None, image=None, alpha=1, emit=None, normal=1, backface=False):
    """Create (or return) a glTF-exportable Principled material. backface=True renders both sides."""
    m = bpy.data.materials.get(name)
    if m:
        return m
    if tex == 'brushed' and metal == 0: tex = 'wood'
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; b = nt.nodes.get('Principled BSDF')
    c = lin(color)
    b.inputs['Base Color'].default_value = (*c, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    m['tile'] = TILE.get(tex, .25)
    m.use_backface_culling = not backface

    def node(img):
        t = nt.nodes.new('ShaderNodeTexImage'); t.image = img; return t
    if tex:
        a, r, nimg = textures(tex)
        k = min(1, max(max(c) * 1.4, 1e-3))  # normalised so dark materials keep 8-bit precision; factor restores it
        ai = save_image(f'tx_{name}_c', srgb(np.clip(a[..., None] * np.array(c) / k, 0, 1)), True)
        t = node(ai)
        if k < .999:
            mx = nt.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'; mx.inputs[0].default_value = 1
            nt.links.new(t.outputs[0], mx.inputs[6]); mx.inputs[7].default_value = (k, k, k, 1); nt.links.new(mx.outputs[2], b.inputs['Base Color'])
        else:
            nt.links.new(t.outputs[0], b.inputs['Base Color'])
        ro = np.clip(r * rough, .03, 1)
        ri = save_image(f'tx_{name}_mr', np.stack([np.ones_like(ro), ro, np.full_like(ro, metal)], -1), False)
        s = nt.nodes.new('ShaderNodeSeparateColor'); nt.links.new(node(ri).outputs[0], s.inputs[0])
        nt.links.new(s.outputs[1], b.inputs['Roughness']); nt.links.new(s.outputs[2], b.inputs['Metallic'])
        nn = nt.nodes.new('ShaderNodeNormalMap'); nn.inputs[0].default_value = NSTR[tex] * normal
        nt.links.new(node(nimg).outputs[0], nn.inputs[1]); nt.links.new(nn.outputs[0], b.inputs['Normal'])
    if image:
        nt.links.new(node(bpy.data.images.load(image, check_existing=True)).outputs[0], b.inputs['Base Color'])
    if alpha < 1:
        b.inputs['Alpha'].default_value = alpha; m.surface_render_method = 'BLENDED'
    if emit:
        b.inputs['Emission Color'].default_value = (*lin(emit[0]), 1); b.inputs['Emission Strength'].default_value = emit[1]
    return m


def get(name):
    """Library material by name."""
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    c, r, me, tex, ex = LIB[name]
    return pbr(name, c, r, me, tex, **ex)
