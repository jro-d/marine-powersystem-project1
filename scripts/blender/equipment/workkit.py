"""What people work with in the workshops and the stores on deck, and the worktop of the galley. Metres.

As in furniture.py: the back is the plane y = 0, a piece stands on z = 0 and its front looks towards -y. Somebody on the walk stands right
in front of it, so handles, scales, screws and labels are there."""
import math
from common import *
from deck import fitting
from furniture import F, soft, crate, carton, mug, bow

CHIP = 'machined'
def knob(p, d, r, mat='cblack'):
    """A round grip with a neck, standing out along d."""
    lathe([(0, 0), (0, r * .45), (r * .7, r * .4), (r * .9, r * .9), (r * 1.3, r), (r * 1.9, r * .8), (r * 2.1, 0)], mat, p, d, 18, ch=0)
def crank(p, d, r, mat='steel'):
    """A small handwheel with a scale ring and a turning grip."""
    p = V(p); d = V(d).normalized(); cyl(p, p + d * .03, r * .55, 'machined', seg=28); torus(p + d * .045, tuple(d), r, r * .13, mat, 32, 8); cyl(p, p + d * .055, r * .24, mat, seg=18)
    u = d.orthogonal().normalized(); w = d.cross(u)
    for k in range(3): a = math.tau * k / 3 + .4; e = u * math.cos(a) + w * math.sin(a); cyl(p + d * .045, p + d * .045 + e * r, r * .09, mat, seg=8, ch=0)
    e = (u * math.cos(.4) + w * math.sin(.4)) * r + p + d * .045; cyl(e, e + d * .05, r * .16, 'cblack', r2=r * .2, seg=14)
def lever(p, q, r=.008, ball_='cblack'):
    cyl(p, q, r, 'stainless', seg=12); ball(q, r * 2.2, ball_, 16)
def plate(x, y, z, w, h, mat='alu', lines=3):
    """A name plate with lines of writing on a face that looks to -y."""
    bx(x - w / 2, x + w / 2, y - .0015, y, z - h / 2, z + h / 2, mat, 0); [bx(x - w * .4, x + w * (.1 + .3 * ((i * 2) % 3) / 2), y - .0021, y - .0014, z + h * (.28 - .56 * i / max(1, lines - 1)) - h * .05, z + h * (.28 - .56 * i / max(1, lines - 1)) + h * .05, 'cblack', 0) for i in range(lines)]
def feet(x0, x1, y0, y1, top, mat='dark'):
    for x in (x0, x1):
        for y in (y0, y1): cz(0, .018, .045, 'rubber', x, y, seg=20); cz(.018, top, .016, 'steel', x, y, seg=12); cz(top * .5, top * .5 + .015, .03, 'steel', x, y, seg=6)

# ---------------------------------------------------------------------------------------------------------------------
# The lathe
# ---------------------------------------------------------------------------------------------------------------------
@F('lathe_machine', 52000, .003)
def lathe_machine():
    """Head with the chuck on the left, a carriage with its hand wheels, and the tailstock on the right; a tray below for chips and coolant."""
    Y, Z, G = -.34, 1.06, 'castgreen' # the axis of the work
    # Two pedestals with doors, and the tray between them
    for a, b in ((-1.08, -.52), (.56, 1.06)):
        box(((a + b) / 2, -.32, .32), (b - a, .44, .56), G, .018); bx(a + .03, b - .03, -.552, -.54, .09, .55, G, .006); bx(a + .02, b - .02, -.5, -.14, 0, .05, 'dark', .004); [cy(-.56, -.551, .008, 'stainless', x=b - .07, z=z, seg=12) for z in (.3,)]; bow((b - .1), -.552, .4, .1, True); [cz(z - .025, z + .025, .007, 'steel', a + .03, -.553, seg=10) for z in (.17, .47)]
        [bx((a + b) / 2 - .12, (a + b) / 2 + .12, -.5535, -.551, .14 + .022 * k, .15 + .022 * k, 'cblack', 0) for k in range(6)]
    bx(-.54, .58, -.2, -.1, .1, .56, G, .01); prism([(-.72, .6), (-.64, .56), (-.02, .56), (-.02, .6)], -1.1, 1.1, 'galv', 'x', ch=0); bx(-1.1, 1.1, -.725, -.717, .59, .645, 'galv', .002); [bx(x - .004, x + .004, -.72, -.02, .6, .645, 'galv', 0) for x in (-1.096, 1.096)]; bx(-1.1, 1.1, -.028, -.02, .6, .68, 'galv', .002)
    for i in range(46): x = -.4 + .023 * i; y = -.6 + .07 * ((i * 7) % 5) / 4; torus((x, y, .606), ('x', 'y', 'z')[i % 3], .006 + .003 * (i % 3), .0012, CHIP, 9, 3, 0, 300) # chips
    # Bed with its two ground ways
    bx(-.5, 1.06, Y - .13, Y + .13, .62, .8, G, .012); [bx(x - .05, x + .05, Y - .135, Y + .135, .64, .74, 'castdgreen', .01) for x in (-.1, .3, .7)]
    for y in (Y - .095, Y + .095): prism([(y - .03, .8), (y + .03, .8), (y + .03, .815), (y, .838), (y - .03, .815)], -.5, 1.06, CHIP, 'x', ch=0)
    bx(-.5, 1.04, Y - .147, Y - .135, .76, .785, 'steel', 0); [bx(-.49 + .012 * k, -.484 + .012 * k, Y - .15, Y - .146, .758, .774, 'dsteel', 0) for k in range(126)] # the rack
    cx(-.5, 1.02, .013, 'steel', y=Y - .175, z=.72, seg=16); [torus((-.48 + .02 * k, Y - .175, .72), 'x', .0135, .0022, 'machined', 14, 4) for k in range(74)]; cx(-.5, 1.02, .01, 'steel', y=Y - .175, z=.675, seg=14); box((1.03, Y - .16, .7), (.05, .09, .11), G, .008)
    # Head: gears inside, and levers and a table of speeds in front
    box((-.79, Y + .02, .96), (.58, .46, .5), G, .025); bx(-1.1, -1.07, Y - .2, Y + .24, .66, 1.19, 'castdgreen', .01); box((-.79, Y + .02, 1.222), (.5, .38, .03), G, .01); [bolt((x, y, 1.237), 'z', .008) for x in (-1.0, -.58) for y in (Y - .13, Y + .17)]
    f = Y - .21
    bx(-1.05, -.53, f - .006, f, .74, .84, 'castdgreen', .002); [knob((x, f - .006, .79), (0, -1, 0), .016) for x in (-.97, -.61)]; plate(-.79, f - .006, .79, .2, .075)
    for x, a in ((-.95, 35), (-.79, -20), (-.63, 15)):
        cy(f - .03, f, .036, 'steel', x, .94, seg=26); cy(f - .034, f - .03, .02, 'cblack', x, .94, seg=18); t = math.radians(a); lever((x, f - .022, .94), (x + .09 * math.sin(t), f - .055, .94 + .1 * math.cos(t)), .0065); [bx(x - .0015 + .05 * math.sin(q), x + .0015 + .05 * math.sin(q), f - .0012, f, .94 + .05 * math.cos(q) - .006, .94 + .05 * math.cos(q) + .006, 'cwhite', 0) for q in (-.9, -.45, 0, .45, .9)]
    bx(-.93, -.65, f - .002, f, 1.06, 1.18, 'alu', 0); [bx(-.92 + .034 * i, -.895 + .034 * i, f - .003, f - .0015, 1.07 + .021 * j, 1.082 + .021 * j, 'cblack' if j < 4 else 'cred', 0) for i in range(8) for j in range(5)]
    for x, c in ((-1.02, 'cgreen'), (-.97, 'cred')): cy(f - .01, f, .018, 'stainless', x, 1.12, seg=20); cy(f - .017, f - .01, .013, c, x, 1.12, seg=18)
    cy(f - .02, f, .03, 'cyellow', -.57, 1.12, seg=24); cy(f - .045, f - .02, .024, 'cred', -.57, 1.12, seg=24, ch=.005); cy(f - .002, f + .001, .018, 'glass', -.57, 1.02, seg=20); cy(f - .0035, f, .02, 'brass', -.57, 1.02, seg=24, ri=.015)
    # Chuck with three jaws, and the work in it
    cx(-.5, -.47, .075, 'steel', y=Y, z=Z, seg=40); cx(-.47, -.385, .125, 'dsteel', y=Y, z=Z, seg=56, ch=.006); cx(-.385, -.382, .05, 'cblack', y=Y, z=Z, seg=32, ch=0); torus((-.43, Y, Z), 'x', .1255, .0025, 'machined', 48, 5)
    for k in range(3):
        a = math.tau * k / 3 + .5; e = V((0, math.cos(a), math.sin(a))); n = V((0, -math.sin(a), math.cos(a)))
        for lo, hi, l in ((.037, .118, .03), (.037, .083, .055), (.037, .055, .075)): o = V((-.385, Y, Z)); q = [o + e * lo - n * .014, o + e * hi - n * .014, o + e * hi + n * .014, o + e * lo + n * .014]; add(q + [p + V((l, 0, 0)) for p in q], [[3, 2, 1, 0], [4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]], 'steel')
        o = V((-.43, Y, Z)) + n * .125; cyl(o - n * .001, o + n * .001, .009, 'cblack', seg=4, ch=0)
    lathe([(0, 0), (0, .036), (.22, .036), (.222, .031), (.36, .031), (.362, .024), (.62, .024), (.63, .02), (.63, 0)], CHIP, (-.385, Y, Z), 'x', 40, ch=0)
    # Carriage: apron with wheels, cross slide, tool post with its bit, a hose for coolant
    bx(-.1, .22, Y - .15, Y + .14, .835, .875, G, .008); box((.06, Y - .19, .745), (.34, .07, .2), G, .012); crank((-.04, Y - .225, .74), (0, -1, 0), .062); lever((.14, Y - .225, .75), (.16, Y - .3, .83), .006); lever((.09, Y - .225, .69), (.06, Y - .29, .64), .005, 'cred')
    bx(-.01, .13, Y - .2, Y + .13, .875, .905, 'steel', .003); crank((.06, Y - .2, .89), (0, -1, 0), .034); bx(-.005, .125, Y - .09, Y + .03, .905, .945, 'steel', .004); crank((.125, Y - .05, .925), (1, 0, 0), .024)
    box((.055, Y - .085, .985), (.085, .085, .075), 'dsteel', .004); cz(1.022, 1.045, .016, 'steel', .055, Y - .085, seg=20); lever((.055, Y - .085, 1.045), (.13, Y - .13, 1.075), .007); [cz(1.022, 1.035, .006, 'steel', .055 + a * .031, Y - .085 + b * .031, seg=8) for a in (-1, 1) for b in (-1, 1)]
    bx(.045, .061, Y - .065, Y - .029, 1.045 - .012, 1.045 + .008, 'dsteel', 0); prism([(Y - .03, 1.04), (Y - .0285, 1.056), (Y - .05, 1.056), (Y - .05, 1.04)], .044, .062, 'brass', 'x', ch=0)
    pipe([(.19, Y + .12, .87), (.2, Y + .13, 1.05), (.17, Y + .08, 1.2), (.1, Y + .01, 1.15), (.075, Y - .01, 1.115)], .008, 'cblack', .07, 10); cyl((.075, Y - .01, 1.118), (.07, Y - .014, 1.095), .006, 'brass', r2=.003, seg=10)
    # Tailstock
    bx(.52, .78, Y - .12, Y + .12, .835, .87, G, .008); prism([(.55, .87), (.76, .87), (.74, 1.0), (.57, 1.0)], Y - .06, Y + .06, G, 'y', ch=.008); cx(.5, .78, .058, G, y=Y, z=Z, seg=36, ch=.008); cx(.36, .5, .024, 'steel', y=Y, z=Z, seg=24); cyl((.36, Y, Z), (.245, Y, Z), .022, 'machined', r2=.002, seg=24); crank((.78, Y, Z), (1, 0, 0), .06); lever((.56, Y - .03, 1.1), (.53, Y - .09, 1.2), .007); lever((.7, Y - .1, .87), (.74, Y - .17, .96), .009)
    # Splash guard, lamp on a bent arm, and a cover over the chuck
    bx(-1.06, 1.06, -.024, -.01, .68, 1.42, 'lgrey', .004); bx(-1.06, 1.06, -.05, -.01, 1.415, 1.43, 'lgrey', .003); [bx(x - .012, x + .012, -.012, 0, .3, 1.4, 'galv', 0) for x in (-.9, 0, .9)]
    lathe([(0, .15), (0, .156), (.11, .156), (.11, .15)], 'cyellow', (-.48, Y, Z), 'x', 30, 20, 160, ch=0); cyl((-.5, Y + .15, Z + .03), (-.36, Y + .15, Z + .03), .008, 'steel', seg=12)
    pipe([(-.35, -.03, 1.3), (-.35, -.12, 1.34), (-.18, -.2, 1.4), (-.06, -.3, 1.33)], .009, 'cblack', .05, 10); lathe([(0, .012), (.02, .02), (.07, .045), (.07, .04), (.02, .014)], 'cblack', (-.07, -.29, 1.345), (.35, -.35, -.87), 22, ch=0); ball((-.055, -.305, 1.305), .024, 'lens_w', 14)
    plate(.5, -.0245, 1.3, .16, .1, 'cyellow'); plate(.86, -.0245, 1.3, .22, .16, 'cwhite', 6)

# ---------------------------------------------------------------------------------------------------------------------
# The drill
# ---------------------------------------------------------------------------------------------------------------------
@F('drill_press', 30000, .003)
def drill_press():
    G, X, Y = 'castgreen', 0, -.42
    prism(rrect(.5, .6, .05, 0, -.35), 0, .07, G, 'z', ch=.01); prism(rrect(.34, .34, .02, 0, -.46), .07, .085, CHIP, 'z'); [bx(x - .008, x + .008, -.62, -.3, .083, .0856, 'cblack', 0) for x in (-.1, 0, .1)]; [bolt((x, y, .07), 'z', .012) for x in (-.2, .2) for y in (-.6, -.1)]
    lathe([(0, 0), (0, .1), (.02, .1), (.05, .066), (.16, .062), (.16, 0)], G, (0, -.15, .07), 'z', 36, ch=0); cz(.2, 1.86, .046, 'steel', 0, -.15, seg=36); bx(-.056, -.046, -.162, -.138, .25, 1.35, 'dsteel', 0); [bx(-.062, -.054, -.16, -.14, .26 + .016 * k, .268 + .016 * k, 'machined', 0) for k in range(68)]
    # Table on its arm, with slots and a vice that holds a drilled plate
    cz(.78, .92, .07, G, 0, -.15, seg=32, ch=.006); prism([(-.2, .8), (-.34, .84), (-.34, .875), (-.2, .9)], -.04, .04, G, 'x', ch=.004); crank((.07, -.15, .85), (1, 0, 0), .05); lever((-.06, -.17, .86), (-.14, -.22, .9), .007)
    prism(rrect(.42, .4, .03, 0, Y + .02), .875, .905, CHIP, 'z', ch=.003); [bx(-.17, .17, y - .007, y + .007, .9042, .9056, 'cblack', 0) for y in (Y - .1, Y + .14)]; torus((0, Y + .02, .9), 'z', .19, .004, 'dsteel', 40, 4)
    bx(-.12, .12, Y - .055, Y + .055, .905, .925, 'castblue', .004); bx(-.1, -.065, Y - .05, Y + .05, .925, .965, 'castblue', .005); bx(.02, .05, Y - .05, Y + .05, .925, .965, 'castblue', .005); cx(.05, .17, .008, 'steel', y=Y, z=.943, seg=14); cyl((.165, Y - .05, .943), (.165, Y + .05, .943), .005, 'steel', seg=10); [ball((.165, Y + s * .05, .943), .008, 'steel', 10) for s in (-1, 1)]; bx(-.065, .02, Y - .03, Y + .03, .952, .968, 'steel', .001); cz(.9675, .9685, .007, 'cblack', -.045, Y + .012, seg=14, ch=0)
    # Head: belt cover on top, motor behind, feed with three arms, depth scale, chuck with its drill
    prism(rrect(.24, .42, .05, 0, -.3), 1.36, 1.66, G, 'z', ch=.012); prism(rrect(.28, .58, .1, 0, -.32, 8), 1.67, 1.8, 'castdgreen', 'z', ch=.015); bx(-.13, .13, -.52, -.1, 1.655, 1.672, 'cblack', 0); cz(1.8, 1.806, .07, 'castdgreen', 0, Y, seg=32); knob((0, -.57, 1.8), (0, 0, 1), .012)
    cz(1.42, 1.68, .085, 'castblue', 0, -.09, seg=40, ch=.008); [bx(-.0865 * math.cos(q) - .003, -.0865 * math.cos(q) + .003, -.09 - .0865 * math.sin(q) - .003, -.09 - .0865 * math.sin(q) + .003, 1.45, 1.65, 'castblue', 0) for q in [math.pi * k / 8 - math.pi * .1 for k in range(4)] + [math.pi * (1.1 - k / 8) for k in range(4)]]
    f = -.51; bx(-.1, .1, f - .004, f, 1.4, 1.63, 'castdgreen', .002)
    for x, c in ((-.05, 'cgreen'), (.0, 'cred')): cy(f - .012, f, .017, 'stainless', x, 1.6, seg=18); cy(f - .018, f - .012, .012, c, x, 1.6, seg=18)
    plate(.0, f - .004, 1.535, .16, .05, 'alu', 2); bx(.055, .085, f - .006, f - .003, 1.41, 1.63, 'cwhite', 0); [bx(.055, .068 + (.008 if k % 5 == 0 else 0), f - .007, f - .0055, 1.42 + .01 * k - .0006, 1.42 + .01 * k + .0006, 'cblack', 0) for k in range(21)]; bx(.05, .088, f - .009, f - .006, 1.532, 1.535, 'cred', 0)
    cx(.12, .17, .032, 'steel', y=Y + .04, z=1.47, seg=28)
    for a in (.35, .35 + math.tau / 3, .35 + math.tau * 2 / 3): e = V((.155, Y + .04, 1.47)); d = V((.12, .97 * math.cos(a), .97 * math.sin(a))); cyl(e, e + d * .2, .007, 'stainless', seg=12); ball(e + d * .205, .019, 'cblack', 18)
    lathe([(0, 0), (0, .03), (.11, .03), (.13, .038), (.13, 0)], 'steel', (0, Y, 1.23), 'z', 30, ch=0); lathe([(0, .008), (.012, .018), (.03, .026), (.075, .026), (.085, .018), (.085, 0), (0, 0)], 'dsteel', (0, Y, 1.147), 'z', 30, ch=0); [cz(1.182 + .004 * (k % 2), 1.215, .0268 * .05, 'machined', .0262 * math.cos(math.tau * k / 24), Y + .0262 * math.sin(math.tau * k / 24), seg=4, ch=0) for k in range(24)]
    lathe([(0, 0), (.006, .006), (.12, .006), (.12, 0)], 'dsteel', (0, Y, 1.03), 'z', 14, ch=0); [pipe(helix((0, Y, 1.036), 'z', .0052, .034, 2.6, 12) if k == 0 else [(-q.x, 2 * Y - q.y, q.z) for q in map(V, helix((0, Y, 1.036), 'z', .0052, .034, 2.6, 12))], .0018, 'machined', 0, 5) for k in (0, 1)]
    # A clear guard round the chuck, a lamp, and the cable along the post
    bx(-.055, .055, -.506, -.5, 1.36, 1.38, 'cyellow', .002); [cz(1.06, 1.37, .004, 'cyellow', s * .052, -.5, seg=8) for s in (-1, 1)]; bx(-.05, .05, -.502, -.5, 1.06, 1.36, 'glass', 0); pipe([(.05, -.06, 1.44), (.08, -.05, 1.3), (.06, -.075, .6), (.06, -.04, .12)], .006, 'cblack', .05, 8)
    crate_ = lathe([(0, 0), (0, .045), (.06, .05), (.06, .046), (.006, .041), (.006, 0)], 'cred', (-.16, -.24, .905), 'z', 22, ch=0); [cz(.91, 1.0 + .01 * k, .004 + .0008 * k, 'dsteel', -.16 + .02 * math.cos(k * 1.3), -.24 + .02 * math.sin(k * 1.3), seg=8, ch=0) for k in range(5)]

# ---------------------------------------------------------------------------------------------------------------------
# The work bench
# ---------------------------------------------------------------------------------------------------------------------
def spanner(x, z, l, y=-.045):
    bx(x - l * .045, x + l * .045, y - .006, y, z + l * .08, z + l * .88, 'stainless', .002)
    torus((x, y - .003, z + l * .05), 'y', l * .07, l * .028, 'stainless', 18, 6); torus((x, y - .003, z + l * .95), 'y', l * .075, l * .032, 'stainless', 18, 6, 130, 410)
@F('work_bench', 40000, .003)
def work_bench():
    """A beech top on a steel frame, drawers on one side, a shelf below, a vice, and the tools on a board with holes."""
    for i in range(5): bx(-1.5, 1.5, -.75 + .15 * i + .001, -.6 + .15 * i - .0005, .84, .9, ('oak', 'oakd')[i % 2] if i != 2 else 'oak', .003)
    bx(-1.5, 1.5, -.756, -.749, .85, .902, 'steel', .002); bx(-1.48, 1.48, -.73, -.02, .8, .84, 'dgreen', .004)
    for x in (-1.42, -.1, .44):
        for y in (-.68, -.07): bx(x - .03, x + .03, y - .03, y + .03, .012, .8, 'dgreen', .004); bx(x - .05, x + .05, y - .05, y + .05, 0, .012, 'dgreen', .002); cz(.012, .022, .009, 'steel', x + .038, y, seg=6)
    for y in (-.68, -.07): bx(-1.42, .44, y - .015, y + .015, .2, .24, 'dgreen', .002)
    bx(-1.42, .42, -.68, -.07, .24, .252, 'galv', 0); crate(-1.34, -.84, -.62, -.16, .252, .22, 'cblue'); carton(-.74, -.3, -.6, -.16, .252, .3, 1); [lathe([(0, 0), (0, .08), (.2, .08), (.23, .03), (.26, .03), (.26, 0)], m, (x, -.36, .252), 'z', 22, ch=0) for x, m in ((-.03 + .06, 'cred'), (.24, 'cwhite'))]
    # Chest of drawers
    bx(.5, 1.45, -.7, -.05, .06, .8, 'dgreen', .006); bx(.52, 1.43, -.68, -.07, 0, .06, 'cblack', 0)
    z = .075
    for h in (.19, .15, .13, .11, .11): bx(.515, 1.435, -.722, -.7, z, z + h - .008, 'grey', .004); bx(.56, 1.39, -.735, -.722, z + h - .03, z + h - .018, 'alu', .002); bx(.56, .74, -.7235, -.7215, z + h * .32, z + h * .32 + .028, 'cwhite', 0); bx(.57, .68, -.7242, -.723, z + h * .32 + .011, z + h * .32 + .016, 'cblack', 0); z += h
    cy(-.726, -.72, .011, 'stainless', 1.36, .74, seg=16)
    # Board with holes; its tools hang on hooks
    bx(-1.5, 1.5, -.025, -.01, 1.0, 1.9, 'lblue', .003); [bx(a, b, -.032, 0, c, d, 'dgreen', .003) for a, b, c, d in ((-1.5, 1.5, 1.88, 1.91), (-1.5, 1.5, .99, 1.02), (-1.5, -1.47, .9, 1.91), (1.47, 1.5, .9, 1.91))]
    vs = []; fs = []
    for i in range(72):
        for j in range(20):
            x, q = -1.42 + .04 * i, 1.06 + .04 * j; n = len(vs); vs += [(x - .0055, -.0256, q - .0055), (x + .0055, -.0256, q - .0055), (x + .0055, -.0256, q + .0055), (x - .0055, -.0256, q + .0055)]; fs.append([n, n + 1, n + 2, n + 3])
    add(vs, fs, 'cblack')
    for i in range(9): spanner(-1.36 + .085 * i, 1.38 + .012 * i, .34 - .024 * i); cy(-.055, -.025, .004, 'steel', -1.36 + .085 * i, 1.38 + .012 * i + (.34 - .024 * i) * .95, seg=8)
    for i in range(7): # screwdrivers in a rail
        x = -.5 + .065 * i; l = .2 - .014 * i; cz(1.46 - l, 1.46, .0035, 'stainless', x, -.06, seg=8, ch=0); lathe([(0, .007), (.01, .013), (.06, .014), (.08, .011), (.095, .012), (.1, 0), (0, 0)], ('cred', 'cyellow', 'cblue')[i % 3], (x, -.06, 1.46), 'z', 14, ch=0)
    bx(-.54, -.07, -.075, -.025, 1.448, 1.454, 'galv', 0)
    for i, (l, m) in enumerate(((.3, 'oakd'), (.27, 'oakd'), (.28, 'cyellow'))): # hammers, head up
        x = .06 + .13 * i; cz(1.34, 1.34 + l, .011, m, x, -.055, r2=.009, seg=12); bx(x - .045, x + .03, -.072, -.038, 1.34 + l, 1.372 + l, 'dsteel' if i < 2 else 'cblack', .004); cx(x + .03, x + .055, .017, 'dsteel' if i < 2 else 'cblack', y=-.055, z=1.356 + l, seg=16)
    for i in range(3): # pliers
        x = .5 + .12 * i; c = ('cred', 'cblue', 'cblack')[i]
        for s in (-1, 1): pipe([(x + s * .004, -.045, 1.6), (x + s * .022, -.045, 1.55), (x + s * .03, -.045, 1.47), (x + s * .02, -.045, 1.42)], .0075, c, .03, 8); prism([(x + s * .001, 1.6), (x + s * .02, 1.6), (x + s * .014, 1.64), (x + s * .004, 1.68), (x + s * .001, 1.68)], -.052, -.038, 'dsteel', 'y', ch=.001)
        cy(-.056, -.034, .012, 'dsteel', x, 1.6, seg=16)
    pipe([(.86, -.045, 1.72), (.86, -.045, 1.78), (1.3, -.045, 1.78), (1.3, -.045, 1.6)], .006, 'stainless', .03, 8); bx(.87, 1.29, -.0455, -.0445, 1.715, 1.73, 'dsteel', 0); cyl((.86, -.045, 1.72), (1.3, -.045, 1.72), .003, 'stainless', seg=6); prism([(1.27, 1.5), (1.33, 1.5), (1.335, 1.62), (1.275, 1.62)], -.057, -.033, 'corange', 'y', ch=.005) # hacksaw
    torus((1.12, -.05, 1.42), 'y', .13, .01, 'corange', 36, 8); torus((1.12, -.068, 1.42), 'y', .122, .01, 'corange', 36, 8); cy(-.08, -.025, .01, 'steel', 1.12, 1.54, seg=10) # extension lead
    for i, m in enumerate(('cred', 'cblue', 'cyellow', 'cblue', 'cred', 'cyellow')): x = -1.28 + .15 * i; prism([(-.16, 1.1), (-.04, 1.08), (-.03, 1.17), (-.11, 1.17), (-.15, 1.13)], x - .065, x + .065, m, 'x', ch=.003); [cyl((x - .04 + .02 * k, -.1, 1.155), (x - .03 + .02 * k, -.07, 1.175), .007, 'steel', seg=6, ch=0) for k in range(4)]
    # Vice, a part that is being repaired, a drawing, a mug with pens, and a lamp on a bent arm
    x, y = -1.05, -.6; prism(rrect(.2, .2, .03, x, y), .9, .922, 'castblue', 'z', ch=.004); [cz(.922, .932, .009, 'steel', x + a * .075, y + b * .075, seg=6) for a in (-1, 1) for b in (-1, 1)]; lathe([(0, 0), (0, .06), (.02, .06), (.04, .045), (.06, .045), (.06, 0)], 'castblue', (x, y, .922), 'z', 28, ch=0)
    box((x, y + .02, 1.0), (.1, .2, .06), 'castblue', .01); bx(x - .08, x + .08, y - .005, y + .045, 1.0, 1.085, 'castblue', .008); bx(x - .08, x + .08, y - .135, y - .09, .99, 1.085, 'castblue', .008); [bx(x - .078, x + .078, *sorted((q, q + .007)), 1.05, 1.084, 'steel', .001) for q in (y - .012, y - .09)]; bx(x - .03, x + .03, y - .1, y + .02, .985, 1.02, 'steel', .002); prism([(y + .05, 1.03), (y + .15, 1.03), (y + .12, 1.06), (y + .05, 1.065)], x - .035, x + .035, 'castblue', 'x', ch=.004)
    cy(y - .2, y - .1, .013, 'steel', x, 1.03, seg=18); cy(y - .215, y - .185, .02, 'steel', x, 1.03, seg=18); cyl((x - .11, y - .2, 1.01), (x + .11, y - .2, 1.05), .007, 'stainless', seg=12); [ball((x + s * .11, y - .2, 1.03 + s * .02), .012, 'steel', 12) for s in (-1, 1)]; cz(1.02, 1.19, .016, 'brass', x - .02, y - .05, seg=6)
    lathe([(0, .03), (0, .075), (.02, .075), (.02, .045), (.07, .045), (.07, .03)], 'castgrey', (-.45, -.38, .902), 'z', 32, ch=0); [cz(.922, .932, .007, 'steel', -.45 + .06 * math.cos(q), -.38 + .06 * math.sin(q), seg=6) for q in [math.tau * k / 6 for k in range(6)]]; bx(-.28, -.02, -.56, -.2, .9015, .9025, 'page', 0); [bx(-.26, -.06 - .03 * (k % 3), -.53 + .035 * k, -.526 + .035 * k, .9024, .9029, 'cblue', 0) for k in range(8)]; mug(.16, -.16, .902, 'cred'); [cyl((.16, -.16, .93), (.16 + .03 * math.cos(k * 2.1), -.16 + .03 * math.sin(k * 2.1), 1.05), .004, ('cblue', 'cyellow', 'cblack')[k], seg=8) for k in range(3)]
    box((1.1, -.3, .99), (.42, .22, .17), 'cred', .012); bx(.9, 1.3, -.415, -.408, 1.03, 1.035, 'cblack', 0); pipe([(1.0, -.3, 1.07), (1.0, -.3, 1.11), (1.2, -.3, 1.11), (1.2, -.3, 1.07)], .009, 'cblack', .02, 10); [bx(q - .015, q + .015, -.418, -.408, 1.01, 1.05, 'stainless', .001) for q in (.98, 1.22)]
    pipe([(.55, -.08, .9), (.55, -.08, 1.28), (.5, -.34, 1.42)], .009, 'cblack', .04, 10); cz(.9, .925, .05, 'cblack', .55, -.08, seg=24); lathe([(0, .014), (.03, .03), (.09, .07), (.09, .065), (.03, .024)], 'cyellow', (.5, -.35, 1.43), (-.1, -.25, -.95), 26, ch=0); ball((.493, -.368, 1.365), .032, 'lens_w', 16)

# ---------------------------------------------------------------------------------------------------------------------
# Gas and paint
# ---------------------------------------------------------------------------------------------------------------------
def cylinder(x, y, r, h, mat, neck, valve_=True):
    """Gas bottle: round shoulder, neck ring, cap or valve, stamps and a label."""
    s = h - .2; lathe([(0, 0), (0, r * .9), (.012, r), (s, r)] + [(s + .15 * math.sin(t), r * .32 + r * .68 * math.cos(t)) for t in [math.pi / 2 * i / 8 for i in range(1, 9)]] + [(s + .165, r * .32), (s + .165, 0)], mat, (x, y, .05), 'z', 36, ch=0)
    lathe([(0, r + .0008), (.05, r + .0008)], neck, (x, y, .05 + s - .07), 'z', 36, ch=0); z = .05 + s + .165; cz(z - .02, z + .012, r * .42, 'steel', x, y, seg=28)
    if valve_: cz(z, z + .07, .014, 'brass', x, y, seg=16); cyl((x, y, z + .04), (x, y - .05, z + .04), .011, 'brass', seg=14); cyl((x, y - .05, z + .04), (x, y - .056, z + .04), .015, 'brass', seg=6); torus((x, y, z + .09), 'z', .03, .006, 'cblack', 22, 7); [cyl((x - .03 * c, y - .03 * d, z + .09), (x + .03 * c, y + .03 * d, z + .09), .004, 'cblack', seg=8) for c, d in ((1, 0), (0, 1))]; cz(z + .065, z + .095, .009, 'cblack', x, y, seg=12)
    else: lathe([(0, r * .42), (.09, r * .42), (.13, r * .3), (.14, 0)], 'dsteel', (x, y, z), 'z', 28, ch=0); [cyl((x - r * .43, y, z + q), (x + r * .43, y, z + q), .008, 'cblack', seg=10, ch=0) for q in (.06,)]
    a = math.radians(28); k = 8 # label, bent round the bottle
    for z0, z1, m, o in ((.92, 1.12, 'page', .0012), (1.065, 1.11, neck, .002)):
        p = [(x + (r + o) * math.sin(-a + 2 * a * i / k), y - (r + o) * math.cos(-a + 2 * a * i / k)) for i in range(k + 1)]; add([(u, v, z) for u, v in p for z in (z0, z1)], [[2 * i, 2 * i + 2, 2 * i + 3, 2 * i + 1] for i in range(k)], m)
    [bx(x - .03, x + .03 - .012 * (i % 3), y - r - .003, y - r - .0005, .935 + .025 * i, .941 + .025 * i, 'cblack', 0) for i in range(5)]
def linked(pts, mat='galv', n=None):
    """A chain that hangs between points."""
    for a, b in zip(pts, pts[1:]):
        a, b = V(a), V(b); l = (b - a).length; d = (b - a) / l; k = max(2, int(l / .03)); sag = .05 * l
        for i in range(k): t = (i + .5) / k; c = a.lerp(b, t) - V((0, 0, sag * 4 * t * (1 - t))); u = d.orthogonal().normalized(); w = d.cross(u); e = u if i % 2 else w; sweep([c + d * p + e * q for p, q in ((-.019, -.006), (-.019, .006), (.0, .0095), (.019, .006), (.019, -.006), (0, -.0095))], circ(.0027, 5), mat, True)
@F('gas_rack', 60000, .003)
def gas_rack():
    """Oxygen and acetylene for welding, chained and apart from each other, a hose with its gauges on each side."""
    for x, m, nk in ((-.8, 'cblue', 'cwhite'), (.8, 'cred', 'cred')):
        for i in range(3): cylinder(x - .29 + .29 * i, -.19, .115, 1.5, m, nk if i or x > 0 else 'cwhite', i == (2 if x < 0 else 0))
        bx(x - .48, x + .48, -.36, -.01, 0, .05, 'galv', .003); [bx(x - .47, x + .47, -.34 + .04 * k, -.325 + .04 * k, .05, .052, 'dsteel', 0) for k in range(8)]; bx(x - .48, x + .48, -.366, -.358, 0, .12, 'galv', .002)
        for z in (.48, 1.12): # back rails with a saddle behind each bottle, and a chain before them
            bx(x - .5, x + .5, -.045, -.005, z - .03, z + .03, 'galv', .004); [prism([(x - .29 + .29 * i + s * .145, -.045), (x - .29 + .29 * i + s * .105, -.045), (x - .29 + .29 * i + s * .1, -.125), (x - .29 + .29 * i + s * .125, -.125)], z - .025, z + .025, 'galv', 'z', ch=.002) for i in range(3) for s in (-1, 1)]; linked([(x - .47, -.06, z + .02), (x - .44, -.315, z), (x - .145, -.318, z), (x + .145, -.318, z), (x + .44, -.315, z), (x + .47, -.06, z + .02)]); [cx(x + s * .5 - .008, x + s * .5 + .008, .012, 'steel', y=-.03, z=z + .02, seg=6) for s in (-1, 1)]
        [(bx(x + s * .5 - .02, x + s * .5 + .02, -.05, -.005, 0, 1.3, 'galv', .003), bolt((x + s * .5, -.05, .1), '-y', .01), bolt((x + s * .5, -.05, 1.25), '-y', .01)) for s in (-1, 1)]
        # Pressure regulator on the bottle that is open, its two gauges and the hose
        v = x + (.29 if x < 0 else -.29); z = 1.555; cy(-.33, -.245, .013, 'brass', v, z, seg=16); cy(-.39, -.32, .034, 'brass', v, z, seg=30, ch=.004); cy(-.43, -.39, .012, 'cblack', v, z, seg=14); [cy(-.4, -.38, .028, 'cwhite', v + s * .045, z + .06, seg=28) for s in (-1, 1)]; [torus((v + s * .045, -.4, z + .06), 'y', .028, .003, 'brass', 28, 6) for s in (-1, 1)]; [cyl((v + s * .045, -.403, z + .06), (v + s * .045 + .016 * s, -.403, z + .07), .0015, 'cred', seg=5, ch=0) for s in (-1, 1)]; [cyl((v, -.355, z), (v + s * .045, -.385, z + .035), .007, 'brass', seg=10) for s in (-1, 1)]
        h = (x + .62 * (1 if x < 0 else -1)); pipe([(v, -.355, z - .03), (v, -.37, z - .12), (v + (h - v) * .5, -.3, 1.18), (h, -.1, 1.3)], .0085, 'cblue' if x < 0 else 'cred', .07, 10); [torus((h, -.055 - .019 * k, 1.16), 'y', .135 - .004 * (k % 2), .0085, 'cblue' if x < 0 else 'cred', 36, 8) for k in range(3)]; cy(-.12, -.01, .018, 'galv', h, 1.3, seg=16)
    bx(-.02, .02, -.5, -.005, 0, 1.75, 'lgrey', .004); bx(-.026, .026, -.505, -.495, 0, 1.75, 'galv', .002) # a steel wall keeps the two apart
    for x, t in ((-.8, 'OXYGEN'), (.8, 'ACETYLENE')): bx(x - .3, x + .3, -.014, -.004, 1.82, 2.0, 'cwhite', .003); decal((x, -.0146, 1.91), '-y', .52, .13, 'text:' + t)
def tin(x, y, z, r, h, mat, seed=0):
    """A can of paint: rims, lid, wire handle, label with a colour stripe."""
    lathe([(0, 0), (0, r), (.006, r + .003), (.012, r), (h - .014, r), (h - .008, r + .003), (h, r), (h, r * .9), (h - .006, r * .88), (h - .006, 0)], 'galv', (x, y, z), 'z', 30, ch=0); lathe([(0, r + .001), (h * .62, r + .001)], 'page', (x, y, z + h * .18), 'z', 30, ch=0); lathe([(0, r + .0018), (h * .28, r + .0018)], mat, (x, y, z + h * .46), 'z', 30, ch=0); cz(z + h - .005, z + h - .003, r * .5, mat, x, y, seg=20, ch=0)
    t = .5 * ((seed * 7) % 5 - 2) * .3; c, s = math.cos(t), math.sin(t); pipe([(x - r * c, y - r * s, z + h * .8), (x - r * .9 * c + s * r * .75, y - r * .9 * s - c * r * .75, z + h * .55), (x + r * .9 * c + s * r * .75, y + r * .9 * s - c * r * .75, z + h * .55), (x + r * c, y + r * s, z + h * .8)], .0022, 'steel', .05, 5); [ball((x + q * r * c, y + q * r * s, z + h * .8), .008, 'steel', 8) for q in (-1, 1)]
    bx(x - r * .4, x + r * .3, y - r - .0035, y - r - .0005, z + h * .24, z + h * .28, 'cblack', 0); bx(x - r * .4, x + r * .05, y - r - .0035, y - r - .0005, z + h * .33, z + h * .36, 'cblack', 0)
@F('paint_rack', 60000, .0035)
def paint_rack():
    """Cans stand in trays, so that a leak stays there, with a bar before them; rollers, brushes and thinner on the top shelf."""
    for x in (-.975, .975):
        for y in (-.425, -.02): bx(x - .02, x + .02, y - .018, y + .018, 0, 1.9, 'galv', .003); bx(x - .035, x + .035, y - .03, y + .03, 0, .008, 'galv', 0)
        cyl((x, -.42, .15), (x, -.03, 1.1), .006, 'galv', seg=8); cyl((x, -.42, 1.1), (x, -.03, .15), .006, 'galv', seg=8)
    C = ('cred', 'cgreen', 'cblue', 'cyellow', 'cwhite', 'dark', 'corange'); n = 0
    for z in (.1, .66, 1.22, 1.72):
        prism(rect(1.93, .42, 0, -.222), z, z + .045, 'galv', 'z', [rect(1.922, .412, 0, -.222)], ch=0); bx(-.964, .964, -.43, -.014, z, z + .006, 'galv', 0)
        if z < 1.7:
            cx(-.98, .98, .0095, 'stainless', y=-.45, z=z + .17, seg=14); [cy(-.452, -.42, .008, 'galv', x, z + .17, seg=10) for x in (-.96, .96)]; x = -.93
            while x < .8:
                big = (n * 5 + int(z * 10)) % 3; r, h = ((.135, .33), (.1, .24), (.082, .2))[big]
                if x + 2 * r > .95: break
                tin(x + r, -.25 if big == 0 else -.3, z + .006, r, h, C[(n * 3 + big) % 7], n)
                if big: tin(x + r + .005, -.3 + 2 * r + .012 if -.3 + 3 * r + .012 < -.02 else -.3, z + .006 + (0 if -.3 + 3 * r + .012 < -.02 else h), r, h, C[(n * 3 + 3) % 7], n + 1)
                x += 2 * r + .022; n += 1
        else:
            for k in range(3): u = -.8 + .22 * k; cy(-.36, -.14, .03, ('sheet', 'towelw', 'sheet')[k], u, z + .04, seg=22); pipe([(u, -.36, z + .04), (u, -.4, z + .04), (u + .07, -.41, z + .04), (u + .07, -.41, z + .13)], .004, 'steel', .02, 7)
            for k in range(4): u = -.12 + .07 * k; bx(u - .025, u + .025, -.36, -.29, z + .01, z + .026, 'towelw', .002); bx(u - .026, u + .026, -.29, -.25, z + .008, z + .028, 'steel', .002); prism([(u - .02, -.25), (u + .02, -.25), (u + .009, -.19), (u + .012, -.1), (u - .012, -.1), (u - .009, -.19)], z + .01, z + .026, 'oakd', 'z', ch=.003)
            for k in range(3): u = .36 + .2 * k; box((u, -.22, z + .095), (.16, .1, .17), ('cblue', 'cwhite', 'cred')[k], .012); cz(z + .18, z + .2, .018, 'cblack', u + .05, -.22, seg=18); bow(u - .02, -.27, z + .2, .07, mat='cblack', r=.006, out=.0); bx(u - .05, u + .05, -.2712, -.27, z + .05, z + .13, 'page', 0); bx(u - .03, u + .03, -.2718, -.271, z + .075, z + .105, 'corange', 0)
    bx(-.5, .5, -.452, -.448, 1.83, 1.9, 'cyellow', .002); cx(-.98, .98, .008, 'galv', y=-.44, z=1.865, seg=10); decal((0, -.4526, 1.865), '-y', .26, .06, 'text:NO SMOKING')

# ---------------------------------------------------------------------------------------------------------------------
# Garbage
# ---------------------------------------------------------------------------------------------------------------------
@F('garbage_bins', 40000, .004)
def garbage_bins():
    """Four wheeled bins in a row, one colour for every kind of garbage."""
    names = ('PAPER', 'GLASS', 'PLASTIC', 'FOOD')
    for i, m in enumerate(('cblue', 'cgreen', 'cyellow', 'cred')):
        x = -1.05 + .7 * i; loops = []
        for z, w, d, r in ((.1, .46, .5, .05), (.14, .48, .52, .06), (.95, .58, .66, .07), (.96, .6, .68, .07), (.985, .61, .69, .07)): loops.append([(p[0], p[1], z) for p in rrect(w, d, r, x, -.42 + (.66 - d) / 2 * .5, 5)])
        k = len(loops[0]); add([p for l in loops for p in l], [[a * k + b, a * k + (b + 1) % k, (a + 1) * k + (b + 1) % k, (a + 1) * k + b] for a in range(len(loops) - 1) for b in range(k)] + [list(reversed(range(k)))], m)
        # Lid: bulges, with a folded rim, hinges and two grips
        top = [[(p[0], p[1], z) for p in rrect(w, d, r, x, -.415, 5)] for z, w, d, r in ((.985, .63, .71, .07), (1.02, .635, .715, .07), (1.045, .6, .68, .07), (1.06, .5, .56, .07))]; add([p for l in top for p in l], [[a * k + b, a * k + (b + 1) % k, (a + 1) * k + (b + 1) % k, (a + 1) * k + b] for a in range(3) for b in range(k)] + [[3 * k + b for b in range(k)]], m)
        bx(x - .31, x + .31, -.77, -.755, .965, 1.012, m, .004); [bx(x + s * .15 - .035, x + s * .15 + .035, -.768, -.74, .99, 1.022, 'cblack', .004) for s in (-1, 1)]
        cx(x - .24, x + .24, .016, m, y=-.035, z=1.0, seg=16); [bx(x + s * .2 - .02, x + s * .2 + .02, -.1, -.03, .96, 1.01, m, .004) for s in (-1, 0, 1)]; [bx(x + s * .2 - .006, x + s * .2 + .006, -.725 + .02, -.68, .3, .9, m, .002) for s in (-1, 1)]
        cx(x - .27, x + .27, .012, 'steel', y=-.13, z=.1, seg=14)
        for s in (-1, 1): lathe([(-.025, 0), (-.025, .07), (-.022, .095), (.022, .095), (.025, .07), (.025, 0)], 'rubber', (x + s * .255, -.13, .1), 'x', 30, ch=0); cx(x + s * .255 - .028, x + s * .255 + .028, .055, 'gplastic', y=-.13, z=.1, seg=24); cx(x + s * .255 - .032, x + s * .255 + .032, .018, 'cblack', y=-.13, z=.1, seg=16)
        bx(x - .2, x + .2, -.727, -.72, .5, .8, 'page', .002); decal((x, -.7278, .74), '-y', .3, .085, 'text:' + names[i])
        if i == 0: [bx(x - .09 + .03 * j, x + .03 + .03 * j, -.729 - .0004 * j, -.7265, .54 + .012 * j, .66 + .012 * j, ('cblue', 'page', 'lblue')[j], 0) for j in range(3)]
        elif i == 1: lathe([(0, 0), (0, .025), (.07, .025), (.095, .01), (.13, .01), (.13, 0)], 'cgreen', (x, -.727, .54), 'z', 18, ch=0, scale=(1, .2))
        elif i == 2: lathe([(0, 0), (0, .027), (.05, .024), (.085, .028), (.115, .011), (.13, .011), (.13, 0)], 'cyellow', (x, -.727, .54), 'z', 18, ch=0, scale=(1, .2))
        else: cy(-.729, -.7265, .05, 'cred', x - .01, .595, seg=26, ch=0); bx(x - .004, x + .004, -.7295, -.7265, .64, .67, 'leafd', 0)
@F('garbage_press', 40000, .0035)
def garbage_press():
    """A press that makes plastic and cans small, with a finished bale beside it."""
    G = 'castgreen'; feet(-.48, .48, -.7, -.1, .08)
    # Chamber with a door in front: hinges, a wheel to lock it, a window of bars to see how full it is
    bx(-.55, .55, -.78, -.02, .08, .14, G, .005); bx(-.55, .55, -.06, -.02, .14, 1.16, G, .004); [bx(*sorted((s * .55, s * .51)), -.78, -.02, .14, 1.16, G, .006) for s in (-1, 1)]; [bx(*sorted((s * .556, s * .55)), y - .03, y + .03, .16, 1.14, G, .002) for s in (-1, 1) for y in (-.65, -.4, -.15)]
    bx(-.505, .505, -.815, -.78, .15, 1.02, 'lgrey', .006); [bx(-.49, .49, -.832, -.815, z - .03, z + .03, 'lgrey', .004) for z in (.28, .88)]; [bx(x - .03, x + .03, -.832, -.815, .17, 1.0, 'lgrey', .004) for x in (-.44, .44)]; [(cz(z - .05, z + .05, .016, 'steel', -.525, -.805, seg=16), bx(-.52, -.38, -.836, -.83, z - .03, z + .03, 'steel', .002)) for z in (.3, .86)]
    for k in range(5): bx(-.24, .24, -.8165, -.8145, .44 + .07 * k, .47 + .07 * k, 'cblack', 0)
    handwheel((.44, -.83, .58), (0, -1, 0), .1, 'cred'); cy(-.85, -.83, .03, 'steel', .44, .58, seg=20)
    # Frame, cylinder and the plate that comes down
    for s in (-1, 1): bx(*sorted((s * .5, s * .44)), -.66, -.14, 1.16, 2.06, 'galv', .004); bx(*sorted((s * .52, s * .42)), -.67, -.62, 1.16, 2.06, G, .004); bx(*sorted((s * .52, s * .42)), -.18, -.13, 1.16, 2.06, G, .004); [bolt((s * .47, -.67, z), '-y', .014) for z in (1.22, 1.3, 1.92, 2.0)]
    bx(-.55, .55, -.7, -.1, 2.02, 2.16, G, .01); [bx(x - .008, x + .008, -.7, -.1, 1.96, 2.02, G, .002) for x in (-.25, .25)]
    cz(1.72, 2.3, .085, 'dark', 0, -.4, seg=36); [cz(z, z + .03, .1, 'steel', 0, -.4, seg=36) for z in (1.72, 2.16, 2.28)]; [bolt((.088 * math.cos(q), -.4 + .088 * math.sin(q), 2.31), 'z', .011) for q in [math.tau * k / 8 for k in range(8)]]; cz(1.4, 1.72, .045, 'machined', 0, -.4, seg=32); torus((0, -.4, 1.72), 'z', .05, .008, 'rubber', 28, 7)
    bx(-.42, .42, -.7, -.1, 1.3, 1.34, 'dsteel', .004); [bx(-.42, .42, y - .012, y + .012, 1.34, 1.39, 'dsteel', .003) for y in (-.62, -.4, -.18)]; [bx(x - .012, x + .012, -.68, -.12, 1.34, 1.38, 'dsteel', .002) for x in (-.25, .25)]; cz(1.38, 1.41, .08, 'steel', 0, -.4, seg=28)
    [pipe([(s * .085, -.4, z), (s * .2, -.3, z), (s * .3, -.14, z + .02), (s * .3, -.08, 1.6), (.2 * s, -.07, 1.2)], .011, 'cblack', .07, 10) for s, z in ((1, 1.8), (-1, 2.22))]
    # Oil pump and motor behind a grille on the roof, control box with a red stop, gate with yellow bars
    box((-.38, -.34, 2.24), (.24, .3, .16), 'grey', .01); [bx(-.49 + .025 * k, -.478 + .025 * k, -.4915, -.489, 2.18, 2.3, 'cblack', 0) for k in range(9)]; cx(.2, .46, .075, 'castblue', y=-.34, z=2.245, seg=30); [cx(.23 + .03 * k, .237 + .03 * k, .083, 'castblue', y=-.34, z=2.245, seg=30) for k in range(7)]; bx(.24, .42, -.4, -.28, 2.16, 2.2, 'castblue', .003)
    box((.66, -.74, 1.42), (.18, .1, .34), 'cyellow', .012); bx(.55, .6, -.76, -.72, 1.4, 1.44, 'galv', .002); f = -.79
    cy(f - .012, f, .03, 'cyellow', .66, 1.52, seg=26); cy(f - .035, f - .01, .026, 'cred', .66, 1.52, seg=26, ch=.006); [(cy(f - .006, f, .02, 'stainless', .66 + d, 1.43, seg=20), cy(f - .013, f - .006, .014, c, .66 + d, 1.43, seg=20)) for d, c in ((-.04, 'cgreen'), (.04, 'cblack'))]; cy(f - .006, f, .014, 'lens_a', .66, 1.36, seg=16); plate(.66, f, 1.3, .13, .04, 'alu', 2); gland((.66, -.74, 1.25), (0, 0, -1), .012, 'brass', 'cblack', .1)
    for z in (1.22, 1.34, 1.46, 1.58, 1.7): cx(-.46, .46, .009, 'cyellow', y=-.7, z=z, seg=10)
    for x in (-.45, 0, .45): cz(1.18, 1.74, .011, 'cyellow', x, -.7, seg=12)
    plate(-.0, -.8325, .88, .3, .05, 'cyellow', 2); gauge((.3, -.7, 2.09), '-y', .035)
    # A bale: crushed bottles and cans, held by three straps
    X, Y, W, D, H = 1.04, -.4, .64, .54, .5; bx(X - W / 2 + .03, X + W / 2 - .03, Y - D / 2 + .03, Y + D / 2 - .03, .07, .07 + H - .03, 'dark', 0); n = 0; C = ('lblue', 'cwhite', 'glassy', 'cgreen', 'lblue', 'cred', 'page', 'cblue', 'alu', 'cwhite', 'corange')
    C = [c if c != 'glassy' else 'silver' for c in C]
    for side in range(4):
        for i in range(7):
            for j in range(5):
                n += 1; u = (i + .5) / 7 - .5 + .02 * ((n * 7) % 5 - 2); v = .07 + H * (j + .5) / 5; out = .004 * ((n * 11) % 6)
                c = (X + u * W * .95, Y - D / 2 - out + .03, v) if side == 0 else (X + u * W * .95, Y + D / 2 + out - .03, v) if side == 1 else (X - W / 2 - out + .03, Y + u * D * .95, v) if side == 2 else (X + W / 2 + out - .03, Y + u * D * .95, v)
                with at(*c, rx=(n * 37) % 50 - 25, ry=(n * 53) % 60 - 30, rz=(n * 29) % 50 - 25): box((0, 0, 0), (.105, .075, .1) if side < 2 else (.075, .105, .1), C[(n * 5) % 11], .018)
    for i in range(6):
        for j in range(5):
            n += 1
            with at(X + ((i + .5) / 6 - .5) * W * .94, Y + ((j + .5) / 5 - .5) * D * .94, .07 + H - .01 + .004 * ((n * 7) % 5), rx=(n * 41) % 40 - 20, ry=(n * 23) % 40 - 20, rz=(n * 31) % 70): box((0, 0, 0), (.12, .1, .07), C[(n * 3) % 11], .018)
    for d in (-.2, 0, .2): sweep([(X + d, Y - D / 2 - .02, .05), (X + d, Y - D / 2 - .02, .08 + H), (X + d, Y + D / 2 + .02, .08 + H), (X + d, Y + D / 2 + .02, .05)], rect(.016, .003), 'cblack', True, up=(1, 0, 0))
    [bx(X + s * .24 - .045, X + s * .24 + .045, Y - .3, Y + .3, 0, .022, 'wood', .002) for s in (-1, 0, 1)]; [bx(X - W / 2, X + W / 2, Y + q - .05, Y + q + .05, .022, .045, 'wood', .002) for q in (-.22, 0, .22)]

# ---------------------------------------------------------------------------------------------------------------------
# The worktop of the galley. Its middle is 0; its front looks to -y
# ---------------------------------------------------------------------------------------------------------------------
@F('galley_island', 60000, .003)
def galley_island():
    """A steel worktop with cupboards on both long sides, and on it a microwave oven, a mixer, a toaster and a board to cut on."""
    bx(-1.19, 1.19, -.53, .53, 0, .1, 'dsteel', .003); bx(-1.25, 1.25, -.59, .59, .1, .83, 'stainless', .004); prism(rrect(2.6, 1.3, .015, 0, 0, 3), .83, .87, 'stainless', 'z', ch=.004); bx(-1.28, 1.28, -.63, .63, .815, .83, 'dsteel', 0)
    for s in (-1, 1):
        for i, x in enumerate((-.83, 0, .83)):
            y0, y1 = sorted((s * .59, s * .612)); f = s * .612; draws = i == (1 if s < 0 else 2); cells = [(.13, .36), (.37, .59), (.6, .8)] if draws else [(.13, .8)]
            for a, b in cells:
                if draws: bx(x - .4, x + .4, y0, y1, a, b, 'stainless', .005); cx(x - .17, x + .17, .008, 'stainless', y=f + s * .035, z=b - .05, seg=12); [cyl((x + q * .15, f, b - .05), (x + q * .15, f + s * .035, b - .05), .006, 'stainless', seg=10) for q in (-1, 1)]
                else:
                    for q in (-1, 1): bx(*sorted((x + q * .003, x + q * .4)), y0, y1, a, b, 'stainless', .005); cz(.5, .7, .008, 'stainless', x + q * .05, f + s * .035, seg=12); [cyl((x + q * .05, f, z), (x + q * .05, f + s * .035, z), .006, 'stainless', seg=10) for z in (.52, .68)]; [bx(*sorted((x + q * .1, x + q * .3)), *sorted((f, f + s * .001)), .17 + .02 * k, .178 + .02 * k, 'cblack', 0) for k in range(4)]
    for s in (-1, 1): cy(-.6, .6, .009, 'stainless', x=s * 1.33, z=.8, seg=12); [cx(*sorted((s * 1.25, s * 1.33)), .007, 'stainless', y=y, z=.8, seg=10) for y in (-.55, .55)]; soft((s * 1.33, -.2 * s, .7), (.022, .36, .26), 'towel' if s < 0 else 'towelw', .01, .002, n=5)
    # Microwave oven
    x = -.72; box((x, 0, 1.055), (.58, .44, .34), 'stainless', .01); [cz(.87, .886, .016, 'rubber', x + a * .24, b * .17, seg=14) for a in (-1, 1) for b in (-1, 1)]; f = -.22; bx(x - .28, x + .13, f - .018, f, .9, 1.21, 'cblack', .006); bx(x - .24, x + .07, f - .0195, f - .017, .94, 1.17, 'screen', 0); cz(.93, 1.18, .009, 'stainless', x + .105, f - .045, seg=12); [cyl((x + .105, f - .018, z), (x + .105, f - .045, z), .007, 'stainless', seg=10) for z in (.95, 1.16)]
    bx(x + .145, x + .275, f - .008, f, .9, 1.21, 'cblack', .003); bx(x + .155, x + .265, f - .0092, f - .0075, 1.155, 1.195, 'lens_g', 0); [bx(x + .157 + .037 * i, x + .187 + .037 * i, f - .011, f - .0075, 1.03 + .03 * j, 1.052 + .03 * j, 'gplastic', .001) for i in range(3) for j in range(4)]; cy(f - .026, f - .008, .027, 'stainless', x + .21, .965, seg=28); bx(x + .2085, x + .2115, f - .0268, f - .0258, .97, .99, 'cblack', 0)
    [bx(x - .2 + .02 * k, x - .19 + .02 * k, .2195, .2212, 1.1, 1.18, 'cblack', 0) for k in range(20)]
    # Mixer: a bowl under a head with its hook
    x = .55; prism(rrect(.26, .42, .07, x, .05, 6), .87, .91, 'cwhite', 'z', ch=.01); prism([(.12, .9), (.25, .9), (.24, 1.24), (.14, 1.26)], x - .065, x + .065, 'cwhite', 'x', ch=.02); loops = [[(x + a, y, z) for a, z in circ(r, 20, 0, 1.3)] for y, r in ((.285, .04), (.26, .078), (.1, .09), (-.12, .085), (-.2, .065), (-.215, .03))]
    k = 20; add([p for l in loops for p in l], [[a * k + b, a * k + (b + 1) % k, (a + 1) * k + (b + 1) % k, (a + 1) * k + b] for a in range(5) for b in range(k)] + [list(reversed(range(k))), [5 * k + b for b in range(k)]], 'cwhite'); torus((x, -.02, 1.3), 'y', .089, .005, 'stainless', 32, 6); cz(1.17, 1.23, .03, 'stainless', x, -.1, seg=24); cx(x + .085, x + .105, .024, 'cblack', y=.1, z=1.3, seg=24)
    lathe([(0, 0), (0, .06), (.02, .06), (.03, .075), (.1, .12), (.21, .128), (.214, .134), (.218, .128), (.21, .122), (.1, .114), (.035, .07), (.035, 0)], 'stainless', (x, -.1, .91), 'z', 44, ch=0); pipe([(x, -.1, 1.17), (x, -.1, 1.08), (x + .045, -.1, 1.03), (x + .02, -.1, .97), (x - .035, -.1, .99)], .007, 'stainless', .03, 10); lathe([(0, 0), (0, .102), (.012, .07), (.016, 0)], 'sheet', (x, -.1, .99), 'z', 28, ch=0); pipe([(x + .13, -.06, 1.02), (x + .18, -.05, 1.03), (x + .18, -.14, 1.03), (x + .125, -.14, 1.02)], .006, 'stainless', .02, 8)
    # Toaster with two slices, a board with bread and a knife, a rack with ladles, and sockets in a post
    box((1.05, .32, .965), (.3, .19, .17), 'stainless', .025); [bx(.94, 1.16, .32 + q - .016, .32 + q + .016, 1.049, 1.0515, 'cblack', 0) for q in (-.04, .04)]; [bx(.97, 1.11, .32 + q - .009, .32 + q + .009, 1.03, 1.1, 'food', .006) for q in (-.04, .04)]; bx(.885, .9, .3, .34, .97, .985, 'cblack', .003); cx(.89, .9, .014, 'cblack', y=.36, z=.92, seg=18)
    bx(.82, 1.22, -.5, -.22, .87, .892, 'oak', .005); soft((.98, -.36, .94), (.26, .12, .1), 'food', .045, .008, n=7); [bx(1.13 + .018 * i, 1.14 + .018 * i, -.42, -.3, .892, .99, 'food', .004) for i in range(2)]; prism([(.86, -.47), (1.03, -.47), (1.06, -.462), (1.03, -.45), (.86, -.45)], .893, .8955, 'stainless', 'z', ch=0); bx(.76, .87, -.47, -.45, .892, .907, 'cblack', .004)
    lathe([(0, 0), (0, .06), (.15, .065), (.15, .061), (.006, .056), (.006, 0)], 'stainless', (.05, .36, .87), 'z', 30, ch=0); [cyl((.05 + .02 * math.cos(q), .36 + .02 * math.sin(q), .89), (.05 + .075 * math.cos(q), .36 + .075 * math.sin(q), 1.16), .004, 'stainless', seg=8) for q in (.3, 1.5, 2.7, 3.9, 5.1)]; [ball((.05 + .078 * math.cos(q), .36 + .078 * math.sin(q), 1.175), .025, 'stainless' if i % 2 else 'oakd', 14, .6) for i, q in enumerate((.3, 1.5, 2.7, 3.9, 5.1))]
    box((-.15, .3, .95), (.1, .1, .16), 'stainless', .006); [(bx(-.15 + s * .05 - .002, -.15 + s * .05 + .002, .265, .335, .915, .985, 'cwhite', .001), [cx(-.15 + s * .0505 - .002, -.15 + s * .0505 + .002, .004, 'cblack', y=.3 + d, z=.95, seg=10, ch=0) for d in (-.01, .01)]) for s in (-1, 1)]
    pipe([(-.5, .22, .93), (-.42, .3, .88), (-.3, .31, .88), (-.2, .3, .95)], .004, 'cblack', .05, 6); pipe([(.55, .28, .92), (.4, .36, .876), (.0, .28, .876), (-.1, .3, .95)], .004, 'cblack', .05, 6)
