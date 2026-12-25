"""Modelling kit for the detailed equipment models (Blender, no modifiers left on export).

Axes while modelling: x = length (forward), y = across (-y is the front of a cabinet), z = up. Units are metres.
A model is a list of parts. Everything drawn inside `with part(...)` becomes one selectable part, which may be repeated
(`inst`) and carries its name, description, explode vector and explode order to the web page as glTF extras.
Surface detail comes from the page's material library: each material here says which one it uses (`kind`).
"""
import bpy, bmesh, math, os, json
from contextlib import contextmanager
from mathutils import Matrix, Vector as V
from mathutils.geometry import tessellate_polygon

PI = math.pi
# name: (colour, metalness, roughness, kind of surface detail)
MATS = {
    'green': ('3f7560', .1, .42, 'paint'), 'dgreen': ('2f5145', .1, .45, 'paint'), 'grey': ('8d979c', .1, .45, 'paint'),
    'lgrey': ('c9cdca', .05, .42, 'paint'), 'cream': ('d9d6c4', .05, .42, 'paint'), 'white': ('eceeec', .05, .4, 'paint'),
    'blue': ('2c5f8c', .1, .42, 'paint'), 'lblue': ('6f98ad', .1, .45, 'paint'), 'red': ('b3261e', .05, .42, 'paint'),
    'orange': ('d9691e', .05, .45, 'paint'), 'yellow': ('e2ac1c', .05, .45, 'paint'), 'dark': ('33393d', .15, .5, 'paint'),
    'black': ('17191b', .1, .5, 'paint'), 'seagreen': ('6d9486', .1, .45, 'paint'), 'primer': ('7d3328', .05, .7, 'paint'),
    'cast': ('6b6f71', .55, .62, 'cast'), 'castdark': ('45494c', .5, .66, 'cast'), 'castgreen': ('3d705b', .15, .55, 'cast'),
    'castblue': ('3a6a90', .15, .55, 'cast'), 'castgrey': ('90989b', .2, .55, 'cast'), 'castseagreen': ('6d9486', .15, .55, 'cast'),
    'castred': ('a52a20', .1, .55, 'cast'), 'castdgreen': ('345a4b', .15, .55, 'cast'),
    'steel': ('a9aeb1', .9, .36, 'brushed'), 'dsteel': ('5d6266', .85, .45, 'brushed'), 'machined': ('c9cdcf', .95, .22, 'brushed'),
    'stainless': ('bcc1c3', .95, .28, 'brushed'), 'galv': ('a5abad', .75, .5, 'galv'), 'alu': ('c3c7c9', .85, .4, 'brushed'),
    'brass': ('c79c4a', .9, .32, 'brushed'), 'bronze': ('b98547', .9, .34, 'cast'), 'propbronze': ('c9983f', .95, .24, 'brushed'),
    'copper': ('bd6d43', .95, .3, 'brushed'), 'babbitt': ('a3a4a0', .8, .42, 'brushed'), 'silver': ('dfe2e2', .95, .25, 'brushed'),
    'lam': ('6d7275', .7, .5, 'lam'), 'enamel': ('7c3a1c', .25, .4, 'winding'), 'tape': ('b9a56c', .02, .75, 'fabric'),
    'resin': ('a2503a', .02, .5, 'paint'), 'epoxy': ('8a2f23', .03, .38, 'paint'), 'porcelain': ('6a3524', .02, .16, 'plain'),
    'ceramic': ('e9e6dc', .02, .22, 'plain'), 'insul': ('b9bdbd', .35, .62, 'fabric'), 'lagging': ('d6d3c8', .02, .85, 'fabric'),
    'rubber': ('1d1e1f', .0, .85, 'cast'), 'plastic': ('24282b', .0, .45, 'plain'), 'gplastic': ('b7bcbd', .0, .45, 'plain'),
    'wplastic': ('e9eae7', .0, .4, 'plain'), 'pcb': ('1e5c3c', .1, .45, 'plain'), 'gasket': ('3c5a55', .0, .8, 'fabric'),
    'checker': ('7b8184', .75, .48, 'checker'), 'glass': ('b9d3da', .0, .06, 'glass'), 'lens_g': ('38c172', .0, .2, 'lamp'),
    'lens_r': ('e23b2e', .0, .2, 'lamp'), 'lens_a': ('f0a328', .0, .2, 'lamp'), 'lens_b': ('3f8fe0', .0, .2, 'lamp'), 'lens_w': ('f4f3ea', .0, .2, 'lamp'),
    'cred': ('a82a22', .0, .55, 'plain'), 'cblack': ('202224', .0, .55, 'plain'), 'cyellow': ('d9b526', .0, .55, 'plain'),
    'cblue': ('2b5fa6', .0, .55, 'plain'), 'corange': ('df6d1d', .0, .55, 'plain'), 'cgreen': ('3f8f46', .0, .55, 'plain'),
    'wood': ('7c5a3a', .0, .6, 'plain'), 'foam': ('e6d9a8', .0, .9, 'cast'), 'hot': ('70503f', .6, .6, 'cast'),
}

class Part:
    def __init__(s, **k): s.__dict__.update(k); s.v = []; s.f = []; s.m = []; s.dv = []; s.df = []; s.dm = []; s.solid = []
S = type('S', (), {})()
S.detail = 1   # below 1 draws a coarse version for the ship: fewer sides on round parts, no chamfers, no washers

def begin():
    S.parts = []; S.M = Matrix(); S.cur = None; S.shift = V((0, 0, 0)); S.spread = 1

@contextmanager
def at(x=0, y=0, z=0, rx=0, ry=0, rz=0, s=1):
    old = S.M
    S.M = old @ Matrix.Translation((x, y, z)) @ Matrix.Rotation(math.radians(rz), 4, 'Z') @ Matrix.Rotation(math.radians(ry), 4, 'Y') @ Matrix.Rotation(math.radians(rx), 4, 'X') @ Matrix.Scale(s, 4)
    try: yield
    finally: S.M = old

@contextmanager
def moved(x=0, y=0, z=0):
    """Everything inside also travels by this much when the model is pulled apart."""
    old = S.shift; S.shift = old + V((x, y, z))
    try: yield
    finally: S.shift = old

@contextmanager
def part(label, info='', ex=(0, 0, 0), order=1, inst=None, exi=None):
    """Start a part. ex: how far it moves when exploded. order: 0 moves first. inst: offsets of the copies; exi(i): their own explode vectors."""
    R = S.M.to_3x3()
    p = Part(label=label, info=info, order=order)
    inst = inst or [(0, 0, 0)]
    p.inst = [R @ V(i) for i in inst]
    p.ex = [(R @ V(exi(i) if exi else ex) + S.shift) * S.spread for i in range(len(inst))]
    prev, S.cur = S.cur, p
    try: yield p
    finally: S.cur = prev
    if p.v or p.dv: S.parts.append(p)

def add(verts, faces, mat):
    p = S.cur; b = len(p.v); M = S.M
    p.v += [M @ V(v) for v in verts]; p.f += [[b + i for i in f] for f in faces]; p.m += [mat] * len(faces); p.solid += [b] * len(faces)
    assert mat in MATS, mat

# ---------- polygons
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
        out += [tuple(q + d1.normalized() * k), tuple(q + d2.normalized() * k)]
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
    x, y, z = [s / 2 for s in size]; k = min(.004 if ch is None else ch, x * .5, y * .5, z * .5)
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
        s = len(vs); rows = [(ins, a), (l, a + c), (l, b - c), (ins, b)] if c > 1e-5 else [(l, a), (l, b)]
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
def flange(p, d, r, mat, t=None, n=8, bore=0, bolted=True):
    p = V(p); d = frame(d)[0]; t = t or r * .16
    cyl(p, p + d * t, r, mat, ri=bore, seg=36)
    b = min(r * .1, .01 + r * .022)
    if bolted: bolts(p + d * t, d, r * .82, n, b); bolts(p, -d, r * .82, n, b)
def pipe_run(pts, r, mat, bend=None, fl=True, n=8, seg=18):
    """Pipe with a flange at each end."""
    pipe(pts, r, mat, bend, seg)
    if fl:
        a, b = V(pts[0]), V(pts[1]); flange(a, b - a, r * 1.75, mat, n=n); a, b = V(pts[-1]), V(pts[-2]); flange(a, b - a, r * 1.75, mat, n=n)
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
            if not j: o['label'] = p.label; o['info'] = p.info
            for v in list(p.v)[::7] + list(p.dv): lo = V(map(min, lo, v + p.inst[j])); hi = V(map(max, hi, v + p.inst[j]))
    path = os.path.join(out, name + '.glb')
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', export_yup=True, export_extras=True, export_apply=False, export_animations=False, export_draco_mesh_compression_enable=True,
                              export_draco_mesh_compression_level=7, export_draco_position_quantization=14, export_draco_normal_quantization=10, export_draco_texcoord_quantization=12)
    s = hi - lo
    print(f'MODEL {name}: {len(S.parts)} parts, {sum(len(p.inst) for p in S.parts)} pieces, {tris // 1000}k tris, {s.x:.2f} x {s.z:.2f} x {s.y:.2f} m, {os.path.getsize(path) // 1024} kB')
    with open(os.path.join(out, name + '.json'), 'w', encoding='utf8') as f:
        json.dump({'id': name, 'title': title, 'group': group, 'parts': len(S.parts), 'pieces': sum(len(p.inst) for p in S.parts), 'tris': tris, 'size': [round(s.x, 2), round(s.z, 2), round(s.y, 2)]}, f)

MODELS = {}
def model(name, title, group):
    def deco(fn): MODELS[name] = (fn, title, group); return fn
    return deco
