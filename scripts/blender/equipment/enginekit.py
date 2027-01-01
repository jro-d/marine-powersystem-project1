"""Machines and fittings of the engine room that stand there several times and are seen from an arm's length: pumps, valves, starter drawers,
fans, the hoist of the crane, covers of tanks, and the spare parts of the main engine.

All are in engine_kit.glb, each as its own node. What is 'white' takes the colour of the place (src/vessel/walk-parts.ts). Metres, z up.
Machines stand on z = 0 along x; doors, drawers and covers look to +x with their face at x = 0."""
import math
from mathutils import Vector as V
from kit import add, bx, cx, cy, cz, cyl, lathe, prism, sweep, circ, torus, rrect, rect, bolt, bolts, pipe, part, handwheel, gland, box, ball, frame, eyebolt
from deck import fitting
from walkkit import dial

P = 'white'
NAMES = ['pump', 'vpump', 'valve', 'drawer', 'manway', 'glasscock', 'fan', 'hoist', 'hook', 'compressor', 'incinerator', 'piston', 'cover', 'exvalve', 'grille', 'ahudoor', 'plate']
AT = {n: i * 8. for i, n in enumerate(NAMES)}

def motor(o, d, l, r, mat='castblue', box_up=(0, 0, 1)):
    """Electric motor from o along d, its fan at o: a finned body, end shields, fan cover with slots, terminal box."""
    o = V(o); d, u, w = (V(a).normalized() for a in frame(d)[:3]); up = V(box_up)
    cyl(o + d * l * .2, o + d * l * .92, r * .86, mat, seg=40); cyl(o + d * l * .9, o + d * l, r * .97, mat, seg=40, ch=.006); cyl(o + d * l * .18, o + d * l * .22, r * .97, mat, seg=40, ch=.004)
    lathe([(0, 0), (0, r * .8), (l * .03, r * .94), (l * .18, r * .94), (l * .18, 0)], mat, tuple(o), tuple(d), 40, ch=0)
    for k in (.25, .42, .59, .74): torus(tuple(o - d * .001), tuple(d), r * k, r * .018, 'cblack', 30, 4)
    for i in range(28):
        a = math.tau * (i + .5) / 28; n = u * math.cos(a) + w * math.sin(a)
        if n.dot(up) > .82: continue
        c = o + n * r * .92; sweep([c + d * l * .23, c + d * l * .9], rect(r * .14, r * .03), mat, up=tuple(n))
    c = o + up * r * 1.02 + d * l * .55; s = d.cross(up); e = [(a, b) for a in (-1, 1) for b in (-1, 1)]
    q = [c + d * a * l * .15 + s * b * r * .4 + up * h * r * .2 for h in (-1, 1) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    add(q, [[0, 3, 2, 1], [4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]], mat); gland(tuple(c + s * r * .4), tuple(s), r * .09)

def rim(o, d, r, t=.03, bore=0, n=8, mat=P):
    o = V(o); d = V(d).normalized(); cyl(o, o + d * t, r, mat, seg=32, ch=.003); bolts(tuple(o + d * t), tuple(d), r * .82, n, min(.014, r * .09), 'galv', 180 / n, 360 + 180 / n)

@fitting('engine_kit', detail=.85, least=.002, tris=150000, move={n: (n + '$', (x, 0, 0)) for n, x in AT.items()})
def engine_kit():
    x = AT['pump']
    with part('pump'): # 1.2 long: motor, coupling under its guard, and the pump whose outlet looks up at x = .35, .95 high
        for s in (-1, 1): bx(x - .6, x + .6, s * .2 - .035, s * .2 + .035, 0, .12, 'dark', .004)
        for u in (-.58, .0, .58): bx(x + u - .02, x + u + .02, -.2, .2, .03, .11, 'dark', .003)
        bx(x - .6, x + .6, -.24, .24, .12, .14, 'dark', .003)
        for u in (-.5, .5): [bolt((x + u, s * .21, .14), 'z', .013, 'galv') for s in (-1, 1)]
        motor((x - .56, 0, .42), (1, 0, 0), .5, .21); [bx(x + u - .05, x + u + .05, s * .13 - .035, s * .13 + .035, .14, .28, 'castblue', .006) for u in (-.37, -.14) for s in (-1, 1)]
        cx(x - .06, x + .2, .028, 'stainless', z=.42, seg=16); cx(x + .02, x + .1, .07, 'cast', z=.42, seg=24); lathe([(0, .1), (.16, .1)], 'yellow', (x - .02, 0, .42), 'x', 28, 0, 360, ch=0); cx(x - .02, x - .012, .1, 'yellow', z=.42, seg=28, ch=0); bx(x + .01, x + .11, -.09, .09, .14, .36, 'yellow', .004)
        lathe([(0, 0), (0, .09), (.05, .1), (.07, .17), (.1, .17), (.1, .0)], P, (x + .14, 0, .42), 'x', 36, ch=.004); cx(x + .24, x + .46, .225, P, z=.42, seg=44, ch=.03); torus((x + .35, 0, .42), 'x', .19, .075, P, 44, 14); bolts((x + .24, 0, .42), (-1, 0, 0), .19, 10, .011, 'galv')
        lathe([(0, .17), (.05, .12), (.1, .1), (.13, .1), (.13, 0)], P, (x + .46, 0, .42), 'x', 32, ch=0); rim((x + .57, 0, .42), (1, 0, 0), .15)
        lathe([(0, .13), (.1, .1), (.28, .09), (.28, 0)], P, (x + .35, 0, .62), 'z', 30, ch=0); rim((x + .35, 0, .9), (0, 0, 1), .15, .04); bx(x + .27, x + .43, -.13, .13, .14, .24, P, .006)
        cy(-.27, -.2, .011, 'brass', x=x + .41, z=.5, seg=10); dial((x + .41, -.3, .58), (0, -1, 0), .05); cz(.5, .54, .01, 'brass', x=x + .41, y=-.28, seg=8); bx(x - .2, x - .1, -.2, -.198, .4, .46, 'stainless', 0)
    x = AT['vpump']
    with part('vpump'): # 3.1 high sea water pump: inlet and outlet look to -y at .65, the motor stands on top
        lathe([(0, 0), (0, .75), (.05, .75), (.07, .66), (.2, .58), (.2, 0)], 'dark', (x, 0, 0), 'z', 48, ch=.004); bolts((x, 0, .05), 'z', .7, 12, .02, 'galv')
        lathe([(0, 0), (0, .5), (.1, .56), (.75, .56), (.9, .48), (.9, 0)], P, (x, 0, .2), 'z', 52, ch=.006); torus((x, 0, .65), 'z', .47, .17, P, 52, 16)
        cy(-.66, -.3, .25, P, x=x, z=.65, seg=36); cy(-.7, -.66, .36, P, x=x, z=.65, seg=40); bolts((x, -.7, .65), (0, -1, 0), .31, 12, .016, 'galv')
        cz(1.1, 1.14, .62, P, x=x, seg=48); cz(1.145, 1.185, .62, P, x=x, seg=48); bolts((x, 0, 1.185), 'z', .56, 16, .017, 'galv')
        for i in range(4): a = math.tau * (i + .5) / 4; c = V((x + .36 * math.cos(a), .36 * math.sin(a), 0)); sweep([c + V((0, 0, 1.18)), c + V((0, 0, 1.68))], rect(.14, .05), P, up=(math.cos(a), math.sin(a), 0))
        cz(1.18, 1.72, .05, 'stainless', x=x, seg=20); cz(1.36, 1.52, .13, 'cast', x=x, seg=28); cz(1.66, 1.72, .5, P, x=x, seg=44, ch=.005); bolts((x, 0, 1.72), 'z', .46, 8, .014, 'galv')
        motor((x, 0, 3.1), (0, 0, -1), 1.38, .46, box_up=(-1, 0, 0)); eyebolt((x + .3, .1, 2.9), .05); [cy(-.6 - .0, -.5, .012, 'brass', x=x + .25, z=.95, seg=8)]; dial((x + .25, -.63, 1.02), (0, -1, 0), .06)
    x = AT['valve']
    with part('valve'): # on an upright pipe with a radius of .09: 0 is its middle, the wheel is drawn separately .42 above
        lathe([(-.16, 0), (-.16, .16), (-.135, .16), (-.13, .105), (-.06, .135), (.06, .135), (.13, .105), (.135, .16), (.16, .16), (.16, 0)], P, (x, 0, 0), 'z', 32, ch=.003)
        for s in (-1, 1): bolts((x, 0, s * .135), (0, 0, -s), .135, 8, .009, 'galv', 22.5, 382.5)
        lathe([(0, .07), (.05, .062), (.09, .062), (.09, .1), (.11, .1), (.11, 0)], P, (x, 0, .12), 'z', 24, ch=.002); cz(.233, .252, .1, P, x=x, seg=24); bolts((x, 0, .252), 'z', .083, 6, .008, 'galv')
        for s in (-1, 1): sweep([V((x + s * .05, 0, .25)), V((x + s * .045, 0, .34)), V((x + s * .015, 0, .385))], rect(.018, .026), P)
        cz(.375, .4, .026, 'brass', x=x, seg=12); cz(.2, .48, .011, 'stainless', x=x, seg=10)
    x = AT['drawer']
    with part('drawer'): # front of a motor starter, .72 wide and .56 high; 0 is its middle on the face of the cabinet
        prism(rrect(.72, .55, .012, 0, 0, 3), x, x + .02, P, 'x', ch=.003)
        cyl((x + .02, -.27, .12), (x + .03, -.27, .12), .045, 'cblack', seg=28); cyl((x + .03, -.27, .12), (x + .055, -.27, .12), .03, 'cred', seg=20, ch=.003); bx(x + .055, x + .07, -.277, -.263, .07, .17, 'cred', .003)
        for i, m in enumerate(('cgreen', 'corange', 'cred')): cyl((x + .02, .27 - i * .075, .19), (x + .027, .27 - i * .075, .19), .018, 'stainless', seg=16, ch=0); cyl((x + .027, .27 - i * .075, .19), (x + .038, .27 - i * .075, .19), .013, m, seg=16, ch=.002)
        for i, m in enumerate(('cgreen', 'cred')): cyl((x + .02, .27 - i * .075, .1), (x + .026, .27 - i * .075, .1), .019, 'stainless', seg=16, ch=0); cyl((x + .026, .27 - i * .075, .1), (x + .034, .27 - i * .075, .1), .014, m, seg=16, ch=.002)
        bx(x + .02, x + .028, -.06, .04, .1, .2, 'cblack', .003); bx(x + .028, x + .0285, -.05, .03, .11, .19, 'cwhite', 0); cyl((x + .0288, -.01, .115), (x + .0295, .02, .17), .0015, 'cblack', seg=4, ch=0)
        bx(x + .02, x + .022, .03, .27, -.02, .03, 'cwhite', 0); [bx(x + .02, x + .022, -.25, .25, -.1 - i * .024, -.092 - i * .024, 'cblack', 0) for i in range(6)]
        for s in (-1, 1): sweep([V((x + .02, s * .2 - .06, .245)), V((x + .05, s * .2 - .05, .245)), V((x + .05, s * .2 + .05, .245)), V((x + .02, s * .2 + .06, .245))], circ(.006, 8), 'stainless')
        for s in (-1, 1): cyl((x + .02, s * .33, -.24), (x + .026, s * .33, -.24), .012, 'stainless', seg=12, ch=0); cyl((x + .02, s * .33, .24), (x + .026, s * .33, .24), .012, 'stainless', seg=12, ch=0)
    x = AT['manway']
    with part('manway'): # cover of an opening for a person, .6 across; its frame stands on x = 0
        cx(x, x + .05, .31, P, seg=44, ch=.004); cx(x + .05, x + .056, .3, 'gasket', seg=44, ch=0); cx(x + .056, x + .078, .33, P, seg=44, ch=.004); bolts((x + .078, 0, 0), 'x', .295, 16, .013, 'galv')
        for s in (-1, 1): sweep([V((x + .075, s * .13 - .06, 0)), V((x + .12, s * .13 - .05, 0)), V((x + .12, s * .13 + .05, 0)), V((x + .075, s * .13 + .06, 0))], circ(.009, 10), 'galv')
        bx(x + .078, x + .08, -.07, .07, .09, .15, 'stainless', 0)
    x = AT['glasscock']
    with part('glasscock'): # end of a level glass, which goes up from here at x = .12
        cx(x, x + .012, .045, P, seg=20, ch=.002); bolts((x + .012, 0, 0), 'x', .034, 4, .005, 'galv'); cx(x + .012, x + .12, .014, 'brass', seg=12); cz(-.03, .045, .024, 'brass', x=x + .12, seg=6, ch=.002); ball((x + .12, 0, 0), .026, 'brass', 14); cy(-.055, .0, .009, 'brass', x=x + .07, seg=8); bx(x + .06, x + .08, -.06, -.052, -.05, .012, 'cred', .002)
    x = AT['fan']
    with part('fan'): # takes in air from +x: a round casing with a radius of .85, its blades and a guard; 0 is the wall of the air box
        cyl((x, 0, 0), (x + .9, 0, 0), .85, P, seg=64, ri=.82, ch=.004)
        for u in (0, .42, .87): cyl((x + u, 0, 0), (x + u + .03, 0, 0), .91, P, seg=64, ri=.84, ch=.003)
        for u in (.03, .84): bolts((x + u, 0, 0), (1 if u < .1 else -1, 0, 0), .885, 20, .011, 'galv')
        cx(x + .01, x + .02, .82, 'cblack', seg=48, ch=0); cx(x + .1, x + .55, .24, 'castblue', seg=36, ch=.01); lathe([(0, .2), (.12, .18), (.2, .1), (.23, 0)], 'cast', (x + .55, 0, 0), 'x', 32, ch=0)
        for i in range(8):
            a = math.tau * i / 8; d = V((0, math.cos(a), math.sin(a))); n = V((0, -d.z, d.y)); o = V((x + .62, 0, 0)); e = V((1, 0, 0))
            q = [o + d * .17 + n * .1 + e * .07, o + d * .17 - n * .1 - e * .07, o + d * .5 - n * .16 - e * .05, o + d * .8 - n * .15 - e * .025, o + d * .8 + n * .15 + e * .025, o + d * .5 + n * .16 + e * .05]
            add(q + [p + e * .012 for p in q], [[0, 1, 2, 3, 4, 5], [11, 10, 9, 8, 7, 6]] + [[j, j + 6, (j + 1) % 6 + 6, (j + 1) % 6] for j in range(6)], 'alu')
        for r in [.1 + .075 * i for i in range(10)]: torus((x + .9, 0, 0), 'x', r, .005, 'galv', 48, 5)
        for i in range(4): a = math.pi * i / 4; cyl((x + .895, -.84 * math.cos(a), -.84 * math.sin(a)), (x + .895, .84 * math.cos(a), .84 * math.sin(a)), .008, 'galv', seg=8, ch=0)
        bx(x + .45, x + .75, -.14, .14, .86, 1.0, 'cwhite', .006); gland((x + .6, -.14, .93), (0, -1, 0), .018)
    x = AT['hoist']
    with part('hoist'): # trolley of a crane, 1.4 long over its two girders (x = -.6 and .6); 0 is the top of the girders
        for s in (-1, 1):
            bx(x + s * .6 - .05, x + s * .6 + .05, -.55, .55, .1, .22, P, .005); [cx(x + s * .6 - .06, x + s * .6 + .06, .1, 'cast', y=v, z=.1, seg=28) for v in (-.4, .4)]
        bx(x - .6, x + .6, -.5, -.42, .12, .2, P, .004); bx(x - .6, x + .6, .42, .5, .12, .2, P, .004); bx(x - .6, x + .6, -.5, .5, .2, .22, 'dark', .003)
        cx(x - .36, x + .3, .17, 'dsteel', y=0, z=.42, seg=36); [torus((x - .34 + i * .026, 0, .42), 'x', .174, .0125, 'steel', 32, 6) for i in range(24)]; [cx(x + u - .015, x + u + .015, .24, P, z=.42, seg=36) for u in (-.37, .31)]
        for u in (-.4, .34): prism([(-.26, .22), (.26, .22), (.1, .52), (-.1, .52)], x + u - .015, x + u + .015, P, 'x', ch=.003)
        box((x + .46, 0, .42), (.2, .34, .36), P, .02); motor((x + .44, .44, .42), (0, -1, 0), .36, .13); box((x - .5, -.1, .4), (.14, .5, .34), 'gplastic', .01)
    x = AT['hook']
    with part('hook'): # block with its hook; the two ropes come down to z = 0
        for s in (-1, 1): bx(x - .17, x + .17, s * .075 - .01, s * .075 + .01, -.42, .06, P, .008); cy(s * .085, s * .1, .05, 'galv', x=x, z=-.16, seg=6)
        cy(-.05, .05, .14, 'cast', x=x, z=-.14, seg=36); [torus((x, s * .03, -.14), 'y', .14, .014, 'steel', 32, 6) for s in (-1, 1)]; cz(-.52, -.38, .05, 'dsteel', x=x, seg=18); cz(-.4, -.35, .075, 'galv', x=x, seg=6)
        n = 22; pts = []; rad = []
        for i in range(n):
            t = i / (n - 1); a = math.radians(100 - 290 * t); pts.append(V((x + .115 * math.cos(a), 0, -.66 + .115 * math.sin(a)))); rad.append(.032 + .014 * math.sin(math.pi * min(1, t * 1.25)) if t < .8 else .034 * (1 - t) / .2 + .008)
        for a, b, r0, r1 in zip(pts, pts[1:], rad, rad[1:]): cyl(a, b, r0, 'dsteel', r2=r1, seg=14, ch=0)
        for p, r in zip(pts, rad): ball(tuple(p), r, 'dsteel', 14)
        cyl((x - .07, 0, -.53), (x + .1, 0, -.66), .008, 'galv', seg=8)
    x = AT['compressor']
    with part('compressor'): # cooling compressor and its motor on one bed, 2.3 long: motor from -1.15 to -.05, compressor to 1.15
        bx(x - 1.2, x + 1.2, -.3, .3, 0, .12, 'dark', .005); motor((x - 1.15, 0, .5), (1, 0, 0), .98, .29); [bx(x + u - .07, x + u + .07, s * .2 - .05, s * .2 + .05, .12, .28, 'castblue', .006) for u in (-.85, -.4) for s in (-1, 1)]
        cx(x - .18, x + .02, .05, 'stainless', z=.5, seg=16); bx(x - .15, x - .02, -.2, .2, .12, .74, 'yellow', .02)
        box((x + .52, 0, .47), (1.0, .5, .5), P, .05); cx(x + .0, x + .05, .21, P, z=.48, seg=32); cx(x + 1.01, x + 1.05, .2, P, z=.48, seg=32); bolts((x + 1.05, 0, .48), 'x', .165, 8, .012, 'galv')
        for u in (.25, .55, .85):
            for s in (-1, 1):
                with_d = V((0, s * .55, 1)).normalized(); o = V((x + u, s * .1, .66)); cyl(o, o + with_d * .22, .115, P, seg=28, ch=.004); cyl(o + with_d * .22, o + with_d * .27, .135, P, seg=28, ch=.006); bolts(tuple(o + with_d * .27), tuple(with_d), .11, 6, .01, 'galv')
        pipe([(x + .25, 0, .86), (x + .25, 0, 1.06), (x + .95, 0, 1.06), (x + .95, 0, .7)], .035, 'galv', .08, 16, 6); [bx(x + u - .09, x + u + .09, -.256, -.25, .32, .5, 'stainless', .002) for u in (.3, .75)]; cy(-.262, -.25, .05, 'pane', x=x + .525, z=.34, seg=24); cy(-.258, -.25, .065, 'brass', x=x + .525, z=.34, seg=24)
        for i in range(2): dial((x + .15 + i * .16, -.27, .68), (0, -1, 0), .055)
    x = AT['incinerator']
    with part('incinerator'): # 2.6 long, 2.2 deep, 2.3 high; its door looks to -y
        bx(x - 1.3, x + 1.3, -1.08, 1.08, 0, .12, 'dark', .005); box((x, 0, 1.2), (2.56, 2.1, 2.16), P, .03)
        for u in (-1.28, -.4, .5, 1.28): bx(x + u - .03, x + u + .03, -1.08, 1.08, .12, 2.3, P, .004)
        for z in (.35, 2.1): bx(x - 1.3, x + 1.3, -1.07, 1.07, z - .025, z + .025, P, .004)
        bx(x - .87, x + .25, -1.11, -1.04, .68, 1.82, 'castdark', .012); bx(x - .8, x + .18, -1.19, -1.11, .75, 1.75, 'castdark', .03); cy(-1.2, -1.185, .09, 'hot', x=x - .31, z=1.45, seg=28); cy(-1.215, -1.19, .12, 'dsteel', x=x - .31, z=1.45, seg=28, ri=.085)
        for z in (.95, 1.55): cz(z - .09, z + .09, .03, 'dsteel', x=x - .86, y=-1.17, seg=16); bx(x - .86, x - .55, -1.205, -1.18, z - .035, z + .035, 'dsteel', .004)
        bx(x + .1, x + .3, -1.22, -1.17, 1.2, 1.27, 'dsteel', .006); cy(-1.34, -1.2, .016, 'dsteel', x=x + .14, z=1.235, seg=12); handwheel((x + .14, -1.34, 1.235), (0, -1, 0), .11, 'red')
        cy(-1.3, -1.05, .19, 'castblue', x=x + .87, z=1.55, seg=32, ch=.02); box((x + .87, -1.2, 1.24), (.3, .24, .26), 'castblue', .02); pipe([(x + .87, -1.3, 1.24), (x + .87, -1.38, 1.24), (x + .87, -1.38, .3), (x + .87, -1.1, .3)], .018, 'copper', .05, 10, 5); box((x + .87, -1.12, .75), (.5, .12, .55), 'lgrey', .01)
        for i, m in enumerate(('cgreen', 'cred', 'corange')): cyl((x + .74 + i * .13, -1.18, .9), (x + .74 + i * .13, -1.2, .9), .022, m, seg=14, ch=.002)
        bx(x + .72, x + 1.02, -1.184, -1.18, .68, .82, 'cblack', 0); cz(2.28, 2.36, .36, 'castdark', x=x + .5, y=.2, seg=36)
    x = AT['piston']
    with part('piston'): # spare piston 3.1 high: rod, skirt, crown with its rings. Its stand is drawn by the code
        cz(.1, .2, .26, 'machined', x=x, seg=36); cz(.2, 2.5, .13, 'machined', x=x, seg=40); bolts((x, 0, .2), 'z', .2, 8, .016, 'galv'); lathe([(0, .13), (.08, .2), (.12, .3), (.12, 0)], 'machined', (x, 0, 2.44), 'z', 40, ch=0)
        cz(2.56, 2.78, .41, 'cast', x=x, seg=60, ch=.006); cz(2.78, 3.06, .405, 'castdark', x=x, seg=60, ch=.02); lathe([(0, .38), (.03, .3), (.05, .0)], 'castdark', (x, 0, 3.06), 'z', 48, ch=0)
        for z in (2.81, 2.865, 2.92, 2.975): cz(z, z + .026, .42, 'machined', x=x, seg=60, ch=.002)
        for z in (2.62, 2.7): cz(z, z + .03, .414, 'bronze', x=x, seg=60, ch=.002)
    x = AT['cover']
    with part('cover'): # spare cylinder cover 1.6 across
        lathe([(0, 0), (0, .62), (.1, .74), (.14, .8), (.42, .8), (.5, .74), (.6, .7), (.6, 0)], P, (x, 0, 0), 'z', 64, ch=.008); cz(.6, .78, .34, 'castdark', x=x, seg=44, ch=.01); cz(.78, .82, .24, 'machined', x=x, seg=40)
        for i in range(8):
            a = math.tau * (i + .5) / 8; u, v = x + .6 * math.cos(a), .6 * math.sin(a); cz(.56, .605, .085, 'castdark', x=u, y=v, seg=24); cz(.6, .86, .045, 'steel', x=u, y=v, seg=16); cz(.66, .74, .075, 'galv', x=u, y=v, seg=6, ch=.004)
        for i in range(3): a = math.tau * i / 3 + .2; u, v = x + .44 * math.cos(a), .44 * math.sin(a); cz(.6, .7, .055, 'machined', x=u, y=v, seg=20); cz(.7, .78, .03, 'brass', x=u, y=v, seg=6)
        for s in (-1, 1): eyebolt((x + s * .45, -.45 * s * .3, .6), .07)
        cyl((x + .78, 0, .28), (x + .86, 0, .28), .12, P, seg=28); bolts((x + .86, 0, .28), 'x', .095, 8, .01, 'galv')
    x = AT['exvalve']
    with part('exvalve'): # spare exhaust valve 1.6 high, in its housing
        lathe([(0, 0), (0, .3), (.05, .31), (.12, .18), (.25, .085), (.4, .07), (.4, 0)], 'machined', (x, 0, 0), 'z', 44, ch=0); cz(.35, 1.55, .055, 'machined', x=x, seg=24)
        lathe([(0, .17), (.04, .24), (.34, .26), (.4, .2), (.4, 0)], P, (x, 0, .68), 'z', 40, ch=.004); cz(1.08, 1.13, .29, P, x=x, seg=40); bolts((x, 0, 1.13), 'z', .25, 8, .016, 'galv'); cz(1.13, 1.38, .15, 'cast', x=x, seg=32, ch=.01); cz(1.38, 1.42, .2, 'cast', x=x, seg=32); bolts((x, 0, 1.42), 'z', .17, 6, .012, 'galv')
        cyl((x, -.2, .88), (x, -.36, .88), .13, P, seg=28); cyl((x, -.36, .88), (x, -.4, .88), .19, P, seg=32); bolts((x, -.4, .88), (0, -1, 0), .16, 8, .012, 'galv')
    x = AT['grille']
    with part('grille'): # outlet of an air duct, .8 by .6, looks to +x
        for s in (-1, 1): bx(x, x + .03, -.4, .4, s * .3 - .02, s * .3 + .02, P, .003); bx(x, x + .03, s * .4 - .02, s * .4 + .02, -.3, .3, P, .003)
        bx(x, x + .002, -.38, .38, -.28, .28, 'cblack', 0); [prism([(x + .004, z), (x + .026, z - .03), (x + .029, z - .027), (x + .007, z + .003)], -.38, .38, P, 'y', ch=0) for z in [-.22 + i * .055 for i in range(10)]]
        cyl((x + .03, .36, 0), (x + .05, .36, 0), .012, 'cblack', seg=12)
    x = AT['ahudoor']
    with part('ahudoor'): # door panel of an air handling unit, .96 wide and 1.86 high; 0 is its middle
        prism(rrect(.94, 1.84, .02, 0, 0, 3), x, x + .03, P, 'x', ch=.004); prism(rrect(.8, 1.7, .03, 0, 0, 3), x + .03, x + .036, P, 'x', ch=.003)
        for z in (-.6, .6): cyl((x + .03, -.4, z), (x + .05, -.4, z), .03, 'cblack', seg=20); bx(x + .05, x + .066, -.41, -.3, z - .014, z + .014, 'cblack', .004); cz(z - .07, z + .07, .014, 'galv', x=x + .035, y=.465, seg=12)
        cyl((x + .034, .0, .45), (x + .046, .0, .45), .13, 'cblack', seg=32, ri=.105); cyl((x + .036, .0, .45), (x + .04, .0, .45), .106, 'pane', seg=32, ch=0); bx(x + .036, x + .038, -.13, .13, .12, .2, 'cwhite', 0)
    x = AT['plate']
    with part('plate'): # name plate .24 by .14 that looks to +x
        bx(x, x + .003, -.12, .12, -.07, .07, 'stainless', .001); [bx(x + .003, x + .0035, -.1, .1 - (i % 3) * .03, .04 - i * .022, .047 - i * .022, 'cblack', 0) for i in range(5)]; [cyl((x + .003, a * .108, b * .058), (x + .005, a * .108, b * .058), .004, 'steel', seg=6, ch=0) for a in (-1, 1) for b in (-1, 1)]
