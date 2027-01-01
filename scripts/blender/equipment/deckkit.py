"""Parts of the open deck that somebody on the walk passes at an arm's length: brackets and clamps of the hatches, feet of the lashing
bridges, sockets for refrigerated containers, the bunker station, air conditioning units and the winch of the accommodation ladder.

All are in deck_kit.glb, each as its own node. Brackets, feet and sockets look to +x; the bunker station and the machines lie along x with
-y outboard. What is 'white' takes the colour of the place (src/vessel/walk-parts.ts). Metres, z up, standing on z = 0."""
import math
from mathutils import Vector as V
from kit import add, bx, cx, cy, cz, cyl, lathe, prism, sweep, circ, torus, rrect, bolt, bolts, pipe, part, handwheel, gland, box, rect
from deck import fitting
from walkkit import dial

P = 'white'
NAMES = ['stay', 'cleat', 'shoe', 'ring', 'socket', 'bunker', 'acunit', 'ladderwinch']
AT = {n: i * 8. for i, n in enumerate(NAMES)}

def blind(x, y, z, r):
    """Pipe end closed by a cover with its bolts and a handle; it looks to -y."""
    cy(y - .03, y, r + .11, P, x=x, z=z, seg=36, ch=.003); cy(y - .034, y - .03, r + .09, 'gasket', x=x, z=z, seg=36, ch=0); cy(y - .062, y - .034, r + .11, 'blue', x=x, z=z, seg=36, ch=.004)
    bolts((x, y - .062, z), (0, -1, 0), r + .075, 8, .012, 'galv', 22.5, 382.5); bolts((x, y, z), (0, 1, 0), r + .075, 8, .012, 'galv', 22.5, 382.5)
    sweep([V((x - .07, y - .06, z)), V((x - .07, y - .1, z)), V((x + .07, y - .1, z)), V((x + .07, y - .06, z))], circ(.009, 10), 'galv')

@fitting('deck_kit', detail=.85, least=.002, tris=90000, move={n: (n + '$', (x, 0, 0)) for n, x in AT.items()})
def deck_kit():
    x = AT['stay']
    with part('stay'): # holds up the wall round a hatch: a web that widens to the deck, with a flat bar along its edge
        prism([(x, 0), (x + .25, 0), (x + .25, .07), (x + .075, 1.4), (x, 1.4)], -.006, .006, P, 'y', ch=.001)
        sweep([V((x + .25, 0, 0)), V((x + .25, 0, .07)), V((x + .075, 0, 1.4))], rect(.1, .012), P, up=(0, 1, 0))
    x = AT['cleat']
    with part('cleat'): # clamps a hatch cover to the wall below it: 0 is where the two meet
        bx(x, x + .09, -.05, -.038, -.2, -.1, P, .002); bx(x, x + .09, .038, .05, -.2, -.1, P, .002); cy(-.06, .06, .012, 'galv', x=x + .06, z=-.15, seg=12)
        cz(-.17, .15, .013, 'galv', x=x + .06, seg=12); cz(.1, .125, .032, 'rubber', x=x + .06, seg=16, ch=.004); cz(.125, .135, .034, 'galv', x=x + .06, seg=16); cz(.135, .157, .021, 'galv', x=x + .06, seg=6, ch=.002)
        bx(x, x + .1, -.055, -.022, .07, .098, P, .003); bx(x, x + .1, .022, .055, .07, .098, P, .003); sweep([V((x + .06, 0, -.16)), V((x + .1, 0, -.2)), V((x + .11, 0, -.32))], circ(.01, 10), 'galv')
    x = AT['shoe']
    with part('shoe'): # foot of a lashing bridge post of .7 by .32
        prism(rrect(1.0, .64, .03, x, 0, 3), 0, .03, P, 'z', ch=.004)
        for s in (-1, 1):
            for v in (-.2, .2): prism([(s * .16, .03), (s * .3, .03), (s * .3, .07), (s * .175, .34), (s * .16, .34)], x + v - .008, x + v + .008, P, 'x', ch=.001)
            prism([(x + s * .35, .03), (x + s * .48, .03), (x + s * .48, .07), (x + s * .365, .34), (x + s * .35, .34)], -.008, .008, P, 'y', ch=.001)
            for u in (-.44, 0, .44): bolt((x + u, s * .265, .03), 'z', .018, 'galv')
        # Where the lashing rods are made fast: a plate with two eyes on each broad side
        for s in (-1, 1):
            for v in (-.17, .17): torus((x + v, s * .2, 1.2), 'x', .05, .017, 'galv', 20, 8); bx(x + v - .035, x + v + .035, s * .16, s * .18, 1.13, 1.27, P, .003)
    x = AT['ring']
    with part('ring'): # foot of a round post with a radius of .22
        cz(0, .03, .4, P, x=x, seg=40, ch=.004); lathe([(0, .22), (0, .236), (.016, .221), (.016, .22)], P, (x, 0, .03), 'z', 32, ch=0); bolts((x, 0, .03), 'z', .345, 8, .016, 'galv', 22.5, 382.5)
        for i in range(8):
            a = math.tau * i / 8; d = V((math.cos(a), math.sin(a), 0)); n = V((-d.y, d.x, 0)); o = V((x, 0, 0)); q = [o + d * r + V((0, 0, h)) for r, h in ((.21, .03), (.36, .03), (.36, .055), (.232, .28), (.21, .28))]
            add([p + n * .006 for p in q] + [p - n * .006 for p in q], [[0, 1, 2, 3, 4], [9, 8, 7, 6, 5]] + [[j, j + 5, (j + 1) % 5 + 5, (j + 1) % 5] for j in range(5)], P)
    x = AT['socket']
    with part('socket'): # two sockets for refrigerated containers, each with its switch and a cap on a hinge; 0 is the middle of the box
        for s in (-1, 1): bx(x - .09, x - .07, s * .28 - .03, s * .28 + .03, -.3, .3, 'galv', .002)
        prism(rrect(.66, .42, .03, 0, 0, 4), x - .07, x + .08, P, 'x', ch=.006); prism(rrect(.62, .38, .025, 0, 0, 4), x + .08, x + .092, P, 'x', ch=.003)
        for v in (-.27, .27): [cyl((x + .092, v, h), (x + .097, v, h), .009, 'galv', seg=8, ch=0) for h in (-.155, .155)]
        for s in (-1, 1):
            o = V((x + .09, s * .15, -.05)); d = V((1, 0, -.35)).normalized(); cyl(o - d * .01, o + d * .075, .062, 'cblack', seg=28, ch=.004); cyl(o + d * .075, o + d * .088, .07, 'cred', seg=28, ch=.004); torus(tuple(o + d * .05), tuple(d), .064, .006, 'cred', 28, 6)
            bx(x + .1, x + .17, s * .15 - .02, s * .15 + .02, .0, .02, 'cblack', .002); cyl((x + .09, s * .15, .1), (x + .115, s * .15, .1), .035, 'cblack', seg=20, ch=.003); bx(x + .115, x + .132, s * .15 - .009, s * .15 + .009, .07, .13, 'cred', .003); cyl((x + .09, s * .15 + .07, .1), (x + .1, s * .15 + .07, .1), .012, 'cgreen', seg=12)
            cz(-.27, -.21, .024, 'brass', x=x, y=s * .15, seg=14); cz(-.62, -.27, .016, 'cblack', x=x, y=s * .15, seg=12, ch=0)
        bx(x + .092, x + .094, -.07, .07, .135, .17, 'cwhite', 0)
    x = AT['bunker']
    with part('bunker'): # where fuel comes on board: three pipe ends over a tray that catches drops
        bx(x - 1.43, x + 1.43, -.94, .94, .01, .03, 'dark', .002)
        for s in (-1, 1): bx(x - 1.43, x + 1.43, s * .94 - .006, s * .94 + .006, 0, .27, P, .002); bx(x + s * 1.43 - .006, x + s * 1.43 + .006, -.94, .94, 0, .27, P, .002); bx(x - 1.46, x + 1.46, s * .94 - .03, s * .94 + .03, .27, .28, 'yellow', .002); bx(x + s * 1.43 - .03, x + s * 1.43 + .03, -.97, .97, .27, .28, 'yellow', .002)
        for u in (-.95, -.32, .32, .95):
            for s in (-1, 1): prism([(s * .946, 0), (s * 1.03, 0), (s * .946, .25)], x + u - .004, x + u + .004, P, 'x', ch=0)
        cz(.03, .1, .035, 'brass', x=x + 1.25, y=-.78, seg=6); cz(.1, .13, .02, 'brass', x=x + 1.25, y=-.78, seg=12)
        # The header, which goes down through the deck at its after end
        pipe([(x + 1.2, .45, .95), (x - 1.15, .45, .95), (x - 1.15, .45, .0)], .14, 'lgrey', .28, 28, 9); cx(x + 1.2, x + 1.225, .21, 'lgrey', y=.45, z=.95, seg=32); cx(x + 1.229, x + 1.254, .21, 'lgrey', y=.45, z=.95, seg=32); bolts((x + 1.254, .45, .95), 'x', .18, 8, .012, 'galv'); cz(.03, .05, .2, 'lgrey', x=x - 1.15, y=.45, seg=28)
        for u in (-.42, 1.02): # supports with a strap over the pipe
            bx(x + u - .05, x + u + .05, .3, .6, .03, .045, 'dark', .002); bx(x + u - .006, x + u + .006, .33, .57, .045, .82, 'dark', .001); bx(x + u - .05, x + u + .05, .44, .46, .045, .8, 'dark', .001); torus((x + u, .45, .95), 'x', .147, .009, 'galv', 32, 6)
            for s in (-1, 1): bolt((x + u + .03, .45 + s * .12, .045), 'z', .012, 'galv')
        for u, r in ((-.8, .115), (0, .115), (.8, .08)):
            X = x + u; lathe([(0, r), (0, r + .03), (.03, r + .006), (.03, r)], 'lgrey', (X, .33, .95), (0, -1, 0), 24, ch=0); cy(-.6, .4, r, 'lgrey', x=X, z=.95, seg=28)
            for y0, y1 in ((.2, .225), (-.18, -.155)): cy(y0, y1, r + .085, 'lgrey', x=X, z=.95, seg=32, ch=.003); bolts((X, y1 if y0 > 0 else y0, .95), (0, 1 if y0 > 0 else -1, 0), r + .055, 8, .011, 'galv', 22.5, 382.5)
            # Gate valve: body, bonnet, yoke, rising spindle and wheel
            lathe([(-.18, 0), (-.18, r + .085), (-.155, r + .085), (-.15, r + .02), (-.07, r + .05), (.07, r + .05), (.15, r + .02), (.155, r + .085), (.18, r + .085), (.18, 0)], 'castgrey', (X, .0, .95), 'y', 32, ch=.003)
            top = .95 + r; lathe([(0, .07), (.06, .065), (.1, .065), (.1, .11), (.125, .11), (.125, 0)], 'castgrey', (X, 0, top), 'z', 24, ch=.002); cz(top + .128, top + .15, .11, 'castgrey', x=X, seg=24); bolts((X, 0, top + .15), 'z', .09, 6, .009, 'galv')
            for s in (-1, 1): sweep([V((X + s * .06, 0, top + .14)), V((X + s * .055, 0, top + .28)), V((X + s * .02, 0, top + .34))], rect(.022, .03), 'castgrey')
            cz(top + .33, top + .37, .035, 'brass', x=X, seg=16); cz(top + .1, top + .5, .013, 'stainless', x=X, seg=12); handwheel((X, 0, top + .39), 'z', .15, 'red')
            cy(-.64, -.6, r + .03, 'lgrey', x=X, z=.95, seg=28, ch=.008); blind(X, -.64, .95, r)
            cz(.95 + r - .01, .95 + r + .09, .009, 'stainless', x=X, y=-.36, seg=10); dial((X, -.36, .95 + r + .15), (0, 1, 0), .055)
            cz(.95 - r - .07, .95 - r, .012, 'brass', x=X, y=-.4, seg=10); cy(-.43, -.37, .011, 'brass', x=X, z=.95 - r - .07, seg=8); cz(.95 - r - .13, .95 - r - .07, .008, 'brass', x=X, y=-.4, seg=8)
        # A small davit lifts the hose over the side
        cz(.0, .025, .2, 'lgrey', x=x - 1.7, y=-.35, seg=28); bolts((x - 1.7, -.35, .025), 'z', .165, 6, .014, 'galv'); cz(.025, .9, .1, 'lgrey', x=x - 1.7, y=-.35, seg=24); cz(.9, .96, .125, 'lgrey', x=x - 1.7, y=-.35, seg=24)
        pipe([(x - 1.7, -.35, .96), (x - 1.7, -.35, 3.5), (x + .1, -.35, 3.75)], .075, 'lgrey', .5, 20, 9); sweep([V((x - 1.7, -.35, 2.5)), V((x - .75, -.35, 3.6))], circ(.03, 12), 'lgrey'); torus((x + .08, -.35, 3.64), 'y', .04, .012, 'galv', 18, 8)
        for s in (-1, 1): cy(-.35 + s * .035 - .008, -.35 + s * .035 + .008, .085, 'castgrey', x=x + .08, z=3.5, seg=24, ch=.003)
        cy(-.385, -.315, .06, 'steel', x=x + .08, z=3.5, seg=24); cz(2.72, 3.45, .007, 'steel', x=x + .14, y=-.35, seg=8, ch=0); cz(2.72, 3.45, .007, 'steel', x=x + .02, y=-.35, seg=8, ch=0); box((x + .08, -.35, 2.66), (.17, .1, .16), 'yellow', .02); torus((x + .08, -.35, 2.5), 'y', .055, .014, 'steel', 20, 8, 200, 500)
    x = AT['acunit']
    with part('acunit'): # cools the accommodation: a cabinet 2.6 wide with two fans on top
        for u in (-.7, .7): bx(x + u - .05, x + u + .05, -1.25, 1.25, 0, .12, 'dark', .004)
        box((x, 0, .99), (1.66, 2.58, 1.7), 'lgrey', .02); bx(x - .87, x + .87, -1.33, 1.33, 1.82, 1.87, 'lgrey', .006)
        for s in (-1, 1): # the coils behind their fins, on both long sides
            bx(x + s * .832, x + s * .838, -1.16, 1.16, .35, 1.68, 'dark', 0); [bx(x + s * .838, x + s * .86, -1.16, 1.16, .36 + i * .055, .366 + i * .055, 'galv', 0) for i in range(24)]
            for v in (-1.17, 0, 1.17): bx(x + s * .83, x + s * .87, v - .025, v + .025, .32, 1.7, 'lgrey', .003)
            for z in (.33, 1.7): bx(x + s * .83, x + s * .87, -1.195, 1.195, z - .02, z + .02, 'lgrey', .003)
        for v in (-.62, .62):
            cyl((x, v, 1.87), (x, v, 2.02), .5, 'lgrey', seg=48, ri=.475); cz(1.87, 1.88, .475, 'cblack', x=x, y=v, seg=40, ch=0); cz(1.9, 1.99, .09, 'dark', x=x, y=v, seg=20)
            for i in range(5):
                a = math.tau * i / 5; d = V((math.cos(a), math.sin(a), 0)); n = V((-d.y, d.x, 0)); o = V((x, v, 1.95)); q = [o + d * .08 - n * .05 - V((0, 0, .02)), o + d * .45 - n * .11 - V((0, 0, .03)), o + d * .45 + n * .11 + V((0, 0, .03)), o + d * .08 + n * .05 + V((0, 0, .02))]
                add(q + [p - V((0, 0, .006)) for p in q], [[0, 1, 2, 3], [7, 6, 5, 4], [0, 4, 5, 1], [1, 5, 6, 2], [2, 6, 7, 3], [3, 7, 4, 0]], 'dark')
            for r in (.12, .2, .28, .36, .44): torus((x, v, 2.025), 'z', r, .005, 'galv', 36, 5)
            for i in range(4): a = math.pi * i / 4; cyl((x - .48 * math.cos(a), v - .48 * math.sin(a), 2.022), (x + .48 * math.cos(a), v + .48 * math.sin(a), 2.022), .006, 'galv', seg=6, ch=0)
        bx(x - .5, x + .5, -1.3, -1.288, .35, 1.65, 'lgrey', .004); bx(x + .36, x + .4, -1.325, -1.3, .9, 1.06, 'stainless', .004); bx(x - .44, x - .24, -1.302, -1.3, 1.44, 1.54, 'cwhite', 0)
        for z, r in ((.5, .045), (.72, .03)): pipe([(x + .8, 1.0, z), (x + 1.15, 1.0, z), (x + 1.15, 1.0, .0)], r, 'lagging', .1, 16, 6)
    x = AT['ladderwinch']
    with part('ladderwinch'): # lowers the accommodation ladder: motor, gearbox and drum along x
        for s in (-1, 1): bx(x - .95, x + .95, s * .26 - .05, s * .26 + .05, 0, .1, P, .004); [bolt((x + u, s * .26, .1), 'z', .014, 'galv') for u in (-.85, -.1, .85)]
        for u in (.02, .8): prism([(-.3, .1), (.3, .1), (.12, .62), (.0, .68), (-.12, .62)], x + u - .02, x + u + .02, P, 'x', ch=.004); cx(x + u - .05, x + u + .05, .09, P, z=.5, seg=24)
        cx(x + .05, x + .77, .13, 'dsteel', z=.5, seg=32); [cx(x + u - .008, x + u + .008, .27, P, z=.5, seg=36) for u in (.08, .74)]; [torus((x + .11 + i * .0235, 0, .5), 'x', .142, .0115, 'steel', 32, 6) for i in range(26)]
        box((x - .2, 0, .42), (.34, .46, .6), P, .03); cx(x - .03, x + .02, .1, P, z=.5, seg=24); bx(x - .88, x - .42, -.15, .15, .1, .2, P, .004)
        cx(x - .84, x - .37, .155, P, z=.4, seg=32, ch=.01); [cx(x - .92, x - .84, .15, 'dark', z=.4, seg=32, ch=.02)]; [bx(x - .8, x - .42, -.004 + .16 * math.cos(a) * 1.06 - .004, .16 * math.cos(a) * 1.06 + .004, .4 + .16 * math.sin(a) * 1.06 - .006, .4 + .16 * math.sin(a) * 1.06 + .006, P, 0) for a in [math.tau * i / 20 for i in range(20)]]
        box((x - .62, 0, .6), (.16, .15, .1), P, .008); gland((x - .62, -.075, .6), (0, -1, 0), .016); handwheel((x - .2, -.3, .5), (0, -1, 0), .15, 'red'); cy(-.3, -.23, .018, 'steel', x=x - .2, z=.5, seg=12)
