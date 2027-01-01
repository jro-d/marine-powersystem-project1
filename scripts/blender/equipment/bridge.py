"""The bridge: steering, compasses, position and depth, watch and records, lights and sound signals. Front is -y, metres."""
import math
from common import *

GROUP = 'Bridge and navigation'
def cable(pts, r, mat='cblack'): pipe(pts, r, mat, None, 12)
def frame_box(x0, x1, y0, y1, z0, z1, mat, t=.012):
    """A box open at the front, with a folded edge all round the opening."""
    k = max(t, .008) * 1.6; prism(rect(x1 - x0, z1 - z0, (x0 + x1) / 2, (z0 + z1) / 2), y0, y0 + .002, mat, 'y', [rect(x1 - x0 - 2 * k, z1 - z0 - 2 * k, (x0 + x1) / 2, (z0 + z1) / 2)], ch=0)
    bx(x0, x1, y1 - t, y1, z0, z1, mat, .003); [bx(a, a + t, y0, y1, z0, z1, mat, .003) for a in (x0, x1 - t)]; [bx(x0, x1, y0, y1, a, a + t, mat, .003) for a in (z0, z1 - t)]
def board(x0, x1, z0, z1, y):
    """A circuit board: chips on their legs, small parts, a plug strip and the screws that hold it."""
    w, h = x1 - x0, z1 - z0; m = min(w, h); prism(rrect(w, h, m * .03, (x0 + x1) / 2, (z0 + z1) / 2), y, y + .003, 'pcb', 'y', ch=0); [bolt((x, y, z), '-y', m * .022) for x in (x0 + m * .05, x1 - m * .05) for z in (z0 + m * .05, z1 - m * .05)]
    for i in range(4):
        for j in range(3):
            a, b, c, d = x0 + w * (.08 + .23 * i), x0 + w * (.22 + .23 * i), z0 + h * (.1 + .3 * j), z0 + h * (.28 + .3 * j)
            if (i + j) % 4 == 3: [cy(y - .012, y, w * .022, ('alu', 'cblue', 'black')[k], a + w * (.03 + .045 * k), (c + d) / 2, seg=14, ch=.001) for k in range(3)]
            elif (i + j) % 4 == 2: [bx(a + w * .035 * k, a + w * (.035 * k + .022), y - .004, y, c + h * .02, c + h * .06, ('foam', 'black', 'cblue', 'foam')[k], 0) or bx(a + w * .035 * k, a + w * (.035 * k + .022), y - .004, y, d - h * .06, d - h * .02, 'black', 0) for k in range(4)]
            else: bx(a, b, y - .007, y - .0015, c, d, 'plastic', .001); [bx(a + (b - a) * (.08 + .18 * k), a + (b - a) * (.17 + .18 * k), y - .003, y, c - h * .012, d + h * .012, 'silver', 0) for k in range(5)]
    bx(x0 + w * .2, x1 - w * .2, y - .011, y, z1 - h * .035, z1 - h * .005, 'gplastic', .001)

@model('steering_stand', 'Steering stand and autopilot', GROUP)
def steering_stand():
    side = [(-.3, .1), (.3, .1), (.3, 1.0), (.18, 1.12), (-.36, .92), (-.36, .84), (-.3, .8)]
    with part('Base frame', 'Bolted to the deck of the bridge.', (0, 0, -.25), 7): bx(-.42, .42, -.26, .28, 0, .1, 'dark', .006); [bolt((x, y, .1), 'z', .012) for x in (-.36, .36) for y in (-.2, .22)]
    with part('Side panels', 'Carry the desk.', order=4, inst=[(-.42, 0, 0), (.42, 0, 0)], exi=lambda i: ((-.55, .55)[i], 0, 0)):
        prism(side, -.012, .012, 'grey', 'x', ch=.004)
        [bolt((0, y, z), 'x', .006) for y, z in ((-.24, .16), (.24, .16), (-.24, .75), (.24, .95))]
    with part('Front door', 'Opens to the wiring.', (0, -.8, -.1), 3): door(-.4, .4, .12, .79, -.3, 'lgrey', vent=(.12, .28))
    with part('Back cover', 'Closes the stand on the window side.', (0, .75, 0), 3): bx(-.4, .4, .3, .312, .12, 1.0, 'lgrey', .004)
    with part('Desk plate', 'Holds the wheel, the autopilot and the switches.', (0, 0, .32), 4):
        prism([(-.36, .92), (.18, 1.12), (.18, 1.135), (-.365, .934)], -.42, .42, 'dark', 'x', ch=.002)
        [cyl((x, y, .934 + (y + .36) * .37037), (x, y - .0008, .9365 + (y + .36) * .37037), .006, 'steel', seg=12) for x in (-.39, .39) for y in (-.32, .13)]; cx(-.42, .42, .009, 'rubber', y=-.363, z=.926, seg=14)
        if S.detail < 1: prism([(-.352, .845), (-.3, .795), (-.288, .795), (-.34, .855), (-.34, .922), (-.352, .918)], -.408, .408, 'grey', 'x', ch=0) # closes the gap above the door
    tilt = math.degrees(math.atan2(.2, .54))
    def desk(x, y): return at(x=x, y=y, z=.934 + (y + .36) * .2 / .54, rx=tilt)
    with part('Steering wheel', 'Steers by hand. It is small because hydraulic pumps do the heavy work.', (0, -1.0, .35), 1):
        with at(x=0, y=-.4, z=.93, rx=28): torus((0, 0, 0), 'y', .17, .0158, 'black', 64, 14); [ball((.1665 * math.cos(q), .0125, .1665 * math.sin(q)), .008, 'black', 10) for q in [2 * PI * k / 24 for k in range(24)]]; lathe([(-.028, 0), (-.026, .03), (-.018, .04), (.02, .042), (.06, .032), (.06, 0)], 'black', (0, 0, 0), 'y', 36, ch=0); cy(-.0295, -.027, .022, 'steel', seg=24); [prism([(.032 * math.cos(a - .5), .032 * math.sin(a - .5)), (.16 * math.cos(a - .07), .16 * math.sin(a - .07)), (.16 * math.cos(a + .07), .16 * math.sin(a + .07)), (.032 * math.cos(a + .5), .032 * math.sin(a + .5))], -.007, .007, 'alu', 'y', ch=.003) for a in (PI / 2, PI * 7 / 6, PI * 11 / 6)]
    with part('Wheel shaft and sensor', 'Tells the steering gear how far the wheel is turned.', (0, -.55, .1), 2):
        with at(x=0, y=-.4, z=.93, rx=28):
            cy(.06, .22, .018, 'machined'); cy(.16, .26, .045, 'plastic')
            [cy(.17 + .012 * k, .174 + .012 * k, .0462, 'dark', seg=28, ch=0) for k in range(6)]; [cy(.156, .16, .005, 'steel', .034 * math.cos(q), .034 * math.sin(q), seg=10) for q in (.8, 2.4, 3.9, 5.5)]
    with part('Autopilot', 'Compares the heading with the course that was set, and moves the rudder to bring them together.', (-.12, -.25, .75), 1):
        with desk(-.2, -.02):
            bx(-.17, .17, -.13, .13, 0, .03, 'plastic', .006); S.detail >= 1 and decal((0, .02, .03), 'z', .3, .17, 'hmi'); # on the ship a live screen lies here
            [button((-.12 + .06 * k, -.1, .03), 'z', .012, 'lgrey') for k in range(5)]
            prism(rrect(.31, .18, .008, 0, .02), .0295, .032, 'black', 'z', [rrect(.298, .168, .005, 0, .02)], ch=0); decal((.12, -.1, .0305), 'z', .06, .02, 'dark:AUTO'); [bolt((x, y, .03), 'z', .004) for x in (-.155, .155) for y in (-.118, .118)]
    with part('Course knob', 'Sets the course. Turn it one degree at a time.', (.05, -.25, 1.0), 0):
        with desk(.08, -.08): cz(0, .004, .043, 'alu', seg=36); cz(.004, .035, .032, 'plastic', seg=36); [box((.0325 * math.cos(q), .0325 * math.sin(q), .018), (.005, .005, .026), 'plastic', .001) for q in [PI * k / 10 for k in range(20)]]; [box((.0395 * math.cos(q), .0395 * math.sin(q), .0042), (.002, .002, .0006), 'black', 0) for q in [PI * k / 12 for k in range(24)]]; bx(-.003, .003, 0, .034, .035, .037, 'white', 0)
    with part('Hand or automatic switch', 'Gives the rudder back to the helmsman at once.', (.2, -.3, .85), 0):
        with desk(.2, -.08):
            cz(0, .01, .045, 'white', seg=30); cz(.01, .03, .026, 'plastic', seg=24); bx(-.006, .006, -.036, .036, .02, .045, 'red', .002)
            [decal((x, y, .0125), 'z', .03, .012, 'text:' + t) for x, y, t in ((-.03, .034, 'HAND'), (.03, .034, 'AUTO'))]; torus((0, 0, .005), 'z', .045, .002, 'steel', 32, 6)
    with part('Steering pump switches', 'Start and stop the two pumps of the steering gear.', (.32, -.2, .7), 1):
        with desk(.32, .04):
            bx(-.06, .06, -.09, .09, 0, .012, 'lgrey', .003); [button((x, y, .012), 'z', .012, c) for x, c in ((-.028, 'green'), (.028, 'red')) for y in (-.045, .045)]
            [decal((0, y + .027, .0125), 'z', .05, .012, 'text:' + t) for y, t in ((-.045, 'PUMP 1'), (.045, 'PUMP 2'))]; [bolt((x, y, .012), 'z', .003) for x in (-.052, .052) for y in (-.082, .082)]
    with part('Tiller lever', 'Moves the rudder directly if the wheel or the autopilot fails.', (.12, 0, .95), 1):
        with desk(.18, .08):
            bx(-.04, .04, -.03, .03, 0, .02, 'plastic', .004); cyl((0, 0, .02), (0, 0, .09), .008, 'stainless', seg=12); ball((0, 0, .1), .018, 'black', 16)
            lathe([(.02, .024), (.026, .026), (.032, .02), (.038, .021), (.044, .014), (.05, .009)], 'rubber', (0, 0, 0), 'z', 24, ch=0)
    with part('Rudder indicator', 'Shows the true angle of the rudder, measured at the rudder itself.', (0, .15, .7), 2):
        bx(-.13, .13, .12, .17, 1.12, 1.38, 'plastic', .01); disc((0, .12, 1.25), '-y', .11, 'rudder')
        torus((0, .121, 1.25), 'y', .113, .006, 'steel', 48, 8); [bolt((x, .12, z), '-y', .005) for x in (-.115, .115) for z in (1.135, 1.365)]
    with part('Control computer', 'Two of them, so that one can fail.', order=5, inst=[(-.18, 0, 0), (.18, 0, 0)], ex=(0, -.45, 0)):
        bx(-.13, .13, -.1, .14, .3, .56, 'alu', .004); [bx(-.12 + .03 * k, -.11 + .03 * k, -.112, -.1, .32, .54, 'alu', 0) for k in range(9)]
        [bx(-.1 + .05 * k, -.07 + .05 * k, -.05, -.01, .56, .575, 'gplastic', .002) for k in range(4)]; nameplate((-.13, .03, .43), '-x', .12, .08)
    with part('Terminals', 'Heading from the gyro compass comes in here.', (0, .4, .1), 5):
        [bx(-.33 + .055 * k, -.285 + .055 * k, .2, .27, .62, .72, ('gplastic', 'cblue')[k % 3 == 0], .003) for k in range(12)]
        bx(-.35, .35, .27, .278, .64, .7, 'galv', .001); [bolt((-.3075 + .055 * k, .2, z), '-y', .006, 'brass') for k in range(12) for z in (.645, .695)]
    with part('Cables', 'One set to each steering pump.', (0, .25, -.45), 6):
        [cable([(x, .22, .62), (x, .24, .4), (x, .1, .2), (x, .05, -.1)], .012, c) for x, c in ((-.2, 'cblack'), (0, 'cblue'), (.2, 'cblack'))]
        [bx(x - .02, x + .02, .15, .2, .3, .312, 'black', .003) for x in (-.2, 0, .2)]

@model('engine_telegraph', 'Engine telegraph', GROUP)
def engine_telegraph():
    with part('Base plate', 'Bolted to the deck.', (0, 0, -.2), 7): bx(-.32, .32, -.26, .26, 0, .05, 'dark', .005); [bolt((x, y, .05), 'z', .012) for x in (-.27, .27) for y in (-.2, .2)]
    with part('Pedestal', 'Hollow steel, with the wiring inside.', (0, .5, 0), 6):
        bx(-.27, .27, -.18, .22, .05, .82, 'grey', .015)
        [bx(-.27, .27, s * .0 + .218, .222, .1 + .7 * k, .104 + .7 * k, 'dark', 0) for k in (0, 1) for s in (1,)]; [bolt((s * .27, y, z), 'x' if s > 0 else '-x', .006) for s in (-1, 1) for y in (-.12, .16) for z in (.12, .75)]
    with part('Service door', 'For the electrician.', (0, -.6, -.1), 4): door(-.23, .23, .1, .74, -.18, 'lgrey', vent=(.12, .22))
    with part('Head', 'Slopes towards the officer.', (0, 0, .25), 5):
        prism([(-.26, .82), (.24, .82), (.24, 1.06), (.16, 1.06), (-.26, .9)], -.31, .31, 'dark', 'x', ch=.008)
        [bolt((s * .31, y, .87), 'x' if s > 0 else '-x', .007) for s in (-1, 1) for y in (-.2, .18)]
    tilt = math.degrees(math.atan2(.16, .42))
    def desk(x): return at(x=x, y=-.05, z=.98, rx=tilt)
    X = [(-.12, 0, 0), (.12, 0, 0)]
    with part('Order plates', 'From full ahead at the top, through stop, to full astern.', order=3, inst=X, ex=(0, -.1, .45)):
        with desk(0):
            bx(-.055, .055, -.17, .17, 0, .008, 'white', .002); [bx(-.05, -.012, -.16 + .04 * k, -.132 + .04 * k, .008, .0095, 'red' if k < 3 else 'yellow' if k == 3 else 'cgreen', 0) for k in range(8)]
            [bx(-.052, .052, -.142 + .04 * k, -.1405 + .04 * k, .0078, .0097, 'black', 0) for k in range(8)]; [decal((.022, y, .0085), 'z', .05, .02, 'text:' + t) for y, t in ((-.146, 'ASTERN'), (-.026, 'STOP'), (.134, 'AHEAD'))]; bx(.0, .006, -.165, .165, .008, .0088, 'black', 0); [bolt((x, y, .008), 'z', .003) for x in (-.05, .05) for y in (-.165, .165)]
    with part('Lever', 'One for each engine. Pushing it forward makes the ship go faster.', order=1, inst=X, ex=(0, -.35, .95)):
        with desk(0): cyl((.02, .08, .006), (.02, .1, .15), .0095, 'stainless', seg=18); lathe([(0, .02), (.006, .022), (.012, .018), (.018, .019), (.026, .01)], 'rubber', (.02, .081, .006), (0, .13, 1), 24, ch=0); lathe([(-.042, 0), (-.041, .017), (-.034, .0235), (0, .0215), (.034, .0235), (.041, .017), (.042, 0)], 'black', (.02, .102, .16), 'x', 28, ch=0); cx(-.0225, -.0215, .01, 'silver', y=.102, z=.16, seg=20)
    with part('Lever scale light', 'Lights the plates at night, dimmed.', (0, .25, .75), 2):
        with desk(0): bx(-.24, .24, .175, .195, 0, .03, 'plastic', .004); bx(-.22, .22, .17, .176, .006, .02, 'lens_a', 0)
    with part('Engine speed displays', 'The true speed of each propeller, in turns a minute.', order=2, inst=X, ex=(0, .1, .8)):
        bx(-.08, .08, .14, .2, 1.06, 1.18, 'plastic', .006); decal((0, .14, 1.12), '-y', .13, .08, 'reading:82/rpm')
        prism(rrect(.15, .1, .006, 0, 1.12), .1375, .1405, 'black', 'y', [rrect(.132, .082, .003, 0, 1.12)], ch=0); [bx(-.05, .05, .1995, .2015, 1.075 + .012 * k, 1.08 + .012 * k, 'dark', 0) for k in range(7)]
    with part('Emergency stop buttons', 'Stop an engine at once, whatever the lever says.', order=1, inst=[(-.25, 0, 0), (.25, 0, 0)], exi=lambda i: ((-.35, .35)[i], -.3, .6)):
        with desk(0):
            estop((0, -.1, 0), 'z', .022)
            prism(rrect(.07, .07, .008, 0, -.1), .0, .003, 'yellow', 'z', ch=0)
    with part('Command buttons', 'Take the control from the engine room, or give it back.', (0, -.5, .6), 1):
        with desk(0): [button((-.018 + .036 * k, -.12, 0), 'z', .012, c) for k, c in enumerate(('blue', 'lgrey'))]
    with part('Lever sensors', 'Turn the place of the lever into an electric signal.', order=4, inst=X, ex=(0, 0, -.55)):
        cx(-.045, .045, .04, 'plastic', y=0, z=.88); cx(.045, .07, .012, 'machined', y=0, z=.88)
        [bolt((-.045, .026 * math.cos(q), .88 + .026 * math.sin(q)), '-x', .004) for q in (.8, 2.4, 3.9, 5.5)]; loom([(0, .0, .84), (0, .03, .78), (0, .06, .72)], 5, .0035, tie=0)
    with part('Order recorder board', 'Sends every order, with its time, to the voyage recorder.', (.55, 0, 0), 5): board(-.2, .2, .4, .68, .1)
    with part('Buzzer', 'Sounds until the engine room answers the order.', (-.5, 0, .1), 4):
        cy(-.05, 0, .05, 'plastic', -.14, .3); cy(-.056, -.05, .035, 'black', -.14, .3)
        torus((-.14, -.05, .3), 'y', .042, .003, 'black', 32, 6); [bx(-.172, -.108, -.0575, -.0555, .278 + .01 * k, .283 + .01 * k, 'gplastic', 0) for k in range(5)]
    with part('Cables', 'To the engine room, along two ways.', (0, 0.1, -0.68), 6): [cable([(x, .1, .4), (x, .1, .2), (x, .1, -.15)], .013, c) for x, c in ((-.08, 'cblack'), (.08, 'cblue'))]

@model('chart_table', 'Chart table', GROUP)
def chart_table():
    with part('Plinth', 'Bolted to the deck, so that it stays in place when the ship rolls.', (0, 0, -.25), 8): bx(-.86, .86, -.42, .42, 0, .1, 'dark', .006)
    with part('Cabinet', 'Marine plywood on a steel frame.', (0, .55, 0), 7):
        frame_box(-.9, .9, -.46, .46, .1, .88, 'wood', .02); [bx(-.88, .88, -.44, .44, .24 + .13 * k, .248 + .13 * k, 'wood', 0) for k in range(5)]
        [bx(x - .004, x + .004, -.462, -.455, .12, .86, 'dark', 0) for x in (-.885, .885)]
    with part('Chart drawers', 'Paper charts lie flat in them.', order=2, inst=[(0, 0, .13 * k) for k in range(5)], exi=lambda i: (0, -.45 - .12 * (4 - i), 0)):
        bx(-.87, .87, -.475, -.455, .125, .24, 'wood', .003); bx(-.85, .59, -.45, .4, .13, .138, 'lgrey', 0); [bow((x - .045, -.475, .172), (x + .045, -.475, .172), '-y', .018, .005, 'brass') for x in (-.4, .4)]
        [bx(x - .05, x + .05, -.478, -.4745, .2, .222, 'brass', .001) or decal((x, -.4785, .211), '-y', .08, .016, 'text:CHARTS') for x in (-.4, .4)]; [bx(x - .006, x + .006, -.44, .38, .15, .175, 'galv', .001) for x in (-.862, .598)]; bx(-.85, .59, .39, .4, .13, .2, 'lgrey', .001)
    with part('Table top', 'Large enough for an open sea chart.', (0, 0, .25), 6):
        bx(-.98, .98, -.52, .5, .88, .915, 'wood', .006); [bx(-.98, .98, y, y + .02, .915, .93, 'wood', .003) for y in (-.52, .48)]
        [bx(x, x + .02, -.5, .48, .915, .93, 'wood', .003) for x in (-.98, .96)]; [bx(x - .025, x + .025, y - .0, y + .021, .9295, .9315, 'brass', 0) for x in (-.96, .96) for y in (-.52, .479)]
    with part('Paper chart', 'Still allowed as the backup for the electronic chart.', (-.1, -.1, .5), 4): bx(-.88, .22, -.44, .42, .915, .918, 'white', 0); decal((-.33, -.01, .918), 'z', 1.06, .8, 'ecdis')
    with part('Parallel ruler', 'Carries the direction of a line to the compass rose on the chart.', (-.3, -.35, .8), 1):
        [bx(-.62, -.22, y, y + .035, .92, .928, 'glass', .001) for y in (-.12, -.06)]; [bx(x, x + .014, -.1, -.03, .928, .931, 'brass', 0) for x in (-.55, -.3)]
        [cz(.931, .934, .006, 'brass', x + .007, y, seg=14) for x in (-.55, -.3) for y in (-.095, -.035)]; [bx(-.61 + .02 * k, -.6085 + .02 * k, -.12, -.12 + (.012 if k % 5 else .02), .9281, .9285, 'black', 0) for k in range(20)]
    with part('Dividers', 'Step off a distance along the edge of the chart.', (.05, -.35, .8), 1): [cyl((-.02, .12, .926), (-.02 + (x + .02) * .6, .024, .9245), .0045, 'brass', seg=12) or cyl((-.02 + (x + .02) * .6, .024, .9245), (x, -.04, .9195), .0035, 'steel', r2=.0006, seg=10) for x in (-.06, .03)]; cz(.919, .934, .011, 'brass', -.02, .12, seg=24); cyl((-.02, .13, .9265), (-.02, .152, .9265), .004, 'brass', seg=12)
    with part('Pencil and eraser', 'Lines on a chart are drawn softly, so that it can be used again.', (.2, -.35, .7), 1): cyl((.09, -.2917, .924), (.19, -.2083, .924), .005, 'yellow', seg=6); cyl((.09, -.2917, .924), (.08, -.3, .924), .005, 'foam', r2=.0008, seg=8); cyl((.19, -.2083, .924), (.2, -.2, .924), .0052, 'red', seg=12); bx(.1, .15, -.12, -.09, .918, .934, 'white', .003)
    with part('Planning screen', 'A second electronic chart. The route is drawn and checked here before the voyage.', (.2, .1, .75), 2):
        bx(.36, .9, .22, .27, .98, 1.36, 'plastic', .01); decal((.63, .22, 1.17), '-y', .5, .32, 'ecdis')
        prism(rrect(.54, .38, .01, .63, 1.17), .217, .2205, 'black', 'y', [rrect(.505, .325, .003, .63, 1.17)], ch=.001); [bx(.5 + .02 * k, .51 + .02 * k, .2695, .2715, 1.25, 1.33, 'black', 0) for k in range(13)]; lamp((.87, .22, .992), '-y', .003, 'lens_g')
    with part('Screen stand', 'Turns, so that two people can look.', (.2, .15, .42), 3):
        bx(.52, .74, .16, .34, .915, .93, 'plastic', .004); bx(.59, .67, .25, .29, .93, 1.05, 'plastic', .004)
        cz(.93, .94, .06, 'plastic', .63, .27, seg=36); bx(.58, .68, .268, .28, 1.02, 1.14, 'dark', .003)
    with part('Keyboard', 'With a trackball for the planning screen.', (.25, -.55, .5), 1):
        bx(.4, .82, -.26, -.08, .915, .935, 'plastic', .004); [bx(.42 + .028 * k, .442 + .028 * k, -.24 + .032 * j, -.215 + .032 * j, .935, .941, 'gplastic', .001) for k in range(10) for j in range(4)]; ball((.76, -.17, .938), .024, 'red', 20)
        pipe([(.61, -.08, .925), (.61, .0, .922), (.7, .1, .922), (.72, .17, .922)], .003, 'black', .04, 8); torus((.76, -.17, .938), 'z', .025, .003, 'dark', 28, 6)
    with part('Chart light', 'Red at night, so that the eyes stay used to the dark.', (-.2, .15, .7), 2):
        pipe([(-.7, .44, .93), (-.7, .44, 1.3), (-.6, .2, 1.36), (-.5, .05, 1.28)], .009, 'black', .08, 10); lathe([(0, .0), (0, .05), (.07, .025), (.07, 0)], 'black', (-.49, .035, 1.215), (0, .15, 1), 24); ball((-.49, .03, 1.218), .03, 'lens_r', 16)
        cz(.93, .942, .03, 'black', -.7, .44, seg=28); [ball(p, .013, 'black', 14) for p in ((-.7, .44, 1.3), (-.6, .2, 1.36))]
    with part('Planning computer', 'Separate from the chart computer in the main console.', (.95, 0, 0), 4):
        bx(.62, .84, -.36, .2, .14, .5, 'black', .006); [bx(.64 + .02 * k, .65 + .02 * k, -.363, -.36, .2, .44, 'gplastic', 0) for k in range(9)]
        bx(.66, .8, -.363, -.36, .455, .462, 'dark', 0); lamp((.65, -.36, .475), '-y', .004, 'lens_g'); [bx(.67 + .03 * k, .685 + .03 * k, -.3615, -.36, .16, .167, 'steel', 0) for k in range(3)]

@model('pilot_chair', 'Bridge chair', GROUP)
def pilot_chair():
    with part('Deck rails', 'The chair slides back to make room for standing.', (0, 0, -.2), 9):
        [bx(-.45, .45, s * .17 - .025, s * .17 + .025, 0, .035, 'alu', .004) for s in (-1, 1)]; [bolt((x, s * .17, .035), 'z', .009) for x in (-.4, 0, .4) for s in (-1, 1)]
        [bx(-.44, .44, s * .17 - .006, s * .17 + .006, .034, .036, 'dark', 0) for s in (-1, 1)]
    with part('Slide', 'Locked with a foot pedal.', (0, 0, .05), 8):
        bx(-.24, .24, -.24, .24, .037, .07, 'dark', .008)
        [bolt((x, y, .07), 'z', .009) for x in (-.2, .2) for y in (-.2, .2)]; [bx(-.22, .22, s * .17 - .032, s * .17 + .032, .03, .045, 'dark', .003) for s in (-1, 1)]
    with part('Lock pedal', 'Holds the chair in its place when the ship rolls.', (0, -.45, 0), 6):
        bx(-.05, .05, -.32, -.24, .045, .06, 'red', .004)
        [bx(-.045, .045, -.316 + .014 * k, -.309 + .014 * k, .06, .063, 'rubber', .001) for k in range(5)]
    with part('Column', 'Takes the weight of the officer.', (0, 0, .15), 7):
        cz(.07, .4, .06, 'stainless'); cz(.07, .1, .11, 'stainless')
        bolts((0, 0, .1), 'z', .092, 6, .009); lathe([(.1, .06), (.1, .078), (.112, .066), (.13, .061), (.13, .06)], 'stainless', d='z', seg=40, ch=0); cz(.385, .402, .064, 'black', seg=36)
    with part('Gas spring', 'Raises and lowers the seat.', (0, 0, .3), 6): cz(.4, .52, .035, 'machined')
    with part('Height lever', 'Lets the spring move.', (0, -.55, .2), 5): cyl((.0, -.05, .5), (.0, -.3, .49), .007, 'stainless', seg=10); ball((0, -.31, .49), .016, 'black', 14)
    with part('Seat frame', 'Turns on a bearing.', (0, 0, .42), 5):
        bx(-.23, .23, -.23, .23, .52, .56, 'dark', .008); cz(.505, .52, .09, 'machined'); bx(-.2, -.15, -.325, .325, .53, .556, 'dark', .003)
        [bx(s * .19 - .012, s * .19 + .012, -.22, .22, .505, .52, 'dark', .002) for s in (-1, 1)]; [bolt((x, y, .52), '-z', .006) for x in (-.21, .21) for y in (-.21, .21)]
    with part('Seat cushion', 'Firm foam that does not burn easily.', (.1, 0, .62), 4): roundbox((.005, 0, .61), (.262, .257, .05), .045, 'black'); roundbox((-.0, 0, .632), (.2, .155, .046), .04, 'black'); [roundbox((.02, s * .212, .634), (.225, .044, .046), .038, 'black') for s in (-1, 1)]; pipe([(.24, -.24, .612), (.264, -.2, .612), (.264, .2, .612), (.24, .24, .612)], .0045, 'gplastic', .03, 8); [pipe([(-.18, y, .678), (.18, y, .678)], .002, 'gplastic', 0, 6) for y in (-.08, 0, .08)]
    with part('Backrest', 'Bends a little with the back.', (-.55, 0, .35), 4):
        bx(-.275, -.225, -.09, .09, .53, .74, 'dark', .004)
        with at(x=-.25, y=0, z=.66, ry=-10): roundbox((.0, 0, .35), (.045, .247, .33), .04, 'black'); roundbox((.018, 0, .36), (.042, .15, .29), .036, 'black'); [roundbox((.022, s * .2, .33), (.043, .045, .27), .036, 'black') for s in (-1, 1)]; [pipe([(.0605, -.13, z), (.0605, .13, z)], .002, 'gplastic', 0, 6) for z in (.2, .31, .42, .53)]; prism(rrect(.42, .58, .05, 0, .35), -.05, -.044, 'plastic', 'x', ch=.002)
    with part('Headrest', 'For long watches.', (-.55, 0, .75), 3):
        with at(x=-.25, y=0, z=.66, ry=-10): roundbox((0, 0, .82), (.045, .14, .08), .034, 'black'); pipe([(.046, -.09, .82), (.046, .09, .82)], .002, 'gplastic', 0, 6); [cz(.66, .76, .007, 'stainless', 0, y) for y in (-.07, .07)]
    with part('Armrests', 'Fold up.', order=3, inst=[(0, -.31, 0), (0, .31, 0)], exi=lambda i: (0, (-.45, .45)[i], .2)): roundbox((0, 0, .861), (.2, .035, .019), .016, 'black'); bx(-.18, .17, -.024, .024, .834, .845, 'dark', .003); prism(fillet([(-.2, .55), (-.15, .55), (-.145, .8), (-.1, .84), (-.2, .84)], .015, 4), -.02, .02, 'dark', 'y', ch=.004); cy(-.024, .024, .018, 'steel', -.172, .8, seg=20)
    with part('Control pad', 'Changes the radar range and the chart from the chair.', (.25, -.55, .5), 2):
        bx(.08, .22, -.34, -.28, .88, .9, 'plastic', .003); [button((.11 + .035 * k, -.31, .9), 'z', .008, 'lgrey') for k in range(3)]
        decal((.15, -.294, .9005), 'z', .11, .018, 'dark:RADAR'); cz(.9, .903, .011, 'red', .205, -.31, seg=20)
    with part('Footrest', 'Folds away.', (.55, 0, .02), 4):
        pipe([(.1, -.14, .3), (.42, -.14, .24), (.42, .14, .24), (.1, .14, .3)], .013, 'stainless', .04, 12); bx(.36, .46, -.13, .13, .245, .26, 'checker', .002)
        [cy(y - .02, y + .02, .018, 'black', .1, .3, seg=18) for y in (-.14, .14)]; cy(-.13, .13, .008, 'stainless', .1, .3, seg=14); cx(.055, .1, .014, 'stainless', y=0, z=.3)
    with part('Lap belt', 'Used in heavy seas.', (.35, .3, .35), 2):
        sweep(fillet([(0, -.27, .62), (.06, -.2, .7), (.09, 0, .715), (.06, .2, .7), (0, .27, .62)], .05, 4, False), rect(.004, .045), 'cred'); bx(.085, .1, -.03, .03, .69, .74, 'stainless', .003)
        bx(.1, .104, -.016, .016, .702, .728, 'red', .001); [bx(-.02, .015, s * .272 - .006, s * .272 + .006, .59, .63, 'steel', .002) for s in (-1, 1)]

@model('gyro_compass', 'Gyro compass', GROUP)
def gyro_compass():
    with part('Shock mounts', 'Soften the shaking of the ship.', order=8, inst=[(x, y, 0) for x in (-.2, .2) for y in (-.2, .2)], exi=lambda i: (((-.12, -.12, .12, .12)[i]), (-.12, .12, -.12, .12)[i], -.25)):
        cz(0, .02, .05, 'steel'); cz(.02, .055, .04, 'rubber')
        [cz(.026 + .008 * k, .029 + .008 * k, .042, 'rubber', seg=28) for k in range(3)]
    with part('Housing, cut open', 'Keeps dust and draughts away from the sphere.', (-.35, .75, 0), 6):
        lathe([(.069, .285), (.069, .3), (.62, .3), (.62, .285)], 'grey', d='z', seg=60, a0=0, a1=230)
        [lathe([(z, .3), (z, .3035), (z + .008, .3035), (z + .008, .3)], 'dark', d='z', seg=60, a0=0, a1=230, ch=0) for z in (.14, .55)]; nameplate((.0, .3, .4), 'y', .13, .08)
    with part('Lid', 'Lifted off once a year for service.', (0, 0, .75), 1):
        lathe([(.62, .16), (.62, .31), (.66, .31), (.69, .26), (.69, .16)], 'grey', d='z', seg=60)
        torus((0, 0, .624), 'z', .3, .004, 'rubber', 60, 6); [bolt((.225 * math.cos(q), .225 * math.sin(q), .684), 'z', .007) for q in [PI * k / 3 + .3 for k in range(6)]]
    with part('Window', 'The heading is read through it.', (0, 0, .95), 0):
        cz(.668, .676, .158, 'glass', seg=40)
        cz(.664, .67, .1595, 'rubber', ri=.15, seg=48)
    with part('Compass card', 'Fixed to the sphere, so it always points north.', (0, 0, .52), 2):
        cz(.565, .57, .15, 'white', seg=48); disc((0, 0, .57), 'z', .145, 'compass')
        cz(.49, .565, .012, 'machined', seg=20); torus((0, 0, .567), 'z', .15, .003, 'dark', 48, 6)
    with part('Outer sphere', 'Follows the inner one with a small motor, so that nothing rubs. Shown cut.', (.62, 0, .12), 4):
        lathe([(-.19 * math.cos(math.radians(8 * i)), max(.0145, .19 * math.sin(math.radians(8 * i)))) for i in range(23)] + [(.176 * math.cos(math.radians(8 * i)), max(.0145, .176 * math.sin(math.radians(8 * i)))) for i in range(23)], 'alu', (0, 0, .34), 'z', 48, -5, 185, ch=0)
        lathe([(-.004, .176), (-.004, .194), (.004, .194), (.004, .176)], 'machined', (0, 0, .34), 'z', 48, -5, 185, ch=0); [bolt((.185 * math.cos(q), .185 * math.sin(q), .344), 'z', .004) for q in [math.radians(15 + 25 * k) for k in range(7)]]
    with part('Supporting liquid', 'The sphere floats in it.', (.62, -.32, .12), 5): lathe([(.17 * -math.cos(math.radians(10 * i)), .17 * math.sin(math.radians(10 * i))) for i in range(10)] + [(.158 * -math.cos(math.radians(10 * i)), .158 * math.sin(math.radians(10 * i))) for i in range(9, -1, -1)], 'cblue', (0, 0, .34), 'z', 40, 5, 170, ch=0)
    with part('Inner sphere', 'Holds the two spinning wheels. The turning of the earth brings it to true north.', (0, -.6, .2), 3):
        lathe([(-.15 * math.cos(math.radians(8 * i)), .15 * math.sin(math.radians(8 * i))) for i in range(23)] + [(.14 * math.cos(math.radians(8 * i)), .14 * math.sin(math.radians(8 * i))) for i in range(23)], 'copper', (0, 0, .34), 'z', 48, 0, 180, ch=0)
        lathe([(-.003, .14), (-.003, .154), (.003, .154), (.003, .14)], 'brass', (0, 0, .34), 'z', 48, 0, 180, ch=0)
    with part('Gyro wheels', 'Each spins about 200 times a second. A wheel this fast keeps its direction.', order=2, inst=[(-.048, 0, 0), (.048, 0, 0)], exi=lambda i: ((-.38, .38)[i], -.66, .08)):
        with at(x=0, y=0, z=.34, s=.8): lathe([(-.03, 0), (-.03, .069), (-.027, .072), (.027, .072), (.03, .069), (.03, .055), (.018, .05), (.018, .03), (.034, .026), (.034, 0)], 'brass', (0, 0, 0), 'x', 56, ch=0); [cx(.0175, .0185, .007, 'dark', y=.04 * math.cos(q), z=.04 * math.sin(q), seg=12, ch=0) for q in [PI * k / 4 for k in range(8)]]; [torus((s * .05, 0, 0), 'x', .012, .004, 'steel', 20, 8) for s in (-1, 1)]; cx(-.055, .055, .012, 'machined'); cx(-.034, .034, .04, 'machined')
    with part('Wheel frame', 'Holds the two wheels in the middle of the sphere.', (0, -.66, -.2), 3):
        with at(x=0, y=0, z=.34):
            [bx(x - .004, x + .004, -.02, .02, -.08, .08, 'steel', .002) for x in (-.1, .1)]; bx(-.1, .1, -.02, .02, -.084, -.076, 'steel', .002)
            [cx(s * .1 - .007, s * .1 + .007, .018, 'steel', seg=24) for s in (-1, 1)]; [bolt((s * .104, 0, z), 'x' if s > 0 else '-x', .004) for s in (-1, 1) for z in (-.06, .06)]
    with part('Follow-up motor', 'Turns the outer sphere after the inner one.', (.5, .3, .02), 5):
        cz(.113, .2, .035, 'blue', .2, .08); cz(.2, .23, .012, 'machined', .2, .08)
        [torus((.2, .08, .12 + .0105 * k), 'z', .035, .0025, 'blue', 28, 6) for k in range(8)]; cz(.218, .23, .018, 'brass', .2, .08, seg=28)
    with part('Follow-up gear', 'Its turns are counted and sent out as the heading.', (0, 0, .02), 6): prism([((.17 if k % 4 < 2 else .164) * math.cos(2 * PI * k / 288), (.17 if k % 4 < 2 else .164) * math.sin(2 * PI * k / 288)) for k in range(288)], .115, .13, 'brass', 'z', [circ(.1, 48)], ch=0)
    with part('Electronics', 'Sends the heading to every screen, many times a second.', (-.62, .1, 0), 6): board(-.2, 0, .1, .28, .2)
    with part('Heating and cooling', 'Keeps the liquid at a steady temperature.', (-.45, -.35, -.1), 5):
        torus((0, 0, .1), 'z', .2, .01, 'copper', 40, 8); cz(.083, .1, .03, 'dark', -.2, 0)
        [bx(-.225, -.175, -.0012 + .008 * (k - 2), .0012 + .008 * (k - 2), .1, .118, 'alu', 0) for k in range(5)]; pipe([(.2, 0, .1), (.24, -.05, .1), (.26, -.08, .1)], .008, 'copper', .02, 10)
    with part('Base plate', 'Its lubber line is set exactly along the ship.', (0, 0, -.12), 9):
        cz(.055, .068, .3, 'castdark', seg=60); bx(.29, .34, -.004, .004, .056, .07, 'red', 0)
        [bolt((.24 * math.cos(q), .24 * math.sin(q), .068), 'z', .01) for q in [PI * k / 4 + .39 for k in range(8)]]; [bx(.285, .3, -.0008, .0008, .068, .0686, 'white', 0)]; [box((.292 * math.cos(q), .292 * math.sin(q), .0682), (.0015, .0015, .0006), 'white', 0) for q in [math.radians(-30 + 2.5 * k) for k in range(25)]]

@model('magnetic_compass', 'Magnetic compass', GROUP)
def magnetic_compass():
    with part('Base ring', 'Bolted to the compass deck, on the middle line of the ship.', (0, 0, -.25), 8):
        cz(0, .04, .32, 'brass', seg=48); bolts((0, 0, .04), 'z', .28, 6, .014)
        torus((0, 0, .04), 'z', .262, .008, 'brass', 60, 8)
    with part('Binnacle', 'Of wood and brass, because steel would pull the needle.', (0, .55, 0), 7):
        lathe([(.04, 0), (.04, .26), (.2, .23), (.9, .24), (.9, .21), (.08, .21), (.08, 0)], 'wood', d='z', seg=48, a0=0, a1=300)
        [lathe([(z, r), (z, r + .005), (z + .02, r + .005), (z + .02, r)], 'brass', d='z', seg=60, a0=0, a1=300, ch=0) for z, r in ((.06, .256), (.2, .23), (.86, .239))]; [lathe([(.225, .2301), (.225, .2325), (.855, .2415), (.855, .239)], 'dark', d='z', seg=60, a0=q, a1=q + 1, ch=0) for q in range(20, 300, 40)]
    with part('Magnet door', 'Behind it are the correcting magnets.', (0, -.65, -.15), 5):
        bx(-.09, .09, -.256, -.238, .25, .7, 'wood', .005); ball((.06, -.262, .48), .014, 'brass', 14)
        [cz(z - .03, z + .03, .006, 'brass', -.092, -.25, seg=12) for z in (.34, .61)]; cy(-.259, -.256, .02, 'brass', .06, .48, seg=24)
    with part('Correcting magnets', 'Small bars that cancel the magnetism of the ship itself.', order=6, inst=[(0, 0, .09 * k) for k in range(4)], exi=lambda i: (.38, -.3, .03 * i)):
        cx(-.13, 0, .007, 'red', z=.32, seg=12); cx(0, .13, .007, 'blue', z=.32, seg=12)
        [bx(s * .06 - .012, s * .06 + .012, -.012, .012, .311, .3135, 'brass', 0) for s in (-1, 1)]; bx(-.008, .008, -.004, .032, .29, .382, 'brass', 0)
    with part('Soft iron spheres', 'Cancel the pull of steel that changes with the heading.', order=3, inst=[(-.36, 0, 0), (.36, 0, 0)], exi=lambda i: ((-.45, .45)[i], 0, .1)):
        ball((0, 0, .98), .1, 'castgreen', 30)
        cz(.87, .895, .03, 'brass', seg=28); cz(1.07, 1.0795, .014, 'brass', seg=6)
    with part('Sphere bracket, port', 'The sphere slides on it while the compass is adjusted.', (-.25, 0, -.15), 4):
        bx(-.45, -.2, -.03, .03, .86, .88, 'brass', .003)
        bx(*sorted((-1 * .3, -1 * .42)), -.006, .006, .8795, .881, 'dark', 0); prism([(-1 * .2, .86), (-1 * .3, .86), (-1 * .2, .78)], -.005, .005, 'brass', 'y', ch=0); [bolt((-1 * .23, y, .88), 'z', .006, 'brass') for y in (-.018, .018)]
    with part('Sphere bracket, starboard', 'The sphere slides on it while the compass is adjusted.', (.25, 0, -.15), 4):
        bx(.2, .45, -.03, .03, .86, .88, 'brass', .003)
        bx(*sorted((1 * .3, 1 * .42)), -.006, .006, .8795, .881, 'dark', 0); prism([(1 * .2, .86), (1 * .3, .86), (1 * .2, .78)], -.005, .005, 'brass', 'y', ch=0); [bolt((1 * .23, y, .88), 'z', .006, 'brass') for y in (-.018, .018)]
    with part('Flinders bar', 'A rod of soft iron in a brass tube, for voyages far north or south.', (0, -.55, .25), 4):
        cz(.45, .92, .03, 'brass', 0, -.275)
        lathe([(0, .03), (0, .034), (.012, .034), (.02, .02), (.024, 0)], 'brass', (0, -.275, .908), 'z', 28, ch=0); [torus((0, -.275, z), 'z', .031, .004, 'brass', 28, 6) for z in (.5, .85)]; [bx(-.012, .012, -.25, -.236, z - .012, z + .012, 'brass', .002) for z in (.5, .85)]
    with part('Gimbal ring', 'Keeps the bowl level while the ship rolls.', (0, 0, .25), 5):
        torus((0, 0, .97), 'z', .185, .011, 'brass', 48, 10); [cyl((s * .185, 0, .97), (s * .225, 0, .97), .009, 'brass', seg=12) for s in (-1, 1)]
        [cyl((s * .2, 0, .97), (s * .206, 0, .97), .016, 'brass', seg=20) for s in (-1, 1)]; [cyl((0, s * .16, .97), (0, s * .187, .97), .007, 'brass', seg=12) for s in (-1, 1)]
    with part('Bowl', 'Filled with a clear liquid that calms the card.', (0, 0, .42), 4):
        lathe([(.86, 0), (.86, .09), (.93, .155), (1.02, .16), (1.02, .148), (.94, .143), (.875, .08), (.875, 0)], 'brass', d='z', seg=48)
        torus((0, 0, .885), 'z', .1, .003, 'brass', 40, 6); cz(.85, .862, .03, 'brass', seg=28)
    with part('Magnets and float', 'The needles pull the card to magnetic north, with no power at all.', (0, 0, .58), 3): [cx(-.09, .09, .005, 'dsteel', y=y, z=.955, seg=10) for y in (-.03, .03)]; ball((0, 0, .97), .035, 'copper', 20)
    with part('Compass card', 'Marked from 0 to 360 degrees.', (0, 0, .72), 2): cz(.994, .998, .132, 'white', seg=48); disc((0, 0, .998), 'z', .13, 'compass')
    with part('Glass', 'Closes the bowl.', (0, 0, .86), 1):
        cz(1.02, 1.028, .155, 'glass', seg=48)
        cz(1.02, 1.03, .163, 'brass', ri=.153, seg=52); [bolt((.158 * math.cos(q), .158 * math.sin(q), 1.03), 'z', .004, 'brass') for q in [PI * k / 4 for k in range(8)]]
    with part('Helmet', 'Keeps rain and sun off. Its window faces the officer.', (0, 0, 1.05), 0):
        lathe([(.93, .25), (1.0, .25), (1.16, .19), (1.25, .08), (1.27, 0), (1.262, 0), (1.24, .075), (1.15, .18), (1.0, .24), (.93, .24)], 'brass', d='z', seg=48, a0=0, a1=290)
        torus((0, 0, .932), 'z', .249, .006, 'brass', 60, 8, 0, 290); [pipe([(.252 * math.cos(math.radians(q)), .252 * math.sin(math.radians(q)), .95), (.243 * math.cos(math.radians(q)), .243 * math.sin(math.radians(q)), 1.0), (.193 * math.cos(math.radians(q)), .193 * math.sin(math.radians(q)), 1.16)], .004, 'brass', .02, 8) for q in (1, 289)]
    with part('Periscope tube', 'Lets the helmsman read the compass from the deck below.', (0, .3, -.5), 6):
        cz(-.16, .3, .05, 'black', 0, .08)
        [torus((0, .08, z), 'z', .051, .004, 'black', 32, 6) for z in (-.14, .1, .28)]; cz(-.16, -.155, .038, 'glass', 0, .08, seg=28)

@model('compass_repeater', 'Compass repeater', GROUP)
def compass_repeater():
    with part('Foot', 'Bolted to the bridge wing.', (0, 0, -.22), 8): cz(0, .03, .2, 'white', seg=40); bolts((0, 0, .03), 'z', .165, 6, .013)
    with part('Pedestal', 'As high as the eyes of an officer who bends down a little.', (0, 0, .0), 7):
        cz(.03, 1.05, .085, 'white'); cz(.03, .1, .12, 'white', r2=.085)
        torus((0, 0, 1.04), 'z', .086, .005, 'white', 36, 8); [torus((0, 0, z), 'z', .0855, .0025, 'white', 36, 6) for z in (.33, .7)]
    with part('Cable gland', 'The heading comes in here from the gyro compass.', (.3, 0, -.1), 5): gland((.085, 0, .3), 'x', .012, 'brass', 'cblack', .15)
    with part('Name plate', 'For the type and number.', (0, -.35, 0), 4): bx(-.05, .05, -.09, -.083, .72, .8, 'steel', .001); decal((0, -.09, .76), '-y', .09, .06, 'plate')
    with part('Fork', 'Carries the ring.', (0, 0, .18), 6):
        cz(1.05, 1.1, .1, 'white'); [prism(fillet([(-.03, 1.1), (.03, 1.1), (.026, 1.22), (.018, 1.245), (-.018, 1.245), (-.026, 1.22)], .012, 4), s * .185 - .009, s * .185 + .009, 'white', 'x', ch=.003) for s in (-1, 1)]; bx(-.19, .19, -.03, .03, 1.09, 1.11, 'white', .004)
        [cx(*sorted((s * .194, s * .2)), .02, 'brass', z=1.22, seg=6) for s in (-1, 1)]; bolts((0, 0, 1.11), 'z', .07, 4, .007)
    with part('Gimbal ring', 'Keeps the dial level.', (0, 0, .34), 5):
        torus((0, 0, 1.22), 'z', .165, .01, 'brass', 44, 10)
        [cyl((s * .155, 0, 1.22), (s * .18, 0, 1.22), .008, 'brass', seg=14) for s in (-1, 1)]; [cyl((0, s * .14, 1.22), (0, s * .165, 1.22), .008, 'brass', seg=14) for s in (-1, 1)]
    with part('Bowl', 'Watertight, with a heater against ice.', (0, 0, .46), 4):
        lathe([(1.12, 0), (1.12, .13), (1.24, .145), (1.24, .13), (1.135, .115), (1.135, 0)], 'white', d='z', seg=44)
        torus((0, 0, 1.238), 'z', .144, .003, 'white', 48, 6); cz(1.108, 1.122, .03, 'brass', seg=24)
    with part('Step motor', 'Turns the card as the ship turns.', (-.35, 0, .4), 3):
        cz(1.14, 1.19, .035, 'plastic'); cz(1.19, 1.215, .006, 'machined')
        [cz(1.143 + .012 * k, 1.149 + .012 * k, .036, 'dark', seg=28) for k in range(4)]; [cz(1.19, 1.193, .003, 'steel', .026 * math.cos(q), .026 * math.sin(q), seg=8) for q in (.8, 2.4, 3.9, 5.5)]
    with part('Receiver board', 'Reads the heading signal.', (.38, 0, .4), 3): cz(1.136, 1.139, .1, 'pcb', seg=30); [bx(-.07 + .05 * k, -.04 + .05 * k, .05, .08, 1.139, 1.147, 'plastic', .001) for k in range(3)]
    with part('Card', 'Shows true directions, the same as the gyro compass.', (0, 0, .64), 2): cz(1.215, 1.219, .125, 'white', seg=44); disc((0, 0, 1.219), 'z', .123, 'compass')
    with part('Glass', 'Closes the bowl.', (0, 0, .77), 2): cz(1.24, 1.247, .14, 'glass', seg=44)
    with part('Bearing ring', 'Turns freely round the dial.', (0, 0, .9), 1):
        cz(1.248, 1.262, .15, 'brass', ri=.125, seg=48)
        [box((.1445 * math.cos(q), .1445 * math.sin(q), 1.2623), ((.003, .003, .0008) if k % 3 else (.005, .005, .0008)), 'black', 0) for k, q in enumerate([PI * k / 36 for k in range(72)])]; [torus((0, 0, 1.255), 'z', .1502, .0015, 'brass', 60, 5)]
    with part('Sight vanes', 'The officer looks through them at a ship or a lighthouse.', order=0, inst=[(0, -.135, 0), (0, .135, 0)], exi=lambda i: (0, (-.2, .2)[i], 1.05)):
        prism(rrect(.05, .12, .01, 0, 1.32), -.004, .004, 'brass', 'y', [rect(.008, .09, 0, 1.325)], ch=.001)
        [bx(x - .006, x + .006, -.012, .012, 1.26, 1.268, 'brass', .001) for x in (-.017, .017)]; bx(-.0006, .0006, -.0006, .0006, 1.28, 1.37, 'black', 0)
    with part('Prism', 'Shows the direction and the target in one look.', (.25, 0, 1.0), 0):
        prism([(-.14, 1.262), (-.1, 1.262), (-.12, 1.29)], -.02, .02, 'glass', 'x', ch=.001)
        [bx(s * .023 - .002, s * .023 + .002, -.142, -.098, 1.262, 1.288, 'brass', .001) for s in (-1, 1)]
    with part('Cover', 'Taken off to use it. Shown at the side.', (.6, 0, .0), 0):
        lathe([(0, .17), (.02, .17), (.13, .1), (.15, 0), (.142, 0), (.122, .092), (.02, .162), (0, .162)], 'white', (.0, 0, 1.36), 'z', 40)
        ball((0, 0, 1.504), .01, 'black', 18); torus((0, 0, 1.36), 'z', .168, .004, 'rubber', 48, 6)

@model('ais_unit', 'Ship identification system (AIS)', GROUP)
def ais_unit():
    with part('Mounting plate', 'Screwed to the console.', (0, .3, 0), 8): bx(-.24, .24, .13, .14, 0, .34, 'galv', .002); [bolt((x, .13, z), '-y', .007) for x in (-.21, .21) for z in (.03, .31)]
    with part('Case', 'Aluminium, also carries heat away.', (0, .16, 0), 7):
        frame_box(-.2, .2, -.02, .13, .02, .32, 'alu', .008)
        [prism(o, .129, .1308, 'black', 'y', ch=0) for o in slots(-.14, .14, .06, .12, 2, .02, .006)]
    with part('Cooling fins', 'For the transmitter.', order=6, inst=[(-.2, 0, 0), (.2, 0, 0)], exi=lambda i: ((-.2, .2)[i], 0, 0)): [bx(-.012, .012, .0, .12, .05 + .03 * k, .055 + .03 * k, 'alu', 0) for k in range(9)]
    with part('Transponder board', 'Sends the name, position, course and speed of this ship on two radio channels.', (0, -.15, .12), 5): board(-.18, .0, .06, .29, .09)
    with part('Receivers', 'Listen to the other ships.', (.0, -.2, -.12), 4):
        [bx(.02, .17, .05, .1, .07 + .11 * k, .15 + .11 * k, 'galv', .003) for k in range(2)]
        [bx(.022 + .0, .168, .048, .0505, .074 + .11 * k, .146 + .11 * k, 'steel', .001) or [bolt((x, .048, z + .11 * k), '-y', .003) for x in (.032, .158) for z in (.082, .138)] or [cz(.15 + .11 * k, .162 + .11 * k, .005, 'brass', x, .075, seg=12) for x in (.05, .14)] for k in range(2)]
    with part('Position receiver', 'Its exact clock gives each ship its own moment to speak.', (.22, -.2, .2), 4):
        bx(-.1, -.02, .03, .08, .2, .28, 'galv', .003)
        [bolt((x, .03, z), '-y', .003) for x in (-.09, -.03) for z in (.21, .27)]; cz(.28, .292, .005, 'brass', -.06, .055, seg=12)
    with part('Front plate', 'Closes the case.', (0, -.35, 0), 3):
        bx(-.2, .2, -.03, -.02, .02, .32, 'plastic', .004)
        [bolt((x, -.03, z), '-y', .006) for x in (-.187, .187) for z in (.034, .306)]; prism(rrect(.28, .185, .006, -.05, .19), -.0335, -.03, 'black', 'y', [rrect(.262, .172, .003, -.05, .19)], ch=.001)
    with part('Display', 'Lists the ships nearby.', (0, -.52, .06), 2): decal((-.05, -.031, .19), '-y', .26, .17, 'hmi'); bx(-.19, .09, -.036, -.03, .095, .1, 'gplastic', 0)
    with part('Keys', 'Used to enter the port of destination and the draught.', (.12, -.62, 0), 1):
        [bx(.105 + .03 * i, .127 + .03 * i, -.037, -.03, .12 + .035 * j, .145 + .035 * j, 'gplastic', .002) for i in range(3) for j in range(5)]
        [decal((.116 + .03 * i, -.0373, .1325 + .035 * j), '-y', .014, .012, 'dark:' + '123456789*0#ABCD'[i + 3 * (4 - j)]) for i in range(3) for j in range(5)]
    with part('Dimmer', 'For the night.', (-.1, -.62, -.1), 1):
        cy(-.05, -.03, .016, 'black', -.15, .06)
        [box((-.15 + .016 * math.cos(q), -.04, .06 + .016 * math.sin(q)), (.0025, .016, .0025), 'black', 0) for q in [PI * k / 8 for k in range(16)]]; bx(-.151, -.149, -.0505, -.05, .062, .075, 'white', 0)
    with part('Pilot plug', 'The pilot joins a tablet here.', (.05, -.62, -.16), 1):
        cy(-.045, -.03, .02, 'black', .02, .06); cy(-.047, -.045, .012, 'brass', .02, .06)
        torus((.02, -.031, .06), 'y', .021, .003, 'steel', 28, 6); [cy(-.0485, -.047, .0014, 'silver', .02 + .007 * math.cos(q), .06 + .007 * math.sin(q), seg=8, ch=0) for q in [2 * PI * k / 9 for k in range(9)]]; decal((.075, -.0305, .06), '-y', .05, .014, 'dark:PILOT')
    with part('Aerial connectors', 'One for the radio aerial, one for the satellite aerial.', order=2, inst=[(-.1, 0, 0), (.1, 0, 0)], ex=(0, 0, .28)):
        cz(.32, .35, .012, 'brass', 0, .06); cz(.35, .42, .007, 'cblack', 0, .06)
        cz(.322, .334, .0145, 'steel', 0, .06, seg=6); [torus((0, .06, .352 + .005 * k), 'z', .0085, .0012, 'black', 16, 5) for k in range(4)]
    with part('Data cables', 'To the radar and the electronic chart, and from the gyro compass.', (0, 0, -.3), 2):
        [cable([(-.1 + .1 * k, .06, .03), (-.1 + .1 * k, .06, -.12)], .008, c) for k, c in enumerate(('cblue', 'cblue', 'cblack'))]
        [cz(-.004, .022, .012, 'black', -.1 + .1 * k, .06, seg=16) for k in range(3)]
    with part('Radio aerial', 'High on the mast. Shown beside the unit.', (.4, 0, .2), 1):
        cz(0, .1, .02, 'white', .36, .05); cz(.1, .62, .008, 'white', .36, .05, r2=.004)
        cz(0, .012, .0215, 'steel', .36, .05, seg=28); [cz(.09 + .008 * k, .094 + .008 * k, .0215, 'dark', .36, .05, seg=24) for k in range(2)]; cz(.36, .38, .0095, 'brass', .36, .05, seg=16)

@model('satellite_receiver', 'Satellite aerial and receiver', GROUP)
def satellite_receiver():
    with part('Deck socket', 'Bolted to the compass deck.', (0, 0, -.2), 8):
        cz(0, .02, .13, 'white'); cz(.02, .12, .05, 'white'); bolts((0, 0, .02), 'z', .1, 4, .011)
        bolt((.05, 0, .09), 'x', .009); torus((0, 0, .12), 'z', .047, .005, 'white', 32, 8)
    with part('Mast tube', 'Lifts the aerial above everything that could hide the sky.', (0, 0, .0), 7):
        cz(.1, 1.2, .025, 'stainless')
        [torus((0, 0, z), 'z', .0255, .003, 'dark', 24, 6) for z in (.13, 1.19)]
    with part('Cable', 'Carries the weak signal down, and power up.', (-.3, 0, .1), 6):
        cable([(0, 0, 1.2), (-.05, 0, 1.1), (-.05, 0, .5), (-.05, 0, .1)], .007, 'cblack')
        [bx(-.062, -.0, -.012, .012, z - .004, z + .004, 'black', .001) for z in (.4, .7, 1.0)]
    with part('Bracket', 'Made of plastic, which radio waves pass through.', (0, 0, .15), 6):
        cz(1.2, 1.25, .04, 'white', r2=.09)
        [cz(1.205 + .009 * k, 1.209 + .009 * k, .0425, 'white', seg=32) for k in range(2)]; bolt((.0, -.055, 1.225), '-y', .006)
    with part('Base of the aerial', 'With a seal against sea water.', (0, 0, .25), 5): cz(1.25, 1.27, .11, 'gplastic', seg=40); torus((0, 0, 1.272), 'z', .1, .005, 'rubber', 40, 8)
    with part('Metal plate', 'Stops waves that bounce up from the sea.', (0, 0, .38), 4):
        cz(1.278, 1.281, .09, 'copper', seg=40)
        [bolt((.08 * math.cos(q), .08 * math.sin(q), 1.281), 'z', .004) for q in (.8, 2.4, 3.9, 5.5)]
    with part('Amplifier', 'Makes the signal strong enough for the cable.', (.3, 0, .36), 4):
        bx(-.03, .03, -.03, .03, 1.282, 1.292, 'pcb', 0); bx(-.015, .015, -.015, .015, 1.292, 1.3, 'galv', .001)
        [bx(x - .004, x + .004, y - .003, y + .003, 1.292, 1.296, 'black', 0) for x in (-.023, .023) for y in (-.018, 0, .018)]; cz(1.27, 1.283, .006, 'brass', 0, 0, seg=14)
    with part('Receiving patch', 'Hears at least four satellites at the same time.', (0, 0, .55), 3):
        bx(-.035, .035, -.035, .035, 1.302, 1.312, 'ceramic', .002); bx(-.028, .028, -.028, .028, 1.312, 1.313, 'silver', 0)
        cz(1.313, 1.3145, .003, 'brass', .008, .006, seg=12)
    with part('Dome', 'Keeps salt, ice and birds away.', (0, 0, .75), 1):
        lathe([(1.272, .108), (1.3, .108), (1.35, .08), (1.37, 0), (1.364, 0), (1.345, .075), (1.3, .102), (1.272, .102)], 'white', d='z', seg=40)
        lathe([(1.272, .102), (1.272, .1105), (1.28, .1105), (1.284, .108), (1.284, .102)], 'white', d='z', seg=48, ch=0)
    with part('Receiver case', 'Stands on the bridge, below the aerial. Shown beside it.', (.35, .3, 0), 5): frame_box(.3, .62, -.08, .08, .3, .52, 'dark', .006)
    with part('Receiver board', 'Works out the position from the travel time of each signal.', (.35, -.15, .0), 3): board(.33, .59, .33, .49, .04)
    with part('Front plate', 'Shows position, course and speed over the ground.', (.35, -.4, 0), 2):
        bx(.3, .62, -.09, -.08, .3, .52, 'plastic', .003); decal((.42, -.091, .42), '-y', .2, .14, 'hmi')
        prism(rrect(.215, .155, .005, .42, .42), -.0935, -.09, 'black', 'y', [rrect(.202, .142, .003, .42, .42)], ch=.0005); [bolt((x, -.09, z), '-y', .004) for x in (.31, .61) for z in (.31, .51)]; decal((.42, -.0905, .325), '-y', .1, .018, 'dark:GPS')
    with part('Keys', 'One of them saves the position when someone falls overboard.', (.5, -.55, 0), 1):
        [bx(.54, .565, -.098, -.09, .34 + .035 * k, .365 + .035 * k, 'red' if k == 4 else 'gplastic', .002) for k in range(5)]
        decal((.5525, -.0985, .4925), '-y', .021, .015, 'text:MOB')
    with part('Receiver bracket', 'Tilts the receiver towards the officer.', (.35, 0, -.3), 4):
        [bx(x, x + .006, -.03, .03, .22, .42, 'galv', .001) for x in (.29, .624)]; bx(.29, .63, -.03, .03, .22, .226, 'galv', .001)
        [cx(*sorted((x + .003 - s * .003, x + .003 + s * .006)), .013, 'black', y=0, z=.41, seg=20) for x, s in ((.29, -1), (.624, 1))]; [bolt((x, y, .226), 'z', .006) for x in (.33, .59) for y in (-.018, .018)]

def bottom_plate(r, info='The bottom of the ship. Shown as a small piece.'):
    with part('Bottom plating', info, (0, 0, -.1), 6): prism(circ(.42, 48), 0, .025, 'primer', 'z', [circ(r, 40)], ch=.002)

@model('echo_sounder', 'Echo sounder', GROUP)
def echo_sounder():
    bottom_plate(.12)
    with part('Welded tank', 'Part of the hull, and as strong.', (0, 0, 0.62), 5):
        lathe([(.025, .12), (.025, .15), (.3, .15), (.3, .19), (.32, .19), (.32, .12)], 'primer', d='z', seg=48, a0=0, a1=240)
        torus((0, 0, .027), 'z', .152, .005, 'primer', 48, 6, 0, 240); torus((0, 0, .299), 'z', .152, .004, 'primer', 48, 6, 0, 240)
    with part('Transducer face', 'Sends the sound down, and hears it come back.', (0, 0, -.62), 1):
        cz(-.004, .012, .105, 'rubber', seg=44)
        torus((0, 0, -.003), 'z', .06, .0012, 'rubber', 40, 5)
    with part('Clamp ring', 'Holds the transducer from below.', (0, 0, -.4), 2): cz(.0, .02, .118, 'bronze', ri=.106, seg=44); bolts((0, 0, 0), '-z', .112, 8, .005)
    with part('Crystal', 'Bends when a voltage is applied. That makes the sound.', (.5, 0, -.25), 3):
        cz(.014, .05, .085, 'ceramic', seg=44)
        [lathe([(.0139, .02 * k), (.0139, .02 * k + .0015), (.0501, .02 * k + .0015), (.0501, .02 * k)], 'dark', d='z', seg=44, ch=0) for k in (2, 3)]
    with part('Electrodes', 'Thin silver on both sides of the crystal.', (.5, 0, -.08), 3):
        cz(.05, .053, .08, 'silver', seg=44)
        cz(.053, .057, .004, 'brass', .05, 0, seg=12)
    with part('Backing', 'Stops the crystal from ringing on after the pulse.', (.5, 0, .1), 4): cz(.055, .1, .09, 'foam', seg=44)
    with part('Body', 'Bronze does not rust in sea water.', (-0.5, 0, 0.25), 4):
        lathe([(.012, .092), (.012, .104), (.16, .104), (.16, 0), (.146, 0), (.146, .092)], 'bronze', d='z', seg=44, a0=0, a1=250)
        [lathe([(z, .104), (z, .1065), (z + .006, .1065), (z + .006, .104)], 'bronze', d='z', seg=44, a0=0, a1=250, ch=0) for z in (.018, .148)]; bolts((0, 0, .16), 'z', .085, 6, .006)
    with part('Seal rings', 'Keep the sea out.', order=4, inst=[(0, 0, .03), (0, 0, .06)], exi=lambda i: (-.5, .0, 0 + .06 * i)): torus((0, 0, .06), 'z', .108, .005, 'rubber', 44, 8)
    with part('Cover', 'Bolted down, so that a leak stays in the tank.', (0, 0, 0.98), 3):
        cz(.32, .335, .19, 'primer', seg=48); bolts((0, 0, .335), 'z', .17, 10, .01)
        torus((0, 0, .336), 'z', .1, .003, 'primer', 44, 6); [bow((x, -.03, .335), (x, .03, .335), 'z', .02, .005, 'steel') for x in (-.12, .12)]
    with part('Cover seal', 'Rubber.', (0, 0, 0.88), 4): cz(.316, .32, .185, 'rubber', ri=.13, seg=48)
    with part('Cable gland', 'Watertight.', (0, 0, 1.13), 2): gland((0, 0, .335), 'z', .018, 'brass')
    with part('Cable', 'To the bridge, about 70 metres higher.', (0, 0, 1.42), 1): cable([(0, 0, .16), (0, 0, .4), (.03, 0, .5), (.03, 0, .7)], .011, 'cblack'); [bx(.012, .048, -.014, .014, z, z + .006, 'black', .002) for z in (.56, .64)]
    with part('Junction box', 'Joins the cable of the transducer to the ship cable.', (0.45, 0, 1), 2):
        bx(-.04, .1, -.04, .04, .7, .82, 'gplastic', .006); [bolt((x, -.04, z), '-y', .005) for x in (-.025, .085) for z in (.715, .805)]
        prism(rrect(.13, .11, .008, .03, .76), -.045, -.04, 'gplastic', 'y', ch=.002); nameplate((.03, -.045, .775), '-y', .07, .03); gland((.03, 0, .7), '-z', .012, 'brass', 'cblack', .005); gland((.1, 0, .76), 'x', .01, 'brass', 'cblack', .012)

@model('speed_log', 'Speed log', GROUP)
def speed_log():
    bottom_plate(.1)
    with part('Sea valve body', 'Can be closed when the sensor is taken out at sea.', (0, .0, .08), 5):
        cz(.025, .28, .13, 'bronze', ri=.095); bx(.1, .24, -.035, .035, .12, .2, 'bronze', .01)
        [torus((0, 0, z), 'z', .131, .006, 'bronze', 48, 8) for z in (.045, .262)]; [cx(.236, .246, .008, 'steel', y=y, z=z, seg=6) for y in (-.025, .025) for z in (.13, .19)]
    with part('Valve gate', 'Slides across the opening.', (.55, 0, 0), 3):
        bx(.0, .2, -.09, .09, .145, .157, 'stainless', .002)
        prism(circ(.075, 40, .06, 0), .1445, .1575, 'machined', 'z', ch=0); bx(.18, .205, -.02, .02, .141, .161, 'steel', .003)
    with part('Valve wheel', 'Turned by hand.', (.75, 0, 0), 2):
        cx(.2, .3, .01, 'steel', z=.15); handwheel((.31, 0, .15), 'x', .06)
        [torus((.215 + .008 * k, 0, .15), 'x', .0095, .0014, 'steel', 18, 5) for k in range(7)]
    with part('Top flange', 'Seals round the sensor tube.', (0, 0, .3), 4): cz(.28, .3, .16, 'bronze', ri=.075, seg=40); bolts((0, 0, .3), 'z', .14, 8, .009)
    with part('Seal', 'Keeps the sea out while the sensor moves.', (0, 0, .42), 4): torus((0, 0, .305), 'z', .075, .008, 'rubber', 40, 10)
    with part('Sensor tube', 'Reaches just through the bottom of the ship.', (0, 0, .75), 3):
        cz(.03, .62, .07, 'stainless', ri=.062)
        [torus((0, 0, z), 'z', .0703, .0015, 'dark', 40, 5) for z in (.36, .42, .48, .54)]; decal((0, -.0705, .45), '-y', .03, .1, 'text:UP')
    with part('Sensor head', 'Stands in the water that streams along the hull.', (0, 0, -.5), 1):
        lathe([(-.02, 0), (-.02, .05), (.03, .068), (.05, .068), (.05, 0)], 'epoxy', d='z', seg=40)
        [torus((0, 0, z), 'z', .066, .0025, 'rubber', 40, 6) for z in (.036, .044)]
    with part('Forward sound face', 'Its echo comes back higher in tone when the ship moves ahead.', (.3, 0, -.62), 0):
        with at(x=.026, z=-.018, ry=30): cz(-.006, .004, .016, 'silver', seg=20)
    with part('Aft sound face', 'Its echo comes back lower. The difference gives the speed.', (-.3, 0, -.62), 0):
        with at(x=-.026, z=-.018, ry=-30): cz(-.006, .004, .016, 'silver', seg=20)
    with part('Side sound faces', 'Measure how the ship moves sideways when it comes alongside.', order=0, inst=[(0, -.026, 0), (0, .026, 0)], exi=lambda i: (0, (-.3, .3)[i], -.62)): cz(-.024, -.014, .015, 'silver', seg=20)
    with part('Guide rods', 'Lead the sensor when it is pulled up.', order=5, inst=[(-.11, 0, 0), (.11, 0, 0)], exi=lambda i: ((-.35, .35)[i], 0, .2)):
        cz(.3, .74, .011, 'stainless')
        [cz(z, z + .012, .017, 'steel', seg=6) for z in (.3, .728)]
    with part('Lifting plate', 'Joined to the sensor tube.', (0, 0, .95), 2):
        bx(-.15, .15, -.05, .05, .62, .64, 'stainless', .004)
        [cz(.612, .648, .018, 'brass', x, 0, seg=24) for x in (-.11, .11)]; [bolt((x, y, .64), 'z', .006) for x in (-.085, .085) for y in (-.03, .03)]
    with part('Electronics', 'Works out the speed, and sends it to the bridge.', (0, -.4, .75), 1):
        bx(-.07, .07, -.05, .05, .64, .78, 'gplastic', .008); decal((0, -.05, .71), '-y', .1, .07, 'reading:19.8/kn')
        prism(rrect(.13, .13, .008, 0, .71), -.053, -.0495, 'gplastic', 'y', [rrect(.108, .078, .004, 0, .71)], ch=.001); [bolt((x, -.05, z), '-y', .004) for x in (-.06, .06) for z in (.65, .77)]; cz(.775, .8, .014, 'brass', seg=6)
    with part('Cable', 'To the radar, the chart and the voyage recorder.', (0, .15, 1.1), 1): cable([(0, 0, .78), (0, 0, .88), (.05, 0, .96), (.05, 0, 1.1)], .01, 'cblack')

@model('voyage_recorder', 'Voyage recorder capsule', GROUP)
def voyage_recorder():
    with part('Deck bracket', 'Holds the capsule on the top deck, in the open.', (0, 0, -0.34), 9):
        bx(-.3, .3, -.25, .25, 0, .03, 'stainless', .005); [bolt((x, y, .03), 'z', .014) for x in (-.25, .25) for y in (-.2, .2)]; cz(.03, .1, .14, 'stainless')
        [prism([(.13, .03), (.22, .03), (.13, .09)], -.004, .004, 'stainless', 'x', ch=0)]; torus((0, 0, .032), 'z', .142, .005, 'stainless', 44, 6)
    with part('Clamp', 'Opened by divers or by a robot, even deep under water.', (0, 0, -0.16), 6):
        torus((0, 0, .13), 'z', .181, .014, 'stainless', 44, 8); bx(-.03, .03, -.23, -.17, .1, .16, 'stainless', .005)
        cx(-.05, .05, .009, 'steel', y=-.215, z=.13, seg=16); [bolt((s * .05, -.215, .13), 'x' if s > 0 else '-x', .009) for s in (-1, 1)]
    with part('Lifting handles', 'Large enough for a robot arm.', order=3, inst=[(-.17, 0, 0), (.17, 0, 0)], exi=lambda i: ((-.2, .2)[i], 0, 0)):
        torus((0, 0, .3), 'y', .05, .009, 'stainless', 30, 8)
        [bx(-.012, .012, -.012, .012, .3 + s * .05 - .012, .3 + s * .05 + .012, 'stainless', .003) for s in (-1, 1)]
    with part('Outer shell, cut open', 'Strong steel, in bright orange so that it can be found.', (0, 0, 0), 7):
        lathe([(.1, 0), (.1, .165), (.42, .165), (.42, .15), (.115, .15), (.115, 0)], 'orange', d='z', seg=48, a0=0, a1=235)
        [lathe([(z, .165), (z, .1665), (z + .012, .1665), (z + .012, .165)], 'orange', d='z', seg=48, a0=0, a1=235, ch=0) for z in (.104, .405)]
    with part('Shell cover', 'Screwed on tightly.', (0, 0, .62), 1):
        lathe([(.42, 0), (.42, .17), (.44, .17), (.5, .1), (.515, 0)], 'orange', d='z', seg=48)
        torus((0, 0, .421), 'z', .165, .004, 'rubber', 48, 6); [bolt((.13 * math.cos(q), .13 * math.sin(q), .467), (math.cos(q) * .6, math.sin(q) * .6, .8), .009) for q in [PI * k / 4 for k in range(8)]]; cz(.505, .518, .025, 'steel', seg=6)
    with part('Reflecting bands', 'Shine back in the light of a lamp.', order=7, inst=[(0, 0, .0), (0, 0, .17)], ex=(0, 0, 0)): lathe([(.17, .1655), (.17, .167), (.2, .167), (.2, .1655)], 'silver', d='z', seg=48, a0=0, a1=235, ch=0)
    with part('Heat insulation', 'Keeps the memory cool in a fire of 1100 °C.', (-.55, 0, .34), 4): lathe([(.13, 0), (.13, .145), (.4, .145), (.4, .09), (.165, .09), (.165, 0)], 'lagging', d='z', seg=44, a0=0, a1=235, ch=.002)
    with part('Inner case', 'Of titanium. It withstands the pressure 6000 metres down.', (.55, 0, .34), 4):
        lathe([(.17, 0), (.17, .085), (.36, .085), (.36, 0), (.35, 0), (.35, .075), (.18, .075), (.18, 0)], 'dsteel', d='z', seg=40, a0=0, a1=235, ch=.001)
        [lathe([(z, .085), (z, .0875), (z + .008, .0875), (z + .008, .085)], 'steel', d='z', seg=40, a0=0, a1=235, ch=0) for z in (.2, .32)]
    with part('Memory', 'Holds at least the last 48 hours: voices, radar pictures, positions and orders.', (0, -.62, .1), 3):
        board(-.05, .05, .2, .33, .0); bx(-.03, .03, -.02, -.008, .22, .31, 'black', .001)
        bx(-.04, .04, .003, .006, .21, .32, 'alu', .001)
    with part('Locating beacon', 'Sends sound pulses under water after a sinking.', (.35, -.35, .35), 2):
        cx(-.09, .09, .022, 'stainless', y=-.19, z=.36); cx(.09, .1, .015, 'black', y=-.19, z=.36)
        [torus((x, -.19, .36), 'x', .0225, .0018, 'dark', 28, 5) for x in (-.07, .07)]; cx(-.102, -.09, .012, 'brass', y=-.19, z=.36, seg=20); decal((0, -.2123, .36), '-y', .07, .014, 'text:37.5 kHz')
    with part('Beacon holder', 'Fixed to the shell.', (.2, -.25, .22), 3):
        [bx(x - .008, x + .008, -.2, -.16, .33, .39, 'stainless', .002) for x in (-.05, .05)]
        [torus((x, -.19, .36), 'x', .0245, .003, 'stainless', 28, 6) for x in (-.05, .05)]
    with part('Label', 'Says that it must not be opened, but reported.', (-.3, -.45, .1), 2):
        bx(-.09, .09, -.168, -.163, .22, .3, 'white', .001); decal((0, -.168, .26), '-y', .17, .07, 'text:VOYAGE DATA RECORDER/DO NOT OPEN/REPORT TO AUTHORITIES')
        [bolt((x, -.168, z), '-y', .0035) for x in (-.084, .084) for z in (.226, .294)]
    with part('Data cable', 'From the recorder cabinet inside. It breaks off when the capsule is pulled free.', (0, 0.3, -0.5), 5): cable([(0, 0, .16), (0, .05, .07), (0, .12, .02), (0, .2, -.1)], .012, 'cblack')

@model('watch_alarm', 'Watch alarm', GROUP)
def watch_alarm():
    with part('Wall plate', 'Screwed to the console.', (0, .25, 0), 7): bx(-.17, .17, .05, .058, 0, .28, 'galv', .002); [bolt((x, .05, z), '-y', .006) for x in (-.15, .15) for z in (.02, .26)]
    with part('Case', 'Flush with the console.', (0, .12, 0), 6):
        frame_box(-.15, .15, -.02, .05, .01, .27, 'plastic', .006)
        [prism(o, .0445, .051, 'black', 'y', ch=0) for o in slots(-.1, .1, .05, .12, 2, .02, .006)]
    with part('Timer board', 'Counts down again after every sign of life.', (0, -.15, .08), 5): board(-.12, .04, .04, .24, .025)
    with part('Reserve battery', 'The alarm also works when the ship has no power.', (.12, -.18, -.08), 5):
        bx(.06, .13, -.005, .04, .04, .13, 'dark', .004); [cz(.13, .138, .006, 'brass', x, .015, seg=10) for x in (.08, .11)]
        decal((.095, -.0055, .085), '-y', .055, .04, 'dark:12 V'); bx(.0595, .1305, -.0052, .0402, .115, .12, 'gplastic', 0)
    with part('Front plate', 'Lights and one button. No tools, no codes.', (0, -.35, 0), 4):
        bx(-.15, .15, -.03, -.02, .01, .27, 'lgrey', .004)
        [bolt((x, -.03, z), '-y', .005) for x in (-.138, .138) for z in (.022, .258)]; decal((.06, -.0305, .24), '-y', .14, .016, 'text:STAGE 1  2  3'); decal((0, -.0305, .045), '-y', .07, .016, 'text:I AM AWAKE'); decal((.1, -.0305, .068), '-y', .06, .014, 'text:CAPTAIN')
    with part('Flashing light', 'The first warning. It asks: is anyone there?', (-.05, -.6, .1), 1):
        lamp((-.08, -.03, .21), '-y', .022, 'lens_a')
        torus((-.08, -.031, .21), 'y', .024, .003, 'steel', 32, 6)
    with part('Reset button', 'Pressing it shows that the officer is awake.', (0, -.7, -.05), 0):
        cy(-.038, -.03, .042, 'stainless', 0, .1); cy(-.055, -.038, .034, 'green', 0, .1)
        torus((0, -.0385, .1), 'y', .0385, .003, 'stainless', 40, 6); lathe([(0, 0), (0, .028), (.002, .024), (.003, 0)], 'green', (0, -.0545, .1), '-y', 36, ch=0)
    with part('Stage lights', 'Bridge, cabins, and the rest of the crew.', order=1, inst=[(.02, 0, 0), (.06, 0, 0), (.1, 0, 0)], ex=(.05, -.6, .12)): lamp((0, -.03, .21), '-y', .009, 'lens_r')
    with part('Buzzer', 'Sounds on the bridge 15 seconds after the light.', (-.2, -.5, -.05), 2):
        cy(-.045, -.03, .025, 'black', -.1, .1); [cy(-.047, -.045, .004, 'gplastic', -.1 + .012 * k, .1, seg=8) for k in (-1, 0, 1)]
        torus((-.1, -.044, .1), 'y', .0225, .002, 'black', 28, 6)
    with part('Key switch', 'Only the captain can change the time or switch it off.', (.2, -.55, -.12), 1):
        cy(-.045, -.03, .016, 'stainless', .1, .1); bx(.097, .103, -.075, -.045, .085, .115, 'brass', .001)
        torus((.1, -.045, .1), 'y', .0135, .002, 'steel', 24, 6); [torus((.1, -.0735, .1), 'y', .008, .0015, 'brass', 20, 6)]
    with part('Motion sensor', 'Also counts as a sign of life. Hangs from the ceiling, shown above.', (0, -.1, .3), 1):
        cz(.38, .42, .045, 'white'); ball((0, 0, .38), .032, 'gplastic', 24)
        cz(.414, .42, .05, 'white', seg=36); [torus((0, 0, .38 - .0 - .006 * k), 'z', math.sqrt(max(.0001, .0322 ** 2 - (.006 * k) ** 2)), .0006, 'lgrey', 28, 4) for k in range(1, 5)]
    with part('Cabin speaker', 'Wakes the captain or another officer.', (.35, 0, .1), 2):
        cy(-.02, .03, .055, 'white', .28, .14); cy(-.024, -.02, .042, 'dark', .28, .14)
        [bx(.248, .312, -.0252, -.0238, .115 + .01 * k, .119 + .01 * k, 'black', 0) for k in range(6)]; torus((.28, -.02, .14), 'y', .048, .003, 'white', 36, 6)
    with part('Cables', 'To the autopilot and the cabins.', (0, 0, -.25), 3):
        [cable([(x, .02, .02), (x, .03, -.12)], .007, c) for x, c in ((-.06, 'cblack'), (.06, 'cblue'))]
        [cz(-.005, .02, .011, 'black', x, .022, seg=14) for x in (-.06, .06)]

@model('navigation_light', 'Navigation light', GROUP)
def navigation_light():
    with part('Mast bracket', 'Welded to the mast.', (0, .3, -.1), 8):
        bx(-.12, .12, .12, .14, -.05, .2, 'white', .004); bx(-.12, .12, -.13, .13, 0, .014, 'white', .004); [prism([(.12, 0), (-.08, 0), (.12, -.05)], x, x + .01, 'white', 'x') for x in (-.1, .09)]
        [bolt((x, .12, z), '-y', .009) for x in (-.095, .095) for z in (.05, .17)]; bead([(-.1, .12, .014), (.1, .12, .014)], .004, 'white')
    with part('Base', 'Seawater-proof aluminium.', (0, 0, -.1), 6):
        cz(.014, .06, .11, 'black', seg=40)
        [cz(.02 + .01 * k, .024 + .01 * k, .1125, 'black', seg=44) for k in range(3)]
    with part('Cable gland', 'For two separate supplies.', (.25, 0, -.05), 5): [gland((.1, y, .037), 'x', .009, 'brass', 'cblack', .08) for y in (-.035, .035)]
    with part('Lower seal', 'Rubber.', (0, 0, .03), 5): torus((0, 0, .064), 'z', .092, .005, 'rubber', 40, 8)
    with part('Lower lamp', 'The spare. It can be switched on from the bridge at once.', (0, -.28, .05), 3):
        cz(.065, .11, .02, 'brass'); ball((0, 0, .135), .028, 'lens_w', 20)
        cz(0.11, 0.11 + .004, .0225, 'ceramic', seg=24); [cyl((s * .006, 0, 0.11), (s * .006, 0, 0.11 + .02), .0009, 'steel', seg=6) for s in (-1, 1)]; pipe(helix((-.006, 0, 0.11 + .02), 'x', .0025, .002, 6, 8), .0006, 'lens_a', 0, 5)
    with part('Lower lens', 'Bends the light into a flat beam towards the horizon.', (-.35, 0, .02), 4):
        lathe([(.066, .082), (.066, .09), (.09, .096), (.115, .102), (.14, .096), (.165, .09), (.165, .082)], 'glass', d='z', seg=44)
        [torus((0, 0, .074 + .0165 * k), 'z', .0885 + .0125 * math.sin(math.pi * (k + .5) / 6), .0022, 'glass', 44, 6) for k in range(6)]
    with part('Middle plate', 'Carries the upper lamp.', (0, 0, .24), 4):
        cz(.168, .195, .108, 'black', seg=40)
        torus((0, 0, .1815), 'z', .1085, .003, 'black', 44, 6); [bolt((.075 * math.cos(q), .075 * math.sin(q), .195), 'z', .005) for q in (.8, 2.4, 3.9, 5.5)]
    with part('Upper lamp', 'The one in use.', (0, -.28, .3), 2):
        cz(.197, .24, .02, 'brass'); ball((0, 0, .265), .028, 'lens_w', 20)
        cz(0.24, 0.24 + .004, .0225, 'ceramic', seg=24); [cyl((s * .006, 0, 0.24), (s * .006, 0, 0.24 + .02), .0009, 'steel', seg=6) for s in (-1, 1)]; pipe(helix((-.006, 0, 0.24 + .02), 'x', .0025, .002, 6, 8), .0006, 'lens_a', 0, 5)
    with part('Upper lens', 'Bends the light into a flat beam towards the horizon.', (-.35, 0, .3), 3):
        lathe([(.197, .082), (.197, .09), (.22, .096), (.245, .102), (.27, .096), (.295, .09), (.295, .082)], 'glass', d='z', seg=44)
        [torus((0, 0, .205 + .0165 * k), 'z', .0885 + .0125 * math.sin(math.pi * (k + .5) / 6), .0022, 'glass', 44, 6) for k in range(6)]
    with part('Screens', 'Block the light where it must not be seen. This leaves an arc of 225 degrees ahead.', order=2, inst=[(0, 0, 0), (0, 0, .131)], exi=lambda i: (0, .4, .1 + .2 * i)): lathe([(.066, .104), (.066, .108), (.165, .108), (.165, .104)], 'black', d='z', seg=44, a0=112.5 - 90 + 180 - 90, a1=247.5 - 90 + 180 - 90, ch=0)
    with part('Upper seal', 'Rubber.', (0, 0, .42), 3): torus((0, 0, .298), 'z', .092, .005, 'rubber', 40, 8)
    with part('Cap', 'Opened to change a lamp.', (0, 0, .58), 1): lathe([(.3, 0), (.3, .11), (.325, .11), (.35, .06), (.355, 0)], 'black', d='z', seg=40)
    with part('Cap screws', 'Stay in the cap, so that they cannot fall overboard.', order=0, inst=[(.085, 0, 0), (-.085, 0, 0)], ex=(0, 0, .75)): cz(.325, .345, .009, 'brass', seg=12)

@model('searchlight', 'Searchlight', GROUP)
def searchlight():
    with part('Foot', 'Bolted to the top deck.', (0, 0, -.2), 8):
        cz(0, .025, .2, 'white', seg=40); bolts((0, 0, .025), 'z', .165, 6, .014)
        torus((0, 0, .027), 'z', .072, .006, 'white', 36, 8)
    with part('Column', 'Hollow, with the cables inside.', (0, 0, -.02), 7):
        cz(.025, .55, .07, 'white')
        bx(-.03, .03, -.074, -.066, .15, .26, 'white', .004); [bolt((x, -.074, z), '-y', .004) for x in (-.022, .022) for z in (.16, .25)]; gland((-.068, 0, .1), '-x', .012, 'brass', 'cblack', .03)
    with part('Turning motor', 'Turns the light left and right from the bridge.', (.35, 0, .05), 6):
        cz(.4, .56, .05, 'blue', .11, 0)
        [torus((.11, 0, .42 + .014 * k), 'z', .0505, .0025, 'blue', 32, 6) for k in range(8)]; bx(.14, .175, -.02, .02, .46, .5, 'blue', .004)
    with part('Turntable', 'Runs on a large bearing.', (0, 0, .12), 6):
        cz(.55, .6, .15, 'white', seg=40)
        torus((0, 0, .575), 'z', .15, .003, 'black', 48, 6); bolts((0, 0, .6), 'z', .12, 8, .007)
    with part('Fork', 'Lets the light tilt up and down.', (0, .1, .25), 5):
        bx(-.36, .36, -.05, .05, .6, .625, 'white', .005); [bx(s * .35 - .012, s * .35 + .012, -.05, .05, .6, .98, 'white', .005) for s in (-1, 1)]
        [prism([(s * .338, .625), (s * .27, .625), (s * .338, .7)], -.006, .006, 'white', 'y', ch=0) for s in (-1, 1)]; [cx(*sorted((s * .36, s * .364)), .032, 'steel', z=.95, seg=28) for s in (1,)]
    with part('Tilt motor', 'Aims at the water close by, or at the horizon.', (-.4, 0, .15), 4):
        cx(-.47, -.362, .05, 'blue', z=.95)
        [torus((-.462 + .014 * k, 0, .95), 'x', .0505, .0025, 'blue', 32, 6) for k in range(6)]; cx(-.471, -.468, .04, 'dark', z=.95, seg=28)
    with part('Lamp house', 'With fins to carry off the heat.', (0, .5, .35), 5):
        lathe([(-.05, .3), (.12, .3), (.24, .2), (.26, 0), (.25, 0), (.23, .19), (.115, .288), (-.05, .288)], 'white', (0, 0, .95), 'y', 48); [bx(-.15, .15, .2, .27, .83 + .06 * k, .836 + .06 * k, 'white', 0) for k in range(5)]
        [torus((0, y, .95), 'y', .3005, .004, 'white', 60, 6) for y in (-.04, .112)]
    with part('Mirror', 'Sends all light in one narrow beam.', (0, .1, .35), 4): lathe([(.0, .27), (.1, .22), (.17, .1), (.18, 0), (.174, 0), (.163, .1), (.095, .212), (.0, .262)], 'silver', (0, 0, .95), 'y', 48, ch=0)
    with part('Xenon lamp', 'A small arc that burns between two points.', (0, -.35, .35), 3):
        cy(-.02, .16, .012, 'ceramic', 0, .95); ball((0, .05, .95), .025, 'lens_w', 18)
        [cy(a, b, .0135, 'brass', 0, .95, seg=18) for a, b in ((-.026, -.01), (.14, .165))]; [cy(a, b, .003, 'steel', 0, .95, seg=10) for a, b in ((.025, .046), (.054, .08))]
    with part('Small mirror', 'Throws the light back into the large one.', (0, -.5, .35), 3): lathe([(-.03, 0), (-.03, .03), (-.02, .045), (-.015, .045), (-.022, 0)], 'silver', (0, 0, .95), 'y', 24, ch=0)
    with part('Front glass', 'Hardened against heat and spray.', (0, -.66, .35), 2):
        cy(-.058, -.05, .29, 'glass', 0, .95, seg=48)
        torus((0, -.054, .95), 'y', .291, .004, 'rubber', 60, 6)
    with part('Front ring', 'Holds the glass.', (0, -.82, .35), 1):
        lathe([(-.075, .27), (-.075, .31), (-.045, .31), (-.045, .302), (-.062, .302), (-.062, .27)], 'white', (0, 0, .95), 'y', 48); bolts((0, -.075, .95), '-y', .3, 8, .006)
        [bx(.302 * math.cos(q) - .012, .302 * math.cos(q) + .012, -.05, -.035, .95 + .302 * math.sin(q) - .012, .95 + .302 * math.sin(q) + .012, 'steel', .003) for q in (0, PI / 2, PI, 3 * PI / 2)]
    with part('Pivots', 'Carry the lamp house in the fork.', order=4, inst=[(-.33, 0, 0), (.33, 0, 0)], exi=lambda i: ((-.2, .2)[i], 0, .3)): cx(-.03, .03, .025, 'brass', z=.95)
    with part('Hand grip', 'Works when the motors do not.', (0, .75, .5), 3):
        pipe([(-.09, .24, 1.05), (-.09, .33, 1.08), (.09, .33, 1.08), (.09, .24, 1.05)], .011, 'black', .03, 12)
        [cyl((-.09, .24, 1.05), (-.09, .262, 1.056), .017, 'black', seg=16), cyl((.09, .24, 1.05), (.09, .262, 1.056), .017, 'black', seg=16)]; cyl((-.06, .3305, 1.08), (.06, .3305, 1.08), .0145, 'rubber', seg=18)

@model('ship_horn', 'Whistle (horn)', GROUP)
def ship_horn():
    with part('Mast plate', 'Welded to the mast, high up.', (0, .4, 0), 8):
        bx(-.18, .18, .44, .465, .05, .55, 'white', .005); [bolt((x, .44, z), '-y', .014) for x in (-.14, .14) for z in (.1, .5)]
        bead([(-.18, .465, .05), (.18, .465, .05)], .004, 'white')
    with part('Bracket', 'Holds the horn level.', (0, .15, -.2), 7):
        [prism([(.44, .1), (.02, .24), (.02, .27), (.44, .22)], x, x + .014, 'white', 'x') for x in (-.09, .076)]; bx(-.11, .11, 0, .1, .26, .275, 'white', .003)
        [bolt((x, .05, .275), 'z', .008) for x in (-.09, .09)]; [prism([(.44, .08), (.415, .08), (.415, .24), (.44, .24)], x - .02, x + .034, 'white', 'x', ch=.002) for x in (-.09, .076)]
    with part('Bell mouth', 'Sends the sound ahead.', (0, -.55, 0), 2):
        lathe([(-.55, .24), (-.45, .165), (-.3, .1), (-.12, .062), (0, .05), (0, .04), (-.12, .052), (-.3, .09), (-.45, .155), (-.55, .23)], 'red', (0, 0, .36), 'y', 48, ch=0)
        torus((0, -.549, .36), 'y', .236, .0065, 'red', 60, 8); [torus((0, y, .36), 'y', r, .003, 'red', 48, 6) for y, r in ((-.3, .1), (-.12, .062))]
    with part('Bell flange', 'Joins the bell to the sound chamber.', (0, -.25, 0), 3): cy(-.01, .015, .105, 'castred', 0, .36, ri=.04, seg=36); [bolt((.085 * math.cos(a), -.01, .36 + .085 * math.sin(a)), '-y', .008) for a in [PI * k / 3 for k in range(6)]]
    with part('Diaphragm', 'A thin steel plate. Compressed air makes it swing 75 times a second or more.', (0, -0.08, 0), 3):
        cy(.02, .024, .12, 'stainless', 0, .36, seg=44)
        [torus((0, .0195, .36), 'y', r, .0014, 'stainless', 44, 5) for r in (.04, .06, .08)]
    with part('Diaphragm rings', 'Clamp the plate at its edge.', order=4, inst=[(0, 0, 0), (0, .014, 0)], exi=lambda i: (0, (-.16, 0)[i], 0)): cy(.015, .02, .13, 'brass', 0, .36, ri=.1, seg=44)
    with part('Sound chamber', 'The air rushes in here.', (0, .12, .0), 5):
        lathe([(.035, .0), (.035, .09), (.045, .13), (.12, .13), (.16, .08), (.17, 0)], 'castred', (0, 0, .36), 'y', 44)
        [box((.128 * math.cos(q), .08, .36 + .128 * math.sin(q)), (.012, .07, .012), 'castred', .003) for q in [PI * k / 6 + .26 for k in range(12)]]; nameplate((.0, .171, .36), 'y', .06, .035)
    with part('Chamber bolts', 'Six of them hold the diaphragm tight.', order=1, inst=[(.115 * math.cos(PI * k / 3), 0, .115 * math.sin(PI * k / 3)) for k in range(6)], ex=(0, 0.5, 0)): cy(.0, .15, .006, 'steel', 0, .36, seg=10); bolt((0, .15, .36), 'y', .009)
    with part('Electric valve', 'Opened by the button on the bridge, or by the timer in fog.', (.45, .05, .15), 3):
        bx(.13, .22, .05, .13, .32, .4, 'brass', .006); cz(.4, .5, .034, 'black', .175, .09)
        cz(.4, .408, .038, 'steel', .175, .09, seg=6); cz(.5, .508, .01, 'steel', .175, .09, seg=6); bx(.195, .235, .072, .108, .43, .475, 'dark', .004); gland((.215, .09, .43), '-z', .007, 'brass', 'cblack', .01); nameplate((.175, .056, .45), '-y', .035, .03)
    with part('Hand valve', 'Pulled with a wire if there is no power.', (.6, .05, -.1), 2):
        cx(.22, .3, .02, 'brass', y=.09, z=.36); bx(.25, .27, .08, .1, .36, .48, 'red', .003)
        torus((.26, .09, .47), 'y', .014, .004, 'steel', 22, 8); cx(.24, .28, .026, 'brass', y=.09, z=.36, seg=6)
    with part('Air pipe', 'Brings compressed air from the engine room.', (.35, .15, -.45), 5):
        pipe([(.175, .09, .32), (.175, .09, .05), (.175, .25, -.02), (.175, .4, -.02)], .015, 'copper', .05, 12)
        [lathe([(0, .0), (0, .0185), (.02, .0185), (.02, 0)], 'brass', c, d, 6, ch=0) for c, d in (((.175, .09, .3), 'z'), ((.175, .37, -.02), 'y'))]
    with part('Filter and drain', 'Water in the air would freeze in the valve.', (.35, -.2, -.45), 4):
        cz(.1, .2, .03, 'glass', .175, .09); cz(.2, .225, .034, 'alu', .175, .09); cz(.085, .1, .02, 'brass', .175, .09)
        cz(.13, .19, .014, 'white', .175, .09, seg=24); [cz(.1, .2, .0025, 'steel', .175 + .034 * math.cos(q), .09 + .034 * math.sin(q), seg=8) for q in (.8, 2.4, 3.9, 5.5)]; cz(.07, .085, .007, 'brass', .175, .09, seg=14)
    with part('Heater', 'Keeps ice off the diaphragm.', (-.42, .1, -.2), 4):
        torus((0, .1, .36), 'y', .136, .007, 'cred', 40, 8); cable([(-.136, .1, .36), (-.2, .2, .3), (-.2, .38, .1)], .007, 'cblack')
        bx(-.155, -.13, .085, .115, .34, .38, 'dark', .004)

@model('wind_sensor', 'Wind sensor', GROUP)
def wind_sensor():
    with part('Mast clamp', 'On the highest free place of the ship.', (0, 0, -.2), 8):
        cz(0, .1, .045, 'stainless'); torus((0, 0, .05), 'z', .047, .007, 'steel', 30, 8)
        [bx(-.03, .03, s * .05 - .006, s * .05 + .006, .035, .065, 'steel', .003) for s in (-1, 1)]
    with part('Arm', 'Carries both sensors.', (0, 0, -.05), 7):
        cz(.1, .2, .022, 'white'); bx(-.3, .3, -.02, .02, .2, .23, 'white', .005)
        [cz(.23, .236, .042, 'white', x, 0, seg=32) for x in (-.27, .27)]; bolt((0, 0, .23), 'z', .01); [prism([(.018, .2), (.1, .2), (.018, .13)], -.004, .004, 'white', 'y', ch=0), prism([(-.018, .2), (-.1, .2), (-.018, .13)], -.004, .004, 'white', 'y', ch=0)]
    with part('Cup sensor body', 'Counts the turns of the cups.', (-.12, 0, .1), 6):
        cz(.23, .38, .035, 'white', -.27, 0); cz(.38, .41, .035, 'white', -.27, 0, r2=.015)
        [torus((-.27, 0, z), 'z', .0352, .0014, 'dark', 32, 5) for z in (.25, .372)]; nameplate((-.27, -.035, .345), '-y', .03, .02)
    with part('Cup shaft', 'Runs on two small bearings.', (-.12, 0, .22), 4):
        cz(.41, .47, .006, 'machined', -.27, 0)
        [torus((-.27, 0, z), 'z', .0085, .0025, 'steel', 20, 6) for z in (.415, .44)]
    with part('Hub', 'Joins the three arms.', (-.12, 0, .36), 2):
        cz(.455, .49, .018, 'black', -.27, 0)
        lathe([(0, 0), (0, .018), (.006, .012), (.01, 0)], 'black', (-.27, 0, .488), 'z', 24, ch=0); bolt((-.27, -.018, .472), '-y', .003)
    for k, n in enumerate(('First', 'Second', 'Third')):
        a = 2 * PI * k / 3; d = (math.cos(a), math.sin(a), 0); t = (-math.sin(a), math.cos(a), 0)
        with part(n + ' cup', 'The wind pushes harder into the hollow side than against the round one, so the cups turn.', (d[0] * .25 - .12, d[1] * .25, .45), 1):
            p = (-.27 + d[0] * .115, d[1] * .115, .472); cyl((-.27, 0, .472), p, .004, 'black', seg=8); lathe([(.038 * math.sin(math.radians(15 * i)), .038 * math.cos(math.radians(15 * i))) for i in range(7)] + [(.034 * math.sin(math.radians(90 - 15 * i)), .034 * math.cos(math.radians(90 - 15 * i))) for i in range(7)], 'black', p, t, 24, ch=0)
    with part('Vane sensor body', 'Measures the angle of the vane.', (.12, 0, .1), 6):
        cz(.23, .38, .035, 'white', .27, 0); cz(.38, .41, .035, 'white', .27, 0, r2=.015)
        [torus((.27, 0, z), 'z', .0352, .0014, 'dark', 32, 5) for z in (.25, .372)]; nameplate((.27, -.035, .345), '-y', .03, .02)
    with part('Vane shaft', 'Turns with almost no friction.', (.12, 0, .22), 4):
        cz(.41, .47, .006, 'machined', .27, 0)
        [torus((.27, 0, z), 'z', .0085, .0025, 'steel', 20, 6) for z in (.415, .44)]; cz(.462, .488, .013, 'black', .27, 0, seg=24)
    with part('Vane', 'The large tail turns away from the wind, so the tip points into it.', (.12, .25, .45), 1): cy(-.12, .16, .005, 'black', .27, .475); prism([(.08, .43), (.17, .4), (.17, .55), (.08, .52)], .268, .272, 'black', 'x', ch=.0005)
    with part('Counterweight', 'Balances the tail.', (.12, -.25, .45), 1):
        lathe([(-.05, 0), (0, .014), (.03, .014), (.03, 0)], 'brass', (.27, -.12, .475), 'y', 20, ch=0)
        cy(-.172, -.169, .004, 'brass', .27, .475, seg=12)
    with part('Heaters', 'Keep ice away.', order=5, inst=[(-.27, 0, 0), (.27, 0, 0)], exi=lambda i: ((-.35, .35)[i], 0, .0)):
        cz(.29, .33, .037, 'cred', ri=.035)
        bx(-.006, .006, -.041, -.036, .295, .325, 'dark', .001)
    with part('Cable', 'To the display on the bridge.', (0, .2, -.35), 6):
        cable([(0, .02, .2), (0, .06, .1), (0, .06, -.2)], .008, 'cblack')
        [bx(-.012, .012, .05, .07, z, z + .008, 'black', .002) for z in (-.05, .05)]
