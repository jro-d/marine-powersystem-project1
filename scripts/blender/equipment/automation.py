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
def screwhead(x, y, z, r, mat='brass'):
    """A terminal screw with a cross slot, looking towards the front."""
    lathe([(0, 0), (0, r), (r * .35, r), (r * .6, r * .75), (r * .6, 0)], mat, (x, y, z), '-y', 16, ch=0); a = r * .52; [bx(x - u, x + u, y - r * .62, y - r * .58, z - v, z + v, 'black', 0) for u, v in ((a, r * .12), (r * .12, a))]
def contactor_body(x, z, y=.86, w=.56):
    """A three-pole contactor on the mounting plate, front at y - 1.1."""
    bx(x - w, x + w, y - .4, y, z - .62, z + .62, 'gplastic', .03); bx(x - w * .98, x + w * .98, y - .64, y - .4, z - .46, z + .46, 'plastic', .025); bx(x - w * .86, x + w * .86, y - 1.0, y - .62, z - .34, z + .34, 'plastic', .03)
    [bx(x + q * w * .62 - .012, x + q * w * .62 + .012, y - .64, y - .4, z + s * .54 - .08, z + s * .54 + .08, 'gplastic', .004) for q in (-1.5, -.5, .5, 1.5) for s in (-1, 1)]
    bx(x - .2, x + .2, y - 1.08, y - 1.0, z - .14, z + .14, 'dark', .02); bx(x - .1, x + .1, y - 1.1, y - 1.07, z - .05, z + .05, 'cblue', .01); [bx(x - w * .8, x + w * .8, y - 1.004, y - .99, z + q, z + q + .02, 'black', 0) for q in (-.27, .25)]
    nameplate((x, y - 1.004, z + .2), '-y', w * .9, .07, 'wide:440 V  3 POLE', 'wplastic')
    for k in (-1, 0, 1):
        for s in (-1, 1): bx(x + k * w * .62 - .1, x + k * w * .62 + .1, y - .5, y - .4, z + s * .54 - .07, z + s * .54 + .07, 'brass', .008); screwhead(x + k * w * .62, y - .5, z + s * .54, .075, 'steel')
def relay_body(x, z, y=.86):
    bx(x - .5, x + .5, y - .5, y, z - .4, z + .4, 'gplastic', .03); bx(x - .47, x + .47, y - .7, y - .5, z - .12, z + .37, 'plastic', .025); cy(y - .715, y - .7, .17, 'black', x - .2, z + .12, seg=28); cy(y - .75, y - .7, .13, 'yellow', x - .2, z + .12, seg=28); bx(x - .21, x - .19, y - .756, y - .75, z + .13, z + .23, 'black', 0); cy(y - .75, y - .7, .06, 'red', x + .13, z + .16, seg=18); cy(y - .75, y - .7, .06, 'cblue', x + .32, z + .16, seg=18); decal((x + .2, y - .7005, z - .03), '-y', .36, .08, 'text:TEST')
    [bx(x + k * .32 - .1, x + k * .32 + .1, y - .58, y - .5, z - .35, z - .17, 'brass', .008) or screwhead(x + k * .32, y - .58, z - .26, .07, 'steel') for k in (-1, 0, 1)]; [bx(x + k * .32 - .04, x + k * .32 + .04, y - .36, y - .3, z + .4, z + .5, 'copper', .004) for k in (-1, 0, 1)]
def breaker_body(x, z, y=.86, s=8.0): mccb(x, y - .085 * s, z, s)
def ferrules(xs, y, z, cols, up=1, L=.35):
    """Wire ends with their white marker sleeves, going into terminals."""
    for k, x in enumerate(xs): pipe([(x, y, z), (x, y - .05, z + up * .12), (x, y - .02, z + up * L)], .035, cols[k % len(cols)], .06, 8); lathe([(0, 0), (0, .045), (.1, .045), (.1, 0)], 'wplastic', (x, y - .045, z + up * .1), 'z' if up > 0 else '-z', 12, ch=0)
def transformer_small(x0, x1, y0, y1, z0, z1):
    """Control transformer: a stacked core with two coils on their formers, and its terminals."""
    w = x1 - x0; h = z1 - z0; n = 14
    [bx(x0, x1, y0 + (y1 - y0) * (k + .06) / n, y0 + (y1 - y0) * (k + .9) / n, z0, z1, 'lam', 0) for k in range(n)]
    for a in (.22, .62): bx(x0 - .03, x1 + .03, y0 - .1, y1 - .1, z0 + h * a, z0 + h * (a + .22), 'enamel', .05); [bx(x0 - .06, x1 + .06, y0 - .13, y1 - .08, z0 + h * q, z0 + h * q + .03, 'wplastic', .005) for q in (a - .03, a + .22)]
    bx(x0, x1, y0 - .02, y0 + .22, z1, z1 + .12, 'gplastic', .015); [cz(z1 + .12, z1 + .145, .035, 'brass', x0 + w * (k + .5) / 6, y0 + .08, seg=12) for k in range(6)]; [bolt((x, y0, z), '-y', .035) for x in (x0 + .07, x1 - .07) for z in (z0 + .07, z1 - .07)]
def case(w, h, d, name, lamps=('lens_g', 'lens_r')):
    """Steel box with its door open, so that the inside can be seen."""
    x0, x1, y0, y1 = -w / 2, w / 2, -d / 2, d / 2
    with part('Enclosure', 'Sealed steel box. It keeps oil, salt and curious fingers away from the live parts.', (0, 1.6, 0), 6, case=True):
        prism(rrect(w, h, .1, 0, h / 2), y0, y1, 'lgrey', 'y', [rrect(w - .05, h - .05, .08, 0, h / 2)], ch=0); prism(rrect(w - .04, h - .04, .08, 0, h / 2), y1 - .03, y1 - .005, 'lgrey', 'y', ch=0); prism(rrect(w - .02, h - .02, .09, 0, h / 2), y0 + .001, y0 + .03, 'lgrey', 'y', [rrect(w - .28, h - .28, .05, 0, h / 2)], ch=.006)
        bolt((x0 + .3, y1 - .03, .32), '-y', .07, 'brass'); [cy(y1 - .2, y1 - .03, .05, 'steel', x, z, seg=12) for x in (x0 + .4, x1 - .4) for z in (.4, h - .4)]
    with part('Wall brackets', 'Hold the box to the frame.', (0, 2.6, 0), 7): [prism([(sx * w * .4 - .15, a), (sx * w * .4 + .15, a), (sx * w * .4 + .15, a + .4), (sx * w * .4 - .15, a + .4)], y1, y1 + .06, 'galv', 'y', [circ(.05, 14, sx * w * .4, a + (.1 if a < 0 else .3))], ch=.01) for sx in (-1, 1) for a in (-.25, h - .15)]
    with part('Mounting plate', 'Carries all the devices.', (0, .9, 0), 5): prism(rrect(w - .5, h - .5, .06, 0, h / 2), y1 - .2, y1 - .17, 'galv', 'y', ch=.006); [bolt((x, y1 - .2, z), '-y', .05) for x in (x0 + .4, x1 - .4) for z in (.4, h - .4)]; bolt((x1 - .45, y1 - .2, .75), '-y', .06, 'brass')
    with at(x=x1, y=y0, rz=112), at(x=-w):
        with part('Door', 'Can only be opened when the breaker is off. It is shown open here.', (0, -1.8, 0), 1):
            prism(rrect(w, h - .04, .08, w / 2, h / 2), -.12, -.09, 'lgrey', 'y', ch=.012); prism(rrect(w, h - .04, .08, w / 2, h / 2), -.1, 0, 'lgrey', 'y', [rrect(w - .05, h - .09, .06, w / 2, h / 2)], ch=0); nameplate((w / 2, -.1205, h - .5), '-y', w * .66, .4, 'text:' + name, 'wplastic'); decal((w * .5, -.1215, h * .27 + .72), '-y', .42, .42, 'hv'); [decal((w / 2 + a, -.1212, h * .5 - .3), '-y', .5, .13, 'wide:' + t) for a, t in ((-.5, 'START'), (.5, 'STOP'))]
            [cz(q - .2, q + .2, .06, 'steel', w, -.06, seg=16) or cz(q + .2, q + .23, .075, 'steel', w, -.06, seg=16) or bx(w - .24, w - .04, -.02, .01, q - .14, q + .14, 'galv', .004) for q in (h * .18, h * .82)]; [cy(-.16, -.12, .1, 'steel', .22, q, seg=20) or bx(.205, .235, -.165, -.16, q - .06, q + .06, 'black', 0) or bx(.14, .3, 0, .05, q - .05, q + .22, 'galv', .008) for q in (h * .18, h * .82)]; bx(w * .62, w * .92, .0, .02, h * .12, h * .2, 'wplastic', .01)
        with part('Door seal', 'Rubber strip against water and dust.', (0, -.9, 0), 2): prism(rrect(w - .2, h - .25, .06, w / 2, h / 2), 0, .05, 'rubber', 'y', [rrect(w - .32, h - .37, .04, w / 2, h / 2)], ch=.008)
        with part('Buttons and lamps', 'Start and stop by hand, and show what the motor is doing.', (0, -3.0, 0), 0):
            [lamp((w / 2 - .5 + k, -.12, h * .68), '-y', .14, c) for k, c in enumerate(lamps)]; button((w / 2 - .5, -.12, h * .5), '-y', .15, 'green'); button((w / 2 + .5, -.12, h * .5), '-y', .15, 'red')
        with part('Contact blocks', 'Clipped to the back of the buttons. They switch the circuit when a button is pressed.', (0, -.6, 0), 1):
            for k, a in enumerate((-.5, .5)):
                for b in (.5, .68): cy(.001, .06, .17, 'black', w / 2 + a, h * b, seg=8); bx(w / 2 + a - .15, w / 2 + a + .15, .06, .5, h * b - .18, h * b + .18, 'gplastic', .02); [cy(.5, .53, .04, 'brass', w / 2 + a + q, h * b + .09, seg=12) for q in (-.08, .08)]; pipe([(w / 2 + a + .08, .53, h * b + .09), (w / 2 + a + .1, .62, h * b), (w - .7, .5, h * b - .25), (w - .3, .3, h * .42)], .03, ('cred', 'cblue')[k], .15, 8)
        with part('Main switch', 'Cuts the supply, and can be locked in the off position during repairs.', (0, -3.6, -.6), 0): prism(rrect(.8, .8, .08, w / 2, h * .27), -.15, -.12, 'yellow', 'y', ch=.01); cy(-.24, -.15, .3, 'yellow', w / 2, h * .27, seg=36); cy(-.32, -.24, .2, 'red', w / 2, h * .27, seg=32); prism(rrect(.15, .58, .06, w / 2, h * .27), -.5, -.3, 'red', 'y', ch=.025); [decal((w / 2 + q, -.1505, h * .27 + r), '-y', .14, .1, 'text:' + t) for q, r, t in ((0, .345, 'I'), (.345, 0, 'O'))]
    with part('Terminals', 'The wires from the PLC and the motor end here.', (0, -1.2, -.6), 3):
        n = int((w - 1.1) / .22); X = [x0 + .595 + .22 * k for k in range(n)]; bx(x0 + .42, x0 + .5 + .22 * n + .1, y1 - .26, y1 - .2, .6, .8, 'galv', .004); [bx(x - .095, x + .095, y1 - .6, y1 - .24, .45, .95, 'cgreen' if k == 0 else 'gplastic' if k % 3 else 'cblue', .014) or [screwhead(x, y1 - .6, z, .05, 'steel') for z in (.56, .84)] for k, x in enumerate(X)]; bx(x0 + .5, x0 + .5 + .22 * n, y1 - .612, y1 - .6, .67, .73, 'white', 0); ferrules(X[1:], y1 - .5, .42, ('cblack', 'cblack', 'cblue'), -1, .24)
    with part('Wiring duct', 'Slotted channel that keeps the wires tidy.', (0, -.55, 0), 4): b = x1 - .42; bx(b - .14, b + .14, y1 - .24, y1 - .2, 1.25, h - .5, 'gplastic', 0); m = int((h - 1.9) / .16); [bx(b + s * .14 - .012, b + s * .14 + .012, y1 - .6, y1 - .2, 1.27 + .16 * k, 1.37 + .16 * k, 'gplastic', 0) for s in (-1, 1) for k in range(m + 1)]; bx(b - .15, b + .15, y1 - .63, y1 - .6, 1.25, h - .5, 'gplastic', .006)
    with part('Cable glands', 'Grip the cables and keep water out.', (0, 0, -1.0), 2): [gland((x, 0, 0), '-z', .14, 'brass', L=.2) for x in (-w * .28, 0, w * .28)]
    with part('Supply cable', '440 V from the motor control centre.', (0, 0, -1.9), 1): cable([(-w * .28, 0, -.1), (-w * .28, 0, -1.3)], .13); [cyl((-w * .28 + .05 * math.cos(q), .05 * math.sin(q), -1.31), (-w * .28 + .05 * math.cos(q), .05 * math.sin(q), -1.299), .032, 'copper', seg=12) for q in (.5, 2.6, 4.7)]
    with part('Motor cable', 'To the motor of the machine.', (0, 0, -2.3), 1): cable([(0, 0, -.1), (0, 0, -1.3)], .13); [cyl((.05 * math.cos(q), .05 * math.sin(q), -1.31), (.05 * math.cos(q), .05 * math.sin(q), -1.299), .032, 'copper', seg=12) for q in (.5, 2.6, 4.7)]
    with part('Control cable', 'Brings the start order from the PLC, and tells it that the motor runs.', (0, 0, -2.7), 1): cable([(w * .28, 0, -.1), (w * .28, 0, -1.3)], .07, 'cblue')

@small('direct_starter', 'Direct-on-line starter')
def direct_starter():
    case(4, 5.6, 2.1, 'DIRECT')
    with part('Motor breaker', 'Cuts off a short circuit in a few thousandths of a second.', (0, -1.6, .7), 3): breaker_body(-.8, 4.45)
    with part('Contactor', 'One switch joins the motor straight to 440 V. Simple, but the motor draws about five times its normal current as it starts.', (0, -2.2, 0), 3): contactor_body(-.8, 2.95)
    with part('Overload relay', 'Stops the motor if it draws too much current for too long.', (0, -1.5, -.4), 3): relay_body(-.8, 1.85)
    with part('Control transformer', 'Makes a safe low voltage for the coil and the buttons.', (0, -1.4, .7), 3): transformer_small(.4, 1.15, .3, .86, 4.1, 4.8)
    with part('Hour counter', 'Shows when the machine is due for service.', (0, -1.7, 0), 3): bx(.4, 1.15, .3, .86, 2.6, 3.3, 'plastic', .03); bx(.46, 1.09, .285, .3, 2.88, 3.12, 'wplastic', .006); decal((.775, .2845, 3.0), '-y', .56, .18, 'text:04127.5'); decal((.775, .2995, 2.74), '-y', .4, .1, 'wide:HOURS')
    with part('Power wires', 'Join breaker, contactor and overload relay.', (0, -.9, 0), 4):
        [pipe([(-1.15 + .35 * k, .55, 4.0), (-1.15 + .35 * k, .3, 3.75), (-1.15 + .35 * k, .3, 3.5)], .05, 'cblack', .1, 10) for k in range(3)]
        [pipe([(-1.15 + .35 * k, .35, 2.4), (-1.15 + .35 * k, .25, 2.32), (-1.12 + .32 * k, .3, 2.25)], .05, 'cblack', .05, 10) for k in range(3)]; [pipe([(-1.12 + .32 * k, .3, 1.55), (-1.12 + .32 * k, .22, 1.35), (-.9 + .25 * k, .4, 1.05)], .05, 'cblack', .1, 10) for k in range(3)]

@small('star_delta_starter', 'Star-delta starter')
def star_delta_starter():
    case(6, 6.6, 2.1, 'STAR-DELTA', ('lens_g', 'lens_a'))
    with part('Motor breaker', 'Cuts off a short circuit in a few thousandths of a second.', (0, -1.6, .7), 3): breaker_body(-1.75, 5.4)
    for x, name, info in ((-1.75, 'Line contactor', 'Closed the whole time that the motor runs.'), (0, 'Delta contactor', 'Closes when the motor is up to speed, and gives each winding the full voltage.'), (1.75, 'Star contactor', 'Closed only during the start. Each winding then gets 58 % of the voltage, and the starting current falls to a third.')):
        with part(name, info, (x * .35, -2.3, 0), 3): contactor_body(x, 3.8)
    with part('Interlock', 'A bar between the last two contactors, so that both can never be closed together. That would be a short circuit.', (0, -2.9, .5), 2):
        bx(.35, 1.4, -.1, .02, 4.3, 4.44, 'yellow', .02)
        [screwhead(x, -.1, 4.37, .04, 'steel') for x in (.45, 1.3)]; decal((.875, -.1005, 4.37), '-y', .5, .09, 'wide:INTERLOCK')
    with part('Timer', 'Changes from star to delta after a few seconds.', (.6, -1.7, .7), 3): bx(1.2, 1.9, .1, .86, 5.0, 5.8, 'gplastic', .03); cy(.085, .1, .24, 'black', 1.55, 5.48, seg=30); cy(.03, .09, .17, 'cblue', 1.55, 5.48, seg=30); bx(1.54, 1.56, .022, .03, 5.5, 5.64, 'white', 0); [bx(1.55 + .215 * math.sin(q) - .008, 1.55 + .215 * math.sin(q) + .008, .08, .085, 5.48 + .215 * math.cos(q) - .008, 5.48 + .215 * math.cos(q) + .008, 'white', 0) for q in [-2.2 + .55 * k for k in range(9)]]; nameplate((1.55, .0995, 5.13), '-y', .5, .12, 'wide:STAR  DELTA', 'wplastic'); [screwhead(1.3 + .165 * k, .1, 5.74, .03, 'steel') for k in range(4)]
    with part('Overload relay', 'Stops the motor if it draws too much current for too long.', (0, -1.5, -.4), 3): relay_body(-1.75, 2.6)
    with part('Control transformer', 'Makes a safe low voltage for the coils and the buttons.', (0, -1.4, .7), 3): transformer_small(-.35, .5, .3, .86, 5.0, 5.7)
    with part('Copper links', 'Join the contactors. Six wires go on to the motor, two for each winding.', (0, -.9, -.8), 4): [bx(-1.4 + .1 * k, 2.1 - .1 * k, .3 + .12 * k, .35 + .12 * k, 1.5 + .22 * k, 1.6 + .22 * k, 'copper', .01) for k in range(3)]; [bx(x + .3 * k - .03, x + .3 * k + .03, .4, .45, 1.6, 3.2, 'copper', .005) for x in (0, 1.75) for k in (-1, 0, 1)]

@small('soft_starter', 'Soft starter')
def soft_starter():
    case(5, 6.6, 2.4, 'SOFT START')
    with part('Motor breaker', 'Cuts off a short circuit in a few thousandths of a second.', (0, -1.8, .8), 3): breaker_body(-1.2, 5.45, 1.0)
    with part('Front cover', 'Carries the keypad.', (0, -3.3, 0), 2):
        bx(-1.75, .55, -.55, -.45, 1.75, 4.4, 'wplastic', .04); bx(-1.0, -.2, -.6, -.55, 3.5, 4.0, 'black', .02); decal((-.6, -.6, 3.75), '-y', .7, .4, 'text:RAMP'); [button((-.95 + .24 * k, -.55, 3.2), '-y', .07, c) for k, c in enumerate(('green', 'red', 'lgrey', 'lgrey'))]
        [bx(-1.6 + .1 * k, -1.54 + .1 * k, -.555, -.55, 1.85, 2.3, 'black', 0) for k in range(20)]; decal((-.6, -.5505, 2.7), '-y', .34, .34, 'hv'); [bolt((x, -.55, z), '-y', .04) for x in (-1.65, .45) for z in (1.85, 4.3)]
    with part('Control board', 'Decides how early in each wave the thyristors switch on.', (0, -2.5, 0), 3):
        bx(-1.6, .4, -.35, -.31, 1.9, 4.25, 'pcb', 0); [bx(x - .15, x + .15, -.44, -.35, z - .15, z + .15, 'plastic', .01) for x, z in ((-1.1, 3.6), (-.3, 3.3), (-.8, 2.5), (0, 2.3))]
        [bx(-1.5 + .11 * k, -1.43 + .11 * k, -.385, -.35, 2.0, 2.05, ('enamel', 'black')[k % 2], .003) for k in range(17)]; [cy(-.55, -.35, .08, 'alu', x, 4.0, seg=18) for x in (-1.4, -1.18)]; bx(-.5, .2, -.46, -.35, 3.95, 4.15, 'cgreen', .01); [screwhead(-.44 + .11 * k, -.46, 4.05, .03, 'steel') for k in range(6)]; [bolt((x, -.35, z), '-y', .035) for x in (-1.52, .32) for z in (1.95, 4.2)]
    with part('Thyristors', 'Electronic switches, two for each phase. They let more and more of each wave through as the motor speeds up.', order=4, inst=[(-1.25, 0, 3.0), (-.6, 0, 3.0), (.05, 0, 3.0)], ex=(0, -1.7, 0)):
        bx(-.25, .25, -.1, .2, -.7, .7, 'dark', .03); [cy(-.16, -.1, .1, 'brass', 0, z, seg=14) for z in (-.45, 0, .45)]
        [bolt((x, -.1, z), '-y', .035) for x in (-.18, .18) for z in (-.62, .62)]; [bx(-.09, .09, -.2, -.16, z - .09, z + .09, 'copper', .006) for z in (-.45, .45)]; decal((0, -.1005, .22), '-y', .3, .1, 'plate')
    with part('Heat sink', 'Carries away the heat of the thyristors.', (0, -.9, 0), 5): bx(-1.7, .5, .2, .34, 1.9, 4.3, 'alu', .01); [bx(-1.65 + .16 * k, -1.61 + .16 * k, .34, .95, 1.9, 4.3, 'alu', 0) for k in range(14)]
    with part('Cooling fan', 'Blows air through the heat sink.', (0, -.9, -1.1), 4):
        bx(-1.3, .1, .3, .95, 1.6, 1.88, 'plastic', .03); torus((-.6, .62, 1.59), 'z', .26, .03, 'steel', 28, 8)
        [cyl((-.6, .62, 1.595), (-.6 + .25 * math.cos(q), .62 + .25 * math.sin(q), 1.595), .014, 'steel', seg=6) for q in (0, PI / 2, PI, 3 * PI / 2)]; torus((-.6, .62, 1.59), 'z', .14, .014, 'steel', 24, 6); cz(1.6, 1.62, .27, 'black', -.6, .62, seg=30)
    with part('Bypass contactor', 'Takes over when the motor is up to speed, so that the thyristors can cool down.', (.2, -2.0, 0), 3): contactor_body(1.55, 3.3, 1.0)
    with part('Overload relay', 'Stops the motor if it draws too much current for too long.', (.2, -1.5, -.4), 3): relay_body(1.55, 2.1, 1.0)
    with part('Current sensors', 'Measure the current, so that the start stays below its limit.', order=4, inst=[(-1.25, 0, 1.3), (-.6, 0, 1.3), (.05, 0, 1.3)], ex=(0, -1.4, -.5)): torus((0, .5, 0), 'z', .2, .07, 'epoxy', 28, 10)

@small('variable_speed_drive', 'Variable speed drive')
def variable_speed_drive():
    with part('Keypad', 'Shows and sets the speed.', (0, -4.0, 0), 0):
        bx(-.6, .6, -1.42, -1.3, 4.4, 5.6, 'dark', .04); decal((0, -1.42, 5.2), '-y', .95, .55, 'hmi'); [button((-.36 + .24 * k, -1.42, 4.65), '-y', .07, c) for k, c in enumerate(('green', 'red', 'lgrey', 'lgrey'))]
        prism(rrect(1.08, .68, .04, 0, 5.2), -1.45, -1.42, 'plastic', 'y', [rrect(.96, .56, .02, 0, 5.2)], ch=.008)
    with part('Front cover', 'Keeps people away from the capacitors, which stay charged for minutes after the power is off.', (0, -3.2, 0), 1):
        prism(rrect(3, 5.2, .2, 0, 3.6), -1.3, -1.18, 'wplastic', 'y', [rrect(1.15, 1.15, .05, 0, 5.0)], ch=.03); [bx(s * 1.5 - .06, s * 1.5 + .06, -1.2, -.2, 1.1, 6.1, 'wplastic', .02) for s in (-1, 1)]
        [bx(-1.25, -.75, -1.304, -1.3, 1.4 + .09 * k, 1.44 + .09 * k, 'black', 0) for k in range(9)]; [bx(.75, 1.25, -1.304, -1.3, 1.4 + .09 * k, 1.44 + .09 * k, 'black', 0) for k in range(9)]; decal((0, -1.3005, 3.2), '-y', .7, .7, 'hv'); decal((0, -1.3005, 2.6), '-y', 1.7, .2, 'wide:WAIT 5 MINUTES'); [bolt((x, -1.3, z), '-y', .05) for x in (-1.35, 1.35) for z in (1.15, 6.05)]; nameplate((0, -1.3005, 1.75), '-y', .9, .5)
    with part('Terminal cover', 'Opened to connect the cables.', (0, -3.2, -.9), 1): bx(-1.5, 1.5, -1.3, -1.18, .05, .95, 'plastic', .03); decal((0, -1.3, .5), '-y', 1.2, .5, 'text:440 V')
    with part('Control board', 'Works out the switching pattern for the speed that is wanted.', (0, -2.4, 0), 2):
        bx(-1.25, 1.25, -1.0, -.96, 2.6, 5.9, 'pcb', 0); [bx(x - w, x + w, -1.1, -1.0, z - w, z + w, 'plastic', .01) for x, z, w in ((-.6, 5.2, .22), (.5, 4.0, .3), (-.6, 3.4, .16), (.8, 3.1, .12))]
        [bx(-1.1 + .12 * k, -1.03 + .12 * k, -1.03, -1.0, 2.7, 2.76, ('enamel', 'black', 'dsteel')[k % 3], .003) for k in range(19)]; [cy(-1.18, -1.0, .08, 'alu', x, 5.65, seg=18) for x in (-1.05, -.85, -.65)]; bx(.1, 1.15, -1.1, -1.0, 5.5, 5.75, 'cgreen', .01); [screwhead(.18 + .11 * k, -1.1, 5.62, .035, 'steel') for k in range(9)]; [bolt((x, -1.0, z), '-y', .04) for x in (-1.17, 1.17) for z in (2.68, 5.82)]
    with part('Capacitors', 'Smooth the direct current.', order=3, inst=[(-.9, 0, 0), (-.3, 0, 0), (.3, 0, 0), (.9, 0, 0)], ex=(0, -1.5, .4)):
        cz(4.2, 5.8, .26, 'cblue', y=-.5, seg=28, ch=.03); cz(5.8, 5.86, .2, 'alu', y=-.5, seg=24)
        [cz(5.86, 5.9, .05, 'brass', x, -.5, seg=6) for x in (-.1, .1)]; decal((0, -.7605, 5.0), '-y', .3, .5, 'plate'); cz(4.17, 4.2, .27, 'black', y=-.5, seg=28)
    with part('Rectifier', 'Turns the alternating current of the ship into direct current.', (-.3, -1.4, -.2), 3):
        bx(-1.2, -.2, -.35, -.05, 2.9, 3.8, 'dark', .03); [cy(-.42, -.35, .09, 'brass', -1.0 + .3 * k, 3.35, seg=14) for k in range(3)]
        [bolt((-0.7 + sx * .43, -.35, z), '-y', .045) for sx in (-1, 1) for z in (2.99, 3.71)]; [bx(-0.7 + .3 * k - .1, -0.7 + .3 * k + .1, -.37, -.35, 3.25, 3.45, 'copper', .005) for k in (-1, 0, 1)]; decal((-0.7, -.3505, 3.07), '-y', .5, .12, 'plate')
    with part('Power transistors', 'Chop the direct current into a new alternating current of any frequency.', (.3, -1.4, -.2), 3):
        bx(.2, 1.2, -.35, -.05, 2.9, 3.8, 'dark', .03); [cy(-.42, -.35, .09, 'brass', .4 + .3 * k, 3.35, seg=14) for k in range(3)]
        [bolt((0.7 + sx * .43, -.35, z), '-y', .045) for sx in (-1, 1) for z in (2.99, 3.71)]; [bx(0.7 + .3 * k - .1, 0.7 + .3 * k + .1, -.37, -.35, 3.25, 3.45, 'copper', .005) for k in (-1, 0, 1)]; decal((0.7, -.3505, 3.07), '-y', .5, .12, 'plate')
    with part('Copper bars', 'Join rectifier, capacitors and transistors.', (0, -1.9, .1), 3):
        [bx(-1.1, 1.1, a, a + .04, 3.95 + .12 * k, 4.05 + .12 * k, 'copper', .005) for k, a in enumerate((-.62, -.72))]
        [screwhead(x, a, 4.0 + .12 * k, .035, 'steel') for k, a in enumerate((-.62, -.72)) for x in (-1.0, -.35, .35, 1.0)]; bx(-1.12, 1.12, -.665, -.635, 3.93, 4.19, 'tape', .002)
    with part('Choke', 'Reduces the disturbance that the drive sends back to the ship’s supply.', (0, -1.6, -.6), 3): [lathe([(1.42, .15)] + [(1.42 + (j + q) * .98 / 14, .29 if q in (.2, .8) else .305) for j in range(14) for q in (0, .2, .5, .8)][1:] + [(2.4, .15)], 'enamel', (-.675 + .65 * k, -.45, 0), 'z', 28, ch=0) for k in range(3)]; [bx(-.78 + .65 * k, -.57 + .65 * k, -.56, -.34, 1.4, 2.4, 'lam', .01) for k in range(3)]; bx(-1.05, 1.05, -.6, -.3, 1.25, 1.4, 'lam', .01); bx(-1.05, 1.05, -.6, -.3, 2.4, 2.55, 'lam', .01)
    with part('Heat sink', 'Carries away the heat of the power parts.', (0, .5, 0), 5): bx(-1.4, 1.4, -.05, .12, 1.1, 6.1, 'alu', .01); [bx(-1.35 + .18 * k, -1.31 + .18 * k, .12, 1.1, 1.1, 6.1, 'alu', 0) for k in range(16)]
    with part('Fans', 'Blow air through the heat sink. They wear out first.', order=4, inst=[(-.7, 0, 0), (.7, 0, 0)], ex=(0, .5, 1.6)):
        bx(-.6, .6, .1, 1.15, 6.12, 6.4, 'plastic', .03); torus((0, .62, 6.42), 'z', .42, .03, 'steel', 30, 8); cz(6.38, 6.42, .16, 'dark', y=.62, seg=20)
        [cyl((0, .62, 6.415), (.42 * math.cos(q), .62 + .42 * math.sin(q), 6.415), .02, 'steel', seg=6) for q in (0, PI / 2, PI, 3 * PI / 2)]; torus((0, .62, 6.415), 'z', .28, .018, 'steel', 28, 6); cz(6.4, 6.402, .44, 'black', y=.62, seg=36)
    with part('Side frame', 'Holds everything together.', (0, 1.5, 0), 6): [bx(s * 1.46 - .04, s * 1.46 + .04, -.2, 1.2, .05, 6.1, 'galv', .01) for s in (-1, 1)]; bx(-1.5, 1.5, 1.14, 1.2, .05, 6.1, 'galv', .01)
    with part('Terminals', 'Supply on the left, motor on the right.', (0, -1.6, -1.0), 3):
        [bx(-1.2 + .4 * k, -.88 + .4 * k, -.9, -.4, .4, .9, 'plastic' if k != 3 else 'cgreen', .02) for k in range(7)]
        [screwhead(-1.04 + .4 * k, -.9, .65, .09, 'steel') for k in range(7)]; decal((-.64, -.9005, .47), '-y', .9, .1, 'wide:L1   L2   L3'); decal((.96, -.9005, .47), '-y', .9, .1, 'wide:U    V    W')
    with part('Gland plate', 'Joins the cable screens to earth.', (0, 0, -1.3), 2): bx(-1.45, 1.45, -1.1, 1.1, .0, .06, 'galv', .01); [gland((x, -.6, 0), '-z', .16, 'brass', L=.2) for x in (-.85, 0, .85)]
    with part('Cables', 'Supply, control and screened motor cable.', (0, 0, -2.4), 1): [cable([(x, -.6, -.1), (x, -.6, -1.4)], r, c) for x, r, c in ((-.85, .14, 'cblack'), (0, .07, 'cblue'), (.85, .16, 'cgrey' if 'cgrey' in MATS else 'gplastic'))]

@small('contactor', 'Contactor')
def contactor():
    X = (-.38, 0, .38)
    with part('Front cover', 'Shows by hand and eye whether the contacts are closed.', (0, -3.0, 0), 0):
        bx(-.62, .62, -1.3, -1.2, -.55, .55, 'plastic', .03); bx(-.16, .16, -1.36, -1.3, -.16, .16, 'yellow', .02); decal((0, -1.3, .38), '-y', .8, .2, 'text:440 V')
        [bx(-.56, .56, -1.303, -1.3, z, z + .018, 'black', 0) for z in (-.24, .26)]; decal((0, -1.3005, -.4), '-y', .9, .2, 'plate'); [bx(s * .6 - .03, s * .6 + .03, -1.22, -1.1, z - .08, z + .08, 'plastic', .008) for s in (-1, 1) for z in (-.35, .35)]
    with part('Arc chutes', 'Steel plates that split and cool the spark when the contacts open.', order=1, inst=[(x, 0, s * .42) for x in X for s in (-1, 1)], ex=(0, -2.3, 0)): [bx(-.14, .14, -1.15, -.85, -.09 + .045 * k, -.075 + .045 * k, 'steel', 0) for k in range(5)]
    with part('Moving contacts', 'Three bridges, one for each phase. Each one closes the circuit at two points.', order=2, inst=[(x, 0, 0) for x in X], ex=(0, -1.75, 0)): bx(-.09, .09, -.78, -.73, -.4, .4, 'copper', .01); [bx(-.07, .07, -.73, -.69, s * .33 - .06, s * .33 + .06, 'silver', .005) for s in (-1, 1)]
    with part('Contact springs', 'Press the contacts together, also when they wear.', order=2, inst=[(x, 0, 0) for x in X], ex=(0, -2.05, 0)): pipe(helix((0, -1.0, 0), 'y', .07, .045, 5, 12), .012, 'steel', 0, 6)
    with part('Contact carrier', 'Moves all three bridges at the same time.', (0, -1.3, 0), 3): bx(-.56, .56, -.98, -.84, -.12, .12, 'wplastic', .02); [bx(s * .19 - .03, s * .19 + .03, -.84, -.42, -.12, .12, 'wplastic', .01) for s in (-1, 1)]
    with part('Fixed contacts', 'The cables are connected to these.', order=3, inst=[(x, 0, 0) for x in X], ex=(0, -.85, 0)): [bx(-.09, .09, -.62, -.57, s * .56 - .32, s * .56 + .32, 'copper', .01) or bx(-.07, .07, -.66, -.62, s * .33 - .06, s * .33 + .06, 'silver', .005) for s in (-1, 1)]
    with part('Terminal screws', 'Hold the cables.', order=2, inst=[(x, 0, s * .78) for x in X for s in (-1, 1)], ex=(0, -1.5, 0)):
        cy(-.74, -.62, .07, 'brass', seg=18); bx(-.05, .05, -.75, -.735, -.008, .008, 'black', 0)
        bx(-.008, .008, -.75, -.735, -.05, .05, 'black', 0); bx(-.1, .1, -.632, -.62, -.09, .09, 'steel', .004)
    with part('Upper housing', 'Insulating case around the contacts.', (0, -.35, 0), 4): prism(rrect(1.3, 1.9, .05), -.56, -.4, 'gplastic', 'y', [rrect(.5, .3, .02)], ch=.02); [bx(x - .02, x + .02, -1.18, -.56, s * .62 - .32, s * .62 + .32, 'gplastic', .005) for x in (-.63, -.19, .19, .63) for s in (-1, 1)]
    with part('Moving iron', 'Pulled in by the coil. It takes the contacts with it.', (0, .15, 0), 4):
        bx(-.45, .45, -.38, -.22, -.16, .16, 'lam', .01); [bx(x - .08, x + .08, -.22, -.12, -.16, .16, 'lam', .005) for x in (-.37, 0, .37)]
        [bx(-.451, .451, -.3805, -.2195, z - .003, z + .003, 'black', 0) for z in [-.14 + .035 * k for k in range(9)]]; [cz(-.166, .166, .025, 'steel', x, -.3, seg=12) for x in (-.37, 0, .37)]
    with part('Return spring', 'Opens the contacts as soon as the coil loses power, so a blackout stops the motor.', (0, .55, 0), 3): pipe(helix((0, -.11, 0), 'y', .22, .02, 3, 14), .008, 'steel', 0, 6)
    with part('Coil', 'A small current here switches a large one. The PLC controls this coil.', (0, .95, 0), 4):
        prism(rrect(.56, .56, .06), .0, .44, 'enamel', 'y', [rrect(.22, .36, .02)], ch=.02); [prism(rrect(.64, .64, .05), a, a + .04, 'wplastic', 'y', [rrect(.22, .36, .02)], ch=0) for a in (-.04, .44)]; [bx(s * .2 - .04, s * .2 + .04, .2, .3, .3, .5, 'brass', .005) for s in (-1, 1)]
        [prism(rrect(.565 + .012 * (k % 2), .565 + .012 * (k % 2), .06), .02 + .035 * k, .05 + .035 * k, 'enamel', 'y', [rrect(.4, .4, .02)], ch=0) for k in range(12)]; [screwhead(s * .2, .2, .46, .035, 'steel') for s in (-1, 1)]; decal((0, .2, .3295), 'z', .3, .14, 'text:230 V')
    with part('Fixed iron', 'Becomes a magnet when the coil has current.', (0, 1.6, 0), 5):
        bx(-.45, .45, .5, .66, -.16, .16, 'lam', .01); [bx(x - .08, x + .08, -.02, .5, -.16, .16, 'lam', .005) for x in (-.37, 0, .37)]; [torus((x, -.02, 0), 'y', .06, .012, 'copper', 20, 6) for x in (-.37, .37)]
        [bx(-.451, .451, -.02 + .521, .6605, z - .003, z + .003, 'black', 0) for z in [-.14 + .035 * k for k in range(9)]]; [cz(-.166, .166, .025, 'steel', x, .58, seg=12) for x in (-.37, 0, .37)]
    with part('Base', 'Clips onto a mounting rail.', (0, 2.3, 0), 6): prism(rrect(1.3, 1.9, .05), .7, .8, 'gplastic', 'y', ch=.02); [bx(s * .62 - .03, s * .62 + .03, -.38, .7, -.95, .95, 'gplastic', .01) for s in (-1, 1)]; bx(-.4, .4, .8, .88, .3, .4, 'gplastic', .01)
    with part('Helper contacts', 'Two small switches that tell the PLC the contactor has closed.', (1.1, 0, 0), 1):
        bx(.68, .9, -.9, .3, -.5, .5, 'plastic', .02); [cy(-.94, -.9, .05, 'brass', .79, z, seg=12) for z in (-.35, -.12, .12, .35)]
        [bx(.73, .85, -.904, -.9, z + .05, z + .065, 'white', 0) for z in (-.35, -.12, .12, .35)]; decal((.79, -.9005, 0), '-y', .16, .1, 'text:NO')

@small('overload_relay', 'Thermal overload relay')
def overload_relay():
    X = (-.42, 0, .42)
    with part('Front cover', 'Sealed after the setting has been made.', (0, -2.7, 0), 0):
        prism(rrect(1.5, 1.5, .06), -.72, -.62, 'plastic', 'y', [circ(.17, 24, -.35, .35), circ(.11, 20, .15, .42), circ(.09, 20, .48, .42)], ch=.02)
        decal((0, -.7205, -.35), '-y', 1.0, .4, 'plate'); [bx(-.35 + .24 * math.sin(q) - .008, -.35 + .24 * math.sin(q) + .008, -.7225, -.72, .35 + .24 * math.cos(q) - .008, .35 + .24 * math.cos(q) + .008, 'white', 0) for q in [-2.3 + .46 * k for k in range(11)]]; decal((.15, -.7205, .24), '-y', .24, .07, 'text:RESET'); decal((.48, -.7205, .24), '-y', .2, .07, 'text:TEST')
    with part('Setting dial', 'Set to the normal current of the motor.', (0, -2.9, .3), 1): cy(-.76, -.6, .155, 'yellow', -.35, .35, seg=28); bx(-.36, -.34, -.77, -.76, .36, .48, 'black', 0)
    with part('Reset button', 'Pressed by hand after the relay has cooled down.', (0, -3.3, .3), 1): cy(-.8, -.55, .1, 'cblue', .15, .42, seg=22)
    with part('Test button', 'Trips the relay on purpose.', (0, -3.3, .3), 1): cy(-.78, -.55, .08, 'red', .48, .42, seg=20)
    with part('Heaters', 'The current of the motor flows through these windings and warms the strips.', order=2, inst=[(x, 0, 0) for x in X], ex=(0, -1.9, 0)): pipe(helix((0, -.2, -.35), 'z', .1, .075, 7, 14), .018, 'copper', 0, 6)
    with part('Bimetal strips', 'Two metals joined together. They bend as they warm up, because one grows more than the other.', order=3, inst=[(x, 0, 0) for x in X], ex=(0, -1.9, 1.0)):
        bx(-.05, .05, -.215, -.2, -.42, .32, 'brass', 0); bx(-.05, .05, -.2, -.185, -.42, .32, 'steel', 0)
        [cy(-.23, -.17, .025, 'steel', 0, z, seg=12) for z in (-.38,)]
    with part('Push bar', 'All three strips push it. If one phase is missing, it moves sooner.', (0, -1.0, .75), 3): bx(-.62, .62, -.28, -.12, .33, .39, 'wplastic', .01); [bx(x - .02, x + .02, -.28, -.12, .24, .33, 'wplastic', 0) for x in (-.5, -.08, .34)]
    with part('Trip lever', 'Snaps over when the bar has moved far enough.', (.7, -.6, .8), 3): prism([(.56, -.2), (.62, -.2), (.62, .5), (.48, .56), (.46, .5), (.56, .44)], -.3, -.2, 'steel', 'y', ch=.005); cy(-.34, -.16, .03, 'brass', .59, .1, seg=14)
    with part('Snap spring', 'Makes the lever move fast.', (.9, -.3, 0), 3): pipe(helix((.68, -.25, -.2), 'z', .045, .04, 8, 12), .01, 'steel', 0, 6)
    with part('Control contacts', 'Open the circuit of the contactor coil, so the motor stops.', (.4, .1, .3), 4):
        bx(.2, .66, .05, .3, .15, .55, 'gplastic', .02); [bx(.26 + .2 * k, .36 + .2 * k, .0, .05, .2, .5, 'silver', .005) for k in (0, 1)]
        [screwhead(.31 + .2 * k, .0, .47, .03, 'brass') for k in (0, 1)]
    with part('Plug-in pins', 'Fit straight into the contactor above.', order=2, inst=[(x, 0, 0) for x in X], ex=(0, 0, 1.5)): bx(-.05, .05, -.1, -.04, .5, 1.15, 'copper', .01)
    with part('Motor terminals', 'The cables to the motor start here.', order=2, inst=[(x, 0, 0) for x in X], ex=(0, -1.6, 0)):
        bx(-.12, .12, -.3, .1, -.72, -.45, 'brass', .02); cy(-.38, -.3, .07, 'steel', 0, -.58, seg=16)
        bx(-.05, .05, -.395, -.38, -.588, -.572, 'black', 0); bx(-.008, .008, -.395, -.38, -.63, -.53, 'black', 0); cz(-.725, -.715, .075, 'black', 0, -.12, seg=18)
    with part('Housing', 'Insulating case with a wall between the phases.', (0, 1.1, 0), 5): bx(-.75, .75, .32, .4, -.75, .75, 'gplastic', .02); [bx(x - .025, x + .025, -.62, .32, -.75, .75, 'gplastic', .005) for x in (-.725, .725)]; [bx(-.75, .75, -.62, .32, z - .025, z + .025, 'gplastic', .005) for z in (-.725, .725)]; [bx(x - .015, x + .015, -.3, .32, -.7, .1, 'gplastic', 0) for x in (-.21, .21)]

# ---------- the PLC
@small('plc_rack', 'Programmable controller (PLC)')
def plc_rack():
    C = [(-.35, 'Analog input card 1', 'Measures the 4 to 20 mA currents of the instruments.', 'cblue'), (.33, 'Analog input card 2', 'Eight more instruments.', 'cblue'), (1.01, 'Digital input card', 'Reads contacts that are open or closed, such as a float switch or a running motor.', 'cgreen'), (1.69, 'Output card', 'Small relays that switch the coils of the motor starters.', 'orange' if 'orange' in MATS else 'yellow'), (2.37, 'Network card', 'Talks to the screens in the control room.', 'gplastic')]
    with part('Mounting rail', 'Steel profile that carries the whole row.', (0, 1.7, 0), 6): bx(-2.9, 2.9, .72, .8, -.25, 1.35, 'galv', .01); [cy(.68, .72, .07, 'steel', x, z, seg=12) for x in (-2.7, 2.7) for z in (0, 1.1)]
    with part('Backplane', 'Joins all cards. Data and power pass through it.', (0, 1.0, 0), 5):
        bx(-2.7, 2.72, .6, .72, -.1, 1.2, 'plastic', .02); [bx(x - .08, x + .08, .52, .6, .2, .9, 'black', .01) for x in (-1.15, -.35, .33, 1.01, 1.69, 2.37)]
        [bx(x - .07 + .035 * j, x - .055 + .035 * j, .515, .52, .25, .85, 'brass', 0) for x in (-1.15, -.35, .33, 1.01, 1.69, 2.37) for j in range(4)]; [screwhead(x, .6, z, .045, 'steel') for x in (-2.6, -.72, .67, 2.02, 2.68) for z in (0, 1.12)]
    with part('Power supply', 'Makes 24 V direct current for the cards.', (0, -.9, 0), 4):
        bx(-2.68, -1.62, -.5, .52, -.2, 1.3, 'lgrey', .03); [bx(-2.6, -1.7, -.51, -.5, .7 + .07 * k, .73 + .07 * k, 'dark', 0) for k in range(6)]; decal((-2.15, -.5, .4), '-y', .7, .3, 'text:24 V')
        [lamp((-2.55 + .14 * k, -.5, .12), '-y', .025, c) for k, c in enumerate(('lens_g', 'lens_g', 'lens_r'))]; [screwhead(-2.5 + .15 * k, -.5, -.08, .05, 'brass') for k in range(6)]; bx(-2.68, -1.62, -.502, -.498, .24, .25, 'black', 0)
    with part('Processor', 'Reads all inputs, runs the program and sets the outputs, about a hundred times a second.', (0, -1.6, 0), 4):
        bx(-1.58, -.72, -.5, .52, -.2, 1.3, 'dark', .03); decal((-1.15, -.5, 1.05), '-y', .7, .26, 'text:CPU'); bx(-1.4, -.9, -.51, -.5, .0, .25, 'black', 0)
        [lamp((-1.42 + .13 * k, -.5, .8), '-y', .022, c) for k, c in enumerate(('lens_g', 'lens_g', 'lens_a', 'lens_r', 'lens_r'))]; [decal((-1.42 + .13 * k, -.5005, .73), '-y', .11, .04, 'text:' + t) for k, t in enumerate(('RUN', 'OK', 'I/O', 'BAT', 'ERR'))]; [bx(-1.02 + .13 * k, -.92 + .13 * k, -.505, -.5, .42, .52, 'black', 0) for k in range(2)]; cy(-.53, -.5, .06, 'gplastic', -1.35, .42, seg=20); bx(-1.355, -1.345, -.535, -.53, .42, .475, 'white', 0)
    with part('Memory card', 'Holds the program. A new processor takes it over.', (0, -2.6, -.2), 1): bx(-1.32, -1.0, -.66, -.5, .04, .2, 'cblue', .01)
    with part('Backup battery', 'Keeps the clock and the values during a blackout.', (0, -2.6, .7), 1): cx(-1.35, -.95, .1, 'silver', y=-.58, z=.5, seg=22); cx(-.95, -.92, .05, 'brass', y=-.58, z=.5, seg=14)
    for i, (x, name, info, col) in enumerate(C):
        with part(name, info, (0, -2.2 - .25 * i, 0), 3): bx(x - .31, x + .31, -.35, .52, -.2, 1.3, 'lgrey', .02); bx(x - .29, x + .29, -.37, -.35, 1.12, 1.27, col, .005); [bx(x - .24 + .13 * (j % 4), x - .17 + .13 * (j % 4), -.365, -.35, .98 - .09 * (j // 4), 1.03 - .09 * (j // 4), 'gplastic', 0) for j in range(8)]; [bx(x + q, x + q + .012, -.3, .45, 1.3, 1.303, 'black', 0) for q in [-.25 + .07 * k for k in range(8)]]; [lamp((x - .205 + .13 * (j % 4), -.365, 1.005 - .09 * (j // 4)), '-y', .016, 'lens_g' if (j * 3 + i) % 4 else 'lens_a') for j in range(8)]; bx(x - .06, x + .06, -.42, -.35, 1.28, 1.33, 'dark', .01); decal((x, -.3705, 1.195), '-y', .5, .1, 'text:' + ('AI 1', 'AI 2', 'DI', 'DO', 'NET')[i])
    with part('Plug-in terminals', 'The wires stay in place when a card is changed.', order=2, inst=[(c[0], 0, 0) for c in C[:4]], ex=(0, -3.9, 0)):
        bx(-.26, .26, -.56, -.36, -.12, .8, 'gplastic', .02); [cy(-.575, -.56, .025, 'brass', sx * .12, -.05 + .09 * k, seg=8) for k in range(9) for sx in (-1, 1)]
        [bx(sx * .12 - .018, sx * .12 + .018, -.579, -.575, -.052 + .09 * k, -.048 + .09 * k, 'black', 0) for k in range(9) for sx in (-1, 1)]; [screwhead(0, -.56, z, .03, 'steel') for z in (-.09, .77)]; bx(-.012, .012, -.562, -.56, -.07, .7, 'white', 0)
    with part('Wires', 'One pair for each instrument or motor.', order=1, inst=[(c[0], 0, 0) for c in C[:4]], ex=(0, -3.9, -1.0)): [pipe([(-.18 + .09 * k, -.58, .1 + .14 * k), (-.18 + .09 * k, -.72, .0 + .1 * k), (-.18 + .09 * k, -.6, -.45), (-.18 + .09 * k, -.3, -.62)], .022, 'cblue' if k % 2 else 'cblack', .08, 8) for k in range(5)]
    with part('Network cables', 'Two, so that one can fail.', (0, -3.4, -.7), 1): [pipe([(2.27 + .2 * k, -.35, .35), (2.27 + .2 * k, -.65, .3), (2.27 + .2 * k, -.6, -.62)], .04, c, .12, 10) or bx(2.2 + .2 * k, 2.34 + .2 * k, -.45, -.35, .28, .42, 'black', .01) for k, c in enumerate(('cblue', 'cyellow'))]
    with part('Wiring duct', 'Slotted channel that keeps the wires tidy.', (0, 0, -1.5), 2): bx(-2.9, 2.9, .2, .72, -.95, -.9, 'gplastic', .01); [bx(-2.88 + .2 * k, -2.76 + .2 * k, -.35, -.3, -.95, -.5, 'gplastic', 0) for k in range(29)]; bx(-2.9, 2.9, -.35, .2, -.95, -.9, 'gplastic', .01)

@model('network_cabinet', 'Network cabinet', GROUP)
def network_cabinet():
    shell(-.4, .4, -.4, .4, 2.0, [-.4, .4], back=1.0, up=.6)
    with part('Glass door', 'Lets the crew check the lamps without opening it.', (0, -1.9, 0), 1):
        prism(rect(.794, 1.88, 0, 1.04), -.422, -.4, 'dark', 'y', [rect(.64, 1.7, 0, 1.04)], ch=.004); bx(-.32, .32, -.414, -.408, .19, 1.89, 'glass', 0); bx(.345, .37, -.45, -.42, .95, 1.15, 'steel', .004)
        nameplate((0, -.4225, 1.935), '-y', .3, .05, 'wide:NETWORK', 'wplastic'); [hinge((-.392, -.424, z), .07, .008, 'steel') for z in (.3, 1.0, 1.7)]; cy(-.428, -.422, .014, 'steel', .3575, .9, seg=16)
    with part('Mounting posts', 'Standard width, so that any maker’s unit fits.', order=6, inst=[(s * .3, 0, 0) for s in (-1, 1)], ex=(0, .25, 0)): bx(-.02, .02, -.3, -.27, .12, 1.95, 'galv', .002); [bx(-.006, .006, -.302, -.3, .16 + .09 * k, .172 + .09 * k, 'black', 0) for k in range(20)]
    U = [('Patch panel', 'Every network cable of the engine room ends here.', 1.78, .08, 'plastic', .1, 0), ('Network switch A', 'Passes messages between the PLC, the screens and the bridge.', 1.62, .09, 'dark', .3, 1), ('Network switch B', 'A second path. The ship keeps its screens if one switch fails.', 1.48, .09, 'dark', .3, 1), ('Firewall', 'Keeps the machines apart from the internet of the crew.', 1.32, .09, 'cblue', .3, 1), ('Alarm server', 'Collects all values, compares them with their limits and keeps the list of alarms.', 1.06, .2, 'dark', .5, 2), ('Standby alarm server', 'Takes over by itself.', .8, .2, 'dark', .5, 2), ('Battery supply', 'Keeps the screens on for half an hour in a blackout.', .4, .34, 'plastic', .55, 3)]
    for i, (n, info, z, h, c, d, k) in enumerate(U):
        with part(n, info, (0, -.8 - .16 * (i % 4), (z - 1.05) * .5), 3):
            bx(-.275, .275, -.31, -.31 + d, z - h / 2, z + h / 2, c, .004); [bx(s * .295 - .02, s * .295 + .02, -.314, -.31, z - h / 2, z + h / 2, c, .001) or [bolt((s * .3, -.314, z + q * (h / 2 - .02)), '-y', .006) for q in ((0,) if h < .15 else (-1, 1))] for s in (-1, 1)]; decal((.215 if k < 2 else 0, -.3105, z + (0 if k < 2 else -h / 2 + .022)), '-y', .1, .016, 'wide:' + n.upper()); [bx(-.26 + .04 * j, -.24 + .04 * j, -.29, -.33 + d, z + h / 2, z + h / 2 + .0006, 'black', 0) for j in range(14)]
            if k < 2: [bx(-.25 + .035 * j, -.225 + .035 * j, -.314, -.31, z - .018, z + .012, 'black', 0) for j in range(12)]
            if k == 1: [lamp((-.237 + .035 * j, -.31, z + .028), '-y', .0045, 'lens_g') for j in range(12)]
            if k == 2: [bx(-.25 + .12 * j, -.15 + .12 * j, -.32, -.31, z - .07, z + .05, 'gplastic', .003) for j in range(4)]; lamp((.25, -.31, z + .05), '-y', .008, 'lens_g')
            if k == 3: decal((0, -.31, z + .05), '-y', .22, .12, 'hmi'); [bx(-.24, .24, -.315, -.31, z - .13 + .025 * j, z - .12 + .025 * j, 'black', 0) for j in range(4)]
    with part('Patch leads', 'Join the panel and the switches.', (0, -1.7, .45), 2): [pipe([(-.237 + .07 * j, -.315, 1.78), (-.237 + .07 * j, -.36, 1.74), (-.237 + .07 * j, -.36, 1.66), (-.237 + .07 * j, -.315, 1.62)], .005, ('cblue', 'cyellow', 'cgreen')[j % 3], .02, 6) for j in range(7)]
    with part('Roof fans', 'Computers fail early when they get warm.', order=2, inst=[(-.15, 0, 0), (.15, 0, 0)], ex=(0, 0, 1.0)):
        cz(2.017, 2.05, .1, 'dark', seg=28); torus((0, 0, 2.052), 'z', .075, .006, 'steel', 28, 6)
        [cyl((0, 0, 2.052), (.09 * math.cos(q), .09 * math.sin(q), 2.052), .003, 'steel', seg=6) for q in (0, PI / 2, PI, 3 * PI / 2)]; [torus((0, 0, 2.052), 'z', r, .003, 'steel', 24, 6) for r in (.025, .05)]
    with part('Network cables', 'From the PLC and up to the bridge.', (0, .4, -.5), 5): [pipe([(-.2 + .05 * j, .2, .02), (-.2 + .05 * j, .25, .3), (-.2 + .05 * j, .25, 1.7), (-.2 + .05 * j, -.1, 1.78)], .008, ('cblue', 'cyellow')[j % 2], .06, 8) for j in range(9)]

@small('control_valve', 'Control valve with positioner')
def control_valve():
    with part('Valve body', 'Cooling water from the engine enters on the left. It leaves to the cooler on the right.', (0, 0, 0), 9):
        for s in (-1, 1): cx(min(s * 1.0, s * 2.1), max(s * 1.0, s * 2.1), .72, 'castgrey', z=1.2, ri=.55, seg=36); flange((s * 2.1, 0, 1.2), (s, 0, 0), .72, 'castgrey', n=8, bore=.55); cx(min(s * 1.95, s * 2.2), max(s * 1.95, s * 2.2), 1.15, 'castgrey', z=1.2, ri=.55, seg=40); bolts((s * 1.95, 0, 1.2), (-s, 0, 0), .92, 8, .1)
        lathe([(.3, .5), (.3, .95), (.7, 1.15), (1.7, 1.15), (1.95, .92), (1.96, 1.0), (2.1, 1.0), (2.1, .74), (1.6, .8), (.8, .8), (.5, .5)], 'castgrey', (0, 0, 0), 'z', 44, 90, 360, ch=.02); lathe([(.88, .56), (.88, .84), (1.0, .84), (1.0, .56)], 'castgrey', (0, 0, 0), 'z', 44, 90, 360, ch=.01)
        nameplate((-.55, -1.0, 1.25), (-.48, -.88, 0), .6, .4); decal((.8, -.85, 1.25), (.68, -.73, 0), .8, .3, 'arrow'); plug((0, -.0, .3), '-z', .12)
    with part('Seat', 'Hard ring that the plug closes against.', (0, 0, 1.25), 7): lathe([(1.0, .38), (1.0, .7), (1.16, .7), (1.16, .45)], 'stainless', (0, 0, 0), 'z', 36, ch=.01)
    with part('Plug', 'Lets more water through as it rises.', (0, 0, 1.5), 6): lathe([(1.12, 0), (1.12, .3), (1.3, .52), (1.45, .52), (1.45, 0)], 'stainless', (0, 0, 0), 'z', 36, ch=.01)
    with part('Stem', 'Joins the plug to the actuator above.', (0, 0, 1.5), 6): cz(1.45, 4.5, .1, 'machined', seg=20)
    with part('Bonnet and packing', 'Closes the body. Rings around the stem keep the water in.', (0, 0, 1.15), 5):
        lathe([(2.1, .12), (2.1, 1.0), (2.3, 1.0), (2.35, .4), (2.9, .36), (2.9, .12)], 'castgrey', (0, 0, 0), 'z', 40, ch=.02); bolts((0, 0, 2.3), 'z', .82, 8, .07)
        lathe([(2.9, .12), (2.9, .3), (2.98, .3), (3.02, .2), (3.02, .12)], 'steel', (0, 0, 0), 'z', 6, ch=0); [torus((0, 0, z), 'z', .125, .02, 'gasket', 24, 6) for z in (2.93,)]
    with part('Yoke', 'Two arms that carry the actuator.', (0, 0, 1.7), 5):
        [bx(s * .5 - .09, s * .5 + .09, -.14, .14, 3.0, 4.3, 'castgrey', .03) for s in (-1, 1)]; [prism(rrect(1.3, d, .06), a, a + .14, 'castgrey', 'z', [circ(r, 28)], ch=.02) for a, d, r in ((2.9, .84, .315), (4.24, .6, .115))]
        [bolt((x, y, 4.24), '-z', .06) for x in (-.55, .55) for y in (-.21, .21)]; [prism([(s * .41, 3.04), (s * .41, 3.34), (s * .33, 3.04)], -.05, .05, 'castgrey', 'y', ch=.01) for s in (-1, 1)]
    with part('Position pointer', 'Shows on the spot how far the valve is open.', (0, -1.5, 1.4), 1): prism([(-.16, -.16), (.16, -.16), (.16, .12), (.104, .12), (.104, -.104), (-.104, -.104), (-.104, .12), (-.16, .12)], 3.42, 3.62, 'steel', 'z', ch=.01); bolt((0, -.16, 3.52), '-y', .04); prism([(.16, 3.45), (.12, 3.59), (.4, 3.52)], -.2, -.16, 'red', 'y', ch=0)
    with part('Scale', 'From closed to open.', (.9, -1.5, 1.4), 1): bx(.38, .62, -.2, -.16, 3.05, 4.05, 'wplastic', .005); [bx(.42, .54, -.205, -.2, 3.1 + .1 * k, 3.115 + .1 * k, 'black', 0) for k in range(10)]
    with part('Lower diaphragm case', 'Air under the diaphragm pushes the valve open.', (0, 0, 2.4), 4):
        [cz(4.6, 4.72, .09, 'steel', 1.45 * math.cos(a), 1.45 * math.sin(a), seg=6) for a in [2 * PI * i / 12 for i in range(12)]]
        lathe([(4.38, .115), (4.38, .5), (4.55, 1.2), (4.72, 1.55), (4.78, 1.55), (4.78, 1.35), (4.6, 1.05), (4.45, .4)], 'lblue', (0, 0, 0), 'z', 48, ch=.01)
        lathe([(0, 0), (0, .09), (.1, .09), (.1, 0)], 'brass', (-.85, 0, 4.58), (-.4, 0, -.9), 6, ch=0)
    with part('Diaphragm', 'Rubber sheet, moved by less than 2 bar of air.', (0, 0, 3.05), 3): lathe([(4.78, 0), (4.78, 1.55), (4.84, 1.55), (4.84, 0)], 'rubber', (0, 0, 0), 'z', 48, ch=0); cz(4.84, 4.9, .8, 'steel', seg=36)
    with part('Spring', 'Moves the valve to its safe position when the air fails.', (0, 0, 3.8), 2): pipe(helix((0, 0, 4.965), 'z', .45, .15, 5, 18), .06, 'steel', 0, 8)
    with part('Upper case', 'Holds the spring down.', (0, 0, 4.75), 1):
        lathe([(4.84, 1.35), (4.84, 1.55), (4.9, 1.55), (5.1, 1.2), (5.85, .7), (5.95, 0), (5.88, 0), (5.78, .62), (5.05, 1.1)], 'lblue', (0, 0, 0), 'z', 48, ch=.01); [cz(4.73, 4.98, .05, 'steel', 1.45 * math.cos(a), 1.45 * math.sin(a), seg=6) for a in [2 * PI * i / 12 for i in range(12)]]
        nameplate((0, -.98, 5.42), (0, -.78, .62), .7, .4); [cz(4.9, 4.96, .09, 'steel', 1.45 * math.cos(a), 1.45 * math.sin(a), seg=6) for a in [2 * PI * i / 12 for i in range(12)]]
    with part('Positioner', 'Compares the order from the controller with the real position, and adds or releases air until they match.', (-1.5, -1.0, .6), 2):
        bx(-1.75, -.75, -.5, .4, 3.0, 4.1, 'dark', .06); decal((-1.25, -.5, 3.72), '-y', .7, .42, 'reading:62/%'); [cy(-.54, -.5, .06, 'gplastic', -1.5 + .25 * k, 3.25, seg=12) for k in range(3)]
        prism(rrect(.86, .56, .06, -1.25, 3.72), -.52, -.5, 'plastic', 'y', [rrect(.74, .45, .04, -1.25, 3.72)], ch=.006); [bolt((x, -.5, z), '-y', .05) for x in (-1.67, -.83) for z in (3.08, 4.02)]; [gauge((-1.55 + .4 * k, -.05, 4.24), '-y', .13) or cz(4.08, 4.16, .04, 'brass', -1.55 + .4 * k, 0, seg=6) for k in range(1)]; plug((-.95, 0, 3.0), '-z', .07)
    with part('Feedback arm', 'Tells the positioner where the stem is.', (-.9, -1.7, 1.2), 1): bx(-.748, -.05, -.26, -.2, 3.48, 3.56, 'stainless', .005); cy(-.3, -.14, .05, 'brass', -.1, 3.52, seg=14)
    with part('Air pipe', 'From the positioner to the diaphragm.', (-.9, .6, 1.3), 2): pipe([(-1.25, 0, 4.102), (-1.25, 0, 4.29), (-1.02, 0, 4.36), (-.895, 0, 4.48)], .05, 'copper', .08, 10)
    with part('Air filter', 'Cleans the control air and lowers its pressure.', (-2.3, 0, 0), 2):
        cz(2.56, 2.79, .2, 'glass', -1.5, .1, seg=26); cz(2.79, 2.93, .24, 'dark', -1.5, .1, seg=26); cz(2.47, 2.56, .22, 'dark', -1.5, .1, seg=26)
        plug((-1.5, .1, 2.47), '-z', .05); gauge((-1.5, -.16, 2.85), '-y', .1); cz(2.93, 2.998, .09, 'plastic', -1.5, .1, seg=20); cx(-1.3, -1.1, .05, 'brass', y=.1, z=2.86, seg=12)
    with part('Signal cable', 'Carries the 4 to 20 mA order.', (-2.4, 0, .9), 1): cable([(-1.75, 0, 3.6), (-2.2, 0, 3.6), (-2.4, 0, 3.0)])

@small('alarm_light', 'Alarm light and horn')
def alarm_light():
    with part('Foot', 'Bolted to a post where the whole engine room can see it.', (0, 0, -1.3), 3):
        cz(0, .12, .6, 'dark', seg=36, ch=.02); bolts((0, 0, .12), 'z', .45, 4, .06)
        cz(.12, .13, .42, 'dark', seg=36, ch=0)
    with part('Foot seal', 'Keeps out water.', (0, 0, -.9), 4): torus((0, 0, .13), 'z', .32, .03, 'rubber', 36, 8)
    with part('Tube', 'Carries the wires.', (0, 0, -.5), 5):
        cz(.12, 1.2, .16, 'alu', ri=.12, seg=28)
        cz(.12, .22, .24, 'dark', ri=.15, seg=28, ch=.01); cz(1.1, 1.2, .24, 'dark', ri=.15, seg=28, ch=.01)
    with part('Lower housing', 'The wires end here.', (0, 0, 0), 6):
        cz(1.2, 1.6, .4, 'dark', seg=36, ch=.03)
        nameplate((0, -.4005, 1.4), '-y', .4, .2); [torus((0, 0, z), 'z', .4, .012, 'dark', 40, 6) for z in (1.24, 1.56)]
    L = (('White light', 'General information, such as a telephone call.', 'lens_w'), ('Blue light', 'Fire alarm.', 'lens_b'), ('Yellow light', 'Machinery alarm.', 'lens_a'), ('Red light', 'The CO2 system will flood the room. Everyone must leave at once.', 'lens_r'))
    for i, (n, info, c) in enumerate(L):
        z = 1.62 + .68 * i
        with part(n, info, (0, 0, .75 * (i + 1)), 3): lathe([(z, .34), (z, .4), (z + .6, .4), (z + .6, .34)], c, (0, 0, 0), 'z', 36, ch=.01); [torus((0, 0, z + .06 + .06 * k), 'z', .4, .012, c, 44, 6) for k in range(9)]; cz(z + .6, z + .66, .41, 'dark', ri=.33, seg=44, ch=.012)
    with part('Lamp boards', 'Each light has its own ring of bright LEDs.', order=5, inst=[(0, 0, 1.65 + .68 * i) for i in range(4)], exi=lambda i: (0, 0, .75 * (i + 1) - .42)): cz(0, .05, .28, 'pcb', seg=26); cz(.05, .45, .1, 'wplastic', seg=20); [bx(.1 * math.cos(a) - .02, .1 * math.cos(a) + .02, .1 * math.sin(a) - .02, .1 * math.sin(a) + .02, .15 + .12 * k, .19 + .12 * k, 'yellow', 0) for a in [2 * PI * j / 8 for j in range(8)] for k in range(3)]
    with part('Horn', 'Louder than the engines: 110 decibels.', (0, -1.2, 3.8), 2):
        lathe([(0, .12), (.2, .16), (.5, .36), (.62, .42), (.62, .38), (.48, .31), (.2, .11), (0, .07)], 'red', (0, -.03, 4.72), '-y', 36, ch=.01)
        torus((0, -.645, 4.72), 'y', .4, .02, 'red', 44, 8); [cyl((.38 * math.cos(q), -.635, 4.72 + .38 * math.sin(q)), (-.38 * math.cos(q), -.635, 4.72 - .38 * math.sin(q)), .01, 'steel', seg=6) for q in (0, PI / 3, 2 * PI / 3)]; [torus((0, -.635, 4.72), 'y', r, .01, 'steel', 32, 6) for r in (.13, .26)]
    with part('Horn driver', 'Makes the sound.', (0, 1.0, 3.8), 2):
        cy(-.05, .4, .26, 'dark', z=4.72, seg=30, ch=.03)
        [bx(.255 * math.cos(q) - .012, .255 * math.cos(q) + .012, .08, .36, 4.72 + .255 * math.sin(q) - .012, 4.72 + .255 * math.sin(q) + .012, 'dark', .003) for q in [2 * PI * k / 18 for k in range(18)]]; nameplate((0, .4005, 4.72), 'y', .26, .16)
    with part('Horn bracket', 'Holds the horn on top.', (0, 0, 3.3), 3): cz(4.34, 4.44, .4, 'dark', seg=36, ch=.02); bx(-.1, .1, .0, .2, 4.44, 4.6, 'steel', .02)
    with part('Clamping rod', 'Holds the stack of lights together.', (1.6, 0, 1.6), 1): cz(1.3, 4.4, .035, 'steel', seg=12)
    with part('Cable gland', 'Grips the cable.', (1.0, 0, 0), 2): gland((.4, 0, 1.4), 'x', .08, 'brass', L=.16)
    with part('Cable', 'From the output card of the PLC.', (1.8, 0, 0), 1): cable([(.5, 0, 1.4), (.9, 0, 1.4), (1.0, 0, .6)])

# ---------- the engine control room
@model('control_console', 'Engine control room console', GROUP)
def control_console():
    W, n = 1.2, 4; X = [(i - 1.5) * W for i in range(n)]; side = [(-.4, 0), (.45, 0), (.45, 1.05), (.12, 1.05), (.02, .86), (-.55, .76), (-.55, .69), (-.4, .66)]
    with part('Console frame', 'Bolted to the deck, because the room shakes and rolls.', (0, 0, 0), 8):
        [prism(side, x - .012, x + .012, 'dark', 'x', [[(-.3, .12), (.35, .12), (.35, .9), (.1, .8), (-.3, .62)]]) for x in [-2.4 + W * i for i in range(n + 1)]]; bx(-2.4, 2.4, -.36, .43, 0, .08, 'dark', .004)
        [bolt((x, y, .08), 'z', .012) for x in (-2.3, -1.2, 0, 1.2, 2.3) for y in (-.33, .4)]; [cx(-2.4, 2.4, .012, 'galv', y=y, z=z, seg=10) for y, z in ((.4, .98), (-.35, .6))]
    for s in (-1, 1):
        with part('End panel, ' + ('left' if s < 0 else 'right'), 'Closes the console.', (s * .8, 0, 0), 2):
            prism(side, s * 2.412, s * 2.44, 'grey', 'x', ch=.006)
            [bolt((s * 2.44, y, z), 'x' if s > 0 else '-x', .008, 'dsteel') for y, z in ((-.34, .1), (.39, .1), (.39, .98), (-.34, .62))]; [bx(*sorted((s * 2.4395, s * 2.4415)), -.05, .3, .2 + .03 * k, .21 + .03 * k, 'black', 0) for k in range(9)]
    with part('Front doors', 'Give access to the wiring.', order=1, inst=[(x, 0, 0) for x in X], ex=(0, -1.2, -.2)): [door(a, a + W / 2, .09, .65, -.4, 'lgrey', 'r' if a < 0 else 'l') for a in (-W / 2, 0)]
    with part('Back covers', 'Removable covers.', order=1, inst=[(x, 0, 0) for x in X], ex=(0, 1.1, 0)):
        bx(-W / 2 + .004, W / 2 - .004, .45, .465, .09, 1.04, 'lgrey', .004)
        [bx(-.3, .3, .4645, .4655, .75 + .03 * k, .76 + .03 * k, 'black', 0) for k in range(7)]; [bolt((x, .465, z), 'y', .007) for x in (-.56, .56) for z in (.13, 1.0)]
    with part('Desk plates', 'Carry the levers, buttons and keyboards.', order=3, inst=[(x, 0, 0) for x in X], ex=(0, -.35, .4)): prism([(-.55, .76), (.02, .86), (.02, .875), (-.552, .775)], -W / 2 + .003, W / 2 - .003, 'lgrey', 'x', ch=.002); bx(-W / 2 + .003, W / 2 - .003, -.56, -.545, .69, .775, 'wood' if 'wood' in MATS else 'dark', .003)
    with part('Top plates', 'Carry the screens.', order=3, inst=[(x, 0, 0) for x in X], ex=(0, .3, .5)): bx(-W / 2 + .003, W / 2 - .003, .1, .46, 1.05, 1.066, 'dark', .003)
    with part('Handrail', 'Something to hold in heavy seas.', (0, -1.6, 0), 0): pipe([(-2.35, -.55, .7), (-2.35, -.63, .72), (2.35, -.63, .72), (2.35, -.55, .7)], .017, 'stainless', .05, 12); [cyl((x, -.63, .72), (x, -.55, .7), .011, 'stainless', seg=10) for x in (-1.2, 0, 1.2)]
    names = (('Value screen', 'Shows every instrument by its tag, with the value in its own unit.', 'tags'), ('Oil system screen', 'Shows the pumps and the pressure of the lubricating oil.', 'mimic'), ('Alarm screen', 'Lists what is wrong, with the newest alarm on top.', 'hmi'))
    for i, (nm, info, pic) in enumerate(names):
        x = (i - 1) * 1.3
        with part(nm, info, (x * .3, -.5, 1.1), 2):
            with at(x=x, y=.2, z=1.12, rx=-10): bx(-.6, .6, -.02, .03, .0, .72, 'plastic', .008); decal((0, -.0202, .36), '-y', 1.14, .66, pic); prism(rrect(1.2, .72, .012, 0, .36), -.024, -.0195, 'plastic', 'y', [rrect(1.15, .67, .006, 0, .36)], ch=.001); lamp((.56, -.024, .012), '-y', .003, 'lens_g'); [bx(-.4 + .05 * k, -.37 + .05 * k, .0295, .031, .5, .62, 'black', 0) for k in range(17)]; bx(-.18, .18, .03, .05, .15, .5, 'plastic', .006)
        with part(nm.replace('screen', 'screen stand'), 'Holds the screen firmly.', (x * .3, .5, .9), 3): bx(x - .06, x + .06, .27, .33, 1.066, 1.5, 'steel', .005); bx(x - .15, x + .15, .2, .4, 1.066, 1.08, 'steel', .004)
    sl = math.degrees(math.atan2(.1, .57))
    def desk(x, y=-.27): return at(x=x, y=y, z=.775 + (y + .55) * .175, rx=sl)
    with part('Keyboards', 'Used to choose what the screens show.', order=1, inst=[(-1.3, 0, 0), (1.3, 0, 0)], ex=(0, -.8, .8)):
        with desk(0): bx(-.22, .22, -.09, .09, 0, .018, 'plastic', .005); [bx(-.2 + .03 * k, -.176 + .03 * k, -.07 + .035 * j, -.043 + .035 * j, .018, .024, 'gplastic', .002) for k in range(9) for j in range(4)]; ball((.14, 0, .02), .028, 'cblue', 24)
        with desk(0): bx(-.2, .2, -.13, -.095, 0, .012, 'rubber', .005)
    for s in (-1, 1):
        with part('Engine lever, ' + ('port' if s < 0 else 'starboard'), 'Sets the speed of this main engine when the bridge hands over control.', (s * .25, -.9, 1.0), 1):
            with desk(s * .16): [bx(.02, .035 if k % 3 else .045, -.12 + .03 * k - .001, -.12 + .03 * k + .001, .03, .0305, 'white', 0) for k in range(9)]; [bolt((x, y, .03), 'z', .005) for x in (-.078, .078) for y in (-.148, .148)]; decal((0, -.146, .0302), 'z', .1, .018, 'wide:' + ('PORT' if s < 0 else 'STARBOARD'), 'y'); bx(-.09, .09, -.16, .16, 0, .03, 'dark', .006); bx(-.012, .012, -.13, .13, .03, .032, 'black', 0); cyl((0, .03, .02), (0, .08, .17), .011, 'stainless', seg=12); ball((0, .08, .19), .03, 'black', 20)
    with part('Emergency stops', 'Stop a main engine at once. Covers prevent accidents.', order=1, inst=[(-.45, 0, 0), (.45, 0, 0)], ex=(0, -.7, 1.1)):
        with desk(0, -.2): bx(-.06, .06, -.06, .06, 0, .012, 'yellow', .003); estop((0, 0, .012), 'z', .025)
        with desk(0, -.2): pipe([(-.045, .045, .012), (-.045, .045, .06), (.045, .045, .06), (.045, .045, .012)], .004, 'red', .01, 8)
    with part('Pump buttons', 'Choose which pump is on duty and which stands by.', order=1, inst=[(-2.0, 0, 0), (.75, 0, 0)], ex=(0, -.7, .7)):
        with desk(0): bx(-.17, .17, -.13, .13, 0, .012, 'dark', .003); [button((-.12 + .08 * k, .07 - .07 * j, .012), 'z', .017, ('green', 'red', 'blue')[j]) for k in range(4) for j in range(3)]
        with desk(0): [lamp((-.12 + .08 * k, .112, .012), 'z', .007, 'lens_g' if k % 2 else 'lens_a') for k in range(4)]; [decal((-.12 + .08 * k, -.105, .0122), 'z', .06, .014, 'wide:PUMP %d' % (k + 1), 'y') for k in range(4)]
    with part('Dial instruments', 'Speed of both engines and air pressure. They work without any computer.', order=1, inst=[(-.12, 0, 0), (.12, 0, 0)], ex=(0, -.6, .55)):
        with at(y=.06, z=.95, rx=-28): cy(-.03, .01, .075, 'black', seg=32); disc((0, -.031, 0), '-y', .066, 'gauge')
        with at(y=.06, z=.95, rx=-28): torus((0, -.031, 0), 'y', .07, .006, 'dsteel', 40, 8)
    with part('Telephone', 'Works without ship’s power: the voice itself makes the current.', (.5, -.8, .8), 1):
        with desk(2.05): bx(-.09, .09, -.12, .12, 0, .05, 'red', .01); bx(-.035, .035, -.13, .13, .055, .085, 'black', .012); [bx(-.045, .045, s * .1 - .03, s * .1 + .03, .045, .08, 'black', .01) for s in (-1, 1)]
        with desk(2.05): pipe([(-.03, -.13, .06), (-.06, -.17, .03), (-.085, -.12, .02)], .006, 'black', .02, 8)
    with part('Computers', 'One for each screen. They fetch the values from the network cabinet.', order=4, inst=[(x, 0, 0) for x in (-1.3, 0, 1.3)], ex=(0, 1.0, .1)):
        bx(-.1, .1, -.2, .22, .1, .5, 'plastic', .006); lamp((.06, -.2, .44), '-y', .006, 'lens_g')
        [bx(-.08, .08, -.202, -.2, .14 + .018 * k, .149 + .018 * k, 'black', 0) for k in range(12)]; bx(-.08, .03, -.204, -.2, .42, .46, 'dark', .001); [cyl((x, .22, .3), (x, .26, .3), .008, 'cblack', seg=10) for x in (-.06, -.02, .02, .06)]
    with part('Console cables', 'Power and network.', (0, .7, -.4), 5): [pipe([(x, .25, .4), (x, .38, .4), (x, .38, .95), (x, .32, 1.1)], .012, 'cblack', .06, 8) for x in (-1.25, .05, 1.35)]; bx(-2.3, 2.3, .33, .41, .09, .13, 'galv', .002)
    with part('Chairs', 'Fixed to a rail on the deck, so that they stay put in bad weather.', order=0, inst=[(-1.0, -1.15, 0), (1.0, -1.15, 0)], ex=(0, -1.9, 0)):
        cz(0, .03, .24, 'steel', seg=30); cz(.03, .42, .04, 'stainless', seg=18); bx(-.25, .25, -.25, .25, .42, .52, 'cblue', .04); bx(-.24, .24, -.33, -.25, .56, 1.12, 'cblue', .035); [bx(s * .29 - .03, s * .29 + .03, -.2, .15, .66, .7, 'black', .012) or bx(s * .29 - .015, s * .29 + .015, -.05, .0, .47, .66, 'steel', .003) or bx(s * .265 - .04, s * .265 + .04, -.05, .0, .46, .48, 'steel', .003) for s in (-1, 1)]
        [cyl((0, 0, .06), (.2 * math.cos(q), .2 * math.sin(q), .035), .016, 'steel', seg=10) for q in [PI / 4 + k * PI / 2 for k in range(4)]]; [bx(-.17 + .085 * k - .002, -.17 + .085 * k + .002, -.2, .2, .5195, .5215, 'dark', 0) for k in range(5)]; [bx(-.17 + .085 * k - .002, -.17 + .085 * k + .002, -.2515, -.2495, .62, 1.06, 'dark', 0) for k in range(5)]; bx(-.05, .05, -.32, -.27, .46, .6, 'steel', .006); torus((0, 0, .2), 'z', .19, .01, 'stainless', 36, 8); [cyl((.03 * math.cos(q), .03 * math.sin(q), .2), (.19 * math.cos(q), .19 * math.sin(q), .2), .007, 'stainless', seg=8) for q in (.5, 2.6, 4.7)]; bolts((0, 0, .03), 'z', .19, 6, .012); cyl((.12, .1, .41), (.27, .12, .4), .006, 'steel', seg=8)
