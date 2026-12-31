"""Measuring instruments and what carries their signals to the control room. Fronts face -y.

They are small, so they are drawn in units of 10 cm. The ship shows them ten times larger than the viewer (ship.py, `enlarge`)."""
from common import *
from electrical import shell

GROUP = 'Instruments and signals'
def instrument(name, title):
    def deco(fn):
        def drawn():
            with at(s=.1): fn()
        return model(name, title, GROUP)(drawn)
    return deco

# ---------- shapes shared by the instruments
def thread(z0, z1, r, mat='stainless', x=0, y=0):
    n = max(3, int((z1 - z0) / .032)); p = (z1 - z0) / n; q = [(z0, 0), (z0, r * .84), (z0 + p * .5, r * .9)]
    for i in range(1, n): a = z0 + p * i; q += [(a, r * .9), (a + p * .34, r), (a + p * .5, r), (a + p * .84, r * .9)]
    lathe(q + [(z1, r * .9), (z1, 0)], mat, (x, y, 0), 'z', 40, ch=0)

def hexnut(z0, z1, r, mat='stainless', x=0, y=0, ri=0):
    c = min(r * .1, (z1 - z0) * .2); lathe([(z0, ri), (z0, r * .9), (z0 + c, r), (z1 - c, r), (z1, r * .9), (z1, ri)], mat, (x, y, 0), 'z', 6, ch=0)

def cable(pts, r=.055, mat='cblack'): pipe(pts, r, mat, .25, 14)
def pcb(poly, y0, y1, ax='y'): prism(poly, y0, y1, 'pcb', ax, ch=0)

def head(z, ex, reading, colour='blue'):
    """The round transmitter housing: display at the front, terminals at the back, cable out to the right. It opens along its own axis, front and back."""
    cm = 'cast' + colour if 'cast' + colour in MATS else colour
    def ribs(s):
        for i in range(12):
            a = 2 * PI * (i + .5) / 12; c, d = math.cos(a), math.sin(a); prism([(u * c - v * d, u * d + v * c) for u, v in ((.585, -.075), (.628, -.055), (.628, .055), (.585, .075))], *sorted((s * .78, s * 1.0)), cm, 'y', ch=.012)
    with moved(*(.1 * e for e in ex), order=2), at(z=z):
        with part('Front cover with window', 'Screwed on, so that water and explosive gas stay out.', (0, -2.15, 0), 0, case=True):
            lathe([(.0, .5), (.0, .61), (.02, .62), (.05, .62), (.055, .6), (.29, .6), (.34, .585), (.375, .55), (.385, .5), (.38, .455), (.33, .43), (.3, .43), (.28, .46), (.2, .47), (.2, .5)], cm, (0, -.72, 0), '-y', 64, ch=0); ribs(-1); [cy(-.72 + .03 * k, -.708 + .03 * k, .495, cm, ri=.44, seg=56, ch=0) for k in range(4)]
            cy(-1.03, -1.005, .47, 'glass', seg=56, ch=0); cy(-1.005, -.985, .47, 'rubber', ri=.43, seg=56, ch=0)
        with part('Cover seals', 'Rubber rings under both covers.', order=1, inst=[(0, -.7, 0), (0, .7, 0)], exi=lambda i: (0, (-1.78, 1.12)[i], 0)): torus((0, 0, 0), 'y', .54, .024, 'rubber', 64, 12)
        with part('Display', 'Shows the measured value on the spot.', (0, -1.35, 0), 1):
            cy(-.66, -.54, .43, 'plastic', seg=56, ch=.02); prism(rrect(.66, .43, .04, 0, .03, 4), -.68, -.655, 'plastic', 'y', [rrect(.56, .33, .02, 0, .03, 3)], ch=.006); bx(-.28, .28, -.668, -.66, -.135, .195, 'black', 0); decal((0, -.669, .03), '-y', .54, .31, 'reading:' + reading)
            [cy(-.685, -.655, .036, 'gplastic', x, -.29, seg=24, ch=.008) for x in (-.14, 0, .14)]; [bolt((.37 * math.cos(a), -.66, .37 * math.sin(a) + .0), '-y', .02) for a in (.25, PI - .25, PI + .75, -.75)]
        with part('Electronics board', 'Turns the reading of the sensor into a current from 4 to 20 mA.', (0, -.85, 0), 2):
            pcb(circ(.42, 48), -.4, -.375)
            for x, zz, w, h in ((-.13, .12, .11, .11), (.17, .19, .065, .05), (.17, -.1, .09, .06), (-.2, -.17, .055, .045)):
                bx(x - w, x + w, -.435, -.405, zz - h, zz + h, 'plastic', .006); n = max(3, int(w / .014)); [bx(x - w + (2 * w) * (k + .5) / n - .004, x - w + (2 * w) * (k + .5) / n + .004, -.415, -.4, zz + s * (h + .012) - .012, zz + s * (h + .012) + .012, 'silver', 0) for k in range(n) for s in (-1, 1)]; cy(-.4365, -.4345, .009, 'white', x - w * .75, zz + h * .7, seg=8, ch=0)
            for x in (-.02, .09): cy(-.52, -.4, .042, 'alu', x, -.3, seg=24, ch=.008); cy(-.5205, -.519, .025, 'dsteel', x, -.3, seg=4, ch=0)
            for k in range(9): a = 1.9 + .28 * k; bx(.34 * math.cos(a) - .018, .34 * math.cos(a) + .018, -.415, -.4, .34 * math.sin(a) - .01, .34 * math.sin(a) + .01, 'enamel' if k % 2 else 'black', 0)
            bx(-.12, .12, -.45, -.4, .29, .345, 'gplastic', .006); [bx(-.1 + .029 * k, -.09 + .029 * k, -.47, -.44, .31, .325, 'brass', 0) for k in range(8)]; [cy(-.375, -.25, .017, 'brass', x, -.05, seg=12, ch=0) for x in (-.1, -.03, .04, .11)]; [bolt((s * .35, -.4, .03), '-y', .022) for s in (-1, 1)]
        with part('Housing', 'Cast aluminium. A wall in the middle keeps the wiring side apart from the electronics.', (0, 0, 0), 6, case=True):
            lathe([(-.72, .5), (-.72, .545), (-.66, .545), (-.65, .575), (-.52, .585), (-.4, .57), (.4, .57), (.52, .585), (.65, .575), (.66, .545), (.72, .545), (.72, .5), (.06, .48), (.06, 0), (-.06, 0), (-.06, .48)], cm, (0, 0, 0), 'y', 72, ch=0); lathe([(-.78, .2), (-.78, .29), (-.72, .3), (-.68, .27), (-.6, .28), (-.5, .36), (-.44, .4), (-.44, .2)], cm, (0, 0, 0), 'z', 48, ch=0)
            for s in (-1, 1): lathe([(.42, .1), (.42, .33), (.5, .3), (.56, .25), (.62, .235), (.735, .235), (.75, .22), (.75, .1)], cm, (0, 0, 0), 'x' if s > 0 else '-x', 40, ch=0); cy(s * .68 - .02 if s < 0 else .66, s * .66 if s < 0 else .70, .5, cm, ri=.47, seg=56, ch=0)
            prism(rrect(.36, .62, .03, 0, 0, 3), .5, .585, cm, 'z', ch=.01); nameplate((0, 0, .585), 'z', .3, .5, 'plate'); bolt((.33, .42, -.36), (.6, .3, -.6), .035); bx(-.05, .05, -.09, .09, -.78, -.7, cm, .015); cy(-.33, -.27, .03, 'steel', 0, -.7, seg=6)
        with part('Terminal block', 'The two wires of the loop connect here. They carry the supply and the signal together.', (0, .72, 0), 2):
            cy(.1, .22, .43, 'plastic', seg=56, ch=.012); prism(rrect(.66, .3, .04, 0, -.02, 3), .22, .29, 'plastic', 'y', ch=.01); [bx(x - .008, x + .008, .29, .34, -.15, .11, 'plastic', .003) for x in (-.31, -.105, .105, .31)]
            for x, w in ((-.208, 'cred'), (0, None), (.208, 'cblack')):
                bx(x - .075, x + .075, .29, .305, -.09, .07, 'brass', .004); bx(x - .06, x + .06, .305, .32, -.055, .045, 'steel', .004); lathe([(0, 0), (0, .046), (.02, .046), (.034, .03), (.034, 0)], 'steel', (x, .32, -.005), 'y', 20, ch=0); [bx(x - a, x + a, .3535, .3555, -.005 - b, -.005 + b, 'black', 0) for a, b in ((.03, .005), (.005, .03))]
                if w: pipe([(x, .315, -.05), (x, .33, -.15), (x * 1.1 + .05, .33, -.26), (.28, .27, -.27), (.36, .2, -.2)], .02, w, .05, 10)
            decal((0, .2205, .27), 'y', .4, .12, 'text:+   -'); [bolt((s * .33, .22, -.27 if s < 0 else .27), 'y', .024) for s in (-1, 1)]; cy(.22, .235, .03, 'brass', -.3, .25, seg=16)
        with part('Rear cover', 'Opened to connect the cable.', (0, 1.4, 0), 0, case=True): lathe([(.0, .5), (.0, .61), (.02, .62), (.05, .62), (.055, .6), (.29, .6), (.33, .58), (.36, .53), (.36, 0), (.3, 0), (.3, .5)], cm, (0, .72, 0), 'y', 64, ch=0); ribs(1); torus((0, 1.08, 0), 'y', .4, .012, cm, 56, 8); decal((0, 1.0805, 0), 'y', .5, .26, 'wide:FIELD WIRING')
        with part('Cable gland', 'Grips the cable and keeps water out.', (.55, 0, 0), 1):
            cx(.6, .75, .13, 'brass', seg=28); lathe([(.75, 0), (.75, .19), (.77, .2), (.83, .2), (.85, .19), (.85, 0)], 'brass', (0, 0, 0), 'x', 6, ch=0); cx(.85, .885, .15, 'brass', seg=32); lathe([(.885, 0), (.885, .185), (.9, .195), (.97, .195), (.985, .185), (.985, 0)], 'brass', (0, 0, 0), 'x', 6, ch=0); lathe([(.985, .06), (.985, .16), (1.05, .12), (1.06, .06)], 'brass', (0, 0, 0), 'x', 32, ch=0); cx(1.05, 1.08, .085, 'rubber', ri=.05, seg=28, ch=0)
        with part('Signal cable', 'Two wires inside a screen that keeps out electrical noise.', (.95, 0, 0), 0): cable([(.9, 0, 0), (1.35, 0, 0), (1.5, 0, -.5)]); [pipe([(.92, y, 0), (.72, y, 0)], .02, c, 0, 10) for y, c in ((-.024, 'cred'), (.024, 'cblack'))]
        with part('Blanking plug', 'Closes the spare cable entry.', (-.45, 0, 0), 1): lathe([(.75, 0), (.75, .19), (.765, .2), (.81, .2), (.82, .19), (.82, 0)], 'brass', (0, 0, 0), '-x', 6, ch=0); cx(-.75, -.6, .13, 'brass', seg=28); cx(-.758, -.748, .205, 'copper', seg=32, ch=0)

def small_head(z, ex, element):
    """Connection head of a temperature sensor, with the transmitter puck inside."""
    with moved(*(.1 * e for e in ex)), at(z=z):
        with part('Head cover', 'Unscrews to reach the wires.', (0, 0, 2.6), 0):
            lathe([(.42, 0), (.42, .5), (.62, .5), (.72, .42), (.74, 0)], 'lblue', (0, 0, 0), 'z', 40, ch=.02); [cz(.44, .62, .035, 'lblue', .5 * math.cos(a), .5 * math.sin(a), seg=8) for a in [2 * PI * i / 14 for i in range(14)]]
            torus((0, 0, .46), 'z', .505, .014, 'lblue', 56, 8); decal((0, 0, .7405), 'z', .5, .16, 'text:SENSOR'); pipe([(.43, .27, .5), (.46, .28, .36), (.45, .27, .2), (.4, .24, .12)], .014, 'steel', .06, 8); ball((.43, .27, .5), .03, 'steel', 12)
        with part('Cover seal', 'Keeps water out of the head.', (0, 0, 2.1), 1): torus((0, 0, .42), 'z', .43, .03, 'rubber', 40, 10)
        with part('Head transmitter', f'Turns the tiny signal of the {element} into 4 to 20 mA, which can travel far without loss.', (0, 0, 1.5), 2):
            cz(.16, .34, .34, 'cblue', seg=36, ch=.02); [cz(.34, .37, .05, 'brass', .25 * math.cos(a), .25 * math.sin(a), seg=12) for a in (.4, 1.2, 1.95, 2.75, 4.2, 5.2)]; decal((0, 0, .342), 'z', .26, .16, 'text:TT')
            [bx(.25 * math.cos(a) - .004, .25 * math.cos(a) + .004, .25 * math.sin(a) - .035, .25 * math.sin(a) + .035, .37, .372, 'black', 0) for a in (.4, 1.2, 1.95, 2.75, 4.2, 5.2)]; [bolt((s * .3, -.02, .34), 'z', .03) for s in (-1, 1)]; torus((0, 0, .2), 'z', .34, .012, 'cblue', 40, 6); lamp((.0, -.2, .34), 'z', .018, 'lens_g')
        with part('Terminal plate', 'Ceramic plate where the sensor wires end.', (0, 0, .95), 3):
            cz(.06, .14, .35, 'ceramic', seg=36, ch=.01); [cz(.14, .17, .035, 'brass', x, y, seg=12) for x in (-.14, .14) for y in (-.12, .12)]
            [bx(x - .03, x + .03, y - .004, y + .004, .17, .172, 'black', 0) for x in (-.14, .14) for y in (-.12, .12)]; [bolt((0, s * .27, .14), 'z', .028) for s in (-1, 1)]; [pipe([(x, y, .16), (x * .6, y * .6, .2), (x * .3, y * .3, .06)], .012, c, .02, 8) for (x, y), c in zip(((-.14, -.12), (.14, -.12), (.14, .12)), ('cred', 'cred', 'wplastic'))]
        with part('Connection head', 'Cast aluminium case on top of the sensor.', (0, 0, .35), 5):
            lathe([(-.3, .13), (-.3, .3), (-.1, .46), (.42, .5), (.42, .4), (.04, .38), (-.06, .13)], 'lblue', (0, 0, 0), 'z', 40, ch=.015); cx(.42, .68, .16, 'lblue', z=.1, seg=24, ch=.02)
            lathe([(.6, .16), (.6, .19), (.68, .19), (.68, .16)], 'lblue', (0, 0, .1), 'x', 32, ch=.004); torus((0, 0, .4), 'z', .485, .014, 'lblue', 48, 6); bolt((-.4, -.2, .1), (-.9, -.44, 0), .035, 'steel'); nameplate((-.16, -.457, .17), (-.33, -.94, 0), .2, .12)
        with part('Cable gland', 'Grips the cable and keeps water out.', (1.1, 0, .35), 1): gland((.68, 0, .1), 'x', .09, 'brass')
        with part('Signal cable', 'Takes the 4 to 20 mA signal to the junction box.', (1.9, 0, .35), 0): cable([(.84, 0, .1), (1.2, 0, .1), (1.4, 0, -.35)])

# ---------- pressure
@instrument('pressure_gauge', 'Dial pressure gauge')
def pressure_gauge():
    with at(z=1.35):
        with part('Bezel', 'Ring that holds the window.', (0, -3.4, 0), 0):
            lathe([(0, .44), (0, .56), (.16, .56), (.2, .5), (.2, .44), (.14, .44), (.14, .5), (.04, .5), (.04, .44)], 'stainless', (0, -.2, 0), '-y', 48, ch=.01)
            [bx(-.015 + .565 * math.cos(q) * 1, .015 + .565 * math.cos(q), -.32, -.24, .565 * math.sin(q) - .015, .565 * math.sin(q) + .015, 'stainless', .004) for q in [2 * PI * k / 3 + .5 for k in range(3)]]
        with part('Window', 'Safety glass.', (0, -2.9, 0), 1): cy(-.31, -.28, .49, 'glass', seg=44)
        with part('Window seal', 'Keeps damp out, so that the glass does not fog.', (0, -2.45, 0), 1): torus((0, -.255, 0), 'y', .47, .022, 'rubber', 44, 10)
        with part('Pointer', 'Turns with the pressure.', (0, -2.0, 0), 2): prism([(-.028, -.14), (.028, -.14), (.012, .36), (0, .4), (-.012, .36)], -.225, -.215, 'cred', 'y', ch=0); cy(-.24, -.21, .045, 'black', seg=20)
        with part('Dial', 'The green part of the scale is the normal range.', (0, -1.55, 0), 3):
            cy(-.205, -.195, .46, 'white', seg=44); disc((0, -.206, 0), '-y', .455, 'dial')
            [bolt((s * .33, -.205, -.1), '-y', .014) for s in (-1, 1)]
        with part('Movement', 'Small gears that turn a short push of the tube into a wide sweep of the pointer.', (0, -.95, 0), 4):
            [prism(rrect(.34, .3, .05), y, y + .015, 'brass', 'y') for y in (-.16, -.08)]; [cy(-.16, -.065, .014, 'brass', x, z, seg=8) for x in (-.13, .13) for z in (-.11, .11)]; cy(-.2, -.06, .012, 'steel', seg=8)
            prism([(0, -.02)] + [(r * math.sin(a), -.1 + r * math.cos(a)) for k in range(17) for a in [math.radians(-40 + 5 * k)] for r in [(.2, .23)[k % 2]]], -.13, -.115, 'brass', 'y', ch=0); cy(-.14, -.1, .035, 'brass', seg=14)
            [cy(-.175, -.16, .024, 'steel', x, z, seg=6) for x in (-.13, .13) for z in (-.11, .11)]; prism([(r * math.sin(a), r * math.cos(a)) for k in range(24) for a in [2 * PI * k / 24] for r in [(.05, .064)[k % 2]]], -.128, -.117, 'brass', 'y', ch=0)
        with part('Hairspring', 'Takes up the slack between the gears.', (0, -1.25, 0), 3): pipe([((.03 + .011 * a) * math.cos(a), -.18, (.03 + .011 * a) * math.sin(a)) for a in [i * .4 for i in range(32)]], .004, 'bronze', 0, 6)
        with part('Bourdon tube', 'Curved, flattened tube, closed at the end. Pressure inside tries to straighten it.', (0, -.35, 0), 5): sweep([(.34 * math.sin(math.radians(a)), .03, .34 * math.cos(math.radians(a))) for a in range(188, 441, 7)], [(u * .03, v * .075) for u, v in circ(1, 14)], 'bronze', up=None); ball((.34 * math.sin(math.radians(440)), .03, .34 * math.cos(math.radians(440))), .05, 'brass', 14)
        with part('Link', 'Joins the end of the tube to the gears.', (.5, -.65, 0), 4): bx(.1, .36, -.045, -.03, .045, .075, 'brass', .004); [cy(-.06, -.02, .018, 'steel', x, .06, seg=10) for x in (.12, .335)]
        with part('Case', 'Stainless steel, often filled with glycerine to calm the pointer.', (0, 1.0, 0), 6):
            lathe([(0, 0), (0, .5), (.42, .5), (.42, .46), (.04, .46), (.04, 0)], 'stainless', (0, .22, 0), '-y', 48, ch=.012)
            nameplate((0, .2205, -.18), 'y', .34, .16); torus((0, -.17, 0), 'y', .5, .012, 'stainless', 56, 6)
        with part('Blow-out plug', 'Opens at the back if the tube bursts, away from the reader.', (0, 2.0, 0), 1):
            cy(.2, .26, .14, 'rubber', 0, .24, seg=24)
            cy(.255, .263, .09, 'rubber', 0, .24, seg=24); decal((0, .2635, .24), 'y', .12, .05, 'text:VENT')
    with part('Socket', 'Carries the tube and screws into the pipe.', (0, .0, -.7), 5):
        bx(-.12, .12, -.1, .12, .72, 1.1, 'brass', .02); hexnut(.5, .74, .2, 'brass'); thread(.12, .5, .12, 'brass')
        decal((0, -.1735, .63), '-y', .16, .09, 'text:G 1/2'); [bolt((s * .07, .12, .95), 'y', .03) for s in (-1, 1)]
    with part('Damping screw', 'A tiny hole that smooths out pressure pulses from the pump.', (0, 0, -1.25), 3): cz(.1, .24, .06, 'steel', seg=16); cz(.06, .1, .03, 'steel', seg=6)
    with part('Sealing washer', 'Soft copper, squeezed tight.', (0, 0, -1.55), 2): cz(.05, .09, .19, 'copper', ri=.125, seg=28)

@instrument('pressure_transducer', 'Pressure transducer')
def pressure_transducer():
    with part('Plug and cable', 'Locks on with a ring and keeps water out.', (0, 0, 3.0), 0):
        cz(1.75, 2.15, .15, 'plastic', seg=24, ch=.02); cable([(0, 0, 2.1), (0, 0, 2.45), (.35, 0, 2.7)], .05); cz(1.62, 1.8, .19, 'steel', seg=20, ch=.01)
        [cz(1.64, 1.78, .012, 'steel', .19 * math.cos(q), .19 * math.sin(q), seg=6) for q in [2 * PI * k / 28 for k in range(28)]]; [torus((0, 0, z), 'z', r, .012, 'rubber', 28, 6) for z, r in ((2.17, .1), (2.21, .09), (2.25, .08))]; lathe([(2.12, .05), (2.12, .12), (2.3, .07), (2.3, .05)], 'rubber', (0, 0, 0), 'z', 28, ch=0)
    with part('Socket pins', 'Two wires bring the supply and take the signal.', (0, 0, 2.5), 1): cz(1.5, 1.6, .12, 'plastic', seg=24); [cz(1.6, 1.74, .014, 'brass', .06 * math.cos(a), .06 * math.sin(a), seg=8) for a in (0, 1.57, 3.14, 4.71)]
    with part('Top cap', 'Closes the case.', (0, 0, 2.05), 2):
        lathe([(1.36, .1), (1.36, .24), (1.5, .24), (1.5, .16), (1.62, .16), (1.62, .1)], 'stainless', (0, 0, 0), 'z', 32, ch=.01); thread(1.55, 1.72, .16)
        [box((.234 * math.cos(q), .234 * math.sin(q), 1.45), (.03, .03, .08), 'stainless', .004) for q in (0, PI / 2, PI, 3 * PI / 2)]
    with part('Cap seal', 'Rubber ring.', (0, 0, 1.75), 3): torus((0, 0, 1.36), 'z', .21, .02, 'rubber', 30, 8)
    with part('Case', 'Laser-welded stainless steel.', (1.2, 0, .8), 4):
        cz(.68, 1.36, .25, 'stainless', ri=.225, seg=40, ch=.008); decal((0, -.2495, 1.02), '-y', .2, .3, 'text:PT/0-10/bar')
        bead_ring((0, 0, 1.352), 'z', .245, .008, 'dsteel'); bead_ring((0, 0, .69), 'z', .245, .008, 'dsteel'); [torus((0, 0, z), 'z', .244, .006, 'dsteel', 48, 6) for z in (.76, 1.27)]
    with part('Amplifier board', 'Strengthens the signal of the chip and sends it as 4 to 20 mA.', (0, 0, 1.15), 4):
        bx(-.16, .16, -.012, .012, .8, 1.32, 'pcb', 0); [bx(x - .04, x + .04, -.04, -.012, z - .05, z + .05, 'plastic', .005) for x, z in ((-.06, 1.0), (.07, 1.16), (.06, .92))]; [cz(1.32, 1.38, .01, 'brass', x, 0, seg=6) for x in (-.09, -.03, .03, .09)]
        [bx(x - .016, x + .016, -.028, -.012, z - .008, z + .008, c, .002) for x, z, c in ((-.12, .85, 'enamel'), (-.05, .85, 'black'), (.1, 1.0, 'enamel'), (.1, 1.04, 'black'), (-.1, 1.12, 'enamel'), (-.1, 1.2, 'enamel'), (0, 1.27, 'black'))]; cy(-.06, -.012, .028, 'alu', -.02, 1.18, seg=16); [pipe([(x, 0, .8), (x * 1.1, 0, .74), (x, .02, .72)], .008, c, .02, 6) for x, c in ((-.09, 'cred'), (-.03, 'cblack'), (.03, 'cgreen'), (.09, 'cyellow'))]
    with part('Board holder', 'Keeps the board still when the engine shakes.', (0, 0, .9), 5): cz(.72, .8, .21, 'gplastic', ri=.05, seg=30)
    with part('Sensor chip', 'A silicon chip with four tiny resistors. They change when it bends.', (0, 0, .62), 6): bx(-.05, .05, -.05, .05, .665, .69, 'dsteel', .003); [bx(x - .008, x + .008, y - .008, y + .008, .69, .693, 'brass', 0) for x in (-.035, .035) for y in (-.035, .035)]
    with part('Chip carrier', 'Glass seals hold the pins, so that no oil can leak out.', (0, 0, .4), 6): cz(.58, .66, .17, 'steel', seg=30, ch=.006); [cz(.52, .74, .01, 'brass', .11 * math.cos(a), .11 * math.sin(a), seg=6) for a in [PI / 3 * i for i in range(6)]]
    with part('Oil filling', 'Passes the pressure from the diaphragm to the chip.', (0, 0, .0), 7): cz(.5, .57, .15, 'yellow', seg=30)
    with part('Diaphragm', 'Steel skin thinner than a hair. It keeps the oil or water away from the chip.', (0, 0, -.4), 6): lathe([(.485, 0), (.47, .04), (.485, .08), (.47, .12), (.485, .17), (.495, .17), (.48, .12), (.495, .08), (.48, .04), (.495, 0)], 'machined', (0, 0, 0), 'z', 36, ch=0)
    with part('Pressure connection', 'Screws into the pipe.', (0, 0, -.95), 5):
        cz(.42, .68, .27, 'stainless', seg=6, ri=.1, ch=.02); cz(.02, .42, .115, 'stainless', ri=.035, seg=28); thread(.04, .38, .13)
        decal((0, -.2345, .56), '-y', .2, .08, 'text:316L'); torus((0, 0, .4), 'z', .125, .01, 'black', 28, 6)
    with part('Sealing ring', 'Makes the thread tight.', (0, 0, -1.5), 3): cz(.38, .42, .19, 'copper', ri=.13, seg=28)

@instrument('pressure_transmitter', 'Pressure transmitter')
def pressure_transmitter():
    st = 'stainless'; head(2.55, (0, 0, 1.25), '4.2/bar')
    with part('Tag plate', 'Shows the number of this instrument, the same as on the control room screen.', (0, -.75, 0), 1): nameplate((0, -.325, 1.6), '-y', .42, .2, 'text:PT'); [pipe([(s * .19, -.325, 1.69), (s * .285, -.24, 1.7), (s * .285, .04, 1.7)], .008, st, .05, 8) for s in (-1, 1)]
    with part('Neck', 'Holds the sensor and lets the head turn.', (0, 0, .85), 3, case=True): lathe([(.975, .245), (.975, .3), (1.0, .315), (1.16, .315), (1.18, .3), (1.2, .3), (1.22, .33), (1.25, .345), (1.31, .345), (1.34, .33), (1.36, .27), (1.4, .262), (1.72, .262), (1.77, .24), (1.77, .13), (1.34, .13), (1.34, .245)], st, (0, 0, 0), 'z', 48, ch=0); [torus((0, 0, z), 'z', .262, .009, 'dsteel', 48, 6) for z in (1.44, 1.5)]; bead_ring((0, 0, 1.365), 'z', .272, .013, st, 60); cyl((.18, -.18, 1.65), (.2, -.2, 1.65), .03, 'dsteel', seg=6)
    with part('Measuring cell', 'Changes its electrical value when it is pressed.', (0, 0, .45), 4):
        cz(1.02, 1.17, .2, 'ceramic', seg=48, ch=.012); cz(1.17, 1.178, .17, 'pcb', seg=40, ch=0); [bx(x - .04, x + .04, y - .03, y + .03, 1.178, 1.2, 'plastic', .004) for x, y in ((-.07, .06), (.07, -.07))]; torus((0, 0, 1.05), 'z', .197, .014, 'rubber', 48, 8)
        for k, x in enumerate((-.06, -.02, .02, .06)): pipe([(x, -.01, 1.178), (x, -.01, 1.3), (x * .6, .02, 1.42), (x * .7, .0, 1.56)], .012, ('cred', 'cblack', 'cblue', 'cyellow')[k], .05, 8)
    with part('Diaphragm', 'Thin steel skin that bends a little under pressure.', (0, 0, .2), 4): z = lambda r: .985 + .007 * math.cos(r / .22 * 9 * PI) * (r > .03); q = [.22 * i / 45 for i in range(46)]; lathe([(z(r), r) for r in q] + [(z(r) + .005, r) for r in q[::-1]], 'machined', (0, 0, 0), 'z', 56, ch=0); torus((0, 0, .99), 'z', .223, .008, st, 56, 8)
    with part('Process connection', 'Leads the pressure of the pipe to the diaphragm.', (0, 0, -.1), 3): lathe([(.7, .05), (.7, .3), (.725, .34), (.92, .34), (.945, .31), (.945, .05)], st, (0, 0, 0), 'z', 6, ch=0); lathe([(.93, .05), (.93, .3), (.97, .3), (.97, .05)], st, (0, 0, 0), 'z', 48, ch=0); cz(.62, .7, .14, st, ri=.05, seg=32); thread(.45, .63, .15); decal((0, -.295, .82), '-y', .2, .08, 'text:316L')
    with part('Isolating valve', 'Closed when the transmitter is taken out, so that the pipe can stay under pressure.', (0, 0, -.45), 2):
        prism(rrect(.48, .4, .03, .0, .22, 4), -.2, .2, st, 'y', [circ(.02, 8, 0, .22)], ch=.018); hexnut(.38, .45, .2, st); thread(-.3, .03, .14); cz(-.302, -.29, .05, 'black', seg=16, ch=0); decal((0, -.201, .22), '-y', .22, .1, 'text:PN 400')
        lathe([(.23, 0), (.23, .13), (.26, .14), (.33, .14), (.36, .13), (.36, 0)], st, (0, 0, .22), 'x', 6, ch=0); cx(.36, .43, .07, st, z=.22, seg=28); lathe([(.4, 0), (.4, .095), (.42, .1), (.45, .1), (.47, .09), (.47, 0)], st, (0, 0, .22), 'x', 6, ch=0); cx(.42, .56, .035, 'steel', z=.22, seg=20); cy(-.26, .26, .022, 'steel', .535, .22, seg=16); [lathe([(0, .0), (0, .03), (.02, .038), (.1, .038), (.12, .03), (.12, 0)], 'red', (.535, s * .15, .22), 'y' if s > 0 else '-y', 20, ch=0) for s in (-1, 1)]
    with part('Bleed screw', 'Lets air out of the line. Air would make the reading lag.', (0, -.55, -.45), 1): lathe([(.17, 0), (.17, .07), (.2, .075), (.27, .075), (.29, .068), (.29, 0)], st, (-.12, 0, .22 - .1), '-y', 6, ch=0); cy(-.36, -.29, .03, st, -.12, .12, seg=20); cy(-.362, -.355, .012, 'black', -.12, .12, seg=10, ch=0)

@instrument('dp_transmitter', 'Differential pressure transmitter')
def dp_transmitter():
    head(3.0, (0, 0, .7), '0.32/bar')
    with part('Tag plate', 'Shows the number of this instrument.', (0, -1.7, .3), 1):
        bx(-.2, .2, -.335, -.325, 1.95, 2.13, 'stainless', 0); decal((0, -.335, 2.04), '-y', .38, .16, 'text:PDT')
        [bolt((s * .17, -.335, 2.04), '-y', .02) for s in (-1, 1)]
    with part('Neck', 'Takes the wires of the cell up to the electronics.', (0, 0, .35), 5):
        cz(1.8, 2.25, .28, 'stainless', ri=.15, seg=32, ch=.015)
        [torus((0, 0, z), 'z', .28, .012, 'dsteel', 40, 6) for z in (1.9, 2.17)]; cyl((.2, -.2, 2.05), (.225, -.225, 2.05), .03, 'dsteel', seg=6)
    with part('Cell body', 'Filled with oil on both sides of the middle plate.', (0, 0, 0), 6):
        cx(-.2, .2, .56, 'stainless', z=1.35, ri=.4, seg=44, ch=.015); cz(1.82, 1.9, .3, 'stainless', seg=32)
        bead_ring((-.17, 0, 1.35), 'x', .56, .012, 'stainless'); bead_ring((.17, 0, 1.35), 'x', .56, .012, 'stainless'); decal((0, -.561, 1.35), '-y', .26, .2, 'text:316L'); cyl((0, .54, 1.2), (0, .6, 1.2), .04, 'dsteel', seg=6)
    with part('Middle plate', 'Moves towards the side with the lower pressure. Its position is the measurement.', (.5, -1.7, 0), 3): cx(-.012, .012, .4, 'machined', z=1.35, seg=40, ch=0); cx(-.03, .03, .4, 'steel', z=1.35, ri=.36, seg=40, ch=0)
    for s, lab, info in ((-1, 'High side', 'Pressure before the filter.'), (1, 'Low side', 'Pressure after the filter.')):
        with part(f'{lab} diaphragm', info + ' It presses on this thin steel skin.', (s * .8, 0, 0), 4): cx(s * .205, s * .225, .4, 'machined', z=1.35, seg=40, ch=0); [torus((s * .226, 0, 1.35), 'x', r, .01, 'machined', 36, 6) for r in (.12, .22, .32)]
        with part(f'{lab} seal', 'PTFE ring.', (s * 1.2, 0, 0), 3): torus((s * .25, 0, 1.35), 'x', .45, .025, 'wplastic', 40, 8)
        with part(f'{lab} flange', 'Leads the pressure from the pipe to the diaphragm.', (s * 1.75, 0, 0), 2):
            prism(rrect(1.1, 1.3, .12, 0, 1.35), s * .26, s * .6, 'castgrey', 'x', ch=.02); cyl((s * .6, -.0, 1.72), (s * .72, -.0, 1.72), .07, 'stainless', seg=6)
            cyl((s * .72, 0, 1.72), (s * .78, 0, 1.72), .035, 'stainless', seg=14); [cyl((s * .59, y, z), (s * .612, y, z), .11, 'castgrey', seg=20) for y in (-.45, .45) for z in (.88, 1.82)]; decal((s * .601, 0, 1.25), 'x' if s > 0 else '-x', .5, .3, 'text:' + ('HIGH' if s < 0 else 'LOW')); cyl((s * .6, 0, .98), (s * .66, 0, .98), .07, 'stainless', seg=6)
        with part(f'{lab} pipe', 'Small pipe from the measuring point.', (s * 1.75, 0, -1.5), 1):
            pipe([(s * .43, 0, .25), (s * .43, 0, -.15), (s * .9, 0, -.5), (s * .9, 0, -.9)], .06, 'stainless', .12, 14); cz(.12, .26, .11, 'stainless', s * .43, seg=6)
            cz(-.02, .12, .085, 'stainless', s * .43, seg=6); lathe([(0, .055), (0, .062), (.02, .07), (.13, .07), (.15, .062), (.15, .055)], 'stainless', (s * .9, 0, -.86), 'z', 6, ch=0)
    with part('Clamping bolts', 'Hold both flanges against the cell.', order=1, inst=[(0, y, z) for y in (-.45, .45) for z in (.88, 1.82)], exi=lambda i: (3.4, 0, 0)): cx(-.72, .74, .045, 'steel', seg=14); cx(.62, .72, .09, 'steel', seg=6)
    with part('Clamping nuts', 'On the other end of the bolts.', order=1, inst=[(0, y, z) for y in (-.45, .45) for z in (.88, 1.82)], ex=(-2.3, 0, 0)): cx(-.7, -.6, .09, 'steel', seg=6, ri=.046)
    with part('Three-valve block', 'Closes each side. The middle valve joins both sides to check the zero point.', (0, -.2, -1.0), 2):
        bx(-.62, .62, -.24, .24, .28, .66, 'stainless', .03)
        decal((0, -.241, .34), '-y', .9, .08, 'wide:HIGH   EQUAL   LOW'); [cz(.2, .28, .09, 'stainless', s * .43, seg=6) for s in (-1, 1)]; [bolt((s * .57, 0, .66), 'z', .035) for s in (-1, 1)]; cy(.24, .29, .05, 'stainless', 0, .47, seg=6)
    with part('Valve handles', 'High side, middle and low side.', order=1, inst=[(x, 0, 0) for x in (-.42, 0, .42)], ex=(0, -1.3, -1.0)):
        cy(-.38, -.24, .08, 'stainless', 0, .47, seg=6); cy(-.55, -.38, .03, 'steel', 0, .47, seg=12); cyl((-.15, -.52, .47), (.15, -.52, .47), .028, 'red', seg=12)
        cy(-.27, -.235, .1, 'stainless', 0, .47, seg=24); [ball((s * .15, -.52, .47), .036, 'red', 12) for s in (-1, 1)]; cy(-.57, -.55, .02, 'steel', 0, .47, seg=6)

# ---------- temperature
@instrument('rtd_sensor', 'Resistance thermometer in its pocket')
def rtd_sensor():
    small_head(3.5, (0, 0, 1.3), 'sensor')
    with part('Extension', 'Keeps the head away from the hot pipe.', (0, 0, 0), 3):
        cz(2.42, 3.2, .13, 'stainless', ri=.08, seg=28); hexnut(2.5, 2.7, .2, ri=.1); hexnut(2.95, 3.12, .2, ri=.1)
        [torus((0, 0, z), 'z', .13, .009, 'stainless', 28, 6) for z in (2.75, 2.8, 2.85, 2.9)]; decal((0, -.1745, 2.6), '-y', .15, .07, 'text:1/2')
    with part('Spring', 'Presses the tip against the bottom of the pocket, so that heat passes quickly.', (0, 0, 0.17), 4): pipe(helix((0, 0, 3.28), 'z', .11, .045, 5, 14), .012, 'steel', 0, 8)
    with part('Measuring insert', 'Thin steel tube around the wires. It can be changed while the engine runs.', (0, 0, 0.17), 5):
        cz(.62, 3.5, .045, 'stainless', seg=20); cz(3.5, 3.56, .28, 'stainless', seg=30, ch=.008)
        [bolt((x, 0, 3.56), 'z', .03) for x in (-.2, .2)]; [torus((0, 0, z), 'z', .0455, .003, 'dsteel', 20, 6) for z in (.8, 1.0, 1.2)]
    with part('Wires', 'Three wires, so that the resistance of the wires themselves can be cancelled out.', (0, 0, 0.14), 3): [pipe([(x, 0, .38), (x, 0, .62)], .009, c, 0, 8) for x, c in ((-.02, 'cred'), (0, 'cred'), (.02, 'wplastic'))]
    with part('Platinum element', 'Fine platinum wire in ceramic. It has 100 ohm at 0 °C and more as it gets hotter.', (0, 0, 0.11), 4): cz(.12, .38, .036, 'ceramic', seg=20); pipe(helix((0, 0, .15), 'z', .038, .02, 10, 12), .004, 'silver', 0, 6)
    with part('Tip cap', 'Closes the insert.', (0, 0, 0.07), 3): lathe([(.05, 0), (.06, .035), (.1, .045), (.14, .045), (.14, .038), (.1, .036), (.08, 0)], 'stainless', (0, 0, 0), 'z', 20, ch=0)
    with part('Pocket', 'Closed steel tube that stays in the pipe. It keeps the liquid in when the sensor is taken out. Drawn cut open.', (0, 0, -0.3), 6): lathe([(-.06, 0), (-.04, .1), (.0, .12), (1.7, .16), (1.7, .07), (.06, .06), (.06, 0)], 'stainless', (0, 0, 0), 'z', 40, 60, 330, ch=0)
    with part('Pocket thread', 'Screws the pocket into the pipe.', (0, 0, -0.3), 6):
        H = [math.radians(60 * k) for k in range(1, 6)]; A = [math.radians(60 + 270 * k / 30) for k in range(31)]; prism([(.3 * math.cos(q), .3 * math.sin(q)) for q in H] + [(.27 * math.cos(A[-1]), .27 * math.sin(A[-1]))] + [(.08 * math.cos(q), .08 * math.sin(q)) for q in A[::-1]], 2.1, 2.42, 'stainless', 'z', ch=.01); lathe([(1.7, .08), (1.7, .19), (2.1, .22), (2.1, .08)], 'stainless', (0, 0, 0), 'z', 32, 60, 330, ch=0); [torus((0, 0, 1.75 + .045 * k), 'z', .196 + .004 * k, .014, 'stainless', 28, 6, 60, 330) for k in range(8)]
        nameplate((0, -.2615, 2.26), '-y', .24, .12)
    with part('Pipe stub', 'Welded to the pipe. Drawn cut open.', (0, 0, -0.42), 5):
        lathe([(1.5, .24), (1.5, .42), (2.05, .36), (2.05, .24)], 'castgrey', (0, 0, 0), 'z', 40, 60, 330, ch=.01); [lathe([(x0, 1.33), (x0, 1.45), (x1, 1.45), (x1, 1.33)], 'castgrey', (0, 0, .12), 'x', n, a0, a1, ch=0) for x0, x1, a0, a1, n in ((-.9, -.25, -50, 50, 72), (.25, .9, -50, 50, 72), (-.25, .25, -50, -10.5, 72), (-.25, .25, 10.5, 50, 72))]
        [bead([(.43 * math.cos(q), .43 * math.sin(q), 1.51 - .06 * math.cos(q * 0 + 0)) for q in [math.radians(62 + 266 * k / 40) for k in range(41)]], .022, 'dsteel')]

@instrument('thermocouple', 'Thermocouple')
def thermocouple():
    small_head(3.6, (0, 0, 1.0), 'thermocouple')
    with part('Extension', 'Keeps the head away from the hot exhaust.', (0, 0, .9), 4):
        cz(2.55, 3.32, .13, 'stainless', ri=.09, seg=28); hexnut(2.98, 3.16, .2)
        hexnut(2.62, 2.78, .2); [torus((0, 0, z), 'z', .13, .009, 'stainless', 28, 6) for z in (2.83, 2.88, 2.93)]
    with part('Flange', 'Bolted to the exhaust pipe.', (0, 0, .35), 5):
        cz(2.35, 2.55, .52, 'steel', ri=.15, seg=40, ch=.015); [cz(2.33, 2.57, .06, 'dsteel', .39 * math.cos(a), .39 * math.sin(a), seg=16) for a in (.785, 2.356, 3.927, 5.498)]
        nameplate((0, -.517, 2.45), '-y', .24, .1); bead_ring((0, 0, 2.55), 'z', .15, .016, 'dsteel'); [cz(2.549, 2.556, .1, 'machined', .39 * math.cos(a), .39 * math.sin(a), seg=20) for a in (.785, 2.356, 3.927, 5.498)]
    with part('Flange bolts', 'Heat-proof steel.', order=1, inst=[(.39 * math.cos(a), .39 * math.sin(a), 0) for a in (.785, 2.356, 3.927, 5.498)], ex=(0, 0, 1.05)):
        cz(2.2, 2.6, .045, 'steel', seg=14); cz(2.56, 2.64, .085, 'steel', seg=6)
        cz(2.555, 2.565, .1, 'steel', seg=20)
    with part('Flange nuts', 'On the other end of the bolts.', order=1, inst=[(.39 * math.cos(a), .39 * math.sin(a), 0) for a in (.785, 2.356, 3.927, 5.498)], ex=(0, 0, -.6)): cz(2.2, 2.26, .08, 'steel', seg=6, ri=.046)
    with part('Flange gasket', 'Stops exhaust gas from leaking out.', (0, 0, 0), 4): cz(2.29, 2.34, .5, 'gasket', ri=.17, seg=40)
    with part('Protection tube', 'Heat-proof steel around the wires. Drawn cut open.', (0, 0, 0), 6): lathe([(-.05, 0), (-.03, .11), (.03, .14), (2.35, .14), (2.35, .105), (.06, .105), (.05, 0)], 'hot', (0, 0, 0), 'z', 40, 60, 330, ch=0)
    with part('Ceramic beads', 'Keep the two wires from touching, even when they glow.', order=3, inst=[(0, 0, .42 + .3 * k) for k in range(6)], exi=lambda i: (1.0, 0, .06 * (i - 2.5))): prism(circ(.07, 20), 0, .27, 'ceramic', 'z', [circ(.02, 10, -.03), circ(.02, 10, .03)], ch=.008)
    with part('Positive wire', 'Nickel and chromium.', (1.6, 0, 0), 4): pipe([(-.03, 0, .3), (-.03, 0, 3.4)], .013, 'cgreen', 0, 10)
    with part('Negative wire', 'Nickel and aluminium.', (2.0, 0, 0), 4): pipe([(.03, 0, .3), (.03, 0, 3.4)], .013, 'gplastic', 0, 10)
    with part('Hot junction', 'The two metals are welded here. Heat makes a small voltage, about 4 mV for each 100 °C.', (1.8, 0, -.6), 5): ball((0, 0, .2), .042, 'machined', 18); [pipe([(x, 0, .3), (0, 0, .2)], .013, c, 0, 10) for x, c in ((-.03, 'cgreen'), (.03, 'gplastic'))]

# ---------- level
@instrument('radar_level', 'Radar level transmitter')
def radar_level():
    head(3.35, (0, 0, .8), '92/%')
    with part('Neck', 'Keeps the electronics away from a warm tank.', (0, 0, .5), 5):
        cz(2.1, 2.6, .24, 'stainless', ri=.12, seg=32, ch=.015); [cz(z, z + .03, .34, 'alu', ri=.24, seg=36) for z in (2.2, 2.3, 2.4)]
        [bolts((0, 0, 2.6), 'z', .18, 4, .025)]; [cz(z, z + .03, .34, 'alu', ri=.24, seg=36) for z in (2.5,)]
    with part('Microwave unit', 'Sends short radio pulses and times how long the echo takes.', (1.3, 0, .4), 4):
        cz(1.9, 2.1, .14, 'brass', seg=24); bx(-.1, .1, -.1, .1, 2.1, 2.2, 'silver', .01); cz(2.2, 2.4, .02, 'copper', seg=10)
        cz(2.38, 2.44, .035, 'brass', seg=6); decal((0, -.101, 2.15), '-y', .16, .06, 'text:26 GHz')
    with part('Flange', 'Closes the opening in the tank top.', (0, 0, 0), 6):
        prism(circ(.95, 56), 1.55, 1.8, 'steel', 'z', [circ(.14, 28)] + [circ(.07, 14, .74 * math.cos(a), .74 * math.sin(a)) for a in [PI / 4 * (i + .5) for i in range(8)]], ch=.015); cz(1.8, 2.05, .3, 'steel', ri=.14, seg=36, ch=.015)
        nameplate((0, -.951, 1.67), '-y', .4, .13); bead_ring((0, 0, 1.8), 'z', .3, .02, 'steel'); [cz(1.799, 1.804, .12, 'machined', .74 * math.cos(a), .74 * math.sin(a), seg=20) for a in [PI / 4 * (i + .5) for i in range(8)]]
    with part('Flange bolts', 'Eight bolts hold it gas-tight.', order=1, inst=[(.74 * math.cos(a), .74 * math.sin(a), 0) for a in [PI / 4 * (i + .5) for i in range(8)]], ex=(0, 0, 1.0)):
        cz(1.2, 1.84, .055, 'steel', seg=14); cz(1.8, 1.9, .1, 'steel', seg=6)
        cz(1.8, 1.812, .115, 'steel', seg=20)
    with part('Gasket', 'Keeps fuel vapour in the tank.', (0, 0, -.45), 4): cz(1.49, 1.54, .62, 'gasket', ri=.4, seg=48)
    with part('Sealing window', 'Plastic that radio waves pass through, but vapour does not.', (0, 0, -.35), 5): lathe([(1.15, 0), (1.5, .13), (1.62, .13), (1.62, 0)], 'wplastic', (0, 0, 0), 'z', 32, ch=.005)
    with part('Horn antenna', 'Shapes the pulses into a narrow beam towards the liquid.', (0, 0, -.95), 5):
        lathe([(1.5, .14), (1.5, .18), (1.4, .18), (.3, .44), (.22, .44), (.22, .41), (.3, .41), (1.38, .14)], 'stainless', (0, 0, 0), 'z', 48, ch=.006)
        torus((0, 0, .26), 'z', .44, .014, 'stainless', 48, 8); [torus((0, 0, z), 'z', .18 + (1.4 - z) * .236, .008, 'dsteel', 40, 6) for z in (1.36,)]
    with part('Tank nozzle', 'Short pipe welded to the tank top. Drawn cut open.', (0, 1.5, -.5), 3):
        lathe([(.62, .5), (.62, .58), (1.2, .58), (1.2, .95), (1.44, .95), (1.44, .5)], 'castgrey', (0, 0, 0), 'z', 48, 70, 290, ch=.012)
        [bead([(.585 * math.cos(q), .585 * math.sin(q), .64) for q in [math.radians(72 + 216 * k / 40) for k in range(41)]], .025, 'dsteel')]

@instrument('float_switch', 'Float switch')
def float_switch():
    with at(z=1.6):
        with part('Float', 'Hollow steel ball that rises with the water.', (-2.2, 0, 0), 2):
            ball((-2.0, 0, 0), .46, 'stainless', 40); torus((-2.0, 0, 0), 'x', .458, .012, 'steel', 40, 8)
            cx(-1.62, -1.54, .09, 'stainless', seg=6)
        with part('Float arm', 'Tilts when the float rises.', (-1.4, 0, 0), 3): cx(-1.56, -.32, .05, 'stainless', seg=16); bx(-.42, -.2, -.05, .05, -.08, .08, 'stainless', .015)
        with part('Hinge pin', 'The arm turns on this pin.', (-.9, -.9, 0), 2):
            cy(-.18, .18, .03, 'steel', -.28, 0, seg=14)
            [cy(*sorted((s * .16, s * .2)), .05, 'steel', -.28, 0, seg=20) for s in (-1, 1)]
        with part('Hinge bracket', 'Holds the arm and stops it at the top and the bottom.', (-.75, 0, 0), 4): [bx(-.42, -.02, s * .1 - .02, s * .1 + .02, -.2, .2, 'stainless', .01) for s in (-1, 1)]; [bx(-.42, -.36, -.1, .1, z - .02, z + .02, 'stainless', .005) for z in (-.18, .18)]
        with part('Float magnet', 'Moves with the arm. It works through the closed wall, so no shaft can leak.', (-.5, .7, 0), 3): cx(-.18, -.04, .07, 'cred', seg=20); cx(-.11, -.04, .071, 'cblue', seg=20)
        with part('Flange', 'Bolted to the side of the bilge well.', (0, 0, 0), 6):
            prism(circ(.8, 52), 0, .2, 'bronze', 'x', [circ(.065, 14, .62 * math.cos(a), .62 * math.sin(a)) for a in [PI / 3 * i for i in range(6)]], ch=.015)
            nameplate((.2005, 0, .5), 'x', .28, .12); [cx(.199, .205, .11, 'machined', y=.62 * math.cos(a), z=.62 * math.sin(a), seg=20) for a in [PI / 3 * i for i in range(6)]]
        with part('Flange bolts', 'Six bolts.', order=1, inst=[(0, .62 * math.cos(a), .62 * math.sin(a)) for a in [PI / 3 * i for i in range(6)]], ex=(1.0, 0, 0)):
            cx(-.2, .26, .05, 'steel', seg=14); cx(.2, .3, .095, 'steel', seg=6)
            cx(-.2, -.13, .095, 'steel', seg=6); cx(.2, .212, .11, 'steel', seg=20)
        with part('Gasket', 'Keeps the water in.', (-.35, 0, 0), 4): cx(-.05, -.01, .76, 'gasket', ri=.35, seg=48)
        with part('Switch magnet', 'Follows the float magnet on the dry side.', (1.5, 0, 0), 4):
            cx(.24, .36, .07, 'cblue', seg=20); cx(.3, .36, .071, 'cred', seg=20); bx(.36, .62, -.02, .02, -.03, .03, 'brass', .005)
            [bolt((x, -.12, z), '-y', .022) for x in (.65, .89) for z in (-.13, .13)]; bx(.66, .88, -.1215, -.12, -.06, .06, 'white', 0); [pipe([(x, -.17, -.09), (x, -.2, -.2), (.7, -.12, -.34)], .018, c, .05, 8) for x, c in ((.68, 'cred'), (.86, 'cblack'))]
        with part('Switch', 'Snaps over when the magnet moves, and opens or closes the circuit.', (1.85, 0, 0), 4): bx(.62, .92, -.12, .12, -.16, .16, 'plastic', .015); bx(.6, .625, -.05, .05, -.12, .1, 'brass', .004); [cy(-.18, -.12, .04, 'brass', x, z, seg=12) for x in (.68, .86) for z in (-.09, .09)]
        with part('Switch housing', 'Watertight case.', (.55, 0, 0), 5):
            cx(.2, 1.05, .42, 'grey', ri=.36, seg=40, ch=.015); cz(-.72, -.38, .15, 'grey', .7, seg=22, ch=.01)
            nameplate((.62, -.4205, .05), '-y', .4, .24); [cx(x, x + .03, .435, 'grey', ri=.41, seg=44, ch=.006) for x in (.24, .98)]; bolt((.35, 0, -.42), '-z', .04)
        with part('Housing cover', 'Unscrews to reach the wires.', (2.75, 0, 0), 0):
            cx(1.06, 1.22, .46, 'grey', seg=40, ch=.02); cx(1.22, 1.3, .16, 'grey', seg=6)
            [cx(1.08, 1.2, .03, 'grey', y=.46 * math.cos(q), z=.46 * math.sin(q), seg=10) for q in [2 * PI * k / 16 for k in range(16)]]
        with part('Cover seal', 'Rubber ring.', (2.4, 0, 0), 1): torus((1.055, 0, 0), 'x', .39, .022, 'rubber', 40, 8)
        with part('Cable gland', 'Grips the cable and keeps water out.', (.55, 0, -.9), 1): gland((.7, 0, -.72), '-z', .09, 'brass')
        with part('Cable', 'Two wires. The switch only says "high" or "not high".', (.55, 0, -1.5), 0): cable([(.7, 0, -.86), (.7, 0, -1.25), (1.1, 0, -1.5)])

@instrument('sight_glass', 'Sight glass')
def sight_glass():
    with part('Glass', 'Thick, hardened glass. The grooves at the back make oil look dark and air look bright.', (0, -1.1, 0), 3): bx(-.2, .2, -.3, -.16, .7, 3.3, 'glass', .02); [bx(x - .01, x + .01, -.165, -.155, .75, 3.25, 'gplastic', 0) for x in (-.12, -.06, 0, .06, .12)]
    with part('Oil', 'Stands at the same height as in the tank.', (0, -.7, 0), 4): bx(-.14, .14, -.15, .06, .62, 2.35, 'yellow', .01)
    with part('Glass gaskets', 'Soft rings on both sides of the glass.', order=2, inst=[(0, -.31, 0), (0, -.15, 0)], exi=lambda i: (0, (-1.6, -.85)[i], 0)): prism(rrect(.46, 2.7, .1, 0, 2.0), -.008, .008, 'gasket', 'y', [rrect(.26, 2.44, .08, 0, 2.0)], ch=0)
    with part('Cover frame', 'Presses the glass on evenly.', (0, -2.3, 0), 1):
        prism(rrect(.82, 3.0, .12, 0, 2.0), -.5, -.32, 'castgrey', 'y', [rrect(.24, 2.4, .08, 0, 2.0)], ch=.02)
        nameplate((0, -.501, 3.36), '-y', .34, .11); [cy(-.502, -.499, .085, 'machined', s * .33, .72 + .43 * k, seg=18) for s in (-1, 1) for k in range(7)]
    with part('Level scale', 'Marks the lowest and highest level.', (0, -3.0, 0), 0): bx(.42, .56, -.52, -.505, .8, 3.2, 'white', 0); [bx(.42, .42 + (.12 if k % 5 == 0 else .07), -.5225, -.52, .8 + .12 * k - .006, .8 + .12 * k + .006, 'black', 0) for k in range(21)]; bx(.42, .56, -.523, -.52, 1.1, 1.13, 'red', 0); bx(.42, .56, -.523, -.52, 2.9, 2.93, 'red', 0)
    with part('Body', 'Steel channel that the oil fills.', (0, 0, 0), 6):
        prism(rrect(.82, 3.0, .12, 0, 2.0), -.13, .3, 'castgrey', 'y', [rrect(.3, 2.6, .08, 0, 2.0)], ch=.02); prism(rrect(.82, 3.0, .12, 0, 2.0), .2, .3, 'castgrey', 'y', ch=.02)
        [bx(s * .403 - .008, s * .403 + .008, -.05, .22, .75, 3.25, 'castgrey', .006) for s in (-1, 1)]; decal((.4115, .08, 2.0), 'x', .12, .3, 'text:PN 16')
    with part('Cover bolts', 'Tightened a little at a time, from the middle outwards.', order=0, inst=[(s * .33, 0, .72 + .43 * k) for s in (-1, 1) for k in range(7)], ex=(0, -3.3, 0)): cy(-.56, .1, .035, 'steel', seg=10); cy(-.58, -.5, .07, 'steel', seg=6)
    for z, s, lab in ((3.72, 1, 'Upper'), (.28, -1, 'Lower')):
        with part(f'{lab} valve', 'Closes if the glass breaks, and for cleaning.', (0, 0, s * .9), 4):
            cz(z - .28, z + .28, .16, 'castgrey', seg=24, ch=.02); cy(-.3, 1.0, .14, 'castgrey', 0, z, seg=24, ch=.02); flange((0, 1.0, z), 'y', .36, 'castgrey', .1, 4)
            cz(z - .3, z - .26, .185, 'castgrey', seg=6); cz(z + .26, z + .3, .185, 'castgrey', seg=6); cy(-.34, -.3, .13, 'castgrey', 0, z, seg=6); cy(.36, .46, .19, 'castgrey', 0, z, seg=6)
        with part(f'{lab} handle', 'Quarter turn.', (0, -1.0, s * .9), 1):
            cy(-.48, -.3, .05, 'steel', 0, z, seg=14); bx(-.08, .5, -.52, -.47, z - .05, z + .05, 'red', .015)
            bx(.42, .504, -.535, -.455, z - .065, z + .065, 'red', .03); cy(-.545, -.52, .05, 'steel', 0, z, seg=6)
        with part(f'{lab} safety ball', 'The rush of oil through a broken glass pushes this ball onto its seat.', (.9, 0, s * .9), 3): ball((0, .35, z), .08, 'machined', 20)
    with part('Drain cock', 'Empties the glass for cleaning.', (0, 0, -1.6), 1):
        cz(-.35, .0, .07, 'brass', seg=18); bx(-.03, .22, -.03, .03, -.2, -.14, 'brass', .01)
        cz(-.12, -.04, .1, 'brass', seg=6); bx(.2, .3, -.04, .04, -.205, -.135, 'red', .015)

# ---------- flow
@instrument('fuel_flow_meter', 'Fuel flow meter')
def fuel_flow_meter():
    head(3.55, (0, 0, 1.0), '9.8/m³/h')
    oval = lambda a, b, t, n=64: [(r * math.cos(k + t), r * math.sin(k + t)) for i in range(n) for k in [2 * PI * i / n] for r in [a * b / math.sqrt((b * math.cos(k)) ** 2 + (a * math.sin(k)) ** 2) * (1.03 if i % 2 else .97)]]
    with at(z=1.3):
        with part('Meter body', 'Two gears fill the chamber, so fuel can only pass by turning them.', (0, 0, 0), 6):
            prism(rrect(2.5, 1.9, .3), -.35, .45, 'castgrey', 'y', [[(.36 + .74 * math.cos(math.radians(a)), .74 * math.sin(math.radians(a))) for a in range(-119, 120, 7)] + [(-.36 + .74 * math.cos(math.radians(a)), .74 * math.sin(math.radians(a))) for a in range(61, 300, 7)]], ch=.02); prism(rrect(2.5, 1.9, .3), .45, .6, 'castgrey', 'y', ch=.02)
            [cy(-.352, -.349, .1, 'machined', x, z, seg=20) for x in (-1.12, 0, 1.12) for z in (-.82, .82)]; plug((.6, .1, .95), 'z', .05)
        with part('Left gear', 'Oval gear. Each turn carries the same small amount of fuel.', (-.6, -1.3, 0), 4): prism([(x - .36, z) for x, z in oval(.7, .37, PI / 2)], -.3, .42, 'steel', 'y', [circ(.08, 16, -.36)], ch=0)
        with part('Right gear', 'Meshes with the other gear, a quarter turn ahead.', (.6, -1.3, 0), 4): prism([(x + .37, z) for x, z in oval(.7, .37, 0)], -.3, .42, 'brass', 'y', [circ(.08, 16, .37)], ch=0)
        with part('Gear shafts', 'Fixed pins that the gears turn on.', order=5, inst=[(-.36, 0, 0), (.37, 0, 0)], ex=(0, -.5, 0)): cy(-.33, .5, .072, 'machined', seg=20)
        with part('Magnet', 'Passes the sensor once in each turn.', (-.6, -1.9, .4), 3): cy(-.31, -.2, .07, 'cred', -.36, .42, seg=16)
        with part('Cover seal', 'Rubber ring that keeps the fuel in.', (0, -2.1, 0), 2): sweep([(x, -.36, z) for x, z in rrect(2.2, 1.62, .25, n=6)], circ(.03, 8), 'rubber', True)
        with part('Front cover', 'Machined flat, so that almost nothing leaks past the gears.', (0, -2.7, 0), 1):
            prism(rrect(2.5, 1.9, .3), -.58, -.38, 'castgrey', 'y', ch=.02); decal((0, -.58, .1), '-y', .9, .56, 'text:FUEL')
            nameplate((0, -.581, -.52), '-y', .7, .3); decal((0, -.581, .5), '-y', .9, .16, 'arrow'); prism(rrect(2.1, 1.5, .25), -.592, -.578, 'castgrey', 'y', [rrect(2.02, 1.42, .22)], ch=.004)
        with part('Cover bolts', 'Hold the cover.', order=0, inst=[(x, 0, z) for x in (-1.12, 0, 1.12) for z in (-.82, .82)] , ex=(0, -3.4, 0)):
            cy(-.62, -.2, .05, 'steel', seg=12); cy(-.68, -.58, .1, 'steel', seg=6)
            cy(-.59, -.578, .125, 'steel', seg=20)
        for s, lab in ((-1, 'Inlet'), (1, 'Outlet')):
            with part(f'{lab} flange', 'Fuel comes in here.' if s < 0 else 'Fuel leaves here.', (s * 1.2, 0, 0), 4):
                cx(s * 1.25, s * 1.6, .32, 'castgrey', ri=.2, seg=32, ch=.015); flange((s * 1.6, 0, 0), 'x' if s > 0 else '-x', .62, 'castgrey', .14, 6, .2)
                gasket((s * 1.602, 0, 0), 'x' if s > 0 else '-x', .42, .2, .02)
        with part('Strainer', 'Fine mesh. A grain of sand could stop the gears.', (-2.3, 0, 0), 3): cx(-1.72, -1.3, .18, 'insul', ri=.165, seg=28); cx(-1.74, -1.7, .22, 'stainless', ri=.165, seg=28)
    with part('Pulse sensor', 'Counts the turns of the gear through the metal wall.', (0, 0, .5), 4):
        cz(2.2, 2.8, .24, 'stainless', seg=30, ch=.015); cz(2.1, 2.2, .1, 'copper', seg=20)
        hexnut(2.3, 2.45, .3); torus((0, 0, 2.3), 'z', .22, .02, 'rubber', 28, 6)

@instrument('mag_flow_meter', 'Magnetic flow meter')
def mag_flow_meter():
    head(3.9, (0, 0, 1.2), '940/m³/h')
    R = 1.0; Z = 1.5
    with part('Measuring pipe', 'Stainless steel, because the magnetic field must pass through it. Drawn cut open.', (0, 0, 0), 5): lathe([(-1.35, R * .84), (-1.35, R * .9), (1.35, R * .9), (1.35, R * .84)], 'stainless', (0, 0, Z), 'x', 52, 50, 310, ch=0)
    with part('Rubber lining', 'Insulates the water from the steel pipe. Drawn cut open.', (0, -.0, 0), 5): lathe([(-1.5, R * .77), (-1.5, R * .83), (1.5, R * .83), (1.5, R * .77)], 'rubber', (0, 0, Z), 'x', 52, 60, 300, ch=0)
    with part('Coils', 'Make a magnetic field across the pipe.', ex=(0, 0, .5), when=(.7, 1)):
        [pipe([(x, y, Z + math.sqrt(max(0, (.98 + .035 * k) ** 2 - y * y))) for x, y in rrect(1.3 - .12 * k, 1.0 - .1 * k, .2, n=4)], .035, 'copper', 0, 8, closed=True) for k in range(4)]
        [pipe([(x, y, Z + math.sqrt(max(0, 1.12 ** 2 - y * y))) for x, y in ((0, -.55), (0, 0), (0, .55))], .05, 'tape', .1, 8)]
    with part('Lower coil', 'The second half of the pair.', (0, 0, -.6), when=(.7, 1)): [pipe([(x, y, Z - math.sqrt(max(0, (.98 + .035 * k) ** 2 - y * y))) for x, y in rrect(1.3 - .12 * k, 1.0 - .1 * k, .2, n=4)], .035, 'copper', 0, 8, closed=True) for k in range(4)]
    with part('Electrodes', 'Two small studs touch the water. Water that moves through the field makes a voltage between them.', order=3, ex=(0, 1.6, 0)): cy(R * .74, R * 1.12, .05, 'machined', 0, Z, seg=16); cy(R * .74, R * .78, .1, 'machined', 0, Z, seg=20); cy(R * 1.0, R * 1.08, .1, 'wplastic', 0, Z, seg=20)
    with part('Front electrode', 'The faster the water, the higher the voltage.', (0, -1.6, 0), 3): cy(-R * 1.12, -R * .74, .05, 'machined', 0, Z, seg=16); cy(-R * .78, -R * .74, .1, 'machined', 0, Z, seg=20); cy(-R * 1.08, -R * 1.0, .1, 'wplastic', 0, Z, seg=20)
    with part('Electrode wires', 'Take the small voltage up to the electronics.', (0, -1.3, 1.6), 3): [pipe([(0, s * 1.1, Z), (0, s * 1.16, Z + .4), (0, s * .6, Z + 1.15), (0, s * .06, Z + 1.3)], .02, c, .2, 8) for s, c in ((-1, 'cred'), (1, 'cblue'))]
    with part('Outer case, back', 'Protects the coils from water and knocks.', (0, 2.6, 0), 2):
        lathe([(-1.29, 1.22), (-1.29, 1.3), (1.29, 1.3), (1.29, 1.22)], 'blue', (0, 0, Z), 'x', 56, 180.4, 359.6, ch=0)
        [lathe([(x, 1.3), (x, 1.315), (x + .04, 1.315), (x + .04, 1.3)], 'blue', (0, 0, Z), 'x', 56, 182, 358, ch=0) for x in (-1.2, 1.16)]
    with part('Outer case, front', 'The other half of the case.', (0, -2.6, 0), 1):
        lathe([(-1.29, 1.22), (-1.29, 1.3), (1.29, 1.3), (1.29, 1.22)], 'blue', (0, 0, Z), 'x', 56, .4, 179.6, ch=0); decal((0, -1.302, Z), '-y', .8, .3, 'text:FLOW')
        nameplate((.0, -1.24, Z - .42), (0, -1.24, -.42), .5, .26); decal((0, -1.235, Z + .45), (0, -1.235, .45), .7, .16, 'arrow'); [lathe([(x, 1.3), (x, 1.315), (x + .04, 1.315), (x + .04, 1.3)], 'blue', (0, 0, Z), 'x', 56, 2, 178, ch=0) for x in (-1.2, 1.16)]
    with part('Flanges', 'Bolted between two lengths of pipe.', order=4, inst=[(-1.4, 0, 0), (1.4, 0, 0)], exi=lambda i: ((-1.1, 1.1)[i], 0, 0)):
        prism(circ(1.42, 60, 0, Z), -.1, .1, 'blue', 'x', [circ(R * .84, 44, 0, Z)] + [circ(.08, 12, 1.2 * math.cos(a), Z + 1.2 * math.sin(a)) for a in [PI / 4 * (i + .5) for i in range(8)]], ch=.015)
        [cx(-.105, .105, .13, 'machined', y=1.2 * math.cos(a), z=Z + 1.2 * math.sin(a), ri=.081, seg=20, ch=0) for a in [PI / 4 * (i + .5) for i in range(8)]]
    with part('Earth rings', 'Connect the water to earth, so that stray currents do not upset the reading.', order=2, inst=[(-1.55, 0, 0), (1.55, 0, 0)], exi=lambda i: ((-1.8, 1.8)[i], 0, 0)):
        cyl((-.02, 0, Z), (.02, 0, Z), 1.05, 'stainless', ri=.78, seg=52, ch=0); bx(-.02, .02, -.08, .08, Z + 1.0, Z + 1.45, 'stainless', 0)
        cyl((-.03, 0, Z + 1.36), (.03, 0, Z + 1.36), .05, 'steel', seg=6)
    with part('Neck', 'Carries the wires up to the head.', (0, 0, 1.0), 4):
        cz(Z + 1.28, Z + 1.72, .24, 'blue', seg=30, ch=.015)
        [bolts((0, 0, Z + 1.7), 'z', .2, 4, .03)]; bead_ring((0, 0, Z + 1.32), 'z', .245, .016, 'blue')

# ---------- signals
@instrument('junction_box', 'Junction box')
def junction_box():
    w, h, d = 1.6, 1.2, .55; F = -d
    with at(z=1.3):
        with part('Lid', 'Kept shut, so that damp cannot reach the terminals.', (0, -2.4, 0), 0):
            prism(rrect(w * 2, h * 2 - .3, .12), F - .12, F, 'grey', 'y', ch=.03); decal((0, F - .12, .35), '-y', 1.3, .5, 'text:SIGNALS')
            nameplate((0, F - .121, -.1), '-y', .9, .4); [bx(s * 1.2 - .02, s * 1.2 + .02, F - .127, F - .118, -.7, .7, 'grey', .003) for s in (-1, 1)]; decal((1.05, F - .1215, -.62), '-y', .3, .3, 'hv')
        with part('Lid screws', 'They cannot fall out when they are loose.', order=0, inst=[(x, 0, z) for x in (-1.45, 1.45) for z in (-.92, .92)], ex=(0, -3.0, 0)):
            cy(F - .17, F + .1, .06, 'steel', seg=16)
            cy(F - .173, F - .168, .035, 'black', seg=6); cy(F - .13, F - .118, .085, 'grey', seg=20)
        with part('Lid seal', 'Foam rubber strip.', (0, -1.9, 0), 1): prism(rrect(w * 2 - .1, h * 2 - .4, .1), F - .0, F + .04, 'rubber', 'y', [rrect(w * 2 - .3, h * 2 - .6, .08)], ch=0)
        with part('Box', 'Cast aluminium or glass-fibre plastic.', (0, 0, 0), 6):
            prism(rrect(w * 2, h * 2 - .3, .12), F + .04, .1, 'grey', 'y', [rrect(w * 2 - .16, h * 2 - .46, .08)], ch=.02); prism(rrect(w * 2, h * 2 - .3, .12), .1, .18, 'grey', 'y', ch=.02)
            [cz(s * 1.05 - .04, s * 1.05 + .04, .11, 'grey', -1.05 + .3 * k, -.2, seg=20) for s in (-1,) for k in range(8)]; [cy(F + .04, .1, .1, 'grey', x, z, seg=16) for x in (-1.45, 1.45) for z in (-.92, .92)]; bolt((1.4, -.2, -1.05), '-z', .07, 'brass')
        with part('Mounting rail', 'The terminals clip onto it.', (0, -.55, 0), 5): bx(-1.4, 1.4, .02, .05, -.17, .17, 'galv', .005); [bx(-1.4, 1.4, -.03, .02, s * .155 - .015, s * .155 + .015, 'galv', 0) for s in (-1, 1)]
        with part('Terminals', 'Each wire from an instrument meets a wire of the long cable here.', order=3, inst=[(-.98 + .13 * k, 0, 0) for k in range(16)], ex=(0, -1.15, 0)):
            bx(-.058, .058, -.36, -.03, -.24, .24, 'gplastic', .008); [cy(-.375, -.36, .035, 'brass', 0, z, seg=10) for z in (-.15, .15)]
            [bx(-.03, .03, -.378, -.376, z - .005, z + .005, 'black', 0) for z in (-.15, .15)]; bx(-.04, .04, -.372, -.36, .06, .085, 'corange', .003); [cz(z, z + .02, .028, 'black', 0, -.3, seg=10) for z in (-.245, .225)]
        with part('Earth terminals', 'Connect the cable screens to the hull at one point.', order=3, inst=[(x, 0, 0) for x in (-1.13, 1.13)], ex=(0, -1.15, .35)): bx(-.058, .058, -.38, -.03, -.26, .26, 'cgreen', .008); bx(-.058, .058, -.382, -.38, -.05, .05, 'yellow', 0)
        with part('Numbered strips', 'Every terminal has a number that is on the wiring drawing.', (0, -1.5, 0), 2): bx(-1.05, 1.05, -.372, -.362, -.05, .05, 'white', 0); [bx(-.98 + .13 * k - .02, -.98 + .13 * k + .02, -.374, -.372, -.03, .03, 'black', 0) for k in range(16)]
        with part('Instrument wires', 'One pair from each instrument.', (0, -.95, -.6), 4): [pipe([(-1.05 + .3 * (k // 2) + .03 * (k % 2), -.2, -1.0), (-1.05 + .3 * (k // 2) + .03 * (k % 2), -.28, -.6), (-.98 + .13 * k, -.3, -.4), (-.98 + .13 * k, -.3, -.22)], .018, ('cred', 'cblack')[k % 2], .12, 8) for k in range(16)]
        with part('Cable pairs', 'Pairs of the long cable that goes to the cabinet.', (0, -.95, .6), 4): [pipe([(.03 * (k - 8), -.2, 1.0), (.03 * (k - 8), -.26, .75), (-.98 + .13 * k, -.3, .45), (-.98 + .13 * k, -.3, .22)], .018, ('wplastic', 'cblue')[k % 2], .12, 8) for k in range(16)]
        with part('Small glands', 'One for the cable of each instrument.', order=2, inst=[(-1.05 + .3 * k, 0, 0) for k in range(8)], ex=(0, 0, -1.2)):
            gland((0, -.2, -1.05), '-z', .07, 'brass')
            cz(-1.09, -1.05, .1, 'brass', 0, -.2, seg=6)
        with part('Instrument cables', 'Come from the transmitters.', order=1, inst=[(-1.05 + .3 * k, 0, 0) for k in range(8)], ex=(0, 0, -2.0)): cz(-1.95, -1.17, .045, 'cblack', 0, -.2, seg=14)
        with part('Large gland', 'For the long cable with many pairs.', (0, 0, 1.2), 2): gland((0, -.2, 1.05), 'z', .19, 'brass')
        with part('Long cable', 'Takes all signals to the cabinet in one sheath.', (0, 0, 2.0), 1): cz(1.35, 2.2, .14, 'cblack', 0, -.2, seg=20)
        with part('Mounting feet', 'Welded to the ship and screwed to the box.', (0, .9, 0), 3):
            [bx(x - .12, x + .12, .18, .24, z - .2, z + .2, 'steel', .01) for x in (-1.3, 1.3) for z in (-1.05, 1.05)]
            [cy(.235, .244, .07, 'steel', x, z, seg=6) for x in (-1.3, 1.3) for z in (-1.05, 1.05)]

@instrument('safety_barrier', 'Safety barrier')
def safety_barrier():
    with part('Mounting rail', 'Also connects the barrier to earth.', (0, 1.6, 0), 6):
        bx(-.7, .7, .56, .6, .98, 1.33, 'galv', .004); [bx(-.7, .7, .5, .56, z - .02, z + .02, 'galv', 0) for z in (.98, 1.33)]
        [prism(rrect(.18, .07, .03, x, 1.155), .558, .602, 'black', 'y', ch=0) for x in (-.45, .45)]
    with part('Case, left half', 'Slim plastic case, one for each signal.', (-1.6, 0, 0), 2):
        prism([(-.55, .25), (.48, .25), (.48, 2.05), (-.55, 2.05), (-.75, 1.8), (-.75, .5)], -.12, -.1, 'gplastic', 'x', ch=.005); [prism(p, -.12, 0, 'gplastic', 'x', ch=0) for p in ([(-.75, .5), (-.72, .5), (-.72, 1.8), (-.75, 1.8)], [(.45, .25), (.48, .25), (.48, 2.05), (.45, 2.05)])]
        [bx(-.123, -.119, -.4 + .1 * k, -.36 + .1 * k, 1.75, 1.95, 'black', 0) for k in range(7)]; [bx(-.123, -.119, -.4 + .1 * k, -.36 + .1 * k, .35, .55, 'black', 0) for k in range(7)]
    with part('Case, right half', 'Clips to the left half.', (1.6, 0, 0), 2):
        prism([(-.55, .25), (.48, .25), (.48, 2.05), (-.55, 2.05), (-.75, 1.8), (-.75, .5)], .1, .12, 'gplastic', 'x', ch=.005); [prism(p, 0, .12, 'gplastic', 'x', ch=0) for p in ([(-.75, .5), (-.72, .5), (-.72, 1.8), (-.75, 1.8)], [(.45, .25), (.48, .25), (.48, 2.05), (.45, 2.05)])]; decal((.121, -.1, 1.15), 'x', .7, .44, 'plate')
        [bx(.119, .123, -.4 + .1 * k, -.36 + .1 * k, 1.75, 1.95, 'black', 0) for k in range(7)]; [bx(.119, .123, -.4 + .1 * k, -.36 + .1 * k, .35, .55, 'black', 0) for k in range(7)]
    with part('Circuit board', 'Carries all the parts.', (0, 0, 0), 5):
        bx(-.08, -.06, -.62, .42, .35, 1.95, 'pcb', 0)
        [bx(-.06, -.056, a, b, z - .008, z + .008, 'copper', 0) for a, b, z in ((-.5, .3, .6), (-.4, .2, .75), (-.55, .1, 1.62), (-.3, .35, 1.85), (-.5, .2, 1.05))]; [cx(-.062, -.05, .02, 'silver', y=y, z=z, seg=10) for y, z in ((-.45, .92), (.1, .92), (-.35, 1.7), (.06, 1.7), (-.32, 1.15), (.1, 1.15), (-.32, 1.32), (.1, 1.32), (-.32, 1.49), (.1, 1.49), (.3, .45), (.3, 1.8))]; bx(-.06, .03, .2, .36, .5, .75, 'cblue', .01); bx(-.06, .02, .22, .36, 1.2, 1.36, 'plastic', .008)
    with part('Fuse', 'Blows first if the voltage is much too high. It cannot be changed, only the whole barrier.', (0, -.95, .7), 3): cy(-.35, .05, .045, 'glass', 0, 1.7, seg=18); [cy(a, a + .08, .05, 'silver', 0, 1.7, seg=18) for a in (-.4, .02)]; cy(-.33, .03, .006, 'copper', 0, 1.7, seg=6)
    with part('Voltage limiters', 'Zener diodes. They lead any voltage above 28 V to earth.', order=3, inst=[(0, 0, z) for z in (1.15, 1.32, 1.49)], exi=lambda i: (0, -1.25, .35 * i - .1)): cy(-.2, -.02, .035, 'black', seg=16); cy(-.07, -.05, .036, 'silver', seg=16); cy(-.32, .1, .008, 'steel', seg=6)
    with part('Current limiter', 'A resistor that keeps the current too small to make a spark that could light vapour.', (0, -.95, -.6), 3): cy(-.35, .0, .05, 'cgreen', 0, .92, seg=18); cy(-.45, .1, .008, 'steel', 0, .92, seg=6); [cy(a, a + .03, .051, c, 0, .92, seg=18) for a, c in ((-.3, 'cred'), (-.22, 'cred'), (-.14, 'black'))]
    with part('Lamp', 'Green while the loop has power.', (0, -1.6, .2), 1): lamp((0, -.74, 1.62), '-y', .035, 'lens_g')
    with part('Tank side terminals', 'Blue marks the circuits that may enter a space with fuel vapour.', order=1, ex=(0, -1.2, 1.0)):
        bx(-.1, .1, -.6, -.36, 2.05, 2.2, 'cblue', .01); cy(-.63, -.6, .045, 'steel', 0, 2.12, seg=12)
        [cy(-.63, -.6, .035, 'steel', x, 2.12, seg=16) for x in (-.05, .05)]; bx(-.105, .105, -.61, -.6, 2.12 - .075, 2.12 - .06, 'white', 0)
    with part('Cabinet side terminals', 'The wires go on to the input card from here.', order=1, ex=(0, -1.2, -1.0)):
        bx(-.1, .1, -.6, -.36, .08, .24, 'cgreen', .01); cy(-.63, -.6, .045, 'steel', 0, .16, seg=12)
        [cy(-.63, -.6, .035, 'steel', x, 0.16, seg=16) for x in (-.05, .05)]; bx(-.105, .105, -.61, -.6, 0.16 - .075, 0.16 - .06, 'white', 0)
    with part('Rail clip', 'Holds the barrier on the rail.', (0, 1.0, -.4), 3): bx(-.09, .09, .48, .54, .84, 1.0, 'dark', .008); bx(-.09, .09, .54, .62, .9, .97, 'dark', .008)
    with part('Earth clip', 'Copper contact to the rail. The barrier only protects if this is sound.', (0, 1.0, .4), 3): bx(-.05, .05, .47, .56, 1.3, 1.42, 'copper', .006)
    with part('Blue tank wires', 'From the transmitter on the tank.', (0, -.9, 1.7), 0): [pipe([(x, -.48, 2.35), (x, -.48, 2.7), (x, -.2, 3.0)], .03, 'cblue', .15, 10) for x in (-.05, .05)]
    with part('Cabinet wires', 'To the input card.', (0, -.9, -1.7), 0): [pipe([(x, -.48, -.05), (x, -.48, -.35), (x, -.2, -.6)], .03, 'cblack', .15, 10) for x in (-.05, .05)]

@instrument('communicator', 'Handheld communicator')
def communicator():
    with at(y=0, z=.2, rx=-12):
        with part('Rubber sleeve', 'Protects it from falls on a steel deck.', (0, 0, -.0), 5):
            prism(rrect(1.12, 2.3, .2, 0, 1.15), -.16, .2, 'yellow', 'y', [rrect(.94, 2.12, .14, 0, 1.15)], ch=.02)
            [bx(s * .56 - .02, s * .56 + .02, -.12, .16, .5 + .12 * k, .56 + .12 * k, 'yellow', .01) for s in (-1, 1) for k in range(11)]
        with part('Front shell', 'Sealed against water and dust.', (0, -1.2, 0), 1):
            prism(rrect(.92, 2.1, .13, 0, 1.15), -.19, -.13, 'dark', 'y', [rrect(.76, .94, .04, 0, 1.55)], ch=.015)
            decal((0, -.1905, 2.11), '-y', .5, .06, 'wide:COMMUNICATOR'); [bolt((s * .4, -.19, z), '-y', .022) for s in (-1, 1) for z in (.18, 2.12)]
        with part('Touch screen', 'Shows the settings and the live value of the instrument.', (0, -1.7, 0), 1): bx(-.38, .38, -.185, -.17, 1.08, 2.02, 'black', .005); decal((0, -.186, 1.55), '-y', .74, .9, 'hart')
        with part('Keys', 'Can be used with gloves on.', (0, -2.2, 0), 0):
            [bx(-.33 + .23 * i, -.15 + .23 * i, -.22, -.18, .28 + .19 * j, .4 + .19 * j, ('gplastic', 'cgreen', 'cred')[(i == 0 and j == 0) + 2 * (i == 2 and j == 0)], .012) for i in range(3) for j in range(4)]
            [decal((-.24 + .23 * i, -.2205, .34 + .19 * j), '-y', .12, .08, 'text:' + t) for (i, j), t in {(0, 3): '1', (1, 3): '2', (2, 3): '3', (0, 2): '4', (1, 2): '5', (2, 2): '6', (0, 1): '7', (1, 1): '8', (2, 1): '9', (1, 0): '0', (0, 0): 'OK', (2, 0): 'X'}.items()]
        with part('Main board', 'Sends its messages as faint tones on top of the 4 to 20 mA signal, so the reading is not disturbed.', (0, -.65, 0), 3):
            bx(-.4, .4, -.1, -.08, .2, 2.1, 'pcb', 0); [bx(x - .09, x + .09, -.13, -.1, z - .09, z + .09, 'plastic', .006) for x, z in ((-.18, .8), (.16, .6), (.0, 1.7))]; cy(-.13, -.1, .1, 'silver', .2, 1.2, seg=20)
            [bx(x - .02, x + .02, -.115, -.1, z - .012, z + .012, c, .002) for x, z, c in [(-.32 + .1 * (k % 7), .3 + .07 * (k // 7) + (.9 if k > 13 else 0), ('enamel', 'black', 'dsteel')[k % 3]) for k in range(28)]]
        with part('Battery', 'Lasts a working day.', (0, .75, 0), 3):
            bx(-.34, .34, .0, .11, .25, 1.35, 'cblue', .02); [bx(x - .03, x + .03, -.01, 0, 1.28, 1.34, 'brass', 0) for x in (-.2, 0, .2)]
            decal((0, .1105, .8), 'y', .5, .4, 'text:7.4 V')
        with part('Back shell', 'Carries the board and the battery.', (0, 1.25, 0), 2): prism(rrect(.92, 2.1, .13, 0, 1.15), .12, .18, 'dark', 'y', ch=.015); [bx(-.44 + .88 * k - .02 * k, -.42 + .86 * k, -.13, .12, .15, 2.15, 'dark', 0) for k in (0, 1)]
        with part('Battery cover', 'Held by one screw.', (0, 1.75, 0), 1):
            bx(-.36, .36, .18, .2, .22, 1.38, 'dark', .008); cy(.2, .22, .04, 'steel', 0, 1.3, seg=14)
            [bx(-.25, .25, .199, .208, .35 + .06 * k, .37 + .06 * k, 'dark', .002) for k in range(5)]
        with part('Hand strap', 'Leaves one hand free on a ladder.', (0, 2.3, 0), 0): sweep([(0, .2 + .22 * math.sin(PI * t / 12), .4 + 1.4 * t / 12) for t in range(13)], rect(.02, .3), 'rubber', up=(0, 1, 0)); [bx(-.2, .2, .18, .24, z - .04, z + .04, 'steel', .008) for z in (.38, 1.82)]
        with part('Lead sockets', 'It does not matter which lead goes where.', (0, 0, 1.2), 2): [cz(2.24, 2.42, .055, c, x, 0, seg=18) for x, c in ((-.2, 'cred'), (.2, 'cblack'))]
    with part('Test leads', 'Clip onto the two loop wires anywhere between the instrument and the cabinet.', (0, 0, 1.9), 1): [pipe([(s * .2, .5, 2.55), (s * .25, .55, 3.0), (s * .9, .4, 3.05), (s * 1.2, 0, 2.4), (s * 1.15, -.1, 1.2)], .028, c, .35, 10) for s, c in ((-1, 'cred'), (1, 'cblack'))]
    with part('Clips', 'Small crocodile clips.', order=0, inst=[(-1.15, 0, 0), (1.15, 0, 0)], ex=(0, 0, -1.0)):
        prism([(-.06, 1.2), (.06, 1.2), (.09, .85), (.02, .5), (-.02, .5), (-.09, .85)], -.15, -.05, 'steel', 'y', ch=.008); bx(-.075, .075, -.16, -.04, .95, 1.2, 'rubber', .01)
        [bx(-.05, .05, -.155, -.045, .52 + .05 * k, .535 + .05 * k, 'dsteel', .002) for k in range(3)]; cy(-.17, -.03, .035, 'steel', 0, .92, seg=14)
    with part('Loop resistor', 'Added when the loop has less than 250 ohm, or the tones would be too faint.', (0, -1.0, -.4), 0): cx(-.16, .16, .05, 'cream', z=.12, y=-.7, seg=18); cx(-.36, .36, .01, 'steel', z=.12, y=-.7, seg=6); [cx(a, a + .03, .051, c, z=.12, y=-.7, seg=18) for a, c in ((-.09, 'cred'), (-.02, 'cgreen'), (.05, 'black'))]

@model('signal_cabinet', 'Signal cabinet', GROUP)
def signal_cabinet():
    y0, y1, h = -.3, .3, 2.0
    shell(-.5, .5, y0, y1, h, [-.5, .5], back=1.0, up=.6)
    with part('Door', 'Has a screen, so that the values can also be read here.', (0, -2.0, 0), 1): door(-.5, .5, .11, h - .02, y0, vent=(.03, .12)); nameplate((0, y0 - .0225, 1.82), '-y', .5, .1, 'wide:SIGNALS', 'wplastic'); nameplate((.0, y0 - .0225, .36), '-y', .16, .09)
    with part('Screen', 'Shows each instrument by its tag, with the value in its own unit.', (0, -2.6, 0), 0):
        bx(-.24, .24, y0 - .05, y0 - .022, 1.28, 1.64, 'dark', .008); decal((0, y0 - .05, 1.46), '-y', .43, .31, 'tags')
        [bolt((x, y0 - .05, z), '-y', .006) for x in (-.225, .225) for z in (1.295, 1.625)]
    with part('Back plate', 'Carries all the components.', (0, 0, 0), 7):
        bx(-.46, .46, .2, .21, .15, 1.93, 'galv', .003)
        [bolt((x, .2, z), '-y', .009) for x in (-.43, .43) for z in (.2, .7, 1.4, 1.88)]
    with part('Mounting rails', 'Standard 35 mm rails.', order=6, inst=[(0, 0, z) for z in (.55, .9, 1.25, 1.62)], ex=(0, -.3, 0)): bx(-.4, .4, .188, .196, -.0175, .0175, 'galv', .001)
    with part('Power supplies', 'Two units give 24 V to every loop. One is enough.', order=4, inst=[(-.28, 0, 1.62), (-.14, 0, 1.62)], ex=(0, -.75, .2)):
        bx(-.055, .055, .04, .186, -.09, .09, 'alu', .004); decal((0, .04, .03), '-y', .08, .05, 'text:24 V'); lamp((0, .04, -.05), '-y', .006, 'lens_g')
        [bx(-.045 + .018 * k, -.035 + .018 * k, .05, .17, .0895, .091, 'black', 0) for k in range(6)]; [cy(.036, .04, .005, 'steel', -.035 + .0175 * k, -.075, seg=10) for k in range(5)]
    with part('Supply switches', 'Small breakers for each group of loops.', order=4, inst=[(.02 + .036 * k, 0, 1.62) for k in range(10)], ex=(0, -.75, .2)):
        bx(-.017, .017, .11, .186, -.045, .045, 'wplastic', .002); bx(-.006, .006, .095, .11, 0, .014, 'cblue', .001)
        [cy(.106, .11, .004, 'steel', 0, z, seg=10) for z in (-.036, .036)]; bx(-.015, .015, .108, .11, .02, .03, 'cblue', 0)
    with part('Safety barriers', 'One for each instrument on a fuel tank. They keep dangerous energy out of the tank.', order=4, inst=[(-.36 + .026 * k, 0, 1.25) for k in range(12)], ex=(0, -.75, .07)): bx(-.0115, .0115, .07, .186, -.055, .055, 'gplastic', .002); bx(-.0105, .0105, .075, .1, .055, .07, 'cblue', .001); lamp((0, .07, .03), '-y', .003, 'lens_g')
    with part('Input cards', 'Measure the current of each loop and turn it into a number.', order=3, inst=[(-.3 + .07 * k, 0, .9) for k in range(8)], ex=(0, -1.05, -.05)):
        bx(-.032, .032, .06, .186, -.075, .075, 'dark', .003); [lamp((-.018 + .012 * (j % 4), .06, .055 - .012 * (j // 4)), '-y', .0025, 'lens_g') for j in range(8)]; bx(-.026, .026, .05, .06, -.065, .02, 'gplastic', .002)
        bx(-.028, .028, .058, .06, .06, .07, 'white', 0); [cy(.046, .05, .003, 'steel', x, -.058 + .0105 * k, seg=8) for x in (-.012, .012) for k in range(8)]
    with part('Network unit', 'Sends the numbers to the control room screen.', (.0, -1.05, -.05), 3): bx(.29, .4, .06, .186, .82, .98, 'cblue', .003); [bx(.31 + .025 * k, .328 + .025 * k, .055, .06, .86, .875, 'black', 0) for k in range(3)]; [lamp((.315 + .025 * k, .06, .94), '-y', .003, 'lens_g') for k in range(3)]
    with part('Terminals', 'Where the long cables from the junction boxes end.', order=4, inst=[(-.38 + .013 * k, 0, .55) for k in range(58)], ex=(0, -.75, -.25)):
        bx(-.0058, .0058, .12, .186, -.035, .035, 'gplastic', 0)
        [cy(.118, .12, .0032, 'steel', 0, z, seg=8) for z in (-.024, .024)]; bx(-.0045, .0045, .1185, .12, -.006, .006, 'white', 0)
    with part('Wiring ducts', 'Slotted channels that keep the wires tidy.', order=5, inst=[(0, 0, z) for z in (.72, 1.08, 1.43, 1.78)], ex=(0, -.42, 0)): bx(-.395, .42, .12, .196, -.022, .022, 'gplastic', .002); [bx(-.41 + .03 * k, -.402 + .03 * k, .119, .15, -.023, .023, 'dark', 0) for k in range(1, 28)]
    with part('Earth bar', 'All cable screens are earthed here, at one end only.', (0, -.5, -.6), 5): bx(-.4, .4, .14, .15, .32, .345, 'copper', .001); [cy(.12, .14, .006, 'brass', -.38 + .04 * k, .332, seg=8) for k in range(20)]
    with part('Signal cables', 'Grey cables carry normal loops. Blue ones come from the fuel tanks.', (0, 0, -0.8), 6):
        [cz(-.12, .5, .013, 'cblue' if k < 3 else 'cblack', -.36 + .08 * k, .1, seg=12) for k in range(10)]
        [bx(-.42, .42, .085, .115, z, z + .02, 'galv', .002) for z in (.24,)]; [gland((-.36 + .08 * k, .1, .13), 'z', .016, 'brass') for k in range(10)]; loom([(-.427, .095, .5), (-.427, .095, 1.1), (-.427, .095, 1.75)], 9, .0045, ('cblue', 'cwhite', 'cblack', 'cred'))
