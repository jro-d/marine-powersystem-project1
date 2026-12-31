"""Radio to the outside world, and telephones, loudspeakers and alarms inside the ship. Front is -y, metres."""
import math
from common import *
from kit import moved
from bridge import cable, frame_box, board

GROUP = 'Radio and communication'
DOME = (0, 180) # the half that is left when the dome is cut open
def handset(col='black', h=.205):
    """A telephone handset that hangs upright, ear at the top."""
    prism(fillet([(-.012, 0), (.006, .004), (.014, .03), (.017, h / 2), (.014, h - .03), (.006, h - .004), (-.012, h), (-.03, h - .012), (-.03, h - .044), (-.012, h - .054), (-.008, h / 2), (-.012, .054), (-.03, .044), (-.03, .012)], .009, 4), -.019, .019, col, 'x', ch=.006)
    for z in (.026, h - .026):
        lathe([(0, 0), (0, .022), (.004, .0265), (.012, .0265), (.02, .023), (.02, 0)], col, (0, -.0435, z), 'y', 36, ch=0); [cy(-.045, -.0425, .002, 'gplastic', r * math.cos(q), z + r * math.sin(q), seg=8, ch=0) for r, n in ((0, 1), (.007, 6), (.014, 10)) for q in [2 * PI * k / n for k in range(n)]]
    bx(-.0195, .0195, -.0005, .0005, .06, h - .06, 'dark', 0); lathe([(0, 0), (0, .006), (.012, .0045), (.012, 0)], 'rubber', (0, -.004, .004), '-z', 14, ch=0)
def coil(p, n=12, r=.012, mat='black'): pipe(helix(p, '-z', r, .011, n, 10), .003, mat, 0, 6)
def grille(x, z, r, y, mat='black'):
    cy(y, y + .004, r, mat, x, z, seg=40); torus((x, y + .001, z), 'y', r * .97, r * .06 + .0004, 'dark', 40, 6); [bx(x - math.sqrt(1 - (k * .13) ** 2) * r * .86, x + math.sqrt(1 - (k * .13) ** 2) * r * .86, y - .0015, y, z + r * k * .13 - r * .035, z + r * k * .13 + r * .035, 'gplastic', 0) for k in range(-6, 7)]
def keypad(x, z, y, rows=4, cols=3, d=.021, mat='gplastic'):
    """Keys in a dark recess, each with its sign."""
    w, h = d * (cols - .25), d * (rows - .25); prism(rrect(w + d * .3, h + d * .3, d * .15, x + w / 2, z - d * (rows - 1) + h / 2), y - .0012, y, 'dark', 'y', ch=0)
    [prism(rrect(d * .76, d * .7, d * .14, x + d * (i + .375), z - d * (j - .375)), y - .0045, y - .001, mat, 'y', ch=d * .03) or decal((x + d * (i + .375), y - .0048, z - d * (j - .375)), '-y', d * .5, d * .45, 'text:' + ('123456789*0#ABCDEFGHIJKLMNOPQRSTUVWXYZ'[(i + cols * j) % 38])) for i in range(cols) for j in range(rows)]

def radio_set(w, h, d, screen, boards, extra):
    """Case, electronics and front that all the radio sets share; `extra` adds what makes each different."""
    with part('Bracket', 'Holds the set to the desk, and lets it tilt.', (0, .1, -.22), 7): [bx(s * (w / 2 + .012) - .003, s * (w / 2 + .012) + .003, .02, .1, -.02, h * .6, 'galv', .001) for s in (-1, 1)]; bx(-w / 2 - .015, w / 2 + .015, .02, .1, -.026, -.02, 'galv', .001); [bolt((x, y, -.02), 'z', .005) for x in (-w * .35, w * .35) for y in (.035, .085)]
    with part('Clamping knobs', 'Turned by hand.', order=5, inst=[(-w / 2 - .022, 0, 0), (w / 2 + .022, 0, 0)], exi=lambda i: ((-.2, .2)[i], 0, 0)):
        cx(-.009, .009, .0175, 'black', y=.06, z=h / 2, seg=28); [box((0, .06 + .0175 * math.cos(q), h / 2 + .0175 * math.sin(q)), (.017, .004, .004), 'black', .001) for q in [PI * k / 7 for k in range(14)]]
    with part('Case', 'Metal, so that other radio waves stay out.', (0, .28, 0), 6): frame_box(-w / 2, w / 2, 0, d, 0, h, 'dark', .006); [bolt((s * w / 2, d * f, h * .85), 'x' if s > 0 else '-x', .003) for s in (-1, 1) for f in (.2, .8)]; [bx(x - w * .08, x + w * .08, d * .3 + .012 * k, d * .3 + .005 + .012 * k, h - .001, h + .0006, 'black', 0) for x in (-w * .25, 0, w * .25) for k in range(4)]
    with part('Cooling fins', 'Carry the heat of the transmitter away.', (0, .5, 0), 7): [bx(-w / 2 + .012 + (w - .03) * k / 13, -w / 2 + .017 + (w - .03) * k / 13, d, d + .03, .01, h - .01, 'alu', 0) for k in range(14)]
    boards()
    with part('Front plate', 'Splash-proof.', (0, -.22, 0), 3): prism(rrect(w + .01, h + .008, .011, 0, h / 2), -.02, 0, 'plastic', 'y', ch=.003); prism(rrect(w + .006, h + .004, .009, 0, h / 2), -.0015, .0012, 'rubber', 'y', ch=0); [cy(-.0212, -.019, .0032, 'steel', x, z, seg=14) for x in (-w / 2 + .004, w / 2 - .004) for z in (.004, h - .004)]
    with part('Display', 'Dimmed at night, so that the officer can still see the sea.', (0, -.38, .06), 2): decal(screen[:3], '-y', *screen[3:]); prism(rrect(screen[3] + .012, screen[4] + .012, .004, screen[0], screen[2]), -.0235, -.0202, 'black', 'y', [rrect(screen[3], screen[4], .002, screen[0], screen[2])], ch=.0006)
    extra()

@model('radio_console', 'Radio station', GROUP)
def radio_console():
    with part('Plinth', 'Bolted to the deck.', (0, 0, -.25), 8): bx(-.9, .9, -.32, .38, 0, .09, 'dark', .006)
    with part('Side panels', 'Carry desk and rack.', order=6, inst=[(-.9, 0, 0), (.9, 0, 0)], exi=lambda i: ((-.5, .5)[i], 0, 0)):
        prism([(-.35, .09), (.4, .09), (.4, 1.32), (.2, 1.32), (.02, .82), (-.45, .78), (-.45, .72), (-.35, .68)], -.012, .012, 'grey', 'x', ch=.004)
        [bolt((0, y, z), 'x', .006) for y, z in ((-.3, .15), (.34, .15), (.34, 1.24), (-.3, .66))]
    with part('Front doors', 'Batteries and wiring sit behind them.', order=3, inst=[(-.45, 0, 0), (.45, 0, 0)], ex=(0, -.75, 0)): door(-.43, .43, .1, .68, -.33, 'lgrey', vent=(.12, .24))
    with part('Desk', 'Room for the radio log. Every distress call is written down here.', (0, -.3, .3), 4):
        prism([(-.45, .75), (.05, .79), (.05, .815), (-.455, .775)], -.89, .89, 'dark', 'x', ch=.003)
        cx(-.89, .89, .012, 'rubber', y=-.454, z=.762, seg=16)
    with part('Rack plate', 'The radio sets stand in front of it.', (0, .25, .25), 5):
        prism([(.05, .815), (.2, 1.32), (.215, 1.32), (.065, .815)], -.88, .88, 'grey', 'x', ch=.003)
        [cyl((x, y - .001, z), (x, y - .006, z + .002), .006, 'steel', seg=12) for x in (-.85, .85) for y, z in ((.062, .85), (.19, 1.29))]
    with part('Top', 'With the lamp above it.', (0, .2, .55), 4):
        bx(-.92, .92, .17, .42, 1.32, 1.345, 'dark', .004)
        [bolt((x, y, 1.345), 'z', .006) for x in (-.88, 0, .88) for y in (.2, .39)]; bx(-.92, .92, .166, .172, 1.322, 1.343, 'rubber', .001)
    with part('Back covers', 'Open towards the wall.', order=4, inst=[(-.45, 0, 0), (.45, 0, 0)], ex=(0, .75, 0)):
        bx(-.43, .43, .4, .412, .12, 1.28, 'lgrey', .004)
        [prism(o, .4115, .4128, 'black', 'y', ch=0) for z in (.2, 1.1) for o in slots(-.25, .25, z, z + .1, 2, .025, .008)]; [bolt((x, .412, z), 'y', .006) for x in (-.4, .4) for z in (.16, .7, 1.24)]
    with part('Red lamp', 'Red light keeps the eyes ready for the dark sea.', (.5, -.35, .75), 1):
        cz(1.345, 1.36, .05, 'black', .6, .28); pipe([(.6, .28, 1.36), (.6, .2, 1.62), (.6, -.08, 1.6)], .009, 'black', .08, 10); cz(1.55, 1.6, .05, 'black', .6, -.08, r2=.025); ball((.6, -.08, 1.555), .025, 'lens_r', 20)
        [ball(p, .013, 'black', 14) for p in ((.6, .28, 1.365), (.6, .2, 1.6))]; torus((.6, -.08, 1.552), 'z', .049, .003, 'black', 32, 6)
    with part('Radio clock', 'Shows universal time, which all radio stations use.', (-.5, -.3, .8), 2):
        cy(.12, .16, .1, 'plastic', -.62, 1.46, seg=40); disc((-.62, .12, 1.46), '-y', .092, 'dial'); bx(-.64, -.6, .16, .2, 1.34, 1.46, 'black', .002)
        torus((-.62, .121, 1.46), 'y', .096, .005, 'steel', 48, 8)
    with part('Radio log', 'The written record of the radio.', (0, -.55, .65), 1):
        prism([(-.4, .786), (-.12, .809), (-.12, .824), (-.4, .801)], -.18, .2, 'blue', 'x', ch=.002); prism([(-.39, .802), (-.13, .8235), (-.13, .826), (-.39, .805)], -.17, .19, 'white', 'x', ch=0)
        [cx(-.18 + .03 * k, -.172 + .03 * k, .007, 'steel', y=-.123, z=.823, seg=12) for k in range(12)]; cyl((.13, -.33, .815), (.17, -.2, .826), .0045, 'blue', seg=10)
    with part('Distress card', 'Says step by step what to press and what to say.', (.5, -.6, .55), 1): prism([(-.38, .79), (-.16, .808), (-.16, .81), (-.38, .792)], .32, .56, 'yellow', 'x', ch=0)
    with part('Charger', 'Keeps the battery full.', (-.45, -.2, -.15), 5):
        bx(-.75, -.35, -.05, .22, .12, .42, 'alu', .005); [bx(-.73 + .035 * k, -.72 + .035 * k, -.053, -.05, .2, .38, 'black', 0) for k in range(10)]
        [bolt((x, -.05, .15), '-y', .006) for x in (-.72, -.38)]; prism(rrect(.12, .07, .006, -.46, .36), -.0535, -.05, 'dark', 'y', ch=0); decal((-.46, -.0537, .37), '-y', .1, .035, 'reading:27.2/V'); [lamp((-.49 + .03 * k, -.0535, .338), '-y', .004, c) for k, c in enumerate(('lens_g', 'lens_a', 'lens_r'))]; [cz(.42, .432, .01, c, x, .1, seg=14) for x, c in ((-.7, 'red'), (-.65, 'black'))]
    with part('Fuse board', 'Each radio has its own fuse.', (.45, -.2, -.1), 5):
        bx(.3, .8, .1, .16, .25, .6, 'lgrey', .004); [bx(.34 + .055 * k, .38 + .055 * k, .06, .1, .38, .48, 'plastic', .002) for k in range(8)]
        [bx(.348 + .055 * k, .372 + .055 * k, .054, .061, .42, .445, 'black', .002) for k in range(8)]; [decal((.36 + .055 * k, .0595, .468), '-y', .03, .014, 'text:' + str(k + 1)) for k in range(8)]; bx(.32, .78, .09, .101, .355, .375, 'galv', .001); [bolt((.36 + .055 * k, .1, .3), '-y', .005, 'brass') for k in range(8)]; bx(.33, .77, .09, .1, .29, .31, 'copper', .001)
    with part('Handrail', 'Something to hold in heavy seas.', (0, -.9, .1), 1):
        pipe([(-.82, -.45, .75), (-.82, -.52, .76), (.82, -.52, .76), (.82, -.45, .75)], .013, 'stainless', .04, 10)
        [cy(-.455, -.447, .028, 'stainless', x, .75, seg=24) for x in (-.82, .82)]
    with part('Cables', 'Up to the aerials.', (0, .45, .35), 6):
        [cable([(x, .3, .3), (x, .32, .8), (x, .3, 1.2), (x, .3, 1.34), (x, .3, 1.5)], .012, c) for x, c in ((-.25, 'cblack'), (-.2, 'cblue'), (-.15, 'cblack'))]
        [bx(-.28, -.12, .285, .335, z, z + .01, 'black', .002) for z in (.6, 1.0)]

def distress(x, z, y=-.02):
    with part('Distress button', 'Under a red cover. Held for a few seconds, it sends position, time and the name of the ship.', (.06, -.62, .05), 0): bx(x - .024, x + .024, y - .006, y, z - .024, z + .024, 'white', .002); cy(y - .016, y - .006, .015, 'red', x, z, seg=28); torus((x, y - .0065, z), 'y', .0162, .0014, 'steel', 28, 5); decal((x, y - .0163, z), '-y', .02, .012, 'text:SOS'); decal((x, y - .0006, z - .031), '-y', .05, .009, 'text:DISTRESS')
    with part('Red cover', 'Keeps a sleeve or an elbow away from the button.', (.12, -.78, .12), 0):
        with at(x=x, y=y - .008, z=z + .026, rx=-55): bx(-.026, .026, -.0035, -.0015, -.05, 0, 'lens_r', .0006); [bx(s * .025 - .001, s * .025 + .001, -.002, .008, -.05, 0, 'lens_r', .0004) for s in (-1, 1)]; cx(-.027, .027, .0025, 'steel', y=0, z=.001, seg=10)
def mouthpiece(x, z0, info):
    with part('Handset', info, (.14, -.45, 0), 1):
        with at(x=x, y=.03, z=z0): handset()
    with part('Handset cradle', 'Holds it when the ship rolls.', (.18, .1, 0), 4): bx(x - .03, x + .03, .05, .075, z0 + .02, z0 + .18, 'plastic', .004); [bx(x - .03, x + .03, .02, .05, z, z + .008, 'plastic', .002) for z in (z0 + .05, z0 + .14)]; [bolt((x, .05, z), '-y', .004) for z in (z0 + .035, z0 + .165)]
    with part('Curled cord', 'Long enough to reach the window.', (.14, -.3, -.12), 2): coil((x, .02, z0 - .005), 9)

@model('vhf_radio', 'VHF radio', GROUP)
def vhf_radio():
    def boards():
        with part('Transmitter', '25 watts at most. Close to the quay, 1 watt is enough.', (-.05, .02, .3), 5):
            bx(-.12, -.02, .05, .13, .012, .06, 'alu', .002); board(-.12, -.02, .065, .12, .09)
            [bx(-.115 + .012 * k, -.111 + .012 * k, .052, .128, .058, .072, 'alu', 0) for k in range(8)]
        with part('Channel 70 receiver', 'Listens for digital distress calls all day and all night, whatever channel is in use.', (.1, .02, .3), 5):
            bx(.01, .12, .05, .1, .015, .11, 'galv', .003)
            [bolt((x, .05, z), '-y', .003) for x in (.018, .112) for z in (.022, .103)]; cz(.11, .118, .004, 'brass', .04, .075, seg=12)
    def extra():
        with part('Channel knob', 'Channel 16 is for calling and distress, channel 13 for ships close by.', (.03, -.5, -.05), 1):
            cy(-.045, -.02, .02, 'black', .05, .035); bx(.048, .052, -.047, -.045, .04, .053, 'white', 0)
            [box((.05 + .02 * math.cos(q), -.034, .035 + .02 * math.sin(q)), (.003, .02, .003), 'black', 0) for q in [PI * k / 9 for k in range(18)]]; torus((.05, -.0205, .035), 'y', .0215, .001, 'white', 32, 5)
        with part('Volume knob', 'Turns the loudspeaker up and down.', (-.06, -.5, -.05), 1):
            cy(-.04, -.02, .013, 'black', -.1, .03)
            bx(-.1008, -.0992, -.0405, -.0398, .032, .041, 'white', 0)
        with part('Keys', 'Choose a channel or type the number of another ship.', (-.02, -.5, .0), 1): keypad(-.06, .035, -.02, 2, 4, .02)
        distress(.1, .085)
        mouthpiece(.2, -.02, 'Press the key to speak. Let go to listen.')
        with part('Aerial plug', 'The aerial stands as high as possible, because these waves go straight.', (0, .62, .05), 6):
            cy(.13, .17, .01, 'brass', .1, .1); cable([(.1, .17, .1), (.1, .24, .1), (.1, .26, .02), (.1, .26, -.03)], .006)
            cy(.132, .146, .0125, 'steel', .1, .1, seg=6); [torus((.1, .172 + .005 * k, .1), 'y', .0075, .0012, 'black', 16, 5) for k in range(4)]
    radio_set(.27, .13, .13, (-.02, -.021, .088, .13, .06, 'reading:16/channel'), boards, extra)

@model('mfhf_radio', 'MF/HF radio', GROUP)
def mfhf_radio():
    def boards():
        with part('Power amplifier', 'Up to 500 watts, ten times more than a bright lamp uses.', (-.12, .02, .42), 5):
            bx(-.18, -.02, .06, .19, .015, .1, 'alu', .003); [bx(-.175 + .02 * k, -.17 + .02 * k, .05, .06, .02, .095, 'alu', 0) for k in range(8)]
            [cz(.1, .112, .008, 'alu', -.16 + .03 * k, .16, seg=16) for k in range(4)]; bx(-.09, -.04, .1, .14, .1, .114, 'black', .001)
        with part('Tuning circuit', 'Matches the long aerial to each wavelength.', (.12, .02, .62), 5):
            bx(.02, .18, .06, .18, .015, .02, 'epoxy', 0); [pipe(helix((x, .12, .025), 'z', .025, .012, 7, 14), .004, 'copper', 0, 6) for x in (.06, .13)]
            [cz(.02, .125, .012, 'white', x, .12, seg=20) for x in (.06, .13)]; [cz(.02, .034, .006, 'brass', x, .075, seg=12) for x in (.04, .09, .14)]
        with part('Watch receiver', 'Checks the distress frequencies in turn.', (0, .02, .3), 4): board(-.17, .17, .125, .185, .1)
    def extra():
        with part('Tuning knob', 'Finds the frequency.', (.02, -.5, -.05), 1):
            cy(-.05, -.02, .032, 'black', .1, .06); cy(-.054, -.05, .008, 'gplastic', .115, .07)
            [box((.1 + .032 * math.cos(q), -.037, .06 + .032 * math.sin(q)), (.003, .022, .003), 'black', 0) for q in [PI * k / 14 for k in range(28)]]; torus((.1, -.021, .06), 'y', .034, .0012, 'white', 40, 5)
        with part('Keys', 'For the frequency and for the number of a ship.', (-.08, -.5, -.06), 1): keypad(-.17, .075, -.02, 3, 5, .024)
        distress(.165, .16); mouthpiece(.27, 0, 'Used for calls over thousands of miles.')
        with part('Loudspeaker', 'For listening without the handset.', (.0, -.5, -.12), 2): grille(-.0, .05, .03, -.024)
        with part('Aerial cable', 'To the tuner at the foot of the long whip aerial.', (0, .68, .05), 6):
            cy(.2, .24, .013, 'brass', -.12, .15); cable([(-.12, .24, .15), (-.12, .32, .15), (-.12, .34, .05), (-.12, .34, -.03)], .009)
            cy(.201, .216, .016, 'steel', -.12, .15, seg=6)
    radio_set(.41, .21, .2, (-.05, -.021, .15, .24, .085, 'reading:8291/kHz'), boards, extra)

@model('satellite_terminal', 'Satellite terminal', GROUP)
def satellite_terminal():
    def boards():
        with part('Satellite modem', 'Turns text and speech into a radio signal.', (-.08, .02, .3), 5): board(-.15, .02, .03, .15, .08)
        with part('Position receiver', 'So that every alert carries the place of the ship.', (.1, .02, .3), 5):
            bx(.05, .14, .05, .1, .03, .09, 'galv', .003)
            [bolt((x, .05, z), '-y', .003) for x in (.057, .133) for z in (.037, .083)]; cz(.09, .098, .004, 'brass', .1, .075, seg=12)
    def extra():
        with part('Keyboard', 'Messages are typed. Text gets through when speech does not.', (0, -.62, -.15), 1):
            with at(y=-.2, z=-.03, rx=6): bx(-.19, .19, -.07, .07, 0, .016, 'plastic', .004); [bx(-.175 + .025 * i, -.155 + .025 * i, -.055 + .026 * j, -.035 + .026 * j, .016, .022, 'gplastic', .001) for i in range(14) for j in range(4)]
            with at(y=-.2, z=-.03, rx=6): bx(-.06, .06, -.066, -.058, .016, .0215, 'gplastic', .001); pipe([(.1, .07, .008), (.1, .1, .006), (.08, .13, .014)], .0025, 'black', .01, 8)
        distress(.135, .05); mouthpiece(.25, -.02, 'Calls any telephone on land.')
        with part('Printer', 'Safety messages come out on paper, so nothing is missed.', (-.5, 0, .05), 3):
            bx(-.42, -.24, .02, .16, -.02, .1, 'lgrey', .008); bx(-.4, -.26, .05, .052, .1, .16, 'white', 0)
            bx(-.405, -.255, .044, .058, .098, .1015, 'dark', 0); decal((-.33, .0495, .13), '-y', .12, .05, 'form'); [button((-.29 + .018 * k, .02, .02), '-y', .005, 'dark') for k in range(2)]; lamp((-.4, .02, .02), '-y', .003, 'lens_g'); bx(-.41, -.25, .018, .021, .055, .058, 'dark', 0)
        with part('Aerial cable', 'To the dome above the bridge.', (0, .62, .05), 6):
            cy(.15, .19, .012, 'brass', 0, .1); cable([(0, .19, .1), (0, .26, .1), (0, .28, .0), (0, .28, -.03)], .008)
            cy(.151, .165, .015, 'steel', 0, .1, seg=6)
    radio_set(.34, .19, .15, (-.03, -.021, .115, .23, .125, 'hmi'), boards, extra)

@model('navtex_receiver', 'NAVTEX receiver', GROUP)
def navtex_receiver():
    def boards():
        with part('Receiver board', 'Fixed to one frequency, so nobody has to tune it.', (-.06, .02, .3), 5): board(-.1, .0, .03, .2, .06)
        with part('Memory', 'Keeps the messages and leaves out those it already showed.', (.08, .02, .3), 5):
            bx(.02, .09, .04, .07, .05, .16, 'pcb', .001); [bx(.03, .08, .03, .04, .06 + .035 * k, .08 + .035 * k, 'plastic', 0) for k in range(3)]
            [bolt((x, .04, z), '-y', .002) for x in (.024, .086) for z in (.055, .155)]
    def extra():
        with part('Keys', 'Choose which stations and which kinds of message to show.', (0, -.5, -.08), 1): keypad(-.055, .035, -.02, 1, 5, .024)
        with part('Alarm lamp', 'Flashes for storm warnings and for rescue messages.', (.08, -.52, .08), 0): lamp((.08, -.02, .21), '-y', .008, 'lens_r')
        with part('Buzzer', 'Sounds with the lamp.', (-.08, -.5, .08), 1): grille(-.08, .21, .012, -.024)
        with part('Power cable', 'From the radio battery.', (-.1, .5, -.1), 5): cable([(-.05, .1, .05), (-.05, .18, .05), (-.05, .2, -.03)], .006, 'cblue')
        with part('Aerial cable', 'From a short aerial above the bridge.', (.1, .55, .05), 5):
            cy(.1, .13, .009, 'brass', .05, .18); cable([(.05, .13, .18), (.05, .19, .18), (.05, .21, .05), (.05, .21, -.03)], .006)
            cy(.1, .112, .012, 'steel', .05, .18, seg=6)
        with part('Aerial', 'Shown beside the set. It hears stations up to about 400 miles away.', (.35, 0, .15), 1):
            cz(-.02, .02, .04, 'white', .26, .05); cz(.02, .16, .013, 'white', .26, .05); lathe([(.16, .013), (.18, .05), (.24, .05), (.27, 0)], 'white', (.26, .05, 0), 'z', 32)
            torus((.26, .05, .2), 'z', .0495, .003, 'white', 36, 6); [bolt((.26 + .03 * math.cos(q), .05 + .03 * math.sin(q), .02), 'z', .004) for q in (.8, 2.4, 3.9, 5.5)]; torus((.26, .05, .03), 'z', .014, .003, 'white', 20, 6)
    radio_set(.21, .235, .1, (0, -.021, .13, .17, .13, 'hmi'), boards, extra)

@model('radio_aerials', 'Radio aerials and satellite dome', GROUP)
def radio_aerials():
    with part('Deck plate', 'Welded to the deck above the bridge.', (0, 0, -.3), 8):
        bx(-1.1, 1.1, -.35, .35, 0, .03, 'white', .004)
        [bolt((x, y, .03), 'z', .011) for x in (-1.04, 0, 1.04) for y in (-.29, .29)]
    with part('Long whip aerial', 'For MF and HF, eight metres long on the ship. Shown shorter here.', (-.45, 0, .5), 2):
        cz(.62, 2.9, .022, 'white', -.8, 0, r2=.007)
        [cz(z, z + .05, .0215 - .005 * k, 'brass', -.8, 0, seg=20) for k, z in enumerate((.62, 1.75))]
    with part('Insulator', 'The whip carries a high voltage while it sends.', (-.45, 0, .15), 4): lathe([(.4, .05), (.44, .09), (.46, .05), (.5, .09), (.52, .05), (.56, .09), (.58, .045), (.62, .035)], 'epoxy', (-.8, 0, 0), 'z', 32)
    with part('Whip socket', 'Carries the wind load.', (-.45, 0, -.1), 6):
        cz(.03, .06, .13, 'galv', -.8, 0); cz(.06, .4, .05, 'galv', -.8, 0); [bolt((-.8 + .1 * math.cos(a), .1 * math.sin(a), .06), 'z', .01) for a in (.8, 2.4, 4, 5.5)]
        torus((-.8, 0, .06), 'z', .053, .007, 'galv', 32, 8); [prism([(.05, .06), (.11, .06), (.05, .16)], -.8 - .004, -.8 + .004, 'galv', 'x', ch=0), prism([(-.05, .06), (-.11, .06), (-.05, .16)], -.8 - .004, -.8 + .004, 'galv', 'x', ch=0)]
    with part('Aerial tuner', 'Matches the whip to each frequency.', (-.35, -.6, 0), 3):
        bx(-.66, -.36, -.16, .06, .1, .5, 'white', .012); [bolt((x, -.16, z), '-y', .008) for x in (-.63, -.39) for z in (.13, .47)]
        prism(rrect(.27, .37, .02, -.51, .3), -.165, -.16, 'white', 'y', ch=.002); decal((-.51, -.1655, .36), '-y', .12, .12, 'hv'); nameplate((-.51, -.165, .22), '-y', .12, .06); insulator((-.51, -.05, .5), 'z', .03, .04, ribs=2); gland((-.44, -.05, .1), '-z', .012, 'brass', 'cblack', .01)
    with part('Tuner wire', 'High voltage. Nobody may touch it.', (-.3, -.3, .5), 3): cable([(-.51, -.05, .5), (-.51, -.05, .62), (-.66, 0, .66), (-.8, 0, .64)], .008, 'copper')
    with part('VHF aerial', 'Short waves need only a short aerial.', (0, 0, .7), 2):
        cz(.9, 2.05, .014, 'white', -.08, 0, r2=.008)
        cz(.9, .98, .0185, 'brass', -.08, 0, seg=20); cz(2.04, 2.052, .0095, 'white', -.08, 0, seg=14)
    with part('VHF mast', 'Lifts the aerial, because VHF reaches only a little beyond the horizon.', (0, 0, .2), 5):
        cz(.03, .9, .024, 'stainless', -.08, 0); cz(.03, .05, .07, 'stainless', -.08, 0)
        [bolt((-.08 + .053 * math.cos(q), .053 * math.sin(q), .05), 'z', .008) for q in (.8, 2.4, 3.9, 5.5)]; [torus((-.08, 0, z), 'z', .025, .004, 'steel', 24, 6) for z in (.88,)]
    with part('Dome column', 'Stiff, so that the dish does not shake.', (.35, 0, -.1), 6):
        cz(.03, .06, .2, 'white', .62, 0); cz(.06, .7, .08, 'white', .62, 0); cz(.7, .74, .3, 'white', .62, 0)
        bolts((.62, 0, .06), 'z', .165, 8, .011); torus((.62, 0, .062), 'z', .084, .008, 'white', 36, 8); [bolt((.62 + .28 * math.cos(q), .28 * math.sin(q), .74), 'z', .007) for q in [PI * k / 6 for k in range(12)]]; bx(.59, .65, -.086, -.074, .3, .45, 'white', .004)
    with part('Dish', 'Always points at the satellite, 36,000 kilometres away.', (.35, -.35, .5), 3):
        with at(x=.62, z=1.12, rx=-38):
            lathe([(0, .02), (-.02, .12), (-.08, .24), (-.085, .245), (-.03, .12), (-.012, 0)], 'lgrey', (0, 0, 0), 'y', 40); cyl((0, 0, 0), (0, -.17, 0), .008, 'machined', seg=10); cy(-.2, -.16, .025, 'plastic')
            [cyl((.18 * math.cos(q), -.062, .18 * math.sin(q)), (.012 * math.cos(q), -.165, .012 * math.sin(q)), .0035, 'machined', seg=8) for q in (.5, 2.6, 4.7)]; cy(.0, .05, .05, 'dark', seg=28)
    with part('Turning base', 'Motors turn the dish against every movement of the ship.', (.35, 0, .15), 5):
        cz(.74, .8, .16, 'alu', .62, 0); [bx(.62 + s * .1 - .01, .62 + s * .1 + .01, -.04, .04, .8, 1.14, 'alu', .003) for s in (-1, 1)]; cz(.8, .9, .05, 'plastic', .62, .1)
        cz(.8, .812, .15, 'steel', .62, 0, ri=.12, seg=60); [cx(*sorted((.62 + s * .11, .62 + s * .118)), .022, 'steel', z=1.12, seg=24) for s in (-1, 1)]; cz(.9, .91, .03, 'steel', .62, .1, seg=24)
    with part('Movement sensors', 'Small gyros feel the ship roll.', (.75, .3, .2), 5):
        bx(.67, .76, -.12, -.03, .8, .87, 'pcb', .002)
        [bx(.68 + .028 * k, .7 + .028 * k, -.11, -.09, .87, .878, 'black', .001) for k in range(3)]; cz(.87, .884, .014, 'brass', .715, -.055, seg=20)
    with part('Dome', 'Glass fibre. Radio waves pass through, salt water does not. Cut open here.', (.35, .55, .6), 1): lathe([(.74, .3), (.82, .333), (.9, .352), (1.0, .366), (1.1, .37), (1.2, .358), (1.3, .322), (1.38, .265), (1.44, .18), (1.47, .09), (1.48, 0), (1.47, 0), (1.46, .088), (1.43, .175), (1.37, .257), (1.293, .312), (1.196, .348), (1.1, .36), (1.0, .356), (.9, .342), (.82, .323), (.74, .29)], 'white', (.62, 0, 0), 'z', 64, a0=DOME[0], a1=DOME[1])
    with part('Cables', 'Down to the radio station on the bridge.', (0, .45, -.1), 5): [cable([(x, .05, z), (x, .2, z - .05), (x, .25, .12), (x, .3, .08), (0, .34, .06)], .009, c) for x, z, c in ((-.51, .2, 'cblack'), (-.06, .3, 'cblue'), (.6, .3, 'cblack'))]

@model('emergency_beacon', 'Emergency beacon (EPIRB)', GROUP)
def emergency_beacon():
    with part('Back plate', 'Screwed to a place where the beacon can float free.', (0, .35, 0), 8): bx(-.13, .13, .1, .108, 0, .5, 'galv', .003); [bolt((x, .1, z), '-y', .009) for x in (-.11, .11) for z in (.03, .47)]
    with part('Holder', 'The lower half of the box stays with the ship.', (0, .16, -.06), 7):
        bx(-.1, .1, -.08, .1, .02, .04, 'white', .006); bx(-.1, .1, .08, .1, .04, .46, 'white', .004)
        [bolt((x, .08, z), '-y', .006) for x in (-.08, .08) for z in (.08, .42)]; prism(rrect(.18, .16, .01, 0, .01), .04, .044, 'foam', 'z', ch=0)
    with part('Cover', 'Flies off when the holder lets go.', (0, -.6, 0), 1):
        bx(-.1, -.09, -.085, .078, .045, .46, 'gplastic', .003); bx(-.09, .1, -.085, -.078, .3, .46, 'gplastic', .003); bx(-.1, .1, -.085, .078, .455, .465, 'gplastic', .003)
        decal((.005, -.0855, .38), '-y', .15, .06, 'text:EPIRB')
    with part('Water pressure release', 'At a depth of about 4 metres, the pressure of the water frees the beacon.', (.32, .1, 0), 3):
        cx(.105, .15, .035, 'gplastic', y=0, z=.25, seg=30); cx(.15, .156, .03, 'red', y=0, z=.25)
        [cx(.108 + .008 * k, .112 + .008 * k, .0365, 'gplastic', y=0, z=.25, seg=32) for k in range(4)]; [bolt((.156, .02 * math.cos(q), .25 + .02 * math.sin(q)), 'x', .003) for q in (.5, 2.6, 4.7)]
    with part('Release bolt', 'A small knife cuts this plastic bolt.', (.4, .1, .12), 4): cx(.0, .1, .006, 'white', y=.05, z=.25)
    with part('Spring', 'Pushes the cover away.', (0, .05, .5), 4): pipe(helix((0, .05, .4), 'z', .018, .01, 5, 14), .0025, 'steel', 0, 6)
    with moved(0, -.3, 0, since=.08, until=.42):
        with part('Float body', 'Lighter than water, and stands upright in it.', (0, 0, 0), 5):
            lathe([(.055, .046), (.055, .05), (.2, .052), (.24, .068), (.29, .068), (.3, .05), (.3, 0), (.296, 0), (.296, .046)], 'yellow', (0, 0, 0), 'z', 44)
            torus((0, 0, .245), 'z', .068, .003, 'yellow', 48, 6); [torus((0, 0, z), 'z', .0522, .0016, 'yellow', 44, 5) for z in (.185,)]; decal((0, -.0535, .168), '-y', .05, .02, 'text:406 MHz')
        with part('Reflecting tape', 'Shines in the light of a searchlight.', (0, 0, 0), 5): cz(.12, .15, .0535, 'lgrey', 0, 0, ri=.0526, seg=44)
        with part('Water contacts', 'Sea water between them switches the beacon on.', (0, 0, -.34), 2): lathe([(.05, 0), (.05, .03), (.0545, .05), (.0545, 0)], 'yellow', d='z', seg=44); [cz(.035, .056, .006, 'brass', x, 0) for x in (-.025, .025)]
        with part('Battery', 'Lasts for at least 48 hours of sending.', (-.3, 0, -.2), 3):
            [cz(.07, .15, .016, 'blue', x, y) for x, y in ((-.02, -.012), (.02, -.012), (0, .02))]
            [cz(.15, .153, .006, 'brass', x, y, seg=14) for x, y in ((-.02, -.012), (.02, -.012), (0, .02))]; [cz(.12, .124, .0163, 'white', x, y, seg=24) for x, y in ((-.02, -.012), (.02, -.012), (0, .02))]
        with part('Transmitter board', 'Sends to satellites on 406 MHz, and a weak homing signal for the rescuers.', (.3, 0, -.26), 3):
            bx(-.03, .03, -.002, .002, .16, .27, 'pcb', 0); [bx(-.022 + .02 * i, -.008 + .02 * i, -.01, -.002, .18 + .03 * j, .2 + .03 * j, 'plastic', .001) for i in range(2) for j in range(3)]
            [bx(-.0225 + .02 * i, -.0075 + .02 * i, -.0035, -.002, .178 + .03 * j, .202 + .03 * j, 'silver', 0) for i in range(2) for j in range(3)]; cy(-.009, -.002, .006, 'alu', .02, .255, seg=16)
        with part('Flashing light', 'Seen from the air at night.', (0, 0, .28), 2):
            cz(.3, .315, .03, 'plastic'); ball((0, 0, .32), .022, 'glass', 24)
            lathe([(.3, .031), (.306, .034), (.312, .031), (.312, .024), (.3, .024)], 'dark', d='z', seg=36, ch=0); cz(.312, .33, .004, 'white', seg=10)
        with part('Aerial', 'Bends in the box, and springs up outside.', (.02, 0, .42), 2): cz(.3, .43, .005, 'black', .038, 0, r2=.003)
        with part('Switch', 'Also starts it by hand, after breaking a seal.', (0, -.2, .1), 1):
            bx(-.015, .015, -.075, -.062, .25, .28, 'red', .003)
            [bx(-.013, .013, -.0765, -.0745, .254 + .006 * k, .257 + .006 * k, 'cred', 0) for k in range(4)]; bx(-.021, .021, -.068, -.062, .243, .287, 'black', .002)
        with part('Line', 'Ties the beacon to the liferaft.', (0, 0, -.55), 3): torus((0, 0, .1), 'z', .058, .004, 'orange', 40, 8); torus((0, 0, .108), 'z', .058, .004, 'orange', 40, 8)

@model('radar_transponder', 'Radar transponder (SART)', GROUP)
def radar_transponder():
    with part('Wall holder', 'Beside the way to the lifeboat.', (0, .35, 0), 7):
        bx(-.07, .07, .075, .083, .02, .32, 'white', .004); [bx(-.06, .06, .05, .075, z, z + .012, 'white', .002) for z in (.08, .24)]
        [bolt((x, .075, z), '-y', .006) for x in (-.05, .05) for z in (.05, .29)]; [torus((0, 0, z + .006), 'z', .047, .005, 'white', 32, 6, -10, 190) for z in (.08, .24)]
    with part('Body', 'Floats, and is orange so that it can be found.', (0, .02, 0), 6):
        lathe([(.04, .0385), (.04, .042), (.2, .042), (.22, .05), (.235, .05), (.235, .0385)], 'orange', (0, 0, 0), 'z', 44)
        [torus((0, 0, z), 'z', .0425, .0015, 'orange', 44, 5) for z in (.05, .175, .205)]; decal((0, -.0432, .19), '-y', .04, .016, 'text:SART')
    with part('Grip rings', 'For wet hands and gloves.', (0, 0, -.12), 5): [torus((0, 0, .07 + .022 * k), 'z', .042, .004, 'black', 40, 8) for k in range(4)]
    with part('Radar window', 'Radar waves pass through it.', (0, 0, .45), 1): lathe([(.24, .041), (.24, .045), (.36, .034), (.375, 0), (.37, 0), (.355, .03), (.245, .041)], 'white', (0, 0, 0), 'z', 44)
    with part('Aerial', 'Sends in every direction along the water.', (0, 0, .24), 3): cz(.245, .345, .013, 'copper'); [cz(.255 + .02 * k, .26 + .02 * k, .02, 'brass') for k in range(5)]
    with part('Receiver', 'Wakes up when the radar of a ship touches it.', (.22, -.1, .1), 4): bx(.004, .03, -.014, .014, .17, .225, 'galv', .002)
    with part('Transmitter', 'Answers with 12 quick pulses, which give 12 dots on the radar.', (-.22, -.1, .1), 4):
        bx(-.03, -.004, -.014, .014, .17, .225, 'pcb', .002)
        [bx(-.027, -.007, -.016, -.014, .175 + .012 * k, .183 + .012 * k, 'black', 0) for k in range(4)]
    with part('Battery', 'Waits for 4 days, then answers for 8 hours.', (0, 0, -.17), 3):
        [cz(.05, .16, .014, 'blue', x, y) for x, y in ((-.017, -.01), (.017, -.01), (0, .019))]
        [cz(.16, .163, .005, 'brass', x, y, seg=12) for x, y in ((-.017, -.01), (.017, -.01), (0, .019))]
    with part('Switch ring', 'Turned past a seal to switch on.', (0, 0, .13), 2):
        cz(.236, .243, .052, 'red', 0, 0, ri=.03, seg=44)
        [box((.052 * math.cos(q), .052 * math.sin(q), .2395), (.004, .004, .006), 'red', .001) for q in [PI * k / 14 for k in range(28)]]
    with part('Test lamp', 'Shows that it works.', (.0, -.36, .14), 1): lamp((0, -.05, .228), '-y', .005, 'lens_g')
    with part('Bottom cap', 'Opened only to change the battery.', (0, 0, -.25), 3):
        cz(.022, .04, .044, 'black', seg=44)
        [box((.0435 * math.cos(q), .0435 * math.sin(q), .031), (.003, .003, .014), 'black', 0) for q in [PI * k / 12 for k in range(24)]]
    with part('Pole', 'Lifts it at least one metre above the water. The higher, the further it is seen.', (.28, 0, 0), 2):
        cz(.0, .42, .012, 'alu', .11, .03); cz(-.0, .02, .016, 'black', .11, .03)
        [torus((.11, .03, z), 'z', .0125, .002, 'black', 20, 6) for z in (.14, .28)]; cz(.41, .42, .0135, 'black', .11, .03, seg=18)
    with part('Line', 'Tied to the lifeboat.', (-.18, 0, -.18), 3): cable([(-.03, 0, .025), (-.06, 0, 0), (-.1, 0, .03), (-.11, 0, .1)], .004, 'orange')

def hand_radio(col, name, uses):
    with part('Back shell', 'Closed with a seal, so that water stays out.', (0, .25, 0), 6): frame_box(-.032, .032, -.012, .02, 0, .13, col, .003); [bolt((x, .02, z), 'y', .0025) for x in (-.026, .026) for z in (.112, .124)]
    with part('Front shell', uses, (0, -.3, 0), 3): prism(fillet([(-.032, 0), (.032, 0), (.032, .13), (-.032, .13)], .009, 5), -.02, -.012, col, 'y', ch=.003); prism(rrect(.0635, .1295, .009, 0, .065), -.0128, -.0112, 'rubber', 'y', ch=0); [bx(s * .0322 - .0008, s * .0322 + .0008, -.018, -.013, .014 + .008 * k, .018 + .008 * k, 'rubber', 0) for s in (-1, 1) for k in range(4)]; decal((0, -.0204, .122), '-y', .03, .008, 'text:RADIO')
    with part('Radio board', name, (0, -.08, .1), 5): bx(-.027, .027, .0, .003, .012, .12, 'pcb', 0); [bx(-.02 + .022 * i, -.006 + .022 * i, -.006, 0, .03 + .028 * j, .048 + .028 * j, ('galv', 'black')[(i + j) % 2], .001) for i in range(2) for j in range(3)]; [bx(-.0205 + .022 * i, -.0055 + .022 * i, -.0015, 0, .0295 + .028 * j, .0485 + .028 * j, 'silver', 0) for i in range(2) for j in range(3)]; cy(-.005, 0, .003, 'alu', .021, .02, seg=12)
    with part('Aerial', 'Covered with rubber.', (0, 0, .2), 2): cz(.14, .27, .007, 'black', -.02, .004, r2=.005); cz(.13, .142, .009, 'brass', -.02, .004); [torus((-.02, .004, .15 + .006 * k), 'z', .0068, .0009, 'black', 14, 4) for k in range(5)]
    with part('Volume knob', 'Also switches it on.', (.03, 0, .14), 2): cz(.13, .147, .0085, 'black', .008, .004, seg=20); [box((.008 + .0085 * math.cos(q), .004 + .0085 * math.sin(q), .139), (.0014, .0014, .013), 'black', 0) for q in [PI * k / 6 for k in range(12)]]
    with part('Channel knob', 'Can be turned with a glove.', (.08, 0, .12), 2): cz(.13, .15, .0075, 'black', .025, .004, seg=20); [box((.025 + .0075 * math.cos(q), .004 + .0075 * math.sin(q), .14), (.0014, .0014, .015), 'black', 0) for q in [PI * k / 5 for k in range(10)]]; box((.025, .0, .1503), (.0012, .006, .0006), 'white', 0)
    with part('Display', 'Shows the channel.', (0, -.5, .06), 1): prism(rrect(.046, .028, .003, 0, .1), -.0222, -.0195, 'black', 'y', [rrect(.04, .022, .001, 0, .1)], ch=0); decal((0, -.021, .1), '-y', .04, .022, 'reading:16/VHF' if col == 'yellow' else 'reading:3/UHF')
    with part('Loudspeaker', 'Loud enough for an engine room.', (0, -.45, -.0), 2): grille(0, .045, .02, -.024)
    with part('Keys', 'Large and few.', (0, -.55, .02), 0): [bx(-.02 + .016 * k, -.009 + .016 * k, -.025, -.02, .072, .08, 'gplastic', .001) for k in range(3)]
    with part('Speak key', 'Hold it to speak, let go to listen.', (-.18, 0, 0), 1): bx(-.038, -.032, -.01, .012, .055, .1, 'black', .002); [bx(-.0386, -.0378, -.008, .01, .06 + .006 * k, .063 + .006 * k, 'black', 0) for k in range(6)]

@model('survival_radio', 'Survival craft radio', GROUP)
def survival_radio():
    hand_radio('yellow', 'Works on channel 16 and at least one more.', 'Yellow or orange, so that it is found in a dark boat.')
    with part('Sealed battery', 'Kept unopened for the lifeboat. It lasts at least 8 hours.', (0, .5, 0), 4):
        bx(-.03, .03, .021, .04, .0, .1, 'orange', .004)
        decal((0, .0402, .025), 'y', .045, .026, 'text:SEALED/BATTERY'); [bx(-.0305, .0305, .024, .037, z, z + .002, 'orange', 0) for z in (.07, .08, .09)]
    with part('Seal', 'Unbroken: the battery is still full.', (.1, .55, .0), 3): bx(-.031, .031, .04, .0415, .04, .052, 'red', 0)
    with part('Wrist strap', 'Keeps the radio with the person.', (.14, .1, -.05), 1): cable([(.034, .004, .11), (.05, .004, .08), (.052, .004, .03), (.036, .004, .012)], .003, 'black')
    with part('Charging stand', 'On the bridge. It charges the everyday battery.', (0, 0, -.3), 5): roundbox((0, .01, -.0275), (.055, .05, .0225), .008, 'plastic'); prism(rrect(.072, .05, .006, 0, .004), -.0056, -.0044, 'black', 'z', ch=0); decal((-.015, -.0402, -.025), '-y', .04, .01, 'dark:CHARGE'); lamp((.035, -.04, -.025), '-y', .004, 'lens_g')

@model('uhf_radio', 'UHF handheld radio', GROUP)
def uhf_radio():
    hand_radio('dark', 'These short waves find their way between steel walls.', 'Carried by the deck crew, the engineers and the fire parties.')
    with part('Battery', 'Makes no sparks that could light gas.', (0, .5, 0), 4):
        bx(-.03, .03, .021, .042, 0, .1, 'black', .004)
        [bx(-.0305, .0305, .026, .038, .078 + .006 * k, .081 + .006 * k, 'black', 0) for k in range(3)]
    with part('Belt clip', 'Leaves both hands free.', (0, .68, .03), 3): bx(-.012, .012, .046, .05, .03, .1, 'galv', .001); bx(-.012, .012, .042, .05, .092, .1, 'galv', .001)
    with part('Speaker microphone', 'Clipped to the collar. It also works with a breathing mask.', (.3, -.05, .02), 1):
        bx(.07, .115, -.02, .005, .06, .125, 'black', .005); grille(.0925, .095, .015, -.024, 'dark')
        bx(.0685, .07, -.014, .0, .075, .105, 'gplastic', .0005); bx(.08, .105, .005, .009, .075, .115, 'galv', .001)
    with part('Microphone cable', 'Curled, so that it does not catch.', (.16, 0, -.08), 2): coil((.0925, -.008, .058), 6, .008); 
    with part('Gas safety label', 'Shows that it may be used where gas is possible.', (0, .85, 0), 2): decal((0, .0425, .05), 'y', .04, .03, 'plate')
    with part('Charging stand', 'Six stand together in the ship office.', (0, 0, -.3), 5): roundbox((0, .01, -.0275), (.055, .05, .0225), .008, 'plastic'); prism(rrect(.072, .05, .006, 0, .004), -.0056, -.0044, 'black', 'z', ch=0); decal((-.015, -.0402, -.025), '-y', .04, .01, 'dark:CHARGE'); lamp((.035, -.04, -.025), '-y', .004, 'lens_g')

@model('telephone_exchange', 'Telephone exchange', GROUP)
def telephone_exchange():
    with part('Wall frame', 'Bolted to the wall of a dry room.', (0, .4, 0), 8): bx(-.34, .34, .17, .182, 0, .9, 'galv', .003); [bolt((x, .17, z), '-y', .012) for x in (-.3, .3) for z in (.05, .85)]
    with part('Cabinet', 'Steel, with a rubber seal.', (0, .2, 0), 7):
        frame_box(-.32, .32, -.03, .17, .03, .87, 'lgrey', .01)
        [prism(rrect(.62, .82, .01, 0, .45), -.034, -.03, 'rubber', 'y', [rrect(.6, .8, .008, 0, .45)], ch=0)]; [bx(-.32 - .0008, -.3195, .03 + .02 * k, .036 + .02 * k, .7, .8, 'black', 0) for k in range(5)]; bolt((.29, .16, .06), '-y', .007, 'brass')
    with part('Door', 'Locked. Shown open.', (.4, -.3, 0), 1):
        with at(x=.32, y=-.035, rz=105):
            bx(-.63, 0, -.012, 0, .035, .865, 'lgrey', .004); cy(-.03, -.012, .012, 'black', -.58, .45)
            prism(rrect(.58, .78, .008, -.315, .45), -.0005, .002, 'lgrey', 'y', [rrect(.56, .76, .006, -.315, .45)], ch=0); decal((-.315, .0005, .55), 'y', .2, .14, 'form'); cy(-.02, -.012, .006, 'steel', -.58, .45, seg=14); [cz(z - .03, z + .03, .008, 'steel', .0, -.006, seg=12) for z in (.12, .78)]
    with part('Card frame', 'Guides the cards to their plugs.', (0, .02, .55), 6):
        bx(-.28, .28, .0, .14, .52, .53, 'alu', .001); bx(-.28, .28, .0, .14, .8, .81, 'alu', .001); [bx(x - .004, x + .004, 0, .14, .53, .8, 'alu', 0) for x in (-.28, .28)]
        [bx(-.27 + .05 * k - .0, -.262 + .05 * k, 0, .13, z, z + .004, 'white', 0) for k in range(11) for z in (.53, .796)]; [bolt((x, 0, z), '-y', .004) for x in (-.272, .272) for z in (.525, .805)]
    with part('Processor cards', 'Two. If one fails, the other carries on.', order=3, inst=[(-.25, 0, 0), (-.2, 0, 0)], ex=(-.1, -.55, .12)): bx(-.002, .002, .0, .13, .535, .795, 'pcb', 0); bx(-.018, .018, -.006, 0, .535, .795, 'blue', .001); [bx(.0022, .005, .02 + .035 * a, .042 + .035 * a, .56 + .06 * b, .59 + .06 * b, 'black', 0) for a in range(3) for b in range(4)]; [bolt((0, -.006, z), '-y', .0025) for z in (.541, .789)]; bx(-.008, .008, -.009, -.006, .6, .62, 'silver', .001); decal((0, -.0065, .57), '-y', .03, .02, 'text:CPU'); lamp((0, -.006, .77), '-y', .005, 'lens_g')
    with part('Line cards', 'Each serves 16 telephones.', order=3, inst=[(-.14 + .05 * k, 0, 0) for k in range(6)], ex=(0, -.45, .1)): bx(-.002, .002, .0, .13, .535, .795, 'pcb', 0); bx(-.018, .018, -.006, 0, .535, .795, 'plastic', .001); [bx(.0022, .005, .02 + .035 * a, .042 + .035 * a, .56 + .06 * b, .59 + .06 * b, 'black', 0) for a in range(3) for b in range(4)]; [bolt((0, -.006, z), '-y', .0025) for z in (.541, .789)]; [cy(-.008, -.006, .003, 'lens_g', 0, .75 - .025 * j, seg=8) for j in range(8)]
    with part('Loudspeaker card', 'Joins the telephones to the loudspeakers.', (.12, -.6, .1), 3): bx(.188, .192, .0, .13, .535, .795, 'pcb', 0); bx(.172, .208, -.006, 0, .535, .795, 'red', .001); [bolt((.19, -.006, z), '-y', .0025) for z in (.541, .789)]; [bx(.19 + .0022, .19 + .005, .02 + .035 * a, .042 + .035 * a, .56 + .06 * b, .59 + .06 * b, 'black', 0) for a in range(3) for b in range(4)]; lamp((.19, -.006, .77), '-y', .004, 'lens_g')
    with part('Satellite card', 'Joins the telephones to the satellite, for calls to land.', (.25, -.5, .1), 3): bx(.238, .242, .0, .13, .535, .795, 'pcb', 0); bx(.222, .258, -.006, 0, .535, .795, 'yellow', .001); [bolt((.24, -.006, z), '-y', .0025) for z in (.541, .789)]; [bx(.24 + .0022, .24 + .005, .02 + .035 * a, .042 + .035 * a, .56 + .06 * b, .59 + .06 * b, 'black', 0) for a in range(3) for b in range(4)]; lamp((.24, -.006, .77), '-y', .004, 'lens_g')
    with part('Power supply', 'Makes 48 volts for the telephones.', (-.3, -.4, -.02), 4):
        bx(-.28, -.02, .0, .14, .3, .46, 'alu', .004); [bx(-.27 + .024 * k, -.262 + .024 * k, -.003, 0, .32, .44, 'black', 0) for k in range(10)]
        bx(-.27, -.21, -.003, .0, .445, .455, 'dark', 0); lamp((-.04, 0, .45), '-y', .004, 'lens_g'); [bolt((-.09 + .02 * k, .02, .46), 'z', .005, 'brass') for k in range(4)]
    with part('Batteries', 'Keep the exchange alive in a blackout.', order=4, inst=[(.06, 0, 0), (.19, 0, 0)], ex=(.1, -.4, -.05)):
        bx(-.055, .055, -.01, .14, .3, .42, 'dark', .005); [cz(.42, .432, .008, c, x, .02) for x, c in ((-.035, 'red'), (.035, 'black'))]
        decal((0, -.0105, .36), '-y', .085, .05, 'dark:12 V'); bx(-.0555, .0555, -.0103, .1403, .4, .405, 'gplastic', 0)
    with part('Terminals', 'One pair of wires for every telephone on board.', (0, -.35, -.15), 5):
        [bx(-.27 + .028 * k, -.247 + .028 * k, .08, .14, .12 + .08 * j, .17 + .08 * j, ('gplastic', 'cblue')[k % 4 == 0], .002) for k in range(20) for j in range(2)]
        [bolt((-.2585 + .028 * k, .08, z + .08 * j), '-y', .004, 'brass') for k in range(20) for j in range(2) for z in (.13, .16)]; [bx(-.28, .3, .14, .146, .13 + .08 * j, .16 + .08 * j, 'galv', 0) for j in range(2)]
    with part('Cables', 'To every deck.', (0, .05, -.45), 6): [cable([(-.2 + .1 * k, .1, .12), (-.2 + .1 * k, .11, .04), (-.2 + .1 * k, .1, -.15)], .012, 'cblack' if k % 2 else 'cblue') for k in range(5)]
    with part('Cable glands', 'Keep dust and water out.', (0, 0, -.2), 5):
        [cz(-.0, .03, .02, 'plastic', -.2 + .1 * k, .1) for k in range(5)]
        [cz(-.012, .0, .023, 'plastic', -.2 + .1 * k, .1, seg=6) for k in range(5)]

@model('ship_telephone', 'Ship telephone', GROUP)
def ship_telephone():
    with part('Wall plate', 'With rubber feet against the shaking of the engine.', (0, .28, 0), 8): bx(-.12, .12, .08, .086, 0, .3, 'galv', .002); [cy(.066, .08, .012, 'rubber', x, z) for x in (-.095, .095) for z in (.03, .27)]
    with part('Case', 'Cast metal, tight against water.', (0, .12, 0), 7): frame_box(-.11, .11, -.02, .066, .01, .29, 'yellow', .009)
    with part('Seal', 'Rubber, between case and cover.', (0, -.05, 0), 6): [bx(x - .003, x + .003, -.024, -.02, .015, .285, 'rubber', 0) for x in (-.105, .105)]; [bx(-.105, .105, -.024, -.02, z - .003, z + .003, 'rubber', 0) for z in (.017, .283)]
    with part('Front cover', 'Held by four screws.', (0, -.2, 0), 5):
        bx(-.11, .11, -.036, -.024, .01, .29, 'yellow', .005); [bolt((x, -.036, z), '-y', .006) for x in (-.098, .098) for z in (.022, .278)]
        [bx(-.1, .1, -.0368, -.0358, z, z + .0015, 'yellow', 0) for z in (.04, .26)]
    with part('Telephone board', 'Joins the two wires to the handset.', (.0, -.02, .32), 5): board(-.08, .08, .05, .2, .04)
    with part('Bell', 'Two metal cups, struck by a small hammer.', (0, .0, -.3), 4):
        [lathe([(0, .026), (.016, .02), (.02, 0), (.016, 0), (.013, .017), (0, .023)], 'brass', (x, -.0, -.01), '-z', 28) for x in (-.04, .04)]; bx(-.006, .006, -.004, .004, -.03, -.005, 'steel', .001)
        [bolt((x, 0, -.03), '-z', .005) for x in (-.04, .04)]; ball((0, 0, -.032), .005, 'steel', 14)
    with part('Keys', 'Steel. Two digits are enough to reach every place on board.', (.05, -.48, -.03), 2): bx(.01, .1, -.04, -.036, .06, .17, 'dark', .002); keypad(.018, .148, -.04, 4, 3, .026, 'stainless')
    with part('Number card', 'The numbers of the bridge, the control room and the captain.', (.05, -.42, .12), 2):
        decal((.055, -.0365, .225), '-y', .085, .06, 'plate')
        prism(rrect(.094, .069, .004, .055, .225), -.0375, -.036, 'steel', 'y', [rrect(.084, .059, .002, .055, .225)], ch=0)
    with part('Hook switch', 'Lifting the handset opens the line.', (-.12, -.3, .05), 3):
        bx(-.075, -.035, -.055, -.036, .22, .235, 'stainless', .002); bx(-.075, -.035, -.055, -.036, .1, .11, 'stainless', .002)
        [prism([(-.036, z), (-.066, z), (-.07, z + .014), (-.066, z + .014), (-.063, z + .004), (-.036, z + .004)], x - .002, x + .002, 'stainless', 'x', ch=0) for x in (-.073, -.037) for z in (.1, .22)]
    with part('Handset', 'Its microphone leaves out the noise of the engine room.', (-.1, -.62, 0), 1):
        with at(x=-.055, y=-.066, z=.06): handset()
    with part('Armoured cord', 'Steel outside, so that it cannot be cut or torn.', (-.14, -.45, -.15), 2):
        cable([(-.055, -.066, .055), (-.055, -.07, -.02), (-.02, -.06, -.06), (.02, -.03, -.03), (.02, -.01, .01)], .005, 'stainless')
        [cz(.045, .056, .008, 'steel', -.055, -.066, seg=14)]; [torus((-.055, -.0665 - .0003 * k, .045 - .005 * k), 'z', .005, .0011, 'stainless', 14, 5) for k in range(12)]
    with part('Flashing lamp', 'Shows a call where nobody can hear the bell.', (.12, -.1, .3), 1):
        cz(.29, .3, .026, 'plastic', .06, .01); lathe([(.3, .022), (.335, .02), (.35, 0), (.3, 0)], 'lens_a', (.06, .01, 0), 'z', 28)
        [cz(.3, .345, .0015, 'steel', .06 + .025 * math.cos(q), .01 + .025 * math.sin(q), seg=6) for q in (.8, 2.4, 3.9, 5.5)]; torus((.06, .01, .322), 'z', .025, .0015, 'steel', 28, 5)
    with part('Cable gland', 'The line to the telephone exchange.', (.1, .05, -.3), 4):
        cz(-.025, .01, .013, 'brass', .08, .03); cable([(.08, .03, -.02), (.08, .035, -.08), (.08, .04, -.16)], .007)
        cz(-.018, -.006, .0165, 'brass', .08, .03, seg=6)

@model('sound_powered_phone', 'Sound-powered telephone', GROUP)
def sound_powered_phone():
    with part('Wall plate', 'Screwed to the wall.', (0, .3, 0), 8): bx(-.12, .12, .08, .086, 0, .32, 'galv', .002); [bolt((x, .08, z), '-y', .007) for x in (-.1, .1) for z in (.02, .3)]
    with part('Case', 'Cast metal. There is no battery inside.', (0, .12, 0), 7): frame_box(-.105, .105, -.02, .08, .01, .31, 'red', .009)
    with part('Front cover', 'Watertight.', (0, -.2, 0), 5):
        bx(-.105, .105, -.032, -.02, .01, .31, 'red', .005); [bolt((x, -.032, z), '-y', .006) for x in (-.093, .093) for z in (.022, .298)]
        prism(rrect(.2, .29, .01, 0, .16), -.0212, -.0185, 'rubber', 'y', ch=0); torus((.045, -.0325, .24), 'y', .041, .002, 'steel', 36, 5)
    with part('Hand crank', 'Turning it rings the bell at the other end.', (.38, -.05, 0), 1):
        cx(.105, .135, .012, 'steel', y=.03, z=.1); bx(.135, .143, .018, .042, .09, .17, 'steel', .003); cx(.143, .185, .011, 'black', y=.03, z=.16)
        cx(.133, .146, .014, 'steel', y=.03, z=.1, seg=6); [torus((.15 + .007 * k, .03, .16), 'x', .011, .0012, 'black', 20, 5) for k in range(5)]
    with part('Hand generator', 'Makes the current for the bell.', (.12, -.05, -.02), 4):
        cx(.0, .08, .03, 'copper', y=.03, z=.1, seg=30); cx(-.01, 0, .036, 'steel', y=.03, z=.1, seg=30); cx(.08, .09, .036, 'steel', y=.03, z=.1, seg=30)
        [torus((.006 + .008 * k, .03, .1), 'x', .03, .0022, 'copper', 30, 5) for k in range(9)]; [cx(-.01, .09, .003, 'steel', y=.03 + .033 * math.cos(q), z=.1 + .033 * math.sin(q), seg=8) for q in (.8, 2.4, 3.9, 5.5)]
    with part('Bell', 'Rings with the current of the other crank.', (-.12, -.05, .28), 4):
        lathe([(0, .04), (.02, .032), (.028, 0), (.023, 0), (.016, .028), (0, .036)], 'brass', (-.04, .03, .315), 'z', 32)
        bolt((-.04, .03, .342), 'z', .005); cz(.31, .316, .02, 'steel', -.04, .03, seg=24)
    with part('Station switch', 'Chooses who to call: steering gear, engine control room or bridge.', (.05, -.5, .08), 1):
        cy(-.036, -.032, .04, 'white', .045, .24); cy(-.055, -.036, .016, 'black', .045, .24); bx(.042, .048, -.058, -.036, .235, .272, 'black', .002)
        [decal((.045 + .029 * math.sin(q), -.0365, .24 + .029 * math.cos(q)), '-y', .012, .01, 'text:' + str(k + 1)) for k, q in enumerate((-1.6, -.8, 0, .8, 1.6))]; [box((.045 + .016 * math.cos(q), -.045, .24 + .016 * math.sin(q)), (.003, .017, .003), 'black', 0) for q in [PI * k / 6 for k in range(12)]]
    with part('Name plate', 'Says which place has which number.', (.05, -.42, -.05), 2): decal((.045, -.0325, .16), '-y', .09, .05, 'plate')
    with part('Handset', 'The voice itself makes the current.', (-.1, -.6, 0), 2):
        with at(x=-.055, y=-.066, z=.06): handset('dark', .22)
    with part('Diaphragm', 'A thin plate that swings with the voice.', (-.25, -.95, -.05), 1):
        cy(-.13, -.128, .022, 'stainless', -.055, .082, seg=36)
        [torus((-.055, -.1302, .082), 'y', r, .0008, 'stainless', 32, 4) for r in (.008, .014, .019)]
    with part('Magnet and coil', 'The plate moves the coil in front of a magnet, and a small current flows.', (-.25, -.8, -.05), 1):
        cy(-.125, -.115, .014, 'steel', -.055, .082); cy(-.127, -.117, .018, 'copper', -.055, .082, ri=.0145)
        [torus((-.055, -.1255 + .002 * k, .082), 'y', .0178, .001, 'copper', 28, 4) for k in range(5)]
    with part('Handset hooks', 'Hold it in heavy seas.', (-.12, -.3, .05), 4): [bx(-.078, -.032, -.055, -.032, z, z + .012, 'stainless', .002) for z in (.1, .23)]
    with part('Cord', 'To the two wires in the case.', (-.14, -.45, -.15), 3): cable([(-.055, -.066, .055), (-.055, -.07, -.02), (-.02, -.06, -.06), (.02, -.03, -.03), (.02, -.01, .01)], .005, 'black')
    with part('Terminals', 'Only two wires go to the next station.', (0, -.05, .1), 6):
        [bx(-.03 + .03 * k, -.008 + .03 * k, .04, .075, .2, .24, 'gplastic', .002) for k in range(3)]
        [bolt((-.019 + .03 * k, .04, z), '-y', .005, 'brass') for k in range(3) for z in (.21, .23)]

@model('talkback_station', 'Talkback station', GROUP)
def talkback_station():
    with part('Deck bracket', 'Fixed to a post beside the winches.', (0, .4, 0), 8):
        bx(-.05, .05, .13, .14, .0, .46, 'galv', .002); cz(-.3, .5, .03, 'white', 0, .17)
        [torus((0, .17, z), 'z', .0302, .0022, 'steel', 28, 6) for z in (.06, .4)]; [bolt((s * .038, .13, z), '-y', .006) for s in (-1, 1) for z in (.06, .4)]
    with part('Case', 'Stands up to waves that wash over the deck.', (0, .14, 0), 7): frame_box(-.13, .13, .0, .13, .0, .26, 'lgrey', .009)
    with part('Amplifier', 'Makes a voice loud enough for a windy deck.', (.08, -.02, -.3), 5): board(-.1, .1, .03, .12, .08); bx(-.09, .09, .085, .12, .02, .12, 'alu', .002)
    with part('Front cover', 'With a seal.', (0, -.2, 0), 4):
        bx(-.13, .13, -.014, 0, .0, .26, 'lgrey', .005); [bolt((x, -.014, z), '-y', .006) for x in (-.118, .118) for z in (.012, .248)]
        prism(rrect(.25, .25, .01, 0, .13), -.0008, .002, 'rubber', 'y', ch=0); decal((-.065, -.0145, .118), '-y', .06, .014, 'text:SPEAK')
    with part('Speak button', 'Large, for gloves. The bridge can also open the line, and both hands stay free.', (-.06, -.5, .0), 1):
        cy(-.022, -.014, .036, 'stainless', -.065, .07, seg=32); cy(-.036, -.022, .028, 'green', -.065, .07, seg=32)
        torus((-.065, -.0225, .07), 'y', .033, .003, 'stainless', 36, 6); lathe([(0, 0), (0, .023), (.0015, .019), (.002, 0)], 'green', (-.065, -.0355, .07), '-y', 32, ch=0)
    with part('Station buttons', 'Bow, stern, wings and engine control room.', order=1, inst=[(.02 + .035 * i, 0, .04 + .045 * j) for i in range(3) for j in range(2)], ex=(.08, -.45, 0)): prism(rrect(.034, .038, .004), -.0165, -.014, 'dark', 'y', ch=0); prism(rrect(.026, .03, .004), -.024, -.0155, 'white', 'y', ch=.001)
    with part('Call lamps', 'Show which station speaks.', order=1, inst=[(.02 + .035 * k, 0, 0) for k in range(3)], ex=(.08, -.55, .08)): lamp((0, -.014, .14), '-y', .006, 'lens_a')
    with part('Microphone', 'Works from one metre away.', (-.08, -.42, .1), 2): grille(-.065, .17, .024, -.018)
    with part('Volume knob', 'Turned down at night.', (.09, -.5, .12), 1):
        cy(-.034, -.014, .013, 'black', .06, .2)
        [box((.06 + .013 * math.cos(q), -.025, .2 + .013 * math.sin(q)), (.0022, .016, .0022), 'black', 0) for q in [PI * k / 7 for k in range(14)]]; torus((.06, -.0145, .2), 'y', .0155, .0008, 'white', 28, 4)
    with part('Horn', 'Also works as the microphone while the bridge listens.', (0, -.35, .42), 2):
        lathe([(-.24, .13), (-.23, .13), (-.1, .05), (.0, .022), (0, .015), (-.1, .043), (-.24, .12)], 'lgrey', (0, .06, .42), 'y', 40)
        torus((0, -.1765, .42), 'y', .1265, .0035, 'lgrey', 48, 8); [torus((0, y, .42), 'y', r, .002, 'lgrey', 40, 5) for y, r in ((-.04, .05), (.03, .031))]
    with part('Horn driver', 'A magnet and a coil move a thin plate.', (0, .12, .42), 5):
        cy(.06, .13, .045, 'dark', 0, .42, seg=32)
        [torus((0, .066 + .012 * k, .42), 'y', .0455, .0022, 'dark', 32, 6) for k in range(5)]; cy(.13, .134, .02, 'steel', 0, .42, seg=6)
    with part('Horn bracket', 'Turns it towards the winches.', (0, .0, .25), 6): bx(-.03, .03, .08, .13, .27, .278, 'galv', .001); bx(-.03, .03, .08, .088, .278, .38, 'galv', .001)
    with part('Cables', 'To the main station on the bridge.', (0, .05, -.45), 5): [cable([(x, .06, .0), (x, .07, -.1), (x, .1, -.25)], .009, 'cblack') for x in (-.05, .05)]; [cz(-.025, .0, .014, 'brass', x, .06) for x in (-.05, .05)]

@model('loudspeaker', 'Loudspeakers', GROUP)
def loudspeaker():
    with part('Wall bracket', 'Turns the horn to where people work.', (-.25, .4, 0), 7):
        bx(-.33, -.17, .19, .2, .05, .35, 'galv', .002); [bx(x - .003, x + .003, .02, .19, .16, .24, 'galv', .001) for x in (-.32, -.18)]
        [bolt((x, .19, z), '-y', .008) for x in (-.31, -.19) for z in (.08, .32)]; [cx(*sorted((x, x + s * .008)), .012, 'steel', y=.06, z=.2, seg=6) for x, s in ((-.323, -1), (-.177, 1))]
    with part('Horn', 'For open decks and the engine room.', (-.25, -.45, 0), 2):
        lathe([(-.2, .16), (-.19, .16), (-.08, .07), (.02, .03), (.02, .022), (-.08, .062), (-.2, .15)], 'lgrey', (-.25, 0, .2), 'y', 44)
        torus((-.25, -.197, .2), 'y', .157, .004, 'lgrey', 52, 8)
    with part('Inner horn', 'Folds the way of the sound, so that the horn can be short.', (-.25, -.7, 0), 1): lathe([(-.17, .035), (-.15, .06), (-.05, .045), (-.05, .038), (-.145, .05), (-.16, .0)], 'white', (-.25, 0, .2), 'y', 36)
    with part('Magnet', 'Gives the coil something to push against.', (-.25, .25, 0), 5):
        cy(.05, .1, .055, 'steel', -.25, .2, seg=36)
        [torus((-.25, y, .2), 'y', .0555, .002, 'dsteel', 36, 6) for y in (.052, .098)]; cy(.028, .05, .019, 'steel', -.25, .2, seg=28)
    with part('Voice coil', 'Carries the voice as a current.', (-.25, .1, 0), 4):
        cy(.03, .048, .025, 'copper', -.25, .2, ri=.021, seg=32)
        [torus((-.25, .032 + .0028 * k, .2), 'y', .0247, .0013, 'copper', 32, 5) for k in range(6)]
    with part('Diaphragm', 'Swings with the coil and makes the sound.', (-.25, -.08, 0), 3): lathe([(.02, .03), (.024, .024), (.012, 0), (.01, 0), (.021, .024)], 'stainless', (-.25, 0, .2), 'y', 36)
    with part('Rear cover', 'Watertight.', (-.25, .3, .0), 6):
        lathe([(.1, .065), (.14, .06), (.15, 0), (.145, 0), (.135, .055), (.1, .06)], 'lgrey', (-.25, 0, .2), 'y', 36)
        [bolt((-.25 + .05 * math.cos(q), .136, .2 + .05 * math.sin(q)), 'y', .004) for q in (.8, 2.4, 3.9, 5.5)]; torus((-.25, .1, .2), 'y', .063, .002, 'rubber', 36, 6)
    with part('Cabin box', 'The small type for cabins and corridors.', (.25, .22, 0), 6): frame_box(.13, .39, -.0, .09, .07, .33, 'white', .009)
    with part('Paper cone', 'Soft sound for a small room.', (.25, -.15, 0), 4):
        lathe([(0, .09), (.03, .03), (.033, .03), (.003, .094)], 'dark', (.26, 0, .2), 'y', 40); ball((.26, .02, .2), .02, 'black', 20)
        [torus((.26, .001, .2), 'y', .091, .0045, 'black', 44, 6)]; [lathe([(.0, r), (.001, r + .0015), (.002, r)], 'black', (.26, d_, .2), 'y', 40, ch=0) for r, d_ in ((.07, .0095), (.05, .0195))]
    with part('Cone magnet', 'Behind the cone.', (.25, .05, 0), 5):
        cy(.035, .07, .04, 'steel', .26, .2, seg=32)
        prism([(.26 + (.07 if k % 2 else .045) * math.cos(PI * k / 4), .2 + (.07 if k % 2 else .045) * math.sin(PI * k / 4)) for k in range(8)], .031, .035, 'galv', 'y', ch=0)
    with part('Transformer', 'Lets many speakers share one pair of wires.', (.45, .08, -.05), 5):
        bx(.32, .375, .03, .07, .085, .13, 'lam', .002); bx(.33, .365, .025, .075, .095, .12, 'copper', .003)
        [bolt((.33 + .012 * k, .03, .127), '-y', .002, 'brass') for k in range(4)]
    with part('Front grille', 'Lets the sound out and keeps hands out.', (.25, -.4, 0), 2):
        bx(.13, .39, -.012, 0, .07, .33, 'white', .004); [bx(.17, .35, -.014, -.012, .125 + .018 * k, .132 + .018 * k, 'dark', 0) for k in range(9)]
        [bolt((x, -.012, z), '-y', .003) for x in (.14, .38) for z in (.08, .32)]
    with part('Volume knob', 'Turning it down does not turn down an alarm.', (.3, -.55, -.08), 1): cy(-.03, -.012, .012, 'black', .345, .095)
    with part('Cables', 'Two rows of wires. If one is cut, every second speaker still works.', (0, .1, -.35), 6): [cable([(x, .05, .08), (x, .07, -.02), (x, .08, -.14)], .008, c) for x, c in ((-.25, 'cblack'), (.2, 'cblue'))]

@model('announcement_rack', 'Announcement and alarm rack', GROUP)
def announcement_rack():
    with part('Base', 'Bolted to the deck.', (0, 0, -.25), 8): bx(-.3, .3, -.3, .3, 0, .1, 'dark', .005)
    with part('Frame', 'Four posts carry the drawers.', (0, .0, .0), 7):
        [bx(x - .02, x + .02, y - .02, y + .02, .1, 1.7, 'galv', .003) for x in (-.27, .27) for y in (-.26, .26)]
        [bx(-.25, .25, y - .015, y + .015, z, z + .03, 'galv', .002) for y in (-.26, .26) for z in (.1, 1.67)]; [bx(x - .008, x + .008, -.2805, -.2795, .15 + .045 * k, .159 + .045 * k, 'black', 0) for x in (-.27, .27) for k in range(34)]
    with part('Side covers', 'Taken off for service.', order=4, inst=[(-.295, 0, 0), (.295, 0, 0)], exi=lambda i: ((-.45, .45)[i], 0, 0)):
        bx(-.005, .005, -.28, .28, .1, 1.7, 'lgrey', .003)
        [bolt((0, y, z), 'x', .006) for y in (-.25, .25) for z in (.16, .9, 1.64)]
    with part('Top', 'With openings for the warm air.', (0, 0, .4), 5): bx(-.3, .3, -.3, .3, 1.7, 1.73, 'lgrey', .004); [bx(-.2, .2, -.2 + .06 * k, -.18 + .06 * k, 1.73, 1.734, 'black', 0) for k in range(7)]
    with part('Amplifiers', 'Two for the same speakers. The second takes over if the first fails.', order=2, inst=[(0, 0, 0), (0, 0, .26)], ex=(0, -.55, 0)):
        bx(-.245, .245, -.28, .15, .42, .65, 'dark', .005); [bx(-.21 + .03 * k, -.2 + .03 * k, -.284, -.28, .45, .56, 'black', 0) for k in range(9)]; lamp((.18, -.28, .6), '-y', .01, 'lens_g'); [bx(x - .008, x + .008, -.31, -.28, .5, .58, 'stainless', .002) for x in (-.235, .235)]
        [bolt((x, -.28, z), '-y', .006) for x in (-.232, .232) for z in (.435, .635)]; prism(rrect(.12, .06, .005, -.12, .605), -.2835, -.28, 'black', 'y', ch=0); [bx(-.17 + .012 * k, -.163 + .012 * k, -.2845, -.2834, .585, .592 + .003 * k, ('lens_g', 'lens_a')[k > 6], 0) for k in range(9)]; cy(-.295, -.28, .018, 'plastic', .05, .6, seg=28); bx(.049, .051, -.296, -.2945, .603, .617, 'white', 0)
    with part('Announcement unit', 'Decides who is heard. An alarm always comes before music.', (0, -.65, .1), 2):
        bx(-.245, .245, -.28, .1, .96, 1.12, 'lgrey', .005); decal((-.1, -.281, 1.04), '-y', .2, .1, 'hmi'); [button((.05 + .04 * k, -.28, 1.04), '-y', .01, 'white') for k in range(5)]
        prism(rrect(.215, .115, .005, -.1, 1.04), -.2835, -.28, 'black', 'y', [rrect(.2, .1, .003, -.1, 1.04)], ch=0); [bolt((x, -.28, z), '-y', .006) for x in (-.232, .232) for z in (.975, 1.105)]; [lamp((.05 + .04 * k, -.28, 1.075), '-y', .004, 'lens_g' if k else 'lens_a') for k in range(5)]
    with part('Alarm tone maker', 'Two of them. They make the seven short signals and the long one.', order=2, inst=[(-.12, 0, 0), (.12, 0, 0)], ex=(0, -.6, .2)):
        bx(-.11, .11, -.28, .05, 1.15, 1.3, 'red', .005); lamp((-.07, -.28, 1.225), '-y', .009, 'lens_g'); lamp((-.03, -.28, 1.225), '-y', .009, 'lens_r')
        [bolt((x, -.28, z), '-y', .005) for x in (-.1, .1) for z in (1.16, 1.29)]; decal((.045, -.2805, 1.25), '-y', .09, .035, 'text:ALARM TONE'); [bx(.01 + .012 * k, .016 + .012 * k, -.281, -.28, 1.18, 1.215, 'black', 0) for k in range(7)]
    with part('Microphone', 'For the officer on watch.', (.1, -.85, .35), 1):
        pipe([(.0, -.3, 1.45), (.0, -.36, 1.5), (0, -.42, 1.62)], .006, 'black', .04, 8); cyl((0, -.42, 1.62), (0, -.435, 1.66), .014, 'dark', seg=20)
        cyl((0, -.302, 1.45), (0, -.308, 1.454), .016, 'black', seg=20); cyl((0, -.428, 1.64), (0, -.434, 1.656), .017, 'black', seg=22)
    with part('Microphone plate', 'Chooses the decks that will hear the message.', (0, -.6, .3), 2):
        bx(-.245, .245, -.3, -.27, 1.34, 1.52, 'plastic', .004); [bx(-.2 + .05 * k, -.165 + .05 * k, -.306, -.3, 1.4, 1.43, 'white', .001) for k in range(8) if k != 4]
        [bolt((x, -.3, z), '-y', .006) for x in (-.232, .232) for z in (1.355, 1.505)]; [decal((-.1825 + .05 * k, -.3065, 1.415), '-y', .028, .018, 'text:' + t) for k, t in enumerate('ABCD FGH') if k != 4]; button((.2, -.3, 1.48), '-y', .012, 'red'); decal((-.12, -.3005, 1.48), '-y', .16, .025, 'dark:DECKS')
    with part('Loudspeaker lines', 'Line A and line B leave by different ways.', order=5, inst=[(-.13, 0, 0), (.13, 0, 0)], ex=(0, .5, 0)):
        bx(-.1, .1, .18, .24, 1.1, 1.4, 'lgrey', .003); [bx(-.085 + .035 * k, -.06 + .035 * k, .24, .26, 1.14, 1.36, 'gplastic', .002) for k in range(5)]
        [bolt((-.0725 + .035 * k, .26, 1.16 + .03 * j), 'y', .004, 'brass') for k in range(5) for j in range(7)]
    with part('Battery', 'Fills the gap until the emergency generator runs.', (0, -.5, -.1), 3):
        [bx(x - .1, x + .1, -.22, .1, .12, .34, 'dark', .008) for x in (-.12, .12)]; [cz(.34, .355, .012, c, x, -.15) for x, c in ((-.17, 'red'), (-.07, 'black'), (.07, 'red'), (.17, 'black'))]
        [decal((x, -.2205, .24), '-y', .14, .07, 'dark:24 V') for x in (-.12, .12)]; bx(-.07, .07, -.158, -.142, .354, .358, 'copper', .001)
    with part('Cables', 'Up to the decks.', (0, .4, .42), 6): [cable([(x, .22, 1.35), (x, .23, 1.55), (x, .2, 1.75), (x, .2, 1.95)], .014, c) for x, c in ((-.13, 'cblack'), (.13, 'cblue'))]

@model('general_alarm_panel', 'General alarm panel', GROUP)
def general_alarm_panel():
    with part('Wall plate', 'Screwed to the wall of the bridge.', (0, .3, 0), 8): bx(-.16, .16, .08, .086, 0, .3, 'galv', .002); [bolt((x, .08, z), '-y', .007) for x in (-.14, .14) for z in (.02, .28)]
    with part('Case', 'Red, so that nobody has to look for it.', (0, .12, 0), 7): frame_box(-.15, .15, -.02, .08, .01, .29, 'red', .008)
    with part('Front plate', 'With as few words as possible.', (0, -.18, 0), 4):
        bx(-.15, .15, -.03, -.02, .01, .29, 'red', .004)
        [bolt((x, -.03, z), '-y', .005) for x in (-.138, .138) for z in (.022, .278)]; decal((-.06, -.0305, .245), '-y', .12, .02, 'text:GENERAL ALARM'); prism(rrect(.29, .27, .01, 0, .15), -.0212, -.0188, 'rubber', 'y', ch=0)
    with part('Alarm button', 'One push, and every deck hears it.', (0, -.55, 0), 1):
        cy(-.038, -.03, .046, 'yellow', -.06, .15, seg=36); cy(-.056, -.038, .032, 'red', -.06, .15, seg=36)
        lathe([(0, 0), (0, .027), (.002, .022), (.003, 0)], 'red', (-.06, -.0555, .15), '-y', 36, ch=0); torus((-.06, -.0385, .15), 'y', .0415, .0022, 'yellow', 40, 6)
    with part('Clear cover', 'Lifted first, so that it is never pushed by accident.', (0, -.78, .05), 0): lathe([(-.075, .05), (-.075, 0), (-.079, 0), (-.079, .054), (-.03, .054), (-.03, .05)], 'glass', (-.06, 0, .15), 'y', 36); bx(-.075, -.045, -.045, -.03, .2, .215, 'plastic', .002)
    with part('Contacts', 'Two pairs, one for each tone maker.', (-.08, -.02, .25), 5):
        [bx(-.09 + .032 * k, -.065 + .032 * k, .0, .04, .13, .17, ('gplastic', 'cgreen')[k], .002) for k in range(2)]
        [bolt((-.0775 + .032 * k, .02, z), 'z' if z > .15 else '-z', .004, 'brass') for k in range(2) for z in (.13, .17)]; cy(-.02, .0, .008, 'white', -.0615, .15, seg=14)
    with part('Key switch', 'Chooses the crew only, or the whole ship.', (.1, -.5, -.08), 1):
        cy(-.04, -.03, .018, 'stainless', .07, .08); bx(.067, .073, -.07, -.04, .065, .095, 'brass', .001)
        torus((.07, -.04, .08), 'y', .0155, .002, 'steel', 28, 6); torus((.07, -.076, .08), 'y', .009, .002, 'brass', 20, 6); [decal((.07 + s * .032, -.0305, .08), '-y', .024, .012, 'text:' + t) for s, t in ((-1, 'CREW'), (1, 'ALL'))]
    with part('Green lamp', 'The panel has power.', (.05, -.5, .12), 1): lamp((.04, -.03, .22), '-y', .011, 'lens_g')
    with part('Red lamp', 'The alarm sounds.', (.12, -.5, .1), 1): lamp((.1, -.03, .22), '-y', .011, 'lens_r')
    with part('Signal card', 'Seven short blasts and one long.', (.1, -.4, 0), 2): decal((.07, -.0305, .155), '-y', .13, .06, 'plate')
    with part('Supervising board', 'Finds a broken wire before the alarm is needed.', (.1, -.05, .28), 5): board(.0, .13, .05, .2, .04)
    with part('Terminals', 'Main supply and emergency supply.', (0, -.05, -.25), 5):
        [bx(-.12 + .028 * k, -.097 + .028 * k, .03, .07, .03, .07, ('gplastic', 'cred')[k > 5], .002) for k in range(9)]
        [bolt((-.1085 + .028 * k, .03, z), '-y', .004, 'brass') for k in range(9) for z in (.038, .062)]; bx(-.13, .13, .07, .075, .035, .065, 'galv', 0)
    with part('Glands', 'Let the cables in.', (0, .05, -.28), 4):
        [cz(-.02, .01, .014, 'brass', x, .03) for x in (-.08, 0, .08)]
        [cz(-.012, -.001, .017, 'brass', x, .03, seg=6) for x in (-.08, 0, .08)]
    with part('Cables', 'To the alarm rack, by two ways.', (0, .1, -.42), 5): [cable([(x, .03, -.015), (x, .035, -.08), (x, .04, -.18)], .008, c) for x, c in ((-.08, 'cblack'), (0, 'cblue'), (.08, 'cblack'))]

@model('alarm_bell', 'Alarm bell', GROUP)
def alarm_bell():
    with part('Wall plate', 'Welded in every corridor.', (0, .2, 0), 8): bx(-.1, .1, .08, .088, 0, .3, 'galv', .002); [bolt((x, .08, z), '-y', .007) for x in (-.08, .08) for z in (.02, .28)]
    with part('Case', 'Splash-proof.', (0, .0, 0), 7):
        cy(.0, .08, .075, 'red', 0, .17, ri=.068, seg=44); cy(.074, .08, .07, 'red', 0, .17, seg=44)
        torus((0, .003, .17), 'y', .0715, .003, 'rubber', 44, 6)
    with part('Electric magnet', 'Pulls the hammer back again and again.', (.22, .0, .05), 4):
        [cx(-.03, .02, .013, 'copper', y=.04, z=.17 + d, seg=24) for d in (-.02, .02)]; bx(-.036, -.03, .025, .055, .14, .2, 'steel', .001)
        [torus((-.027 + .0045 * k, .04, .17 + d), 'x', .013, .0016, 'copper', 24, 5) for d in (-.02, .02) for k in range(11)]; [cx(*q, .0155, 'black', y=.04, z=.17 + d, seg=24) for d in (-.02, .02) for q in ((-.0315, -.029), (.0185, .021))]
    with part('Armature', 'Moves towards the magnet, and springs back.', (.25, -.08, -.08), 3):
        bx(.024, .03, .03, .05, .1, .21, 'steel', .001)
        bx(.0225, .024, .032, .048, .145, .195, 'dsteel', 0); [bolt((.03, .04, z), 'x', .0025) for z in (.2,)]
    with part('Hammer', 'Strikes the gong from inside.', (.2, -.15, -.18), 2): cyl((.027, .04, .11), (.04, -.03, .085), .003, 'stainless', seg=10); ball((.042, -.035, .083), .009, 'stainless', 18)
    with part('Contact', 'Opens at each stroke, so that the hammer swings by itself.', (-.2, -.05, .1), 4):
        bx(-.05, -.04, .02, .05, .19, .21, 'brass', .001); bx(-.04, .024, .035, .039, .205, .208, 'copper', 0)
        [ball((-.022, .037, .2045), .0025, 'silver', 10)]; bolt((-.045, .02, .2), '-y', .004, 'brass')
    with part('Spring', 'Brings the armature back.', (.1, -.05, .25), 4): pipe(helix((.012, .045, .215), 'z', .007, .004, 5, 10), .0012, 'steel', 0, 6)
    with part('Cover plate', 'Keeps hands away from the contacts.', (0, -.2, 0), 5):
        cy(-.005, .0, .073, 'plastic', 0, .17, ri=.05, seg=44)
        [bolt((.062 * math.cos(q), -.005, .17 + .062 * math.sin(q)), '-y', .003) for q in (.8, 2.4, 3.9, 5.5)]
    with part('Gong', 'Steel. Its size sets the tone.', (0, -.48, 0), 1):
        lathe([(-.03, .11), (-.055, .1), (-.07, .06), (-.073, 0), (-.069, 0), (-.066, .058), (-.052, .096), (-.03, .106)], 'red', (0, 0, .17), 'y', 52)
        torus((0, -.0305, .17), 'y', .108, .0022, 'red', 56, 6); torus((0, -.07, .17), 'y', .03, .0015, 'red', 40, 5)
    with part('Gong screw', 'Holds the gong in its middle, so that it can ring.', (0, -.7, 0), 0): cy(-.085, .06, .006, 'stainless', 0, .17); cy(-.092, -.083, .014, 'stainless', 0, .17, seg=6)
    with part('Terminals', 'Fed from the main and the emergency supply.', (0, .02, -.2), 5):
        [bx(-.035 + .025 * k, -.015 + .025 * k, .03, .06, .105, .125, 'gplastic', .001) for k in range(3)]
        [bolt((-.025 + .025 * k, .03, .115), '-y', .004, 'brass') for k in range(3)]
    with part('Name plate', 'Red bells belong to the alarm, other bells do not.', (0, -.1, -.22), 3): decal((0, .079, .045), '-y', .1, .035, 'plate')
    with part('Cable', 'Fire-proof, so that it works in a fire.', (0, .1, -.4), 5):
        cz(.075, .1, .014, 'brass', 0, .04); cable([(0, .04, .08), (0, .045, -.0), (0, .05, -.14)], .008, 'red')
        cz(.082, .094, .017, 'brass', 0, .04, seg=6)

@model('light_column', 'Light column', GROUP)
def light_column():
    with part('Bracket', 'High on the wall, where everyone sees it.', (0, .35, 0), 8):
        bx(-.1, .1, .12, .128, .0, .3, 'galv', .002); bx(-.09, .09, -.08, .12, .02, .03, 'galv', .002); [bolt((x, .12, z), '-y', .008) for x in (-.08, .08) for z in (.08, .27)]
        [prism([(.12, .03), (.05, .03), (.12, .1)], x - .003, x + .003, 'galv', 'x', ch=0) for x in (-.085, .085)]
    with part('Foot', 'Holds the electronics.', (0, 0, -.12), 6):
        cz(.03, .12, .075, 'plastic', seg=44)
        torus((0, 0, .118), 'z', .072, .003, 'rubber', 44, 6); nameplate((0, -.0745, .075), '-y', .05, .03)
    with part('Control board', 'Makes the lamps flash, each in its own way.', (.28, 0, -.05), 5): cz(.06, .064, .06, 'pcb', seg=36); [bx(-.03 + .025 * k, -.015 + .025 * k, -.02, .0, .064, .075, 'plastic', .001) for k in range(3)]
    for k, (name, info, col) in enumerate((('Red light', 'Fire, or the general alarm. Leave the space.', 'lens_r'), ('Yellow light', 'An engine alarm. Go to the control room.', 'lens_a'), ('Green light', 'Everything is well.', 'lens_g'), ('Blue light', 'Somebody calls on the telephone.', 'blue'))[::-1]):
        with part(name, info, (0, 0, .14 * (k + 1)), 4 - k): lathe([(0, .058), (0, .068), (.004, .068), (.006, .066)] + [q for j in range(9) for q in ((.008 + .0075 * j, .0665), (.0115 + .0075 * j, .0645))] + [(.076, .066), (.08, .066), (.08, .058)], col, (0, 0, .125 + .085 * k), 'z', 48, ch=0)
        with part(name.replace('light', 'lamp'), 'Behind it: small lamps that last for years.', (-.3, 0, .14 * (k + 1)), 5): cz(.13 + .085 * k, .2 + .085 * k, .014, 'white', seg=20); [bx(.016 * math.cos(a) - .004, .016 * math.cos(a) + .004, .016 * math.sin(a) - .004, .016 * math.sin(a) + .004, .145 + .085 * k, .185 + .085 * k, 'lgrey', 0) for a in (0, 1.57, 3.14, 4.71)]
    with part('Siren', 'Must be heard above the main engine, so it is very loud.', (0, 0, .78), 1):
        cz(.465, .53, .066, 'black', seg=44); [cz(.475 + .015 * k, .481 + .015 * k, .069, 'dark', seg=44) for k in range(4)]; cz(.53, .54, .05, 'black', seg=44)
        [lathe([(0, .0655), (0, .067), (.012, .067), (.012, .0655)], 'gplastic', (0, 0, .475 + .02 * k), 'z', 12, a0=q, a1=q + 24, ch=0) for k in range(2) for q in range(0, 360, 40)]
    with part('Cable', 'From the alarm rack.', (0, .1, -.3), 6):
        cable([(.05, .03, .03), (.05, .04, -.05), (.05, .06, -.2)], .008, 'red')
        cz(.012, .032, .013, 'black', .05, .03, seg=16)
