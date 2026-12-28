"""Fire detection, fire fighting and lifesaving equipment. Front is -y, metres."""
import math
from common import *
from bridge import cable, frame_box, board
from deck import loft, superloop
import kit

GROUP = 'Fire safety and lifesaving'
kit.MATS.update({'suit': ('e2541b', 0, .82, 'fabric'), 'turnout': ('2b3140', 0, .88, 'fabric'), 'lime': ('d9f03c', 0, .45, 'plain'), 'reflex': ('eef1f0', .1, .28, 'plain'), 'strap': ('23272b', 0, .85, 'fabric'), 'cyl': ('c8ccca', .1, .38, 'paint'), 'co2': ('5b6468', .1, .42, 'paint'),
                 'powder': ('e8e4d6', 0, .95, 'cast'), 'hose': ('e7e2d3', 0, .85, 'fabric'), 'visor': ('c9a24a', .3, .12, 'glass'), 'raft': ('d8551f', 0, .7, 'fabric'), 'seat': ('3c4a55', 0, .7, 'plain')})

def ceiling(fn):
    """In the viewer the detector is turned round to face the front, because nobody could see it under its ceiling plate."""
    def draw():
        if S.detail < 1: return fn()
        with at(0, .06, .13, rx=-90): fn()
    return draw
def detector_base():
    """Ceiling plate and base: the head hangs below z = 0.06."""
    with part('Ceiling plate', 'A piece of the ceiling. On board, the detector hangs from it and looks down.', (0, 0, .13), 8): prism(rect(.26, .26), .06, .066, 'white', 'z', [circ(.012, 16)]); cable([(0, 0, .065), (0, 0, .09), (.03, 0, .11), (.09, 0, .115)], .005, 'cred')
    with part('Base', 'Stays on the ceiling. The head turns out of it for cleaning and tests.', (0, 0, .075), 7): lathe([(0, .02), (0, .055), (-.014, .055), (-.014, .02)], 'wplastic', (0, 0, .06), 'z', 40); [bx(.034 * math.cos(a) - .007, .034 * math.cos(a) + .007, .034 * math.sin(a) - .004, .034 * math.sin(a) + .004, .043, .047, 'brass', .001) for a in (0, 2.09, 4.19)]
def round_board(z, r, ex):
    with part('Electronics', 'Every detector has its own address, so the panel knows which one has reacted.', ex, 5):
        cz(z, z + .003, r, 'pcb', seg=40)
        for i in range(7): a = 2 * PI * i / 7; bx(r * .62 * math.cos(a) - .005, r * .62 * math.cos(a) + .005, r * .62 * math.sin(a) - .004, r * .62 * math.sin(a) + .004, z + .003, z + .008, 'plastic', .001)
def band(z0, z1, r, mat='reflex', o=(0, 0), s=(1, 1), seg=36): lathe([(0, r), (0, r + .004), (z1 - z0, r + .004), (z1 - z0, r)], mat, (o[0], o[1], z0), 'z', seg, ch=0, scale=s)

@model('smoke_detector', 'Smoke detector', GROUP)
@ceiling
def smoke_detector():
    detector_base()
    round_board(.028, .045, (0, 0, .035))
    with part('Light source', 'Sends a beam of invisible light through the dark chamber.', (-.09, -.03, -.005), 4): cyl((-.032, -.012, .018), (-.02, -.006, .018), .004, 'lens_b', seg=16); bx(-.038, -.028, -.018, -.006, .012, .026, 'plastic', .001)
    with part('Light receiver', 'Looks past the beam. It only sees light when smoke scatters it.', (.09, -.03, -.005), 4): cyl((.032, -.012, .018), (.02, -.006, .018), .004, 'lens_g', seg=16); bx(.028, .038, -.018, -.006, .012, .026, 'plastic', .001)
    with part('Dark chamber', 'Bent walls let the smoke in, but keep daylight out.', (0, 0, -.045), 3):
        cz(.026, .028, .042, 'black', seg=40)
        for i in range(18):
            with at(rz=20 * i): prism([(.026, -.002), (.033, .004), (.041, -.002), (.041, 0), (.033, .006), (.026, 0)], .008, .026, 'black', 'z', ch=0)
    with part('Insect screen', 'Fine mesh. An insect inside would look like smoke.', (0, 0, -.085), 2):
        for i in range(48): a = 2 * PI * i / 48; bx(.045 * math.cos(a) - .0004, .045 * math.cos(a) + .0004, .045 * math.sin(a) - .0004, .045 * math.sin(a) + .0004, .006, .026, 'steel', 0)
        [torus((0, 0, .006 + .004 * k), 'z', .045, .0004, 'steel', 48, 4) for k in range(6)]
    with part('Cover', 'The slots all round let smoke in from every side.', (0, 0, -.14), 1):
        lathe([(0, 0), (0, .03), (.007, .044), (.007, .038), (.003, 0)], 'wplastic', (0, 0, -.006), 'z', 40); lathe([(0, .047), (0, .05), (.022, .053), (.022, .047)], 'wplastic', (0, 0, .024), 'z', 40)
        for i in range(12): a = 2 * PI * i / 12; cyl((.043 * math.cos(a), .043 * math.sin(a), 0), (.049 * math.cos(a), .049 * math.sin(a), .026), .0025, 'wplastic', seg=8)
    with part('Lamp', 'Blinks in normal service, and stays lit after an alarm.', (0, -.07, -.14), 0): ball((.0, -.03, .0005), .0035, 'lens_r', 14)

@model('heat_detector', 'Heat detector', GROUP)
@ceiling
def heat_detector():
    detector_base()
    round_board(.03, .045, (0, 0, .035))
    with part('Body', 'Closed, so steam and dust cannot get in. That is why it suits galleys and workshops.', (0, 0, -.04), 4): lathe([(0, .014), (0, .03), (.02, .05), (.034, .053), (.034, .048), (.02, .044), (.004, .014)], 'wplastic', (0, 0, .012), 'z', 44)
    with part('Heat sensor', 'Its electrical resistance falls as it gets warmer.', (0, 0, -.085), 3): ball((0, 0, -.006), .0055, 'black', 18, 1.3); [cyl((s * .002, 0, 0), (s * .003, 0, .028), .0006, 'copper', seg=6) for s in (-1, 1)]
    with part('Open cage', 'Protects the sensor, but lets the hot air through.', (0, 0, -.135), 1):
        for i in range(6): a = 2 * PI * i / 6; pipe([(.026 * math.cos(a), .026 * math.sin(a), .014), (.02 * math.cos(a), .02 * math.sin(a), -.008), (.004 * math.cos(a), .004 * math.sin(a), -.018)], .0018, 'wplastic', .006, 8)
        cz(-.02, -.016, .007, 'wplastic', seg=18); torus((0, 0, .013), 'z', .026, .0022, 'wplastic', 36, 8)
    with part('Lamp', 'Shows which detector gave the alarm.', (0, -.09, -.06), 0): ball((0, -.041, .019), .0035, 'lens_r', 14)

@model('flame_detector', 'Flame detector', GROUP)
def flame_detector():
    with part('Bracket', 'Lets the detector be aimed at the engines.', (0, .16, .08), 6): bx(-.05, .05, .14, .146, -.02, .13, 'stainless', .002); bx(-.02, .02, .06, .14, .1, .106, 'stainless', .002); [bolt((x, .14, z), '-y', .006) for x in (-.035, .035) for z in (0, .115)]; cz(.075, .1, .012, 'steel', 0, .075, seg=16)
    with part('Housing', 'Strong enough to hold back a spark, so it can be used near oil vapour.', (0, .0, 0), 8): lathe([(0, .036), (0, .058), (.1, .058), (.115, .045), (.115, 0), (.105, 0), (.105, .036)], 'castred', (0, 0, .03), 'y', 44); [torus((0, .02 + .02 * k, .03), 'y', .058, .003, 'castred', 44, 6) for k in range(4)]
    with part('Electronics', 'Compares the three sensors, and looks for the flicker of a flame.', (0, -.08, .11), 5): bx(-.028, .028, .012, .095, .028, .031, 'pcb', 0); [bx(-.02 + .015 * k, -.01 + .015 * k, .03 + .02 * (k % 2), .045 + .02 * (k % 2), .031, .037, 'plastic', .001) for k in range(3)]
    with part('Sensors', 'Each sees another colour of heat radiation. Together they tell a flame from sunlight or a hot engine.', order=4, inst=[(.02 * math.cos(a), 0, .02 * math.sin(a)) for a in (PI / 2, PI * 7 / 6, PI * 11 / 6)], exi=lambda i: (0, -.13, 0)): cy(-.004, .01, .0085, 'brass', 0, .03, seg=24); cy(-.0055, -.004, .006, 'cred', 0, .03, seg=20)
    with part('Window', 'Sapphire glass. It must stay clean, or the detector is blind.', (0, -.2, 0), 3): cy(-.012, -.007, .036, 'glass', 0, .03, seg=40)
    with part('Front ring', 'Holds the window tight.', (0, -.27, 0), 2): lathe([(0, .034), (0, .06), (.018, .06), (.018, .037), (.006, .037), (.006, .034)], 'stainless', (0, -.018, .03), 'y', 44); bolts((0, -.018, .03), '-y', .049, 6, .0035)
    with part('Test lamp', 'Shines on the window now and then, to check that it is clean.', (.0, -.33, .04), 1): bx(-.01, .01, -.03, -.016, .078, .094, 'stainless', .003); cz(.076, .078, .004, 'lens_w', 0, -.024, seg=12)
    with part('Cable gland', 'Watertight.', (0, .02, -.1), 5): gland((0, .06, -.028), '-z', .011, 'brass', 'cblack', .07)

@model('manual_call_point', 'Manual call point', GROUP)
def manual_call_point():
    with part('Wall box', 'Watertight, bolted to the wall.', (0, .13, 0), 7): frame_box(-.055, .055, 0, .05, 0, .11, 'red', .005); [gland((x, .025, 0), '-z', .009, 'brass', 'cred', .06) for x in (-.02, .02)]
    with part('Seal', 'Rubber, against water.', (0, .07, 0), 5): pipe([(-.05, -.001, .005), (.05, -.001, .005), (.05, -.001, .105), (-.05, -.001, .105)], .002, 'rubber', .008, 6, closed=True)
    with part('Circuit board', 'Sends its own address, so the panel shows where the button was pressed.', (0, .015, .15), 5): bx(-.04, .04, .02, .023, .02, .09, 'pcb', 0); [bx(-.03 + .025 * k, -.015 + .025 * k, .013, .02, .03, .045, 'plastic', .001) for k in range(3)]
    with part('Switch', 'Held open by the glass. It closes when the glass is pushed in.', (0, -.04, 0), 4): bx(-.012, .012, .0, .02, .046, .07, 'dark', .002); cy(-.012, .0, .003, 'steel', 0, .058, seg=10)
    with part('Front', 'Red, with a white field round the glass.', (0, -.11, 0), 3): prism(rrect(.112, .112, .01, 0, .055), -.022, -.002, 'red', 'y', [rrect(.064, .064, .004, 0, .055)]); prism(rrect(.074, .074, .004, 0, .055), -.0235, -.022, 'wplastic', 'y', [rrect(.058, .058, .003, 0, .055)])
    with part('Glass', 'Pressed with the thumb. A thin film keeps the splinters together.', (0, -.19, 0), 2): bx(-.031, .031, -.018, -.0165, .024, .086, 'white', 0); decal((0, -.0181, .055), '-y', .054, .034, 'text:PRESS/HERE')
    with part('Cover flap', 'Clear plastic. It stops people from pressing the glass by accident.', (0, -.27, .0), 1): prism(rrect(.1, .1, .008, 0, .055), -.031, -.029, 'glass', 'y'); cx(-.045, .045, .003, 'gplastic', y=-.028, z=.107, seg=10)
    with part('Lamp', 'Lit when this call point has given the alarm.', (.06, -.2, .06), 1): cy(-.026, -.022, .003, 'lens_r', .045, .102, seg=14)
    with part('Test key', 'Tests the switch without breaking the glass.', (.1, -.16, -.05), 2): cz(-.03, .002, .0025, 'steel', .035, -.012, seg=10); torus((.035, -.012, -.04), 'y', .01, .0025, 'steel', 22, 6)

@model('fire_alarm_panel', 'Fire alarm panel', GROUP)
def fire_alarm_panel():
    with part('Cabinet', 'On the bridge or in the fire control station, where somebody always sees it.', (0, .28, 0), 9): frame_box(-.3, .3, 0, .18, 0, .8, 'lgrey', .01)
    with part('Detector cards', 'Each card looks after one loop of detectors. A loop comes back to the panel, so one broken wire does not stop it.', order=5, inst=[(-.2 + .075 * i, 0, 0) for i in range(5)], exi=lambda i: (0, -.1, .52)): bx(-.002, .002, .03, .15, .5, .74, 'pcb', 0); bx(-.02, .02, .02, .03, .5, .74, 'gplastic', .002); [bx(-.012, -.002, .05 + .035 * k, .07 + .035 * k, .55, .6, 'plastic', .001) for k in range(3)]; cy(.012, .02, .004, 'lens_g', 0, .72, seg=12)
    with part('Power supply', 'Main supply first, emergency supply second.', (.55, 0, .1), 5): bx(.05, .27, .04, .16, .27, .45, 'alu', .004); louvre(.07, .25, .3, .42, .04, 'alu'); [bx(.07 + .03 * k, .09 + .03 * k, .03, .04, .27, .29, 'cgreen', .001) for k in range(6)]
    with part('Processor', 'Compares all the signals and runs the display.', (-.55, 0, .1), 5): board(-.27, -.03, .27, .45, .12)
    with part('Batteries', 'Keep the panel alive between the main and the emergency supply.', order=6, inst=[(-.14, 0, 0), (.14, 0, 0)], exi=lambda i: ((-.45, -.05, -.1), (.45, -.05, -.1))[i]): bx(-.11, .11, .03, .15, .02, .17, 'black', .006); [cz(.17, .182, .007, 'brass', x, .09, seg=12) for x in (-.08, .08)]; bx(-.08, .08, .028, .03, .06, .13, 'gplastic', 0)
    with part('Door', 'With all the lamps and buttons.', (0, -.4, 0), 3): bx(-.3, .3, -.025, 0, 0, .8, 'lgrey', .006); bx(-.27, .27, -.031, -.025, .33, .77, 'plastic', .004)
    with part('Display', 'Names the detector and the room.', (0, -.6, .05), 2): decal((-.06, -.0315, .67), '-y', .34, .15, 'dark:FIRE   ZONE 1/ENGINE ROOM')
    with part('Fire lamp', 'Red, with a loud buzzer.', (.12, -.62, .06), 2): bx(.14, .25, -.036, -.031, .63, .72, 'lens_r', .004); decal((.195, -.0362, .675), '-y', .09, .05, 'dark:FIRE')
    with part('Zone lamps', 'One pair for each part of the ship: red for fire, yellow for a fault.', (0, -.55, -.02), 1): [(cy(-.036, -.031, .006, 'lens_r' if (i, k) == (1, 0) else 'cred', -.235 + .06 * i, .56 - .045 * k, seg=14), cy(-.036, -.031, .0045, 'cyellow', -.215 + .06 * i, .56 - .045 * k, seg=12)) for i in range(8) for k in range(3)]
    with part('Buttons', 'Stop the buzzer, then reset when the fire is out.', (0, -.68, -.1), 1): [(cy(-.042, -.031, .016, m, x, .385, seg=24)) for x, m in ((-.2, 'cyellow'), (-.1, 'gplastic'), (0, 'gplastic'), (.1, 'lens_g'))]
    with part('Key switch', 'Only for the officers.', (.12, -.75, -.1), 1): cy(-.036, -.031, .017, 'steel', .2, .385, seg=24); bx(.197, .203, -.075, -.036, .372, .398, 'steel', .001); torus((.2, -.085, .385), 'x', .012, .002, 'steel', 20, 6)
    with part('Buzzer', 'If nobody answers, the alarm spreads to the whole crew.', (0, -.6, -.22), 2): cy(-.034, -.025, .05, 'plastic', 0, .22, seg=32); [bx(-.03 + .012 * k, -.024 + .012 * k, -.036, -.034, .19, .25, 'black', 0) for k in range(6)]
    with part('Cable glands', 'Cables to the detectors run in at the bottom.', (0, .28, -.18), 7): [gland((-.24 + .08 * k, .09, 0), '-z', .012, 'brass', 'cred', .1) for k in range(7)]

def bottle(x, y, z, r, h, mat, neck=True, seg=36):
    lathe([(0, 0), (0, r * .75), (r * .3, r), (h - r * 1.3, r), (h - r * .5, r * .72), (h, r * .28), (h, 0)], mat, (x, y, z), 'z', seg, ch=0)
    if neck: cz(z + h, z + h + r * .25, r * .26, 'brass', x, y, seg=16)
@model('co2_bank', 'CO2 cylinder bank', GROUP)
def co2_bank():
    XS = [-.9 + .36 * i for i in range(6)]; P = [(x, y, 0) for y in (-.18, .18) for x in XS]; r, h = .133, 1.45
    with part('Cylinders', 'Carbon dioxide, kept as a liquid under high pressure. It takes the oxygen away from the fire, and from people.', order=6, inst=P, exi=lambda i: (0, -.55 if i < 6 else .0, 0)): bottle(0, 0, .1, r, h, 'co2'); band(1.18, 1.23, r + .001, 'yellow')
    with part('Rack', 'Holds every cylinder tight, even when the ship rolls.', (0, .65, 0), 9): [bx(x - .025, x + .025, y - .025, y + .025, 0, 1.9, 'grey', .004) for x in (-1.14, 1.14) for y in (.34,)]; [bx(-1.14, 1.14, .32, .36, z - .03, z + .03, 'grey', .004) for z in (.5, 1.1, 1.88)]; [bx(-1.12, 1.12, y - .02, y + .02, .04, .1, 'grey', .003) for y in (-.27, -.09, .09, .27)]; [bx(x - .02, x + .02, -.36, .36, .0, .04, 'grey', .003) for x in (-1.0, 0, 1.0)]
    with part('Clamps', 'Bolted across the front.', (0, -1.15, 0), 5): [bx(-1.14, 1.14, -.345, -.32, z - .025, z + .025, 'grey', .004) for z in (.5, 1.1)]; [cyl((x, -.36, z), (x, .32, z), .008, 'steel', seg=10) for x in (-1.08, -.36 + .36 * .5 + .18, 1.08) for z in (.5, 1.1)]
    with part('Cylinder valves', 'All open together when the gas is released.', order=4, inst=P, exi=lambda i: (0, -.55 if i < 6 else 0, .28)): cz(1.575, 1.66, .026, 'brass', seg=18); cy(-.055, .0, .014, 'brass', 0, 1.63, seg=14); cz(1.66, 1.71, .032, 'red', seg=20); cx(.0, .05, .009, 'brass', y=0, z=1.69, seg=12)
    with part('Pilot line', 'A little gas from the release cabinet opens the valves.', (0, 0, .72), 3): [pipe([(XS[0], y, 1.73), (XS[-1], y, 1.73)], .006, 'copper', 0, 8) for y in (-.18, .18)]; [cz(1.705, 1.735, .006, 'copper', x, y, seg=8) for x in XS for y in (-.18, .18)]; pipe([(XS[-1], -.18, 1.73), (1.08, -.18, 1.73), (1.08, .18, 1.73), (XS[-1], .18, 1.73)], .006, 'copper', .03, 8); pipe([(1.08, 0, 1.73), (1.25, 0, 1.73), (1.25, 0, 1.95)], .006, 'copper', .03, 8)
    with part('Hoses', 'Bend a little, so that cylinders can be changed.', order=4, inst=P, exi=lambda i: (0, .1 if i > 5 else -.2, .45)): pipe([(.03, 0, 1.63), (.09, 0, 1.68), (.09, 0, 1.9), (.0, 0, 1.98)], .011, 'rubber', .05, 10)
    with part('Non-return valves', 'Stop the gas from flowing back into an empty place in the rack.', order=3, inst=P, exi=lambda i: (0, 0, .75)): cz(1.96, 2.03, .018, 'brass', seg=6)
    with part('Collecting pipe', 'Brings the gas of all the cylinders together.', (0, 0, 1.0), 2): [cx(-1.02, 1.1, .038, 'galv', y=y, z=2.065, seg=24) for y in (-.18, .18)]; pipe([(1.1, -.18, 2.065), (1.2, -.18, 2.065), (1.2, .18, 2.065), (1.1, .18, 2.065)], .038, 'galv', .06, 20)
    with part('Main valve', 'Stays shut in normal service. It opens before the cylinders do.', (.35, 0, 1.0), 1): cx(1.2, 1.32, .038, 'galv', y=0, z=2.065, seg=24); flange((1.32, 0, 2.065), 'x', .085, 'steel', .02, 8); ball((1.43, 0, 2.065), .09, 'castred', 28); flange((1.54, 0, 2.065), '-x', .085, 'steel', .02, 8); cz(2.14, 2.24, .02, 'steel', 1.43, 0, seg=16); bx(1.28, 1.45, -.02, .02, 2.235, 2.26, 'red', .005); cy(-.2, -.06, .04, 'dark', 1.43, 2.19, seg=22)
    with part('Pipe to the engine room', 'Ends in open nozzles all over the engine room.', (.9, 0, 1.0), 2): cx(1.54, 1.95, .05, 'red', y=0, z=2.065, seg=24); pipe([(1.95, 0, 2.065), (2.1, 0, 2.065), (2.1, 0, 1.5)], .05, 'red', .1, 20)
    with part('Safety valve', 'Lets gas out to the open air if the collecting pipe gets too full.', (-.3, 0, 1.1), 1): cx(-1.12, -1.02, .02, 'brass', y=.18, z=2.065, seg=16); cz(2.05, 2.17, .025, 'brass', -1.13, .18, seg=16)
    with part('Pressure gauge', 'Shows whether there is gas in the pipe.', (-.3, -.3, 1.1), 0): cz(2.1, 2.16, .01, 'brass', -.9, -.18, seg=12); gauge((-.9, -.18, 2.21), '-y', .05)
    with part('Warning plate', 'Air the room before you go in. The gas cannot be seen or smelled.', (0, -1.4, .2), 0): decal((0, -.346, .8), '-y', .62, .2, 'text:CO2 CYLINDERS/DANGER TO LIFE'); bx(-.32, .32, -.345, -.335, .69, .91, 'steel', .003); [cz(.48, .72, .01, 'steel', x, -.34, seg=8) for x in (-.25, .25)]

@model('co2_release_cabinet', 'CO2 release cabinet', GROUP)
def co2_release_cabinet():
    with part('Cabinet', 'Outside the engine room, marked with the name of the room that it protects.', (0, .3, 0), 9): frame_box(-.36, .36, 0, .24, 0, .8, 'red', .01)
    with part('Door', 'Opening it starts the alarm in the engine room.', (-.62, -.42, 0), 2): bx(-.36, .36, -.025, 0, 0, .8, 'red', .006); decal((0, -.0255, .56), '-y', .56, .24, 'text:CO2 RELEASE/ENGINE ROOM'); bx(.29, .33, -.06, -.025, .36, .48, 'black', .008); [cz(z, z + .06, .01, 'steel', -.36, -.02, seg=12) for z in (.12, .62)]
    with part('Door switch', 'Starts the sirens and stops the fans as soon as the door opens.', (.42, -.1, .12), 3): bx(.27, .345, .0, .05, .68, .75, 'dark', .004); cx(.25, .27, .006, 'steel', y=.02, z=.715, seg=10)
    with part('Pilot cylinders', 'Two small ones. Their gas works the big valves.', order=7, inst=[(-.17, 0, 0), (.17, 0, 0)], exi=lambda i: ((-.12, -.12, -.1), (.12, -.12, -.1))[i]): bottle(0, .13, .05, .055, .36, 'co2'); bx(-.07, .07, .07, .19, .02, .05, 'grey', .003)
    with part('Pilot valves', 'Opened first by hand.', order=5, inst=[(-.17, 0, 0), (.17, 0, 0)], exi=lambda i: ((-.12, -.35, .1), (.12, -.35, .1))[i]): cz(.42, .48, .018, 'brass', 0, .13, seg=16); cy(.06, .13, .01, 'brass', 0, .455, seg=12); cy(.045, .06, .026, 'red', 0, .455, seg=24)
    with part('Handle 1: opens the main valve', 'Always first. The way to the engine room must be open before the gas comes.', (-.12, -.62, .1), 1): cy(.03, .1, .012, 'steel', -.17, .6, seg=12); bx(-.182, -.158, .012, .03, .5, .62, 'yellow', .005); decal((-.17, .0115, .69), '-y', .2, .07, 'text:1 OPEN VALVE')
    with part('Handle 2: releases the gas', 'It can only follow the first one. That gives people time to leave.', (.12, -.62, .1), 1): cy(.03, .1, .012, 'steel', .17, .6, seg=12); bx(.158, .182, .012, .03, .5, .62, 'cred', .005); decal((.17, .0115, .69), '-y', .2, .07, 'text:2 RELEASE GAS')
    with part('Ball valves', 'One for each step.', (0, -.2, .3), 6): [(ball((x, .12, .6), .03, 'brass', 20), cx(x - .05, x + .05, .014, 'brass', y=.12, z=.6, seg=6)) for x in (-.17, .17)]
    with part('Pilot pipes', 'One line to the main valve, one to the cylinders.', (0, .05, .5), 7): [pipe([(x, .13, .48), (x + s * .07, .13, .5), (x + s * .07, .13, .6), (x + s * .05, .12, .6)], .005, 'copper', .02, 8) for x, s in ((-.17, -1), (.17, 1))]; [pipe([(x - s * .05, .12, .6), (x - s * .09, .12, .6), (x - s * .09, .12, .95)], .005, 'copper', .02, 8) for x, s in ((-.17, -1), (.17, 1))]
    with part('Pressure gauges', 'Show that the pilot cylinders are full.', (0, -.42, -.02), 4): [gauge((x, .05, .39), '-y', .028) for x in (-.09, .09)]
    with part('Instructions', 'Stop the fans, close the openings, count the people, then release.', (0, -.15, .8), 0): bx(-.34, .34, .02, .035, .86, 1.12, 'steel', .003); decal((0, .0195, .99), '-y', .64, .23, 'text:COUNT ALL PERSONS/CLOSE ALL OPENINGS/THEN RELEASE')
    with part('Key box', 'The key hangs behind glass beside the cabinet.', (.42, -.2, 0), 2): frame_box(.42, .56, .06, .12, .34, .52, 'red', .006); bx(.426, .554, .062, .064, .346, .514, 'glass', 0); torus((.49, .09, .46), 'y', .015, .003, 'brass', 20, 6); bx(.487, .493, .088, .092, .38, .445, 'brass', .001)
    with part('Hammer', 'Breaks the glass of the key box.', (.62, -.32, -.05), 1): cyl((.49, .05, .22), (.49, .05, .33), .005, 'steel', seg=10); cx(.475, .505, .009, 'steel', y=.05, z=.225, seg=12); pipe([(.49, .05, .33), (.52, .055, .3), (.52, .06, .34)], .0015, 'steel', .01, 6)

@model('fire_door', 'Fire door', GROUP)
def fire_door():
    W, H = .45, 2.0
    with part('Wall', 'A piece of the steel wall. Rock wool on it slows the heat.', (0, .65, 0), 9): prism(rect(1.9, 2.4, 0, 1.2), .02, .03, 'primer', 'y', [rect(.98, 2.06, 0, 1.03)]); prism(rect(1.86, 2.36, 0, 1.2), .035, .09, 'foam', 'y', [rect(1.06, 2.1, 0, 1.05)])
    with part('Frame', 'Steel, welded into the wall.', (0, .25, 0), 8): [bx(s * .52 - .045, s * .52 + .045, -.04, .06, 0, 2.09, 'lgrey', .005) for s in (-1, 1)]; bx(-.565, .565, -.04, .06, 2.02, 2.11, 'lgrey', .005); bx(-.5, .5, -.04, .06, 0, .02, 'steel', .003)
    with part('Heat seal', 'Swells in a fire and closes the gap round the door.', (0, -.12, 0), 6): [bx(s * .468 - .006, s * .468 + .006, -.01, .01, .03, 2.0, 'rubber', .001) for s in (-1, 1)]; bx(-.462, .462, -.01, .01, 2.003, 2.015, 'rubber', .001)
    with part('Rear sheet', 'Steel.', (0, -.32, 0), 7): bx(-W, W, .012, .018, .025, H, 'cream', .002)
    with part('Core', 'Mineral wool. It stops flames and smoke, and keeps the far side from getting too hot.', (0, -.52, 0), 5): prism(rect(2 * W - .02, H - .05, 0, 1.01), -.026, .011, 'foam', 'y', [rect(.24, .4, 0, 1.5)])
    with part('Front sheet', 'Steel.', (0, -.8, 0), 4): prism(rect(2 * W, H - .025, 0, 1.0125), -.034, -.028, 'cream', 'y', [rect(.24, .4, 0, 1.5)]); decal((0, -.0345, 1.9), '-y', .42, .09, 'text:FIRE DOOR   KEEP SHUT')
    with part('Window', 'Fire-proof glass with wire inside.', (0, -1.0, 0), 3): bx(-.13, .13, -.04, .02, 1.29, 1.71, 'glass', 0); [bx(-.12 + .04 * k, -.119 + .04 * k, -.011, -.01, 1.3, 1.7, 'steel', 0) for k in range(7)]; [bx(-.12, .12, -.011, -.01, 1.32 + .04 * k, 1.321 + .04 * k, 'steel', 0) for k in range(10)]; pipe([(-.13, -.04, 1.29), (.13, -.04, 1.29), (.13, -.04, 1.71), (-.13, -.04, 1.71)], .008, 'steel', .01, 8, closed=True)
    with part('Hinges', 'Steel pins.', order=5, inst=[(0, 0, z) for z in (.3, 1.0, 1.75)], exi=lambda i: (-.3, -.35, 0)): cz(-.06, .06, .013, 'steel', -.462, -.048, seg=16); bx(-.46, -.38, -.04, -.034, -.05, .05, 'steel', .002); bx(-.54, -.464, -.046, -.04, -.05, .05, 'steel', .002)
    with part('Handle and latch', 'Opens from both sides without a key.', (.12, -1.1, 0), 2): bx(.36, .4, -.042, -.034, .92, 1.12, 'steel', .003); cy(-.09, -.04, .01, 'steel', .38, 1.05, seg=12); cx(.26, .385, .011, 'steel', y=-.088, z=1.05, seg=14); bx(.44, .465, -.012, .005, 1.03, 1.07, 'steel', .002)
    with part('Door closer', 'Shuts the door by itself after everyone who goes through.', (0, -.85, .35), 1): bx(-.38, -.12, -.085, -.034, 1.9, 1.96, 'alu', .006); cz(1.96, 1.98, .014, 'steel', -.2, -.06, seg=14); prism([(-.21, -.07), (-.19, -.05), (.08, -.17), (.075, -.19)], 1.975, 1.985, 'steel', 'z'); prism([(.07, -.185), (.09, -.17), (.0, .0), (-.02, -.01)], 1.985, 1.995, 'steel', 'z')
    with part('Magnet', 'May hold the door open in daily use. The fire alarm switches it off, and the door falls shut. Hooks are not allowed.', (.75, -.6, 0), 2): bx(.62, .74, -.09, .02, 1.72, 1.84, 'dark', .005); cy(-.12, -.09, .038, 'steel', .68, 1.78, seg=28); cy(-.05, -.034, .038, 'steel', .37, 1.78, seg=28)

@model('fire_extinguisher', 'Fire extinguisher', GROUP)
def fire_extinguisher():
    r = .08; cut = (0, 360) if S.detail < 1 else (258, 540) # open towards the camera of the viewer
    with part('Wall bracket', 'At the way out, where everyone can see it.', (0, .2, 0), 9): bx(-.03, .03, .085, .093, .1, .56, 'dark', .002); [torus((0, 0, z), 'z', r + .004, .004, 'dark', 40, 6, 40, 320) for z in (.18, .42)]; bx(-.05, .05, .0, .09, .02, .026, 'dark', .002)
    with part('Cylinder', 'Steel. Cut open here to show the inside.', (0, .0, 0), 8): lathe([(0, 0), (0, .06), (.02, r), (.44, r), (.49, .05), (.5, .022), (.5, .017), (.488, .046), (.438, r - .003), (.022, r - .003), (.004, .056), (.004, 0)], 'red', (0, 0, .03), 'z', 52, *cut, ch=0)
    with part('Powder', 'Smothers the flames. Safe to use on live electrical equipment.', (-.26, 0, 0), 6): lathe([(0, 0), (0, .055), (.018, r - .004), (.31, r - .004), (.315, 0)], 'powder', (0, 0, .035), 'z', 48, *cut, ch=0)
    with part('Dip tube', 'Takes the powder from the bottom.', (.1, -.24, 0), 5): cz(.05, .53, .009, 'gplastic', seg=16)
    with part('Valve', 'Squeezing the two handles opens it.', (0, 0, .16), 4): cz(.53, .57, .022, 'brass', seg=22); cz(.57, .62, .016, 'brass', seg=18); cx(.0, .045, .011, 'brass', z=.59, seg=14)
    with part('Handles', 'The lower one carries, the upper one opens.', (0, 0, .28), 3): prism([(-.015, .625), (-.11, .605), (-.115, .612), (-.02, .637), (.012, .637), (.012, .625)], -.011, .011, 'dark', 'y'); prism([(-.015, .65), (-.115, .665), (-.115, .672), (-.02, .665), (.014, .655), (.014, .648)], -.011, .011, 'dark', 'y'); cy(-.014, .014, .004, 'steel', .005, .645, seg=10)
    with part('Safety pin', 'Pulled out before use. The seal shows that nobody has used it.', (.0, -.17, .28), 1): cy(-.045, .02, .002, 'steel', -.012, .643, seg=8); torus((-.012, -.058, .643), 'x', .013, .002, 'steel', 22, 6); bx(-.022, -.002, -.03, -.022, .605, .625, 'cyellow', .002)
    with part('Pressure gauge', 'The needle in the green field means ready.', (.05, -.13, .16), 2): gauge((0, -.022, .585), '-y', .02)
    with part('Hose and nozzle', 'Aimed at the foot of the flames.', (.22, 0, 0), 3): pipe([(.045, 0, .59), (.1, 0, .59), (.112, 0, .5), (.1, 0, .22)], .009, 'rubber', .05, 12); cz(.1, .22, .011, 'dark', .1, 0, r2=.012, seg=16); torus((.1, 0, .3), 'z', .012, .003, 'dark', 16, 6)
    with part('Label', 'Shows how to use it, and on which fires.', (0, -.2, 0), 2): lathe([(0, r), (0, r + .0008), (.2, r + .0008), (.2, r)], 'wplastic', (0, 0, .2), 'z', 48, 268, 350, ch=0); a = math.radians(300); decal(((r + .002) * math.cos(a), (r + .002) * math.sin(a), .31), (math.cos(a), math.sin(a), 0), .055, .13, 'form')

@model('fire_hydrant', 'Fire hydrant with hose', GROUP)
def fire_hydrant():
    with part('Fire main', 'Filled by the fire pumps. It runs through the whole ship.', (-.35, .2, 0), 9): cx(-.75, .75, .055, 'red', y=.22, z=.2, seg=30); [flange((x, .22, .2), d, .095, 'red', .018, 8) for x, d in ((-.75, 'x'), (.75, '-x'))]
    with part('Riser', 'Leads up to the hydrant.', (-.35, .1, .05), 8): pipe([(-.45, .22, .2), (-.45, .22, .95), (-.45, .1, .95)], .034, 'red', .09, 20); flange((-.45, .08, .95), '-y', .068, 'steel', .014, 4)
    with part('Hydrant valve', 'Every part of the ship can be reached with two jets of water from two hydrants.', (-.35, -.2, .05), 6): cy(-.03, .07, .03, 'bronze', -.45, .95, seg=24); ball((-.45, -.03, .95), .055, 'bronze', 26); cz(.86, .92, .033, 'bronze', -.45, -.03, seg=24); cz(1.0, 1.06, .02, 'bronze', -.45, -.03, seg=16)
    with part('Hand wheel', 'Opens slowly, so that the hose does not kick.', (-.35, -.2, .3), 3): cz(1.06, 1.13, .01, 'steel', -.45, -.03, seg=12); handwheel((-.45, -.03, 1.12), 'z', .07)
    with part('Coupling', 'A quarter turn joins the hose. All hoses on board fit all hydrants.', (-.35, -.25, -.12), 4): cz(.82, .86, .045, 'alu', -.45, -.03, seg=28); [bx(-.45 + .05 * math.cos(a) - .012, -.45 + .05 * math.cos(a) + .012, -.03 + .05 * math.sin(a) - .012, -.03 + .05 * math.sin(a) + .012, .815, .845, 'alu', .003) for a in (0, PI)]; cz(.77, .815, .034, 'alu', -.45, -.03, seg=24)
    with part('Hose box', 'Red, and never locked.', (.15, .38, 0), 8): frame_box(-.2, .55, -.12, .14, .6, 1.3, 'red', .01)
    with part('Hose', 'Flat when empty. It is rolled from the middle, so it runs out quickly.', (.15, -.35, 0), 5):
        P = [(.21 + (.05 + .0125 * t / (2 * PI)) * math.cos(t), -.03, .95 + (.05 + .0125 * t / (2 * PI)) * math.sin(t)) for t in [k * PI / 10 for k in range(20 * 17)]]; sweep(P, rect(.07, .0085), 'hose', up=(0, 1, 0))
        cy(-.05, -.01, .035, 'alu', .21, .95, seg=22); pipe([(.05, -.03, .8), (-.0, -.04, .72), (-.2, -.05, .66), (-.42, -.03, .62), (-.45, -.03, .77)], .02, 'hose', .08, 14)
    with part('Nozzle', 'Gives a jet for reach, or a wide spray that shields the person behind it.', (.35, -.55, .1), 2):
        with at(.44, -.04, .68, ry=0): cz(0, .1, .024, 'alu', seg=24); cz(.1, .2, .019, 'dark', seg=22); lathe([(0, .02), (0, .03), (.09, .042), (.1, .042), (.1, .034), (.01, .015)], 'dark', (0, 0, .2), 'z', 30); [cz(.215 + .02 * k, .225 + .02 * k, .036 + .002 * k, 'black', seg=30) for k in range(3)]; pipe([(-.03, 0, .12), (-.055, 0, .17), (-.03, 0, .2)], .006, 'cred', .02, 8)
    with part('Coupling key', 'Loosens a tight coupling.', (.5, -.35, -.1), 3): torus((.48, .06, 1.12), 'y', .035, .007, 'steel', 26, 8, 30, 300); cz(.86, 1.08, .008, 'steel', .48, .06, seg=10)
    with part('Door', 'With the sign for a fire hose.', (.15, -.85, 0), 1): bx(-.2, .55, -.145, -.125, .6, 1.3, 'red', .006); decal((.175, -.1455, 1.08), '-y', .42, .16, 'text:FIRE HOSE'); bx(.48, .51, -.17, -.145, .9, 1.0, 'black', .006)

def ba_set(ox=0, oy=0, oz=0, k=0):
    with at(ox, oy, oz):
        with part('Back plate', 'Carries the weight on the hips, not on the shoulders.', (0, .05, 0), 8): prism([(-.12, 0), (.12, 0), (.14, .1), (.08, .28), (.1, .5), (.05, .58), (-.05, .58), (-.1, .5), (-.08, .28), (-.14, .1)], .0, .022, 'plastic', 'y', [rrect(.06, .1, .02, 0, .2), rrect(.06, .1, .02, 0, .42)])
        with part('Air cylinder', 'Clean compressed air, not pure oxygen.', (0, .4, 0), 7): lathe([(0, 0), (0, .03), (.05, .078), (.42, .078), (.48, .05), (.5, .02), (.5, 0)], 'yellow', (0, .11, .07), 'z', 40, ch=0); band(.2, .22, .079, 'black', (0, .11)); band(.4, .42, .079, 'black', (0, .11))
        with part('Cylinder valve', 'Opened fully before the set goes on.', (0, .4, -.14), 6): cz(.02, .075, .017, 'brass', 0, .11, seg=16); cx(-.055, .0, .012, 'brass', y=.11, z=.035, seg=12); cx(-.09, -.055, .022, 'rubber', y=.11, z=.035, seg=20)
        with part('Reducer', 'Brings the high cylinder pressure down to a gentle one.', (.22, .1, -.12), 5): cy(.02, .09, .026, 'stainless', 0, .035, seg=26); cx(.0, .05, .014, 'brass', y=.06, z=.035, seg=14)
        with part('Cylinder strap', 'Holds the cylinder on the plate.', (0, .62, .05), 4): torus((0, .11, .3), 'z', .082, .006, 'strap', 40, 8)
        with part('Shoulder straps', 'Padded.', order=3, inst=[(-.09, 0, 0), (.09, 0, 0)], exi=lambda i: ((-.1, -.24, 0), (.1, -.24, 0))[i]): sweep(fillet([(0, 0, .55), (0, -.05, .6), (0, -.2, .56), (0, -.23, .3), (0, -.12, .1), (0, 0, .06)], .06, 5, False), rect(.05, .012), 'strap', up=(1, 0, 0))
        with part('Waist belt', 'Takes most of the weight.', (0, -.35, -.06), 3): P = [(.17 * math.cos(math.radians(a)), -.09 + .12 * math.sin(math.radians(a)), .05) for a in range(130, 411, 14)]; sweep(P, rect(.045, .008), 'strap', up=(0, 0, 1)); bx(-.03, .03, -.222, -.205, .025, .075, 'dark', .004)
        with part('Pressure gauge', 'Read every few minutes. A whistle sounds when the air runs low.', (-.28, -.32, .05), 2): pipe([(0, .06, .035), (-.12, .03, .1), (-.16, -.05, .5), (-.13, -.23, .5), (-.11, -.25, .36)], .006, 'rubber', .05, 10); gauge((-.11, -.26, .32), '-y', .03); cz(.355, .385, .01, 'brass', -.11, -.25, seg=12)
        with part('Demand valve', 'Gives air with each breath in.', (.3, -.5, .1), 2): pipe([(.05, .06, .035), (.13, .03, .1), (.17, -.05, .5), (.13, -.23, .55), (.05, -.3, .62)], .008, 'rubber', .05, 10); cy(-.37, -.3, .032, 'dark', 0, .655, seg=28); cy(-.375, -.37, .022, 'cred', 0, .655, seg=24)
        with part('Face mask', 'Held a little above the pressure of the room, so that smoke cannot leak in.', (0, -.62, .3), 1):
            lathe([(0, 0), (.0, .06), (.03, .085), (.075, .095), (.08, .1), (.08, .09), (.035, .078), (.006, .055), (.006, 0)], 'glass', (0, -.28, .76), 'y', 40, ch=0, scale=(1.18, 1)); torus((0, -.2, .76), 'y', .1, .012, 'rubber', 40, 10); cy(-.3, -.27, .035, 'dark', 0, .655, seg=26)
            [pipe([(s * .09, -.2, .76 + z), (s * .1, -.12, .78 + z * 1.2), (s * .02, -.03, .8 + z)], .005, 'strap', .04, 6) for s in (-1, 1) for z in (-.05, .05)]
@model('breathing_apparatus', 'Breathing apparatus', GROUP)
def breathing_apparatus(): ba_set()

@model('firefighter_outfit', "Firefighter's outfit", GROUP)
def firefighter_outfit():
    with part('Stand', 'The outfit hangs ready to wear in its own marked locker.', (0, .9, 0), 9): cz(0, .03, .3, 'dark', seg=40); cz(.03, 1.5, .02, 'steel', seg=14); ball((0, 0, 1.68), .098, 'wood', 24, 1.2); cz(1.42, 1.6, .045, 'wood', seg=18)
    with part('Trousers', 'Layers that keep heat and steam away from the skin.', (0, 0, -.12), 7): lathe([(-.03, 0), (-.03, .14), (.1, .165), (.16, .16), (.16, 0)], 'turnout', (0, 0, .84), 'z', 36, ch=0, scale=(.7, 1)); [cyl((s * .085, 0, .9), (s * .125, .0, .24), .1, 'turnout', r2=.085, seg=26) for s in (-1, 1)]; [band(.36, .42, .088, 'lime', (s * .118, 0)) for s in (-1, 1)]; [band(.38, .4, .09, 'reflex', (s * .118, 0)) for s in (-1, 1)]
    arm = [((s * .22, 0, 1.4), (s * .34, -.02, 1.14), (s * .37, -.13, .92)) for s in (-1, 1)]
    with part('Jacket', 'The outside is water-resistant.', (0, 0, .28), 6):
        lathe([(0, .2), (0, .215), (.25, .2), (.42, .235), (.52, .22), (.6, .1), (.58, .09), (.5, .2), (.42, .22), (.25, .185)], 'turnout', (0, 0, .92), 'z', 40, ch=0, scale=(.7, 1))
        for a, b, c in arm: cyl(a, b, .08, 'turnout', r2=.07, seg=22); cyl(b, c, .07, 'turnout', r2=.064, seg=22); ball(b, .07, 'turnout', 18); ball(a, .081, 'turnout', 18)
        lathe([(0, .1), (0, .115), (.07, .105), (.07, .092)], 'turnout', (0, 0, 1.5), 'z', 30, ch=0)
    with part('Reflecting bands', 'Shine back in the light of a lamp.', (0, -.35, .28), 5): [lathe([(0, .213 + .009 * k), (0, .22 + .009 * k), (.06, .217 + .013 * k), (.06, .21 + .013 * k)], 'lime', (0, 0, .97 + .27 * k), 'z', 44, ch=0, scale=(.7, 1)) for k in (0, 1)]; [lathe([(0, .216 + .012 * k), (0, .2225 + .012 * k), (.022, .2215 + .013 * k), (.022, .214 + .013 * k)], 'reflex', (0, 0, .99 + .27 * k), 'z', 44, ch=0, scale=(.7, 1)) for k in (0, 1)]
    with part('Helmet', 'Hard shell with a neck cloth.', (0, 0, .72), 3): lathe([(0, .13), (0, .175), (.012, .175), (.03, .14), (.1, .11), (.145, .0), (.135, 0), (.09, .1), (.025, .13)], 'yellow', (0, 0, 1.74), 'z', 40, ch=0); bx(-.01, .01, -.13, .13, 1.85, 1.885, 'yellow', .006); lathe([(0, .125), (0, .13), (.19, .14), (.19, .135)], 'turnout', (0, 0, 1.56), 'z', 34, -75, 75, ch=0)
    with part('Visor', 'Gold-coloured, to throw the heat back.', (0, -.42, .72), 2): lathe([(0, .135), (0, .139), (.17, .15), (.17, .146)], 'visor', (0, 0, 1.6), 'z', 26, 120, 240, ch=0)
    with part('Gloves', 'Protect against heat and cuts.', order=4, inst=[(-.375, 0, 0), (.375, 0, 0)], exi=lambda i: ((-.3, -.15, -.1), (.3, -.15, -.1))[i]): cyl((0, -.13, .93), (0, -.16, .8), .066, 'foam', r2=.055, seg=22); box((0, -.17, .76), (.05, .1, .12), 'foam', .02); [box((0, -.205 + .024 * k, .68), (.024, .02, .08), 'foam', .008) for k in range(4)]
    with part('Boots', 'Rubber that does not conduct electricity.', order=5, inst=[(-.125, 0, 0), (.125, 0, 0)], exi=lambda i: (0, -.35, -.25)): cz(.05, .33, .072, 'rubber', seg=24, r2=.088); box((0, -.075, .075), (.125, .32, .12), 'rubber', .04); bx(-.064, .064, -.24, .09, .03, .05, 'cyellow', .006)
    with part('Breathing apparatus', 'Air for the work inside the smoke. It has a model of its own.', (0, .55, .1), 5): lathe([(0, 0), (0, .03), (.05, .075), (.42, .075), (.48, .05), (.5, .02), (.5, 0)], 'yellow', (0, .25, .96), 'z', 36, ch=0); bx(-.11, .11, .155, .175, .95, 1.5, 'plastic', .01); cz(.9, .96, .017, 'brass', 0, .25, seg=14); [sweep(fillet([(s * .1, .16, 1.42), (s * .1, .05, 1.53), (s * .1, -.1, 1.47), (s * .1, -.165, 1.3), (s * .12, -.15, 1.08), (s * .16, .0, 1.02), (s * .1, .16, 1.02)], .05, 4, False), rect(.045, .012), 'strap', up=(1, 0, 0)) for s in (-1, 1)]
    with part('Safety lamp', 'Safe to use where there may be gas.', (.42, -.45, .1), 2): cy(-.23, -.17, .03, 'cyellow', .15, 1.2, seg=26); cy(-.235, -.23, .024, 'lens_w', .15, 1.2, seg=24); bx(.125, .175, -.18, -.15, 1.13, 1.2, 'black', .005)
    with part('Axe', 'With an insulated handle.', (-.62, -.3, -.1), 2): cyl((-.27, -.06, .62), (-.27, -.06, 1.02), .013, 'wood', seg=14); prism([(-.3, .97), (-.38, .93), (-.385, 1.04), (-.3, 1.01)], -.068, -.052, 'steel', 'y'); prism([(-.27, .975), (-.18, .985), (-.27, 1.005)], -.068, -.052, 'steel', 'y'); cyl((-.27, -.06, .62), (-.27, -.06, .78), .017, 'rubber', seg=14)
    with part('Lifeline', 'Fire-proof rope with a hook. The person outside feels every pull.', (.5, -.2, -.2), 3): pipe(helix((.2, -.16, .78), '-z', .07, .013, 9, 20), .006, 'hose', 0, 8); torus((.2, -.16, .84), 'y', .025, .005, 'steel', 22, 6); cz(.775, .82, .004, 'steel', .2, -.16, seg=8)

@model('escape_breathing_set', 'Escape breathing set', GROUP)
def escape_breathing_set():
    with part('Bag', 'Orange, and hung where everyone can see it.', (0, .3, -.05), 8): shell_bag(.17, .1, .36)
    with part('Flap', 'Opens with one pull.', (0, .05, .36), 7): prism([(-.105, .355), (.0, .385), (.105, .355), (.105, .345), (.0, .375), (-.105, .345)], -.172, .172, 'suit', 'x'); bx(-.03, .03, -.112, -.106, .3, .355, 'cyellow', .003)
    with part('Air cylinder', 'Only for getting out. It is never used for fighting a fire.', (-.3, 0, 0), 5): lathe([(0, 0), (0, .025), (.03, .045), (.22, .045), (.255, .03), (.265, .012), (.265, 0)], 'yellow', (-.09, .03, .03), 'z', 34, ch=0); band(.12, .16, .046, 'black', (-.09, .03))
    with part('Valve', 'Opens by itself when the bag is opened.', (-.3, 0, .14), 4): cz(.29, .325, .013, 'brass', -.09, .03, seg=16); cx(-.09, -.05, .009, 'brass', y=.03, z=.31, seg=12); cx(-.135, -.09, .014, 'dark', y=.03, z=.31, seg=16)
    with part('Pull pin', 'Comes out with the flap and starts the air.', (-.42, -.1, .22), 2): cx(-.17, -.135, .0025, 'steel', y=.03, z=.31, seg=8); torus((-.183, .03, .31), 'y', .014, .0025, 'cred', 20, 6)
    with part('Pressure gauge', 'Green means ready.', (-.3, -.22, .12), 3): gauge((-.09, .01, .31), '-y', .017)
    with part('Air hose', 'Leads the air into the hood.', (-.05, -.16, .1), 3): pipe([(-.05, .03, .31), (0, .03, .33), (.04, .02, .28), (.06, .0, .2)], .006, 'rubber', .03, 10)
    with part('Hood', 'Fits over glasses and a beard. It is pulled over the head.', (.32, -.1, .12), 1): lathe([(0, .055), (0, .06), (.03, .105), (.13, .115), (.21, .085), (.24, 0), (.236, 0), (.206, .081), (.13, .111), (.03, .101)], 'lime', (.06, .0, .06), 'z', 40, ch=0, scale=(.62, .85))
    with part('Window', 'Clear and wide.', (.32, -.3, .12), 0): lathe([(0, .117), (0, .12), (.11, .12), (.11, .117)], 'glass', (.06, .0, .1), 'z', 26, 110, 250, ch=0, scale=(.62, .85))
    with part('Neck seal', 'Rubber. It keeps the smoke out.', (.32, -.1, -.08), 2): lathe([(0, .035), (0, .06), (.006, .06), (.006, .035)], 'rubber', (.06, 0, .056), 'z', 36, scale=(.62, .85))
    with part('Instructions', 'Short and clear.', (0, -.42, 0), 1): decal((0, -.1012, .17), '-y', .24, .12, 'text:ESCAPE SET/PULL TO OPEN')
def shell_bag(w, d, h):
    bx(-w, w, d - .006, d, 0, h, 'suit', .004); bx(-w, w, -d, -d + .006, 0, h - .013, 'suit', .004); [bx(s * w - .003, s * w + .003, -d, d, 0, h - .015, 'suit', .002) for s in (-1, 1)]; bx(-w, w, -d, d, 0, .008, 'suit', .004)
    pipe([(-.07, d + .002, h - .02), (-.07, d + .01, h + .06), (.07, d + .01, h + .06), (.07, d + .002, h - .02)], .009, 'strap', .04, 8)

@model('escape_route_light', 'Escape route light', GROUP)
def escape_route_light():
    with part('Back plate', 'Bolted above the door.', (0, .16, .0), 8): bx(-.24, .24, .05, .056, .0, .2, 'galv', .003); [cy(.04, .05, .006, 'steel', x, .1, seg=10) for x in (-.21, .21)]
    with part('Housing', 'Keeps water out.', (0, .06, 0), 7): frame_box(-.24, .24, -.01, .05, .0, .2, 'wplastic', .005)
    with part('Battery', 'Keeps the lamp lit when every other supply has failed.', (-.3, -.05, .12), 5): [cx(-.21 + .062 * k, -.152 + .062 * k, .013, 'cgreen', y=.032, z=.03, seg=18) for k in range(5)]; bx(-.215, .1, .02, .044, .015, .02, 'black', .001)
    with part('Charger board', 'Charges the battery and switches over in a blink.', (.3, -.05, .12), 5): bx(.115, .22, .035, .038, .015, .06, 'pcb', 0); [bx(.125 + .03 * k, .145 + .03 * k, .026, .035, .02, .05, 'plastic', .001) for k in range(3)]
    with part('LED strips', 'Use little power, so the battery lasts long.', (0, -.1, .17), 4): [bx(-.2, .2, .022, .026, z, z + .012, 'alu', 0) for z in (.09, .16)]; [bx(-.19 + .042 * k, -.18 + .042 * k, .019, .022, z + .002, z + .01, 'lens_w', 0) for k in range(10) for z in (.09, .16)]
    with part('Sign', 'Green and white. The arrow shows the way to the muster station.', (0, -.2, 0), 2): decal((0, -.0125, .1), '-y', .44, .165, 'exit'); bx(-.235, .235, -.012, -.01, .008, .192, 'wplastic', .001)
    with part('Front frame', 'Holds the sign, with a rubber seal behind it.', (0, -.32, 0), 1): prism(rrect(.49, .21, .012, 0, .1), -.022, -.012, 'gplastic', 'y', [rrect(.44, .165, .006, 0, .1)])
    with part('Test button', 'Cuts the supply for a moment, to check the battery.', (.12, -.12, -.12), 2): cz(-.012, .002, .007, 'cred', .19, .02, seg=16); cz(-.006, .002, .004, 'lens_g', .165, .02, seg=12)
    with part('Cable', 'From the emergency switchboard.', (.12, .06, .16), 6): gland((.17, .02, .2), 'z', .01, 'brass', 'cblack', .07)

# ---------- lifeboat with its launching gear
L = 4.7
def _beam(t): return 1.62 * max(0, 1 - abs(t) ** (3.0 if t > 0 else 5.5)) ** (.62 if t > 0 else .5) + .03
_keel = lambda t: .95 + (.62 * t ** 4 if t > 0 else .3 * t ** 4)
_gun = lambda t: 2.2 + .22 * t * t
_roof = lambda t: _gun(t) + .05 + 1.32 * max(0, 1 - abs(t) ** 3.4) ** .55
TS = [-1, -.985, -.94, -.86, -.72, -.5, -.25, 0, .25, .45, .62, .76, .87, .95, .985, 1]
def _side(t, z): return _beam(t) * (1 - ((z - _gun(t)) / (_roof(t) - _gun(t))) ** 2.8) ** (1 / 2.8)
def shell_loft(top, mat, wall=.05):
    """Half of the boat as a hollow shell, so that the inside shows when the parts move apart."""
    loops = []
    for t in TS:
        b, g = _beam(t), _gun(t); far = _roof(t) if top else _keel(t); p = 2.8 if top else 2.3; k = 1 if top else -1
        loops.append(superloop(t * L, b, g, far, p, 0) + superloop(t * L, max(.005, b - wall), g, g + k * max(.005, abs(far - g) - wall), p, 0)[::-1])
    loft(loops, mat)
@model('lifeboat_davit', 'Lifeboat with launching gear', GROUP)
def lifeboat_davit():
    with part('Hull', 'Strong plastic with foam inside. The boat floats even when it is full of water.', (0, 0, 0), 9):
        shell_loft(False, 'boat')
        for s in (-1, 1):
            sweep([(t * L, s * (_beam(t) + .03), _gun(t)) for t in TS], rect(.2, .13), 'bitt', up=(0, 0, 1))
            for i in range(9): a, b = -.8 + i * .172, -.8 + (i + 1) * .172; pipe([(L * (a + (b - a) * j / 6), s * (_beam(a + (b - a) * j / 6) + .1), _gun(a) - .06 - .3 * (1 - (j / 3 - 1) ** 2)) for j in range(7)], .022, 'tapew', 0, 6)
            for t in (-.42, .42): pipe([(t * L, s * (_beam(t) + .12), _gun(t)), (t * L, s * (_beam(t) + .02), 1.75), (t * L, s * _beam(t) * .72, 1.25)], .055, 'bitt', 0, 8)
    with part('Canopy', 'Closed all round. It keeps wind, waves and heat out, and helps the boat to turn upright again.', (0, 0, 2.6), 2):
        shell_loft(True, 'boat')
        for s in (-1, 1):
            for t in (.14, .3, .46, -.72):
                z = 2.75; y = _side(t, z); lean = math.degrees(math.atan2(y - _side(t, z + .2), .2))
                with at(t * L, s * y, z, rx=s * lean, rz=s * math.degrees(math.atan2(_side(t + .03, z) - _side(t - .03, z), .06 * L))): prism(rrect(.42, .26, .09), -.03, .03, 'pane')
            for t in (-.55, -.3, .02, .22, .38, .54, .7):
                z = 3.12 if abs(t) < .6 else 2.95; y = _side(t, z); lean = math.degrees(math.atan2(_side(t, z - .08) - _side(t, z + .08), .16))
                with at(t * L, s * y, z, rx=s * lean): bx(-.17, .17, -.02, .02, -.05, .05, 'tapew')
    with part('Hatches', 'Closed from the inside when everyone is on board.', (0, -.7, 2.6), 1):
        for s in (-1, 1):
            z = 2.72; y = _side(-.12, z); lean = math.degrees(math.atan2(y - _side(-.12, z + .25), .25))
            with at(-.12 * L, s * y, z, rx=s * lean): prism(rrect(1.15, .84, .16), -.05, .05, 'boatdark'); prism(rrect(.98, .67, .12), -.075, .075, 'boat'); bx(-.3, .3, -.11, .11, -.03, .03, 'tapew')
    with part('Steering position', 'The person at the wheel can see all round.', (0, 0, 3.5), 1):
        x = -2.75; prism(rrect(1.6, 1.5, .32, x), 3.1, 3.62, 'boat', 'z'); prism(rrect(1.5, 1.4, .3, x), 3.62, 3.98, 'pane', 'z'); prism(rrect(1.64, 1.54, .34, x), 3.98, 4.1, 'boat', 'z')
        for a in (-1, 1):
            for b in (-1, 1): bx(x + a * .66 - .06, x + a * .66 + .06, b * .62 - .06, b * .62 + .06, 3.6, 4.0, 'boat')
        cyl((x - .3, 0, 4.1), (x - .3, 0, 5.0), .025, 'tapew', seg=8); ball((x + .3, 0, 4.18), .09, 'lens_w', 10)
    with part('Seats and belts', 'Everybody sits strapped in, along the sides and in the middle.', (0, 0, 1.45), 4):
        [bx(-3.0, 2.9, s * 1.05 - .24, s * 1.05 + .24, 1.86, 1.94, 'seat', .02) for s in (-1, 1)]; bx(-1.6, 2.9, -.3, .3, 1.86, 1.94, 'seat', .02); bx(-1.6, 2.9, -.05, .05, 1.94, 2.4, 'seat', .02)
        [bx(-2.8 + .5 * i, -2.74 + .5 * i, s * 1.05 - .22, s * 1.05 + .22, 1.942, 1.95, 'cred', 0) for i in range(12) for s in (-1, 1)]; [bx(-1.4 + .5 * i, -1.34 + .5 * i, -.28, .28, 1.942, 1.95, 'cred', 0) for i in range(9)]
        [bx(x - .04, x + .04, s * 1.05 - .2, s * 1.05 + .2, 1.35, 1.86, 'gplastic', .01) for x in (-2.6, -1.2, .2, 1.6, 2.6) for s in (-1, 1)]
    with part('Engine', 'A diesel engine that can be started by hand or by battery, also in cold weather.', (-1.1, 0, .75), 5):
        bx(-3.5, -2.6, -.27, .27, 1.4, 1.75, 'castgreen', .03); [cz(1.75, 1.98, .1, 'castgreen', -3.32 + .27 * i, 0, seg=20) for i in range(3)]; cx(-2.6, -2.5, .22, 'castdark', z=1.55, seg=30); cx(-3.7, -3.5, .13, 'castgreen', z=1.45, seg=24); [pipe([(-3.32 + .27 * i, .1, 1.9), (-3.32 + .27 * i, .3, 1.9), (-3.6, .3, 1.9)], .035, 'hot', .06, 10) for i in range(3)]
    with part('Propeller and rudder', 'The ring protects people in the water.', (-1.3, 0, 0), 6):
        cx(-5.05, -4.75, .36, 'bitt', z=1.35, ri=.31, seg=30); cx(-5.1, -3.7, .04, 'steel', z=1.35, seg=16)
        for i in range(3):
            with at(-4.9, 0, 1.35, rx=120 * i):
                with at(0, 0, 0, rz=35): bx(-.02, .02, -.09, .09, .04, .3, 'bronze')
        prism([(-5.4, 1.0), (-5.12, .98), (-5.12, 1.75), (-5.35, 1.7)], -.025, .025, 'bitt')
    with part('Lifting hooks', 'Both let go at the same moment, when the boat is afloat.', order=3, inst=[(-3.62, 0, 0), (3.62, 0, 0)], exi=lambda i: (0, 0, 1.75)): z = _roof(.77); cz(z - .5, z + .12, .1, 'steel', seg=20); torus((0, 0, z + .24), 'y', .12, .04, 'steel', 24, 8); bx(-.12, .12, -.05, .05, z + .0, z + .14, 'cred', .01)
    with part('Emergency store', 'Water, food, first aid, flares and a radar transponder.', (1.4, 0, .9), 5): bx(3.0, 3.6, -.4, .4, 1.75, 2.1, 'cyellow', .03); bx(3.1, 3.3, -.3, -.05, 2.1, 2.25, 'white', .02); bx(3.18, 3.22, -.21, -.14, 2.25, 2.252, 'cred', 0); bx(3.15, 3.25, -.19, -.16, 2.25, 2.252, 'cred', 0)
    X = 3.62; hz = _roof(.77)
    with part('Davit frames', 'Welded to the deck.', order=8, inst=[(-X, 0, 0), (X, 0, 0)], exi=lambda i: (0, 2.0, -.2)): sweep(fillet([(0, 1.95, .1), (0, 1.95, 4.1)], .7, 5, False), rect(.22, .34), 'white', up=(1, 0, 0)); bx(-.3, .3, 1.6, 2.3, 0, .16, 'white', .01); bx(-.12, .12, -1.5, 2.1, .06, .34, 'white', .01)
    with part('Davit arms', 'Swing the boat out over the side. Its own weight does the work, so no engine is needed.', order=7, inst=[(-X, 0, 0), (X, 0, 0)], exi=lambda i: (0, 1.5, 1.4)): sweep(fillet([(0, 1.95, 4.1), (0, 1.35, 4.95), (0, -.12, 4.95)], .7, 5, False), rect(.22, .34), 'white', up=(1, 0, 0)); cx(-.16, .16, .13, 'steel', y=1.95, z=4.05, seg=22)
    with part('Cradles', 'Carry the boat at sea.', order=7, inst=[(-X, 0, 0), (X, 0, 0)], exi=lambda i: (0, 0, -.9)): [prism([(y - .14, .34), (y + .14, .34), (y + .3 * (1 if y > 0 else -1) + .1, 1.42), (y + .3 * (1 if y > 0 else -1) - .1, 1.38)], -.1, .1, 'white', 'x') for y in (-1.0, 1.0)]; bx(-.1, .1, -.9, .9, .84, .98, 'bitt', .01)
    with part('Wire ropes', 'Run from the winch over the pulleys to the hooks.', (0, .6, 2.2), 6): [(cz(hz + .55, 4.6, .022, 'steel', s * X, y, seg=8), 0) for s in (-1, 1) for y in (-.12, .12)]; [pipe([(s * X, .15, 4.95), (s * X, 1.4, 5.12), (s * X, 2.2, 4.3), (s * X * .5, 2.2, 1.0), (s * .5, 2.1, .9)], .02, 'steel', .2, 8) for s in (-1, 1)]
    with part('Pulleys', 'Turn the ropes and share the load.', order=5, inst=[(-X, 0, 0), (X, 0, 0)], exi=lambda i: (0, -.5, 2.2)): cx(-.07, .07, .19, 'yellow', y=0, z=hz + .5, seg=26); cx(-.09, .09, .24, 'yellow', y=0, z=4.72, seg=28)
    with part('Winch', 'Lowers the boat by its own weight, with a brake that holds when nobody touches it. A motor lifts it back.', (0, 1.6, -.3), 6): cx(-.9, .9, .26, 'green', y=2.1, z=.62); cx(.9, 1.7, .2, 'dgreen', y=2.1, z=.62); [cx(x - .03, x + .03, .4, 'green', y=2.1, z=.62) for x in (-.95, 0, .95)]; bx(-1.1, 1.8, 1.85, 2.35, 0, .18, 'dgreen', .01); cyl((-1.05, 2.1, .62), (-1.05, 2.6, 1.0), .025, 'red', seg=12)
    with part('Lashings', 'Straps that hold the boat at sea. They are let go first.', (0, -1.6, .3), 4):
        for x in (-3.3, 3.3):
            t = x / L; g, top = _gun(t), _roof(t); over = [(_side(t, g + (top - g) * k) + .03, g + (top - g) * k + .02) for k in (.12, .35, .6, .8, .93)]
            sweep([(x, -1.45, .3), (x, -_beam(t) - .11, g - .05)] + [(x, -y, z) for y, z in over] + [(x, 0, top + .03)] + [(x, y, z) for y, z in over[::-1]] + [(x, _beam(t) + .11, g - .05), (x, 1.75, .5)], rect(.08, .014), 'cyellow', up=(1, 0, 0)); bx(x - .05, x + .05, -1.5, -1.4, .16, .4, 'steel', .008); bx(x - .05, x + .05, 1.7, 1.8, .16, .55, 'steel', .008)
    with part('Tie bar', 'Keeps both arms in line.', (0, 2.0, .6), 8): cx(-X, X, .08, 'white', y=1.95, z=3.6, seg=18)

@model('liferaft', 'Liferaft', GROUP)
def liferaft():
    r, h = .34, .62
    with part('Cradle', 'Beside the rail, so that the raft can roll straight into the sea.', (0, 0, -.35), 9): [prism([(-.42, 0), (.42, 0), (.42, .06), (.3, .12), (.18, .2), (0, .24), (-.18, .2), (-.3, .12), (-.42, .06)], x - .03, x + .03, 'galv', 'x') for x in (-.38, .38)]; [bx(-.5, .5, y - .03, y + .03, 0, .05, 'galv', .004) for y in (-.34, .34)]
    with part('Lower half', 'The two halves burst apart when the raft fills with gas.', (0, 0, 0), 8): lathe([(0, 0), (0, r * .9), (.06, r), (1.24, r), (1.3, r * .9), (1.3, 0), (1.29, 0), (1.285, r * .87), (1.23, r - .015), (.07, r - .015), (.015, r * .87), (.01, 0)], 'wplastic', (-.65, 0, h - .06), 'x', 48, 90, 270, ch=0); [torus((x, 0, h - .06), 'x', r, .012, 'wplastic', 40, 8, 90, 270) for x in (-.45, -.22, .22, .45)]
    with part('Folded raft', 'Two rings of tube one above the other, a floor and a tent.', (0, 0, .5), 6): cx(-.52, .52, .25, 'raft', z=h - .06, seg=36); [torus((-.44 + .125 * i, 0, h - .06), 'x', .245, .02, 'raft' if i % 2 else 'black', 36, 8) for i in range(8)]
    with part('Gas cylinder', 'Fills the raft when the line is pulled.', (0, -.55, .35), 5): lathe([(0, 0), (0, .04), (.03, .06), (.5, .06), (.55, .03), (.57, .014), (.57, 0)], 'co2', (-.3, -.21, h - .22), 'x', 30, ch=0); cx(.27, .33, .018, 'brass', y=-.21, z=h - .22, seg=14)
    with part('Emergency pack', 'Water, food, flares, a repair kit and paddles.', (0, .6, .4), 5): bx(-.28, .28, .1, .27, h - .22, h + .0, 'cyellow', .03); bx(-.2, .2, .095, .1, h - .16, h - .06, 'white', 0)
    with part('Upper half', 'Rain-proof.', (0, 0, 1.05), 3): lathe([(0, 0), (0, r * .9), (.06, r), (1.24, r), (1.3, r * .9), (1.3, 0), (1.29, 0), (1.285, r * .87), (1.23, r - .015), (.07, r - .015), (.015, r * .87), (.01, 0)], 'wplastic', (-.65, 0, h - .05), 'x', 48, -90, 90, ch=0); [torus((x, 0, h - .05), 'x', r, .012, 'wplastic', 40, 8, -90, 90) for x in (-.45, -.22, .22, .45)]
    with part('Plate', 'Name of the maker, number of people and date of the last service.', (0, -.35, 1.05), 1): decal((0, -.262, .8), (0, -.76, .65), .4, .2, 'text:LIFERAFT/25 PERSONS')
    with part('Lashing straps', 'Hold the raft on its cradle.', order=2, inst=[(-.33, 0, 0), (.33, 0, 0)], exi=lambda i: (0, 0, 1.45)): sweep([(0, (r + .012) * math.sin(math.radians(a)), h - .055 + (r + .012) * math.cos(math.radians(a))) for a in range(-115, 116, 10)], rect(.045, .005), 'cblue', up=(1, 0, 0)); [cyl((0, s * .32, h - .2), (0, s * .36, .09), .008, 'steel', seg=8) for s in (-1, 1)]
    with part('Hydrostatic release', 'If the ship sinks, the water pressure makes it cut the straps. The raft then floats up by itself.', (0, -.55, -.12), 1): cy(-.44, -.38, .05, 'gplastic', 0, .12, seg=30); cy(-.45, -.44, .03, 'cred', 0, .12, seg=26); bx(-.02, .02, -.46, -.36, .05, .08, 'steel', .003); pipe([(0, -.41, .17), (0, -.4, .28), (-.33, -.37, .3)], .006, 'hose', .04, 8); pipe([(0, -.41, .17), (.02, -.4, .28), (.33, -.37, .3)], .006, 'hose', .04, 8)
    with part('Painter', 'The long line to the ship. Pulling it opens the raft.', (.75, -.2, .1), 2): pipe([(.62, -.1, h - .1), (.72, -.2, h - .16), (.72, -.36, .35), (.5, -.42, .14), (.1, -.42, .1)], .008, 'cyellow', .06, 8)

def torso(z0, z1, a, b, mat): lathe([(0, a - .03), (0, a), (z1 - z0, b), (z1 - z0, b - .03)], mat, (0, 0, z0), 'z', 40, ch=0, scale=(.68, 1))
@model('lifejacket', 'Lifejacket', GROUP)
def lifejacket():
    with part('Stand', 'Shows how the jacket is worn.', (0, .55, -.1), 9): cz(0, .02, .2, 'dark', seg=36); cz(.02, .85, .018, 'steel', seg=14); lathe([(0, 0), (0, .15), (.2, .17), (.35, .19), (.42, .16), (.48, .06), (.56, .055), (.56, 0)], 'wood', (0, 0, .4), 'z', 36, ch=0, scale=(.55, 1)); ball((0, 0, 1.08), .1, 'wood', 26, 1.2)
    with part('Front foam', 'Most of the foam lies on the chest. It turns the wearer on the back, with the mouth clear of the water.', order=5, inst=[(-.095, 0, 0), (.095, 0, 0)], exi=lambda i: ((-.24, -.34, 0), (.24, -.34, 0))[i]): box((0, -.165, .62), (.165, .09, .42), 'foam', .03)
    with part('Front cover', 'Bright orange, easy to see from far away.', order=3, inst=[(-.095, 0, 0), (.095, 0, 0)], exi=lambda i: ((-.14, -.62, 0), (.14, -.62, 0))[i]): prism(rrect(.186, .45, .04, 0, .62), -.222, -.105, 'suit', 'y'); bx(-.075, .075, -.224, -.222, .5, .505, 'boatdark', 0)
    with part('Collar', 'Holds the head up.', (0, .12, .38), 4): sweep([(.1, -.155, .82)] + [(.135 * math.sin(math.radians(a)), .02 - .13 * math.cos(math.radians(a)), .885 + .035 * (1 - math.cos(math.radians(a)))) for a in range(52, 309, 12)] + [(-.1, -.155, .82)], rrect(.075, .1, .03), 'suit', up=(0, -.3, 1))
    with part('Back panel', 'Thinner than the front.', (0, .42, 0), 5): prism(rrect(.32, .32, .05, 0, .66), .11, .165, 'suit', 'y')
    with part('Reflecting tape', 'Shines in the beam of a searchlight.', (0, -.85, .1), 2): [bx(x - .06, x + .06, -.2265, -.2225, z, z + .05, 'reflex', .001) for x in (-.095, .095) for z in (.76, .56)]
    with part('Belt', 'Goes round the body and closes with one click.', (0, -.95, -.12), 1): sweep([(.215 * math.sin(math.radians(a)), -.03 - .2 * math.cos(math.radians(a)), .5) for a in range(0, 360, 10)], rect(.04, .005), 'strap', True, up=(0, 0, 1)); bx(-.035, .035, -.245, -.226, .478, .522, 'dark', .005)
    with part('Light', 'Lights up in the water and shows the rescuers where to look.', (-.3, -.75, .28), 1): cz(.8, .86, .013, 'lens_w', -.15, -.235, seg=18); bx(-.17, -.13, -.248, -.222, .74, .8, 'cyellow', .004)
    with part('Whistle', 'Louder than a shout, and less tiring.', (.3, -.75, .12), 1): bx(.12, .165, -.24, -.225, .69, .708, 'cyellow', .004); cy(-.243, -.222, .012, 'cyellow', .165, .7, seg=20); pipe([(.12, -.23, .7), (.1, -.235, .74), (.13, -.226, .8)], .002, 'hose', .02, 6)
    with part('Lifting loop', 'For pulling the person out of the water.', (0, -.55, .42), 2): pipe([(-.03, -.2, .83), (-.03, -.24, .9), (.03, -.24, .9), (.03, -.2, .83)], .007, 'strap', .02, 8)
    with part('Buddy line', 'Ties two people together, so that they do not drift apart.', (.35, -.45, -.2), 2): pipe(helix((.2, -.2, .47), '-z', .03, .012, 6, 16), .004, 'cyellow', 0, 6); torus((.2, -.2, .37), 'y', .016, .003, 'steel', 18, 6)

@model('immersion_suit', 'Immersion suit', GROUP)
def immersion_suit():
    with part('Suit', 'One piece of thick foam rubber. It keeps the body warm and dry in cold water.', (0, 0, 0), 8):
        lathe([(-.05, 0), (-.05, .16), (.1, .19), (.3, .185), (.46, .225), (.56, .21), (.64, .1), (.64, 0)], 'suit', (0, 0, .9), 'z', 44, ch=0, scale=(.7, 1))
        for s in (-1, 1):
            cyl((s * .1, 0, .95), (s * .14, 0, .16), .115, 'suit', r2=.09, seg=28); a, b, c = (s * .21, 0, 1.4), (s * .36, -.01, 1.14), (s * .43, -.05, .9); cyl(a, b, .088, 'suit', r2=.074, seg=24); cyl(b, c, .074, 'suit', r2=.062, seg=24); ball(a, .09, 'suit', 20); ball(b, .075, 'suit', 18)
        torus((0, 0, 1.5), 'z', .1, .03, 'suit', 34, 10)
    with part('Hood', 'Leaves only the face open.', (0, 0, .5), 5): lathe([(0, .115), (0, .13), (.12, .142), (.22, .115), (.28, 0), (.272, 0), (.215, .105), (.12, .128)], 'suit', (0, 0, 1.52), 'z', 40, 232, 488, ch=0)
    with part('Head of the dummy', 'Only to fill the hood.', (0, .55, .5), 7): ball((0, 0, 1.655), .1, 'wood', 26, 1.2)
    with part('Face flap', 'Closes over the mouth against spray.', (.25, -.45, .4), 3): lathe([(0, .137), (0, .145), (.07, .15), (.07, .142)], 'suit', (0, 0, 1.53), 'z', 26, 130, 230, ch=0)
    with part('Zip', 'Watertight, pulled up to the chin.', (0, -.45, 0), 3): sweep([(0, -.137, .92), (0, -.14, 1.1), (0, -.135, 1.2), (0, -.16, 1.36), (0, -.152, 1.46), (0, -.118, 1.53)], rect(.035, .012), 'dark', up=(1, 0, 0)); pipe([(0, -.13, 1.53), (0, -.15, 1.47), (0, -.165, 1.44)], .004, 'cyellow', .02, 6)
    with part('Gloves', 'Part of the suit, or tucked into the sleeves.', order=4, inst=[(-.437, 0, 0), (.437, 0, 0)], exi=lambda i: ((-.32, -.1, -.1), (.32, -.1, -.1))[i]): cz(.83, .92, .055, 'black', 0, -.055, r2=.066, seg=24); box((0, -.06, .79), (.055, .1, .11), 'black', .022); [box((0, -.096 + .024 * k, .705), (.024, .021, .08), 'black', .008) for k in range(4)]; box((0, -.12, .78), (.026, .03, .07), 'black', .01)
    with part('Boots', 'With a rough sole.', order=4, inst=[(-.14, 0, 0), (.14, 0, 0)], exi=lambda i: (0, -.25, -.3)): cz(.06, .22, .09, 'black', seg=26, r2=.094); box((0, -.075, .075), (.14, .34, .11), 'black', .04); bx(-.072, .072, -.25, .1, .0, .025, 'rubber', .006)
    with part('Leg straps', 'Squeeze the air out of the legs.', order=5, inst=[(-.128, 0, 0), (.128, 0, 0)], exi=lambda i: ((-.25, -.3, 0), (.25, -.3, 0))[i]): band(.36, .39, .099, 'strap'); bx(-.02, .02, -.112, -.1, .355, .395, 'dark', .003)
    with part('Reflecting tape', 'On the arms, the chest and the back.', (0, -.65, .1), 2): [bx(s * .1 - .06, s * .1 + .06, -.162, -.148, 1.28, 1.33, 'reflex', .002) for s in (-1, 1)]; [band(1.2, 1.25, .083, 'reflex', (s * .325, -.006)) for s in (-1, 1)]
    with part('Light', 'Starts in the water.', (-.35, -.6, .2), 1): bx(-.17, -.13, -.17, -.145, 1.36, 1.42, 'cyellow', .004); cz(1.42, 1.47, .012, 'lens_w', -.15, -.16, seg=18)
    with part('Whistle', 'On a short cord.', (.35, -.6, .15), 1): bx(.12, .165, -.17, -.155, 1.38, 1.398, 'cyellow', .004); cy(-.172, -.152, .012, 'cyellow', .165, 1.39, seg=20)
    with part('Buddy line', 'Ties two people together.', (.4, -.55, -.1), 2): pipe(helix((.1, -.165, 1.08), '-z', .03, .012, 5, 16), .004, 'cyellow', 0, 6); torus((.1, -.165, .99), 'y', .016, .003, 'steel', 18, 6)

@model('lifebuoy', 'Lifebuoy with light and smoke signal', GROUP)
def lifebuoy():
    o = (0, -.06, .62); R, r = .295, .075
    with part('Rack', 'Never locked. The ring lifts straight out.', (0, .3, 0), 8): bx(-.3, .3, .03, .036, .2, 1.0, 'galv', .003); [bx(x - .02, x + .02, -.16, .03, .2, .206, 'galv', .002) for x in (-.14, .14)]; [bx(x - .02, x + .02, -.166, -.16, .2, .32, 'galv', .002) for x in (-.14, .14)]
    with part('Ring', 'Foam in a hard orange skin. It carries a person without any air inside.', (0, 0, 0), 6): torus(o, 'y', R, r, 'suit', 60, 20)
    with part('Reflecting bands', 'Four of them, seen in the beam of a searchlight.', (0, -.25, 0), 4): [torus(o, 'y', R, r + .002, 'reflex', 60, 20, a - 9, a + 9) for a in (45, 135, 225, 315)]
    with part('Grab line', 'Something to hold on to, all the way round.', (0, -.4, 0), 3):
        for k in range(4): pipe([(o[0] + (R + r * (1.06 + .24 * math.sin(PI * j / 8))) * math.sin(math.radians(45 + 90 * k + 90 * j / 8)), o[1], o[2] + (R + r * (1.06 + .24 * math.sin(PI * j / 8))) * math.cos(math.radians(45 + 90 * k + 90 * j / 8))) for j in range(9)], .008, 'hose', 0, 8)
    with part('Light', 'Hangs upside down in its holder. It turns over in the water and lights up by itself.', (.42, -.1, .0), 2): cz(.52, .7, .03, 'cyellow', .48, -.02, seg=26); lathe([(0, .028), (.05, .024), (.075, 0), (0, 0)], 'lens_w', (.48, -.02, .52), '-z', 26, ch=0); cz(.7, .72, .034, 'dark', .48, -.02, seg=26); bx(.44, .52, .015, .03, .5, .72, 'galv', .003); pipe([(.48, -.02, .72), (.42, -.04, .82), (.3, -.06, .84)], .004, 'hose', .04, 6)
    with part('Smoke signal', 'On the bridge wings. Orange smoke marks the place by day.', (-.42, -.1, 0), 2): cz(.42, .72, .05, 'cyellow', -.5, -.03, seg=30); cz(.72, .75, .053, 'cred', -.5, -.03, seg=30); band(.52, .56, .051, 'reflex', (-.5, -.03)); bx(-.56, -.44, .02, .03, .4, .76, 'galv', .003); pipe([(-.5, -.03, .75), (-.42, -.05, .86), (-.25, -.06, .82)], .004, 'hose', .04, 6)
    with part('Line', 'Some rings have a floating line, to pull the person back to the ship.', (0, -.1, -.38), 3): [torus((0, -.06, .1), 'y', .06 + .012 * (k % 3), .006, 'cyellow', 34, 8) for k in range(3)]; [torus((0, -.045 - .012 * k, .1), 'y', .075, .006, 'cyellow', 34, 8) for k in range(5)]; bx(-.09, .09, .02, .03, .0, .2, 'galv', .003); cy(-.12, .02, .01, 'galv', 0, .16, seg=10)
    with part("Ship's name", 'The name of the ship and its home port are painted on the ring.', (0, -.55, 0), 1): decal((0, -.137, .62 - R), '-y', .2, .06, 'text:GCC')
