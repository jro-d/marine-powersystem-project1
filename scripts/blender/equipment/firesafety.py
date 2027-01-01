"""Fire detection, fire fighting and lifesaving equipment. Front is -y, metres."""
import math
from common import *
from bridge import cable, frame_box, board
from deck import loft, superloop
import kit
import numpy as np
from figure import joints, shape, boots, surface, glove_pair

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
    with part('Ceiling plate', 'A piece of the ceiling. On board, the detector hangs from it and looks down.', (0, 0, .13), 8):
        prism(rect(.26, .26), .06, .066, 'white', 'z', [circ(.012, 16)]); cable([(0, 0, .065), (0, 0, .09), (.03, 0, .11), (.09, 0, .115)], .005, 'cred')
        [bolt((x, y, .06), '-z', .004) for x in (-.115, .115) for y in (-.115, .115)]
    with part('Base', 'Stays on the ceiling. The head turns out of it for cleaning and tests.', (0, 0, .075), 7):
        lathe([(0, .02), (0, .055), (-.014, .055), (-.014, .02)], 'wplastic', (0, 0, .06), 'z', 40); [bx(.034 * math.cos(a) - .007, .034 * math.cos(a) + .007, .034 * math.sin(a) - .004, .034 * math.sin(a) + .004, .043, .047, 'brass', .001) for a in (0, 2.09, 4.19)]
        [bolt((.044 * math.cos(q), .044 * math.sin(q), .046), '-z', .0025) for q in (.6, 2.7, 4.8)]; torus((0, 0, .047), 'z', .054, .0014, 'wplastic', 48, 6); [bx(-.0012, .0012, -.0565, -.054, .047, .058, 'black', 0)]
def round_board(z, r, ex):
    with part('Electronics', 'Every detector has its own address, so the panel knows which one has reacted.', ex, 5):
        cz(z, z + .003, r, 'pcb', seg=40)
        for i in range(7): a = 2 * PI * i / 7; bx(r * .62 * math.cos(a) - .005, r * .62 * math.cos(a) + .005, r * .62 * math.sin(a) - .004, r * .62 * math.sin(a) + .004, z + .003, z + .008, 'plastic', .001)
        [bx(r * .3 * math.cos(q) - .002, r * .3 * math.cos(q) + .002, r * .3 * math.sin(q) - .0012, r * .3 * math.sin(q) + .0012, z + .003, z + .005, 'silver', 0) for q in [PI * k / 6 for k in range(12)]]; cz(z + .003, z + .01, .0035, 'dsteel', 0, 0, seg=14); [cz(z + .003, z + .0036, .0016, 'silver', r * .88 * math.cos(q), r * .88 * math.sin(q), seg=8, ch=0) for q in [PI * k / 12 for k in range(24)]]
def band(z0, z1, r, mat='reflex', o=(0, 0), s=(1, 1), seg=36): lathe([(0, r), (0, r + .004), (z1 - z0, r + .004), (z1 - z0, r)], mat, (o[0], o[1], z0), 'z', seg, ch=0, scale=s)

@model('smoke_detector', 'Smoke detector', GROUP)
@ceiling
def smoke_detector():
    detector_base()
    round_board(.028, .045, (0, 0, .035))
    with part('Light source', 'Sends a beam of invisible light through the dark chamber.', (-.09, -.03, -.005), 4):
        cyl((-.032, -.012, .018), (-.02, -.006, .018), .004, 'lens_b', seg=16); bx(-.038, -.028, -.018, -.006, .012, .026, 'plastic', .001)
        [cyl((-.034, -.012 + d, .0125), (-.034, -.012 + d, .004), .0005, 'silver', seg=6) for d in (-.0015, .0015)]
    with part('Light receiver', 'Looks past the beam. It only sees light when smoke scatters it.', (.09, -.03, -.005), 4):
        cyl((.032, -.012, .018), (.02, -.006, .018), .004, 'lens_g', seg=16); bx(.028, .038, -.018, -.006, .012, .026, 'plastic', .001)
        [cyl((.034, -.012 + d, .0125), (.034, -.012 + d, .004), .0005, 'silver', seg=6) for d in (-.0015, .0015)]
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
        torus((0, 0, .046), 'z', .0522, .0012, 'wplastic', 52, 6); torus((0, 0, -.0044), 'z', .022, .0008, 'gplastic', 40, 5); decal((0, .016, -.0053), '-z', .018, .006, 'text:SMOKE')
    with part('Lamp', 'Blinks in normal service, and stays lit after an alarm.', (0, -.07, -.14), 0):
        ball((.0, -.03, .0005), .0035, 'lens_r', 14)
        torus((.0, -.03, .0008), 'z', .0042, .0008, 'gplastic', 20, 5)

@model('heat_detector', 'Heat detector', GROUP)
@ceiling
def heat_detector():
    detector_base()
    round_board(.03, .045, (0, 0, .035))
    with part('Body', 'Closed, so steam and dust cannot get in. That is why it suits galleys and workshops.', (0, 0, -.04), 4):
        lathe([(0, .014), (0, .03), (.02, .05), (.034, .053), (.034, .048), (.02, .044), (.004, .014)], 'wplastic', (0, 0, .012), 'z', 44)
        [torus((0, 0, z), 'z', r, .0009, 'gplastic', 48, 5) for z, r in ((.0325, .0502), (.045, .0532))]; [bx(.0515 * math.cos(q) - .001, .0515 * math.cos(q) + .001, .0515 * math.sin(q) - .001, .0515 * math.sin(q) + .001, .034, .045, 'wplastic', 0) for q in [2 * PI * k / 30 for k in range(30)]]
    with part('Heat sensor', 'Its electrical resistance falls as it gets warmer.', (0, 0, -.085), 3): ball((0, 0, -.006), .0055, 'black', 18, 1.3); [cyl((s * .002, 0, 0), (s * .003, 0, .028), .0006, 'copper', seg=6) for s in (-1, 1)]
    with part('Open cage', 'Protects the sensor, but lets the hot air through.', (0, 0, -.135), 1):
        for i in range(6): a = 2 * PI * i / 6; pipe([(.026 * math.cos(a), .026 * math.sin(a), .014), (.02 * math.cos(a), .02 * math.sin(a), -.008), (.004 * math.cos(a), .004 * math.sin(a), -.018)], .0018, 'wplastic', .006, 8)
        cz(-.02, -.016, .007, 'wplastic', seg=18); torus((0, 0, .013), 'z', .026, .0022, 'wplastic', 36, 8)
        torus((0, 0, -.004), 'z', .0195, .0013, 'wplastic', 36, 6)
    with part('Lamp', 'Shows which detector gave the alarm.', (0, -.09, -.06), 0):
        ball((0, -.041, .019), .0035, 'lens_r', 14)
        torus((0, -.0405, .0195), (0, -1, -.5), .0042, .0008, 'gplastic', 20, 5)

@model('flame_detector', 'Flame detector', GROUP)
def flame_detector():
    with part('Bracket', 'Lets the detector be aimed at the engines.', (0, .16, .08), 6):
        bx(-.05, .05, .14, .146, -.02, .13, 'stainless', .002); bx(-.02, .02, .06, .14, .1, .106, 'stainless', .002); [bolt((x, .14, z), '-y', .006) for x in (-.035, .035) for z in (0, .115)]; cz(.075, .1, .012, 'steel', 0, .075, seg=16)
        [prism([(.14, .1), (.1, .1), (.14, .06)], x - .0015, x + .0015, 'stainless', 'x', ch=0) for x in (-.018, .018)]; cz(.106, .112, .01, 'steel', 0, .075, seg=6)
    with part('Housing', 'Strong enough to hold back a spark, so it can be used near oil vapour.', (0, .0, 0), 8):
        lathe([(0, .036), (0, .058), (.1, .058), (.115, .045), (.115, 0), (.105, 0), (.105, .036)], 'castred', (0, 0, .03), 'y', 44); [torus((0, .02 + .02 * k, .03), 'y', .058, .003, 'castred', 44, 6) for k in range(4)]
        torus((0, .1, .03), 'y', .0575, .002, 'castred', 48, 6); cz(.085, .1, .011, 'castred', 0, .075, seg=20); bolt((.035, .115, .03), 'y', .005, 'brass')
    with part('Electronics', 'Compares the three sensors, and looks for the flicker of a flame.', (0, -0.1, 0), 5):
        bx(-.028, .028, .012, .095, .028, .031, 'pcb', 0); [bx(-.02 + .015 * k, -.01 + .015 * k, .03 + .02 * (k % 2), .045 + .02 * (k % 2), .031, .037, 'plastic', .001) for k in range(3)]
        [bx(-.024 + .008 * k, -.02 + .008 * k, .08, .09, .031, .034, 'silver', 0) for k in range(6)]; cz(.031, .039, .004, 'dsteel', .018, .07, seg=14)
    with part('Sensors', 'Each sees another colour of heat radiation. Together they tell a flame from sunlight or a hot engine.', order=4, inst=[(.02 * math.cos(a), 0, .02 * math.sin(a)) for a in (PI / 2, PI * 7 / 6, PI * 11 / 6)], exi=lambda i: (0, -.13, 0)):
        cy(-.004, .01, .0085, 'brass', 0, .03, seg=24); cy(-.0055, -.004, .006, 'cred', 0, .03, seg=20)
        torus((0, -.0035, .03), 'y', .0078, .001, 'brass', 24, 5); [cyl((d, .01, .03), (d, .02, .03), .0006, 'silver', seg=6) for d in (-.003, .003)]
    with part('Window', 'Sapphire glass. It must stay clean, or the detector is blind.', (0, -.2, 0), 3):
        cy(-.012, -.007, .036, 'glass', 0, .03, seg=40)
        torus((0, -.0065, .03), 'y', .036, .002, 'rubber', 44, 6)
    with part('Front ring', 'Holds the window tight.', (0, -.27, 0), 2):
        lathe([(0, .034), (0, .06), (.018, .06), (.018, .037), (.006, .037), (.006, .034)], 'stainless', (0, -.018, .03), 'y', 44); bolts((0, -.018, .03), '-y', .049, 6, .0035)
        torus((0, -.018, .03), 'y', .0585, .0016, 'stainless', 48, 6)
    with part('Test lamp', 'Shines on the window now and then, to check that it is clean.', (.0, -.33, .04), 1):
        bx(-.01, .01, -.03, -.016, .078, .094, 'stainless', .003); cz(.076, .078, .004, 'lens_w', 0, -.024, seg=12)
        [bolt((x, -.0285, .086), '-y', .002) for x in (-.006, .006)]
    with part('Cable gland', 'Watertight.', (0, .02, -.1), 5):
        gland((0, .06, -.028), '-z', .011, 'brass', 'cblack', .07)
        cz(-.034, -.026, .014, 'brass', 0, .06, seg=6)

@model('manual_call_point', 'Manual call point', GROUP)
def manual_call_point():
    with part('Wall box', 'Watertight, bolted to the wall.', (0, .13, 0), 7):
        frame_box(-.055, .055, 0, .05, 0, .11, 'red', .005); [gland((x, .025, 0), '-z', .009, 'brass', 'cred', .06) for x in (-.02, .02)]
        [cz(-.004, .0, .0125, 'brass', x, .025, seg=6) for x in (-.02, .02)]
    with part('Seal', 'Rubber, against water.', (0, .07, 0), 5): pipe([(-.05, -.001, .005), (.05, -.001, .005), (.05, -.001, .105), (-.05, -.001, .105)], .002, 'rubber', .008, 6, closed=True)
    with part('Circuit board', 'Sends its own address, so the panel shows where the button was pressed.', (0, .015, .15), 5):
        bx(-.04, .04, .02, .023, .02, .09, 'pcb', 0); [bx(-.03 + .025 * k, -.015 + .025 * k, .013, .02, .03, .045, 'plastic', .001) for k in range(3)]
        [bx(-.036 + .012 * k, -.029 + .012 * k, .0165, .02, .07, .082, 'silver', 0) for k in range(4)]; [bolt((x, .02, .026), '-y', .002, 'brass') for x in (-.034, .034)]
    with part('Switch', 'Held open by the glass. It closes when the glass is pushed in.', (0, -.04, 0), 4):
        bx(-.012, .012, .0, .02, .046, .07, 'dark', .002); cy(-.012, .0, .003, 'steel', 0, .058, seg=10)
        [bx(x - .0015, x + .0015, .005, .015, .038, .046, 'silver', 0) for x in (-.006, 0, .006)]
    with part('Front', 'Red, with a white field round the glass.', (0, -.11, 0), 3):
        prism(rrect(.112, .112, .01, 0, .055), -.022, -.002, 'red', 'y', [rrect(.064, .064, .004, 0, .055)]); prism(rrect(.074, .074, .004, 0, .055), -.0235, -.022, 'wplastic', 'y', [rrect(.058, .058, .003, 0, .055)])
        [bolt((x, -.022, z), '-y', .0025) for x in (-.05, .05) for z in (.006, .104)]; decal((0, -.0224, .1), '-y', .05, .01, 'text:FIRE')
    with part('Glass', 'Pressed with the thumb. A thin film keeps the splinters together.', (0, -.19, 0), 2):
        bx(-.031, .031, -.018, -.0165, .024, .086, 'white', 0); decal((0, -.0181, .055), '-y', .054, .034, 'text:PRESS/HERE')
        prism(rrect(.06, .06, .002, 0, .055), -.0186, -.0178, 'black', 'y', [rrect(.057, .057, .0015, 0, .055)], ch=0)
    with part('Cover flap', 'Clear plastic. It stops people from pressing the glass by accident.', (0, -.27, .0), 1):
        prism(rrect(.1, .1, .008, 0, .055), -.031, -.029, 'glass', 'y'); cx(-.045, .045, .003, 'gplastic', y=-.028, z=.107, seg=10)
        [bx(x - .005, x + .005, -.0312, -.028, .102, .1115, 'gplastic', .001) for x in (-.035, .035)]; bx(-.012, .012, -.0312, -.028, .004, .01, 'gplastic', .001)
    with part('Lamp', 'Lit when this call point has given the alarm.', (.06, -.2, .06), 1): cy(-.026, -.022, .003, 'lens_r', .045, .102, seg=14)
    with part('Test key', 'Tests the switch without breaking the glass.', (.1, -.16, -.05), 2):
        cz(-.03, .002, .0025, 'steel', .035, -.012, seg=10); torus((.035, -.012, -.04), 'y', .01, .0025, 'steel', 22, 6)
        [bx(.0375, .043, -.0135, -.0105, z, z + .0025, 'steel', 0) for z in (-.026, -.021)]

@model('fire_alarm_panel', 'Fire alarm panel', GROUP)
def fire_alarm_panel():
    with part('Cabinet', 'On the bridge or in the fire control station, where somebody always sees it.', (0, .28, 0), 9):
        frame_box(-.3, .3, 0, .18, 0, .8, 'lgrey', .01)
        prism(rrect(.56, .76, .01, 0, .4), -.0035, 0, 'rubber', 'y', [rrect(.54, .74, .008, 0, .4)], ch=0); [bolt((s * .2975, .09, z), 'x' if s > 0 else '-x', .003) for s in (-1, 1) for z in (.08, .72)]; bx(-.28, .28, .155, .16, .19, .21, 'galv', 0); bx(-.28, .28, .155, .16, .48, .495, 'galv', 0)
    with part('Detector cards', 'Each card looks after one loop of detectors. A loop comes back to the panel, so one broken wire does not stop it.', order=5, inst=[(-.2 + .075 * i, 0, 0) for i in range(5)], exi=lambda i: (0, -.1, .52)):
        bx(-.002, .002, .03, .15, .5, .74, 'pcb', 0); bx(-.02, .02, .02, .03, .5, .74, 'gplastic', .002); [bx(-.012, -.002, .05 + .035 * k, .07 + .035 * k, .55, .6, 'plastic', .001) for k in range(3)]; cy(.012, .02, .004, 'lens_g', 0, .72, seg=12)
        [bx(-.014, -.002, .05 + .035 * (k % 3), .075 + .035 * (k % 3), .62 + .035 * (k // 3), .64 + .035 * (k // 3), 'black', 0) for k in range(6)]; [bolt((0, .02, z), '-y', .003) for z in (.51, .73)]; [bx(-.013, .013, .0175, .02, .53 + .014 * k, .539 + .014 * k, 'cgreen', 0) for k in range(8)]
    with part('Power supply', 'Main supply first, emergency supply second.', (.55, 0, .1), 5):
        bx(.05, .27, .04, .16, .27, .45, 'alu', .004); louvre(.07, .25, .3, .42, .04, 'alu'); [bx(.07 + .03 * k, .09 + .03 * k, .03, .04, .27, .29, 'cgreen', .001) for k in range(6)]
        [bolt((x, .04, z), '-y', .004) for x in (.06, .26) for z in (.28, .44)]; decal((.16, .0395, .435), '-y', .12, .014, 'text:24 V DC'); [bolt((.08 + .03 * k, .03, .28), '-y', .003, 'brass') for k in range(6)]
    with part('Processor', 'Compares all the signals and runs the display.', (-.55, 0, .1), 5): board(-.27, -.03, .27, .45, .12)
    with part('Batteries', 'Keep the panel alive between the main and the emergency supply.', order=6, inst=[(-.14, 0, 0), (.14, 0, 0)], exi=lambda i: ((-.45, -.05, -.1), (.45, -.05, -.1))[i]):
        bx(-.11, .11, .03, .15, .02, .17, 'black', .006); [cz(.17, .182, .007, 'brass', x, .09, seg=12) for x in (-.08, .08)]; bx(-.08, .08, .028, .03, .06, .13, 'gplastic', 0)
        bx(-.112, .112, .028, .152, .14, .145, 'gplastic', 0); decal((0, .0275, .095), '-y', .15, .06, 'dark:12 V 24 Ah'); [cz(.17, .173, .011, c, x, .09, seg=18) for x, c in ((-.08, 'cred'), (.08, 'black'))]
    with part('Door', 'With all the lamps and buttons.', (0, -.4, 0), 3):
        bx(-.3, .3, -.025, 0, 0, .8, 'lgrey', .006); bx(-.27, .27, -.031, -.025, .33, .77, 'plastic', .004)
        [hinge((-.297, -.02, z), .07, .006) for z in (.12, .68)]; prism(rrect(.552, .452, .012, 0, .55), -.0325, -.0305, 'black', 'y', [rrect(.536, .436, .008, 0, .55)], ch=.0006); nameplate((-.17, -.025, .1), '-y', .12, .06); cy(-.034, -.025, .012, 'steel', .27, .24, seg=24)
    with part('Display', 'Names the detector and the room.', (0, -.6, .05), 2):
        decal((-.06, -.0315, .67), '-y', .34, .15, 'dark:FIRE   ZONE 1/ENGINE ROOM')
        prism(rrect(.36, .17, .006, -.06, .67), -.0345, -.031, 'black', 'y', [rrect(.34, .15, .003, -.06, .67)], ch=.0006)
    with part('Fire lamp', 'Red, with a loud buzzer.', (.12, -.62, .06), 2):
        bx(.14, .25, -.036, -.031, .63, .72, 'lens_r', .004); decal((.195, -.0362, .675), '-y', .09, .05, 'dark:FIRE')
        prism(rrect(.12, .1, .006, .195, .675), -.0355, -.031, 'steel', 'y', [rrect(.108, .088, .004, .195, .675)], ch=.0006)
    with part('Zone lamps', 'One pair for each part of the ship: red for fire, yellow for a fault.', (0, -.55, -.02), 1):
        [(cy(-.036, -.031, .006, 'lens_r' if (i, k) == (1, 0) else 'cred', -.235 + .06 * i, .56 - .045 * k, seg=14), cy(-.036, -.031, .0045, 'cyellow', -.215 + .06 * i, .56 - .045 * k, seg=12)) for i in range(8) for k in range(3)]
        [torus((-.235 + .06 * i, -.0315, .56 - .045 * k), 'y', .0072, .001, 'steel', 18, 5) for i in range(8) for k in range(3)]; [decal((-.225 + .06 * i, -.0315, .585), '-y', .03, .012, 'text:' + str(i + 1)) for i in range(8)]
    with part('Buttons', 'Stop the buzzer, then reset when the fire is out.', (0, -.68, -.1), 1):
        [(cy(-.042, -.031, .016, m, x, .385, seg=24)) for x, m in ((-.2, 'cyellow'), (-.1, 'gplastic'), (0, 'gplastic'), (.1, 'lens_g'))]
        [torus((x, -.0315, .385), 'y', .0185, .002, 'steel', 28, 6) for x in (-.2, -.1, 0, .1)]; [decal((x, -.0315, .354), '-y', .055, .012, 'text:' + t) for x, t in ((-.2, 'SILENCE'), (-.1, 'TEST'), (0, 'DISABLE'), (.1, 'RESET'))]
    with part('Key switch', 'Only for the officers.', (.12, -.75, -.1), 1):
        cy(-.036, -.031, .017, 'steel', .2, .385, seg=24); bx(.197, .203, -.075, -.036, .372, .398, 'steel', .001); torus((.2, -.085, .385), 'x', .012, .002, 'steel', 20, 6)
        torus((.2, -.036, .385), 'y', .0155, .002, 'steel', 28, 6)
    with part('Buzzer', 'If nobody answers, the alarm spreads to the whole crew.', (0, -.6, -.22), 2):
        cy(-.034, -.025, .05, 'plastic', 0, .22, seg=32); [bx(-.03 + .012 * k, -.024 + .012 * k, -.036, -.034, .19, .25, 'black', 0) for k in range(6)]
        torus((0, -.034, .22), 'y', .048, .002, 'plastic', 40, 6)
    with part('Cable glands', 'Cables to the detectors run in at the bottom.', (0, .28, -.18), 7): [gland((-.24 + .08 * k, .09, 0), '-z', .012, 'brass', 'cred', .1) for k in range(7)]

def bottle(x, y, z, r, h, mat, neck=True, seg=44):
    """Seamless gas cylinder: round shoulder, neck ring and a foot."""
    ring = [(h - r * 1.05 + r * .8 * math.sin(q), r * .27 + r * .73 * math.cos(q)) for q in [PI / 2 * k / 7 for k in range(8)]]
    lathe([(0, 0), (0, r * .72), (r * .1, r * .9), (r * .3, r)] + ring + [(h - r * .1, r * .25), (h, r * .25), (h, 0)], mat, (x, y, z), 'z', seg, ch=0); torus((x, y, z + r * .16), 'z', r * .93, r * .03, mat, seg, 6)
    if neck: torus((x, y, z + h - r * .06), 'z', r * .27, r * .05, 'dsteel', 24, 6); cz(z + h, z + h + r * .25, r * .26, 'brass', x, y, seg=24)
@model('co2_bank', 'CO2 cylinder bank', GROUP)
def co2_bank():
    XS = [-.9 + .36 * i for i in range(6)]; P = [(x, y, 0) for y in (-.18, .18) for x in XS]; r, h = .133, 1.45
    with part('Cylinders', 'Carbon dioxide, kept as a liquid under high pressure. It takes the oxygen away from the fire, and from people.', order=6, inst=P, exi=lambda i: (0, -.55 if i < 6 else .0, 0)):
        bottle(0, 0, .1, r, h, 'co2'); band(1.18, 1.23, r + .001, 'yellow')
        decal((0, -(r + .0015), .95), '-y', .11, .26, 'form'); decal((0, -(r + .0015), 1.13), '-y', .09, .05, 'text:CO2 45 KG')
    with part('Rack', 'Holds every cylinder tight, even when the ship rolls.', (0, .65, 0), 9):
        [bx(x - .025, x + .025, y - .025, y + .025, 0, 1.9, 'grey', .004) for x in (-1.14, 1.14) for y in (.34,)]; [bx(-1.14, 1.14, .32, .36, z - .03, z + .03, 'grey', .004) for z in (.5, 1.1, 1.88)]; [bx(-1.12, 1.12, y - .02, y + .02, .04, .1, 'grey', .003) for y in (-.27, -.09, .09, .27)]; [bx(x - .02, x + .02, -.36, .36, .0, .04, 'grey', .003) for x in (-1.0, 0, 1.0)]
        [prism([(.315, 0), (.1, 0), (.315, .25)], x - .005, x + .005, 'grey', 'x', ch=0) for x in (-1.14, 1.14)]; [bx(x - .06, x + .06, .27, .364, 0, .012, 'grey', .002) for x in (-1.14, 1.14)]; [bx(-1.12 + .0, 1.12, y - .006, y + .006, .1, .104, 'rubber', 0) for y in (-.27, -.09, .09, .27)]
    with part('Clamps', 'Bolted across the front.', (0, -1.15, 0), 5):
        [bx(-1.14, 1.14, -.345, -.32, z - .025, z + .025, 'grey', .004) for z in (.5, 1.1)]; [cyl((x, -.36, z), (x, .32, z), .008, 'steel', seg=10) for x in (-1.08, -.36 + .36 * .5 + .18, 1.08) for z in (.5, 1.1)]
        [bolt((x, -.3535, z), '-y', .008) for x in (-1.08, 0, 1.08) for z in (.5, 1.1)]; [bx(XS[i] - .05, XS[i] + .05, -.321, -.313, z - .02, z + .02, 'rubber', .001) for i in range(6) for z in (.5, 1.1)]
    with part('Cylinder valves', 'All open together when the gas is released.', order=4, inst=P, exi=lambda i: (0, -.55 if i < 6 else 0, .42)):
        cz(1.575, 1.66, .026, 'brass', seg=18); cy(-.055, .0, .014, 'brass', 0, 1.63, seg=14); cz(1.66, 1.71, .032, 'red', seg=20); cx(.0, .05, .009, 'brass', y=0, z=1.69, seg=12)
        cz(1.575, 1.6, .031, 'brass', seg=6); cy(-.07, -.05, .017, 'brass', 0, 1.63, seg=6); [cz(1.665 + .01 * k, 1.67 + .01 * k, .0335, 'red', seg=24) for k in range(4)]; cx(.045, .058, .012, 'brass', y=0, z=1.69, seg=6); cy(.02, .034, .01, 'brass', 0, 1.6, seg=6)
    with part('Pilot line', 'A little gas from the release cabinet opens the valves.', (0, 0, 0.86), 3):
        [pipe([(XS[0], y, 1.73), (XS[-1], y, 1.73)], .006, 'copper', 0, 8) for y in (-.18, .18)]; [cz(1.705, 1.735, .006, 'copper', x, y, seg=8) for x in XS for y in (-.18, .18)]; pipe([(XS[-1], -.18, 1.73), (1.08, -.18, 1.73), (1.08, .18, 1.73), (XS[-1], .18, 1.73)], .006, 'copper', .03, 8); pipe([(1.08, 0, 1.73), (1.25, 0, 1.73), (1.25, 0, 1.95)], .006, 'copper', .03, 8)
        [cz(1.722, 1.74, .011, 'brass', x, y, seg=6) for x in XS for y in (-.18, .18)]
    with part('Hoses', 'Bend a little, so that cylinders can be changed.', order=4, inst=P, exi=lambda i: (0, .1 if i > 5 else -.2, .59)):
        pipe([(.03, 0, 1.63), (.09, 0, 1.68), (.09, 0, 1.9), (.0, 0, 1.98)], .011, 'rubber', .05, 10)
        [cyl(a, b, .016, 'brass', seg=6) for a, b in (((.03, 0, 1.63), (.05, 0, 1.647)), ((.0, 0, 1.962), (.0, 0, 1.98)))]; [torus((.09, 0, z), 'z', .0112, .0012, 'rubber', 14, 5) for z in [1.72 + .02 * k for k in range(9)]]
    with part('Non-return valves', 'Stop the gas from flowing back into an empty place in the rack.', order=3, inst=P, exi=lambda i: (0, 0, .89)):
        cz(1.96, 2.03, .018, 'brass', seg=6)
        cz(1.985, 2.005, .0215, 'brass', seg=6)
    with part('Collecting pipe', 'Brings the gas of all the cylinders together.', (0, 0, 1.14), 2):
        [cx(-1.02, 1.1, .038, 'galv', y=y, z=2.065, seg=24) for y in (-.18, .18)]; pipe([(1.1, -.18, 2.065), (1.2, -.18, 2.065), (1.2, .18, 2.065), (1.1, .18, 2.065)], .038, 'galv', .06, 20)
        [(cx(x - .03, x + .03, .044, 'galv', y=y, z=2.065, seg=28), cz(2.03, 2.05, .024, 'galv', x, y, seg=20)) for x in XS for y in (-.18, .18)]; [cx(x, x + .06, .044, 'galv', y=y, z=2.065, seg=28) for x in (1.05,) for y in (-.18, .18)]; [clip((x, y, 2.065), 'x', .038, .06) for x in (-.72, .72) for y in (.18,)]
    with part('Main valve', 'Stays shut in normal service. It opens before the cylinders do.', (0.35, 0, 1.14), 1):
        cx(1.2, 1.32, .038, 'galv', y=0, z=2.065, seg=24); flange((1.32, 0, 2.065), 'x', .085, 'steel', .02, 8); ball((1.43, 0, 2.065), .09, 'castred', 28); flange((1.54, 0, 2.065), '-x', .085, 'steel', .02, 8); cz(2.14, 2.24, .02, 'steel', 1.43, 0, seg=16); bx(1.28, 1.45, -.02, .02, 2.235, 2.26, 'red', .005); cy(-.2, -.06, .04, 'dark', 1.43, 2.19, seg=22)
        bolts((1.36, 0, 2.065), 'x', .075, 6, .009); cz(2.13, 2.155, .05, 'castred', 1.43, 0, seg=28); bolts((1.43, 0, 2.155), 'z', .04, 4, .007); cz(2.23, 2.265, .026, 'castred', 1.43, 0, seg=6); decal((1.43, -.201, 2.19), '-y', .04, .04, 'plate')
    with part('Pipe to the engine room', 'Ends in open nozzles all over the engine room.', (0.9, 0, 1.14), 2):
        cx(1.54, 1.95, .05, 'red', y=0, z=2.065, seg=24); pipe([(1.95, 0, 2.065), (2.095, 0, 2.065), (2.095, 0, 1.5)], .05, 'red', .1, 20)
        cx(1.6, 1.606, .0505, 'white', y=0, z=2.065, seg=30); decal((1.75, -.051, 2.065), '-y', .2, .05, 'text:CO2'); torus((2.095, 0, 1.51), 'z', .043, .005, 'red', 30, 6)
    with part('Safety valve', 'Lets gas out to the open air if the collecting pipe gets too full.', (-0.3, 0, 1.24), 1):
        cx(-1.12, -1.02, .02, 'brass', y=.18, z=2.065, seg=16); cz(2.05, 2.17, .025, 'brass', -1.13, .18, seg=16)
        cz(2.17, 2.185, .018, 'brass', -1.13, .18, seg=6); [cz(z, z + .006, .029, 'brass', -1.13, .18, seg=24) for z in (2.08, 2.1)]
    with part('Pressure gauge', 'Shows whether there is gas in the pipe.', (-0.3, -0.3, 1.24), 0): cz(2.1, 2.16, .01, 'brass', -.9, -.18, seg=12); gauge((-.9, -.18, 2.21), '-y', .05)
    with part('Warning plate', 'Air the room before you go in. The gas cannot be seen or smelled.', (0, -1.4, .2), 0):
        decal((0, -.346, .8), '-y', .62, .2, 'text:CO2 CYLINDERS/DANGER TO LIFE'); bx(-.32, .32, -.345, -.335, .69, .91, 'steel', .003); [cz(.48, .72, .01, 'steel', x, -.34, seg=8) for x in (-.25, .25)]
        [bolt((x, -.345, z), '-y', .005) for x in (-.3, .3) for z in (.71, .89)]

@model('co2_release_cabinet', 'CO2 release cabinet', GROUP)
def co2_release_cabinet():
    with part('Cabinet', 'Outside the engine room, marked with the name of the room that it protects.', (0, .3, 0), 9):
        frame_box(-.36, .36, 0, .24, 0, .8, 'red', .01)
        prism(rrect(.68, .76, .01, 0, .4), -.0035, 0, 'rubber', 'y', [rrect(.66, .74, .008, 0, .4)], ch=0); [bolt((x, .235, z), '-y', .008) for x in (-.33, .33) for z in (.04, .76)]
    with part('Door', 'Opening it starts the alarm in the engine room.', (-.62, -.42, 0), 2):
        bx(-.36, .36, -.025, 0, 0, .8, 'red', .006); decal((0, -.0255, .56), '-y', .56, .24, 'text:CO2 RELEASE/ENGINE ROOM'); bx(.29, .33, -.06, -.025, .36, .48, 'black', .008); [cz(z, z + .06, .01, 'steel', -.36, -.02, seg=12) for z in (.12, .62)]
        prism(rrect(.66, .74, .02, 0, .4), -.0275, -.025, 'red', 'y', [rrect(.645, .725, .016, 0, .4)], ch=.0008); cy(-.034, -.025, .013, 'steel', .31, .33, seg=24)
    with part('Door switch', 'Starts the sirens and stops the fans as soon as the door opens.', (.42, -.1, .12), 3):
        bx(.245, .32, .0, .05, .68, .75, 'dark', .004); cx(.225, .245, .006, 'steel', y=.02, z=.715, seg=10)
        [bolt((.2825, 0, z), '-y', .004) for z in (.69, .74)]; cx(.218, .227, .01, 'black', y=.02, z=.715, seg=18); cable([(.285, .025, .68), (.285, .05, .6), (.3, .1, .5)], .005, 'cblack')
    with part('Pilot cylinders', 'Two small ones. Their gas works the big valves.', order=7, inst=[(-.17, 0, 0), (.17, 0, 0)], exi=lambda i: ((-.12, -.12, -.1), (.12, -.12, -.1))[i]):
        bottle(0, .13, .05, .055, .36, 'co2'); bx(-.07, .07, .07, .19, .02, .05, 'grey', .003)
        decal((0, .0735, .2), '-y', .05, .1, 'form'); torus((0, .13, .3), 'z', .056, .004, 'steel', 32, 6); bx(-.03, .03, .185, .23, .29, .31, 'grey', .002)
    with part('Pilot valves', 'Opened first by hand.', order=5, inst=[(-.17, 0, 0), (.17, 0, 0)], exi=lambda i: ((-.12, -.35, .1), (.12, -.35, .1))[i]):
        cz(.42, .48, .018, 'brass', 0, .13, seg=16); cy(.06, .13, .01, 'brass', 0, .455, seg=12); cy(.045, .06, .026, 'red', 0, .455, seg=24)
        cz(.41, .425, .021, 'brass', 0, .13, seg=6); torus((0, .0525, .455), 'y', .0255, .003, 'red', 28, 6); cz(.48, .492, .012, 'brass', 0, .13, seg=6)
    with part('Handle 1: opens the main valve', 'Always first. The way to the engine room must be open before the gas comes.', (-.12, -.62, .1), 1):
        cy(.03, .1, .012, 'steel', -.17, .6, seg=12); bx(-.182, -.158, .012, .03, .5, .62, 'yellow', .005); decal((-.17, .0115, .69), '-y', .2, .07, 'text:1 OPEN VALVE')
        bolt((-.17, .03, .6), '-y', .008); roundbox((-.17, .021, .515), (.014, .012, .03), .009, 'black'); cy(.034, .04, .032, 'steel', -.17, .6, seg=28)
    with part('Handle 2: releases the gas', 'It can only follow the first one. That gives people time to leave.', (.12, -.62, .1), 1):
        cy(.03, .1, .012, 'steel', .17, .6, seg=12); bx(.158, .182, .012, .03, .5, .62, 'cred', .005); decal((.17, .0115, .69), '-y', .2, .07, 'text:2 RELEASE GAS')
        bolt((.17, .03, .6), '-y', .008); roundbox((.17, .021, .515), (.014, .012, .03), .009, 'black'); cy(.034, .04, .032, 'steel', .17, .6, seg=28)
    with part('Ball valves', 'One for each step.', (0, -.2, .3), 6):
        [(ball((x, .12, .6), .03, 'brass', 20), cx(x - .05, x + .05, .014, 'brass', y=.12, z=.6, seg=6)) for x in (-.17, .17)]
        [(cx(x + s * .045 - .008, x + s * .045 + .008, .021, 'brass', y=.12, z=.6, seg=6), cz(.625, .645, .008, 'steel', x, .12, seg=12)) for x in (-.17, .17) for s in (-1, 1)]
    with part('Pilot pipes', 'One line to the main valve, one to the cylinders.', (0, .05, .5), 7):
        [pipe([(x, .13, .48), (x + s * .07, .13, .5), (x + s * .07, .13, .6), (x + s * .05, .12, .6)], .005, 'copper', .02, 8) for x, s in ((-.17, -1), (.17, 1))]; [pipe([(x - s * .05, .12, .6), (x - s * .09, .12, .6), (x - s * .09, .12, .95)], .005, 'copper', .02, 8) for x, s in ((-.17, -1), (.17, 1))]
        [cyl((x - s * .09, .12, z), (x - s * .09, .12, z + .014), .01, 'brass', seg=6) for x, s in ((-.17, -1), (.17, 1)) for z in (.78, .935)]
    with part('Pressure gauges', 'Show that the pilot cylinders are full.', (0, -.42, -.02), 4):
        [gauge((x, .05, .39), '-y', .028) for x in (-.09, .09)]
        [cy(.05, .08, .006, 'brass', x, .39, seg=14) for x in (-.09, .09)]
    with part('Instructions', 'Stop the fans, close the openings, count the people, then release.', (0, -.15, .8), 0):
        bx(-.34, .34, .02, .035, .86, 1.12, 'steel', .003); decal((0, .0195, .99), '-y', .64, .23, 'text:COUNT ALL PERSONS/CLOSE ALL OPENINGS/THEN RELEASE')
        [bolt((x, .02, z), '-y', .006) for x in (-.325, .325) for z in (.875, 1.105)]
    with part('Key box', 'The key hangs behind glass beside the cabinet.', (.42, -.2, 0), 2):
        frame_box(.42, .56, .06, .12, .34, .52, 'red', .006); bx(.426, .554, .062, .064, .346, .514, 'glass', 0); torus((.49, .09, .46), 'y', .015, .003, 'brass', 20, 6); bx(.487, .493, .088, .092, .38, .445, 'brass', .001)
        prism(rrect(.14, .18, .008, .49, .43), .058, .063, 'red', 'y', [rrect(.112, .152, .005, .49, .43)], ch=.001); [bx(.4935, .5, .0885, .0915, z, z + .006, 'brass', 0) for z in (.384, .396)]
    with part('Hammer', 'Breaks the glass of the key box.', (.62, -.32, -.05), 1):
        cyl((.49, .05, .22), (.49, .05, .33), .005, 'steel', seg=10); cx(.475, .505, .009, 'steel', y=.05, z=.225, seg=12); pipe([(.49, .05, .33), (.52, .055, .3), (.52, .06, .34)], .0015, 'steel', .01, 6)
        cx(.47, .476, .0105, 'steel', y=.05, z=.225, seg=16); cyl((.49, .05, .285), (.49, .05, .33), .0075, 'rubber', seg=14)

@model('fire_door', 'Fire door', GROUP)
def fire_door():
    W, H = .45, 2.0
    with part('Wall', 'A piece of the steel wall. Rock wool on it slows the heat.', (0, .65, 0), 9):
        prism(rect(1.9, 2.4, 0, 1.2), .02, .03, 'primer', 'y', [rect(.98, 2.06, 0, 1.03)]); prism(rect(1.86, 2.36, 0, 1.2), .035, .09, 'foam', 'y', [rect(1.06, 2.1, 0, 1.05)])
        [bolt((x, .02, z), '-y', .008) for x in (-.88, .88) for z in (.15, .7, 1.25, 1.8, 2.3)]; [cy(.085, .0905, .02, 'steel', x, z, seg=16) for x in (-.75, .75) for z in (.3, .9, 1.5, 2.1)]; [bx(s * .94 - .008, s * .94 + .008, .03, .09, .0, 2.4, 'primer', .001) for s in (-1, 1)]
    with part('Frame', 'Steel, welded into the wall.', (0, .25, 0), 8):
        [bx(s * .52 - .045, s * .52 + .045, -.04, .06, 0, 2.09, 'lgrey', .005) for s in (-1, 1)]; bx(-.565, .565, -.04, .06, 2.02, 2.11, 'lgrey', .005); bx(-.5, .5, -.04, .06, 0, .02, 'steel', .003)
        [bx(s * .476 - .003, s * .476 + .003, -.012, .03, .02, 2.06, 'lgrey', .001) for s in (-1, 1)]; [bolt((s * .54, -.04, z), '-y', .007) for s in (-1, 1) for z in (.12, .72, 1.4, 1.95)]
    with part('Heat seal', 'Swells in a fire and closes the gap round the door.', (0, -.12, 0), 6): [bx(s * .468 - .006, s * .468 + .006, -.01, .01, .03, 2.0, 'rubber', .001) for s in (-1, 1)]; bx(-.462, .462, -.01, .01, 2.003, 2.015, 'rubber', .001)
    with part('Rear sheet', 'Steel.', (0, -.32, 0), 7):
        bx(-W, W, .012, .018, .025, H, 'cream', .002)
        bx(-W, -W + .003, -.028, .012, .025, H, 'cream', 0); bx(W - .003, W, -.028, .012, .025, H, 'cream', 0)
    with part('Core', 'Mineral wool. It stops flames and smoke, and keeps the far side from getting too hot.', (0, -.52, 0), 5): prism(rect(2 * W - .02, H - .05, 0, 1.01), -.026, .011, 'foam', 'y', [rect(.24, .4, 0, 1.5)])
    with part('Front sheet', 'Steel.', (0, -.8, 0), 4):
        prism(rect(2 * W, H - .025, 0, 1.0125), -.034, -.028, 'cream', 'y', [rect(.24, .4, 0, 1.5)]); decal((0, -.0345, 1.9), '-y', .42, .09, 'text:FIRE DOOR   KEEP SHUT')
        prism(rect(.27, .43, 0, 1.5), -.0365, -.034, 'cream', 'y', [rect(.24, .4, 0, 1.5)], ch=.0006); bx(-W + .03, W - .03, -.0365, -.034, .05, .25, 'stainless', .001); [bolt((x, -.0365, z), '-y', .003) for x in (-.4, 0, .4) for z in (.065, .235)]
    with part('Window', 'Fire-proof glass with wire inside.', (0, -1.0, 0), 3):
        bx(-.13, .13, -.04, .02, 1.29, 1.71, 'glass', 0); [bx(-.12 + .04 * k, -.119 + .04 * k, -.011, -.01, 1.3, 1.7, 'steel', 0) for k in range(7)]; [bx(-.12, .12, -.011, -.01, 1.32 + .04 * k, 1.321 + .04 * k, 'steel', 0) for k in range(10)]; pipe([(-.13, -.04, 1.29), (.13, -.04, 1.29), (.13, -.04, 1.71), (-.13, -.04, 1.71)], .008, 'steel', .01, 8, closed=True)
        [bolt((x, -.046, z), '-y', .004) for x in (-.13, 0, .13) for z in (1.29, 1.71)]
    with part('Hinges', 'Steel pins.', order=5, inst=[(0, 0, z) for z in (.3, 1.0, 1.75)], exi=lambda i: (-.3, -.35, 0)):
        cz(-.06, .06, .013, 'steel', -.462, -.048, seg=16); bx(-.46, -.38, -.04, -.034, -.05, .05, 'steel', .002); bx(-.54, -.464, -.046, -.04, -.05, .05, 'steel', .002)
        [torus((-.462, -.048, z), 'z', .013, .0016, 'dsteel', 20, 5) for z in (-.02, .02)]; [bolt((-.4, -.04, z), '-y', .005) for z in (-.03, .03)]; [bolt((-.52, -.046, z), '-y', .005) for z in (-.03, .03)]; ball((-.462, -.048, .062), .012, 'steel', 14)
    with part('Handle and latch', 'Opens from both sides without a key.', (.12, -1.1, 0), 2):
        bx(.36, .4, -.042, -.034, .92, 1.12, 'steel', .003); cy(-.09, -.04, .01, 'steel', .38, 1.05, seg=12); cx(.26, .385, .011, 'steel', y=-.088, z=1.05, seg=14); bx(.44, .465, -.012, .005, 1.03, 1.07, 'steel', .002)
        cy(-.047, -.042, .024, 'steel', .38, 1.05, seg=28); ball((.26, -.088, 1.05), .011, 'steel', 14); cy(-.048, -.042, .011, 'brass', .38, .96, seg=20); [bolt((.38, -.042, z), '-y', .003) for z in (.93, 1.11)]
    with part('Door closer', 'Shuts the door by itself after everyone who goes through.', (0, -.85, .35), 1):
        bx(-.38, -.12, -.085, -.034, 1.9, 1.96, 'alu', .006); cz(1.96, 1.98, .014, 'steel', -.2, -.06, seg=14); prism([(-.21, -.07), (-.19, -.05), (.08, -.17), (.075, -.19)], 1.975, 1.985, 'steel', 'z'); prism([(.07, -.185), (.09, -.17), (.0, .0), (-.02, -.01)], 1.985, 1.995, 'steel', 'z')
        [bolt((x, -.085, z), '-y', .003) for x in (-.36, -.14) for z in (1.91, 1.95)]; decal((-.25, -.0853, 1.93), '-y', .1, .025, 'plate'); cz(1.975, 2.002, .009, 'steel', .08, -.18, seg=16); bx(-.05, .03, -.055, -.04, 1.98, 2.0, 'steel', .002)
    with part('Magnet', 'May hold the door open in daily use. The fire alarm switches it off, and the door falls shut. Hooks are not allowed.', (.75, -.6, 0), 2):
        bx(.62, .74, -.09, .02, 1.72, 1.84, 'dark', .005); cy(-.12, -.09, .038, 'steel', .68, 1.78, seg=28); cy(-.05, -.034, .038, 'steel', .37, 1.78, seg=28)
        [bolt((x, -.09, z), '-y', .004) for x in (.635, .725) for z in (1.735, 1.825)]; torus((.68, -.12, 1.78), 'y', .036, .002, 'copper', 32, 6); cable([(.68, .0, 1.84), (.68, .0, 1.95), (.7, .015, 2.1)], .005, 'cred')

@model('fire_extinguisher', 'Fire extinguisher', GROUP)
def fire_extinguisher():
    r = .08; cut = (0, 360) if S.detail < 1 else (258, 540) # open towards the camera of the viewer
    with part('Wall bracket', 'At the way out, where everyone can see it.', (0, .2, 0), 9):
        bx(-.03, .03, .085, .093, .1, .56, 'dark', .002); bx(-.05, .05, .0, .09, .02, .026, 'dark', .002)
        [bolt((0, .085, z), '-y', .006) for z in (.13, .53)]
    with part('Bracket straps', 'Open with one pull.', (-0.3, 0, 0), 3): [torus((0, 0, z), 'z', r + .004, .004, 'dark', 40, 6, 92, 268) for z in (.18, .42)]
    with part('Cylinder', 'Steel. Cut open here to show the inside.', (0, .0, 0), 8):
        lathe([(0, 0), (0, .06), (.02, r), (.44, r), (.49, .05), (.5, .022), (.5, .017), (.488, .046), (.438, r - .003), (.022, r - .003), (.004, .056), (.004, 0)], 'red', (0, 0, .03), 'z', 52, *cut, ch=0)
        torus((0, 0, .034), 'z', .0765, .004, 'red', 48, 6, *((0, 360) if S.detail < 1 else (258, 540))); [bead([((r + .0008) * math.cos(q), (r + .0008) * math.sin(q), z) for q in [math.radians(c) for c in range(262, 537, 8)]], .0018, 'red') for z in (.05, .47)]
    with part('Powder', 'Smothers the flames. Safe to use on live electrical equipment.', (0, 0, 0), 6): lathe([(0, 0), (0, .055), (.018, r - .004), (.31, r - .004), (.315, 0)], 'powder', (0, 0, .035), 'z', 48, *cut, ch=0)
    with part('Dip tube', 'Takes the powder from the bottom.', (0, 0, 0.5), 5):
        cz(.05, .53, .009, 'gplastic', seg=16)
        cz(.045, .06, .011, 'gplastic', seg=20); cz(.5, .53, .013, 'brass', seg=6)
    with part('Valve', 'Squeezing the two handles opens it.', (0, 0, 0.56), 4):
        cz(.53, .57, .022, 'brass', seg=22); cz(.57, .62, .016, 'brass', seg=18); cx(.0, .045, .011, 'brass', z=.59, seg=14)
        torus((0, 0, .532), 'z', .0225, .002, 'rubber', 28, 6); cx(.04, .056, .013, 'brass', z=.59, seg=6); [cz(z, z + .003, .0175, 'brass', seg=24) for z in (.58, .588, .612)]
    with part('Handles', 'The lower one carries, the upper one opens.', (0, 0, 0.68), 3):
        prism([(-.015, .625), (-.11, .605), (-.115, .612), (-.02, .637), (.012, .637), (.012, .625)], -.011, .011, 'dark', 'y'); prism([(-.015, .65), (-.115, .665), (-.115, .672), (-.02, .665), (.014, .655), (.014, .648)], -.011, .011, 'dark', 'y'); cy(-.014, .014, .004, 'steel', .005, .645, seg=10)
        [bx(-.105 + .012 * k, -.1 + .012 * k, -.0113, .0113, .6675 - .0002 * k, .6735 - .0002 * k, 'dark', 0) for k in range(6)]; cx(-.02, -.012, .004, 'steel', z=.64, seg=10)
    with part('Safety pin', 'Pulled out before use. The seal shows that nobody has used it.', (0, -0.17, 0.68), 1):
        cy(-.045, .02, .002, 'steel', -.012, .643, seg=8); torus((-.012, -.058, .643), 'x', .013, .002, 'steel', 22, 6); bx(-.022, -.002, -.03, -.022, .605, .625, 'cyellow', .002)
        cyl((-.012, -.026, .63), (-.012, -.04, .643), .0009, 'cyellow', seg=6)
    with part('Pressure gauge', 'The needle in the green field means ready.', (0.05, -0.13, 0.56), 2): gauge((0, -.022, .585), '-y', .02)
    with part('Hose and nozzle', 'Aimed at the foot of the flames.', (0.22, 0, 0.3), 3):
        pipe([(.045, 0, .59), (.1, 0, .59), (.112, 0, .5), (.1, 0, .22)], .009, 'rubber', .05, 12); cz(.1, .22, .011, 'dark', .1, 0, r2=.012, seg=16); torus((.1, 0, .3), 'z', .012, .003, 'dark', 16, 6)
        [torus((.1 + .012 * min(1, max(0, (z - .22) / .28)), 0, z), 'z', .0092, .0011, 'rubber', 16, 5) for z in [.24 + .012 * k for k in range(20)]]; cz(.215, .24, .0125, 'black', .1, 0, seg=6)
    with part('Label', 'Shows how to use it, and on which fires.', (0, -.2, 0), 2): lathe([(0, r), (0, r + .0008), (.2, r + .0008), (.2, r)], 'wplastic', (0, 0, .2), 'z', 48, 268, 350, ch=0); a = math.radians(300); decal(((r + .002) * math.cos(a), (r + .002) * math.sin(a), .31), (math.cos(a), math.sin(a), 0), .055, .13, 'form')

@model('fire_hydrant', 'Fire hydrant with hose', GROUP)
def fire_hydrant():
    with part('Fire main', 'Filled by the fire pumps. It runs through the whole ship.', (-.35, .2, 0), 9):
        cx(-.75, .75, .055, 'red', y=.22, z=.2, seg=30); [flange((x, .22, .2), d, .095, 'red', .018, 8) for x, d in ((-.75, 'x'), (.75, '-x'))]
        [clip((x, .22, .2), 'x', .055, .035) for x in (-.15, .5)]; [cx(x - .03, x + .03, .0555, 'cblue', y=.22, z=.2, seg=30) for x in (.15,)]; decal((.15, .1635, .2), '-y', .12, .04, 'arrow')
    with part('Riser', 'Leads up to the hydrant.', (-.35, .1, .05), 8):
        pipe([(-.45, .22, .2), (-.45, .22, .95), (-.45, .1, .95)], .034, 'red', .09, 20); flange((-.45, .08, .95), '-y', .068, 'steel', .014, 4)
        bead_ring((-.45, .22, .256), 'z', .035, .005, 'red'); [clip((-.45, .22, .62), 'z', .034, .055, (0, 1, 0))]
    with part('Hydrant valve', 'Every part of the ship can be reached with two jets of water from two hydrants.', (-.35, -.2, .05), 6):
        cy(-.03, .07, .03, 'bronze', -.45, .95, seg=24); ball((-.45, -.03, .95), .055, 'bronze', 26); cz(.86, .92, .033, 'bronze', -.45, -.03, seg=24); cz(1.0, 1.06, .02, 'bronze', -.45, -.03, seg=16)
        cy(-.005, .008, .047, 'bronze', -.45, .95, seg=32); bolts((-.45, -.03, 1.0), 'z', .035, 4, .008); cz(.985, 1.0, .046, 'bronze', -.45, -.03, seg=28); cz(1.05, 1.065, .024, 'bronze', -.45, -.03, seg=6); [torus((-.45, -.03, z), 'z', .0335, .002, 'bronze', 28, 6) for z in (.87, .88, .89)]
    with part('Hand wheel', 'Opens slowly, so that the hose does not kick.', (-.35, -.2, .3), 3):
        cz(1.06, 1.13, .01, 'steel', -.45, -.03, seg=12); handwheel((-.45, -.03, 1.12), 'z', .07)
        cz(1.125, 1.14, .012, 'steel', -.45, -.03, seg=6)
    with part('Coupling', 'A quarter turn joins the hose. All hoses on board fit all hydrants.', (-.35, -.25, -.12), 4): cz(.82, .86, .045, 'alu', -.45, -.03, seg=28); [bx(-.45 + .05 * math.cos(a) - .012, -.45 + .05 * math.cos(a) + .012, -.03 + .05 * math.sin(a) - .012, -.03 + .05 * math.sin(a) + .012, .815, .845, 'alu', .003) for a in (0, PI)]; cz(.77, .815, .034, 'alu', -.45, -.03, seg=24)
    with part('Hose box', 'Red, and never locked.', (.15, .38, 0), 8):
        frame_box(-.2, .55, -.12, .14, .6, 1.3, 'red', .01)
        [bolt((x, .135, z), '-y', .007) for x in (-.15, .5) for z in (.65, 1.25)]; prism(rrect(.71, .66, .01, .175, .95), -.1245, -.1195, 'rubber', 'y', [rrect(.69, .64, .008, .175, .95)], ch=0); [bx(x - .02, x + .02, .14, .165, z - .02, z + .02, 'red', .003) for x in (-.12, .47) for z in (.7, 1.2)]
    with part('Hose', 'Flat when empty. It is rolled from the middle, so it runs out quickly.', (.15, -.35, 0), 5):
        P = [(.21 + (.05 + .0125 * t / (2 * PI)) * math.cos(t), -.03, .95 + (.05 + .0125 * t / (2 * PI)) * math.sin(t)) for t in [k * PI / 10 for k in range(20 * 17)]]; sweep(P, rect(.07, .0085), 'hose', up=(0, 1, 0))
        cy(-.05, -.01, .035, 'alu', .21, .95, seg=22); pipe([(.05, -.03, .8), (-.0, -.04, .72), (-.2, -.05, .66), (-.42, -.03, .62), (-.45, -.03, .77)], .02, 'hose', .08, 14)
        [cy(-.0505, -.0095, .012, 'black', .21 + .02 * math.cos(q), .95 + .02 * math.sin(q), seg=12, ch=0) for q in (0, 2.1, 4.2)]; cz(.76, .772, .026, 'alu', -.45, -.03, seg=30)
    with part('Nozzle', 'Gives a jet for reach, or a wide spray that shields the person behind it.', (.35, -.55, .1), 2):
        with at(.44, -.04, .68, ry=0):
            cz(0, .1, .024, 'alu', seg=24); cz(.1, .2, .019, 'dark', seg=22); lathe([(0, .02), (0, .03), (.09, .042), (.1, .042), (.1, .034), (.01, .015)], 'dark', (0, 0, .2), 'z', 30); [cz(.215 + .02 * k, .225 + .02 * k, .036 + .002 * k, 'black', seg=30) for k in range(3)]; pipe([(-.03, 0, .12), (-.055, 0, .17), (-.03, 0, .2)], .006, 'cred', .02, 8)
            torus((0, 0, .1), 'z', .0225, .003, 'alu', 28, 6); [box((.027 * math.cos(q), .027 * math.sin(q), .05), (.007, .007, .05), 'alu', .002) for q in (0, PI / 2, PI, 3 * PI / 2)]
    with part('Coupling key', 'Loosens a tight coupling.', (.5, -.35, -.1), 3):
        torus((.48, .06, 1.12), 'y', .035, .007, 'steel', 26, 8, 30, 300); cz(.86, 1.08, .008, 'steel', .48, .06, seg=10)
        torus((.48, .06, .87), 'x', .011, .004, 'steel', 20, 6)
    with part('Door', 'With the sign for a fire hose.', (.15, -.85, 0), 1):
        bx(-.2, .55, -.145, -.125, .6, 1.3, 'red', .006); decal((.175, -.1455, 1.08), '-y', .42, .16, 'text:FIRE HOSE'); bx(.48, .51, -.17, -.145, .9, 1.0, 'black', .006)
        prism(rrect(.7, .65, .015, .175, .95), -.1475, -.145, 'red', 'y', [rrect(.69, .64, .012, .175, .95)], ch=.0008); [hinge((-.197, -.142, z), .08, .007) for z in (.75, 1.15)]

def ba_set(ox=0, oy=0, oz=0, k=0):
    with at(ox, oy, oz):
        with part('Back plate', 'Carries the weight on the hips, not on the shoulders.', (0, .05, 0), 8):
            prism([(-.12, 0), (.12, 0), (.14, .1), (.08, .28), (.1, .5), (.05, .58), (-.05, .58), (-.1, .5), (-.08, .28), (-.14, .1)], .0, .022, 'plastic', 'y', [rrect(.06, .1, .02, 0, .2), rrect(.06, .1, .02, 0, .42)])
            [prism([(-.09, z), (.09, z), (.085, z + .012), (-.085, z + .012)], -.004, .0005, 'plastic', 'y', ch=0) for z in (.09, .33, .52)]; [bx(s * .09 - .028, s * .09 + .028, -.008, .0, .53, .556, 'steel', .002) for s in (-1, 1)]
        with part('Air cylinder', 'Clean compressed air, not pure oxygen.', (0, .4, 0), 7):
            lathe([(0, 0), (0, .03), (.05, .078), (.42, .078), (.48, .05), (.5, .02), (.5, 0)], 'yellow', (0, .11, .07), 'z', 40, ch=0); band(.2, .22, .079, 'black', (0, .11)); band(.4, .42, .079, 'black', (0, .11))
            [torus((0, .11, z), 'z', .0785, .0016, 'black', 44, 5) for z in (.13, .455)]; decal((0, .1895, .38), 'y', .1, .08, 'form'); torus((0, .11, .575), 'z', .02, .004, 'rubber', 20, 6)
        with part('Cylinder valve', 'Opened fully before the set goes on.', (0, .4, -.14), 6):
            cz(.02, .075, .017, 'brass', 0, .11, seg=16); cx(-.055, .0, .012, 'brass', y=.11, z=.035, seg=12); cx(-.09, -.055, .022, 'rubber', y=.11, z=.035, seg=20)
            cz(.066, .08, .021, 'brass', 0, .11, seg=6); [box((-.0725, .11 + .0215 * math.cos(q), .035 + .0215 * math.sin(q)), (.03, .004, .004), 'rubber', .001) for q in [PI * k / 6 for k in range(12)]]
        with part('Reducer', 'Brings the high cylinder pressure down to a gentle one.', (.22, .1, -.12), 5):
            cy(.02, .09, .026, 'stainless', 0, .035, seg=26); cx(.0, .05, .014, 'brass', y=.06, z=.035, seg=14)
            cy(.09, .102, .02, 'brass', 0, .035, seg=6); [cy(y, y + .004, .028, 'stainless', 0, .035, seg=30) for y in (.03, .045, .06, .075)]; cx(.045, .058, .016, 'brass', y=.06, z=.035, seg=6)
        with part('Cylinder strap', 'Holds the cylinder on the plate.', (0, .62, .05), 4):
            torus((0, .11, .3), 'z', .082, .006, 'strap', 40, 8)
            bx(-.02, .02, .188, .2, .285, .315, 'steel', .003)
        with part('Shoulder straps', 'Padded.', order=3, inst=[(-.09, 0, 0), (.09, 0, 0)], exi=lambda i: ((-.1, -.24, 0), (.1, -.24, 0))[i]):
            sweep(fillet([(0, 0, .55), (0, -.05, .6), (0, -.2, .56), (0, -.23, .3), (0, -.12, .1), (0, 0, .06)], .06, 5, False), rect(.05, .012), 'strap', up=(1, 0, 0))
            roundbox((0, -.225, .4), (.029, .011, .09), .008, 'strap'); bx(-.03, .03, -.246, -.232, .285, .3, 'steel', .003); bx(-.027, .027, -.2405, -.2385, .33, .345, 'reflex', 0)
        with part('Waist belt', 'Takes most of the weight.', (0, -.35, -.06), 3):
            P = [(.17 * math.cos(math.radians(a)), -.09 + .12 * math.sin(math.radians(a)), .05) for a in range(130, 411, 14)]; sweep(P, rect(.045, .008), 'strap', up=(0, 0, 1)); bx(-.03, .03, -.222, -.205, .025, .075, 'dark', .004)
            [bx(s * .012 - .005, s * .012 + .005, -.2245, -.221, .035, .065, 'black', .001) for s in (-1, 1)]; [sweep([(s * .159, -.03, .05), (s * .166, -.09, .05), (s * .154, -.14, .05)], rect(.075, .016), 'strap', up=(0, 0, 1)) for s in (-1, 1)]
        with part('Pressure gauge', 'Read every few minutes. A whistle sounds when the air runs low.', (-.28, -.32, .05), 2):
            pipe([(0, .06, .035), (-.12, .03, .1), (-.16, -.05, .5), (-.13, -.23, .5), (-.11, -.25, .36)], .006, 'rubber', .05, 10); gauge((-.11, -.26, .32), '-y', .03); cz(.355, .385, .01, 'brass', -.11, -.25, seg=12)
            torus((-.11, -.258, .32), 'y', .032, .005, 'rubber', 32, 8)
        with part('Demand valve', 'Gives air with each breath in.', (.3, -.5, .1), 2):
            pipe([(.05, .06, .035), (.13, .03, .1), (.17, -.05, .5), (.13, -.23, .55), (.05, -.3, .62)], .008, 'rubber', .05, 10); cy(-.37, -.3, .032, 'dark', 0, .655, seg=28); cy(-.375, -.37, .022, 'cred', 0, .655, seg=24)
            torus((0, -.355, .655), 'y', .032, .002, 'dark', 32, 6); [bx(-.02 + .01 * k, -.017 + .01 * k, -.3765, -.375, .643, .667, 'cred', 0) for k in range(5)]; cyl((.045, -.305, .627), (.03, -.32, .64), .013, 'dark', seg=20)
        with part('Face mask', 'Held a little above the pressure of the room, so that smoke cannot leak in.', (0, -.62, .3), 1):
            lathe([(0, 0), (.0, .06), (.03, .085), (.075, .095), (.08, .1), (.08, .09), (.035, .078), (.006, .055), (.006, 0)], 'glass', (0, -.28, .76), 'y', 40, ch=0, scale=(1.18, 1)); torus((0, -.2, .76), 'y', .1, .012, 'rubber', 40, 10); cy(-.3, -.27, .035, 'dark', 0, .655, seg=26)
            [pipe([(s * .09, -.2, .76 + z), (s * .1, -.12, .78 + z * 1.2), (s * .02, -.03, .8 + z)], .005, 'strap', .04, 6) for s in (-1, 1) for z in (-.05, .05)]
            torus((0, -.262, .76), 'y', .087, .004, 'dark', 48, 6); [box((s * .1, -.205, .76 + z), (.02, .012, .02), 'steel', .003) for s in (-1, 1) for z in (-.055, .055)]; lathe([(0, 0), (0, .032), (.02, .045), (.045, .05), (.045, .044), (.02, .038), (.006, 0)], 'rubber', (0, -.255, .7), 'y', 32, ch=0)
@model('breathing_apparatus', 'Breathing apparatus', GROUP)
def breathing_apparatus(): ba_set()

@model('firefighter_outfit', "Firefighter's outfit", GROUP)
def firefighter_outfit():
    J = joints('fire'); N = J['neck']; HY = N[1] - .03
    with part('Stand', 'The outfit hangs ready to wear in its own marked locker.', (0, 0.9, 0), 9):
        lathe([(0, 0), (0, .298), (.008, .3), (.022, .298), (.03, .28), (.03, 0)], 'dark', (0, 0, 0), 'z', 64, ch=0); [bolt((.055 * math.cos(q), .055 * math.sin(q), .03), 'z', .007) for q in (.8, 2.4, 3.9, 5.5)]; cz(.03, .06, .04, 'steel', seg=24); cz(.06, 1.45, .019, 'steel', 0, N[1], seg=20)
        lathe([(-.105, 0), (-.1, .035), (-.06, .066), (0, .078), (.05, .072), (.09, .045), (.105, 0)], 'wood', (0, HY, 1.69), 'z', 36, ch=0, scale=(1, 1.2)); cz(1.42, 1.62, .045, 'wood', 0, N[1], seg=24); prism([(-.17, 1.37), (-.15, 1.4), (0, 1.46), (.15, 1.4), (.17, 1.37), (.0, 1.4)], N[1] - .02, N[1] + .02, 'wood', 'y')
    with part('Trousers', 'Layers that keep heat and steam away from the skin.', (0, 0, -.12), 7):
        shape('fire', 'suit', 'turnout', lambda x, y, z, a: (z < 1.02) & (z > .27) & (a < .5), lambda x, y, z: .002 + .009 * np.clip((z - .33) / .1, 0, 1), .005, smooth=5)
        shape('fire', 'suit', 'lime', lambda x, y, z, a: (z < .47) & (z > .4) & (a < .5), .0125, .003, smooth=5, fine=1); shape('fire', 'suit', 'reflex', lambda x, y, z, a: (z < .448) & (z > .422) & (a < .5), .014, .003, smooth=5, fine=1)
    FY = lambda z: min(surface('fire', x, z) for x in (-.03, 0, .03)) - .018
    with part('Jacket', 'The outside is water-resistant.', (0, 0, .28), 6):
        shape('fire', 'suit', 'turnout', lambda x, y, z, a: (z > .86) | (a > .5), lambda x, y, z: .014 + .014 * np.clip((1.02 - z) / .12, 0, 1), .006, smooth=5)
        lathe([(0, .088), (-.01, .098), (.03, .092), (.085, .086), (.085, .079), (.02, .082)], 'turnout', (0, N[1] - .004, 1.47), 'z', 44, ch=0, scale=(1, 1.02))
        sweep([(0, FY(z) - .003, z) for z in (.9, .98, 1.06, 1.14, 1.22, 1.3, 1.38)], rect(.05, .007), 'turnout', up=(1, 0, 0)); [(box((0, FY(z) - .008, z), (.036, .006, .016), 'steel', .002), box((0, FY(z) - .012, z), (.014, .004, .01), 'dsteel', .001)) for z in (.94, 1.08, 1.22, 1.35)]
        [box((s * .115, surface('fire', s * .115, .97) - .026, .97), (.1, .014, .1), 'turnout', .005) for s in (-1, 1)]; [box((s * .115, surface('fire', s * .115, .97) - .034, 1.01), (.106, .006, .035), 'turnout', .002) for s in (-1, 1)]
    with part('Reflecting bands', 'Shine back in the light of a lamp.', (0, 0, .28), 6):
        for a, b in ((1.13, 1.19), (.885, .925)): shape('fire', 'suit', 'lime', lambda x, y, z, q: (z > a) & (z < b) & (q < .5), lambda x, y, z: .0155 + .014 * np.clip((1.02 - z) / .12, 0, 1), .002, smooth=5, fine=1); shape('fire', 'suit', 'reflex', lambda x, y, z, q: (z > a + (b - a) * .3) & (z < b - (b - a) * .3) & (q < .5), lambda x, y, z: .017 + .014 * np.clip((1.02 - z) / .12, 0, 1), .002, smooth=5, fine=1)
        shape('fire', 'suit', 'lime', lambda x, y, z, q: (z > 1.03) & (z < 1.08) & (q > .5), .0155, .002, smooth=5, fine=1); shape('fire', 'suit', 'reflex', lambda x, y, z, q: (z > 1.045) & (z < 1.065) & (q > .5), .017, .002, smooth=5, fine=1)
    with part('Helmet', 'Hard shell with a neck cloth.', (0, 0, .72), 3):
        lathe([(-.02, .134), (-.02, .165), (-.012, .168), (.004, .144), (.05, .137), (.09, .115), (.125, .07), (.145, .0), (.139, 0), (.118, .066), (.085, .109), (.05, .13), (.004, .136)], 'yellow', (0, HY, 1.74), 'z', 56, ch=0, scale=(.92, 1.08)); sweep([(0, HY + 1.08 * .148 * math.cos(q) * .97, 1.745 + .143 * math.sin(q)) for q in [PI * (.08 + .84 * k / 16) for k in range(17)]], rect(.022, .01), 'yellow', up=(1, 0, 0))
        [cx(*sorted((s * .124, s * .14)), .018, 'dark', y=HY - .01, z=1.76, seg=24) for s in (-1, 1)]; lathe([(0, .128), (0, .133), (.16, .137), (.16, .132)], 'turnout', (0, HY + .004, 1.565), 'z', 34, 15, 165, ch=0); decal((0, HY - .1535, 1.79), (0, -1, .25), .07, .05, 'text:FIRE')
    with part('Visor', 'Gold-coloured, to throw the heat back.', (0, -.42, .72), 2): lathe([(0, .143), (0, .146), (.06, .15), (.15, .151), (.15, .148), (.06, .147)], 'visor', (0, HY - .004, 1.585), 'z', 44, 212, 328, ch=0, scale=(.94, 1.06)); lathe([(0, .146), (0, .152), (.012, .153), (.012, .147)], 'dark', (0, HY - .004, 1.727), 'z', 44, 212, 328, ch=0, scale=(.94, 1.06))
    with part('Gloves', 'Protect against heat and cuts.', order=4, ex=(0, -.4, -.12)): glove_pair('fire', 'foam', .006, .09, .056)
    with part('Boots', 'Rubber that does not conduct electricity.', order=5, ex=(0, -.35, -.25)): boots('fire', 'rubber', 'cyellow', .34, r=.068)
    with part('Breathing apparatus', 'Air for the work inside the smoke. It has a model of its own.', (0, .8, .1), 5):
        bottle(0, .25, .95, .075, .49, 'yellow', False); [torus((0, .25, z), 'z', .076, .0025, 'black', 40, 6) for z in (1.0, 1.3)]; prism([(-.1, .95), (.1, .95), (.12, 1.05), (.07, 1.2), (.09, 1.42), (.05, 1.5), (-.05, 1.5), (-.09, 1.42), (-.07, 1.2), (-.12, 1.05)], .15, .17, 'plastic', 'y'); cz(.9, .96, .017, 'brass', 0, .25, seg=18); cx(-.05, .0, .02, 'rubber', y=.25, z=.915, seg=24); torus((0, .25, 1.25), 'z', .08, .006, 'strap', 40, 6)
        for s in (-1, 1): F = lambda z: surface('fire', s * .1, z) - .028; sweep(fillet([(s * .1, .155, 1.43), (s * .11, .06, 1.475), (s * .11, -.06, 1.475), (s * .105, F(1.36), 1.4), (s * .1, F(1.25), 1.25), (s * .11, F(1.08), 1.08), (s * .21, -.05, 1.0), (s * .19, .1, .99), (s * .08, .155, 1.0)], .05, 4, False), rect(.042, .009), 'strap', up=(1, 0, 0)); bx(s * .1 - .026, s * .1 + .026, F(1.2) - .012, F(1.2) - .001, 1.19, 1.205, 'steel', .002)
    LY = surface('fire', .13, 1.2) - .04
    with part('Safety lamp', 'Safe to use where there may be gas.', (.42, -.45, .1), 2): bx(.105, .165, LY - .028, LY, 1.1, 1.2, 'cyellow', .008); cy(LY - .05, LY - .02, .03, 'cyellow', .135, 1.175, seg=32); torus((.135, LY - .05, 1.175), 'y', .028, .003, 'black', 32, 6); cy(LY - .053, LY - .05, .025, 'lens_w', .135, 1.175, seg=30); pipe([(.115, LY - .01, 1.2), (.115, LY - .01, 1.225), (.155, LY - .01, 1.225), (.155, LY - .01, 1.2)], .005, 'black', .01, 8)
    with part('Axe', 'With an insulated handle.', (-.62, -.3, -.1), 2): cyl((-.275, -.03, .62), (-.275, -.03, 1.0), .013, 'wood', seg=18, r2=.011); prism([(-.3, .945), (-.33, .94), (-.375, .905), (-.39, .955), (-.375, 1.0), (-.33, .975), (-.3, .972), (-.262, .972), (-.2, .955), (-.262, .945)], -.039, -.021, 'steel', 'y', ch=.004); cyl((-.275, -.03, .62), (-.275, -.03, .78), .0165, 'rubber', seg=18); [torus((-.275, -.03, .64 + .02 * k), 'z', .0165, .0015, 'rubber', 18, 5) for k in range(7)]
    with part('Lifeline', 'Fire-proof rope with a hook. The person outside feels every pull.', (.5, -.2, -.2), 3): pipe(helix((.285, -.02, .72), '-z', .06, .013, 8, 20), .0062, 'hose', 0, 8); [torus((.285, -.02 + s * .06, .67), 'x', .012, .003, 'strap', 14, 6) for s in (-1, 1)]; pipe([(.285, .02, .735), (.262, .02, .775), (.262, -.05, .79), (.285, -.06, .74)], .005, 'steel', .015, 8, closed=True); sweep([(.235, -.02, 1.0), (.262, -.02, .9), (.262, -.02, .785)], rect(.022, .004), 'strap', up=(0, 1, 0))

@model('escape_breathing_set', 'Escape breathing set', GROUP)
def escape_breathing_set():
    with part('Bag', 'Orange, and hung where everyone can see it.', (0, 0, -.05), 8):
        shell_bag(.17, .1, .36)
        [pipe([(s * .16, -.1015, .02), (s * .16, -.1015, .33)], .0016, 'cwhite', 0, 5) for s in (-1, 1)]; bx(-.172, .172, -.1025, -.1, .215, .245, 'reflex', .0005)
    with part('Flap', 'Opens with one pull.', (0, .32, .3), 7):
        prism([(-.105, .355), (.0, .385), (.105, .355), (.105, .345), (.0, .375), (-.105, .345)], -.172, .172, 'suit', 'x'); bx(-.03, .03, -.112, -.106, .3, .355, 'cyellow', .003)
        [bx(-.028 + .008 * k, -.024 + .008 * k, -.1135, -.112, .305, .35, 'cred', 0) for k in range(7)]
    # The bag opens at the top, so everything is lifted out first
    with moved(0, 0, .42, since=.1, until=.55):
        with part('Air cylinder', 'Only for getting out. It is never used for fighting a fire.', (-.3, 0, .0), 5):
            lathe([(0, 0), (0, .025), (.03, .045), (.22, .045), (.255, .03), (.265, .012), (.265, 0)], 'yellow', (-.09, .03, .03), 'z', 34, ch=0); band(.12, .16, .046, 'black', (-.09, .03))
            [torus((-.09, .03, z), 'z', .0455, .0014, 'black', 36, 5) for z in (.07, .24)]; decal((-.09, -.0165, .2), '-y', .05, .04, 'form')
        with part('Valve', 'Opens by itself when the bag is opened.', (-.3, 0, .14), 4):
            cz(.29, .325, .013, 'brass', -.09, .03, seg=16); cx(-.09, -.05, .009, 'brass', y=.03, z=.31, seg=12); cx(-.135, -.09, .014, 'dark', y=.03, z=.31, seg=16)
            cz(.284, .296, .016, 'brass', -.09, .03, seg=6); [cx(-.132 + .008 * k, -.128 + .008 * k, .0152, 'dark', y=.03, z=.31, seg=20) for k in range(5)]
        with part('Pull pin', 'Comes out with the flap and starts the air.', (-.42, -.1, .22), 2): cx(-.17, -.135, .0025, 'steel', y=.03, z=.31, seg=8); torus((-.183, .03, .31), 'y', .014, .0025, 'cred', 20, 6)
        with part('Pressure gauge', 'Green means ready.', (-.3, -.22, .12), 3): gauge((-.09, .01, .31), '-y', .017)
        with part('Air hose', 'Leads the air into the hood.', (-.05, -.16, .2), 3):
            pipe([(-.05, .03, .31), (0, .03, .33), (.04, .02, .28), (.06, .0, .2)], .006, 'rubber', .03, 10)
            cyl((-.05, .03, .31), (-.035, .03, .313), .009, 'brass', seg=6)
        with part('Hood', 'Fits over glasses and a beard. It is pulled over the head.', (.32, -.1, .05), 1):
            lathe([(0, .055), (0, .06), (.03, .105), (.13, .115), (.21, .085), (.24, 0), (.236, 0), (.206, .081), (.13, .111), (.03, .101)], 'lime', (.06, .0, .06), 'z', 40, ch=0, scale=(.62, .76))
            pipe([(.06 + .62 * r * math.cos(q), .76 * r * math.sin(q), .06 + z) for z, r in ((.03, .1058), (.13, .1158), (.21, .0858), (.238, .012)) for q in (PI / 2,)], .0016, 'cwhite', .02, 6)
        with part('Window', 'Clear and wide.', (.32, -.3, .05), 0): lathe([(0, .117), (0, .12), (.11, .12), (.11, .117)], 'glass', (.06, .0, .1), 'z', 36, 205, 335, ch=0, scale=(.62, .76)); [lathe([(z, .1165), (z, .1215), (z + .006, .1215), (z + .006, .1165)], 'dark', (.06, .0, .1), 'z', 36, 203, 337, ch=0, scale=(.62, .76)) for z in (-.003, .107)]
        with part('Neck seal', 'Rubber. It keeps the smoke out.', (.32, -.1, -.1), 2): lathe([(0, .035), (0, .06), (.006, .06), (.006, .035)], 'rubber', (.06, 0, .056), 'z', 36, scale=(.62, .85))
    with part('Instructions', 'Short and clear.', (0, -.42, 0), 1): decal((0, -.1012, .17), '-y', .24, .12, 'text:ESCAPE SET/PULL TO OPEN')
def shell_bag(w, d, h):
    bx(-w, w, d - .006, d, 0, h, 'suit', .004); bx(-w, w, -d, -d + .006, 0, h - .013, 'suit', .004); [bx(s * w - .003, s * w + .003, -d, d, 0, h - .015, 'suit', .002) for s in (-1, 1)]; bx(-w, w, -d, d, 0, .008, 'suit', .004)
    pipe([(-.07, d + .002, h - .02), (-.07, d + .01, h + .06), (.07, d + .01, h + .06), (.07, d + .002, h - .02)], .009, 'strap', .04, 8)

@model('escape_route_light', 'Escape route light', GROUP)
def escape_route_light():
    with part('Back plate', 'Bolted above the door.', (0, .16, .0), 8):
        bx(-.24, .24, .05, .056, .0, .2, 'galv', .003); [cy(.04, .05, .006, 'steel', x, .1, seg=10) for x in (-.21, .21)]
        [bolt((x, .05, z), '-y', .005) for x in (-.225, .225) for z in (.02, .18)]
    with part('Housing', 'Keeps water out.', (0, .06, 0), 7):
        frame_box(-.24, .24, -.01, .05, .0, .2, 'wplastic', .005)
        prism(rrect(.46, .18, .008, 0, .1), -.0125, -.01, 'rubber', 'y', [rrect(.45, .17, .006, 0, .1)], ch=0); [bx(-.2405, -.2395, 0, .04, .06 + .012 * k, .066 + .012 * k, 'gplastic', 0) for k in range(7)]
    with part('Battery', 'Keeps the lamp lit when every other supply has failed.', (-.3, -.05, .12), 5):
        [cx(-.21 + .062 * k, -.152 + .062 * k, .013, 'cgreen', y=.032, z=.03, seg=18) for k in range(5)]; bx(-.215, .1, .02, .044, .015, .02, 'black', .001)
        [cx(-.2095 + .062 * k, -.2065 + .062 * k, .0045, 'silver', y=.032, z=.03, seg=12) for k in range(5)]; [cx(-.2 + .062 * k, -.165 + .062 * k, .0132, 'cwhite', y=.032, z=.03, seg=18) for k in range(5)]; bx(-.217, .102, .0185, .02, .024, .036, 'black', 0)
    with part('Charger board', 'Charges the battery and switches over in a blink.', (.3, -.05, .12), 5):
        bx(.115, .22, .035, .038, .015, .06, 'pcb', 0); [bx(.125 + .03 * k, .145 + .03 * k, .026, .035, .02, .05, 'plastic', .001) for k in range(3)]
        [cy(.026, .035, .004, 'dsteel', .205, z, seg=14) for z in (.03, .045)]; [bx(.12 + .02 * k, .13 + .02 * k, .033, .035, .053, .058, 'silver', 0) for k in range(4)]
    with part('LED strips', 'Use little power, so the battery lasts long.', (0, -.1, .17), 4): [bx(-.2, .2, .022, .026, z, z + .012, 'alu', 0) for z in (.09, .16)]; [bx(-.19 + .042 * k, -.18 + .042 * k, .019, .022, z + .002, z + .01, 'lens_w', 0) for k in range(10) for z in (.09, .16)]
    with part('Sign', 'Green and white. The arrow shows the way to the muster station.', (0, -.2, 0), 2): decal((0, -.0125, .1), '-y', .44, .165, 'exit'); bx(-.235, .235, -.012, -.01, .008, .192, 'wplastic', .001)
    with part('Front frame', 'Holds the sign, with a rubber seal behind it.', (0, -.32, 0), 1):
        prism(rrect(.49, .21, .012, 0, .1), -.022, -.012, 'gplastic', 'y', [rrect(.44, .165, .006, 0, .1)])
        [bolt((x, -.0205, z), '-y', .002) for x in (-.232, .232) for z in (.012, .188)]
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
        [sweep([(t * L, s * (_beam(t) + .098), _gun(t) + .03) for t in TS], rect(.05, .02), 'black', up=(0, 0, 1)) for s in (-1, 1)]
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
        [pipe([(x + .6, s * .55, 4.1), (x + .6, s * .55, 4.22), (x - .6, s * .55, 4.22), (x - .6, s * .55, 4.1)], .018, 'steel', .05, 8) for s in (-1, 1)]; cyl((x - .3, 0, 4.1), (x - .3, 0, 4.18), .06, 'steel', seg=20); torus((x + .3, 0, 4.12), 'z', .092, .012, 'steel', 24, 6)
    with part('Seats and belts', 'Everybody sits strapped in, along the sides and in the middle.', (0, 0, 1.45), 4):
        [bx(-3.0, 2.9, s * 1.05 - .24, s * 1.05 + .24, 1.86, 1.94, 'seat', .02) for s in (-1, 1)]; bx(-1.6, 2.9, -.3, .3, 1.86, 1.94, 'seat', .02); bx(-1.6, 2.9, -.05, .05, 1.94, 2.4, 'seat', .02)
        [bx(-2.8 + .5 * i, -2.74 + .5 * i, s * 1.05 - .22, s * 1.05 + .22, 1.942, 1.95, 'cred', 0) for i in range(12) for s in (-1, 1)]; [bx(-1.4 + .5 * i, -1.34 + .5 * i, -.28, .28, 1.942, 1.95, 'cred', 0) for i in range(9)]
        [bx(x - .04, x + .04, s * 1.05 - .2, s * 1.05 + .2, 1.35, 1.86, 'gplastic', .01) for x in (-2.6, -1.2, .2, 1.6, 2.6) for s in (-1, 1)]
    with part('Engine', 'A diesel engine that can be started by hand or by battery, also in cold weather.', (-1.1, 0, 1.6), 5):
        bx(-3.5, -2.6, -.27, .27, 1.4, 1.75, 'castgreen', .03); [cz(1.75, 1.98, .1, 'castgreen', -3.32 + .27 * i, 0, seg=20) for i in range(3)]; cx(-2.6, -2.5, .22, 'castdark', z=1.55, seg=30); cx(-3.7, -3.5, .13, 'castgreen', z=1.45, seg=24); [pipe([(-3.32 + .27 * i, .1, 1.9), (-3.32 + .27 * i, .3, 1.9), (-3.6, .3, 1.9)], .035, 'hot', .06, 10) for i in range(3)]
        [bx(-3.45 + .27 * i, -3.19 + .27 * i, -.12, .12, 1.98, 2.03, 'castdark', .01) for i in range(3)]; [cx(-3.5 - .012 * k, -3.494 - .012 * k, .15, 'castdark', z=1.45, seg=30) for k in range(3)]; bx(-3.4, -2.7, -.33, -.27, 1.5, 1.62, 'castdark', .01); cx(-3.38, -3.18, .05, 'orange', y=-.33, z=1.52, seg=24); [bolt((-3.4 + .16 * k, -.27, 1.7), '-y', .014) for k in range(5)]; bx(-3.6, -2.5, .22, .3, 1.36, 1.42, 'dsteel', .005); bx(-3.6, -2.5, -.3, -.22, 1.36, 1.42, 'dsteel', .005)
    with part('Propeller and rudder', 'The ring protects people in the water.', (-1.3, 0, 0), 6):
        cx(-5.05, -4.75, .36, 'bitt', z=1.35, ri=.31, seg=30); cx(-5.1, -3.7, .04, 'steel', z=1.35, seg=16)
        for i in range(3):
            with at(-4.9, 0, 1.35, rx=120 * i):
                with at(0, 0, 0, rz=35): bx(-.02, .02, -.09, .09, .04, .3, 'bronze')
        prism([(-5.4, 1.0), (-5.12, .98), (-5.12, 1.75), (-5.35, 1.7)], -.025, .025, 'bitt')
        cx(-5.0, -4.8, .07, 'bronze', z=1.35, seg=28); lathe([(-.12, 0), (-.08, .045), (0, .07), (0, 0)], 'bronze', (-5.0, 0, 1.35), 'x', 28, ch=0); [box((-4.9, .335 * math.cos(q), 1.35 + .335 * math.sin(q)), (.12, .03, .03), 'steel', .004) for q in (PI / 2, -PI / 2)]; cz(1.7, 1.95, .03, 'steel', -5.2, 0, seg=20)
    with part('Lifting hooks', 'Both let go at the same moment, when the boat is afloat.', order=3, inst=[(-3.62, 0, 0), (3.62, 0, 0)], exi=lambda i: (0, 0, 1.75)):
        z = _roof(.77); cz(z - .5, z + .12, .1, 'steel', seg=20); torus((0, 0, z + .24), 'y', .12, .04, 'steel', 24, 8); bx(-.12, .12, -.05, .05, z + .0, z + .14, 'cred', .01)
        cy(-.07, .07, .035, 'steel', 0, z + .1, seg=24); [bolt((0, s * .07, z + .1), 'y' if s > 0 else '-y', .02) for s in (-1, 1)]; lathe([(0, .11), (0, .2), (.02, .2), (.03, .11)], 'steel', (0, 0, z - .03), 'z', 32)
    with part('Emergency store', 'Water, food, first aid, flares and a radar transponder.', (1.4, 0, .9), 5):
        bx(3.0, 3.6, -.4, .4, 1.75, 2.1, 'cyellow', .03); bx(3.1, 3.3, -.3, -.05, 2.1, 2.25, 'white', .02); bx(3.18, 3.22, -.21, -.14, 2.25, 2.252, 'cred', 0); bx(3.15, 3.25, -.19, -.16, 2.25, 2.252, 'cred', 0)
        [bx(3.12 + .5 * k - .02, 3.12 + .5 * k + .02, -.41, -.4, 1.8, 2.05, 'black', .003) for k in (0, .7)]; [cz(2.1, 2.3, .03, 'cred', 3.4 + .07 * k, .1, seg=18) for k in range(3)]; cz(2.1, 2.33, .04, 'orange', 3.45, .28, seg=20)
    X = 3.62; hz = _roof(.77)
    with part('Davit frames', 'Welded to the deck.', order=8, inst=[(-X, 0, 0), (X, 0, 0)], exi=lambda i: (0, 2.0, -.2)):
        sweep(fillet([(0, 1.95, .1), (0, 1.95, 4.1)], .7, 5, False), rect(.22, .34), 'white', up=(1, 0, 0)); bx(-.3, .3, 1.6, 2.3, 0, .16, 'white', .01); bx(-.12, .12, -1.5, 2.1, .06, .34, 'white', .01)
        [bolt((x, y, .16), 'z', .025) for x in (-.24, .24) for y in (1.68, 1.95, 2.22)]; prism([(1.78, .34), (1.5, .34), (1.78, .95)], -.02, .02, 'white', 'x', ch=0); [box((0, 1.95, z), (.25, .37, .03), 'white', .005) for z in (1.4, 2.6)]; [bolt((x, y, .34), 'z', .02) for x in (-.08, .08) for y in (-1.4, -.5, .5, 1.2)]
    with part('Davit arms', 'Swing the boat out over the side. Its own weight does the work, so no engine is needed.', order=7, inst=[(-X, 0, 0), (X, 0, 0)], exi=lambda i: (0, 1.5, 1.4)):
        sweep(fillet([(0, 1.95, 4.1), (0, 1.35, 4.95), (0, -.12, 4.95)], .7, 5, False), rect(.22, .34), 'white', up=(1, 0, 0)); cx(-.16, .16, .13, 'steel', y=1.95, z=4.05, seg=22)
        [cx(*sorted((s * .16, s * .185)), .09, 'dsteel', y=1.95, z=4.05, seg=6) for s in (-1, 1)]; [box((0, y, 4.95), (.245, .03, .36), 'white', .005) for y in (.0, .7)]; prism([(1.9, 4.62), (1.35, 4.8), (1.5, 4.8), (1.9, 4.5)], -.02, .02, 'white', 'x', ch=0)
    with part('Cradles', 'Carry the boat at sea.', order=7, inst=[(-X, 0, 0), (X, 0, 0)], exi=lambda i: (0, -2.6, -.9)):
        [prism([(y - .14, .34), (y + .14, .34), (y + .3 * (1 if y > 0 else -1) + .1, 1.42), (y + .3 * (1 if y > 0 else -1) - .1, 1.38)], -.1, .1, 'white', 'x') for y in (-1.0, 1.0)]; bx(-.1, .1, -1.12, 1.12, .84, .98, 'bitt', .01)
        [bolt((s * .1, y, .5), 'x' if s > 0 else '-x', .018) for s in (-1, 1) for y in (-1.02, 1.02)]
    with part('Wire ropes', 'Run from the winch over the pulleys to the hooks.', (0, .6, 2.2), 6): [(cz(hz + .55, 4.6, .022, 'steel', s * X, y, seg=8), 0) for s in (-1, 1) for y in (-.12, .12)]; [pipe([(s * X, .15, 4.95), (s * X, 1.4, 5.12), (s * X, 2.2, 4.3), (s * X * .5, 2.2, 1.0), (s * .5, 2.1, .9)], .02, 'steel', .2, 8) for s in (-1, 1)]
    with part('Pulleys', 'Turn the ropes and share the load.', order=5, inst=[(-X, 0, 0), (X, 0, 0)], exi=lambda i: (0, 2.6, .9)):
        cx(-.07, .07, .19, 'yellow', y=0, z=hz + .5, seg=26); cx(-.09, .09, .24, 'yellow', y=0, z=4.72, seg=28)
        [cx(*sorted((s * .075, s * .095)), .06, 'steel', y=y, z=q, seg=6) for s in (-1, 1) for y, q in ((0, hz + .5),)]; [cx(*sorted((s * .09, s * .115)), .07, 'steel', y=0, z=4.72, seg=6) for s in (-1, 1)]; [torus((x, 0, hz + .5), 'x', .185, .014, 'yellow', 32, 6) for x in (-.055, .055)]; [torus((x, 0, 4.72), 'x', .235, .014, 'yellow', 36, 6) for x in (-.075, .075)]
    with part('Winch', 'Lowers the boat by its own weight, with a brake that holds when nobody touches it. A motor lifts it back.', (0, 1.6, -.3), 6):
        cx(-.9, .9, .26, 'green', y=2.1, z=.62); cx(.9, 1.7, .2, 'dgreen', y=2.1, z=.62); [cx(x - .03, x + .03, .4, 'green', y=2.1, z=.62) for x in (-.95, 0, .95)]; bx(-1.1, 1.8, 1.85, 2.35, 0, .18, 'dgreen', .01); cyl((-1.05, 2.1, .62), (-1.05, 2.6, 1.0), .025, 'red', seg=12); cx(-1.08, -.96, .04, 'steel', y=2.1, z=.62)
        [torus((-.86 + .044 * k, 2.1, .62), 'x', .262, .02, 'steel', 40, 6) for k in range(40) if abs(-.86 + .044 * k) > .06]; [lathe([(0, .19), (0, .215), (.012, .215), (.012, .19)], 'dgreen', (.95 + .05 * k, 2.1, .62), 'x', 40, ch=0) for k in range(13)]; cx(1.7, 1.78, .17, 'dgreen', y=2.1, z=.62, seg=40); [bolts((x, 2.1, .62), d, .34, 8, .018) for x, d in ((-.98, '-x'), (.98, 'x'))]; bx(1.15, 1.45, 1.92, 2.0, .7, .9, 'lgrey', .008); nameplate((1.3, 1.9, .5), '-y', .2, .1); cyl((-1.05, 2.52, .94), (-1.05, 2.6, 1.0), .035, 'black', seg=18); [bx(x - .06, x + .06, 1.9, 2.3, .18, .3, 'dgreen', .01) for x in (-.95, 0, .95, 1.5)]
    with part('Lashings', 'Straps that hold the boat at sea. They are let go first.', (0, 0, 3.6), 4):
        for x in (-1.6, 3.3):
            t = x / L; g, top = _gun(t), _roof(t); over = [(_side(t, g + (top - g) * k) + .03, g + (top - g) * k + .02) for k in (.12, .35, .6, .8, .93)]
            w = _beam(t) + .145; b = w + .025
            sweep([(x, -b, .3), (x, -w, g - .05)] + [(x, -y, z) for y, z in over] + [(x, 0, top + .03)] + [(x, y, z) for y, z in over[::-1]] + [(x, w, g - .05), (x, b, .5)], rect(.08, .014), 'cyellow', up=(1, 0, 0)); bx(x - .05, x + .05, -b - .022, -b + .022, .16, .4, 'steel', .008); bx(x - .05, x + .05, b - .022, b + .022, .16, .55, 'steel', .008)
    with part('Tie bar', 'Keeps both arms in line.', (0, 2.0, .6), 8):
        cx(-X, X, .08, 'white', y=1.95, z=3.6, seg=18)
        [cx(*sorted((s * (X - .13), s * (X - .11))), .15, 'white', y=1.95, z=3.6, seg=30) for s in (-1, 1)]

@model('liferaft', 'Liferaft', GROUP)
def liferaft():
    r, h = .34, .62
    with part('Cradle', 'Beside the rail, so that the raft can roll straight into the sea.', (0, 0, -.35), 9):
        [prism([(-.42, 0), (.42, 0), (.42, .06), (.3, .12), (.18, .2), (0, .24), (-.18, .2), (-.3, .12), (-.42, .06)], x - .03, x + .03, 'galv', 'x') for x in (-.38, .38)]; [bx(-.5, .5, y - .03, y + .03, 0, .05, 'galv', .004) for y in (-.34, .34)]
        [bolt((x, y, .05), 'z', .008) for x in (-.47, .47) for y in (-.34, .34)]; [bead([(x, -.33 + .02 * k, .062) for k in range(2)], .004, 'galv') for x in (-.41, .41)]
    with part('Lower half', 'The two halves burst apart when the raft fills with gas.', (0, 0, 0), 8):
        lathe([(0, 0), (0, r * .9), (.06, r), (1.24, r), (1.3, r * .9), (1.3, 0), (1.29, 0), (1.285, r * .87), (1.23, r - .015), (.07, r - .015), (.015, r * .87), (.01, 0)], 'wplastic', (-.65, 0, h - .06), 'x', 48, 90, 270, ch=0); [torus((x, 0, h - .06), 'x', r, .012, 'wplastic', 40, 8, 90, 270) for x in (-.45, -.22, .22, .45)]
        [bx(-.66, .66, s * (r + .008) - .012, s * (r + .008) + .012, h - .072, h - .0605, 'wplastic', .002) for s in (-1, 1)]; [bolt((-.6 + .24 * k, s * (r + .012), h - .072), '-z', .006) for k in range(6) for s in (-1, 1)]
    with part('Folded raft', 'Two rings of tube one above the other, a floor and a tent.', (0, 0, 0.5), 6):
        cx(-.52, .52, .25, 'raft', z=h - .06, seg=36); [torus((-.44 + .125 * i, 0, h - .06), 'x', .245, .02, 'raft' if i % 2 else 'black', 36, 8) for i in range(8)]
        [cx(-.5, .5, .012, 'black', y=.25 * math.cos(q), z=h - .06 + .25 * math.sin(q), seg=10) for q in (.4, 1.2, 2.2, 3.4, 4.6, 5.6)]; [bx(-.3 + .3 * k, -.24 + .3 * k, -.262, -.252, h - .14, h + .02, 'reflex', .002) for k in range(3)]
    with part('Gas cylinder', 'Fills the raft when the line is pulled.', (0, -0.55, 0.5), 5):
        lathe([(0, 0), (0, .04), (.03, .06), (.5, .06), (.55, .03), (.57, .014), (.57, 0)], 'co2', (-.3, -.21, h - .22), 'x', 30, ch=0); cx(.27, .33, .018, 'brass', y=-.21, z=h - .22, seg=14)
        cx(.33, .36, .026, 'brass', y=-.21, z=h - .22, seg=6); cable([(.3, -.21, h - .2), (.3, -.24, h - .12), (.2, -.255, h - .06)], .006, 'black'); [torus((x, -.21, h - .22), 'x', .061, .004, 'strap', 28, 6) for x in (-.15, .1)]
    with part('Emergency pack', 'Water, food, flares, a repair kit and paddles.', (0, 0.6, 0.5), 5):
        bx(-.28, .28, .1, .27, h - .22, h + .0, 'cyellow', .03); bx(-.2, .2, .095, .1, h - .16, h - .06, 'white', 0)
        [bx(x - .02, x + .02, .094, .276, h - .225, h + .004, 'strap', .002) for x in (-.24, .24)]; decal((0, .0945, h - .11), '-y', .36, .08, 'text:SURVIVAL KIT')
    with part('Upper half', 'Rain-proof.', (0, 0, 1.05), 3):
        lathe([(0, 0), (0, r * .9), (.06, r), (1.24, r), (1.3, r * .9), (1.3, 0), (1.29, 0), (1.285, r * .87), (1.23, r - .015), (.07, r - .015), (.015, r * .87), (.01, 0)], 'wplastic', (-.65, 0, h - .05), 'x', 48, -90, 90, ch=0); [torus((x, 0, h - .05), 'x', r, .012, 'wplastic', 40, 8, -90, 90) for x in (-.45, -.22, .22, .45)]
        [bx(-.66, .66, s * (r + .008) - .012, s * (r + .008) + .012, h - .0505, h - .039, 'wplastic', .002) for s in (-1, 1)]; [bolt((-.6 + .24 * k, s * (r + .012), h - .039), 'z', .006) for k in range(6) for s in (-1, 1)]
    with part('Plate', 'Name of the maker, number of people and date of the last service.', (0, -.35, 1.05), 1): decal((0, -.262, .8), (0, -.76, .65), .4, .2, 'text:LIFERAFT/25 PERSONS')
    with part('Lashing straps', 'Hold the raft on its cradle.', order=2, inst=[(-.33, 0, 0), (.33, 0, 0)], exi=lambda i: (0, 0, 1.45)):
        sweep([(0, -r - .032, h - .2)] + [(0, (r + .032) * math.sin(math.radians(a)), h - .055 + (r + .014) * math.cos(math.radians(a))) for a in range(-90, 91, 10)] + [(0, r + .032, h - .2)], rect(.045, .005), 'cblue', up=(1, 0, 0)); [cyl((0, s * .385, h - .2), (0, s * .385, .09), .008, 'steel', seg=8) for s in (-1, 1)]
        [box((0, s * .387, h - .17), (.05, .012, .05), 'steel', .003) for s in (-1, 1)]; [torus((0, s * .385, .09), 'x', .014, .004, 'steel', 20, 6) for s in (-1, 1)]
    with part('Hydrostatic release', 'If the ship sinks, the water pressure makes it cut the straps. The raft then floats up by itself.', (0, -.55, -.12), 1):
        cy(-.44, -.38, .05, 'gplastic', 0, .12, seg=30); cy(-.45, -.44, .03, 'cred', 0, .12, seg=26); bx(-.02, .02, -.46, -.36, .05, .08, 'steel', .003); pipe([(0, -.41, .17), (0, -.4, .28), (-.33, -.37, .3)], .006, 'hose', .04, 8); pipe([(0, -.41, .17), (.02, -.4, .28), (.33, -.37, .3)], .006, 'hose', .04, 8)
        [bolt((.034 * math.cos(q), -.44, .12 + .034 * math.sin(q)), '-y', .004) for q in (.5, 1.55, 2.6, 3.65, 4.7, 5.75)]; torus((0, -.41, .17), 'x', .012, .003, 'steel', 18, 6); decal((0, -.4505, .12), '-y', .035, .02, 'text:HRU')
    with part('Painter', 'The long line to the ship. Pulling it opens the raft.', (.75, -.2, .1), 2): pipe([(.62, -.1, h - .1), (.72, -.2, h - .16), (.72, -.36, .35), (.5, -.42, .14), (.1, -.42, .1)], .008, 'cyellow', .06, 8)

def torso(z0, z1, a, b, mat): lathe([(0, a - .03), (0, a), (z1 - z0, b), (z1 - z0, b - .03)], mat, (0, 0, z0), 'z', 40, ch=0, scale=(.68, 1))
@model('lifejacket', 'Lifejacket', GROUP)
def lifejacket():
    with part('Stand', 'Shows how the jacket is worn.', (0, 0, -0.1), 9): cz(0, .02, .2, 'dark', seg=36); cz(.02, .85, .018, 'steel', seg=14); lathe([(0, 0), (0, .13), (.02, .148), (.12, .15), (.22, .168), (.33, .188), (.38, .182), (.42, .155), (.455, .1), (.48, .064), (.52, .056), (.6, .054), (.6, 0)], 'wood', (0, 0, .4), 'z', 48, ch=0, scale=(.55, 1)); lathe([(-.12, 0), (-.112, .035), (-.07, .068), (0, .083), (.055, .076), (.1, .045), (.117, 0)], 'wood', (0, -.008, 1.083), 'z', 40, ch=0, scale=(1.05, 1.0)); [bolt((.055 * math.cos(q), .055 * math.sin(q), .02), 'z', .006) for q in (.8, 2.4, 3.9, 5.5)]; cz(.02, .045, .032, 'steel', seg=24)
    with part('Front foam', 'Most of the foam lies on the chest. It turns the wearer on the back, with the mouth clear of the water.', order=5, inst=[(-.095, 0, 0), (.095, 0, 0)], exi=lambda i: ((-.24, -.34, 0), (.24, -.34, 0))[i]): roundbox((0, -.165, .62), (.0825, .045, .21), .026, 'foam'); [bx(-.081, .081, -.2105, -.2095, z, z + .0015, 'cream', 0) for z in (.52, .62, .72)]
    with part('Front cover', 'Bright orange, easy to see from far away.', order=3, inst=[(-.095, 0, 0), (.095, 0, 0)], exi=lambda i: ((-.24, -.62, 0), (.24, -.62, 0))[i]): roundbox((0, -.1635, .62), (.093, .0585, .225), .034, 'suit'); [pipe([(-.09, -.19, z), (-.06, -.2205, z), (.06, -.2205, z), (.09, -.19, z)], .0022, 'boatdark', .02, 6) for z in (.455, .7, .79)]; pipe([(-.0935, -.16, .45), (-.0935, -.16, .79)], .003, 'strap', 0, 6)
    with part('Collar', 'Holds the head up.', (0, 0, 0.45), 4):
        sweep([(.1, -.155, .82)] + [(.135 * math.sin(math.radians(a)), .02 - .13 * math.cos(math.radians(a)), .885 + .035 * (1 - math.cos(math.radians(a)))) for a in range(52, 309, 12)] + [(-.1, -.155, .82)], rrect(.075, .1, .03), 'suit', up=(0, -.3, 1))
        pipe([(.1, -.2, .82)] + [((.135 + .037) * math.sin(math.radians(q)), .02 - (.13 + .037) * math.cos(math.radians(q)), .885 + .035 * (1 - math.cos(math.radians(q)))) for q in range(52, 309, 16)] + [(-.1, -.2, .82)], .0022, 'boatdark', 0, 6)
    with part('Back panel', 'Thinner than the front.', (0, .42, 0), 5): roundbox((0, .1375, .66), (.16, .0275, .16), .024, 'suit'); [pipe([(-.13, .164, z), (.13, .164, z)], .0022, 'boatdark', 0, 6) for z in (.6, .72)]; bx(-.09, .09, .163, .1665, .78, .8, 'reflex', .0005)
    with part('Reflecting tape', 'Shines in the beam of a searchlight.', (0, -.85, .1), 2):
        [bx(x - .06, x + .06, -.2265, -.2225, z, z + .05, 'reflex', .001) for x in (-.095, .095) for z in (.76, .56)]
        [pipe([(x - .056, -.2272, z), (x + .056, -.2272, z)], .0008, 'cwhite', 0, 4) for x in (-.095, .095) for z in (.565, .605, .765, .805)]
    with part('Belt', 'Goes round the body and closes with one click.', (0, 0, -0.35), 1):
        sweep([(.215 * math.sin(math.radians(a)), -.03 - .2 * math.cos(math.radians(a)), .5) for a in range(0, 360, 10)], rect(.04, .005), 'strap', True, up=(0, 0, 1)); bx(-.035, .035, -.245, -.226, .478, .522, 'dark', .005)
        [bx(s * .012 - .005, s * .012 + .005, -.2465, -.2445, .488, .512, 'black', .001) for s in (-1, 1)]; bx(.05, .1, -.24, -.234, .494, .506, 'strap', .001); [bx(s * .04 - .004, s * .04 + .004, -.243, -.23, .476, .524, 'black', .002) for s in (-1, 1)]
    with part('Light', 'Lights up in the water and shows the rescuers where to look.', (-.3, -.75, .28), 1):
        cz(.8, .86, .013, 'lens_w', -.15, -.235, seg=18); bx(-.17, -.13, -.248, -.222, .74, .8, 'cyellow', .004)
        torus((-.15, -.235, .802), 'z', .013, .002, 'cyellow', 20, 6); bx(-.158, -.142, -.2495, -.2478, .76, .775, 'cred', .0005)
    with part('Whistle', 'Louder than a shout, and less tiring.', (.3, -.75, .12), 1):
        bx(.12, .165, -.24, -.225, .69, .708, 'cyellow', .004); cy(-.243, -.222, .012, 'cyellow', .165, .7, seg=20); pipe([(.12, -.23, .7), (.1, -.235, .74), (.13, -.226, .8)], .002, 'hose', .02, 6)
        cy(-.2435, -.2215, .004, 'black', .165, .7, seg=12); bx(.135, .143, -.2405, -.2395, .7, .709, 'black', 0)
    with part('Lifting loop', 'For pulling the person out of the water.', (0, -.55, .42), 2):
        pipe([(-.03, -.2, .83), (-.03, -.24, .9), (.03, -.24, .9), (.03, -.2, .83)], .007, 'strap', .02, 8)
        [bx(s * .03 - .012, s * .03 + .012, -.226, -.2, .81, .84, 'strap', .003) for s in (-1, 1)]
    with part('Buddy line', 'Ties two people together, so that they do not drift apart.', (.35, -.45, -.2), 2): pipe(helix((.2, -.2, .47), '-z', .03, .012, 6, 16), .004, 'cyellow', 0, 6); torus((.2, -.2, .37), 'y', .016, .003, 'steel', 18, 6)

@model('immersion_suit', 'Immersion suit', GROUP)
def immersion_suit():
    J = joints('wet'); N = J['neck']; HY = N[1] - .03; FY = lambda x, z, d=.021: surface('wet', x, z) - d
    with part('Suit', 'One piece of thick foam rubber. It keeps the body warm and dry in cold water.', (0, 0, 0), 8):
        shape('wet', 'suit', 'suit', lambda x, y, z, a: (z > .16) | (a > .5), .018, .007, smooth=6); lathe([(0, .09), (-.012, .108), (.03, .1), (.07, .096), (.07, .086), (.02, .086)], 'suit', (0, N[1] - .004, 1.465), 'z', 44, ch=0)
        shape('wet', 'suit', 'boatdark', lambda x, y, z, a: (z > .47) & (z < .58) & (a < .5) & (y < -.03), .0205, .002, smooth=6)
    with part('Hood', 'Leaves only the face open.', (0, 0, .5), 5):
        P = [(-.005, .105), (.03, .118), (.1, .124), (.16, .122), (.22, .1), (.262, .05), (.272, 0), (.264, 0), (.254, .046), (.214, .092), (.158, .112), (.1, .114), (.03, .108)]; C = (0, HY, 1.525)
        lathe(P, 'suit', C, 'z', 52, -43, 223, ch=0, scale=(.93, 1.12)); lathe([(.168, .121), (.22, .1), (.262, .05), (.272, 0), (.264, 0), (.254, .046), (.214, .092), (.168, .111)], 'suit', C, 'z', 26, 223, 317, ch=0, scale=(.93, 1.12)); lathe(P[:2] + [(.036, .1185), (.036, .1085), (.03, .108)], 'suit', C, 'z', 26, 223, 317, ch=0, scale=(.93, 1.12))
        q = [(.93 * r * math.cos(math.radians(a)), HY + 1.12 * r * math.sin(math.radians(a)), 1.525 + z) for a, r, z in [(223, .119, .036), (223, .124, .1), (223, .121, .168)] + [(a, .121, .168) for a in (246, 270, 294)] + [(317, .121, .168), (317, .124, .1), (317, .119, .036)] + [(a, .119, .036) for a in (294, 270, 246)]]; pipe(q, .0055, 'boatdark', .015, 8, closed=True)
    with part('Head of the dummy', 'Only to fill the hood.', (0, .55, .5), 7): lathe([(-.112, 0), (-.105, .035), (-.065, .064), (0, .077), (.05, .07), (.09, .043), (.103, 0)], 'wood', (0, HY, 1.665), 'z', 40, ch=0, scale=(1, 1.2)); cz(1.44, 1.6, .045, 'wood', 0, N[1], seg=24)
    with part('Face flap', 'Closes over the mouth against spray.', (.25, -.45, .4), 3): lathe([(0, .127), (0, .134), (.065, .137), (.065, .13)], 'suit', (0, HY, 1.53), 'z', 34, 222, 318, ch=0, scale=(.93, 1.12)); lathe([(.004, .1335), (.004, .136), (.06, .1385), (.06, .1365)], 'boatdark', (0, HY, 1.53), 'z', 8, 222, 234, ch=0, scale=(.93, 1.12))
    with part('Zip', 'Watertight, pulled up to the chin.', (0, -.45, 0), 3): Z = [.98, 1.05, 1.15, 1.25, 1.35, 1.43]; sweep([(0, FY(0, z), z) for z in Z], rect(.042, .006), 'dark', up=(1, 0, 0)); [box((0, FY(0, z) - .0042, z), (.012, .003, .0045), 'brass', 0) for z in [.99 + .0085 * k for k in range(52)]]; box((0, FY(0, 1.4) - .008, 1.4), (.018, .01, .03), 'brass', .003); pipe([(0, FY(0, 1.4) - .012, 1.39), (0, FY(0, 1.4) - .016, 1.36), (0, FY(0, 1.32) - .012, 1.31)], .004, 'cyellow', .02, 6)
    with part('Gloves', 'Part of the suit, or tucked into the sleeves.', order=4, ex=(0, -.17, -.42)): glove_pair('wet', 'black', .009, .1, .062)
    with part('Boots', 'With a rough sole.', order=4, ex=(0, -.25, -.3)):
        boots('wet', 'black', 'rubber', .23, out=.01, r=.078)
    with part('Leg straps', 'Squeeze the air out of the legs.', order=5, ex=(0, 0, 0)): shape('wet', 'suit', 'strap', lambda x, y, z, a: (z > .36) & (z < .39) & (a < .5), .0215, .003, smooth=6, fine=1); [box((s * .13, FY(s * .13, .375, .028), .375), (.036, .008, .042), 'black', .003) for s in (-1, 1)]
    with part('Reflecting tape', 'On the arms, the chest and the back.', (0, 0, 0), 2):
        shape('wet', 'suit', 'reflex', lambda x, y, z, a: (z > 1.27) & (z < 1.32) & (a < .5) & (abs(x) > .04) & (abs(x) < .15), .0205, .002, smooth=6, fine=1); shape('wet', 'suit', 'reflex', lambda x, y, z, a: (z > 1.13) & (z < 1.18) & (a > .5), .0205, .002, smooth=6, fine=1)
    LY = FY(-.13, 1.37)
    with part('Light', 'Starts in the water.', (-.35, -.6, .2), 1): bx(-.148, -.112, LY - .024, LY + .002, 1.34, 1.4, 'cyellow', .005); torus((-.13, LY - .011, 1.402), 'z', .012, .002, 'cyellow', 20, 6); lathe([(0, 0), (0, .011), (.03, .011), (.04, .007), (.043, 0)], 'lens_w', (-.13, LY - .011, 1.402), 'z', 22, ch=0); bx(-.138, -.122, LY - .0255, LY - .0235, 1.355, 1.37, 'cred', .0005)
    with part('Whistle', 'On a short cord.', (.35, -.6, .15), 1): W = FY(.13, 1.36); bx(.1, .145, W - .016, W - .003, 1.35, 1.368, 'cyellow', .004); cy(W - .019, W, .012, 'cyellow', .145, 1.36, seg=22); cy(W - .0195, W + .0005, .004, 'black', .145, 1.36, seg=12); pipe([(.1, W - .008, 1.36), (.08, W - .006, 1.38), (.1, W + .002, 1.42)], .0018, 'hose', .02, 6)
    with part('Buddy line', 'Ties two people together.', (.4, -.55, -.1), 2): B = FY(.1, 1.03) - .036; pipe(helix((.1, B, 1.08), '-z', .03, .012, 5, 16), .004, 'cyellow', 0, 6); torus((.1, B, .985), 'y', .016, .003, 'steel', 18, 6); pipe([(.1, B + .03, 1.08), (.1, B + .038, 1.12)], .004, 'cyellow', 0, 6)

@model('lifebuoy', 'Lifebuoy with light and smoke signal', GROUP)
def lifebuoy():
    o = (0, -.06, .62); R, r = .295, .075
    with part('Rack', 'Never locked. The ring lifts straight out.', (0, .3, 0), 8):
        bx(-.3, .3, .03, .036, .2, 1.0, 'galv', .003); [bx(x - .02, x + .02, -.16, .03, .2, .206, 'galv', .002) for x in (-.14, .14)]; [bx(x - .02, x + .02, -.166, -.16, .2, .32, 'galv', .002) for x in (-.14, .14)]
        [bolt((x, .03, z), '-y', .007) for x in (-.27, .27) for z in (.23, .97)]; [bx(x - .021, x + .021, -.1615, -.1585, .21, .32, 'rubber', .001) for x in (-.14, .14)]
    with part('Ring', 'Foam in a hard orange skin. It carries a person without any air inside.', (0, 0, 0), 6):
        torus(o, 'y', R, r, 'suit', 60, 20)
        [torus(o, 'y', R + s * .0, r + .0006, 'boatdark', 60, 24, q - .4, q + .4) for q in (20, 70, 110, 160, 200, 250, 290, 340) for s in (1,)]
    with part('Reflecting bands', 'Four of them, seen in the beam of a searchlight.', (0, 0, 0), 4):
        [torus(o, 'y', R, r + .002, 'reflex', 60, 20, a - 9, a + 9) for a in (45, 135, 225, 315)]
        [torus(o, 'y', R, r + .0045, 'strap', 60, 20, q - 2.2, q + 2.2) for q in (45, 135, 225, 315)]
    with part('Grab line', 'Something to hold on to, all the way round.', (0, -.4, 0), 3):
        for k in range(4): pipe([(o[0] + (R + r * (1.06 + .24 * math.sin(PI * j / 8))) * math.sin(math.radians(45 + 90 * k + 90 * j / 8)), o[1], o[2] + (R + r * (1.06 + .24 * math.sin(PI * j / 8))) * math.cos(math.radians(45 + 90 * k + 90 * j / 8))) for j in range(9)], .008, 'hose', 0, 8)
    with part('Light', 'Hangs upside down in its holder. It turns over in the water and lights up by itself.', (.42, -.1, .0), 2):
        cz(.52, .7, .03, 'cyellow', .48, -.02, seg=26); lathe([(0, .028), (.05, .024), (.075, 0), (0, 0)], 'lens_w', (.48, -.02, .52), '-z', 26, ch=0); cz(.7, .72, .034, 'dark', .48, -.02, seg=26); bx(.44, .52, .015, .03, .5, .72, 'galv', .003); pipe([(.48, -.02, .72), (.42, -.04, .82), (.3, -.06, .84)], .004, 'hose', .04, 6)
        torus((.48, -.02, .52), 'z', .0295, .003, 'dark', 28, 6); [torus((.48, -.02, z), 'z', .0302, .0014, 'cyellow', 28, 5) for z in (.58, .64)]; decal((.48, -.0505, .61), '-y', .04, .03, 'text:LIGHT'); bolt((.48, .015, .515), '-y', .004)
    with part('Smoke signal', 'On the bridge wings. Orange smoke marks the place by day.', (-.42, -.1, 0), 2):
        cz(.42, .72, .05, 'cyellow', -.5, -.03, seg=30); cz(.72, .75, .053, 'cred', -.5, -.03, seg=30); band(.52, .56, .051, 'reflex', (-.5, -.03)); bx(-.56, -.44, .02, .03, .4, .76, 'galv', .003); pipe([(-.5, -.03, .75), (-.42, -.05, .86), (-.25, -.06, .82)], .004, 'hose', .04, 6)
        torus((-.5, -.03, .42), 'z', .049, .003, 'dark', 36, 6); torus((-.5, -.03, .752), 'z', .012, .003, 'steel', 20, 6); decal((-.5, -.0815, .63), '-y', .07, .07, 'text:SMOKE/ORANGE'); torus((-.5, -.03, .47), 'z', .0515, .003, 'galv', 36, 6)
    with part('Line', 'Some rings have a floating line, to pull the person back to the ship.', (0, -.1, -.38), 3): [torus((0, -.06, .1), 'y', .06 + .012 * (k % 3), .006, 'cyellow', 34, 8) for k in range(3)]; [torus((0, -.045 - .012 * k, .1), 'y', .075, .006, 'cyellow', 34, 8) for k in range(5)]; bx(-.09, .09, .02, .03, .0, .2, 'galv', .003); cy(-.12, .02, .01, 'galv', 0, .16, seg=10)
    with part("Ship's name", 'The name of the ship and its home port are painted on the ring.', (0, -.55, 0), 1): decal((0, -.137, .62 - R), '-y', .2, .06, 'text:GCC')
