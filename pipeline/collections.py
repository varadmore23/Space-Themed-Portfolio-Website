"""Turntable, record crate, manga shelf and the miniature Webb telescope. build.py calls build(ctx).

Sleeves, records and books are not here: src/collections builds them from content/ at runtime and places them
from `anchor_crate` and `anchor_shelf` (inner left, floor, inner front).

NOTE this file is named `collections.py`. It is only ever imported as part of the pipeline by path (see build.py),
never by putting this folder ahead of the standard library, whose own `collections` module Python needs.
"""
import math
import random
from mathutils import Matrix
import lib as L

DEG = math.pi / 180


def build(ctx):
    turntable(ctx)
    crate(ctx)
    shelf(ctx)
    easel(ctx)
    webb(ctx)


# ---------- turntable ----------
def turntable(ctx):
    g = ctx.M.get
    o = ctx.obj['turntable']
    X, Y, Z = o['pos']
    W, _, D = o['size']
    px, py, pz = o['platterCenter']
    R = o['platterRadius']
    foot, top = .018, .080            # heights above the desk

    for sx in (-1, 1):
        for sz in (-1, 1):
            p = (X + sx * (W / 2 - .042), Y, Z + sz * (D / 2 - .042))
            L.cyl('stat_tt_foot', .021, .006, (p[0], Y + .003, p[2]), g('rubber'), segs=28)
            L.cyl('stat_tt_foot_ring', .024, .013, (p[0], Y + .0125, p[2]), g('aluminium'), segs=28, r2=.026)
    L.plate('stat_tt_plinth', L.rrect(W, D, .016), top - foot - .008, (X, Y + (top + foot - .008) / 2, Z), g('enamel_dark'), axis='y', bevel=.002, bsegs=2)
    L.plate('stat_tt_top', L.rrect(W - .003, D - .003, .0145), .007, (X, Y + top - .0038, Z), g('anodised'), axis='y', bevel=.0012, bsegs=2)
    L.plate('stat_tt_well', L.circle(R + .008, 72), .0016, (px, Y + top + .0002, pz), g('gasket'), axis='y', bevel=.0004)
    for sx in (-1, 1):
        for sz in (-1, 1):
            L.screw((X + sx * (W / 2 - .014), Y + top, Z + sz * (D / 2 - .014)), g('screw'), r=.003, axis='y', name='stat_tt_screw')

    # strobe lamp housing beside the rim, adapter puck, a plain speed selector disc
    L.cyl('stat_tt_strobe', .0105, .026, (X - W / 2 + .03, Y + top + .012, Z + D / 2 - .034), g('aluminium'), segs=28)
    L.box('stat_tt_strobe_slot', (.010, .008, .003), (X - W / 2 + .038, Y + top + .016, Z + D / 2 - .042), g('gasket'), bevel=.0004, rot=(0, 45, 0))
    ax, az = X + W / 2 - .030, Z + D / 2 - .036
    L.lathe('stat_tt_adapter', [(.019, 0), (.019, .0045), (.0165, .0068), (.006, .0072), (.0045, .0072), (.0045, .001)], (ax, Y + top, az), g('aluminium'), segs=40)

    # platter
    base_y = top + .004
    h = (py - Y) - base_y
    dyn = L.empty('dyn_platter', (px, Y + base_y, pz))
    rim = h - .003
    L.lathe('platter', [(R - .012, 0), (R - .003, 0), (R - .0004, .003), (R, .0045), (R, rim - .003), (R - .0012, rim - .0008), (R - .003, rim), (R - .0095, rim), (R - .010, rim - .0014), (0, rim - .0014)],
            (0, 0, 0), g('aluminium'), segs=120, parent=dyn)
    # strobe dots: three rows of small square studs standing off the rim
    vs, fs = [], []
    for row, n in enumerate((190, 180, 170)):
        y = .0085 + row * .0056
        for i in range(n):
            a = 2 * math.pi * i / n
            da, dy, r1 = .0011 / R, .0012, R + .0005
            b = len(vs)
            for s, t in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
                vs.append((r1 * math.sin(a + s * da), y + t * dy, r1 * math.cos(a + s * da)))
            fs.append((b, b + 1, b + 2, b + 3))
    L.mesh('platter_dots', vs, fs, g('gasket'), parent=dyn)
    # rubber mat: broad ribs and a dished label area
    m0 = rim - .0012
    prof = [(R - .0112, m0), (R - .0112, m0 + .0030), (R - .0128, m0 + .0040)]
    r = R - .016
    while r > .058:
        prof += [(r, m0 + .0040), (r - .0010, m0 + .0027), (r - .0024, m0 + .0027), (r - .0034, m0 + .0040)]
        r -= .0068
    prof += [(.052, m0 + .0040), (.0505, m0 + .0024), (.004, m0 + .0024)]
    L.lathe('platter_mat', prof, (0, 0, 0), g('rubber'), segs=84, parent=dyn)
    for k in range(3):  # three moulded marks make a turn of the platter readable
        a = k * 120
        L.box('platter_mark', (.0032, .0007, .030), (math.sin(a * DEG) * .124, m0 + .0041, math.cos(a * DEG) * .124), g('page_edge'), bevel=.0002, segs=1, rot=(0, a, 0), parent=dyn)
    L.lathe('platter_spindle', [(.0036, m0), (.0036, m0 + .0125), (.0030, m0 + .0150), (.0016, m0 + .0165), (0, m0 + .0168)], (0, 0, 0), g('steel'), segs=20, parent=dyn)
    L.join_children(dyn)

    # tonearm, parked on its rest at the right
    tx, tz = X + W / 2 - .066, pz - .098
    L.cyl('stat_tt_arm_deck', .036, .007, (tx, Y + top + .0035, tz), g('aluminium_dark'), segs=48)
    L.lathe('stat_tt_arm_post', [(.024, 0), (.024, .010), (.0185, .013), (.0185, .032), (.016, .035), (0, .035)], (tx, Y + top + .007, tz), g('aluminium'), segs=40)
    for k in range(3):
        a = 2 * math.pi * k / 3 + .5
        L.screw((tx + .0295 * math.cos(a), Y + top + .007, tz + .0295 * math.sin(a)), g('screw'), r=.0026, axis='y', name='stat_tt_arm_screw')
    rz = tz + .145
    L.cyl('stat_tt_rest_post', .0036, .040, (tx + .0005, Y + top + .020, rz), g('steel'), segs=18)
    L.tube('stat_tt_rest_fork', [(tx - .0085, Y + top + .061, rz), (tx - .0075, Y + top + .049, rz), (tx, Y + top + .0425, rz), (tx + .0075, Y + top + .049, rz), (tx + .0085, Y + top + .061, rz)], .0021, g('black_plastic'), segs=10)

    ay = top + .0525
    arm = L.empty('dyn_tonearm', (tx, Y + ay, tz))
    L.box('arm_gimbal', (.020, .022, .020), (0, 0, 0), g('aluminium_dark'), bevel=.003, parent=arm)
    for s in (-1, 1):
        L.box('arm_yoke', (.0045, .032, .013), (s * .0145, -.002, 0), g('aluminium'), bevel=.0015, parent=arm)
        L.cyl('arm_pin', .0034, .004, (s * .018, 0, 0), g('brass'), axis='x', segs=16, bevel=.0005, parent=arm)
    L.box('arm_yoke_base', (.034, .004, .015), (0, -.0165, 0), g('aluminium'), bevel=.001, parent=arm)
    tube = [(0, 0, .006), (0, 0, .070), (-.0035, -.0004, .110), (-.0012, -.001, .150), (.002, -.003, .176), (0, -.006, .196)]
    L.tube('arm_tube', tube, .0040, g('steel'), segs=16, per=8, parent=arm)
    L.cyl('arm_collar', .0056, .012, (.0004, -.0055, .194), g('aluminium_dark'), axis='z', segs=20, rot=(8, 0, 0), parent=arm)
    L.plate('arm_shell', [(-.0075, -.024), (.0075, -.024), (.0085, -.004), (.0055, .013), (-.0055, .013), (-.0085, -.004)], .0024, (0, -.009, .214), g('black_plastic'), axis='y', bevel=.0006, rot=(8, 0, 0), parent=arm)
    L.box('arm_cartridge', (.0125, .010, .018), (0, -.0155, .218), g('ink'), bevel=.0014, rot=(8, 0, 0), parent=arm)
    L.box('arm_stylus', (.0065, .0045, .011), (0, -.0215, .2225), g('cable_red'), bevel=.0010, rot=(12, 0, 0), parent=arm)
    L.tube('arm_lift', [(.0075, -.0085, .220), (.0145, -.0070, .223), (.0205, -.0015, .226)], .0011, g('steel'), segs=8, parent=arm)
    L.cyl('arm_stub', .0046, .040, (0, 0, -.026), g('steel'), axis='z', segs=18, parent=arm)
    L.lathe('arm_weight', [(.0046, -.0145), (.0155, -.0145), (.0172, -.0125), (.0172, .0065), (.0160, .0078), (.0160, .0140), (.0046, .0145)], (0, 0, -.042), g('aluminium_dark'), segs=48, axis='z', parent=arm)
    L.join_children(arm)

    # smoked acrylic cover, hinged at the rear, authored closed and then opened 62 degrees
    hz = Z - D / 2 + .008
    for s in (-1, 1):
        hx = X + s * (W / 2 - .085)
        L.box('stat_tt_hinge', (.036, .026, .011), (hx, Y + top - .010, Z - D / 2 - .0055), g('black_plastic'), bevel=.0015)
        L.cyl('stat_tt_hinge_pin', .0052, .040, (hx, Y + top + .004, hz - .007), g('steel'), axis='x', segs=18)
    lid = L.empty('dyn_lid', (X, Y + top + .004, hz - .007), rot=(-62, 0, 0))
    lw, ld, lh, t = W - .006, D - .006, .062, .0030
    ac = g('acrylic_smoked')
    L.plate('lid_top', L.rrect(lw, ld, .010), t, (0, lh, ld / 2 + .004), ac, axis='y', bevel=.0010, bsegs=2, parent=lid)
    L.box('lid_front', (lw - .018, lh - t, t), (0, lh / 2 - t / 2 + .001, ld + .004 - t / 2), ac, bevel=.0006, segs=1, parent=lid)
    L.box('lid_back', (lw - .018, lh - t - .010, t), (0, lh / 2 - t / 2 + .006, .004 + t / 2), ac, bevel=.0006, segs=1, parent=lid)
    for s in (-1, 1):
        L.box('lid_side', (t, lh - t, ld - .018), (s * (lw / 2 - t / 2), lh / 2 - t / 2 + .001, ld / 2 + .004), ac, bevel=.0006, segs=1, parent=lid)
        L.box('lid_clip', (.030, .014, .006), (s * (W / 2 - .085), .008, .002), g('black_plastic'), bevel=.0012, parent=lid)
    L.join_children(lid)


# ---------- crate ----------
def crate(ctx):
    g = ctx.M.get
    X, Y, Z = ctx.obj['crate']['pos']
    W, _, D = ctx.obj['crate']['size']
    t, rear, front, lift = .012, .252, .150, .008
    ply = ctx.M.pbr('crate_ply', '#94774f', .6, 0, 'brushed', normal=.6)
    end = ctx.M.pbr('crate_ply_edge', '#6b5236', .75, 0, 'brushed', normal=.6)
    # side panels fall from back to front, with a routed hand-hold
    prof = [(-D / 2, .0), (D / 2, 0), (D / 2, rear - .012), (D / 2 - .012, rear), (.050, rear), (-.030, rear - .020), (-D / 2 + .045, front + .012), (-D / 2 + .010, front), (-D / 2, front - .010)]
    hole = L.move(L.rrect(.095, .028, .0139, 8), .095, rear - .040)[::-1]
    for s in (-1, 1):
        L.plate('stat_crate_side', prof, t, (X + s * (W / 2 - t / 2), Y + lift, Z), ply, holes=[hole], axis='x', bevel=.0016, bsegs=2)
    L.box('stat_crate_back', (W - 2 * t, rear - .006, t), (X, Y + lift, Z - D / 2 + t / 2), ply, bevel=.0014, origin='bottom')
    L.box('stat_crate_front', (W - 2 * t, front, t), (X, Y + lift, Z + D / 2 - t / 2), ply, bevel=.0014, origin='bottom')
    L.box('stat_crate_floor', (W - 2 * t, .006, D - 2 * t), (X, Y + lift + .003, Z), end, bevel=0)
    L.box('stat_crate_felt', (W - 2 * t - .004, .0016, D - 2 * t - .004), (X, Y + lift + .0068, Z), g('felt'), bevel=0)
    # box joints: end grain showing at each front corner
    for s in (-1, 1):
        for k in range(4):
            L.box('stat_crate_finger', (t - .001, .0185, .0008), (X + s * (W / 2 - t / 2), Y + lift + .020 + k * .0365, Z + D / 2 + .0002), end, bevel=0)
    # rubber feet, folded aluminium corners, a card holder on the front
    for sx in (-1, 1):
        for sz in (-1, 1):
            L.cyl('stat_crate_foot', .011, lift, (X + sx * (W / 2 - .026), Y + lift / 2, Z + sz * (D / 2 - .026)), g('rubber'), segs=18)
        for hh, zz in ((front, Z + D / 2), ):
            for yy in (.016, hh - .034):
                L.box('stat_crate_corner_f', (.026, .024, .0012), (X + sx * (W / 2 - .0125), Y + lift + yy + .010, zz + .0009), g('aluminium'), bevel=.0004, segs=1)
                L.box('stat_crate_corner_s', (.0012, .024, .026), (X + sx * (W / 2 + .0006), Y + lift + yy + .010, zz - .0125), g('aluminium'), bevel=.0004, segs=1)
                L.screw((X + sx * (W / 2 - .018), Y + lift + yy + .010, zz + .0015), g('screw'), r=.0024, name='stat_crate_screw', segs=10)
    L.box('stat_crate_label', (.074, .032, .0008), (X, Y + lift + .086, Z + D / 2 + .0006), g('paper'), bevel=0)
    for dy in (-.0175, .0175):
        L.box('stat_crate_holder', (.082, .0042, .0024), (X, Y + lift + .086 + dy, Z + D / 2 + .0012), g('brass_dark'), bevel=.0006, segs=1)
    for dx in (-.0395, .0395):
        L.box('stat_crate_holder', (.0042, .039, .0024), (X + dx, Y + lift + .086, Z + D / 2 + .0012), g('brass_dark'), bevel=.0006, segs=1)
    L.text('stat_crate_text', 'Records', .017, (X, Y + lift + .0855, Z + D / 2 + .0012), g('ink'), depth=.0002)
    L.empty('anchor_crate', (X - W / 2 + t, Y + lift + .0076, Z + D / 2 - t))


# ---------- wire easel behind the console, holds the one sleeve that is out ----------
def easel(ctx):
    """Matches the leaning pose in src/collections/vinyl.ts: foot at z + .028, 13 degrees back."""
    g = ctx.M.get
    x, y, z = ctx.obj['leaningSleeve']['pos']
    x -= .058; z += .028
    lean = math.tan(13 * DEG)
    back = lambda h: z - .0052 - h * lean
    r = .0019
    for s in (-1, 1):
        a = x + s * .070
        L.tube('stat_easel_wire', [(a, y + .013, z + .0075), (a, y + .0035, z + .0065), (a, y + .0021, z), (a, y + .0024, back(0) - .003), (a, y + .012, back(.012) - .0015), (a, y + .100, back(.100) - .0015), (x + s * .055, y + .172, back(.172) - .0015), (x + s * .030, y + .184, back(.184) - .0015), (x, y + .186, back(.186) - .0015)], r, g('brass'), segs=10, per=6)
    L.tube('stat_easel_leg', [(x - .030, y + .1845, back(.184) - .0020), (x - .036, y + .100, back(.184) - .034), (x - .040, y + .0060, back(.184) - .060), (x - .030, y + .0022, back(.184) - .062), (x, y + .0022, back(.184) - .062), (x + .030, y + .0022, back(.184) - .062), (x + .040, y + .0060, back(.184) - .060), (x + .036, y + .100, back(.184) - .034), (x + .030, y + .1845, back(.184) - .0020)], r, g('brass'), segs=10, per=7)


# ---------- manga shelf ----------
LIP = -.0032    # the brass rod is a nosing level with the board, so a volume slides straight out over it


def shelf(ctx):
    g = ctx.M.get
    X, Y, Z = ctx.obj['shelf']['pos']
    W, _, D = ctx.obj['shelf']['size']
    t, base = .012, .022
    wall = g('enamel_dark')
    # cheeks: one bent profile, low at the front so spines stay visible
    c = [(-D / 2, 0), (D / 2, 0), (D / 2, .236), (D / 2 - .010, .246), (.030, .246), (.006, .240), (-.030, .200), (-.062, .112), (-D / 2 + .008, .078), (-D / 2, .066)]
    slot = L.move(L.rrect(.060, .017, .0084, 6), .048, .208)[::-1]
    for s in (-1, 1):
        x = X + s * (W / 2 - t / 2)
        L.plate('stat_shelf_cheek', c, t, (x, Y, Z), wall, holes=[slot], axis='x', bevel=.0020, bsegs=2)
        L.plate('stat_shelf_trim', L.rrect(.150, .0045, .0020, 3), .0010, (X + s * (W / 2 + .0002), Y + .030, Z), g('aluminium'), axis='x', bevel=.0002)
        for zz in (-.078, .078):
            L.screw((X + s * W / 2, Y + .014, Z + zz), g('screw'), r=.0036, axis='x', rot=(0, 0, 0 if s > 0 else 180), name='stat_shelf_screw')
        # rail end cap
        L.cyl('stat_shelf_cap', .0085, .0060, (X + s * (W / 2 + .003), Y + base + LIP, Z + D / 2 - .012), g('brass'), axis='x', segs=28)
    L.box('stat_shelf_board', (W - 2 * t, .012, D - .010), (X, Y + base - .006, Z - .002), ctx.M.pbr('crate_ply', '#94774f', .6, 0, 'brushed', normal=.6), bevel=.0012)
    L.box('stat_shelf_apron', (W - 2 * t, .018, .006), (X, Y + .0095, Z + D / 2 - .016), wall, bevel=.0010)
    L.box('stat_shelf_back', (W - 2 * t, .170, .005), (X, Y + base + .085, Z - D / 2 + .0085), wall, bevel=.0008)
    L.tube('stat_shelf_stretcher', [(X - W / 2 + t, Y + .226, Z - D / 2 + .018), (X + W / 2 - t, Y + .226, Z - D / 2 + .018)], .0050, g('aluminium'), segs=16, smooth=False)
    # retaining rail: a brass rod low enough for a volume to be drawn out over it
    ry, rz = Y + base + LIP, Z + D / 2 - .012
    L.tube('stat_shelf_rail', [(X - W / 2, ry, rz), (X + W / 2, ry, rz)], .0036, g('brass'), segs=18, smooth=False)
    for x in (X - W / 2 + t + .0035, X + W / 2 - t - .0035):
        L.cyl('stat_shelf_collar', .0062, .007, (x, ry, rz), g('brass_dark'), axis='x', segs=20)
    L.empty('anchor_shelf', (X - W / 2 + t, Y + base, Z + D / 2 - .021))


# ---------- Webb ----------
S = .019            # metres of model per metre of telescope
FLAT = 1.32 * S     # segment, flat to flat
PITCH = FLAT * 1.018
ROC = 15.88 * S     # radius of curvature of the primary
MIRROR_Y = .110     # primary centre above the trunnion
REST_PITCH, REST_YAW = 1, -34
MIRROR_LEAN = 10
PALLET_HINGE, WING_X = .043, .0335     # also in src/collections/webb.ts


LAYER_Y, LAYER_GAP, LAYER_T = .0125, .0072, .0004     # first sheet above the trunnion, spacing, thickness


def _corners(k):
    """The six boom points that hold sunshield layer k (0 = sun side, the largest), as (x, z)."""
    f = 1 - k * .035
    hl, hw = 21.197 * S / 2 * f, 14.162 * S / 2 * f
    return [(.020 * f, hl), (-.020 * f, hl), (-hw, 0), (-.026 * f, -hl), (.026 * f, -hl), (hw, 0)]


def _kite(k):
    """Outline of layer k: corners joined by shallow catenary edges, as film under tension hangs between booms."""
    c, out = _corners(k), []
    for i, a in enumerate(c):
        b = c[(i + 1) % len(c)]
        ln = math.dist(a, b)
        nx, nz = (b[1] - a[1]) / ln, -(b[0] - a[0]) / ln
        if nx * (a[0] + b[0]) + nz * (a[1] + b[1]) > 0:
            nx, nz = -nx, -nz
        m = 26 if ln > .06 else 6
        for j in range(m):
            t = j / m
            s = 4 * t * (1 - t) * ln * .038
            out.append((a[0] + (b[0] - a[0]) * t + nx * s, a[1] + (b[1] - a[1]) * t + nz * s))
    return out


def _layer(k, mat, parent, rnd):
    """One closed sheet. Its only relief is the faint fan of tension lines at each boom point, under a fifth of the gap."""
    o, c = _kite(k), _corners(k)
    n, rings = len(o), 14
    fans = [(rnd.uniform(15, 25), rnd.uniform(0, 6.28)) for _ in c]
    top = LAYER_Y + k * LAYER_GAP

    def y(x, z):
        e = 0
        for (cx, cz), (w, p) in zip(c, fans):
            d = math.hypot(x - cx, z - cz)
            a = math.atan2(z - cz, x - cx) - math.atan2(-cz, -cx)
            a = math.atan2(math.sin(a), math.cos(a))
            e += math.sin(a * w + p) * min(1, d / .018) * math.exp(-d / .085) * .00060
        return top + e
    vs, fs = [], []
    for dy in (LAYER_T / 2, -LAYER_T / 2):
        vs.append((0, y(0, 0) + dy, 0))
        for i in range(1, rings + 1):
            t = (i / rings) ** .8
            vs += [(x * t, y(x * t, z * t) + dy, z * t) for x, z in o]
    base = 1 + rings * n
    for i in range(n):  # outline runs counter-clockwise seen from below
        j = (i + 1) % n
        fs += [(0, 1 + j, 1 + i), (base, base + 1 + i, base + 1 + j)]
        for r in range(rings - 1):
            a, b = 1 + r * n, 1 + (r + 1) * n
            fs += [(a + i, a + j, b + j, b + i), (base + a + i, base + b + i, base + b + j, base + a + j)]
        a = 1 + (rings - 1) * n
        fs.append((a + i, a + j, base + a + j, base + a + i))
    L.mesh(f'dyn_webb_layer_{k}', vs, fs, mat, parent=parent, angle=40)


def _segment(name, q, r, parent, mat, rnd, hinge=(0, 0, 0)):
    """One hexagon: spherical front, rolled edge, flat back. Its origin sits on the mirror surface."""
    R = FLAT / math.sqrt(3)
    cx, cy = 1.5 * (PITCH / math.sqrt(3)) * q, PITCH * (r + q / 2)
    cz = ROC - math.sqrt(ROC * ROC - cx * cx - cy * cy)
    # face the centre of curvature, then a fraction of a degree off, as a real alignment would be
    rx = math.degrees(math.atan2(cy, ROC - cz)) + rnd.gauss(0, .75)
    ry = -math.degrees(math.atan2(cx, ROC - cz)) + rnd.gauss(0, .75)
    vs = [(0, 0, 0)]
    fs = []
    per = 6 * 3
    z = lambda x, y: (x * x + y * y) / (2 * ROC * .8)

    def ring(k, dz, sph=True):
        b = len(vs)
        for i in range(6):
            a0, a1 = math.radians(60 * i), math.radians(60 * (i + 1))
            for j in range(3):
                t = j / 3
                x = R * k * (math.cos(a0) * (1 - t) + math.cos(a1) * t)
                y = R * k * (math.sin(a0) * (1 - t) + math.sin(a1) * t)
                vs.append((x, y, (z(x, y) if sph else 0) + dz))
        return b
    rings = [ring(.34, 0), ring(.68, 0), ring(.955, 0), ring(.985, -.00022), ring(1, -.0007), ring(1, -.0026, False), ring(.93, -.0032, False)]
    for i in range(per):
        fs.append((0, rings[0] + i, rings[0] + (i + 1) % per))
    for a, b in zip(rings, rings[1:]):
        for i in range(per):
            j = (i + 1) % per
            fs.append((a + i, b + i, b + j, a + j))
    fs.append(tuple(rings[-1] + i for i in reversed(range(per))))
    L.mesh(name, vs, fs, mat, (cx - hinge[0], cy + MIRROR_Y - hinge[1], cz - hinge[2]), (rx, ry, 0), parent=parent, angle=28)
    return cx, cy, cz


def webb(ctx):
    g = ctx.M.get
    X, Y, Z = ctx.obj['webb']['pos']
    rnd = random.Random(18)
    pedestal(ctx, X, Y, Z)

    # yoke that carries the trunnion
    top = Y + .146
    L.lathe('stat_webb_collar', [(.034, 0), (.034, .004), (.030, .007), (.020, .0085), (0, .0085)], (X, top, Z), g('brass'), segs=56)
    # everything above the collar turns together: the yoke has to follow the trunnion pins
    spin = L.empty('dyn_webb_spin', (X, top, Z), rot=(0, REST_YAW, 0))
    L.cyl('turntable', .0290, .0030, (0, .0092, 0), g('aluminium_dark'), segs=48, bevel=.0008, parent=spin)
    for s in (-1, 1):
        L.plate('yoke', [(-.011, -.014), (.011, -.014), (.0075, .012), (.004, .0155), (-.004, .0155), (-.0075, .012)], .0040, (s * .0305, .0215, 0), g('aluminium'), axis='z', bevel=.0008, rot=(0, 90, 0), parent=spin)
        L.cyl('knob', .0052, .0050, (s * .0345, .029, 0), g('brass'), axis='x', segs=24, parent=spin)
    L.join_children(spin)

    root = L.empty('dyn_webb', (0, .029, 0), rot=(REST_PITCH, 0, 0), parent=spin)

    # spacecraft bus, on the sun side
    foil, dark, alu = g('silver_foil'), g('graphite'), g('aluminium')
    L.box('bus', (.052, .016, .050), (0, 0, 0), g('aluminium_dark'), bevel=.0016, parent=root)
    L.cyl('bus_pin', .0034, .064, (0, 0, 0), g('steel'), axis='x', segs=18, parent=root)
    L.box('bus_panel', (.026, .0110, .0010), (0, -.0005, .0256), foil, bevel=.0003, segs=1, parent=root)
    L.lathe('bus_dish', [(.0012, 0), (.0040, .0012), (.0066, .0034), (.0062, .0034), (.0036, .0016), (0, .0010)], (.012, -.0085, -.012), alu, segs=24, rot=(180, 0, 0), parent=root)
    for i in range(3):  # solar array leaves, folded out toward the tail
        L.box('bus_array', (.050, .0010, .0195), (0, -.0068 - i * .0006, -.0365 - i * .0205), g('enamel_dark'), bevel=.0002, segs=1, rot=(3, 0, 0), parent=root)

    # five separate sheets with equal gaps, each held at its six corners by a spreader on the end of a boom.
    # They stay separate nodes: the live lamp shadow is cast by the top sheet alone (see src/collections/webb.ts).
    # tinted blue because everything it reflects is amber: the result on screen is neutral silver
    tint = ctx.M.pbr('foil_sunside', '#b9b3c9', .34, .75)
    silver = ctx.M.pbr('foil_membrane', '#aebfdd', .34, .75)
    for k in range(5):
        _layer(k, tint if k == 0 else silver, root, rnd)
    hl, hw = 21.197 * S / 2, 14.162 * S / 2
    lo, hi = LAYER_Y - .0032, LAYER_Y + 4 * LAYER_GAP + .0022
    # Deployment rig, driven by src/collections/webb.ts. The film itself is bent there, vertex by vertex, with the same hinges.
    H = PALLET_HINGE
    L.box('pallet_mid', (.024, .0030, 2 * H - .002), (0, lo - .0004, 0), dark, bevel=.0008, segs=1, parent=root)
    corners = list(zip(_corners(0), _corners(4)))
    for s, nm in ((1, 'fore'), (-1, 'aft')):
        n = L.empty(f'dyn_webb_pallet_{nm}', (0, lo, s * H), parent=root)
        L.box('pallet', (.024, .0030, hl - H), (0, -.0004, s * (hl - H) / 2), dark, bevel=.0008, segs=1, parent=n)
        L.cyl('hinge', .0022, .030, (0, -.0004, 0), alu, axis='x', segs=14, bevel=.0003, parent=n)
        w = .020 if s > 0 else .026
        L.box('pallet_bar', (2 * w + .003, .0024, .0036), (0, -.0002, s * (hl - H + .0006)), dark, bevel=.0006, segs=1, parent=n)
        for a, b in corners:
            if a[1] * s <= 0: continue
            g0 = 1 + .0014 / math.hypot(*a)
            L.tube('spreader', [(a[0] * g0, -.0006, a[1] * g0 - s * H), (b[0] * g0, hi - lo, b[1] * g0 - s * H)], .0010, alu, segs=8, smooth=False, parent=n)
        L.join_children(n)
    for s, nm in ((-1, 'left'), (1, 'right')):
        b = L.empty(f'dyn_webb_boom_{nm}', (s * .024, .004, 0), parent=root)
        L.tube('boom', [(0, 0, 0), (s * .038, lo - .0044, 0), (s * (hw - .023), lo - .004, 0)], lambda t: .0021 - .0007 * t, dark, segs=10, parent=b)
        L.join_children(b)
        a, c = [k for k in corners if k[0][1] == 0 and k[0][0] * s > 0][0]
        t = L.empty(f'dyn_webb_tip_{nm}', (a[0], lo, 0), parent=root)
        L.tube('spreader', [(s * .0014, -.0006, 0), (c[0] - a[0] + s * .0014, hi - lo, 0)], .0010, alu, segs=8, smooth=False, parent=t)
        L.join_children(t)

    # tower through the shield, instrument box and backplane
    L.tube('tower', [(0, .006, -.012), (0, MIRROR_Y - .056, -.016)], .0095, dark, segs=20, smooth=False, parent=root)
    # On this desk model the optics lean back on the tower. The flight telescope holds the mirror square to the shield;
    # the lean lets a seated visitor see the lamp in the gold and the lit top of the shield at the same time.
    p, lean = L.Vector((0, MIRROR_Y - .056, -.016)), Matrix.Rotation(-MIRROR_LEAN * DEG, 3, 'X')
    optics = L.empty('dyn_webb_optics', tuple(p - lean @ p), rot=lean, parent=root)
    L.box('instruments', (.056, .058, .034), (0, MIRROR_Y - .006, -.030), foil, bevel=.0024, parent=optics)
    L.box('instruments_rib', (.0585, .0040, .0350), (0, MIRROR_Y + .010, -.030), dark, bevel=.0008, segs=1, parent=optics)
    L.box('radiator', (.050, .0016, .040), (0, MIRROR_Y + .0245, -.034), g('enamel'), bevel=.0004, segs=1, rot=(-10, 0, 0), parent=optics)

    cells = [(q, r) for q in range(-2, 3) for r in range(-2, 3) if 0 < max(abs(q), abs(r), abs(q + r)) <= 2]
    assert len(cells) == 18
    cells.sort(key=lambda c: (max(abs(c[0]), abs(c[1]), abs(c[0] + c[1])), math.atan2(c[1] + c[0] / 2, c[0])))
    R = FLAT / math.sqrt(3)
    # three segments either side sit on wings that fold back, as they did inside the fairing
    wings = {s: ((s * WING_X, MIRROR_Y, -.0065), L.empty(f'dyn_webb_wing_{nm}', (s * WING_X, MIRROR_Y, -.0065), parent=optics)) for s, nm in ((-1, 'left'), (1, 'right'))}
    for i, (q, r) in enumerate(cells):
        hp, par = wings[1 if q > 0 else -1] if abs(q) == 2 else ((0, 0, 0), optics)
        cx, cy, cz = _segment(f'dyn_webb_segment_{i:02d}', q, r, par, g('gold'), rnd, hp)
        at = lambda dz: (cx - hp[0], cy + MIRROR_Y - hp[1], cz + dz - hp[2])
        L.plate('backplate', L.ngon(6, R * .80), .0016, at(-.0068), dark, bevel=.0003, parent=par)
        L.cyl('actuator', .0022, .0040, at(-.0046), alu, axis='z', segs=8, bevel=0, parent=par)
    for x in (-.0222, .0222):
        L.box('rib', (.0030, .092, .0055), (x, MIRROR_Y, -.0082 + (x * x) / (2 * ROC)), dark, bevel=.0006, segs=1, parent=optics)
    for s, (hp, par) in wings.items():
        L.box('rib', (.0030, .068, .0055), (s * .0445 - hp[0], 0, -.0082 + .0445 ** 2 / (2 * ROC) - hp[2]), dark, bevel=.0006, segs=1, parent=par)
        for yy in (-.022, .022): L.cyl('wing_hinge', .0019, .010, (0, yy, 0), alu, segs=12, bevel=.0003, parent=par)
    for yy in (-.034, 0, .034):
        L.box('rib_h', (.062, .0030, .0045), (0, MIRROR_Y + yy, -.0100), dark, bevel=.0006, segs=1, parent=optics)
    # the middle position holds no mirror, only the slim baffle light passes back through
    L.cyl('baffle', .0050, .026, (0, MIRROR_Y, .006), g('gasket'), axis='z', segs=20, r2=.0034, parent=optics)

    # secondary mirror on three struts, one up and two 150 degrees either side of it
    sz = 7.17 * S
    tripod = L.empty('dyn_webb_tripod', (0, MIRROR_Y, .001), parent=optics)
    for a in (90, 90 + 150, 90 - 150):
        ca, sa = math.cos(a * DEG), math.sin(a * DEG)
        r0 = .0635 if a == 90 else .0615
        L.tube('strut', [(ca * r0, sa * r0, 0), (ca * .0075, sa * .0075, sz - .001)], .00125, dark, segs=10, smooth=False, parent=tripod)
        L.box('strut_foot', (.0050, .0050, .0055), (ca * r0, MIRROR_Y + sa * r0, -.001), alu, bevel=.0008, segs=1, rot=(0, 0, a), parent=optics)
    L.cyl('secondary_back', .0088, .0050, (0, 0, sz + .0010), dark, axis='z', segs=28, r2=.0068, parent=tripod)
    L.lathe('secondary', [(.0071, 0), (.0068, .0010), (.0040, .0018), (0, .0021)], (0, 0, sz - .0014), g('gold'), segs=32, axis='z', rot=(180, 0, 0), parent=tripod)
    for n in (tripod, *(w[1] for w in wings.values())): L.join_children(n)
    L.join_children(optics)
    L.join_children(root)


def pedestal(ctx, X, Y, Z):
    """Cabinet under the telescope. Front leaf drops forward, side leaves swing out, the catalogue stands inside."""
    g = ctx.M.get
    w, d, y0, h = .212, .130, .012, .124
    zf = Z + d / 2
    L.plate('stat_ped_base', L.rrect(w + .016, d + .016, .008), y0, (X, Y + y0 / 2, Z), g('aluminium_dark'), axis='y', bevel=.0014, bsegs=2)
    L.plate('stat_ped_top', L.rrect(w + .010, d + .010, .007), .010, (X, Y + y0 + h + .005, Z), g('aluminium_dark'), axis='y', bevel=.0014, bsegs=2)
    # light box: a shallow tray with the film held in a thin frame
    L.box('stat_ped_core', (w - .014, h, d - .032), (X, Y + y0, Z - .012), g('gasket'), bevel=.0008, origin='bottom')
    fz = Z + d / 2 - .0265
    cw, ch = .190, .1155
    for s in (-1, 1):
        L.box('stat_ped_frame', (cw + .008, .0034, .006), (X, Y + y0 + h / 2 + s * (ch / 2 + .0018), fz), g('aluminium'), bevel=.0006, segs=1)
        L.box('stat_ped_frame', (.0036, ch + .007, .006), (X + s * (cw / 2 + .0018), Y + y0 + h / 2, fz), g('aluminium'), bevel=.0006, segs=1)
        L.box('stat_ped_post', (.0065, h, .0065), (X + s * (w / 2 - .0036), Y + y0, Z - d / 2 + .0040), g('aluminium_dark'), bevel=.0008, segs=1, origin='bottom')
        for zz in (-1, 1):
            L.screw((X + s * (w / 2 - .002), Y + y0 + h + .010, Z + zz * (d / 2 - .002)), g('screw'), r=.0026, axis='y', name='stat_ped_screw', segs=12)
    film = ctx.M.pbr('catalog_film', '#0d0c0a', .35, 0)
    L.plane('dyn_catalog', cw, ch, (X, Y + y0 + h / 2, fz + .0012), film)

    outer, inner = g('anodised'), ctx.M.pbr('ped_inner', '#a9a59a', .38, 1, 'brushed')
    t = .0044
    f = L.empty('dyn_pedestal_front', (X, Y + y0 + .0030, zf - .0026))
    L.box('front_skin', (w - .012, h - .006, t * .6), (0, (h - .006) / 2, t * .2), outer, bevel=.0008, parent=f)
    L.box('front_lining', (w - .020, h - .014, t * .4), (0, (h - .006) / 2, -t * .3), inner, bevel=.0004, segs=1, parent=f)
    L.cyl('front_hinge', .0021, w - .040, (0, 0, 0), g('steel'), axis='x', segs=14, parent=f)
    L.cyl('front_pull', .0052, .0036, (0, h - .022, t * .5 + .0016), g('brass'), axis='z', segs=24, parent=f)
    L.join_children(f)
    ln = d - .014
    for s, nm in ((-1, 'left'), (1, 'right')):
        p = L.empty(f'dyn_pedestal_{nm}', (X + s * (w / 2 - .0022), Y + y0, zf - .0050))
        L.box('side_skin', (t * .6, h - .003, ln), (s * t * .2, h / 2, -ln / 2), outer, bevel=.0008, parent=p)
        L.box('side_lining', (t * .4, h - .012, ln - .010), (-s * t * .3, h / 2, -ln / 2), inner, bevel=.0004, segs=1, parent=p)
        L.cyl('side_hinge', .0021, h - .024, (0, h / 2, 0), g('steel'), segs=14, parent=p)
        L.join_children(p)
