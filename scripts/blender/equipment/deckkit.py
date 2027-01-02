"""Parts of the open deck that somebody on the walk passes at an arm's length: brackets and clamps of the hatches, feet of the lashing
bridges, sockets for refrigerated containers, the bunker station, air conditioning units and the winch of the accommodation ladder.

All are in deck_kit.glb, each as its own node. Brackets, feet and sockets look to +x; the bunker station and the machines lie along x with
-y outboard. What is 'white' takes the colour of the place (src/vessel/walk-parts.ts). Metres, z up, standing on z = 0."""
import math
import kit
from mathutils import Vector as V
from kit import add, ball, bx, cx, cy, cz, cyl, lathe, prism, sweep, circ, torus, rrect, bolt, bolts, pipe, part, handwheel, gland, box, rect
from deck import fitting
from walkkit import dial

P = 'white'
NAMES = ['stay', 'cleat', 'shoe', 'ring', 'socket', 'bunker', 'acunit', 'ladderwinch', 'reeferon', 'reeferoff', 'reeferfed', 'reeferstowed']
kit.MATS.update({'plug': ('b8281f', 0, .46, 'paint'), 'lamp_on': ('2fe07f', 0, .2, 'lamp')}) # red: 440 V
AT = {n: i * 8. for i, n in enumerate(NAMES)}

def blind(x, y, z, r):
    """Pipe end closed by a cover with its bolts and a handle; it looks to -y."""
    cy(y - .03, y, r + .11, P, x=x, z=z, seg=36, ch=.003); cy(y - .034, y - .03, r + .09, 'gasket', x=x, z=z, seg=36, ch=0); cy(y - .062, y - .034, r + .11, 'blue', x=x, z=z, seg=36, ch=.004)
    bolts((x, y - .062, z), (0, -1, 0), r + .075, 8, .012, 'galv', 22.5, 382.5); bolts((x, y, z), (0, 1, 0), r + .075, 8, .012, 'galv', 22.5, 382.5)
    sweep([V((x - .07, y - .06, z)), V((x - .07, y - .1, z)), V((x + .07, y - .1, z)), V((x + .07, y - .06, z))], circ(.009, 10), 'galv')

def reefer_plug(o, d):
    """Plug for 440 V and 32 A, pushed on at `o`; its cable leaves along `d`. The nose below is the key that lets it in one way only."""
    o, d = V(o), V(d).normalized(); side = V((0, 1, 0)).cross(d).normalized()
    cyl(o, o + d * .03, .043, 'cblack', seg=20, ch=0); cyl(o + d * .03, o + d * .115, .035, 'plug', r2=.03, seg=18, ch=0); cyl(o + d * .115, o + d * .165, .025, 'cblack', r2=.019, seg=14, ch=0)
    bx(*[c for a in range(3) for c in ((o + d * .03 + side * .04)[a] - .009, (o + d * .03 + side * .04)[a] + .009)], 'plug', 0)
def reefer_outlet(x, on):
    """One socket outlet on the rail of a lashing bridge: 0 is where the cable would be held, the rail is .2 behind. The plug hangs down, so that water runs off."""
    for s in (-1, 1): bx(x - .176, x - .162, s * .09 - .02, s * .09 + .02, -.5, .17, 'galv', 0); [bx(x - .225, x - .176, s * .09 - .02, s * .09 + .02, h - .028, h + .028, 'galv', 0) for h in (-.1, -.45)]
    prism(rrect(.26, .31, .03, 0, .055, 3), x - .162, x + .012, 'plug', 'x', ch=0); prism(rrect(.235, .285, .025, 0, .055, 3), x + .012, x + .02, 'plug', 'x', ch=0)
    for v in (-.1, .1): [cyl((x + .02, v, h), (x + .025, v, h), .007, 'galv', seg=6, ch=0) for h in (-.07, .18)]
    # Switch: the handle stands up when it is on and lies across when it is off. A white stroke marks on, a ring marks off
    cyl((x + .02, 0, .035), (x + .024, 0, .035), .058, 'cyellow', seg=24, ch=0); cyl((x + .024, 0, .035), (x + .036, 0, .035), .034, 'cblack', seg=18, ch=0); w, h = (.011, .046) if on else (.046, .011); bx(x + .036, x + .062, -w, w, .035 - h, .035 + h, 'cblack', 0)
    w, h = (.003, .012) if on else (.012, .003); bx(x + .062, x + .063, -w, w, .035 + (.028 if on else 0) - h, .035 + (.028 if on else 0) + h, 'cwhite', 0)
    bx(x + .02, x + .022, -.003, .003, .1, .112, 'cwhite', 0); torus((x + .021, .078, .035), 'x', .007, .0016, 'cwhite', 10, 4)
    bx(x + .02, x + .0215, -.1, .055, .125, .177, 'cwhite', 0); cyl((x + .02, .086, .15), (x + .028, .086, .15), .019, 'cblack', seg=14, ch=0); ball((x + .028, .086, .15), .014, 'lamp_on' if on else 'black', 10, .6)
    o = V((x + .005, 0, -.13)); d = V((.22, 0, -.975)).normalized(); cyl(o - d * .06, o, .047, 'cblack', seg=22, ch=0); cyl(o - d * .016, o - d * .004, .053, 'plug', seg=22, ch=0)
    bx(x - .02, x + .03, .044, .062, -.145, -.128, 'galv', 0) # hinge of the cap
    if on:
        reefer_plug(o, d); q = o + d * .056 + V((0, .058, 0)); cyl(q, q + V((0, .014, 0)), .053, 'plug', seg=22, ch=0) # the open cap hangs beside the plug
        bx(x + .035, x + .05, -.012, .012, -.165, -.09, 'galv', 0) # the bolt that the switch pushes down, which holds the plug
    else: cyl(o, o + d * .016, .053, 'plug', seg=22, ch=0); bx(x + .045, x + .066, -.014, .014, -.15, -.138, 'plug', 0)
def reefer_end(x, fed):
    """Machinery end of a refrigerated container, 0 is the middle of its lower edge: guard of the fan, control panel, covers, and the tray with its cable."""
    for v, w, a, b in ((.315, .655, .49, .52), (.315, .655, 1.655, 1.685), (-.325, .015, .52, 1.655), (.955, .015, .52, 1.655)): bx(x, x + .03, v - w, v + w, a, b, 'lgrey', 0)
    for r, n in ((.16, 16), (.32, 20), (.48, 28)): torus((x + .045, .305, 1.06), 'x', r, .006, 'galv', n, 4)
    for a in (0, 60, 120): c, s = math.cos(math.radians(a)) * .5, math.sin(math.radians(a)) * .5; cyl((x + .04, .305 - c, 1.06 - s), (x + .04, .305 + c, 1.06 + s), .006, 'galv', seg=4, ch=0)
    cyl((x + .03, .305, 1.06), (x + .052, .305, 1.06), .05, 'dark', seg=14, ch=0)
    bx(x, x + .05, -1.01, -.44, .9, 1.69, 'lgrey', 0); bx(x + .05, x + .053, -.9, -.55, 1.38, 1.6, 'cblack', 0); bx(x + .053, x + .0545, -.87, -.58, 1.43, 1.57, 'lens_b', 0); [bx(x + .05, x + .056, -.87 + i * .08, -.82 + i * .08, 1.28, 1.32, 'grey', 0) for i in range(4)]; bx(x + .05, x + .075, -.5, -.48, 1.02, 1.14, 'dark', 0)
    for s in (-.56, .56): bx(x, x + .02, s - .44, s + .44, 1.8, 2.36, 'lgrey', 0); [bx(x + .02, x + .035, s + v - .03, s + v + .03, 1.84, 1.87, 'dark', 0) for v in (-.35, .35)]
    bx(x, x + .004, -.86, -.28, .3, .82, 'cblack', 0); [bx(x, x + .085, v - .006, v + .006, .3, .82, 'lgrey', 0) for v in (-.866, -.274)]; bx(x, x + .085, -.872, -.268, .288, .3, 'lgrey', 0); bx(x + .077, x + .085, -.86, -.28, .3, .4, 'lgrey', 0)
    for r, u in ((.15, .03), (.178, .045)) if fed else ((.13, .03), (.158, .032), (.178, .052)): torus((x + u, -.64, .58), 'x', r, .014, 'cyellow', 24, 6)
    if not fed:
        bx(x, x + .05, -.44, -.32, .74, .76, 'galv', 0); reefer_plug((x + .05, -.38, .72), (0, 0, -1)); cyl((x + .05, -.38, .72), (x + .05, -.38, .775), .046, 'cblack', seg=18, ch=0)
        sweep([V((x + .05, -.38, .555)), V((x + .05, -.385, .48)), V((x + .05, -.44, .425)), V((x + .05, -.55, .41))], circ(.014, 6), 'cyellow')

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
    for n in ('reeferon', 'reeferoff'):
        with part(n): reefer_outlet(AT[n], n == 'reeferon')
    for n in ('reeferfed', 'reeferstowed'):
        with part(n): reefer_end(AT[n], n == 'reeferfed')
