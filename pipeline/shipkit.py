"""Hard-surface kit for the ship. Everything is numpy in three.js axes (x right, y up, z toward the viewer).

Surf   a smooth parametric surface, sampled into a table, that plates, windows and machinery can be laid on
Soup   collects triangles and quads with UVs and a tint for one material; becomes one Blender mesh
plates() cuts a surface into armour plates: real gaps, real thickness, chamfered edges, some left open over machinery
"""
import math
import bpy
import numpy as np

TILE = 1.9      # ship units covered by one repeat of the panel texture


class Soup:
    def __init__(self): self.v, self.f, self.uv, self.t, self.n = [], [], [], [], 0

    def add(self, v, f, uv, tint):
        v = np.asarray(v, float); self.v.append(v); self.uv.append(np.asarray(uv, float))
        self.t.append(np.broadcast_to(np.asarray(tint, float), (len(v), 3)))
        self.f += [tuple(i + self.n for i in q) for q in f]; self.n += len(v)

    def convex(self, v, f, uv, tint):
        """as add, turning every face away from the middle"""
        v = np.asarray(v, float); c = v.mean(0); out = []
        for q in f:
            p = v[list(q)]; n = np.cross(p[1] - p[0], p[2] - p[0]); out.append(q if n @ (p.mean(0) - c) >= 0 else q[::-1])
        self.add(v, out, uv, tint)

    def box(self, c, size, ax=None, tint=(1, 1, 1), ch=.12):
        """chamfered box; ax = rows of three unit vectors, ch = chamfer as a share of the smallest side"""
        ax = np.eye(3) if ax is None else np.asarray(ax, float); h = np.asarray(size, float) / 2; b = h.min() * ch * 2
        P, F = [], []
        for k in range(3):
            i, j = (k + 1) % 3, (k + 2) % 3
            for s in (-1, 1):
                q = []
                for a, d in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
                    p = np.zeros(3); p[k] = s * h[k]; p[i] = a * (h[i] - b); p[j] = d * (h[j] - b); q.append(len(P)); P.append(p)
                F.append(tuple(q))
        P = np.array(P); at = {}
        for i, p in enumerate(P): at.setdefault(tuple(np.sign(p).astype(int)), []).append(i)
        F += [tuple(x) for x in at.values()]
        for k in range(3):
            i, j = (k + 1) % 3, (k + 2) % 3
            for a in (-1, 1):
                for d in (-1, 1):
                    e = []
                    for s in (-1, 1):
                        key = [0, 0, 0]; key[k] = s; key[i] = a; key[j] = d; tri = at[tuple(key)]
                        e.append([x for x in tri if abs(abs(P[x][k]) - h[k]) > 1e-9])
                    x0, x1 = e; m = lambda q: abs(abs(P[q][i]) - h[i]) < 1e-9
                    F.append((next(q for q in x0 if m(q)), next(q for q in x0 if not m(q)), next(q for q in x1 if not m(q)), next(q for q in x1 if m(q))))
        uv = np.stack([P[:, 0] + P[:, 1] * .37, P[:, 2] + P[:, 1]], 1) / TILE + np.asarray(c)[:2] * .31
        self.convex(np.asarray(c) + P @ ax, F, uv, tint)

    def pane(self, c, size, ax):
        """flat rectangle facing along the middle axis"""
        c = np.asarray(c, float); a, b = ax[0] * size[0] / 2, ax[2] * size[1] / 2; v = [c - a - b, c + a - b, c + a + b, c - a + b]
        q = (0, 1, 2, 3) if np.cross(v[1] - v[0], v[2] - v[0]) @ ax[1] > 0 else (3, 2, 1, 0); self.add(v, [q], [(0, 0)] * 4, (1, 1, 1))

    def tube(self, pts, r, segs=8, tint=(1, 1, 1), closed=False, caps=True):
        p = np.asarray(pts, float); m = len(p); rr = np.broadcast_to(np.asarray(r, float), (m,))
        d = np.gradient(p, axis=0) if not closed else np.roll(p, -1, 0) - np.roll(p, 1, 0); d /= np.linalg.norm(d, axis=1, keepdims=True) + 1e-12
        ref = np.array([0, 1, 0.]) if abs(d[0][1]) < .9 else np.array([1, 0, 0.]); V, U = [], []; a = np.arange(segs) / segs * math.tau; L = 0
        for i in range(m):
            ref = ref - d[i] * (ref @ d[i]); ref /= np.linalg.norm(ref) + 1e-12; b = np.cross(d[i], ref)
            V.append(p[i] + rr[i] * (np.cos(a)[:, None] * ref + np.sin(a)[:, None] * b)); L += np.linalg.norm(p[i] - p[i - 1]) if i else 0
            U.append(np.stack([np.full(segs, L), a * rr[i]], 1) / TILE)
        F = []
        for i in range(m if closed else m - 1):
            k = (i + 1) % m
            F += [(i * segs + j, k * segs + j, k * segs + (j + 1) % segs, i * segs + (j + 1) % segs)[::-1] for j in range(segs)]
        if caps and not closed: F += [tuple(range(segs))[::-1], tuple((m - 1) * segs + j for j in range(segs))]
        self.add(np.concatenate(V), F, np.concatenate(U), tint)

    def cyl(self, a, b, r, segs=24, tint=(1, 1, 1), r2=None, ch=.0):
        """capped cylinder or cone with chamfered rims"""
        a, b = np.asarray(a, float), np.asarray(b, float); r2 = r if r2 is None else r2; d = (b - a) / np.linalg.norm(b - a); L = np.linalg.norm(b - a); ch = min(ch, L * .4, max(r, r2) * .4)
        pr = [(a + d * ch, r)] + [(b - d * ch, r2)]
        if ch: pr = [(a, r - ch)] + pr + [(b, r2 - ch)]
        self.lathe(pr, d, segs, tint, caps=True)

    def lathe(self, prof, d, segs, tint=(1, 1, 1), caps=False, rib=0, flip=False):
        """prof = [(centre point, radius)] along direction d; rib = radial depth of fine fluting"""
        d = np.asarray(d, float); ref = np.array([0, 1, 0.]) if abs(d[1]) < .9 else np.array([1, 0, 0.]); e = np.cross(ref, d); e /= np.linalg.norm(e); f = np.cross(d, e)
        a = np.arange(segs) / segs * math.tau; k = 1 - (rib * (np.arange(segs) % 2) if rib else 0); V, U, L = [], [], 0
        for i, (c, r) in enumerate(prof):
            c = np.asarray(c, float); V.append(c + (r * k)[:, None] * (np.cos(a)[:, None] * e + np.sin(a)[:, None] * f) if rib else c + r * (np.cos(a)[:, None] * e + np.sin(a)[:, None] * f))
            if i: L += math.hypot(np.linalg.norm(c - np.asarray(prof[i - 1][0])), r - prof[i - 1][1])
            U.append(np.stack([np.full(segs, L), a * max(p[1] for p in prof)], 1) / TILE)
        n = len(prof); F = [(i * segs + j, i * segs + (j + 1) % segs, (i + 1) * segs + (j + 1) % segs, (i + 1) * segs + j) for i in range(n - 1) for j in range(segs)]
        # duplicate rings at hard corners so shading stays crisp is left to the sharp-angle pass
        if flip: F = [q[::-1] for q in F]
        if caps: F += [tuple(range(segs))[::-1], tuple((n - 1) * segs + j for j in range(segs))]
        self.add(np.concatenate(V), F, np.concatenate(U), tint)

    def mesh(self, name, mat, parent=None, angle=32, uvs=True):
        from lib import C
        v = np.concatenate(self.v); v = np.stack([v[:, 0], -v[:, 2], v[:, 1]], 1); me = bpy.data.meshes.new(name)
        me.from_pydata(v.tolist(), [], self.f); li = np.empty(len(me.loops), np.int32); me.loops.foreach_get('vertex_index', li)
        if uvs:     # rounded to a tenth of a texel or so: the low bits would only cost download
            uv = me.uv_layers.new(name='UVMap'); uv.data.foreach_set('uv', (np.round(np.concatenate(self.uv)[li] * 4096) / 4096).astype(np.float32).ravel())
        col = me.color_attributes.new('Col', 'FLOAT_COLOR', 'CORNER'); t = np.concatenate(self.t)[li]; col.data.foreach_set('color', np.concatenate([t, np.ones((len(t), 1))], 1).astype(np.float32).ravel())
        me.materials.append(mat); me.polygons.foreach_set('use_smooth', np.ones(len(me.polygons), bool)); me.set_sharp_from_angle(angle=math.radians(angle)); me.update()
        ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(ob)
        if parent: ob.parent = parent; ob.matrix_parent_inverse.identity()
        return ob


class Surf:
    """fn(u, v) -> (..., 3), both 0..1, vectorised. `mid(u)` is a point inside, used to point normals outward."""

    def __init__(self, fn, mid, nu=160, nv=240, wrap_v=True):
        u, v = np.meshgrid(np.linspace(0, 1, nu + 1), np.linspace(0, 1, nv + 1), indexing='ij'); self.nu, self.nv, self.wrap = nu, nv, wrap_v
        P = fn(u, v); du = np.gradient(P, axis=0); dv = (np.roll(P[:, :-1], -1, 1) - np.roll(P[:, :-1], 1, 1)) if wrap_v else np.gradient(P, axis=1)
        if wrap_v: dv = np.concatenate([dv, dv[:, :1]], 1)
        N = np.cross(du, dv); N /= np.linalg.norm(N, axis=-1, keepdims=True) + 1e-12
        self.sign = np.where(((P - mid(u)) * N).sum(-1) >= 0, 1, -1)[nu // 2, nv // 3]; self.P, self.N = P, N * self.sign
        self.Lu = np.linalg.norm(np.diff(P, axis=0), axis=-1).sum(0).mean(); self.Lv = np.linalg.norm(np.diff(P, axis=1), axis=-1).sum(1)

    def _s(self, T, u, v):
        u = np.clip(np.asarray(u, float), 0, 1) * self.nu; v = np.asarray(v, float); v = (v % 1 if self.wrap else np.clip(v, 0, 1)) * self.nv
        i = np.minimum(u.astype(int), self.nu - 1); j = np.minimum(v.astype(int), self.nv - 1); a, b = (u - i)[..., None], (v - j)[..., None]
        return T[i, j] * (1 - a) * (1 - b) + T[i + 1, j] * a * (1 - b) + T[i, j + 1] * (1 - a) * b + T[i + 1, j + 1] * a * b

    def at(self, u, v, h=0):
        n = self._s(self.N, u, v); n = n / (np.linalg.norm(n, axis=-1, keepdims=True) + 1e-12); return self._s(self.P, u, v) + n * np.asarray(h, float)[..., None]

    def frame(self, u, v):
        """rows: along u, outward normal, across"""
        e = 1e-3; p = self.at(u, v); t = self.at(min(u + e, 1), v) - self.at(max(u - e, 0), v); n = self.at(u, v, 1) - p; t -= n * (t @ n); t /= np.linalg.norm(t)
        return p, np.array([t, n, np.cross(t, n)])

    def lv(self, u): return self.Lv[int(np.clip(u, 0, 1) * self.nu)]

    def skin(self, soup, h, nu, nv, tint):
        """the whole surface as one sheet"""
        u, v = np.meshgrid(np.linspace(0, 1, nu + 1), np.linspace(0, 1, nv + 1), indexing='ij'); P = self.at(u, v * (1 - 1e-9), np.full(u.shape, h)); w = nv + 1
        F = [(i * w + j, (i + 1) * w + j, (i + 1) * w + j + 1, i * w + j + 1)[::self.sign] for i in range(nu) for j in range(nv)]
        soup.add(P.reshape(-1, 3), F, np.stack([u * self.Lu, v * self.Lv.mean()], -1).reshape(-1, 2) / TILE, tint)

    def plate(self, soup, u0, u1, v0, v1, h, thick, tint, rng, ch=.006, step=.13):
        Lu, Lv = self.Lu, self.lv((u0 + u1) / 2); a, b = (u1 - u0) * Lu, (v1 - v0) * Lv
        nu, nv = max(1, round(a / step)), max(1, round(b / step)); cu, cv = min(ch, a * .2) / Lu, min(ch, b * .2) / Lv
        U = np.concatenate([[u0, u0], np.linspace(u0 + cu, u1 - cu, nu + 1), [u1, u1]]); V = np.concatenate([[v0, v0], np.linspace(v0 + cv, v1 - cv, nv + 1), [v1, v1]])
        lu = np.array([0, 1] + [2] * (nu + 1) + [1, 0]); lv = np.array([0, 1] + [2] * (nv + 1) + [1, 0]); lev = np.minimum(lu[:, None], lv[None])
        H = np.choose(lev, [h - thick, h - min(ch, thick * .5), h]); uu, vv = np.meshgrid(U, V, indexing='ij'); w = len(V)
        P = self.at(uu, vv, H).reshape(-1, 3); o = rng.random(2)
        F = [(i * w + j, (i + 1) * w + j, (i + 1) * w + j + 1, i * w + j + 1)[::self.sign] for i in range(len(U) - 1) for j in range(w - 1)]
        soup.add(P, F, (np.stack([(uu - u0) * Lu, (vv - v0) * Lv], -1).reshape(-1, 2)) / TILE + o, tint)


def split(rect, size, rng, stop):
    """cut a rectangle (metric size given by `size(rect)`) into smaller ones, always across its longer side"""
    a, b = size(rect)
    if max(a, b) < stop[0] or (max(a, b) < stop[1] and rng.random() < .30): return [rect]
    u0, u1, v0, v1 = rect; k = rng.choice([.5, .5, .38, .62, .3, .7])
    if a > b * .9: m = u0 + (u1 - u0) * k; r = [(u0, m, v0, v1), (m, u1, v0, v1)]
    else: m = v0 + (v1 - v0) * k; r = [(u0, u1, v0, m), (u0, u1, m, v1)]
    return [x for q in r for x in split(q, size, rng, stop)]


def plates(kit, S, rect, rng, stop=(.22, .62), gap=.008, h=(.012, .030), tone=None, open_=.10, keep=None):
    """armour over part of a surface; returns the open bays so the caller can fill them"""
    bays = []
    for u0, u1, v0, v1 in split(rect, lambda r: ((r[1] - r[0]) * S.Lu, (r[3] - r[2]) * S.lv((r[0] + r[1]) / 2)), rng, stop):
        gu, gv = gap / 2 / S.Lu, gap / 2 / S.lv((u0 + u1) / 2); q = (u0 + gu, u1 - gu, v0 + gv, v1 - gv)
        if keep and not keep((u0 + u1) / 2, (v0 + v1) / 2): continue
        if rng.random() < open_: bays.append(q); fill(kit, S, q, rng); continue
        t = np.array(tone(rng, (u0 + u1) / 2, (v0 + v1) / 2)) * (1 + rng.normal(0, .035)); hh = rng.uniform(*h)
        S.plate(kit['paint'], *q, hh, hh + .012, t, rng)
        a, b = (q[1] - q[0]) * S.Lu, (q[3] - q[2]) * S.lv((u0 + u1) / 2)
        if min(a, b) > .12 and rng.random() < .30: detail(kit, S, q, hh, rng, t)
    return bays


GREY, DARK, STEEL, BRONZE = (.16, .16, .165), (.035, .036, .040), (.50, .49, .47), (.42, .28, .15)


def on(S, u, v, h, size, soup, tint, turn=0, ch=.12):
    p, f = S.frame(u, v)
    if turn: c, s = math.cos(turn), math.sin(turn); f = np.array([f[0] * c + f[2] * s, f[1], f[2] * c - f[0] * s])
    soup.box(p + f[1] * (h + size[1] / 2), size, f, tint, ch)


def fill(kit, S, q, rng):
    """machinery in an open bay: runs of pipe, boxes, valves"""
    u0, u1, v0, v1 = q; Lu, Lv = S.Lu, S.lv((u0 + u1) / 2); a, b = (u1 - u0) * Lu, (v1 - v0) * Lv
    for _ in range(int(3 + a * b * 90)):
        w, d = rng.uniform(.02, .09), rng.uniform(.015, .06); t = [GREY, STEEL, DARK, BRONZE][rng.choice(4, p=[.45, .25, .2, .1])]
        on(S, u0 + (u1 - u0) * rng.uniform(.12, .88), v0 + (v1 - v0) * rng.uniform(.12, .88), -.006, (min(w, a * .6), rng.uniform(.008, .024), min(d, b * .6)), kit['metal' if t in (STEEL, BRONZE) else 'paint'], t, rng.choice([0, math.pi / 2]))
    for _ in range(int(2 + b * 12)):
        vv = v0 + (v1 - v0) * rng.uniform(.1, .9); j = (v1 - v0) * rng.uniform(-.2, .2); us = np.linspace(u0, u1, 6); vs = vv + j * np.clip((us - u0) / (u1 - u0) * 3 - 1, 0, 1); vs = np.clip(vs, v0 + (v1 - v0) * .06, v1 - (v1 - v0) * .06)
        kit['metal'].tube(S.at(us, vs, np.full(6, rng.uniform(.004, .016))), rng.uniform(.0035, .008), 6, [STEEL, BRONZE, GREY][rng.choice(3)])


def detail(kit, S, q, h, rng, tint):
    """things bolted to a plate"""
    u0, u1, v0, v1 = q; Lu, Lv = S.Lu, S.lv((u0 + u1) / 2); a, b = (u1 - u0) * Lu, (v1 - v0) * Lv; um, vm = (u0 + u1) / 2, (v0 + v1) / 2; k = rng.random()
    if k < .26:      # raised hatch
        on(S, um, vm, h - .002, (min(.13, a * .6), .010, min(.10, b * .6)), kit['paint'], np.array(tint) * rng.choice([.55, .8, 1.05]), 0, .3)
    elif k < .50:    # louvres
        n = int(min(.20, a * .7) / .016); on(S, um, vm, h - .010, (n * .016 + .012, .0125, min(.10, b * .6)), kit['paint'], DARK)
        for i in range(n): on(S, um + (i - (n - 1) / 2) * .016 / Lu, vm, h - .001, (.007, .010, min(.092, b * .55)), kit['paint'], GREY)
    elif k < .74:    # handrail
        L = min(.24, a * .75); us = um + np.linspace(-.5, .5, 5) * L / Lu; H = np.array([h, h + .026, h + .026, h + .026, h]); kit['metal'].tube(S.at(us + np.array([1, 0, 0, 0, -1]) * .002, np.full(5, vm), H), .0035, 6, STEEL)
    elif k < .90:    # equipment box with a cable
        on(S, um, vm, h - .002, (min(.09, a * .5), .032, min(.07, b * .5)), kit['paint'], GREY); us = np.linspace(um, u0, 4); kit['metal'].tube(S.at(us, vm + (v1 - v0) * np.array([0, .1, .22, .22]), np.full(4, h + .005)), .004, 6, DARK)
    else:            # thin bronze strip
        on(S, um, vm, h - .001, (a * .8, .003, .010), kit['metal'], BRONZE)


def windows(kit, S, u, v, n, du=0, dv=0, size=(.034, .048), h=.020, lit=.8, rng=None):
    """a row of small panes in a dark recess"""
    for i in range(n):
        uu, vv = u + du * (i - (n - 1) / 2) / S.Lu, v + dv * (i - (n - 1) / 2) / S.lv(u)
        on(S, uu, vv, h - .010, (size[0] + .014, .018, size[1] + .014), kit['paint'], DARK, 0, .2)
        p, f = S.frame(uu, vv); kit['warm' if rng.random() < lit else 'glass'].pane(p + f[1] * (h + .0095), size, f)


# ---------- textures ----------
def sheet():
    """panel texture: fine seams, fasteners, vents, streaks. Returns PNG paths for colour, roughness and normal."""
    from materials import noise, save_image, srgb
    n = 2048; r = np.random.default_rng(77); H = np.zeros((n, n)); A = np.ones((n, n)); R = np.ones((n, n))

    def cut(x0, y0, x1, y1, d):
        w, h = x1 - x0, y1 - y0
        if d and max(w, h) > 150 and (max(w, h) > 420 or r.random() < .72):
            k = r.choice([.5, .4, .6, .33, .67])
            if w > h: m = int(x0 + w * k); cut(x0, y0, m, y1, d - 1); cut(m, y0, x1, y1, d - 1)
            else: m = int(y0 + h * k); cut(x0, y0, x1, m, d - 1); cut(x0, m, x1, y1, d - 1)
            return
        s = np.s_[y0:y1, x0:x1]; H[s] += r.normal(0, .10); A[s] *= 1 + r.normal(0, .045) - (.22 if r.random() < .05 else 0); R[s] *= 1 + r.normal(0, .10)
        for q in (np.s_[y0:y1, x0:x0 + 3], np.s_[y0:y0 + 3, x0:x1]): H[q] -= .8; A[q] *= .55
        if min(w, h) > 60:
            for u in range(x0 + 16, x1 - 8, 26):
                for y in (y0 + 12, y1 - 12): H[y - 2:y + 2, u - 2:u + 2] += .5; A[y - 2:y + 2, u - 2:u + 2] *= .8
            k = r.random(); cx, cy = (x0 + x1) // 2, (y0 + y1) // 2
            if k < .12:
                for y in range(cy - 24, cy + 24, 8): H[y:y + 4, cx - 34:cx + 34] -= .9; A[y:y + 4, cx - 34:cx + 34] *= .45
            elif k < .24: H[cy - 26:cy + 26, cx - 36:cx + 36] += .35; H[cy - 22:cy + 22, cx - 32:cx + 32] -= .1; A[cy - 26:cy + 26, cx - 36:cx + 36] *= .93
            elif k < .30: A[y0 + 20:y0 + 26, x0 + 20:x0 + 90] *= .4      # stencil line
    cut(0, 0, n, n, 9)
    st = noise(n, [(60, 2.2, 1)], 21); bl = noise(n, [(5, 5, 1), (18, 18, .6)], 22); fi = noise(n, [(300, 300, 1)], 23)
    A *= 1 + .045 * np.minimum(st, .5) + .035 * bl; R *= 1 + .09 * bl + .05 * st; H += fi * .02
    sx = n * .00125; dx = (np.roll(H, -1, 1) - np.roll(H, 1, 1)) * sx; dy = -(np.roll(H, -1, 0) - np.roll(H, 1, 0)) * sx; l = np.sqrt(dx * dx + dy * dy + 1)
    col = srgb(np.clip(np.repeat(np.clip(A, 0, 1.25)[..., None], 3, 2) / 1.25, 0, 1))
    return save_image('ship_c', col, True), save_image('ship_mr', np.stack([np.ones_like(R), np.clip(R * .47, .05, 1), np.zeros_like(R)], -1), False), save_image('ship_n', np.stack([-dx / l, -dy / l, 1 / l], -1) * .5 + .5, False)


def crinkle():
    from materials import noise, save_image
    n = 512; a = np.abs(noise(n, [(9, 9, 1)], 31)); b = np.abs(noise(n, [(22, 22, 1)], 32)); H = -(np.minimum(a, .7) + .5 * np.minimum(b, .7)); s = 7
    dx = (np.roll(H, -1, 1) - np.roll(H, 1, 1)) * s; dy = -(np.roll(H, -1, 0) - np.roll(H, 1, 0)) * s; l = np.sqrt(dx * dx + dy * dy + 1)
    return save_image('ship_foil_n', np.stack([-dx / l, -dy / l, 1 / l], -1) * .5 + .5, False)


def textured(name, color, rough, metal, col=None, mr=None, nrm=None, strength=1):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']; m.use_backface_culling = False
    b.inputs['Base Color'].default_value = (*color, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal

    def img(i): t = nt.nodes.new('ShaderNodeTexImage'); t.image = i; return t
    if col: nt.links.new(img(col).outputs[0], b.inputs['Base Color'])
    if mr: s = nt.nodes.new('ShaderNodeSeparateColor'); nt.links.new(img(mr).outputs[0], s.inputs[0]); nt.links.new(s.outputs[1], b.inputs['Roughness']); nt.links.new(s.outputs[2], b.inputs['Metallic'])
    if nrm: k = nt.nodes.new('ShaderNodeNormalMap'); k.inputs[0].default_value = strength; nt.links.new(img(nrm).outputs[0], k.inputs[1]); nt.links.new(k.outputs[0], b.inputs['Normal'])
    return m


def bake_ao(ob, others, dist=.9, samples=48):
    """ambient occlusion of one mesh, multiplied into its tint"""
    sc = bpy.context.scene; me = ob.data; ao = me.color_attributes.new('AO', 'FLOAT_COLOR', 'CORNER'); me.color_attributes.active_color = ao
    if not sc.world: sc.world = bpy.data.worlds.new('w')
    sc.world.light_settings.distance = dist; sc.cycles.samples = samples
    for o in bpy.data.objects:
        if o.type == 'MESH': o.hide_render = o is not ob and o not in others; o.select_set(o is ob)
    bpy.context.view_layer.objects.active = ob
    bpy.ops.object.bake(type='AO', target='VERTEX_COLORS')
    n = len(me.loops); a = np.empty(n * 4, np.float32); ao.data.foreach_get('color', a); c = np.empty(n * 4, np.float32); col = me.color_attributes['Col']; col.data.foreach_get('color', c)
    a = a.reshape(-1, 4)[:, :1]; c = c.reshape(-1, 4)
    # average over each vertex so neighbouring faces agree on smooth surfaces and noise halves
    li = np.empty(n, np.int32); me.loops.foreach_get('vertex_index', li); s = np.bincount(li, a[:, 0], len(me.vertices)); k = np.bincount(li, minlength=len(me.vertices)); a = (s / np.maximum(k, 1))[li][:, None]
    c[:, :3] = np.round(c[:, :3] * (.26 + .74 * np.clip(a, 0, 1) ** 1.2) * 48) / 48     # few distinct values pack far smaller; the paint texture hides the steps
    col.data.foreach_set('color', c.ravel()); me.color_attributes.remove(me.color_attributes['AO']); me.color_attributes.active_color = me.color_attributes['Col']
