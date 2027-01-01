"""Small parts of the rooms in the house that somebody on the walk sees from close by: switches, sockets, air outlets, nozzles, curtains,
hinges, pictures, clocks, hooks and telephones.

All are in cabin_kit.glb, each as its own node. What hangs on a wall stands on x = 0 and looks to +x; what hangs from the ceiling has
its top at z = 0. What is 'white' takes the colour of the place (src/vessel/walk-parts.ts). Metres, z up."""
import math
from mathutils import Vector as V
from kit import add, at, bx, box, cx, cy, cz, cyl, lathe, ball, prism, sweep, circ, torus, rect, rrect, bolt, pipe, part
from deck import fitting
from furniture import skin, robe

P = 'white'
NAMES = ['switch', 'outlet', 'diffuser', 'round', 'nozzle', 'speaker', 'curtain', 'hinge', 'thermostat', 'phone', 'clock', 'painting', 'chart', 'hooks', 'vent', 'towels']
AT = {n: i * 4. for i, n in enumerate(NAMES)}
def plate(w, h, t, mat, x=0, y=0, z=0, r=.008): prism(rrect(w, h, r, y, z, 3), x, x + t, mat, 'x', ch=min(.002, t * .4))
def frame_(w, h, t, d, mat): # a picture frame of w by h outside, t wide and d deep
    for y, z, a, b in ((-w / 2 + t / 2, 0, t, h), (w / 2 - t / 2, 0, t, h), (0, h / 2 - t / 2, w - 2 * t, t), (0, -h / 2 + t / 2, w - 2 * t, t)): bx(0, d, y - a / 2, y + a / 2, z - b / 2, z + b / 2, mat, .004)
@fitting('cabin_kit', detail=1, least=.0005, tris=60000, move={n: (n + '$', (x, 0, 0)) for n, x in AT.items()})
def cabin_kit():
    def piece(n):
        return part(n), at(AT[n])
    a, b = piece('switch')
    with a, b: # two rockers
        plate(.155, .084, .008, 'wplastic'); [(plate(.056, .056, .003, 'gplastic', .008, s * .0365, 0, .004), prism([(.008, -.026), (.0145, -.026), (.0115, .0), (.0125, .026), (.008, .026)], s * .0365 - .026, s * .0365 + .026, 'wplastic', 'y', ch=.001)) for s in (-1, 1)]; bx(.0124, .0132, -.0385, -.0345, .012, .017, 'cgreen', 0)
    a, b = piece('outlet')
    with a, b: # two sockets in one frame
        plate(.155, .084, .007, 'wplastic')
        for s in (-1, 1): y = s * .0365; prism(rrect(.058, .058, .006, y, 0, 3), .007, .0105, 'wplastic', 'x', [circ(.0215, 24, y, 0)], ch=.001); cx(.0068, .0074, .0215, 'gplastic', y=y, z=0, seg=24, ch=0); [cx(.0073, .0079, .0027, 'cblack', y=y + q * .0095, z=0, seg=8, ch=0) for q in (-1, 1)]; [bx(.0073, .0095, y - .003, y + .003, q * .0205 - .0015, q * .0205 + .0015, 'stainless', 0) for q in (-1, 1)]
    a, b = piece('diffuser')
    with a, b: # square air outlet with four rings of blades
        for i, w in enumerate((.42, .33, .24, .15)):
            z = -.006 - .004 * (i % 2); q = w - .055; out, inn = rect(w, w), rect(q, q)
            for k in range(4):
                p = [out[k], out[(k + 1) % 4], inn[(k + 1) % 4], inn[k]]; hi = -.001 if i == 0 else .0; v = [(p[0][0], p[0][1], z + hi - .006), (p[1][0], p[1][1], z + hi - .006), (p[2][0], p[2][1], z + .012 - .006), (p[3][0], p[3][1], z + .012 - .006)]
                add(v + [(x, y, h + .002) for x, y, h in v], [[3, 2, 1, 0], [4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]], P)
        prism(rect(.42, .42), -.006, .0, P, 'z', [rect(.4, .4)], ch=0); prism(rect(.09, .09), -.012, -.008, P, 'z', ch=.001); prism(rect(.4, .4), -.0015, -.0005, 'cblack', 'z', ch=0)
    a, b = piece('round')
    with a, b: # round air valve of a cabin: a dish in a ring
        lathe([(0, .06), (0, .088), (-.01, .085), (-.014, .066), (-.01, .06)], P, (0, 0, 0), 'z', 36, ch=0); lathe([(-.006, 0), (-.006, .03), (-.02, .052), (-.024, .05), (-.022, 0)], P, (0, 0, 0), 'z', 32, ch=0); cz(-.002, -.0005, .062, 'cblack', seg=28, ch=0)
    a, b = piece('nozzle')
    with a, b: # sprinkler
        lathe([(0, 0), (0, .038), (-.005, .036), (-.011, .02), (-.011, 0)], P, (0, 0, 0), 'z', 28, ch=0); cz(-.022, -.011, .009, 'brass', seg=6, ch=0); [pipe([(s * .008, 0, -.02), (s * .014, 0, -.034), (s * .004, 0, -.046)], .0022, 'brass', .006, 6, 3) for s in (-1, 1)]; cz(-.045, -.022, .0026, 'cred', seg=8, ch=0); cz(-.0485, -.047, .007, 'brass', seg=12, ch=0)
        for i in range(8): t = math.tau * i / 8; d = V((math.cos(t), math.sin(t), 0)); n = V((-d.y, d.x, 0)) * .0035; o = V((0, 0, -.048)); add([o + d * .005 - n, o + d * .016 - n, o + d * .016 + n, o + d * .005 + n] + [o + d * .005 - n - V((0, 0, .0012)), o + d * .016 - n - V((0, 0, .0012)), o + d * .016 + n - V((0, 0, .0012)), o + d * .005 + n - V((0, 0, .0012))], [[0, 1, 2, 3], [7, 6, 5, 4], [0, 4, 5, 1], [1, 5, 6, 2], [2, 6, 7, 3], [3, 7, 4, 0]], 'brass')
    a, b = piece('speaker')
    with a, b:
        lathe([(0, 0), (0, .105), (-.006, .104), (-.012, .09), (-.012, .084), (-.008, .082), (-.008, 0)], P, (0, 0, 0), 'z', 40, ch=0)
        for r, n in ((.012, 6), (.026, 12), (.04, 18), (.054, 24), (.068, 30)): [cz(-.0086, -.0078, .0032, 'cblack', r * math.cos(math.tau * i / n), r * math.sin(math.tau * i / n), seg=5, ch=0) for i in range(n)]
    a, b = piece('curtain')
    with a, b: # one side of a curtain, held back by a band; its top at 0 and its inner edge towards -y
        rows = []
        for z, k, c in ((.0, 1, 0), (-.02, 1.02, 0), (-.25, 1, 0), (-.5, .86, .004), (-.66, .62, .016), (-.72, .56, .02), (-.78, .62, .018), (-.95, .84, .008), (-1.17, .92, .002)): rows.append([(.03 + .017 * math.sin(i * math.pi / 3) * (1.15 if k > .8 else .9), c + (-.13 + .26 * i / 42) * k, z) for i in range(43)])
        skin(rows, P, .003)
        prism([(.03 + .027 * math.cos(t), .02 + .082 * math.sin(t)) for t in [math.tau * i / 28 for i in range(28)]], -.745, -.7, P, 'z', ch=.003); cyl((0, .1, -.72), (.03, .1, -.72), .006, 'stainless', seg=10)
        [torus((.03, -.11 + .044 * i, .012), 'y', .013, .0022, 'stainless', 14, 5) for i in range(6)]
    a, b = piece('hinge')
    with a, b: # a door hinge: three knuckles, at the edge of a door
        cz(-.055, .055, .0085, 'stainless', .009, 0, seg=16, ch=.001); [torus((.009, 0, z), 'z', .0086, .0009, 'dark', 16, 4) for z in (-.018, .018)]; [ball((.009, 0, s * .056), .0075, 'stainless', 12) for s in (-1, 1)]; plate(.07, .1, .003, 'stainless', 0, 0, 0, .006); [cx(.003, .0045, .004, 'steel', y=s * .025, z=z, seg=10, ch=0) for s in (-1, 1) for z in (-.035, .0, .035)]
    a, b = piece('thermostat')
    with a, b: plate(.084, .084, .022, 'wplastic', r=.01); cx(.022, .03, .021, 'gplastic', seg=28, ch=.002); bx(.0298, .0305, -.0012, .0012, .005, .018, 'cred', 0); [bx(.0218, .0226, .03 * math.sin(t) - .0008, .03 * math.sin(t) + .0008, .03 * math.cos(t) - .0035, .03 * math.cos(t) + .0035, 'cblack', 0) for t in [math.radians(-120 + 30 * i) for i in range(9)]]
    a, b = piece('phone')
    with a, b: # wall telephone: 0 is its middle
        box((.025, 0, 0), (.05, .2, .22), 'wplastic', .012); box((.066, -.058, 0), (.036, .05, .21), 'cblack', .012); [box((.058, -.058, s * .078), (.03, .058, .055), 'cblack', .012) for s in (-1, 1)]
        bx(.0495, .0515, -.015, .085, .045, .085, 'dark', 0); [box((.052, .002 + .03 * i, .02 - .026 * j), (.006, .021, .017), 'gplastic', .001) for i in range(3) for j in range(4)]; cx(.05, .054, .006, 'cred', y=.075, z=.095, seg=10, ch=0)
        sweep([V((.03 + .012 * math.cos(i * 1.3), -.06 + .07 * math.sin(math.pi * i / 90) + .012 * math.sin(i * 1.3), -.11 - .16 * math.sin(math.pi * i / 90))) for i in range(91)], circ(.0035, 5), 'cblack')
    a, b = piece('clock')
    with a, b:
        lathe([(0, 0), (0, .14), (.03, .14), (.035, .135), (.035, .126), (.012, .122), (.012, 0)], 'cblack', (0, 0, 0), 'x', 48, ch=.001); cx(.021, .0232, .1225, 'cwhite', seg=48, ch=0)
        for i in range(60): t = math.tau * i / 60; d = V((0, math.sin(t), math.cos(t))); o = V((.0234, 0, 0)); l = .02 if i % 5 == 0 else .007; cyl(o + d * (.114 - l), o + d * .114, .0022 if i % 5 == 0 else .0008, 'cblack', seg=4, ch=0)
        for t, l, w in ((math.radians(305), .065, .004), (math.radians(60), .098, .0028)): d = V((0, math.sin(t), math.cos(t))); cyl(V((.0255, 0, 0)) - d * .018, V((.0255, 0, 0)) + d * l, w, 'cblack', seg=6, ch=0)
        cx(.023, .0285, .006, 'cred', seg=12, ch=0)
    a, b = piece('painting')
    with a, b: # a ship at sea
        frame_(.84, .6, .035, .026, 'walnut'); bx(.001, .006, -.39, .39, -.27, .27, 'page', 0); bx(.0055, .010, -.33, .33, -.02, .21, 'lblue', 0); bx(.0055, .010, -.33, .33, -.21, -.02, 'cblue', 0)
        for k, m in enumerate(('sofa', 'blanket', 'towel')): z = -.045 - .05 * k; prism([(-.33 + .66 * i / 30, z + .009 * math.sin(i * 1.1 + k * 2)) for i in range(31)] + [(.33, -.21), (-.33, -.21)], .0095 + .003 * k, .013 + .003 * k, m, 'x', ch=0)
        prism([(-.2, .0), (.18, .0), (.15, -.05), (-.17, -.05)], .0095, .0125, 'cred', 'x', ch=0); bx(.0095, .0125, -.16, -.1, .0, .075, 'cwhite', 0); [bx(.0095, .0125, -.085 + .045 * i, -.045 + .045 * i, .0, .025 + .012 * (i % 3), ('corange', 'cgreen', 'cyellow')[i % 3], 0) for i in range(5)]; prism(circ(.03, 20, .22, .14), .0095, .0125, 'cyellow', 'x', ch=0); [prism([(y + .05 * math.cos(t) * k, z + .016 * math.sin(t)) for t in [math.tau * i / 16 for i in range(16)]], .0095, .013, 'cwhite', 'x', ch=0) for y, z, k in ((-.2, .15, 1.2), (-.13, .16, .9), (.05, .175, 1))]
    a, b = piece('chart')
    with a, b: # a sea chart
        frame_(.84, .6, .022, .02, 'oak'); bx(.001, .005, -.4, .4, -.28, .28, 'mint', 0); [bx(.0045, .0085, y - .0008, y + .0008, -.27, .27, 'dark', 0) for y in [-.32 + .16 * i for i in range(5)]]; [bx(.0045, .0085, -.39, .39, z - .0008, z + .0008, 'dark', 0) for z in (-.16, 0, .16)]
        for o, pts in (((-.22, .08), 15), ((.2, -.1), 17), ((.26, .17), 11)): prism([(o[0] + (.09 + .035 * math.sin(i * 2.3) + .02 * math.sin(i * 5.1)) * math.cos(math.tau * i / pts), o[1] + (.07 + .025 * math.sin(i * 1.7)) * math.sin(math.tau * i / pts)) for i in range(pts)], .0046, .012, 'towelw', 'x', ch=0)
        torus((.0095, -.02, -.17), 'x', .05, .002, 'cred', 28, 4); [cyl((.0095, -.02 - .055 * math.cos(t), -.17 - .055 * math.sin(t)), (.0095, -.02 + .055 * math.cos(t), -.17 + .055 * math.sin(t)), .0018, 'cred', seg=4, ch=0) for t in (0, math.pi / 4, math.pi / 2, 3 * math.pi / 4)]; sweep([V((.0125, -.1, .05)), V((.0125, .0, -.04)), V((.0125, .08, .02)), V((.0125, .16, .07))], circ(.0022, 4), 'cblue')
    a, b = piece('hooks')
    with a, b: # a board with five hooks, and two coats
        bx(0, .018, -.4, .4, -.045, .045, 'oak', .005)
        for i in range(5): y = -.32 + .16 * i; pipe([(.016, y, .012), (.055, y, -.012), (.07, y, .022)], .005, 'stainless', .016, 8, 3); ball((.07, y, .024), .008, 'stainless', 10); cx(.018, .021, .012, 'stainless', y=y, z=.012, seg=12, ch=0)
        with at(0, 0, 0, rz=90): robe(-.17, 0, .0, 'cloth'); robe(.3, .0, .0, 'suit')
    a, b = piece('vent')
    with a, b: # slots for air, low in a door: the face lies at x = 0
        plate(.42, .2, .004, 'alu', r=.006)
        for i in range(7): z = -.075 + .025 * i; bx(.0035, .0046, -.19, .19, z - .009, z + .003, 'cblack', 0); prism([(.004, z + .003), (.012, z - .006), (.013, z - .004), (.005, z + .006)], -.19, .19, 'alu', 'y', ch=0)
        [cx(.004, .0055, .0045, 'steel', y=s * .2, z=q * .085, seg=10, ch=0) for s in (-1, 1) for q in (-1, 1)]
    a, b = piece('towels')
    with a, b: # paper towels and soap beside a basin
        box((.055, 0, 0), (.11, .27, .34), 'wplastic', .014); bx(.1095, .1115, -.03, .03, -.06, .06, 'cblack', 0); bx(.04, .08, -.1, .1, -.175, -.165, 'cblack', 0); bx(.055, .0565, -.09, .09, -.22, -.168, 'page', 0); cx(.11, .1125, .009, 'stainless', y=0, z=.12, seg=12, ch=0); box((.045, .22, -.06), (.09, .09, .2), 'wplastic', .012); box((.06, .22, -.165), (.05, .06, .025), 'gplastic', .006)
