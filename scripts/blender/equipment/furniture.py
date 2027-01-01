"""Furniture and whole cabins for the accommodation, drawn only on the ship. Metres.

The back of every piece is the plane y = 0 and it stands on z = 0; its front looks towards -y. A cabin is one piece: its
back is the wall with the door, and the room lies in front of it. src/core/rooms.ts says where each piece stands.
On the walk somebody passes all of this at an arm's length: cushions are soft, doors have gaps, hinges and handles."""
import math
from common import *
from deck import fitting
import kit
kit.MATS.update({
    'oak': ('c69c66', 0, .6, 'plain'), 'walnut': ('7d5636', 0, .6, 'plain'), 'sheet': ('f1efe9', 0, .9, 'fabric'), 'blanket': ('3f6f94', 0, .9, 'fabric'), 'plaid': ('8a4a3c', 0, .9, 'fabric'), 'sofa': ('4f7077', 0, .9, 'fabric'), 'sofab': ('8a6f55', 0, .9, 'fabric'),
    'seatr': ('a8483a', 0, .8, 'fabric'), 'seatb': ('3d5f80', 0, .8, 'fabric'), 'screen': ('16262f', 0, .25, 'plain'), 'tile': ('dfe5e6', 0, .4, 'plain'), 'leafg': ('4f8a48', 0, .9, 'plain'), 'soil': ('4a3a2c', 0, .9, 'plain'), 'card': ('b98f5e', 0, .9, 'plain'), 'mint': ('8fc1ae', 0, .6, 'plain'), 'mat': ('3b6f8f', 0, .9, 'plain'), 'felt': ('2f6b4a', 0, .9, 'fabric'),
    'front': ('e9e5da', 0, .5, 'plain'), 'oakd': ('a67c4b', 0, .6, 'plain'), 'sanit': ('f5f6f4', 0, .14, 'plain'), 'grout': ('bcc4c5', 0, .8, 'plain'), 'liner': ('e6e3da', 0, .55, 'plain'), 'page': ('f5f2e8', 0, .8, 'plain'), 'sofad': ('3f5b61', 0, .9, 'fabric'), 'sofabd': ('6d5742', 0, .9, 'fabric'), 'towel': ('7fa6b8', 0, 1, 'fabric'), 'towelw': ('ece8dd', 0, 1, 'fabric'), 'tapeb': ('d9b98a', 0, .5, 'plain'), 'food': ('b5793a', 0, .8, 'plain'), 'leafd': ('3a6b38', 0, .8, 'plain')})
def F(name, tris=16000, least=.004, detail=1): # every piece is one part
    def deco(fn):
        def draw():
            with part('Piece'): fn()
        fitting(name, tris=tris, detail=detail, least=least)(draw); return fn
    return deco

# ---------- soft things
def soft(c, size, mat, r=.04, puff=.015, seam=None, n=7):
    """A cushion: round edges, and faces that bulge. seam: the colour of the piping round its middle."""
    h = V(size) / 2; r = min(r, h.x * .95, h.y * .95, h.z * .95); co = []
    for a in range(3):
        i = h[a] - r; co.append([-h[a], -h[a] + r * .32, -i] + ([-i * .45, i * .45] if n > 6 else [0]) + [i, h[a] - r * .32, h[a]] if i > .03 else [-h[a], -h[a] + r * .4, 0, h[a] - r * .4, h[a]])
    vs = []; ix = {}; f = []
    def at_(p):
        k = tuple(round(q, 6) for q in p)
        if k not in ix:
            q = V(p); inn = V([max(-(h[a] - r), min(h[a] - r, q[a])) for a in range(3)]); d = q - inn
            if d.length > 1e-9: q = inn + d.normalized() * r
            e = [q[a] / h[a] for a in range(3)]; g = [(1 - e[(a + 1) % 3] ** 2) * (1 - e[(a + 2) % 3] ** 2) for a in range(3)]
            ix[k] = len(vs); vs.append(tuple(c[a] + q[a] + e[a] * puff * g[a] for a in range(3)))
        return ix[k]
    for a in range(3):
        u, v = (a + 1) % 3, (a + 2) % 3
        for s in (-1, 1):
            for i in range(len(co[u]) - 1):
                for j in range(len(co[v]) - 1):
                    q = []
                    for di, dj in ((0, 0), (1, 0), (1, 1), (0, 1)): p = [0, 0, 0]; p[a] = s * h[a]; p[u] = co[u][i + di]; p[v] = co[v][j + dj]; q.append(at_(p))
                    f.append(q)
    add(vs, f, mat)
    if seam:
        ax = min(range(3), key=lambda a: size[a]); u, v = [a for a in range(3) if a != ax]; pts = []
        for p in rrect(size[u], size[v], r, 0, 0, 3): q = [0, 0, 0]; q[u] = p[0]; q[v] = p[1]; pts.append(tuple(c[a] + q[a] for a in range(3)))
        sweep(pts, circ(.0045, 5), seam, True)
def skin(rows, mat, t=.01):
    """Cloth through a grid of points, `t` thick."""
    m, k = len(rows), len(rows[0]); P = [[V(p) for p in r] for r in rows]; top = []; low = []
    for i in range(m):
        for j in range(k):
            n = (P[min(i + 1, m - 1)][j] - P[max(i - 1, 0)][j]).cross(P[i][min(j + 1, k - 1)] - P[i][max(j - 1, 0)]).normalized(); top.append(P[i][j]); low.append(P[i][j] - n * t)
    o = m * k; at_ = lambda i, j: i * k + j; f = []
    for i in range(m - 1):
        for j in range(k - 1): q = [at_(i, j), at_(i + 1, j), at_(i + 1, j + 1), at_(i, j + 1)]; f += [q, [o + a for a in reversed(q)]]
    rim = [at_(i, 0) for i in range(m)] + [at_(m - 1, j) for j in range(1, k)] + [at_(i, k - 1) for i in range(m - 2, -1, -1)] + [at_(0, j) for j in range(k - 2, 0, -1)]
    f += [[rim[i], o + rim[i], o + rim[(i + 1) % len(rim)], rim[(i + 1) % len(rim)]] for i in range(len(rim))]; add(top + low, f, mat)
def pillow(x, y, z, w=.62, d=.42, t=.15, mat='sheet', tilt=0):
    with at(x, y, z, rx=tilt):
        U, W = 12, 10; vs = []; f = []; ix = {}
        for s in (1, -1):
            for i in range(U + 1):
                for j in range(W + 1):
                    u, v = -math.cos(PI * i / U), -math.cos(PI * j / W); edge = i in (0, U) or j in (0, W)
                    if s < 0 and edge: ix[s, i, j] = ix[1, i, j]; continue
                    k = ((1 - u ** 4) * (1 - v ** 4)) ** .42; ix[s, i, j] = len(vs); vs.append((u * w / 2 * (1 - .05 * (1 - v * v)), v * d / 2 * (1 - .07 * (1 - u * u)), t * (.42 + s * k * (.5 if s > 0 else .4) + .018 * k * math.sin(u * 5 + v * 3))))
            for i in range(U):
                for j in range(W): f.append([ix[s, i, j], ix[s, i + 1, j], ix[s, i + 1, j + 1], ix[s, i, j + 1]][::s])
        add(vs, f, mat)
def cover(w, y0, y1, z, mat, drop=.13, t=.016, lift=.0, foot=True, waves=1):
    """A blanket over a mattress whose top lies at z: it hangs down on both sides, with soft folds."""
    rows = []; n = 16; k = w / 2 + .012 + lift; r = .05; ys = [y0 + (y1 - y0) * i / n for i in range(n + 1)]
    for i, y in enumerate(ys):
        e = lambda x: waves * (.006 * math.sin(y * 9 + x * 4) + .005 * math.sin(x * 13 - y * 5) + .004 * math.sin(y * 23 + x * 9)); row = []
        down = drop + .012 * math.sin(y * 11) * waves
        for s, q in ((-1, 0), (-1, 1), (-1, 2), (-1, 3), (0, 0), (1, 3), (1, 2), (1, 1), (1, 0)):
            if s == 0: row += [(x * (k - r), y, z + lift + .012 + e(x) + .014 * (1 - x * x)) for x in (-.75, -.5, -.25, 0, .25, .5, .75)]; continue
            b = .006 * math.sin(y * 17) * waves; row.append([(s * (k + b), y, z + lift - down), (s * (k + b * .5), y, z + lift - r), (s * (k - r * .3), y, z + lift - r * .3 + .01), (s * (k - r), y, z + lift + .01 + e(s))][q])
        rows.append(row)
    if foot: last = rows[-1]; rows += [[(p[0], y1 - .03, min(p[2], z + lift - .01)) for p in last], [(p[0], y1 - .034, min(p[2], z + lift - drop)) for p in last]]
    skin(rows, mat, t)
def towel(x, z, w, mat, y=0, l=.42):
    """Hangs over a bar at z, folded once; its front looks to -y."""
    sweep([(x, y - .006, z - l * .8), (x, y - .012, z - .02), (x, y - .022, z + .012), (x, y - .038, z + .012), (x, y - .047, z - .02), (x, y - .05, z - l * .5), (x, y - .046, z - l)], rect(.012, w), mat, up=(0, -1, 0)); bx(x - w / 2, x + w / 2, y - .0565, y - .05, z - l + .05, z - l + .075, 'sheet', 0)

# ---------- wood, metal and small things
def legs(x0, x1, y0, y1, h, r=.02, mat='steel', foot=True):
    for x in (x0, x1):
        for y in (y0, y1):
            box((x, y, h / 2), (2 * r, 2 * r, h), mat, min(.005, r * .4))
            if foot: bx(x - r * 1.25, x + r * 1.25, y - r * 1.25, y + r * 1.25, 0, .012, 'rubber')
def tubes(x0, x1, y0, y1, h, r=.02, mat='stainless', foot=True):
    for x in (x0, x1):
        for y in (y0, y1): cz(.02, h, r, mat, x, y, seg=14, ch=0); foot and cz(0, .024, r * 1.3, 'rubber', x, y, seg=14)
def bow(x, y, z, l=.14, up=False, mat='stainless', r=.005, out=.028):
    """A bow handle on a face at y that looks to -y, along x or standing."""
    e = lambda s, q: (x, y - q, z + s * l / 2) if up else (x + s * l / 2, y - q, z); pipe([e(-1, 0), e(-1, out), e(1, out), e(1, 0)], r, mat, .012, 8, 3)
def front(x0, x1, z0, z1, y, mat='front', handle=None, t=.018, ch=.003):
    """A door or drawer front with its gap all round. handle: 'l', 'r' (standing, near that edge), 't' (lying, near the top) or 'm'."""
    bx(x0 + .002, x1 - .002, y - t, y, z0 + .002, z1 - .002, mat, ch)
    if handle in ('l', 'r'): bow(x0 + .04 if handle == 'l' else x1 - .04, y - t, (z0 + z1) / 2 if z1 - z0 > 1 else z1 - .12 if z0 < .9 else z0 + .12, .15, True)
    elif handle: bow((x0 + x1) / 2, y - t, z1 - min(.05, (z1 - z0) / 2) if handle == 't' else (z0 + z1) / 2, min(.14, (x1 - x0) * .5))
def hinge(x, y, z, mat='stainless'): cz(z - .03, z + .03, .006, mat, x, y, seg=8, ch=0)
def key(x, y, z): cy(y - .003, y, .009, 'stainless', x=x, z=z, seg=12, ch=0); bx(x - .001, x + .001, y - .0036, y - .003, z - .005, z + .005, 'cblack', 0)
def mug(x, y, z, mat='cblue', s=1): lathe([(0, 0), (0, .036 * s), (.09 * s, .039 * s), (.09 * s, .035 * s), (.012 * s, .032 * s), (.012 * s, 0)], mat, (x, y, z), 'z', 16, ch=0); cz(z + .07 * s, z + .072 * s, .0345 * s, 'walnut', x, y, seg=16, ch=0); torus((x + .046 * s, y, z + .045 * s), 'y', .024 * s, .005 * s, mat, 12, 6)
def books(x0, x1, y, z, h=.24, seed=0, deep=.18):
    """A row of books whose backs are at y and look to -y."""
    x = x0; k = seed; cols = ('cblue', 'cred', 'page', 'cgreen', 'dark', 'cyellow', 'walnut', 'cblack', 'sofa', 'sofabd')
    while True:
        w = .018 + .009 * (k * 7 % 5); t = h - .016 * (k * 5 % 5)
        if x + w > x1: break
        m = cols[(k * 3 + seed) % 10]; bx(x, x + w - .0015, y, y + deep, z, z + t, m, .0025 if k % 2 else .0015); bx(x + .002, x + w - .0035, y + .004, y + deep - .004, z + t - .003, z + t + .0005, 'page', 0)
        ink = 'page' if m != 'page' else 'cred'; bx(x + .002, x + w - .0035, y - .0008, y + .001, z + t * .68, z + t * .84, ink, 0); k % 3 and bx(x + .001, x + w - .0025, y - .0008, y + .001, z + .03, z + .034, ink, 0)
        x += w; k += 1
def plug(x, y, z, n=2):
    """Sockets on a face at y that looks to -y."""
    for i in range(n): o = x + .075 * i; box((o, y - .004, z), (.072, .008, .072), 'wplastic', .003); cy(y - .0088, y - .006, .0195, 'gplastic', x=o, z=z, seg=20, ch=0); [cy(y - .0094, y - .0086, .0026, 'cblack', x=o + s * .0095, z=z, seg=6, ch=0) for s in (-1, 1)]
def bin_(x, y): lathe([(0, 0), (0, .11), (.3, .135), (.3, .141), (.315, .141), (.315, .129), (.01, .104), (.01, 0)], 'dark', (x, y, 0), 'z', 24, ch=0); ball((x + .03, y, .1), .07, 'page', 8)

def bed_(w=.95, l=2.05, mat='blanket', pillows=1):
    """Head at y = 0. Drawers below, and a board so that nobody rolls out at sea."""
    bx(-w / 2 + .02, w / 2 - .02, -l + .02, -.02, 0, .07, 'dark', 0); bx(-w / 2, w / 2, -l, -.03, .07, .1, 'oak')
    for s in (-1, 1):
        bx(s * w / 2 - .022 * (s > 0), s * w / 2 + .022 * (s < 0), -l, -.03, .1, .47, 'oak', .004)
        f = lambda y0, y1: (bx(s * w / 2 - .002, s * (w / 2 + .014), y0, y1, .12, .35, 'front', .003) if s > 0 else bx(-w / 2 - .014, -w / 2 + .002, y0, y1, .12, .35, 'front', .003), pipe([(s * (w / 2 + .014), (y0 + y1) / 2 - .07, .3), (s * (w / 2 + .04), (y0 + y1) / 2 - .07, .3), (s * (w / 2 + .04), (y0 + y1) / 2 + .07, .3), (s * (w / 2 + .014), (y0 + y1) / 2 + .07, .3)], .005, 'stainless', .012, 8, 3))
        f(-l / 2 + .01, -.1); f(-l + .08, -l / 2 - .01)
        sweep([(s * (w / 2 - .011), y, z) for y, z in ((-l + .08, .45), (-l + .12, .6), (-l + .2, .66), (-l + .62, .66), (-l + .7, .6), (-l + .74, .45))], rect(.024, .05), 'oak', up=(s, 0, 0))
    bx(-w / 2, w / 2, -l, -l + .025, .1, .5, 'oak', .004); bx(-w / 2 + .02, w / 2 - .02, -l + .02, -.04, .36, .39, 'oakd', 0)
    soft((0, -l / 2 - .005, .495), (w - .05, l - .1, .2), 'sheet', .035, .006, 'towelw')
    cover(w - .05, -.66, -l + .05, .6, mat); cover(w - .05, -.5, -.74, .603, 'sheet', .09, .012, .014, False)
    for i in range(pillows): pillow((i - (pillows - 1) / 2) * w / pillows, -.27, .595, min(.66, w / pillows * .84), .4, .15, 'sheet', 8)
    bx(-w / 2, w / 2, -.03, 0, 0, 1.0, 'oak', .005); bx(-w / 2 + .05, w / 2 - .05, -.042, -.03, .66, .95, 'sofa' if mat == 'blanket' else 'sofabd', .005); bx(-w / 2 - .004, w / 2 + .004, -.046, 0, .99, 1.012, 'oakd', .005)
def chair_(mat='seatb', arms=False):
    """Steel tube and two pads."""
    soft((0, -.005, .47), (.43, .43, .065), mat, .024, .01, n=5); bx(-.19, .19, -.19, .19, .428, .442, 'cblack')
    with at(0, .215, .72, rx=-7): soft((0, 0, 0), (.42, .05, .34), mat, .022, .008, n=5); [cy(.022, .03, .012, 'stainless', x=s * .14, z=0, seg=10, ch=0) for s in (-1, 1)]
    for s in (-1, 1):
        pipe([(s * .2, -.2, .0), (s * .2, -.185, .43), (s * .2, .17, .43), (s * .2, .215, .58), (s * .2, .255, .86)], .0105, 'stainless', .05, 10, 4); cyl((s * .2, .2, 0), (s * .2, .165, .43), .0105, 'stainless', seg=10, ch=0); [cz(0, .016, .0145, 'rubber', s * .2, y, seg=10) for y in (-.2, .2)]
        if arms: pipe([(s * .21, -.18, .43), (s * .235, -.18, .65), (s * .235, .2, .67)], .0105, 'stainless', .04, 10, 4); box((s * .235, -.02, .672), (.045, .27, .024), 'cblack', .009)
    for z, y in ((.84, .25), (.41, -.17)): cx(-.2, .2, .0095, 'stainless', y=y, z=z, seg=10, ch=0)
def desk_chair():
    """Five feet on castors, a gas spring, and soft pads."""
    for i in range(5):
        a = math.tau * i / 5 + .3; d = V((math.cos(a), math.sin(a), 0)); cyl(d * .03 + V((0, 0, .105)), d * .27 + V((0, 0, .075)), .021, 'cblack', r2=.014, seg=10); o = d * .27; n = V((-d.y, d.x, 0)); cyl(o + V((0, 0, .05)), o + V((0, 0, .075)), .008, 'steel', seg=8); [cyl(o + n * s * .008 + V((0, 0, .028)), o + n * s * .026 + V((0, 0, .028)), .028, 'cblack', seg=16) for s in (-1, 1)]
    cz(.06, .13, .034, 'cblack', seg=18); cz(.13, .28, .025, 'cblack', seg=16); cz(.28, .4, .014, 'stainless', seg=14); bx(-.1, .1, -.13, .13, .395, .42, 'cblack'); pipe([(.08, 0, .41), (.2, 0, .405), (.26, -.02, .4)], .006, 'cblack', .03, 6)
    soft((0, 0, .465), (.49, .48, .09), 'seatb', .04, .016, 'dark'); sweep([(0, .1, .405), (0, .24, .41), (0, .285, .48), (0, .28, .68)], rect(.012, .07), 'cblack', up=(0, -1, .2))
    with at(0, .235, .8, rx=-6): soft((0, 0, 0), (.45, .075, .5), 'seatb', .035, .014, 'dark'); bx(-.17, .17, .03, .05, -.18, .18, 'cblack', .008)
    for s in (-1, 1): pipe([(s * .17, .04, .41), (s * .275, .04, .41), (s * .275, .04, .65)], .011, 'cblack', .04, 8); box((s * .275, .0, .66), (.06, .26, .03), 'cblack', .012)
def desk_(w=1.3, d=.65, top='oak'):
    edge = 'oakd' if top == 'oak' else 'walnut'; bx(-w / 2, w / 2, -d, 0, .715, .75, top, .004); bx(-w / 2, w / 2, -d - .006, -d + .006, .712, .762, edge, .004); bx(w / 2 - .42, w / 2 - .02, -d + .035, -.01, .06, .715, top, .003); bx(w / 2 - .4, w / 2 - .04, -d + .07, -.03, 0, .06, 'dark', 0); bx(-w / 2, -w / 2 + .035, -d + .03, 0, 0, .715, top, .003); bx(-w / 2 + .035, w / 2 - .42, -.03, -.012, .3, .715, top, .002)
    for i, (a, b) in enumerate(((.075, .33), (.335, .52), (.525, .71))): front(w / 2 - .415, w / 2 - .025, a, b, -d + .035, 'front', 'm')
    key(w / 2 - .06, -d + .017, .68); cz(.75, .753, .03, 'cblack', -w / 2 + .15, -.07, seg=16, ch=0)
def monitor(x=0, y=-.2, z=.75, busy=True):
    """A screen on its foot, a keyboard and a mouse."""
    prism(rrect(.24, .17, .02, x, y - .01), z, z + .01, 'cblack', 'z'); bx(x - .025, x + .025, y + .012, y + .026, z + .005, z + .3, 'cblack'); box((x, y + .012, z + .27), (.34, .035, .22), 'cblack', .01); roundbox((x, y - .012, z + .27), (.285, .014, .17), .005, 'cblack'); bx(x - .275, x + .275, y - .0275, y - .0255, z + .115, z + .43, 'screen', 0)
    if busy:
        q = y - .0285; bx(x - .27, x + .27, q, q + .002, z + .41, z + .427, 'cblue', 0); bx(x - .265, x - .17, q, q + .002, z + .13, z + .4, 'dark', 0); [bx(x - .255, x - .19, q - .0006, q + .001, z + .37 - .03 * i, z + .378 - .03 * i, 'gplastic', 0) for i in range(7)]
        [bx(x - .15, x - .15 + .12 + .05 * (i * 3 % 4), q, q + .002, z + .385 - .024 * i, z + .391 - .024 * i, 'gplastic', 0) for i in range(6)]; [bx(x - .14 + .036 * i, x - .118 + .036 * i, q, q + .002, z + .135, z + .165 + .018 * (i * 5 % 5), ('cblue', 'cgreen', 'cyellow')[i % 3], 0) for i in range(11)]
    bx(x + .24, x + .25, y - .0268, y - .025, z + .105, z + .108, 'lens_g', 0)
    bx(x - .22, x + .22, y - .33, y - .19, z, z + .014, 'cblack', .005); [[bx(x - .212 + .0283 * i + .002 * (r % 2), x - .188 + .0283 * i + .002 * (r % 2), y - .322 + .0262 * r, y - .3 + .0262 * r, z + .013, z + .0185, 'dark', 0) for i in range(15) if not (r == 0 and 3 < i < 9)] for r in range(5)]; bx(x - .096, x + .04, y - .322, y - .3, z + .013, z + .0185, 'dark', 0)
    soft((x + .29, y - .25, z + .014), (.058, .1, .03), 'cblack', .012, .004, n=5)
def wardrobe_(w=1.1, d=.6, h=2.1, mat='oak', frontm='front'):
    bx(-w / 2, w / 2, -d + .018, 0, .07, h, mat, .003); bx(-w / 2 + .01, w / 2 - .01, -d + .06, 0, 0, .07, 'dark', 0); bx(-w / 2 - .008, w / 2 + .008, -d - .008, 0, h - .02, h, mat, .003)
    for s in (-1, 1): a, b = sorted((0, s * w / 2)); front(a, b, .08, h - .025, -d + .018, frontm); bow(s * .045, -d, 1.1, .22, True, out=.032); [hinge(s * (w / 2 + .003), -d + .012, z) for z in (.25, 1.05, h - .25)]; [bx(s * w / 4 - .09, s * w / 4 + .09, -d - .0008, -d + .002, .17 + .018 * i, .176 + .018 * i, 'dark', 0) for i in range(5)]
    key(.045, -d, .93)
def sofa_(w=2.0, mat='sofa', pads=True):
    seam = mat + 'd'; bx(-w / 2 + .05, w / 2 - .05, -.76, -.04, .1, .27, seam, .01); [cz(0, .11, .022, 'cblack', x, y, r2=.028, seg=14) for x in (-w / 2 + .09, w / 2 - .09) for y in (-.72, -.08)]; n = max(1 if w < 1 else 2, round(w / .7)); cw = (w - .28) / n
    for i in range(n):
        x = -w / 2 + .14 + cw * (i + .5); soft((x, -.47, .365), (cw - .006, .68, .19), mat, .045, .022, seam)
        with at(x, -.17, .64, rx=-10): soft((0, 0, 0), (cw - .008, .2, .44), mat, .06, .03, seam)
    box((0, -.045, .46), (w - .26, .09, .72), mat, .025)
    for s in (-1, 1): box((s * (w / 2 - .07), -.41, .36), (.14, .82, .5), mat, .045); sweep([(s * (w / 2 - .07) + .05 * k, -.8205, z) for k, z in ((-1, .16), (-1, .55), (1, .55), (1, .16))], circ(.004, 5), seam)
    if pads and w > 1.5:
        for s, m in ((-1, 'cyellow'), (1, 'sheet')):
            with at(s * (w / 2 - .33), -.43, .46, rx=78, rz=s * 10): pillow(0, .17, -.05, .38, .38, .13, m)
def low_table(w=1.0, d=.55, mat='walnut'):
    prism(rrect(w, d, .04), .405, .435, mat, 'z', ch=.004); sweep([(x, y, .445) for x, y in rrect(w - .012, d - .012, .035, 0, 0, 3)], rect(.03, .014), 'oakd', True, up=(0, 0, 1))
    for x in (-w / 2 + .09, w / 2 - .09):
        for y in (-d / 2 + .09, d / 2 - .09): cyl((x * 1.06, y * 1.1, 0), (x, y, .405), .013, 'cblack', r2=.021, seg=12); cz(0, .008, .024, 'stainless', x * 1.06, y * 1.1, seg=12)
    bx(-w / 2 + .1, w / 2 - .1, -d / 2 + .1, d / 2 - .1, .17, .185, mat, .003)
def lamp_(x, y, z):
    """A table lamp with a cloth shade."""
    lathe([(0, 0), (0, .07), (.012, .07), (.02, .02), (.2, .009), (.2, 0)], 'brass', (x, y, z), 'z', 24, ch=0); lathe([(.19, .105), (.19, .102), (.4, .07), (.4, .073)], 'towelw', (x, y, z), 'z', 28, ch=0); cz(z + .22, z + .33, .032, 'lens_w', x, y, r2=.022, seg=16); cz(z + .396, z + .4, .068, 'towelw', x, y, seg=24, ch=0); [torus((x, y, z + h), 'z', r, .003, 'brass', 28, 5) for h, r in ((.19, .1045), (.4, .0725))]
def spot(x, y, z, turn=0):
    """A reading lamp on a wall that looks to -y."""
    with at(x, y, z, rz=turn): cy(-.014, 0, .035, 'stainless', seg=20); pipe([(0, -.01, 0), (0, -.06, .0), (0, -.1, .05)], .005, 'stainless', .03, 8); cyl((0, -.08, .075), (.0, -.15, .0), .02, 'wplastic', r2=.038, seg=20); cyl((0, -.148, .002), (0, -.1525, -.0025), .034, 'lens_w', seg=20, ch=0)
def leaf(o, d, l, w, mat, droop=.5):
    """One leaf of a plant: a pointed blade that bends down."""
    o, d = V(o), V(d).normalized(); side = d.cross(V((0, 0, 1))); side = side.normalized() if side.length > .01 else V((1, 0, 0)); rows = []; p = o.copy(); n = 6
    for i in range(n + 1):
        u = i / n; wd = w * (math.sin(PI * min(1, u * .93 + .07)) ** .8) + .003; q = V((0, 0, .18 * wd)); rows.append([p - side * wd / 2 + q, p, p + side * wd / 2 + q]); d = (d + V((0, 0, -droop / n))).normalized(); p = p + d * l / n
    skin(rows, mat, .002)
def plant_(x=0, y=0, s=1):
    lathe([(0, 0), (0, .115 * s), (.3 * s, .15 * s), (.3 * s, .158 * s), (.335 * s, .158 * s), (.335 * s, .142 * s), (.26 * s, .138 * s), (.26 * s, 0)], 'cwhite', (x, y, 0), 'z', 32, ch=.002); cz(.26 * s, .285 * s, .139 * s, 'soil', x, y, seg=24, ch=0); [ball((x + .1 * s * math.cos(i * 2.4) * (i % 3 + 1) / 3, y + .1 * s * math.sin(i * 2.4) * (i % 3 + 1) / 3, .287 * s), .014 * s, 'soil' if i % 2 else 'walnut', 6) for i in range(7)]
    for i in range(17):
        a = i * 2.4; up = .25 + .055 * i; d = V((math.cos(a), math.sin(a), up * 1.9)); o = V((x + .03 * s * math.cos(a), y + .03 * s * math.sin(a), .28 * s)); m = o + V((math.cos(a) * .07, math.sin(a) * .07, up * .62)) * s; pipe([o, o.lerp(m, .5) + V((0, 0, .02 * s)), m], .0055 * s, 'leafd', .04, 6, 3); leaf(m, d, (.3 - .004 * i) * s, .105 * s, 'leafg' if i % 3 else 'leafd', 1.5)
def robe(x, y, z, mat):
    """A jacket on a hook: it hangs on a wall that looks to -y."""
    lathe([(0, .0), (.0, .15), (.1, .165), (.38, .15), (.6, .14), (.7, .075), (.74, .03), (.74, 0)], mat, (x, y - .075, z - .74), 'z', 20, ch=0, scale=(1, .42)); [soft((x + s * .15, y - .08, z - .36), (.085, .1, .56), mat, .035, .006, n=5) for s in (-1, 1)]; bx(x - .004, x + .004, y - .147, y - .14, z - .7, z - .08, 'dark', 0)
def hooks(x0, x1, y, z, n):
    bx(x0, x1, y - .016, y, z - .035, z + .035, 'oak', .004)
    for i in range(n): x = x0 + (x1 - x0) * (i + .5) / n; pipe([(x, y - .014, z + .01), (x, y - .05, z - .012), (x, y - .066, z + .02)], .005, 'stainless', .015, 8, 3); ball((x, y - .066, z + .022), .008, 'stainless', 10)
def vest(x, y, z): # lifejacket in its holder
    bx(x - .29, x + .29, y - .03, y, z - .03, z + .6, 'oak', .004); [soft((x + s * .125, y - .14, z + .3), (.21, .17, .52), 'suit', .05, .012) for s in (-1, 1)]; soft((x, y - .11, z + .46), (.2, .1, .16), 'suit', .04, .01, n=5); [bx(x + s * .125 - .1, x + s * .125 + .1, y - .24, y - .224, h, h + .035, 'reflect', .003) for s in (-1, 1) for h in (z + .16, z + .42)]; bx(x - .24, x + .24, y - .236, y - .05, z + .27, z + .3, 'cblack', .003); box((x, y - .24, z + .285), (.05, .02, .045), 'cblack', .005); bx(x - .29, x + .29, y - .27, y, z - .03, z - .01, 'oak', .004)
def wet_(w=1.7, d=2.1, lined=True):
    """Bathroom built as one unit: shower, toilet and basin. The ceiling of the deck closes it."""
    h = 2.1; t = .04; L, R = -w / 2, w / 2; bx(L, R, -d, 0, 0, .06, 'tile', .003); bx(L, R, -t, 0, .06, h, 'tile', 0); bx(L, L + t, -d, 0, .06, h, 'tile', 0); bx(R - t, R, -d, -1.25, .06, h, 'tile', 0); bx(R - t, R, -.5, 0, .06, h, 'tile', 0); bx(L, R, -d, -d + t, .06, h, 'tile', 0); bx(R - t, R, -1.25, -.5, 1.98, h, 'tile', 0) # above the door
    # Joints between the tiles, and round corners of the floor
    e = .0012; zs = [.06 + .255 * i for i in range(1, 8)]
    for z in zs:
        bx(L + t, R - t, -t - e, -t, z - .002, z + .002, 'grout', 0); bx(L + t, R - t, -d + t, -d + t + e, z - .002, z + .002, 'grout', 0); bx(L + t, L + t + e, -d + t, -t, z - .002, z + .002, 'grout', 0); bx(R - t - e, R - t, -d + t, -1.25, z - .002, z + .002, 'grout', 0); bx(R - t - e, R - t, -.5, -t, z - .002, z + .002, 'grout', 0)
    n = round(w / .3); [bx(L + w * i / n - .002, L + w * i / n + .002, *q, .07, h, 'grout', 0) for i in range(1, n) for q in ((-t - e, -t), (-d + t, -d + t + e))]; n = round(d / .3); [bx(L + t, L + t + e, -d * i / n - .002, -d * i / n + .002, .07, h, 'grout', 0) for i in range(1, n)]; [bx(R - t - e, R - t, y - .002, y + .002, .07, h, 'grout', 0) for y in (-.27, -1.55, -1.83) if y > -d + .06]
    [cyl((x, -d + t, .06), (x, -t, .06), .022, 'tile', seg=8, ch=0) for x in (L + t, R - t) if x < 0]; cx(L + t, R - t, .022, 'tile', y=-t, z=.06, seg=8, ch=0)
    nx = round(w / .2); [bx(L + w * i / nx - .0015, L + w * i / nx + .0015, -d + .88, -t, .06, .0608, 'grout', 0) for i in range(1, nx)]; [bx(L + t, R - t, -.2 * i - .0015, -.2 * i + .0015, .06, .0608, 'grout', 0) for i in range(1, int((d - .88) / .2) + 1)]
    # Door frame with the end of its sliding leaf, and the lining outside
    for y in (-1.25, -.5): bx(R - t - .012, R + .012, y - .018, y + .018, .0, 2.0, 'stainless', .004)
    bx(R - t - .012, R + .012, -1.268, -.482, 1.965, 2.0, 'stainless', .004); bx(R - t - .012, R + .012, -1.25, -.5, .055, .068, 'stainless', .003); bx(R - .03, R - .01, -1.29, -1.2, .07, 1.965, 'front', .004); cx(R - .0095, R - .0085, .018, 'stainless', y=-1.222, z=1.05, seg=16, ch=0)
    if lined:
        bx(R, R + .004, -d, -1.268, .1, h, 'liner', 0); bx(R, R + .004, -.482, 0, .1, h, 'liner', 0); bx(R, R + .004, -1.268, -.482, 2.0, h, 'liner', 0); bx(L, R + .004, -d - .004, -d, .1, h, 'liner', 0); [bx(R, R + .012, *q, 0, .1, 'dark', .003) for q in ((-d - .012, -1.268), (-.482, 0))]; bx(L, R + .012, -d - .012, -d, 0, .1, 'dark', .003); bx(R - .006, R + .012, -d - .012, -d + .006, .1, h, 'alu', .004)
        box((R + .009, -.4, 1.12), (.01, .078, .078), 'wplastic', .003); box((R + .016, -.4, 1.12), (.008, .05, .05), 'wplastic', .003); bx(R + .0195, R + .0205, -.404, -.396, 1.13, 1.134, 'lens_g', 0)
    # Shower: tray with its drain, a curtain on a bent rail, a head on a hose
    x1, y1 = L + .87, -d + .87; prism(rrect(.83, .83, .05, L + t + .415, -d + t + .415), .06, .135, 'sanit', 'z', [rrect(.75, .75, .07, L + t + .415, -d + t + .415)], ch=.006); prism(rrect(.76, .76, .07, L + t + .415, -d + t + .415), .06, .085, 'sanit', 'z', ch=0); cz(.085, .088, .045, 'stainless', L + t + .415, -d + t + .415, seg=24, ch=0); [cz(.088, .0885, .005, 'cblack', L + t + .415 + .026 * math.cos(a), -d + t + .415 + .026 * math.sin(a), seg=6, ch=0) for a in [PI * k / 3 for k in range(6)]]
    pipe([(x1, -d + t, 1.96), (x1, y1, 1.96), (L + t, y1, 1.96)], .011, 'stainless', .12, 10); skin([[(x1 + .018 * math.sin(k * 1.35), -d + .46 + .41 * k / 22, z) for k in range(23)] for z in (1.93, 1.4, .8, .16)], 'towelw', .003); [torus((x1, -d + .48 + .055 * k, 1.955), 'y', .017, .002, 'stainless', 10, 4) for k in range(7)]
    with at(L + t, -d + .42, 0, rz=90): # on the port wall of the shower
        box((0, -.03, 1.12), (.26, .045, .05), 'stainless', .018); [cx(*sorted((s * .13, s * .175)), .024, 'stainless', y=-.03, z=1.12, seg=18) for s in (-1, 1)]; cz(1.25, 1.95, .0095, 'stainless', 0, -.045, seg=12); [cy(-.045, 0, .008, 'stainless', x=0, z=z, seg=10) for z in (1.28, 1.92)]; box((0, -.05, 1.84), (.035, .05, .05), 'cblack', .008); cyl((0, -.06, 1.84), (0, -.16, 1.9), .012, 'stainless', seg=12); cyl((0, -.15, 1.915), (0, -.175, 1.865), .035, 'stainless', r2=.055, seg=24); cyl((0, -.175, 1.865), (0, -.177, 1.861), .05, 'gplastic', seg=24, ch=0)
        sweep([V(p) for p in fillet([(0, -.045, 1.1), (.02, -.07, .8), (.1, -.07, .72), (.16, -.07, .95), (.08, -.07, 1.5), (.0, -.075, 1.82)], .2, 5, False)], circ(.0065, 8), 'stainless'); bx(.2, .36, -.1, 0, 1.13, 1.145, 'stainless', .003); [cz(1.145, 1.3, .024, m, x, -.05, seg=14) for x, m in ((.24, 'cgreen'), (.31, 'cwhite'))]; [cz(1.3, 1.325, .012, 'cblack', x, -.05, seg=10) for x in (.24, .31)]; pipe([(-.34, 0, 1.05), (-.34, -.05, 1.05), (-.34, -.05, 1.4), (-.34, 0, 1.4)], .012, 'stainless', .03, 10)
    # Toilet with its cistern in the wall, paper and brush
    x = L + .39; box((x, -.145, .5), (.4, .21, .88), 'tile', .008); bx(x - .2, x + .2, -.25, -t, .94, .955, 'sanit', .004); bx(x - .11, x + .11, -.256, -.25, .74, .87, 'stainless', .003); [cy(-.262, -.255, .03, 'stainless', x=x + s * .045, z=.805, seg=20) for s in (-1, 1)]
    lathe([(0, 0), (0, .115), (.06, .105), (.2, .125), (.31, .175), (.35, .183), (.35, .14), (.3, .13), (.17, .07), (.15, 0)], 'sanit', (x, -.455, .06), 'z', 36, scale=(1, 1.22), ch=.004); box((x, -.29, .3), (.24, .12, .46), 'sanit', .03); lathe([(.352, .135), (.352, .186), (.372, .184), (.372, .137)], 'wplastic', (x, -.455, .06), 'z', 36, scale=(1, 1.22), ch=.005); lathe([(.21, 0), (.21, .09), (.212, .09), (.212, 0)], 'mint', (x, -.455, .06), 'z', 20, scale=(1, 1.2), ch=0)
    with at(x, -.262, .435, rx=-6): prism([(.183 * math.cos(a), .225 + .222 * math.sin(a)) for a in [math.tau * i / 28 for i in range(28)]], -.018, 0, 'wplastic', 'y', ch=.005)
    [cx(x + s * .07 - .02, x + s * .07 + .02, .012, 'stainless', y=-.262, z=.435, seg=12) for s in (-1, 1)]
    with at(L + t, -.72, 0, rz=90): cx(-.055, .055, .05, 'page', y=-.065, z=.78, ri=.02, seg=24); pipe([(-.075, 0, .78), (-.075, -.065, .78), (.06, -.065, .78)], .006, 'stainless', .02, 8); bx(-.05, .05, -.117, -.1145, .7, .78, 'page', 0)
    lathe([(0, 0), (0, .045), (.16, .05), (.16, .04), (.01, .035), (.01, 0)], 'stainless', (L + .11, -.34 if d < 2.2 else -.36, .06), 'z', 20, ch=0); cz(.1, .42, .007, 'stainless', L + .11, -.34 if d < 2.2 else -.36, seg=8)
    # Basin with its tap and trap, a cabinet with a mirror, a shelf, and towels
    x = .3; lathe([(0, 0), (0, .07), (.045, .15), (.11, .2), (.128, .205), (.13, .186), (.07, .145), (.03, .06), (.028, 0)], 'sanit', (x, -.265, .78), 'z', 40, scale=(1.22, 1), ch=.004); box((x, -.085, .86), (.44, .1, .1), 'sanit', .012); cz(.806, .811, .022, 'stainless', x, -.265, seg=18, ch=0); cz(.55, .79, .017, 'stainless', x, -.265, seg=14); lathe([(0, 0), (0, .035), (.09, .035), (.09, 0)], 'stainless', (x, -.265, .5), 'z', 18); pipe([(x, -.22, .56), (x, -.04, .56)], .016, 'stainless', 0, 12); [(cz(.5, .84, .006, 'stainless', x + s * .07, -.07, seg=8), cy(-.085, -.04, .012, 'stainless', x=x + s * .07, z=.5, seg=12)) for s in (-1, 1)]
    cz(.91, .99, .019, 'stainless', x, -.1, seg=18); pipe([(x, -.105, .965), (x, -.22, .985), (x, -.235, .955)], .0105, 'stainless', .02, 10); pipe([(x, -.1, .99), (x, -.1, 1.005), (x, -.16, 1.035)], .006, 'stainless', .01, 8); box((x - .15, -.09, .916), (.07, .05, .02), 'mint', .008)
    bx(x - .28, x + .28, -t - .1, -t, 1.2, 1.85, 'front', .004); [bx(*sorted((x + s * .002, x + s * .278)), -t - .108, -t - .1, 1.205, 1.845, 'silver', .002) for s in (-1, 1)]; bx(x - .22, x + .22, -t - .09, -t, 1.87, 1.92, 'alu', .004); bx(x - .2, x + .2, -t - .095, -t - .01, 1.862, 1.872, 'lens_w', 0)
    bx(x - .25, x + .25, -t - .11, -t, 1.11, 1.122, 'mint', .003); lathe([(0, 0), (0, .03), (.09, .035), (.09, .031), (.008, .027), (.008, 0)], 'cwhite', (x + .13, -.095, 1.122), 'z', 18, ch=0); [cyl((x + .13, -.095, 1.13), (x + .13 + s * .03, -.095, 1.3), .004, m, seg=6) for s, m in ((-1, 'cred'), (1, 'cblue'))]; cz(1.122, 1.25, .017, 'cwhite', x - .14, -.09, r2=.012, seg=12); plug(x + .36, -t, 1.25, 1)
    with at(R - t, -.27, 0, rz=-90): cx(-.17, .17, .008, 'stainless', y=-.055, z=1.22, seg=10); [cy(-.055, 0, .008, 'stainless', x=s * .17, z=1.22, seg=10) for s in (-1, 1)]; towel(0, 1.222, .3, 'towel', -.026)
    bin_(.0, -.2)

def shelf(w, z, n=1, seed=0):
    """A wall shelf with a bar that keeps the books in."""
    bx(-w / 2, w / 2, -.22, 0, z, z + .02, 'oak', .003); [bx(s * w / 2 - .018 * (s > 0), s * w / 2 + .018 * (s < 0), -.22, 0, z, z + .3, 'oak', .003) for s in (-1, 1)]; cx(-w / 2, w / 2, .005, 'stainless', y=-.212, z=z + .1, seg=8); books(-w / 2 + .025, w * .12, -.19, z + .02, .23, seed, .16); box((w * .3, -.1, z + .09), (.14, .1, .14), 'cblue' if seed % 2 else 'mint', .01)
def things(x=0, y=0, z=.75, seed=0):
    """What lies on a desk: a mug, a pad with a pen, a lamp on an arm."""
    mug(x, y, z, 'cred' if seed else 'cblue'); bx(x + .1, x + .27, y - .14, y + .08, z, z + .008, 'page', .001); cyl((x + .13, y - .1, z + .013), (x + .24, y + .01, z + .013), .0045, 'cblue', seg=8)
def arm_lamp(x, y, z):
    lathe([(0, 0), (0, .065), (.018, .06), (.024, .012), (.024, 0)], 'cblack', (x, y, z), 'z', 22, ch=0); pipe([(x, y, z + .02), (x - .05, y, z + .26), (x + .09, y - .07, z + .42)], .006, 'cblack', .012, 8, 3); ball((x - .05, y, z + .255), .012, 'stainless', 10); lathe([(0, .02), (.03, .03), (.09, .065), (.088, .061), (.03, .026), (0, .016)], 'cblack', (x + .085, y - .065, z + .43), (.5, -.35, -.8), 22, ch=0); cyl(V((x + .085, y - .065, z + .43)) + V((.5, -.35, -.8)).normalized() * .06, V((x + .085, y - .065, z + .43)) + V((.5, -.35, -.8)).normalized() * .07, .05, 'lens_w', seg=18, ch=0)
def rug(x0, x1, y0, y1, mat, edge='sheet'):
    prism(rrect(x1 - x0, y1 - y0, .02, (x0 + x1) / 2, (y0 + y1) / 2, 2), .001, .012, mat, 'z', ch=.003); [bx(x0 + .05, x1 - .05, y, y + .025, .0115, .0128, edge, 0) for y in (y0 + .06, y1 - .085)]; [bx(x, x + .025, y0 + .06, y1 - .06, .0115, .0128, edge, 0) for x in (x0 + .05, x1 - .075)]
def slippers(x, y, mat='sofab'): [(prism([(x + s * .06 + .042 * math.cos(a) * (1 if math.sin(a) > 0 else .85), y + .125 * math.sin(a)) for a in [math.tau * i / 16 for i in range(16)]], .012, .03, 'cblack', 'z', ch=.004), soft((x + s * .06, y - .05, .05), (.088, .13, .06), mat, .028, .004, n=5)) for s in (-1, 1)]

@F('cabin_officer', 60000)
def cabin_officer():
    """4.2 m wide, 6.7 m deep. The door is at x = +1.35 in the back wall."""
    with at(-1.2, -.03): wet_()
    with at(-1.0, -2.2, rz=0): wardrobe_(1.5)
    with at(1.2, -6.65, rz=180): bed_(1.25, 2.05)
    with at(.35, -6.62, rz=180): bx(-.2, .2, -.38, 0, 0, .48, 'oak', .003); bx(-.205, .205, -.385, 0, .48, .5, 'oakd', .004); [front(-.195, .195, a, b, -.38, 'front', 'm', .012) for a, b in ((.05, .26), (.265, .475))]; lamp_(-.05, -.16, .5); bx(.04, .16, -.3, -.12, .5, .525, 'cred', .002)
    with at(1.2, -6.65, rz=180): spot(.35, -.046, .85)
    with at(-2.07, -4.55, rz=90): desk_(1.6); monitor(-.2); things(.28, -.3); arm_lamp(-.68, -.15, .75); plug(.05, 0, .95)
    with at(-1.15, -4.6, rz=-70): desk_chair()
    with at(-.95, -6.62, rz=180): sofa_(1.7)
    with at(2.07, -3.1, rz=-90): # low cupboard with a small refrigerator, and a television
        bx(-.6, .6, -.382, 0, .06, .78, 'oak', .003); bx(-.59, .59, -.35, 0, 0, .06, 'dark', 0); bx(-.605, .605, -.405, 0, .78, .8, 'oakd', .004); front(-.6, -.01, .07, .775, -.382, 'front', 'r'); front(.0, .6, .07, .775, -.382, 'gplastic', 'l'); bx(.42, .55, -.4015, -.3995, .69, .72, 'stainless', 0)
        tv_(0, -.1, .8, 1.0, .58); mug(-.45, -.2, .8, 'cwhite'); lathe([(0, 0), (0, .032), (.16, .032), (.2, .013), (.24, .013), (.24, 0)], 'cgreen', (.5, -.18, .8), 'z', 16, ch=0); plug(-.55, 0, .95)
    rug(-1.7, .2, -5.7, -5.15, 'plaid', 'sofab'); slippers(.38, -5.9)
    with at(2.07, -1.55, rz=-90): vest(0, 0, 1.55); hooks(-.75, .75, 0, 1.51, 8); robe(-.6, -.05, 1.52, 'cloth'); towel(.6, 1.5, .26, 'towel', -.05)
    bin_(-1.9, -3.55)
@F('cabin_crew', 50000)
def cabin_crew():
    """3.2 m wide, 6.7 m deep. The door is at x = +1.0 in the back wall."""
    with at(-.72, -.03): wet_(1.66, 2.0)
    with at(-1.0, -2.1): wardrobe_(1.1)
    with at(.95, -6.65, rz=180): bed_(1.0, 2.05); spot(.3, -.046, .85)
    with at(-1.57, -5.3, rz=90): desk_(1.3); monitor(-.1); things(.3, -.2, seed=1); plug(.35, 0, .95)
    with at(-.65, -5.35, rz=-80): desk_chair()
    with at(1.57, -3.55, rz=-90): sofa_(1.6)
    with at(1.57, -1.45, rz=-90): vest(0, 0, 1.55); hooks(-.55, .55, 0, 1.51, 6); robe(-.44, -.05, 1.52, 'suit')
    rug(-.9, .3, -4.4, -2.9, 'blanket'); slippers(.2, -5.8, 'sofa'); bin_(-1.45, -4.45)
def tv_(x, y, z, w, h):
    """A television on its foot."""
    prism(rrect(w * .36, .2, .02, x, y), z, z + .012, 'cblack', 'z'); bx(x - .05, x + .05, y + .01, y + .03, z + .01, z + .2, 'cblack', .004); box((x, y + .01, z + .13 + h * .4), (w * .6, .05, h * .5), 'cblack', .015); roundbox((x, y - .03, z + .1 + h / 2), (w / 2, .016, h / 2), .0055, 'cblack'); bx(x - w / 2 + .012, x + w / 2 - .012, y - .0475, y - .0455, z + .125, z + .1 + h - .012, 'screen', 0); bx(x - .012, x + .012, y - .0468, y - .0455, z + .108, z + .111, 'lens_r', 0)
    for i in range(2): pipe([(x + .05 + .05 * i, y + .03, z + .25), (x + .08 + .05 * i, y + .05, z + .05), (x + .2 + .04 * i, y + .06, z + .005)], .004, 'cblack', .04, 6)

@F('double_bed')
def double_bed():
    bed_(1.8, 2.1, 'plaid', 2)
    for s in (-1, 1):
        x = s * 1.2; bx(x - .24, x + .24, -.4, 0, .05, .48, 'walnut', .004); bx(x - .22, x + .22, -.37, 0, 0, .05, 'cblack', 0); bx(x - .245, x + .245, -.42, 0, .48, .5, 'walnut', .004); [front(x - .235, x + .235, a, b, -.4, 'oak', 'm', .012) for a, b in ((.06, .265), (.27, .475))]; lamp_(x - s * .08, -.18, .5)
    bx(1.24, 1.38, -.32, -.12, .5, .528, 'cblue', .002); mug(-1.3, -.28, .5, 'cwhite'); slippers(1.15, -.9)
@F('wardrobe')
def wardrobe():
    for x in (-.6, .6):
        with at(x): wardrobe_(1.2, .62, 2.15, 'walnut', 'oak')
@F('wet_unit')
def wet_unit(): wet_(1.9, 2.4)
@F('sofa')
def sofa(): sofa_(2.4, 'sofab')
@F('settee')
def settee(): sofa_(3.0, 'sofa')
@F('armchair')
def armchair(): sofa_(.95, 'sofab')
@F('coffee_table')
def coffee_table(): low_table(1.2, .6); [bx(-.32 + .015 * i, -.08 + .02 * i, -.14 + .01 * i, .16, .436 + .006 * i, .4415 + .006 * i, m, .001) for i, m in enumerate(('cblue', 'page', 'cred'))]; bx(-.28, -.1, .02, .1, .4535, .4545, 'page', 0); mug(.3, .05, .436); lathe([(0, 0), (0, .05), (.02, .09), (.05, .12), (.05, .113), (.022, .08), (.01, 0)], 'cwhite', (.05, .06, .436), 'z', 24, ch=0); [ball((.05 + .05 * math.cos(a), .06 + .05 * math.sin(a), .48), .036, m, 12) for a, m in ((0, 'cred'), (2.1, 'leafg'), (4.2, 'cyellow'))]
@F('office_desk')
def office_desk():
    desk_(1.8, .8, 'walnut'); monitor(-.25, -.25); arm_lamp(-.78, -.16, .75); things(.3, -.3); plug(.3, 0, .95)
    for k in range(3): z = .75 + .075 * k; bx(.52, .82, -.6, -.36, z + .004, z + .01, 'dark', .002); [bx(x - .003, x + .003, -.6, -.36, z, z + .055, 'dark', 0) for x in (.523, .817)]; bx(.523, .817, -.365, -.36, z, z + .055, 'dark', 0); bx(.54, .8, -.59, -.38, z + .01, z + .024 + .006 * k, 'page', .001)
    bx(.56, .74, -.27, -.08, .75, .785, 'cblack', .006); [bx(.64 + .028 * i, .66 + .028 * i, -.25 + .03 * j, -.23 + .03 * j, .785, .79, 'gplastic', 0) for i in range(3) for j in range(4)]; box((.59, -.175, .8), (.045, .2, .035), 'cblack', .012); bin_(-.72, -.2)
    with at(-.1, -1.15, rz=175): desk_chair()
@F('small_desk')
def small_desk():
    desk_(1.4, .7); monitor(-.1); things(.3, -.28, seed=1); arm_lamp(-.58, -.15, .75); plug(.3, 0, .95)
    with at(-.1, -1.05, rz=170): desk_chair()
@F('meeting_table', 34000)
def meeting_table():
    prism(rrect(3.0, 1.1, .08), .715, .75, 'walnut', 'z', ch=.006); bx(-1.3, 1.3, -.06, .06, .64, .715, 'cblack', .004); prism(rrect(.5, .16, .02), .75, .754, 'cblack', 'z'); [cz(.754, .757, .03, 'dark', x, 0, seg=18, ch=0) for x in (-.15, 0, .15)]
    for x in (-1.0, 1.0): bx(x - .035, x + .035, -.1, .1, .05, .66, 'cblack', .006); bx(x - .045, x + .045, -.42, .42, .0, .05, 'cblack', .012); bx(x - .04, x + .04, -.4, .4, .68, .715, 'cblack', .004)
    for i in range(3):
        for s in (-1, 1):
            x = -.95 + .95 * i; bx(x - .105, x + .105, s * .33 - .148, s * .33 + .148, .75, .7525, 'page', 0); [bx(x - .085, x + .05 + .03 * (k % 2), s * .33 + .1 - .03 * k - .002, s * .33 + .1 - .03 * k + .002, .7524, .753, 'gplastic', 0) for k in range(6)]; cyl((x + .13, s * .33 - .07, .7545), (x + .135, s * .33 + .07, .7545), .0042, 'cblue', seg=8); lathe([(0, 0), (0, .027), (.1, .032), (.1, .0305), (.005, .025), (.005, 0)], 'mint', (x + .22, s * .36, .75), 'z', 16, ch=0)
            with at(-1.0 + 1.0 * i, s * .85, rz=180 if s < 0 else 0): chair_('seatb', True)
@F('mess_table', 30000)
def mess_table():
    """Six places. The chairs are chained to the deck in rough sea."""
    prism(rrect(2.1, .9, .04), .715, .75, 'oak', 'z', ch=.004); sweep([(x, y, .76) for x, y in rrect(2.1, .9, .04, 0, 0, 4)], rect(.032, .014), 'oakd', True, up=(0, 0, 1))
    for x in (-.65, .65): cz(.02, .7, .038, 'stainless', x, 0, seg=24); lathe([(0, 0), (0, .2), (.012, .2), (.03, .06), (.03, 0)], 'stainless', (x, 0, 0), 'z', 32, ch=0); bx(x - .2, x + .2, -.3, .3, .695, .715, 'cblack', .003); bolts((x, 0, .012), 'z', .16, 4, .008)
    bx(-.13, .07, -.06, .06, .75, .757, 'stainless', .003); pipe([(-.03, 0, .757), (-.03, 0, .93)], .004, 'stainless', 0, 8); torus((-.03, 0, .94), 'y', .018, .004, 'stainless', 14, 6); [(cz(.757, z, r, m, x, y, seg=14), cz(z, z + .02, r * .6, c, x, y, seg=12)) for x, y, r, z, m, c in ((-.09, .02, .025, .9, 'cred', 'cwhite'), (-.09, -.035, .02, .85, 'cyellow', 'cwhite'), (.03, .025, .018, .83, 'gplastic', 'stainless'), (.03, -.025, .018, .83, 'dark', 'stainless'))]
    lathe([(0, 0), (0, .05), (.19, .055), (.19, .051), (.006, .046), (.006, 0)], 'glass', (.24, 0, .75), 'z', 20, ch=0); box((.52, 0, .785), (.13, .1, .07), 'stainless', .008); bx(.47, .57, -.035, .035, .81, .835, 'page', .002)
    for i in range(3):
        for s in (-1, 1):
            x = -.68 + .68 * i
            with at(x, s * .72, rz=0 if s > 0 else 180): chair_('seatr')
            lay(x, s * .25, .75, s)
def lay(x, y, z, s, cloth=False):
    """A place laid for one person: a plate, a fork, a knife, a spoon and a glass."""
    lathe([(0, 0), (0, .065), (.016, .118), (.019, .118), (.006, .07), (.005, 0)], 'sanit', (x, y, z), 'z', 28, ch=0); torus((x, y, z + .0185), 'z', .112, .0018, 'cblue', 28, 4); torus((x, y, z + .0068), 'z', .07, .0012, 'stainless', 24, 4)
    for u, k in ((-.155, 'f'), (.15, 'k'), (.175, 's')):
        o = x + s * u; bx(o - .0055, o + .0055, y - .09, y + .03, z + .001, z + .0035, 'stainless', 0)
        if k == 'k': prism([(o - .008, y + s * .03), (o + .008, y + s * .03), (o + .006, y - s * .11), (o - .003, y - s * .11)], z + .001, z + .0035, 'stainless', 'z', ch=0)
        elif k == 'f': bx(o - .011, o + .011, *sorted((y - s * .05, y - s * .07)), z + .001, z + .0035, 'stainless', 0); [bx(o + .0085 * q - .002, o + .0085 * q + .002, *sorted((y - s * .07, y - s * .11)), z + .001, z + .0035, 'stainless', 0) for q in (-1, 0, 1)]
        else: lathe([(0, 0), (0, .016), (.003, .017), (.003, 0)], 'stainless', (o, y - s * .08, z + .001), 'z', 14, scale=(1, 1.4), ch=0)
    lathe([(0, 0), (0, .028), (.1, .034), (.1, .0325), (.005, .026), (.005, 0)], 'glass', (x + s * .16, y - s * .15, z), 'z', 16, ch=0)
@F('officers_table', 34000)
def officers_table():
    w, d = 1.35, .6; k = 46; way = []; r = .06; P = rrect(2 * w, 2 * d, .05, 0, 0, 3); pts = []
    for a, b in zip(P, P[1:] + P[:1]): n = max(1, round((V(b) - V(a)).length / .09)); pts += [tuple(V(a).lerp(V(b), i / n)) for i in range(n)]
    fold = lambda i: 1 + .012 * math.sin(i * 1.5) + .008 * math.sin(i * .63); prism(P, .7, .757, 'sheet', 'z', ch=.006); rows = [[(x * (1 + (fold(i) - 1) * q / 2 + .003 * q), y * (1 + (fold(i) - 1) * q + .005 * q), .752 - .085 * q) for i, (x, y) in enumerate(pts + pts[:1])] for q in range(4)]; skin(rows, 'sheet', .003)
    for x in (-.8, .8): lathe([(0, 0), (0, .2), (.03, .18), (.06, .06), (.2, .04), (.45, .055), (.7, .045), (.7, 0)], 'walnut', (x, 0, 0), 'z', 24)
    lathe([(0, 0), (0, .035), (.06, .055), (.13, .035), (.17, .045), (.17, .04), (.13, .03), (.13, 0)], 'cblue', (0, 0, .757), 'z', 26, ch=0); [(pipe([(0, 0, .9), (.03 * math.cos(a), .03 * math.sin(a), 1.0), (.07 * math.cos(a), .07 * math.sin(a), 1.06)], .0025, 'leafd', .03, 5), ball((.07 * math.cos(a), .07 * math.sin(a), 1.07), .024, m, 12), leaf((.02 * math.cos(a + 1), .02 * math.sin(a + 1), .95), (math.cos(a + 1), math.sin(a + 1), 1), .11, .035, 'leafg', 1)) for a, m in zip([math.tau * i / 5 for i in range(5)], ('cred', 'cyellow', 'cred', 'sheet', 'corange'))]
    [(cz(.757, .83, .016, 'stainless', x, y, seg=14), ball((x, y, .83), .016, 'stainless', 12)) for x, y in ((-.2, .02), (-.16, -.03))]
    for i in range(3):
        for s in (-1, 1):
            x = -.9 + .9 * i
            with at(x, s * .88, rz=0 if s > 0 else 180): chair_('seatb', True)
            lay(x, s * .38, .757, s); prism([(x - s * .25 - .03, s * .36 - .06), (x - s * .25 + .03, s * .36 - .06), (x - s * .25 + .03, s * .36 + .06), (x - s * .25 - .03, s * .36 + .06)], .757, .765, 'cblue', 'z', ch=.002)
@F('buffet', 36000)
def buffet():
    """Self-service counter with warm and cold trays under a glass guard."""
    bx(-1.78, 1.78, -.7, -.02, .1, .84, 'stainless', .003); bx(-1.74, 1.74, -.65, -.05, 0, .1, 'cblack', 0); bx(-1.8, 1.8, -.75, 0, .84, .88, 'stainless', .006)
    for i in range(4): x0 = -1.77 + .885 * i; front(x0 + .01, x0 + .875, .13, .82, -.7, 'stainless', 'r' if i % 2 == 0 else 'l', .014)
    for y in (-.8, -.87, -.94, -1.0): cx(-1.8, 1.8, .011, 'stainless', y=y, z=.86, seg=12)
    [pipe([(x, -.72, .7), (x, -.86, .76), (x, -1.0, .845)], .012, 'stainless', .05, 10) for x in (-1.5, -.5, .5, 1.5)]; [bx(x - .008, x + .008, -1.0, -.75, .835, .851, 'stainless', .002) for x in (-1.5, -.5, .5, 1.5)]
    for i, m in enumerate(('food', 'leafg', 'cyellow', 'cred', 'sheet')):
        x = -1.4 + .7 * i; prism(rrect(.58, .44, .03, x, -.41), .878, .89, 'stainless', 'z', [rrect(.52, .38, .03, x, -.41)], ch=.003); bx(x - .27, x + .27, -.61, -.21, .862, .87, 'dark', 0)
        for a in range(6):
            for b in range(4): q = (a * 7 + b * 5 + i) % 5; u, v = x - .215 + .086 * a + .012 * (b % 2), -.555 + .096 * b; ball((u, v, .885 + .006 * q), .044 + .003 * q, m if (a + b + i) % 4 else ('cyellow', 'cred', 'food', 'leafg', 'cwhite')[i], 8, .7)
        cyl((x + .12, -.5, .93), (x + .26, -.72, .96), .007, 'stainless', seg=8); ball((x + .11, -.49, .925), .03, 'stainless', 12, .5); bx(x - .08, x + .08, -.735, -.732, .9, .945, 'page', 0); bx(x - .07, x + .07, -.736, -.7345, .92, .926, 'cblack', 0)
    for x in (-1.7, 0, 1.7): cz(.88, 1.35, .014, 'stainless', x, -.45, seg=14); cz(.88, .89, .03, 'stainless', x, -.45, seg=18); cyl((x, -.45, 1.3), (x, -.7, 1.2), .009, 'stainless', seg=10)
    with at(0, -.7, 1.2, rx=22): bx(-1.78, 1.78, -.005, .003, -.16, .24, 'glass', 0); cx(-1.78, 1.78, .006, 'stainless', y=-.001, z=-.16, seg=8)
    bx(-1.8, 1.8, -.56, -.34, 1.35, 1.375, 'stainless', .005); bx(-1.75, 1.75, -.5, -.42, 1.325, 1.35, 'lens_w', 0); [lathe([(0, 0), (0, .065), (.012, .11), (.015, .11), (.004, .06), (.004, 0)], 'sanit', (-1.45 + .02 * (k % 2), -.44, 1.375 + .012 * k), 'z', 24, ch=0) for k in range(8)]; [mug(-1.05 + .1 * i, -.44, 1.375, 'cwhite') for i in range(5)]
@F('tea_station', 24000)
def tea_station():
    bx(-1.1, 1.1, -.578, 0, .08, .9, 'oak', .003); bx(-1.08, 1.08, -.53, 0, 0, .08, 'cblack', 0); bx(-1.12, 1.12, -.62, 0, .9, .935, 'dark', .006); bx(-1.1, 1.1, -.012, 0, .935, 1.55, 'tile', 0); [bx(-1.1, 1.1, -.0132, -.012, z, z + .003, 'grout', 0) for z in (1.085, 1.235, 1.385)]; [bx(x - .0015, x + .0015, -.0132, -.012, .935, 1.55, 'grout', 0) for x in [-.9 + .2 * i for i in range(10)]]
    for i in range(3): x = -1.09 + .727 * i; front(x, x + .725, .72, .895, -.578, 'front', 'm'); front(x, x + .725, .09, .715, -.578, 'front', 'r' if i % 2 else 'l')
    # Sink
    prism(rrect(.56, .44, .05, .7, -.32), .932, .94, 'stainless', 'z', [rrect(.48, .34, .05, .7, -.32)], ch=.003); bx(.47, .93, -.48, -.16, .925, .9365, 'dsteel', 0); cz(.936, .939, .03, 'stainless', .7, -.32, seg=18); cz(.935, .99, .02, 'stainless', .7, -.075, seg=16); pipe([(.7, -.075, .98), (.7, -.075, 1.2), (.7, -.26, 1.2), (.7, -.26, 1.13)], .011, 'stainless', .07, 12); pipe([(.72, -.075, .97), (.78, -.085, 1.0)], .006, 'stainless', 0, 8)
    # Coffee machine
    box((-.775, -.25, 1.15), (.35, .34, .43), 'cblack', .015); bx(-.93, -.62, -.44, -.415, 1.24, 1.34, 'stainless', .004); bx(-.9, -.78, -.443, -.44, 1.26, 1.32, 'screen', 0); [cy(-.445, -.44, .011, c, x=-.74 + .035 * i, z=1.29, seg=14) for i, c in enumerate(('lens_g', 'gplastic', 'gplastic'))]; bx(-.9, -.65, -.45, -.42, .945, .965, 'stainless', .003); bx(-.9, -.65, -.45, -.3, .935, .95, 'dark', .003); box((-.775, -.43, 1.2), (.07, .05, .05), 'stainless', .01); [cz(1.15, 1.18, .006, 'stainless', -.775 + s * .018, -.435, seg=8) for s in (-1, 1)]; mug(-.775, -.43, .951, 'cwhite', .9)
    # Kettle, toaster, mugs on hooks, jars
    lathe([(0, 0), (0, .085), (.03, .088), (.17, .06), (.19, .055), (.2, .02), (.2, 0)], 'stainless', (-.3, -.27, .945), 'z', 28); cz(.935, .947, .095, 'cblack', -.3, -.27, seg=28); pipe([(-.225, -.27, 1.11), (-.17, -.27, 1.1), (-.17, -.27, .99), (-.215, -.27, .97)], .011, 'cblack', .03, 10); cyl((-.365, -.27, 1.06), (-.41, -.27, 1.1), .018, 'stainless', r2=.009, seg=12); ball((-.3, -.27, 1.15), .012, 'cblack', 10)
    for i, m in enumerate(('cwhite', 'cred', 'cblue')): x = -.06 + .115 * i; cz(.935, 1.06, .045, m, x, -.1, seg=22); cz(1.06, 1.078, .047, 'stainless', x, -.1, seg=22); bx(x - .025, x + .025, -.1465, -.1445, .98, 1.02, 'page', 0)
    [mug(.02 + .1 * i, -.32, .935, m) for i, m in enumerate(('cred', 'cblue', 'cyellow'))]; plug(-.45, -.012, 1.2); plug(.25, -.012, 1.2)
    bx(-1.1, 1.1, -.3, 0, 1.55, 2.1, 'oak', .003); bx(-.9, .9, -.2, -.14, 1.538, 1.55, 'lens_w', 0); [front(-1.09 + .727 * i, -.365 + .727 * i, 1.56, 2.09, -.3, 'front', 'r' if i % 2 else 'l') for i in range(3)]
def carton(x0, x1, y0, y1, z, h, k=0):
    """A cardboard box: flaps, tape and a label."""
    bx(x0, x1, y0, y1, z, z + h, 'card', .004); m = (y0 + y1) / 2; bx(x0 + .003, x1 - .003, m - .0015, m + .0015, z + h - .001, z + h + .0008, 'walnut', 0); bx(x0 - .0008, x1 + .0008, m - .03, m + .03, z + h - .05, z + h + .0012, 'tapeb', 0); u = x0 + (x1 - x0) * (.12 if k % 2 else .5); bx(u, u + .13, y0 - .001, y0 + .002, z + h * .35, z + h * .35 + .09, 'page', 0); [bx(u + .01, u + .05 + .02 * (i + k) % 3 * .02 + .05, y0 - .0016, y0 - .0008, z + h * .35 + .02 + .02 * i, z + h * .35 + .026 + .02 * i, 'cblack', 0) for i in range(3)]; k % 3 == 0 and [prism([(x1 - .05 - .035 * i, z + .03), (x1 - .035 - .035 * i, z + .055), (x1 - .065 - .035 * i, z + .055)], y0 - .001, y0, 'cred', 'y', ch=0) for i in range(2)]
def crate(x0, x1, y0, y1, z, h, mat):
    """An open plastic box with ribs and grips."""
    prism(rrect(x1 - x0, y1 - y0, .025, (x0 + x1) / 2, (y0 + y1) / 2, 3), z, z + h, mat, 'z', [rrect(x1 - x0 - .016, y1 - y0 - .016, .018, (x0 + x1) / 2, (y0 + y1) / 2, 3)], ch=.002); bx(x0 + .005, x1 - .005, y0 + .005, y1 - .005, z + .004, z + .012, mat, 0); [bx(x0 - .008, x1 + .008, y0 - .008, y0 + .002, z + q, z + q + .012, mat, .002) for q in (h * .55, h - .014)]; n = max(2, int((x1 - x0) / .09)); [bx(x0 + (x1 - x0) * i / n - .004, x0 + (x1 - x0) * i / n + .004, y0 - .006, y0 + .002, z + .01, z + h * .55, mat, 0) for i in range(1, n)]; c = (x0 + x1) / 2; bx(c - .05, c + .05, y0 - .0015, y0 + .001, z + h * .66, z + h * .84, 'cblack', 0)
def rack(h, zs, d=.55, holes=True):
    """Posts of angle bar with holes, shelves with a folded edge, and a bar before each shelf."""
    for x in (-.985, .985):
        s = 1 if x < 0 else -1
        for y, q in ((-d + .01, 1), (-.01, -1)): bx(*sorted((x - s * .015, x + s * .025)), y - .002, y + .002, 0, h, 'galv', 0); bx(x - s * .015 - .002, x - s * .015 + .002, *sorted((y, y + q * .04)), 0, h, 'galv', 0); bx(x - .03, x + .03, y - .012 if q > 0 else y - .03, y + .03 if q > 0 else y + .01, 0, .006, 'galv', 0); holes and q > 0 and [cy(y - .0032, y - .002, .0045, 'cblack', x=x + s * .008, z=.1 + .1 * i, seg=6, ch=0) for i in range(int(h / .1) - 1)]
        cyl((x - s * .012, -d + .03, .15), (x - s * .012, -.03, h - .2), .005, 'galv', seg=6, ch=0)
    for z in zs: bx(-.98, .98, -d + .015, -.012, z + .022, z + .03, 'galv', .001); bx(-.985, .985, -d + .008, -d + .012, z - .01, z + .03, 'galv', 0); cx(-1.0, 1.0, .0085, 'stainless', y=-d - .002, z=z + .19, seg=10); [bolt((s * .985, -d + .007, z + k), '-y', .005) for s in (-1, 1) for k in (0, .19)]
@F('store_rack', 20000)
def store_rack():
    """Shelves with boxes. A bar in front of each shelf keeps them in place at sea."""
    rack(2.0, (.12, .72, 1.32)); k = 0; col = ('card', 'cblue', 'white', 'card', 'cgreen', 'card', 'cyellow')
    for z in (.12, .72, 1.32):
        x = -.93
        for w in (.42, .36, .5, .44) if z != .72 else (.5, .3, .42, .5):
            h = .3 + .07 * (k * 3 % 4); m = col[k % 7]
            if m == 'card': carton(x, x + w, -.48, -.06, z + .03, h, k)
            elif m == 'white': [(cz(z + .03, z + .03 + h * .8, .095, 'cwhite', x + w * q, -.3, seg=20, ch=.008), cz(z + .03 + h * .8, z + .07 + h * .8, .03, 'cblue', x + w * q, -.3, seg=14), cz(z + .03 + h * .25, z + .03 + h * .6, .0965, 'cblue' if q < .5 else 'cgreen', x + w * q, -.3, seg=20, ch=0)) for q in (.26, .76)]
            else: crate(x, x + w, -.49, -.06, z + .03, h * .62, m); [soft((x + w * (i + .5) / 3, -.28, z + .03 + h * .6), (w / 3.3, .3, .1), ('sheet', 'towel', 'towelw')[(i + k) % 3], .03, .01, n=5) for i in range(3)]
            x += w + .04; k += 1
@F('cold_rack', 36000)
def cold_rack():
    rack(1.9, (.15, .7, 1.25)); k = 0
    for z in (.15, .7, 1.25):
        for i in range(4):
            m = ('cblue', 'cwhite', 'cgreen', 'cred')[(i + k) % 4]; x = -.94 + .48 * i; f = ('leafg', 'food', 'sheet')[(i + k) % 3]; crate(x, x + .42, -.5, -.05, z + .03, .17, m)
            if f == 'food': [soft((x + .08 + .13 * j, -.27, z + .17), (.115, .34, .09), 'food' if j % 2 else 'cred', .03, .012, n=5) for j in range(3)]
            else: [ball((x + .07 + .092 * a, -.44 + .1 * b, z + .185 + .012 * ((a + b) % 2)), .05, f if f == 'leafg' else ('cwhite' if (a + b) % 3 else 'cyellow'), 8, .9) for a in range(4) for b in range(4)]
        k += 1
@F('hospital_bed', 16000)
def hospital_bed():
    """A bed on wheels that locks, its back raised a little, with rails, an arm lamp and a stand for a drip."""
    for s in (-1, 1): bx(s * .44 - .02, s * .44 + .02, -2.1, -.05, .46, .51, 'cwhite', .005)
    for y in (-2.08, -.07): bx(-.46, .46, y - .02, y + .02, .46, .51, 'cwhite', .005)
    for y, h in ((-2.11, .86), (-.035, 1.08)): pipe([(-.44, y, .3), (-.44, y, h), (.44, y, h), (.44, y, .3)], .016, 'stainless', .08, 12); bx(-.4, .4, y - .01, y + .01, .6, h - .07, 'front', .006)
    cyl((-.4, -1.9, .3), (-.4, -1.2, .46), .014, 'cwhite', seg=10); cyl((.4, -1.9, .3), (.4, -1.2, .46), .014, 'cwhite', seg=10); bx(-.42, .42, -1.95, -.2, .27, .31, 'cwhite', .005)
    for x in (-.4, .4):
        for y in (-1.9, -.25): cz(.1, .28, .014, 'stainless', x, y, seg=12); cx(x - .014, x + .014, .055, 'cblack', y=y, z=.055, seg=24); cx(x - .016, x + .016, .03, 'gplastic', y=y, z=.055, seg=18); bx(x - .018, x + .018, y - .09, y - .02, .1, .115, 'cred', .003)
    soft((0, -1.4, .575), (.9, 1.34, .13), 'sheet', .035, .006, 'towelw')
    with at(0, -.745, .575, rx=-20): soft((0, .335, .0), (.9, .7, .13), 'sheet', .035, .006, 'towelw'); pillow(0, .47, .06, .6, .36, .14, 'sheet')
    cover(.9, -.95, -2.07, .64, 'mint', .14); cover(.9, -.86, -1.1, .643, 'sheet', .1, .012, .014, False)
    for s in (-1, 1): pipe([(s * .485, -1.65, .5), (s * .485, -1.65, .86), (s * .485, -.95, .86), (s * .485, -.95, .5)], .012, 'stainless', .06, 10); [cz(.5, .86, .006, 'stainless', s * .485, y, seg=8) for y in (-1.48, -1.3, -1.12)]; cyl((s * .485, -1.65, .68), (s * .485, -.95, .68), .006, 'stainless', seg=8)
    cz(.06, 1.98, .011, 'stainless', .75, -.2, seg=12); [(cyl((.75, -.2, .1), (.75 + .2 * math.cos(a), -.2 + .2 * math.sin(a) * .9, .06), .01, 'stainless', seg=8), ball((.75 + .2 * math.cos(a), -.2 + .2 * math.sin(a) * .9, .03), .028, 'cblack', 10)) for a in [math.tau * i / 5 + .3 for i in range(5)]]; pipe([(.63, -.2, 2.03), (.63, -.2, 1.985), (.87, -.2, 1.985), (.87, -.2, 2.03)], .005, 'stainless', .02, 8); soft((.66, -.2, 1.86), (.13, .05, .2), 'mint', .022, .01, n=5); pipe([(.66, -.2, 1.76), (.67, -.22, 1.3), (.6, -.3, .95), (.5, -.5, .72)], .0025, 'gplastic', .1, 5); box((.75, -.235, 1.35), (.12, .07, .17), 'cwhite', .01); bx(.71, .79, -.272, -.27, 1.37, 1.41, 'lens_g', 0)
@F('medical_cabinet', 16000)
def medical_cabinet():
    bx(-.9, .9, -.482, 0, .08, .895, 'cwhite', .003); bx(-.88, .88, -.44, 0, 0, .08, 'dark', 0); bx(-.92, .92, -.52, 0, .895, .93, 'mint', .006); bx(-.92, .92, -.012, 0, .93, 1.02, 'mint', .003)
    for i in range(3): x = -.9 + .6 * i; [front(x, x + .6, a, b, -.482, 'cwhite', 'm') for a, b in ((.7, .89),)]; front(x, x + .6, .085, .695, -.482, 'cwhite', 'r' if i % 2 else 'l')
    [bx(-.9 + .6 * i + .2, -.9 + .6 * i + .4, -.5015, -.499, .845, .87, 'page', 0) for i in range(3)]
    bx(-.9, .9, -.014, 0, 1.4, 2.1, 'cwhite', 0); [bx(x - .009, x + .009, -.3, 0, 1.4, 2.1, 'cwhite', .002) for x in (-.891, -.3, .3, .891)]; [bx(-.9, .9, -.3, 0, z, z + .018, 'cwhite', .002) for z in (1.4, 1.74, 2.082)]
    for x0, x1, h in ((-.9, -.3, 'r'), (.3, .9, 'l')): front(x0, x1, 1.402, 2.098, -.3, 'cwhite', h); bx(x0 + .09, x1 - .09, -.3192, -.3175, 1.5, 2.0, 'mint', 0)
    front(-.3, .3, 1.402, 2.098, -.3, 'cwhite', 'r'); bx(-.13, .13, -.322, -.318, 1.7, 1.78, 'cred', 0); bx(-.04, .04, -.322, -.318, 1.61, 1.87, 'cred', 0)
    box((.5, -.25, 1.03), (.36, .24, .2), 'cgreen', .015); bx(.315, .685, -.372, -.128, 1.05, 1.056, 'cblack', 0); pipe([(.43, -.25, 1.13), (.43, -.25, 1.165), (.57, -.25, 1.165), (.57, -.25, 1.13)], .008, 'cblack', .015, 8); bx(.44, .56, -.3725, -.37, .985, 1.015, 'cwhite', 0); bx(.485, .515, -.3725, -.37, .94, 1.04, 'cwhite', 0)
    prism(rrect(.5, .28, .03, -.35, -.26), .93, .955, 'stainless', 'z', [rrect(.48, .26, .025, -.35, -.26)], ch=.001); bx(-.59, -.11, -.39, -.13, .931, .934, 'stainless', 0); [cyl((-.52 + .07 * i, -.34, .94), (-.5 + .07 * i, -.19, .94), .004, 'stainless', seg=6) for i in range(5)]; [(cz(.93, 1.07, .035, m, x, -.12, seg=18), cz(1.07, 1.1, .022, 'cwhite', x, -.12, seg=14)) for x, m in ((.05, 'walnut'), (.14, 'cwhite'), (.23, 'walnut'))]; box((-.75, -.12, 1.0), (.22, .12, .13), 'cwhite', .008); bx(-.8, -.7, -.15, -.09, 1.064, 1.09, 'page', .004); plug(-.1, -.012, 1.2)
@F('lockers', 14000)
def lockers():
    """Four steel lockers with slots for air, a lock and a number."""
    bx(-.9, .9, -.46, 0, 0, .1, 'dark', .002); bx(-.9, .9, -.488, 0, .1, 1.95, 'lblue', .004); bx(-.905, .905, -.495, 0, 1.935, 1.95, 'lblue', .003)
    for i in range(4):
        x0, x1 = -.895 + .4475 * i, -.895 + .4475 * (i + 1); bx(x0 + .004, x1 - .004, -.506, -.488, .115, 1.93, 'lblue', .004); c = (x0 + x1) / 2
        for z in (.24, 1.62): [(bx(c - .1, c + .1, -.5068, -.504, z + .035 * k, z + .007 + .035 * k, 'dark', 0), prism([(-.506, z + .007 + .035 * k), (-.513, z + .009 + .035 * k), (-.506, z + .018 + .035 * k)], c - .1, c + .1, 'lblue', 'x', ch=0)) for k in range(5)]
        prism(rrect(.055, .15, .012, x1 - .055, 1.05), -.508, -.505, 'stainless', 'y', ch=.001); box((x1 - .055, -.515, 1.075), (.022, .018, .06), 'cblack', .005); cy(-.514, -.507, .01, 'stainless', x=x1 - .055, z=1.005, seg=14); bx(c - .045, c + .045, -.5085, -.5055, 1.84, 1.88, 'page', .001); bx(c - .012, c + .002 + .006 * i, -.5092, -.5084, 1.85, 1.87, 'cblack', 0); [hinge(x0 + .004, -.5, z) for z in (.3, 1.02, 1.74)]
    i = 1; x = -.895 + .4475 * 2 - .055; pipe([(x - .012, -.52, 1.0), (x - .012, -.52, 1.02), (x + .012, -.52, 1.02), (x + .012, -.52, 1.0)], .003, 'stainless', .008, 6); box((x, -.52, .98), (.042, .016, .038), 'brass', .005)
@F('bench')
def bench():
    [bx(-.8, .8, -.375 + .125 * i, -.265 + .125 * i, .425, .455, 'oak', .007) for i in range(3)]; [cz(.4545, .4556, .006, 'stainless', s * .62, -.32 + .125 * i + .0, seg=8, ch=0) for s in (-1, 1) for i in range(3)]
    for s in (-1, 1): pipe([(s * .62, -.35, .0), (s * .62, -.35, .41), (s * .62, -.03, .41), (s * .62, -.03, .0)], .017, 'stainless', .05, 12); [cz(0, .01, .035, 'stainless', s * .62, y, seg=18) for y in (-.35, -.03)]
    cx(-.62, .62, .012, 'stainless', y=-.19, z=.15, seg=10); [cyl((s * .62, -.35, .15), (s * .62, -.03, .15), .012, 'stainless', seg=10) for s in (-1, 1)]
@F('treadmill')
def treadmill():
    for s in (-1, 1): bx(s * .34 - .06, s * .34 + .06, -1.9, -.3, .07, .17, 'gplastic', .012); [bx(s * .34 - .045, s * .34 + .045, -1.82, -.45, .1695 + .002, .173, 'cblack', 0)]; [cz(0, .07, .03, 'rubber', s * .34, y, seg=14) for y in (-1.75, -.25)]
    bx(-.28, .28, -1.86, -.36, .125, .158, 'rubber', .002); [cx(-.28, .28, .034, 'rubber', y=y, z=.128, seg=18) for y in (-1.86, -.36)]; bx(-.02, .02, -1.84, -.4, .1578, .1588, 'dark', 0); box((0, -.2, .15), (.78, .36, .2), 'cblack', .05); bx(-.3, .3, -.3, -.12, .249, .2515, 'gplastic', 0)
    for s in (-1, 1): sweep([(s * .37, -.24, .15), (s * .37, -.13, 1.2)], rrect(.07, .04, .012, 0, 0, 2), 'gplastic'); pipe([(s * .37, -.15, 1.05), (s * .37, -.35, 1.04), (s * .37, -.76, .98), (s * .37, -.8, .94)], .021, 'rubber', .05, 12)
    with at(0, -.13, 1.3, rx=-18): box((0, 0, 0), (.82, .07, .28), 'cblack', .025); bx(-.19, .19, -.0385, -.035, -.06, .11, 'screen', 0); [bx(-.16 + .05 * i, -.13 + .05 * i, -.0398, -.0384, -.04, -.01 + .02 * (i * 5 % 6), 'lens_g', 0) for i in range(7)]; [cy(-.042, -.034, .014, c, x=x, z=-.1, seg=14) for x, c in ((-.3, 'cgreen'), (-.24, 'gplastic'), (.24, 'gplastic'), (.3, 'gplastic'))]; cy(-.05, -.034, .024, 'cred', x=0, z=-.1, seg=18); [cz(-.02, .1, .035, 'dark', s * .32, -.02, seg=16) for s in (-1, 1)]
@F('exercise_bike')
def exercise_bike():
    for y in (-.12, -1.02): cx(-.25, .25, .028, 'cblack', y=y, z=.035, seg=16); [cx(*sorted((s * .25, s * .285)), .036, 'rubber', y=y, z=.036, seg=16) for s in (-1, 1)]
    pipe([(0, -1.02, .05), (0, -.75, .12), (0, -.35, .13), (0, -.12, .05)], .03, 'cred', .1, 14); cx(-.026, .026, .25, 'cblack', y=-.3, z=.45, seg=48); torus((0, -.3, .45), 'x', .25, .02, 'stainless', 48, 8); [cx(*sorted((s * .03, s * .06)), .15, 'cred', y=-.33, z=.45, seg=36) for s in (-1, 1)]; cyl((0, -.3, .45), (0, -.3, .13), .03, 'cred', seg=12)
    cx(-.09, .09, .016, 'stainless', y=-.56, z=.33, seg=14); cx(.04, .05, .09, 'dark', y=-.56, z=.33, seg=30)
    for s in (-1, 1): a = .6 if s > 0 else .6 + PI; d = V((0, math.cos(a), math.sin(a))) * .165; o = V((s * .085, -.56, .33)); cyl(o, o + d, .011, 'stainless', seg=10); p = o + d; box((p.x + s * .055, p.y, p.z), (.09, .09, .025), 'rubber', .006); pipe([p + V((s * .02, .03, .01)), p + V((s * .02, .05, .05)), p + V((s * .09, .05, .05)), p + V((s * .09, .03, .01))], .006, 'cblack', .02, 6)
    cyl((0, -.56, .33), (0, -.3, .45), .024, 'cred', seg=12); cyl((0, -.6, .2), (0, -.86, .66), .032, 'cred', seg=16); cyl((0, -.86, .66), (0, -.92, .86), .02, 'stainless', seg=14); cy(-.86, -.8, .02, 'cblack', x=0, z=.62, seg=14)
    soft((0, -.95, .9), (.23, .16, .075), 'cblack', .035, .01); soft((0, -.82, .9), (.1, .2, .06), 'cblack', .028, .006, n=5); cyl((0, -.35, .2), (0, -.22, 1.06), .03, 'cred', seg=16); pipe([(-.23, -.5, 1.17), (-.23, -.3, 1.12), (-.2, -.2, 1.08), (.2, -.2, 1.08), (.23, -.3, 1.12), (.23, -.5, 1.17)], .0155, 'rubber', .05, 12)
    with at(0, -.2, 1.22, rx=-20): box((0, 0, 0), (.21, .035, .15), 'cblack', .012); bx(-.085, .085, -.0195, -.0175, -.035, .06, 'screen', 0); [bx(-.07 + .05 * i, -.035 + .05 * i, -.0205, -.0194, .0, .03, 'lens_g', 0) for i in range(3)]; [cy(-.022, -.017, .008, 'gplastic', x=-.05 + .05 * i, z=-.055, seg=10) for i in range(3)]
def dumb(x, y, z, r):
    cx(x - .07, x + .07, .0135, 'stainless', y=y, z=z, seg=12)
    for s in (-1, 1): cx(*sorted((x + s * .05, x + s * .1)), r, 'rubber', y=y, z=z, seg=6, ch=.006); cx(*sorted((x + s * .0995, x + s * .101)), r * .55, 'gplastic', y=y, z=z, seg=16, ch=0)
@F('weights', 18000)
def weights():
    for s in (-1, 1): bx(s * .65 - .03, s * .65 + .03, -.5, -.02, 0, .05, 'cblack', .006); bx(s * .65 - .025, s * .65 + .025, -.1, -.04, .05, 1.3, 'cblack', .005); [cy(-.1015, -.099, .008, 'gplastic', x=s * .65, z=.4 + .08 * i, seg=8, ch=0) for i in range(9)]; pipe([(s * .65, -.07, 1.16), (s * .65, -.2, 1.165), (s * .65, -.215, 1.23)], .013, 'stainless', .03, 10); [cz(0, .012, .028, 'rubber', s * .65, y, seg=12) for y in (-.46, -.06)]
    cx(-1.0, 1.0, .0135, 'stainless', y=-.16, z=1.2, seg=16)
    for s in (-1, 1):
        for a, b, r, m in ((.74, .785, .2, 'cred'), (.79, .825, .16, 'cblue'), (.83, .855, .12, 'cblack')): lathe([(a, .03), (a, r), (b, r), (b, r * .85), (b - .01, r * .8), (b - .01, r * .4), (b, r * .36), (b, .03)], m, (0, -.16, 1.2), (s, 0, 0), 40, ch=.002)
        cx(*sorted((s * .857, s * .885)), .026, 'stainless', y=-.16, z=1.2, seg=18); cx(*sorted((s * .72, s * .738)), .03, 'stainless', y=-.16, z=1.2, seg=18); cx(*sorted((s * .885, s * 1.0)), .024, 'stainless', y=-.16, z=1.2, seg=18)
    for z in (.35, .7): bx(-.65, .65, -.4, -.35, z, z + .035, 'cblack', .004); bx(-.65, .65, -.13, -.08, z + .03, z + .065, 'cblack', .004); [dumb(-.55 + .27 * i, -.24, z + .1, .042 + .006 * i) for i in range(5)]
    soft((0, -1.15, .47), (.29, 1.18, .085), 'seatr', .03, .012, 'cblack'); bx(-.1, .1, -1.68, -.62, .41, .43, 'cblack', .003)
    for y in (-1.6, -.72): pipe([(-.2, y, .02), (-.2, y, .05), (0, y, .05), (.2, y, .05), (.2, y, .02)], .019, 'cblack', .02, 10); cz(.05, .41, .022, 'cblack', 0, y, seg=14)
    cyl((0, -1.6, .15), (0, -.72, .15), .018, 'cblack', seg=12)
@F('table_tennis')
def table_tennis():
    for s in (-1, 1): bx(*sorted((s * .003, s * 1.37)), -.76, .76, .738, .76, 'mat', .003); bx(*sorted((s * .03, s * 1.34)), -.73, .73, .7, .738, 'cblack', .003); [cz(.02, .7, .019, 'stainless', s * 1.0, y, seg=14) or cx(s * 1.0 - .012, s * 1.0 + .012, .035, 'rubber', y=y, z=.035, seg=20) for y in (-.6, .6)]; cyl((s * 1.0, -.6, .2), (s * 1.0, .6, .2), .013, 'stainless', seg=10); cyl((s * 1.0, -.6, .25), (s * .45, -.6, .7), .01, 'stainless', seg=10); cyl((s * 1.0, .6, .25), (s * .45, .6, .7), .01, 'stainless', seg=10)
    bx(-1.37, 1.37, -.003, .003, .7601, .761, 'cwhite', 0); [bx(-1.37, 1.37, s * .75 - .01, s * .75 + .01, .7601, .761, 'cwhite', 0) for s in (-1, 1)]; [bx(s * 1.36 - .01, s * 1.36 + .01, -.76, .76, .7601, .761, 'cwhite', 0) for s in (-1, 1)]
    for s in (-1, 1): cz(.72, .915, .009, 'cblack', 0, s * .9, seg=12); box((0, s * .82, .735), (.05, .17, .03), 'cblack', .006)
    bx(-.004, .004, -.9, .9, .9, .915, 'cwhite', 0); [cyl((0, -.9, z), (0, .9, z), .0018, 'cblack', seg=4, ch=0) for z in [.765 + .019 * i for i in range(7)]]; [cz(.762, .9, .0015, 'cblack', 0, -.9 + .03 * i, seg=4, ch=0) for i in range(61)]
    for x, y, a, m in ((.9, .3, 20, 'cred'), (-.8, -.35, 200, 'cblack')):
        with at(x, y, .768, rz=a): prism([(.078 * math.cos(t), .082 * math.sin(t)) for t in [math.tau * i / 28 for i in range(28)]], 0, .012, m, 'z', ch=.002); bx(-.014, .014, -.18, -.07, -.002, .02, 'oak', .006)
    ball((.72, .2, .781), .02, 'cwhite', 14)
@F('tv_unit')
def tv_unit():
    bx(-1.1, 1.1, -.402, 0, .07, .49, 'walnut', .003); bx(-1.06, 1.06, -.36, 0, 0, .07, 'cblack', 0); bx(-1.11, 1.11, -.43, 0, .49, .512, 'walnut', .005); [front(-1.1 + .7333 * i, -.3667 + .7333 * i, .075, .485, -.402, 'oak', 't') for i in (0, 2)]; bx(-.36, .36, -.405, -.38, .08, .48, 'cblack', 0); bx(-.35, .35, -.415, -.1, .27, .285, 'walnut', .002); box((-.05, -.25, .125 + .0), (.42, .28, .06), 'cblack', .006); bx(.06, .12, -.3925, -.3895, .12, .13, 'lens_b', 0); box((.0, -.27, .32), (.36, .25, .055), 'dark', .006)
    tv_(0, -.12, .512, 1.5, .88); books(-1.0, -.82, -.3, .512, .24, 4); [box((s * .93, -.2, .62), (.14, .18, .2), 'cblack', .012) for s in (1,)]; [cy(-.2935, -.289, r, 'dark', x=.93, z=z, seg=24) for r, z in ((.05, .59), (.025, .675))]; bx(.62, .67, -.36, -.2, .512, .53, 'cblack', .006)
@F('bookshelf', 24000)
def bookshelf():
    [bx(s * .59 - .012, s * .59 + .012, -.32, 0, 0, 2.0, 'walnut', .003) for s in (-1, 1)]; bx(-.58, .58, -.012, 0, .05, 1.98, 'walnut', 0); bx(-.58, .58, -.3, 0, 0, .05, 'cblack', 0); [bx(-.58, .58, -.315, -.01, z, z + .024, 'walnut', .003) for z in (.05, .45, .85, 1.25, 1.65)]; bx(-.605, .605, -.33, 0, 1.98, 2.002, 'walnut', .004)
    for r, z in enumerate((.074, .474, .874, 1.274, 1.674)):
        cx(-.58, .58, .005, 'brass', y=-.3, z=z + .09, seg=8)
        if r == 0: [(bx(x - .13, x + .13, -.27, -.03, z, z + .24, m, .006), bx(x - .05, x + .05, -.2715, -.269, z + .14, z + .2, 'page', 0), cy(-.2715, -.269, .014, 'cblack', x=x, z=z + .07, seg=12, ch=0)) for x, m in ((-.42, 'cblue'), (-.14, 'cgreen'), (.14, 'cblue'), (.42, 'cred'))]; continue
        a, b = ((-.57, .2), (-.57, .56), (-.3, .56), (-.57, .05))[r - 1]; books(a, b, -.24, z, .29 if r < 4 else .24, r * 3)
        if r == 1: [bx(.25, .5, -.25 + .005 * i, -.06, z + .03 * i, z + .029 + .03 * i, m, .002) for i, m in enumerate(('cred', 'cblue', 'page', 'cgreen'))]
        if r == 3: lathe([(0, 0), (0, .04), (.1, .07), (.17, .03), (.2, .035), (.2, .03), (.17, .024), (.17, 0)], 'cblue', (-.44, -.17, z), 'z', 24, ch=0)
        if r == 4: prism([(.16, z), (.5, z), (.54, z + .05), (.12, z + .05)], -.2, -.13, 'walnut', 'y'); bx(.2, .4, -.19, -.14, z + .05, z + .08, 'cwhite', .002); cz(z + .05, z + .24, .003, 'walnut', .3, -.165, seg=6); prism([(.31, z + .09), (.31, z + .23), (.45, z + .09)], -.167, -.163, 'sheet', 'y', ch=0) # a model ship
@F('fire_desk', 20000)
def fire_desk():
    """Fire control station: panels, stops for fans and fuel, and the fire control plan on the wall."""
    bx(-1.4, 1.4, -.66, 0, .08, .8, 'lgrey', .004); bx(-1.37, 1.37, -.62, 0, 0, .08, 'cblack', 0); bx(-1.42, 1.42, -.72, 0, .8, .84, 'dark', .008); [front(-1.4 + .7 * i, -.7 + .7 * i, .09, .795, -.66, 'lgrey', 'r' if i % 2 else 'l') for i in range(4)]
    prism([(-.3, .84), (0, .84), (0, 1.2), (-.12, 1.2)], -1.4, 1.4, 'lgrey', 'x', ch=.005); k = math.degrees(math.atan2(.18, .36))
    with at(0, -.21, 1.02, rx=-k):
        for i in range(8): x = -1.2 + .24 * i; prism(rrect(.17, .28, .01, x, 0), -.003, .002, 'gplastic', 'y', ch=.001); cy(-.014, -.002, .04, 'cyellow', x=x, z=.02, seg=28); cy(-.045, -.012, .028, 'cred' if i < 5 else 'cblack', x=x, z=.02, seg=24, ch=.005); bx(x - .065, x + .065, -.0045, -.002, .08, .115, 'page', 0); bx(x - .05, x + .045, -.0055, -.004, .093, .101, 'cblack', 0); cy(-.008, -.002, .008, 'lens_g', x=x, z=-.09, seg=12)
        bx(.7, 1.32, -.012, .002, -.14, .15, 'cblack', .006); bx(.73, 1.29, -.0135, -.011, -.11, .12, 'screen', 0); [bx(.76, .9 + .05 * (i * 3 % 5), -.0145, -.013, .08 - .03 * i, .087 - .03 * i, 'lens_g' if i else 'lens_r', 0) for i in range(6)]
    # The plan, and the alarm panel with its lamps
    bx(-1.3, .3, -.03, .06, 1.4, 2.1, 'alu', .006); bx(-1.27, .27, -.032, -.029, 1.43, 2.07, 'page', 0); [bx(-1.2, .2, -.0335, -.0315, z, z + .005, 'cblack', 0) for z in (1.5, 1.6, 1.7, 1.8, 1.9)]; [bx(-1.2 + .14 * i - .002, -1.2 + .14 * i + .002, -.0335, -.0315, 1.5, 1.905, 'cblack', 0) for i in range(11)]; [bx(-1.19 + .14 * i, -1.08 + .14 * i, -.033, -.0315, 1.512 + .1 * (i * 3 % 4), 1.592 + .1 * (i * 3 % 4), ('cred', 'cyellow', 'cgreen', 'mint')[i % 4], 0) for i in range(10)]; bx(-1.2, -.5, -.0335, -.0315, 1.97, 2.02, 'cred', 0)
    bx(.45, 1.35, -.11, .06, 1.4, 2.0, 'cred', .008); bx(.47, 1.33, -.122, -.11, 1.42, 1.98, 'cred', .005); [(cy(-.127, -.121, .01, 'lens_r' if j == 0 else 'lens_a', x=.55 + .09 * i, z=1.9 - .07 * j, seg=12), bx(.535 + .09 * i, .565 + .09 * i, -.1235, -.1215, 1.868 - .07 * j, 1.878 - .07 * j, 'page', 0)) for i in range(6) for j in range(4)]; bx(1.1, 1.28, -.1245, -.1215, 1.78, 1.92, 'screen', 0); [cy(-.13, -.121, .014, 'cblack', x=1.12 + .05 * i, z=1.72, seg=14) for i in range(4)]; key(1.25, -.1215, 1.5); [bx(.55, 1.1, -.1235, -.1215, 1.47 + .03 * i, 1.476 + .03 * i, 'page', 0) for i in range(3)]
@F('ironing')
def ironing():
    prism([(-.7, -.17), (-.67, -.2), (.45, -.2), (.68, -.1), (.75, 0), (.68, .1), (.45, .2), (-.67, .2), (-.7, .17)], .885, .9, 'stainless', 'z'); prism([(-.71, -.17), (-.67, -.21), (.45, -.21), (.69, -.1), (.76, 0), (.69, .1), (.45, .21), (-.67, .21), (-.71, .17)], .9, .925, 'mint', 'z', ch=.01)
    for s, y in ((-1, .03), (1, -.03)): pipe([(s * -.42, -.16, .03), (s * -.42, .16, .03)], .013, 'cwhite', 0, 10); cyl((s * -.42, y, .03), (s * .4, y, .885), .0135, 'cwhite', seg=14); [cyl((s * -.42, q * .16, .03), (s * -.42, q * .18, .03), .02, 'rubber', seg=14) for q in (-1, 1)]
    cy(-.05, .05, .011, 'stainless', x=-.01, z=.457, seg=12)
    with at(-.42, 0, .925): prism([(-.11, -.055), (.03, -.055), (.13, 0), (.03, .055), (-.11, .055)], 0, .012, 'stainless', 'z', ch=.002); prism([(-.105, -.048), (.02, -.048), (.1, 0), (.02, .048), (-.105, .048)], .012, .055, 'cblue', 'z', ch=.01); pipe([(-.09, 0, .05), (-.09, 0, .12), (.03, 0, .12), (.06, 0, .05)], .013, 'cblack', .03, 10); pipe([(-.1, 0, .11), (-.2, .02, .16), (-.24, .1, .02), (-.2, .22, -.3)], .004, 'cblack', .08, 6)
    skin([[(.12 + .28 * i / 10, y, z + .004 * math.sin(i * 1.7 + y * 9)) for i in range(11)] for y, z in ((-.222, .55), (-.224, .8), (-.215, .922), (-.19, .936), (0, .937), (.19, .936), (.215, .922), (.222, .7))], 'towel', .005)
def sink_bench():
    """Stainless work table with a sink and a raised edge."""
    prism(rect(2.4, .7, 0, -.35), .86, .9, 'stainless', 'z', [rrect(.6, .4, .05, .65, -.35)], ch=.004); bx(-1.19, 1.19, -.69, -.67, .84, .86, 'stainless', 0); bx(-1.2, 1.2, -.022, 0, .88, 1.1, 'stainless', .004); cx(-1.2, 1.2, .008, 'stainless', y=-.022, z=1.095, seg=10)
    prism(rrect(.606, .406, .05, .65, -.35), .68, .895, 'stainless', 'z', [rrect(.596, .396, .047, .65, -.35)], ch=0); bx(.36, .94, -.54, -.16, .67, .685, 'stainless', .002); cz(.685, .69, .04, 'dsteel', .65, -.35, seg=20); cz(.5, .67, .022, 'gplastic', .65, -.35, seg=14); pipe([(.65, -.35, .52), (.65, -.35, .46), (.65, -.05, .46)], .02, 'gplastic', .04, 12)
    tubes(-1.14, 1.14, -.64, -.06, .86, .02); bx(-1.16, 1.16, -.66, -.04, .28, .3, 'stainless', .005)
    cz(.9, .96, .024, 'stainless', .65, -.085, seg=18); pipe([(.65, -.085, .95), (.65, -.085, 1.22), (.65, -.32, 1.22), (.65, -.32, 1.1)], .0125, 'stainless', .1, 12); [(pipe([(.65 + s * .024, -.085, .94), (.65 + s * .05, -.09, .945), (.65 + s * .09, -.1, .965)], .007, 'stainless', .01, 8), ball((.65 + s * .092, -.1, .966), .01, 'cred' if s < 0 else 'cblue', 10)) for s in (-1, 1)]
@F('galley_bench', 16000)
def galley_bench():
    """With what the cook needs: vegetables on a board, a bowl, pans below and knives on a magnet."""
    sink_bench()
    bx(-.85, -.35, -.52, -.2, .9, .922, 'oak', .006); bx(-.56, -.38, -.245, -.215, .922, .945, 'cblack', .005); prism([(-.77, -.24), (-.56, -.245), (-.56, -.205), (-.7, -.2)], .926, .9285, 'stainless', 'z', ch=0)
    for i, (x, y, m) in enumerate(((-.72, -.4, 'cred'), (-.63, -.43, 'cred'), (-.5, -.38, 'leafg'))): ball((x, y, .958), .04 + .008 * (i == 2), m, 18); cz(.99, 1.0, .006, 'leafd', x, y, seg=6)
    lathe([(0, 0), (0, .08), (.11, .15), (.11, .145), (.01, .075), (.01, 0)], 'stainless', (.05, -.33, .9), 'z', 32, ch=0); crate(-1.02, -.48, -.58, -.12, .3, .2, 'cblue'); [cz(.3, .3 + h, r, 'stainless', x, -.35, seg=28) or torus((x, -.35, .3 + h), 'z', r, .004, 'stainless', 28, 5) for x, r, h in ((-.18, .16, .2), (.2, .13, .15))]; [cz(.3, .36, .16, 'sanit', .85, -.35, seg=24)]
    bx(-1.0, .2, -.045, -.022, 1.0, 1.03, 'dsteel', .002); [(bx(-.9 + .12 * i - .012, -.9 + .12 * i + .012, -.05, -.045, .935, 1.05, 'stainless', 0), bx(-.9 + .12 * i - .011, -.9 + .12 * i + .011, -.056, -.04, 1.05, 1.15, 'cblack', .004)) for i in range(5)]
@F('laundry_bench', 16000)
def laundry_bench():
    """With folded towels and sheets, soap in bottles and a basket below."""
    sink_bench()
    for x, n, m in ((-.95, 5, 'towel'), (-.55, 4, 'sheet'), (-.15, 3, 'towelw')): [soft((x + .004 * (i % 2), -.36, .922 + .043 * i), (.33, .42, .042), m, .016, .004, n=3) for i in range(n)]
    for i, m in enumerate(('cblue', 'cwhite', 'cgreen')): lathe([(0, 0), (0, .05), (.17, .05), (.2, .022), (.225, .022), (.225, 0)], m, (.18 + .0 * i, -.13 - .13 * i, .9), 'z', 20, ch=.003); lathe([(0, 0), (0, .026), (.035, .024), (.035, 0)], 'cred' if i == 1 else 'cyellow', (.18, -.13 - .13 * i, 1.122), 'z', 16, ch=.002)
    crate(-1.02, -.48, -.58, -.12, .3, .24, 'cwhite'); [soft((x, -.35 + .05 * s, .52), (.24, .34, .12), m, .05, .02, n=5) for x, s, m in ((-.88, 1, 'cblue'), (-.63, -1, 'corange'))]; carton(-.3, .15, -.56, -.14, .3, .28); carton(.5, .95, -.56, -.14, .3, .2, 1)
@F('galley_hood', 9000)
def galley_hood(): # hangs over the range, its lower edge at z = 0
    prism([(0, .004), (-1.13, .004), (-1.13, .18), (-.75, .55), (0, .55)], -1.7, 1.7, 'stainless', 'x', ch=.004)
    for a in ((-1.7, 1.7, -1.16, -1.13), (-1.7, 1.7, -.02, 0), (-1.7, -1.67, -1.16, 0), (1.67, 1.7, -1.16, 0)): bx(*a, -.03, .02, 'stainless', .004)
    for i in range(6): x = -1.62 + .54 * i; bx(x, x + .53, -.5, -.06, -.012, .0, 'dsteel', .002); [bx(x + .03 + .034 * k, x + .045 + .034 * k, -.48, -.08, -.02, -.01, 'stainless', 0) for k in range(14)]; cx(x + .22, x + .31, .006, 'stainless', y=-.45, z=-.03, seg=8)
    for x in (-.8, .8): bx(x - .44, x + .44, -.9, -.72, -.014, .004, 'stainless', .003); bx(x - .41, x + .41, -.88, -.74, -.018, -.013, 'lens_w', 0)
    [cy(-1.1615, -1.158, .006, 'stainless', x=-1.6 + .4 * i, z=-.005, seg=10) for i in range(9)]; cy(-1.17, -1.13, .025, 'cred', x=1.45, z=.08, seg=20); cy(-1.15, -1.13, .018, 'lens_g', x=1.36, z=.08, seg=16)
@F('work_bench')
def work_bench():
    bx(-1.5, 1.5, -.75, 0, .82, .9, 'walnut'); legs(-1.42, 1.42, -.68, -.07, .82, .035, 'dgreen'); bx(.5, 1.45, -.7, -.05, .25, .8, 'dgreen'); [bx(.54, 1.41, -.715, -.7, .3 + .16 * i, .43 + .16 * i, 'grey') for i in range(3)]; bx(-1.5, 1.5, -.03, 0, .88, 1.9, 'lgrey')
    bx(-1.15, -.95, -.72, -.42, .9, .95, 'castblue'); bx(-1.17, -.93, -.85, -.72, .95, 1.06, 'castblue'); bx(-1.17, -.93, -.6, -.45, .95, 1.06, 'castblue'); cy(-1.0, -.85, .015, 'steel', -1.05, .98, seg=8) # vice
    for i in range(12): x = -1.3 + .23 * i; bx(x - .015, x + .015, -.05, -.03, 1.25 + .02 * (i % 4), 1.7, 'steel'); bx(x - .035, x + .035, -.055, -.03, 1.62, 1.72, ('cred', 'steel', 'cblue')[i % 3])
@F('lathe_machine')
def lathe_machine():
    bx(-1.1, 1.1, -.55, -.1, 0, .55, 'castgreen'); bx(-1.0, 1.0, -.6, -.05, .55, .72, 'castdark'); bx(-1.1, -.45, -.62, -.04, .72, 1.25, 'castgreen'); cx(-.45, -.36, .15, 'steel', y=-.33, z=1.02, seg=18); cx(-.36, .5, .035, 'machined', y=-.33, z=1.02, seg=12); bx(.5, .8, -.48, -.18, .72, 1.12, 'castgreen'); cx(.42, .5, .04, 'steel', y=-.33, z=1.02, seg=10); bx(-.05, .25, -.68, -.1, .72, .85, 'castgreen'); bx(.05, .15, -.5, -.4, .85, 1.0, 'steel'); cy(-.72, -.68, .09, 'steel', .1, .72, seg=14); bx(-1.0, 1.0, -.02, .0, .7, 1.4, 'lgrey')
@F('drill_press')
def drill_press(): bx(-.25, .25, -.65, -.05, 0, .1, 'castgreen'); cz(.1, 1.8, .06, 'steel', 0, -.15, seg=12); bx(-.22, .22, -.6, -.12, .85, .9, 'castdark'); bx(-.16, .16, -.6, -.02, 1.4, 1.75, 'castgreen'); cz(1.15, 1.4, .035, 'steel', 0, -.42, seg=10); cz(1.0, 1.15, .012, 'machined', 0, -.42, seg=8); [cyl((.16, -.42, 1.5), (.18 + .02, -.42 + .22 * math.cos(a), 1.5 + .22 * math.sin(a)), .01, 'steel', seg=6) for a in (0, 2.1, 4.2)]; cz(1.75, 1.95, .1, 'blue', 0, -.12, seg=14)
@F('gas_rack')
def gas_rack():
    """Oxygen and acetylene for welding, chained and apart from each other."""
    for x, m, n in ((-.8, 'cblue', 3), (.8, 'cred', 3)):
        for i in range(n): c = x - .3 + .3 * i; lathe([(0, 0), (0, .115), (1.25, .115), (1.4, .05), (1.4, 0)], m, (c, -.2, .05), 'z', 16, ch=0); cz(1.45, 1.6, .045, 'brass' if i else 'dark', c, -.2, seg=8)
        [bx(x - .5, x + .5, -.35, -.33, z, z + .03, 'steel') for z in (.5, 1.1)]; bx(x - .5, x + .5, -.02, 0, 0, 1.3, 'galv'); bx(x - .5, x + .5, -.36, 0, 0, .05, 'galv'); [bx(x + s * .49 - .01, x + s * .49 + .01, -.35, 0, z, z + .03, 'steel') for s in (-1, 1) for z in (.5, 1.1)]
    bx(-.03, .03, -.5, 0, 0, 1.7, 'galv')
@F('paint_rack')
def paint_rack():
    legs(-.97, .97, -.42, -.03, 1.9, .02, 'galv'); k = 0
    for z in (.1, .65, 1.2):
        bx(-1.0, 1.0, -.45, 0, z, z + .03, 'galv'); cx(-1.0, 1.0, .01, 'steel', y=-.45, z=z + .18, seg=6)
        for i in range(6): cz(z + .03, z + .32, .13, 'steel', -.82 + .33 * i, -.23, seg=12); cz(z + .1, z + .26, .133, ('cred', 'cgreen', 'cblue', 'cyellow', 'sheet', 'suit')[(i + k) % 6], -.82 + .33 * i, -.23, seg=12)
        k += 2
@F('garbage_bins')
def garbage_bins():
    """Four wheeled bins in a row, one colour for every kind of garbage."""
    for i, m in enumerate(('cblue', 'cgreen', 'cyellow', 'cred')):
        x = -1.05 + .7 * i; box((x, -.4, .55), (.56, .62, .9), m, .05); box((x, -.42, 1.04), (.62, .7, .08), m, .03); bx(x - .24, x + .24, -.04, -.01, .93, .97, 'dark'); [bx(x + s * .22 - .02, x + s * .22 + .02, -.11, -.01, .93, .97, 'dark') for s in (-1, 1)]; bx(x - .16, x + .16, -.722, -.712, .55, .8, 'sheet')
        [cx(x + s * .25 - .03, x + s * .25 + .03, .1, 'dark', y=-.16, z=.1, seg=14) for s in (-1, 1)]
@F('garbage_press')
def garbage_press():
    """A press that makes plastic and cans small, with a finished bale beside it."""
    bx(-.55, .55, -.8, 0, .08, 1.15, 'cgreen'); bx(-.5, .5, -.82, -.8, .2, 1.05, 'sheet'); bx(-.5, -.44, -.7, -.1, 1.15, 2.1, 'galv'); bx(.44, .5, -.7, -.1, 1.15, 2.1, 'galv'); bx(-.55, .55, -.72, -.08, 2.0, 2.16, 'cgreen')
    cz(1.35, 2.35, .09, 'steel', 0, -.4, seg=14); bx(-.4, .4, -.7, -.1, 1.28, 1.38, 'dark'); box((.42, -.86, 1.0), (.16, .08, .24), 'cyellow', .01); legs(-.48, .48, -.72, -.08, .08, .04, 'dark')
    box((1.05, -.4, .3), (.7, .6, .55), 'cblue', .04); [bx(1.05 + d - .02, 1.05 + d + .02, -.72, -.08, .0, .585, 'dark') for d in (-.2, .2)]
@F('stairs', 20000)
def stairs():
    """Two flights up one deck of 4 m, turning on a landing. It climbs away from the front and comes back. 2.7 m wide, 5 m deep."""
    n, rise = 10, .2
    def step(x0, x1, y0, y1, z, s): # a folded tread with a rubber cover and a light nosing; s: the way up
        e, q = (y0, 1) if s > 0 else (y1, -1); bx(x0, x1, y0, y1, z - .035, z - .003, 'lblue', .003); bx(x0 + .02, x1 - .02, y0 + .004, y1 - .004, z - .004, z, 'dark', 0); bx(x0 + .02, x1 - .02, *sorted((e - q * .004, e + q * .04)), z - .03, z + .003, 'cyellow', .002); [bx(x0 + .03, x1 - .03, *sorted((e + q * (.008 + .01 * k), e + q * (.012 + .01 * k))), z + .0025, z + .004, 'cblack', 0) for k in range(3)]
    for i in range(n): step(-1.3, -.1, -4.9 + .28 * i, -4.6 + .28 * i, .2 * (i + 1), 1); i and bx(-1.3, -.1, -4.62 + .28 * (i - 1) + .0, -4.61 + .28 * (i - 1), .2 * i, .2 * (i + 1) - .034, 'lblue', 0)
    bx(-1.35, 1.35, -2.1, -.75, 1.94, 1.997, 'lblue', .004); bx(-1.3, 1.3, -2.06, -.79, 1.99, 2.0, 'dark', 0)
    for i in range(n): step(.1, 1.3, -2.4 - .28 * i, -2.1 - .28 * i, 2.0 + .2 * (i + 1), -1); i and bx(.1, 1.3, -2.38 - .28 * (i - 1) - .01, -2.38 - .28 * (i - 1), 2.0 + .2 * i, 2.0 + .2 * (i + 1) - .034, 'lblue', 0)
    for x, s in ((-1.32, 1), (-.08, 1), (.08, -1), (1.32, -1)):
        z0, z1 = (0, 2.0) if s > 0 else (4.0, 2.0); y0, y1 = (-4.9, -2.1); a, b = V((x, y0, z0)), V((x, y1, z1)); sweep([a + V((0, 0, .02)), b + V((0, 0, .02))], rect(.22, .03), 'steel', up=(0, 0, 1)); up = V((0, 0, .95)); d = (b - a).normalized()
        cyl(a + up - d * .05, b + up + d * .02, .022, 'yellow', seg=16); [ball(tuple(p), .0225, 'yellow', 14) for p in (a + up - d * .05, b + up + d * .02)]; cyl(a + up * .5, b + up * .5, .012, 'yellow', seg=12)
        for k in range(5): p = a.lerp(b, k / 4); cyl(p, p + up, .0145, 'yellow', seg=12); cz(p.z - .0, p.z + .16, .019, 'steel', p.x, p.y, seg=12); cyl(p + up * .5 - d * .02, p + up * .5 + d * .02, .0165, 'yellow', seg=12)
    [(bx(x - .04, x + .04, -.85, -.78, 0, 1.94, 'steel', .005), bx(x - .08, x + .08, -.89, -.74, 0, .012, 'steel', .002), [bolt((x + i * .06, -.815 + j * .055, .012), 'z', .006) for i in (-1, 1) for j in (-1, 1)]) for x in (-1.25, 1.25)]
@F('plant')
def plant(): plant_(0, -.3, 1.2)
@F('notice_board')
def notice_board():
    bx(-.57, .57, -.02, 0, 1.23, 1.97, 'felt', 0)
    for a in ((-.6, .6, 1.2, 1.235), (-.6, .6, 1.965, 2.0), (-.6, -.565, 1.235, 1.965), (.565, .6, 1.235, 1.965)): bx(a[0], a[1], -.032, 0, a[2], a[3], 'oak', .004)
    for i, (x, z, w, h, m) in enumerate(((-.42, 1.62, .21, .297, 'page'), (-.15, 1.66, .21, .25, 'page'), (.1, 1.55, .21, .297, 'cyellow'), (.38, 1.68, .297, .21, 'page'), (-.35, 1.37, .15, .1, 'mint'), (.4, 1.42, .21, .22, 'page'), (-.1, 1.38, .12, .12, 'cred'))):
        with at(x, -.0205, z, ry=(i * 7 % 5 - 2) * .8):
            bx(-w / 2, w / 2, -.0015, 0, -h / 2, h / 2, m, 0); bx(-w * .4, w * .2, -.0024, -.0014, h * .34, h * .4, 'cblue' if i % 2 else 'cred', 0); [bx(-w * .4, w * (.4 - .1 * (k % 3)), -.0022, -.0014, h * .24 - .022 * k, h * .24 - .016 * k, 'dark', 0) for k in range(int(h * .6 / .022))]; ball((0, -.006, h * .45), .006, ('cred', 'cblue', 'cyellow')[i % 3], 8)
@F('games_table', 24000)
def games_table():
    cz(.715, .75, .6, 'walnut', seg=56, ch=.006); cz(.7495, .752, .53, 'felt', seg=56, ch=0); torus((0, 0, .751), 'z', .535, .006, 'oakd', 56, 6); cz(.02, .715, .04, 'cblack', seg=22); lathe([(0, 0), (0, .3), (.014, .3), (.035, .06), (.035, 0)], 'cblack', (0, 0, 0), 'z', 40, ch=0); cz(.69, .715, .2, 'cblack', seg=28)
    for a in (0, 90, 180, 270):
        with at(rz=a):
            with at(0, .85): chair_('seatr')
            for k in range(5): # a hand of cards
                with at(-.08 + .035 * k, .4 + .004 * abs(k - 2), .7522 + .0006 * k, rz=14 - 7 * k): bx(-.029, .029, -.044, .044, 0, .0005, 'cblue' if a else 'page', 0)
    bx(-.06, -.002, -.045, .045, .752, .764, 'cblue', .001); bx(.02, .078, -.045, .045, .752, .7528, 'page', 0); bx(.04, .058, -.01, .01, .7527, .7532, 'cred', 0); [cz(.752, .752 + .004 * n, .02, m, .22 + .05 * i, -.12 + .04 * (i % 2), seg=18) for i, (n, m) in enumerate(((6, 'cred'), (4, 'cblue'), (7, 'cyellow')))]; mug(-.3, .22, .752)
