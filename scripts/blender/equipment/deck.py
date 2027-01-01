"""Deck gear for the ship: anchor, windlass, mooring winch, bitts, fairleads, rope coil and lifeboat with its davit.

These are only drawn on the vessel (public/models/ship), not in the equipment viewer. x = forward, -y = outboard to
starboard, z = up. twin-island/fittings.ts places them, mirrored for the port side.
"""
from kit import *
import kit
kit.MATS.update({
    'rope': ('d8cba2', 0, .9, 'fabric'), 'ropedark': ('b7a97e', 0, .9, 'fabric'), 'boat': ('e2601a', 0, .42, 'paint'), 'boatdark': ('b84a12', 0, .5, 'paint'),
    'pane': ('10181d', 0, .6, 'plain'), 'tapew': ('f3f5f4', 0, .35, 'plain'), 'anchor': ('7d878c', .35, .55, 'cast'), 'bitt': ('262c30', .2, .5, 'paint'),
})
FITTINGS = {}
def fitting(name, **tune):
    def deco(fn): FITTINGS[name] = (fn, dict(centre=True, **tune)); return fn
    return deco

def loft(loops, mat):
    """Skin through closed loops of equal length, with flat ends."""
    k = len(loops[0]); n = len(loops); f = [[i * k + a, i * k + (a + 1) % k, (i + 1) * k + (a + 1) % k, (i + 1) * k + a] for i in range(n - 1) for a in range(k)]
    add([p for l in loops for p in l], f + [list(range(k)), [(n - 1) * k + a for a in range(k)]], mat)

def chain(path, bar=.055, length=.6, width=.36, mat='castdark'):
    """Stud-link chain along a path: every other link is turned a quarter."""
    P = [V(p) for p in path]; cum = [0]
    for a, b in zip(P, P[1:]): cum.append(cum[-1] + (b - a).length)
    def at_len(s):
        for i in range(len(P) - 1):
            if s <= cum[i + 1] or i == len(P) - 2: return P[i].lerp(P[i + 1], (s - cum[i]) / (cum[i + 1] - cum[i]))
    pitch = length - bar * 2.6; L = length / 2 - width / 2; r = width / 2 - bar
    for i in range(int(cum[-1] / pitch)):
        a, b = at_len(i * pitch), at_len((i + 1) * pitch); c = (a + b) / 2; t = (b - a).normalized(); side = V((0, 1, 0)); up = t.cross(side).normalized(); u = side if i % 2 else up
        pts = [c + t * (s * L + s * r * math.sin(math.radians(q))) + u * r * math.cos(math.radians(q)) * w for s, w, qs in ((1, 1, (0, 45, 90)), (1, -1, (45, 0)), (-1, -1, (0, 45, 90)), (-1, 1, (45, 0))) for q in qs]
        sweep(pts, circ(bar, 6), mat, True, up=t.cross(u)); cyl(c - u * r, c + u * r, bar * .7, mat, seg=6, ch=0)

H = 1.35  # height of the drum shafts above the deck
def rope_drum(y, store=1.35, tension=.6, r=.64):
    """Split drum: rope is stored on the wide part and pulls from a single layer on the narrow part."""
    end = y + store + tension; cy(y, end, .34, 'green', z=H)
    for yy, R in ((y, 1.0), (y + store, .94), (end, 1.0)): cy(yy - .03, yy + .03, R, 'green', z=H, seg=44)
    for a, w, R, n in ((y + .03, store - .06, r, 12), (y + store + .03, tension - .06, .46, 5)):
        prof = [(0, .3)]
        for i in range(n): prof += [(w * (i + .08) / n, R - .05), (w * (i + .5) / n, R + .03), (w * (i + .92) / n, R - .05)]
        lathe(prof + [(w, .3)], 'rope', (0, a, H), 'y', 40, ch=0)
def bearing(y):
    prism([(-.55, .12), (.55, .12), (.24, H + .1), (.14, H + .26), (-.14, H + .26), (-.24, H + .1)], y - .09, y + .09, 'green'); bx(-.75, .75, y - .16, y + .16, .02, .14, 'green')
def brake(y, s):
    """Band brake on the drum's outer rim, with its spindle and handwheel."""
    torus((0, y, H), 'y', 1.03, .045, 'dsteel', 40, 6, 20, 330); cyl((.9, y, .84), (1.25, y, 1.0), .035, 'steel'); handwheel((1.3, y, 1.12), (.45, 0, .9), .26, 'red')
def warping(y, s): lathe([(0, 0), (0, .3), (.1, .24), (.42, .24), (.52, .36), (.58, .36), (.58, 0)], 'dsteel', (0, y, H), (0, s, 0), 28, ch=0)
def drive(y0, y1):
    m = (y0 + y1) / 2; bx(-.72, .72, y0, y1, .1, H + .62, 'green'); bx(-.6, .6, y0 + .1, y1 - .1, H + .62, H + .72, 'dgreen')
    cx(-1.95, -.72, .36, 'dgreen', y=m, z=.95, seg=30); cx(-2.14, -1.93, .38, 'dark', y=m, z=.95, seg=30)
    for i in range(18):
        with at(0, m, .95, rx=20 * i): bx(-1.85, -.95, -.012, .012, .34, .41, 'dgreen')
    for x in (-1.7, -1.05): bx(x - .1, x + .1, m - .34, m + .34, .05, .65, 'dgreen')
def bed(y0, y1):
    for x in (-.62, .62): bx(x - .12, x + .12, y0, y1, 0, .12, 'dgreen')
def stand(x, y):
    bx(x - .1, x + .1, y - .1, y + .1, 0, .95, 'lgrey'); bx(x - .2, x + .2, y - .26, y + .26, .95, 1.2, 'lgrey'); cyl((x, y - .1, 1.2), (x + .1, y - .1, 1.5), .02, 'steel'); ball((x + .1, y - .1, 1.52), .05, 'red', 10)

# The gear of the mooring decks is seen from an arm's length on the walk: round parts are round
@fitting('mooring_winch', tris=26000, detail=.85)
def mooring_winch():
    with part('Winch'):
        bed(-3.0, 3.0); cy(-3.1, 3.1, .13, 'steel', z=H); rope_drum(-2.72); rope_drum(.77); drive(-.55, .55)
        for y in (-2.92, -.66, .66, 2.92): bearing(y)
        brake(-2.72, -1); brake(2.72, 1); warping(-3.0, -1); warping(3.0, 1); stand(1.75, 0)

@fitting('windlass', tris=40000, detail=.85)
def windlass():
    with part('Windlass'):
        bed(-3.6, 4.5); cy(-3.7, 4.6, .15, 'steel', z=H); rope_drum(-3.3); rope_drum(2.35); drive(1.0, 2.05)
        for y in (-3.5, -1.12, .72, 2.18, 4.5): bearing(y)
        brake(-3.3, -1); brake(4.3, 1); warping(-3.6, -1); warping(4.6, 1); stand(1.9, 2.6)
        # Cable lifter: two rims with pockets that grip the chain links
        for y in (-.42, .42): cy(y - .07, y + .07, 1.02, 'castgreen', z=H, seg=44)
        cy(-.4, .4, .62, 'castdark', z=H, seg=20)
        for i in range(7):
            with at(0, 0, H, ry=360 / 7 * i): bx(-.14, .14, -.4, .4, .55, .84, 'castdark')
        torus((0, .52, H), 'y', 1.05, .05, 'dsteel', 40, 6, 20, 330); handwheel((1.45, .56, 1.2), (.45, 0, .9), .32, 'red'); cyl((.9, .53, .84), (1.45, .56, 1.2), .04, 'steel')
        # Down to the chain locker aft; forward through the stopper to the hawse pipe
        R = .92; arc = [(R * math.cos(math.radians(a)), 0, H + R * math.sin(math.radians(a))) for a in range(180, 60, -10)]
        chain([(-R, 0, .05)] + arc + [(3.9, 0, .74), (5.6, 0, .62), (6.25, 0, .3), (6.4, 0, -.4)])
        cyl((-R, 0, 0), (-R, 0, .5), .42, 'dgreen', ri=.33, seg=24)
        for s in (-1, 1): bx(3.35, 4.5, s * .42 - .08, s * .42 + .08, 0, 1.15, 'green')
        bx(3.2, 4.65, -.62, .62, 0, .1, 'dgreen'); bx(3.35, 4.5, -.4, .4, .1, .5, 'dgreen'); cy(-.6, .6, .06, 'steel', x=3.6, z=1.05)
        with at(3.6, 0, 1.05, ry=22): bx(0, .95, -.3, .3, -.05, .07, 'orange')
        cy(-.4, .4, .2, 'steel', x=4.75, z=.38)
        lathe([(0, .5), (0, .86), (.18, .82), (.3, .68), (.3, .5)], 'dgreen', (6.35, 0, 0), 'z', 32, ch=0); lathe([(0, 0), (0, .52), (.02, .52), (.02, 0)], 'black', (6.35, 0, .02), 'z', 24, ch=0)

@fitting('bitts', tris=5000, detail=1)
def bitts():
    with part('Bitts'):
        bx(-1.35, 1.35, -.5, .5, 0, .1, 'bitt')
        for s in (-1, 1):
            cz(.1, 1.12, .3, 'bitt', x=s * .75, seg=30); lathe([(0, 0), (0, .3), (.05, .37), (.12, .37), (.17, .3), (.17, 0)], 'tapew', (s * .75, 0, 1.1), 'z', 30, ch=0); cy(-.42, .42, .05, 'bitt', x=s * .75, z=.62)

@fitting('chock', tris=4000, detail=1)
def chock():
    """Closed fairlead: rounded all round so the rope never meets an edge. The rope leaves along -y."""
    with part('Fairlead'):
        o = [(.5 * math.copysign(abs(math.cos(t)) ** .75, math.cos(t)), .36 * math.copysign(abs(math.sin(t)) ** .75, math.sin(t))) for t in [2 * PI * i / 56 for i in range(56)]]
        sec = [(.17 * math.cos(2 * PI * i / 20), .36 * math.sin(2 * PI * i / 20)) for i in range(20)]
        vs = [((x + math.copysign(abs(x / .5), x) * u), v, .66 + z + (z / .36) * u) for x, z in o for u, v in sec]; n = 56; k = 20
        add(vs, [[i * k + a, i * k + (a + 1) % k, ((i + 1) % n) * k + (a + 1) % k, ((i + 1) % n) * k + a] for i in range(n) for a in range(k)], 'grey')

@fitting('roller', tris=5000, detail=1)
def roller():
    """Pedestal roller that turns the rope between winch and fairlead."""
    with part('Pedestal roller'):
        lathe([(0, 0), (0, .55), (.08, .55), (.1, .36), (.62, .27), (.62, 0)], 'green', (0, 0, 0), 'z', 52, ch=0)
        lathe([(0, 0), (0, .42), (.06, .42), (.14, .27), (.36, .27), (.44, .42), (.5, .42), (.5, 0)], 'steel', (0, 0, .64), 'z', 52, ch=0); cz(1.14, 1.24, .13, 'green')

@fitting('rope_coil', tris=9000, detail=.9)
def rope_coil():
    with part('Spare mooring line'):
        for j in range(4):
            for i in range(4 - (j > 2)): torus((.012 * ((i + j) % 2), 0, .06 + j * .1), 'z', .46 + i * .115 + (j % 2) * .04, .058, 'rope' if (i + j) % 3 else 'ropedark', 40, 6)

@fitting('anchor', tris=5200, detail=1)
def anchor():
    """Stockless anchor housed against the bow. Origin: mouth of the hawse pipe, on the plating. z up along the plating, -y outwards."""
    with part('Anchor'):
        rect3 = lambda y, z, w, d: [(-w / 2, y - d / 2, z), (w / 2, y - d / 2, z), (w / 2, y + d / 2, z), (-w / 2, y + d / 2, z)]
        loft([rect3(.55, .7, .34, .3), rect3(-.18, -.3, .4, .34), rect3(-.5, -1.4, .48, .4), rect3(-.62, -3.3, .62, .5)], 'anchor')
        # Crown with its tripping palms
        cx(-1.45, 1.45, .4, 'anchor', y=-.62, z=-3.45, seg=24, ch=.06); box((0, -.62, -3.72), (1.5, .74, .42), 'anchor', .08)
        for s in (-1, 1):
            box((s * 1.5, -.62, -3.66), (.62, 1.0, .5), 'anchor', .1)
            with at(0, -.6, -3.45, rx=7):
                prism([(s * .5, 0), (s * 1.75, 0), (s * 1.98, .55), (s * 1.8, 1.35), (s * 1.42, 2.15), (s * 1.12, 2.6), (s * .92, 2.1), (s * .72, 1.2)], -.17, .17, 'anchor', ch=.07)
                prism([(s * 1.02, 0), (s * 1.42, 0), (s * 1.2, 2.3), (s * 1.1, 2.3)], -.29, .1, 'anchor', ch=.05)
        # Bolster around the mouth and the pipe behind it
        torus((0, -.02, 0), 'y', .98, .2, 'grey', 36, 10); cy(-.05, 2.2, .9, 'black', ri=.84, seg=30)

def superloop(x, b, z0, z1, p, half, n=12):
    e = 2 / p; pt = lambda t: (math.copysign(abs(math.cos(t)) ** e, math.cos(t)) * b, abs(math.sin(t)) ** e * (z1 - z0) + z0)
    return [(x, *pt(PI * i / n)) for i in range(n + 1)]
@fitting('lifeboat', tris=17000, detail=.7)
def lifeboat(boat=True, davit=True):
    """Totally enclosed lifeboat on its cradle under a gravity davit. Origin: platform, below the middle of the boat."""
    L = 4.7
    def beam(t): return 1.62 * max(0, 1 - abs(t) ** (3.0 if t > 0 else 5.5)) ** (.62 if t > 0 else .5) + .03
    keel = lambda t: .95 + (.62 * t ** 4 if t > 0 else .3 * t ** 4); gun = lambda t: 2.2 + .22 * t * t; roof = lambda t: gun(t) + .05 + 1.32 * max(0, 1 - abs(t) ** 3.4) ** .55
    ts = [-1, -.985, -.94, -.86, -.72, -.5, -.25, 0, .25, .45, .62, .76, .87, .95, .985, 1]
    side = lambda t, z: beam(t) * (1 - ((z - gun(t)) / (roof(t) - gun(t))) ** 2.8) ** (1 / 2.8)
    if boat: _boat(L, beam, keel, gun, roof, ts, side)
    if davit: _davit(roof, boat)
def _boat(L, beam, keel, gun, roof, ts, side):
    with part('Boat'):
        loft([superloop(t * L, beam(t), gun(t), keel(t), 2.3, 0) for t in ts], 'boat'); loft([superloop(t * L, beam(t) * .985, gun(t), roof(t), 2.8, 0) for t in ts], 'boat')
        for s in (-1, 1):
            pts = [(t * L, s * (beam(t) + .03), gun(t)) for t in ts]; sweep(pts, rect(.2, .13), 'bitt', up=(0, 0, 1))
            # Grab line looped along the side
            for i in range(9):
                a, b = -.8 + i * .172, -.8 + (i + 1) * .172
                pipe([(L * (a + (b - a) * j / 6), s * (beam(a + (b - a) * j / 6) + .1), gun(a) - .06 - .3 * (1 - (j / 3 - 1) ** 2)) for j in range(7)], .022, 'tapew', 0, 6)
            # Skates that let the boat slide down the ship's side
            for t in (-.42, .42): pipe([(t * L, s * (beam(t) + .12), gun(t)), (t * L, s * (beam(t) + .02), 1.75), (t * L, s * beam(t) * .72, 1.25)], .055, 'bitt', 0, 8)
            # Side windows and hatch
            for t in (.14, .3, .46, -.72):
                z = 2.75; y = side(t, z); lean = math.degrees(math.atan2(y - side(t, z + .2), .2))
                with at(t * L, s * y, z, rx=s * lean, rz=s * -math.degrees(math.atan2(side(t + .03, z) - side(t - .03, z), .06 * L)) * -1): prism(rrect(.42, .26, .09), -.025, .025, 'pane')
            z = 2.72; y = side(-.12, z); lean = math.degrees(math.atan2(y - side(-.12, z + .25), .25))
            with at(-.12 * L, s * y, z, rx=s * lean): prism(rrect(1.15, .84, .16), -.05, .05, 'boatdark'); prism(rrect(.98, .67, .12), -.075, .075, 'boat'); bx(-.3, .3, -.11, .11, -.03, .03, 'tapew')
        # Reflective tape along the canopy
        for t in (-.55, -.3, .02, .22, .38, .54, .7):
            for s in (-1, 1):
                z = 3.12 if abs(t) < .6 else 2.95; y = side(t, z); lean = math.degrees(math.atan2(side(t, z - .08) - side(t, z + .08), .16))
                with at(t * L, s * y, z, rx=s * lean): bx(-.17, .17, -.02, .02, -.05, .05, 'tapew')
        # Steering position with windows all round
        x = -2.75
        prism(rrect(1.6, 1.5, .32, x), 3.1, 3.62, 'boat', 'z'); prism(rrect(1.5, 1.4, .3, x), 3.62, 3.98, 'pane', 'z'); prism(rrect(1.64, 1.54, .34, x), 3.98, 4.1, 'boat', 'z')
        for a in (-1, 1):
            for b in (-1, 1): bx(x + a * .66 - .06, x + a * .66 + .06, b * .62 - .06, b * .62 + .06, 3.6, 4.0, 'boat')
            bx(x - .05, x + .05, a * .71 - .02, a * .71 + .02, 3.6, 4.0, 'boat'); bx(x + a * .76 - .02, x + a * .76 + .02, -.05, .05, 3.6, 4.0, 'boat')
        cyl((x - .3, 0, 4.1), (x - .3, 0, 5.0), .025, 'tapew', seg=8); ball((x + .3, 0, 4.18), .09, 'lens_w', 10)
        # Lifting hooks, propeller in its ring, rudder
        for s in (-1, 1): z = roof(.77); cz(z - .3, z + .12, .13, 'steel', x=s * 3.62); torus((s * 3.62, 0, z + .24), 'y', .12, .04, 'steel', 18, 6)
        cx(-5.05, -4.75, .36, 'bitt', z=1.35, ri=.31, seg=26); cx(-5.1, -4.3, .05, 'steel', z=1.35)
        for i in range(3):
            with at(-4.9, 0, 1.35, rx=120 * i, rz=0):
                with at(0, 0, 0, rz=35): bx(-.02, .02, -.09, .09, .04, .3, 'bronze')
        prism([(-5.4, 1.0), (-5.12, .98), (-5.12, 1.75), (-5.35, 1.7)], -.025, .025, 'bitt')
def _davit(roof, falls):
    with part('Davit'):
        sec = rect(.34, .22)
        for s in (-1, 1):
            x = s * 3.62
            sweep(fillet([(x, 1.95, .1), (x, 1.95, 4.1), (x, 1.35, 4.95), (x, -.12, 4.95)], .7, 5, False), rect(.22, .34), 'white', up=(1, 0, 0))
            bx(x - .3, x + .3, 1.6, 2.3, 0, .16, 'white'); bx(x - .12, x + .12, -1.5, 2.1, .06, .34, 'white')
            for y in (-1.0, 1.0): prism([(y - .14, .3), (y + .14, .3), (y + .3 * (1 if y > 0 else -1) + .1, 1.42), (y + .3 * (1 if y > 0 else -1) - .1, 1.38)], x - .1, x + .1, 'white', 'x')
            bx(x - .1, x + .1, -1.12, 1.12, .84, .98, 'bitt'); cx(x - .09, x + .09, .24, 'yellow', z=4.72, seg=22)
            z = roof(.77)
            if falls: cz(z + .55, 4.6, .028, 'steel', x=x, y=-.12, seg=6); cz(z + .55, 4.6, .028, 'steel', x=x, y=.12, seg=6); cx(x - .07, x + .07, .19, 'yellow', z=z + .5, seg=20)
            pipe([(x, .15, 4.95), (x, 1.4, 5.12), (x, 2.2, 4.3), (x * .5, 2.2, 1.0)], .02, 'steel', .2, 6)
        cx(-3.6, 3.6, .1, 'white', y=1.95, z=4.0); cx(-.94, .94, .26, 'green', y=2.1, z=.62); cx(.9, 1.7, .2, 'dgreen', y=2.1, z=.62)
        for x in (-.95, 0, .95): cx(x - .03, x + .03, .4, 'green', y=2.1, z=.62)
        bx(-1.1, 1.8, 1.85, 2.35, 0, .18, 'dgreen'); [bx(x - .06, x + .06, 1.95, 2.25, .17, .5, 'dgreen') for x in (-.95, .95, 1.5)]

# The same two again on their own, for the scene in which the boat goes down to the water
@fitting('lifeboat_only', tris=9000, detail=.6)
def lifeboat_only(): lifeboat(True, False)
@fitting('davit_only', tris=4000, detail=.5)
def davit_only(): lifeboat(False, True)

# ---------- rescue boat
@fitting('rescue_boat', tris=19000, detail=.7)
def rescue_boat():
    """Fast rescue boat: a rigid hull with an inflated tube, lashed on its cradle under a slewing crane. Origin: deck, below the middle of the boat."""
    Z = 1.44; R = .25
    sheer = lambda x: .3 * max(0, (x - .7) / 1.9) ** 2
    half = [(-2.62, .8), (-2.35, .8), (-1.7, .81), (-.9, .82), (0, .82), (.7, .81), (1.2, .77), (1.62, .67), (1.98, .5), (2.24, .28), (2.36, .09)]
    path = [V((x, -y, Z + sheer(x))) for x, y in half] + [V((x, y, Z + sheer(x))) for x, y in reversed(half)]; n = len(path)
    size = [.35 if i in (0, n - 1) else .8 if i in (1, n - 2) else 1 for i in range(n)]
    def frames(i):
        t = (path[min(n - 1, i + 1)] - path[max(0, i - 1)]).normalized(); out = t.cross(V((0, 0, 1))).normalized(); return t, out, out.cross(t).normalized()
    def ring(p, i, r, seg=18): t, out, up = frames(i); return [tuple(p + out * r * math.cos(2 * PI * a / seg) + up * r * math.sin(2 * PI * a / seg)) for a in range(seg)]
    with part('Tube'):
        loft([ring(path[i], i, R * size[i]) for i in range(n)], 'boat')
        for i in (2, 4, 6, 8, n - 9, n - 7, n - 5, n - 3): t = frames(i)[0]; loft([ring(path[i] + t * d, i, R + .007) for d in (-.05, .05)], 'boatdark')
        # Rubbing strake, grab line, and tape that shines in the light of a lamp
        side = [path[i] + frames(i)[1] * (R + .015) for i in range(1, n - 1)]; sweep(side, rect(.1, .05), 'bitt', up=(0, 0, 1))
        for i in range(2, n - 3):
            a, b = path[i] + frames(i)[1] * R * .8 + V((0, 0, R * .66)), path[i + 1] + frames(i + 1)[1] * R * .8 + V((0, 0, R * .66)); o = (frames(i)[1] + frames(i + 1)[1]).normalized()
            if (b - a).length > .3: pipe([tuple(a.lerp(b, j / 6) + (o * .06 - V((0, 0, .1))) * (1 - (j / 3 - 1) ** 2)) for j in range(7)], .012, 'tapew', 0, 6); ball(tuple(a), .03, 'bitt', 8)
        for x in (-1.3, -.45, .35):
            for s in (-1, 1): bx(x - .12, x + .12, s * .82 - .06, s * .82 + .06, Z + R - .012, Z + R + .006, 'tapew')
    with part('Hull'):
        keel = lambda x: .72 + .62 * max(0, (x - .4) / 1.85) ** 2.4; beam = lambda x: .74 if x < .9 else .74 * max(.03, 1 - ((x - .9) / 1.4) ** 2.1); chine = lambda x: 1.02 + .34 * max(0, (x - .2) / 2.05) ** 2; top = lambda x: 1.27 + sheer(x) * .8
        xs = [-2.4, -1.6, -.8, 0, .5, .9, 1.3, 1.6, 1.85, 2.05, 2.2]
        loft([[(x, 0, keel(x)), (x, -beam(x) * .93, chine(x)), (x, -beam(x), chine(x) + .05), (x, -beam(x), top(x)), (x, beam(x), top(x)), (x, beam(x), chine(x) + .05), (x, beam(x) * .93, chine(x))] for x in xs], 'boat')
        sweep([(x, 0, keel(x) - .012) for x in xs], rect(.05, .06), 'steel', up=(0, 0, 1))
        for s in (-1, 1):
            for k in (.36, .66): sweep([(x, s * beam(x) * k, keel(x) + (chine(x) - keel(x)) * k / .93 - .008) for x in xs[:-3]], rect(.04, .035), 'boatdark', up=(0, 0, 1))
        bx(-2.3, 1.2, -.58, .58, 1.268, 1.282, 'dark'); bx(-2.47, -2.36, -.66, .66, 1.0, 1.62, 'boatdark')
        # Floor of the bow, up to the middle of the tube
        loft([[(x, -y, z), (x, y, z), (x, y, z + .02), (x, -y, z + .02)] for x, y in half[5:] for z in (Z + sheer(x) - .1,)], 'dark')
        prism(rrect(.62, .7, .14, 1.45), 1.27, 1.6, 'boatdark', 'z'); prism(rrect(.54, .62, .12, 1.45), 1.6, 1.625, 'boat', 'z'); bx(1.18, 1.22, -.08, .08, 1.585, 1.61, 'steel')
    with part('Steering console'):
        prism([(.02, 1.27), (.66, 1.27), (.6, 1.9), (.34, 2.12), (.1, 2.02)], -.34, .34, 'boat'); prism([(.09, 1.42), (.075, 1.42), (.1, 1.95), (.12, 1.95)], -.28, .28, 'bitt')
        for y, c in ((-.2, 'pane'), (.02, 'pane'), (.2, 'pane')):
            with at(.225, y, 2.075, ry=-22): cz(-.01, .014, .07, 'tapew', seg=16); cz(.014, .02, .058, c, seg=16)
        prism([(.36, 2.1), (.6, 1.88), (.63, 1.9), (.46, 2.46), (.43, 2.45)], -.32, .32, 'pane'); pipe([(.62, -.36, 1.85), (.44, -.36, 2.47), (.44, .36, 2.47), (.62, .36, 1.85)], .016, 'stainless', .06, 8)
        with at(-.02, 0, 1.92, ry=-22): torus((0, 0, 0), 'x', .17, .016, 'bitt', 24, 8); cx(0, .12, .025, 'steel'); [cyl((0, 0, 0), (0, .165 * math.sin(a), .165 * math.cos(a)), .01, 'steel', seg=6) for a in (0, 2.09, 4.19)]
        bx(.12, .24, -.42, -.34, 1.95, 2.08, 'bitt'); cyl((.18, -.38, 2.05), (.1, -.38, 2.24), .014, 'steel', seg=8); ball((.1, -.38, 2.25), .03, 'red', 10)
    with part('Seats'):
        for x in (-.5, -1.12):
            prism([(x - .2, 1.27), (x + .2, 1.27), (x + .15, 1.68), (x - .17, 1.68)], -.15, .15, 'boat'); roundbox((x, 0, 1.75), (.25, .17, .075), .06, 'bitt'); roundbox((x - .25, 0, 1.95), (.05, .17, .17), .045, 'bitt'); pipe([(x + .2, -.13, 1.66), (x + .22, -.13, 1.98), (x + .22, .13, 1.98), (x + .2, .13, 1.66)], .014, 'stainless', .05, 8)
        # First aid bag, fuel tank, paddles and a throwing line
        roundbox((-1.75, .32, 1.42), (.2, .16, .14), .04, 'red'); bx(-1.82, -1.68, .155, .163, 1.4, 1.44, 'tapew'); bx(-1.77, -1.73, .15, .16, 1.35, 1.49, 'tapew'); roundbox((-1.75, -.3, 1.4), (.22, .2, .12), .05, 'red'); cz(1.51, 1.56, .04, 'bitt', x=-1.75, y=-.3, seg=12)
        for s in (-1, 1): cyl((-.9, s * .5, 1.31), (.55, s * .5, 1.31), .017, 'tapew', seg=8); prism(rrect(.42, .15, .05, .72, s * .5), 1.295, 1.325, 'yellow', 'z')
        for k in range(3): torus((.88, -.05, 1.31 + k * .035), 'z', .15, .02, 'rope', 18, 6)
    with part('Mast'):
        pipe([(-2.05, -.6, 1.3), (-2.12, -.56, 2.35), (-2.12, .56, 2.35), (-2.05, .6, 1.3)], .035, 'stainless', .22, 12)
        for s in (-1, 1): pipe([(-1.55, s * .58, 1.3), (-2.09, s * .57, 2.1)], .024, 'stainless', 0, 8)
        cz(2.37, 2.78, .018, 'stainless', x=-2.12, seg=8); ball((-2.12, 0, 2.82), .05, 'lens_w', 12); cz(2.36, 3.35, .008, 'bitt', x=-2.12, y=.42, seg=6); cx(-2.2, -2.02, .09, 'bitt', y=-.32, z=2.47, seg=16); cx(-2.02, -2.012, .078, 'lens_w', y=-.32, z=2.47, seg=16)
        cyl((-2.095, -.57, 2.16), (-2.095, .57, 2.16), .02, 'stainless', seg=8); torus((-2.02, .2, 1.98), 'x', .24, .055, 'boat', 24, 10); [torus((-2.02, .2, 1.98), 'x', .24, .058, 'tapew', 24, 10, a, a + 24) for a in (33, 123, 213, 303)]
    with part('Outboard engine'):
        bx(-2.68, -2.44, -.13, .13, 1.2, 1.7, 'bitt'); roundbox((-2.8, 0, 1.98), (.27, .2, .26), .1, 'bitt'); bx(-3.03, -2.58, -.204, .204, 1.94, 1.98, 'tapew'); prism([(-2.98, 1.74), (-2.64, 1.74), (-2.7, 1.3), (-2.72, .86), (-2.9, .86), (-2.93, 1.3)], -.08, .08, 'dark')
        bx(-3.06, -2.66, -.13, .13, .98, 1.0, 'dark'); cx(-3.02, -2.6, .065, 'dark', z=.82, seg=14); ball((-2.6, 0, .82), .064, 'dark', 12); prism([(-2.9, .76), (-2.72, .76), (-2.8, .58), (-2.9, .6)], -.012, .012, 'dark'); cx(-3.1, -3.02, .045, 'steel', z=.82, seg=12)
        for i in range(3):
            with at(-3.05, 0, .82, rx=120 * i):
                with at(0, 0, 0, rz=30): prism(rrect(.02, .13, .006), .04, .19, 'steel', 'z')
    with part('Slings'):
        for a in (-1.35, 1.0):
            for s in (-1, 1): pipe([(a, s * .6, 1.3), (0, 0, 3.0)], .014, 'steel', 0, 6); torus((a, s * .6, 1.31), 'y', .04, .012, 'steel', 12, 6)
        torus((0, 0, 3.05), 'y', .07, .018, 'steel', 18, 8); torus((0, 0, 3.2), 'y', .075, .026, 'yellow', 16, 8, 60, 330); cz(3.27, 3.46, .07, 'yellow', seg=16); cx(-.09, .09, .12, 'yellow', z=3.5, seg=20)
    with part('Cradle'):
        for x in (-1.55, 1.15):
            for s in (-1, 1):
                bx(x - .15, x + .15, s * .72 - .15, s * .72 + .15, 0, .025, 'white'); bx(x - .06, x + .06, s * .72 - .06, s * .72 + .06, .02, .86, 'white'); prism([(s * .66, .2), (s * .66, .34), (s * .14, .58), (s * .14, .46)], x - .03, x + .03, 'white', 'x')
                prism([(0, keel(x) - .11), (0, keel(x) - .02), (s * .76, chine(x)), (s * .76, chine(x) - .11)], x - .07, x + .07, 'bitt', 'x'); prism([(0, keel(x) - .2), (0, keel(x) - .1), (s * .78, chine(x) - .1), (s * .78, chine(x) - .22)], x - .09, x + .09, 'white', 'x')
            # A strap over the boat holds it down at sea
            z = Z + sheer(x); w = .8
            for s in (-1, 1): pipe([(x, s * 1.02, .06), (x, s * (w + .27), z - .05), (x, s * (w + .2), z + .18), (x, s * (w + .02), z + .262)], .018, 'yellow', .03, 6); torus((x, s * 1.02, .05), 'x', .04, .014, 'steel', 12, 6); bx(x - .03, x + .03, s * 1.06 - .03, s * 1.06 + .03, .55, .75, 'steel')
        for s in (-1, 1): bx(-1.55, 1.15, s * .72 - .04, s * .72 + .04, .22, .32, 'white')
    with part('Crane'):
        y = 1.72; cz(0, .05, .46, 'white', y=y, seg=32); bolts((0, y, .05), 'z', .38, 10, .03)
        for i in range(6):
            with at(0, y, 0, rz=60 * i): prism([(.24, .05), (.43, .05), (.24, .45)], -.012, .012, 'white')
        cz(.05, 3.45, .25, 'white', y=y, seg=32); cz(3.45, 3.53, .34, 'steel', y=y, seg=32); cz(3.53, 3.62, .31, 'white', y=y, seg=32)
        prism([(y + .34, 3.6), (y + .34, 4.0), (y + .1, 4.34), (y - .3, 4.34), (y - .34, 3.6)], -.17, .17, 'white', 'x')
        prism([(y + .06, 3.98), (y + .06, 4.3), (-.02, 4.72), (-.16, 4.72), (-.16, 4.58), (-.02, 4.5)], -.11, .11, 'white', 'x'); cx(-.2, .2, .06, 'steel', y=y - .02, z=4.14, seg=18)
        cyl((0, y - .3, 3.72), (0, y - .82, 4.05), .07, 'dark', seg=16); cyl((0, y - .82, 4.05), (0, y - 1.12, 4.24), .04, 'machined', seg=14); cx(-.07, .07, .17, 'yellow', y=0, z=4.5, seg=24)
        for d in (-.045, .045): cz(3.5, 4.5, .011, 'steel', y=d, seg=6)
        pipe([(0, -.01, 4.67), (0, y - .1, 4.44), (0, y + .36, 4.1), (0, y + .36, 1.75)], .011, 'steel', .1, 6)
        # Winch with its motor, pump set and levers
        bx(-.34, .34, y + .22, y + .58, 1.3, 1.36, 'white'); [prism([(y + .2, 1.02), (y + .2, 1.31), (y + .5, 1.31)], x - .02, x + .02, 'white', 'x') for x in (-.3, .3)]; cx(-.22, .22, .13, 'steel', y=y + .42, z=1.62, seg=22); [cx(x - .02, x + .02, .23, 'yellow', y=y + .42, z=1.62, seg=26) for x in (-.24, .24)]; cx(.26, .62, .12, 'dark', y=y + .42, z=1.62, seg=20); [cx(.34 + i * .05, .355 + i * .05, .135, 'dark', y=y + .42, z=1.62, seg=20) for i in range(5)]
        for i in range(8): cx(-.2 + i * .05, -.165 + i * .05, .148, 'steel', y=y + .42, z=1.62, seg=18)
        bx(-.62, -.26, y - .16, y + .16, .75, 1.35, 'lgrey'); bx(-.6, -.28, y + .16, y + .175, .8, 1.3, 'white'); [(cyl((-.52 + i * .08, y, 1.35), (-.52 + i * .08, y + .05, 1.52), .01, 'steel', seg=6), ball((-.52 + i * .08, y + .055, 1.54), .022, 'red' if i == 0 else 'bitt', 8)) for i in range(3)]
        for x in (-.16, .16): pipe([(-.4, y - .1, 1.35), (-.3, y - .3, 1.7), (x * .7, y - .27, 3.3), (x, y - .3, 3.75)], .014, 'bitt', .1, 6)
        cx(-.02, .02, .05, 'bitt', y=y - .5, z=4.44, seg=12); cyl((0, y - .45, 4.36), (0, y - .55, 4.28), .08, 'lens_w', seg=16)
