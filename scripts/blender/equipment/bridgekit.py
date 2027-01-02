"""Parts of the navigation bridge that somebody on the walk sees from an arm's length: window frames with their seals, wipers, the ledge under
the windows with its hand rail, panels and dials above them, fittings in the ceiling, the plain desk beside the main console, and what stands
on the open wings.

All are in bridge_kit.glb, each as its own node. What hangs on a wall has the wall at x = 0 and looks to +x; what stands on a floor looks to
+x as well, where the officer stands. What is 'white' takes the colour of the place (src/vessel/walk-parts.ts). Metres, z up."""
import math
from mathutils import Vector as V
from kit import add, at, ball, bx, cx, cy, cz, cyl, lathe, prism, sweep, circ, torus, rrect, rect, bolt, pipe, part, gland, box, button, fillet, helix
from deck import fitting

P = 'white'
NAMES = ['winbar', 'wincorner', 'winscrew', 'wiper', 'clearview', 'railfoot', 'ledge', 'switches', 'dials', 'loudspeaker', 'detector', 'airoutlet', 'spot', 'sidedesk', 'binoculars', 'flags', 'doorhinge', 'standfoot',
         'wingdesk', 'rib', 'screenpost', 'deckbox', 'closer', 'louvrelamp', 'sidelight', 'papers', 'wiperarm', 'wiperblade', 'panelstrip']
AT = {n: i * 6. for i, n in enumerate(NAMES)}
WIDE, SEAL = .05, .012 # of a window frame, and of the rubber inside it
# Cut through the frame of a window: (towards the glass, away from the wall)
METAL = [(0, 0), (0, .010), (.006, .016), (.040, .019), (WIDE, .014), (WIDE, 0)]
RUBBER = [(WIDE - .002, -.066), (WIDE - .002, .011), (WIDE + .004, .016), (WIDE + SEAL, .006), (WIDE + SEAL + .004, -.066)]

def needle(x, y, z, r, deg, mat='cred'):
    """Pointer of a dial that looks to +x; 0 is up, clockwise for who looks at it."""
    t = math.radians(deg); d = V((0, math.sin(t), math.cos(t))); o = V((x, y, z)); cyl(o - d * r * .22, o + d * r * .86, r * .035, mat, r2=r * .012, seg=6, ch=0); cx(x - .002, x + .003, r * .09, 'cblack', y=y, z=z, seg=14, ch=0)
def dial(x, y, z, r, a0, a1, n, major, deg, face='wplastic', ink='cblack', bands=()):
    """A round dial with its rim, a scale of n steps from a0 to a1 degrees, and a pointer."""
    lathe([(-.02, 0), (-.02, r * 1.12), (.006, r * 1.16), (.012, r * 1.12), (.013, r * 1.0), (.004, r * .99), (.004, 0)], 'cblack', (x, y, z), 'x', 40, ch=0); cx(x + .004, x + .0048, r * .985, face, y=y, z=z, seg=36, ch=0)
    for b0, b1, c in bands: torus((x + .005, y, z), 'x', r * .9, r * .035, c, 40, 4, b0, b1)
    for i in range(n + 1):
        t = math.radians(a0 + (a1 - a0) * i / n); d = V((0, math.sin(t), math.cos(t))); o = V((x + .0052, y, z)); big = i % major == 0; cyl(o + d * r * (.72 if big else .82), o + d * r * .95, r * (.022 if big else .011), ink, seg=4, ch=0)
    needle(x + .0085, y, z, r, deg)
def rocker(x, y, z, on):
    """Switch with a small window; it looks to +x."""
    bx(x, x + .003, y - .012, y + .012, z - .019, z + .019, 'cblack', .001); prism([(x + .003, z - .015), (x + (.005 if on else .011), z - .015), (x + .005, z), (x + (.011 if on else .005), z + .015), (x + .003, z + .015)], y - .009, y + .009, 'plastic', 'y', ch=0); bx(x + .003, x + .0045, y - .005, y + .005, z + .024, z + .029, 'cgreen' if on else 'gplastic', 0)
def label(x, y, z, w=.03): bx(x, x + .0008, y - w / 2, y + w / 2, z - .004, z + .004, 'cwhite', 0); [bx(x + .0008, x + .001, y - w * .36 + w * .15 * k, y - w * .36 + w * (.15 * k + .1), z - .0015, z + .0015, 'cblack', 0) for k in range(5)]
def louvres(x0, x1, y0, y1, z, n):
    """Slots in a top plate, lengthwise along y."""
    bx(x0, x1, y0, y1, z - .006, z - .003, 'cblack', 0); [bx(x0 + (x1 - x0) * (i + .25) / n, x0 + (x1 - x0) * (i + .7) / n, y0, y1, z - .003, z + .002, 'dark', 0) for i in range(n)]

@fitting('bridge_kit', detail=.85, least=.001, tris=120000, move={n: (n + '$', (x, 0, 0)) for n, x in AT.items()})
def bridge_kit():
    o = AT['winbar']
    with part('winbar'): # one metre of frame along z, glass towards -y; the code draws it longer or shorter
        for sec, m in ((METAL, P), (RUBBER, 'rubber')): prism([(o + d, -u) for u, d in sec], 0, 1, m, 'z', ch=0)
    o = AT['wincorner']; R = .085; O = .12
    with part('wincorner'): # from a bar that ends below it at z = -.12 to one that runs on towards -y
        # The plate has a square outer corner and a round inner one: both lie on the middle (-.12, -.12)
        inner = lambda off: [(-O + (O - off) * math.cos(t), -O + (O - off) * math.sin(t)) for t in [math.pi / 2 * i / 9 for i in range(10)]]
        outline = [(0, -O), (0, 0), (-O, 0)] + [(y, z) for y, z in reversed(inner(WIDE))]
        prism(outline, o, o + .014, P, 'x', ch=0)
        sweep([V((o, *p)) + V((.016, 0, 0)) for p in inner(WIDE - .004)], circ(.0035, 6), P)
        sweep([V((o - .0275, *p)) for p in inner(WIDE + SEAL / 2)], [(d, u) for u, d in ((-SEAL / 2 - .002, -.0385), (-SEAL / 2 - .002, .0385), (SEAL / 2, .0335), (SEAL / 2 + .002, -.0385))], 'rubber', up=(1, 0, 0))
    o = AT['winscrew']
    with part('winscrew'): lathe([(0, 0), (0, .0075), (.0025, .0068), (.0042, .004), (.0042, .0026), (.0022, .0024), (.0022, 0)], 'stainless', (o, 0, 0), 'x', 12, ch=0)
    o = AT['wiper']
    with part('wiper'): # outside, x towards the sea; 0 is the middle of the top edge of the glass. Two arms keep the blade upright
        box((o + .07, 0, .15), (.13, .30, .15), P, .012); cx(o + .135, o + .165, .022, 'stainless', y=-.06, z=.13, seg=18); cx(o + .135, o + .165, .016, 'stainless', y=.06, z=.13, seg=18); [bolt((o + .135, y, z), 'x', .006, 'stainless') for y in (-.13, .13) for z in (.09, .21)]
        pipe([(o + .05, .15, .2), (o + .05, .26, .2), (o + .05, .26, .03), (o + .07, .26, -.01)], .006, 'copper', .03, 8); gland((o + .07, -.15, .15), (0, -1, 0), .009, 'brass', 'cblack', .05)
    o = AT['wiperarm']
    with part('wiperarm'): # hangs straight down from its axle, which is 0; the code swings it
        cx(o - .008, o + .014, .014, 'stainless', seg=18); cyl((o + .006, 0, 0), (o - .04, 0, -.5), .0075, 'stainless', seg=10); cyl((o - .04, 0, -.5), (o - .058, 0, -.77), .0055, 'stainless', seg=10); ball((o - .058, 0, -.77), .012, 'stainless', 12)
    o = AT['wiperblade']
    with part('wiperblade'): # 0 is between the ends of the two arms
        bx(o - .012, o + .004, -.085, .085, -.014, .014, 'cblack', .002); bx(o - .025, o - .008, -.009, .009, -.4, .39, 'cblack', .002); prism([(o - .022, -.007), (o - .022, .007), (o - .032, 0)], -.41, .4, 'rubber', 'z', ch=0); [bx(o - .022, o, -.011, .011, z - .02, z + .02, 'dark', .002) for z in (-.24, 0, .24)]
    o = AT['panelstrip']
    with part('panelstrip'): # one metre along z; covers the joint between two panels
        prism([(o - .001, -.02), (o + .0035, -.0185), (o + .0035, -.006), (o + .0012, -.004), (o + .0012, .004), (o + .0035, .006), (o + .0035, .0185), (o - .001, .02)], 0, 1, P, 'z', ch=0)
    o = AT['clearview']
    with part('clearview'): # a round pane that spins so fast that no water stays on it: rim, motor in the middle and its bridge
        lathe([(-.016, .165), (-.016, .188), (.012, .188), (.016, .18), (.016, .17), (.008, .165)], 'alu', (o, 0, 0), 'x', 56, ch=0); torus((o, 0, 0), 'x', .19, .006, 'rubber', 56, 6)
        cx(o - .004, o + .05, .034, 'plastic', seg=28); cx(o + .05, o + .056, .026, 'alu', seg=24); bx(o + .012, o + .024, -.172, .172, -.011, .011, 'alu', .003); cyl((o + .03, -.03, 0), (o + .03, -.16, -.012), .005, 'cblack', seg=8, ch=0); [bolt((o + .016, .177 * math.cos(t), .177 * math.sin(t)), 'x', .004, 'stainless') for t in [math.tau * (i + .5) / 8 for i in range(8)]]
    o = AT['railfoot']
    with part('railfoot'): # holds a grab rail .09 from the wall
        cx(o, o + .008, .032, P, seg=24, ch=.002); cx(o + .008, o + .09, .010, P, seg=14); cy(-.028, .028, .0215, P, x=o + .09, seg=20, ch=.003); [cx(o + .008, o + .011, .0045, 'stainless', y=y, z=z, seg=10, ch=0) for y, z in ((-.02, -.012), (.02, -.012), (0, .023))]
    o = AT['ledge']
    with part('ledge'): # 1.96 m of the ledge below the front windows, top at z = 0: warm air against mist, a switch plate, doors for the wiring
        bx(o, o + .155, -.979, .979, -.03, 0, P, .006); bx(o, o + .15, -.979, .979, -.034, -.03, 'cblack', 0); [louvres(o + .018, o + .07, y - .2, y + .2, 0, 4) for y in (-.72, -.24, .24, .72)]
        cy(-.979, .979, .0045, 'rubber', x=o + .1545, z=-.015, seg=8)
        bx(o, o + .125, -.979, .979, -1.05, -.034, P, 0); bx(o, o + .112, -.979, .979, -1.13, -1.05, 'dark', 0)
        for y in (-.735, -.245, .245, .735):
            bx(o + .125, o + .133, y - .241, y + .241, -1.04, -.05, P, .003); bx(o + .133, o + .136, y + .16, y + .215, -.16, -.115, 'cblack', .001); bx(o + .136, o + .141, y + .17, y + .205, -.143, -.132, 'alu', .001)
            for z in (-1.0, -.09): cx(o + .133, o + .1355, .005, 'stainless', y=y - .22, z=z, seg=10, ch=0)
            for k in range(7): bx(o + .1325, o + .1338, y - .12, y + .12, -.98 + .02 * k, -.971 + .02 * k, 'cblack', 0)
    o = AT['switches']
    with part('switches'): # wipers, heating of the glass and lights: hangs above a window, 1.3 wide
        prism([(o, -.13), (o + .09, -.17), (o + .175, .14), (o + .155, .165), (o, .165)], -.65, .65, P, 'y', ch=.006)
        t = math.degrees(math.atan2(.085, .31))
        with at(x=o + .1325, z=-.015, ry=t):
            bx(.0, .003, -.62, .62, -.14, .14, 'dark', .001); [cx(.003, .005, .005, 'stainless', y=y, z=z, seg=10, ch=0) for y in (-.605, .605) for z in (-.125, .125)]
            for g, n in ((-.44, 5), (0, 6), (.44, 5)):
                bx(.003, .004, g - .2, g + .2, .105, .125, 'cwhite', 0); [bx(.004, .0043, g - .15 + .05 * k, g - .115 + .05 * k, .112, .118, 'cblack', 0) for k in range(6)]
                for k in range(n):
                    for j, z in enumerate((.055, -.04)): y = g + (k - (n - 1) / 2) * .062; rocker(.003, y, z, (k * 7 + j * 3 + int(g * 9)) % 4 < 1); label(.003, y, z - .032)
                bx(.003, .0038, g - .19, g + .19, -.101, -.099, 'cwhite', 0)
            for y in (-.22, .22): bx(.003, .0035, y - .001, y + .001, -.1, .12, 'cwhite', 0)
            for k in range(6): cx(.003, .016, .012, 'cblack', y=-.5 + .2 * k, z=-.118, seg=20, ch=.002); bx(.016, .0168, -.501 + .2 * k, -.499 + .2 * k, -.118, -.108, 'cwhite', 0)
    o = AT['dials']
    with part('dials'): # clock, heel of the ship, air pressure and temperature, in a row above a window, 1.3 wide
        prism([(o, -.13), (o + .09, -.17), (o + .175, .14), (o + .155, .165), (o, .165)], -.65, .65, P, 'y', ch=.006); t = math.degrees(math.atan2(.085, .31))
        with at(x=o + .1325, z=-.015, ry=t):
            bx(.0, .003, -.62, .62, -.14, .14, 'dark', .001); [cx(.003, .005, .005, 'stainless', y=y, z=z, seg=10, ch=0) for y in (-.605, .605) for z in (-.125, .125)]
            dial(.012, -.45, .01, .088, 0, 360, 60, 5, 305); needle(.021, -.45, .01, .062, 50, 'cblack')
            dial(.012, -.15, .01, .088, 120, 240, 24, 4, 180, 'cblack', 'cwhite', ((206, 240, 'cred'), (120, 154, 'cgreen')))
            dial(.012, .15, .01, .088, -135, 135, 40, 5, 34); dial(.012, .45, .01, .088, -135, 135, 40, 5, -38)
            [label(.003, y, -.115, .07) for y in (-.45, -.15, .15, .45)]
    o = AT['loudspeaker']
    with part('loudspeaker'): # in the ceiling: hangs below z = 0
        lathe([(0, 0), (0, .105), (-.006, .105), (-.012, .096), (-.012, 0)], P, (o, 0, 0), 'z', 36, ch=0); [torus((o, 0, -.0125), 'z', r, .0022, 'cblack', 32, 4) for r in (.016, .03, .044, .058, .072, .084)]; [bx(o - .088 if k else o - .002, o + .088 if k else o + .002, -.002 if k else -.088, .002 if k else .088, -.0155, -.012, P, 0) for k in (0, 1)]
    o = AT['detector']
    with part('detector'): lathe([(0, 0), (0, .055), (-.012, .055), (-.016, .046), (-.030, .044), (-.046, .030), (-.050, 0)], 'wplastic', (o, 0, 0), 'z', 32, ch=0); [cyl((o + .0445 * math.cos(t), .0445 * math.sin(t), -.018), (o + .0445 * math.cos(t), .0445 * math.sin(t), -.029), .0035, 'cblack', seg=6, ch=0) for t in [math.tau * i / 16 for i in range(16)]]; ball((o + .035, 0, -.041), .004, 'cred', 8)
    o = AT['airoutlet']
    with part('airoutlet'): # air comes out round four nested frames
        for i, h in enumerate((.20, .155, .11, .065)):
            z = -.004 - .004 * i; loop = [(h, h), (-h, h), (-h, -h), (h, -h)]
            for k in range(4): a, b = loop[k], loop[(k + 1) % 4]; n = V((a[0] + b[0], a[1] + b[1], 0)).normalized(); A, B = V((o + a[0], a[1], z)), V((o + b[0], b[1], z)); q = [A, B, B - (B - V((o, 0, z))) * (.034 / h) + V((0, 0, .004 )), A - (A - V((o, 0, z))) * (.034 / h) + V((0, 0, .004))]; add(q + [p - V((0, 0, .002)) for p in q], [[0, 1, 2, 3], [7, 6, 5, 4], [0, 4, 5, 1], [2, 6, 7, 3], [1, 5, 6, 2], [3, 7, 4, 0]], P)
        bx(o - .03, o + .03, -.03, .03, -.022, -.018, P, .001); bx(o - .19, o + .19, -.19, .19, -.002, -.0005, 'cblack', 0)
    o = AT['spot']
    with part('spot'): # small reading lamp on a ball joint in the ceiling
        cz(-.012, 0, .05, P, x=o, seg=28, ch=.002); ball((o, 0, -.02), .024, 'cblack', 18)
        with at(x=o, z=-.02, ry=25): lathe([(-.1, 0), (-.1, .032), (-.096, .036), (-.05, .033), (-.03, .018), (-.01, .014), (-.01, 0)], 'cblack', (0, 0, 0), 'z', 28, ch=0); cz(-.1012, -.1, .029, 'foam', seg=24, ch=0); torus((0, 0, -.1), 'z', .0315, .003, 'alu', 28, 6)
    o = AT['sidedesk']
    with part('sidedesk'): # the desk beside the main console: 2.6 long, .9 deep, its top at .93; 0 is its middle on the floor
        bx(o - .36, o + .36, -1.2, 1.2, 0, .09, 'dark', .004); bx(o - .4, o + .39, -1.25, 1.25, .09, .88, P, .008); bx(o - .45, o + .45, -1.3, 1.3, .885, .93, 'dark', .012); cy(-1.29, 1.29, .006, 'rubber', x=o + .449, z=.908, seg=8)
        bx(o - .405, o + .405, -1.262, 1.262, .872, .886, 'cblack', 0)
        for i, y in enumerate((-.935, -.312, .312, .935)):
            a, b = (.1, .86) if i != 1 else (.1, .60); bx(o + .39, o + .408, y - .305, y + .305, a, b, P, .005)
            if i == 1: [bx(o + .39, o + .408, y - .305, y + .305, z, z + .12, P, .005) or sweep([V((o + .408, y - .07, z + .07)), V((o + .435, y - .06, z + .07)), V((o + .435, y + .06, z + .07)), V((o + .408, y + .07, z + .07))], circ(.005, 8), 'stainless') for z in (.61, .74)]
            s = 1 if i % 2 else -1; h = b - .13; sweep([V((o + .408, y + s * .25, h - .07)), V((o + .438, y + s * .25, h - .06)), V((o + .438, y + s * .25, h + .06)), V((o + .408, y + s * .25, h + .07))], circ(.006, 8), 'stainless'); cx(o + .408, o + .414, .011, 'stainless', y=y + s * .25, z=h - .13, seg=16)
            for z in (a + .1, b - .1): cz(z - .03, z + .03, .006, 'stainless', x=o + .41, y=y - s * .308, seg=10)
            for k in range(6): bx(o + .4075, o + .4088, y - .13, y + .13, .16 + .022 * k, .17 + .022 * k, 'cblack', 0)
        # Something to hold, as on the main console
        pipe([(o + .44, -1.22, .86), (o + .5, -1.22, .86), (o + .5, 1.22, .86), (o + .44, 1.22, .86)], .0155, 'stainless', .045, 14); [cyl((o + .39, y, .84), (o + .5, y, .86), .009, 'stainless', seg=10) for y in (-.62, 0, .62)]
        for y in (-1.262, 1.262): bx(o - .33, o + .33, y - .004, y + .004, .14, .84, P, .002); [cy(y - .006, y + .006, .006, 'stainless', x=o + u, z=z, seg=10) for u in (-.3, .3) for z in (.17, .81)]
    o = AT['binoculars']
    with part('binoculars'): # two pairs in their boxes on the wall
        for y in (-.14, .14):
            bx(o, o + .012, y - .125, y + .125, -.13, .13, 'wood', .002); bx(o, o + .13, y - .125, y + .125, -.13, -.118, 'wood', .002); [bx(o, o + .13, y + s * .12 - .005, y + s * .12 + .005, -.118, .03, 'wood', .002) for s in (-1, 1)]; bx(o + .12, o + .13, y - .115, y + .115, -.118, -.02, 'wood', .002)
            for s in (-1, 1):
                v = y + s * .046; lathe([(-.1, 0), (-.1, .033), (-.02, .030), (.01, .026), (.03, .026), (.075, .02), (.08, .0205), (.1, .0205), (.1, .015), (.095, 0)], 'cblack', (o + .066, v, 0), 'z', 24, ch=.001); torus((o + .066, v, .07), 'z', .0195, .003, 'rubber', 20, 6)
            cz(-.01, .06, .009, 'plastic', x=o + .066, y=y, seg=14); bx(o + .05, o + .082, y - .045, y + .045, .0, .01, 'cblack', .002); bx(o + .05, o + .082, y - .045, y + .045, .045, .054, 'cblack', .002); sweep([V((o + .07, y - .065, .05)), V((o + .135, y - .05, .0)), V((o + .142, y - .02, -.09)), V((o + .142, y + .02, -.09)), V((o + .135, y + .05, .0)), V((o + .07, y + .065, .05))], rect(.003, .014), 'cblack')
    o = AT['flags']
    with part('flags'): # signal flags, rolled up in their pigeon holes: 1.2 wide, .9 high, 0 in the middle
        bx(o, o + .008, -.6, .6, -.45, .45, 'wood', 0); [bx(o, o + .15, -.6, .6, z - .007, z + .007, 'wood', .002) for z in [-.45 + .15 * k for k in range(7)]]; [bx(o, o + .149, y - .006, y + .006, -.45, .45, 'wood', .001) for y in [-.594 + .1485 * k for k in range(9)]]
        C = ('cred', 'cyellow', 'cblue', 'cwhite', 'cgreen', 'corange', 'cblack')
        for j in range(6):
            for i in range(8):
                if (i * 5 + j * 3) % 11 == 4: continue
                y, z = -.52 + .1485 * i, -.375 + .15 * j; c, d = C[(i * 3 + j * 5) % 7], C[(i * 3 + j * 5 + 2 + i % 2) % 7]; q = .05 + .006 * ((i + j) % 3); e = o + .1 + .012 * ((i * j) % 4)
                lathe([(0, 0), (0, q), (e - o - .02, q * .97), (e - o - .008, q * .9), (e - o - .008, q * .78), (e - o - .018, q * .7), (e - o - .012, q * .6), (e - o - .012, q * .42), (e - o - .02, q * .36), (e - o - .02, 0)], c, (o + .008, y, z - .143 / 2 + q + .002), 'x', 26, ch=0); torus((e - .006, y, z - .143 / 2 + q + .002), 'x', q * .5, q * .1, d, 14, 5)
                bx(o + .15, o + .1515, y - .03, y + .03, z - .08, z - .07, 'cwhite', 0)
    o = AT['doorhinge']
    with part('doorhinge'): # barrel along z on a door that looks to +x
        for s in (-1, 1): bx(o, o + .004, s * .022 - .019, s * .022 + .019, -.05, .05, P, .001); [cx(o + .004, o + .006, .0045, 'stainless', y=s * .026, z=z, seg=10, ch=0) for z in (-.034, 0, .034)]
        [cz(z - .0155, z + .0155, .009, P, x=o + .006, seg=14, ch=.001) for z in (-.034, 0, .034)]; [cz(z - .003, z + .003, .007, 'stainless', x=o + .006, seg=12) for z in (-.053, .053)]
    o = AT['standfoot']
    with part('standfoot'): # foot of a post, .7 long
        prism(rrect(.7, .14, .02, o, 0, 3), 0, .014, P, 'z', ch=.003)
        for s in (-1, 1): prism([(o + s * .05, .014), (o + s * .2, .014), (o + s * .05, .2)], -.006, .006, P, 'y', ch=.001); [bolt((o + s * u, y, .014), 'z', .011, 'galv') for u in (.27,) for y in (-.04, .04)]
    o = AT['wingdesk']
    with part('wingdesk'): # the console for going alongside, 1.5 long and .6 deep; the officer stands at +x
        bx(o - .28, o + .24, -.7, .7, 0, .08, 'dark', .004); prism([(o - .3, .08), (o + .28, .08), (o + .28, .86), (o + .33, .93), (o + .33, .97), (o - .17, 1.13), (o - .3, 1.13)], -.75, .75, P, 'y', ch=.01)
        for y in (-.49, 0, .49): bx(o + .28, o + .292, y - .235, y + .235, .12, .82, P, .005); cx(o + .292, o + .3, .016, 'stainless', y=y + .19, z=.5, seg=18); bx(o + .3, o + .306, y + .184, y + .196, .487, .513, 'stainless', .001); [cz(z - .035, z + .035, .007, 'stainless', x=o + .292, y=y - .235, seg=10) for z in (.22, .72)]; [bx(o + .2915, o + .2928, y - .11, y + .11, .17 + .022 * k, .18 + .022 * k, 'cblack', 0) for k in range(5)]
        t = math.degrees(math.atan2(.16, .5)); pipe([(o + .32, -.7, .945), (o + .385, -.7, .945), (o + .385, .7, .945), (o + .32, .7, .945)], .0155, 'stainless', .04, 14); cyl((o + .32, 0, .945), (o + .385, 0, .945), .010, 'stainless', seg=10)
        with at(x=o + .08, z=1.0525, ry=t): # desk: x towards the officer, z out of the plate
            bx(-.245, .245, -.72, .72, 0, .004, 'dark', .0015); [cz(.004, .006, .006, 'stainless', x=x, y=y, seg=10, ch=0) for x in (-.225, .225) for y in (-.7, 0, .7)]
            # Two levers for the propellers, between scales
            bx(-.17, .15, -.16, .16, .004, .018, 'plastic', .005)
            for s in (-1, 1):
                bx(-.14, .12, s * .07 - .005, s * .07 + .005, .018, .0188, 'cblack', 0); [bx(-.13 + .02 * k, -.128 + .02 * k, s * .07 + .012, s * .07 + (.03 if k % 3 == 0 else .022), .018, .0187, 'cwhite', 0) for k in range(13)]
                lathe([(0, .024), (.008, .024), (.014, .018), (.02, .018), (.028, .011), (.028, 0), (0, 0)], 'rubber', (-.01, s * .07, .018), 'z', 20, ch=0); cyl((-.01, s * .07, .02), (-.01, s * .07, .12), .0075, 'stainless', seg=12); lathe([(-.034, 0), (-.033, .014), (-.026, .0195), (0, .018), (.026, .0195), (.033, .014), (.034, 0)], 'cblack', (-.01, s * .07, .128), 'y', 22, ch=0)
            # Bow thruster: a small lever that springs back, with two lamps
            bx(-.1, .1, .24, .44, .004, .016, 'plastic', .004); lathe([(0, .022), (.01, .022), (.02, .014), (.03, .009), (.03, 0), (0, 0)], 'rubber', (0, .34, .016), 'z', 20, ch=0); cz(.03, .08, .006, 'stainless', x=0, y=.34, seg=10); ball((0, .34, .09), .018, 'cblack', 16); [cz(.016, .024, .008, c, x=-.07, y=.34 + s * .06, seg=14) for s, c in ((-1, 'cred'), (1, 'cgreen'))]
            # Buttons, a telephone key pad and a knob that dims the lamps
            for j in range(3):
                for i in range(4): box((-.14 + .05 * j, -.64 + .05 * i, .009), (.034, .034, .012), ('gplastic', 'gplastic', 'cyellow', 'gplastic', 'cred')[(i * 3 + j) % 5], .003)
            for i in range(4): bx(-.165, -.161, -.655 + .05 * i, -.625 + .05 * i, .004, .0045, 'cwhite', 0)
            cz(.004, .024, .018, 'cblack', x=.13, y=-.6, seg=22, ch=.002); bx(.112, .13, -.601, -.599, .024, .0245, 'cwhite', 0); cz(.004, .009, .034, 'cyellow', x=.1, y=-.46, seg=28); cz(.009, .02, .012, 'cblack', x=.1, y=-.46, seg=16); cz(.02, .034, .024, 'cred', x=.1, y=-.46, seg=28, ch=.005)
            bx(-.16, .15, -.36, -.22, .004, .02, 'plastic', .005); [cz(.02, .0206, .002, 'cblack', x=-.14 + .012 * i, y=-.33 + .012 * j, seg=6, ch=0) for i in range(6) for j in range(7)]; [bx(-.04 + .032 * j, -.016 + .032 * j, -.335 + .032 * i, -.311 + .032 * i, .02, .025, 'gplastic', .001) for i in range(3) for j in range(4)]
            bx(-.17, .17, .52, .69, .004, .012, 'cblack', .003); [bx(-.15, -.05, .54 + .05 * i, .575 + .05 * i, .012, .018, 'gplastic', .002) for i in range(3)]
        # Dials under a hood at the window side
        prism([(o - .3, 1.12), (o - .17, 1.12), (o - .145, 1.16), (o - .2, 1.36), (o - .225, 1.37), (o - .3, 1.37)], -.56, .56, P, 'y', ch=.006); t = math.degrees(math.atan2(-.055, .2))
        with at(x=o - .1725, z=1.26, ry=t):
            bx(0, .002, -.54, .54, -.09, .09, 'dark', 0)
            dial(.008, -.39, 0, .07, 120, 240, 14, 2, 180, 'cblack', 'cwhite', ((196, 240, 'cred'), (120, 164, 'cgreen')))
            dial(.008, -.13, 0, .07, -135, 135, 20, 5, 0); dial(.008, .13, 0, .07, -135, 135, 20, 5, 0); dial(.008, .39, 0, .07, 0, 360, 36, 3, 0, 'cblack', 'cwhite')
        for y in (-.68, .68): gland((o - .3, y, .2), (-1, 0, 0), .014, 'brass')
    o = AT['rib']
    with part('rib'): # stiffens the bulwark of a wing: a web with a flat bar along its edge; 1.1 high
        prism([(o, 0), (o + .11, 0), (o + .11, .03), (o + .05, .2), (o + .05, 1.06), (o + .09, 1.1), (o, 1.1)], -.004, .004, P, 'y', ch=0); sweep([V((o + .11, 0, .0)), V((o + .11, 0, .03)), V((o + .05, 0, .2)), V((o + .05, 0, 1.06)), V((o + .09, 0, 1.1))], rect(.05, .007), P, up=(0, 1, 0))
    o = AT['screenpost']
    with part('screenpost'): # upright of the windscreen on the forward bulwark; 0 on the cap rail, .74 high. Clamps hold the edge of the glass
        prism(rrect(.1, .1, .012, o, 0, 3), 0, .008, P, 'z', ch=.002); [cz(.008, .012, .006, 'stainless', x=o + u, y=v, seg=10) for u in (-.035, .035) for v in (-.035, .035)]; prism(rrect(.05, .032, .008, o, 0, 3), .008, .72, P, 'z', ch=0); lathe([(0, 0), (0, .03), (.006, .03), (.012, .02), (.012, 0)], P, (o, 0, .72), 'z', 20, ch=0)
        for z in (.12, .58):
            for s in (-1, 1): bx(o - .018, o - .006, s * .016, s * .016 + s * .035, z - .022, z + .022, 'stainless', .002); bx(o + .006, o + .018, s * .016, s * .016 + s * .035, z - .022, z + .022, 'stainless', .002); bx(o - .006, o + .006, s * .018, s * .049, z - .02, z + .02, 'rubber', 0); cx(o + .018, o + .024, .008, 'stainless', y=s * .034, z=z, seg=6)
    o = AT['deckbox']
    with part('deckbox'): # socket and switch against the weather, with its conduit
        box((o + .05, 0, 0), (.1, .16, .22), P, .012); box((o + .104, 0, 0), (.012, .15, .21), P, .005); [cx(o + .11, o + .114, .006, 'stainless', y=y, z=z, seg=10) for y in (-.062, .062) for z in (-.092, .092)]; cx(o + .11, o + .122, .03, 'cblack', z=.05, seg=24); bx(o + .122, o + .134, -.007, .007, .026, .074, 'cred', .002)
        cx(o + .11, o + .128, .034, 'cblack', z=-.045, seg=24); cx(o + .128, o + .136, .037, 'cblue', z=-.045, seg=24, ch=.002); bx(o + .11, o + .134, -.02, .02, -.012, -.004, 'cblack', .001); gland((o + .05, 0, -.11), (0, 0, -1), .011, 'brass'); cz(-.72, -.13, .011, 'galv', x=o + .05, seg=10, ch=0); [bx(o, o + .062, -.02, .02, z - .01, z + .01, 'galv', .001) for z in (-.3, -.62)]
    o = AT['closer']
    with part('closer'): # shuts a door again: on the door, 0 in its middle, arm to the frame
        box((o + .024, 0, 0), (.048, .26, .06), 'alu', .006); cz(.03, .04, .014, 'stainless', x=o + .024, y=.09, seg=16); cyl((o + .024, .09, .042), (o + .12, -.08, .05), .006, 'stainless', seg=10); cyl((o + .12, -.08, .05), (o + .03, -.2, .07), .006, 'stainless', seg=10); cz(.04, .06, .01, 'stainless', x=o + .12, y=-.08, seg=12); bx(o + .0, o + .045, -.225, -.175, .068, .076, 'alu', .002)
    o = AT['louvrelamp']
    with part('louvrelamp'): # frame round a lamp in the ceiling, .6 in the clear, with its screws and a grid
        for s in (-1, 1): bx(o - .345, o + .345, s * .318 - .027, s * .318 + .027, -.03, 0, P, .006); bx(o + s * .318 - .027, o + s * .318 + .027, -.291, .291, -.03, 0, P, .006)
        for k in range(1, 6): bx(o - .3 + .1 * k - .0015, o - .3 + .1 * k + .0015, -.292, .292, -.032, -.022, 'alu', 0); bx(o - .292, o + .292, -.3 + .1 * k - .0015, -.3 + .1 * k + .0015, -.032, -.022, 'alu', 0)
        [cz(-.033, -.03, .006, 'stainless', x=o + a * .318, y=b * .318, seg=10, ch=0) for a in (-1, 1) for b in (-1, 1)]
    o = AT['sidelight']
    with part('sidelight'): # bracket lamp over a door of a wing: cage and hood round a bowl; it hangs on the wall
        cx(o, o + .03, .07, P, seg=28, ch=.004); cx(o + .03, o + .05, .062, 'rubber', seg=28); lathe([(.05, 0), (.05, .055), (.12, .052), (.15, .034), (.16, 0)], 'foam', (o, 0, 0), 'x', 24, ch=0); [torus((o + x, 0, 0), 'x', r, .0035, 'galv', 28, 6) for x, r in ((.075, .063), (.12, .058))]
        for i in range(6): t = math.tau * i / 6; d = V((0, math.cos(t), math.sin(t))); sweep([V((o + .04, 0, 0)) + d * .064, V((o + .12, 0, 0)) + d * .06, V((o + .158, 0, 0)) + d * .036, V((o + .168, 0, 0))], circ(.0032, 6), 'galv')
        gland((o + .015, 0, -.066), (0, 0, -1), .01, 'brass')
    o = AT['papers']
    with part('papers'): # notice board with the night orders, a clip board and a pen on a string: .9 by .6
        bx(o, o + .014, -.45, .45, -.3, .3, 'foam', 0); [bx(o, o + .022, -.46, .46, s * .3 - .012, s * .3 + .012, 'alu', .002) for s in (-1, 1)]; [bx(o, o + .022, s * .45 - .012, s * .45 + .012, -.3, .3, 'alu', .002) for s in (-1, 1)]
        for k, (y, z, w, h) in enumerate(((-.28, .08, .21, .3), (-.03, .1, .21, .3), (.25, .13, .3, .21), (.2, -.12, .21, .15), (-.3, -.19, .15, .1))):
            bx(o + .014, o + .0148, y - w / 2, y + w / 2, z - h / 2, z + h / 2, 'cwhite', 0); ball((o + .017, y, z + h / 2 - .012), .006, ('cred', 'cblue', 'cgreen')[k % 3], 10); bx(o + .0148, o + .0151, y - w * .38, y + w * .2, z + h * .32, z + h * .36, ('cblue', 'cred')[k % 2], 0)
            n = int(h / .02) - 4; [bx(o + .0148, o + .0151, y - w * .38, y - w * .38 + w * (.5 + .25 * ((i * 7 + k) % 3) / 2), z + h * .24 - .016 * i, z + h * .24 - .016 * i + .003, 'dark', 0) for i in range(n)]
