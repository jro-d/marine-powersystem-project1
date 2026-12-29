"""Switchboards, converter, transformer, distribution boards, batteries and the shore connection. Fronts face -y."""
from common import *

def shell(x0, x1, y0, y1, h, posts, mat='lgrey', back=.9, roof='lgrey', order=2, plinth=.1, up=.55, rail=.46, rex=(0, -.9, 0), ties=True):
    with part('Framework', 'Bolted steel frame. Its partitions keep a fault in one compartment from spreading to the next.', (0, 0, 0), 9): cabinet_frame(x0, x1, y0, y1, 0, h, posts, plinth=plinth, ties=ties)
    for s, x in ((-1, x0), (1, x1)):
        with part('Side panel, ' + ('left' if s < 0 else 'right'), 'Closes the end of the board.', (s * .55, 0, 0), order, case=True):
            with at(x=x + s * .022, rz=s * 90): panel(-(y1 - y0) / 2 - 0, (y1 - y0) / 2, plinth, h, 0, mat, .002, .02); [bolt((q * ((y1 - y0) / 2 - .05), 0, z), '-y', .006) for q in (-1, 1) for z in (plinth + .08, (plinth + h) / 2, h - .08)]
    with part('Rear covers', 'Bolted covers over the cable side.', (0, back, 0), order, case=True):
        for a, b in zip(posts, posts[1:]):
            for c, d in ((plinth + .01, h * .5 - .004), (h * .5, h - .01)): panel(a + .004, b - .004, c, d, y1 + .018, mat, .002, .017, 1, slots(a + .16, b - .16, d - .2, d - .06, 2, .026, .008) if c > plinth + .1 else ()); [bolt((x, y1 + .018, z), 'y', .006) for x in (a + .035, b - .035) for z in (c + .04, (c + d) / 2, d - .04)]; bow(((a + b) / 2 - .06, y1 + .018, (c + d) / 2), ((a + b) / 2 + .06, y1 + .018, (c + d) / 2), 'y', .008, .003, 'steel') if h > 1.2 else None
            decal(((a + b) / 2, y1 + .0185, h * .78), 'y', .1, .1, 'hv')
    with part('Roof plates', 'Closes the top. The cables enter through glands here.', (0, 0, up), order, case=True):
        for a, b in zip(posts, posts[1:]): bx(a + .004, b - .004, y0, y1, h + .0135, h + .016, roof, .0008); [bx(a + .004, b - .004, min(y, y + s * .002), max(y, y + s * .002), h, h + .015, roof, .0005) for y, s in ((y0, 1), (y1, -1))]; [bolt((x, y, h + .016), 'z', .006) for x in (a + .05, b - .05) for y in (y0 + .06, (y0 + y1) / 2, y1 - .06)]
    with part('Handrail', 'Required on ships, so people can hold on when the ship rolls.', rex, 0):
        z = h * rail; pipe([(x0 + .05, y0 - .02, z), (x0 + .05, y0 - .1, z), (x1 - .05, y0 - .1, z), (x1 - .05, y0 - .02, z)], .016, 'stainless', .05, 16); [cy(y0 - .1, y0 - .02, .01, 'stainless', x, z, seg=12) for x in posts[1:-1]]; [cy(y0 - .026, y0 - .02, .026, 'stainless', x, z, seg=20, ch=.0015) for x in [x0 + .05, *posts[1:-1], x1 - .05]]

def mccb_small(x, y, z):
    """Small rail-mounted breaker, 18 mm a pole."""
    prism([(y, z - .042), (y, z + .042), (y - .044, z + .042), (y - .044, z + .023), (y - .06, z + .023), (y - .06, z - .023), (y - .044, z - .023), (y - .044, z - .042)], x, x + .0345, 'wplastic', 'x', ch=.0008); bx(x + .007, x + .0275, y - .074, y - .058, z - .001, z + .009, 'blue', .002); [cy(y - .0445, y - .043, .0045, 'steel', x + q, z + s * .034, seg=8, ch=0) for q in (.009, .026) for s in (-1, 1)]
def relay_small(x, y, z):
    """Plug-in relay with a clear cover on its base."""
    bx(x, x + .032, y - .03, y, z - .04, z + .04, 'plastic', .002); bx(x + .003, x + .029, y - .066, y - .03, z - .018, z + .022, 'glass', .001); bx(x + .008, x + .024, y - .06, y - .032, z - .014, z + .016, 'enamel', .003)

@model('hv_switchboard', '6.6 kV main switchboard', 'Switchboards and power conversion')
def hv_switchboard():
    W, N, y0, y1, h = .75, 4, -.8, .8, 2.3; X = [(i - 1.5) * W for i in range(N)]; posts = [-1.5 + W * i for i in range(N + 1)]; P3 = (-.21, 0, .21); ins = [(x, 0, 0) for x in X]; f = y0 - .022; DOOR = (2.35, -1.3, 0); K3 = ('cred', 'cyellow', 'cblue')
    shell(-1.5, 1.5, y0, y1, h, posts, back=1.0, up=1.0, rex=(2.35, -1.75, 0), ties=False)
    with part('Internal partitions', 'Steel walls between the breaker, busbar and cable compartments.', (0, 0, 0), 9):
        for x in X:
            prism(rect(.68, 1.45, x, 1.475), .022, .025, 'galv', 'y', [circ(.066, 24, x + p, z) for p in P3 for z in (.92, 1.36)], ch=0); bx(x - .34, x + .34, -.75, .022, .752, .755, 'galv', .0008); bx(x - .34, x + .34, -.75, .02, 1.612, 1.615, 'galv', .0008)
            [bx(x + s * .34 - .001, x + s * .34 + .001, -.75, .75, .74, 1.63, 'galv', .0005) for s in (-1, 1)]; [bx(x + s * .315 - .012, x + s * .315 + .012, -.75, -.02, .755, .775, 'galv', .002) for s in (-1, 1)]; [bolt((x + s * .3, .022, z), '-y', .005) for s in (-1, 1) for z in (.8, 1.1, 1.5)]
    with part('Control compartment doors', 'Low-voltage section with protection relays, meters and switches.', order=1, inst=ins, ex=DOOR, case=True):
        door(-W / 2, W / 2, 1.62, h - .02, y0)
        bx(-.095, .095, f - .02, f, 1.925, 2.125, 'gplastic', .005); bx(-.088, .088, f - .0225, f - .02, 1.932, 2.118, 'plastic', .001); decal((-.012, f - .0225, 2.065), '-y', .125, .085, 'mimic'); [button((-.066 + .026 * k, f - .0225, 1.975), '-y', .0065, c) for k, c in enumerate(('green', 'red', 'lgrey', 'lgrey', 'blue'))]; [lamp((.073, f - .0225, 2.095 - .02 * k), '-y', .003, c) for k, c in enumerate(('lens_g', 'lens_a', 'lens_a', 'lens_r'))]; bx(-.02, .02, f - .0228, f - .0222, 1.942, 1.952, 'black', 0)
        for k in (-1, 1): bx(k * .215 - .048, k * .215 + .048, f - .012, f, 1.992, 2.088, 'plastic', .004); decal((k * .215, f - .012, 2.04), '-y', .084, .084, 'meter')
        [lamp((-.27 + .07 * k, f, 1.84), '-y', .011, c) for k, c in enumerate(('lens_g', 'lens_r', 'lens_a', 'lens_w'))]; [decal((-.27 + .07 * k, f - .0002, 1.868), '-y', .046, .012, 'wide:' + t) for k, t in enumerate(('OPEN', 'CLOSED', 'TRIP', 'READY'))]
        for x, t in ((.08, 'LOCAL'), (.175, 'CLOSE')): bx(x - .024, x + .024, f - .006, f, 1.816, 1.864, 'plastic', .002); cy(f - .016, f - .006, .017, 'plastic', x, 1.84, seg=24, ch=.002); prism(rrect(.01, .036, .004, x, 1.842, 3), f - .034, f - .012, 'plastic', 'y', ch=.002); bx(x - .001, x + .001, f - .0345, f - .0338, 1.848, 1.858, 'white', 0); decal((x, f - .0002, 1.876), '-y', .046, .012, 'wide:' + t)
        nameplate((0, f, 2.2), '-y', .26, .044, 'wide:FEEDER', 'wplastic')
        loom([(-.3, y0 - .004, 1.68), (-.3, y0 + .012, 1.75), (-.3, y0 + .012, 2.12), (.2, y0 + .012, 2.16)], 7, .0035, ('cblack', 'cred', 'cblue', 'cblack'), .1)
    with part('Protection relays and terminals', 'Behind the upper door: relay cases, small breakers and terminal rows.', order=3, inst=ins, ex=(0, -.52, 0)):
        bx(-.3, .3, -.3905, -.388, 1.66, 2.22, 'galv', .0008); [bolt((x, -.3905, z), '-y', .005) for x in (-.285, .285) for z in (1.68, 2.2)]
        for k, w in enumerate((.17, .13, .13)): x = -.275 + (0, .19, .34)[k]; bx(x, x + w, -.55, -.3905, 1.965, 2.18, 'gplastic', .005); bx(x + .008, x + w - .008, -.5535, -.55, 1.975, 2.17, 'plastic', .001); decal((x + w / 2, -.5535, 2.12), '-y', w * .7, .055, ('hmi', 'reading:6.6/kV', 'reading:412/A')[k]); [button((x + w * (.2 + .2 * q), -.5535, 2.03), '-y', .005, 'lgrey') for q in range(4)]; [lamp((x + w * (.15 + .14 * q), -.5535, 1.995), '-y', .0024, 'lens_g' if q < 2 else 'lens_a') for q in range(6)]
        terminals(-.28, -.3905, 1.74, 74, .0076, .05, .042, ('gplastic', 'gplastic', 'gplastic', 'cblue', 'gplastic', 'cgreen'))
        for k in range(10): x = -.275 + .036 * k; mccb_small(x, -.3905, 1.865)
        bx(-.28, .1, -.396, -.3905, 1.8475, 1.8825, 'galv', .0005); [relay_small(.125 + .04 * k, -.3905, 1.865) for k in range(4)]
        for z in (1.8, 1.935): bx(-.29, .29, -.44, -.3905, z - .011, z + .011, 'gplastic', .002); [bx(-.285 + .0115 * k, -.28 + .0115 * k, -.4405, -.42, z - .0112, z + .0112, 'black', 0) for k in range(50)]
        for k in range(24): x = -.27 + .0225 * k; pipe([(x, -.425, 1.763), (x, -.432, 1.775), (x, -.43, 1.79)], .0018, ('cblack', 'cred', 'cblue')[k % 3], .006, 6, 3)
    with part('Breaker compartment doors', 'Strong doors, tested to hold back an internal arc. The breaker can be moved with the door closed.', order=1, inst=ins, ex=DOOR, case=True):
        door(-W / 2, W / 2, .765, 1.6, y0, holes=[rrect(.26, .2, .012, 0, 1.3, 3)]); prism(rrect(.31, .25, .02, 0, 1.3, 4), f - .008, f, 'dsteel', 'y', [rrect(.25, .19, .01, 0, 1.3, 3)], ch=.002); bx(-.128, .128, f - .004, f + .006, 1.203, 1.397, 'glass', 0); [bolt((x, f - .008, z), '-y', .006) for x in (-.142, 0, .142) for z in (1.188, 1.412)]
        decal((0, f - .0003, 1.5), '-y', .09, .09, 'hv'); lathe([(0, 0), (0, .026), (.008, .026), (.008, .016), (.004, .016), (.004, 0)], 'steel', (0, f, .95), '-y', 28, ch=.001); cy(f - .0045, f - .0035, .011, 'black', 0, .95, seg=6, ch=0); decal((0, f - .0003, .905), '-y', .12, .024, 'wide:RACKING')
        for z in (.86, 1.5): [cy(f - .006, f, .011, 'steel', s * .335, z, seg=6, ch=.001) for s in (-1, 1)]
    with part('Cable compartment doors', 'Interlocked: they open only when the earthing switch is closed.', order=1, inst=ins, ex=DOOR, case=True):
        door(-W / 2, W / 2, .11, .755, y0, vent=(.12, .36)); decal((0, f - .0003, .62), '-y', .09, .09, 'hv'); bx(-.2, -.12, f - .004, f, .56, .66, 'gplastic', .002); cy(f - .009, f - .004, .012, 'steel', -.16, .6, seg=6, ch=.001); lamp((-.16, f - .004, .64), '-y', .006, 'lens_r')
    T = -1.25
    with part('Circuit breaker trucks', 'The breaker rolls out on wheels for testing and isolation.', order=3, inst=ins, ex=(0, T, 0)):
        q = -.62; prism(rrect(.58, .68, .012, 0, 1.16, 3), q, q + .0025, 'lgrey', 'y', [rrect(.4, .32, .01, 0, 1.26, 3)], ch=.0008); [bx(s * .289 - .0012, s * .289 + .0012, q + .001, -.44, .82, 1.5, 'lgrey', .0005) for s in (-1, 1)]; [bx(-.288, .288, q + .001, -.44, z - .0012, z + .0012, 'lgrey', .0005) for z in (.821, 1.499)]
        prism(rrect(.4, .32, .008, 0, 1.26, 3), q - .006, q + .001, 'plastic', 'y', ch=.002); g = q - .006
        for x, c, t in ((-.13, 'green', 'ON'), (-.05, 'red', 'OFF')): cy(g - .004, g, .026, 'gplastic', x, 1.35, seg=28, ch=.001); cy(g - .013, g - .004, .02, c, x, 1.35, seg=28, ch=.002); decal((x, g - .0003, 1.312), '-y', .04, .013, 'wide:' + t)
        bx(.035, .165, g - .002, g, 1.33, 1.385, 'wplastic', .001); decal((.1, g - .002, 1.3575), '-y', .12, .045, 'dark:CLOSED'); bx(.035, .165, g - .002, g, 1.265, 1.31, 'wplastic', .001); decal((.1, g - .002, 1.2875), '-y', .12, .037, 'text:SPRING OK'); bx(.05, .15, g - .003, g, 1.2, 1.232, 'black', .001); decal((.1, g - .003, 1.216), '-y', .09, .025, 'reading:01482/ ')
        bx(-.16, -.02, g - .003, g, 1.18, 1.26, 'black', .002); bx(-.15, -.03, g - .03, g - .002, 1.19, 1.215, 'yellow', .006); nameplate((-.0, q, .905), '-y', .2, .09)
        prism(rrect(.6, .47, .01, 0, -.375, 3), .797, .8, 'galv', 'z', ch=0); [bx(s * .3 - .0015, s * .3 + .0015, -.61, -.14, .762, .8, 'galv', .0005) for s in (-1, 1)]; bx(-.3, .3, -.612, -.609, .762, .8, 'galv', .0005)
        for s in (-1, 1):
            for y in (-.54, -.2): lathe([(0, .008), (0, .026), (.003, .029), (.017, .029), (.02, .026), (.02, .008)], 'steel', (s * .301, y, .787), 'x' if s > 0 else '-x', 24, ch=0); bolt((s * .322, y, .787), 'x' if s > 0 else '-x', .008)
            bow((s * .255, q, .94), (s * .255, q, 1.12), '-y', .05, .008, 'steel')
        cy(q - .03, q + .3, .009, 'steel', 0, .845, seg=14); cy(q - .035, q - .03, .013, 'steel', 0, .845, seg=6); lathe([(0, 0), (0, .024), (.006, .024), (.006, 0)], 'steel', (0, q, .845), '-y', 24, ch=.001)
        cx(.2, .24, .03, 'plastic', y=q - .02, z=1.46, seg=24, ch=.003); loom([(.22, q - .02, 1.49), (.22, q - .02, 1.54), (.22, -.5, 1.55), (.22, -.42, 1.48)], 7, .004, ('cblack', 'cblue', 'cred'), .05)
    with part('Breaker mechanism', 'Charged springs open and close the contacts in a few hundredths of a second.', order=4, inst=ins, ex=(0, T + .22, 0)):
        [prism(rrect(.12, .6, .012, -.36, 1.15, 3), x - .0015, x + .0015, 'galv', 'x', ch=0) for x in (-.24, -.1, .1, .24)]; [cx(-.245, .245, .006, 'steel', y=y, z=z, seg=10) for y in (-.405, -.315) for z in (.87, 1.43)]
        for x in (-.03, .04): cx(x, x + .012, .07, 'steel', y=-.36, z=1.05, seg=48, ch=.001); [cx(x - .001, x + .013, .0715 + .0025, 'steel', y=-.36, z=1.05, ri=.069, seg=48, ch=0)]; [cx(x - .001, x + .013, .011, 'black', y=-.36 + .042 * math.cos(a), z=1.05 + .042 * math.sin(a), seg=12, ch=0) for a in (0, 1.257, 2.513, 3.77, 5.03)]
        cx(-.1, .1, .014, 'machined', y=-.36, z=1.05, seg=18)
        for s in (-1, 1): pipe(helix((s * .17, -.36, .91), 'z', .03, .0145, 19, 14), .005, 'dsteel', 0, 8); [cz(z, z + .012, .034, 'steel', s * .17, -.36, seg=24) for z in (.89, 1.19)]; cz(.87, 1.27, .008, 'machined', s * .17, -.36, seg=12)
        cx(-.235, .235, .012, 'steel', y=-.33, z=1.31, seg=14); [prism([(-.33 - .015, 1.31), (-.33 + .015, 1.31), (-.27, 1.25), (-.285, 1.24)], x - .005, x + .005, 'galv', 'x', ch=.001) for x in P3]
        cx(-.09, .05, .032, 'black', y=-.36, z=1.385, seg=28, ch=.003); [cx(-.08 + .02 * k, -.076 + .02 * k, .0335, 'black', y=-.36, z=1.385, seg=28, ch=0) for k in range(6)]; [cx(x, x + .045, .026, 'enamel', y=-.36, z=.92, seg=24) or cx(x - .003, x, .031, 'cwhite', y=-.36, z=.92, seg=24, ch=0) or cx(x + .045, x + .048, .031, 'cwhite', y=-.36, z=.92, seg=24, ch=0) for x in (-.075, .025)]
    pole = [(x + p, 0, 0) for x in X for p in P3]
    with part('Vacuum interrupters', 'The contacts part inside sealed bottles. In a vacuum the arc goes out at the next current zero.', order=5, inst=pole, ex=(0, T + .4, 0)):
        o = (0, -.2, 0); lathe([(1.0, 0), (1.0, .05), (1.028, .052), (1.12, .052), (1.12, .046), (1.14, .046), (1.14, .052), (1.255, .052), (1.28, .05), (1.28, 0)], 'ceramic', o, 'z', 40, ch=.002); [lathe([(z, .03), (z, .0555), (z + .014, .0555), (z + .014, .03)], 'stainless', o, 'z', 40, ch=.002) for z in (.992, 1.123, 1.274)]
        lathe([(.93, 0), (.93, .016)] + [(.944 + .004 * i, .024 if i % 2 else .018) for i in range(12)] + [(.992, .018), (.992, 0)], 'stainless', o, 'z', 24, ch=0); cz(.9, .945, .015, 'copper', 0, -.2, seg=20); cz(1.285, 1.34, .02, 'copper', 0, -.2, seg=24); bolt((0, -.2, 1.34), 'z', .011)
    with part('Epoxy poles and contact arms', 'Insulated housings with the plug-in contacts at the back.', order=6, inst=pole, ex=(0, T + .66, 0)):
        lathe([(.86, .062), (.86, .08), (1.42, .08), (1.42, .062)], 'epoxy', (0, -.2, 0), 'z', 48, -40, 220, ch=.004); [lathe([(z, .078), (z, .092), (z + .008, .092), (z + .008, .078)], 'epoxy', (0, -.2, 0), 'z', 48, -40, 220, ch=.002) for z in (.97, 1.04, 1.11, 1.18, 1.25)]
        for z in (.92, 1.36):
            cy(-.14, .0, .021, 'copper', 0, z, seg=24); cy(-.13, -.01, .034, 'epoxy', 0, z, ri=.022, seg=28, ch=.003); bx(-.02, .02, -.215, -.13, z - .008, z + .008, 'copper', .002)
            for k in range(14): a = 2 * PI * k / 14; u, v = math.cos(a), math.sin(a); add([V((q * u - w * v, y, z + q * v + w * u)) for y, q in ((-.022, .034), (0, .036), (.045, .031), (.062, .036)) for w in (-.0055, .0055)] + [V((q * u - w * v, y, z + q * v + w * u)) for y, q in ((-.022, .024), (0, .026), (.045, .022), (.062, .03)) for w in (-.0055, .0055)], [[2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2] for i in range(3)] + [[8 + 2 * i, 10 + 2 * i, 11 + 2 * i, 9 + 2 * i] for i in range(3)] + [[2 * i, 2 * i + 2, 10 + 2 * i, 8 + 2 * i] for i in range(3)] + [[2 * i + 1, 9 + 2 * i, 11 + 2 * i, 2 * i + 3] for i in range(3)] + [[0, 8, 9, 1], [6, 7, 15, 14]], 'silver')
            [torus((0, y, z), 'y', q, .0022, 'stainless', 32, 6) for y, q in ((.012, .0368), (.034, .0345))]
    with part('Contact spouts and shutters', 'Insulated sockets for the breaker. Metal shutters cover the live contacts when the truck is out.', order=7, inst=ins, ex=(0, -.3, 0)):
        for p in P3:
            for z in (.92, 1.36): lathe([(.008, .05), (.008, .088), (.02, .088), (.02, .064), (.15, .06), (.17, .054), (.17, .03), (.16, .03), (.15, .048)], 'epoxy', (p, 0, z), 'y', 36, ch=.002); cy(.075, .2, .02, 'copper', p, z, seg=20); [bolt((p + s * .056, .008, z + t * .056), '-y', .005) for s in (-1, 1) for t in (-1, 1)]
        for z in (1.0, 1.44): prism(rect(.62, .1, 0, z + .05), -.004, -.002, 'galv', 'y', ch=0); [bx(s * .3 - .006, s * .3 + .006, -.006, .006, z - .04, z + .11, 'galv', .001) for s in (-1, 1)]; decal((0, -.0045, z + .05), '-y', .16, .04, 'wide:LIVE')
    with part('Main busbars', 'Copper bars along the whole board. They join all generators and consumers.', (0, 0, .76), 4, when=(.05, .55)):
        for k, p in enumerate(P3):
            z = 1.95 - .18 * k; y = .34; [bx(a + .003, b - .003, y - .006, y + .006, z - .05, z + .05, 'copper', .002) for a, b in zip(posts, posts[1:])]; bx(-1.49, 1.49, y + .018, y + .03, z - .05, z + .05, 'copper', .002)
            for x in posts[1:-1]: bx(x - .07, x + .07, y - .017, y - .0065, z - .048, z + .048, 'copper', .0015); [bolt((x + a, y - .017, z + b), '-y', .0085) for a in (-.05, -.02, .02, .05) for b in (-.024, .024)]
            [bx(x - .13, x + .13, y - .0075, y + .0315, z - .0515, z + .0515, K3[k], .002) for x in X]
    with part('Busbar droppers', 'Link the busbars to the top breaker contacts.', order=5, inst=ins, ex=(0, .7, 0), when=(.42, 1)):
        for k, p in enumerate(P3): z = 1.95 - .18 * k; bx(p - .035, p + .035, .305, .317, 1.36 - .04, z + .05, 'copper', .002); bx(p - .035, p + .035, .2, .317, 1.354, 1.366, 'copper', .002); [bolt((p + s * .018, .305, z + t * .025), '-y', .0085) for s in (-1, 1) for t in (-1, 1)]; [bolt((p + s * .018, .235, 1.366), 'z', .0085) for s in (-1, 1)]; bx(p - .0365, p + .0365, .3035, .3185, 1.42, z - .07, K3[k], .001)
    with part('Busbar supports', 'Epoxy insulators that hold the bars against the huge forces of a short circuit.', order=4, inst=[(x + .28, 0, 0) for x in X], ex=(0, .75, 0)):
        for k in range(3): z = 1.95 - .18 * k; insulator((0, .5, z), '-y', .04, .128); bolt((0, .52, z), 'y', .009)
        prism([(-.035, .5), (.035, .5), (.035, .55), (.032, .55), (.032, .503), (-.032, .503), (-.032, .55), (-.035, .55)], 1.5, 2.05, 'galv', 'z', ch=0)
    with part('Current transformers', 'Measure the current for the protection relays.', order=6, inst=pole, ex=(0, .55, 0)):
        bx(-.068, .068, .22, .42, .845, 1.02, 'epoxy', .016); [bx(-.072, .072, y - .012, y + .012, .84, .856, 'epoxy', .003) for y in (.25, .39)]; bx(-.025, .025, .42, .5, .914, .926, 'copper', .0015); bx(-.025, .025, .17, .22, .914, .926, 'copper', .0015); [bolt((0, y, .926), 'z', .008) for y in (.47, .195)]
        nameplate((0, .34, 1.02), 'z', .1, .06); bx(-.045, .045, .232, .28, 1.018, 1.034, 'plastic', .003); [cz(1.034, 1.042, .005, 'brass', x, .256, seg=6) for x in (-.03, -.01, .01, .03)]
    with part('Earthing switches', 'Connect the cable to earth, so people can work on it safely.', order=6, inst=ins, ex=(0, .55, -.0)):
        cx(-.3, .3, .014, 'steel', y=.42, z=.62, seg=18)
        for p in P3: cx(p - .03, p + .03, .022, 'galv', y=.42, z=.62, seg=20); [bx(p + d - .003, p + d + .003, .408, .432, .62, .79, 'copper', .001) for d in (-.012, .012)]; torus((p, .42, .665), 'z', .019, .0025, 'stainless', 20, 6); insulator((p, .5, .62), 'z', .035, .18); bx(p - .016, p + .016, .44, .515, .795, .805, 'copper', .0015); bolt((p, .5, .805), 'z', .008)
        for s in (-1, 1): prism(rrect(.12, .16, .01, .42, .62, 3), s * .305 - .002, s * .305 + .002, 'galv', 'x', ch=0); bolt((s * .307, .42, .62), 'x' if s > 0 else '-x', .01)
        pipe([(.28, .42, .598), (.28, .47, .54), (.28, .6, .5)], .008, 'copper', .04, 10)
    with part('Voltage transformers', 'Step 6.6 kV down to 110 V for meters and relays.', order=4, inst=[(X[0], 0, 0), (X[3], 0, 0)], ex=(0, -.72, 0)):
        for p in P3:
            bx(p - .078, p + .078, -.45, -.18, .19, .41, 'epoxy', .02); insulator((p, -.24, .4), 'z', .034, .12, 'epoxy', 3); cz(.52, .535, .012, 'brass', p, -.24, seg=16); cyl((p, -.42, .425), (p, -.29, .425), .016, 'ceramic', seg=20); [cyl((p, y, .425), (p, y + .018, .425), .018, 'steel', seg=20) for y in (-.425, -.303)]; nameplate((p, -.45, .3), '-y', .09, .06); [bolt((p + s * .06, -.47, .19), 'z', .006) for s in (-1, 1)]
        prism(rect(.64, .4, 0, -.3), .187, .19, 'galv', 'z', ch=0); [bx(-.32, .32, y - .0012, y + .0012, .152, .19, 'galv', .0004) for y in (-.499, -.101)]
    with part('Surge arresters', 'Lead voltage spikes to earth.', order=6, inst=[(x + p + .08, 0, 0) for x in X for p in P3], ex=(0, .75, 0)): insulator((0, .3, .2), 'z', .028, .2, 'rubber', 7); cz(.4, .43, .008, 'steel', 0, .3, seg=12); bolt((0, .3, .415), 'z', .007); bx(-.02, .02, .275, .325, .19, .2, 'galv', .001); pipe([(0, .3, .425), (0, .36, .44), (0, .44, .44)], .004, 'cblack', .02, 8)
    with part('Cables and terminations', '6.6 kV cables with stress-control sleeves at their ends.', order=6, inst=pole, ex=(0, .85, 0)):
        o = (0, .5, 0); cz(.15, .5, .024, 'cred', 0, .5, seg=24); [cz(z, z + .012, .0255, 'cblack', 0, .5, seg=24, ch=.0008) for z in (.24, .34)]; lathe([(.46, .0), (.46, .027), (.48, .033), (.62, .029), (.635, .024), (.635, 0)], 'rubber', o, 'z', 28, ch=0); lathe([(.63, 0)] + [q for i in range(3) for q in ((.64 + .03 * i, .022), (.644 + .03 * i, .04), (.65 + .03 * i, .04), (.656 + .03 * i, .022))] + [(.735, .02), (.735, 0)], 'epoxy', o, 'z', 28, ch=0)
        cz(.73, .79, .013, 'copper', 0, .5, seg=20); bx(-.018, .018, .494, .504, .785, .9, 'copper', .002); [bolt((0, .494, z), '-y', .0095) for z in (.845, .88)]; cz(.17, .2, .034, 'brass', 0, .5, seg=6); cz(.155, .17, .03, 'brass', 0, .5, seg=24); pipe([(.02, .5, .47), (.045, .53, .43), (.05, .55, .3), (.045, .54, .21)], .005, 'cgreen', .05, 8)
    with part('Earth bar', 'Runs along the board and joins every metal part to the hull.', (0, 0, 0), 8): bx(-1.49, 1.49, .12, .13, .16, .21, 'copper', .002); [bolt((-1.4 + .2 * k, .12, .185), '-y', .0095) for k in range(15)]; [bx(x - .02, x + .02, .06, .12, .165, .205, 'copper', .001) for x in posts[1:-1]]
    with part('Arc gas duct', 'If a fault happens, the hot gas leaves through this duct and not into the room.', (0, 0, 1.32), 1, case=True):
        z0, z1 = h + .016, h + .3; prism([(-.05, z0), (.55, z0), (.55, z1 - .03), (.52, z1), (-.02, z1), (-.05, z1 - .03)], -1.5, 1.5, 'galv', 'x', [[(-.047, z0 + .003), (.547, z0 + .003), (.547, z1 - .031), (.519, z1 - .003), (-.019, z1 - .003), (-.047, z1 - .031)]], ch=0)
        for x in posts: a = max(-1.5, min(1.5, x)); [bx(a + d - .0015, a + d + .0015, -.06, .56, z0, h + .31, 'galv', .0005) for d in ((-.004, .004) if abs(x) < 1.4 else (0,))]; [bolt((a + (.0055 if abs(x) < 1.4 else (.0015 if x > 0 else -.0015)), -.055, z0 + .05 + .09 * k), 'x' if x > -1.4 else '-x', .004) for k in range(3)]
        for x in X: prism(rrect(.5, .18, .015, x, h + .16, 3), -.054, -.05, 'galv', 'y', ch=.001); [bolt((x + a, -.054, h + .16 + b), '-y', .005) for a in (-.23, 0, .23) for b in (-.075, .075)]; decal((x, -.0545, h + .16), '-y', .2, .05, 'wide:ARC GAS')

def acb_parts(inst, z0, y=0, order=3, ex=-1.1):
    """Withdrawable air circuit breaker, .42 wide and .42 tall, front face at y."""
    p3 = (-.13, 0, .13)
    with part('Air circuit breakers', 'Main 440 V breakers. They slide out of their cradle on rails.', order=order, inst=inst, ex=(0, ex, 0)):
        with at(y=y, z=z0):
            bx(-.21, .21, .03, .15, .0, .42, 'plastic', .01); bx(-.17, .17, .0, .03, .06, .36, 'gplastic', .008); bx(-.05, .13, -.008, 0, .24, .33, 'plastic', .003); decal((.04, -.008, .285), '-y', .13, .07, 'hmi'); button((-.11, 0, .3), '-y', .013, 'green'); button((-.11, 0, .25), '-y', .013, 'red'); bx(-.14, -.02, -.004, 0, .17, .2, 'wplastic', .001); bx(.03, .13, -.004, 0, .12, .2, 'yellow', .002)
            pipe([(-.12, 0, .11), (-.12, -.035, .11), (-.02, -.035, .11), (-.02, 0, .11)], .009, 'plastic', .015, 8); [bx(s * .215 - .006, s * .215 + .006, .03, .3, .1, .13, 'steel', .002) for s in (-1, 1)]
    with part('Breaker poles and contacts', 'Moving copper contacts that carry up to several thousand amps.', order=order + 1, inst=inst, ex=(0, ex * .62, 0)):
        with at(y=y, z=z0):
            for p in p3:
                bx(p - .055, p + .055, .16, .3, .02, .24, 'plastic', .006); [bx(p - .04 + .02 * k, p - .028 + .02 * k, .2, .235, .2, .32, 'copper', .002) for k in range(5)]; [bx(p - .045, p + .045, .3, .38, z - .008, z + .008, 'copper', .002) for z in (.08, .3)]; [bx(p - .045 + .016 * k, p - .035 + .016 * k, .37, .42, z - .025, z + .025, 'silver', .002) for z in (.08, .3) for k in range(6)]
    with part('Arc chutes', 'Stacks of steel plates that split and cool the arc when the breaker opens.', order=order + 1, inst=inst, ex=(0, ex * .62, .55)):
        with at(y=y, z=z0):
            for p in p3: [bx(p + s * .05 - .004, p + s * .05 + .004, .17, .29, .3, .43, 'gplastic', .002) for s in (-1, 1)]; [bx(p - .045, p + .045, .175 + .012 * k, .178 + .012 * k, .31, .43, 'steel', 0) for k in range(10)]; bx(p - .055, p + .055, .165, .295, .43, .44, 'gplastic', .002)
    with part('Breaker cradles', 'Fixed frame with the rear contacts. It stays in the board when the breaker is withdrawn.', order=order + 2, inst=inst, ex=(0, ex * .25, 0)):
        with at(y=y, z=z0): [bx(s * .235 - .006, s * .235 + .006, .04, .46, -.02, .44, 'galv', .003) for s in (-1, 1)]; bx(-.235, .235, .04, .46, -.035, -.02, 'galv', .003); bx(-.235, .235, .425, .45, -.02, .44, 'epoxy', .003); [bx(p - .045, p + .045, .45, .56, z - .008, z + .008, 'copper', .002) for p in p3 for z in (.08, .3)]

def mccb(x, y, z, s=1, mat='plastic'):
    """Moulded-case breaker, front at y."""
    with at(x, y, z, s=s): bx(-.052, .052, .0, .085, -.08, .08, mat, .005); bx(-.045, .045, -.012, 0, -.04, .04, mat, .004); bx(-.012, .012, -.03, -.01, .0, .03, 'black', .003); bx(-.03, .03, -.0125, -.012, -.035, -.012, 'wplastic', 0); [cy(.0, .002, .007, 'steel', q, zz, seg=10) for q in (-.034, 0, .034) for zz in (-.068, .068)]

@model('lv_switchboard', '440 V main switchboard', 'Switchboards and power conversion')
def lv_switchboard():
    y0, y1, h = -.6, .6, 2.2; posts = [-1.5, -.8, -.1, .7, 1.5]; I = [(-1.15, 0, 0), (-.45, 0, 0)]; F = [(.3, 0, 0), (1.1, 0, 0)]
    shell(-1.5, 1.5, y0, y1, h, posts, back=1.8)
    with part('Instrument doors', 'Meters, synchronising lamps and control switches.', order=1, inst=I, ex=(0, -1.7, .3)):
        door(-.35, .35, 1.62, h - .02, y0); f = y0 - .0225; [bx(k * .17 - .055, k * .17 + .055, f - .014, f, 1.92, 2.05, 'plastic', .003) or decal((k * .17, f - .014, 1.985), '-y', .1, .118, 'meter') for k in (-1, 0, 1)]; [lamp((-.2 + .08 * k, f, 1.8), '-y', .012, c) for k, c in enumerate(('lens_g', 'lens_r', 'lens_a', 'lens_w', 'lens_w', 'lens_w'))]; [cy(f - .012, f, .024, 'plastic', x, 1.71) or bx(x - .006, x + .006, f - .034, f - .012, 1.685, 1.735, 'plastic', .003) for x in (-.15, 0, .15)]; decal((0, f, 2.12), '-y', .32, .06, 'text:INCOMER')
    with part('Breaker doors', 'The front of the breaker looks through the opening, so it can be used with the door closed.', order=1, inst=I, ex=(0, -1.9, 0)):
        prism(rect(.694, .72, 0, 1.25), y0 - .022, y0, 'lgrey', 'y', [rect(.36, .32, 0, 1.24)], ch=.004); prism(rrect(.4, .36, .02, 0, 1.24), y0 - .03, y0 - .02, 'plastic', 'y', [rrect(.355, .315, .01, 0, 1.24)], ch=.002); [cz(z, z + .05, .008, 'steel', -.346, y0 - .024, seg=10) for z in (.98, 1.47)]; bx(.29, .318, y0 - .034, y0 - .02, 1.17, 1.33, 'plastic', .004)
    with part('Lower doors', 'Cable compartment of the incomers.', order=1, inst=I, ex=(0, -1.7, -.3)): door(-.35, .35, .11, .88, y0, vent=(.1, .3))
    acb_parts(I, 1.03, y0 - .012, 3, -1.15)
    cells = [(cx_, z) for cx_ in (.3, 1.1) for z in [1.98 - .235 * k for k in range(8)]]
    with part('Fixed covers', 'Close the busbar space above and the cable space below the feeder doors.', order=1, inst=F, ex=(0, -1.35, 0)): bx(-.39, .39, y0 - .02, y0, 2.1, 2.19, 'lgrey', .003); bx(-.39, .39, y0 - .02, y0, .11, .215, 'lgrey', .003)
    with part('Feeder doors', 'One small door for each outgoing circuit.', order=1, inst=[(x, 0, z) for x, z in cells], ex=(0, -1.35, 0)):
        w = .39; prism(rect(w * 2 - .006, .228), y0 - .02, y0, 'lgrey', 'y', [rect(.2, .1, -.08, 0)], ch=.003); f = y0 - .02; bx(-.16, .0, f - .012, f, -.045, .045, 'plastic', .003); bx(-.1, -.06, f - .045, f - .012, -.012, .012, 'red', .004); decal((.17, f, .06), '-y', .2, .045, 'text:PUMP'); [lamp((.12 + .05 * k, f, -.03), '-y', .009, c) for k, c in enumerate(('lens_g', 'lens_r', 'lens_a'))]; [cy(f - .006, f, .01, 'steel', .36, q, seg=12) for q in (-.07, .07)]
    with part('Moulded-case breakers', 'Protect each outgoing cable against overload and short circuit.', order=3, inst=[(x - .08, 0, z) for x, z in cells], ex=(0, -.75, 0)): mccb(0, y0 + .05, 0, 1.25)
    with part('Mounting plates', 'Hold the feeder breakers.', order=5, inst=F, ex=(0, -.35, 0)): bx(-.36, .36, -.42, -.41, .2, 2.12, 'galv', .003); [bx(-.36, .36, -.44, -.4, z - .1175 - .004, z - .1175 + .004, 'galv', .001) for z in [1.98 - .235 * k for k in range(8)]]
    with part('Main busbars', 'Rated for the full output of the transformer.', (0, .6, 1.5), 7):
        for k in range(3):
            for j in range(2): y = .1 + .12 * k + .016 * j; bx(-1.48, 1.48, y, y + .01, 1.98, 2.1, 'copper', .002)
            [bx(x - .06, x + .06, .092 + .12 * k, .134 + .12 * k, 1.97, 2.11, ('cred', 'cyellow', 'cblue')[k], .002) for x in (-1.3, 1.35)]
    with part('Incomer busbars', 'Join the breakers to the main busbars and to the transformer cables.', order=6, inst=I, ex=(0, 1.1, .5)):
        for k, p in enumerate((-.13, 0, .13)): bx(p - .045, p + .045, -.06, .1 + .12 * k, 1.322, 1.338, 'copper', .002); bx(p - .045, p + .045, .09 + .12 * k, .1 + .12 * k, 1.32, 2.09, 'copper', .002); bx(p - .045, p + .045, -.06, .3, 1.102, 1.118, 'copper', .002); bx(p - .045, p + .045, .29, .3, .55, 1.118, 'copper', .002); [bolt((p + s * .02, .09 + .12 * k, 2.02 + t * .05), '-y', .009) for s in (-1, 1) for t in (0, 1)]
    with part('Vertical busbars', 'Feed the row of outgoing breakers.', order=6, inst=F, ex=(0, .75, .2)): [bx(p - .02, p + .02, -.34, -.33, .22, 2.0, 'copper', .002) for p in (.1, .17, .24)]; [bx(p - .02, p + .02, -.34, .1 + .12 * k, 1.99, 2.0, 'copper', .002) for k, p in enumerate((.1, .17, .24))]
    with part('Busbar supports', 'Comb-shaped insulators that keep the bars apart.', order=8, inst=[(x, 0, 0) for x in (-1.42, -.8, -.1, .7, 1.42)], ex=(0, 1.6, 1.5)): bx(-.015, .015, .05, .42, 1.93, 1.975, 'epoxy', .004); bx(-.015, .015, .05, .42, 2.105, 2.15, 'epoxy', .004)
    with part('Current transformers', 'Rings around the bars that measure the current.', order=5, inst=[(x + p, 0, 0) for x in (-1.15, -.45) for p in (-.13, 0, .13)], ex=(0, 1.1, -.35)): [bx(-.06, .06, .235, .285, .78, .86, 'plastic', .006), bx(-.06, .06, .305, .355, .78, .86, 'plastic', .006), decal((0, .355, .82), 'y', .07, .05, 'plate')]
    with part('Cable terminals and glands', 'Outgoing cables leave through sealed glands.', order=5, inst=F, ex=(0, 1.5, -.3)):
        bx(-.36, .36, .4, .41, .15, 2.1, 'galv', .003)
        for k in range(8): z = .3 + .22 * k; [bx(-.3 + .05 * j, -.262 + .05 * j, .41, .45, z, z + .06, 'wplastic', .002) for j in range(4)]; cy(.44, .5, .012, 'cblack', -.225, z + .03, seg=10); cyl((-.0 + .04 * k, .47, .02), (-.0 + .04 * k, .47, z + .03), .012, 'cblack', seg=10); cyl((-.225, .47, z + .03), (.04 * k, .47, z + .03), .012, 'cblack', seg=10)
    with part('Earth bar', 'Joins all metal parts to the hull.', (0, .9, -.7), 8): bx(-1.48, 1.48, .5, .51, .14, .19, 'copper', .002); [bolt((-1.4 + .2 * k, .5, .165), '-y', .009) for k in range(15)]

@model('motor_control_centre', '440 V motor control centre', 'Switchboards and power conversion')
def motor_control_centre():
    y0, y1, h = -.35, .35, 2.2; posts = [-1.5 + .6 * i for i in range(6)]; X = [-1.2 + .6 * i for i in range(5)]; rows = 7; H = .25; Z = [.3 + H * k + .02 for k in range(rows)]; D = [(x, 0, z) for x in X for z in Z]
    shell(-1.5, 1.5, y0, y1, h, posts, back=1.2)
    fan = lambda i: (0, -.55 - .11 * (i % rows), 0)
    with part('Drawer fronts', 'Each motor has its own withdrawable drawer, so it can be replaced while the others stay live.', order=1, inst=D, exi=lambda i: (0, -1.9, (Z[i % rows] - 1.05) * .5)):
        bx(-.293, .293, y0 - .022, y0, -.122, .122, 'lgrey', .004); f = y0 - .022; cy(f - .01, f, .034, 'plastic', -.2, .02, seg=28); bx(-.207, -.193, f - .034, f - .01, -.012, .052, 'red', .004); [lamp((-.07 + .045 * k, f, .05), '-y', .009, c) for k, c in enumerate(('lens_g', 'lens_r', 'lens_a'))]; button((-.07, f, -.01), '-y', .01, 'green'); button((-.025, f, -.01), '-y', .01, 'red'); decal((.16, f, .06), '-y', .19, .05, 'text:MOTOR'); bx(.09, .22, f - .008, f, -.05, .02, 'plastic', .003); decal((.155, f - .008, -.015), '-y', .11, .055, 'hmi'); [pipe([(q, f, -.09), (q, f - .025, -.09), (q + .08, f - .025, -.09), (q + .08, f, -.09)], .005, 'plastic', .01, 6) for q in (-.24, .16)]
    with part('Drawer trays', 'Slide on rails and unplug from the busbars at the back.', order=2, inst=D, exi=lambda i: (0, -1.15, (Z[i % rows] - 1.05) * .5)): bx(-.28, .28, y0, .02, -.115, -.108, 'galv', .001); [bx(s * .28 - .003, s * .28 + .003, y0, .02, -.115, .06, 'galv', .001) for s in (-1, 1)]; bx(-.28, .28, .015, .022, -.115, .1, 'galv', .001); [bx(-.2 + .05 * k, -.18 + .05 * k, .022, .07, -.02, .03, 'silver', .002) for k in range(3)]; bx(.08, .22, .022, .045, -.03, .03, 'plastic', .003)
    with part('Motor breakers', 'Short-circuit protection of each motor.', order=3, inst=D, exi=lambda i: (0, -1.3, (Z[i % rows] - 1.05) * .5)): mccb(-.2, y0 + .05, -.02, .95)
    with part('Contactors', 'Electrically operated switches that start and stop the motor.', order=3, inst=D, exi=lambda i: (0, -.78, (Z[i % rows] - 1.05) * .5)): 
        for q in (-.08, .03): bx(q - .042, q + .042, -.22, -.12, -.1, .0, 'gplastic', .005); bx(q - .036, q + .036, -.245, -.22, -.08, -.02, 'plastic', .004); [cy(-.225, -.22, .006, 'brass', q + d, z, seg=10) for d in (-.026, 0, .026) for z in (-.092, -.008)]
    with part('Overload relays', 'Trip the contactor if the motor draws too much current for too long.', order=3, inst=D, exi=lambda i: (.0, -.78, (Z[i % rows] - 1.05) * .5)): bx(.11, .19, -.22, -.13, -.1, -.02, 'plastic', .004); cy(-.226, -.22, .012, 'yellow', .135, -.05, seg=16); cy(-.226, -.22, .008, 'red', .17, -.05, seg=14); bx(.205, .26, -.2, -.1, -.1, .0, 'wplastic', .003)
    with part('Horizontal busbars', 'Bring power from the main switchboard to all columns.', (0, .3, 1.2), 7): [bx(-1.48, 1.48, .1 + .07 * k, .108 + .07 * k, 2.04, 2.12, 'copper', .002) for k in range(3)]; [bx(-1.48, -1.38, .098 + .07 * k, .11 + .07 * k, 2.035, 2.125, ('cred', 'cyellow', 'cblue')[k], .001) for k in range(3)]
    with part('Vertical busbars', 'One set per column. The drawers plug into them.', order=6, inst=[(x, 0, 0) for x in X], ex=(0, .75, .2)): [bx(-.2 + .05 * k, -.18 + .05 * k, .075, .083, .2, 2.0, 'copper', .001) or bx(-.2 + .05 * k, -.18 + .05 * k, .075, .108 + .07 * k, 2.0, 2.05, 'copper', .001) for k in range(3)]
    with part('Busbar shields', 'Insulating covers with slots, so nobody can touch the live bars.', order=5, inst=[(x, 0, 0) for x in X], ex=(0, .35, 0)): prism(rect(.2, 1.85, -.14, 1.1), .05, .056, 'epoxy', 'y', [rect(.026, .07, -.19 + .05 * k, z) for z in Z for k in range(3)], ch=0)
    with part('Drawer rails', 'Guide the drawers.', order=5, inst=D, ex=(0, -.25, 0)): [bx(s * .288 - .004, s * .288 + .004, -.3, .05, -.124, -.1, 'steel', .001) for s in (-1, 1)]; bx(-.28, .28, .03, .04, -.124, -.118, 'galv', 0)
    with part('Bottom covers', 'Close the cable space below the drawers.', order=1, inst=[(x, 0, 0) for x in X], ex=(0, -1.9, -.75)): bx(-.293, .293, y0 - .02, y0, .11, .19, 'lgrey', .003)
    with part('Top wiring covers', 'Close the busbar space above the drawers.', order=1, inst=[(x, 0, 0) for x in X], ex=(0, -1.9, .75)): bx(-.293, .293, y0 - .02, y0, 1.95, 2.19, 'lgrey', .004); decal((0, y0 - .02, 2.07), '-y', .22, .09, 'text:MCC')
    with part('Motor cables', 'Go down behind the drawers to the motors.', order=6, inst=[(x, 0, 0) for x in X], ex=(0, 1.0, -.4)):
        for k in range(rows): q = .06 + .028 * k; cz(.02, Z[k], .01, 'cblack', q, .2, seg=10); cy(.05, .2, .01, 'cblack', q, Z[k], seg=10); gland((q, .2, .1), '-z', .009, 'brass')
        bx(.02, .27, .14, .26, .1, .106, 'galv', .001)

@model('emergency_switchboard', '440 V emergency switchboard', 'Switchboards and power conversion')
def emergency_switchboard():
    y0, y1, h = -.45, .45, 2.1; posts = [-1.5, -.8, -.1, .7, 1.5]; I = [(-1.15, 0, 0), (-.45, 0, 0)]
    shell(-1.5, 1.5, y0, y1, h, posts, 'lgrey', back=1.5)
    with part('Generator control panel', 'Starts the emergency generator by itself when the main supply fails, and closes its breaker within 45 seconds.', order=1, inst=[I[0]], ex=(0, -1.6, .3)):
        door(-.35, .35, 1.55, h - .02, y0); f = y0 - .0225; bx(-.19, .19, f - .014, f, 1.7, 1.94, 'plastic', .004); decal((-.0, f - .014, 1.84), '-y', .3, .17, 'hmi'); estop((.27, f, 1.68), '-y', .02); [button((-.14 + .07 * k, f - .014, 1.725), '-y', .01, c) for k, c in enumerate(('green', 'red', 'blue', 'lgrey', 'yellow'))]; decal((0, f, 2.01), '-y', .4, .07, 'text:EMERGENCY GENERATOR')
    with part('Tie breaker panel', 'Shows and controls the link to the main switchboard.', order=1, inst=[I[1]], ex=(0, -1.6, .3)):
        door(-.35, .35, 1.55, h - .02, y0); f = y0 - .0225; [bx(k * .17 - .055, k * .17 + .055, f - .014, f, 1.8, 1.93, 'plastic', .003) or decal((k * .17, f - .014, 1.865), '-y', .1, .118, 'meter') for k in (-1, 0, 1)]; [lamp((-.14 + .07 * k, f, 1.7), '-y', .012, c) for k, c in enumerate(('lens_g', 'lens_r', 'lens_a', 'lens_w', 'lens_b'))]; decal((0, f, 2.01), '-y', .4, .07, 'text:MAIN SUPPLY')
    with part('Breaker doors', 'Mechanical and electrical interlocks stop both breakers from being closed together.', order=1, inst=I, ex=(0, -1.8, 0)): prism(rect(.694, .72, 0, 1.18), y0 - .022, y0, 'lgrey', 'y', [rect(.36, .32, 0, 1.18)], ch=.004); prism(rrect(.4, .36, .02, 0, 1.18), y0 - .03, y0 - .02, 'plastic', 'y', [rrect(.355, .315, .01, 0, 1.18)], ch=.002); bx(.29, .318, y0 - .034, y0 - .02, 1.1, 1.26, 'plastic', .004)
    with part('Lower doors', 'Cable compartment.', order=1, inst=I, ex=(0, -1.6, -.3)): door(-.35, .35, .11, .81, y0, vent=(.1, .3))
    acb_parts(I, .97, y0 - .012, 3, -1.1)
    with part('Transfer controller', 'Watches both supplies and decides which one feeds the emergency busbar.', order=4, inst=[I[1]], ex=(0, -.7, .6)): bx(-.3, .3, -.2, -.19, 1.58, 2.0, 'galv', .002); bx(-.2, .0, -.3, -.2, 1.75, 1.95, 'plastic', .004); [bx(.05 + .06 * k, .1 + .06 * k, -.28, -.2, 1.77, 1.93, ('wplastic', 'gplastic', 'wplastic')[k], .003) for k in range(3)]; [bx(-.26 + .02 * k, -.245 + .02 * k, -.25, -.2, 1.62, 1.68, 'wplastic' if k % 5 else 'cblue', .001) for k in range(26)]
    with part('Undervoltage relays', 'Notice a blackout and send the start signal.', order=4, inst=[I[0]], ex=(0, -.7, .6)): bx(-.3, .3, -.2, -.19, 1.58, 2.0, 'galv', .002); [bx(-.26 + .14 * k, -.15 + .14 * k, -.3, -.2, 1.76, 1.95, ('plastic', 'plastic', 'gplastic', 'wplastic')[k], .004) for k in range(4)]; [bx(-.26 + .02 * k, -.245 + .02 * k, -.25, -.2, 1.62, 1.68, 'wplastic' if k % 4 else 'cgreen', .001) for k in range(26)]
    F = [(.3, 0, 0), (1.1, 0, 0)]; names = ('STEERING', 'FIRE PUMP', 'EMERG. LIGHTS', 'RADIO', 'NAV LIGHTS', 'BATTERY', 'SPARE'); cells = [(x, 1.86 - .25 * k) for x in (.3, 1.1) for k in range(7)]
    for k in range(7):
        with part(f'Feeder doors, {names[k].lower()}', 'Essential circuits that must keep working in an emergency.', order=1, inst=[(.3, 0, 1.86 - .25 * k), (1.1, 0, 1.86 - .25 * k)], ex=(0, -1.35, 0)): prism(rect(.774, .243), y0 - .02, y0, 'lgrey', 'y', [rect(.2, .1, -.08, 0)], ch=.003); f = y0 - .02; bx(-.16, .0, f - .012, f, -.045, .045, 'plastic', .003); bx(-.1, -.06, f - .045, f - .012, -.012, .012, 'red', .004); decal((.18, f, .06), '-y', .24, .05, 'text:' + names[k]); [lamp((.12 + .05 * q, f, -.03), '-y', .009, c) for q, c in enumerate(('lens_g', 'lens_r'))]
    with part('Fixed covers', 'Close the busbar space above and the cable space below the feeder doors.', order=1, inst=F, ex=(0, -1.35, 0)): bx(-.39, .39, y0 - .02, y0, 1.985, 2.09, 'lgrey', .003); bx(-.39, .39, y0 - .02, y0, .11, .235, 'lgrey', .003)
    with part('Feeder breakers', 'Protect each emergency circuit.', order=3, inst=[(x - .08, 0, z) for x, z in cells], ex=(0, -.75, 0)): mccb(0, y0 + .05, 0, 1.25)
    with part('Mounting plates', 'Hold the feeder breakers.', order=5, inst=F, ex=(0, -.35, 0)): bx(-.36, .36, -.28, -.27, .16, 2.02, 'galv', .003)
    with part('Emergency busbars', 'Fed from the main board in normal use, and from the emergency generator in a blackout.', (0, .4, 1.3), 7):
        for k in range(3): bx(-1.48, 1.48, .06 + .11 * k, .07 + .11 * k, 1.9, 2.0, 'copper', .002); bx(-1.4, -1.28, .057 + .11 * k, .073 + .11 * k, 1.895, 2.005, ('cred', 'cyellow', 'cblue')[k], .001)
    with part('Breaker connections', 'Copper links between breakers and busbars.', order=6, inst=I, ex=(0, 1.0, .4)):
        for k, p in enumerate((-.13, 0, .13)): bx(p - .045, p + .045, .1, .11, .5, 1.06, 'copper', .002); bx(p - .045, p + .045, .05 + .11 * k, .06 + .11 * k, 1.262, 1.99, 'copper', .002); bx(p - .045, p + .045, .05, .06 + .11 * k, 1.262, 1.276, 'copper', .002)
    with part('Vertical busbars', 'Feed the outgoing breakers.', order=6, inst=F, ex=(0, .7, .2)): [bx(p - .02, p + .02, -.2, -.19, .2, 1.95, 'copper', .002) or bx(p - .02, p + .02, -.2, .06 + .11 * k, 1.94, 1.95, 'copper', .002) for k, p in enumerate((.1, .17, .24))]
    with part('Earth bar', 'Joins all metal parts to the hull.', (0, .9, -.6), 8): bx(-1.48, 1.48, .36, .37, .14, .19, 'copper', .002); [bolt((-1.4 + .2 * k, .36, .165), '-y', .009) for k in range(15)]

@model('frequency_converter', 'Shaft generator converter', 'Switchboards and power conversion')
def frequency_converter():
    y0, y1, h = -.6, .6, 2.2; posts = [-2.6, -1.8, -.6, .6, 1.8, 2.6]; mid = {'grid': -1.2, 'dc': 0, 'mach': 1.2}
    shell(-2.6, 2.6, y0, y1, h, posts, back=2.0)
    with part('Control door', 'Screen and buttons for running the converter locally.', (0, -1.9, .2), 1): door(-2.6, -1.8, .11, h - .02, y0); f = y0 - .0225; bx(-2.38, -2.02, f - .014, f, 1.45, 1.72, 'plastic', .005); decal((-2.2, f - .014, 1.585), '-y', .32, .21, 'hmi'); [button((-2.35 + .075 * k, f, 1.33), '-y', .014, c) for k, c in enumerate(('green', 'red', 'blue', 'lgrey'))]; estop((-2.02, f, 1.33), '-y', .025); decal((-2.2, f, 1.98), '-y', .5, .09, 'text:SHAFT GENERATOR'); louvre(-2.4, -2.0, .2, .5, f, 'lgrey')
    with part('Power section doors', 'Locked while the capacitors are charged.', order=1, inst=[(s + q, 0, 0) for s in mid.values() for q in (-.3, .3)], ex=(0, -2.1, 0)): door(-.3, .3, .11, h - .02, y0, vent=(.06, .2)); decal((0, y0 - .0225, 1.75), '-y', .11, .11, 'hv')
    with part('Cooling section door', 'Behind it is the water cooling unit.', (0, -1.9, -.2), 1): door(1.8, 2.6, .11, h - .02, y0); f = y0 - .0225; [gauge((2.1 + .2 * k, f, 1.6), '-y', .055) for k in range(2)]; decal((2.2, f, 1.98), '-y', .4, .09, 'text:COOLING')
    PH = [(-.36, 0, 0), (0, 0, 0), (.36, 0, 0)]
    for key, lab, info in (('mach', 'Machine-side power modules', 'Transistor switches that turn the varying frequency of the shaft generator into direct current.'), ('grid', 'Grid-side power modules', 'Transistor switches that make a clean 60 Hz supply from the direct current.')):
        inst = [(mid[key] + p[0], 0, z) for p in PH for z in (.55, 1.0, 1.45)]
        with part(lab, info, order=3, inst=inst, ex=(0, -1.25, 0)):
            bx(-.155, .155, -.5, -.46, -.17, .17, 'dark', .005); [bx(-.135 + .14 * k, -.005 + .14 * k, -.46, -.42, -.13, .13, 'plastic', .005) for k in range(2)]; [bx(-.11 + .14 * k, -.03 + .14 * k, -.42, -.415, q - .02, q + .02, 'copper', .001) for k in range(2) for q in (-.09, 0, .09)]; bx(-.13, .13, -.508, -.5, -.1, .12, 'pcb', .001); [bx(-.1 + .05 * k, -.07 + .05 * k, -.522, -.508, .0, .05, 'plastic', .002) for k in range(5)]; [cy(-.53, -.508, .012, 'dsteel', -.09 + .045 * k, -.05, seg=12) for k in range(5)]; [pipe([(s * .1, -.5, -.14), (s * .1, -.55, -.14), (s * .1, -.55, -.165)], .006, 'plastic', .01, 6) for s in (-1, 1)]
        with part(lab.replace('power modules', 'cold plates'), 'Water flows through these plates and carries the heat away.', order=4, inst=inst, ex=(0, -.7, 0)): bx(-.15, .15, -.41, -.37, -.16, .16, 'alu', .004); [cyl((x, -.39, .16), (x, -.39, .2), .012, 'brass', seg=12) for x in (-.1, .1)]
        with part(lab.replace('power modules', 'laminated busbars'), 'Flat, layered conductors with very low inductance, for fast switching.', order=5, inst=[(mid[key] + p[0], 0, 0) for p in PH], ex=(0, -.25, 0)): bx(-.13, .13, -.33, -.325, .35, 1.66, 'copper', .001); bx(-.14, .14, -.324, -.32, .34, 1.67, 'epoxy', 0); bx(-.13, .13, -.319, -.314, .35, 1.66, 'copper', .001)
    with part('DC link capacitors', 'Store energy between the two converters and smooth the direct voltage.', order=3, inst=[(x, -.36, z) for z in (.35, .8, 1.25, 1.7) for x in (-.42, -.21, 0, .21, .42)], ex=(0, -1.25, 0)): cz(-.0, .3, .085, 'alu', seg=36, ch=.01); cz(.3, .312, .08, 'plastic', seg=32); [cz(.312, .345, .014, 'copper', x, 0, seg=14) for x in (-.035, .035)]
    with part('DC busbars', 'Join both converters and the capacitors.', (0, .0, 1.5), 5): [bx(-1.75, 1.75, -.12 + .06 * k, -.108 + .06 * k, 1.95, 2.07, 'copper', .002) for k in range(2)]; [bx(-1.7, -1.6, -.124 + .06 * k, -.104 + .06 * k, 1.945, 2.075, c, .001) for k, c in enumerate(('cred', 'cblue'))]
    with part('Capacitor shelves', 'Carry the capacitors.', (0, -.55, 0), 5): [bx(-.55, .55, -.5, -.2, z - .012, z, 'galv', .002) for z in (.35, .8, 1.25, 1.7)]; [bx(s * .55 - .01, s * .55 + .01, -.5, -.2, .2, 2.0, 'galv', .002) for s in (-1, 1)]
    with part('Line reactors', 'Iron-core coils that smooth the current on the grid side.', order=4, inst=[(mid['grid'], .25, 0), (mid['mach'], .25, 0)], ex=(0, 1.0, 0)):
        for x in (-.32, 0, .32): bx(x - .06, x + .06, -.09, .09, .2, .75, 'lam', .003); lathe([(.24, .1), (.24, .15), (.71, .15), (.71, .1)], 'enamel', (x, 0, 0), 'z', 36, ch=.012); cz(.71, .8, .014, 'copper', x, -.13, seg=12)
        bx(-.4, .4, -.09, .09, .14, .2, 'lam', .003); bx(-.4, .4, -.09, .09, .75, .81, 'lam', .003)
    with part('Harmonic filter capacitors', 'Remove the fast switching ripple from the supply.', order=4, inst=[(mid['grid'] + x, .28, 0) for x in (-.36, -.18, 0, .18, .36)], ex=(0, 1.0, .5)): bx(-.07, .07, -.1, .1, 1.0, 1.35, 'lgrey', .01); [insulator((q, 0, 1.35), 'z', .014, .06, 'ceramic', 3) for q in (-.04, 0, .04)]
    with part('Isolating switches', 'Separate the converter from the machine and the switchboard.', order=4, inst=[(mid['grid'], .3, 0), (mid['mach'], .3, 0)], ex=(0, 1.0, 1.0)): bx(-.4, .4, .02, .06, 1.55, 1.95, 'galv', .003); [insulator((x, .02, z), '-y', .035, .1) for x in (-.27, 0, .27) for z in (1.62, 1.88)]; [bx(x - .02, x + .02, -.1, -.085, 1.6, 1.9, 'copper', .002) for x in (-.27, 0, .27)]; cx(-.38, .38, .012, 'steel', y=-.14, z=1.75)
    with part('Control electronics', 'Computer boards that time the switching thousands of times per second.', (0, -1.1, .1), 3):
        bx(-2.54, -1.86, -.3, -.29, .2, 2.05, 'galv', .003); bx(-2.48, -1.92, -.46, -.3, 1.45, 1.85, 'dark', .005); [bx(-2.46 + .067 * k, -2.4 + .067 * k, -.468, -.46, 1.47, 1.83, 'gplastic', .001) for k in range(8)]; [lamp((-2.43 + .067 * k, -.468, 1.8), '-y', .004, 'lens_g') for k in range(8)]; [bx(-2.48 + .05 * k, -2.435 + .05 * k, -.37, -.3, 1.2, 1.3, 'wplastic', .002) for k in range(11)]; [bx(-2.48 + .02 * k, -2.465 + .02 * k, -.35, -.3, z, z + .07, 'wplastic' if k % 6 else 'cblue', .001) for k in range(28) for z in (.95, .6)]; [bx(-2.5, -1.9, -.35, -.3, z, z + .05, 'gplastic', .003) for z in (1.35, 1.08, .75, .45)]; bx(-2.45, -2.15, -.42, -.3, .25, .42, 'galv', .003)
    with moved(0, 0, 0):
        with part('Water cooling pumps', 'Two pumps, one in reserve, circulate very pure water through the power modules.', order=3, inst=[(2.02, -.1, .2), (2.38, -.1, .2)], ex=(.0, -1.2, 0)): lathe([(0, 0), (0, .1), (.09, .1), (.09, 0)], 'stainless', d='z', seg=32); cz(.09, .16, .06, 'castgrey'); cz(.16, .38, .08, 'blue', seg=32); cz(.38, .42, .075, 'blue', seg=32); cyl((0, 0, .045), (0, -.16, .045), .03, 'stainless'); flange((0, -.16, .045), 'y', .05, 'stainless', n=4)
        with part('Heat exchanger', 'Gives the heat to the ship cooling water.', (1.4, 0, -.1), 3): [bx(2.0 + .012 * k, 2.008 + .012 * k, .15, .45, .25, 1.05, 'stainless', .001) for k in range(28)]; [bx(x - .012, x + .012, .11, .49, .2, 1.12, 'blue', .004) for x in (1.98, 2.36)]; [cx(1.95, 2.42, .01, 'steel', y=y, z=z, seg=8) for y in (.13, .47) for z in (.35, .65, .95)]; [cx(2.37, 2.46, .035, 'stainless', y=y, z=z) for y in (.22, .38) for z in (.33, .97)]
        with part('Deioniser and expansion tank', 'Keep the cooling water pure, so it does not conduct electricity.', (1.4, 0, .9), 3): cz(1.3, 1.75, .09, 'white', 2.05, .2, seg=32, ch=.02); cz(1.75, 1.82, .05, 'plastic', 2.05, .2); lathe([(1.3, 0), (1.32, .08), (1.4, .13), (1.75, .13), (1.83, .08), (1.85, 0)], 'blue', (2.38, .2, 0), 'z', 32, ch=0)
        with part('Cooling pipes', 'Stainless headers and hoses.', (0, -.35, -.9), 4): [pipe([(2.02 + .36 * k, -.26, .245), (2.02 + .36 * k, -.26, .15 + .0), (-1.6, -.26, .15 + .0)], .022, 'stainless', .06, 12) for k in range(1)]; pipe([(2.3, -.2, 1.85), (2.3, -.24, 1.88), (-1.6, -.24, 1.88)], .022, 'stainless', .04, 12)
    with part('Roof fans', 'Remove the remaining heat from the cabinets.', order=1, inst=[(x, 0, h + .016) for x in mid.values()], ex=(0, 0, 1.6)): bx(-.3, .3, -.3, .3, 0, .14, 'lgrey', .01); [bx(-.2, .2, s * .3 - .004, s * .3 + .004, .03 + .025 * k, .042 + .025 * k, 'black', 0) for s in (-1, 1) for k in range(4)]; [bx(s * .3 - .004, s * .3 + .004, -.2, .2, .03 + .025 * k, .042 + .025 * k, 'black', 0) for s in (-1, 1) for k in range(4)]; boltgrid((0, 0, .14), 'z', (-.27, .27), (-.27, .27), .008)

@model('transformer', 'Dry-type transformer', 'Switchboards and power conversion')
def transformer():
    X3 = (-.76, 0, .76); zc0, zc1 = .5, 1.62; I = [(x, 0, 0) for x in X3]; corners = (PI / 4, 3 * PI / 4, 5 * PI / 4, 7 * PI / 4)
    with part('Base frame', 'Carries the core on rubber pads.', (0, 0, -.35), 7):
        for s in (-1, 1): y = s * .42; prism([(y - .05, .08), (y + .05, .08), (y + .05, .09), (y + .008, .092), (y + .008, .188), (y + .05, .19), (y + .05, .2), (y - .05, .2), (y - .05, .19), (y - .008, .188), (y - .008, .092), (y - .05, .09)], -1.38, 1.38, 'dark', 'x', ch=.0015); [bx(x - .004, x + .004, y - .046, y + .046, .09, .19, 'dark', .001) for x in (-1.3, -.95, 0, .95, 1.3)]
        for x in (-1.3, 0, 1.3): prism([(x - .05, .02), (x + .05, .02), (x + .05, .08), (x + .042, .08), (x + .042, .028), (x - .042, .028), (x - .042, .08), (x - .05, .08)], -.8, .8, 'dark', 'y', ch=.0015); [bolt((x + d, s * .42 + e, .09), 'z', .012) for s in (-1, 1) for d in (-.026, .026) for e in (-.03, .03)]
        [bead([(x - .05, s * .42 + e * .051, .08), (x + .05, s * .42 + e * .051, .08)], .004, 'dark') for x in (-1.3, 0, 1.3) for s in (-1, 1) for e in (-1, 1)]
        bx(1.18, 1.26, -.48, -.47, .1, .18, 'stainless', .002); bolt((1.22, -.48, .14), '-y', .014, 'brass')
    with part('Rubber pads', 'Reduce the humming noise that reaches the deck.', order=6, inst=[(x, y, .2) for x in (-.95, 0, .95) for y in (-.42, .42)], ex=(0, 0, -.16)): anti_vib((0, 0, 0), .05, .06)
    # The core is a stack of sheets: each packet stands for a few dozen of them. Its section is stepped, to fill the round coil.
    def stack(draw, w0, half):
        n = 13
        for i in range(n): y = -half + 2 * half * (i + .5) / n; t = half / n * .93; w = math.sqrt(max(0, 1 - (y / (half * 1.12)) ** 2)) * w0; draw(y - t, y + t, round(w / .012) * .012)
    def yoke(z0, up): return lambda a, b, w: bx(-.76 - w, .76 + w, a, b, z0 if up else z0 + .28 - w * 1.4, z0 + w * 1.4 if up else z0 + .28, 'lam', .0015)
    with part('Core, lower yoke and legs', 'Thin sheets of silicon steel guide the magnetic field through all three windings.', (0, 0, 0), 8):
        stack(yoke(.3, False), .2, .19)
        for x in X3: stack(lambda a, b, w: bx(x - w, x + w, a, b, .575, 1.755, 'lam', .0015), .2, .19); [lathe([(z, .2045), (z, .2075), (z + .03, .2075), (z + .03, .2045)], 'tape', (x, 0, 0), 'z', 40, ch=0) for z in (.64, 1.68)]
    with part('Core, upper yoke', 'Fitted after the windings are slid over the legs.', (0, 0, 1.5), 3): stack(yoke(1.76, True), .2, .19)
    def clamp(z0, z1, lift):
        for s in (-1, 1):
            y = s * .235; q = lambda pts: [(y + s * u, v) for u, v in pts]
            prism(q([(-.02, z0), (.055, z0), (.055, z0 + .01), (-.01, z0 + .012), (-.01, z1 - .012), (.055, z1 - .01), (.055, z1), (-.02, z1)]), -1.05, 1.05, 'dark', 'x', ch=.0015)
            for x in (-.95, -.38, .38, .95): zm = (z0 + z1) / 2; cy(min(y - s * .01, y + s * .012), max(y - s * .01, y + s * .012), .03, 'epoxy', x, zm, seg=18); bolt((x, y + s * .012, zm), 'y' if s > 0 else '-y', .017)
            for x in (-.66, 0, .66): bx(x - .004, x + .004, min(y, y + s * .05), max(y, y + s * .05), z0 + .008, z1 - .008, 'dark', .001); bead([(x + .006, y - s * .008, z0 + .012), (x + .006, y - s * .008, z1 - .012)], .003, 'dark')
            if lift: [lug((x, y + s * .02, z1), 'y', .055, .085, .014, 'dark') for x in (-.9, .9)]
    with part('Yoke clamps, lower', 'Steel beams that press the core sheets together.', (0, 0, 0), 7):
        clamp(.3, .5, False)
        for x in (-.95, 0, .95): bx(x - .06, x + .06, -.45, .45, .26, .3, 'dark', .003); [bolt((x, s * .4, .3), 'z', .015) for s in (-1, 1)]
    with part('Yoke clamps, upper', 'With lifting eyes.', (0, 0, 1.85), 2): clamp(1.78, 1.98, True)
    with part('Low-voltage windings', 'Copper foil. This is the 440 V side, which carries the high current.', order=5, inst=I, ex=(0, 0, .38)):
        # Foil and insulation in turn: seen at the ends as thin rings
        n = 9; r0, r1 = .216, .278; t = (r1 - r0) / n
        for i in range(n):
            m = 'copper' if i % 2 == 0 else 'tape'; h = 0 if m == 'tape' else .014; lathe([(zc0 + h, r0 + t * i), (zc0 + h, r0 + t * (i + 1)), (zc1 - h, r0 + t * (i + 1)), (zc1 - h, r0 + t * i)], m, d='z', seg=64, ch=0)
        for z in (zc0 + .02, zc1 - .065): lathe([(z, .278), (z, .2815), (z + .045, .2815), (z + .045, .278)], 'tape', d='z', seg=64, ch=.0008)
        [bx(-.055, .055, .273, .289, zc0 - .055, zc1 + .04, 'copper', .002)]; bx(-.055, .055, .284, .29, zc1 - .09, zc1 + .055, 'copper', .0015); [bolt((x, .29, zc1 + .02), 'y', .007) for x in (-.03, .03)]
    with part('High-voltage windings', 'The 6.6 kV side, cast in epoxy resin that keeps out moisture and does not feed a fire.', order=4, inst=I, ex=(0, 0, 1.0)):
        lathe([(zc0, .315), (zc0, .345), (zc1, .345), (zc1, .315)], 'resin', d='z', seg=64, ch=.003); m = 8; a, b = zc0 + .055, zc1 - .055; p = (b - a) / m
        for z in (zc0, zc1 - .06): lathe([(z, .343), (z, .373), (z + .06, .373), (z + .06, .343)], 'resin', d='z', seg=64, ch=.012)
        for i in range(m): coil(a + p * i + p * .07, a + p * (i + 1) - p * .07, .343, .3635, 'enamel', 7, seg=64, deep=.8); [lathe([(z - p * .055, .343), (z - p * .055, .3675), (z + p * .055, .3675), (z + p * .055, .343)], 'resin', d='z', seg=64, ch=.002) for z in (a + p * i,) if i]
        prism(rrect(.2, .74, .03, 0, 1.06, 4), -.425, -.35, 'resin', 'y', ch=.008)
        for z in (.78, 1.34): cy(-.46, -.425, .02, 'resin', 0, z, seg=20, ch=.003); cy(-.472, -.46, .013, 'brass', 0, z, seg=16); bolt((0, -.472, z), '-y', .008, 'brass')
        for i in range(5):
            for x in (-.045, .045): z = .94 + .06 * i; cy(-.44, -.425, .014, 'brass', x, z, seg=14, ch=.001); bolt((x, -.44, z), '-y', .0065, 'brass')
        prism(rrect(.11, .022, .01, 0, 1.06, 3), -.4445, -.4405, 'copper', 'y', ch=.0008); decal((.0, -.4255, 1.275), '-y', .1, .04, 'wide:1 2 3 4 5'); [torus((0, 0, z), 'z', .371, .0035, 'resin', 64, 6) for z in (zc0 + .03, zc1 - .03)]
    with part('Winding spacers', 'Rubber blocks that hold the windings centred on the core.', order=5, inst=I, ex=(0, 0, 1.24)):
        for a in corners:
            with at(rz=math.degrees(a)): bx(.225, .385, -.032, .032, zc1 + .012, zc1 + .07, 'rubber', .006); bx(.28, .316, -.028, .028, zc1 - .03, zc1 + .02, 'rubber', .004); bx(.235, .375, -.026, .026, zc1 + .07, zc1 + .076, 'galv', .001)
    with part('Lower winding supports', 'Carry the weight of the windings.', order=6, inst=I, ex=(0, 0, .12)):
        for a in corners:
            with at(rz=math.degrees(a)): bx(.225, .385, -.032, .032, zc0 - .05, zc0 - .002, 'rubber', .006); bx(.28, .316, -.028, .028, zc0 - .005, zc0 + .03, 'rubber', .004)
    with part('Delta links', 'Bars that join the three high-voltage windings in a triangle.', (0, -.17, 1.0), 4):
        for i in range(2): a, b = V((X3[i], -.492, 1.34)), V((X3[i + 1], -.492, .78)); d = (b - a).normalized(); cyl(a + d * .055, b - d * .055, .011, 'cred', seg=14); cablelug(a, d, .03, 'copper', 'y'); cablelug(b, -d, .03, 'copper', 'y')
        pipe([(X3[2] + .05, -.492, 1.34), (X3[2] + .36, -.5, 1.34), (X3[2] + .36, -.57, .62), (X3[0] - .0, -.57, .62), (X3[0], -.51, .735)], .011, 'cred', .06, 14); cablelug((X3[2], -.492, 1.34), 'x', .03, 'copper', 'y'); [cy(-.57, -.47, .01, 'epoxy', x, .62, seg=12) or torus((x, -.57, .62), 'x', .0125, .003, 'cblack', 12, 6) for x in (-.38, .38)]
    with part('High-voltage terminals', 'Where the 6.6 kV cables are bolted on.', order=2, inst=I, ex=(0, -.2, 1.35)):
        cz(1.98, 1.992, .055, 'galv', 0, -.26, seg=24); insulator((0, -.26, 1.99), 'z', .045, .15); cz(2.14, 2.152, .03, 'brass', 0, -.26, seg=20); bx(-.02, .02, -.34, -.235, 2.152, 2.16, 'copper', .001); bolt((0, -.26, 2.16), 'z', .01); [bolt((x, -.318, 2.16), 'z', .006) for x in (-.0,)]
        cablelug((0, -.32, 2.166), '-y', .028, 'copper', 'z'); pipe([(0, -.38, 2.167), (0, -.505, 2.167), (0, -.505, 1.41)], .011, 'cred', .07, 12); cablelug((0, -.505, 1.34), 'z', .028, 'copper', 'y')
    with part('Low-voltage busbars', 'Heavy copper bars to the 440 V switchboard.', (0, .38, 0), 3):
        for x in X3: bx(x - .05, x + .05, .32, .335, zc1 - .06, 2.12, 'copper', .002); [bolt((x + dx, .335, z), 'y', .011) for dx in (-.026, .026) for z in (2.02, 2.08, zc1 - .035, zc1 + .015)]; bx(x - .051, x + .051, .319, .336, 1.74, 1.82, ('cred', 'cyellow', 'cblue')[X3.index(x)], .001)
        for k in range(2): bx(-.95, .95, .343 + .016 * k, .351 + .016 * k, .42, .52, 'copper', .0015)
        [bolt((x + dx, .367, .47), 'y', .011) for x in X3 for dx in (-.03, .03)]; [insulator((x, .3, .47), 'y', .028, .043, 'epoxy', 2) for x in (-.38, .38)]
    with part('Temperature sensors and relay', 'Measure the winding temperature, start the fans and trip if it gets too hot.', (.42, -.3, .1), 1):
        bx(1.12, 1.18, -.2, .1, 1.05, 1.4, 'gplastic', .006); bx(1.18, 1.186, -.17, .07, 1.17, 1.37, 'plastic', .002); decal((1.186, -.05, 1.285), 'x', .19, .12, 'hmi'); [button((1.186, -.13 + .04 * k, 1.195), 'x', .007, c) for k, c in enumerate(('lgrey', 'lgrey', 'blue', 'red'))]; [gland((1.15, y, 1.05), '-z', .012, 'plastic') for y in (-.13, -.05, .03)]
        [bolt((1.18, y, z), 'x', .004) for y in (-.185, .085) for z in (1.07, 1.385)]; loom([(1.15, -.05, 1.05), (1.15, -.05, .98), (1.09, .0, .98), (1.09, .1, 1.72), (.95, .3, 1.735), (-.6, .3, 1.735)], 3, .0042, ('cblue', 'cwhite', 'cblue'), .16)
        [pipe([(x + .12, .3, 1.735), (x + .1, .28, 1.71), (x + .1, .275, 1.6)], .0042, 'cblue', .02, 6) for x in X3]
    with part('Cooling fans', 'Blow air up between the windings at high load.', order=5, inst=[(x, y, .36) for x in X3 for y in (-.42, .42)], exi=lambda i: (0, (-.28, .28)[i % 2], -.12)):
        [lathe([(x, .012), (x, .052), (x + .004, .052), (x + .004, .012)], 'galv', seg=28, ch=0) for x in (-.24, -.08, .08, .236)]
        for i in range(24): a = 2 * PI * i / 24; u = V((0, math.cos(a), math.sin(a))); w = V((0, math.cos(a + .35), math.sin(a + .35))); add([V((x, 0, 0)) + q for x in (-.24, .24) for q in (u * .051, w * .038, w * .037, u * .049)], [[0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]], 'galv')
        cx(-.24, .24, .008, 'steel', seg=10); lathe([(.245, .0), (.245, .046), (.33, .046), (.345, .03), (.36, .03), (.36, 0)], 'black', seg=28, ch=.003); [cx(.262 + .014 * k, .267 + .014 * k, .0485, 'black', seg=28, ch=0) for k in range(5)]
        prism([(-.062, -.05), (-.058, -.05), (-.058, .056), (.05, .056), (.05, .06), (-.062, .06)], -.25, .25, 'galv', 'x', ch=0); [bx(x - .003, x + .003, -.062, .055, -.05, .06, 'galv', .001) for x in (-.25, .25)]; bx(-.2, .2, -.02, .02, .058, .09, 'galv', .002)
        loom([(.36, 0, 0), (.375, 0, 0), (.375, 0, -.06)], 3, .003, ('cblack', 'cblue', 'cred'), 0)
    # Enclosure
    for s, lab in ((-1, 'front'), (1, 'back')):
        with part(f'Enclosure panels, {lab}', 'Ventilated housing that keeps people away from live parts.', order=0, inst=[(-.7, 0, 0), (.7, 0, 0)], ex=(1.5, -1.0, 0) if s < 0 else (0, 1.0, 0), case=True):
            with at(rz=0 if s < 0 else 180):
                y = -.85; panel(-.69, .69, .12, 2.42, y, 'lgrey', .002, .028, holes=slots(-.5, .5, .24, .62, 4, .034, .013) + slots(-.5, .5, 1.94, 2.3, 4, .034, .013)); [bx(-.52, .52, y + .004, y + .0055, z0, z1, 'galv', 0) for z0, z1 in ((.22, .64), (1.92, 2.32))]
                [bx(x - .02, x + .02, y + .002, y + .022, .16, 2.38, 'lgrey', .002) for x in (-.36, .36)]
                for q in (-.58, .58): bow((q, y, 1.1), (q, y, 1.28), '-y', .017, .006, 'plastic')
                for q in (-.655, .655):
                    for z in (.2, .75, 1.3, 1.85, 2.34): cy(y - .004, y, .011, 'steel', q, z, seg=16, ch=.001); bx(q - .007, q + .007, y - .0046, y - .0036, z - .0012, z + .0012, 'black', 0)
                decal((0, y - .0004, 1.52), '-y', .2, .2, 'hv'); decal((0, y - .0004, 1.37), '-y', .3, .07, 'wide:6600 V')
                if s > 0: pass
    with part('Enclosure ends', 'Bolted side panels.', order=0, inst=[(-1.4, 0, 0), (1.4, 0, 0)], exi=lambda i: ((-.85, .85)[i], 0, 0), case=True):
        # The same panel fits both ends, so it is folded both ways
        prism(rrect(1.66, 2.3, .004, 0, 1.27, 2), -.0012, .0012, 'lgrey', 'x', slots(-.6, .6, .24, .52, 4, .034, .013) + slots(-.6, .6, 2.02, 2.3, 4, .034, .013), ch=.0006)
        for y in (-.829, .829): bx(-.01, .01, y - .001, y + .001, .125, 2.415, 'lgrey', .0005)
        for z in (.121, 2.419): bx(-.01, .01, -.828, .828, z - .001, z + .001, 'lgrey', .0005)
        for s in (-1, 1): [bolt((s * .0012, y, z), 'x' if s > 0 else '-x', .006) for y in (-.79, .79) for z in (.2, .75, 1.3, 1.85, 2.34)]; [bx(min(s * .001, s * .009), max(s * .001, s * .009), y - .02, y + .02, .6, 1.95, 'lgrey', .001) for y in (-.28, .28)]
    with part('Enclosure roof', 'Open at the edges to let warm air out.', (0, 0, 2.05), 0, case=True):
        bx(-1.43, 1.43, -.87, .87, 2.487, 2.49, 'lgrey', .001); [bx(-1.43, 1.43, s * .87 - .0015, s * .87 + .0015, 2.46, 2.489, 'lgrey', .0006) for s in (-1, 1)]; [bx(s * 1.43 - .0015, s * 1.43 + .0015, -.87, .87, 2.46, 2.489, 'lgrey', .0006) for s in (-1, 1)]
        [bx(-1.36, 1.36, s * .8 - .02, s * .8 + .02, 2.42, 2.487, 'galv', .002) for s in (-1, 1)]; [bx(s * 1.34 - .02, s * 1.34 + .02, -.78, .78, 2.42, 2.487, 'galv', .002) for s in (-1, 1)]; [bx(x - .02, x + .02, -.78, .78, 2.47, 2.487, 'galv', .001) for x in (-.68, 0, .68)]
        [eyebolt((x, y, 2.49), .025) for x in (-1.2, 1.2) for y in (-.6, .6)]; [bolt((x, y, 2.49), 'z', .007) for x in (-1.34, -.68, 0, .68, 1.34) for y in (-.8, .8)]
    with part('Enclosure posts', 'Corner posts that carry the panels.', (0, 0, 0), 9):
        for x in (-1.36, 1.36):
            for y in (-.8, .8): u, v = (1 if x < 0 else -1), (1 if y < 0 else -1); prism([(x - u * .025, y - v * .025), (x + u * .025, y - v * .025), (x + u * .025, y - v * .022), (x - u * .022, y - v * .022), (x - u * .022, y + v * .025), (x - u * .025, y + v * .025)], .1, 2.42, 'galv', 'z', ch=0); [bx(x - .03, x + .03, y - .03, y + .03, z, z + .006, 'galv', .001) for z in (.1, 2.41)]
        for y in (-.8, .8): prism([(-.025, y - .02), (.025, y - .02), (.025, y - .017), (.003, y - .017), (.003, y + .02), (-.003, y + .02), (-.003, y - .017), (-.025, y - .017)], .1, 2.42, 'galv', 'z', ch=0)

@model('reefer_board', 'Reefer container socket board', 'Switchboards and power conversion')
def reefer_board():
    y0, y1, h = -.4, .4, 2.2; posts = [-1.6, -.9, .35, 1.6]; S_ = [(-.62 + .31 * i, 0, z) for i in range(4) for z in (1.72, 1.2, .68)]; S_ = [(x - .12, 0, z) for x, _, z in S_] + [(x + 1.13, 0, z) for x, _, z in S_]; stain = 'stainless'
    shell(-1.6, 1.6, y0, y1, h, posts, 'stainless', back=1.4, roof='stainless')
    with part('Incomer door', 'Main breaker with voltage and current meters.', (0, -1.7, .0), 1): door(-1.6, -.9, .11, h - .02, y0, stain, vent=(.05, .18)); f = y0 - .0225; [bx(-1.25 + k * .13 - .055, -1.25 + k * .13 + .055, f - .014, f, 1.8, 1.93, 'plastic', .003) or decal((-1.25 + k * .13, f - .014, 1.865), '-y', .1, .118, 'meter') for k in (-1, 1)]; [lamp((-1.4 + .1 * k, f, 1.65), '-y', .013, c) for k, c in enumerate(('lens_g', 'lens_r', 'lens_a', 'lens_w'))]; decal((-1.25, f, 2.04), '-y', .45, .07, 'text:REEFER SUPPLY'); cy(f - .015, f, .04, 'plastic', -1.25, 1.3); bx(-1.262, -1.238, f - .05, f - .015, 1.25, 1.35, 'red', .005)
    with part('Socket panels', 'Weatherproof front with one socket and switch for each container.', order=1, inst=[(-.275, 0, 0), (.975, 0, 0)], ex=(0, -1.25, 0)): prism(rect(1.243, 2.07, 0, 1.145), y0 - .02, y0, stain, 'y', [circ(.062, 28, -.465 + .31 * i, z) for i in range(4) for z in (1.68, 1.16, .64)], ch=.003)
    with part('Container sockets', 'Four-pole 32 A sockets. The red colour stands for 380 to 480 V.', order=1, inst=S_, ex=(0, -2.1, 0)):
        with at(y=y0 - .02, z=-.04, rx=-20): cy(-.1, .02, .055, 'red', seg=32, ri=.042); cy(-.025, .0, .042, 'plastic', seg=28); [cy(-.028, -.024, .0075, 'brass', .024 * math.cos(a), .024 * math.sin(a), seg=10) for a in (0, PI / 2, PI, 3 * PI / 2)]; bx(-.075, .075, .0, .02, -.075, .075, 'gplastic', .008); torus((0, -.1, 0), 'y', .053, .006, 'red', 32, 6)
    with part('Socket covers', 'Spring-loaded lids that keep out sea water.', order=0, inst=S_, ex=(0, -2.6, .06)):
        with at(y=y0 - .02, z=-.04, rx=-20):
            with at(y=-.09, z=.06, rx=-68): cy(-.018, .0, .062, 'red', 0, -.06, seg=32, ch=.005); cx(-.03, .03, .007, 'steel', z=.0, seg=10)
    with part('Socket switches', 'Interlocked: the plug can only be removed with the power off.', order=0, inst=S_, ex=(0, -2.1, .0)): f = y0 - .02; bx(-.05, .05, f - .02, f, .1, .2, 'gplastic', .005); cy(f - .032, f - .02, .028, 'plastic', 0, .15, seg=24); bx(-.007, .007, f - .055, f - .032, .118, .182, 'red', .003); lamp((.075, f, .15), '-y', .009, 'lens_g'); 
    with part('Feeder breakers', 'One breaker with earth-leakage protection for each socket.', order=3, inst=S_, ex=(0, -.75, 0)): mccb(0, y0 + .12, 0, 1.0); bx(-.052, .052, y0 + .12, y0 + .2, -.15, -.085, 'gplastic', .004); cy(y0 + .115, y0 + .12, .009, 'corange', .0, -.115, seg=12)
    with part('Mounting plates', 'Hold the feeder breakers.', order=4, inst=[(-.275, 0, 0), (.975, 0, 0)], ex=(0, -.35, 0)): bx(-.58, .58, y0 + .21, y0 + .22, .3, 2.0, 'galv', .003)
    with part('Main breaker', 'Protects the whole board. It comes from the reefer transformer.', (0, -.95, 0), 3): bx(-1.42, -1.08, -.3, -.1, 1.05, 1.55, 'plastic', .01); bx(-1.38, -1.12, -.33, -.3, 1.15, 1.45, 'plastic', .008); bx(-1.27, -1.23, -.38, -.33, 1.27, 1.33, 'black', .004); [bx(-1.36 + .11 * k - .035, -1.36 + .11 * k + .035, -.2, -.185, z, z + .1, 'copper', .002) for k in range(3) for z in (.96, 1.54)]
    with part('Main busbars', 'Share the power out over the feeders.', (0, .5, 1.1), 6): [bx(-1.5, 1.52, .0 + .08 * k, .01 + .08 * k, 2.02, 2.1, 'copper', .002) for k in range(3)]; [bx(-1.36 + .11 * k - .035, -1.36 + .11 * k + .035, -.2, -.185, 1.64, 2.03, 'copper', .002) or bx(-1.36 + .11 * k - .035, -1.36 + .11 * k + .035, -.2, .01 + .08 * k, 2.02, 2.03, 'copper', .002) for k in range(3)]
    with part('Vertical busbars', 'Feed the rows of breakers.', order=5, inst=[(-.275, 0, 0), (.975, 0, 0)], ex=(0, .5, .2)): [bx(q - .015, q + .015, -.14, -.132, .4, 2.04, 'copper', .001) or bx(q - .015, q + .015, -.14, .01 + .08 * k, 2.03, 2.04, 'copper', .001) for k, q in enumerate((-.06, 0, .06))]
    with part('Monitoring unit', 'Reports the condition of each container to the bridge over the power cable.', (-.0, -1.2, -.6), 3): bx(-1.45, -1.05, -.3, -.2, .5, .75, 'plastic', .006); decal((-1.25, -.3, .64), '-y', .28, .15, 'hmi'); [lamp((-1.4 + .05 * k, -.3, .53), '-y', .005, 'lens_g') for k in range(7)]
    with part('Heaters', 'Small heaters prevent condensation on deck.', order=5, inst=[(-1.25, 0, 0), (-.275, 0, 0), (.975, 0, 0)], ex=(0, .9, -.4)): [bx(-.12 + .02 * k, -.112 + .02 * k, .15, .23, .18, .34, 'alu', .001) for k in range(13)]; bx(-.12, .13, .17, .21, .2, .32, 'alu', .003)
    with part('Cable glands', 'Watertight entries at the bottom.', (0, 1.1, -.9), 5): bx(-1.55, 1.55, .1, .34, .1, .108, 'stainless', .002); [gland((-1.4 + .2 * k, .22, .1), '-z', .02, 'brass', 'cblack', .16) for k in range(15)]

@model('distribution_board', '220 V distribution board', 'Switchboards and power conversion')
def distribution_board():
    y0, y1, h = -.25, .25, 2.0; posts = [-1.0, 0, 1.0]
    shell(-1.0, 1.0, y0, y1, h, posts, back=1.0, up=.7)
    with part('Doors', 'Hinged front doors with the circuit list.', order=1, inst=[(-.5, 0, 0), (.5, 0, 0)], ex=(0, -1.6, 0)): door(-.5, .5, .11, h - .02, y0, vent=(.03, .12)); decal((0, y0 - .0225, 1.75), '-y', .5, .1, 'text:220 V LIGHTING'); decal((0, y0 - .0225, 1.3), '-y', .3, .19, 'plate')
    rows = [1.5, 1.22, .94, .66]; R = [(x, 0, z) for x in (-.5, .5) for z in rows]
    with part('Inner covers', 'Leave only the switch levers within reach.', order=2, inst=[(-.5, 0, 0), (.5, 0, 0)], ex=(0, -1.15, 0)): prism(rect(.94, 1.8, 0, 1.03), y0 + .035, y0 + .042, 'lgrey', 'y', [rect(.76, .06, 0, z) for z in rows] + [rect(.14, .1, -.28, 1.77)], ch=0); [cy(y0 + .025, y0 + .035, .012, 'steel', x, z, seg=12) for x in (-.44, .44) for z in (.2, 1.0, 1.85)]
    with part('Circuit breakers', 'Small breakers, one per lighting or socket circuit.', order=3, inst=R, ex=(0, -.75, 0)):
        for k in range(21): x = -.36 + .036 * k; bx(x - .0172, x + .0172, -.19, -.12, -.045, .045, 'wplastic', .002); bx(x - .0172, x + .0172, -.205, -.19, -.024, .024, 'wplastic', .002); bx(x - .006, x + .006, -.222, -.205, .0, .014, 'black' if k % 7 else 'cblue', .002); bx(x - .011, x + .011, -.2055, -.205, -.02, -.012, 'cblue', 0)
    with part('Mounting rails', 'Standard 35 mm rails.', order=5, inst=R, ex=(0, -.4, 0)): bx(-.42, .42, -.118, -.112, -.0175, .0175, 'galv', .001); [bx(-.42, .42, -.12, -.112, s * .0155 - .002, s * .0155 + .002, 'galv', 0) for s in (-1, 1)]
    with part('Comb busbars', 'Feed a row of breakers from one bar.', order=4, inst=R, ex=(0, -.55, .1)): bx(-.38, .38, -.16, -.13, .052, .068, 'gplastic', .002); [bx(-.363 + .036 * k, -.357 + .036 * k, -.15, -.147, .04, .053, 'copper', 0) for k in range(21)]
    with part('Main switches', 'Turn off each half of the board.', order=3, inst=[(-.78, 0, 1.77), (.22, 0, 1.77)], ex=(0, -.75, .15)): mccb(0, y0 + .06, 0, 1.1)
    with part('Back plates', 'Carry all the components.', order=6, inst=[(-.5, 0, 0), (.5, 0, 0)], ex=(0, 0, 0)): bx(-.46, .46, -.11, -.1, .15, 1.93, 'galv', .003)
    with part('Wiring ducts', 'Slotted plastic channels for the wires.', order=5, inst=[(-.5, 0, 0), (.5, 0, 0)], ex=(0, -.2, 0)):
        for z in (1.64, 1.36, 1.08, .8, .5): bx(-.42, .42, -.16, -.112, z - .025, z + .025, 'gplastic', .002); [bx(-.41 + .03 * k, -.402 + .03 * k, -.161, -.13, z - .026, z + .026, 'dark', 0) for k in range(28)]
        [bx(s * .44 - .02, s * .44 + .02, -.16, -.112, .3, 1.9, 'gplastic', .002) for s in (-1, 1)]
    with part('Terminals', 'Outgoing cables are connected here.', order=4, inst=[(-.5, 0, 0), (.5, 0, 0)], ex=(0, -.75, -.25)): [bx(-.4 + .02 * k, -.382 + .02 * k, -.17, -.112, .33, .4, ('wplastic', 'cblue', 'cgreen')[k % 3], .001) for k in range(40)]
    with part('Insulation monitor', 'Raises an alarm if a circuit leaks current to the hull.', (0, -.95, .2), 3): bx(-.3, -.15, -.2, -.112, 1.72, 1.83, 'plastic', .004); decal((-.225, -.2, 1.79), '-y', .1, .05, 'hmi'); [lamp((-.27 + .045 * k, -.2, 1.74), '-y', .005, c) for k, c in enumerate(('lens_g', 'lens_a', 'lens_r'))]
    with part('Neutral and earth bars', 'Common connection points.', order=5, inst=[(-.5, 0, 0), (.5, 0, 0)], ex=(0, .5, -.4)): bx(-.4, .4, .05, .06, .2, .23, 'copper', .001); [cy(.03, .05, .007, 'brass', -.38 + .04 * k, .215, seg=8) for k in range(20)]; [bx(s * .38 - .012, s * .38 + .012, -.1, .05, .2, .23, 'epoxy', .003) for s in (-1, 1)]
    with part('Outgoing cables', 'Leave through the bottom.', order=6, inst=[(-.5, 0, 0), (.5, 0, 0)], ex=(0, 0, -.7)): [cz(-.12, .33, .009, 'cblack' if k % 3 else 'gplastic', -.38 + .04 * k, -.14, seg=10) for k in range(20)]

@model('battery_24v', '24 V emergency battery and charger', 'Generation and storage')
def battery_24v():
    with part('Battery rack', 'Acid-proof steel rack, fixed against the rolling of the ship.', (0, 0, 0), 9):
        [bx(x - .02, x + .02, y - .02, y + .02, 0, 1.28, 'lblue', .003) for x in (-.8, .1) for y in (-.3, .3)]; [bx(-.8, .1, y - .015, y + .015, z - .04, z, 'lblue', .003) for y in (-.3, .3) for z in (.14, .72)]; [bx(x - .02, x + .02, -.3, .3, z - .04, z, 'lblue', .003) for x in (-.8, -.35, .1) for z in (.14, .72)]; [bx(-.8, .1, y - .008, y + .008, z + .1, z + .13, 'lblue', .002) for y in (-.3, .3) for z in (.14, .72)]
    C = [(-.71 + .144 * i, y, z) for z in (.15, .73) for y in (-.14, .14) for i in range(6)]
    ex = lambda i: ((i % 6 - 2.5) * .06, (-.75 if i % 12 < 6 else .75), .35 if i >= 12 else -.05)
    with part('Cell containers', 'Clear plastic cases. The electrolyte level is visible.', order=2, inst=C, exi=ex): bx(-.066, .066, -.12, .12, 0, .3, 'gplastic', .006); bx(-.0665, .0665, -.1205, .1205, .22, .225, 'red', 0); bx(-.0665, .0665, -.1205, .1205, .26, .265, 'red', 0)
    with part('Cell lids', 'Sealed lids with vent plugs that stop sparks from entering.', order=1, inst=C, exi=lambda i: (ex(i)[0], ex(i)[1], ex(i)[2] + .3)): bx(-.067, .067, -.121, .121, .3, .32, 'plastic', .004); cz(.32, .345, .018, 'yellow', 0, 0, seg=18); [cz(.32, .328, .02, c, 0, y, seg=18) or cz(.328, .355, .011, 'brass', 0, y, seg=14) for y, c in ((-.08, 'cred'), (.08, 'cblue'))]
    with part('Plate packs', 'Positive and negative lead plates with separators between them.', order=3, inst=C, exi=lambda i: (ex(i)[0], ex(i)[1] * 1.9, ex(i)[2])): [bx(-.056 + .0125 * k, -.049 + .0125 * k, -.105, .105, .03, .25, 'castdark' if k % 2 else 'hot', .001) for k in range(9)]; [bx(-.05, .05, y - .01, y + .01, .25, .262, 'babbitt', .002) or cz(.262, .3, .01, 'babbitt', 0, y, seg=12) for y in (-.08, .08)]
    with part('Cell connectors', 'Insulated links that join the cells in series.', order=0, inst=[(0, 0, .0), (0, 0, .58)], exi=lambda i: (0, 0, (.95, 1.2)[i])):
        for y in (-.14, .14): [bx(-.71 + .144 * i - .012, -.71 + .144 * (i + 1) + .012, y + s * .08 - .012, y + s * .08 + .012, .505, .513, 'cred' if s < 0 else 'cblue', .002) for i in range(5) for s in ((-1,) if i % 2 else (1,))]
    with part('Battery cables', 'Fused cables to the charger cabinet.', (.0, -.6, .9), 1): [pipe([(.01, -.22 + .0 * k, 1.09 + .02 * k), (.13, -.22, 1.12 + .03 * k), (.18, -.2, 1.02 - .06 * k), (.24, -.2, 1.0 - .06 * k)], .011, c, .05, 10) for k, c in enumerate(('cred', 'cblue'))]
    with at(x=.5):
        with part('Charger cabinet', 'Two chargers: if one fails, the other keeps the battery full.', (1.0, 0, 0), 8): bx(-.3, .3, .33, .35, .08, 1.3, 'lgrey', .004); [bx(s * .29 - .01, s * .29 + .01, -.33, .35, .08, 1.3, 'lgrey', .004) for s in (-1, 1)]; bx(-.3, .3, -.33, .35, 1.28, 1.3, 'lgrey', .004); bx(-.3, .3, -.33, .35, .0, .08, 'dark', .004)
        with part('Charger door', 'Voltage, current and alarms.', (1.0, -1.2, 0), 1): door(-.3, .3, .09, 1.29, -.33, vent=(.06, .24)); f = -.3525; decal((0, f, 1.02), '-y', .3, .19, 'hmi'); [bx(s * .09 - .055, s * .09 + .055, f - .014, f, .72, .85, 'plastic', .003) or decal((s * .09, f - .014, .785), '-y', .1, .118, 'meter') for s in (-1, 1)]; [lamp((-.14 + .07 * k, f, .62), '-y', .011, c) for k, c in enumerate(('lens_g', 'lens_g', 'lens_a', 'lens_r'))]; decal((0, f, 1.2), '-y', .36, .06, 'text:24 V DC')
        with part('Charger transformers', 'Step 440 V down for the rectifiers.', order=3, inst=[(-.13, 0, 0), (.13, 0, 0)], ex=(1.0, -.65, -.1)): bx(-.09, .09, -.14, .02, .1, .28, 'lam', .003); bx(-.075, .075, -.17, .05, .135, .245, 'enamel', .014); [bx(-.095, .095, y - .008, y + .008, .09, .11, 'galv', .002) for y in (-.12, .0)]
        with part('Rectifier modules', 'Turn alternating current into direct current.', order=3, inst=[(-.13, 0, .45), (.13, 0, .45)], ex=(1.0, -.65, .1)): bx(-.1, .1, -.1, -.05, -.08, .12, 'alu', .003); [bx(-.1 + .0145 * k, -.095 + .0145 * k, -.05, .03, -.08, .12, 'alu', 0) for k in range(14)]; [cy(-.13, -.1, .02, 'dsteel', x, z, seg=6) for x in (-.05, .05) for z in (-.03, .06)]; bx(-.08, .08, -.112, -.105, .08, .11, 'pcb', .001)
        with part('Control boards', 'Hold the float and boost charging voltages.', (1.0, -.65, .35), 3): bx(-.25, .25, -.06, -.055, .68, .92, 'pcb', .001); [bx(-.22 + .07 * k, -.18 + .07 * k, -.075, -.06, .82, .86, 'plastic', .002) for k in range(7)]; [cy(-.09, -.06, .012, 'dsteel', -.2 + .06 * k, .74, seg=14) for k in range(8)]
        with part('DC output breakers', 'Protect the navigation, radio and alarm circuits.', (1.0, -.65, .65), 3): bx(-.27, .27, -.05, -.045, 1.0, 1.035, 'galv', .001); [bx(-.25 + .05 * k - .02, -.25 + .05 * k + .02, -.12, -.05, .97, 1.065, 'wplastic', .002) or bx(-.25 + .05 * k - .006, -.25 + .05 * k + .006, -.14, -.12, 1.02, 1.035, 'cblue', .001) for k in range(11)]

@model('battery_container', 'Battery energy storage container', 'Generation and storage')
def battery_container():
    L, W, H = 6.06, 2.44, 2.6; x0, x1 = -L / 2, L / 2; y0, y1 = -W / 2, W / 2
    corr = lambda n, a, b, d: [(a + (b - a) * (i + o) / n, d * k) for i in range(n) for o, k in ((0, 0), (.25, 0), (.4, 1), (.85, 1))]
    with part('Container frame', 'Twenty-foot steel frame with standard corner castings, so it is lifted like any container.', (0, 0, 0), 9):
        for x in (x0 + .08, x1 - .08):
            for y in (y0 + .08, y1 - .08): bx(x - .07, x + .07, y - .07, y + .07, .1, H - .1, 'dark', .008); [bx(x - .09 + (.01 if x < 0 else -.01), x + .09 + (.01 if x < 0 else -.01), y - .08, y + .08, z, z + .118, 'castdark', .01) for z in (0, H - .118)]
        for y in (y0 + .06, y1 - .06): bx(x0, x1, y - .06, y + .06, .02, .17, 'dark', .006); bx(x0, x1, y - .04, y + .04, H - .1, H - .02, 'dark', .006)
        for x in (x0 + .06, x1 - .06): bx(x - .06, x + .06, y0, y1, .02, .17, 'dark', .006); bx(x - .04, x + .04, y0, y1, H - .1, H - .02, 'dark', .006)
        bx(x0 + .05, x1 - .05, y0 + .05, y1 - .05, .14, .17, 'checker', .002); [bx(x - .03, x + .03, y0 + .1, y1 - .1, .04, .14, 'dark', .004) for x in [x0 + .5 * k for k in range(1, 12)]]
    with part('Side wall, back', 'Corrugated steel with fire-resistant insulation inside.', (0, 2.3, 0), 1):
        n = 20; p = [(x0 + .14 + (x1 - x0 - .28) * (i + o) / n, y1 - .045 + k * .03) for i in range(n) for o, k in ((0, 0), (.3, 0), (.42, 1), (.88, 1))] + [(x1 - .14, y1 - .045)]; prism(p + [(x, y - .008) for x, y in p[::-1]], .17, H - .1, 'white', 'z', ch=0); bx(x0 + .15, x1 - .15, y1 - .13, y1 - .06, .2, H - .12, 'foam', .01)
    with part('Side doors, front', 'Full-height doors give access to every rack.', order=1, inst=[(-2.42 + .968 * k, 0, 0) for k in range(6)], ex=(0, -2.4, 0)):
        bx(-.48, .48, y0 + .005, y0 + .05, .18, H - .11, 'white', .012); [cz(.25, H - .2, .014, 'galv', x, y0 - .01, seg=10) for x in (-.3, .3)]; [bx(x - .03, x + .03, y0 - .024, y0 + .005, z, z + .06, 'galv', .004) for x in (-.3, .3) for z in (.3, 1.2, 2.2)]; bx(-.3, -.12, y0 - .03, y0 - .018, 1.1, 1.13, 'galv', .004); decal((.05, y0 + .005, 1.75), '-y', .18, .18, 'hv')
    with part('Roof', 'Insulated roof with an explosion relief panel.', (0, 0, 2.2), 1): bx(x0 + .08, x1 - .08, y0 + .08, y1 - .08, H - .05, H - .02, 'white', .008); [bx(x - .04, x + .04, y0 + .15, y1 - .15, H - .02, H - .005, 'white', .004) for x in [x0 + .35 + .3 * k for k in range(18)]]; bx(-.6, .6, -.5, .5, H - .015, H + .01, 'yellow', .006); boltgrid((0, 0, H + .01), 'z', (-.45, 0, .45), (-.55, 0, .55), .012)
    RX = [-2.62 + .66 * k for k in range(6)]; racks = [(x, y, 0) for x in RX for y in (-.55, .55)]
    with part('Battery racks', 'Steel racks bolted to the floor. Each one can be switched off on its own.', order=5, inst=racks, exi=lambda i: (0, (-.55, .45)[i % 2], 0)): [bx(sx * .29 - .015, sx * .29 + .015, sy * .33 - .015, sy * .33 + .015, .17, 2.4, 'dark', .002) for sx in (-1, 1) for sy in (-1, 1)]; [bx(-.29, .29, sy * .33 - .01, sy * .33 + .01, z - .01, z, 'dark', .001) for sy in (-1, 1) for z in [.2 + .235 * k for k in range(10)]]
    mods = [(x, y, .205 + .235 * k) for x, y, _ in racks for k in range(9)]
    with part('Battery modules', 'Lithium iron phosphate modules, which are harder to ignite than other lithium types.', order=3, inst=mods, exi=lambda i: (0, (-1.35, 1.25)[(i // 9) % 2], 0)):
        bx(-.27, .27, -.3, .3, .0, .2, 'dark', .008); bx(-.272, .272, -.315, -.3, .005, .195, 'gplastic', .004); [cyl((x, -.315, .13), (x, -.35, .13), .016, c, seg=14) for x, c in ((-.2, 'corange'), (.2, 'cblack'))]; [bx(s * .1 - .035, s * .1 + .035, -.335, -.325, .04, .055, 'plastic', .002) for s in (-1, 1)]; lamp((0, -.315, .16), '-y', .006, 'lens_g'); decal((0, -.315, .1), '-y', .14, .07, 'plate')
    with part('Rack control units', 'Contactors, fuses and the battery management computer of each rack.', order=3, inst=racks, exi=lambda i: (0, (-1.35, 1.25)[i % 2], .35)): bx(-.27, .27, -.31, .3, 2.31, 2.42, 'blue', .006); decal((-.1, -.31, 2.365), '-y', .13, .07, 'hmi'); bx(.05, .1, -.325, -.31, 2.34, 2.39, 'red', .003); [lamp((.15 + .035 * k, -.31, 2.365), '-y', .007, c) for k, c in enumerate(('lens_g', 'lens_a', 'lens_r'))]
    with part('One module opened: cells', 'Each module holds prismatic cells pressed together in a frame.', (-1.6, -2.6, .6), 3): [bx(RX[0] - .25 + .042 * k, RX[0] - .213 + .042 * k, -.83, -.27, .7, .87, 'alu', .003) for k in range(12)]; [bx(RX[0] - .245 + .042 * k, RX[0] - .219 + .042 * k, -.72 + .3 * (k % 2), -.68 + .3 * (k % 2), .87, .876, 'copper', .001) for k in range(12)]
    with part('Liquid cooling unit', 'Chiller that keeps the cells near 25 °C.', (1.9, 0, 0), 3): 
        with at(x=2.55, y=.35): bx(-.36, .3, -.55, .6, .2, 1.25, 'lgrey', .012); [cy(-.56, -.55, .16, 'black', x, .95, seg=32) for x in (-.03,)]; [torus((-.03, -.562, .95), 'y', .04 * k, .004, 'steel', 28, 6) for k in range(1, 5)]; louvre(-.28, .22, .3, .68, -.55, 'lgrey')
    with part('Cooling pipes', 'Carry coolant to every rack.', (0, 0, 1.3), 4): [pipe([(2.2, .3 + .07 * k, 1.1 + .05 * k), (2.2 - .1, .0 + .07 * k, 2.46), (-2.85, .0 + .07 * k, 2.46)], .02, ('blue', 'red')[k], .08, 12) for k in range(2)]
    with part('Power converter', 'Turns battery direct current into 60 Hz power, and back again when charging.', (1.9, -1.2, 0), 2):
        with at(x=1.72, y=-.55): bx(-.42, .5, -.4, .4, .2, 2.3, 'lgrey', .01); decal((.04, -.4005, 1.75), '-y', .3, .19, 'hmi'); louvre(-.32, .4, .35, .9, -.4, 'lgrey'); estop((.35, -.4, 1.45), '-y', .025); [lamp((-.25 + .07 * k, -.4, 1.45), '-y', .012, c) for k, c in enumerate(('lens_g', 'lens_a', 'lens_r'))]
    with part('Fire suppression', 'Gas cylinders and heat, smoke and gas detectors.', (2.6, -.6, 0), 2):
        with at(x=2.62, y=-.75): [lathe([(.2, 0), (.2, .11), (1.35, .11), (1.47, .06), (1.5, .03), (1.6, .03), (1.6, 0)], 'red', (.0, .26 * k, 0), 'z', 32, ch=0) or cz(1.5, 1.6, .045, 'brass', 0, .26 * k) for k in range(2)]; pipe([(0, 0, 1.6), (0, 0, 2.4), (0, .26, 2.4), (0, .26, 1.6)], .016, 'red', .05, 10); [bx(-.14, .14, -.13, .39, z, z + .03, 'galv', .003) for z in (.6, 1.1)]
    with part('End panel, forward', 'Cable connection to the ship.', (2.4, 0, 0), 1): bx(x1 - .06, x1 - .02, y0 + .15, y1 - .15, .18, H - .11, 'white', .01); [gland((x1 - .02, -.6 + .15 * k, .4), 'x', .03, 'brass', 'cred', .18) for k in range(4)]; decal((x1 - .02, .3, 1.7), 'x', .3, .3, 'hv')
    with part('End panel, aft', 'Insulated end wall.', (-1.6, 0, 0), 1): bx(x0 + .02, x0 + .06, y0 + .15, y1 - .15, .18, H - .11, 'white', .01); [bx(x0 + .0, x0 + .02, y0 + .3 + .3 * k, y0 + .4 + .3 * k, .25, H - .2, 'white', .006) for k in range(7)]

@model('shore_connection', 'Shore power cable reel', 'Generation and storage')
def shore_connection():
    R = .98; za = 1.2
    with part('Base frame', 'Fixed to the deck.', (0, 0, -.5), 8): [bx(-1.4, 1.4, s * .72 - .07, s * .72 + .07, 0, .14, 'dark', .01) for s in (-1, 1)]; [bx(x - .06, x + .06, -.7, .7, .02, .13, 'dark', .008) for x in (-1.3, -.4, .5, 1.3)]; boltgrid((0, 0, .14), 'z', (-.72, .72), (-1.3, -.2, .75, 1.3), .025)
    for s, lab in ((-1, 'Reel support, slip-ring side'), (1, 'Reel support, drive side')):
        with part(lab, 'Carries one end of the reel shaft in a bearing.', (0, s * 1.3, 0), 5): prism([(-.55, .14), (.35, .14), (.05, za + .14), (-.25, za + .14)], s * .66 - .03, s * .66 + .03, 'grey', 'y', [[(-.3, .3), (.12, .3), (.0, .85), (-.18, .85)]], ch=.01); cy(s * .6, s * .76, .13, 'castgrey', -.1, za, ri=.06); bolts((-.1, s * .76, za), 'y' if s > 0 else '-y', .1, 6, .012)
    for s, lab in ((-1, 'Reel flange, slip-ring side'), (1, 'Reel flange, drive side')):
        with part(lab, 'Keeps the cable on the drum.', (0, s * .85, 0), 4):
            with at(x=-.1, z=za): torus((0, s * .45, 0), 'y', R, .025, 'galv', 64, 10); torus((0, s * .45, 0), 'y', .42, .018, 'galv', 48, 8); [cyl((.12 * math.cos(a), s * .45, .12 * math.sin(a)), (R * math.cos(a), s * .45, R * math.sin(a)), .018, 'galv', seg=10) for a in [k * PI / 8 for k in range(16)]]; cy(s * .45 - .02, s * .45 + .02, .16, 'galv')
    with part('Reel drum and shaft', 'Turns to pay out or pull in the cable. The cable passes through the hollow shaft.', (0, 0, 0), 7):
        with at(x=-.1, z=za): cy(-.42, .42, .4, 'galv', ri=.37, seg=56); cy(-1.1, .98, .055, 'machined', ri=.03); [cy(y - .008, y + .008, .39, 'galv', ri=.055) for y in (-.35, .35)]
    with part('Shore cable', 'Flexible 6.6 kV cable with control wires inside.', (0, 0, 2.3), 5):
        with at(x=-.1, z=za):
            for l in range(4): sweep(helix((0, -.39 + .02 * (l % 2), 0), 'y', .455 + .088 * l, .096, 8, 40), circ(.045, 10), 'corange')
    with part('Cable tail and plug', 'Plugs into the socket on the quay. Pilot contacts make sure the power stays off until it is fully locked.', (1.4, 0, .4), 2):
        pipe([(-.1, .3, za + .77), (.7, .2, za + .77), (1.15, .1, za + .3), (1.15, .1, .75)], .045, 'corange', .35, 16); cz(.35, .75, .085, 'plastic', 1.15, .1, seg=32); cz(.32, .4, .1, 'alu', 1.15, .1, seg=32); [cz(.24, .33, .016, 'copper', 1.15 + .045 * math.cos(a), .1 + .045 * math.sin(a), seg=14) for a in (0, 2 * PI / 3, 4 * PI / 3)]; [cz(.27, .33, .007, 'brass', 1.15 + .07 * math.cos(a), .1 + .07 * math.sin(a), seg=8) for a in (PI / 3, PI, 5 * PI / 3)]
    with part('Slip-ring enclosure', 'Weatherproof cover of the slip rings.', (0, -3.0, 0), 1):
        with at(x=-.1, z=za): lathe([(-1.32, 0), (-1.32, .26), (-.8, .26), (-.8, .24), (-1.29, .24), (-1.29, 0)], 'lgrey', d='y', seg=48, ch=.006); decal((0, -1.3205, .08), '-y', .2, .2, 'hv'); bolts((0, -1.32, 0), '-y', .22, 8, .01)
    with part('Slip rings', 'Copper rings and carbon brushes pass the current from the turning reel to the fixed cables.', (0, -2.1, 0), 3):
        with at(x=-.1, z=za): cy(-1.24, -.82, .1, 'epoxy', seg=40); [cy(-1.2 + .1 * k, -1.16 + .1 * k, .15, 'copper', seg=48) for k in range(4)]; [cy(-1.145 + .1 * k, -1.125 + .1 * k, .175, 'epoxy', seg=48) for k in range(4)]; [bx(-.02, .02, -1.195 + .1 * k, -1.165 + .1 * k, .15, .2, 'castdark', .002) or bx(-.03, .03, -1.2 + .1 * k, -1.16 + .1 * k, .19, .225, 'brass', .003) for k in range(4)]
    with part('Drive motor and gearbox', 'Keeps the cable at the right tension as the tide moves the ship.', (0, 2.2, 0), 2):
        with at(x=-.1, y=.95, z=za): cy(-.1, .1, .17, 'castblue', seg=40); bx(-.13, .13, -.09, .09, -.3, 0, 'castblue', .02); cx(.12, .2, .09, 'castblue', z=-.2); cx(.2, .52, .085, 'blue', z=-.2, seg=32); cx(.52, .58, .08, 'blue', z=-.2, seg=32); bx(.28, .42, -.05, .05, -.115, -.05, 'blue', .006); [cy(.1, .125, .06, 'castblue')]
        for i in range(18):
            with at(x=-.1, y=.95, z=za - .2, rx=20 * i): bx(.22, .5, -.003, .003, .08, .097, 'blue', 0)
    with part('Cable guide', 'Moves sideways so the cable winds in neat layers.', (1.0, 0, 1.2), 2): [bx(x - .025, x + .025, y - .025, y + .025, .14, za + .85, 'grey', .004) for x in (.75,) for y in (-.6, .6)]; [cy(-.6, .6, .02, 'steel', .75, z) for z in (za + .6, za + .72)]; [cz(za + .6, za + .98, .035, 'stainless', .75, y, seg=20) for y in (.13, .27)]; bx(.69, .81, .08, .32, za + .56, za + .62, 'grey', .006)
    with part('Control box', 'Reel controls and emergency stop.', (1.4, -1.2, .2), 1): bx(1.0, 1.36, -.72, -.5, .75, 1.3, 'lgrey', .008); bx(1.15, 1.21, -.64, -.58, .14, .75, 'dark', .004); f = -.72; decal((1.18, f, 1.18), '-y', .22, .14, 'hmi'); [button((1.07 + .055 * k, f, .98), '-y', .013, c) for k, c in enumerate(('green', 'red', 'black', 'black'))]; estop((1.18, f, .86), '-y', .022); decal((1.18, f, 1.27), '-y', .26, .04, 'text:SHORE POWER')
    with part('Safety guard', 'Mesh panel that keeps people away from the turning reel.', (0, -2.2, -.0), 0) as p: [bx(-1.0 + .1 * k - .003, -1.0 + .1 * k + .003, -.78, -.774, .2, .95, 'yellow', 0) for k in range(17)]; [bx(-1.05, .65, -.782, -.776, .2 + .083 * k, .206 + .083 * k, 'yellow', 0) for k in range(10)]; [bx(x - .02, x + .02, -.8, -.76, .14, 1.0, 'yellow', .003) for x in (-1.05, .65)]; bx(-1.05, .65, -.8, -.76, .96, 1.0, 'yellow', .003)

@model('led_light', 'LED light fitting', 'Bridge, deck and accommodation')
def led_light():
    with part('Housing', 'Corrosion-proof housing for engine room and deck.', (0, 0, 0), 5): prism([(-.07, .0), (-.055, .07), (.055, .07), (.07, .0), (.064, .0), (.05, .064), (-.05, .064), (-.064, .0)], -.62, .62, 'gplastic', 'x', ch=.001); [prism([(-.07, 0), (-.055, .07), (.055, .07), (.07, 0)], s * .62, s * .632, 'gplastic', 'x', ch=.002) for s in (-1, 1)]
    with part('Diffuser', 'Clear cover that spreads the light.', (0, 0, -.34), 1): lathe([(-.615, .064), (-.615, .067), (.615, .067), (.615, .064)], 'glass', d='x', seg=40, a0=90, a1=270, ch=0); [lathe([(s * .615, 0), (s * .615, .067), (s * .62, .067), (s * .62, 0)], 'glass', d='x', seg=40, a0=90, a1=270, ch=0) for s in (-1, 1)]
    with part('Diffuser seal', 'Rubber ring that keeps water out.', (0, 0, -.2), 2): sweep([(-.622, -.068, 0), (.622, -.068, 0), (.622, .068, 0), (-.622, .068, 0)], circ(.004, 8), 'rubber', True)
    with part('LED strips', 'Two boards of light-emitting diodes.', order=3, inst=[(0, -.025, 0), (0, .025, 0)], ex=(0, 0, -.1)): bx(-.58, .58, -.014, .014, .018, .02, 'wplastic', 0); [bx(-.565 + .029 * k - .0035, -.565 + .029 * k + .0035, -.0035, .0035, .0155, .018, 'lens_w', 0) for k in range(40)]; [bx(s * .56 - .012, s * .56 + .012, -.01, .01, .012, .018, 'wplastic', .001) for s in (-1, 1)]
    with part('Gear tray', 'Reflector plate. It carries the electronics and takes heat away from the LEDs.', (0, 0, .0), 4) as p: bx(-.6, .6, -.05, .05, .0205, .0225, 'white', .0005)
    with part('Driver', 'Turns 220 V alternating current into a steady current for the LEDs.', (-.2, 0, .22), 4): bx(-.35, -.05, -.02, .02, .024, .052, 'alu', .002); decal((-.2, -.02, .038), '-y', .12, .02, 'plate')
    with part('Emergency battery', 'Keeps the light on for hours after a power failure.', (.2, 0, .22), 4): [cx(.05 + .062 * k, .11 + .062 * k, .014, 'cgreen', y=0, z=.038, seg=20) or cx(.11 + .062 * k, .112 + .062 * k, .005, 'steel', z=.038, seg=10) for k in range(4)]
    with part('Terminal block', 'Connects the ship cable.', (.45, 0, .22), 4): bx(.4, .47, -.018, .018, .024, .044, 'wplastic', .001); [cz(.044, .046, .004, 'brass', .41 + .012 * k, 0, seg=8) for k in range(5)]
    for s in (-1, 1):
        with part('Clips, ' + ('front' if s < 0 else 'back'), 'Stainless clips that press the cover against its seal.', order=0, inst=[(x, 0, 0) for x in (-.5, -.17, .17, .5)], ex=(0, s * .18, 0)): pipe([(0, s * .068, .03), (0, s * .077, .01), (0, s * .077, -.012), (0, s * .064, -.018)], .0022, 'stainless', .006, 6); bx(-.012, .012, min(s * .066, s * .072), max(s * .066, s * .072), .015, .04, 'stainless', .001)
    with part('Cable gland', 'Watertight cable entry.', (.35, 0, 0), 1): gland((.632, 0, .035), 'x', .009, 'brass', 'cblack', .09)
    with part('Mounting brackets', 'Screwed to the ceiling.', order=1, inst=[(-.4, 0, 0), (.4, 0, 0)], ex=(0, 0, .42)): bx(-.015, .015, -.05, .05, .07, .073, 'stainless', .001); [bx(-.015, .015, s * .055 - .001, s * .055 + .001, .05, .073, 'stainless', 0) for s in (-1, 1)]; cz(.073, .085, .006, 'steel', 0, 0, seg=10)
