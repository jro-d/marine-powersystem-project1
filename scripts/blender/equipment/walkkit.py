"""Small parts that somebody on the walk sees from an arm's length: posts and corners of rails, pipe bends, flanges, handwheels, treads, handles.

All of them are in one file, walk_kit.glb, each as its own node at its own origin. What is 'white' here takes the colour of the place where
the part is used (see src/vessel/walk-parts.ts). Metres, z up; in the app x stays x, z is up and -y becomes z."""
import math
from mathutils import Vector as V
from kit import bx, cx, cy, cz, cyl, lathe, ball, prism, sweep, circ, torus, rrect, bolt, bolts, pipe, part
from deck import fitting

P = 'white'; TUBE = .0242; HEIGHTS = (.4, .75, 1.1); BEND = .12
NAMES = ['post', 'end', 'corner', 'foot', 'elbow', 'flange', 'wheel', 'bonnet', 'gauge', 'tread', 'lever', 'dog']
AT = {n: i * 4. for i, n in enumerate(NAMES)}

def tube(pts, r=TUBE, seg=16): sweep(pts, circ(r, seg), P)
def quarter(c, r, a, b, n=8):
    """Points on a quarter circle round c, from the direction a to the direction b."""
    c, a, b = V(c), V(a), V(b); return [c + a * r * math.cos(t) + b * r * math.sin(t) for t in (math.pi / 2 * i / n for i in range(n + 1))]
def plate(x):
    prism(rrect(.13, .13, .018, x, 0, 3), 0, .012, P, 'z', ch=.003); [bolt((x + i * .045, j * .045, .012), 'z', .0065, 'galv') for i in (-1, 1) for j in (-1, 1)]
    lathe([(0, TUBE), (0, TUBE + .009), (.009, TUBE + .001), (.009, TUBE)], P, (x, 0, .012), 'z', 16, ch=0) # the weld
def dial(p, d, r):
    """Pressure gauge that looks along d. Its face is modelled, because parts that are placed by the code carry no pictures."""
    from kit import frame
    p = V(p); d, up, side = (V(a) for a in frame(d)); lathe([(0, 0), (0, r), (r * .6, r), (r * .6, r * .9), (r * .5, r * .9), (r * .5, 0)], 'stainless', tuple(p), tuple(d), 28, ch=0); o = p + d * r * .5; cyl(o, o + d * r * .02, r * .89, 'cwhite', seg=28, ch=0)
    way = lambda a: up * math.sin(math.radians(a)) - side * math.cos(math.radians(a))
    for i in range(11): q = way(225 - 27 * i); cyl(o + d * r * .025 + q * r * (.62 if i % 5 else .5), o + d * r * .025 + q * r * .82, r * (.015 if i % 5 else .03), 'cblack', seg=4, ch=0)
    q = way(110); cyl(o + d * r * .05 - q * r * .2, o + d * r * .05 + q * r * .7, r * .035, 'cred', r2=r * .012, seg=6, ch=0); cyl(o, o + d * r * .1, r * .08, 'cblack', seg=10, ch=0)
def joint(x, z): cz(z - .032, z + .032, TUBE + .0035, P, x=x, seg=16, ch=.002)

@fitting('walk_kit', detail=.8, least=.0005, tris=60000, move={n: (n + '$', (x, 0, 0)) for n, x in AT.items()})
def walk_kit():
    x = AT['post']
    with part('post'): # a post under rails that run on, rounded where the top rail lies in its saddle
        plate(x); cz(.01, 1.1, TUBE, P, x=x, seg=16); [joint(x, z) for z in HEIGHTS[:2]]; cx(x - .035, x + .035, TUBE + .0035, P, z=1.1, seg=16, ch=.002)
    x = AT['end']
    with part('end'): # the last post bends over and becomes the top rail, towards +x
        plate(x); b = .11; tube([V((x, 0, .01)), *quarter((x + b, 0, 1.1 - b), b, (-1, 0, 0), (0, 0, 1)), V((x + BEND, 0, 1.1))]); [joint(x, z) for z in HEIGHTS[:2]]
        for z in HEIGHTS[:2]: cx(x, x + BEND, TUBE, P, z=z, seg=16, ch=0)
    x = AT['corner']
    with part('corner'): # three bars round a corner, from +x to -y
        for z in HEIGHTS: tube(quarter((x + BEND, -BEND, z), BEND, (0, 1, 0), (-1, 0, 0), 9))
    with part('foot'): plate(AT['foot'])
    x = AT['elbow']
    with part('elbow'): # for a pipe of radius 1: its middle line turns with a radius of 2
        sweep(quarter((x + 2, -2, 0), 2, (0, 1, 0), (-1, 0, 0), 10), circ(1, 24), P)
        torus((x + 2, 0, 0), 'x', 1.01, .055, P, 24, 6); torus((x, -2, 0), 'y', 1.01, .055, P, 24, 6)
    x = AT['flange']
    with part('flange'): # a pair along x, .06 thick and .15 in radius, with its gasket and its studs
        for s in (-1, 1): cx(x + s * .002, x + s * .028, .15, P, seg=36, ch=.003); lathe([(0, .10), (0, .122), (.012, .112), (.026, .103), (.026, .09)], P, (x + s * .028, 0, 0), (s, 0, 0), 30, ch=0)
        cx(x - .002, x + .002, .135, 'gasket', seg=36, ch=0)
        for s in (-1, 1): bolts((x + s * .028, 0, 0), (s, 0, 0), .134, 8, .0095, 'galv', 22.5, 382.5)
    x = AT['wheel']
    with part('wheel'): # its spindle lies along x
        torus((x, 0, 0), 'x', .13, .0125, P, 40, 10); cx(x - .022, x + .022, .027, P, seg=20, ch=.004); lathe([(0, 0), (0, .016), (.012, .016), (.012, 0)], 'galv', (x + .022, 0, 0), 'x', 6, ch=0); cx(x - .03, x + .045, .008, 'steel', seg=10)
        for i in range(5):
            t = math.tau * i / 5; d = V((0, math.cos(t), math.sin(t))); o = V((x, 0, 0)); sweep([o + d * .02, o + d * .06 + V((.012, 0, 0)), o + d * .1 + V((.008, 0, 0)), o + d * .128], circ(.0085, 10), P)
    x = AT['bonnet']
    with part('bonnet'): # the top of a valve: on the middle of the pipe, its spindle along +x
        lathe([(0, 0), (0, .135), (.05, .135), (.10, .105), (.13, .075), (.13, 0)], P, (x, 0, 0), 'x', 28, ch=.004); cx(x + .13, x + .148, .1, P, seg=28, ch=.003); cx(x + .15, x + .168, .1, P, seg=28, ch=.003); bolts((x + .168, 0, 0), 'x', .081, 6, .008, 'galv')
        lathe([(0, 0), (0, .058), (.03, .045), (.05, .034), (.05, 0)], P, (x + .168, 0, 0), 'x', 24, ch=.003); lathe([(0, 0), (0, .03), (.022, .03), (.022, 0)], 'brass', (x + .218, 0, 0), 'x', 6, ch=.002)
    x = AT['gauge']
    with part('gauge'): # it can be read from both sides, along x
        lathe([(-.025, 0), (-.025, .07), (-.028, .07), (-.028, .08), (.028, .08), (.028, .07), (.025, .07), (.025, 0)], 'stainless', (x, 0, 0), 'x', 32, ch=.001); cz(-.115, -.075, .012, 'brass', x=x, seg=12)
        for s in (-1, 1):
            cyl((x + s * .0249, 0, 0), (x + s * .0256, 0, 0), .0695, 'wplastic', seg=32, ch=0)
            for i in range(11): t = math.radians(225 - 27 * i); d = V((0, -s * math.cos(t) * -1, math.sin(t))); o = V((x + s * .0259, 0, 0)); cyl(o + d * (.05 if i % 5 else .044), o + d * .063, .0012 if i % 5 else .002, 'cblack', seg=4, ch=0)
            t = math.radians(95); d = V((0, s * math.cos(t), math.sin(t))); o = V((x + s * .027, 0, 0)); cyl(o - d * .014, o + d * .052, .0026, 'cred', r2=.0008, seg=6, ch=0); cyl((x + s * .0256, 0, 0), (x + s * .030, 0, 0), .006, 'cblack', seg=12, ch=0)
    x = AT['tread']
    with part('tread'): # one metre wide along y, .26 deep: +x is the front edge. Its top lies at 0
        for s in (-1, 1): bx(x - .13, x + .125, s * .5 - .004, s * .5 + .004, -.045, 0, P, .001)
        for i in range(8): u = x - .128 + i * .031; bx(u, u + .005, -.5, .5, -.032, -.001, P, 0)
        for j in range(1, 14): bx(x - .128, x + .1, -.5 + j / 14 - .0025, -.5 + j / 14 + .0025, -.012, -.002, P, 0)
        prism([(x + .094, -.001), (x + .094, .004), (x + .128, .004), (x + .134, -.002), (x + .134, -.036), (x + .129, -.036), (x + .129, -.001)], -.5, .5, 'yellow', 'y', ch=.0008)
        for i in range(3): bx(x + .1 + i * .009, x + .1045 + i * .009, -.49, .49, .004, .0055, 'cblack', 0)
    x = AT['lever']
    with part('lever'): # on a door whose face lies at y = 0 and looks to -y; the handle points to -x
        prism(rrect(.046, .2, .01, x, -.035, 3), -.007, 0, 'stainless', 'y', ch=.002); cy(-.018, -.006, .018, 'stainless', x=x, seg=24, ch=.003)
        sweep([V((x, -.012, 0)), V((x, -.045, 0)), *[V((x - .018 + .018 * math.cos(t), -.045 - .018 * math.sin(t), 0)) for t in (.5, 1.05)], V((x - .022, -.063, 0)), V((x - .11, -.063, 0)), V((x - .128, -.056, 0)), V((x - .136, -.042, 0))], circ(.0095, 14), 'stainless')
        cy(-.013, -.006, .0135, 'brass', x=x, z=-.085, seg=20, ch=.002); bx(x - .0012, x + .0012, -.0134, -.0128, -.091, -.079, 'cblack', 0); [cy(-.0085, -.0068, .004, 'steel', x=x, z=z, seg=10, ch=0) for z in (.052, -.122)]
    x = AT['dog']
    with part('dog'): # clamp that presses a steel door on its seal: on a face at y = 0 that looks to -y, its handle down
        cy(-.03, 0, .026, P, x=x, seg=20, ch=.004); cy(-.052, -.03, .014, 'brass', x=x, seg=6, ch=.002); sweep([V((x, -.04, .0)), V((x, -.05, -.05)), V((x, -.06, -.17))], circ(.011, 12), 'galv'); ball((x, -.06, -.172), .0155, 'galv', 12)
        prism([(x - .016, .02), (x - .016, -.02), (x + .05, -.016), (x + .068, -.006), (x + .068, .01), (x + .05, .018)], -.03, -.014, 'galv', 'y', ch=.003)
