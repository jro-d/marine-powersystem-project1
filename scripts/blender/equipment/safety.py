"""High voltage and safety: what the crew uses to work safely on 6.6 kV, and cutaways that show what happens inside.
Drawn in metres, fronts face -y. The bridge alarm panel is here too."""
from common import *
from instruments import cable
from electrical import shell
import numpy as np
from figure import shape, joints, boots, surface, glove_pair

GROUP = 'High voltage and safety'

def sign(x, z, w, h, kind, y=0, d='-y', frame='alu'):
    """Sign on a sheet with rounded corners, held by four screws."""
    if S.detail < 1: bx(x - w / 2, x + w / 2, y, y + .012, z - h / 2, z + h / 2, frame, .004); decal((x, y, z), d, w * .97, h * .97, kind); return
    r = min(w, h) * .09; prism(rrect(w, h, r, x, z), y, y + .004, frame, 'y', ch=.001); prism(rrect(w * .99, h * .99, r, x, z), y + .004, y + .012, frame, 'y', [rrect(w * .92, h * .9, r * .6, x, z)], ch=0); decal((x, y, z), d, w * .94, h * .9, kind)
    q = min(.006, h * .05); [cy(y - q * .4, y, q, 'steel', x + a * (w / 2 - q * 1.7), z + b * (h / 2 - q * 1.7), seg=12, ch=0) for a in (-1, 1) for b in (-1, 1)]
def padlock(x, y, z, col='red', s=1):
    """Safety padlock: a body with a steel rim and keyway below, and its shackle."""
    prism(rrect(.044 * s, .05 * s, .008 * s, x, z - .025 * s), y - .012 * s, y + .012 * s, col, 'y', ch=.002 * s); pipe([(x - .015 * s, y, z - .004 * s), (x - .015 * s, y, z + .022 * s), (x + .015 * s, y, z + .022 * s), (x + .015 * s, y, z - .004 * s)], .0038 * s, 'steel', .0145 * s, 10, 6)
    if S.detail >= 1: [cz(z - .001 * s, z + .002 * s, .006 * s, 'dsteel', x + q * .015 * s, y, seg=14, ch=0) for q in (-1, 1)]; cz(z - .052 * s, z - .05 * s, .007 * s, 'brass', x, y, seg=16, ch=0); decal((x, y - .012 * s, z - .026 * s), '-y', .034 * s, .026 * s, 'text:DANGER')
def stand_feet(xs, y0, y1, w=.05, mat='dark'):
    """Feet of a board: base plates with two bolts and a gusset to the leg."""
    for x in xs:
        [bolt((x, y, .03), 'z', .009) for y in (y0 + .03, y1 - .03)]
        if S.detail >= 1: [prism([(.055 + q * .03, .03), (.055 + q * .11, .03), (.055 + q * .03, .16)], x - .004, x + .004, mat, 'x', ch=0) for q in (-1, 1)]

@model('shock_body', 'Path of an electric shock', GROUP)
def shock_body():
    with part('Steel deck', 'The hull is one large conductor. It carries the current back to the generator.', (0, 0, -.5), 5): bx(-1.15, .75, -.6, .6, -.03, 0, 'checker', .004)
    with part('Machine casing', 'It should be at zero volts. Here, a damaged wire touches it.', (-.7, 0, 0), 5):
        prism(rrect(.48, 1.18, .02, -.8, .71), -.32, -.317, 'seagreen', 'y', [rrect(.34, .45, .01, -.81, .525)], ch=.001); bx(-1.05, -.55, .29, .32, .12, 1.3, 'seagreen', .008); [bx(x - .004, x + .004, -.318, .3, .122, 1.298, 'seagreen', .003) for x in (-1.046, -.554)]; [bx(-1.05, -.55, -.319, .3, z - .004, z + .004, 'seagreen', .003) for z in (.124, 1.296)]
        [bx(-1.0, -.6, s * .27 - .05, s * .27 + .05, 0, .12, 'dark', .006) for s in (-1, 1)]; [bolt((x, s * .27 - s * .03, .0), 'z', .012) for x in (-1.02, -.58) for s in (-1, 1)]; [bolt((x, -.32, z), '-y', .008) for x in (-1.02, -.58) for z in (.17, .8, 1.25)]
        [prism(o, -.5485, -.5475, 'black', 'x', ch=0) for o in slots(-.2, .2, .85, 1.12, 2, .035, .012)]; nameplate((-.8, -.32, .87), '-y', .15, .08); [eyebolt((x, 0, 1.3), .012) for x in (-1.0, -.6)]; bolt((-.6, .321, .3), 'y', .012, 'brass')
    with part('Warning plate', 'Marks a machine with dangerous voltage.', (-.7, -.7, 0), 2): decal((-.8, -.322, 1.02), '-y', .2, .2, 'hv')
    with part('Cover, removed', 'Left open, so the damage can be seen.', (-.5, -1.0, 0), 1):
        bx(-1.0, -.62, -.52, -.5, .02, .5, 'seagreen', .006); [bolt((x, -.52, z), '-y', .01) for x in (-.97, -.65) for z in (.06, .46)]
        [bx(-1.0, -.62, -.502, -.488, z - .003, z + .003, 'seagreen', .001) for z in (.023, .497)]; bow((-.86, -.52, .26), (-.76, -.52, .26), '-y', .02, .005, 'plastic'); decal((-.81, -.5205, .38), '-y', .12, .12, 'hv')
    with part('Terminal opening', 'The wires of the motor end here.', (-.7, -.4, 0), 3): bx(-.99, -.63, -.2, -.19, .29, .76, 'dark', .003); bx(-.96, -.66, -.26, -.2, .58, .66, 'epoxy', .008); [bx(-.856 + .09 * k, -.854 + .09 * k, -.31, -.26, .58, .66, 'epoxy', 0) for k in range(2)]; [cy(-.36, -.26, .008, 'brass', -.9 + .09 * k, .62, seg=14) or bolt((-.9 + .09 * k, -.335, .62), '-y', .011, 'brass') for k in range(3)]; bx(-.98, -.64, -.262, -.25, .33, .36, 'copper', .002); [bolt((-.95 + .07 * k, -.262, .345), '-y', .007) for k in range(5)]
    with part('Supply cable', 'Brings 440 V to the machine.', (-1.0, -.6, 0), 3):
        cable([(-1.15, -.36, .1), (-.95, -.36, .1), (-.9, -.345, .4), (-.9, -.345, .6)], .022); cable([(-.81, -.345, .6), (-.8, -.35, .4), (-.95, -.4, .12), (-1.15, -.41, .1)], .022, 'cblue')
        [cyl((x, -.345, .52), (x, -.345, .585), .011, 'copper', seg=14) or bx(x - .014, x + .014, -.352, -.346, .58, .64, 'copper', .002) for x in (-.9, -.81)]; [lathe([(0, .0), (0, .024), (.05, .024), (.05, 0)], c, (x, -.345, .47), 'z', 16, ch=0) for x, c in ((-.9, 'cred'), (-.81, 'cblue'))]
    with part('Damaged wire', 'Its insulation has worn through, and the bare copper touches the casing.', (-.8, -.9, .3), 2):
        cable([(-.72, -.345, .6), (-.68, -.36, .5), (-.62, -.34, .42)], .014, 'cred'); cable([(-.62, -.34, .42), (-.585, -.325, .4)], .01, 'copper'); ball((-.58, -.322, .4), .022, 'lens_a', 14)
        cyl((-.72, -.345, .56), (-.72, -.345, .6), .011, 'copper', seg=14); [cyl((-.62, -.34, .42), (-.62 + .03 * math.cos(a), -.34 + .012 * math.sin(a), .39), .0016, 'copper', seg=5) for a in (0, .6, 1.3, 2.2)]
    with part('Earth wire, broken', 'With this wire whole, the current would flow to the hull and trip the breaker.', (-.5, .8, 0), 3): bolt((-.549, .2, .35), 'x', .012, 'brass'); cable([(-.54, .2, .35), (-.42, .2, .3), (-.4, .22, .2)], .014, 'cgreen'); [cyl((-.4, .22, .2), (-.4 + .012 * math.cos(a), .22 + .012 * math.sin(a), .17), .0018, 'copper', seg=5) for a in (0, 1.5, 3, 4.5)]; cable([(-.36, .24, .1), (-.3, .25, .01)], .014, 'cgreen'); bolt((-.3, .25, 0), 'z', .014)
    K = 1.049; DX = .225; J = {k: (v[0] * K + DX, v[1] * K, v[2] * K) for k, v in joints('shock').items()}; up = lambda n, f=0: (J[n][0], J[n][1] + f, J[n][2]); Y = J['neck'][1]; top = (DX, Y - .01, J['neck'][2] - .08); hip = (DX, Y - .02, 1.0)
    with part('Body', 'Skin resists the current when it is dry. Sweat or sea water makes it several times easier.', (.7, 0, 0), 4), at(x=DX, s=K): shape('shock', 'body', 'glass')
    with part('Heart', 'As little as 50 milliamperes through the heart can stop it from beating properly.', (.7, -.9, 0), 2), at(x=DX, z=.07): lathe([(-.055, 0), (-.05, .012), (-.03, .028), (0, .038), (.025, .039), (.045, .03), (.054, .014), (.056, 0)], 'red', (.028, top[1] - .035, 1.262), (-.35, .1, 1), 32, ch=0, scale=(1, .85)); pipe([(.015, top[1] - .035, 1.3), (.012, top[1] - .035, 1.345), (.04, top[1] - .02, 1.352), (.05, top[1] - .005, 1.31)], .011, 'cred', .02, 12); pipe([(.04, top[1] - .045, 1.29), (.03, top[1] - .05, 1.33), (.0, top[1] - .035, 1.34)], .008, 'cblue', .015, 10); [pipe([(.03 + s * .012, top[1] - .067, 1.292), (.03 + s * .02, top[1] - .068, 1.26), (.03 + s * .008, top[1] - .06, 1.228)], .0022, 'cred', .02, 6) for s in (-1, 1)]
    with part('Lungs', 'Current through the chest can cramp the muscles, so that breathing stops.', (.7, .8, 0), 3), at(x=DX, z=.07): [lathe([(-.115, 0), (-.112, .03), (-.1, .052), (-.05, .06), (.0, .056), (.06, .043), (.1, .026), (.118, .01), (.12, 0)], 'primer', (s * .078, top[1] + .012, 1.27), 'z', 28, ch=0, scale=(1.25, .9)) for s in (-1, 1)]; pipe([(0, top[1], 1.47), (0, top[1], 1.36)], .009, 'primer', 0, 12); [pipe([(0, top[1], 1.365), (s * .03, top[1], 1.335), (s * .055, top[1], 1.3)], .007, 'primer', .02, 10) for s in (-1, 1)]; [torus((0, top[1], 1.375 + .012 * k), 'z', .0095, .0016, 'white', 16, 5) for k in range(8)]
    with part('Current through the arm', 'It enters at the hand. The cramp can make it impossible to let go.', (.7, -.5, .5), 2): pipe([(J['rw'][0] - .1, J['rw'][1] - .01, J['rw'][2]), up('rw'), up('re'), up('rs'), (DX, top[1] - .03, 1.42)], .011, 'lens_r', .05)
    with part('Current through the chest', 'The most dangerous way: it crosses the heart.', (.7, -.5, 0), 2): pipe([(DX, top[1] - .03, 1.42), (DX + .02, top[1] - .03, 1.33), (DX, hip[1], 1.08), hip], .014, 'lens_r', .04)
    with part('Current through the legs', 'It leaves through both feet into the steel deck.', (.7, -.5, -.3), 2): [pipe([hip, (DX + (J[f][0] - DX) * .75, hip[1], .88), (DX + (J[f][0] - DX) * .98, J[f][1] - .02, .5), (J[f][0], J[f][1], .1), (J[f][0], J[f][1] - .03, .02)], .011, 'lens_r', .05) for f in ('fl', 'fr')]
    with part('Shoes', 'Dry safety shoes with thick soles add resistance. Never rely on them alone.', (.7, 0, -.25), 3), at(x=DX, s=K): shape('shock', 'shoe', 'glass', out=.003)

@model('warning_barrier', 'Barrier and warning signs', GROUP)
def warning_barrier():
    X = (-1.25, 0, 1.25); at3 = [(x, 0, 0) for x in X]
    with part('Post feet', 'Heavy rubber, so that the posts stay up when the ship rolls.', order=4, inst=at3, ex=(0, 0, -.4)): lathe([(0, 0), (0, .166), (.006, .17), (.03, .168), (.05, .15), (.058, .09), (.08, .058), (.08, 0)], 'rubber', (0, 0, 0), 'z', 48, ch=.003); [torus((0, 0, z), 'z', r, .003, 'rubber', 40, 6) for z, r in ((.049, .14), (.055, .115))]; [box((.13 * math.cos(q), .13 * math.sin(q), .053), (.02, .008, .006), 'black', .001) for q in [PI * k / 4 for k in range(8)]]
    with part('Posts', 'Plastic, so that they do not conduct.', order=3, inst=at3, ex=(0, 0, 0)): [cz(.08 + .2 * k, .28 + .2 * k, .03 if k % 2 else .0297, 'red' if k % 2 else 'white', seg=28, ch=0) for k in range(5)]; [cz(.17 + .4 * k, .23 + .4 * k, .0306, 'reflect', seg=28, ch=0) for k in range(3)]; cz(.08, .095, .036, 'dark', seg=28)
    with part('Post caps', 'Hold the end of the barrier tape.', order=2, inst=at3, ex=(0, 0, .5)): cz(1.08, 1.165, .043, 'dark', seg=28, ch=.006); [box((.043 * math.cos(q), .043 * math.sin(q), 1.12), (.006, .006, .06), 'dark', .001) for q in [PI * k / 6 for k in range(12)]]; [bx(-.02 if s else -.05, .02 if s else .05, -.05 if s else -.02, .05 if s else .02, 1.13, 1.15, 'dark', .003) for s in (0, 1)]
    for z, n in ((1.02, 'Upper tape'), (.62, 'Lower tape')):
        with part(n, 'Red and white means: stop, do not cross.', (0, -.5 if z > 1 else -.35, .2 if z > 1 else 0), 1): [bx(-1.22 + .122 * k, -1.22 + .122 * (k + 1), -.045, -.041, z - .035, z + .035, 'red' if k % 2 else 'white', 0) for k in range(20)]
    with part('Voltage sign', 'The black lightning in a yellow triangle warns of electricity.', (-.3, -1.0, .2), 0): sign(-.62, .8, .4, .4, 'hv', -.075)
    with part('Danger sign', 'Says what the danger is, in words.', (.3, -1.0, .2), 0): sign(.62, .8, .58, .34, 'text:DANGER/6600 VOLTS', -.075)
    with part('Sign hooks', 'Carry the signs on the upper tape.', order=1, inst=[(-.75, 0, 0), (-.49, 0, 0), (.42, 0, 0), (.82, 0, 0)], ex=(0, -.5, .5)):
        pipe([(0, -.063, .96), (0, -.06, 1.07), (0, -.03, 1.07), (0, -.03, 1.0)], .005, 'steel', .01, 8)
        cy(-.066, -.058, .009, 'steel', 0, .958, seg=14)
    with part('Stand sign', 'Names the only people who may pass.', (1.0, -.8, .2), 0): sign(1.85, 1.05, .52, .4, 'text:ONLY FOR/AUTHORISED/PERSONS', -.02)
    with part('Stand', 'Carries the third sign at eye height.', (.9, 0, 0), 3): cz(.04, 1.25, .018, 'steel', 1.85, .01, seg=20); lathe([(0, 0), (0, .177), (.008, .18), (.024, .178), (.036, .16), (.04, .03), (.06, .026), (.06, 0)], 'dark', (1.85, .01, 0), 'z', 48, ch=.002); [bx(1.8, 1.9, -.006, .032, z - .012, z + .012, 'galv', .003) or bolt((1.85 + s * .036, -.006, z), '-y', .006) for z in (.95, 1.15) for s in (-1, 1)]; cz(1.25, 1.262, .021, 'plastic', 1.85, .01, seg=20)
    with part('Cones', 'Keep trolleys away from the corners.', order=2, inst=[(-1.75, -.25, 0), (1.45, -.45, 0)], ex=(0, -.5, 0)): lathe([(.03, .115), (.03, .14), (.045, .128), (.49, .03), (.5, .027), (.5, .019), (.03, .115)], 'orange', (0, 0, 0), 'z', 40, ch=0); [lathe([(a, .128 - (a - .045) * .2202 + .0012), (b, .128 - (b - .045) * .2202 + .0012)], 'reflect', (0, 0, 0), 'z', 40, ch=0) for a, b in ((.19, .29), (.35, .4))]
    with part('Cone feet', 'Keep the cones upright.', order=3, inst=[(-1.75, -.25, 0), (1.45, -.45, 0)], ex=(0, -.5, -.3)): prism(rrect(.34, .34, .05), 0, .03, 'rubber', 'z', ch=.006); [box((sx * .13, sy * .13, .032), (.045, .045, .008), 'rubber', .003) for sx in (-1, 1) for sy in (-1, 1)]; lathe([(.028, .11), (.028, .15), (.036, .146), (.036, .11)], 'rubber', (0, 0, 0), 'z', 40, ch=0)
    with part('Warning lamp', 'Flashes while the work goes on.', (0, 0, .8), 1): cz(1.17, 1.22, .05, 'dark', seg=32, ch=.004); torus((0, 0, 1.222), 'z', .046, .004, 'rubber', 32, 8); lathe([(0, .045), (.07, .043), (.09, .03), (.1, 0)], 'lens_a', (0, 0, 1.22), 'z', 32, ch=0); [torus((0, 0, 1.232 + .012 * k), 'z', .0448, .0016, 'lens_a', 32, 6) for k in range(5)]; button((0, -.05, 1.195), '-y', .008, 'black')
    with part('Marked floor', 'Shows the hazard area also when the barrier is away.', (0, .6, -.3), 5): bx(-1.9, 2.1, .42, .54, 0, .005, 'yellow', 0); [prism([(x, .42), (x + .1, .42), (x + .22, .54), (x + .12, .54)], .005, .007, 'black', 'z', ch=0) for x in [-1.88 + .26 * k for k in range(15)]]

@model('permit_board', 'Permit board', GROUP)
def permit_board():
    P = [(-.58, 'Permit for 6.6 kV work', 'text:PERMIT/HIGH VOLTAGE', 'Names the panel, the people, the time and each step that has made it safe. Nobody starts without it.'), (-.195, 'Permit for hot work', 'text:PERMIT/HOT WORK', 'For welding, cutting and grinding. A second person watches for fire.'), (.195, 'Permit for enclosed spaces', 'text:PERMIT/TANK ENTRY', 'For tanks and voids. The air is tested before anyone goes in.'), (.58, 'Permit for work aloft', 'text:PERMIT/WORK ALOFT', 'For masts and funnels. The radars and the horn are switched off first.')]
    with part('Legs', 'Fixed to the deck.', (0, .5, 0), 6):
        [bx(x - .025, x + .025, .03, .08, 0, 1.95, 'dark', .006) for x in (-.7, .7)]; [bx(x - .05, x + .05, -.18, .28, 0, .03, 'dark', .008) for x in (-.7, .7)]
        stand_feet((-.7, .7), -.18, .28); [bolt((x, .03, z), '-y', .009) for x in (-.7, .7) for z in (.8,)]; [bx(x - .021, x + .021, .034, .076, 1.95, 1.953, 'plastic', .001) for x in (-.7, .7)]
    with part('Back board', 'Hangs where everyone passes, so all can see which work is going on.', (0, .25, 0), 5):
        bx(-.85, .85, .0, .03, .85, 1.95, 'white', .006)
        [bx(-.7, .7, .03, .055, z - .02, z + .02, 'galv', .003) for z in (1.1, 1.75)]; [bolt((x, .055, z), 'y', .008) for x in (-.62, .62) for z in (1.1, 1.75)]
    with part('Frame', 'Aluminium edge.', (0, -.2, 0), 4):
        [bx(-.87, .87, -.02, .035, z - .02, z + .02, 'alu', .004) for z in (.85, 1.95)]; [bx(x - .02, x + .02, -.02, .035, .83, 1.97, 'alu', .004) for x in (-.87, .87)]
        [prism([(x, z), (x - sx * .06, z), (x, z - sz * .06)], -.0205, -.0195, 'alu', 'y', ch=0) or bolt((x - sx * .012, -.0205, z - sz * .012), '-y', .005) for sx, x in ((-1, -.885), (1, .885)) for sz, z in ((-1, .835), (1, 1.965))]; [bx(-.85, .85, -.006, -.001, z - .003, z + .003, 'dark', 0) for z in (.873, 1.927)]
    with part('Title', 'PTW stands for permit to work.', (0, -.4, .35), 1): sign(0, 1.84, 1.0, .13, 'wide:PERMITS TO WORK', -.012)
    for k, (x, n, kind, info) in enumerate(P):
        with part(n, info, (0, -.85 - .1 * (k % 2), 0), 1): prism(rrect(.334, .458, .012, x, 1.4), -.0075, -.004, 'plastic', 'y', ch=0); prism(rrect(.32, .44, .008, x, 1.4), -.012, -.0075, 'wplastic', 'y', ch=0); decal((x, -.012, 1.52), '-y', .3, .17, kind); decal((x, -.012, 1.31), '-y', .3, .22, 'form')
    with part('Clips', 'Hold one permit each.', order=2, inst=[(p[0], 0, 0) for p in P], ex=(0, -.6, .2)): prism([(-.004, 1.61), (-.004, 1.665), (-.012, 1.668), (-.03, 1.645), (-.018, 1.612), (-.014, 1.612), (-.022, 1.643), (-.012, 1.655), (-.008, 1.61)], -.05, .05, 'steel', 'x', ch=0); cx(-.052, .052, .006, 'steel', y=-.017, z=1.655, seg=14); [pipe([(s * .044, -.018, 1.655), (s * .038, -.028, 1.688), (0, -.03, 1.692)], .0022, 'steel', .01, 8) for s in (-1, 1)]
    with part('Status plates', 'Red: work is going on. Green: finished and signed off.', order=2, inst=[(p[0], 0, 0) for p in P], ex=(0, -.6, -.2)):
        bx(-.12, .12, -.014, 0, 1.06, 1.13, 'dark', .004)
        [cy(-.0165, -.014, .0045, 'steel', x, 1.095, seg=10, ch=0) for x in (-.11, .11)]; decal((0, -.0142, 1.118), '-y', .1, .012, 'wide:STATUS')
    with part('Red lamp', 'The 6.6 kV permit is open.', (-.2, -.9, -.25), 1): lamp((-.62, -.014, 1.095), '-y', .02, 'lens_r')
    with part('Green lamps', 'These permits are closed.', order=1, inst=[(p[0] + .04, 0, 0) for p in P[1:]], ex=(0, -.9, -.25)): lamp((0, -.014, 1.095), '-y', .02, 'lens_g')
    with part('Shelf', 'For the log book.', (0, -.4, -.35), 3):
        bx(-.6, .6, -.26, 0, .9, .925, 'alu', .005); [prism([(0, .9), (-.2, .9), (0, .8)], x - .006, x + .006, 'alu', 'x', ch=0) for x in (-.5, .5)]
        bx(-.6, .6, -.262, -.256, .925, .94, 'alu', .002); [bx(x, x + s * .003, -.26, 0, .925, .94, 'alu', .001) for x, s in ((-.6, 1), (.6, -1))]; [bolt((x, -.012, .84), '-y', .006) for x in (-.5, .5)]
    with part('Log book', 'Every permit is written down and kept.', (-.2, -.75, -.1), 1):
        bx(-.4, -.08, -.24, -.02, .927, .96, 'blue', .006); bx(-.39, -.075, -.235, -.025, .933, .954, 'white', 0)
        [pipe([(-.38 + .02 * k, -.245, .945), (-.38 + .02 * k, -.25, .966), (-.38 + .02 * k, -.232, .966)], .0014, 'steel', .006, 6) for k in range(15)]; decal((-.24, -.12, .9605), 'z', .2, .09, 'text:LOG BOOK', 'y')
    with part('Pens', 'The person in charge and the person who does the work both sign.', order=1, inst=[(.1, 0, 0), (.16, 0, 0)], ex=(.2, -.75, 0)):
        cyl((0, -.2, .936), (.02, -.06, .936), .006, 'cblue', seg=10)
        cyl((.02, -.06, .936), (.0225, -.046, .936), .0045, 'steel', r2=.001, seg=10); cyl((0, -.2, .936), (.006, -.158, .936), .0066, 'black', seg=10); bx(.002, .005, -.196, -.166, .941, .9435, 'steel', 0)
    with part('Radio', 'Keeps the workers in touch with the control room.', (.4, -.75, 0), 1):
        bx(.36, .43, -.16, -.12, .925, 1.05, 'dark', .008); cz(1.05, 1.2, .006, 'black', .375, -.14, seg=10); bx(.37, .42, -.163, -.16, .99, 1.03, 'gplastic', 0)
        decal((.395, -.1605, 1.032), '-y', .044, .016, 'dark:16'); [bx(.373, .417, -.1625, -.16, .95 + .007 * k, .953 + .007 * k, 'black', 0) for k in range(5)]; cz(1.05, 1.064, .008, 'plastic', .412, -.14, seg=14); bx(.358, .362, -.152, -.13, 1.0, 1.03, 'cyellow', .002); bx(.38, .41, -.12, -.108, .97, 1.03, 'plastic', .003)

@model('arc_suit', 'Arc flash suit', GROUP)
def arc_suit():
    J = joints('arc'); N = J['neck']
    with part('Foot plate', 'Of the stand that carries the suit.', (0, 0, -.5), 6): lathe([(0, 0), (0, .318), (.008, .32), (.022, .318), (.03, .3), (.03, 0)], 'dark', (0, 0, 0), 'z', 64, ch=0); cz(.03, .06, .04, 'steel', seg=24); [bolt((.055 * math.cos(q), .055 * math.sin(q), .03), 'z', .007) for q in (0, PI / 2, PI, 3 * PI / 2)]
    with part('Stand', 'A pole with a wooden bust.', (0, 0.7, 0), 6): cz(.06, 1.42, .019, 'steel', 0, N[1], seg=20); torus((0, N[1], .9), 'z', .02, .006, 'dsteel', 24, 8); lathe([(-.09, 0), (-.085, .035), (-.05, .066), (0, .078), (.05, .072), (.09, .045), (.105, 0)], 'wood', (0, N[1] - .03, 1.69), 'z', 36, ch=0, scale=(1, 1.2)); cz(1.42, 1.62, .045, 'wood', 0, N[1], seg=24); prism([(-.17, 1.37), (-.15, 1.4), (0, 1.445), (.15, 1.4), (.17, 1.37), (0, 1.41)], N[1] - .025, N[1] + .025, 'wood', 'y', ch=.004)
    with part('Ear plugs', 'An arc explodes with a noise louder than a gunshot.', order=2, inst=[(-.092, N[1] - .02, 0), (.092, N[1] - .02, 0)], exi=lambda i: ((-.35, 0, .3), (.35, 0, .3))[i]): lathe([(-.014, .004), (-.012, .009), (0, .0085), (.012, .007), (.016, 0)], 'orange', (0, 0, 1.68), 'x', 16, ch=0)
    with part('Helmet', 'Worn under the hood.', (0, 0, .75), 3): lathe([(0, .122), (.0, .14), (.008, .14), (.014, .128), (.05, .122), (.09, .1), (.118, .055), (.126, .0), (.12, 0), (.112, .052), (.086, .094), (.05, .116)], 'yellow', (0, N[1] - .03, 1.725), 'z', 48, ch=0, scale=(.95, 1.1)); pipe([(0, N[1] - .15, 1.79), (0, N[1] - .1, 1.838), (0, N[1] - .03, 1.852), (0, N[1] + .05, 1.83), (0, N[1] + .1, 1.77)], .007, 'yellow', .05, 10)
    hood = [(-.02, .17), (.0, .176), (.05, .15), (.12, .141), (.24, .142), (.32, .13), (.385, .09), (.418, .035), (.424, 0)]; inner = [(z - .004, max(0, r - .006)) for z, r in hood[::-1]]; HC = (0, N[1] - .035, N[2] - 0.0); hz = 1.92 - .424
    with part('Hood', 'Several layers of a cloth that chars but does not burn or melt.', (0, 0, 1.25), 1):
        lathe(hood + inner, 'blue', (0, HC[1], hz), 'z', 56, -48, 228, ch=0, scale=(1.0, 1.0)); lathe(hood[:4] + inner[-4:], 'blue', (0, HC[1], hz), 'z', 30, 228, 312, ch=0); lathe(hood[5:] + inner[:-5], 'blue', (0, HC[1], hz), 'z', 30, 228, 312, ch=0); shape('arc', 'suit', 'blue', lambda x, y, z, a: (z > 1.33) & (abs(x) < .24), .026, .004)
        for q in (228, 312): t = math.radians(q); pipe([(r * 1.012 * math.cos(t), HC[1] + r * 1.012 * math.sin(t), hz + z) for z, r in hood[3:6]], .003, 'cblue', .02, 6)
        [torus((0, HC[1], hz + z), 'z', r * 1.008, .0022, 'cblue', 56, 6) for z, r in ((.05, .15), (.33, .125))]
    with part('Visor', 'Tinted, so that the flash does not blind.', (0, -.75, .6), 0):
        lathe([(.11, .144), (.11, .148), (.25, .147), (.325, .132), (.323, .128), (.25, .143)], 'glass', (0, HC[1], hz), 'z', 36, 229, 311, ch=0); [lathe([(z, r - .002), (z, r + .003), (z + .014, r + .002), (z + .014, r - .003)], 'dark', (0, HC[1], hz), 'z', 36, 227, 313, ch=0) for z, r in ((.104, .147), (.318, .134))]
        [box((.149 * math.cos(math.radians(q)), HC[1] + .149 * math.sin(math.radians(q)), hz + z), (.012, .01, .012), 'steel', .003) for q in (230, 270, 310) for z in (.111,)]
    with part('Jacket', 'The suit is rated for the heat of the arc. The label states how much.', (0, 0, .35), 3):
        shape('arc', 'suit', 'blue', lambda x, y, z, a: (z > .86) | (a > .5), lambda x, y, z: .012 + .012 * np.clip((1.02 - z) / .12, 0, 1), .005, smooth=1)
        [lathe([(0, .046), (0, .052), (.05, .054), (.05, .048)], 'cblue', tuple(J[w][i] - (J[w][i] - J[el][i]) * .1 for i in range(3)), tuple(J[el][i] - J[w][i] for i in range(3)), 28, ch=0) for w, el in (('rw', 're'), ('lw', 'le'))]
    FRONT = min(surface('arc', 0, z) for z in (1.0, 1.1, 1.2, 1.3)) - .012; LAB = surface('arc', .095, 1.3) - .012
    with part('Label', 'Must match the panel. Work with a higher rating on the panel is forbidden.', (0, -.6, .35), 1): prism(rrect(.112, .075, .006, .095, 1.3), LAB - .008, LAB - .002, 'wplastic', 'y', ch=0); decal((.095, LAB - .008, 1.3), '-y', .1, .064, 'text:ARC 40/CAL')
    with part('Zip and flap', 'Closed up to the chin.', (0, -.35, .35), 2): bx(-.02, .02, FRONT - .012, FRONT + .004, .9, 1.36, 'blue', .004); [bx(-.0205, .0205, FRONT - .0135, FRONT - .004, z, z + .018, 'dark', .001) for z in (.93, 1.04, 1.15, 1.26, 1.33)]
    with part('Trousers', 'No pockets or cuffs that could catch hot metal.', (0, 0, -.1), 4): shape('arc', 'suit', 'blue', lambda x, y, z, a: (z < 1.02) & (z > .27) & (a < .5), .002, .005)
    with part('Insulating gloves', 'Rubber, tested for the voltage. The user fills them with air before each use to look for holes.', order=2, inst=[(0, 0, 0)], ex=(0, -.13, -.3)): glove_pair('arc', 'cred', .006, .16, .052)
    with part('Leather gloves', 'Worn on top, to protect the rubber.', order=1, inst=[(0, 0, 0)], ex=(0, -.27, -.62)): glove_pair('arc', 'foam', .0095, .06, .05)
    with part('Insulating boots', 'Thick rubber soles, without any metal.', order=3, ex=(0, -.35, -.2)): boots('arc', 'rubber', 'black', .34, r=.068)

@model('rescue_point', 'Rescue and first-aid point', GROUP)
def rescue_point():
    with part('Legs', 'Bolted to the deck.', (0, .4, 0), 6):
        [bx(x - .03, x + .03, .02, .07, 0, 2.0, 'dark', .006) for x in (-.75, .75)]; [bx(x - .06, x + .06, -.18, .22, 0, .03, 'dark', .008) for x in (-.75, .75)]
        stand_feet((-.75, .75), -.18, .22)
    with part('Back board', 'Green means: help is here. It stands beside every high-voltage room.', (0, .2, 0), 5):
        bx(-.9, .9, 0, .02, .5, 2.0, 'cgreen', .006)
        [bx(-.75, .75, .02, .05, z - .02, z + .02, 'galv', .003) for z in (.7, 1.8)]; [bolt((x, 0, z), '-y', .008) for x in (-.85, .85) for z in (.56, 1.25, 1.94)]; prism(rrect(1.8, 1.5, .03, 0, 1.25), -.002, 0, 'cwhite', 'y', [rrect(1.77, 1.47, .025, 0, 1.25)], ch=0)
    with part('Rescue hook', 'Pulls a person off a live part. Never use bare hands: the helper would become the next victim.', (-.3, -.9, 0), 1):
        cz(.35, 1.72, .017, 'cyellow', -.72, -.07, seg=18); torus((-.72, -.07, 1.86), 'y', .13, .014, 'cyellow', 36, 10, -60, 180); [cz(z, z + .03, .03, 'rubber', -.72, -.07, seg=20) for z in (.75, .95)]
        [cz(z, z + .006, .032, 'black', -.72, -.07, seg=24) for z in (.744, .954)]; cz(.33, .35, .0195, 'rubber', -.72, -.07, seg=20); cz(1.55, 1.72, .0195, 'cred', -.72, -.07, seg=20); ball((-.72 + .13 * math.cos(math.radians(-60)), -.07, 1.86 + .13 * math.sin(math.radians(-60))), .017, 'cyellow', 14); [torus((-.72, -.07, .4 + .012 * k), 'z', .0175, .0018, 'black', 20, 6) for k in range(12)]; decal((-.72, -.0885, 1.2), '-y', .024, .2, 'text:36/kV')
    with part('Hook brackets', 'The hook lifts off in one movement.', order=4, inst=[(-.72, 0, .62), (-.72, 0, 1.5)], ex=(-.3, -.35, 0)): bx(-.04, .04, -.006, 0, -.03, .03, 'galv', .002); [bolt((s * .028, -.006, 0), '-y', .005) for s in (-1, 1)]; pipe([(-.024, -.004, 0), (-.024, -.05, 0), (-.022, -.082, 0), (0, -.094, 0), (.022, -.082, 0), (.024, -.05, 0), (.024, -.004, 0)], .004, 'galv', .01, 8)
    with part('Title', 'First aid and rescue.', (0, -.4, .4), 2): sign(.1, 1.9, 1.1, .13, 'wide:RESCUE AND FIRST AID', -.012)
    with part('Steps to follow', 'Call for help, cut the power, free the person, then begin first aid.', (0, -.55, .2), 2): sign(-.33, 1.52, .42, .5, 'text:1 CALL/2 SWITCH OFF/3 FREE/4 HELP', -.012)
    with part('Defibrillator', 'Finds out by itself if the heart needs a shock, and speaks each step aloud.', (.2, -.9, .1), 1): roundbox((.15, -.035, 1.49), (.15, .035, .15), .022, 'white'); roundbox((.15, -.1, 1.49), (.147, .03, .147), .022, 'cgreen'); prism(rrect(.302, .302, .03, .15, 1.49), -.074, -.067, 'dark', 'y', [rrect(.27, .27, .02, .15, 1.49)], ch=0); decal((.15, -.1305, 1.53), '-y', .19, .1, 'text:AED'); lamp((.05, -.129, 1.39), '-y', .01, 'lens_g'); button((.23, -.129, 1.4), '-y', .016, 'orange'); prism(rrect(.05, .03, .006, .13, 1.4), -.133, -.129, 'gplastic', 'y', ch=0); pipe([(.09, -.07, 1.632), (.09, -.07, 1.685), (.21, -.07, 1.685), (.21, -.07, 1.632)], .009, 'dark', .02, 10); [bx(x - .012, x + .012, -.12, -.03, 1.625, 1.645, 'dark', .003) for x in (.04, .26)]
    with part('Defibrillator pads', 'Stuck to the bare chest.', (.2, -1.3, .1), 0): [prism(rrect(.075, .1, .02, .1 + .1 * k, 1.42), -.143, -.139, 'wplastic', 'y', ch=0) or prism(rrect(.05, .07, .014, .1 + .1 * k, 1.42), -.1445, -.143, 'silver', 'y', ch=0) or pipe([(.1 + .1 * k, -.141, 1.37), (.1 + .1 * k, -.141, 1.345), (.15, -.139, 1.335 + .008 * k)], .002, 'cwhite', .01, 6) for k in (0, 1)]
    with part('First-aid box', 'Burn dressings, bandages and gloves.', (.3, -.9, .1), 1): bx(.42, .82, -.105, 0, 1.32, 1.66, 'white', .012); bx(.423, .817, -.109, -.105, 1.323, 1.657, 'rubber', 0); bx(.42, .82, -.15, -.109, 1.32, 1.66, 'white', .012); prism([(.6, 1.4), (.64, 1.4), (.64, 1.47), (.71, 1.47), (.71, 1.51), (.64, 1.51), (.64, 1.58), (.6, 1.58), (.6, 1.51), (.53, 1.51), (.53, 1.47), (.6, 1.47)], -.1525, -.15, 'cgreen', 'y', ch=0); [bx(x - .016, x + .016, -.128, -.09, 1.655, 1.672, 'steel', .003) or bx(x - .012, x + .012, -.153, -.124, 1.64, 1.67, 'steel', .003) for x in (.5, .74)]; [cz(z - .03, z + .03, .005, 'steel', .418, -.107, seg=10) for z in (1.4, 1.58)]; pipe([(.56, -.105, 1.66), (.56, -.105, 1.685), (.68, -.105, 1.685), (.68, -.105, 1.66)], .006, 'plastic', .015, 10)
    with part('Glove box', 'Keeps the rubber gloves dark, dry and flat.', (.2, -.8, -.1), 1): bx(.0, .42, -.126, 0, .92, 1.15, 'lgrey', .006); prism([(0, 1.15), (-.13, 1.15), (-.133, 1.135), (-.136, 1.135), (-.134, 1.156), (0, 1.18)], -.004, .424, 'lgrey', 'x', ch=.001); decal((.21, -.1265, 1.06), '-y', .34, .1, 'wide:GLOVES 7.5 kV'); [cx(x - .03, x + .03, .005, 'steel', y=-.002, z=1.182, seg=10) for x in (.08, .34)]; bx(.19, .23, -.142, -.134, 1.12, 1.15, 'steel', .002); [cy(-.127, -.1255, .01, 'dark', x, .945, seg=14, ch=0) for x in (.06, .12, .3, .36)]
    with part('Insulated cutters', 'For a last resort: cutting a small cable.', (.4, -.9, 0), 1): [pipe([(.66 + s * .095, -.03, .72), (.66 + s * .09, -.03, .8), (.66 + s * .03, -.03, .95), (.66 + s * .012, -.03, 1.0)], .011, 'cred', .03, 12) or cyl((.66 + s * .095, -.03, .705), (.66 + s * .091, -.03, .8), .015, 'rubber', seg=14) or torus((.66 + s * .09, -.03, .805), 'z', .016, .004, 'black', 18, 6) for s in (-1, 1)]; [prism([(.66 - s * .016, .985), (.66 + s * .016, .985), (.66 + s * .034, 1.05), (.66 + s * .03, 1.095), (.66 + s * .004, 1.13), (.66 + s * .014, 1.08), (.66 + s * .004, 1.045)], -.036 + .006 * (s > 0), -.03 + .006 * (s > 0), 'steel', 'y', ch=.001) for s in (-1, 1)]; bolt((.66, -.036, 1.015), '-y', .009); [cy(-.05, 0, .005, 'galv', x, .985, seg=10) for x in (.63, .69)]
    with part('Insulating mat', 'The helper stands on it.', (0, -.9, -.2), 2): prism(rrect(1.6, .6, .03, 0, -.45), 0, .011, 'rubber', 'z', ch=.003); [bx(-.785, .785, -.735 + .024 * k, -.725 + .024 * k, .011, .015, 'rubber', .001) for k in range(24)]; decal((.62, -.45, .0152), 'z', .24, .1, 'text:36 kV', 'y')
    with part('Fire blanket', 'Smothers burning clothes.', (-.2, -.8, 0), 1): roundbox((-.33, -.034, .97), (.19, .034, .19), .02, 'red'); prism(rrect(.375, .13, .02, -.33, 1.09), -.074, -.066, 'red', 'y', ch=.002); decal((-.33, -.0745, 1.0 - .03), '-y', .26, .11, 'text:FIRE/BLANKET'); [bx(x - .016, x + .016, -.071, -.066, .735, .86, 'black', .001) or bx(x - .018, x + .018, -.0725, -.0645, .735, .765, 'cyellow', .001) for x in (-.42, -.24)]; [cy(-.002, .0, .012, 'steel', x, 1.145, seg=16) for x in (-.48, -.18)]
    with part('Emergency telephone', 'Goes straight to the bridge.', (.4, -.8, -.2), 1): roundbox((.71, -.04, .63), (.11, .04, .055), .014, 'red'); [bx(x - .02, x + .02, -.098, -.078, .605, .655, 'red', .005) for x in (.645, .775)]; pipe([(.632, -.118, .63), (.66, -.128, .63), (.76, -.128, .63), (.788, -.118, .63)], .014, 'red', .03, 16); [lathe([(0, 0), (0, .023), (.012, .025), (.028, .018), (.03, 0)], 'red', (x, -.1, .63), '-y', 24, ch=0) for x in (.637, .783)]; pipe(helix((.632, -.118, .6), '-z', .012, .008, 6, 14), .0028, 'black', 0, 6); decal((.71, -.0805, .595), '-y', .1, .02, 'wide:BRIDGE')

@model('key_safe', 'Key safe, padlocks and tags', GROUP)
def key_safe():
    with part('Stand', 'Fixed to the deck beside the switchboard.', (0, .4, 0), 6):
        [bx(x - .02, x + .02, .0, .04, 0, 1.75, 'dark', .005) for x in (-.5, .5)]; [bx(x - .04, x + .04, -.16, .2, 0, .025, 'dark', .006) for x in (-.5, .5)]
        stand_feet((-.5, .5), -.16, .2)
    with part('Back plate', 'Holds the safe and the lock station.', (0, .2, 0), 5):
        bx(-.65, .65, -.02, 0, .72, 1.75, 'white', .005)
        [bx(-.52, .52, 0, .02, z - .02, z + .02, 'galv', .003) for z in (.85, 1.6)]; [bolt((x, -.02, z), '-y', .008) for x in (-.62, .62) for z in (.76, 1.71)]
    with part('Key safe', 'The key of the isolated panel stays inside until the work is done.', (-.3, -.3, 0), 4):
        bx(-.55, -.05, -.04, -.02, 1.02, 1.62, 'red', .004); [bx(x - .01, x + .01, -.16, -.02, 1.02, 1.62, 'red', .003) for x in (-.55, -.05)]; [bx(-.55, -.05, -.16, -.02, z - .01, z + .01, 'red', .003) for z in (1.02, 1.62)]
        [bx(-.545, -.055, -.045, -.04, z - .012, z + .012, 'wplastic', .002) for z in (1.503, 1.283)]; [decal((-.44 + .14 * k, -.0455, z + .003), '-y', .03, .018, f'text:{i * 3 + k + 1}') for i, z in enumerate((1.503, 1.283)) for k in range(3)]; [bolt((x, -.04, z), '-y', .007) for x in (-.51, -.09) for z in (1.06, 1.58)]
    with part('Safe door', 'Glass, so everybody can see whether the key is there.', (-.3, -1.0, 0), 0):
        bx(-.54, -.06, -.166, -.162, 1.03, 1.61, 'glass', 0); [bx(x - .018, x + .018, -.175, -.16, 1.02, 1.62, 'red', .003) for x in (-.542, -.058)]; [bx(-.55, -.05, -.175, -.16, z - .018, z + .018, 'red', .003) for z in (1.03, 1.61)]
        prism(rrect(.45, .55, .01, -.3, 1.32), -.169, -.162, 'rubber', 'y', [rrect(.438, .538, .008, -.3, 1.32)], ch=0); [cz(z - .03, z + .03, .007, 'steel', -.564, -.168, seg=12) for z in (1.12, 1.52)]; bx(-.078, -.06, -.2, -.175, 1.22, 1.27, 'red', .003); decal((-.3, -.1755, 1.603), '-y', .2, .026, 'wide:KEYS')
    with part('Keys', 'One key for each isolated panel. Only this key opens its lock.', order=2, inst=[(-.44 + .14 * k, 0, z) for z in (1.42, 1.2) for k in range(3)], ex=(-.3, -.65, 0)): torus((0, -.06, .03), 'y', .017, .004, 'brass', 18, 6); prism([(-.004, .014), (-.004, -.052), (.002, -.056), (.005, -.05), (.014, -.05), (.014, -.044), (.009, -.044), (.009, -.038), (.014, -.038), (.014, -.031), (.004, -.031), (.004, .014)], -.0625, -.0575, 'brass', 'y', ch=.0005); prism(rrect(.044, .06, .008, 0, -.085), -.0535, -.0505, 'cyellow', 'y', [circ(.004, 10, 0, -.061)], ch=0); decal((0, -.0535, -.09), '-y', .034, .03, 'text:6.6 kV'); torus((0, -.055, -.048), 'x', .015, .0012, 'steel', 18, 5)
    with part('Key hooks', 'Numbered like the panels.', order=3, inst=[(-.44 + .14 * k, 0, z) for z in (1.42, 1.2) for k in range(3)], ex=(-.3, -.45, 0)): pipe([(0, -.045, .055), (0, -.066, .055), (0, -.071, .064)], .0032, 'brass', .005, 10); cy(-.0485, -.0455, .008, 'brass', 0, .055, seg=16)
    with part('Hasp', 'Each worker adds a lock of their own. The safe opens only when the last one has gone.', (-.3, -1.35, 0), 0):
        prism(rrect(.05, .16, .02, -.03, 1.3), -.2, -.194, 'red', 'y', [circ(.007, 12, -.03 + s * .012, 1.25 + .035 * k) for s in (-1, 1) for k in range(3)], ch=0); torus((-.03, -.197, 1.39), 'y', .022, .006, 'steel', 24, 8)
        [torus((-.03 + s * .012, -.2, 1.25 + .035 * k), 'y', .0078, .0012, 'steel', 16, 5) for s in (-1, 1) for k in range(3)]; decal((-.03, -.2005, 1.362), '-y', .04, .016, 'text:LOCK')
    with part('Personal padlocks', 'One worker, one lock, one key. Nobody removes the lock of someone else.', order=0, inst=[(0, 0, 0), (0, 0, -.045), (0, 0, -.09)], ex=(-.3, -1.8, -.1)): padlock(-.018, -.21, 1.315, 'red', .9)
    with part('Spare padlocks', 'Ready for the next job.', order=1, inst=[(.12 + .12 * k, 0, 0) for k in range(4)], ex=(.3, -.7, 0)): padlock(0, -.045, 1.5, 'blue', 1.5); pipe([(0, -.02, 1.522), (0, -.056, 1.522), (0, -.062, 1.532)], .004, 'steel', .006, 10); cy(-.026, -.02, .011, 'steel', 0, 1.522, seg=18)
    with part('Tags', 'Say who locked the breaker, when, and why.', order=1, inst=[(.15 + .17 * k, 0, 0) for k in range(3)], ex=(.3, -.8, 0)):
        prism(rrect(.12, .2, .015, 0, 1.2), -.04, -.036, 'cyellow', 'y', [circ(.007, 12, 0, 1.28)], ch=0); decal((0, -.04, 1.19), '-y', .1, .13, 'text:DO NOT/SWITCH ON')
        torus((0, -.0405, 1.28), 'y', .0085, .0018, 'brass', 18, 6)
    with part('Tag strings', 'Fix the tag to the handle.', order=2, inst=[(.15 + .17 * k, 0, 0) for k in range(3)], ex=(.3, -.5, .2)): torus((0, -.038, 1.31), 'y', .03, .003, 'white', 20, 6)
    with part('Breaker locks', 'Clamp over the handle of a breaker, so that it cannot be closed.', order=1, inst=[(.14, 0, 0), (.32, 0, 0), (.5, 0, 0)], ex=(.3, -.7, -.2)): prism([(-.05, .87), (-.04, .86), (.05, .86), (.05, .94), (-.04, .94), (-.05, .93), (-.05, .912), (-.02, .912), (-.02, .888), (-.05, .888)], -.07, -.02, 'red', 'y', ch=.003); cy(-.088, -.07, .012, 'black', .025, .9, seg=20); [box((.025 + .012 * math.cos(q), -.079, .9 + .012 * math.sin(q)), (.004, .014, .004), 'black', .001) for q in [PI * k / 4 for k in range(8)]]; decal((-.0, -.0705, .925), '-y', .05, .014, 'text:MCCB'); torus((.043, -.045, .866), 'x', .006, .002, 'red', 14, 6)
    with part('Title', 'Lock out, tag out: lock the switch, and say why.', (0, -.4, .3), 1): sign(.31, 1.68, .56, .1, 'wide:LOCK AND TAG', -.034)
    with part('Voltage detector', 'Proves that a part is dead. It is tried on a live part before and after.', (-.3, -.7, -.2), 1):
        cyl((-.55, -.05, .8), (-.2, -.05, .8), .014, 'cyellow', seg=16); cyl((-.2, -.05, .8), (-.1, -.05, .8), .022, 'red', seg=16); cyl((-.1, -.05, .8), (-.05, -.05, .8), .006, 'steel', seg=10); torus((-.42, -.05, .8), 'x', .016, .006, 'rubber', 20, 8)
        [torus((-.54 + .01 * k, -.05, .8), 'x', .0145, .0015, 'black', 18, 5) for k in range(10)]; lamp((-.15, -.072, .8), '-y', .006, 'lens_r'); lamp((-.13, -.072, .8), '-y', .006, 'lens_g'); decal((-.18, -.0725, .8), '-y', .03, .014, 'text:kV'); ball((-.05, -.05, .8), .0075, 'steel', 12); [pipe([(x, -.02, .8), (x, -.068, .785), (x, -.072, .8)], .003, 'galv', .008, 8) for x in (-.48, -.27)]

def tulip(z):
    """Terminal arm with its ring of contact fingers, pressed together by two garter springs."""
    bx(-.05, .05, .06, .4, z - .017, z + .018, 'copper', .004); cy(.4, .43, .036, 'silver', 0, z, seg=28); [box((.034 * math.cos(q), .462, z + .034 * math.sin(q)), (.014 if abs(math.cos(q)) < .7 else .012, .076, .012), 'silver', .002) for q in [2 * PI * k / 12 for k in range(12)]]; [torus((0, y, z), 'y', .0415, .003, 'steel', 32, 6) for y in (.452, .478)]; [bolt((x, .09, z + .018), 'z', .008) for x in (-.03, .03)]

def pole_frame(name, gas):
    """What the two cutaway poles share: base, mechanism, push rod and terminals."""
    with part('Base frame', 'Stands on wheels, so the breaker can be rolled out of its panel.', (0, 0, -.6), 6): [bx(-.34, .34, min(y, y + s * .05), max(y, y + s * .05), .1, .104, 'galv', .001) or bx(-.34, .34, min(y, y + s * .004), max(y, y + s * .004), .1, .16, 'galv', .001) for y, s in ((-.32, 1), (.32, -1))]; [bx(min(x, x + s * .004), max(x, x + s * .004), -.316, .316, .1, .16, 'galv', .001) for x, s in ((-.34, 1), (.34, -1))]; bx(-.336, .336, -.316, .316, .154, .16, 'galv', .001); [lathe([(-.02, .018), (-.02, .056), (-.012, .06), (.012, .06), (.02, .056), (.02, .018)], 'plastic', (x, y, .06), 'y', 32, ch=0) or cy(y - .022, y + .022, .02, 'steel', x, .06, seg=20) or [bx(x - .02, x + .02, y + s * .027 - .002, y + s * .027 + .002, .045, .12, 'galv', .001) for s in (-1, 1)] or cy(y - .034, y + .034, .008, 'steel', x, .06, seg=12) for x in (-.26, .26) for y in (-.27, .27)]; bolt((.3, -.313, .13), '-y', .01, 'brass')
    with part('Drive housing', 'Holds the springs that move the contacts.', (0, -.8, -.25), 3): bx(-.3, .3, -.272, .24, .16, .5, 'lgrey', .008); prism(rrect(.58, .32, .012, 0, .33), -.28, -.272, 'lgrey', 'y', ch=.002); [bolt((x, -.28, z), '-y', .008) for x in (-.27, .27) for z in (.19, .33, .47)]; decal((.12, -.2805, .425), '-y', .2, .07, 'text:' + name); nameplate((.12, -.28, .33), '-y', .2, .09); prism(rrect(.07, .035, .004, -.16, .455), -.2835, -.28, 'dark', 'y', ch=0); decal((-.16, -.2836, .455), '-y', .06, .026, 'text:OPEN'); prism(rrect(.05, .03, .004, .12, .25), -.284, -.28, 'dark', 'y', ch=0); decal((.12, -.2845, .25), '-y', .044, .022, 'dark:02418'); cy(-.292, -.28, .013, 'dark', -.24, .22, seg=20); cy(-.2925, -.29, .007, 'steel', -.24, .22, seg=6)
    with part('Buttons', 'Close and open by hand.', (0, -1.2, -.25), 1): prism(rrect(.2, .085, .01, -.15, .4), -.285, -.28, 'dark', 'y', ch=.001); [bx(x - .024, x + .024, -.297, -.285, .378, .422, c, .003) or decal((x, -.2975, .4), '-y', .034, .02, 'text:' + t) for x, c, t in ((-.2, 'green', 'I'), (-.1, 'red', 'O'))]; prism(rrect(.14, .06, .005, -.15, .27), -.284, -.28, 'yellow', 'y', ch=0); decal((-.15, -.2845, .27), '-y', .12, .045, 'text:SPRING/CHARGED')
    with part('Closing springs', 'Wound up by a small motor, so the breaker can open even when the power is gone.', order=4, inst=[(-.16, 0, 0), (.16, 0, 0)], ex=(0, .8, -.25)):
        pipe(helix((0, .29, .2), 'z', .045, .026, 10, 14), .008, 'steel', 0, 6)
        cz(.19, .2, .052, 'dsteel', 0, .29, seg=24); cz(.455, .47, .052, 'dsteel', 0, .29, seg=24); cz(.17, .49, .01, 'steel', 0, .29, seg=12); bolt((0, .29, .49), 'z', .012); bx(-.03, .03, .235, .3, .17, .19, 'galv', .003)
    with part('Push rod', 'Insulating rod between the drive and the moving contact.', (0, -.35, -.12), 4):
        lathe([(0, 0), (0, .03), (.03, .03), (.05, .045), (.07, .03), (.09, .045), (.11, .03), (.13, .03), (.13, 0)], 'epoxy', (0, 0, .52), 'z', 28, ch=0)
        [cz(z, z + .012, .02, 'machined', seg=20) for z in (.51, .648)]
    with part('Upper terminal', 'Joins the busbar.', (0, .7, .45), 3): tulip(1.437)
    with part('Lower terminal', 'Joins the outgoing cable.', (0, .7, 0), 3): tulip(.737)

@model('vacuum_breaker', 'Vacuum breaker, cut open', GROUP)
def vacuum_breaker():
    pole_frame('VACUUM', False)
    with part('Epoxy pole', 'Insulates the bottle and holds it in line.', (0, .8, .2), 4): lathe([(0, .15), (0, .18), (.02, .18), (.024, .174)] + [q for k in range(7) for q in ((.07 + .11 * k, .174), (.078 + .11 * k, .18), (.09 + .11 * k, .18), (.098 + .11 * k, .174))] + [(.836, .174), (.84, .18), (.86, .18), (.86, .15)], 'epoxy', (0, 0, .62), 'z', 56, 0, 180, ch=0)
    with part('Ceramic bottle', 'Sealed for life. Inside is almost nothing: a millionth of normal air pressure or less.', order=3, inst=[(0, 0, .82), (0, 0, 1.12)], ex=(0, .42, .1)): lathe([(0, .105), (0, .121), (.008, .125)] + [q for k in range(4) for q in ((.03 + .05 * k, .125), (.036 + .05 * k, .1215), (.044 + .05 * k, .1215), (.05 + .05 * k, .125))] + [(.222, .125), (.23, .121), (.23, .105)], 'ceramic', (0, 0, 0), 'z', 56, -45, 190, ch=0); [lathe([(z, .106), (z, .1235), (z + .006, .1235), (z + .006, .106)], 'silver', (0, 0, 0), 'z', 56, -45, 190, ch=0) for z in (-.004, .228)]
    with part('Metal shield', 'Catches the metal vapour, so that it does not coat the ceramic.', (0, .25, .1), 2): lathe([(-.012, .066), (-.006, .078), (0, .082), (.22, .082), (.226, .078), (.232, .066), (.228, .064), (.22, .075), (0, .075), (-.008, .064)], 'stainless', (0, 0, .975), 'z', 56, -45, 190, ch=0); lathe([(.09, .082), (.09, .125), (.13, .125), (.13, .082)], 'stainless', (0, 0, .975), 'z', 40, -45, 190, ch=0)
    with part('End plates', 'Welded to the ceramic, so that no air can enter.', order=4, inst=[(0, 0, .8), (0, 0, 1.35)], exi=lambda i: ((0, 0, -.12), (0, 0, .35))[i]): lathe([(0, .032), (0, .121), (.004, .125), (.016, .125), (.02, .121), (.02, .06), (.026, .05), (.026, .032)], 'stainless', (0, 0, 0), 'z', 56, -38, 190, ch=0)
    with part('Fixed contact', 'Copper with chromium. Its slots make the arc run round, so that no spot melts.', (-.157, -.5, .35), 1): cz(1.11, 1.44, .028, 'copper', seg=28); cz(1.09, 1.115, .062, 'copper', seg=40); cz(1.44, 1.46, .034, 'machined', seg=28); torus((0, 0, 1.112), 'z', .0615, .0012, 'copper', 40, 6); [prism([(r_ * math.cos(q + t * .9) + w_ * math.sin(q), r_ * math.sin(q + t * .9) - w_ * math.cos(q)) for r_, t, w_ in ((.022, 0, .0012), (.04, .5, .0012), (.061, 1.1, .0012), (.061, 1.1, -.0012), (.04, .5, -.0012), (.022, 0, -.0012))], 1.0885, 1.0905, 'black', 'z', ch=0) for q in [2 * PI * k / 6 for k in range(6)]]
    with part('Moving contact', 'Moves only about a centimetre. In a vacuum, that is enough for 6.6 kV.', (0, -.5, 0), 1):
        cz(.65, 1.03, .026, 'copper', seg=28); cz(1.03, 1.055, .062, 'copper', seg=40)
        torus((0, 0, 1.035), 'z', .0615, .0012, 'copper', 40, 6); [prism([(r_ * math.cos(q + t * .9) + w_ * math.sin(q), r_ * math.sin(q + t * .9) - w_ * math.cos(q)) for r_, t, w_ in ((.022, 0, .0012), (.04, .5, .0012), (.061, 1.1, .0012), (.061, 1.1, -.0012), (.04, .5, -.0012), (.022, 0, -.0012))], 1.0545, 1.0558, 'black', 'z', ch=0) for q in [2 * PI * k / 6 for k in range(6)]]; cz(.63, .65, .018, 'machined', seg=20)
    with part('Arc', 'A thin cloud of metal vapour. Without gas to feed it, it goes out when the current next passes zero.', (0, -.9, .17), 0): lathe([(0, 0), (0, .05), (.008, .046), (.016, .05), (.025, .046), (.033, .05), (.033, 0)], 'lens_b', (0, 0, 1.056), 'z', 36, ch=0)
    with part('Bellows', 'Thin folded steel. It lets the contact move, and stays airtight.', (0, -.2, -.1), 2): lathe([(0, .029), (0, .05)] + [q for k in range(12) for q in ((.004 + .012 * k, .055), (.007 + .012 * k, .054), (.010 + .012 * k, .037), (.013 + .012 * k, .037))] + [(.15, .05), (.15, .029)], 'stainless', (0, 0, .83), 'z', 44, ch=0)

@model('sf6_breaker', 'SF6 gas breaker, cut open', GROUP)
def sf6_breaker():
    pole_frame('SF6 GAS', True)
    with part('Gas housing', 'Filled with sulphur hexafluoride, a gas that insulates about two and a half times better than air.', (0, .8, .2), 4): lathe([(0, .13), (0, .175), (.86, .175), (.86, .13)], 'epoxy', (0, 0, .62), 'z', 44, -45, 190, ch=.006); [lathe([(z, .175), (z, .195), (z + .03, .195), (z + .03, .175)], 'epoxy', (0, 0, .62), 'z', 44, -45, 190, ch=0) for z in (.05, .28, .55, .8)]
    with part('End caps', 'Seal the gas in.', order=4, inst=[(0, 0, .6), (0, 0, 1.47)], exi=lambda i: ((0, 0, -.12), (0, 0, .4))[i]): lathe([(0, 0), (0, .168), (.004, .175), (.031, .175), (.035, .168), (.035, 0)], 'alu', (0, 0, 0), 'z', 56, ch=0); bolts((0, 0, .035), 'z', .15, 12, .011); torus((0, 0, .0175), 'z', .1745, .002, 'rubber', 56, 6)
    with part('Fixed contact fingers', 'Carry the normal current.', (0, -.3, .4), 2): [prism([(x * math.cos(a) - y * math.sin(a), x * math.sin(a) + y * math.cos(a)) for x, y in ((.044, -.0075), (.056, -.0095), (.056, .0095), (.044, .0075))], 1.12, 1.385, 'copper', 'z', ch=.001) or box((.0475 * math.cos(a), .0475 * math.sin(a), 1.128), (.012, .012, .014), 'silver', .002) for a in [PI * k / 8 for k in range(16)]]; lathe([(0, .02), (0, .06), (.005, .065), (.055, .065), (.06, .06), (.06, .02)], 'copper', (0, 0, 1.38), 'z', 40, ch=0); [torus((0, 0, z), 'z', .0585, .0028, 'steel', 40, 6) for z in (1.17, 1.3)]
    with part('Fixed arcing contact', 'Takes the arc, so that the main contacts stay clean.', (0, -.65, .4), 1): lathe([(0, 0), (.004, .009), (.014, .014), (.09, .014), (.092, .0125), (.3, .0125), (.3, 0)], 'dsteel', (0, 0, 1.1), 'z', 24, ch=0)
    with part('Moving contact', 'Slides down out of the fingers.', (0, -.4, 0), 2):
        cz(.66, 1.0, .03, 'copper', seg=28, ri=.017); cz(.99, 1.03, .042, 'copper', seg=28, ri=.017)
        [torus((0, 0, z), 'z', .0302, .0012, 'copper', 28, 5) for z in (.7, .72, .74)]; [bx(s * .03 - .002, s * .03 + .002, -.006, .006, .93, .96, 'black', 0) for s in (-1, 1)]
    with part('Nozzle', 'Guides the gas straight at the arc.', (0, -.7, .12), 1): lathe([(0, .044), (0, .062), (.1, .058), (.12, .03), (.1, .022), (.05, .03)], 'white', (0, 0, 1.0), 'z', 32, -45, 190, ch=0)
    with part('Gas cylinder', 'Moves with the contact and squeezes the gas, like a bicycle pump.', (0, -.2, -.05), 3): lathe([(0, .095), (.004, .105), (.02, .105), (.022, .102), (.03, .102), (.032, .105), (.165, .105), (.17, .1), (.17, .045), (.16, .045), (.16, .095)], 'alu', (0, 0, .83), 'z', 56, -45, 190, ch=0)
    with part('Piston', 'Stands still while the cylinder moves over it.', (0, -.2, -.25), 3):
        cz(.84, .86, .093, 'dsteel', seg=40, ri=.034); cz(.68, .84, .042, 'dsteel', seg=28, ri=.034)
        [torus((0, 0, z), 'z', .0925, .0022, 'rubber', 44, 6) for z in (.845, .855)]; [cz(.859, .861, .008, 'black', .065 * math.cos(q), .065 * math.sin(q), seg=12, ch=0) for q in [PI * k / 4 for k in range(8)]]
    with part('Arc', 'The gas blows it out like a candle.', (0, -1.0, .2), 0): cz(1.03, 1.1, .02, 'lens_b', seg=20, ch=0)
    with part('Gas pressure gauge', 'A breaker that has lost its gas must not open. The gauge warns in time.', (.4, -.5, .3), 1): cyl((.12, -.12, 1.32), (.19, -.19, 1.32), .009, 'brass', seg=14); lathe([(0, 0), (0, .018), (.014, .018), (.014, 0)], 'brass', (.13, -.13, 1.32), (1, -1, 0), 6, ch=0); lathe([(0, 0), (0, .015), (.012, .015), (.012, 0)], 'brass', (.172, -.172, 1.32), (1, -1, 0), 6, ch=0); gauge((.19, -.19, 1.32), (1, -1, 0), .05)
    with part('Moisture filter', 'Absorbs water and the harmful remains of the arc.', (0, -.5, .8), 2): lathe([(0, 0), (0, .096), (.003, .1), (.017, .1), (.02, .096), (.02, 0)], 'white', (0, 0, 1.45), 'z', 44, ch=0); [cz(1.449, 1.4505, .008, 'cyellow', r * math.cos(q), r * math.sin(q), seg=8, ch=0) for r, n in ((.03, 6), (.06, 12), (.082, 16)) for q in [2 * PI * k / n for k in range(n)]]; torus((0, 0, 1.46), 'z', .1, .003, 'galv', 44, 6)

@model('open_panel', 'High-voltage panel, opened', GROUP)
def open_panel():
    P3 = (-.24, 0, .24); w, h, y0, y1 = 1.0, 2.35, -.85, .85
    with part('Frame', 'Earthed steel. It parts the panel into closed rooms.', (0, 0, 0), 9): cabinet_frame(-w / 2, w / 2, y0, y1, 0, h, (-w / 2, w / 2)); bx(-.48, .48, y0, y1, 1.62, 1.635, 'galv', .002); bx(-.48, .48, -.02, 0, .8, 1.62, 'galv', .002); bx(-.48, .48, y0, -.02, .79, .805, 'galv', .002)
    with part('Right side panel', 'The left one is taken off, so you can see through.', (1.35, 0, 0), 3):
        bx(.5, .52, y0, y1, .1, h, 'lgrey', .004)
        [bx(.496, .5, y - .02, y + .02, .12, h - .02, 'galv', .001) for y in (-.4, 0, .4)]; [bolt((.52, y, z), 'x', .007) for y in (y0 + .06, y1 - .06) for z in (.2, .8, 1.5, 2.25)]
    with part('Back cover', 'Opened only when the cables are earthed.', (0, .9, 0), 3):
        bx(-.48, .48, y1, y1 + .018, .12, 1.6, 'lgrey', .004)
        [bolt((x, y1 + .018, z), 'y', .007) for x in (-.44, .44) for z in (.18, .6, 1.1, 1.55)]; [prism(o, y1 + .0175, y1 + .0186, 'black', 'y', ch=0) for o in slots(-.3, .3, 1.3, 1.45, 2, .03, .009)]; decal((0, y1 + .0185, .9), 'y', .16, .16, 'hv'); [bow((x, y1 + .018, .5), (x, y1 + .018, .64), 'y', .012, .004) for x in (-.36, .36)]
    with at(x=.5, y=y0, rz=100), at(x=-w):
        with part('Breaker door', 'Built to hold back an arc. Shown open here.', (0, -.9, 0), 1):
            bx(0, w, -.025, 0, .81, 1.6, 'lgrey', .006); decal((w / 2, -.025, 1.4), '-y', .16, .16, 'hv'); bx(.25, .75, -.032, -.025, 1.0, 1.25, 'glass', 0); [pipe([(.08, -.025, 1.1), (.08, -.07, 1.1), (.08, -.07, 1.3), (.08, -.025, 1.3)], .01, 'steel', .02, 8)]
            prism(rrect(.52, .27, .01, .5, 1.125), -.036, -.03, 'dark', 'y', [rrect(.49, .24, .006, .5, 1.125)], ch=0); [bolt((x, -.036, z), '-y', .005) for x in (.248, .752) for z in (.998, 1.252)]; bx(.02, .98, -.003, .001, .83, .838, 'rubber', 0); bx(.02, .98, -.003, .001, 1.572, 1.58, 'rubber', 0); [bx(x, x + .008, -.003, .001, .83, 1.58, 'rubber', 0) for x in (.02, .972)]; [bx(x - .014, x + .014, 0, .018, .86, 1.55, 'galv', .002) for x in (.14, .86)]; [cx(.955, .99, .008, 'steel', y=.01, z=z, seg=12) for z in (.92, 1.2, 1.48)]; [cz(z - .035, z + .035, .009, 'steel', .0, -.02, seg=12) for z in (.92, 1.48)]
    with part('Relay door', 'Protection relay, meters and lamps.', (0, -.8, .25), 1):
        door(-.5, .5, 1.64, h - .02, y0); bx(-.13, .13, y0 - .045, y0 - .022, 1.88, 2.16, 'plastic', .005); decal((0, y0 - .045, 2.06), '-y', .22, .12, 'mimic'); [lamp((-.36 + .08 * k, y0 - .022, 1.76), '-y', .013, c) for k, c in enumerate(('lens_g', 'lens_r', 'lens_a'))]; decal((.32, y0 - .024, 2.05), '-y', .15, .15, 'meter')
        [button((.1 + .06 * k, y0 - .022, 1.76), '-y', .011, c) for k, c in enumerate(('green', 'red'))]; [bx(-.1 + .034 * k, -.08 + .034 * k, y0 - .047, y0 - .045, 1.915, 1.93, 'gplastic', .001) for k in range(6)]; [bolt((x, y0 - .045, z), '-y', .004) for x in (-.12, .12) for z in (1.89, 2.15)]; nameplate((-.33, y0 - .022, 2.06), '-y', .15, .08)
    with part('Cable door', 'Will not open until the earth switch is closed.', (0, -.8, -.25), 1): door(-.5, .5, .12, .78, y0, vent=(.12, .36)); decal((0, y0 - .023, .62), '-y', .3, .1, 'wide:SPARE FEEDER')
    with part('Main busbars', 'Always live while the ship has power, also when this breaker is out.', (0, 0, 0), 6):
        [bx(-.62, .62, .2 + .16 * k, .212 + .16 * k, 1.95, 2.07, 'copper', .003) for k in range(3)]
        [bolt((s * .59, .2 + .16 * k, z), '-y', .009) for k in range(3) for s in (-1, 1) for z in (1.98, 2.04)]
    with part('Busbar sleeves', 'Red, yellow and blue mark the three phases.', (0, 0, 0), 5): [bx(-.36, -.22, .19 + .16 * k, .222 + .16 * k, 1.94, 2.08, c, .004) for k, c in enumerate(('cred', 'cyellow', 'cblue'))]
    with part('Busbar supports', 'Hold the bars against the huge forces of a short circuit.', order=7, inst=[(x, .206 + .16 * k, 0) for x in (.38, -.44) for k in range(3)], ex=(0, 0, 0)): insulator((0, 0, 1.64), 'z', .045, .31)
    with part('Droppers', 'Lead from the bars to the breaker.', (0, 0, 0), 5):
        [bx(p - .03, p + .03, .2 + .16 * k, .212 + .16 * k, 1.5, 1.96, 'copper', .003) or bx(p - .03, p + .03, .06, .212 + .16 * k, 1.488, 1.5, 'copper', .003) for k, p in enumerate(P3)]
        [bolt((p, .2 + .16 * k, 1.9), '-y', .008) for k, p in enumerate(P3)]
    with part('Fixed contacts', 'The breaker plugs into these. Shutters close in front of them when it leaves.', order=5, inst=[(p, 0, z) for p in P3 for z in (1.0, 1.44)], ex=(0, -0.3, 0)): lathe([(-.02, .042), (-.02, .06), (.01, .06), (.014, .055), (.05, .055), (.054, .068), (.066, .068), (.07, .055), (.1, .055), (.1, .042)], 'epoxy', (0, 0, .05), 'y', 40, ch=0); bx(-.075, .075, .064, .07, -.025, .125, 'epoxy', .003); [bolt((x, .064, z), '-y', .007) for x in (-.062, .062) for z in (-.012, .112)]; cy(.0, .2, .022, 'copper', 0, .05, seg=18)
    with part('Hot joint', 'A loose bolt. The current heats it, and only a thermal camera shows it in time.', (0, 1.0, -.1), 4):
        bolt((.24, .3, 1.05), 'y', .02, 'brass'); cy(.22, .3, .035, 'hot', .24, 1.05, seg=20)
        torus((.24, .262, 1.05), 'y', .04, .006, 'lens_a', 28, 8)
    f = -.5
    with part('Breaker body', 'Rolls out on wheels. Rolled out means visibly isolated.', (0, -1.0, 0), 3):
        bx(-.34, .34, f - .1, f + .1, .86, 1.55, 'lgrey', .01); bx(-.36, .36, f - .1, -.12, .815, .85, 'galv', .004); [cx(s * .34 - .015, s * .34 + .015, .03, 'steel', y=y, z=.835, seg=16) for s in (-1, 1) for y in (f - .04, -.2)]; bx(-.22, .22, f - .108, f - .1, 1.15, 1.48, 'dark', .004); button((-.12, f - .108, 1.38), '-y', .022, 'green'); button((.0, f - .108, 1.38), '-y', .022, 'red'); [pipe([(s * .29, f - .1, .98), (s * .29, f - .16, .98), (s * .29, f - .16, 1.18), (s * .29, f - .1, 1.18)], .01, 'steel', .02, 8) for s in (-1, 1)]
        [bx(-.33, .33, f - .1045, f - .1, z - .002, z + .002, 'dark', 0) for z in (1.11,)]; decal((.12, f - .1085, 1.4), '-y', .1, .05, 'text:VACUUM'); nameplate((.0, f - .108, 1.26), '-y', .24, .1); prism(rrect(.07, .03, .004, .12, 1.34), f - .112, f - .108, 'black', 'y', ch=0); decal((.12, f - .1125, 1.34), '-y', .06, .022, 'dark:01873'); [bolt((x, f - .1, z), '-y', .008) for x in (-.31, .31) for z in (.9, 1.52)]; cy(f - .112, f - .1, .016, 'dark', -.26, 1.0, seg=18); loom([(-.3, f, 1.55), (-.3, f + .02, 1.585), (-.25, f + .06, 1.59)], 7, .005, tie=0)
    with part('Breaker poles', 'One vacuum bottle for each phase.', order=4, inst=[(p, 0, 0) for p in P3], ex=(0, -.6, 0)): lathe([(0, 0), (0, .068), (.01, .075)] + [q for k in range(6) for q in ((.05 + .07 * k, .075), (.056 + .07 * k, .082), (.066 + .07 * k, .082), (.072 + .07 * k, .075))] + [(.49, .075), (.5, .068), (.5, 0)], 'epoxy', (0, -.26, 1.0), 'z', 40, ch=0); [cy(-.26, -.06, .02, 'copper', 0, z, seg=16) or [box((.03 * math.cos(q), -.06, z + .03 * math.sin(q)), (.011, .06, .011), 'silver', .002) for q in [PI * k / 5 for k in range(10)]] or torus((0, -.05, z), 'y', .036, .0025, 'steel', 28, 6) or cy(-.1, -.09, .036, 'silver', 0, z, seg=24) for z in (1.05, 1.45)]
    with part('Padlock and tag', 'Keeps the shutters closed while people work.', (0, -1.6, -.1), 0): padlock(.34, f - .13, .93, 'red', 2.2); prism(rrect(.13, .2, .01, .2, .86), f - .135, f - .131, 'cyellow', 'y', ch=0); decal((.2, f - .135, .86), '-y', .11, .14, 'text:DO NOT/SWITCH ON')
    with part('Current transformers', 'Tell the relay how much current flows.', order=5, inst=[(p, 0, 0) for p in P3], ex=(0, 1.1, 0)): roundbox((0, .35, .98), (.07, .11, .14), .02, 'epoxy'); [bx(-.0705, .0705, .28 + .05 * k, .285 + .05 * k, .86, 1.1, 'epoxy', .001) for k in range(3)]; nameplate((0, .24, .93), '-y', .09, .05); bx(-.05, .05, .27, .33, .815, .845, 'black', .004); [bolt((-.03 + .02 * k, .3, .815), '-z', .004, 'brass') for k in range(4)]; [bolt((s * .012, .2, 1.05), 'z', .007) for s in (-1, 1)]; bx(-.025, .025, .18, .24, 1.03, 1.05, 'copper', .002)
    with part('Cables', 'Go to the machine.', order=6, inst=[(p, 0, 0) for p in P3], ex=(0, 0, -0.3)): cz(-.0, .62, .026, 'cred', 0, .55, seg=20); lathe([(.52, 0), (.52, .031), (.58, .033)] + [q for k in range(3) for q in ((.6 + .036 * k, .033), (.602 + .036 * k, .052), (.606 + .036 * k, .05), (.618 + .036 * k, .032))] + [(.74, .026), (.74, 0)], 'rubber', (0, .55, 0), 'z', 32, ch=0); cablelug((0, .55, .846), '-z', .036, 'copper', 'y'); torus((0, .55, .3), 'z', .027, .004, 'cblack', 20, 6); bx(-.02, .02, .46, .57, .84, .85, 'copper', .002); cz(.72, .85, .012, 'copper', 0, .55, seg=12)
    with part('Earth blades', 'Join all three phases to the hull, so the cable cannot become live.', (0, .45, -.6), 5):
        cx(-.42, .42, .018, 'steel', y=.3, z=.42); [bx(p - .02, p + .02, .29, .31, .42, .72, 'copper', .003) for p in P3]
        [prism([(.285, .4), (.315, .4), (.312, .44), (.288, .44)], p - .032, p + .032, 'dsteel', 'x', ch=.003) for p in P3]; [cx(s * .42 - .012, s * .42 + .012, .03, 'dsteel', y=.3, z=.42, seg=24) for s in (-1, 1)]
    with part('Earth bar', 'Bolted to the hull.', (0, 0, 0), 7):
        bx(-.48, .48, .28, .3, .16, .21, 'copper', .003); [bolt((-.4 + .2 * k, .28, .185), '-y', .01) for k in range(5)]; cable([(.42, .3, .42), (.45, .33, .32), (.42, .29, .2)], .012, 'copper')
        [bx(x - .02, x + .02, .3, .33, .165, .205, 'epoxy', .004) for x in (-.44, 0, .44)]; cablelug((.42, .28, .2), 'z', .025, 'copper', 'y')

@model('earth_switch', 'Earth switch', GROUP)
def earth_switch():
    P3 = (-.3, 0, .3)
    with part('Frame', 'Joined to the hull.', (0, 0, -.35), 7): bx(-.55, .55, -.25, .3, .0, .05, 'galv', .006); [prism(fillet([(-.2, .05), (.25, .05), (.25, .5), (.17, .62), (-.1, .62), (-.2, .4)], .03, 4), s * .52 - .012, s * .52 + .012, 'galv', 'x', [circ(.05, 24, .12, .42)], ch=.002) for s in (-1, 1)]; [bolt((s * .47, y, .05), 'z', .011) or bx(*sorted((s * .508, s * .44)), y - .025, y + .025, .05, .056, 'galv', .002) for s in (-1, 1) for y in (-.13, .19)]; [cx(*sorted((s * .5, s * .545)), .04, 'dsteel', y=.085, z=.2, seg=28) or [bolt((s * .545, .085 + .029 * math.cos(q), .2 + .029 * math.sin(q)), 'x' if s > 0 else '-x', .0045) for q in (.8, 2.4, 3.9, 5.5)] for s in (-1, 1)]; bolt((.35, -.25, .025), '-y', .012, 'brass')
    with part('Stand', 'Raises the switch to eye level here.', (0, 0, -.7), 8):
        [bx(x - .025, x + .025, y - .025, y + .025, -.7, 0, 'dark', .005) for x in (-.48, .48) for y in (-.2, .24)]; bx(-.5, .5, -.22, .26, -.55, -.53, 'dark', .004)
        [bx(x - .05, x + .05, y - .05, y + .05, -.7, -.692, 'dark', .002) or bolt((x + .035, y, -.692), 'z', .009) for x in (-.48, .48) for y in (-.2, .24)]; [prism([(-.02 * s + s * .02 + x, -.03), (x + s * .12, -.03), (x, -.15)], y - .004, y + .004, 'dark', 'y', ch=0) for x, s in ((-.455, 1), (.455, -1)) for y in (-.2, .24)]
    with part('Insulators', 'Keep the cable contacts away from the frame.', order=6, inst=[(p, .12, .05) for p in P3], ex=(0, .5, 0)):
        insulator((0, 0, 0), 'z', .06, .55, ribs=6)
        bx(-.05, .05, -.05, .05, -.002, .006, 'galv', .002); [bolt((x, y, .006), 'z', .008) for x, y in ((-.036, -.036), (.036, .036))]
    with part('Cable contacts', 'Each one is joined to a phase of the cable.', order=4, inst=[(p, 0, 0) for p in P3], ex=(0, .2, .5)):
        bx(-.04, .04, .06, .2, .6, .63, 'copper', .004); [bx(s * .022 - .005, s * .022 + .005, .05, .12, .63, .76, 'silver', .002) for s in (-1, 1)]; bx(-.03, .03, .2, .4, .61, .625, 'copper', .003)
        [bolt((x, .17, .63), 'z', .009) for x in (-.022, .022)]; [bolt((0, y, .625), 'z', .011) for y in (.34, .375)]; [prism([(.05, .744), (.12, .744), (.12, .756), (.05, .762)], s * .022 + s * .0 - .005, s * .022 + .005 + s * .003, 'silver', 'x', ch=0) for s in (-1, 1)]
    with part('Contact springs', 'Press the contacts onto the blade.', order=3, inst=[(p + s * .034, .085, .71) for p in P3 for s in (-1, 1)], ex=(0, -.1, .75)): pipe(helix((-.006, 0, 0), 'x', .012, .0035, 4, 14), .0016, 'steel', 0, 6); cx(-.009, -.007, .0145, 'steel', seg=18); bolt((.008, 0, 0), 'x', .008)
    with part('Blades', 'All three close together, fast enough to survive a mistake.', (0, -.65, .25), 2): [prism([(.062, .2), (.108, .2), (.106, .7), (.095, .74), (.075, .74), (.064, .7)], p - .012, p + .012, 'copper', 'x', ch=.002) or bx(p - .013, p + .013, .066, .104, .64, .735, 'silver', .002) or [bolt((p + .012, .085, z), 'x', .007) for z in (.26,)] for p in P3]
    with part('Shaft', 'Turns the three blades.', (0, -.65, -.05), 3):
        cx(-.62, .62, .022, 'steel', y=.085, z=.2); [cx(p - .035, p + .035, .042, 'dsteel', y=.085, z=.2, seg=24) for p in P3]
        [bolt((p, .042, .2), '-y', .009) for p in P3]; [cx(s * .6 - .01, s * .6 + .01, .032, 'dsteel', y=.085, z=.2, seg=24) for s in (-1, 1)]
    with part('Closing spring', 'Snaps the blades in. The speed does not depend on the person.', (.7, 0, 0), 3):
        pipe(helix((.6, .2, .1), 'z', .04, .022, 14, 14), .007, 'steel', 0, 6); cz(.06, .44, .008, 'steel', .6, .2, seg=10)
        [cz(z - .006, z + .006, .032, 'dsteel', .6, .2, seg=24) for z in (.094, .41)]; bolt((.6, .2, .44), 'z', .01); torus((.6, .2, .065), 'x', .014, .005, 'steel', 20, 8)
    with part('Lever arm', 'Joins the spring to the shaft.', (.7, -.4, 0), 2):
        prism([(.02, .17), (.15, .4), (.22, .42), (.12, .17)], .56, .575, 'steel', 'x', ch=.003)
        [cx(.555, .58, .012, 'machined', y=y, z=z, seg=16) or bolt((.58, y, z), 'x', .006) for y, z in ((.185, .405),)]
    with part('Hand lever', 'Can be put in only when the breaker is out.', (-.6, -.5, 0), 1):
        cx(-.72, -.62, .03, 'dsteel', y=.085, z=.2, seg=6); cyl((-.7, .085, .2), (-.7, -.4, .42), .014, 'red', seg=14); cyl((-.7, -.3, .375), (-.7, -.45, .443), .022, 'rubber', seg=16)
        [torus((-.7, -.31 - .014 * k, .379 + .0064 * k), (0, -.91, .41), .0222, .0022, 'black', 18, 5) for k in range(10)]; torus((-.69, .085, .2), 'x', .03, .006, 'dsteel', 24, 8)
    with part('Interlock bolt', 'Blocks the lever while the breaker is in.', (-.6, .4, 0), 2):
        cx(-.6, -.5, .014, 'brass', y=-.05, z=.3, seg=14); bx(-.6, -.57, -.09, -.01, .24, .36, 'yellow', .004)
        [bolt((-.6, y, z), '-x', .006) for y, z in ((-.075, .26), (-.025, .34))]; decal((-.6012, -.05, .325), '-x', .06, .03, 'text:LOCK'); pipe(helix((-.565, -.05, .3), 'x', .018, .006, 7, 12), .0022, 'steel', 0, 6)
    with part('Position sign', 'Shows the true position of the blades, not that of the lever.', (0, -.9, -.1), 1):
        bx(-.16, .16, -.25, -.235, .06, .2, 'dark', .004); decal((0, -.25, .13), '-y', .28, .11, 'wide:EARTHED')
        [bolt((x, -.25, z), '-y', .005) for x in (-.148, .148) for z in (.075, .185)]; [bx(x - .01, x + .01, -.235, -.225, .05, .19, 'galv', .002) for x in (-.13, .13)]
    with part('Earth strap', 'Thick copper to the hull. It must carry the full fault current.', (0, -.5, -.5), 5):
        [cable([(p, .085, .17), (p, -.0, .1), (p, -.1, .07)], .014, 'copper') for p in P3]; bx(-.5, .5, -.16, -.09, .052, .066, 'copper', .003)
        [cablelug((p, -.12, .068), 'y', .035, 'copper', 'z') for p in P3]; [bolt((x, -.125, .066), 'z', .009) for x in (-.46, .46)]; decal((.15, -.125, .0665), 'z', .06, .05, 'text:PE', 'y')

@model('portable_earths', 'Portable earths', GROUP)
def portable_earths():
    P3 = (-.35, 0, .35); C = [(p, 0, 0) for p in P3]
    with part('Stand', 'Stands in for the busbar room of a panel.', (0, .5, 0), 7):
        [bx(x - .025, x + .025, .1, .15, 0, 1.5, 'dark', .005) for x in (-.6, .6)]; bx(-.62, .62, .1, .15, 1.45, 1.5, 'dark', .005); [bx(x - .04, x + .04, -.25, .35, 0, .03, 'dark', .006) for x in (-.6, .6)]; bx(-.62, .62, .1, .13, .9, .95, 'dark', .005); bx(-.62, .62, .1, .15, 1.255, 1.305, 'dark', .005)
        stand_feet((-.6, .6), -.25, .35); [prism([(x, 1.45), (x + s * .1, 1.45), (x, 1.35)], .121, .129, 'dark', 'y', ch=0) for x, s in ((-.575, 1), (.575, -1))]
    with part('Insulators', 'Carry the bars.', order=6, inst=[(p, .1, 1.28) for p in P3], ex=(0, .25, 0)):
        insulator((0, 0, 0), '-y', .05, .16)
        bolt((0, .05, 0), 'y', .012)
    with part('Busbars', 'Switched off, locked and proved dead before anyone comes near.', order=5, inst=C, ex=(0, 0, .35)):
        bx(-.035, .035, -.075, -.063, .98, 1.7, 'copper', .003)
        ball((0, -.075, 1.42), .012, 'brass', 16)
    with part('Clamps', 'Screwed on tight. A loose clamp would fly off in a short circuit.', order=2, inst=C, ex=(0, -.55, .15)): prism(fillet([(-.12, 1.17), (-.08, 1.17), (-.08, 1.245), (-.056, 1.245), (-.056, 1.185), (-.04, 1.18), (-.04, 1.262), (-.055, 1.277), (-.105, 1.277), (-.12, 1.262)], .006, 3), -.04, .04, 'alu', 'x', ch=.004); cy(-.135, -.12, .02, 'alu', 0, 1.22, seg=24); [bx(-.041, .041, -.0795, -.0765, 1.19 + .012 * k, 1.196 + .012 * k, 'dsteel', 0) for k in range(5)]
    with part('Clamp screws', 'Turned with the insulating pole.', order=1, inst=C, ex=(0, -.85, .15)): cy(-.2, -.08, .009, 'steel', 0, 1.22, seg=16); [torus((0, -.122 - .007 * k, 1.22), 'y', .009, .0016, 'steel', 18, 5) for k in range(10)]; torus((0, -.215, 1.22), 'x', .018, .005, 'steel', 24, 8); cy(-.086, -.078, .015, 'machined', 0, 1.22, seg=18)
    with part('Earth cables', 'Flexible copper in clear plastic, so that a broken strand can be seen.', order=3, inst=[(0, 0, 0)], ex=(0, -.35, -.25)):
        [cable([(p, -.1, 1.17), (p, -.13, .95), (p * .5, -.2, .62), (p * .12, -.18, .42)], .016, 'corange') for p in P3]
        [lathe([(0, .0), (0, .019), (.05, .022), (.08, .017), (.08, 0)], 'rubber', (p, -.105, 1.18), (0, .02, -1), 20, ch=0) for p in P3]; [cyl((p * .12, -.18, .47), (p * .12, -.18, .41), .019, 'copper', seg=18) for p in P3]
    with part('Joining piece', 'Brings the three cables together.', (0, -.6, -.35), 3): prism(fillet([(-.075, .43), (.075, .43), (.06, .35), (0, .335), (-.06, .35)], .018, 5), -.21, -.15, 'alu', 'y', ch=.004); bolts((0, -.21, .4), '-y', .04, 3, .008)
    with part('Cable to the hull', 'Fitted first and taken off last.', (.3, -.35, -.35), 3):
        cable([(0, -.18, .35), (.05, -.2, .2), (.25, -.2, .1), (.42, -.1, .09)], .018, 'cgreen')
        cyl((0, -.18, .37), (0, -.18, .33), .021, 'copper', seg=18); cyl((.38, -.12, .092), (.42, -.1, .09), .021, 'copper', seg=18)
    with part('Earth clamp', 'On bare steel, never on paint.', (.5, -.3, -.3), 2): prism(fillet([(.385, .05), (.475, .05), (.475, .13), (.385, .13), (.385, .105), (.445, .105), (.445, .075), (.385, .075)], .005, 3), -.135, -.065, 'alu', 'y', ch=.003); cz(.09, .2, .0085, 'steel', .43, -.1, seg=16); [torus((.43, -.1, .136 + .006 * k), 'z', .0085, .0014, 'steel', 16, 5) for k in range(9)]; cx(.385, .475, .006, 'steel', y=-.1, z=.2, seg=12); [ball((x, -.1, .2), .009, 'steel', 14) for x in (.385, .475)]
    with part('Hull', 'Bare steel plate.', (.3, 0, -.6), 6):
        bx(.2, .62, -.3, .06, .03, .05, 'steel', .003)
        bead([(.2, -.3, .05), (.62, -.3, .05), (.62, .06, .05), (.2, .06, .05)], .004, 'dsteel', True)
    with part('Insulating pole', 'Keeps the hands at a distance while the clamps go on.', (-.4, -1.1, 0), 0):
        cyl((-.35, -.24, 1.22), (-.35, -.95, .75), .015, 'cyellow', seg=16); cyl((-.35, -.7, .915), (-.35, -.95, .75), .022, 'cred', seg=18)
        d_ = V((0, -.71, -.47)).normalized(); q_ = V((-.35, -.24, 1.22)); [torus(tuple(q_ + d_ * (.6 + .02 * k)), tuple(d_), .0222, .002, 'black', 18, 5) for k in range(12)]; lathe([(0, 0), (0, .02), (.05, .02), (.05, .0)], 'steel', tuple(q_), tuple(d_), 6, ch=.001); torus(tuple(q_ - d_ * .012), 'x', .016, .004, 'steel', 20, 8); cyl(tuple(q_ + d_ * .84), tuple(q_ + d_ * .856), .024, 'black', seg=20)
    with part('Hand guard', 'Hands stay behind this ring.', (-.4, -1.3, .1), 1): lathe([(0, .015), (0, .05), (.012, .05), (.012, .015)], 'black', (-.35, -.69, .92), (0, -.71, -.47), 28, ch=0)
    with part('Sign', 'Tells everyone that earths are in place.', (0, -.5, .5), 1): sign(0, 1.62, .5, .13, 'wide:EARTHS FITTED', -.1)

@model('insulation_tester', 'Insulation tester on a generator', GROUP)
def insulation_tester():
    with part('Trolley', 'Brings the tester to the machine.', (-.3, 0, -.4), 6):
        [cz(.08, .8, .014, 'steel', x, y, seg=12) for x in (-.8, -.25) for y in (-.2, .2)]; bx(-.83, -.22, -.23, .23, .8, .825, 'lgrey', .006); bx(-.82, -.23, -.22, .22, .3, .32, 'lgrey', .006)
        [prism(rrect(.61, .46, .02, -.525, 0), z - .001, z + .022, 'lgrey', 'z', [rrect(.595, .445, .014, -.525, 0)], ch=0) for z in (.826, .321)]; [cz(z - .012, z + .012, .019, 'dark', x, y, seg=16) for x in (-.8, -.25) for y in (-.2, .2) for z in (.29, .78)]; pipe([(-.815, -.19, .82), (-.824, -.19, .87), (-.824, .19, .87), (-.815, .19, .82)], .009, 'steel', .03, 12)
    with part('Wheels', 'With brakes, because the ship moves.', order=7, inst=[(x, y, 0) for x in (-.8, -.25) for y in (-.2, .2)], ex=(-.3, 0, -.65)):
        cy(-.014, .014, .04, 'rubber', 0, .04, seg=20)
        [bx(-.013, .013, s * .02 - .0015, s * .02 + .0015, .03, .085, 'galv', .001) for s in (-1, 1)]; cy(-.024, .024, .006, 'steel', 0, .04, seg=12); cy(-.0145, .0145, .022, 'lgrey', 0, .04, seg=20); bx(-.02, .02, -.022, .022, .082, .088, 'galv', .001); bx(.012, .045, -.012, .012, .066, .072, 'red', .002)
    with part('Tester case', 'Makes 5000 volts, but with almost no current behind it.', (-.35, 0, .0), 4): roundbox((-.525, 0, .9), (.225, .17, .074), .022, 'yellow'); prism(rrect(.452, .342, .024, -.525, 0), .955, .972, 'yellow', 'z', [rrect(.425, .315, .02, -.525, 0)], ch=.002); [bx(x - .02, x + .02, -.18, -.168, .92, .972, 'black', .003) or cx(x - .018, x + .018, .004, 'steel', y=-.178, z=.965, seg=10) for x in (-.67, -.38)]; [bx(-.75 - .001 + .06 * k, -.735 + .06 * k, -.1712, -.169, .84, .91, 'yellow', .001) for k in range(1, 8)]; bow((-.6, -.17, .885), (-.45, -.17, .885), '-y', .028, .008, 'black'); nameplate((-.3, 0, .9), 'x', .1, .05)
    with part('Lid', 'Protects the screen on the way.', (-.35, .5, .3), 2): roundbox((-.525, .186, 1.115), (.225, .016, .145), .014, 'yellow'); prism(rrect(.44, .28, .02, -.525, 1.115), .158, .172, 'yellow', 'y', [rrect(.42, .26, .014, -.525, 1.115)], ch=.001); prism(rrect(.3, .16, .006, -.525, 1.12), .1685, .1705, 'white', 'y', ch=0); decal((-.525, .1683, 1.12), '-y', .28, .14, 'form'); [cx(x - .03, x + .03, .006, 'black', y=.178, z=.973, seg=12) for x in (-.68, -.37)]
    with part('Front plate', 'Holds the screen and the buttons.', (-.35, -.1, .35), 3):
        bx(-.73, -.32, -.155, .155, .98, .988, 'dark', .003)
        [bolt((x, y, .988), 'z', .005) for x in (-.72, -.33) for y in (-.145, .145)]; prism(rrect(.26, .17, .008, -.58, .04), .9875, .992, 'black', 'z', [rrect(.242, .152, .004, -.58, .04)], ch=0); decal((-.39, .115, .9885), 'z', .1, .02, 'dark:V'); decal((-.39, -.035, .9885), 'z', .07, .016, 'dark:TEST'); [decal((-.68 + .08 * k, -.068, .9885), 'z', .05, .014, 'dark:' + t) for k, t in enumerate(('LINE', 'EARTH', 'GUARD'))]; [button((-.46, -.03 + .035 * k, .988), 'z', .008, 'lgrey') for k in range(4)]
    with part('Screen', 'Shows the resistance of the insulation. A healthy generator has many millions of ohms.', (-.35, -.1, .7), 1): decal((-.58, .04, .99), 'z', .24, .15, 'reading:850/megaohm', 'y')
    with part('Voltage knob', 'Set to suit the machine.', (-.35, -.1, .6), 1): cz(.988, .994, .036, 'plastic', -.39, .06, seg=36); cz(.994, 1.01, .028, 'plastic', -.39, .06, seg=36); [box((-.39 + .029 * math.cos(q), .06 + .029 * math.sin(q), 1.001), (.005, .005, .012), 'plastic', .001) for q in [PI * k / 9 for k in range(18)]]; bx(-.393, -.387, .06, .09, 1.01, 1.013, 'white', 0)
    with part('Test button', 'Held down for a whole minute, or ten for a second check.', (-.35, -.4, .5), 1): button((-.39, -.07, .988), 'z', .02, 'red')
    with part('Sockets', 'Red for the winding, black for the frame, green for the guard.', order=2, inst=[(-.68, -.1, 0), (-.6, -.1, 0), (-.52, -.1, 0)], ex=(-.35, -.35, .35)):
        cz(.988, 1.005, .014, 'black', seg=16)
        torus((0, 0, 1.004), 'z', .012, .003, 'cblack', 20, 8); cz(.99, 1.0055, .005, 'brass', seg=12)
    with part('Test lead, winding', 'Goes to one phase of the generator.', (0, -.6, .3), 2):
        cable([(-.68, -.1, 1.0), (-.68, -.12, 1.08), (-.3, -.32, 1.0), (.1, -.36, .85), (.42, -.3, 1.12)], .008, 'cred')
        cyl((-.68, -.1, .99), (-.68, -.103, 1.045), .0125, 'cred', seg=16); [torus((-.68, -.101, 1.008 + .008 * k), 'z', .0125, .0015, 'red', 16, 5) for k in range(4)]; cyl((.4, -.303, 1.1), (.42, -.3, 1.13), .012, 'cred', seg=14)
    with part('Test lead, frame', 'Goes to bare metal of the frame.', (0, -.75, .0), 2):
        cable([(-.6, -.1, 1.0), (-.6, -.14, 1.06), (-.25, -.36, .9), (.1, -.38, .6), (.3, -.3, .62)], .008, 'cblack')
        cyl((-.6, -.1, .99), (-.6, -.105, 1.04), .0125, 'cblack', seg=16); [torus((-.6, -.101, 1.008 + .008 * k), 'z', .0125, .0015, 'black', 16, 5) for k in range(4)]
    with part('Clips', 'Insulated crocodile clips.', order=1, inst=[(.42, -.27, 1.13), (.3, -.27, .62)], ex=(0, -.75, .2)): cyl((0, -.04, 0), (0, .02, 0), .015, 'plastic', r2=.01, seg=14); [prism([(.012, s * .003), (.03, s * .012), (.06, s * .009), (.064, s * .001), (.056, s * .003), (.03, s * .006), (.012, 0)], -.007, .007, 'steel', 'x', ch=0) for s in (-1, 1)]; cx(-.011, .011, .004, 'steel', y=.014, z=0, seg=12); [bx(-.007, .007, -.03, .0, s * .016 - .002, s * .016 + .002, 'plastic', .001) for s in (-1, 1)]
    with part('Generator frame', 'Only a part of it is drawn here.', (.5, .3, 0), 6): roundbox((.65, .04, .75), (.4, .26, .65), .03, 'green'); [bx(x - .07, x + .07, -.16, .24, .06, .12, 'dgreen', .006) for x in (.36, .94)]; bolt((.3, -.22, .62), '-y', .012, 'brass'); [bolt((x, -.22, z), '-y', .009) for x in (.28, 1.02) for z in (.14, 1.36)]; [bx(x, x + .02, -.235, -.22, .15, .7, 'green', .003) for x in [.32 + .1 * k for k in range(7)]]
    with part('Terminal box', 'Opened, after the generator has been stopped, isolated and earthed.', (.5, -.15, .15), 4):
        [bx(a, b, -.32, -.22, c, d, 'green', .005) for a, b, c, d in ((.32, .34, .85, 1.32), (.96, .98, .85, 1.32), (.32, .98, .85, .87), (.32, .98, 1.3, 1.32))]
        [bolt((x, -.32, z), '-y', .004, 'dark') for x in (.33, .97) for z in (.88, 1.08, 1.29)]; prism(rrect(.64, .45, .01, .65, 1.085), -.322, -.319, 'rubber', 'y', [rrect(.625, .435, .008, .65, 1.085)], ch=0); bx(.4, .9, -.226, -.22, .9, .925, 'copper', .002); [bolt((x, -.226, .912), '-y', .007) for x in (.45, .65, .85)]
    with part('Terminals', 'The ends of the three windings.', order=3, inst=[(.42 + .22 * k, 0, 0) for k in range(3)], ex=(.5, -.45, .2)):
        insulator((0, -.22, 1.08), '-y', .04, .07, ribs=2); cy(-.31, -.22, .012, 'brass', 0, 1.08, seg=14)
        lathe([(0, 0), (0, .022), (.01, .022), (.01, 0)], 'brass', (0, -.292, 1.08), '-y', 6, ch=0); cy(-.291, -.288, .024, 'copper', 0, 1.08, seg=20)
    with part('Box cover', 'Put aside, with its bolts.', (.5, -.6, -.2), 1):
        bx(.36, .96, -.32, -.305, .12, .56, 'green', .006); [bolt((x, -.32, z), '-y', .01) for x in (.4, .92) for z in (.16, .52)]
        prism(rrect(.56, .4, .02, .66, .34), -.3245, -.32, 'green', 'y', [rrect(.52, .36, .016, .66, .34)], ch=.001); decal((.66, -.3205, .36), '-y', .15, .15, 'hv')

@model('thermal_camera', 'Thermal camera', GROUP)
def thermal_camera():
    H = 1.32
    with part('Tripod legs', 'Keep the picture steady.', order=6, inst=[(0, 0, 0)], ex=(0, 0, -.35)): [cyl((.05 * math.cos(a), .05 * math.sin(a), .95), (.244 * math.cos(a), .244 * math.sin(a), .465), .016, 'dark', seg=16) or cyl((.23 * math.cos(a), .23 * math.sin(a), .5), (.246 * math.cos(a), .246 * math.sin(a), .458), .021, 'black', seg=16) or cyl((.2 * math.cos(a), .2 * math.sin(a), .58), (.42 * math.cos(a), .42 * math.sin(a), .02), .0115, 'alu', seg=14) or cyl((.08 * math.cos(a), .08 * math.sin(a), .875), (.16 * math.cos(a), .16 * math.sin(a), .675), .0195, 'foam', seg=16) or cyl((.02 * math.cos(a), .02 * math.sin(a), .6), (.2 * math.cos(a), .2 * math.sin(a), .575), .005, 'dark', seg=10) for a in (PI / 2, PI / 2 + 2.094, PI / 2 + 4.189)]
    with part('Leg feet', 'Rubber, so that they do not slip.', order=7, inst=[(.42 * math.cos(a), .42 * math.sin(a), 0) for a in (PI / 2, PI / 2 + 2.094, PI / 2 + 4.189)], ex=(0, 0, -.6)):
        cz(0, .035, .02, 'rubber', seg=16)
        cz(.035, .042, .014, 'dark', seg=16)
    with part('Column', 'Sets the height.', (0, 0, -.18), 5):
        cz(.8, 1.16, .016, 'alu', seg=16); cz(.93, .99, .055, 'dark', seg=24)
        [bx(.0145, .018, -.004, .004, .81 + .02 * k, .818 + .02 * k, 'dark', 0) for k in range(17)]; cyl((.05, 0, .96), (.085, 0, .96), .006, 'steel', seg=12); cyl((.085, 0, .96), (.1, 0, .96), .014, 'black', seg=18); [cyl((.052 * math.cos(a), .052 * math.sin(a), .96), (.066 * math.cos(a), .066 * math.sin(a), .955), .016, 'dark', seg=12) for a in (PI / 2, PI / 2 + 2.094, PI / 2 + 4.189)]
    with part('Tilting head', 'Turns the camera to the panel.', (0, 0, -.08), 4):
        cz(1.16, 1.2, .04, 'dark', seg=24); cx(-.05, .05, .025, 'dark', z=1.22, seg=20); cyl((.0, .03, 1.2), (.0, .28, 1.12), .008, 'dark', seg=12); bx(-.05, .05, -.05, .05, 1.245, 1.258, 'dark', .003)
        cyl((0, .2, 1.152), (0, .285, 1.118), .0125, 'rubber', seg=16); cx(.05, .075, .006, 'steel', z=1.22, seg=12); cx(.062, .078, .013, 'black', z=1.22, seg=18); torus((0, 0, 1.178), 'z', .04, .0018, 'steel', 32, 6); [bx(-.046, .046, s * .046 - .003, s * .046 + .003, 1.258, 1.261, 'rubber', 0) for s in (-1, 1)]
    with part('Housing', 'Takes rough handling.', (0, 0, 0), 3): roundbox((0, -.03, H + .0075), (.075, .13, .0675), .024, 'yellow'); [bx(s * .0755 - .002, s * .0755 + .002, -.12, .07, H - .035 + .012 * k, H - .03 + .012 * k, 'dark', 0) for s in (-1, 1) for k in range(4)]; prism(rrect(.152, .137, .025, 0, H + .0075), -.034, -.03, 'dark', 'y', ch=0); [bolt((s * .076, y, H + .05), 'x' if s > 0 else '-x', .003, 'dark') for s in (-1, 1) for y in (-.13, .075)]; [button((-.03 + .03 * k, -.0, H + .09), 'z', .008, 'lgrey') for k in range(3)]; bx(-.06, .06, -.06, .06, H + .075, H + .09, 'dark', .006)
    with part('Lens ring', 'Focus by hand.', (0, -.35, 0), 2):
        cy(-.225, -.16, .056, 'dark', 0, H, ri=.042, seg=40); torus((0, -.226, H), 'y', .0535, .0022, 'alu', 40, 6); [cy(-.215, -.17, .0035, 'black', .058 * math.cos(a), H + .058 * math.sin(a), seg=6) for a in [2 * PI * k / 24 for k in range(24)]]
        torus((0, -.221, H), 'y', .041, .0018, 'dsteel', 36, 6)
    with part('Lens', 'Made of germanium. Glass would block the heat rays.', (0, -.65, 0), 1): lathe([(0, 0), (.006, .024), (.018, .04), (.03, .04), (.03, 0)], 'castdark', (0, -.22, H), 'y', 36, ch=0)
    with part('Lens cap', 'Protects the soft lens.', (.0, -.95, -.05), 0):
        cyl((.075, -.2, H - .13), (.075, -.21, H - .13), .055, 'plastic', seg=32); cable([(.075, -.2, H - .08), (.07, -.19, H - .05), (.05, -.18, H - .045)], .003, 'black')
        torus((.075, -.21, H - .13), 'y', .049, .0025, 'plastic', 36, 6); torus((.075, -.2035, H - .13), 'y', .0555, .0012, 'black', 36, 5)
    with part('Normal camera', 'Takes an ordinary picture as well, to find the spot again.', (-.2, -.45, .2), 1):
        cy(-.168, -.155, .012, 'black', -.05, H + .05, seg=18)
        cy(-.1705, -.168, .007, 'glass', -.05, H + .05, seg=16); torus((-.05, -.168, H + .05), 'y', .0105, .0015, 'steel', 20, 5); lamp((.05, -.16, H + .05), '-y', .006, 'lens_w')
    with part('Heat sensor', 'Thousands of tiny resistors, each one warmed by its own point of the picture.', (0, .0, .45), 2):
        bx(-.03, .03, -.13, -.12, H - .025, H + .025, 'dark', .002); bx(-.045, .045, -.12, -.114, H - .04, H + .04, 'pcb', 0)
        prism(rrect(.05, .04, .002, 0, H), -.132, -.13, 'cblue', 'y', ch=0); prism(rrect(.056, .046, .002, 0, H), -.1315, -.13, 'brass', 'y', [rrect(.05, .04, .002, 0, H)], ch=0); [bolt((x, -.12, z), '-y', .003) for x in (-.039, .039) for z in (H - .034, H + .034)]; [bx(-.028 + .008 * k, -.025 + .008 * k, -.1215, -.1195, H - .032, H - .027, 'brass', 0) for k in range(8)]
    with part('Electronics', 'Turn each temperature into a colour.', (0, .2, .45), 2):
        bx(-.055, .055, -.06, -.054, H - .045, H + .055, 'pcb', 0); [bx(x - .012, x + .012, -.066, -.06, z - .012, z + .012, 'black', 0) for x, z in ((-.03, H), (.02, H + .02), (.02, H - .025))]
        [bx(x - .012 + .004 * k, x - .0105 + .004 * k, -.062, -.0598, z + s * .014 - .002, z + s * .014 + .002, 'silver', 0) for x, z in ((-.03, H), (.02, H + .02), (.02, H - .025)) for k in range(7) for s in (-1, 1)]; [cy(-.07, -.06, .004, 'alu', -.045 + .012 * k, H + .045, seg=10) for k in range(4)]; bx(-.04, .04, -.064, -.06, H - .044, H - .038, 'gplastic', 0)
    with part('Screen frame', 'Folds out.', (0, .4, 0), 2):
        bx(-.1, .1, .115, .135, H - .075, H + .085, 'dark', .008)
        cz(H - .06, H + .07, .006, 'black', -.098, .11, seg=12); prism(rrect(.2, .16, .012, 0, H + .005), .1345, .1365, 'rubber', 'y', [rrect(.187, .142, .006, 0, H + .005)], ch=0)
    with part('Screen', 'White and yellow are hot, blue is cold. One joint glows: its bolt is loose.', (0, .7, 0), 1): decal((0, .136, H + .005), 'y', .185, .14, 'thermal')
    with part('Handle', 'For use without the tripod.', (.35, 0, -.05), 2): roundbox((.1025, .005, H - .055), (.0175, .055, .095), .013, 'dark'); [bx(.119, .1215, -.035, .045, H - .12 + .016 * k, H - .112 + .016 * k, 'rubber', .001) for k in range(8)]; bx(.07, .1, -.04, .04, H - .02, H + .02, 'dark', .008)
    with part('Trigger', 'Saves the picture for the report.', (.5, -.2, -.05), 1): bx(.09, .115, -.066, -.05, H - .03, H + .005, 'red', .005)
    with part('Battery', 'Lasts about four hours.', (.35, 0, -.35), 1):
        bx(.083, .122, -.045, .055, H - .2, H - .152, 'castgrey', .006)
        bx(.121, .1235, -.02, .03, H - .19, H - .165, 'castdark', .001); [bx(.09 + .008 * k, .094 + .008 * k, .02, .04, H - .153, H - .151, 'brass', 0) for k in range(4)]; decal((.1236, .005, H - .178), 'x', .04, .014, 'dark:Li-ion')

@model('stator_cutaway', 'Generator with an earth fault', GROUP)
def stator_cutaway():
    x0, x1, z = -.55, .55, 1.02
    core, wind = stator(x0, x1, .72, .46, 42, head=.2, slide=True)
    with at(z=z):
        with part('Frame', 'Joined to the hull, so it stays at zero volts during a fault.', (0, .9, -.24), 7):
            lathe([(0, .74), (0, .8), (1.7, .8), (1.7, .74)], 'green', (-.85, 0, 0), 'x', 60, 165, 345, ch=.004); [lathe([(a, .8), (a, .86), (a + .05, .86), (a + .05, .8)], 'green', (0, 0, 0), 'x', 60, 165, 345, ch=0) for a in (-.85, -.3, .25, .8)]
            [torus((a, 0, 0), 'x', .803, .006, 'green', 60, 5, 165, 345) for a in (-.794, -.306, -.244, .244, .306, .794)]; [bolt((-.85, -.77 * math.sin(q), .77 * math.cos(q)), '-x', .014) for q in [math.radians(175 + 20 * k) for k in range(9)]]; [bolt((.85, -.77 * math.sin(q), .77 * math.cos(q)), 'x', .014) for q in [math.radians(175 + 20 * k) for k in range(9)]]
        with part('Stator core', 'Thin steel sheets, also joined to the hull.', (0, 0, 0), 6): core()
        with part('Windings', 'Copper bars at 6.6 kV, wrapped in mica tape.', (-1.95, 0, 0), 5): wind((-1,))
        with part('Winding ends', 'Join the bars into coils. For a repair they are cut off on one side, and then the old bars can be pulled out.', (.28, 0, 0), 4): wind((1,), False)
        with part('Rotor', 'The turning magnet.', (1.7, 0, 0), 3): cage_rotor(x0 + .02, x1 - .02, .43, .12)
        with part('Shaft', 'Driven by the engine.', (2.55, 0, 0), 3):
            cx(-1.0, 1.15, .1, 'machined'); cx(1.1, 1.15, .22, 'machined', seg=40)
            cx(-.62, -.56, .113, 'machined', seg=40); [cx(1.09, 1.152, .03, 'dsteel', y=.165 * math.cos(q), z=.165 * math.sin(q), seg=16) for q in [PI * k / 4 for k in range(8)]]; torus((1.1, 0, 0), 'x', .108, .012, 'machined', 36, 8); bx(-.99, -.8, -.018, .018, .092, .108, 'dsteel', .002)
        a = math.radians(222); fy, fz = .66 * math.cos(a), .66 * math.sin(a)
        with part('Fault', 'The insulation has failed here. The copper touches the core.', (-.6, -1.2, -.2), 1): ball((-.68, fy * .9, fz * .9), .055, 'lens_a', 18); ball((-.6, fy, fz), .035, 'lens_r', 14)
        with part('Burnt insulation', 'Age, dirt and moisture wear it down over the years.', (-.6, -.9, -.2), 2): torus((-.7, fy * .9, fz * .9), (0, -fz, fy), .05, .02, 'castdark', 22, 8, 0, 250)
        with part('Fault current', 'Flows through the core and the frame to the earth connection.', (-.6, -.7, -.6), 1):
            pipe([(-.6, fy, fz), (-.62, fy * 1.15, fz * 1.2), (-.7, -.62, -.86), (-1.05, -.62, -.9)], .018, 'lens_r', .06)
            lathe([(0, 0), (0, .045), (.09, 0)], 'lens_r', (-.98, -.62, -.892), (-1, 0, -.12), 20, ch=0)
    with part('Feet', 'Bolted to the deck.', (0, 0, -.5), 8):
        [bx(x - .08, x + .08, -.62, .62, 0, .1, 'dgreen', .01) or [bx(x - .06, x + .06, s * .45 - .06, s * .45 + .06, .1, .5, 'dgreen', .008) for s in (-1, 1)] for x in (-.7, .7)]
        [bolt((x + s * .055, y, .1), 'z', .013) for x in (-.7, .7) for s in (-1, 1) for y in (-.58, .58)]
    with part('Earthing resistor', 'Between the middle of the windings and the hull. It keeps the fault current to a few amperes.', (-.7, -.5, 0), 3): bx(-1.75, -1.25, -.745, -.35, .05, .6, 'galv', .004); [bx(x - .02, x + .02, -.75, -.35, .0, .05, 'dark', .003) for x in (-1.7, -1.3)]; bx(-1.76, -1.24, -.755, -.34, .6, .612, 'galv', .003); [insulator((-1.5, -.55, .612), 'z', .035, .05, ribs=2)]; decal((-1.38, -.7455, .53), '-y', .1, .1, 'hv'); [bx(-1.7505, -1.748, -.7, -.4, .16 + .05 * k, .175 + .05 * k, 'black', 0) for k in range(8)]; [bolt((x, -.745, z), '-y', .007) for x in (-1.73, -1.27) for z in (.08, .57)]; [pipe([(-1.68 + .09 * k, -.76, .15), (-1.68 + .09 * k, -.78, .15), (-1.68 + .09 * k, -.78, .5), (-1.68 + .09 * k, -.76, .5)], .012, 'castdark', .01, 8) for k in range(5)]
    with part('Neutral cable', 'Comes from the point where the three windings meet.', (-.7, -.75, .3), 3): cable([(-1.5, -.55, .66), (-1.5, -.55, 1.0), (-1.2, -.35, 1.35), (-.82, -.2, 1.5)], .022, 'cblue')
    with part('Current sensor', 'A ring around the neutral cable. In a healthy generator it feels nothing.', (-.9, -.4, 0), 2):
        torus((-1.5, -.55, .85), 'z', .07, .026, 'epoxy', 36, 12)
        bx(-1.53, -1.47, -.645, -.61, .825, .875, 'epoxy', .006); [bolt((x, -.645, .85), '-y', .005, 'brass') for x in (-1.515, -1.485)]; torus((-1.5, -.55, .85), 'z', .07, .0262, 'dark', 36, 12, 160, 200)
    with part('Protection relay', 'Sees the current in the ring, opens the breaker and removes the field.', (-1.0, -.7, .7), 1):
        bx(-1.82, -1.62, -.62, -.42, .9, 1.2, 'dark', .01); decal((-1.72, -.622, 1.08), '-y', .16, .12, 'text:TRIP'); lamp((-1.72, -.62, .95), '-y', .013, 'lens_r'); cable([(-1.57, -.5, .86), (-1.72, -.5, .84), (-1.72, -.5, .9)], .006)
        prism(rrect(.18, .14, .006, -1.72, 1.08), -.625, -.62, 'plastic', 'y', [rrect(.162, .122, .004, -1.72, 1.08)], ch=0); [button((-1.785 + .028 * k, -.62, .975), '-y', .008, 'lgrey') for k in range(2)]; [bolt((x, -.62, z), '-y', .004) for x in (-1.81, -1.63) for z in (.91, 1.19)]; [bx(-1.8, -1.64, -.6 + .03 * k, -.59 + .03 * k, 1.199, 1.203, 'black', 0) for k in range(5)]
    with part('Earth strap', 'Closes the circuit through the hull.', (-.7, -.4, -.4), 4):
        cable([(-1.5, -.55, .05), (-1.5, -.6, .02), (-1.1, -.62, .03), (-.72, -.62, .05)], .02, 'cgreen')
        bolt((-.72, -.625, .06), '-y', .012)

@model('sync_panel', 'Synchronizing panel', GROUP)
def sync_panel():
    w, d, h = 1.5, .7, 2.2; x0, x1, y0, y1 = -w / 2, w / 2, -d / 2, d / 2; f = y0 - .022
    shell(x0, x1, y0, y1, h, [x0, x1], back=.9, up=.7, rail=.29)
    with part('Upper door', 'Carries the instruments for joining a generator to the others.', (0, -.7, .2), 2): door(x0, x1, 1.22, h - .02, y0)
    with part('Lower door', 'Behind it are the relays.', (0, -.7, -.2), 2): door(x0, x1, .12, .64, y0, vent=(.2, .6))
    with part('Screen frame', 'Shows how the load is shared.', (0, -.9, 0), 2):
        bx(x0 + .01, x1 - .01, f, y0, .66, 1.2, 'lgrey', .005); bx(-.6, .6, f - .02, f, .69, 1.17, 'dark', .006)
        prism(rrect(1.2, .48, .01, 0, .93), f - .024, f - .02, 'plastic', 'y', [rrect(1.145, .435, .006, 0, .93)], ch=.001); [bolt((x, f, z), '-y', .006) for x in (-.68, .68) for z in (.7, 1.16)]
    with part('Load screen', 'One bar for each generator.', (0, -1.3, 0), 1): decal((0, f - .02, .93), '-y', 1.14, .43, 'dark:LOAD')
    with part('Synchroscope', 'Compares the new generator with the switchboard. Turning clockwise means that the generator is too fast.', (0, -1.1, .3), 1):
        cy(f - .03, f, .17, 'dark', 0, 1.85, seg=48); disc((0, f - .031, 1.85), '-y', .155, 'synchro')
        torus((0, f - .031, 1.85), 'y', .163, .007, 'black', 60, 8)
    with part('Synchroscope pointer', 'The breaker is closed as the pointer reaches the top, slowly and clockwise.', (0, -1.6, .3), 0): prism([(-.012, 1.8), (.012, 1.8), (.004, 1.985), (-.004, 1.985)], f - .04, f - .036, 'red', 'y', ch=0); cy(f - .045, f - .034, .014, 'black', 0, 1.85, seg=18)
    for s, n in ((-1, 'Switchboard'), (1, 'Generator')):
        with part(f'{n} meters', 'Voltage above and frequency below. Both pairs must match.', (s * .5, -1.0, .25), 1):
            [bx(s * .4 - .075, s * .4 + .075, f - .018, f, zz - .075, zz + .075, 'plastic', .004) or decal((s * .4, f - .018, zz), '-y', .135, .135, 'meter') for zz in (1.96, 1.78)]
            [prism(rrect(.15, .15, .008, s * .4, zz), f - .0205, f - .017, 'black', 'y', [rrect(.136, .136, .005, s * .4, zz)], ch=0) for zz in (1.96, 1.78)]; sign(s * .4, 1.66, .2, .05, 'wide:' + n.upper(), f - .004)
    with part('Lamps', 'They grow bright and dark in turn. When all three are dark, the voltages meet.', order=1, inst=[(-.12, 0, 0), (0, 0, 0), (.12, 0, 0)], ex=(0, -1.0, .1)): lamp((0, f, 1.58), '-y', .028, 'lens_w')
    with part('Generator switch', 'Chooses the generator to be joined.', (-.3, -1.0, 0), 1):
        cy(f - .012, f, .04, 'dark', -.36, 1.42, seg=28); bx(-.37, -.35, f - .045, f - .012, 1.385, 1.455, 'plastic', .005); sign(-.36, 1.33, .2, .05, 'wide:GENERATOR', f - .004)
        [bx(-.36 + .034 * math.sin(q) - .0015, -.36 + .034 * math.sin(q) + .0015, f - .0135, f - .012, 1.42 + .034 * math.cos(q) - .004, 1.42 + .034 * math.cos(q) + .004, 'white', 0) for q in (-.9, 0, .9)]; torus((-.36, f - .002, 1.42), 'y', .041, .003, 'steel', 32, 6)
    with part('Speed switch', 'Gives the engine a little more or less fuel.', (0, -1.0, 0), 1):
        cy(f - .012, f, .04, 'dark', 0, 1.42, seg=28); bx(-.01, .01, f - .045, f - .012, 1.385, 1.455, 'plastic', .005); sign(0, 1.33, .2, .05, 'wide:SPEED', f - .004)
        torus((0, f - .002, 1.42), 'y', .041, .003, 'steel', 32, 6); [decal((x, f - .0025, 1.487), '-y', .024, .02, 'text:' + t) for x, t in ((-.035, '-'), (.035, '+'))]
    with part('Breaker buttons', 'Close and open the breaker of the generator.', (.3, -1.0, 0), 1): button((.3, f, 1.42), '-y', .022, 'green'); button((.42, f, 1.42), '-y', .022, 'red'); sign(.36, 1.33, .2, .05, 'wide:BREAKER', f - .004)
    with part('Automatic synchronizer', 'Does all this by itself, and checks each condition.', (0, -.3, .3), 4):
        bx(-.25, .05, -.12, .1, 1.5, 1.8, 'dark', .01); bx(.15, .4, -.12, .1, 1.5, 1.75, 'gplastic', .01)
        decal((-.1, -.1205, 1.72), '-y', .22, .09, 'reading:0.02/Hz'); [button((-.18 + .04 * k, -.12, 1.62), '-y', .01, 'lgrey') for k in range(5)]; [lamp((-.18 + .04 * k, -.12, 1.57), '-y', .006, 'lens_g') for k in range(3)]; [bolt((-.23 + .02 * k, -.0, 1.5), '-z', .005, 'brass') for k in range(13)]; [bx(.17 + .024 * k, .19 + .024 * k, -.124, -.12, 1.52, 1.545, 'gplastic', .001) for k in range(9)]; nameplate((.275, -.12, 1.66), '-y', .12, .06)
    with part('Wiring', 'Brings the small copies of each voltage.', (0, .0, -.1), 5):
        [cable([(-.5 + .03 * k, .1, .15), (-.5 + .03 * k, .1, 1.35), (-.1 + .03 * k, .05, 1.5)], .007, c) for k, c in enumerate(('cred', 'cyellow', 'cblue', 'cblack'))]
        [bx(-.52, -.38, .085, .112, z, z + .008, 'black', .002) for z in (.4, .75, 1.1)]

@model('bridge_panel', 'Bridge alarm panel', 'Control and starters')
def bridge_panel():
    w = 1.5; x0, x1 = -w / 2, w / 2
    with part('Cabinet', 'Stands beside the navigation console.', (0, 0, 0), 7):
        bx(x0, x1, -.2, .35, .1, .82, 'lgrey', .012); bx(x0 + .03, x1 - .03, -.16, .33, 0, .1, 'dark', .005)
        [bx(x - .002, x + .002, -.2015, -.199, .12, .81, 'dark', 0) for x in (0,)]; [bolt((x, .35, z), 'y', .007) for x in (-.7, 0, .7) for z in (.15, .77)]; prism(rrect(1.36, .6, .01, 0, .46), .349, .354, 'lgrey', 'y', ch=.001); [bolt((s * .74, .08, z), 'x' if s > 0 else '-x', .006) for s in (-1, 1) for z in (.16, .76)]
    with part('Doors', 'Give access to the network connection.', order=3, inst=[(-.375, 0, 0), (.375, 0, 0)], ex=(0, -.7, 0)): door(-.365, .365, .13, .8, -.2, vent=(.65, .9))
    with part('Desk', 'Slopes towards the officer.', (0, -.35, .12), 5):
        prism([(-.42, .8), (-.42, .84), (.35, .96), (.35, .82)], x0 - .02, x1 + .02, 'grey', 'x', ch=.006)
        bx(x0 - .02, x1 + .02, -.428, -.418, .796, .842, 'rubber', .004); [cyl((x, y, .84 + (y + .42) * .12 / .77), (x, y - .0008, .842 + (y + .42) * .12 / .77), .006, 'steel', seg=12) for x in (x0 + .03, x1 - .03) for y in (-.38, .1)]
    with part('Screen back', 'Holds both screens and shades them from the sun.', (0, .3, .3), 6):
        bx(x0, x1, .16, .3, .92, 1.62, 'dark', .015); prism([(.02, 1.6), (.3, 1.6), (.3, 1.64), (-.0, 1.64)], x0, x1, 'dark', 'x', ch=.004)
        [prism(o, .299, .3012, 'black', 'y', ch=0) for x in (-.4, .4) for o in slots(x - .2, x + .2, 1.44, 1.56, 2, .025, .008)]; [bolt((x, .3, z), 'y', .006) for x in (-.7, 0, .7) for z in (.97, 1.58)]
    with part('Screen frames', 'One for the machinery, one for the alarms.', order=2, inst=[(-.37, 0, 0), (.37, 0, 0)], ex=(0, -.45, .25)):
        prism(rrect(.7, .5, .015, 0, 1.3), .135, .16, 'plastic', 'y', [rrect(.64, .4, .008, 0, 1.31)], ch=.003)
        [bolt((x, .135, z), '-y', .004, 'dark') for x in (-.335, .335) for z in (1.065, 1.535)]; [button((.12 + .035 * k, .135, 1.08), '-y', .008, 'lgrey') for k in range(4)]; lamp((.28, .135, 1.08), '-y', .005, 'lens_g')
    with part('Machinery screen', 'Shows each group as healthy or in alarm.', (0, -.8, .25), 1): decal((-.37, .142, 1.31), '-y', .64, .4, 'hmi')
    with part('Alarm screen', 'The same list as in the control room.', (0, -.8, .25), 1): decal((.37, .142, 1.31), '-y', .64, .4, 'dark:ALARMS')
    top = lambda y: .84 + (y + .42) * .12 / .77
    with part('Silence buttons', 'Stop the sound on the bridge. The alarm itself stays until the engine room acknowledges it.', order=1, inst=[(-.12, 0, 0), (0, 0, 0), (.12, 0, 0)], ex=(0, -.5, .45)): button((0, -.24, top(-.24)), (0, -.15, 1), .026, 'yellow'); lathe([(0, .03), (0, .038), (.006, .038), (.006, .03)], 'steel', (0, -.24, top(-.24)), (0, -.155, 1), 32, ch=0)
    with part('Call buttons', 'Call the engineer on duty to the engine room or to the bridge.', order=1, inst=[(.35, 0, 0), (.45, 0, 0), (.55, 0, 0)], ex=(0, -.5, .45)): button((0, -.24, top(-.24)), (0, -.15, 1), .02, 'blue'); lathe([(0, .024), (0, .031), (.005, .031), (.005, .024)], 'steel', (0, -.24, top(-.24)), (0, -.155, 1), 32, ch=0)
    with part('Buzzer', 'Sounds until someone answers.', (-.2, -.5, .5), 2): cyl((-.6, -.2, top(-.2)), (-.6, -.204, top(-.2) + .025), .05, 'dark', seg=30); [cyl((-.6 + .024 * math.cos(a), -.204 + .024 * math.sin(a), top(-.2) + .025), (-.6 + .024 * math.cos(a), -.205 + .024 * math.sin(a), top(-.2) + .027), .006, 'black', seg=8) for a in [PI * k / 3 for k in range(6)]]
    with part('Dimmer', 'Turns the screens down at night, so that eyes stay used to the dark.', (-.1, -.5, .5), 2):
        cyl((-.4, -.2, top(-.2)), (-.4, -.206, top(-.2) + .035), .028, 'plastic', seg=24)
        lathe([(0, 0), (0, .036), (.003, .036), (.003, 0)], 'white', (-.4, -.2, top(-.2)), (0, -.155, 1), 36, ch=0); [cyl((-.4 + .029 * math.cos(q), -.2 + .029 * math.sin(q), top(-.2) + .004 + .0045 * math.sin(q)), (-.4 + .029 * math.cos(q), -.205 + .029 * math.sin(q), top(-.2) + .034 + .0045 * math.sin(q)), .0022, 'plastic', seg=6) for q in [PI * k / 9 for k in range(18)]]; cyl((-.4, -.186, top(-.2) + .037), (-.4, -.2055, top(-.2) + .0355), .0018, 'white', seg=6)
    with part('Telephone', 'Joined straight to the control room.', (.3, .1, .55), 2):
        bx(.52, .7, -.06, .12, .885, .925, 'plastic', .01); cyl((.555, -.03, .945), (.555, .1, .965), .017, 'plastic', seg=16); [ball((.555, y, z), .026, 'plastic', 14) for y, z in ((-.03, .945), (.1, .965))]
        [bx(.62 + .022 * i, .636 + .022 * i, -.035 + .026 * j, -.017 + .026 * j, .924, .929, 'lgrey', .001) for i in range(3) for j in range(4)]; decal((.642, .09, .9255), 'z', .07, .03, 'reading:201/line'); pipe(helix((.535, -.06, .905), '-y', .009, .02, 5, 12), .0022, 'black', 0, 6)
    with part('Handrail', 'To hold on to in heavy weather.', (0, -.7, 0), 1):
        pipe([(x0 + .04, -.42, .78), (x0 + .04, -.5, .78), (x1 - .04, -.5, .78), (x1 - .04, -.42, .78)], .016, 'stainless', .04, 12)
        [cy(-.424, -.416, .032, 'stainless', x, .78, seg=28) for x in (x0 + .04, x1 - .04)]
    with part('Network cables', 'Two of them, along different ways.', (0, .4, -.45), 4):
        [cable([(s * .2, .2, .7), (s * .2, .36, .55), (s * .2, .4, .2), (s * .2, .42, .02)], .012, 'cblue') for s in (-1, 1)]
        [cyl((s * .2, .2, .7), (s * .2, .19, .715), .015, 'black', seg=14) for s in (-1, 1)]
