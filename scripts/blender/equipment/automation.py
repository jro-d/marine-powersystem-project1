"""Motor starters, the PLC and the engine control room. Fronts face -y.

Small devices are drawn in units of 10 cm, like the instruments, and shown enlarged on the ship. The console and the network
cabinet are drawn in metres."""
from common import *
from electrical import shell, mccb
from instruments import cable, hexnut

GROUP = 'Control and starters'
def small(name, title):
    def deco(fn):
        def drawn():
            with at(s=.1): fn()
        return model(name, title, GROUP)(drawn)
    return deco

# ---------- shapes shared by the starters
def contactor_body(x, z, y=.86, w=.56):
    """A three-pole contactor on the mounting plate, front at y - 1.1."""
    bx(x - w, x + w, y - .62, y, z - .62, z + .62, 'gplastic', .03); bx(x - w * .86, x + w * .86, y - 1.0, y - .62, z - .36, z + .36, 'plastic', .03); bx(x - .2, x + .2, y - 1.1, y - 1.0, z - .2, z + .2, 'dark', .02)
    for k in (-1, 0, 1):
        for s in (-1, 1): cy(y - .66, y - .6, .09, 'brass', x + k * w * .62, z + s * .49, seg=12)
def relay_body(x, z, y=.86):
    bx(x - .5, x + .5, y - .7, y, z - .4, z + .4, 'plastic', .03); cy(y - .74, y - .7, .14, 'yellow', x - .2, z + .08, seg=20); cy(y - .74, y - .7, .08, 'red', x + .25, z + .12, seg=16); [cy(y - .72, y - .68, .07, 'brass', x + k * .32, z - .28, seg=12) for k in (-1, 0, 1)]
def breaker_body(x, z, y=.86, s=8.0): mccb(x, y - .085 * s, z, s)
def case(w, h, d, name, lamps=('lens_g', 'lens_r')):
    """Steel box with its door open, so that the inside can be seen."""
    x0, x1, y0, y1 = -w / 2, w / 2, -d / 2, d / 2
    with part('Enclosure', 'Sealed steel box. It keeps oil, salt and curious fingers away from the live parts.', (0, 1.6, 0), 6):
        bx(x0, x1, y1 - .05, y1, 0, h, 'lgrey', .02); [bx(a, a + .05, y0, y1, 0, h, 'lgrey', .01) for a in (x0, x1 - .05)]; [bx(x0, x1, y0, y1, a, a + .05, 'lgrey', .01) for a in (0, h - .05)]
    with part('Wall brackets', 'Hold the box to the frame.', (0, 2.6, 0), 7): [bx(sx * w * .4 - .15, sx * w * .4 + .15, y1, y1 + .06, a, a + .4, 'galv', .01) for sx in (-1, 1) for a in (-.25, h - .15)]
    with part('Mounting plate', 'Carries all the devices.', (0, .9, 0), 5): bx(x0 + .25, x1 - .25, y1 - .2, y1 - .14, .25, h - .25, 'galv', .01)
    with at(x=x1, y=y0, rz=112), at(x=-w):
        with part('Door', 'Can only be opened when the breaker is off. It is shown open here.', (0, -1.8, 0), 1): bx(0, w, -.12, 0, .02, h - .02, 'lgrey', .02); decal((w / 2, -.12, h - .5), '-y', w * .66, .5, 'text:' + name); [cz(q - .2, q + .2, .06, 'steel', w, -.06, seg=12) for q in (h * .18, h * .82)]
        with part('Door seal', 'Rubber strip against water and dust.', (0, .9, 0), 2): prism(rect(w - .2, h - .25, w / 2, h / 2), 0, .05, 'rubber', 'y', [rect(w - .36, h - .41, w / 2, h / 2)], ch=0)
        with part('Buttons and lamps', 'Start and stop by hand, and show what the motor is doing.', (0, -3.0, 0), 0): [lamp((w / 2 - .5 + k, -.12, h * .68), '-y', .14, c) for k, c in enumerate(lamps)]; button((w / 2 - .5, -.12, h * .5), '-y', .15, 'green'); button((w / 2 + .5, -.12, h * .5), '-y', .15, 'red'); [bx(w / 2 + a - .16, w / 2 + a + .16, 0, .5, h * b - .2, h * b + .2, 'gplastic', .02) for a in (-.5, .5) for b in (.5, .68)]
        with part('Main switch', 'Cuts the supply, and can be locked in the off position during repairs.', (0, -3.6, -.6), 0): cy(-.2, -.12, .34, 'yellow', w / 2, h * .27, seg=30); cy(-.3, -.2, .2, 'red', w / 2, h * .27, seg=24); bx(w / 2 - .07, w / 2 + .07, -.48, -.28, h * .27 - .28, h * .27 + .28, 'red', .02)
    with part('Terminals', 'The wires from the PLC and the motor end here.', (0, -1.2, -.6), 3): [bx(x0 + .5 + .22 * k, x0 + .69 + .22 * k, y1 - .6, y1 - .2, .45, .95, 'cgreen' if k == 0 else 'gplastic' if k % 3 else 'cblue', .01) for k in range(int((w - 1.1) / .22))]
    with part('Cable glands', 'Grip the cables and keep water out.', (0, 0, -1.0), 2): [gland((x, 0, 0), '-z', .14, 'brass', L=.2) for x in (-w * .28, 0, w * .28)]
    with part('Supply cable', '440 V from the motor control centre.', (0, 0, -1.9), 1): cable([(-w * .28, 0, -.1), (-w * .28, 0, -1.3)], .13)
    with part('Motor cable', 'To the motor of the machine.', (0, 0, -2.3), 1): cable([(0, 0, -.1), (0, 0, -1.3)], .13)
    with part('Control cable', 'Brings the start order from the PLC, and tells it that the motor runs.', (0, 0, -2.7), 1): cable([(w * .28, 0, -.1), (w * .28, 0, -1.3)], .07, 'cblue')

@small('direct_starter', 'Direct-on-line starter')
def direct_starter():
    case(4, 5.6, 2.1, 'DIRECT')
    with part('Motor breaker', 'Cuts off a short circuit in a few thousandths of a second.', (0, -1.6, .7), 3): breaker_body(-.8, 4.45)
    with part('Contactor', 'One switch joins the motor straight to 440 V. Simple, but the motor draws about five times its normal current as it starts.', (0, -2.2, 0), 3): contactor_body(-.8, 2.95)
    with part('Overload relay', 'Stops the motor if it draws too much current for too long.', (0, -1.5, -.4), 3): relay_body(-.8, 1.85)
    with part('Control transformer', 'Makes a safe low voltage for the coil and the buttons.', (0, -1.4, .7), 3): bx(.55, 1.45, .0, .86, 4.1, 4.9, 'lam', .02); [bx(.45, 1.55, .15, .7, a, a + .25, 'enamel', .03) for a in (4.2, 4.55)]
    with part('Hour counter', 'Shows when the machine is due for service.', (0, -1.7, 0), 3): bx(.6, 1.4, .25, .86, 2.6, 3.3, 'plastic', .03); bx(.7, 1.3, .23, .25, 2.85, 3.1, 'wplastic', 0)
    with part('Power wires', 'Join breaker, contactor and overload relay.', (0, -.9, 0), 4): [pipe([(-1.15 + .35 * k, .55, 4.0), (-1.15 + .35 * k, .3, 3.75), (-1.15 + .35 * k, .3, 3.5)], .05, 'cblack', .1, 10) for k in range(3)]

@small('star_delta_starter', 'Star-delta starter')
def star_delta_starter():
    case(6, 6.6, 2.1, 'STAR-DELTA', ('lens_g', 'lens_a'))
    with part('Motor breaker', 'Cuts off a short circuit in a few thousandths of a second.', (0, -1.6, .7), 3): breaker_body(-1.75, 5.4)
    for x, name, info in ((-1.75, 'Line contactor', 'Closed the whole time that the motor runs.'), (0, 'Delta contactor', 'Closes when the motor is up to speed, and gives each winding the full voltage.'), (1.75, 'Star contactor', 'Closed only during the start. Each winding then gets 58 % of the voltage, and the starting current falls to a third.')):
        with part(name, info, (x * .35, -2.3, 0), 3): contactor_body(x, 3.8)
    with part('Interlock', 'A bar between the last two contactors, so that both can never be closed together. That would be a short circuit.', (0, -2.9, .5), 2): bx(.35, 1.4, -.1, .02, 4.3, 4.44, 'yellow', .02)
    with part('Timer', 'Changes from star to delta after a few seconds.', (.6, -1.7, .7), 3): bx(1.2, 1.9, .1, .86, 5.0, 5.8, 'gplastic', .03); cy(.04, .1, .2, 'cblue', 1.55, 5.5, seg=24)
    with part('Overload relay', 'Stops the motor if it draws too much current for too long.', (0, -1.5, -.4), 3): relay_body(-1.75, 2.6)
    with part('Control transformer', 'Makes a safe low voltage for the coils and the buttons.', (0, -1.4, .7), 3): bx(-.35, .55, .0, .86, 5.0, 5.8, 'lam', .02); [bx(-.45, .65, .15, .7, a, a + .25, 'enamel', .03) for a in (5.1, 5.45)]
    with part('Copper links', 'Join the contactors. Six wires go on to the motor, two for each winding.', (0, -.9, -.8), 4): [bx(-1.4 + .1 * k, 2.1 - .1 * k, .3 + .12 * k, .35 + .12 * k, 1.5 + .22 * k, 1.6 + .22 * k, 'copper', .01) for k in range(3)]; [bx(x + .3 * k - .03, x + .3 * k + .03, .4, .45, 1.6, 3.2, 'copper', .005) for x in (0, 1.75) for k in (-1, 0, 1)]

@small('soft_starter', 'Soft starter')
def soft_starter():
    case(5, 6.6, 2.4, 'SOFT START')
    with part('Motor breaker', 'Cuts off a short circuit in a few thousandths of a second.', (0, -1.8, .8), 3): breaker_body(-1.2, 5.45, 1.0)
    with part('Front cover', 'Carries the keypad.', (0, -3.3, 0), 2): bx(-1.75, .55, -.55, -.45, 1.75, 4.4, 'wplastic', .04); bx(-1.0, -.2, -.6, -.55, 3.5, 4.0, 'black', .02); decal((-.6, -.6, 3.75), '-y', .7, .4, 'text:RAMP'); [button((-.95 + .24 * k, -.55, 3.2), '-y', .07, c) for k, c in enumerate(('green', 'red', 'lgrey', 'lgrey'))]
    with part('Control board', 'Decides how early in each wave the thyristors switch on.', (0, -2.5, 0), 3): bx(-1.6, .4, -.35, -.31, 1.9, 4.25, 'pcb', 0); [bx(x - .15, x + .15, -.44, -.35, z - .15, z + .15, 'plastic', .01) for x, z in ((-1.1, 3.6), (-.3, 3.3), (-.8, 2.5), (0, 2.3))]
    with part('Thyristors', 'Electronic switches, two for each phase. They let more and more of each wave through as the motor speeds up.', order=4, inst=[(-1.25, 0, 3.0), (-.6, 0, 3.0), (.05, 0, 3.0)], ex=(0, -1.7, 0)): bx(-.25, .25, -.1, .2, -.7, .7, 'dark', .03); [cy(-.16, -.1, .1, 'brass', 0, z, seg=14) for z in (-.45, 0, .45)]
    with part('Heat sink', 'Carries away the heat of the thyristors.', (0, -.9, 0), 5): bx(-1.7, .5, .2, .34, 1.9, 4.3, 'alu', .01); [bx(-1.65 + .16 * k, -1.61 + .16 * k, .34, .95, 1.9, 4.3, 'alu', 0) for k in range(14)]
    with part('Cooling fan', 'Blows air through the heat sink.', (0, -.9, -1.1), 4): bx(-1.3, .1, .3, .95, 1.6, 1.88, 'plastic', .03); torus((-.6, .62, 1.59), 'z', .26, .03, 'steel', 28, 8)
    with part('Bypass contactor', 'Takes over when the motor is up to speed, so that the thyristors can cool down.', (.8, -2.0, 0), 3): contactor_body(1.55, 3.3, 1.0)
    with part('Overload relay', 'Stops the motor if it draws too much current for too long.', (.8, -1.5, -.4), 3): relay_body(1.55, 2.1, 1.0)
    with part('Current sensors', 'Measure the current, so that the start stays below its limit.', order=4, inst=[(-1.25, 0, 1.3), (-.6, 0, 1.3), (.05, 0, 1.3)], ex=(0, -1.4, -.5)): torus((0, .5, 0), 'z', .2, .07, 'epoxy', 28, 10)

@small('variable_speed_drive', 'Variable speed drive')
def variable_speed_drive():
    with part('Keypad', 'Shows and sets the speed.', (0, -4.0, 0), 0): bx(-.6, .6, -1.42, -1.3, 4.4, 5.6, 'dark', .04); decal((0, -1.42, 5.2), '-y', .95, .55, 'hmi'); [button((-.36 + .24 * k, -1.42, 4.65), '-y', .07, c) for k, c in enumerate(('green', 'red', 'lgrey', 'lgrey'))]
    with part('Front cover', 'Keeps people away from the capacitors, which stay charged for minutes after the power is off.', (0, -3.2, 0), 1): prism(rrect(3, 5.2, .2, 0, 3.6), -1.3, -1.18, 'wplastic', 'y', [rrect(1.15, 1.15, .05, 0, 5.0)], ch=.03); [bx(s * 1.5 - .06, s * 1.5 + .06, -1.2, -.2, 1.1, 6.1, 'wplastic', .02) for s in (-1, 1)]
    with part('Terminal cover', 'Opened to connect the cables.', (0, -3.2, -.9), 1): bx(-1.5, 1.5, -1.3, -1.18, .05, .95, 'plastic', .03); decal((0, -1.3, .5), '-y', 1.2, .5, 'text:440 V')
    with part('Control board', 'Works out the switching pattern for the speed that is wanted.', (0, -2.4, 0), 2): bx(-1.25, 1.25, -1.0, -.96, 2.6, 5.9, 'pcb', 0); [bx(x - w, x + w, -1.1, -1.0, z - w, z + w, 'plastic', .01) for x, z, w in ((-.6, 5.2, .22), (.5, 4.0, .3), (-.6, 3.4, .16), (.8, 3.1, .12))]
    with part('Capacitors', 'Smooth the direct current.', order=3, inst=[(-.9, 0, 0), (-.3, 0, 0), (.3, 0, 0), (.9, 0, 0)], ex=(0, -1.5, .4)): cz(4.2, 5.8, .26, 'cblue', y=-.5, seg=28, ch=.03); cz(5.8, 5.86, .2, 'alu', y=-.5, seg=24)
    with part('Rectifier', 'Turns the alternating current of the ship into direct current.', (-.3, -1.4, -.2), 3): bx(-1.2, -.2, -.35, -.05, 2.9, 3.8, 'dark', .03); [cy(-.42, -.35, .09, 'brass', -1.0 + .3 * k, 3.35, seg=14) for k in range(3)]
    with part('Power transistors', 'Chop the direct current into a new alternating current of any frequency.', (.3, -1.4, -.2), 3): bx(.2, 1.2, -.35, -.05, 2.9, 3.8, 'dark', .03); [cy(-.42, -.35, .09, 'brass', .4 + .3 * k, 3.35, seg=14) for k in range(3)]
    with part('Copper bars', 'Join rectifier, capacitors and transistors.', (0, -1.9, .1), 3): [bx(-1.1, 1.1, a, a + .04, 3.95 + .12 * k, 4.05 + .12 * k, 'copper', .005) for k, a in enumerate((-.62, -.72))]
    with part('Choke', 'Reduces the disturbance that the drive sends back to the ship’s supply.', (0, -1.6, -.6), 3): [bx(-.9 + .65 * k, -.45 + .65 * k, -.75, -.15, 1.4, 2.4, 'enamel', .06) for k in range(3)]; bx(-1.05, 1.05, -.6, -.3, 1.25, 1.4, 'lam', .01); bx(-1.05, 1.05, -.6, -.3, 2.4, 2.55, 'lam', .01)
    with part('Heat sink', 'Carries away the heat of the power parts.', (0, .5, 0), 5): bx(-1.4, 1.4, -.05, .12, 1.1, 6.1, 'alu', .01); [bx(-1.35 + .18 * k, -1.31 + .18 * k, .12, 1.1, 1.1, 6.1, 'alu', 0) for k in range(16)]
    with part('Fans', 'Blow air through the heat sink. They wear out first.', order=4, inst=[(-.7, 0, 0), (.7, 0, 0)], ex=(0, .5, 1.6)): bx(-.6, .6, .1, 1.15, 6.12, 6.4, 'plastic', .03); torus((0, .62, 6.42), 'z', .42, .03, 'steel', 30, 8); cz(6.38, 6.42, .16, 'dark', y=.62, seg=20)
    with part('Side frame', 'Holds everything together.', (0, 1.5, 0), 6): [bx(s * 1.46 - .04, s * 1.46 + .04, -.2, 1.2, .05, 6.1, 'galv', .01) for s in (-1, 1)]; bx(-1.5, 1.5, 1.14, 1.2, .05, 6.1, 'galv', .01)
    with part('Terminals', 'Supply on the left, motor on the right.', (0, -1.6, -1.0), 3): [bx(-1.2 + .4 * k, -.88 + .4 * k, -.9, -.4, .4, .9, 'plastic' if k != 3 else 'cgreen', .02) for k in range(7)]
    with part('Gland plate', 'Joins the cable screens to earth.', (0, 0, -1.3), 2): bx(-1.45, 1.45, -1.1, 1.1, .0, .06, 'galv', .01); [gland((x, -.6, 0), '-z', .16, 'brass', L=.2) for x in (-.85, 0, .85)]
    with part('Cables', 'Supply, control and screened motor cable.', (0, 0, -2.4), 1): [cable([(x, -.6, -.1), (x, -.6, -1.4)], r, c) for x, r, c in ((-.85, .14, 'cblack'), (0, .07, 'cblue'), (.85, .16, 'cgrey' if 'cgrey' in MATS else 'gplastic'))]

@small('contactor', 'Contactor')
def contactor():
    X = (-.38, 0, .38)
    with part('Front cover', 'Shows by hand and eye whether the contacts are closed.', (0, -3.0, 0), 0): bx(-.62, .62, -1.3, -1.2, -.55, .55, 'plastic', .03); bx(-.16, .16, -1.36, -1.3, -.16, .16, 'yellow', .02); decal((0, -1.3, .38), '-y', .8, .2, 'text:440 V')
    with part('Arc chutes', 'Steel plates that split and cool the spark when the contacts open.', order=1, inst=[(x, 0, s * .42) for x in X for s in (-1, 1)], ex=(0, -2.3, 0)): [bx(-.14, .14, -1.15, -.85, -.09 + .045 * k, -.075 + .045 * k, 'steel', 0) for k in range(5)]
    with part('Moving contacts', 'Three bridges, one for each phase. Each one closes the circuit at two points.', order=2, inst=[(x, 0, 0) for x in X], ex=(0, -1.75, 0)): bx(-.09, .09, -.78, -.73, -.4, .4, 'copper', .01); [bx(-.07, .07, -.73, -.69, s * .33 - .06, s * .33 + .06, 'silver', .005) for s in (-1, 1)]
    with part('Contact springs', 'Press the contacts together, also when they wear.', order=2, inst=[(x, 0, 0) for x in X], ex=(0, -2.05, 0)): pipe(helix((0, -1.0, 0), 'y', .07, .045, 5, 12), .012, 'steel', 0, 6)
    with part('Contact carrier', 'Moves all three bridges at the same time.', (0, -1.3, 0), 3): bx(-.56, .56, -.98, -.84, -.12, .12, 'wplastic', .02); [bx(s * .19 - .03, s * .19 + .03, -.84, -.42, -.12, .12, 'wplastic', .01) for s in (-1, 1)]
    with part('Fixed contacts', 'The cables are connected to these.', order=3, inst=[(x, 0, 0) for x in X], ex=(0, -.85, 0)): [bx(-.09, .09, -.62, -.57, s * .56 - .32, s * .56 + .32, 'copper', .01) or bx(-.07, .07, -.66, -.62, s * .33 - .06, s * .33 + .06, 'silver', .005) for s in (-1, 1)]
    with part('Terminal screws', 'Hold the cables.', order=2, inst=[(x, 0, s * .78) for x in X for s in (-1, 1)], ex=(0, -1.5, 0)): cy(-.74, -.62, .07, 'brass', seg=18); bx(-.05, .05, -.75, -.735, -.008, .008, 'black', 0)
    with part('Upper housing', 'Insulating case around the contacts.', (0, -.35, 0), 4): prism(rrect(1.3, 1.9, .05), -.56, -.4, 'gplastic', 'y', [rrect(.5, .3, .02)], ch=.02); [bx(x - .02, x + .02, -1.18, -.56, s * .62 - .32, s * .62 + .32, 'gplastic', .005) for x in (-.63, -.19, .19, .63) for s in (-1, 1)]
    with part('Moving iron', 'Pulled in by the coil. It takes the contacts with it.', (0, .15, 0), 4): bx(-.45, .45, -.38, -.22, -.16, .16, 'lam', .01); [bx(x - .08, x + .08, -.22, -.12, -.16, .16, 'lam', .005) for x in (-.37, 0, .37)]
    with part('Return spring', 'Opens the contacts as soon as the coil loses power, so a blackout stops the motor.', (0, .55, 0), 3): pipe(helix((0, -.12, 0), 'y', .22, .05, 5, 14), .014, 'steel', 0, 6)
    with part('Coil', 'A small current here switches a large one. The PLC controls this coil.', (0, .95, 0), 4): prism(rrect(.56, .56, .06), .0, .44, 'enamel', 'y', [rrect(.22, .36, .02)], ch=.02); [prism(rrect(.64, .64, .05), a, a + .04, 'wplastic', 'y', [rrect(.22, .36, .02)], ch=0) for a in (-.04, .44)]; [bx(s * .2 - .04, s * .2 + .04, .2, .3, .3, .5, 'brass', .005) for s in (-1, 1)]
    with part('Fixed iron', 'Becomes a magnet when the coil has current.', (0, 1.6, 0), 5): bx(-.45, .45, .5, .66, -.16, .16, 'lam', .01); [bx(x - .08, x + .08, -.02, .5, -.16, .16, 'lam', .005) for x in (-.37, 0, .37)]; [torus((x, -.02, 0), 'y', .06, .012, 'copper', 20, 6) for x in (-.37, .37)]
    with part('Base', 'Clips onto a mounting rail.', (0, 2.3, 0), 6): prism(rrect(1.3, 1.9, .05), .7, .8, 'gplastic', 'y', ch=.02); [bx(s * .62 - .03, s * .62 + .03, -.38, .7, -.95, .95, 'gplastic', .01) for s in (-1, 1)]; bx(-.4, .4, .8, .88, .3, .4, 'gplastic', .01)
    with part('Helper contacts', 'Two small switches that tell the PLC the contactor has closed.', (1.1, 0, 0), 1): bx(.68, .9, -.9, .3, -.5, .5, 'plastic', .02); [cy(-.94, -.9, .05, 'brass', .79, z, seg=12) for z in (-.35, -.12, .12, .35)]

@small('overload_relay', 'Thermal overload relay')
def overload_relay():
    X = (-.42, 0, .42)
    with part('Front cover', 'Sealed after the setting has been made.', (0, -2.7, 0), 0): prism(rrect(1.5, 1.5, .06), -.72, -.62, 'plastic', 'y', [circ(.17, 24, -.35, .35), circ(.11, 20, .15, .42), circ(.09, 20, .48, .42)], ch=.02)
    with part('Setting dial', 'Set to the normal current of the motor.', (0, -2.9, .3), 1): cy(-.76, -.6, .155, 'yellow', -.35, .35, seg=28); bx(-.36, -.34, -.77, -.76, .36, .48, 'black', 0)
    with part('Reset button', 'Pressed by hand after the relay has cooled down.', (0, -3.3, .3), 1): cy(-.8, -.55, .1, 'cblue', .15, .42, seg=22)
    with part('Test button', 'Trips the relay on purpose.', (0, -3.3, .3), 1): cy(-.78, -.55, .08, 'red', .48, .42, seg=20)
    with part('Heaters', 'The current of the motor flows through these windings and warms the strips.', order=2, inst=[(x, 0, 0) for x in X], ex=(0, -1.9, 0)): pipe(helix((0, -.2, -.35), 'z', .1, .075, 7, 14), .018, 'copper', 0, 6)
    with part('Bimetal strips', 'Two metals joined together. They bend as they warm up, because one grows more than the other.', order=3, inst=[(x, 0, 0) for x in X], ex=(0, -1.35, 0)): bx(-.05, .05, -.215, -.2, -.42, .32, 'brass', 0); bx(-.05, .05, -.2, -.185, -.42, .32, 'steel', 0)
    with part('Push bar', 'All three strips push it. If one phase is missing, it moves sooner.', (0, -1.0, .75), 3): bx(-.62, .62, -.28, -.12, .33, .39, 'wplastic', .01); [bx(x - .02, x + .02, -.28, -.12, .24, .33, 'wplastic', 0) for x in (-.5, -.08, .34)]
    with part('Trip lever', 'Snaps over when the bar has moved far enough.', (.7, -.6, .8), 3): prism([(.56, -.2), (.62, -.2), (.62, .5), (.48, .56), (.46, .5), (.56, .44)], -.3, -.2, 'steel', 'y', ch=.005); cy(-.34, -.16, .03, 'brass', .59, .1, seg=14)
    with part('Snap spring', 'Makes the lever move fast.', (.9, -.3, 0), 3): pipe(helix((.68, -.25, -.2), 'z', .045, .04, 8, 12), .01, 'steel', 0, 6)
    with part('Control contacts', 'Open the circuit of the contactor coil, so the motor stops.', (.4, .1, .3), 4): bx(.2, .66, .05, .3, .15, .55, 'gplastic', .02); [bx(.26 + .2 * k, .36 + .2 * k, .0, .05, .2, .5, 'silver', .005) for k in (0, 1)]
    with part('Plug-in pins', 'Fit straight into the contactor above.', order=2, inst=[(x, 0, 0) for x in X], ex=(0, 0, 1.5)): bx(-.05, .05, -.1, -.04, .5, 1.15, 'copper', .01)
    with part('Motor terminals', 'The cables to the motor start here.', order=2, inst=[(x, 0, 0) for x in X], ex=(0, 0, -1.3)): bx(-.12, .12, -.3, .1, -.72, -.45, 'brass', .02); cy(-.38, -.3, .07, 'steel', 0, -.58, seg=16)
    with part('Housing', 'Insulating case with a wall between the phases.', (0, 1.1, 0), 5): bx(-.75, .75, .32, .4, -.75, .75, 'gplastic', .02); [bx(x - .025, x + .025, -.62, .32, -.75, .75, 'gplastic', .005) for x in (-.725, .725)]; [bx(-.75, .75, -.62, .32, z - .025, z + .025, 'gplastic', .005) for z in (-.725, .725)]; [bx(x - .015, x + .015, -.3, .32, -.7, .1, 'gplastic', 0) for x in (-.21, .21)]

# ---------- the PLC
@small('plc_rack', 'Programmable controller (PLC)')
def plc_rack():
    C = [(-.35, 'Analog input card 1', 'Measures the 4 to 20 mA currents of the instruments.', 'cblue'), (.33, 'Analog input card 2', 'Eight more instruments.', 'cblue'), (1.01, 'Digital input card', 'Reads contacts that are open or closed, such as a float switch or a running motor.', 'cgreen'), (1.69, 'Output card', 'Small relays that switch the coils of the motor starters.', 'orange' if 'orange' in MATS else 'yellow'), (2.37, 'Network card', 'Talks to the screens in the control room.', 'gplastic')]
    with part('Mounting rail', 'Steel profile that carries the whole row.', (0, 1.7, 0), 6): bx(-2.9, 2.9, .72, .8, -.25, 1.35, 'galv', .01); [cy(.68, .72, .07, 'steel', x, z, seg=12) for x in (-2.7, 2.7) for z in (0, 1.1)]
    with part('Backplane', 'Joins all cards. Data and power pass through it.', (0, 1.0, 0), 5): bx(-2.7, 2.72, .6, .72, -.1, 1.2, 'plastic', .02); [bx(x - .08, x + .08, .52, .6, .2, .9, 'black', .01) for x in (-1.15, -.35, .33, 1.01, 1.69, 2.37)]
    with part('Power supply', 'Makes 24 V direct current for the cards.', (0, -.9, 0), 4): bx(-2.68, -1.62, -.5, .52, -.2, 1.3, 'lgrey', .03); [bx(-2.6, -1.7, -.51, -.5, .7 + .07 * k, .73 + .07 * k, 'dark', 0) for k in range(6)]; decal((-2.15, -.5, .4), '-y', .7, .3, 'text:24 V')
    with part('Processor', 'Reads all inputs, runs the program and sets the outputs, about a hundred times a second.', (0, -1.6, 0), 4): bx(-1.58, -.72, -.5, .52, -.2, 1.3, 'dark', .03); decal((-1.15, -.5, 1.05), '-y', .7, .26, 'text:CPU'); bx(-1.4, -.9, -.51, -.5, .0, .25, 'black', 0)
    with part('Memory card', 'Holds the program. A new processor takes it over.', (0, -2.6, -.2), 1): bx(-1.32, -1.0, -.66, -.5, .04, .2, 'cblue', .01)
    with part('Backup battery', 'Keeps the clock and the values during a blackout.', (0, -2.6, .7), 1): cx(-1.35, -.95, .1, 'silver', y=-.58, z=.5, seg=22); cx(-.95, -.92, .05, 'brass', y=-.58, z=.5, seg=14)
    for i, (x, name, info, col) in enumerate(C):
        with part(name, info, (0, -2.2 - .25 * i, 0), 3): bx(x - .31, x + .31, -.35, .52, -.2, 1.3, 'lgrey', .02); bx(x - .29, x + .29, -.37, -.35, 1.12, 1.27, col, .005); [bx(x - .24 + .13 * (j % 4), x - .17 + .13 * (j % 4), -.365, -.35, .98 - .09 * (j // 4), 1.03 - .09 * (j // 4), 'gplastic', 0) for j in range(8)]
    with part('Plug-in terminals', 'The wires stay in place when a card is changed.', order=2, inst=[(c[0], 0, 0) for c in C[:4]], ex=(0, -3.9, 0)): bx(-.26, .26, -.56, -.36, -.12, .8, 'gplastic', .02); [cy(-.575, -.56, .025, 'brass', sx * .12, -.05 + .09 * k, seg=8) for k in range(9) for sx in (-1, 1)]
    with part('Wires', 'One pair for each instrument or motor.', order=1, inst=[(c[0], 0, 0) for c in C[:4]], ex=(0, -3.9, -1.0)): [pipe([(-.18 + .09 * k, -.58, .1 + .14 * k), (-.18 + .09 * k, -.72, .0 + .1 * k), (-.18 + .09 * k, -.6, -.45), (-.18 + .09 * k, -.3, -.62)], .022, 'cblue' if k % 2 else 'cblack', .08, 8) for k in range(5)]
    with part('Network cables', 'Two, so that one can fail.', (0, -3.4, -.7), 1): [pipe([(2.27 + .2 * k, -.35, .35), (2.27 + .2 * k, -.65, .3), (2.27 + .2 * k, -.6, -.62)], .04, c, .12, 10) or bx(2.2 + .2 * k, 2.34 + .2 * k, -.45, -.35, .28, .42, 'black', .01) for k, c in enumerate(('cblue', 'cyellow'))]
    with part('Wiring duct', 'Slotted channel that keeps the wires tidy.', (0, 0, -1.5), 2): bx(-2.9, 2.9, .2, .72, -.95, -.9, 'gplastic', .01); [bx(-2.88 + .2 * k, -2.76 + .2 * k, -.35, -.3, -.95, -.5, 'gplastic', 0) for k in range(29)]; bx(-2.9, 2.9, -.35, .2, -.95, -.9, 'gplastic', .01)

@model('network_cabinet', 'Network cabinet', GROUP)
def network_cabinet():
    shell(-.4, .4, -.4, .4, 2.0, [-.4, .4], back=1.0, up=.6)
    with part('Glass door', 'Lets the crew check the lamps without opening it.', (0, -1.9, 0), 1): prism(rect(.794, 1.88, 0, 1.04), -.422, -.4, 'dark', 'y', [rect(.64, 1.7, 0, 1.04)], ch=.004); bx(-.32, .32, -.414, -.408, .19, 1.89, 'glass', 0); bx(.345, .37, -.45, -.42, .95, 1.15, 'steel', .004)
    with part('Mounting posts', 'Standard width, so that any maker’s unit fits.', order=6, inst=[(s * .3, 0, 0) for s in (-1, 1)], ex=(0, .25, 0)): bx(-.02, .02, -.3, -.27, .12, 1.95, 'galv', .002); [bx(-.006, .006, -.302, -.3, .16 + .09 * k, .172 + .09 * k, 'black', 0) for k in range(20)]
    U = [('Patch panel', 'Every network cable of the engine room ends here.', 1.78, .08, 'plastic', .1, 0), ('Network switch A', 'Passes messages between the PLC, the screens and the bridge.', 1.62, .09, 'dark', .3, 1), ('Network switch B', 'A second path. The ship keeps its screens if one switch fails.', 1.48, .09, 'dark', .3, 1), ('Firewall', 'Keeps the machines apart from the internet of the crew.', 1.32, .09, 'cblue', .3, 1), ('Alarm server', 'Collects all values, compares them with their limits and keeps the list of alarms.', 1.06, .2, 'dark', .5, 2), ('Standby alarm server', 'Takes over by itself.', .8, .2, 'dark', .5, 2), ('Battery supply', 'Keeps the screens on for half an hour in a blackout.', .4, .34, 'plastic', .55, 3)]
    for i, (n, info, z, h, c, d, k) in enumerate(U):
        with part(n, info, (0, -.8 - .16 * (i % 4), (z - 1.05) * .5), 3):
            bx(-.28, .28, -.31, -.31 + d, z - h / 2, z + h / 2, c, .004)
            if k < 2: [bx(-.25 + .035 * j, -.225 + .035 * j, -.314, -.31, z - .018, z + .012, 'black', 0) for j in range(12)]
            if k == 1: [lamp((-.237 + .035 * j, -.31, z + .028), '-y', .0045, 'lens_g') for j in range(12)]
            if k == 2: [bx(-.25 + .12 * j, -.15 + .12 * j, -.32, -.31, z - .07, z + .05, 'gplastic', .003) for j in range(4)]; lamp((.25, -.31, z + .05), '-y', .008, 'lens_g')
            if k == 3: decal((0, -.31, z + .05), '-y', .22, .12, 'hmi'); [bx(-.24, .24, -.315, -.31, z - .13 + .025 * j, z - .12 + .025 * j, 'black', 0) for j in range(4)]
    with part('Patch leads', 'Join the panel and the switches.', (0, -1.7, .45), 2): [pipe([(-.237 + .07 * j, -.315, 1.78), (-.237 + .07 * j, -.36, 1.74), (-.237 + .07 * j, -.36, 1.66), (-.237 + .07 * j, -.315, 1.62)], .005, ('cblue', 'cyellow', 'cgreen')[j % 3], .02, 6) for j in range(7)]
    with part('Roof fans', 'Computers fail early when they get warm.', order=2, inst=[(-.15, 0, 0), (.15, 0, 0)], ex=(0, 0, 1.0)): cz(2.017, 2.05, .1, 'dark', seg=28); torus((0, 0, 2.052), 'z', .075, .006, 'steel', 28, 6)
    with part('Network cables', 'From the PLC and up to the bridge.', (0, .4, -.5), 5): [pipe([(-.2 + .05 * j, .2, .02), (-.2 + .05 * j, .25, .3), (-.2 + .05 * j, .25, 1.7), (-.2 + .05 * j, -.1, 1.78)], .008, ('cblue', 'cyellow')[j % 2], .06, 8) for j in range(9)]

@small('control_valve', 'Control valve with positioner')
def control_valve():
    with part('Valve body', 'Cooling water from the engine enters on the left. It leaves to the cooler on the right.', (0, 0, 0), 9):
        for s in (-1, 1): cx(min(s * 1.0, s * 2.1), max(s * 1.0, s * 2.1), .72, 'castgrey', z=1.2, ri=.55, seg=36); flange((s * 2.1, 0, 1.2), (s, 0, 0), .72, 'castgrey', n=8, bore=.55); cx(min(s * 1.95, s * 2.2), max(s * 1.95, s * 2.2), 1.15, 'castgrey', z=1.2, ri=.55, seg=40); bolts((s * 1.95, 0, 1.2), (-s, 0, 0), .92, 8, .1)
        lathe([(.3, .5), (.3, .95), (.7, 1.15), (1.7, 1.15), (2.1, .85), (2.1, .55), (1.6, .8), (.8, .8), (.5, .5)], 'castgrey', (0, 0, 0), 'z', 44, 90, 360, ch=.02)
    with part('Seat', 'Hard ring that the plug closes against.', (0, -2.4, 0), 2): lathe([(1.0, .38), (1.0, .7), (1.16, .7), (1.16, .45)], 'stainless', (0, 0, 0), 'z', 36, ch=.01)
    with part('Plug', 'Lets more water through as it rises.', (0, -2.4, .7), 2): lathe([(1.12, 0), (1.12, .3), (1.3, .52), (1.45, .52), (1.45, 0)], 'stainless', (0, 0, 0), 'z', 36, ch=.01)
    with part('Stem', 'Joins the plug to the actuator above.', (0, -2.4, 1.3), 2): cz(1.45, 4.5, .1, 'machined', seg=20)
    with part('Bonnet and packing', 'Closes the body. Rings around the stem keep the water in.', (0, 0, .7), 5): lathe([(2.1, .12), (2.1, 1.0), (2.3, 1.0), (2.35, .4), (2.9, .36), (2.9, .12)], 'castgrey', (0, 0, 0), 'z', 40, ch=.02); bolts((0, 0, 2.3), 'z', .82, 8, .07)
    with part('Yoke', 'Two arms that carry the actuator.', (0, 0, 1.4), 5): [bx(s * .5 - .09, s * .5 + .09, -.14, .14, 2.9, 4.3, 'castgrey', .03) for s in (-1, 1)]; [bx(-.6, .6, -.3, .3, a, a + .14, 'castgrey', .03) for a in (2.78, 4.24)]
    with part('Position pointer', 'Shows on the spot how far the valve is open.', (0, -1.5, 1.4), 1): bx(-.12, .12, -.16, .16, 3.42, 3.62, 'steel', .02); prism([(.12, 3.45), (.12, 3.59), (.4, 3.52)], -.2, -.16, 'red', 'y', ch=0)
    with part('Scale', 'From closed to open.', (.9, -1.5, 1.4), 1): bx(.38, .62, -.2, -.16, 3.05, 4.05, 'wplastic', .005); [bx(.42, .54, -.205, -.2, 3.1 + .1 * k, 3.115 + .1 * k, 'black', 0) for k in range(10)]
    with part('Lower diaphragm case', 'Air under the diaphragm pushes the valve open.', (0, 0, 2.2), 4): lathe([(4.38, .1), (4.38, .5), (4.55, 1.2), (4.72, 1.55), (4.78, 1.55), (4.78, 1.35), (4.6, 1.05), (4.45, .4)], 'lblue', (0, 0, 0), 'z', 48, ch=.01)
    with part('Diaphragm', 'Rubber sheet, moved by less than 2 bar of air.', (0, 0, 2.9), 3): lathe([(4.78, 0), (4.78, 1.55), (4.84, 1.55), (4.84, 0)], 'rubber', (0, 0, 0), 'z', 48, ch=0); cz(4.84, 4.9, .8, 'steel', seg=36)
    with part('Spring', 'Moves the valve to its safe position when the air fails.', (0, 0, 3.7), 2): pipe(helix((0, 0, 4.92), 'z', .45, .17, 5, 18), .06, 'steel', 0, 8)
    with part('Upper case', 'Holds the spring down.', (0, 0, 4.7), 1): lathe([(4.84, 1.35), (4.84, 1.55), (4.9, 1.55), (5.1, 1.2), (5.85, .7), (5.95, 0), (5.88, 0), (5.78, .62), (5.05, 1.1)], 'lblue', (0, 0, 0), 'z', 48, ch=.01); [cz(4.66, 4.98, .05, 'steel', 1.45 * math.cos(a), 1.45 * math.sin(a), seg=6) for a in [2 * PI * i / 12 for i in range(12)]]
    with part('Positioner', 'Compares the order from the controller with the real position, and adds or releases air until they match.', (-1.5, -1.0, .6), 2): bx(-1.75, -.75, -.5, .4, 3.0, 4.1, 'dark', .06); decal((-1.25, -.5, 3.72), '-y', .7, .42, 'reading:62/%'); [cy(-.54, -.5, .06, 'gplastic', -1.5 + .25 * k, 3.25, seg=12) for k in range(3)]
    with part('Feedback arm', 'Tells the positioner where the stem is.', (-.9, -1.7, 1.2), 1): bx(-.85, -.05, -.26, -.2, 3.48, 3.56, 'stainless', .005); cy(-.3, -.14, .05, 'brass', -.1, 3.52, seg=14)
    with part('Air pipe', 'From the positioner to the diaphragm.', (-1.0, .4, 1.8), 2): pipe([(-1.25, 0, 4.1), (-1.25, 0, 4.3), (-1.0, 0, 4.4), (-.85, 0, 4.62)], .05, 'copper', .08, 10)
    with part('Air filter', 'Cleans the control air and lowers its pressure.', (-2.4, 0, -.1), 2): cz(2.3, 2.9, .2, 'glass', -1.5, .1, seg=26); cz(2.9, 3.05, .24, 'dark', -1.5, .1, seg=26); cz(2.2, 2.3, .22, 'dark', -1.5, .1, seg=26)
    with part('Signal cable', 'Carries the 4 to 20 mA order.', (-2.4, 0, .9), 1): cable([(-1.75, 0, 3.6), (-2.2, 0, 3.6), (-2.4, 0, 3.0)])

@small('alarm_light', 'Alarm light and horn')
def alarm_light():
    with part('Foot', 'Bolted to a post where the whole engine room can see it.', (0, 0, -1.3), 3): cz(0, .12, .6, 'dark', seg=36, ch=.02); bolts((0, 0, .12), 'z', .45, 4, .06)
    with part('Foot seal', 'Keeps out water.', (0, 0, -.9), 4): torus((0, 0, .13), 'z', .32, .03, 'rubber', 36, 8)
    with part('Tube', 'Carries the wires.', (0, 0, -.5), 5): cz(.12, 1.2, .16, 'alu', ri=.12, seg=28)
    with part('Lower housing', 'The wires end here.', (0, 0, 0), 6): cz(1.2, 1.6, .4, 'dark', seg=36, ch=.03)
    L = (('White light', 'General information, such as a telephone call.', 'lens_w'), ('Blue light', 'Fire alarm.', 'lens_b'), ('Yellow light', 'Machinery alarm.', 'lens_a'), ('Red light', 'The CO2 system will flood the room. Everyone must leave at once.', 'lens_r'))
    for i, (n, info, c) in enumerate(L):
        z = 1.62 + .68 * i
        with part(n, info, (0, 0, .75 * (i + 1)), 4): lathe([(z, .34), (z, .4), (z + .6, .4), (z + .6, .34)], c, (0, 0, 0), 'z', 36, ch=.01); [torus((0, 0, z + .1 + .1 * k), 'z', .4, .012, c, 36, 6) for k in range(5)]
    with part('Lamp boards', 'Each light has its own ring of bright LEDs.', order=3, inst=[(0, 0, 1.65 + .68 * i) for i in range(4)], exi=lambda i: (0, -1.4, .75 * (i + 1))): cz(0, .05, .28, 'pcb', seg=26); cz(.05, .45, .1, 'wplastic', seg=20); [bx(.1 * math.cos(a) - .02, .1 * math.cos(a) + .02, .1 * math.sin(a) - .02, .1 * math.sin(a) + .02, .15 + .12 * k, .19 + .12 * k, 'yellow', 0) for a in [2 * PI * j / 8 for j in range(8)] for k in range(3)]
    with part('Horn', 'Louder than the engines: 110 decibels.', (0, -1.2, 3.8), 2): lathe([(0, .12), (.2, .16), (.5, .36), (.62, .42), (.62, .38), (.48, .31), (.2, .11), (0, .07)], 'red', (0, -.05, 4.72), '-y', 36, ch=.01)
    with part('Horn driver', 'Makes the sound.', (0, 1.0, 3.8), 2): cy(-.05, .4, .26, 'dark', z=4.72, seg=30, ch=.03)
    with part('Horn bracket', 'Holds the horn on top.', (0, 0, 3.3), 3): cz(4.34, 4.44, .4, 'dark', seg=36, ch=.02); bx(-.1, .1, .0, .2, 4.44, 4.6, 'steel', .02)
    with part('Clamping rod', 'Holds the stack of lights together.', (1.6, 0, 1.6), 1): cz(1.3, 4.4, .035, 'steel', seg=12)
    with part('Cable gland', 'Grips the cable.', (1.0, 0, 0), 2): gland((.4, 0, 1.4), 'x', .08, 'brass', L=.16)
    with part('Cable', 'From the output card of the PLC.', (1.8, 0, 0), 1): cable([(.5, 0, 1.4), (.9, 0, 1.4), (1.0, 0, .6)])

# ---------- the engine control room
@model('control_console', 'Engine control room console', GROUP)
def control_console():
    W, n = 1.2, 4; X = [(i - 1.5) * W for i in range(n)]; side = [(-.4, 0), (.45, 0), (.45, 1.05), (.12, 1.05), (.02, .86), (-.55, .76), (-.55, .69), (-.4, .66)]
    with part('Console frame', 'Bolted to the deck, because the room shakes and rolls.', (0, 0, 0), 8): [prism(side, x - .012, x + .012, 'dark', 'x', [[(-.3, .12), (.35, .12), (.35, .9), (.1, .8), (-.3, .62)]]) for x in [-2.4 + W * i for i in range(n + 1)]]; bx(-2.4, 2.4, -.36, .43, 0, .08, 'dark', .004)
    for s in (-1, 1):
        with part('End panel, ' + ('left' if s < 0 else 'right'), 'Closes the console.', (s * .8, 0, 0), 2): prism(side, s * 2.412, s * 2.44, 'grey', 'x', ch=.006)
    with part('Front doors', 'Give access to the wiring.', order=1, inst=[(x, 0, 0) for x in X], ex=(0, -1.2, -.2)): [door(a, a + W / 2, .09, .65, -.4, 'lgrey', 'r' if a < 0 else 'l') for a in (-W / 2, 0)]
    with part('Back covers', 'Removable covers.', order=1, inst=[(x, 0, 0) for x in X], ex=(0, 1.1, 0)): bx(-W / 2 + .004, W / 2 - .004, .45, .465, .09, 1.04, 'lgrey', .004)
    with part('Desk plates', 'Carry the levers, buttons and keyboards.', order=3, inst=[(x, 0, 0) for x in X], ex=(0, -.35, .4)): prism([(-.55, .76), (.02, .86), (.02, .875), (-.552, .775)], -W / 2 + .003, W / 2 - .003, 'lgrey', 'x', ch=.002); bx(-W / 2 + .003, W / 2 - .003, -.56, -.545, .69, .775, 'wood' if 'wood' in MATS else 'dark', .003)
    with part('Top plates', 'Carry the screens.', order=3, inst=[(x, 0, 0) for x in X], ex=(0, .3, .5)): bx(-W / 2 + .003, W / 2 - .003, .1, .46, 1.05, 1.066, 'dark', .003)
    with part('Handrail', 'Something to hold in heavy seas.', (0, -1.6, 0), 0): pipe([(-2.35, -.55, .7), (-2.35, -.63, .72), (2.35, -.63, .72), (2.35, -.55, .7)], .017, 'stainless', .05, 12); [cyl((x, -.63, .72), (x, -.55, .7), .011, 'stainless', seg=10) for x in (-1.2, 0, 1.2)]
    names = (('Value screen', 'Shows every instrument by its tag, with the value in its own unit.', 'tags'), ('Oil system screen', 'Shows the pumps and the pressure of the lubricating oil.', 'mimic'), ('Alarm screen', 'Lists what is wrong, with the newest alarm on top.', 'hmi'))
    for i, (nm, info, pic) in enumerate(names):
        x = (i - 1) * 1.3
        with part(nm, info, (x * .3, -.5, 1.1), 2):
            with at(x=x, y=.2, z=1.12, rx=-10): bx(-.6, .6, -.02, .03, .0, .72, 'plastic', .008); decal((0, -.02, .36), '-y', 1.14, .66, pic)
        with part(nm.replace('screen', 'screen stand'), 'Holds the screen firmly.', (x * .3, .5, .9), 3): bx(x - .06, x + .06, .27, .33, 1.066, 1.5, 'steel', .005); bx(x - .15, x + .15, .2, .4, 1.066, 1.08, 'steel', .004)
    sl = math.degrees(math.atan2(.1, .57))
    def desk(x, y=-.27): return at(x=x, y=y, z=.775 + (y + .55) * .175, rx=sl)
    with part('Keyboards', 'Used to choose what the screens show.', order=1, inst=[(-1.3, 0, 0), (1.3, 0, 0)], ex=(0, -.8, .8)):
        with desk(0): bx(-.22, .22, -.09, .09, 0, .018, 'plastic', .005); [bx(-.2 + .03 * k, -.176 + .03 * k, -.07 + .035 * j, -.043 + .035 * j, .018, .024, 'gplastic', .002) for k in range(9) for j in range(4)]; ball((.14, 0, .02), .028, 'cblue', 24)
    for s in (-1, 1):
        with part('Engine lever, ' + ('port' if s < 0 else 'starboard'), 'Sets the speed of this main engine when the bridge hands over control.', (s * .25, -.9, 1.0), 1):
            with desk(s * .16): bx(-.09, .09, -.16, .16, 0, .03, 'dark', .006); bx(-.012, .012, -.13, .13, .03, .032, 'black', 0); cyl((0, .03, .02), (0, .08, .17), .011, 'stainless', seg=12); ball((0, .08, .19), .03, 'black', 20)
    with part('Emergency stops', 'Stop a main engine at once. Covers prevent accidents.', order=1, inst=[(-.45, 0, 0), (.45, 0, 0)], ex=(0, -.7, 1.1)):
        with desk(0, -.2): bx(-.06, .06, -.06, .06, 0, .012, 'yellow', .003); estop((0, 0, .012), 'z', .025)
    with part('Pump buttons', 'Choose which pump is on duty and which stands by.', order=1, inst=[(-2.0, 0, 0), (.75, 0, 0)], ex=(0, -.7, .7)):
        with desk(0): bx(-.17, .17, -.13, .13, 0, .012, 'dark', .003); [button((-.12 + .08 * k, .07 - .07 * j, .012), 'z', .017, ('green', 'red', 'blue')[j]) for k in range(4) for j in range(3)]
    with part('Dial instruments', 'Speed of both engines and air pressure. They work without any computer.', order=1, inst=[(-.12, 0, 0), (.12, 0, 0)], ex=(0, -.6, .55)):
        with at(y=.06, z=.95, rx=-28): cy(-.03, .01, .075, 'black', seg=32); disc((0, -.031, 0), '-y', .066, 'gauge')
    with part('Telephone', 'Works without ship’s power: the voice itself makes the current.', (.5, -.8, .8), 1):
        with desk(2.05): bx(-.09, .09, -.12, .12, 0, .05, 'red', .01); bx(-.035, .035, -.13, .13, .055, .085, 'black', .012); [bx(-.045, .045, s * .1 - .03, s * .1 + .03, .045, .08, 'black', .01) for s in (-1, 1)]
    with part('Computers', 'One for each screen. They fetch the values from the network cabinet.', order=4, inst=[(x, 0, 0) for x in (-1.3, 0, 1.3)], ex=(0, 1.0, .1)): bx(-.1, .1, -.2, .22, .1, .5, 'plastic', .006); lamp((.06, -.2, .44), '-y', .006, 'lens_g')
    with part('Console cables', 'Power and network.', (0, .7, -.4), 5): [pipe([(x, .25, .4), (x, .38, .4), (x, .38, .95), (x, .32, 1.1)], .012, 'cblack', .06, 8) for x in (-1.25, .05, 1.35)]; bx(-2.3, 2.3, .33, .41, .09, .13, 'galv', .002)
    with part('Chairs', 'Fixed to a rail on the deck, so that they stay put in bad weather.', order=0, inst=[(-1.0, -1.15, 0), (1.0, -1.15, 0)], ex=(0, -1.9, 0)): cz(0, .03, .24, 'steel', seg=30); cz(.03, .42, .04, 'stainless', seg=18); bx(-.25, .25, -.25, .25, .42, .52, 'cblue', .04); bx(-.24, .24, -.33, -.25, .56, 1.12, 'cblue', .035); [bx(s * .29 - .03, s * .29 + .03, -.2, .15, .66, .7, 'black', .012) or bx(s * .29 - .015, s * .29 + .015, -.05, .0, .47, .66, 'steel', .003) for s in (-1, 1)]
