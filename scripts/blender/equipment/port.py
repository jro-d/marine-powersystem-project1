"""Cranes and truck of the container terminal, for the equipment viewer. Their sizes match the machines at work in the vessel view (src/vessel/port-machines.ts, quay-crane.ts)."""
from kit import *
import kit
GROUP = 'Port and cranes'
def part(label, info, ex, order, inst=None, exi=None, **k):
    """As in the kit, but `exi` is given the place of a copy instead of its number."""
    return kit.part(label, info, ex, order, inst, exi and (lambda n: exi(inst[n])), **k)

# ---------- shared
def beam(a, b, t, mat, w=None):
    """Welded box beam from a to b: t high and w wide."""
    w = w or t; sweep([a, b], rrect(t, w, min(t, w) * .06, n=2), mat)
def plate(c, size, mat='steel'): box(c, size, mat)
def flange(p, d, r, mat, n=12):
    d_, _, _ = frame(d); p = V(p); cyl(p - d_ * .05, p + d_ * .05, r, mat, seg=32); bolts(p + d_ * .05, d_, r * .86, n, .045)
def walk(a, b, w, mat='galv', sides=(-1, 1), gap=2.0, posts=True):
    """Grating walkway with handrails; a and b are the middle of its floor."""
    a, b = V(a), V(b); d = (b - a); L = d.length; d = d / L; s = V((-d.y, d.x, 0)).normalized(); up = V((0, 0, 1))
    for k in (-1, 1): sweep([a + s * k * w / 2, b + s * k * w / 2], rect(.16, .05), 'galv')
    n = max(2, int(L / .55))
    for i in range(n + 1): q = a + d * (L * i / n); sweep([q - s * w / 2, q + s * w / 2], rect(.05, .07), mat)
    sweep([a + up * .04, b + up * .04], rect(.025, w), 'checker', up=up)
    for k in sides:
        for h in (.55, 1.1): cyl(a + s * k * w / 2 + up * h, b + s * k * w / 2 + up * h, .025, 'yellow', seg=8)
        m = max(1, round(L / gap))
        for i in range(m + 1): q = a + d * (L * i / m) + s * k * w / 2; cyl(q, q + up * 1.1, .025, 'yellow', seg=8)
def ladder(a, b, w=.5, side=(0, 1, 0)):
    a, b, s = V(a), V(b), V(side).normalized() * w / 2; n = max(2, int((b - a).length / .3))
    for k in (-1, 1): cyl(a + s * k, b + s * k, .03, 'yellow', seg=8)
    for i in range(1, n): q = a + (b - a) * (i / n); cyl(q - s, q + s, .016, 'yellow', seg=6)
def railwheel(x, z, r, w, y):
    """Steel wheel with two flanges that keep it on its rail; it turns about y."""
    lathe([(-w / 2, .08), (-w / 2, r + .05), (-w / 2 + .06, r + .05), (-w / 2 + .08, r), (w / 2 - .08, r), (w / 2 - .06, r + .05), (w / 2, r + .05), (w / 2, .08)], 'machined', (x, y, z), 'y', 36, ch=.008)
    cy(y - w / 2 - .1, y + w / 2 + .1, .1, 'steel', x, z)
def tyre(o, r, w, rim='grey'):
    """Rubber tyre with tread blocks on a steel rim, turning about y."""
    x, y, z = o
    lathe([(-w * .42, r * .56), (-w * .5, r * .66), (-w * .5, r * .88), (-w * .4, r * .97), (w * .4, r * .97), (w * .5, r * .88), (w * .5, r * .66), (w * .42, r * .56)], 'rubber', o, 'y', 48, ch=.012)
    for i in range(26):
        with at(x, y, z, ry=i * 360 / 26):
            for k in (-1, 1): box((0, k * w * .24, r * .975), (r * .13, w * .38, r * .05), 'rubber', .004)
    lathe([(-w * .42, r * .5), (-w * .44, r * .59), (w * .44, r * .59), (w * .42, r * .5)], rim, o, 'y', 40, ch=.004)
    for k in (-1, 1): lathe([(k * w * .12, r * .18), (k * w * .12, r * .52), (k * w * .16, r * .52), (k * w * .16, r * .18)], rim, o, 'y', 40, ch=.003); bolts((x, y + k * w * .16, z), (0, k, 0), r * .32, 10, r * .035)
def motor(x, y, z, L, r, mat='castblue', d='x'):
    """Electric motor with cooling ribs and terminal box."""
    with at(x, y, z, rz={'x': 0, 'y': 90}[d]):
        cx(-L * .42, L * .42, r * .9, mat)
        for i in range(24):
            with at(rx=i * 15): box((0, 0, r * .95), (L * .8, r * .045, r * .14), mat, .002)
        for k in (-1, 1): cx(k * L * .4, k * L * .48, r, mat)
        cx(L * .48, L * .62, r * .22, 'steel'); lathe([(-L * .62, 0), (-L * .62, r * .8), (-L * .58, r * .97), (-L * .48, r * .97), (-L * .48, 0)], 'dark', d='x'); box((0, 0, r * 1.16), (L * .3, r * .7, r * .36), 'grey')
        for k in (-1, 1): box((k * L * .28, 0, -r * 1.02), (L * .12, r * 1.7, r * .2), mat)
def drum(o, L, r, mat='dark'):
    """Rope drum along y, with its grooves full of rope."""
    x, y, z = o; cy(y - L / 2, y + L / 2, r, mat, x, z, seg=48)
    for k in (-1, 0, 1): cy(y + k * L / 2 - .04, y + k * L / 2 + .04, r * 1.22, mat, x, z, seg=48)
    for k in (-1, 1):
        n = int(L * .36 / .07)
        for i in range(n): torus((x, y + k * (L * .08 + i * .07), z), 'y', r + .02, .03, 'steel', 40, 6)
def cabin(x, y, z, L, W, H, order, ex, info):
    """Driver's cabin with glass walls and a glass floor. x, y, z: middle of its roof."""
    with part("Driver's cabin", info, ex, order, case=True):
        box((x, y, z - .08), (L, W, .16), 'white', .03)
        for i in (-1, 1):
            for j in (-1, 1): bx(x + i * L / 2 - i * .12, x + i * L / 2, y + j * W / 2 - j * .12, y + j * W / 2, z - H, z - .16, 'white')
        for i in (-1, 1): bx(x + i * L / 2 - i * .07, x + i * L / 2 - i * .04, y - W / 2 + .12, y + W / 2 - .12, z - H + .1, z - .16, 'glass')
        for j in (-1, 1): bx(x - L / 2 + .12, x + L / 2 - .12, y + j * W / 2 - j * .07, y + j * W / 2 - j * .04, z - H + .1, z - .16, 'glass')
        box((x - L * .2, y, z + .14), (L * .35, W * .45, .28), 'lgrey')
    k = (ex[0], ex[1], ex[2] - H * 1.9)
    with part("Driver's seat on the glass floor", 'The driver leans forward to look down past their knees. One lever moves the trolley and the crane, the other lifts and lowers.', k, order):
        u, v = L / 2 - .13, W / 2 - .13
        for j in (-1, 1): box((x, y + j * (v - .05), z - H + .05), (2 * u, .1, .1), 'white')
        for i in (-u + .05, -L * .02, u - .05): box((x + i, y, z - H + .05), (.1, 2 * v - .2, .1), 'white')
        bx(x - L * .02 + .05, x + u - .1, y - v + .1, y + v - .1, z - H + .03, z - H + .07, 'glass'); bx(x - u + .1, x - L * .02 - .05, y - v + .1, y + v - .1, z - H + .02, z - H + .09, 'checker')
        with at(x - L * .1, y, z - H + .1):
            cz(.01, .34, .1, 'steel'); box((0, 0, .42), (.5, .5, .14), 'cloth', .04); box((-.24, 0, .82), (.13, .48, .72), 'cloth', .04); box((-.25, 0, 1.28), (.1, .26, .2), 'cloth', .04)
            for j in (-1, 1): box((.08, j * .38, .52), (.55, .2, .3), 'plastic', .02); cz(.67, .82, .015, 'steel', .22, j * .38); ball((.22, j * .38, .85), .035, 'black'); bx(-.02, .12, j * .38 - .06, j * .38 + .06, .67, .69, 'lens_a')
            box((.48, -.42, 1.05), (.04, .34, .24), 'black')
def spreader(x, y, z, ex, order=2):
    """Gripping frame for a 40-foot container; its length lies along y in the quay crane. z: its underside."""
    with part('Spreader', 'Grips the container by the four holes in its top corners. The arms slide in for containers of 20 feet.', ex, order):
        with at(x, y, z):
            box((0, 0, .42), (6.6, .95, .46), 'yellow', .03)
            for j in (-.36, .36): bx(-5.85, 5.85, j - .11, j + .11, .28, .58, 'dark')
            for i in (-1, 1): box((i * 5.95, 0, .34), (.36, 2.42, .42), 'yellow', .03); box((i * 1.5, 0, .655), (.5, 1.2, .1), 'yellow')
            box((-2.1, 0, .86), (1, .7, .42), 'grey'); motor(2.1, 0, .84, .7, .16, 'castgrey')
    with part('Guide flappers', 'Swing down over the corners and lead the spreader onto the container.', (0, 0, 0), order, [(i * 6.2, j * 1.13, 0) for i in (-1, 1) for j in (-1, 1)], exi=lambda i: (ex[0] + (1.2 if i[0] > 0 else -1.2), ex[1], ex[2])):
        with at(x, y, z): box((0, 0, .1), (.08, .34, .62), 'red'); cy(-.2, .2, .07, 'steel', 0, .42)
    with part('Twist lock pins', 'Turn a quarter in the corner holes. The crane can only lift when all four have locked.', (0, 0, 0), order + 1, [(i * 5.95, j * 1.05, 0) for i in (-1, 1) for j in (-1, 1)], exi=lambda i: (ex[0], ex[1], ex[2] - 1.1)):
        with at(x, y, z): cz(.0, .1, .1, 'steel'); cz(-.12, 0, .04, 'machined'); lathe([(-.24, 0), (-.13, .075), (-.1, .075), (-.1, 0)], 'machined', d='z')
def headblock(x, y, z, ex, order=2):
    with part('Head block', 'Hangs in the hoist ropes and carries the spreader. Four pulleys halve the pull in each rope.', ex, order):
        with at(x, y, z):
            box((0, 0, .18), (3.4, 1.1, .3), 'yellow', .03)
            for i in (-1, 1):
                for j in (-1, 1):
                    lathe([(-.08, .06), (-.08, .42), (-.05, .42), (-.03, .36), (.03, .36), (.05, .42), (.08, .42), (.08, .06)], 'dsteel', (i * 1.1, j * .42, .62), 'y', 32); cy(j * .42 - .16, j * .42 + .16, .07, 'steel', i * 1.1, .62)
                    for e in (-1, 1): bx(i * 1.1 - .2, i * 1.1 + .2, j * .42 + e * .13 - .02, j * .42 + e * .13 + .02, .3, .74, 'yellow')
def container(x, y, z, ex, order=3, mat='castgreen'):
    """Steel box of 40 feet, 2.6 m high. z: its underside."""
    with part('Container', 'A steel box of 40 feet: 12.2 m long, 2.44 m wide and 2.6 m high. It may weigh up to 30 tonnes.', ex, order):
        with at(x, y, z):
            wave = [(-5.94 + i * .135, .0 if (i // 2) % 2 else .036) for i in range(89)]
            for j in (-1, 1): prism([(u, j * (1.165 + v)) for u, v in wave] + [(5.94, j * 1.13), (-5.94, j * 1.13)], .16, 2.46, mat, 'z', ch=0); bx(-6, 6, j * 1.22 - j * .1, j * 1.22, .0, .16, mat); bx(-6, 6, j * 1.22 - j * .07, j * 1.22, 2.46, 2.58, mat)
            bx(-5.96, 5.96, -1.15, 1.15, 2.5, 2.55, mat); bx(-5.96, 5.96, -1.12, 1.12, .1, .15, 'wood')
            for i in (-1, 1):
                for j in (-1, 1):
                    bx(i * 6.09 - i * .16, i * 6.09, j * 1.22 - j * .16, j * 1.22, .118, 2.48, mat)
                    for h in (.059, 2.541): box((i * 6.0, j * 1.13, h), (.18, .18, .118), 'steel')
                bx(i * 6.09 - i * .12, i * 6.09, -1.06, 1.06, .0, .14, mat); bx(i * 6.09 - i * .12, i * 6.09, -1.06, 1.06, 2.46, 2.58, mat)
            bx(-6.03, -5.99, -1.06, 1.06, .14, 2.46, mat)
            for j in (-1, 1):
                bx(6.0, 6.05, j * .53 - .52, j * .53 + .52, .15, 2.45, mat)
                for o in (.26, .8): cz(.1, 2.5, .017, 'galv', 6.085, j * o); box((6.1, j * (o - .1), 1.1), (.02, .3, .03), 'galv')

# ---------- quay crane: x towards the ship, y along the quay, z up; the middle of its rails is the origin
@model('quay_crane', 'Quay crane', GROUP)
def quay_crane():
    B, TOP, P = 55, 84, 16; BLUE = 'blue'; T = 41 # height of the boom, top of the frame, beam between the legs, where the trolley stands
    with part('Rails', 'Two rails, 30 metres apart, run the whole length of the quay.', (0, 0, -15), 0, [(-15, 0, 0), (15, 0, 0)]):
        prism([(-.09, 0), (.09, 0), (.09, .025), (.015, .05), (.015, .12), (.04, .14), (.04, .19), (-.04, .19), (-.04, .14), (-.015, .12), (-.015, .05), (-.09, .025)], -16, 16, 'steel', 'y')
    with part('Wheel sets', 'Each corner stands on eight wheels, so that the weight is spread over the rail. Motors on the wheel sets roll the crane from bay to bay at 45 m/min.', (0, 0, -8), 1, [(i * 15, j * 9, 0) for i in (-1, 1) for j in (-1, 1)]):
        for k in (-1, 1):
            for w in (-1, 1):
                for e in (-1, 1):
                    with at(0, 0, 0, rz=90): railwheel(k * 1.9 + w * .77 + e * .37, .5, .31, .34, 0)
                box((0, k * 1.9 + w * .77, .82), (.62, 1.2, .5), 'dark', .04)
            box((0, k * 1.9, 1.25), (.75, 2.4, .5), BLUE, .04); motor(.75, k * 1.9, .98, .9, .2, 'castgrey', 'y')
            for w in (-1, 1): cx(-.45, .45, .11, 'steel', k * 1.9 + w * .77, 1.0)
        box((0, 0, 1.75), (1.1, 5.2, .6), BLUE, .05)
        for k in (-1, 1): cx(-.62, .62, .16, 'steel', k * 1.9, 1.42)
    with part('Rail clamps', 'Grip the rail when the crane stands still. In a storm, pins in the quay hold it as well.', (0, 0, -8), 2, [(-15, 0, 0), (15, 0, 0)]):
        for j in (-1, 1): box((j * .22, 0, .4), (.16, .9, .7), 'red', .02)
        box((0, 0, .95), (.8, 1.1, .5), 'yellow', .03); cz(1.2, 1.9, .16, 'steel')
    with part('Buffers', 'Rubber stops that soften the touch between two cranes on the same rails.', (0, 0, 0), 1, [(i * 15, j * 12.6, 0) for i in (-1, 1) for j in (-1, 1)], exi=lambda i: (0, 5 if i[1] > 0 else -5, 0)):
        cy(-.32, .32, .26, 'red', 0, 1.7)
    with part('Legs and portal beams', 'Four legs, 18 metres apart along the quay. Trucks drive through between them in their lanes.', (0, 0, 0), 0):
        for i in (-15, 15):
            for j in (-9, 9): beam((i, j, 2.1), (i, j, B - 1), 1.8, BLUE, 1.6); [flange((i, j, h), 'z', 1.35, BLUE, 24) for h in (P + 8, 40)]
            beam((i, -9.5, P), (i, 9.5, P), 1.7, BLUE, 1.4); beam((i, -11.6, 2.6), (i, 11.6, 2.6), 1.1, BLUE, 1.2); beam((i, -9.5, B - 1.6), (i, 9.5, B - 1.6), 1.5, BLUE, 1.5)
        for j in (-9, 9): beam((-15, j, P), (15, j, P), 1.6, BLUE, 1.2); beam((14.4, j, P + 1), (-14.4, j, B - 3), .85, BLUE, .7)
        for i in range(8): bx(14.15, 14.2, -7 + i * 1.75, -6.1 + i * 1.75, 2.15, 3.1, 'yellow')
    with part('Stairs and lift', 'Zigzag stairs on the outside of a leg. The lift beside them takes the driver up in about a minute.', (0, 13, 0), 1):
        z = 2.4; k = 1
        for i in range(12):
            a, b = (-13.4 if k > 0 else -5.6), (-5.6 if k > 0 else -13.4); y0 = 11.4 + (.55 if k > 0 else -.55)
            for e in (-1, 1): sweep([(a, y0 + e * .4, z), (b, y0 + e * .4, z + 4.35)], rect(.22, .05), 'galv'); cyl((a, y0 + e * .4, z + 1.05), (b, y0 + e * .4, z + 5.4), .025, 'yellow', seg=8); [cyl((a + (b - a) * u, y0 + e * .4, z + 4.35 * u), (a + (b - a) * u, y0 + e * .4, z + 4.35 * u + 1.05), .02, 'yellow', seg=6) for u in (0, .25, .5, .75, 1)]
            for s in range(1, 20): u = s / 20; box((a + (b - a) * u, y0, z + 4.35 * u), (.26, .76, .03), 'galv', 0)
            z += 4.35; box((b + (.6 if k > 0 else -.6), 11.4, z), (1.2, 2.1, .06), 'checker'); k = -k
        for j in (-1, 1): bx(-15.9, -15.7, 11.4 + j * .8 - .1, 11.4 + j * .8 + .1, 1.2, B - 1, 'galv')
        box((-15.0, 11.4, 5.4), (1.3, 1.5, 2.3), 'yellow', .04); bx(-14.36, -14.33, 10.9, 11.9, 4.5, 6.4, 'glass')
    with part('Cable reel', "Winds up the crane's own 6.6 kV supply cable, which lies in a channel along the quay.", (-14, 0, 0), 1):
        with at(-17.2, 4.8, 7):
            for e in (-.3, .3): torus((e, 0, 0), 'x', 2.6, .09, 'yellow', 56, 8); torus((e, 0, 0), 'x', 1.0, .07, 'yellow', 40, 8); [cyl((e, math.cos(t) * .3, math.sin(t) * .3), (e, math.cos(t) * 2.6, math.sin(t) * 2.6), .05, 'yellow', seg=8) for t in [q * PI / 5 for q in range(10)]]
            for i in range(9): torus((0, 0, 0), 'x', 1.15 + i * .13, .06, 'cblack', 56, 8)
            cx(-.5, .9, .3, 'dark'); box((.75, 0, -.2), (.5, .9, 1.2), 'grey', .03)
            pipe([(0, 2.15, 0), (0, 2.15, -5.6)], .055, 'cblack'); box((0, 2.15, -5.9), (.5, .5, .6), 'yellow', .03)
    with part('Electrical house', 'Takes in 6.6 kV and holds the transformer that feeds the crane.', (-14, -4, 0), 1, case=True):
        box((-16.75, -4.6, 5.0), (1.7, 3.2, 2.6), 'white', .04)
        for j in (-1, 0, 1): bx(-17.63, -17.6, -4.6 + j * 1.0 - .42, -4.6 + j * 1.0 + .42, 3.9, 6.1, 'lgrey')
        box((-16.75, -4.6, 6.35), (1.9, 3.4, .1), 'grey')
    with part('Trolley girders', 'Two girders carry the trolley rails from the back of the crane to the hinge of the boom.', (0, 0, 14), 4):
        for j in (-3, 3): beam((-36, j, B + .3), (16.6, j, B + .3), 1.9, BLUE, 1.1); bx(-36, 16.5, j - .06, j + .06, B + 1.25, B + 1.36, 'steel')
        for i in range(6): beam((-35 + i * 10, -3, B + .3), (-35 + i * 10, 3, B + .3), .7, BLUE, .5)
        for j in (-1, 1): walk((-36, j * 4.2, B + .5), (15, j * 4.2, B + .5), .9, sides=(j,), gap=3)
        for j in (-3, 3): cy(j - .8, j + .8, .32, 'steel', 16.9, B + .3)
    with part('Boom', 'Reaches 71 metres out over the ship. It is hinged at the waterside leg and is raised when a ship arrives or leaves.', (24, 0, 14), 3):
        for j in (-3, 3): beam((17.6, j, B + .3), (86, j, B + .3), 1.8, BLUE, 1.0); bx(17.7, 85.6, j - .06, j + .06, B + 1.2, B + 1.31, 'steel')
        for i in range(8): beam((20 + i * 9.2, -3, B + .3), (20 + i * 9.2, 3, B + .3), .65, BLUE, .5)
        for i in range(7): beam((20 + i * 9.2, -3 if i % 2 else 3, B + .3), (29.2 + i * 9.2, 3 if i % 2 else -3, B + .3), .3, BLUE)
        for j in (-1, 1): walk((18.5, j * 4.1, B + .5), (86, j * 4.1, B + .5), .9, sides=(j,), gap=3)
        beam((86, -3.6, B + .3), (86, 3.6, B + .3), 1.2, BLUE, .8)
    with part('Boom tip pulleys', 'Turn the ropes back that pull the trolley along the boom.', (31, 0, 14), 1):
        for j in (-1.1, 1.1): lathe([(-.1, .08), (-.1, .7), (-.06, .7), (-.03, .62), (.03, .62), (.06, .7), (.1, .7), (.1, .08)], 'dsteel', (87.5, j, B + .3), 'y', 40); box((86.9, j, B + .3), (1.3, .5, .3), 'yellow', .02)
        cy(-1.8, 1.8, .1, 'steel', 87.5, B + .3)
    with part('A-frame', 'Holds up the stays, 84 metres above the quay.', (0, 0, 34), 2):
        for j in (-1, 1): beam((15, j * 9, B + 1.4), (11, j * 3, TOP), 1.35, BLUE, 1.2); beam((11, j * 3, TOP), (-15, j * 9, B + 1.4), .85, BLUE, .75); box((15, j * 9, B + .9), (2.3, 2, .5), BLUE, .04); box((-15, j * 9, B + .9), (1.8, 1.8, .5), BLUE, .04)
        beam((11, -3.6, TOP), (11, 3.6, TOP), 1.25, BLUE, 1.2); beam((13.1, -6.2, 69), (13.1, 6.2, 69), .7, BLUE, .6); walk((11, -3.4, TOP + .75), (11, 3.4, TOP + .75), 1.4)
        ladder((11.9, -4.0, TOP + .6), (15.8, -9.2, B + 2.4))
    with part('Forestays', 'Steel bars that carry the lowered boom. They fold when the boom goes up.', (12, 0, 52), 0):
        for j in (-3, 3):
            for x in (47, 80):
                a, b = V((12.2, j, TOP - .3)), V((x, j, B + 1.9))
                for e in (-.16, .16): sweep([a + V((0, e, 0)), b + V((0, e, 0))], rect(.34, .06), 'dsteel')
                for u in (0, .5, 1): q = a + (b - a) * u; cy(j - .3, j + .3, .24, 'steel', q.x, q.z)
    with part('Backstays', 'Lead the pull of the boom to the back of the crane.', (-12, 0, 52), 0):
        for j in (-3, 3):
            a, b = V((9.8, j, TOP - .3)), V((-17, j, B + 1.9)); sweep([a, b], rrect(.45, .45, .04, n=2), BLUE)
            for q in (a, b): cy(j - .35, j + .35, .28, 'steel', q.x, q.z)
    with part('Aircraft light and wind meter', 'Above 15 metres a second of wind the driver gets a warning. Above about 25 the work stops.', (0, 0, 46), 0):
        cz(TOP + .9, TOP + 4, .05, 'galv', 11, 0); box((11, 0, TOP + 3.4), (.08, 1.8, .08), 'galv'); cz(TOP + 3.44, TOP + 3.8, .11, 'lens_r', 11, .8); cz(TOP + 3.44, TOP + 3.75, .03, 'black', 11, -.8)
        for t in range(3): u = t * 2 * PI / 3; cyl((11, -.8, TOP + 3.75), (11 + math.cos(u) * .3, -.8 + math.sin(u) * .3, TOP + 3.75), .012, 'black', seg=6); ball((11 + math.cos(u) * .32, -.8 + math.sin(u) * .32, TOP + 3.75), .07, 'black')
    with part('Machinery house', 'Protects the winches from salt and rain. Its own small crane lifts out motors for repair.', (-6, 0, 34), 2, case=True):
        x0, x1, w, z0, z1 = -33.5, -18.5, 4.3, B + 1.75, B + 8
        for j in (-1, 1):
            bx(x0, x1, j * w - .08, j * w + .08, z0, z1, 'white')
            for i in range(24): bx(x0 + .4 + i * .62, x0 + .6 + i * .62, j * (w + .08), j * (w + .12), z0 + .2, z1 - .2, 'lgrey', 0)
        for x in (x0, x1): bx(x - .08, x + .08, -w, w, z0, z1, 'white')
        prism([(-w - .3, z1), (w + .3, z1), (w + .3, z1 + .15), (0, z1 + .7), (-w - .3, z1 + .15)], x0 - .3, x1 + .3, 'grey', 'x')
        for i in range(3): box((x0 + 3.2 + i * 4.3, 0, z1 + .85), (1.2, 1.2, .5), 'lgrey', .04)
    with part('House floor', 'Steel floor on the girders, with the winches bolted to it.', (-6, 0, 18), 3):
        bx(-33.4, -18.6, -4.2, 4.2, B + 1.45, B + 1.6, 'checker')
        for i in range(5): bx(-33 + i * 3.5, -32.75 + i * 3.5, -4.1, 4.1, B + 1.3, B + 1.45, BLUE)
    f = B + 1.6
    with part('Hoist winch', 'Lifts up to 65 tonnes under the spreader: at 75 m/min with a full container and 150 m/min empty.', (-6, 0, 21), 3):
        with at(-22.5, 0, f): drum((0, 0, 1.25), 4.6, .75); [box((0, j * 2.65, .62), (1.0, .3, 1.24), 'dark', .03) for j in (-1, 1)]; box((-1.35, 2.1, .8), (1.5, .95, 1.5), 'castblue', .06)
    with part('Hoist motors', 'Two motors of about 500 kW. When a container goes down they make electricity and send it back to the port grid.', (-6, 0, 25), 3):
        for j in (-1.35, .55): motor(-25.6, j, f + .85, 2.2, .55); box((-25.6, j, f + .13), (2, 1.1, .26), 'dark')
    with part('Trolley winch', 'Pulls the trolley along the boom with ropes, at up to 240 m/min.', (-6, 0, 21), 3):
        with at(-29.5, -1.7, f): drum((0, 0, .85), 2.6, .5); [box((0, j * 1.55, .42), (.8, .2, .84), 'dark', .02) for j in (-1, 1)]; motor(-1.35, -.5, .6, 1.3, .32); box((-1.35, -.5, .12), (1.2, .7, .24), 'dark')
    with part('Boom winch', 'Raises the boom in about five minutes. Its brakes hold the boom if the power fails.', (-6, 0, 21), 3):
        with at(-29.5, 2.2, f): drum((0, 0, .85), 2.0, .5); [box((0, j * 1.2, .42), (.8, .2, .84), 'dark', .02) for j in (-1, 1)]; motor(-1.35, 0, .6, 1.3, .32, 'castgrey'); box((-1.35, 0, .12), (1.2, .7, .24), 'dark')
    with part('Drive cabinets', 'Frequency converters set the speed of every motor.', (-6, 0, 25), 3):
        for i in range(6): box((-19.2, -3.1 + i * .95, f + 1.1), (.6, .92, 2.2), 'lgrey', .02); bx(-19.53, -19.5, -3.45 + i * .95, -2.75 + i * .95, f + .3, f + 1.9, 'grey', 0); cx(-19.56, -19.5, .03, 'lens_g', -3.1 + i * .95, f + 2.05)
    with part('Trolley', 'Runs on rails along the boom and carries the ropes and the cabin.', (0, 0, 7), 4):
        for i in (-1, 1):
            box((T + i * 2, 0, B - 1.35), (.55, 7.0, .5), 'dark', .04)
            for j in (-1, 1): lathe([(-.15, .06), (-.15, .3), (.15, .3), (.15, .06)], 'machined', (T + i * 2.4, j * 3, B - .95), 'y', 32); box((T + i * 2, j * 3.4, B - 1.1), (.9, .12, .7), 'dark')
        for j in (-1, 1):
            box((T, j * 2.1, B - 1.35), (6, .5, .6), 'dark', .04)
            for i in (-1, 1): lathe([(-.16, .08), (-.16, .5), (-.1, .5), (-.05, .42), (.05, .42), (.1, .5), (.16, .5), (.16, .08)], 'dsteel', (T + i * .42, j * 1.45, B - 1.2), 'x', 36)
        box((T + 3.6, 2.2, B - 1.55), (2.4, .35, .35), 'dark'); walk((T - 3.4, -3.0, B - 2.2), (T - 3.4, 3.0, B - 2.2), .9)
        for j in (-2.6, 2.6): bx(T - 3.45, T - 3.35, j - .05, j + .05, B - 2.2, B - 1.3, 'dark')
    cabin(T + 4.9, 2.2, B - 1.75, 2.7, 2.2, 2.4, 3, (12, 0, 0), 'Hangs under the trolley and travels with it, about 50 metres up.')
    Z = 30
    with part('Hoist ropes', 'Four steel ropes, each about 30 mm thick, run from the winch over the trolley to the head block.', (0, 0, 0), 2):
        for i in (-1, 1):
            for j in (-1, 1): cyl((T + i * .42, j * 1.45, Z + 2.3), (T + i * .42, j * 1.45, B - 1.7), .05, 'dsteel', seg=10)
    with at(T, 0, 0, rz=90):
        headblock(0, 0, Z + .85, (0, 0, -3)); spreader(0, 0, Z, (0, 0, -7), 2); container(0, 0, Z - 2.62, (0, 0, -13), 2)
    with part('Floodlights', 'Light the ship and the quay, because the work goes on all night.', (0, 0, 0), 2, [(i, j * 9.6, 0) for i in (-9, 0, 9) for j in (-1, 1)], exi=lambda i: (0, 5 if i[1] > 0 else -5, -3)):
        box((0, 0, P - 1.25), (.9, .5, .3), 'dark', .02); bx(-.4, .4, -.2, .2, P - 1.43, P - 1.39, 'lens_w', 0); cz(P - 1.1, P - .82, .05, 'galv')

# ---------- yard crane: x along the stacks, y across them, z up
@model('yard_crane', 'Yard crane', GROUP)
def yard_crane():
    W, H = 12.4, 21.4
    with part('Tyres', 'Eight rubber tyres carry the crane over the yard without rails. To change rows, all wheels turn sideways on the spot.', (0, 0, 0), 0, [(i * 3.7 + e * .82, j * W, 0) for i in (-1, 1) for j in (-1, 1) for e in (-1, 1)], exi=lambda i: (0, 0, -2.7)):
        tyre((0, 0, .75), .75, .6); cy(-.62, .62, .09, 'steel', 0, .75); [box((0, j * .5, .79), (.26, .14, .22), 'dark', .02) for j in (-1, 1)]
    with part('Wheel frames', 'Each holds two wheels and turns in a large bearing.', (0, 0, -1.6), 3, [(i * 3.7, j * W, 0) for i in (-1, 1) for j in (-1, 1)]):
        for j in (-1, 1): box((0, j * .5, 1.12), (2.1, .12, .42), 'yellow', .02)
        box((0, 0, 1.62), (1.5, 1.2, .12), 'yellow', .03); [box((0, j * .5, 1.4), (1.0, .14, .5), 'yellow') for j in (-1, 1)]
        cz(1.68, 1.8, .55, 'steel')
    with part('Travel motors', 'Electric motors with chains drive the wheels at up to 130 m/min.', (0, 0, 0), 1, [(i * 3.7, j * (W + .76), 0) for i in (-1, 1) for j in (-1, 1)], exi=lambda i: (0, 5.4 if i[1] > 0 else -5.4, 1)):
        motor(0, 0, 1.3, .7, .17, 'castgrey')
    with part('Sill beams', 'Join the two legs on each side just above the wheels.', (0, 0, 0), 4, [(0, -W, 0), (0, W, 0)], exi=lambda i: (0, 0, 1.2)):
        box((0, 0, 2.3), (9.6, 1.0, 1.0), 'white', .05)
        for i in (-1, 1): box((i * 4.95, 0, 2.3), (.3, .8, .8), 'red', .06)
    with part('Legs', 'Leave room for six rows of containers and a lane for trucks.', (0, 0, 4.5), 3, [(0, -W, 0), (0, W, 0)]):
        for i in (-1, 1): beam((i * 3.6, 0, 2.8), (i * 3, 0, H - .85), .95, 'white', .8); box((i * 3.6, 0, 2.87), (1.3, 1.0, .12), 'white'); box((i * 3, 0, H - .8), (1.3, 1.0, .12), 'white')
        beam((-3.2, 0, 12), (3.2, 0, 12), .65, 'white', .5)
    with part('Main girders', 'Two beams of 26 metres carry the trolley over the stack.', (0, 0, 9), 2, [(-3, 0, 0), (3, 0, 0)]):
        beam((0, -13.2, H + .05), (0, 13.2, H + .05), 1.5, 'white', .95); bx(-.05, .05, -13, 13, H + .8, H + .9, 'steel')
        for j in (-1, 1): box((0, j * W, H - .72), (1.3, 1.0, .08), 'white')
    with part('End beams', 'Hold the two girders at the right distance.', (0, 0, 9), 2, [(0, -W, 0), (0, W, 0)], exi=lambda i: (0, 3.5 if i[1] > 0 else -3.5, 9)):
        box((0, 0, H), (4.9, .5, .8), 'white', .04)
    with part('Walkways', 'For inspection of the rails and the trolley.', (0, 0, 0), 2, [(-4, 0, 0), (4, 0, 0)], exi=lambda i: (3.5 if i[0] > 0 else -3.5, 0, 9)): walk((0, -12.8, H + .5), (0, 12.8, H + .5), .8)
    with part('Ladder', 'Leads from the sill beam to the walkway, inside a safety cage.', (3.5, -3, 4.5), 2):
        ladder((4.55, -W, 2.9), (4.0, -W, H - 1), .5)
        for i in range(12):
            u = (i + 1.5) / 13.5; q = V((4.55 - .55 * u, -W, 2.9 + (H - 3.9) * u)); torus(q + V((.0, 0, 0)), 'z', .36, .02, 'yellow', 20, 6)
    with part('Power unit housing', 'Keeps the noise of the diesel engine in.', (0, 3, 8), 0, case=True, when=(0, 0.4)):
        y = 14.0
        for j in (-1, 1): bx(-2.5, 2.5, y + j * .95 - .04, y + j * .95 + .04, 2.7, 5.1, 'white')
        for i in (-1, 1): bx(i * 2.5 - .04, i * 2.5 + .04, y - .95, y + .95, 2.7, 5.1, 'white')
        box((0, y, 5.17), (5.2, 2.1, .14), 'grey', .03)
        for i in range(4): bx(-2.2 + i * 1.15, -1.3 + i * 1.15, y + .99, y + 1.03, 2.95, 4.8, 'lgrey'); [bx(-2.1 + i * 1.15, -1.4 + i * 1.15, y + 1.03, y + 1.05, 3.3 + q * .16, 3.36 + q * .16, 'dark', 0) for q in range(7)]
    with part('Base frame', 'Carries the power unit on the sill beam.', (0, 5, 0), 3):
        bx(-2.5, 2.5, 13.05, 14.95, 2.5, 2.66, 'dark'); [bx(i * 1.8 - .1, i * 1.8 + .1, 12.92, 14.6, 2.3, 2.5, 'dark') for i in (-1, 1)]
    with part('Diesel engine', 'Drives the generator. Newer cranes use a cable or a battery instead.', (0, 5, 4), 3, when=(0.3, 1)):
        with at(-.75, 14.0, 2.68):
            box((0, 0, .72), (1.7, .7, .8), 'castgreen', .05); box((0, 0, 1.2), (1.6, .5, .2), 'castdgreen', .04); box((0, 0, .2), (1.6, .5, .3), 'dark', .03)
            for i in range(6): cz(1.3, 1.36, .07, 'steel', -.65 + i * .26); pipe([(-.65 + i * .26, .34, 1.0), (-.65 + i * .26, .5, 1.05)], .04, 'hot')
            cx(-.72, .72, .07, 'hot', .5, 1.08); cx(-1.02, -.88, .34, 'black', 0, .75); box((-1.25, 0, .78), (.16, 1.1, 1.3), 'black', .02); cz(1.12, 1.9, .06, 'hot', .5, .5)
    with part('Generator', 'Makes 440 V for all motors of the crane.', (3, 5, 4), 3, when=(0.3, 1)):
        with at(1.05, 14.0, 2.68): cx(-.72, .72, .46, 'castblue', 0, .62); cx(-.82, -.72, .52, 'castblue', 0, .62); cx(.72, .82, .4, 'dark', 0, .62); box((0, 0, 1.2), (.8, .5, .3), 'grey', .03); [box((i * .45, 0, .1), (.2, .8, .2), 'dark') for i in (-1, 1)]
    with part('Control cabinets', 'Hold the converters for the motors and the computer that steers the crane along its line.', (0, -5, 0), 1):
        for i in range(4): box((-1.8 + i * 1.2, -13.4, 3.7), (1.15, .8, 2.1), 'lgrey', .03); bx(-2.25 + i * 1.2, -1.35 + i * 1.2, -13.83, -13.8, 2.8, 4.6, 'grey', 0)
        bx(-2.5, 2.5, -13.9, -12.92, 2.45, 2.63, 'dark')
    Y = -3; G = H + .9
    with part('Trolley frame', 'Rolls on the two girders, at 70 m/min.', (0, 0, 13), 1):
        for j in (-1, 1): box((0, Y + j * 1.5, G + .72), (7.2, .4, .45), 'dark', .04)
        for i in (-1, 1): box((i * 3, Y, G + .72), (.5, 3.6, .45), 'dark', .04); [lathe([(-.16, .06), (-.16, .33), (-.11, .33), (-.09, .28), (.09, .28), (.11, .33), (.16, .33), (.16, .06)], 'machined', (i * 3, Y + j * 1.4, G + .28), 'x', 32) for j in (-1, 1)]
        for i in (-1.2, 1.2): box((i, Y, G + .72), (.3, 2.7, .3), 'dark')
    with part('Hoist drum', 'Winds up all ropes at the same speed, so that the container stays level.', (0, 0, 17), 0):
        with at(0, Y - .2, G + 1.0, rz=90): drum((0, 0, .72), 3.6, .5); [box((0, j * 2.0, .4), (.7, .2, .8), 'dark', .02) for j in (-1, 1)]
    with part('Hoist motor and gearbox', 'Lifts 41 tonnes at 27 m/min, and an empty spreader twice as fast.', (0, 5, 17), 0):
        box((1.6, Y + 1.0, G + 1.45), (.9, .9, .9), 'castblue', .05); motor(.3, Y + 1.05, G + 1.35, 1.5, .36); box((.3, Y + 1.05, G + .97), (1.4, .7, .06), 'dark')
    cabin(1.3, -5.9, G - 1.3, 1.9, 1.9, 2.1, 3, (0, -6, 4), 'Hangs under the trolley. Many yard cranes are now driven from an office, with cameras.')
    with part('Cabin hanger', 'Joins the cabin to the trolley.', (0, -4, 11), 2):
        for i in (-.7, .7): bx(1.3 + i - .1, 1.3 + i + .1, -5.75, -5.55, G - 1.28, G + .9, 'dark'); bx(1.3 + i - .1, 1.3 + i + .1, -5.75, -4.73, G + .7, G + .9, 'dark')
    Z = 9
    with part('Hoist ropes', 'Eight ropes, spread out at the top, keep the container from swinging.', (0, 0, 3), 2):
        for i in (-1, 1):
            for j in (-1, 1):
                for e in (0, 1): cyl((i * (1.02 + e * .16), Y + j * .42, Z + 1.95), (i * (1.45 + e * .2), Y - .2 + j * .5, G + 1.4), .025, 'dsteel', seg=8)
    headblock(0, Y, Z + .85, (0, 0, 0)); spreader(0, Y, Z, (0, 0, -2.4), 2); container(0, Y, Z - 2.62, (0, 0, -4.6), 2, 'castblue')

# ---------- terminal truck: x forward, the trailer behind it
@model('terminal_truck', 'Terminal truck with trailer', GROUP)
def terminal_truck():
    ax, bx_ = 2.0, -1.35 # front and rear axle; the fifth wheel is at -1.35
    with part('Truck frame', 'Two steel beams that carry everything else.', (0, 0, 0), 0):
        for j in (-1, 1): prism([(-2.35, .62), (2.75, .62), (2.75, .9), (-.2, .9), (-.5, .82), (-2.35, .82)], j * .42 - .05, j * .42 + .05, 'dark', 'y')
        for x in (-2.2, -.6, .6, 2.6): bx(x - .06, x + .06, -.37, .37, .66, .8, 'dark')
    with part('Front axle', 'Steers. It turns so far that the truck can make tight corners.', (0, 0, -1.1), 1):
        cy(-.78, .78, .07, 'castdark', ax, .5); [box((ax, j * .42, .575), (.6, .08, .05), 'dsteel') for j in (-1, 1)]; [cz(.36, .64, .06, 'steel', ax, j * .74) for j in (-1, 1)]; cy(-.7, .7, .022, 'steel', ax - .22, .45)
    with part('Rear axle', 'Drives the truck.', (0, 0, -1.1), 1):
        cy(-.62, .62, .09, 'castdark', bx_, .5); ball((bx_, 0, .5), .2, 'castdark'); cx(bx_ + .1, bx_ + .3, .08, 'steel', 0, .5)
    with part('Front wheels', 'Rubber tyres on steel rims.', (0, 0, 0), 1, [(ax, j * .98, 0) for j in (-1, 1)], exi=lambda i: (0, 1.5 if i[1] > 0 else -1.5, 0)): tyre((0, 0, .5), .5, .3, 'white')
    with part('Rear wheels', 'Two tyres on each side share the load of the trailer.', (0, 0, 0), 1, [(bx_, j * .95, 0) for j in (-1, 1)], exi=lambda i: (0, 1.5 if i[1] > 0 else -1.5, 0)):
        for e in (-.165, .165): tyre((0, e, .5), .5, .28, 'white')
    with part('Diesel engine', 'About 170 kW. Many ports now change to electric trucks.', (0, -.25, 2.0), 3, when=(0.3, 1)):
        with at(1.55, -.2, .92):
            box((0, 0, .3), (.95, .46, .42), 'castgreen', .03); box((0, 0, .56), (.9, .34, .12), 'castdgreen', .03); box((0, 0, .04), (.8, .36, .1), 'dark', .02); cx(.48, .53, .16, 'black', 0, .28); [cz(.62, .66, .035, 'steel', -.35 + i * .14) for i in range(6)]
    with part('Radiator and fan', 'Cools the water of the engine.', (1.7, 0, 1.0), 3, when=(0.3, 1)):
        box((2.5, -.2, 1.25), (.09, .8, .62), 'black', .01); [bx(2.546, 2.556, -.57, .17, .98 + i * .045, 1.0 + i * .045, 'alu', 0) for i in range(12)]
        cx(2.32, 2.36, .05, 'black', -.2, 1.24); [cyl((2.34, -.2, 1.24), (2.34, -.2 + math.cos(t) * .27, 1.24 + math.sin(t) * .27), .03, 'black', seg=6) for t in [k * PI / 3 for k in range(6)]]
    with part('Gearbox and shaft', 'Shifts by itself and drives the rear axle.', (0, 0, -.6), 2):
        cx(.42, .98, .17, 'castgrey', 0, .72, r2=.2); cyl((.42, 0, .7), (bx_ + .32, 0, .52), .045, 'steel'); [cx(x - .05, x + .05, .075, 'dsteel', 0, z) for x, z in ((.36, .695), (bx_ + .38, .525))]
    # The cab stands on the left, beside the bonnet (left is +y when looking forward)
    F = .98
    with part('Cab', 'Room for one person. The driver can walk out through the back door to join the hoses of the trailer.', (0, 1.0, 3.2), 0, case=True, when=(0, 0.4)):
        x0, x1, y0, y1, z1 = .1, 1.95, .12, 1.2, 2.75
        bx(x0, x1, y0, y1, z1 - .08, z1, 'white', .03)
        for x in (x0, x1):
            for y in (y0, y1): bx(x if x == x0 else x - .08, x + .08 if x == x0 else x, y if y == y0 else y - .08, y + .08 if y == y0 else y, F + .04, z1 - .08, 'white')
        for x in (x0 + .03, x1 - .05): bx(x, x + .02, y0 + .08, y1 - .08, 1.75, z1 - .08, 'glass'); bx(x - .01, x + .03, y0 + .08, y1 - .08, F + .04, 1.75, 'white')
        bx(x0 + .08, x1 - .08, y0 + .03, y0 + .05, 1.75, z1 - .08, 'glass'); bx(x0 + .08, x1 - .08, y0 + .02, y0 + .06, F + .04, 1.75, 'white')
        bx(x0 + 1.05, x1 - .08, y1 - .05, y1 - .03, 1.75, z1 - .08, 'glass'); bx(x0 + 1.05, x1 - .08, y1 - .06, y1 - .02, F + .04, 1.75, 'white'); bx(x0 + .98, x0 + 1.05, y1 - .08, y1, F + .04, z1 - .08, 'white')
    with part('Door', 'Opens to the left side.', (0, 2.8, 3.2), 0, when=(0, 0.4)):
        bx(.2, 1.06, 1.12, 1.17, 1.06, 1.72, 'white'); bx(.2, 1.06, 1.12, 1.17, 1.72, 1.78, 'white'); bx(.2, .26, 1.12, 1.17, 1.78, 2.62, 'white'); bx(1.0, 1.06, 1.12, 1.17, 1.78, 2.62, 'white'); bx(.2, 1.06, 1.12, 1.17, 2.58, 2.64, 'white'); bx(.26, 1.0, 1.135, 1.155, 1.78, 2.58, 'glass'); box((.32, 1.2, 1.62), (.14, .04, .04), 'black')
    with part('Cab floor', 'Rests on rubber blocks that take up the shaking.', (0, .6, 1.0), 3):
        bx(.1, 1.95, .12, 1.2, F - .02, F + .03, 'checker'); [cz(.9, F - .02, .05, 'rubber', x, .42) for x in (.3, 1.8)]
    with part("Driver's seat", 'Has air springs and turns round, so that the driver can look back at the trailer.', (0, .6, 1.5), 3, when=(0.3, 1)):
        with at(.62, .66, F + .04): cz(.0, .3, .1, 'black'); box((0, 0, .38), (.46, .46, .14), 'cloth', .04); box((-.21, 0, .74), (.11, .44, .64), 'cloth', .04)
    with part('Steering wheel and dashboard', 'Shows speed, fuel, and the next container to fetch.', (.75, .6, 1.5), 3, when=(0.3, 1)):
        bx(1.62, 1.84, .2, 1.06, 1.45, 1.72, 'plastic', .02); cyl((1.62, .66, 1.5), (1.36, .66, 1.72), .025, 'black'); torus((1.36, .66, 1.72), (-.76, 0, .65), .19, .017, 'black', 32, 8); [cyl((1.36, .66, 1.72), (1.36 + .65 * .18 * math.cos(t) , .66 + .18 * math.sin(t), 1.72 + .76 * .18 * math.cos(t)), .012, 'black', seg=6) for t in (0, 2 * PI / 3, 4 * PI / 3)]; box((1.7, .3, 1.86), (.03, .2, .24), 'black')
    with part('Bonnet', 'Covers the engine and lifts up for service.', (0, -1.0, 3.2), 0, case=True, when=(0, 0.4)):
        bx(.9, 2.62, -.75, .08, 1.66, 1.7, 'white', .015); [bx(.9, 2.62, y, y + .04, 1.0, 1.66, 'white') for y in (-.75, .04)]; bx(.9, .94, -.71, .04, 1.0, 1.66, 'white')
        bx(2.58, 2.62, -.71, .04, 1.52, 1.66, 'white'); [bx(2.58, 2.61, -.71, .04, 1.03 + i * .08, 1.06 + i * .08, 'dark', 0) for i in range(6)]
    with part('Front bumper', 'Thick steel, because trucks in a port also push.', (1.9, 0, 0), 1):
        bx(2.77, 3.0, -1.2, 1.2, .5, .94, 'dark', .04); [bx(3.0, 3.01, -1.15 + i * .3, -1.0 + i * .3, .56, .88, 'yellow', 0) for i in range(8)]
    with part('Headlights', 'On all the time, day and night.', (2.7, 0, .4), 2, [(0, -.92, 0), (0, .92, 0)]):
        box((2.88, 0, 1.03), (.14, .3, .17), 'black', .015); bx(2.95, 2.96, -.12, .12, .97, 1.09, 'lens_w', 0)
    with part('Exhaust', 'Leads the exhaust gas away above the cab.', (0, -1.6, 3.2), 1):
        cz(1.75, 2.4, .1, 'stainless', .75, -.62); cz(2.4, 3.0, .045, 'stainless', .75, -.62); cz(1.2, 1.75, .045, 'stainless', .75, -.62)
    with part('Fuel tank', 'Holds enough for about two shifts.', (0, -1.7, 0), 1):
        box((.45, -.82, .66), (.95, .5, .46), 'alu', .06); cz(.88, .94, .05, 'black', .7, -.82); [bx(x - .025, x + .025, -1.085, -.55, .42, .9, 'steel') for x in (.15, .75)]
    with part('Battery box', 'Starts the engine and feeds the lights.', (0, 1.7, 0), 1):
        box((.45, .82, .64), (.8, .46, .4), 'black', .03); bx(.1, .8, 1.05, 1.07, .5, .8, 'plastic', 0)
    with part('Lift cylinders', 'Raise the front of the trailer, so that the truck can drive off with it without winding up its legs.', (0, 0, 1.3), 3, [(0, -.25, 0), (0, .25, 0)]):
        cyl((-.55, 0, .86), (-1.02, 0, .98), .05, 'yellow'); cyl((-1.02, 0, .98), (-1.22, 0, 1.03), .03, 'machined')
    with part('Fifth wheel', 'A greased plate with a lock. The pin of the trailer turns in it.', (0, 0, 2.2), 2):
        prism([(-1.85, -.4), (-1.0, -.45), (-.95, -.2), (-.95, .2), (-1.0, .45), (-1.85, .4), (-1.85, .1), (-1.45, .06), (-1.45, -.06), (-1.85, -.1)], 1.06, 1.12, 'dsteel', 'z'); [bx(-1.6, -1.1, j - .04, j + .04, .92, 1.06, 'dsteel') for j in (-.34, .34)]
    with part('Beacon', 'Flashes while the truck moves.', (0, 1.0, 4.2), 3): cz(2.76, 2.8, .09, 'black', 1.0, .66); lathe([(2.8, 0), (2.8, .075), (2.9, .07), (2.95, .04), (2.96, 0)], 'lens_a', (1.0, .66, 0), 'z', 24)
    # Trailer: its pin sits in the fifth wheel
    R = -9.0; S0 = 1.14
    with moved(x=-5.5, order=0):
        with part('Trailer frame', 'Open frame without a floor. The container only rests on its corners.', (0, 0, 0), 0):
            for j in (-.5, .5): prism([(-12.9, S0), (-.7, S0), (-.7, S0 + .34), (-12.9, S0 + .34)], j - .1, j + .1, 'red', 'y')
            for x in (-12.7, -9.8, -6.8, -3.8, -.85): bx(x - .15, x + .15, -1.2, 1.2, S0 + .18, S0 + .42, 'red', .015)
            cz(S0 - .1, S0, .045, 'steel', -1.35); bx(-1.7, -1.0, -.4, .4, S0, S0 + .05, 'red')
        with part('Corner guides', 'Lead the container into place, so that the crane driver does not need to aim to the centimetre.', (0, 0, 1.6), 1, [(x, j * 1.33, 0) for x in (-12.35, -1.2) for j in (-1, 1)], exi=lambda i: (0, 1.1 if i[1] > 0 else -1.1, 1.3)):
            bx(-.42, .42, -.05, .05, S0 + .15, S0 + .75, 'yellow', .015); [bx(x - .04, x + .04, -.14, .05, S0 + .16, S0 + .4, 'yellow') for x in (-.3, .3)]
        with part('Trailer axles', 'Two axles on leaf springs.', (0, 0, -1.2), 1, [(-11.7, 0, 0), (-10.5, 0, 0)]):
            cy(-.62, .62, .075, 'castdark', 0, .5)
            for j in (-1, 1): [box((0, j * .45, .6 + i * .035), (1.0 - i * .12, .08, .03), 'dsteel', 0) for i in range(5)]
        with part('Trailer wheels', 'Eight tyres carry the back of the container.', (0, 0, 0), 1, [(x, j * .95, 0) for x in (-11.7, -10.5) for j in (-1, 1)], exi=lambda i: (0, 1.7 if i[1] > 0 else -1.7, 0)):
            for e in (-.165, .165): tyre((0, e, .5), .5, .28, 'white')
        with part('Spring hangers', 'Hold the springs under the frame.', (0, 0, -.45), 1):
            for j in (-.45, .45):
                for x in (-12.3, -11.1, -9.9): bx(x - .06, x + .06, j - .06, j + .06, .82, S0, 'dark')
        with part('Support legs', 'Hold up the front when no truck is coupled.', (0, 0, -.8), 1, [(-3.6, -.62, 0), (-3.6, .62, 0)], exi=lambda i: (0, 1.0 if i[1] > 0 else -1.0, -.45)):
            bx(-.08, .08, -.01, .15, .45, S0 + .1, 'steel'); bx(-.05, .05, .02, .12, .15, .5, 'dsteel'); box((0, .07, .13), (.3, .3, .04), 'steel')
        with part('Rear lights', 'Brake lights, joined to the truck by a coiled cable.', (-1.1, 0, 0), 1, [(0, -.85, 0), (0, .85, 0)]):
            box((-12.93, 0, S0 + .2), (.07, .4, .16), 'black', .01); bx(-12.98, -12.965, -.17, .02, S0 + .14, S0 + .26, 'lens_r', 0); bx(-12.98, -12.965, .04, .17, S0 + .14, S0 + .26, 'lens_a', 0)
        container(-6.79, 0, S0 + .43, (0, 0, 3.6), 1, 'castred')
