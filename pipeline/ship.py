"""The ship seen in the opening: python -P pipeline/ship.py [--fast]

Writes public/assets/ship.glb. +X is the bow, +Z the side the visitor sees; the hull is about 13 units long and its panes are
4 hundredths of a unit wide, which is what makes it read as large. Everything is generated here, nothing is downloaded.
Places the browser needs (src/opening):
    dyn_ring      the centrifuge, turns about X
    anchor_port   mouth of the lit docking port the opening flies into, facing +Z
    ship_name     transparent sheet over the bow plating that carries identity.name
    glow_*        exhaust, port and navigation lights
--fast skips the ambient occlusion bake.
"""
import os, sys
_here = os.path.dirname(os.path.abspath(__file__))
sys.path[:] = [p for p in sys.path if os.path.abspath(p or '.') != _here] + [_here]
import math
import bpy
import numpy as np
import lib, build, materials
from lib import CACHE, ASSETS
import shipkit as K
from shipkit import Soup, Surf, plates, on, windows, GREY, DARK, STEEL, BRONZE

TAU = math.tau
rng = np.random.default_rng(1977)
WHITE, BONE, ASH, SLATE = (.62, .60, .565), (.50, .485, .455), (.30, .30, .295), (.115, .118, .125)
RUST = (.42, .115, .035)


def hull_tone(r, u, v):
    k = r.random(); return WHITE if k < .62 else BONE if k < .84 else ASH if k < .95 else SLATE


def dark_tone(r, u, v):
    k = r.random(); return SLATE if k < .6 else GREY if k < .85 else ASH


def new_kit(): return {k: Soup() for k in ('paint', 'metal', 'foil', 'warm', 'glass')}


def loft(xs, hz, hy, ex, yo):
    """hull whose cross-section is a superellipse, spaced evenly around its edge"""
    a = np.linspace(0, TAU, 721)

    def fn(u, v):
        x = xs[0] + (xs[-1] - xs[0]) * u; out = np.zeros(u.shape + (3,))
        for i in range(u.shape[0]):
            X = x[i, 0]; z, y, e, o = (np.interp(X, xs, q) for q in (hz, hy, ex, yo)); c, s = np.cos(a), np.sin(a)
            p = np.stack([np.sign(s) * np.abs(s) ** (2 / e) * y + o, np.sign(c) * np.abs(c) ** (2 / e) * z], 1); L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]); L /= L[-1]
            out[i, :, 0] = X; out[i, :, 1] = np.interp(v[i], L, p[:, 0]); out[i, :, 2] = np.interp(v[i], L, p[:, 1])
        return out
    return Surf(fn, lambda u: np.stack([xs[0] + (xs[-1] - xs[0]) * u, np.interp(xs[0] + (xs[-1] - xs[0]) * u, xs, yo), 0 * u], -1), 200, 320)


def drum(x0, x1, r0, r1=None, y=0, z=0):
    r1 = r0 if r1 is None else r1
    return Surf(lambda u, v: np.stack([x0 + (x1 - x0) * u, y + (r0 + (r1 - r0) * u) * np.sin(v * TAU), z + (r0 + (r1 - r0) * u) * np.cos(v * TAU)], -1),
                lambda u: np.stack([x0 + (x1 - x0) * u, 0 * u + y, 0 * u + z], -1), 60, 160)


def armour(kit, S, n_u, **k):
    """plates in belts along the hull, so the long seams line up as on a built ship"""
    e = np.linspace(0, 1, n_u + 1); q = k.pop('around', 6)
    for i in range(n_u):
        for j in range(q): plates(kit, S, (e[i], e[i + 1], j / q, (j + 1) / q), rng, **k)


def rcs(kit, p, up, along):
    """a block of four small thrusters"""
    p, up, along = (np.asarray(q, float) for q in (p, up, along)); side = np.cross(along, up)
    kit['paint'].box(p + up * .02, (.13, .07, .13), [along, up, side], ASH, .2); kit['metal'].box(p - up * .02, (.17, .02, .17), [along, up, side], STEEL, .2)
    for d in (along, -along, side, -side): c = p + up * .03 + d * .065; kit['metal'].lathe([(c, .013), (c + d * .03, .020), (c + d * .06, .030)], d, 16, STEEL); kit['metal'].lathe([(c, .010), (c + d * .058, .027)], d, 16, DARK, flip=True)


def dish(kit, c, d, r, tint=WHITE):
    c, d = np.asarray(c, float), np.asarray(d, float); d = d / np.linalg.norm(d); pr = [(c + d * (t * t * r * .42), max(t * r, .004)) for t in np.linspace(.04, 1, 9)]
    kit['paint'].lathe(pr, d, 40, tint, flip=True); kit['paint'].lathe([(p + d * .012, q * .995) for p, q in pr], d, 40, np.array(tint) * .9); kit['metal'].tube([p + 0 for p in [c + d * r * .42 + q for q in ring_pts(d, r)]], .008, 6, STEEL, closed=True)
    f = c + d * r * .95; kit['paint'].cyl(f - d * .03, f + d * .03, r * .11, 14, GREY, ch=.005)
    for q in ring_pts(d, r * .86, 3): kit['metal'].tube([c + d * r * .33 + q, f], .005, 5, STEEL)
    for q in ring_pts(d, r * .5, 8): kit['metal'].tube([c - d * .05 + q * .2, c + d * r * .10 + q], .006, 5, GREY)
    kit['paint'].cyl(c - d * .10, c - d * .01, r * .16, 18, GREY, ch=.01)


def ring_pts(d, r, n=40):
    ref = np.array([0, 1, 0.]) if abs(d[1]) < .9 else np.array([1, 0, 0.]); e = np.cross(ref, d); e /= np.linalg.norm(e); f = np.cross(d, e)
    return [r * (math.cos(a) * e + math.sin(a) * f) for a in np.arange(n) / n * TAU]


def bow(k, S):
    """Observatory and command hull: the cabin sits behind the great window at the very front."""
    xs = [3.42, 3.55, 4.10, 4.95, 5.60, 6.05, 6.22]
    H = loft(xs, [.62, .84, .99, .96, .80, .62, .54], [.50, .62, .70, .67, .60, .53, .49], [2.6, 3.2, 3.8, 3.8, 3.2, 2.5, 2.1], [0, 0, .01, .02, .0, 0, 0])
    H.skin(k['paint'], -.012, 90, 120, DARK)
    n0, n1, nv = 2 / 7, 5 / 7, .0625                                            # quiet plating under the name, busy plating everywhere else
    for i in range(7):
        for j in range(8):
            v0, v1 = j / 8, (j + 1) / 8
            if 2 <= i <= 4 and j == 0: v0 = nv
            if 2 <= i <= 4 and j == 7: v1 = 1 - nv
            plates(k, H, (i / 7, (i + 1) / 7, v0, v1), rng, stop=(.20, .52), h=(.010, .034), tone=hull_tone, open_=.09)
    for i in range(3):
        a, b = n0 + (n1 - n0) * i / 3, n0 + (n1 - n0) * (i + 1) / 3
        for c, d in ((-nv, 0), (0, nv)): H.plate(k['paint'], a + .0013, b - .0013, c + .0008, d - .0008, .022, .034, np.array(WHITE) * rng.uniform(.95, 1.03), rng)
    # second skin: shoulder armour standing proud of the first
    for v0, v1 in ((.13, .20), (.30, .37), (.63, .70), (.80, .87)):
        for u0, u1 in ((.12, .30), (.305, .50), (.505, .68), (.685, .82)): H.plate(k['paint'], u0, u1, v0, v1, .062, .05, np.array(BONE if rng.random() < .5 else WHITE) * rng.uniform(.88, 1.05), rng, ch=.012)
    # decks of small windows, near side, far side and the bridge row above the great window
    for v, n, u in ((.092, 15, .47), (.088, 7, .20), (.408, 15, .47), (.94, 12, .34), (.56, 12, .34)): windows(k, H, u, v, n, du=.072, rng=rng, h=.030)
    windows(k, H, .885, .25, 9, dv=.066, size=(.05, .045), h=.034, lit=1, rng=rng); windows(k, H, .76, .25, 7, dv=.075, size=(.04, .05), h=.034, lit=.7, rng=rng)
    # the great window: deep frame, bolts, dark glass that catches the disc
    x = 6.22; X = np.array([1, 0, 0.]); c = np.array([x, 0, 0.])
    k['paint'].lathe([(c - X * .05, .50), (c + X * .06, .50), (c + X * .10, .47), (c + X * .10, .425), (c + X * .02, .405), (c - X * .03, .40)], X, 72, SLATE)
    k['metal'].lathe([(c + X * .098, .462), (c + X * .112, .458), (c + X * .112, .436), (c + X * .098, .432)], X, 72, BRONZE)
    k['glass'].lathe([(c - X * .02, .402), (c + X * .03, .30), (c + X * .055, .16), (c + X * .062, .01)], X, 48)
    S['port'].lathe([(c + X * .085, .422), (c + X * .097, .428), (c + X * .097, .420), (c + X * .085, .412)], X, 72)      # lit from the cabin behind it
    for q in ring_pts(X, .485, 36): k['metal'].cyl(c + q + X * .05, c + q + X * .078, .010, 6, STEEL)
    k['paint'].lathe([(c + X * .02, .33), (c + X * .06, .328)], X, 48, DARK)
    # chin sensors, keel fairing, dorsal ridge with conduits
    for z in (-.24, 0, .24): k['paint'].box((5.62, -.63, z), (.42, .10, .15), None, SLATE, .25); k['glass'].cyl((5.835, -.63, z), (5.85, -.63, z), .045, 20); k['metal'].cyl((5.80, -.63, z), (5.845, -.63, z), .056, 20, STEEL)
    for i, u in enumerate(np.linspace(.14, .74, 9)): on(H, u, .25, .03, (.20, .075 + .02 * (i % 2), .22), k['paint'], [SLATE, ASH, BONE][i % 3], 0, .2); on(H, u, .25, .10, (.12, .03, .12), k['paint'], GREY, 0, .2)
    for z in (.028, -.028, .05): us = np.linspace(.06, .80, 14); k['metal'].tube(H.at(us, np.full(14, .25 + z), .045 + .008 * np.sin(us * 40)), .011, 7, BRONZE if z == .05 else GREY)
    for v in (.17, .33, .67, .83): p, f = H.frame(.90, v); rcs(k, p + f[1] * .05, f[1], f[0])
    us = np.linspace(.05, .55, 9)
    for v in (.0745, .925): k['metal'].tube(H.at(us, np.full(9, v), .05), .0045, 5, STEEL)
    # name sheet, floating a hair above the quiet plates
    P = H.at(*np.meshgrid(np.linspace(.32, .68, 15), np.linspace(-.050, .050, 5), indexing='ij'), np.full((15, 5), .0245)); n = Soup(); N = [(i * 5 + j, (i + 1) * 5 + j, (i + 1) * 5 + j + 1, i * 5 + j + 1)[::H.sign] for i in range(14) for j in range(4)]
    n.add(P.reshape(-1, 3), N, np.stack(np.meshgrid(np.linspace(0, 1, 15), np.linspace(0, 1, 5), indexing='ij'), -1).reshape(-1, 2), (1, 1, 1))
    S['name'] = n


def hub(k, S):
    """pressure hub behind the bow: docking port on the near side, small craft port on the far side"""
    D = drum(2.52, 3.46, .46, .50); D.skin(k['paint'], -.012, 14, 72, DARK); armour(k, D, 3, around=6, stop=(.16, .34), tone=hull_tone, open_=.20)
    for x in (2.55, 3.40): k['paint'].lathe([((x - .05, 0, 0), .50), ((x - .04, 0, 0), .56), ((x + .04, 0, 0), .56), ((x + .05, 0, 0), .50)], (1, 0, 0), 72, ASH)
    Z = np.array([0, 0, 1.]); c = np.array([3.0, 0, 0])
    k['paint'].lathe([(c + Z * .40, .34), (c + Z * .78, .34), (c + Z * .84, .37), (c + Z * 1.02, .37), (c + Z * 1.06, .35)], Z, 64, BONE)
    T = Surf(lambda u, v: np.stack([3.0 + .345 * np.cos(v * TAU), .345 * np.sin(v * TAU), .46 + .33 * u], -1), lambda u: np.stack([3.0 + 0 * u, 0 * u, .46 + .33 * u], -1), 20, 120)
    armour(k, T, 2, around=6, stop=(.12, .28), tone=hull_tone, open_=.12, h=(.008, .020))
    k['paint'].lathe([(c + Z * 1.05, .355), (c + Z * 1.10, .345), (c + Z * 1.12, .32), (c + Z * 1.12, .285), (c + Z * 1.09, .27), (c + Z * .80, .262)], Z, 64, ASH)
    S['port'].lathe([(c + Z * 1.075, .264), (c + Z * 1.092, .272), (c + Z * 1.108, .272), (c + Z * 1.114, .264)][::-1], Z, 64)   # light ring inside the lip
    k['paint'].lathe([(c + Z * .80, .262), (c + Z * .80, .20), (c + Z * .83, .19), (c + Z * .83, .01)], Z, 48, BONE)                  # inner hatch
    for q in ring_pts(Z, .225, 8): S['port'].cyl(c + q + Z * .803, c + q + Z * .812, .014, 10)
    k['warm'].cyl(c + Z * .831, c + Z * .838, .062, 24); k['metal'].lathe([(c + Z * .83, .085), (c + Z * .85, .08), (c + Z * .85, .064), (c + Z * .83, .062)], Z, 32, STEEL)
    for i in range(3):                                                                                                                 # guide petals and latches
        q = ring_pts(Z, .33, 3)[i]; d = q / np.linalg.norm(q); t = np.cross(Z, d); k['metal'].box(c + q * .98 + Z * 1.17, (.11, .018, .13), [t, d, Z], STEEL, .25); k['paint'].box(c + q * 1.10 + Z * .98, (.10, .07, .12), [t, d, Z], RUST, .25)
    for q in ring_pts(Z, .372, 24): k['metal'].cyl(c + q + Z * .90, c + q + Z * .96, .011, 6, STEEL)
    k['paint'].cyl((3.0, 0, -.4), (3.0, 0, -.98), .27, 40, ASH, ch=.03); k['metal'].lathe([((3.0, 0, -.98), .24), ((3.0, 0, -1.04), .22), ((3.0, 0, -1.04), .16)], (0, 0, -1), 40, STEEL)
    dish(k, (2.95, 1.30, -.20), (.25, .75, .65), .40); k['metal'].tube([(2.95, .45, -.05), (2.95, .9, -.12), (2.95, 1.24, -.18)], .028, 10, STEEL)
    for y in (.6, .85, 1.05): k['paint'].box((2.95, y, -.09 - (y - .6) * .13), (.10, .03, .10), None, GREY, .2)


def ring(k, S):
    """Centrifuge: sixteen pressure segments on four lift spokes. Built at the origin, moved by its node."""
    R, ax, ra = 2.02, .235, .165; c = np.linspace(0, TAU, 721)

    def fn(u, v):
        e = 3.6; s, q = np.sin(c), np.cos(c); p = np.stack([np.sign(q) * np.abs(q) ** (2 / e) * ax, np.sign(s) * np.abs(s) ** (2 / e) * ra], 1); L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]); L /= L[-1]
        x = np.interp(v, L, p[:, 0]); r = R + np.interp(v, L, p[:, 1]); a = u * TAU; return np.stack([x, r * np.sin(a), r * np.cos(a)], -1)
    T = Surf(fn, lambda u: np.stack([0 * u, R * np.sin(u * TAU), R * np.cos(u * TAU)], -1), 480, 96); T.skin(k['paint'], -.010, 192, 28, DARK)
    n = 16
    for i in range(n):
        a, b = (i + .055) / n, (i + .945) / n; m = (a + b) / 2; feature = i % 4 == 0
        for j in range(4): plates(k, T, (a, b, j / 4 + (.0), (j + 1) / 4), rng, stop=(.15, .36), h=(.008, .024), gap=.007, tone=hull_tone, open_=.11 if not feature else .04)
        for v in (.0, .5):                                  # panes on both faces, in two short rows
            for du in (-.21, .21): windows(k, T, m + du * (b - a), v + .001, 6, du=.052, size=(.030, .058), h=.026, lit=.78, rng=rng)
        on(T, m, .25, .02, (.26, .05, .20), k['paint'], [ASH, SLATE, BONE][i % 3], 0, .2); on(T, m + .012, .25, .07, (.08, .03, .12), k['metal'], STEEL, 0, .2)
        # collar between segments, with bolts and a flexible sleeve
        for w, h, t in ((.052, .036, ASH), (.020, .052, SLATE)):
            q = i / n; vs = np.linspace(0, 1, 49); lo, hi = q - w / 2 / T.Lu, q + w / 2 / T.Lu
            lo, hi = lo % 1, hi % 1
            if hi < lo: continue
            T.plate(k['paint'], lo, hi, 0, .9999, h, h + .01, t, rng, ch=.006, step=.05)
        for v in np.linspace(0, 1, 14, endpoint=False): on(T, (i / n + .0035) % 1, v, .034, (.012, .010, .012), k['metal'], STEEL, 0, .2)
    for v, r, t in ((.68, .013, GREY), (.72, .009, BRONZE), (.82, .013, GREY), (.32, .008, STEEL), (.18, .008, STEEL)):       # pipe runs all the way round
        us = np.linspace(0, 1, 193)[:-1]; k['metal'].tube(T.at(us, np.full(192, v), .040 + .010 * (np.arange(192) % 12 < 2)), r, 6, t, closed=True)
    for i in range(4):
        a = i / 4 * TAU; d = np.array([0, math.sin(a), math.cos(a)]); t = np.array([0, math.cos(a), -math.sin(a)]); X = np.array([1, 0, 0.])
        k['paint'].tube([d * .55, d * 1.82], .092, 24, BONE)
        for r in np.linspace(.70, 1.72, 8): k['paint'].lathe([(d * (r - .022), .092), (d * (r - .016), .108), (d * (r + .016), .108), (d * (r + .022), .092)], d, 28, [ASH, SLATE][int(r * 10) % 2])
        for r in np.linspace(.78, 1.64, 7): k['warm'].box(d * r - X * .093, (.004, .036, .030), [X, d, t], (1, 1, 1), .05)
        for s in (-1, 1):                                  # stay truss either side of the lift
            k['metal'].tube([d * .62 + t * s * .16, d * 1.86 + t * s * .30], .014, 7, STEEL); pts = np.linspace(.66, 1.82, 10)
            for q in range(9): r0, r1 = pts[q], pts[q + 1]; w = lambda r: .16 + (r - .62) / 1.24 * .14; k['metal'].tube([d * r0 + t * s * (.09 if q % 2 else w(r0)), d * r1 + t * s * (w(r1) if q % 2 else .09)], .007, 5, GREY)
        k['paint'].box(d * 1.80, (.40, .10, .42), [X, d, t], ASH, .2); k['paint'].box(d * .60, (.34, .12, .32), [X, d, t], SLATE, .2)
        k['metal'].tube([d * .6 + X * .10, d * 1.2 + X * .115, d * 1.85 + X * .11], .012, 7, BRONZE)
    B = drum(-.27, .27, .56); B.skin(k['paint'], -.01, 8, 72, DARK); armour(k, B, 2, around=8, stop=(.14, .3), tone=dark_tone, open_=.18)
    for x in (-.28, .28): k['paint'].lathe([((x - .03, 0, 0), .50), ((x - .025, 0, 0), .59), ((x + .025, 0, 0), .59), ((x + .03, 0, 0), .50)], (1, 0, 0), 72, ASH); k['metal'].lathe([((x * 1.12, 0, 0), .50), ((x * 1.12, 0, 0), .42)], (math.copysign(1, x), 0, 0), 72, STEEL)


def spine(k, S):
    X = np.array([1, 0, 0.])
    for x0, x1, r in ((1.66, 2.55, .40), (.40, .98, .40)): D = drum(x0, x1, r); D.skin(k['paint'], -.01, 12, 60, DARK); armour(k, D, 3, around=6, stop=(.14, .30), tone=hull_tone, open_=.22)
    # open truss with everything hung on it
    x0, x1, q, n = -3.55, .45, .36, 14; c = [(q, q), (q, -q), (-q, -q), (-q, q)]; P = lambda x, i: np.array([x, *c[i % 4]])
    for i in range(4): k['metal'].tube([P(x0, i), P(x1, i)], .026, 8, STEEL); k['metal'].tube([P(x0, i) * (1, .86, .86), P(x1, i) * (1, .86, .86)], .012, 6, [BRONZE, GREY][i % 2])
    for j in range(n + 1):
        x = x0 + (x1 - x0) * j / n
        for i in range(4):
            k['metal'].tube([P(x, i), P(x, i + 1)], .015, 6, STEEL); k['paint'].box(P(x, i), (.075, .075, .075), None, GREY, .3)
            if j < n: k['metal'].tube([P(x, i + j % 2), P(x + (x1 - x0) / n, i + 1 - j % 2)], .010, 5, STEEL)
    k['paint'].tube([(x0, 0, 0), (x1, 0, 0)], .15, 28, SLATE)
    for x in np.arange(x0 + .1, x1, .19): k['paint'].lathe([((x, 0, 0), .15), ((x + .01, 0, 0), .175), ((x + .05, 0, 0), .175), ((x + .06, 0, 0), .15)], X, 32, [ASH, GREY, BONE][int(rng.integers(3))])
    for a in np.arange(6) / 6 * TAU: k['metal'].tube([(x0, .20 * math.sin(a), .20 * math.cos(a)), (x1, .20 * math.sin(a), .20 * math.cos(a))], .012, 6, [BRONZE, STEEL, GREY][int(a * 3) % 3])
    # tanks in quilted foil, held by bands and struts
    for row, xa in enumerate((-1.62, -3.18)):
        for i in range(4):
            a = math.radians(45 + 90 * i); d = np.array([0, math.sin(a), math.cos(a)]); o = d * .83; r, L = .305, 1.30; pr = [(o + X * (xa + r * (1 - math.cos(t)) * .8), max(r * math.sin(t), .004)) for t in np.linspace(.02, math.pi / 2, 9)]
            pr += [(o + X * (xa + L - r * (1 - math.sin(t)) * .8 - 0), 0) for t in ()] ; end = [(o + X * (xa + L - r * (1 - math.cos(t)) * .8), max(r * math.sin(t), .004)) for t in np.linspace(math.pi / 2, .02, 9)]
            k['foil'].lathe(pr + end, X, 56, (.66, .55, .40) if (i + row) % 3 else (.60, .59, .56))
            for x in (.22, .50, .80, 1.08): k['paint'].lathe([(o + X * (xa + x - .022), r), (o + X * (xa + x - .018), r + .016), (o + X * (xa + x + .018), r + .016), (o + X * (xa + x + .022), r)], X, 48, GREY); k['metal'].tube([d * .46 + X * (xa + x), o - d * r * .96 + X * (xa + x)], .020, 7, STEEL)
            t = np.cross(X, d); k['metal'].tube([o + d * (r + .02) + X * (xa + .10), o + d * (r + .03) + X * (xa + .6), o + d * (r + .02) + X * (xa + 1.2)], .011, 6, BRONZE); k['paint'].box(o + d * (r + .015) + X * (xa + .65), (.24, .05, .13), [X, d, t], ASH, .2)
            for x in (.02, L - .02): k['metal'].cyl(o + X * (xa + x - .03), o + X * (xa + x + .03), .06, 16, STEEL, ch=.01)
    # pallets, boxes and a folded arm between tanks and ring
    for i in range(4):
        for x in (-.12, .12): d = np.array([0, *c[i]]) / np.hypot(*c[i]); k['paint'].box((x - .05, *(d[1:] * .60)), (.20, .13, .20), [X, d, np.cross(X, d)], [BONE, SLATE, ASH, WHITE][(i + int(x > 0)) % 4], .15); k['metal'].box((x - .05, *(d[1:] * .69)), (.12, .03, .09), [X, d, np.cross(X, d)], STEEL, .2)
    arm = np.array([(.10, .52, .34), (.05, .74, .52), (-.75, .98, .72), (-.78, 1.02, .74), (-1.55, .86, .86), (-1.68, .80, .86)]); k['paint'].tube(arm, .030, 12, WHITE)
    for p in arm[1:-1]: k['paint'].cyl(p - np.array([0, .05, 0]), p + np.array([0, .05, 0]), .048, 18, GREY, ch=.008)
    for s in (-1, 1): k['metal'].box(arm[-1] + (-.05, 0, s * .03), (.10, .02, .015), None, STEEL, .2)


def radiators(k, S):
    """four ribbed wings in an X, edge-on to the reactor's heat"""
    X = np.array([1, 0, 0.])
    for i in range(4):
        a = math.radians(45 + 90 * i); d = np.array([0, math.sin(a), math.cos(a)]); t = np.cross(X, d); f = [X, d, t]; x = -4.18
        k['metal'].tube([d * .3 + X * x, d * 2.34 + X * x], .030, 10, STEEL); k['paint'].box(d * .60 + X * x, (.92, .10, .11), f, SLATE, .2)
        for j in range(4):
            c = d * (.84 + j * .43) + X * x; tone = np.array(BONE) * rng.uniform(.82, 1.0); k['paint'].box(c, (.96, .395, .022), f, tone, .2)
            for q in np.linspace(-.44, .44, 19): k['paint'].box(c + X * q, (.012, .375, .040), f, tone * .80, .2)
            for s in (-1, 1): k['paint'].box(c + d * s * .205, (.98, .022, .052), f, GREY, .2); k['metal'].tube([c + d * s * .16 - X * .47 + t * .024, c + d * s * .16 + X * .47 + t * .024], .007, 5, BRONZE)
            k['paint'].box(c, (.10, .40, .075), f, ASH, .2)
        k['paint'].box(d * 2.36 + X * x, (.99, .04, .07), f, RUST, .2)


def stern(k, S):
    X = np.array([1, 0, 0.]); c = np.array([-4.95, 0, 0.])
    D = drum(-4.86, -3.50, .52, .46); D.skin(k['paint'], -.012, 18, 72, DARK); armour(k, D, 4, around=6, stop=(.16, .38), tone=dark_tone, open_=.24)
    # shadow shield
    k['paint'].lathe([(c + X * .10, .50), (c + X * .10, .92), (c + X * .05, 1.02), (c - X * .03, 1.04), (c - X * .07, 1.00), (c - X * .10, .52)], X, 96, ASH)
    for q in ring_pts(X, 1, 24): k['paint'].box(c + X * .115 + q * .73, (.03, .40, .035), [X, q, np.cross(X, q)], SLATE, .2)
    for r in (.62, .86): k['metal'].tube([c + X * .125 + q for q in ring_pts(X, r, 96)], .012, 6, BRONZE, closed=True)
    E = drum(-5.72, -5.02, .62, .74); E.skin(k['paint'], -.012, 12, 84, DARK); armour(k, E, 2, around=9, stop=(.14, .34), tone=dark_tone, open_=.30, h=(.012, .04))
    k['paint'].lathe([((-5.72, 0, 0), .63), ((-5.80, 0, 0), .60), ((-5.82, 0, 0), .10)], (-1, 0, 0), 84, GREY)
    for q in ring_pts(X, .72, 4): d = q / np.linalg.norm(q); rcs(k, np.array([-5.30, 0, 0]) + d * .73, d, X)
    for i in range(3):
        a = math.radians(90 + 120 * i); o = np.array([0, .335 * math.sin(a), .335 * math.cos(a)]); M = -X; b = o + X * -5.80
        th = lambda s: .085 + .215 * (s ** .55); L = 1.02
        k['metal'].cyl(b + X * .02, b - X * .16, .13, 28, GREY, ch=.02); k['metal'].lathe([(b - X * .14, .12), (b - X * .20, .085), (b - X * .24, .085)], M, 40, STEEL)
        k['metal'].lathe([(b - X * (.24 + s * L), th(s)) for s in np.linspace(0, 1, 16)], M, 128, (.30, .27, .25), rib=.035)                 # fluted cooling jacket
        k['metal'].lathe([(b - X * (.24 + s * L), th(s) * .95 - .002) for s in np.linspace(0, 1, 16)], M, 64, (.10, .095, .09), flip=True)
        k['metal'].lathe([(b - X * (.24 + L), th(1)), (b - X * (.265 + L), th(1) + .002), (b - X * (.265 + L), th(1) * .95), (b - X * (.24 + L), th(1) * .945)], M, 96, STEEL)
        for s in (.10, .28, .52, .78): k['metal'].lathe([(b - X * (.24 + s * L - .012), th(s) - .004), (b - X * (.24 + s * L - .010), th(s) + .020), (b - X * (.24 + s * L + .010), th(s) + .021), (b - X * (.24 + s * L + .012), th(s))], M, 64, GREY)
        k['metal'].tube([b - X * (.24 + .28 * L) + q for q in ring_pts(X, th(.28) + .045, 48)], .022, 8, BRONZE, closed=True)
        for q in ring_pts(X, 1, 5): k['metal'].tube([b + q * .13, b - X * .18 + q * .19, b - X * .36 + q * .235, b - X * (.24 + .28 * L) + q * (th(.28) + .05)], .014, 7, [STEEL, BRONZE][int(rng.integers(2))])
        for q in ring_pts(X, 1, 3): k['metal'].tube([b + q * .22 + X * .01, b - X * .42 + q * (th(.2) + .03)], .017, 8, STEEL)
        for _ in range(16): q = ring_pts(X, 1, 24)[int(rng.integers(24))]; k['paint'].box(b - X * rng.uniform(.02, .16) + q * rng.uniform(.13, .19), rng.uniform(.03, .08, 3), None, [GREY, SLATE, ASH][int(rng.integers(3))], .2)
        n = len(S['engine'].v); s = .55; S['engine'].add([b - X * (.24 + s * L)] + [b - X * (.24 + s * L) + q for q in ring_pts(X, th(s) * .94, 48)], [(0, 1 + j, 1 + (j + 1) % 48) for j in range(48)] , [(.5, .5)] + [(.5 + .5 * math.cos(j / 48 * TAU), .5 + .5 * math.sin(j / 48 * TAU)) for j in range(48)], (1, 1, 1))
    for _ in range(60):
        a = rng.uniform(0, TAU); r = rng.uniform(.1, .56); k['paint'].box((-5.84, r * math.sin(a), r * math.cos(a)), rng.uniform(.03, .11, 3), None, [GREY, SLATE, ASH][int(rng.integers(3))], .2)


def lights(k, S):
    for n, p in (('red', (5.86, .02, -.735)), ('green', (5.86, .02, .735)), ('white', (-4.95, 1.06, 0)), ('white', (-4.95, -1.06, 0)), ('red', (5.0, .74, 0))):
        p = np.array(p, float); S[n].cyl(p - (0, .012, 0), p + (0, .012, 0), .020, 14); k['paint'].box(p - (0, .02, 0), (.06, .02, .06), None, GREY, .2)
    for a, b in (((4.4, .74, .2), (4.55, 1.55, .2)), ((4.25, .74, -.25), (4.33, 1.35, -.25)), ((5.3, -.62, .3), (5.65, -1.25, .3))): k['metal'].tube([a, b], [.010, .004], 6, STEEL)


def finish(k, S, fast):
    col, mr, nrm = K.sheet(); fo = K.crinkle(); P = materials.pbr
    M = dict(paint=K.textured('ship_paint', (1, 1, 1), .47, 0, col, mr, nrm, 1.0), metal=K.textured('ship_metal', (1, 1, 1), .36, 1), foil=K.textured('ship_foil', (1, 1, 1), .30, 1, nrm=fo, strength=.55),
             warm=P('glow_window', '#ffe2b4', .4, emit=('#ffc27a', 3.2)), glass=P('ship_glass', '#06080c', .06, .0))
    G = dict(port=P('glow_port', '#fff0d8', .4, emit=('#ffcf94', 6)), engine=P('glow_engine', '#101820', .5, emit=('#5aa8ff', 3)), red=P('glow_red', '#330000', .4, emit=('#ff2a1a', 9)), green=P('glow_green', '#003300', .4, emit=('#25ff6a', 7)), white=P('glow_white', '#eeeeee', .4, emit=('#ffffff', 12)))
    root = lib.empty('ship'); wheel = lib.empty('dyn_ring', (1.32, 0, 0), parent=root); lib.empty('anchor_port', (3.0, 0, 1.12), parent=root); obs = {}
    for group, par, kit in (('hull', root, k['hull']), ('ring', wheel, k['ring'])):
        for m, s in kit.items():
            if s.n: obs[group, m] = s.mesh(f'{group}_{m}', M[m], par, uvs=m in ('paint', 'foil'))
    for n, s in S.items():
        if n == 'name': s.mesh('ship_name', P('ship_name', '#111111', .5), root)
        elif s.n: s.mesh(f'glow_{n}', G[n], root, uvs=False)
    if not fast:
        import bake; bake.device()
        for (g, m), ob in obs.items():
            if m in ('paint', 'metal', 'foil'): K.bake_ao(ob, [o for (gg, mm), o in obs.items() if gg == g]); print('ao', g, m, flush=True)
    for o in bpy.data.objects:
        if o.type == 'MESH' and o.data.color_attributes and not o.name.startswith(('hull_paint', 'hull_metal', 'hull_foil', 'ring_paint', 'ring_metal', 'ring_foil')):
            while o.data.color_attributes: o.data.color_attributes.remove(o.data.color_attributes[0])
    return root


if __name__ == '__main__':
    fast = '--fast' in sys.argv; bpy.ops.wm.read_factory_settings(use_empty=True)
    k = dict(hull=new_kit(), ring=new_kit()); S = {n: Soup() for n in ('port', 'engine', 'red', 'green', 'white')}
    bow(k['hull'], S); hub(k['hull'], S); ring(k['ring'], S); spine(k['hull'], S); radiators(k['hull'], S); stern(k['hull'], S); lights(k['hull'], S)
    finish(k, S, fast); build.report()
    raw = os.path.join(CACHE, 'ship-raw.glb')
    for o in bpy.data.objects: o.hide_render = False; o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=raw, export_format='GLB', use_selection=True, export_yup=True, export_extras=False, export_animations=False, export_normals=True, export_tangents=False, export_vertex_color='ACTIVE', export_all_vertex_colors=False)
    out = os.path.join(ASSETS, 'ship.glb'); build.OPT = build.OPT.replace('/^(NORMAL|TEXCOORD_1)$/', '/^(POSITION|NORMAL|COLOR_0)$/').replace('quantizeNormal: 10', 'quantizePosition: 14, quantizeColor: 8, quantizeNormal: 10')
    build.optimise(raw, out); print('raw', os.path.getsize(raw) // 1024, 'KB  final', os.path.getsize(out) // 1024, 'KB')
