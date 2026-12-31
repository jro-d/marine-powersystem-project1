"""Modelling kit for the detailed equipment models (Blender, no modifiers left on export).

Axes while modelling: x = length (forward), y = across (-y is the front of a cabinet), z = up. Units are metres.
A model is a list of parts. Everything drawn inside `with part(...)` becomes one selectable part, which may be repeated
(`inst`) and carries its name, description, explode vector and explode order to the web page as glTF extras.
Surface detail comes from the page's material library: each material here says which one it uses (`kind`).
"""
import re
from casing import CASING
import bpy, bmesh, math, os, json
from contextlib import contextmanager
from mathutils import Matrix, Vector as V
from mathutils.geometry import tessellate_polygon

PI = math.pi
# name: (colour, metalness, roughness, kind of surface detail)
MATS = {
    'green': ('8a9f96', .05, .5, 'paint'), 'dgreen': ('66796f', .05, .52, 'paint'), 'grey': ('97a2a7', .05, .5, 'paint'),
    'lgrey': ('d3d8d8', .02, .5, 'paint'), 'cream': ('dedaca', .02, .5, 'paint'), 'white': ('eef0ef', .02, .46, 'paint'),
    'blue': ('6485a0', .05, .5, 'paint'), 'lblue': ('9bb3c0', .05, .5, 'paint'), 'red': ('ad463b', .02, .48, 'paint'),
    'orange': ('d98048', .02, .5, 'paint'), 'yellow': ('dfb751', .02, .5, 'paint'), 'dark': ('6f7b83', .1, .54, 'paint'),
    'black': ('31383d', .05, .55, 'paint'), 'seagreen': ('9ab3aa', .05, .5, 'paint'), 'primer': ('8a4a3d', .02, .7, 'paint'),
    'cast': ('7b8285', .45, .62, 'cast'), 'castdark': ('535b60', .4, .64, 'cast'), 'castgreen': ('86998f', .06, .58, 'cast'),
    'castblue': ('65859d', .06, .58, 'cast'), 'castgrey': ('a2aaad', .12, .58, 'cast'), 'castseagreen': ('9ab3aa', .06, .58, 'cast'),
    'castred': ('a54c41', .05, .58, 'cast'), 'castdgreen': ('62766d', .06, .58, 'cast'),
    'steel': ('b4babd', .9, .36, 'brushed'), 'dsteel': ('6d757a', .85, .44, 'brushed'), 'machined': ('d0d4d6', .95, .24, 'brushed'),
    'stainless': ('c4c9cb', .95, .3, 'brushed'), 'galv': ('b3babc', .6, .52, 'galv'), 'alu': ('ccd0d2', .85, .42, 'brushed'),
    'brass': ('d0b684', .9, .34, 'brushed'), 'bronze': ('c4a37a', .9, .36, 'cast'), 'propbronze': ('cdb074', .95, .26, 'brushed'),
    'copper': ('cc967a', .92, .34, 'brushed'), 'babbitt': ('adaeaa', .8, .42, 'brushed'), 'silver': ('e2e5e5', .95, .26, 'brushed'),
    'lam': ('78828a', .55, .5, 'lam'), 'enamel': ('bd8a66', .5, .38, 'winding'), 'tape': ('cbb98a', .02, .78, 'fabric'),
    'resin': ('b8826f', .02, .48, 'plain'), 'epoxy': ('97594c', .02, .4, 'plain'), 'porcelain': ('7a4f3f', .02, .18, 'plain'),
    'ceramic': ('eeebe2', .02, .24, 'plain'), 'insul': ('c1c6c6', .25, .64, 'fabric'), 'lagging': ('dcd9cf', .02, .86, 'fabric'),
    'rubber': ('34383b', .0, .88, 'cast'), 'plastic': ('3a4146', .0, .5, 'plain'), 'gplastic': ('bdc3c4', .0, .5, 'plain'),
    'wplastic': ('ebecea', .0, .45, 'plain'), 'pcb': ('2f6b4d', .1, .48, 'plain'), 'gasket': ('4f6b66', .0, .82, 'fabric'),
    'checker': ('899195', .7, .5, 'checker'), 'glass': ('c3dae0', .0, .06, 'glass'), 'lens_g': ('45bd78', .0, .2, 'lamp'),
    'lens_r': ('dd4436', .0, .2, 'lamp'), 'lens_a': ('eda636', .0, .2, 'lamp'), 'lens_b': ('4a90d8', .0, .2, 'lamp'), 'lens_w': ('f4f3ea', .0, .2, 'lamp'),
    'cred': ('a85247', .0, .58, 'plain'), 'cblack': ('363b3f', .0, .58, 'plain'), 'cyellow': ('d8bc58', .0, .58, 'plain'),
    'cblue': ('4e76a8', .0, .58, 'plain'), 'corange': ('d98048', .0, .58, 'plain'), 'cgreen': ('579557', .0, .58, 'plain'),
    'cwhite': ('e6e7e4', .0, .58, 'plain'), 'wood': ('8a6a4a', .0, .62, 'plain'), 'foam': ('e6dcb4', .0, .9, 'cast'), 'hot': ('7d6152', .5, .6, 'cast'),
    'skin': ('b9805f', .0, .62, 'skin'), 'cloth': ('34506b', .0, .92, 'cloth'), 'reflect': ('e3e6e4', .1, .4, 'plain'), 'hair': ('2a211c', .0, .8, 'plain'),
}

class Part:
    def __init__(s, **k): s.__dict__.update(k); s.v = []; s.f = []; s.m = []; s.dv = []; s.df = []; s.dm = []; s.solid = []
S = type('S', (), {})()
S.detail = 1   # below 1 draws a coarse version for the ship: fewer sides on round parts, no chamfers, no washers
S.slits = False # draw the air slots of a panel on the ship too, as dark strips

def begin():
    S.parts = []; S.M = Matrix(); S.cur = None; S.shift = V((0, 0, 0)); S.first = 0; S.until = 0; S.since = 0; S.spread = 1

@contextmanager
def at(x=0, y=0, z=0, rx=0, ry=0, rz=0, s=1):
    old = S.M
    S.M = old @ Matrix.Translation((x, y, z)) @ Matrix.Rotation(math.radians(rz), 4, 'Z') @ Matrix.Rotation(math.radians(ry), 4, 'Y') @ Matrix.Rotation(math.radians(rx), 4, 'X') @ Matrix.Scale(s, 4)
    try: yield
    finally: S.M = old

@contextmanager
def moved(x=0, y=0, z=0, order=0, until=0, since=0):
    """Everything inside is first taken away as a whole by this much (at its own turn, `order`), and then comes apart.
    until: the share of the way (0 to 1) at which it has been taken away; only near that point do its own parts start to move. since: the share of the way at which it sets off."""
    old = S.shift, S.first, S.until, S.since; S.shift = old[0] + V((x, y, z)); S.first = order; S.until = until; S.since = since
    try: yield
    finally: S.shift, S.first, S.until, S.since = old

@contextmanager
def part(label, info='', ex=(0, 0, 0), order=1, inst=None, exi=None, case=False, when=None):
    """Start a part. case: it belongs to the outer casing, which `See inside` makes see-through. ex: how far it moves when exploded. order: 0 moves first. when: (from, to) in place of an order, for a part that has to wait until another is out of its way. inst: offsets of the copies; exi(i): their own explode vectors."""
    R = S.M.to_3x3()
    p = Part(label=label, info=info, order=order, case=case)
    inst = inst or [(0, 0, 0)]
    p.inst = [R @ V(i) for i in inst]
    p.ex = [R @ V(exi(i) if exi else ex) * S.spread for i in range(len(inst))]; p.lift = S.shift * S.spread; p.first = S.first; p.until = S.until; p.since = S.since; p.when = when
    prev, S.cur = S.cur, p
    try: yield p
    finally: S.cur = prev
    if p.v or p.dv: S.parts.append(p)

def add(verts, faces, mat):
    p = S.cur; b = len(p.v); M = S.M
    p.v += [M @ V(v) for v in verts]; p.f += [[b + i for i in f] for f in faces]; p.m += [mat] * len(faces); p.solid += [b] * len(faces)
    assert mat in MATS, mat

# ---------- polygons
ROUND = .0045  # edges with a radius from here on (metres) are really round; smaller ones are a single chamfer
def unit(): return S.M.median_scale
def rounded(k): return k * unit() >= (ROUND if unit() > .5 else ROUND * .24)  # instruments are looked at from close by
def coarse(n): return n if S.detail >= 1 or n <= 6 else max(6, 2 * round(n * S.detail / 2))
def chamfer(pts, c, closed=True, minturn=.45, keep=None):
    """Cut the corners of a polygon."""
    if c <= 0 or S.detail < 1: return list(pts)
    out = []; n = len(pts)
    for i, p in enumerate(pts):
        if (not closed and i in (0, n - 1)) or (keep and keep(p)): out.append(p); continue
        a, b, q = V(pts[i - 1]), V(pts[(i + 1) % n]), V(p); d1, d2 = a - q, b - q
        if d1.length < 1e-7 or d2.length < 1e-7: out.append(p); continue
        turn = PI - d1.angle(d2)
        if turn < minturn: out.append(p); continue
        k = min(c, d1.length * .4, d2.length * .4)
        u, w = q + d1.normalized() * k, q + d2.normalized() * k
        out += [tuple(u), tuple((u + w) / 4 + q / 2), tuple(w)] if rounded(k) and turn > 1 else [tuple(u), tuple(w)]
    return out
def fillet(pts, r, n=5, closed=True):
    n = n if S.detail >= 1 else max(2, n // 2)
    out = []; N = len(pts)
    for i, p in enumerate(pts):
        if not closed and i in (0, N - 1): out.append(tuple(p)); continue
        q = V(p); a, b = V(pts[i - 1]) - q, V(pts[(i + 1) % N]) - q; k = min(r, a.length * .49, b.length * .49)
        a, b = q + a.normalized() * k, q + b.normalized() * k
        for j in range(n + 1): t = j / n; out.append(tuple(a * (1 - t) ** 2 + q * 2 * t * (1 - t) + b * t * t))
    return out
def rect(w, h, cx=0, cy=0): return [(cx - w / 2, cy - h / 2), (cx + w / 2, cy - h / 2), (cx + w / 2, cy + h / 2), (cx - w / 2, cy + h / 2)]
def rrect(w, h, r, cx=0, cy=0, n=5): return fillet(rect(w, h, cx, cy), r, n)
def circ(r, n=32, cx=0, cy=0, a0=0, a1=360):
    full = abs(a1 - a0) >= 360; k = n if full else n + 1
    return [(cx + r * math.cos(math.radians(a0 + (a1 - a0) * i / n)), cy + r * math.sin(math.radians(a0 + (a1 - a0) * i / n))) for i in range(k)]

# ---------- solids
def box(c, size, mat, ch=None):
    """Box centred on c with chamfered edges."""
    if S.detail < 1:
        x, y, z = [s / 2 for s in size]; add([(c[0] + a * x, c[1] + b * y, c[2] + d * z) for a in (-1, 1) for b in (-1, 1) for d in (-1, 1)], [[0, 1, 3, 2], [4, 6, 7, 5], [0, 4, 5, 1], [2, 3, 7, 6], [0, 2, 6, 4], [1, 5, 7, 3]], mat); return
    x, y, z = [s / 2 for s in size]; k = min(min(.012 / unit(), max(.003, min(x, y, z) * .09)) if ch is None else ch, x * .5, y * .5, z * .5)
    if rounded(k): roundbox(c, (x, y, z), k, mat); return
    vs = []; ix = {}
    for sx in (-1, 1):
        for sy in (-1, 1):
            for sz in (-1, 1):
                for a in range(3):
                    p = [sx * (x - k), sy * (y - k), sz * (z - k)]; p[a] = (sx * x, sy * y, sz * z)[a]
                    ix[sx, sy, sz, a] = len(vs); vs.append((c[0] + p[0], c[1] + p[1], c[2] + p[2]))
    f = []
    for a in range(3):
        b, d = (a + 1) % 3, (a + 2) % 3
        def key(sa, sb, sd, w):
            s = [0, 0, 0]; s[a] = sa; s[b] = sb; s[d] = sd; return ix[s[0], s[1], s[2], w]
        for s in (-1, 1): f.append([key(s, -1, -1, a), key(s, 1, -1, a), key(s, 1, 1, a), key(s, -1, 1, a)])
        for sb in (-1, 1):
            for sd in (-1, 1): f.append([key(-1, sb, sd, b), key(1, sb, sd, b), key(1, sb, sd, d), key(-1, sb, sd, d)])
    for sx in (-1, 1):
        for sy in (-1, 1):
            for sz in (-1, 1): f.append([ix[sx, sy, sz, 0], ix[sx, sy, sz, 1], ix[sx, sy, sz, 2]])
    add(vs, f, mat)
def roundbox(c, half, k, mat):
    """Box with round edges and ball corners: two steps along every edge."""
    co = [(-h, -h + k, h - k, h) for h in half]; ix = {}; vs = []; f = []
    def at_(i, j, l):
        if (i, j, l) not in ix:
            o = V([(-1, 0, 0, 1)[q] for q in (i, j, l)]); n = o.normalized() * k; ix[i, j, l] = len(vs)
            vs.append(tuple(c[a] + (co[a][1] if q < 2 else co[a][2]) + n[a] for a, q in enumerate((i, j, l))))
        return ix[i, j, l]
    for a in range(3):
        for e in (0, 3):
            for u in range(3):
                for v in range(3):
                    q = []
                    for du, dv in ((0, 0), (1, 0), (1, 1), (0, 1)): t = [0, 0, 0]; t[a] = e; t[(a + 1) % 3] = u + du; t[(a + 2) % 3] = v + dv; q.append(at_(*t))
                    f.append(q)
    add(vs, f, mat)
def bx(x0, x1, y0, y1, z0, z1, mat, ch=None): box(((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), (abs(x1 - x0), abs(y1 - y0), abs(z1 - z0)), mat, ch)

def frame(d):
    d = V({'x': (1, 0, 0), 'y': (0, 1, 0), 'z': (0, 0, 1), '-x': (-1, 0, 0), '-y': (0, -1, 0), '-z': (0, 0, -1)}.get(d, d) if isinstance(d, str) else d).normalized()
    u = V((0, 0, 1)) if abs(d.z) < .9 else V((1, 0, 0)); a = (u - d * u.dot(d)).normalized(); return d, a, d.cross(a)
def lathe(prof, mat, o=(0, 0, 0), d='x', seg=48, a0=0, a1=360, ch=.003, scale=(1, 1)):
    """Turn the closed outline [(axial, radius), ...] about the axis through o along d. a0..a1 gives a sector with flat cut faces;
    the angle starts at 'up' for a horizontal axis. scale squashes the section."""
    seg = coarse(seg); prof = chamfer(prof, ch, True, keep=lambda p: p[1] < 1e-6) if ch else list(prof)
    prof = [(a, max(0, r)) for a, r in prof]; d, a, b = frame(d); o = V(o); full = abs(a1 - a0) >= 360; n = seg if full else max(2, int(seg * abs(a1 - a0) / 360)); cols = n if full else n + 1
    vs = []; ids = []
    for ax, r in prof:
        if r < 1e-6: vs.append(o + d * ax); ids.append([len(vs) - 1] * cols); continue
        row = []
        for i in range(cols):
            t = math.radians(a0 + (a1 - a0) * i / n); row.append(len(vs)); vs.append(o + d * ax + a * (r * math.cos(t) * scale[0]) + b * (r * math.sin(t) * scale[1]))
        ids.append(row)
    f = []; m = len(prof)
    for j in range(m):
        k = (j + 1) % m
        if prof[j][1] < 1e-6 and prof[k][1] < 1e-6: continue
        for i in range(n):
            q = [ids[j][i], ids[j][(i + 1) % cols], ids[k][(i + 1) % cols], ids[k][i]]; q = list(dict.fromkeys(q))
            if len(q) > 2: f.append(q)
    if not full:
        for i in (0, cols - 1):
            q = list(dict.fromkeys(ids[j][i] for j in range(m)))
            if len(q) > 2: f.append(q)
    add(vs, f, mat)
def cyl(p0, p1, r, mat, r2=None, seg=32, ch=.003, ri=0):
    p0, p1 = V(p0), V(p1); L = (p1 - p0).length; r2 = r if r2 is None else r2
    prof = [(0, ri), (0, r), (L, r2), (L, ri if ri == 0 else ri * r2 / r)]
    lathe(prof, mat, p0, p1 - p0, seg, ch=min(ch, L * .2, r * .3))
def cx(x0, x1, r, mat, y=0, z=0, **k): cyl((x0, y, z), (x1, y, z), r, mat, **k)
def cy(y0, y1, r, mat, x=0, z=0, **k): cyl((x, y0, z), (x, y1, z), r, mat, **k)
def cz(z0, z1, r, mat, x=0, y=0, **k): cyl((x, y, z0), (x, y, z1), r, mat, **k)
def ball(c, r, mat, seg=24, sq=1): lathe([(-r * math.cos(PI * i / 12) * sq, r * math.sin(PI * i / 12)) for i in range(13)], mat, c, 'z', seg, ch=0)

def prism(poly, a, b, mat, ax='y', holes=(), ch=.003):
    """Extrude an outline from a to b along ax. Outline axes: x -> (y,z), y -> (x,z), z -> (x,y). holes: more outlines."""
    put = {'x': lambda p, t: (t, p[0], p[1]), 'y': lambda p, t: (p[0], t, p[1]), 'z': lambda p, t: (p[0], p[1], t)}[ax]
    if a > b: a, b = b, a
    loops = [list(poly)] + [list(h) for h in holes]; area = lambda l: sum(l[i - 1][0] * l[i][1] - l[i][0] * l[i - 1][1] for i in range(len(l)))
    for i, l in enumerate(loops):
        if (area(l) > 0) != (i == 0): loops[i] = l[::-1]
    c = min(ch, (b - a) * .3) if S.detail >= 1 else 0; vs = []; f = []; tops = []; bots = []
    for l in loops:
        n = len(l); ins = []
        for i in range(n):
            p, q, r = V(l[i - 1]), V(l[i]), V(l[(i + 1) % n]); e1, e2 = (q - p).normalized(), (r - q).normalized()
            nn = V((-e1.y - e2.y, e1.x + e2.x)); k = nn.length
            ins.append(tuple(q + nn / k * c * min(2, 2 / k)) if k > 1e-4 else tuple(q))
        s = len(vs); mid = [tuple(V(p) * .71 + V(q) * .29) for p, q in zip(l, ins)]
        rows = [(ins, a), (mid, a + c * .29), (l, a + c), (l, b - c), (mid, b - c * .29), (ins, b)] if rounded(c) else [(ins, a), (l, a + c), (l, b - c), (ins, b)] if c > 1e-5 else [(l, a), (l, b)]
        for pts, t in rows: vs += [put(p, t) for p in pts]
        for j in range(len(rows) - 1):
            for i in range(n): f.append([s + j * n + i, s + j * n + (i + 1) % n, s + (j + 1) * n + (i + 1) % n, s + (j + 1) * n + i])
        bots.append((ins if c > 1e-5 else l, s)); tops.append((ins if c > 1e-5 else l, s + (len(rows) - 1) * n))
    for caps in (bots, tops):
        flat = [i + s for l, s in caps for i in range(len(l))]
        if len(caps) == 1: f.append(flat)
        else: f += [[flat[i] for i in t] for t in tessellate_polygon([[V((p[0], p[1], 0)) for p in l] for l, _ in caps])]
    add(vs, f, mat)

def sweep(pts, sec, mat, closed=False, up=None):
    """Sweep the closed section [(u, v), ...] along the points."""
    P = [V(p) for p in pts]; n = len(P); k = len(sec); vs = []; f = []; last = None; nrm = None
    for i, p in enumerate(P):
        t = ((P[(i + 1) % n] if closed or i < n - 1 else p) - (P[i - 1] if closed or i else p)).normalized()
        if up is not None: nrm = V(up)
        elif nrm is None: nrm = frame(t)[1]
        else: nrm = last.rotation_difference(t) @ nrm
        nrm = (nrm - t * nrm.dot(t)).normalized(); last = t; b = t.cross(nrm)
        vs += [p + nrm * u + b * v for u, v in sec]
    for i in range(n if closed else n - 1):
        j = (i + 1) % n
        for a in range(k): f.append([i * k + a, i * k + (a + 1) % k, j * k + (a + 1) % k, j * k + a])
    if not closed: f += [list(range(k)), [(n - 1) * k + a for a in range(k)]]
    add(vs, f, mat)
def pipe(pts, r, mat, bend=None, seg=14, n=6, closed=False):
    p = fillet(pts, bend if bend is not None else r * 3, n, closed) if len(pts) > 2 and bend != 0 else pts; seg = coarse(seg)
    q = [p[0]]
    for a in p[1:]:
        if (V(a) - V(q[-1])).length > 1e-5: q.append(a)
    sweep(q, circ(r, seg), mat, closed)
def helix(o, d, R, pitch, turns, n=20):
    d, a, b = frame(d); o = V(o); return [o + d * (pitch * i / n) + a * R * math.cos(2 * PI * i / n) + b * R * math.sin(2 * PI * i / n) for i in range(int(turns * n) + 1)]
def torus(o, d, R, r, mat, seg=40, s2=10, a0=0, a1=360):
    seg = coarse(seg); s2 = coarse(s2); d, a, b = frame(d); o = V(o); full = abs(a1 - a0) >= 360; m = seg if full else seg + 1
    sweep([o + a * R * math.cos(math.radians(a0 + (a1 - a0) * i / seg)) + b * R * math.sin(math.radians(a0 + (a1 - a0) * i / seg)) for i in range(m)], circ(r, s2), mat, full)

# ---------- hardware
def bolt(p, d, s, mat='steel'):
    """Hex bolt head on a washer; s = thread diameter."""
    p = V(p); d = frame(d)[0]
    if S.detail < 1: lathe([(0, 0), (0, s * .95), (s * .8, s * .95), (s * .8, 0)], mat, p, d, 6); return
    cyl(p, p + d * s * .18, s * 1.05, mat, seg=12, ch=0); lathe([(0, 0), (0, s * .9), (s * .62, s * .9), (s * .75, s * .72), (s * .75, 0)], mat, p + d * s * .18, d, 6, ch=0)
def bolts(o, d, R, n, s, mat='steel', a0=0, a1=360):
    dd, a, b = frame(d); o = V(o); k = n if abs(a1 - a0) >= 360 else n - 1
    for i in range(n): t = math.radians(a0 + (a1 - a0) * i / k); bolt(o + a * R * math.cos(t) + b * R * math.sin(t), dd, s, mat)
def boltgrid(o, d, us, vs, s, mat='steel'):
    dd, a, b = frame(d); o = V(o)
    for u in us:
        for v in vs: bolt(o + b * u + a * v, dd, s, mat)
def flange(p, d, r, mat, t=None, n=8, bore=0, bolted=True, neck=0):
    """Pipe flange with a raised hub towards the pipe, a gasket on its face and studs with nuts on both sides.
    p is on the joint face; d points away from it, along the pipe. neck: radius of the pipe it is welded to."""
    p = V(p); d = frame(d)[0]; t = t or r * .16
    cyl(p, p + d * t, r, mat, ri=bore, seg=40)
    if S.detail >= 1 and neck: lathe([(t * .9, neck), (t * .9, min(r * .74, neck * 1.32)), (t * 1.9, neck * 1.05), (t * 1.9, neck)], mat, p, d, 32, ch=0); bead_ring(p + d * t * 1.95, d, neck * 1.02, max(.0012, neck * .035), mat)
    b = min(r * .1, .01 + r * .022); c = r * .82
    if c - b * 1.6 < bore: c = (r + bore) / 2; b = min(b, (r - bore) * .26) # a narrow rim: the bolts stay on it, out of the bore
    if bolted: bolts(p + d * t, d, c, n, b); bolts(p, -d, c, n, b)
def gasket(p, d, r, bore, t=.003, mat='gasket'):
    p = V(p); d = frame(d)[0]; cyl(p, p + d * t, r, mat, ri=bore, seg=40, ch=0)
def bead(pts, r, mat, closed=False):
    """Weld seam: a flat bead with the ripples of the welder's hand. Left out of the ship versions."""
    if S.detail < 1: return
    P = [V(p) for p in pts]; q = []
    for a, b in zip(P, P[1:] + ([P[0]] if closed else [])): n = max(1, min(60, int((b - a).length / (r * 1.7)))); q += [a.lerp(b, i / n) for i in range(n)]
    if not closed: q.append(P[-1])
    k = 5; vs = []; f = []; n = len(q); nrm = None
    for i, p in enumerate(q):
        t = ((q[(i + 1) % n] if closed or i < n - 1 else p) - (q[i - 1] if closed or i else p)).normalized(); nrm = frame(t)[1] if nrm is None else (nrm - t * nrm.dot(t)).normalized(); b = t.cross(nrm); w = r * (1 if i % 2 else .78)
        vs += [p + nrm * w * math.cos(2 * PI * j / k) + b * w * math.sin(2 * PI * j / k) for j in range(k)]
    for i in range(n if closed else n - 1): f += [[i * k + a, i * k + (a + 1) % k, (i + 1) % n * k + (a + 1) % k, (i + 1) % n * k + a] for a in range(k)]
    add(vs, f, mat)
def bead_ring(o, d, R, r, mat, n=48):
    d, a, b = frame(d); o = V(o); bead([o + a * R * math.cos(2 * PI * i / n) + b * R * math.sin(2 * PI * i / n) for i in range(n)], r, mat, True)
def pipe_run(pts, r, mat, bend=None, fl=True, n=8, seg=18):
    """Pipe with a flange at each end."""
    pipe(pts, r, mat, bend, seg)
    if fl:
        a, b = V(pts[0]), V(pts[1]); flange(a, b - a, r * 1.75, mat, n=n, neck=r); a, b = V(pts[-1]), V(pts[-2]); flange(a, b - a, r * 1.75, mat, n=n, neck=r)
def gland(p, d, r, mat='brass', cable=None, L=.12):
    p = V(p); d = frame(d)[0]
    lathe([(0, 0), (0, r * 1.7), (r * .9, r * 1.7), (r * .9, 0)], mat, p, d, 6, ch=r * .08); cyl(p + d * r * .9, p + d * r * 2.2, r * 1.35, mat, r2=r * 1.15, seg=16)
    if cable: cyl(p + d * r * 1.5, p + d * (r * 1.5 + L), r, cable, seg=14)
def eyebolt(p, s, mat='steel', d='z'):
    p = V(p); dd = frame(d)[0]; cyl(p, p + dd * s * .5, s * 1.1, mat, seg=16); torus(p + dd * s * 1.7, 'y' if d == 'z' else 'x', s * 1.1, s * .32, mat, 20, 8)
def gauge(p, d, r, mat='stainless', kind='gauge'):
    p = V(p); d = frame(d)[0]
    lathe([(0, 0), (0, r * .9), (r * .5, r * .9), (r * .5, r * 1.05), (r * .62, r * 1.05), (r * .62, r * .9), (r * .54, r * .9), (r * .54, 0)], mat, p, d, 28, ch=0); disc(p + d * r * .56, d, r * .9, kind)
def lamp(p, d, r, col): p = V(p); d = frame(d)[0]; cyl(p, p + d * r * .4, r * 1.3, 'stainless', seg=18); lathe([(0, 0), (0, r), (r * .6, r * .92), (r * .95, r * .5), (r * 1.05, 0)], col, p + d * r * .4, d, 18, ch=0)
def button(p, d, r, col): p = V(p); d = frame(d)[0]; cyl(p, p + d * r * .45, r * 1.35, 'stainless', seg=18); cyl(p + d * r * .45, p + d * r * .9, r, col, seg=18)
def estop(p, d, r): p = V(p); d = frame(d)[0]; cyl(p, p + d * r * .2, r * 1.6, 'yellow', seg=24); cyl(p, p + d * r * .7, r * .6, 'plastic', seg=16); cyl(p + d * r * .7, p + d * r * 1.3, r, 'red', seg=24, ch=r * .15)
def handwheel(p, d, R, mat='red', spokes=5):
    p = V(p); d, a, b = frame(d); torus(p, d, R, R * .09, mat, 32, 8); cyl(p - d * R * .15, p + d * R * .15, R * .2, mat, seg=16)
    for i in range(spokes): t = 2 * PI * i / spokes; cyl(p, p + (a * math.cos(t) + b * math.sin(t)) * R, R * .06, mat, seg=8)
def valve(p, d, up, r, body='castgrey', wheel='red', L=None):
    """Globe valve on a line along d with its stem along up."""
    p = V(p); d = frame(d)[0]; up = V(frame(up)[0]); L = L or r * 5
    lathe([(-L / 2, 0), (-L / 2, r * 1.2), (-L * .2, r * 1.3), (0, r * 1.9), (L * .2, r * 1.3), (L / 2, r * 1.2), (L / 2, 0)], body, p, d, 24, ch=0)
    for s in (-1, 1): flange(p + d * s * L / 2, d * -s, r * 1.9, body, n=6)
    cyl(p, p + up * r * 2.8, r * 1.1, body, seg=20); cyl(p + up * r * 2.5, p + up * r * 2.8, r * 1.8, body, seg=20); bolts(p + up * r * 2.8, up, r * 1.5, 6, r * .16)
    cyl(p + up * r * 2.8, p + up * r * 6, r * .28, 'steel', seg=10); side = d
    for s in (-1, 1): cyl(p + up * r * 2.8 + side * s * r * .8, p + up * r * 5 + side * s * r * .45, r * .2, body, seg=8)
    cyl(p + up * r * 4.8, p + up * r * 5.3, r * .8, body, seg=16); handwheel(p + up * r * 6, up, r * 2, wheel)

# ---------- fittings, sheet metal and wiring
def panel(x0, x1, z0, z1, y, mat, t=.002, lip=.022, face=-1, holes=(), ch=.0015):
    """Folded sheet panel in the x-z plane. Its outer face lies at y and looks to -y (face=-1) or +y; the edges are folded back."""
    a, b = (y, y + t) if face < 0 else (y - t, y); s = -face
    if S.detail < 1:
        bx(x0, x1, min(y, y + s * lip * .5), max(y, y + s * lip * .5), z0, z1, mat)
        if S.slits: [bx(min(p[0] for p in h), max(p[0] for p in h), *sorted((y, y + face * .002)), min(p[1] for p in h), max(p[1] for p in h), 'dsteel', 0) for h in holes]
        return
    prism(rrect(x1 - x0, z1 - z0, .004, (x0 + x1) / 2, (z0 + z1) / 2, 2), a, b, mat, 'y', holes, ch=ch); q = sorted((y + s * t * .5, y + s * lip))
    for x, e in ((x0, 1), (x1, -1)): bx(min(x, x + e * t), max(x, x + e * t), *q, z0 + .003, z1 - .003, mat, .0005)
    for z, e in ((z0, 1), (z1, -1)): bx(x0 + .003, x1 - .003, *q, min(z, z + e * t), max(z, z + e * t), mat, .0005)
def slots(x0, x1, z0, z1, cols, pitch=.03, h=.009):
    """Rows of long punched openings for a panel: outlines to give as holes."""
    w = (x1 - x0) / cols; n = max(1, int((z1 - z0) / pitch)); return [rrect(w * .86, h, h * .49, x0 + w * (c + .5), z0 + (z1 - z0) * (i + .5) / n, 2) for c in range(cols) for i in range(n)]
def nameplate(c, d, w, h, kind='plate', mat='stainless'):
    """Metal plate held by four rivets, with a picture on it."""
    c = V(c); dd, a, b = frame(d); r = a.cross(dd); t = max(.0012, min(w, h) * .012); M = [c + r * (u * w / 2) + a * (v * h / 2) for u, v in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    if S.detail >= 1:
        add([m + dd * k for k in (0, t) for m in M], [[4, 5, 6, 7]] + [[i, (i + 1) % 4, 4 + (i + 1) % 4, 4 + i] for i in range(4)], mat)
        for u, v in ((-1, -1), (1, -1), (1, 1), (-1, 1)): q = min(w, h) * .045; e = c + r * u * (w / 2 - q * 1.6) + a * v * (h / 2 - q * 1.6) + dd * t; lathe([(0, 0), (0, q), (q * .5, q * .7), (q * .7, 0)], mat, e, dd, 8, ch=0)
        decal(c + dd * t, d, w * .86, h * .8, kind)
    else: decal(c, d, w, h, kind)
def hinge(p, h=.05, r=.006, mat='steel', side=1):
    """Barrel hinge along z with its leaf towards +x (side=1) or -x, on a face that looks to -y."""
    x, y, z = p
    for i in range(3 if S.detail >= 1 else 1): k = 3 if S.detail >= 1 else 1; cz(z - h / 2 + h * i / k + .0006, z - h / 2 + h * (i + 1) / k - .0006, r, mat, x, y - r * .7, seg=10, ch=.0006)
    if S.detail >= 1: bx(min(x, x + side * r * 4), max(x, x + side * r * 4), y - .0025, y, z - h / 2, z + h / 2, mat, .0006); [bolt((x + side * r * 2.7, y - .0025, z + s * h * .3), '-y', r * .4, mat) for s in (-1, 1)]
def bow(a, b, d, out, r=.006, mat='steel'):
    """Bow handle from a to b that stands off by `out` along d, on two rosettes."""
    a, b = V(a), V(b); d = frame(d)[0]; pipe([a, a + d * out, b + d * out, b], r, mat, out * .6, 10, 4)
    if S.detail >= 1: [cyl(q, q + d * r * .7, r * 1.9, mat, seg=14, ch=.0005) for q in (a, b)]
def swing(x, y, z, h=.16, mat='plastic'):
    """Swing handle with a key cylinder on a cabinet door that looks to -y."""
    prism(rrect(.03, h, .014, x, z, 4), y - .011, y, mat, 'y', ch=.002); prism(rrect(.019, h * .72, .009, x, z + h * .08, 4), y - .026, y - .011, 'steel', 'y', ch=.003); cy(y - .014, y - .011, .0075, 'steel', x, z - h * .38, seg=14, ch=.0008)
    if S.detail >= 1: bx(x - .0009, x + .0009, y - .0146, y - .0138, z - h * .38 - .004, z - h * .38 + .004, 'black', 0)
def lug(p, d, w, h, t, mat):
    """Lifting lug: plate with a hole, standing on p along +z; d is the way the plate looks ('x' or 'y')."""
    x, y, z = p; o = circ(w * .5, 14, 0, h - w * .5, 0, 180); q = [(-w * .7, 0), (w * .7, 0)] + o
    with at(x, y, z): prism(q, -t / 2, t / 2, mat, d, [circ(w * .24, 16, 0, h - w * .5)], ch=t * .15)
    bead([(x + (w * .7 * s if d == 'y' else e * t * .5), y + (e * t * .5 if d == 'y' else w * .7 * s), z + .001) for s, e in ((-1, -1), (1, -1), (1, 1), (-1, 1))], t * .28, mat, True)
def plug(p, d, r, mat='brass'):
    """Drain or filler plug on a copper washer."""
    p = V(p); d = frame(d)[0]; cyl(p, p + d * r * .18, r * 1.45, 'copper', seg=20, ch=0); cyl(p + d * r * .18, p + d * r * .5, r * 1.35, mat, seg=20, ch=r * .06); lathe([(0, 0), (0, r * .85), (r * .7, r * .85), (r * .85, r * .68), (r * .85, 0)], mat, p + d * r * .5, d, 6, ch=0)
def nipple(p, d, r=.006):
    p = V(p); d = frame(d)[0]; lathe([(0, 0), (0, r), (r, r), (r, r * .6), (r * 2.2, r * .5), (r * 2.6, r * .75), (r * 3.2, r * .4), (r * 3.3, 0)], 'brass', p, d, 8, ch=0)
def coil(z0, z1, ri, ro, mat, turns, o=(0, 0, 0), d='z', seg=56, deep=.5):
    """Winding with visible turns of wire: a sleeve whose outside follows round conductors laid side by side."""
    p = (z1 - z0) / turns; r = p * .5
    if S.detail < 1: lathe([(z0, ri), (z0, ro), (z1, ro), (z1, ri)], mat, o, d, seg, ch=0); return
    prof = [(z0, ri), (z0, ro - r * deep)]
    for i in range(turns): c = z0 + p * (i + .5); prof += [(c - r * .72, ro - r * .3), (c, ro), (c + r * .72, ro - r * .3), (c + r, ro - r * deep * 1.6)]
    lathe(prof + [(z1, ri)], mat, o, d, seg, ch=0)
def loom(pts, n, r, cols=('cred', 'cblack', 'cblue', 'cgreen', 'cyellow', 'cwhite'), tie=.09, bend=None, pack=1.02):
    """Bundle of n wires (radius r) that run side by side, held by cable ties."""
    p = fillet(pts, bend or r * 8, 4, False) if len(pts) > 2 else [tuple(q) for q in pts]; P = [V(p[0])]
    for a in p[1:]:
        if (V(a) - P[-1]).length > r * .3: P.append(V(a))
    if S.detail < 1: sweep(P, circ(r * math.sqrt(n) * 1.05, 6), cols[0]); return
    spots = [(0, 0)]; ring = 1
    while len(spots) < n:
        spots += [(2 * r * pack * ring * math.cos(PI * i / 3 / ring), 2 * r * pack * ring * math.sin(PI * i / 3 / ring)) for i in range(6 * ring)]; ring += 1
    for k, (u, v) in enumerate(spots[:n]): sweep(P, [(u + r * math.cos(2 * PI * j / 6), v + r * math.sin(2 * PI * j / 6)) for j in range(6)], cols[k % len(cols)])
    R = max(math.hypot(u, v) for u, v in spots[:n]) + r; run = 0; nxt = tie * .5
    for a, b in zip(P, P[1:]):
        L = (b - a).length
        while tie and nxt <= run + L: t = (b - a).normalized(); q = a.lerp(b, (nxt - run) / L); torus(q, t, R + r * .15, r * .45, 'cblack', 12, 4); nxt += tie
        run += L
def terminals(x0, y, z, n, w=.0062, h=.045, deep=.04, cols=('gplastic',), rail=True, face='-y'):
    """Row of rail-mounted terminals along x, looking to -y: a wire and a screw at the top and bottom of each."""
    if rail: bx(x0 - .012, x0 + n * w + .012, y, y + .0012, z - .0175, z + .0175, 'galv', 0); [bx(x0 - .012, x0 + n * w + .012, y - .007, y, z + s * .0175 - .0006, z + s * .0175 + .0006, 'galv', 0) for s in (-1, 1)]
    if S.detail < 1: bx(x0, x0 + n * w, y - deep, y - .004, z - h / 2, z + h / 2, cols[0], 0); return
    for i in range(n):
        x = x0 + i * w; prism([(y - .004, z - h / 2), (y - .004, z + h / 2), (y - deep * .55, z + h / 2), (y - deep, z + h * .3), (y - deep, z - h * .3), (y - deep * .55, z - h / 2)], x + w * .04, x + w * .96, cols[i % len(cols)], 'x', ch=0)
        for s in (-1, 1): cyl((x + w / 2, y - deep * .78 - .001, z + s * h * .4), (x + w / 2, y - deep * .78 - .0035, z + s * h * .42), w * .3, 'steel', seg=6, ch=0)
def cablelug(p, d, w, mat='copper', up='z'):
    """Crimped cable lug: palm with a bolt at p, barrel along d."""
    p = V(p); d = frame(d)[0]; cyl(p + d * w * .9, p + d * w * 2.4, w * .42, mat, seg=14, ch=.0005); u = frame(up)[0]; b = d.cross(u); vs = [p + d * (a * w) + b * (c * w * .5) + u * (e * w * .08) for a in (-.6, .95) for c in (-1, 1) for e in (-1, 1)]
    add(vs, [[0, 1, 3, 2], [4, 6, 7, 5], [0, 4, 5, 1], [2, 3, 7, 6], [0, 2, 6, 4], [1, 5, 7, 3]], mat)

# ---------- pictures: drawn by the page
def decal(c, d, w, h, kind, up=None):
    """Flat picture w x h facing d. kind: gauge, plate, hv, meter, hmi, radar, ecdis, scope, 'text:...', 'dark:...' or 'mimic'."""
    p = S.cur; d, a, b = frame(d)
    if up is not None: a = V(frame(up)[0])
    r = a.cross(d); c = V(c); n = len(p.dv); M = S.M
    p.dv += [M @ (c + r * u * w / 2 + a * v * h / 2 + d * .0012) for u, v in ((-1, -1), (1, -1), (1, 1), (-1, 1))]; p.df.append(([n, n + 1, n + 2, n + 3], [(0, 0), (1, 0), (1, 1), (0, 1)])); p.dm.append('decal|' + kind)
def disc(c, d, r, kind, n=28):
    p = S.cur; d, a, b = frame(d); rr = a.cross(d); c = V(c); k = len(p.dv); M = S.M
    p.dv += [M @ (c + rr * r * math.cos(2 * PI * i / n) + a * r * math.sin(2 * PI * i / n) + d * .0008) for i in range(n)]
    p.df.append(([k + i for i in range(n)], [(.5 + .5 * math.cos(2 * PI * i / n), .5 + .5 * math.sin(2 * PI * i / n)) for i in range(n)])); p.dm.append('decal|' + kind)

# ---------- export
def material(name):
    m = bpy.data.materials.get(name)
    if m: return m
    m = bpy.data.materials.new(name); col, metal, rough, kind = MATS.get(name, ('ffffff', 0, .5, 'decal'))
    try: m.use_nodes = True
    except Exception: pass
    b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'); lin = lambda c: ((c + .055) / 1.055) ** 2.4 if c > .04045 else c / 12.92
    b.inputs['Base Color'].default_value = [lin(int(col[i:i + 2], 16) / 255) for i in (0, 2, 4)] + [1]
    b.inputs['Metallic'].default_value = metal; b.inputs['Roughness'].default_value = rough; m['kind'] = kind; return m
def finish(name, title, group, out):
    """Turn the collected parts into linked objects and write one Draco GLB."""
    bpy.ops.wm.read_factory_settings(use_empty=True); scene = bpy.context.scene; tris = 0; lo = V((9e9,) * 3); hi = -lo
    root = bpy.data.objects.new(name, None); scene.collection.objects.link(root); root['title'] = title; root['group'] = group
    for i, p in enumerate(S.parts):
        nd = len(p.v); me = bpy.data.meshes.new(f'p{i}'); me.from_pydata(p.v, [], p.f); names = list(dict.fromkeys(p.m + p.dm))
        for n in names: me.materials.append(material(n))
        ix = {n: j for j, n in enumerate(names)}; me.polygons.foreach_set('material_index', [ix[m] for m in p.m])
        bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        if p.dv:
            uv = bm.loops.layers.uv.new('UVMap'); bv = [bm.verts.new(v) for v in p.dv]
            for (f, uvs), m in zip(p.df, p.dm):
                fc = bm.faces.new([bv[k] for k in f]); fc.material_index = ix[m]
                for l, u in zip(fc.loops, uvs): l[uv].uv = u
        bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4]); bm.to_mesh(me); bm.free()
        me.polygons.foreach_set('use_smooth', [True] * len(me.polygons)); me.set_sharp_from_angle(angle=math.radians(50))
        ob = bpy.data.objects.new(f'p{i}_0', me); scene.collection.objects.link(ob); bpy.context.view_layer.objects.active = ob
        mod = ob.modifiers.new('wn', 'WEIGHTED_NORMAL'); mod.keep_sharp = True; mod.weight = 90; bpy.ops.object.modifier_apply(modifier='wn')
        tris += sum(len(f.vertices) - 2 for f in me.polygons) * len(p.inst); obs = [ob] + [bpy.data.objects.new(f'p{i}_{j}', me) for j in range(1, len(p.inst))]
        for j, o in enumerate(obs):
            if j: scene.collection.objects.link(o)
            o.parent = root; o.location = p.inst[j]; e = p.ex[j]; o['part'] = i; o['ex'] = [round(e.x, 4), round(e.z, 4), round(-e.y, 4)]; o['order'] = float(p.order)
            if p.lift.length > 1e-5: o['lift'] = [round(p.lift.x, 4), round(p.lift.z, 4), round(-p.lift.y, 4)]; o['first'] = float(p.first)
            if p.until: o['until'] = float(p.until)
            if p.since: o['since'] = float(p.since)
            if p.when: o['when'] = [float(q) for q in p.when]
            if not j: o['label'] = p.label; o['info'] = p.info
            if not j and (p.case or re.match(CASING.get(name) or '$.', p.label)): o['case'] = 1
            for v in list(p.v) + list(p.dv): lo = V(map(min, lo, v + p.inst[j])); hi = V(map(max, hi, v + p.inst[j]))
    path = os.path.join(out, name + '.glb')
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', export_yup=True, export_extras=True, export_apply=False, export_animations=False, export_draco_mesh_compression_enable=True,
                              export_draco_mesh_compression_level=7, export_draco_position_quantization=14, export_draco_normal_quantization=10, export_draco_texcoord_quantization=12)
    s = hi - lo
    print(f'MODEL {name}: {len(S.parts)} parts, {sum(len(p.inst) for p in S.parts)} pieces, {tris // 1000}k tris, {s.x:.2f} x {s.z:.2f} x {s.y:.2f} m, {os.path.getsize(path) // 1024} kB')
    with open(os.path.join(out, name + '.json'), 'w', encoding='utf8') as f:
        json.dump({'id': name, 'title': title, 'group': group, 'parts': len(S.parts), 'pieces': sum(len(p.inst) for p in S.parts), 'tris': tris, 'size': [round(s.x, 2), round(s.z, 2), round(s.y, 2)], 'exact': [round(s.x, 4), round(s.z, 4), round(s.y, 4)]}, f)

MODELS = {}
def model(name, title, group):
    def deco(fn): MODELS[name] = (fn, title, group); return fn
    return deco
