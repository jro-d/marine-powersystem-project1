"""Radio to the outside world, and telephones, loudspeakers and alarms inside the ship. Front is -y, metres."""
import math
from common import *
from bridge import cable, frame_box, board

GROUP = 'Radio and communication'
DOME = (0, 180) # the half that is left when the dome is cut open
def handset(col='black', h=.2):
    """A telephone handset that hangs upright, ear at the top."""
    prism([(-.012, 0), (.012, .015), (.014, h - .015), (-.012, h), (-.03, h - .02), (-.012, h - .05), (-.012, .05), (-.03, .02)], -.021, .021, col, 'x', ch=.004)
    for z in (.022, h - .022): cy(-.045, -.012, .027, col, 0, z, seg=28)
def coil(p, n=12, r=.012, mat='black'): pipe(helix(p, '-z', r, .011, n, 10), .003, mat, 0, 6)
def grille(x, z, r, y, mat='black'):
    cy(y, y + .004, r, mat, x, z, seg=32); [bx(x - r * .75, x + r * .75, y - .002, y, z + r * k * .3 - .002, z + r * k * .3 + .002, 'gplastic', 0) for k in (-2, -1, 0, 1, 2)]
def keypad(x, z, y, rows=4, cols=3, d=.021, mat='gplastic'):
    [bx(x + d * i, x + d * i + d * .75, y - .005, y, z - d * j, z - d * j + d * .75, mat, .001) for i in range(cols) for j in range(rows)]

def radio_set(w, h, d, screen, boards, extra):
    """Case, electronics and front that all the radio sets share; `extra` adds what makes each different."""
    with part('Bracket', 'Holds the set to the desk, and lets it tilt.', (0, .1, -.22), 7): [bx(s * (w / 2 + .012) - .003, s * (w / 2 + .012) + .003, .02, .1, -.02, h * .6, 'galv', .001) for s in (-1, 1)]; bx(-w / 2 - .015, w / 2 + .015, .02, .1, -.026, -.02, 'galv', .001)
    with part('Clamping knobs', 'Turned by hand.', order=5, inst=[(-w / 2 - .022, 0, 0), (w / 2 + .022, 0, 0)], exi=lambda i: ((-.2, .2)[i], 0, 0)):
        cx(-.009, .009, .02, 'black', y=.06, z=h / 2, seg=20)
    with part('Case', 'Metal, so that other radio waves stay out.', (0, .28, 0), 6): frame_box(-w / 2, w / 2, 0, d, 0, h, 'dark', .006)
    with part('Cooling fins', 'Carry the heat of the transmitter away.', (0, .5, 0), 7): [bx(-w / 2 + .012 + (w - .03) * k / 13, -w / 2 + .017 + (w - .03) * k / 13, d, d + .03, .01, h - .01, 'alu', 0) for k in range(14)]
    boards()
    with part('Front plate', 'Splash-proof.', (0, -.22, 0), 3): bx(-w / 2 - .005, w / 2 + .005, -.02, 0, -.004, h + .004, 'plastic', .005)
    with part('Display', 'Dimmed at night, so that the officer can still see the sea.', (0, -.38, .06), 2): decal(screen[:3], '-y', *screen[3:])
    extra()

@model('radio_console', 'Radio station', GROUP)
def radio_console():
    with part('Plinth', 'Bolted to the deck.', (0, 0, -.25), 8): bx(-.9, .9, -.32, .38, 0, .09, 'dark', .006)
    with part('Side panels', 'Carry desk and rack.', order=6, inst=[(-.9, 0, 0), (.9, 0, 0)], exi=lambda i: ((-.5, .5)[i], 0, 0)): prism([(-.35, .09), (.4, .09), (.4, 1.32), (.2, 1.32), (.02, .82), (-.45, .78), (-.45, .72), (-.35, .68)], -.012, .012, 'grey', 'x', ch=.004)
    with part('Front doors', 'Batteries and wiring sit behind them.', order=3, inst=[(-.45, 0, 0), (.45, 0, 0)], ex=(0, -.75, 0)): door(-.43, .43, .1, .68, -.33, 'lgrey', vent=(.12, .24))
    with part('Desk', 'Room for the radio log. Every distress call is written down here.', (0, -.3, .3), 4): prism([(-.45, .75), (.05, .79), (.05, .815), (-.455, .775)], -.89, .89, 'dark', 'x', ch=.003)
    with part('Rack plate', 'The radio sets stand in front of it.', (0, .25, .25), 5): prism([(.05, .815), (.2, 1.32), (.215, 1.32), (.065, .815)], -.88, .88, 'grey', 'x', ch=.003)
    with part('Top', 'With the lamp above it.', (0, .2, .55), 4): bx(-.92, .92, .17, .42, 1.32, 1.345, 'dark', .004)
    with part('Back covers', 'Open towards the wall.', order=4, inst=[(-.45, 0, 0), (.45, 0, 0)], ex=(0, .75, 0)): bx(-.43, .43, .4, .412, .12, 1.28, 'lgrey', .004)
    with part('Red lamp', 'Red light keeps the eyes ready for the dark sea.', (.5, -.35, .75), 1): cz(1.345, 1.36, .05, 'black', .6, .28); pipe([(.6, .28, 1.36), (.6, .2, 1.62), (.6, -.08, 1.6)], .009, 'black', .08, 10); cz(1.55, 1.6, .05, 'black', .6, -.08, r2=.025); ball((.6, -.08, 1.555), .025, 'lens_r', 20)
    with part('Radio clock', 'Shows universal time, which all radio stations use.', (-.5, -.3, .8), 2): cy(.12, .16, .1, 'plastic', -.62, 1.46, seg=40); disc((-.62, .12, 1.46), '-y', .092, 'dial'); bx(-.64, -.6, .16, .2, 1.34, 1.46, 'black', .002)
    with part('Radio log', 'The written record of the radio.', (0, -.55, .65), 1): prism([(-.4, .786), (-.12, .809), (-.12, .824), (-.4, .801)], -.18, .2, 'blue', 'x', ch=.002); prism([(-.39, .802), (-.13, .8235), (-.13, .826), (-.39, .805)], -.17, .19, 'white', 'x', ch=0)
    with part('Distress card', 'Says step by step what to press and what to say.', (.5, -.6, .55), 1): prism([(-.38, .79), (-.16, .808), (-.16, .81), (-.38, .792)], .32, .56, 'yellow', 'x', ch=0)
    with part('Charger', 'Keeps the battery full.', (-.45, -.2, -.15), 5): bx(-.75, -.35, -.05, .22, .12, .42, 'alu', .005); [bx(-.73 + .035 * k, -.72 + .035 * k, -.053, -.05, .2, .38, 'black', 0) for k in range(10)]
    with part('Fuse board', 'Each radio has its own fuse.', (.45, -.2, -.1), 5): bx(.3, .8, .1, .16, .25, .6, 'lgrey', .004); [bx(.34 + .055 * k, .38 + .055 * k, .06, .1, .38, .48, 'plastic', .002) for k in range(8)]
    with part('Handrail', 'Something to hold in heavy seas.', (0, -.9, .1), 1): pipe([(-.82, -.45, .75), (-.82, -.52, .76), (.82, -.52, .76), (.82, -.45, .75)], .013, 'stainless', .04, 10)
    with part('Cables', 'Up to the aerials.', (0, .45, .35), 6): [cable([(x, .3, .3), (x, .32, .8), (x, .3, 1.2), (x, .3, 1.34), (x, .3, 1.5)], .012, c) for x, c in ((-.25, 'cblack'), (-.2, 'cblue'), (-.15, 'cblack'))]

def distress(x, z, y=-.02):
    with part('Distress button', 'Under a red cover. Held for a few seconds, it sends position, time and the name of the ship.', (.06, -.62, .05), 0): bx(x - .024, x + .024, y - .006, y, z - .024, z + .024, 'white', .002); cy(y - .016, y - .006, .015, 'red', x, z)
    with part('Red cover', 'Keeps a sleeve or an elbow away from the button.', (.12, -.78, .12), 0):
        with at(x=x, y=y - .008, z=z + .026, rx=-55): bx(-.026, .026, -.006, 0, -.05, 0, 'lens_r', .002)
def mouthpiece(x, z0, info):
    with part('Handset', info, (.14, -.45, 0), 1):
        with at(x=x, y=.03, z=z0): handset()
    with part('Handset cradle', 'Holds it when the ship rolls.', (.18, .1, 0), 4): bx(x - .03, x + .03, .05, .075, z0 + .02, z0 + .18, 'plastic', .004); [bx(x - .03, x + .03, .02, .05, z, z + .008, 'plastic', .002) for z in (z0 + .05, z0 + .14)]
    with part('Curled cord', 'Long enough to reach the window.', (.14, -.3, -.12), 2): coil((x, .02, z0 - .005), 9)

@model('vhf_radio', 'VHF radio', GROUP)
def vhf_radio():
    def boards():
        with part('Transmitter', '25 watts at most. Close to the quay, 1 watt is enough.', (-.05, .02, .3), 5): bx(-.12, -.02, .05, .13, .012, .06, 'alu', .002); board(-.12, -.02, .065, .12, .09)
        with part('Channel 70 receiver', 'Listens for digital distress calls all day and all night, whatever channel is in use.', (.1, .02, .3), 5): bx(.01, .12, .05, .1, .015, .11, 'galv', .003)
    def extra():
        with part('Channel knob', 'Channel 16 is for calling and distress, channel 13 for ships close by.', (.03, -.5, -.05), 1): cy(-.045, -.02, .02, 'black', .05, .035); bx(.048, .052, -.047, -.045, .04, .053, 'white', 0)
        with part('Volume knob', 'Turns the loudspeaker up and down.', (-.06, -.5, -.05), 1): cy(-.04, -.02, .013, 'black', -.1, .03)
        with part('Keys', 'Choose a channel or type the number of another ship.', (-.02, -.5, .0), 1): keypad(-.06, .035, -.02, 2, 4, .02)
        distress(.1, .085)
        mouthpiece(.2, -.02, 'Press the key to speak. Let go to listen.')
        with part('Aerial plug', 'The aerial stands as high as possible, because these waves go straight.', (0, .62, .05), 6): cy(.13, .17, .01, 'brass', .1, .1); cable([(.1, .17, .1), (.1, .24, .1), (.1, .26, .02), (.1, .26, -.03)], .006)
    radio_set(.27, .13, .13, (-.02, -.021, .088, .13, .06, 'reading:16/channel'), boards, extra)

@model('mfhf_radio', 'MF/HF radio', GROUP)
def mfhf_radio():
    def boards():
        with part('Power amplifier', 'Up to 500 watts, ten times more than a bright lamp uses.', (-.12, .02, .42), 5): bx(-.18, -.02, .06, .19, .015, .1, 'alu', .003); [bx(-.175 + .02 * k, -.17 + .02 * k, .05, .06, .02, .095, 'alu', 0) for k in range(8)]
        with part('Tuning circuit', 'Matches the long aerial to each wavelength.', (.12, .02, .42), 5): bx(.02, .18, .06, .18, .015, .02, 'epoxy', 0); [pipe(helix((x, .12, .025), 'z', .025, .012, 7, 14), .004, 'copper', 0, 6) for x in (.06, .13)]
        with part('Watch receiver', 'Checks the distress frequencies in turn.', (0, .02, .3), 4): board(-.17, .17, .125, .185, .1)
    def extra():
        with part('Tuning knob', 'Finds the frequency.', (.02, -.5, -.05), 1): cy(-.05, -.02, .032, 'black', .1, .06); cy(-.054, -.05, .008, 'gplastic', .115, .07)
        with part('Keys', 'For the frequency and for the number of a ship.', (-.08, -.5, -.06), 1): keypad(-.17, .075, -.02, 3, 5, .024)
        distress(.165, .16); mouthpiece(.27, 0, 'Used for calls over thousands of miles.')
        with part('Loudspeaker', 'For listening without the handset.', (.0, -.5, -.12), 2): grille(-.0, .05, .03, -.024)
        with part('Aerial cable', 'To the tuner at the foot of the long whip aerial.', (0, .68, .05), 6): cy(.2, .24, .013, 'brass', -.12, .15); cable([(-.12, .24, .15), (-.12, .32, .15), (-.12, .34, .05), (-.12, .34, -.03)], .009)
    radio_set(.41, .21, .2, (-.05, -.021, .15, .24, .085, 'reading:8291/kHz'), boards, extra)

@model('satellite_terminal', 'Satellite terminal', GROUP)
def satellite_terminal():
    def boards():
        with part('Satellite modem', 'Turns text and speech into a radio signal.', (-.08, .02, .3), 5): board(-.15, .02, .03, .15, .08)
        with part('Position receiver', 'So that every alert carries the place of the ship.', (.1, .02, .3), 5): bx(.05, .14, .05, .1, .03, .09, 'galv', .003)
    def extra():
        with part('Keyboard', 'Messages are typed. Text gets through when speech does not.', (0, -.62, -.15), 1):
            with at(y=-.2, z=-.03, rx=6): bx(-.19, .19, -.07, .07, 0, .016, 'plastic', .004); [bx(-.175 + .025 * i, -.155 + .025 * i, -.055 + .026 * j, -.035 + .026 * j, .016, .022, 'gplastic', .001) for i in range(14) for j in range(4)]
        distress(.135, .05); mouthpiece(.25, -.02, 'Calls any telephone on land.')
        with part('Printer', 'Safety messages come out on paper, so nothing is missed.', (-.5, 0, .05), 3): bx(-.42, -.24, .02, .16, -.02, .1, 'lgrey', .008); bx(-.4, -.26, .05, .052, .1, .16, 'white', 0)
        with part('Aerial cable', 'To the dome above the bridge.', (0, .62, .05), 6): cy(.15, .19, .012, 'brass', 0, .1); cable([(0, .19, .1), (0, .26, .1), (0, .28, .0), (0, .28, -.03)], .008)
    radio_set(.34, .19, .15, (-.03, -.021, .115, .23, .125, 'hmi'), boards, extra)

@model('navtex_receiver', 'NAVTEX receiver', GROUP)
def navtex_receiver():
    def boards():
        with part('Receiver board', 'Fixed to one frequency, so nobody has to tune it.', (-.06, .02, .3), 5): board(-.1, .0, .03, .2, .06)
        with part('Memory', 'Keeps the messages and leaves out those it already showed.', (.08, .02, .3), 5): bx(.02, .09, .04, .07, .05, .16, 'pcb', .001); [bx(.03, .08, .03, .04, .06 + .035 * k, .08 + .035 * k, 'plastic', 0) for k in range(3)]
    def extra():
        with part('Keys', 'Choose which stations and which kinds of message to show.', (0, -.5, -.08), 1): keypad(-.055, .035, -.02, 1, 5, .024)
        with part('Alarm lamp', 'Flashes for storm warnings and for rescue messages.', (.08, -.52, .08), 0): lamp((.08, -.02, .21), '-y', .008, 'lens_r')
        with part('Buzzer', 'Sounds with the lamp.', (-.08, -.5, .08), 1): grille(-.08, .21, .012, -.024)
        with part('Power cable', 'From the radio battery.', (-.1, .5, -.1), 5): cable([(-.05, .1, .05), (-.05, .18, .05), (-.05, .2, -.03)], .006, 'cblue')
        with part('Aerial cable', 'From a short aerial above the bridge.', (.1, .55, .05), 5): cy(.1, .13, .009, 'brass', .05, .18); cable([(.05, .13, .18), (.05, .19, .18), (.05, .21, .05), (.05, .21, -.03)], .006)
        with part('Aerial', 'Shown beside the set. It hears stations up to about 400 miles away.', (.35, 0, .15), 1): cz(-.02, .02, .04, 'white', .26, .05); cz(.02, .16, .013, 'white', .26, .05); lathe([(.16, .013), (.18, .05), (.24, .05), (.27, 0)], 'white', (.26, .05, 0), 'z', 32)
    radio_set(.21, .235, .1, (0, -.021, .13, .17, .13, 'hmi'), boards, extra)

@model('radio_aerials', 'Radio aerials and satellite dome', GROUP)
def radio_aerials():
    with part('Deck plate', 'Welded to the deck above the bridge.', (0, 0, -.3), 8): bx(-1.1, 1.1, -.35, .35, 0, .03, 'white', .004)
    with part('Long whip aerial', 'For MF and HF, eight metres long on the ship. Shown shorter here.', (-.45, 0, .5), 2): cz(.62, 2.9, .022, 'white', -.8, 0, r2=.007)
    with part('Insulator', 'The whip carries a high voltage while it sends.', (-.45, 0, .15), 4): lathe([(.4, .05), (.44, .09), (.46, .05), (.5, .09), (.52, .05), (.56, .09), (.58, .045), (.62, .035)], 'epoxy', (-.8, 0, 0), 'z', 32)
    with part('Whip socket', 'Carries the wind load.', (-.45, 0, -.1), 6): cz(.03, .06, .13, 'galv', -.8, 0); cz(.06, .4, .05, 'galv', -.8, 0); [bolt((-.8 + .1 * math.cos(a), .1 * math.sin(a), .06), 'z', .01) for a in (.8, 2.4, 4, 5.5)]
    with part('Aerial tuner', 'Matches the whip to each frequency.', (-.35, -.6, 0), 3): bx(-.66, -.36, -.16, .06, .1, .5, 'white', .012); [bolt((x, -.16, z), '-y', .008) for x in (-.63, -.39) for z in (.13, .47)]
    with part('Tuner wire', 'High voltage. Nobody may touch it.', (-.3, -.3, .5), 3): cable([(-.51, -.05, .5), (-.51, -.05, .62), (-.66, 0, .66), (-.8, 0, .64)], .008, 'copper')
    with part('VHF aerial', 'Short waves need only a short aerial.', (0, 0, .7), 2): cz(.9, 2.05, .014, 'white', -.08, 0, r2=.008)
    with part('VHF mast', 'Lifts the aerial, because VHF reaches only a little beyond the horizon.', (0, 0, .2), 5): cz(.03, .9, .024, 'stainless', -.08, 0); cz(.03, .05, .07, 'stainless', -.08, 0)
    with part('Dome column', 'Stiff, so that the dish does not shake.', (.35, 0, -.1), 6): cz(.03, .06, .2, 'white', .62, 0); cz(.06, .7, .08, 'white', .62, 0); cz(.7, .74, .3, 'white', .62, 0)
    with part('Dish', 'Always points at the satellite, 36,000 kilometres away.', (.35, -.35, .5), 3):
        with at(x=.62, z=1.12, rx=-38): lathe([(0, .02), (-.02, .12), (-.08, .24), (-.085, .245), (-.03, .12), (-.012, 0)], 'lgrey', (0, 0, 0), 'y', 40); cyl((0, 0, 0), (0, -.17, 0), .008, 'machined', seg=10); cy(-.2, -.16, .025, 'plastic')
    with part('Turning base', 'Motors turn the dish against every movement of the ship.', (.35, 0, .15), 5): cz(.74, .8, .16, 'alu', .62, 0); [bx(.62 + s * .1 - .01, .62 + s * .1 + .01, -.04, .04, .8, 1.14, 'alu', .003) for s in (-1, 1)]; cz(.8, .9, .05, 'plastic', .62, .1)
    with part('Movement sensors', 'Small gyros feel the ship roll.', (.75, .3, .2), 5): bx(.67, .76, -.12, -.03, .8, .87, 'pcb', .002)
    with part('Dome', 'Glass fibre. Radio waves pass through, salt water does not. Cut open here.', (.35, .55, .6), 1): lathe([(.74, .3), (.82, .333), (.9, .352), (1.0, .366), (1.1, .37), (1.2, .358), (1.3, .322), (1.38, .265), (1.44, .18), (1.47, .09), (1.48, 0), (1.47, 0), (1.46, .088), (1.43, .175), (1.37, .257), (1.293, .312), (1.196, .348), (1.1, .36), (1.0, .356), (.9, .342), (.82, .323), (.74, .29)], 'white', (.62, 0, 0), 'z', 64, a0=DOME[0], a1=DOME[1])
    with part('Cables', 'Down to the radio station on the bridge.', (0, .45, -.1), 5): [cable([(x, .05, z), (x, .2, z - .05), (x, .25, .12), (x, .3, .08), (0, .34, .06)], .009, c) for x, z, c in ((-.51, .2, 'cblack'), (-.06, .3, 'cblue'), (.6, .3, 'cblack'))]

@model('emergency_beacon', 'Emergency beacon (EPIRB)', GROUP)
def emergency_beacon():
    with part('Back plate', 'Screwed to a place where the beacon can float free.', (0, .35, 0), 8): bx(-.13, .13, .1, .108, 0, .5, 'galv', .003); [bolt((x, .1, z), '-y', .009) for x in (-.11, .11) for z in (.03, .47)]
    with part('Holder', 'The lower half of the box stays with the ship.', (0, .16, -.06), 7): bx(-.1, .1, -.08, .1, .02, .04, 'white', .006); bx(-.1, .1, .08, .1, .04, .46, 'white', .004)
    with part('Cover', 'Flies off when the holder lets go.', (0, -.6, 0), 1): bx(-.1, -.09, -.085, .078, .045, .46, 'gplastic', .003); bx(-.09, .1, -.085, -.078, .3, .46, 'gplastic', .003); bx(-.1, .1, -.085, .078, .455, .465, 'gplastic', .003)
    with part('Water pressure release', 'At a depth of about 4 metres, the pressure of the water frees the beacon.', (.32, .1, 0), 3): cx(.105, .15, .035, 'gplastic', y=0, z=.25, seg=30); cx(.15, .156, .03, 'red', y=0, z=.25)
    with part('Release bolt', 'A small knife cuts this plastic bolt.', (.4, .1, .12), 4): cx(.0, .1, .006, 'white', y=.05, z=.25)
    with part('Spring', 'Pushes the cover away.', (0, .05, .5), 4): pipe(helix((0, .05, .4), 'z', .018, .01, 5, 14), .0025, 'steel', 0, 6)
    with part('Float body', 'Lighter than water, and stands upright in it.', (0, -.25, 0), 5): lathe([(.05, .03), (.055, .05), (.2, .052), (.24, .068), (.29, .068), (.3, .05), (.3, 0), (.05, 0)], 'yellow', (0, 0, 0), 'z', 44)
    with part('Reflecting tape', 'Shines in the light of a searchlight.', (0, -.4, -.1), 4): cz(.12, .15, .0535, 'lgrey', 0, 0, ri=.052, seg=44)
    with part('Water contacts', 'Sea water between them switches the beacon on.', (0, -.35, -.3), 4): [cz(.035, .056, .006, 'brass', x, 0) for x in (-.025, .025)]
    with part('Battery', 'Lasts for at least 48 hours of sending.', (-.3, -.25, -.08), 3): [cz(.07, .15, .016, 'blue', x, y) for x, y in ((-.02, -.012), (.02, -.012), (0, .02))]
    with part('Transmitter board', 'Sends to satellites on 406 MHz, and a weak homing signal for the rescuers.', (.3, -.25, .0), 3): bx(-.03, .03, -.002, .002, .16, .27, 'pcb', 0); [bx(-.022 + .02 * i, -.008 + .02 * i, -.01, -.002, .18 + .03 * j, .2 + .03 * j, 'plastic', .001) for i in range(2) for j in range(3)]
    with part('Flashing light', 'Seen from the air at night.', (0, -.25, .28), 2): cz(.3, .315, .03, 'plastic'); ball((0, 0, .32), .022, 'glass', 24)
    with part('Aerial', 'Bends in the box, and springs up outside.', (.02, -.25, .42), 2): cz(.3, .43, .005, 'black', .038, 0, r2=.003)
    with part('Switch', 'Also starts it by hand, after breaking a seal.', (0, -.5, .1), 1): bx(-.015, .015, -.075, -.062, .25, .28, 'red', .003)
    with part('Line', 'Ties the beacon to the liferaft.', (-.2, -.4, -.15), 3): torus((0, 0, .1), 'z', .058, .004, 'orange', 40, 8); torus((0, 0, .108), 'z', .058, .004, 'orange', 40, 8)

@model('radar_transponder', 'Radar transponder (SART)', GROUP)
def radar_transponder():
    with part('Wall holder', 'Beside the way to the lifeboat.', (0, .35, 0), 7): bx(-.07, .07, .075, .083, .02, .32, 'white', .004); [bx(-.06, .06, .05, .075, z, z + .012, 'white', .002) for z in (.08, .24)]
    with part('Body', 'Floats, and is orange so that it can be found.', (0, .02, 0), 6): lathe([(.04, 0), (.04, .042), (.2, .042), (.22, .05), (.235, .05), (.235, 0)], 'orange', (0, 0, 0), 'z', 44)
    with part('Grip rings', 'For wet hands and gloves.', (0, 0, -.12), 5): [torus((0, 0, .07 + .022 * k), 'z', .042, .004, 'black', 40, 8) for k in range(4)]
    with part('Radar window', 'Radar waves pass through it.', (0, -.05, .45), 1): lathe([(.24, 0), (.24, .045), (.36, .034), (.375, 0), (.37, 0), (.355, .03), (.245, .041)], 'white', (0, 0, 0), 'z', 44)
    with part('Aerial', 'Sends in every direction along the water.', (0, -.05, .24), 3): cz(.245, .345, .013, 'copper'); [cz(.255 + .02 * k, .26 + .02 * k, .02, 'brass') for k in range(5)]
    with part('Receiver', 'Wakes up when the radar of a ship touches it.', (.22, -.1, .1), 4): bx(.004, .03, -.014, .014, .17, .225, 'galv', .002)
    with part('Transmitter', 'Answers with 12 quick pulses, which give 12 dots on the radar.', (-.22, -.1, .1), 4): bx(-.03, -.004, -.014, .014, .17, .225, 'pcb', .002)
    with part('Battery', 'Waits for 4 days, then answers for 8 hours.', (.0, -.32, -.02), 3): [cz(.05, .16, .014, 'blue', x, y) for x, y in ((-.017, -.01), (.017, -.01), (0, .019))]
    with part('Switch ring', 'Turned past a seal to switch on.', (0, 0, .13), 2): cz(.236, .243, .052, 'red', 0, 0, ri=.03, seg=44)
    with part('Test lamp', 'Shows that it works.', (.0, -.36, .14), 1): lamp((0, -.05, .228), '-y', .005, 'lens_g')
    with part('Bottom cap', 'Opened only to change the battery.', (0, 0, -.25), 3): cz(.022, .04, .044, 'black', seg=44)
    with part('Pole', 'Lifts it at least one metre above the water. The higher, the further it is seen.', (.28, 0, 0), 2): cz(.0, .42, .012, 'alu', .11, .03); cz(-.0, .02, .016, 'black', .11, .03)
    with part('Line', 'Tied to the lifeboat.', (-.18, 0, -.18), 3): cable([(-.03, 0, .025), (-.06, 0, 0), (-.1, 0, .03), (-.11, 0, .1)], .004, 'orange')

def hand_radio(col, name, uses):
    with part('Back shell', 'Closed with a seal, so that water stays out.', (0, .25, 0), 6): frame_box(-.032, .032, -.012, .02, 0, .13, col, .003)
    with part('Front shell', uses, (0, -.3, 0), 3): bx(-.032, .032, -.02, -.012, 0, .13, col, .004)
    with part('Radio board', name, (0, -.08, .1), 5): bx(-.027, .027, .0, .003, .012, .12, 'pcb', 0); [bx(-.02 + .022 * i, -.006 + .022 * i, -.006, 0, .03 + .028 * j, .048 + .028 * j, 'galv', .001) for i in range(2) for j in range(3)]
    with part('Aerial', 'Covered with rubber.', (0, 0, .2), 2): cz(.14, .27, .007, 'black', -.02, .004, r2=.005); cz(.13, .142, .009, 'brass', -.02, .004)
    with part('Volume knob', 'Also switches it on.', (.03, 0, .14), 2): cz(.13, .147, .009, 'black', .008, .004)
    with part('Channel knob', 'Can be turned with a glove.', (.08, 0, .12), 2): cz(.13, .15, .008, 'black', .025, .004)
    with part('Display', 'Shows the channel.', (0, -.5, .06), 1): decal((0, -.021, .1), '-y', .04, .022, 'reading:16/VHF' if col == 'yellow' else 'reading:3/UHF')
    with part('Loudspeaker', 'Loud enough for an engine room.', (0, -.45, -.0), 2): grille(0, .045, .02, -.024)
    with part('Keys', 'Large and few.', (0, -.55, .02), 0): [bx(-.02 + .016 * k, -.009 + .016 * k, -.025, -.02, .072, .08, 'gplastic', .001) for k in range(3)]
    with part('Speak key', 'Hold it to speak, let go to listen.', (-.18, 0, 0), 1): bx(-.038, -.032, -.01, .012, .055, .1, 'black', .002)

@model('survival_radio', 'Survival craft radio', GROUP)
def survival_radio():
    hand_radio('yellow', 'Works on channel 16 and at least one more.', 'Yellow or orange, so that it is found in a dark boat.')
    with part('Sealed battery', 'Kept unopened for the lifeboat. It lasts at least 8 hours.', (0, .5, 0), 4): bx(-.03, .03, .021, .04, .0, .1, 'orange', .004)
    with part('Seal', 'Unbroken: the battery is still full.', (.1, .55, .0), 3): bx(-.031, .031, .04, .0415, .04, .052, 'red', 0)
    with part('Wrist strap', 'Keeps the radio with the person.', (.14, .1, -.05), 1): cable([(.034, .004, .11), (.05, .004, .08), (.052, .004, .03), (.036, .004, .012)], .003, 'black')
    with part('Charging stand', 'On the bridge. It charges the everyday battery.', (0, 0, -.3), 5): bx(-.055, .055, -.04, .06, -.05, -.005, 'plastic', .006); lamp((.035, -.04, -.025), '-y', .004, 'lens_g')

@model('uhf_radio', 'UHF handheld radio', GROUP)
def uhf_radio():
    hand_radio('dark', 'These short waves find their way between steel walls.', 'Carried by the deck crew, the engineers and the fire parties.')
    with part('Battery', 'Makes no sparks that could light gas.', (0, .5, 0), 4): bx(-.03, .03, .021, .042, 0, .1, 'black', .004)
    with part('Belt clip', 'Leaves both hands free.', (0, .68, .03), 3): bx(-.012, .012, .046, .05, .03, .1, 'galv', .001); bx(-.012, .012, .042, .05, .092, .1, 'galv', .001)
    with part('Speaker microphone', 'Clipped to the collar. It also works with a breathing mask.', (.3, -.05, .02), 1): bx(.07, .115, -.02, .005, .06, .125, 'black', .005); grille(.0925, .095, .015, -.024, 'dark')
    with part('Microphone cable', 'Curled, so that it does not catch.', (.16, 0, -.08), 2): coil((.0925, -.008, .058), 6, .008); 
    with part('Gas safety label', 'Shows that it may be used where gas is possible.', (0, .85, 0), 2): decal((0, .0425, .05), 'y', .04, .03, 'plate')
    with part('Charging stand', 'Six stand together in the ship office.', (0, 0, -.3), 5): bx(-.055, .055, -.04, .06, -.05, -.005, 'plastic', .006); lamp((.035, -.04, -.025), '-y', .004, 'lens_g')

@model('telephone_exchange', 'Telephone exchange', GROUP)
def telephone_exchange():
    with part('Wall frame', 'Bolted to the wall of a dry room.', (0, .4, 0), 8): bx(-.34, .34, .17, .182, 0, .9, 'galv', .003); [bolt((x, .17, z), '-y', .012) for x in (-.3, .3) for z in (.05, .85)]
    with part('Cabinet', 'Steel, with a rubber seal.', (0, .2, 0), 7): frame_box(-.32, .32, -.03, .17, .03, .87, 'lgrey', .01)
    with part('Door', 'Locked. Shown open.', (.4, -.3, 0), 1):
        with at(x=.32, y=-.035, rz=105): bx(-.63, 0, -.012, 0, .035, .865, 'lgrey', .004); cy(-.03, -.012, .012, 'black', -.58, .45)
    with part('Card frame', 'Guides the cards to their plugs.', (0, .02, .55), 6): bx(-.28, .28, .0, .14, .52, .53, 'alu', .001); bx(-.28, .28, .0, .14, .8, .81, 'alu', .001); [bx(x - .004, x + .004, 0, .14, .53, .8, 'alu', 0) for x in (-.28, .28)]
    with part('Processor cards', 'Two. If one fails, the other carries on.', order=3, inst=[(-.25, 0, 0), (-.2, 0, 0)], ex=(-.1, -.55, .12)): bx(-.002, .002, .0, .13, .535, .795, 'pcb', 0); bx(-.018, .018, -.006, 0, .535, .795, 'blue', .001); lamp((0, -.006, .77), '-y', .005, 'lens_g')
    with part('Line cards', 'Each serves 16 telephones.', order=3, inst=[(-.14 + .05 * k, 0, 0) for k in range(6)], ex=(0, -.45, .1)): bx(-.002, .002, .0, .13, .535, .795, 'pcb', 0); bx(-.018, .018, -.006, 0, .535, .795, 'plastic', .001); [cy(-.008, -.006, .003, 'lens_g', 0, .75 - .025 * j, seg=8) for j in range(8)]
    with part('Loudspeaker card', 'Joins the telephones to the loudspeakers.', (.12, -.6, .1), 3): bx(.188, .192, .0, .13, .535, .795, 'pcb', 0); bx(.172, .208, -.006, 0, .535, .795, 'red', .001)
    with part('Satellite card', 'Joins the telephones to the satellite, for calls to land.', (.25, -.5, .1), 3): bx(.238, .242, .0, .13, .535, .795, 'pcb', 0); bx(.222, .258, -.006, 0, .535, .795, 'yellow', .001)
    with part('Power supply', 'Makes 48 volts for the telephones.', (-.3, -.4, -.02), 4): bx(-.28, -.02, .0, .14, .3, .46, 'alu', .004); [bx(-.27 + .024 * k, -.262 + .024 * k, -.003, 0, .32, .44, 'black', 0) for k in range(10)]
    with part('Batteries', 'Keep the exchange alive in a blackout.', order=4, inst=[(.06, 0, 0), (.19, 0, 0)], ex=(.1, -.4, -.05)): bx(-.055, .055, -.01, .14, .3, .42, 'dark', .005); [cz(.42, .432, .008, c, x, .02) for x, c in ((-.035, 'red'), (.035, 'black'))]
    with part('Terminals', 'One pair of wires for every telephone on board.', (0, -.35, -.15), 5): [bx(-.27 + .028 * k, -.247 + .028 * k, .08, .14, .12 + .08 * j, .17 + .08 * j, ('gplastic', 'cblue')[k % 4 == 0], .002) for k in range(20) for j in range(2)]
    with part('Cables', 'To every deck.', (0, .05, -.45), 6): [cable([(-.2 + .1 * k, .1, .12), (-.2 + .1 * k, .11, .04), (-.2 + .1 * k, .1, -.15)], .012, 'cblack' if k % 2 else 'cblue') for k in range(5)]
    with part('Cable glands', 'Keep dust and water out.', (0, 0, -.2), 5): [cz(-.0, .03, .02, 'plastic', -.2 + .1 * k, .1) for k in range(5)]

@model('ship_telephone', 'Ship telephone', GROUP)
def ship_telephone():
    with part('Wall plate', 'With rubber feet against the shaking of the engine.', (0, .28, 0), 8): bx(-.12, .12, .08, .086, 0, .3, 'galv', .002); [cy(.066, .08, .012, 'rubber', x, z) for x in (-.095, .095) for z in (.03, .27)]
    with part('Case', 'Cast metal, tight against water.', (0, .12, 0), 7): frame_box(-.11, .11, -.02, .066, .01, .29, 'yellow', .009)
    with part('Seal', 'Rubber, between case and cover.', (0, -.05, 0), 6): [bx(x - .003, x + .003, -.024, -.02, .015, .285, 'rubber', 0) for x in (-.105, .105)]; [bx(-.105, .105, -.024, -.02, z - .003, z + .003, 'rubber', 0) for z in (.017, .283)]
    with part('Front cover', 'Held by four screws.', (0, -.2, 0), 5): bx(-.11, .11, -.036, -.024, .01, .29, 'yellow', .005); [bolt((x, -.036, z), '-y', .006) for x in (-.098, .098) for z in (.022, .278)]
    with part('Telephone board', 'Joins the two wires to the handset.', (.0, -.02, .32), 5): board(-.08, .08, .05, .2, .04)
    with part('Bell', 'Two metal cups, struck by a small hammer.', (0, .0, -.3), 4): [lathe([(0, .026), (.016, .02), (.02, 0), (.016, 0), (.013, .017), (0, .023)], 'brass', (x, -.0, -.01), '-z', 28) for x in (-.04, .04)]; bx(-.006, .006, -.004, .004, -.03, -.005, 'steel', .001)
    with part('Keys', 'Steel. Two digits are enough to reach every place on board.', (.05, -.48, -.03), 2): bx(.01, .1, -.04, -.036, .06, .17, 'dark', .002); keypad(.018, .148, -.04, 4, 3, .026, 'stainless')
    with part('Number card', 'The numbers of the bridge, the control room and the captain.', (.05, -.42, .12), 2): decal((.055, -.0365, .225), '-y', .085, .06, 'plate')
    with part('Hook switch', 'Lifting the handset opens the line.', (-.12, -.3, .05), 3): bx(-.075, -.035, -.055, -.036, .22, .235, 'stainless', .002); bx(-.075, -.035, -.055, -.036, .1, .11, 'stainless', .002)
    with part('Handset', 'Its microphone leaves out the noise of the engine room.', (-.1, -.62, 0), 1):
        with at(x=-.055, y=-.066, z=.06): handset()
    with part('Armoured cord', 'Steel outside, so that it cannot be cut or torn.', (-.14, -.45, -.15), 2): cable([(-.055, -.066, .055), (-.055, -.07, -.02), (-.02, -.06, -.06), (.02, -.03, -.03), (.02, -.01, .01)], .005, 'stainless')
    with part('Flashing lamp', 'Shows a call where nobody can hear the bell.', (.12, -.1, .3), 1): cz(.29, .3, .026, 'plastic', .06, .01); lathe([(.3, .022), (.335, .02), (.35, 0), (.3, 0)], 'lens_a', (.06, .01, 0), 'z', 28)
    with part('Cable gland', 'The line to the telephone exchange.', (.1, .05, -.3), 4): cz(-.025, .01, .013, 'brass', .08, .03); cable([(.08, .03, -.02), (.08, .035, -.08), (.08, .04, -.16)], .007)

@model('sound_powered_phone', 'Sound-powered telephone', GROUP)
def sound_powered_phone():
    with part('Wall plate', 'Screwed to the wall.', (0, .3, 0), 8): bx(-.12, .12, .08, .086, 0, .32, 'galv', .002); [bolt((x, .08, z), '-y', .007) for x in (-.1, .1) for z in (.02, .3)]
    with part('Case', 'Cast metal. There is no battery inside.', (0, .12, 0), 7): frame_box(-.105, .105, -.02, .08, .01, .31, 'red', .009)
    with part('Front cover', 'Watertight.', (0, -.2, 0), 5): bx(-.105, .105, -.032, -.02, .01, .31, 'red', .005); [bolt((x, -.032, z), '-y', .006) for x in (-.093, .093) for z in (.022, .298)]
    with part('Hand crank', 'Turning it rings the bell at the other end.', (.38, -.05, 0), 1): cx(.105, .135, .012, 'steel', y=.03, z=.1); bx(.135, .143, .018, .042, .09, .17, 'steel', .003); cx(.143, .185, .011, 'black', y=.03, z=.16)
    with part('Hand generator', 'Makes the current for the bell.', (.12, -.05, -.02), 4): cx(.0, .08, .03, 'copper', y=.03, z=.1, seg=30); cx(-.01, 0, .036, 'steel', y=.03, z=.1, seg=30); cx(.08, .09, .036, 'steel', y=.03, z=.1, seg=30)
    with part('Bell', 'Rings with the current of the other crank.', (-.12, -.05, .28), 4): lathe([(0, .04), (.02, .032), (.028, 0), (.023, 0), (.016, .028), (0, .036)], 'brass', (-.04, .03, .315), 'z', 32)
    with part('Station switch', 'Chooses who to call: steering gear, engine control room or bridge.', (.05, -.5, .08), 1): cy(-.036, -.032, .04, 'white', .045, .24); cy(-.055, -.036, .016, 'black', .045, .24); bx(.042, .048, -.058, -.036, .235, .272, 'black', .002)
    with part('Name plate', 'Says which place has which number.', (.05, -.42, -.05), 2): decal((.045, -.0325, .16), '-y', .09, .05, 'plate')
    with part('Handset', 'The voice itself makes the current.', (-.1, -.6, 0), 2):
        with at(x=-.055, y=-.066, z=.06): handset('dark', .22)
    with part('Diaphragm', 'A thin plate that swings with the voice.', (-.25, -.95, -.05), 1): cy(-.13, -.128, .022, 'stainless', -.055, .082, seg=36)
    with part('Magnet and coil', 'The plate moves the coil in front of a magnet, and a small current flows.', (-.25, -.8, -.05), 1): cy(-.125, -.115, .014, 'steel', -.055, .082); cy(-.127, -.117, .018, 'copper', -.055, .082, ri=.0145)
    with part('Handset hooks', 'Hold it in heavy seas.', (-.12, -.3, .05), 4): [bx(-.078, -.032, -.055, -.032, z, z + .012, 'stainless', .002) for z in (.1, .23)]
    with part('Cord', 'To the two wires in the case.', (-.14, -.45, -.15), 3): cable([(-.055, -.066, .055), (-.055, -.07, -.02), (-.02, -.06, -.06), (.02, -.03, -.03), (.02, -.01, .01)], .005, 'black')
    with part('Terminals', 'Only two wires go to the next station.', (0, -.05, .1), 6): [bx(-.03 + .03 * k, -.008 + .03 * k, .04, .075, .2, .24, 'gplastic', .002) for k in range(3)]

@model('talkback_station', 'Talkback station', GROUP)
def talkback_station():
    with part('Deck bracket', 'Fixed to a post beside the winches.', (0, .4, 0), 8): bx(-.05, .05, .13, .14, .0, .46, 'galv', .002); cz(-.3, .5, .03, 'white', 0, .17)
    with part('Case', 'Stands up to waves that wash over the deck.', (0, .14, 0), 7): frame_box(-.13, .13, .0, .13, .0, .26, 'lgrey', .009)
    with part('Amplifier', 'Makes a voice loud enough for a windy deck.', (.08, -.02, -.3), 5): board(-.1, .1, .03, .12, .08); bx(-.09, .09, .085, .12, .02, .12, 'alu', .002)
    with part('Front cover', 'With a seal.', (0, -.2, 0), 4): bx(-.13, .13, -.014, 0, .0, .26, 'lgrey', .005); [bolt((x, -.014, z), '-y', .006) for x in (-.118, .118) for z in (.012, .248)]
    with part('Speak button', 'Large, for gloves. The bridge can also open the line, and both hands stay free.', (-.06, -.5, .0), 1): cy(-.022, -.014, .036, 'stainless', -.065, .07, seg=32); cy(-.036, -.022, .028, 'green', -.065, .07, seg=32)
    with part('Station buttons', 'Bow, stern, wings and engine control room.', order=1, inst=[(.02 + .035 * i, 0, .04 + .045 * j) for i in range(3) for j in range(2)], ex=(.08, -.45, 0)): bx(-.013, .013, -.024, -.014, -.015, .015, 'white', .002)
    with part('Call lamps', 'Show which station speaks.', order=1, inst=[(.02 + .035 * k, 0, 0) for k in range(3)], ex=(.08, -.55, .08)): lamp((0, -.014, .14), '-y', .006, 'lens_a')
    with part('Microphone', 'Works from one metre away.', (-.08, -.42, .1), 2): grille(-.065, .17, .024, -.018)
    with part('Volume knob', 'Turned down at night.', (.09, -.5, .12), 1): cy(-.034, -.014, .013, 'black', .06, .2)
    with part('Horn', 'Also works as the microphone while the bridge listens.', (0, -.35, .42), 2): lathe([(-.24, .13), (-.23, .13), (-.1, .05), (.0, .022), (0, .015), (-.1, .043), (-.24, .12)], 'lgrey', (0, .06, .42), 'y', 40)
    with part('Horn driver', 'A magnet and a coil move a thin plate.', (0, .12, .42), 5): cy(.06, .13, .045, 'dark', 0, .42, seg=32)
    with part('Horn bracket', 'Turns it towards the winches.', (0, .0, .25), 6): bx(-.03, .03, .08, .13, .27, .278, 'galv', .001); bx(-.03, .03, .08, .088, .278, .38, 'galv', .001)
    with part('Cables', 'To the main station on the bridge.', (0, .05, -.45), 5): [cable([(x, .06, .0), (x, .07, -.1), (x, .1, -.25)], .009, 'cblack') for x in (-.05, .05)]; [cz(-.025, .0, .014, 'brass', x, .06) for x in (-.05, .05)]

@model('loudspeaker', 'Loudspeakers', GROUP)
def loudspeaker():
    with part('Wall bracket', 'Turns the horn to where people work.', (-.25, .4, 0), 7): bx(-.33, -.17, .19, .2, .05, .35, 'galv', .002); [bx(x - .003, x + .003, .02, .19, .16, .24, 'galv', .001) for x in (-.32, -.18)]
    with part('Horn', 'For open decks and the engine room.', (-.25, -.45, 0), 2): lathe([(-.2, .16), (-.19, .16), (-.08, .07), (.02, .03), (.02, .022), (-.08, .062), (-.2, .15)], 'lgrey', (-.25, 0, .2), 'y', 44)
    with part('Inner horn', 'Folds the way of the sound, so that the horn can be short.', (-.25, -.7, 0), 1): lathe([(-.17, .035), (-.15, .06), (-.05, .045), (-.05, .038), (-.145, .05), (-.16, .0)], 'white', (-.25, 0, .2), 'y', 36)
    with part('Magnet', 'Gives the coil something to push against.', (-.25, .25, 0), 5): cy(.05, .1, .055, 'steel', -.25, .2, seg=36)
    with part('Voice coil', 'Carries the voice as a current.', (-.25, .1, 0), 4): cy(.03, .048, .025, 'copper', -.25, .2, ri=.021, seg=32)
    with part('Diaphragm', 'Swings with the coil and makes the sound.', (-.25, -.08, 0), 3): lathe([(.02, .03), (.024, .024), (.012, 0), (.01, 0), (.021, .024)], 'stainless', (-.25, 0, .2), 'y', 36)
    with part('Rear cover', 'Watertight.', (-.25, .5, .0), 6): lathe([(.1, .065), (.14, .06), (.15, 0), (.145, 0), (.135, .055), (.1, .06)], 'lgrey', (-.25, 0, .2), 'y', 36)
    with part('Cabin box', 'The small type for cabins and corridors.', (.25, .22, 0), 6): frame_box(.13, .39, -.0, .09, .07, .33, 'white', .009)
    with part('Paper cone', 'Soft sound for a small room.', (.25, -.15, 0), 4): lathe([(0, .09), (.03, .03), (.033, .03), (.003, .094)], 'dark', (.26, 0, .2), 'y', 40); ball((.26, .02, .2), .02, 'black', 20)
    with part('Cone magnet', 'Behind the cone.', (.25, .05, 0), 5): cy(.035, .07, .04, 'steel', .26, .2, seg=32)
    with part('Transformer', 'Lets many speakers share one pair of wires.', (.45, .08, -.05), 5): bx(.32, .375, .03, .07, .085, .13, 'lam', .002); bx(.33, .365, .025, .075, .095, .12, 'copper', .003)
    with part('Front grille', 'Lets the sound out and keeps hands out.', (.25, -.4, 0), 2): bx(.13, .39, -.012, 0, .07, .33, 'white', .004); [bx(.17, .35, -.014, -.012, .125 + .018 * k, .132 + .018 * k, 'dark', 0) for k in range(9)]
    with part('Volume knob', 'Turning it down does not turn down an alarm.', (.3, -.55, -.08), 1): cy(-.03, -.012, .012, 'black', .345, .095)
    with part('Cables', 'Two rows of wires. If one is cut, every second speaker still works.', (0, .1, -.35), 6): [cable([(x, .05, .08), (x, .07, -.02), (x, .08, -.14)], .008, c) for x, c in ((-.25, 'cblack'), (.2, 'cblue'))]

@model('announcement_rack', 'Announcement and alarm rack', GROUP)
def announcement_rack():
    with part('Base', 'Bolted to the deck.', (0, 0, -.25), 8): bx(-.3, .3, -.3, .3, 0, .1, 'dark', .005)
    with part('Frame', 'Four posts carry the drawers.', (0, .0, .0), 7): [bx(x - .02, x + .02, y - .02, y + .02, .1, 1.7, 'galv', .003) for x in (-.27, .27) for y in (-.26, .26)]
    with part('Side covers', 'Taken off for service.', order=4, inst=[(-.295, 0, 0), (.295, 0, 0)], exi=lambda i: ((-.45, .45)[i], 0, 0)): bx(-.005, .005, -.28, .28, .1, 1.7, 'lgrey', .003)
    with part('Top', 'With openings for the warm air.', (0, 0, .4), 5): bx(-.3, .3, -.3, .3, 1.7, 1.73, 'lgrey', .004); [bx(-.2, .2, -.2 + .06 * k, -.18 + .06 * k, 1.73, 1.734, 'black', 0) for k in range(7)]
    with part('Amplifiers', 'Two for the same speakers. The second takes over if the first fails.', order=2, inst=[(0, 0, 0), (0, 0, .26)], ex=(0, -.55, 0)): bx(-.245, .245, -.28, .15, .42, .65, 'dark', .005); [bx(-.21 + .03 * k, -.2 + .03 * k, -.284, -.28, .45, .56, 'black', 0) for k in range(9)]; lamp((.18, -.28, .6), '-y', .01, 'lens_g'); [bx(x - .008, x + .008, -.31, -.28, .5, .58, 'stainless', .002) for x in (-.235, .235)]
    with part('Announcement unit', 'Decides who is heard. An alarm always comes before music.', (0, -.65, .1), 2): bx(-.245, .245, -.28, .1, .96, 1.12, 'lgrey', .005); decal((-.1, -.281, 1.04), '-y', .2, .1, 'hmi'); [button((.05 + .04 * k, -.28, 1.04), '-y', .01, 'white') for k in range(5)]
    with part('Alarm tone maker', 'Two of them. They make the seven short signals and the long one.', order=2, inst=[(-.12, 0, 0), (.12, 0, 0)], ex=(0, -.6, .2)): bx(-.11, .11, -.28, .05, 1.15, 1.3, 'red', .005); lamp((-.07, -.28, 1.225), '-y', .009, 'lens_g'); lamp((-.03, -.28, 1.225), '-y', .009, 'lens_r')
    with part('Microphone', 'For the officer on watch.', (.1, -.85, .35), 1): pipe([(.0, -.3, 1.45), (.0, -.36, 1.5), (0, -.42, 1.62)], .006, 'black', .04, 8); cyl((0, -.42, 1.62), (0, -.435, 1.66), .014, 'dark', seg=20)
    with part('Microphone plate', 'Chooses the decks that will hear the message.', (0, -.6, .3), 2): bx(-.245, .245, -.3, -.27, 1.34, 1.52, 'plastic', .004); [bx(-.2 + .05 * k, -.165 + .05 * k, -.306, -.3, 1.4, 1.43, 'white', .001) for k in range(8) if k != 4]
    with part('Loudspeaker lines', 'Line A and line B leave by different ways.', order=5, inst=[(-.13, 0, 0), (.13, 0, 0)], ex=(0, .5, 0)): bx(-.1, .1, .18, .24, 1.1, 1.4, 'lgrey', .003); [bx(-.085 + .035 * k, -.06 + .035 * k, .24, .26, 1.14, 1.36, 'gplastic', .002) for k in range(5)]
    with part('Battery', 'Fills the gap until the emergency generator runs.', (0, -.5, -.1), 3): [bx(x - .1, x + .1, -.22, .1, .12, .34, 'dark', .008) for x in (-.12, .12)]; [cz(.34, .355, .012, c, x, -.15) for x, c in ((-.17, 'red'), (-.07, 'black'), (.07, 'red'), (.17, 'black'))]
    with part('Cables', 'Up to the decks.', (0, .4, .35), 6): [cable([(x, .22, 1.35), (x, .23, 1.55), (x, .2, 1.75), (x, .2, 1.95)], .014, c) for x, c in ((-.13, 'cblack'), (.13, 'cblue'))]

@model('general_alarm_panel', 'General alarm panel', GROUP)
def general_alarm_panel():
    with part('Wall plate', 'Screwed to the wall of the bridge.', (0, .3, 0), 8): bx(-.16, .16, .08, .086, 0, .3, 'galv', .002); [bolt((x, .08, z), '-y', .007) for x in (-.14, .14) for z in (.02, .28)]
    with part('Case', 'Red, so that nobody has to look for it.', (0, .12, 0), 7): frame_box(-.15, .15, -.02, .08, .01, .29, 'red', .008)
    with part('Front plate', 'With as few words as possible.', (0, -.18, 0), 4): bx(-.15, .15, -.03, -.02, .01, .29, 'red', .004)
    with part('Alarm button', 'One push, and every deck hears it.', (0, -.55, 0), 1): cy(-.038, -.03, .046, 'yellow', -.06, .15, seg=36); cy(-.056, -.038, .032, 'red', -.06, .15, seg=36)
    with part('Clear cover', 'Lifted first, so that it is never pushed by accident.', (0, -.78, .05), 0): lathe([(-.075, .05), (-.075, 0), (-.079, 0), (-.079, .054), (-.03, .054), (-.03, .05)], 'glass', (-.06, 0, .15), 'y', 36); bx(-.075, -.045, -.045, -.03, .2, .215, 'plastic', .002)
    with part('Contacts', 'Two pairs, one for each tone maker.', (-.08, -.02, .25), 5): [bx(-.09 + .032 * k, -.065 + .032 * k, .0, .04, .13, .17, ('gplastic', 'cgreen')[k], .002) for k in range(2)]
    with part('Key switch', 'Chooses the crew only, or the whole ship.', (.1, -.5, -.08), 1): cy(-.04, -.03, .018, 'stainless', .07, .08); bx(.067, .073, -.07, -.04, .065, .095, 'brass', .001)
    with part('Green lamp', 'The panel has power.', (.05, -.5, .12), 1): lamp((.04, -.03, .22), '-y', .011, 'lens_g')
    with part('Red lamp', 'The alarm sounds.', (.12, -.5, .1), 1): lamp((.1, -.03, .22), '-y', .011, 'lens_r')
    with part('Signal card', 'Seven short blasts and one long.', (.1, -.4, 0), 2): decal((.07, -.0305, .155), '-y', .13, .06, 'plate')
    with part('Supervising board', 'Finds a broken wire before the alarm is needed.', (.1, -.05, .28), 5): board(.0, .13, .05, .2, .04)
    with part('Terminals', 'Main supply and emergency supply.', (0, -.05, -.25), 5): [bx(-.12 + .028 * k, -.097 + .028 * k, .03, .07, .03, .07, ('gplastic', 'cred')[k > 5], .002) for k in range(9)]
    with part('Glands', 'Let the cables in.', (0, .05, -.28), 4): [cz(-.02, .01, .014, 'brass', x, .03) for x in (-.08, 0, .08)]
    with part('Cables', 'To the alarm rack, by two ways.', (0, .1, -.42), 5): [cable([(x, .03, -.015), (x, .035, -.08), (x, .04, -.18)], .008, c) for x, c in ((-.08, 'cblack'), (0, 'cblue'), (.08, 'cblack'))]

@model('alarm_bell', 'Alarm bell', GROUP)
def alarm_bell():
    with part('Wall plate', 'Welded in every corridor.', (0, .3, 0), 8): bx(-.1, .1, .08, .088, 0, .3, 'galv', .002); [bolt((x, .08, z), '-y', .007) for x in (-.08, .08) for z in (.02, .28)]
    with part('Case', 'Splash-proof.', (0, .14, 0), 7): cy(.0, .08, .075, 'red', 0, .17, ri=.068, seg=44); cy(.074, .08, .07, 'red', 0, .17, seg=44)
    with part('Electric magnet', 'Pulls the hammer back again and again.', (.22, .0, .05), 4): [cx(-.03, .02, .013, 'copper', y=.04, z=.17 + d, seg=24) for d in (-.02, .02)]; bx(-.036, -.03, .025, .055, .14, .2, 'steel', .001)
    with part('Armature', 'Moves towards the magnet, and springs back.', (.25, -.08, -.08), 3): bx(.024, .03, .03, .05, .1, .21, 'steel', .001)
    with part('Hammer', 'Strikes the gong from inside.', (.2, -.15, -.18), 2): cyl((.027, .04, .11), (.04, -.03, .085), .003, 'stainless', seg=10); ball((.042, -.035, .083), .009, 'stainless', 18)
    with part('Contact', 'Opens at each stroke, so that the hammer swings by itself.', (-.2, -.05, .1), 4): bx(-.05, -.04, .02, .05, .19, .21, 'brass', .001); bx(-.04, .024, .035, .039, .205, .208, 'copper', 0)
    with part('Spring', 'Brings the armature back.', (.1, -.05, .25), 4): pipe(helix((.012, .045, .215), 'z', .007, .004, 5, 10), .0012, 'steel', 0, 6)
    with part('Cover plate', 'Keeps hands away from the contacts.', (0, -.2, 0), 5): cy(-.005, .0, .073, 'plastic', 0, .17, ri=.05, seg=44)
    with part('Gong', 'Steel. Its size sets the tone.', (0, -.48, 0), 1): lathe([(-.03, .11), (-.055, .1), (-.07, .06), (-.073, 0), (-.069, 0), (-.066, .058), (-.052, .096), (-.03, .106)], 'red', (0, 0, .17), 'y', 52)
    with part('Gong screw', 'Holds the gong in its middle, so that it can ring.', (0, -.7, 0), 0): cy(-.085, .06, .006, 'stainless', 0, .17); cy(-.092, -.083, .014, 'stainless', 0, .17, seg=6)
    with part('Terminals', 'Fed from the main and the emergency supply.', (0, .02, -.2), 5): [bx(-.035 + .025 * k, -.015 + .025 * k, .03, .06, .105, .125, 'gplastic', .001) for k in range(3)]
    with part('Name plate', 'Red bells belong to the alarm, other bells do not.', (0, -.1, -.22), 3): decal((0, .079, .045), '-y', .1, .035, 'plate')
    with part('Cable', 'Fire-proof, so that it works in a fire.', (0, .1, -.4), 5): cz(.075, .1, .014, 'brass', 0, .04); cable([(0, .04, .08), (0, .045, -.0), (0, .05, -.14)], .008, 'red')

@model('light_column', 'Light column', GROUP)
def light_column():
    with part('Bracket', 'High on the wall, where everyone sees it.', (0, .35, 0), 8): bx(-.1, .1, .12, .128, .0, .3, 'galv', .002); bx(-.09, .09, -.08, .12, .02, .03, 'galv', .002); [bolt((x, .12, z), '-y', .008) for x in (-.08, .08) for z in (.08, .27)]
    with part('Foot', 'Holds the electronics.', (0, 0, -.12), 6): cz(.03, .12, .075, 'plastic', seg=44)
    with part('Control board', 'Makes the lamps flash, each in its own way.', (.28, 0, -.05), 5): cz(.06, .064, .06, 'pcb', seg=36); [bx(-.03 + .025 * k, -.015 + .025 * k, -.02, .0, .064, .075, 'plastic', .001) for k in range(3)]
    for k, (name, info, col) in enumerate((('Red light', 'Fire, or the general alarm. Leave the space.', 'lens_r'), ('Yellow light', 'An engine alarm. Go to the control room.', 'lens_a'), ('Green light', 'Everything is well.', 'lens_g'), ('Blue light', 'Somebody calls on the telephone.', 'blue'))[::-1]):
        with part(name, info, (0, 0, .14 * (k + 1)), 4 - k): cz(.125 + .085 * k, .205 + .085 * k, .066, col, 0, 0, ri=.058, seg=44)
        with part(name.replace('light', 'lamp'), 'Behind it: small lamps that last for years.', (-.3, 0, .14 * (k + 1)), 5): cz(.13 + .085 * k, .2 + .085 * k, .014, 'white', seg=20); [bx(.016 * math.cos(a) - .004, .016 * math.cos(a) + .004, .016 * math.sin(a) - .004, .016 * math.sin(a) + .004, .145 + .085 * k, .185 + .085 * k, 'lgrey', 0) for a in (0, 1.57, 3.14, 4.71)]
    with part('Siren', 'Must be heard above the main engine, so it is very loud.', (0, 0, .78), 1): cz(.465, .53, .066, 'black', seg=44); [cz(.475 + .015 * k, .481 + .015 * k, .069, 'dark', seg=44) for k in range(4)]; cz(.53, .54, .05, 'black', seg=44)
    with part('Cable', 'From the alarm rack.', (0, .1, -.3), 6): cable([(.05, .03, .03), (.05, .04, -.05), (.05, .06, -.2)], .008, 'red')
