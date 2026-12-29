"""Path-traced stills of the whole scene: python pipeline/hero.py [--preview NAME ...] [--samples N]

Default writes public/assets/still-wide.webp (1920 x 1080) and still-tall.webp (1080 x 1920) from the opening camera.
--preview renders small PNGs of named views (see views()) into node_modules/.cache/listening-post.
"""
import os, sys, re
_here = os.path.dirname(os.path.abspath(__file__))
sys.path[:] = [p for p in sys.path if os.path.abspath(p or '.') != _here] + [_here]  # keep the stdlib ahead of pipeline/collections.py
import argparse, math
import bpy
import numpy as np
import lib, build, bake
from lib import v, ASSETS, CACHE


def agx(a):
    """three.js AgXToneMapping (exposure 1) + sRGB, so stills and the live view share one look"""
    from materials import srgb
    M1 = np.array([[.6274, .3293, .0433], [.0691, .9195, .0113], [.0164, .0880, .8956]])
    IN = np.array([[.856627153315983, .0951212405381588, .0482516061458583], [.137318972929847, .761241990602591, .101439036467562], [.11189821299995, .0767994186031903, .811302368396859]])
    OUT = np.array([[1.1271005818144368, -.11060664309660323, -.016493938717834573], [-.1413297634984383, 1.157823702216272, -.016493938717834257], [-.14132976349843826, -.11060664309660294, 1.2519364065950405]])
    M2 = np.array([[1.6605, -.5876, -.0728], [-.1246, 1.1329, -.0083], [-.0182, -.1006, 1.1187]])
    c = np.maximum(a, 0) @ (IN @ M1).T
    c = np.clip((np.log2(np.maximum(c, 1e-10)) + 12.47393) / (4.026069 + 12.47393), 0, 1)
    x2 = c * c; x4 = x2 * x2; c = 15.5 * x4 * x2 - 40.14 * x4 * c + 31.96 * x4 - 6.868 * x2 * c + .4298 * x2 + .1191 * c - .00232
    return srgb(np.clip(np.maximum(c @ OUT.T, 0) ** 2.2 @ M2.T, 0, 1))


def camera(pos, look, vfov):
    sc = bpy.context.scene; c = bpy.data.cameras.new('tmp_cam'); ob = bpy.data.objects.new('tmp_cam', c); sc.collection.objects.link(ob); sc.camera = ob
    c.sensor_fit = 'VERTICAL'; c.angle_y = math.radians(vfov); c.clip_start = .02; ob.location = v(pos)
    ob.rotation_euler = (v(look) - v(pos)).to_track_quat('-Z', 'Y').to_euler(); return ob


def content_palettes(name):
    """[cover, lettering, detail] of every item in a content file, in order."""
    s = open(os.path.join(lib.ROOT, 'content', name + '.ts'), encoding='utf8').read()
    return [re.findall(r'#[0-9a-fA-F]{6}', p) for p in re.findall(r'palette: \[([^\]]+)\]', s)]


def sample_books_and_sleeves(layout):
    """The volumes and sleeves of content/, simplified: src/collections builds the real ones in the browser."""
    from materials import pbr
    from lib import box
    A = {n: bpy.data.objects.get('anchor_' + n) for n in ('shelf', 'crate')}
    manga, albums = content_palettes('manga'), content_palettes('albums'); cloth = ['#2b2a26', '#453f34', '#20262a', '#574a37', '#33291f', '#374039']
    if A['shelf']:
        x0, y0, z0 = lib.world3(A['shelf']); x = x0 + .004; rng = np.random.default_rng(11)
        for i in range(14):
            w = .013 + .012 * rng.random(); h = .172 + .008 * rng.random(); d = .113 + .006 * rng.random()
            if x + w > x0 + layout['objects']['shelf']['size'][0] - .10: break
            mine = manga[i - 7] if 0 <= i - 7 < len(manga) else None
            if not mine: h -= .024
            c = pbr(f'smp_b{i}', mine[0] if mine else cloth[i % 6], .55); zc = z0 - d / 2 - .004 - .003 * rng.random()
            box('smp', (w - .0022, h - .006, d - .004), (x + w / 2, y0 + h / 2, zc - .001), pbr('smp_paper', '#d8ccb2', .95, tex='paper'), .0004)
            for s in (-1, 1): box('smp', (.0009, h, d), (x + w / 2 + s * (w / 2 - .0005), y0 + h / 2, zc), c, .0003)
            box('smp', (w, h, .0012), (x + w / 2, y0 + h / 2, zc + d / 2), c, .0005)
            if mine: box('smp', (w * .5, h * .5, .0003), (x + w / 2, y0 + h * .56, zc + d / 2 + .0007), pbr(f'smp_l{i}', mine[1], .6), 0)
            x += w + .0006
    if A['crate']:
        x0, y0, z0 = lib.world3(A['crate'])
        for i, p in enumerate(albums[1:]):
            box('smp', (.313, .313, .0036), (x0 + .16, y0 + .157, z0 - .052 - i * .0125), pbr(f'smp_s{i}', p[0], .6), .0006, rot=(-7 - (i % 3), 0, 0))
    # the one sleeve that is out rests on the easel in the pose src/collections/vinyl.ts uses
    l = layout['objects']['leaningSleeve']; p, s = l['pos'], l['size']; g = lib.empty('smp_lean', (p[0] - .058, p[1] + .0052, p[2] + .028), (-13, 0, 0))
    box('smp', s, (0, s[1] / 2, 0), pbr('smp_lean', '#1b1d1f', .55), .0006, parent=g)
    lib.plane('smp', s[0] - .002, s[1] - .002, (0, s[1] / 2, s[2] / 2 + .0002), pbr('smp_cover', '#1b1d1f', .55, image=os.path.join(CACHE, 'first-sleeve.png')), parent=g)
    # the project image the live site shows first, lit from behind like the real viewer
    pic = os.path.join(lib.ROOT, 'public', 'content', 'projects', re.search(r"image: \{ src: at\('([^']+)'\)", open(os.path.join(lib.ROOT, 'content', 'projects.ts'), encoding='utf8').read()).group(1) + '.webp')
    if os.path.exists(pic):
        m = pbr('smp_viewer', '#ffffff', .35, image=pic); nt = m.node_tree; n = nt.nodes['Principled BSDF']
        nt.links.new(n.inputs['Base Color'].links[0].from_socket, n.inputs['Emission Color']); n.inputs['Emission Strength'].default_value = .35
        bpy.data.objects['dyn_finder_viewer'].data.materials[0] = m


def views(L):
    """name -> (eye, look, vertical fov, aspect); mirrors src/shared/stations.ts"""
    o = L['objects']; r = o['finder']['ringCenter']; e = L['eye']; pitch, fw, fp = lib.opening_camera(); pl = (e[0], e[1] + math.tan(math.radians(pitch)) * 2, e[2] - 2)

    def n(k, d): return tuple(a + b for a, b in zip(o[k]['pos'], d))
    return {'wide': (e, pl, fw, 16 / 9), 'tall': (e, pl, fp, 9 / 16), 'finder': ((r[0] + .08, r[1] + .08, r[2] + .78), (r[0], r[1] - .03, r[2]), 34, 1.5),
            'log': (n('log', (-.02, .62, .46)), n('log', (-.08, .02, -.02)), 38, 1.5), 'about': (n('cabinet', (.16, .46, .72)), n('cabinet', (.01, .11, .08)), 34, 1.4),
            'manga': (n('shelf', (.14, .3, .9)), n('shelf', (0, .13, 0)), 32, 1.5), 'webb': (n('webb', (-.1, .32, .88)), n('webb', (0, .18, 0)), 32, 1.4),
            'contact': (n('console', (-.08, .44, .52)), n('console', (0, .04, -.01)), 34, 1.5), 'chart': (n('chart', (.04, .42, .54)), n('chart', (0, .06, .03)), 36, 1.5),
            'crate': (n('crate', (-.3, .52, .98)), n('crate', (-.2, .13, .08)), 42, 1.5), 'lamp': ((-.1, 1.35, .5), (-.55, 1.1, -.45), 45, 1.2),
            'window': ((0, 1.2, .3), (.38, 1.5, -1.6), 60, 1.5), 'left': ((-.3, 1.3, .6), (-1.9, 1.3, -1.1), 60, 1.5), 'right': ((.6, 1.3, .6), (2.4, 1.2, -1.2), 60, 1.5)}


if __name__ == '__main__':
    from PIL import Image
    ap = argparse.ArgumentParser(); ap.add_argument('--preview', nargs='*'); ap.add_argument('--samples', type=int, default=0); ap.add_argument('--width', type=int, default=720)
    a = ap.parse_args()
    ctx = build.build_scene(); L = ctx.layout; sample_books_and_sleeves(L); bake.device(); bake.lights(L); bake.add_plate()
    # the live lamp ignores its own shade; do the same here so both agree
    head = bpy.data.objects['dyn_lamp_head']
    for ob in [head] + lib.descendants(head): ob.visible_shadow = False
    V = views(L)
    if a.preview is not None:
        for k in a.preview or ['wide']:
            pos, look, f, asp = V[k]; w = a.width if asp > 1 else int(a.width * .6); h = int(w / asp)
            camera(pos, look, f); bake.settings(a.samples or 48); im = agx(bake.render(w, h))[::-1]
            Image.fromarray((im * 255 + .5).astype(np.uint8)).save(os.path.join(CACHE, f'prev-{k}.png')); print('prev', k, flush=True)
    else:
        for k, w, h in (('wide', 1920, 1080), ('tall', 1080, 1920)):
            pos, look, f, _ = V[k]; camera(pos, look, f); bake.settings(a.samples or 512); im = agx(bake.render(w, h))[::-1]
            rng = np.random.default_rng(0); p = os.path.join(ASSETS, f'still-{k}.webp')
            Image.fromarray(np.clip(im * 255 + rng.random(im.shape[:2])[..., None], 0, 255).astype(np.uint8)).save(p, quality=84, method=6)
            print(k, os.path.getsize(p) // 1024, 'KB', bake.DEVICE, flush=True)
