"""The cabin: shell, window, workstation and the instruments that are not collections. Three.js axes throughout."""
import math, os
import numpy as np
from mathutils import Matrix, Vector, Quaternion
from lib import (box, cyl, lathe, tube, plate, plane, text, mesh, screw, empty, join_children, rrect, circle, ngon, move, CACHE)

RING_R = 14.0      # habitat ring radius: wall seams and floor rise by d^2 / 2R away from the window axis
WX, WY, WZ = .38, 1.5, -1.6
FLAT, CORNER = 1.27, 1.35   # half width of the flat window bay, plan radius of the corners
COVE_H, COVE_R = 2.72, .5


def build(ctx):
    global WX, WY, WZ
    WX, WY, WZ = ctx.layout['window']['center']
    shell(ctx); window(ctx); desk(ctx); wall_kit(ctx)
    finder(ctx); lamp(ctx); log(ctx); cabinet(ctx); badge(ctx); chart(ctx); console(ctx); traces(ctx); cables(ctx)


# ---------------------------------------------------------------- shell
S_FLAT = FLAT; S_ARC = CORNER * math.pi / 2


def wall_point(s, h, d=0.0):
    """s: metres along the wall from the window axis (left negative). h: up the wall, then over the cove. d: proud of it."""
    a, sg = abs(s), (1 if s >= 0 else -1)
    if a <= S_FLAT: x, z, nx, nz = a, 0, 0, 1
    elif a <= S_FLAT + S_ARC:
        t = (a - S_FLAT) / CORNER; x, z = FLAT + CORNER * math.sin(t), CORNER * (1 - math.cos(t)); nx, nz = -math.sin(t), math.cos(t)
    else: x, z, nx, nz = FLAT + CORNER, CORNER + a - S_FLAT - S_ARC, -1, 0
    if h <= COVE_H: y, off, ny, no = h, 0, 0, 1
    else:
        t = min((h - COVE_H) / COVE_R, math.pi / 2); y, off = COVE_H + COVE_R * math.sin(t), COVE_R * (1 - math.cos(t)); ny, no = -math.sin(t), math.cos(t)
    o = off + d * no
    px, pz = x + nx * o, z + nz * o
    return (WX + sg * px, y + d * ny + px * px / (2 * RING_R), WZ + pz)


def patch(name, s0, s1, h0, h1, proud, mat, bevel=.004, base=0.0, seg=.09, keep=False):
    """A panel or rib that follows the wall: front face plus bevelled skirt down to the wall."""
    H = COVE_H + COVE_R * math.pi / 2
    ns = max(1, int(abs(s1 - s0) / seg)); nh = [h0]
    if h0 < COVE_H < h1:
        nh = [h0, COVE_H] + [COVE_H + (h1 - COVE_H) * i / 6 for i in range(1, 7)]
    elif h0 >= COVE_H: nh = [h0 + (h1 - h0) * i / 6 for i in range(7)]
    else: nh = [h0, h1]
    b = bevel
    S = [s0, s0] + [s0 + b + (s1 - s0 - 2 * b) * i / ns for i in range(ns + 1)] + [s1, s1]
    D = [base, proud - b] + [proud] * (ns + 1) + [proud - b, base]
    HH = [nh[0], nh[0], nh[0] + b] + nh[1:-1] + [nh[-1] - b, nh[-1], nh[-1]]
    HD = [base, proud - b] + [proud] * len(nh) + [proud - b, base]
    vs = [wall_point(s, h, min(d, e)) for h, e in zip(HH, HD) for s, d in zip(S, D)]
    n = len(S); fs, uv = [], []; t = float(mat.get('tile', .25))
    for j in range(len(HH) - 1):
        for i in range(n - 1):
            fs.append((j * n + i, j * n + i + 1, (j + 1) * n + i + 1, (j + 1) * n + i))
            uv += [(S[i] / t, HH[j] / t), (S[i + 1] / t, HH[j] / t), (S[i + 1] / t, HH[j + 1] / t), (S[i] / t, HH[j + 1] / t)]
    return mesh(name, vs, fs, mat, uvs=uv, angle=32, keep=keep)


RIBS = [FLAT + .06, 1.95, 2.55, 3.15, 3.9, 4.8]


def shell(ctx):
    M = ctx.M; top = COVE_H + COVE_R * math.pi / 2
    send = 2.6 + S_FLAT + S_ARC   # side walls run back past the seat
    carbon, rib, scr = M.get('carbon'), M.get('carbon_rib'), M.get('screw')
    for sg in (-1, 1):
        # backing skin (dark, seen only in the seams)
        a, b = sorted((sg * FLAT, sg * send)); patch(f'stat_room_skin{sg}', a, b, 0, top, .0, M.get('gasket'), 0, base=0, seg=.2)
        edges = [r for r in RIBS] + [send]
        for i, r in enumerate(RIBS):
            a, b = sorted((sg * (r - .026), sg * (r + .026)))
            patch(f'stat_room_rib{sg}{i}', a, b, .02, top, .034, rib, .006)
            if r < 3.5:
                for h in np.arange(.22, 2.7, .31):
                    p = wall_point(sg * r, float(h), .034); q = wall_point(sg * r, float(h), .134)
                    ang = math.degrees(math.atan2(q[0] - p[0], q[2] - p[2]))
                    screw(p, scr, .006, 'z', name='stat_room_screw', rot=(0, ang, 0), segs=8)
            l, rr = r + .034, edges[i + 1] - .034
            for h0, h1 in ((.03, .9), (.908, 1.96), (1.968, top - .01)):
                a, b = sorted((sg * l, sg * rr)); patch(f'stat_room_panel{sg}{i}', a, b, h0, h1, .012, carbon, .004)
        # corners of the panels: quarter-turn fasteners
        for i in range(3):
            for s in (RIBS[i] + .062, RIBS[i + 1] - .062):
                for h in (.86, .95, 1.92, 2.01):
                    p = wall_point(sg * s, h, .012); q = wall_point(sg * s, h, .112)
                    cyl('stat_room_fast', .008, .004, p, scr, 'z', 10, 0, rot=(0, math.degrees(math.atan2(q[0] - p[0], q[2] - p[2])), 0))
    # flat window bay: one panel with a real circular opening, top and bottom edges follow the ring
    w = FLAT + .026
    n = 16; xs = [-w + 2 * w * i / n for i in range(n + 1)]
    ol = [(x, -WY + .02 + x * x / (2 * RING_R)) for x in xs] + [(x, COVE_H - WY + x * x / (2 * RING_R)) for x in xs[::-1]]
    plate('stat_room_bay', ol, .02, (WX, WY, WZ), carbon, holes=[circle(1.10, 96)], bevel=.003)
    patch('stat_room_cove', -w, w, COVE_H, top, .01, carbon, .004)
    # ceiling and rear wall close the room for light transport; both are out of the opening frame
    yc = COVE_H + COVE_R
    X0, X1 = -FLAT - CORNER + COVE_R, FLAT + CORNER - COVE_R
    zf = WZ + COVE_R; zb = WZ + CORNER + 2.6
    pts = [(-FLAT, zf)] + [(-FLAT - (CORNER - COVE_R) * math.sin(t), zf + (CORNER - COVE_R) * (1 - math.cos(t))) for t in np.linspace(.2, math.pi / 2, 7)] + [(X0, zb)]
    left = [(WX + x, z) for x, z in pts]; right = [(WX - x, z) for x, z in pts]
    vs, fs = [], []
    for (a, z), (b, _) in zip(left, right):
        for k in range(9):
            x = a + (b - a) * k / 8; vs.append((x, yc + (x - WX) ** 2 / (2 * RING_R), z))
    for j in range(len(left) - 1):
        for k in range(8): fs.append((j * 9 + k, j * 9 + k + 1, (j + 1) * 9 + k + 1, (j + 1) * 9 + k))
    mesh('stat_room_ceiling', vs, fs, M.get('carbon_rib'))
    hw = FLAT + CORNER
    mesh('stat_room_back', [(WX - hw, 0, zb), (WX + hw, 0, zb), (WX + hw, 3.5, zb), (WX - hw, 3.5, zb)], [(3, 2, 1, 0)], M.get('carbon_rib'))
    vs, fs = [], []
    for j in range(2):
        for k in range(17):
            x = -hw + 2 * hw * k / 16; vs.append((WX + x, x * x / (2 * RING_R), WZ - .1 if j == 0 else zb))
    for k in range(16): fs.append((17 + k, 18 + k, k + 1, k))
    mesh('stat_room_floor', vs, fs, M.get('floor'))
    # ceiling service strip
    plate('stat_room_strip_body', rrect(1.7, .09, .02), .03, (WX, yc - .012, -.35), M.get('aluminium_dark'), axis='y')
    plate('stat_room_strip', rrect(1.6, .03, .014), .006, (WX, yc - .03, -.35), M.get('strip'), axis='y')


# ---------------------------------------------------------------- window
def window(ctx):
    M = ctx.M; R = ctx.layout['window']['radius']; c = (WX, WY, WZ)
    dark, alu, gas = M.get('anodised'), M.get('aluminium_dark'), M.get('gasket')
    f = lambda prof: [(R + r, z) for r, z in prof]
    # outer flange, bolted to the bay
    lathe('stat_room_win_flange', f([(.075, .0), (.178, .0), (.178, .034), (.172, .042), (.082, .042), (.075, .036)]), c, dark, 128, 'z', closed=True)
    # deep collar with a machined step and an inner bevel running down to the glass
    lathe('stat_room_win_collar', f([(.0, -.13), (.080, -.13), (.080, .088), (.074, .097), (.060, .100), (.052, .100), (.046, .094), (.046, .086), (.030, .080), (.004, -.030), (.0, -.040)]),
          c, alu, 128, 'z', closed=True)
    # bright worn lip that catches lamp and window light
    lathe('stat_room_win_lip', f([(.050, .097), (.062, .097), (.064, .101), (.060, .105), (.053, .105), (.049, .101)]), c, M.get('aluminium'), 128, 'z', closed=True)
    # gasket, glass, retaining ring and outer sleeve
    lathe('stat_room_win_gasket', f([(-.012, -.075), (.004, -.075), (.004, -.040), (-.004, -.036), (-.012, -.044)]), c, gas, 128, 'z', closed=True)
    lathe('stat_room_win_sleeve', f([(.004, -.27), (.05, -.27), (.05, -.11), (.004, -.11)]), c, dark, 96, 'z', closed=True)
    lathe('stat_glass', [(0, 0), (R + .002, 0)], (WX, WY, WZ - .058), M.get('glass'), 96, 'z', keep=True)
    for i in range(40):
        a = 2 * math.pi * (i + .5) / 40; p = (WX + (R + .128) * math.cos(a), WY + (R + .128) * math.sin(a), WZ + .042)
        cyl('stat_room_washer', .0135, .003, (p[0], p[1], p[2] + .001), alu, 'z', 12, 0)
        screw((p[0], p[1], p[2] + .0025), M.get('screw'), .0095, 'z', name='stat_room_bolt', segs=10)
    for i in range(20):  # small screws holding the retaining bevel
        a = 2 * math.pi * i / 20; rr = R + .066
        screw((WX + rr * math.cos(a), WY + rr * math.sin(a), WZ + .0985), M.get('screw'), .004, 'z', name='stat_room_bolt', segs=8)


# ---------------------------------------------------------------- workstation
X0, X1 = -2.08, 2.45


def front(x):
    return .36 + .30 * (abs(x - .12) / 1.7) ** 2.2


def back(x):
    a = abs(x - WX) - FLAT
    wall = WZ + (CORNER - math.sqrt(max(CORNER ** 2 - min(max(a, 0), CORNER) ** 2, 0)))
    return max(-.98, wall + .13)


def sweep(name, path, prof, mat, closed=False):
    """Sweep prof [(outward, y)] along a horizontal path [(x, z)]; outward is to the right of travel."""
    vs, fs, uv = [], [], []; n, m = len(path), len(prof); L = 0; t = float(mat.get('tile', .25)); Ls = []
    for i, p in enumerate(path):
        a, b = path[max(i - 1, 0)], path[min(i + 1, n - 1)]; dx, dz = b[0] - a[0], b[1] - a[1]; l = math.hypot(dx, dz)
        nx, nz = -dz / l, dx / l
        if i: L += math.dist(p, path[i - 1])
        Ls.append(L)
        vs += [(p[0] + nx * o, y, p[1] + nz * o) for o, y in prof]
    pl = [0]
    for a, b in zip(prof, prof[1:] + prof[:1]): pl.append(pl[-1] + math.dist(a, b))
    for i in range(n - 1):
        for j in range(m):
            k = (j + 1) % m; fs.append((i * m + j, i * m + k, (i + 1) * m + k, (i + 1) * m + j))
            uv += [(Ls[i] / t, pl[j] / t), (Ls[i] / t, pl[j + 1] / t), (Ls[i + 1] / t, pl[j + 1] / t), (Ls[i + 1] / t, pl[j] / t)]
    fs += [tuple(range(m)), tuple((n - 1) * m + j for j in range(m))[::-1]]; uv += [(0, 0)] * (2 * m)
    return mesh(name, vs, fs, mat, uvs=uv, angle=40, recalc=True)


def desk(ctx):
    M = ctx.M; y = ctx.desk; N = 56
    xs = [X0 + (X1 - X0) * i / N for i in range(N + 1)]
    F = [(x, front(x)) for x in xs]; B = [(x, back(x)) for x in xs]
    # work mat let into the top, flush so that nothing sinks
    mx0, mx1 = -.66, .68
    m = lambda g: [(x, -(front(x) - .045 - g)) for x in np.linspace(mx0 + g, mx1 - g, 20)] + [(x, .185 - g) for x in np.linspace(mx1 - g, mx0 + g, 8)]
    ol = [(x, -z) for x, z in F] + [(x, -z) for x, z in B[::-1]]
    plate('stat_desk_top', ol, .034, (0, y - .017, 0), M.get('desk'), holes=[m(0)], bevel=.0015, axis='y')
    plate('stat_desk_mat', m(.0012), .02, (0, y - .01, 0), M.get('rubber'), bevel=.0012, axis='y')
    # worn aluminium nosing along the front, screwed from below, and a low rear upstand
    nose = [(0, y + .0015), (.012, y + .0015), (.019, y - .002), (.0225, y - .010), (.0225, y - .026), (.019, y - .034), (.012, y - .038), (0, y - .038)]
    sweep('stat_desk_nose', F, nose, M.get('aluminium'))
    up = [(.0, y - .04), (.0, y + .024), (-.002, y + .026), (-.010, y + .026), (-.012, y + .024), (-.012, y - .04)]
    sweep('stat_desk_upstand', [(x, z - .001) for x, z in B], [(-o - .012, yy) for o, yy in up], M.get('aluminium_dark'))
    # cable tray behind the upstand
    tray = [(0, y - .05), (0, y - .012), (-.003, y - .012), (-.003, y - .047), (-.085, y - .047), (-.085, y - .005), (-.088, y - .005), (-.088, y - .05)]
    sweep('stat_desk_tray', [(x, z - .012) for x, z in B if -1.45 < x < 2.1], tray, M.get('anodised'))
    # underside structure
    for x in (-1.35, 1.6):
        box('stat_desk_ped', (.42, y - .06, .5), (x, .01, -.32), M.get('enamel_dark'), .006, origin='bottom')
        for k in range(3): box('stat_desk_pedgap', (.4, .004, .004), (x, .18 + k * .17, -.069), M.get('gasket'), 0)
    sweep('stat_desk_beam', [(x, front(x) - .10) for x in xs[4:-4]], [(0, y - .035), (.05, y - .035), (.05, y - .085), (0, y - .085)], M.get('anodised'))
    for i in range(3, N - 2, 5):
        screw((xs[i], y - .0005, back(xs[i]) + .030), M.get('screw'), .0045, 'y', name='stat_desk_screw')
    # grommet where the lamp and console leads drop to the tray
    lathe('stat_desk_grommet', [(.020, .0), (.031, .0), (.030, .004), (.024, .005), (.018, .002), (.018, -.02), (.02, -.02)], (-.10, y, -.88), M.get('rubber'), 32, closed=True)
    cyl('stat_desk_hole', .0185, .001, (-.10, y + .0006, -.88), M.get('ink'), segs=24, bevel=0)


# ---------------------------------------------------------------- wall kit (right side and low left)
def facing(s, h, d):
    p, q = wall_point(s, h, d), wall_point(s, h, d + .1)
    return p, (0, math.degrees(math.atan2(q[0] - p[0], q[2] - p[2])), 0)


def wall_kit(ctx):
    M = ctx.M
    # service panel right of the window: vent, two practicals, breakers, a label
    p, r = facing(1.66, 1.30, .012); g = empty('stat_kit', p, r)
    box('stat_room_kit_body', (.40, .54, .05), (0, 0, .025), M.get('enamel_dark'), .008, parent=g)
    plate('stat_room_kit_face', rrect(.36, .50, .012), .004, (0, 0, .052), M.get('anodised'), parent=g)
    for i in range(9): box('stat_room_louvre', (.26, .010, .012), (0, .20 - i * .021, .057), M.get('aluminium_dark'), .002, rot=(-35, 0, 0), parent=g)
    for i in range(4):
        box('stat_room_breaker', (.034, .05, .012), (-.105 + i * .07, -.075, .058), M.get('black_plastic'), .002, parent=g)
        box('stat_room_breaker_t', (.012, .022, .016), (-.105 + i * .07, -.067, .068), M.get('enamel') if i != 2 else M.get('cable_red'), .002, rot=(-18, 0, 0), parent=g)
    for i in range(2): cyl('stat_room_led', .004, .004, (-.105 + i * .025, -.15, .056), M.get('led_amber'), 'z', 14, .001, parent=g)
    text('stat_room_kit_t', 'Cabin air', .022, (-.115, -.19, .0545), M.get('enamel'), align='LEFT', parent=g)
    for x in (-.165, .165):
        for y in (-.235, .235): screw((x, y, .054), M.get('screw'), .005, 'z', parent=g, name='stat_room_screw')
    # padded grab rail beside the window
    p0 = [wall_point(1.36, h, d) for h, d in ((.98, .034), (.98, .085), (1.02, .105), (1.3, .108), (1.62, .108), (1.9, .105), (1.94, .085), (1.94, .034))]
    tube('stat_room_rail', p0, .013, M.get('aluminium'), 14, 5)
    tube('stat_room_rail_wrap', [wall_point(1.36, h, .107) for h in np.linspace(1.12, 1.78, 9)], lambda t: .0185 + .0012 * abs(math.sin(t * 34)), M.get('cloth_grey'), 14, 6)
    for h in (.98, 1.94):
        q, r = facing(1.36, h, .036); cyl('stat_room_rail_foot', .030, .006, q, M.get('aluminium_dark'), 'z', 28, .0015, rot=r)
    # webbing pouch, low and right
    p, r = facing(2.24, 1.22, .012); g = empty('stat_kit2', p, r)
    vs = lambda x, y: .035 * (1 - (x / .16) ** 4) * (1 - ((y + .02) / .16) ** 4) + .004 * math.sin(x * 60) * math.cos(y * 31)
    plane('stat_room_pouch', .30, .30, (0, 0, .004), M.get('cloth_grey'), parent=g, nx=18, ny=18, bend=vs)
    uvscale(g.children[-1], .3 / .024)
    for y in (.07, -.06): box('stat_room_strap', (.32, .026, .004), (0, y, .041), M.get('cloth_navy'), .001, parent=g)
    for y in (.07, -.06): box('stat_room_buckle', (.034, .036, .008), (.05, y, .045), M.get('black_plastic'), .003, parent=g)


def uvscale(ob, k):
    l = ob.data.uv_layers[0].data; a = np.empty(len(l) * 2, np.float32); l.foreach_get('uv', a); l.foreach_set('uv', a * k)


# ---------------------------------------------------------------- star finder
def finder(ctx):
    M = ctx.M; o = ctx.obj['finder']; bx, by, bz = o['pos']; C = o['ringCenter']; R = o['ringRadius']
    brass, dk, black = M.get('brass'), M.get('brass_dark'), M.get('anodised')
    lathe('stat_finder_base', [(0, 0), (.098, 0), (.100, .003), (.100, .012), (.096, .016), (.078, .018), (.074, .022), (.074, .030), (.070, .034), (.030, .036), (.026, .040)], (bx, by + .006, bz), black, 72)
    lathe('stat_finder_trim', [(.0765, 0), (.080, .0015), (.0805, .004), (.0765, .0055)], (bx, by + .0235, bz), brass, 72)
    for a in (90, 210, 330):
        x, z = bx + .084 * math.cos(math.radians(a)), bz + .084 * math.sin(math.radians(a))
        cyl('stat_finder_foot', .010, .007, (x, by + .0035, z), M.get('rubber'), segs=20)
        lathe('stat_finder_lev', [(.007, 0), (.008, .001), (.008, .007), (.0065, .009), (0, .009)], (x, by + .021, z), brass, 20)
    low = C[1] - R - .012 - by
    lathe('stat_finder_col', [(.026, .040), (.020, .044), (.013, .050), (.011, .058), (.0155, .061), (.0155, .066), (.011, low - .004), (.018, low), (.018, low + .008), (0, low + .008)][:7] + [(.018, .068), (.018, max(low, .07)), (0, max(low, .07) + .001)], (bx, by, bz), brass, 40)
    # fixed carrier ring with index pointer and three rollers
    lathe('stat_finder_carrier', [(R + .002, -.011), (R + .010, -.011), (R + .010, .004), (R + .002, .004)], C, dk, 128, 'z', closed=True)
    for a in (35, 145, 270):
        x, y = C[0] + (R + .005) * math.cos(math.radians(a)), C[1] + (R + .005) * math.sin(math.radians(a))
        cyl('stat_finder_roller', .0085, .010, (x, y, C[2] + .006), M.get('steel'), 'z', 24, .0015); screw((x, y, C[2] + .011), M.get('screw'), .0035, 'z')
    plate('stat_finder_index', [(-.005, .012), (0, -.012), (.005, .012)], .003, (C[0], C[1] + R - .001, C[2] + .0105), M.get('enamel'), bevel=.0004)
    box('stat_finder_index_b', (.014, .010, .016), (C[0], C[1] + R + .010, C[2] + .004), brass, .0015)
    # tilted meridian hoop: passes in front below the viewer and behind above it
    h = lathe('stat_finder_hoop', [(R - .016, -.0035), (R - .010, -.0035), (R - .010, .0035), (R - .016, .0035)], C, brass, 112, 'y', rot=(35, 0, 0), closed=True)
    for sg in (-1, 1):
        cyl('stat_finder_pivot', .0065, .026, (C[0] + sg * (R - .004), C[1], C[2] - .004), brass, 'x', 20, .0012)
        lathe('stat_finder_knob', [(.010, 0), (.0115, .0015), (.0115, .008), (.010, .0095), (0, .0095)], (C[0] + sg * (R + .010), C[1], C[2] - .004), brass, 24, 'x', rot=(0, 0, 0) if sg > 0 else (0, 180, 0))
    # graduated ring: rotates about its own Z
    ring = lathe('dyn_finder_ring', [(R - .036, -.004), (R - .002, -.004), (R - .0005, -.0025), (R - .0005, .0055), (R - .002, .007), (R - .014, .007), (R - .0155, .0058), (R - .034, .0058), (R - .036, .004)], C, M.get('brass_dial'), 160, 'z', closed=True)
    ink = M.get('ink')
    vs, fs = [], []
    for i in range(180):  # engraved graduations every 2 degrees, inlaid 0.1 mm proud so they never z-fight
        a = math.radians(i * 2); L = .0105 if i % 15 == 0 else .0075 if i % 5 == 0 else .0045; w = .00085 if i % 5 == 0 else .0005
        for r, s in ((R - .0025, -w), (R - .0025, w), (R - .0025 - L, w), (R - .0025 - L, -w)):
            vs.append((r * math.sin(a) + s * math.cos(a), r * math.cos(a) - s * math.sin(a), .00712))
        k = len(vs) - 4; fs.append((k, k + 3, k + 2, k + 1))
    mesh('ring_ticks', vs, fs, ink, parent=ring, recalc=False)
    for i in range(12):
        a = math.radians(i * 30); r = R - .0255
        text('ring_num', str(i * 30), .0125, (r * math.sin(a), r * math.cos(a), .0060), ink, .0002, rot=(0, 0, -i * 30), parent=ring, res=1)
    for i in range(24):  # finger scallops on the inner lip
        a = 2 * math.pi * (i + .5) / 24; cyl('ring_stud', .0016, .002, ((R - .0345) * math.cos(a), (R - .0345) * math.sin(a), .006), dk, 'z', 8, .0004, parent=ring)
    join_children(ring)
    empty('anchor_finder_ticks', C)
    # optical viewer in the middle, held from behind by a stem
    W, H = .20, .125
    plane('dyn_finder_viewer', W, H, (C[0], C[1], C[2] + .006), M.pbr('viewer_screen', '#0c0d0e', rough=.35))
    plate('stat_viewer_frame', rrect(W + .014, H + .014, .007), .020, (C[0], C[1], C[2] + .004), black, holes=[rrect(W - .001, H - .001, .002)[::-1]], bevel=.0012, bsegs=2)
    plate('stat_viewer_bezel', rrect(W + .004, H + .004, .003), .0025, (C[0], C[1], C[2] + .0145), brass, holes=[rrect(W - .002, H - .002, .002)[::-1]], bevel=.0006)
    plate('stat_viewer_back', rrect(W + .010, H + .010, .006), .004, (C[0], C[1], C[2] - .006), black)
    tube('stat_viewer_stem', [(C[0], C[1] - H / 2 + .01, C[2] - .010), (C[0], C[1] - H / 2 - .02, C[2] - .018), (C[0], C[1] - R - .004, C[2] - .012)], .005, brass, 14, 6)
    for x in (-1, 1):
        for y in (-1, 1): screw((C[0] + x * (W / 2 + .0035), C[1] + y * (H / 2 + .0035), C[2] + .0138), M.get('screw'), .0021, 'z', segs=10)
    lathe('stat_viewer_focus', [(.004, 0), (.004, .004), (.0075, .005), (.0075, .012), (.0065, .013), (0, .013)], (C[0] + W / 2 + .006, C[1] - .018, C[2] + .002), brass, 24, 'x')


# ---------------------------------------------------------------- task lamp (light itself is live, never baked)
def lamp(ctx):
    M = ctx.M; bx, by, bz = ctx.obj['lamp']['pos']; W = Vector(ctx.obj['lamp']['headRest'])
    en, alu, br = M.get('enamel_dark'), M.get('aluminium'), M.get('brass')
    lathe('stat_lamp_base', [(0, 0), (.074, 0), (.077, .003), (.077, .012), (.072, .019), (.040, .024), (.020, .027), (.015, .032), (.015, .052), (.0, .052)], (bx, by, bz), en, 64)
    lathe('stat_lamp_felt', [(.0765, 0), (.078, 0), (.078, .002), (.0765, .002)], (bx, by, bz), M.get('rubber'), 48)
    P = Vector((bx, by + .068, bz)); L1, L2 = .42, .40; d = W - P
    yaw = math.atan2(d.x, d.z); hor = math.hypot(d.x, d.z); D = d.length
    a = math.atan2(hor, d.y); A = math.acos((L1 * L1 + D * D - L2 * L2) / (2 * L1 * D)); t1 = a - A
    ex, ey = L1 * math.sin(t1), L1 * math.cos(t1); t2 = math.atan2(hor - ex, d.y - ey)
    Ry = Matrix.Rotation(yaw, 3, 'Y'); X = lambda t: Matrix.Rotation(t, 3, 'X')
    q1 = Ry @ X(t1); q2 = X(t2 - t1)
    b = cyl('dyn_lamp_base_arm', .011, .030, P, alu, 'x', 24, .0015, rot=(0, 0, 0)); set_rot(b, P, q1)

    def arm(par, L, n):
        for x in (-.0085, .0085): cyl('arm', .0042, L - .02, (x, L / 2, 0), alu, segs=12, parent=par)
        for x in (-1, 1):  # friction knobs
            lathe('knob', [(.0055, 0), (.0055, .002), (.0095, .003), (.0095, .008), (.0085, .009), (0, .009)], (x * .015, 0, 0), br if x > 0 else M.get('screw'), 20, 'x', rot=(0, 0, 0) if x > 0 else (0, 180, 0), parent=par)
        pts = []  # counterbalance spring
        for i in range(15 * 8 + 1):
            t = i / 120; an = t * 15 * 2 * math.pi; pts.append((.0048 * math.cos(an), .05 + t * .10, .013 + .0048 * math.sin(an)))
        tube('spring', pts, .0008, M.get('steel'), 5, smooth=False, parent=par)
        tube('spring_rod', [(0, .012, .010), (0, .05, .013)], .0012, M.get('steel'), 6, 1, parent=par); tube('spring_rod', [(0, .15, .013), (0, L - .05, .004)], .0012, M.get('steel'), 6, 1, parent=par)
        for y in (.35, .7): box('clip', (.026, .008, .008), (0, L * y, 0), M.get('black_plastic'), .001, parent=par)
        tube('lead', [(-.004, .02, -.009), (.001, L * .35, -.008), (.004, L * .55, -.011), (0, L * .7, -.008), (0, L - .01, -.010)], .0021, M.get('cable'), 7, 4, parent=par)
        cyl('elbow', .010, .028, (0, L, 0), M.get('screw'), 'x', 24, .0015, parent=par)
    arm(b, L1, 1)
    u = cyl('dyn_lamp_upper_arm', .0085, .022, (0, L1, 0), alu, 'x', 20, .0015, parent=b); set_rot(u, (0, L1, 0), q2); arm(u, L2, 2)
    aim = Vector(ctx.obj['finder']['ringCenter']) + Vector((0, -.04, 0)) - W  # rest = the 'projects' stop in src/objects/lamp.ts
    y2 = math.atan2(aim.x, aim.z); p2 = math.acos(-aim.normalized().y)  # 0 = straight down
    qa = Matrix.Rotation(y2, 3, 'Y') @ X(-p2)
    h = cyl('dyn_lamp_head', .0095, .034, (0, L2, 0), alu, 'x', 24, .0015, parent=u); set_rot(h, (0, L2, 0), (q1 @ q2).transposed() @ qa)
    lathe('shade', [(.0115, .018), (.016, .016), (.021, .008), (.024, -.006), (.030, -.022), (.047, -.052), (.062, -.082), (.0655, -.092), (.0655, -.0945), (.0635, -.0945)][::-1], (0, -.012, 0), en, 72, parent=h, angle=40)
    lathe('shade_rim', [(.0632, -.0962), (.0662, -.0962), (.0668, -.0945), (.0662, -.0925), (.0632, -.0935)], (0, -.012, 0), alu, 64, parent=h, closed=True)
    lathe('shade_in', [(.0635, -.0945), (.0600, -.082), (.045, -.052), (.028, -.022), (.018, -.012), (0, -.010)][::-1], (0, -.012, 0), M.get('lamp_inner'), 56, parent=h)
    for i in range(10):  # cooling slots
        an = 2 * math.pi * i / 10; box('slot', (.003, .011, .002), (.0232 * math.sin(an), -.0125, .0232 * math.cos(an)), M.get('ink'), 0, rot=(0, math.degrees(an), 0), parent=h)
    lathe('bulb', [(0, -.036), (.010, -.034), (.0155, -.026), (.0155, -.020), (.011, -.010), (0, -.010)], (0, -.022, 0), M.get('bulb'), 28, parent=h)
    cyl('head_switch', .0045, .012, (0, .010, -.0), M.get('cable_red'), segs=16, parent=h)
    for x in (b, u, h): join_children(x)
    empty('anchor_lamp_bulb', (0, -.062, 0), parent=h)


def set_rot(ob, pos, m3):
    from lib import xf
    ob.matrix_basis = xf(pos, m3)


# ---------------------------------------------------------------- flight log
def log(ctx):
    M = ctx.M; x, y, z = ctx.obj['log']['pos']; W, D = .205, .275
    cl, pg = M.get('cloth_navy'), M.get('page_edge')
    box('stat_log_back', (W, .003, D), (x + W / 2 + .003, y + .0015, z), cl, .0012)
    hinge = (x, y + .0145, z)
    pages = box('dyn_log_pages', (W - .010, .0215, D - .010), (x + W / 2 + .001, y + .003, z), pg, .0008, origin='bottom')
    plane('dyn_log_page', W - .012, D - .012, (0, .0218, 0), M.pbr('log_page', '#e2d9c6', rough=.9, tex='paper'), rot=(-90, 0, 0), parent=pages)
    for i in range(5): box('leaf', (.0004, .0006, D - .010), (W / 2 - .005, .003 + i * .0038, 0), M.get('card'), 0, parent=pages)
    rib = tube('ribbon', [(-.05, .0222, -.13), (-.045, .0225, 0), (-.052, .0224, .134), (-.055, .012, .146), (-.052, -.0015, .160), (-.050, -.0022, .178)], .0016, M.get('cable_red'), 6, 5, parent=pages)
    join_children(pages)
    cov = box('dyn_log_cover', (.008, .026, D), hinge, cl, .003)     # rounded spine; origin on the hinge line
    box('board', (W, .003, D), (W / 2 + .003, .0125, 0), cl, .0012, parent=cov)
    box('groove', (.004, .0004, D - .002), (.012, .0141, 0), M.get('ink'), 0, parent=cov)
    plane('dyn_log_endpaper', W - .012, D - .012, (W / 2 + .003, .0108, 0), M.pbr('log_endpaper', '#cbbd9e', rough=.92, tex='paper'), rot=(90, 0, 0), parent=cov)
    plate('label', rrect(.092, .058, .002), .0006, (W / 2 + .006, .0143, -.045), M.get('paper'), axis='y', bevel=.0002, parent=cov)
    text('label_t', 'Flight log', .0185, (W / 2 + .006, .0147, -.052), M.get('ink'), rot=(-90, 0, 0), parent=cov)
    for i in range(2): box('label_l', (.066, .0002, .0005), (W / 2 + .006, .0147, -.036 + i * .009), M.get('graphite'), 0, parent=cov)
    for zz in (-1, 1):  # worn brass corners
        plate('corner', [(0, 0), (-.026, 0), (0, -.026)] if zz < 0 else [(0, 0), (0, .026), (-.026, 0)], .0044, (W + .0034, .0125, zz * (D / 2 + .0004)), M.get('brass_dark'), axis='y', bevel=.0008, parent=cov)
    join_children(cov)


# ---------------------------------------------------------------- equipment cabinet
def cabinet(ctx):
    M = ctx.M; o = ctx.obj['cabinet']; x, y, z = o['pos']; W, H, D = o['size']; en = M.get('enamel_dark'); t = .005
    for dx in (-1, 1): box('stat_cab_side', (t, H - .008, D), (x + dx * (W / 2 - t / 2), y + .006, z), en, .0015, origin='bottom')
    box('stat_cab_top', (W, .008, D), (x, y + H - .004, z), en, .0025); box('stat_cab_bot', (W - .002, t, D), (x, y + .0085, z), en, .001)
    box('stat_cab_back', (W - .004, H - .01, t), (x, y + H / 2, z - D / 2 + t / 2), en, .001)
    plate('stat_cab_pad', rrect(W - .03, D - .04, .01), .0016, (x, y + H + .0004, z - .002), M.get('rubber'), axis='y', bevel=.0005)
    fz = z + D / 2
    for dx in (-1, 1):
        plate('stat_cab_trim', rrect(.008, H - .004, .002), .005, (x + dx * (W / 2 - .004), y + H / 2 + .002, fz - .001), M.get('aluminium'))
        for zz in (-1, 1): cyl('stat_cab_foot', .011, .007, (x + dx * (W / 2 - .02), y + .0035, z + zz * (D / 2 - .025)), M.get('rubber'), segs=18)
        box('stat_cab_rail', (.004, .012, D - .02), (x + dx * (W / 2 - .008), y + .05, z), M.get('steel'), .001)
        for zz in (-.09, .09):
            screw((x + dx * W / 2, y + .04, z + zz), M.get('screw'), .0045, 'x', rot=(0, 0, 0) if dx > 0 else (0, 180, 0)); screw((x + dx * W / 2, y + H - .025, z + zz), M.get('screw'), .0045, 'x', rot=(0, 0, 0) if dx > 0 else (0, 180, 0))
    # drawer: origin at the middle of the front opening, slides +Z
    dw, dh = W - .020, H - .030; dy = y + .017 + dh / 2
    dr = plate('dyn_drawer', rrect(dw, dh, .004), .006, (x, dy, fz - .001), M.get('enamel_dark'), bevel=.0012, bsegs=2)
    lab = -.076
    plate('pull', rrect(.10, .020, .006), .012, (.055, -.012, .009), M.get('aluminium'), holes=[rrect(.084, .009, .004)[::-1]], bevel=.002, bsegs=2, parent=dr)
    box('holder', (.076, .026, .002), (lab, -.012, .0036), M.get('brass_dark'), .0006, parent=dr); box('card', (.068, .019, .0008), (lab, -.012, .0048), M.get('paper'), .0002, parent=dr)
    text('card_t', 'Equipment', .0115, (lab, -.012, .0053), M.get('ink'), parent=dr)
    for sx in (-1, 1): screw((sx * (dw / 2 - .010), dh / 2 - .012, .003), M.get('screw'), .0032, 'z', parent=dr, name='s', segs=10)
    dl = D - .022; zc = -dl / 2 - .003
    box('tray', (dw - .01, .003, dl), (0, -dh / 2 + .006, zc), en, .0005, parent=dr)
    for sx in (-1, 1): box('wall', (.003, dh * .62, dl), (sx * (dw / 2 - .006), -dh * .16, zc), en, .0006, parent=dr)
    box('rear', (dw - .01, dh * .62, .003), (0, -dh * .16, zc - dl / 2), en, .0006, parent=dr)
    # foam insert with a cut-out per tool; every tool sits within the 0.17 m that slides into view
    fw, fl = dw - .016, dl - .006; top = -.004; pitch = fw / 8
    pos = [(-fw / 2 + pitch * (i + .5), -.092) for i in range(8)]
    outl = [move(rrect(w, l, .005), px, -pz + zc) for (px, pz), (w, l) in zip(pos, SLOTS)]
    plate('foam', rrect(fw, fl, .004), .016, (0, top - .008, zc), M.get('foam'), holes=[h[::-1] for h in outl], bevel=.0008, axis='y', parent=dr)
    box('foam_floor', (fw, .003, fl), (0, top - .017, zc), M.pbr('foam_floor', '#a84a18', rough=.9, tex='grain'), 0, parent=dr)
    join_children(dr)
    for i, (px, pz) in enumerate(pos):
        empty(f'anchor_tool_{i}', (px, top - .006, pz), parent=dr)
        TOOLS[i](M, dr, f'dyn_tool_{i}', (px, top - .006, pz)); join_children(f'dyn_tool_{i}')


# Orbital kit. Slot sizes in metres: width, length.
SLOTS = [(.029, .150), (.027, .150), (.025, .146), (.024, .138), (.029, .146), (.029, .146), (.029, .140), (.025, .146)]


def kit(M):
    return dict(white=M.pbr('eva_white', '#e4e0d6', .38, 0, 'grain', normal=.3), orange=M.pbr('eva_orange', '#c8501a', .42, 0),
                ti=M.pbr('titanium', '#9a958f', .30, 1, 'brushed'), blue=M.pbr('titanium_blued', '#5d6f8c', .26, 1), straw=M.pbr('titanium_straw', '#b98a4a', .26, 1),
                glow=M.pbr('cell_glow', '#9fdcff', .4, emit=('#7fcfff', 5)), led=M.get('led_amber'), dust=M.pbr('regolith', '#77736c', .95, 0, 'grain'),
                copper=M.pbr('copper', '#b8653a', .3, 1), dark=M.get('graphite'), gold=M.get('gold'), strap=M.get('cloth_grey'), glass=M.get('glass_clear'))


def t_pistol(M, dr, n, p):
    """Pistol grip tool, the cordless drill of a spacewalk, lying on its side."""
    k = kit(M)
    g = cyl(n, .0098, .058, p, k['white'], 'z', 32, .0022, parent=dr)
    lathe('nose', [(.0098, 0), (.0100, .004), (.0068, .013), (.0066, .022), (.0044, .024), (.0044, .038), (0, .038)], (0, 0, -.028), k['ti'], 28, 'z', rot=(180, 0, 0), parent=g)
    cyl('collar', .0104, .0050, (0, 0, -.026), k['orange'], 'z', 32, .0008, parent=g); cyl('ring', .0102, .0022, (0, 0, .012), k['gold'], 'z', 32, .0004, parent=g)
    box('grip', (.0135, .0150, .046), (.0035, -.001, .048), k['dark'], .0040, 3, rot=(0, 9, 0), parent=g)
    for i in range(5): box('rib', (.0140, .0155, .0012), (.0020 + i * .0011, -.001, .034 + i * .0062), k['white'], .0004, 1, rot=(0, 9, 0), parent=g)
    box('battery', (.0190, .0160, .0120), (.0052, -.001, .0735), k['orange'], .0020, 2, rot=(0, 9, 0), parent=g)
    box('gauge', (.0070, .0010, .0160), (0, .0096, -.004), k['dark'], .0003, 1, parent=g)
    for i in range(3): box('bar', (.0048, .0006, .0026), (0, .0103, -.0090 + i * .0048), k['glow'] if i else k['led'], 0, parent=g)


def t_tether(M, dr, n, p):
    """Safety tether: hook, webbing and take-up reel."""
    k = kit(M)
    g = cyl(n, .0125, .011, p, k['white'], 'y', 40, .0018, parent=dr); shift(g, (0, .001, .052))
    cyl('hub', .0066, .0136, (0, 0, 0), k['ti'], 'y', 28, .0010, parent=g); screw((0, .0066, 0), M.get('screw'), .0034, 'y', parent=g, name='s'); cyl('rim', .0130, .0022, (0, 0, 0), k['orange'], 'y', 40, .0005, parent=g)
    tube('strap', [(0, .0010, -.012), (.0022, .0020, -.026), (-.0020, .0014, -.040), (0, .0010, -.053)], .0030, k['strap'], 6, 6, parent=g)
    box('stitch', (.0085, .0050, .0080), (0, .0010, -.054), k['orange'], .0010, 1, parent=g)
    tube('hook', [(.0050, .0008, -.061), (.0095, .0008, -.076), (.0088, .0008, -.100), (0, .0008, -.1105), (-.0088, .0008, -.100), (-.0088, .0008, -.093)], .0023, k['ti'], 12, 6, parent=g)
    tube('gate', [(-.0050, .0008, -.061), (-.0092, .0008, -.074), (-.0089, .0008, -.0925)], .0019, k['gold'], 10, 5, parent=g); cyl('pin', .0030, .0056, (0, .0008, -.0600), k['ti'], 'x', 16, .0006, parent=g)


def t_ranger(M, dr, n, p):
    """Laser rangefinder for docking."""
    k = kit(M)
    g = box(n, (.0190, .0140, .070), p, k['white'], .0032, 3, parent=dr); shift(g, (0, .001, .022))
    for z, r, m in ((-.041, .0084, 'ti'), (-.050, .0096, 'gold'), (-.061, .0092, 'ti')): cyl('barrel', r, .0105, (0, 0, z), k[m], 'z', 36, .0010, parent=g)
    lathe('lens', [(.0078, 0), (.0070, .0014), (.0040, .0026), (0, .0030)], (0, 0, -.0662), k['glow'], 28, 'z', rot=(180, 0, 0), parent=g); lathe('hood', [(.0078, 0), (.0104, 0), (.0110, .0100), (.0102, .0100)], (0, 0, -.0640), k['dark'], 36, 'z', rot=(180, 0, 0), closed=True, parent=g)
    box('band', (.0194, .0144, .0060), (0, 0, .012), k['orange'], .0010, 1, parent=g); box('window', (.0105, .0008, .0160), (0, .0071, -.013), k['dark'], .0002, 1, parent=g)
    for i in range(4): box('digit', (.0016, .0004, .0050 if i != 2 else .0010), (-.0036 + i * .0024, .0077, -.013), k['led'], 0, parent=g)
    for i in range(6): box('grip', (.0196, .0146, .0011), (0, 0, .020 + i * .0024), k['dark'], .0004, 1, parent=g)


def t_sample(M, dr, n, p):
    """Lunar soil in a sealed tube."""
    k = kit(M)
    g = cyl(n, .0084, .058, p, k['dust'], 'z', 28, .0012, parent=dr); shift(g, (0, .0008, .014))
    import random as _r; q = _r.Random(4)
    for i in range(16): a = q.uniform(0, 6.28); r = q.uniform(.0060, .0082); box('grit', (.0026, .0022, .0028), (r * math.cos(a), r * math.sin(a), q.uniform(-.031, -.026)), k['dust'], .0006, 1, rot=(q.uniform(0, 90), q.uniform(0, 90), 0), parent=g)
    lathe('tube', [(.0100, -.050), (.0100, .038)], (0, 0, -.004), k['glass'], 36, 'z', parent=g)
    for s, z in ((-1, -.058), (1, .038)):
        cyl('cap', .0114, .0120, (0, 0, z), k['ti'], 'z', 36, .0012, parent=g); cyl('seal', .0118, .0024, (0, 0, z - s * .0052), k['orange'], 'z', 36, .0005, parent=g)
        for i in range(18): a = i / 18 * 2 * math.pi; box('knurl', (.0011, .0011, .0070), (.0113 * math.cos(a), .0113 * math.sin(a), z + s * .0010), k['dark'], 0, parent=g)
    lathe('eye', [(.0040, -.0010), (.0056, -.0010), (.0056, .0010), (.0040, .0010)], (0, 0, -.069), k['ti'], 24, 'y', closed=True, parent=g)


def t_gripper(M, dr, n, p):
    """End effector of a small robot arm: three jointed fingers."""
    k = kit(M)
    g = cyl(n, .0098, .030, p, k['white'], 'z', 32, .0020, parent=dr); shift(g, (0, .001, .052))
    for z, r, m in ((-.0185, .0106, 'gold'), (-.027, .0082, 'dark'), (-.037, .0098, 'ti')): cyl('wrist', r, .0085 if m != 'gold' else .0050, (0, 0, z), k[m], 'z', 32, .0010, parent=g)
    for i in range(3):
        a = math.radians(90 + 120 * i); ca, sa = math.cos(a), math.sin(a); f = .82 if i == 0 else 1
        at = lambda r, z: (ca * r * 1.12, sa * r * f * .72, z)
        tube('link', [at(.0062, -.040), at(.0118, -.058)], .0027, k['ti'], 10, 1, smooth=False, parent=g); tube('link', [at(.0118, -.058), at(.0100, -.079)], .0023, k['white'], 10, 1, smooth=False, parent=g); tube('tip', [at(.0100, -.079), at(.0052, -.0935)], .0020, k['orange'], 10, 1, smooth=False, parent=g)
        for r, z in ((.0118, -.058), (.0100, -.079)): cyl('joint', .0034, .0056, at(r, z), k['dark'], 'x', 16, .0008, rot=(0, 0, math.degrees(a) + 90), parent=g)
    tube('cable', [(.0070, .0070, .012), (.0100, .0080, -.010), (.0070, .0082, -.030), (.0050, .0070, -.040)], .0011, k['copper'], 8, 5, parent=g)
    cyl('lamp', .0020, .0010, (0, .0098, .004), k['glow'], 'y', 14, 0, parent=g)


def t_antenna(M, dr, n, p):
    """Folding high-gain dish on its hand mast."""
    k = kit(M)
    g = cyl(n, .0052, .066, p, k['white'], 'z', 24, .0010, parent=dr); shift(g, (0, 0, .036))
    cyl('foot', .0080, .0090, (0, 0, .032), k['ti'], 'z', 28, .0012, parent=g); cyl('band', .0057, .0070, (0, 0, .010), k['orange'], 'z', 24, .0006, parent=g); cyl('neck', .0030, .024, (0, 0, -.043), k['ti'], 'z', 18, .0004, parent=g)
    d = empty('dish_at', (0, .0020, -.058), (-58, 0, 0), parent=g)
    prof = [(.0010, 0)] + [(r, r * r * 26) for r in (.004, .007, .010, .0128)]
    lathe('dish', prof + [(r, z + .0007) for r, z in reversed(prof)], (0, 0, 0), k['gold'], 44, 'z', closed=True, parent=d)
    for i in range(3): a = math.radians(90 + 120 * i); tube('stay', [(.0112 * math.cos(a), .0112 * math.sin(a), .0036), (0, 0, .0128)], .0005, k['ti'], 6, 1, smooth=False, parent=d)
    lathe('feed', [(.0010, 0), (.0021, .0036), (0, .0036)], (0, 0, .0106), k['dark'], 18, 'z', parent=d); cyl('back', .0040, .0040, (0, 0, -.0016), k['dark'], 'z', 20, .0006, parent=d)


def t_thruster(M, dr, n, p):
    """Attitude thruster: valve block, chamber and heat-tinted bell."""
    k = kit(M)
    g = box(n, (.0200, .0140, .026), p, k['ti'], .0020, 2, parent=dr); shift(g, (0, .001, .050))
    for s in (-1, 1): cyl('valve', .0046, .017, (s * .0058, .0040, .018), k['white'], 'z', 20, .0010, parent=g); cyl('fit', .0032, .0060, (s * .0058, .0040, .028), k['gold'], 'z', 6, .0004, parent=g)
    cyl('chamber', .0070, .024, (0, 0, -.024), k['blue'], 'z', 32, .0014, parent=g)
    for i in range(6): lathe('coil', [(.0074, -.0010), (.0092, -.0010), (.0092, .0010), (.0074, .0010)], (0, 0, -.0150 - i * .0030), k['copper'], 28, 'z', closed=True, parent=g)
    bell = [(.0046 + .0086 * (t / 9) ** .62, t / 9 * .048) for t in range(10)]
    lathe('bell', bell[:6] + [(r - .0007, z) for r, z in reversed(bell[:6])], (0, 0, -.036), k['blue'], 44, 'z', rot=(180, 0, 0), closed=True, parent=g); lathe('bell2', bell[5:] + [(r - .0007, z) for r, z in reversed(bell[5:])], (0, 0, -.036), k['straw'], 44, 'z', rot=(180, 0, 0), closed=True, parent=g)
    cyl('fire', .0044, .0008, (0, 0, -.0385), k['glow'], 'z', 24, 0, parent=g)


def t_cell(M, dr, n, p):
    """Power cell: a glowing core between gold caps."""
    k = kit(M)
    g = cyl(n, .0040, .064, p, k['glow'], 'z', 24, .0008, parent=dr); shift(g, (0, .001, -.004))
    lathe('jar', [(.0086, -.036), (.0086, .036)], (0, 0, 0), k['glass'], 36, 'z', parent=g)
    for i in range(7): lathe('fin', [(.0042, -.0004), (.0064, -.0004), (.0064, .0004), (.0042, .0004)], (0, 0, -.027 + i * .009), k['gold'], 28, 'z', closed=True, parent=g)
    for i in range(4): a = math.radians(45 + 90 * i); cyl('rod', .0010, .078, (.0104 * math.cos(a), .0104 * math.sin(a), 0), k['ti'], 'z', 8, 0, parent=g)
    for s in (-1, 1):
        cyl('cap', .0122, .0100, (0, 0, s * .041), k['white'], 'z', 36, .0016, parent=g); cyl('ring', .0125, .0024, (0, 0, s * .0372), k['orange'], 'z', 36, .0005, parent=g); cyl('pole', .0056, .0100, (0, 0, s * .050), k['gold'], 'z', 24, .0010, parent=g)
    tube('handle', [(-.0075, .0085, .044), (-.0060, .0130, .056), (.0060, .0130, .056), (.0075, .0085, .044)], .0014, k['dark'], 8, 5, parent=g)


def shift(ob, d):
    """Offset geometry relative to the node origin so that origins stay on the slot centre."""
    from lib import v
    ob.matrix_basis.translation += v(d)


TOOLS = [t_pistol, t_tether, t_ranger, t_sample, t_gripper, t_antenna, t_thruster, t_cell]


# ---------------------------------------------------------------- crew badge
def badge(ctx):
    M = ctx.M; x, y, z = ctx.obj['badge']['pos']; st = M.get('steel'); W, H = .070, .105
    cyl('stat_badge_foot', .020, .005, (x, y + .0025, z - .062), M.get('anodised'), segs=32)
    tube('stat_badge_post', [(x, y + .004, z - .062), (x, y + .09, z - .062), (x, y + .150, z - .058), (x, y + .165, z - .035), (x, y + .160, z - .004), (x, y + .152, z + .003), (x, y + .156, z + .009)], .0024, st, 10, 7)
    cy = y + .010 + H / 2
    b = plate('dyn_badge', rrect(W, H, .006), .0028, (x, cy, z), M.pbr('badge_edge', '#c9c0ac', rough=.4), holes=[move(rrect(.016, .0042, .002), 0, H / 2 - .009)[::-1]], bevel=.0006)
    img = badge_art()
    for nm, s in (('badge_front', 1), ('badge_back', -1)):
        plate(nm + '_f', rrect(W - .0014, H - .0014, .0054), .0001, (0, 0, s * .00146), M.pbr(nm, '#d9d0bd', rough=.32, image=img[nm]), holes=[move(rrect(.017, .0052, .0024), 0, H / 2 - .009)[::-1]], bevel=0, uv01=True, rot=(0, 0 if s > 0 else 180, 0), parent=b)
    top = H / 2
    tube('clip_loop', [(-.006, top - .009, .003), (-.006, top + .002, .001), (0, top + .007, 0), (.006, top + .002, .001), (.006, top - .009, .003), (0, top - .0095, .0035)], .0010, st, 7, 5, closed=True, parent=b)
    cyl('swivel', .0036, .010, (0, top + .012, 0), st, segs=16, bevel=.0008, parent=b)
    ribbon('strap', [(0, top + .016, 0), (0, top + .032, .0), (0, top + .0445, .003), (0, top + .048, .000)], .0085, M.get('cloth_navy'), parent=b)
    join_children(b)
    # the rest of the lanyard lies over the hook, down behind the badge and across the cabinet
    s1 = [(x - .003, y + .1645, z - .002), (x - .008, y + .168, z - .018), (x - .022, y + .150, z - .036), (x - .034, y + .09, z - .044), (x - .046, y + .03, z - .040), (x - .066, y + .0045, z - .030), (x - .095, y + .0035, z + .012), (x - .088, y + .0035, z + .058), (x - .052, y + .0035, z + .078)]
    s2 = [(x + .003, y + .1645, z - .002), (x + .008, y + .168, z - .018), (x + .024, y + .148, z - .038), (x + .040, y + .085, z - .046), (x + .054, y + .028, z - .040), (x + .074, y + .0045, z - .024), (x + .080, y + .0035, z + .020), (x + .040, y + .0035, z + .062), (x - .010, y + .0050, z + .082), (x - .052, y + .0040, z + .078)]
    ribbon('stat_lanyard', s1, .0095, M.get('cloth_navy'), twist=.5); ribbon('stat_lanyard', s2, .0095, M.get('cloth_navy'), twist=-.5)


def ribbon(name, pts, w, mat, parent=None, twist=0, th=.0011):
    """Flat woven strap along a path. The flat side turns from vertical runs to lying on a surface."""
    from lib import smooth_path
    P = smooth_path(pts, 7); vs, fs, uv = [], [], []; t = float(mat.get('tile', .25)); L = 0
    for i, p in enumerate(P):
        T = (P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]).normalized()
        k = 1 - abs(T.y)                             # 0 on vertical runs, 1 lying flat
        flat = T.cross(Vector((0, 1, 0))); flat = flat.normalized() if flat.length > .05 else Vector((1, 0, 0))
        side = Vector((1, 0, 0)).lerp(flat if flat.x >= 0 else -flat, min(1, k * 1.6)); side = (side - T * side.dot(T)).normalized(); n = T.cross(side)
        if i: L += (p - P[i - 1]).length
        vs += [p + side * w / 2 + n * th / 2, p - side * w / 2 + n * th / 2, p - side * w / 2 - n * th / 2, p + side * w / 2 - n * th / 2]
        if i:
            for a, (u0, u1) in enumerate(((0, w), (w, w + th), (0, w), (w, w + th))):
                b = (a + 1) % 4; q = 4 * (i - 1); fs.append((q + a, q + b, q + 4 + b, q + 4 + a)); l0 = L - (p - P[i - 1]).length
                uv += [(u0 / t, l0 / t), (u1 / t, l0 / t), (u1 / t, L / t), (u0 / t, L / t)]
    return mesh(name, vs, fs, mat, uvs=uv, angle=45, parent=parent, recalc=True)


def badge_art():
    """Neutral badge faces: the runtime prints the owner's name over them from content/."""
    from PIL import Image, ImageDraw
    out = {}; W, H = 420, 630; os.makedirs(CACHE, exist_ok=True)
    for nm in ('badge_front', 'badge_back'):
        im = Image.new('RGB', (W * 2, H * 2), '#e6decb'); d = ImageDraw.Draw(im)
        if nm == 'badge_front':
            d.rectangle((0, H * 2 - 190, W * 2, H * 2), fill='#26303a'); d.rectangle((0, H * 2 - 206, W * 2, H * 2 - 194), fill='#b8822f')
            d.rounded_rectangle((70, 230, 430, 690), 14, fill='#c9bfa8'); d.ellipse((185, 320, 315, 450), fill='#8f8672'); d.pieslice((120, 480, 380, 860), 180, 360, fill='#8f8672')
            d.rectangle((70, 640, 430, 700), fill='#e6decb'); d.rounded_rectangle((70, 230, 430, 640), 14, outline='#a99e86', width=4)
            for i, w in enumerate((290, 230, 260)): d.rounded_rectangle((480, 260 + i * 62, 480 + w, 282 + i * 62), 8, fill='#8a8170' if i else '#2a261f')
        else:
            for i in range(9): d.rounded_rectangle((80, 260 + i * 70, 760 - (i % 3) * 90, 276 + i * 70), 6, fill='#b3a88f')
            rx = 90
            for i in range(60): w = 3 + (i * 7919 % 4) * 3; d.rectangle((rx, 1040, rx + w, 1150), fill='#2a261f'); rx += w + 3 + (i * 104729 % 3) * 2; 
        p = os.path.join(CACHE, nm + '.png'); im.resize((W, H), Image.LANCZOS).save(p); out[nm] = p
    return out


# ---------------------------------------------------------------- paper chart
def chart_art():
    from PIL import Image, ImageDraw, ImageFilter
    rng = np.random.default_rng(4); W, H = 2048, 1446
    base = np.full((H, W, 3), (228, 219, 199), np.float32); n = rng.standard_normal((H // 4 + 1, W // 4 + 1))
    n = np.asarray(Image.fromarray(n.astype(np.float32)).resize((W, H), Image.BICUBIC)); base += n[..., None] * 2.2
    yy, xx = np.mgrid[0:H, 0:W]
    for fx in (W * .5,): base -= (np.exp(-((xx - fx) / 7) ** 2) * 15)[..., None]
    base -= (np.exp(-((yy - H * .5) / 7) ** 2) * 12)[..., None]
    im = Image.fromarray(np.clip(base, 0, 255).astype(np.uint8)); d = ImageDraw.Draw(im, 'RGBA'); ink = (38, 48, 58, 190); lt = (38, 48, 58, 70)
    cx, cy = 820, 760
    d.rectangle((46, 46, W - 46, H - 46), outline=ink, width=4); d.rectangle((62, 62, W - 62, H - 62), outline=lt, width=2)
    for i in range(1, 9): r = i * 72; d.ellipse((cx - r, cy - r, cx + r, cy + r), outline=ink if i % 4 == 0 else lt, width=3 if i % 4 == 0 else 2)
    for i in range(72):
        a = i * math.pi / 36; r0, r1 = (0, 600) if i % 6 == 0 else (576, 600)
        d.line((cx + r0 * math.cos(a), cy + r0 * math.sin(a), cx + r1 * math.cos(a), cy + r1 * math.sin(a)), fill=lt if i % 6 == 0 else ink, width=2)
    d.ellipse((cx - 30, cy - 30, cx + 30, cy + 30), fill=(30, 30, 30, 230))
    for k in range(3):  # printed table, deliberately wordless
        for r in range(9):
            y = 150 + r * 34 + k * 400; d.line((1530, y, 1930, y), fill=lt, width=2)
            for c in range(4): w = rng.integers(24, 70); d.line((1544 + c * 98, y + 19, 1544 + c * 98 + w, y + 19), fill=(38, 48, 58, 120), width=8)
    pen = (52, 48, 46, 215)  # pencil: a corrected trajectory, crossings, a ring round one crossing, a tally
    lay = Image.new('RGBA', (W, H), (0, 0, 0, 0)); p = ImageDraw.Draw(lay); t = np.linspace(-1.25, 2.35, 260)
    for off, al in ((0, 215), (13, 90)):
        path = [(cx + (430 + 60 * math.sin(a * .7) + off) * math.cos(a) * 1.18 + rng.normal(0, .5), cy + (300 + off) * math.sin(a) + a * 26 + rng.normal(0, .5)) for a in t]; p.line(path, fill=(*pen[:3], al), width=5)
        for q in path[30::52]: s = 11; p.line((q[0] - s, q[1] - s, q[0] + s, q[1] + s), fill=pen, width=4); p.line((q[0] - s, q[1] + s, q[0] + s, q[1] - s), fill=pen, width=4)
    q = path[134]; p.line([(q[0] + 44 * math.cos(a) + rng.normal(0, .8), q[1] + 34 * math.sin(a)) for a in np.linspace(0, 6.9, 60)], fill=pen, width=5)
    for i in range(4): p.line((250 + i * 24, 1240 + rng.integers(-5, 5), 256 + i * 24, 1306), fill=pen, width=5)
    p.line((234, 1290, 350, 1256), fill=pen, width=5)
    im.paste(lay, (0, 0), lay.filter(ImageFilter.GaussianBlur(.8)))
    d = ImageDraw.Draw(im, 'RGBA')
    path = os.path.join(CACHE, 'chart.png'); os.makedirs(CACHE, exist_ok=True); im.resize((1024, 723), Image.LANCZOS).save(path); return path


def chart(ctx):
    M = ctx.M; o = ctx.obj['chart']; x, y, z = o['pos']; W, _, D = o['size']
    # origin on the far edge, sheet lies toward the viewer; near-left corner and right edge lift a little
    n, m = 14, 10; vs, fs, uv = [], [], []
    lift = lambda u, v: .0105 * max(0, 1 - math.hypot(u * 1.3, (1 - v) * 1.1) * 2.2) ** 1.6 + .006 * max(0, u - .82) ** 1.4 * 12 * (1 - v) + .0006
    for j in range(m + 1):
        for i in range(n + 1): u, w = i / n, j / m; vs.append(((u - .5) * W, lift(u, 1 - w), w * D))
    for j in range(m):
        for i in range(n):
            a = j * (n + 1) + i; fs.append((a + n + 1, a + n + 2, a + 1, a)); q = [(i, j + 1), (i + 1, j + 1), (i + 1, j), (i, j)]; uv += [(k / n, 1 - l / m) for k, l in q]
    mesh('dyn_chart', vs, fs, M.pbr('chart', '#e2d9c6', rough=.92, image=chart_art(), backface=True), (x, y - .0014, z - D / 2), uvs=uv)


# ---------------------------------------------------------------- contact console
def console(ctx):
    M = ctx.M; o = ctx.obj['console']; x, y, z = o['pos']; W, H, D = o['size']; en = M.get('enamel_dark'); b = y + .005
    side = [(D / 2, 0), (D / 2, H - .012), (D / 2 - .06, H - .005), (-D / 2, .030), (-D / 2, 0)]  # (-z, y)
    plate('stat_console_body', side[::-1], W, (x, b, z), en, axis='x', bevel=.004, bsegs=3)
    slope = math.degrees(math.atan2(H - .035, D - .06)); g = empty('stat_console_f', (x, b + .030 + (H - .035) / 2, z + .030), (-90 + slope, 0, 0))
    fl = math.hypot(H - .035, D - .06); h = .0005
    plate('stat_console_face', rrect(W - .022, fl - .008, .004), .003, (0, 0, h), M.get('anodised'), parent=g, bevel=.0008)
    for sx in (-1, 1):
        for sy in (-1, 1): screw((sx * (W / 2 - .018), sy * (fl / 2 - .011), h + .0015), M.get('screw'), .0036, 'z', parent=g, name='stat_screw')
    # LED matrix behind a hooded bezel: 96 x 18 lamps, drawn live by src/objects/console.ts
    sw, sh, sy0 = .216, .0405, .033
    plate('stat_console_bezel', rrect(sw + .014, sh + .014, .005), .007, (0, sy0, h + .0045), M.get('black_plastic'), holes=[rrect(sw, sh, .0015)[::-1]], bevel=.0016, bsegs=2, parent=g)
    plane('dyn_console_screen', sw, sh, (0, sy0, h + .0024), M.pbr('led_panel', '#0a0806', .5), parent=g)
    for sx in (-1, 1): screw((sx * (sw / 2 + .0035), sy0, h + .0080), M.get('screw'), .0022, 'z', parent=g, name='stat_screw', segs=10)
    # speaker: drilled holes
    cy0 = -.031
    for r in range(5):
        for k in range(1 if r == 0 else r * 6):
            a = 2 * math.pi * k / max(r * 6, 1); cyl('stat_console_hole', .0017, .0006, (-.084 + r * .0050 * math.cos(a), cy0 + r * .0050 * math.sin(a), h + .0016), M.get('ink'), 'z', 8, 0, parent=g)
    lathe('stat_console_gring', [(.0250, 0), (.0280, 0), (.0276, .0014), (.0254, .0014)], (-.084, cy0, h + .0014), M.get('aluminium'), 48, 'z', closed=True, parent=g)
    for i in range(3):  # toggles
        x3 = -.030 + i * .022
        cyl('stat_console_tb', .0052, .003, (x3, cy0 + .006, h + .003), M.get('screw'), 'z', 18, .0006, parent=g)
        lathe('stat_console_tg', [(.0014, 0), (.0024, .012), (.0020, .0145), (0, .015)], (x3, cy0 + .006, h + .003), M.get('steel'), 12, 'z', rot=(-22 if i != 1 else 22, 0, 0), parent=g)
        box('stat_console_tick', (.0012, .005, .0002), (x3, cy0 - .010, h + .0016), M.get('enamel'), 0, parent=g)
    text('stat_console_t', 'Copy', .0085, (.082, -.0565, h + .0016), M.get('enamel'), parent=g)
    plate('stat_console_keyring', rrect(.050, .032, .005), .006, (.082, -.031, h + .003), M.get('aluminium'), holes=[rrect(.041, .023, .003)[::-1]], bevel=.001, parent=g)
    box('dyn_console_key', (.0385, .009, .0205), (.082, -.031, h + .006), M.get('amber_key'), .0022, 3, rot=(90, 0, 0), parent=g)  # local Y is the key's travel
    for sx in (-1, 1):
        for sz in (-1, 1): cyl('stat_console_foot', .010, .006, (x + sx * (W / 2 - .022), y + .003, z + sz * (D / 2 - .022)), M.get('rubber'), segs=18)
        for sz in (-.05, .05): screw((x + sx * W / 2, b + .02, z + sz), M.get('screw'), .004, 'x', rot=(0, 0, 0) if sx > 0 else (0, 180, 0))
    cyl('stat_console_gland', .010, .016, (x - .09, b + .030, z - D / 2 - .007), M.get('black_plastic'), 'z', 20, .002)


# ---------------------------------------------------------------- human traces
def traces(ctx):
    M = ctx.M; y = ctx.desk
    # pencil beside the chart, worn paint and a used tip
    a = empty('stat_pencil', (-.262, y + .0042, .155), (0, 14, 0)); hexa = ngon(6, .0040, 30)
    plate('stat_pencil_b', hexa, .118, (0, 0, .0), M.get('pencil'), parent=a, bevel=.0002); lathe('stat_pencil_c', [(.0037, 0), (.0011, .014)], (0, 0, -.059), M.get('wood'), 12, 'z', rot=(180, 0, 0), parent=a)
    lathe('stat_pencil_t', [(.0011, 0), (.0002, .0032), (0, .0034)], (0, 0, -.073), M.get('graphite'), 10, 'z', rot=(180, 0, 0), parent=a); cyl('stat_pencil_f', .0043, .010, (0, 0, .063), M.get('brass'), 'z', 16, .0004, parent=a); cyl('stat_pencil_e', .0040, .009, (0, 0, .072), M.get('cable_red'), 'z', 14, .0014, parent=a)
    # enamel mug, half finished
    c = (.80, y, .115); r = .040; h = .078
    lathe('stat_mug', [(0, .002), (r - .006, .001), (r - .002, .004), (r, .012), (r, h - .003), (r + .0018, h), (r + .0005, h + .0014), (r - .0018, h), (r - .0025, h - .004), (r - .0025, .008), (0, .006)], c, M.get('enamel'), 56, angle=60)
    lathe('stat_mug_rim', [(r - .0016, h + .0004), (r + .0024, h - .0006), (r + .0022, h + .0014), (r + .0002, h + .0026), (r - .002, h + .0014)], c, M.get('cloth_navy') and M.pbr('mug_rim', '#20303c', rough=.3), 56, closed=True)
    lathe('stat_mug_tea', [(r - .0024, 0), (0, 0)], (c[0], c[1] + .049, c[2]), M.pbr('tea', '#3a1a08', rough=.06), 40)
    tube('stat_mug_h', [(c[0] + r - .002, y + .064, c[2] + .004), (c[0] + r + .018, y + .066, c[2] + .010), (c[0] + r + .027, y + .046, c[2] + .013), (c[0] + r + .018, y + .024, c[2] + .010), (c[0] + r - .002, y + .020, c[2] + .004)], .0042, M.get('enamel'), 12, 6)
    # folded polishing cloth for the telescope
    rng = np.random.default_rng(2)
    for k in range(3):
        w, d = .150 - k * .012, .105 - k * .006; ph = rng.random(4) * 6; n = 26
        up = [[0] * (n + 1) for _ in range(n + 1)]; vs, fs, uv = [], [], []
        for s, sg in ((0, 1), (1, -1)):
            for j in range(n + 1):
                for i in range(n + 1):
                    u, q = i / n - .5, j / n - .5; e = min(.5 - abs(u), .5 - abs(q)); edge = min(1, e / .05)
                    b = .0042 * edge ** .5 * (1 if sg > 0 else -.1) + .0012 * math.sin(u * 15 + ph[0]) * math.cos(q * 11 + ph[1]) * edge
                    vs.append((u * w + .003 * math.sin(q * 9 + ph[2]), k * .0048 + .0014 + (b if sg > 0 else -.0012 * edge ** .5), q * d + .003 * math.sin(u * 8 + ph[3])))
        N = (n + 1) ** 2
        for j in range(n):
            for i in range(n):
                a0 = j * (n + 1) + i; fs.append((a0 + n + 1, a0 + n + 2, a0 + 1, a0)); q = [(i, j + 1), (i + 1, j + 1), (i + 1, j), (i, j)]; uv += [(l * w / n / .024, o * d / n / .024) for l, o in q]
        mesh('stat_cloth', vs[:N], fs, M.get('cloth_ochre'), (1.09, y, .12), (0, 17 + k * 2.5, 0), uvs=uv, angle=80)


# ---------------------------------------------------------------- routed cables
def clip(M, p, yaw=0, name='stat_cable_clip'):
    box(name, (.018, .009, .012), (p[0], p[1] + .0035, p[2]), M.get('black_plastic'), .0025, rot=(0, yaw, 0)); screw((p[0] + .0055, p[1] + .008, p[2]), M.get('screw'), .0022, 'y', segs=8)


def cables(ctx):
    M = ctx.M; y = ctx.desk + .0032; ca = M.get('cable')
    l = ctx.obj['lamp']['pos']; c = ctx.obj['console']['pos']; g = (-.10, y, -.88)
    tube('stat_cable_lamp', [(l[0] + .01, y + .010, l[2] - .074), (l[0] + .03, y, l[2] - .12), (l[0] + .14, y, l[2] - .20), (-.32, y, -.84), (-.17, y, -.852), (-.115, y + .003, -.872), (-.10, y - .02, -.88)], .0031, ca, 8, 8)
    clip(M, (-.38, ctx.desk, -.832), 5); clip(M, (-.24, ctx.desk, -.849), 0)
    e = c[0] - .09; z = c[2] - .1
    tube('stat_cable_console', [(e, y + .032, z - .012), (e, y + .022, z - .045), (e - .02, y + .002, z - .085), (e - .09, y, z - .19), (.02, y, -.46), (-.035, y, -.62), (-.05, y, -.76), (-.075, y + .003, -.86), (-.098, y - .02, -.882)], .0031, ca, 8, 8)
    tube('stat_cable_console2', [(e + .006, y + .030, z - .012), (e + .008, y + .018, z - .045), (e - .010, y + .001, z - .088), (e - .080, y, z - .195), (.028, y, -.462), (-.026, y, -.62), (-.042, y, -.76), (-.068, y + .003, -.862), (-.094, y - .02, -.884)], .0022, M.get('cable_red'), 7, 8)
    clip(M, (.024, ctx.desk, -.47), 62); clip(M, (-.034, ctx.desk, -.66), 80); clip(M, (e - .05, ctx.desk, z - .14), 45)
    # bundle in the tray and up the wall into the shell, low on the dark side
    for k, (r, m) in enumerate(((.0065, ca), (.0050, ca), (.0038, M.get('cable_red')), (.0055, M.get('cable')))):
        tube('stat_cable_tray', [(x, ctx.desk - .038 + r + .006 * (k == 3), back(x) - .035 - k * .014 + .004 * math.sin(x * 9 + k)) for x in np.linspace(-1.40, 2.05, 24)], r, m, 8, 3)
    # conduit following the wall below the text, saddled every 0.3 m
    for k in range(3):
        tube('stat_room_conduit', [wall_point(s, 1.0 + k * .019, .024 if not k else .022) for s in np.linspace(-3.0, -1.36, 20)], .0075 if k else .009, ca if k != 1 else M.get('anodised'), 8, 3)
    for s in np.arange(-2.95, -1.4, .3):
        p, r = facing(float(s), 1.019, .033); box('stat_room_saddle', (.018, .078, .006), p, M.get('aluminium_dark'), .002, rot=r)
        for dy in (-.034, .034): q, r = facing(float(s), 1.019 + dy, .036); screw(q, M.get('screw'), .003, 'z', name='stat_room_screw', rot=r, segs=8)
