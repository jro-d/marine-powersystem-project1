"""High voltage and safety: what the crew uses to work safely on 6.6 kV, and cutaways that show what happens inside.
Drawn in metres, fronts face -y. The bridge alarm panel is here too."""
from common import *
from instruments import cable
from electrical import shell

GROUP = 'High voltage and safety'

def person(mat, arms, legs=.1, hands=True):
    """A standing figure. arms: for each side the shoulder, elbow and hand."""
    lathe([(-.3, 0), (-.3, .13), (-.1, .15), (.15, .19), (.27, .17), (.33, .07), (.33, 0)], mat, (0, 0, 1.15), 'z', 32, scale=(.62, 1)); cz(1.44, 1.56, .055, mat, seg=20)
    ball((0, 0, 1.68), .115, mat, 28, 1.18)
    for s in (-1, 1): cyl((s * legs, 0, .9), (s * legs * 1.15, .01, .48), .082, mat, r2=.058, seg=20); cyl((s * legs * 1.15, .01, .48), (s * legs * 1.25, .02, .08), .056, mat, r2=.04, seg=20); ball((s * legs * 1.15, .01, .48), .058, mat, 16)
    for sh, el, ha in arms:
        cyl(sh, el, .048, mat, r2=.04, seg=16); cyl(el, ha, .038, mat, r2=.028, seg=16); ball(el, .041, mat, 14); ball(sh, .055, mat, 14)
        if hands: ball(ha, .042, mat, 14)
def feet(mat, legs=.1, z=0):
    for s in (-1, 1): box((s * legs * 1.25, -.05, z + .045), (.095, .27, .09), mat, .03)
def sign(x, z, w, h, kind, y=0, d='-y', frame='steel'):
    bx(x - w / 2, x + w / 2, y, y + .012, z - h / 2, z + h / 2, frame, .004); decal((x, y, z), d, w * .97, h * .97, kind)
def padlock(x, y, z, col='red', s=1):
    bx(x - .022 * s, x + .022 * s, y - .012 * s, y + .012 * s, z - .05 * s, z, col, .004); torus((x, y, z), 'y', .015 * s, .004 * s, 'steel', 20, 6, -90, 90)

@model('shock_body', 'Path of an electric shock', GROUP)
def shock_body():
    with part('Steel deck', 'The hull is one large conductor. It carries the current back to the generator.', (0, 0, -.5), 5): bx(-1.15, .75, -.6, .6, -.03, 0, 'checker', .004)
    with part('Machine casing', 'It should be at zero volts. Here, a damaged wire touches it.', (-.7, 0, 0), 5): bx(-1.05, -.55, -.32, .32, .12, 1.3, 'seagreen', .012); [bx(-1.0, -.6, s * .27 - .05, s * .27 + .05, 0, .12, 'dark', .006) for s in (-1, 1)]
    with part('Warning plate', 'Marks a machine with dangerous voltage.', (-.7, -.7, 0), 2): decal((-.8, -.322, 1.02), '-y', .2, .2, 'hv')
    with part('Cover, removed', 'Left open, so the damage can be seen.', (-.5, -1.0, 0), 1): bx(-1.0, -.62, -.52, -.5, .02, .5, 'seagreen', .006); [bolt((x, -.52, z), '-y', .01) for x in (-.97, -.65) for z in (.06, .46)]
    with part('Terminal opening', 'The wires of the motor end here.', (-.7, -.4, 0), 3): bx(-.98, -.64, -.326, -.32, .3, .75, 'black', 0); [cy(-.35, -.32, .016, 'brass', -.9 + .09 * k, .62, seg=14) for k in range(3)]
    with part('Supply cable', 'Brings 440 V to the machine.', (-1.0, -.6, 0), 3): cable([(-1.15, -.36, .1), (-.95, -.36, .1), (-.9, -.345, .4), (-.9, -.345, .6)], .022); cable([(-.81, -.345, .6), (-.8, -.35, .4), (-.95, -.4, .12), (-1.15, -.41, .1)], .022, 'cblue')
    with part('Damaged wire', 'Its insulation has worn through, and the bare copper touches the casing.', (-.8, -.9, .3), 2): cable([(-.72, -.345, .6), (-.68, -.36, .5), (-.62, -.34, .42)], .014, 'cred'); cable([(-.62, -.34, .42), (-.585, -.325, .4)], .01, 'copper'); ball((-.58, -.322, .4), .022, 'lens_a', 14)
    with part('Earth wire, broken', 'With this wire whole, the current would flow to the hull and trip the breaker.', (-.5, .8, 0), 3): cable([(-.54, .2, .35), (-.42, .2, .3), (-.4, .22, .2)], .014, 'cgreen'); cable([(-.36, .24, .1), (-.3, .25, .01)], .014, 'cgreen'); bolt((-.3, .25, 0), 'z', .014)
    arms = [((-.19, 0, 1.42), (-.36, -.06, 1.24), (-.54, -.04, 1.18)), ((.19, 0, 1.42), (.27, .0, 1.16), (.29, -.05, .92))]
    with part('Body', 'Skin resists the current when it is dry. Sweat or sea water makes it several times easier.', (.7, 0, 0), 4): person('glass', arms)
    with part('Heart', 'As little as 50 milliamperes through the heart can stop it from beating properly.', (.7, -.9, 0), 2): ball((.035, -.03, 1.29), .055, 'red', 20, 1.2); cyl((.03, -.03, 1.33), (.05, -.03, 1.39), .016, 'cred', seg=12)
    with part('Lungs', 'Current through the chest can cramp the muscles, so that breathing stops.', (.7, .8, 0), 3): [lathe([(-.12, 0), (-.11, .055), (0, .055), (.1, .03), (.12, 0)], 'primer', (s * .085, .015, 1.29), 'z', 20) for s in (-1, 1)]
    with part('Current through the arm', 'It enters at the hand. The cramp can make it impossible to let go.', (.7, -.5, .5), 2): pipe([(-.56, -.04, 1.17), arms[0][1], arms[0][0], (0, -.02, 1.32)], .013, 'lens_r', .04)
    with part('Current through the chest', 'The most dangerous way: it crosses the heart.', (.7, -.5, 0), 2): pipe([(0, -.02, 1.32), (0, -.02, 1.0), (0, 0, .92)], .016, 'lens_r', .03)
    with part('Current through the legs', 'It leaves through both feet into the steel deck.', (.7, -.5, -.3), 2): [pipe([(0, 0, .92), (s * .1, 0, .84), (s * .115, .01, .48), (s * .125, .01, .02)], .013, 'lens_r', .04) for s in (-1, 1)]
    with part('Shoes', 'Dry safety shoes with thick soles add resistance. Never rely on them alone.', (.7, 0, -.25), 3): feet('glass')

@model('warning_barrier', 'Barrier and warning signs', GROUP)
def warning_barrier():
    X = (-1.25, 0, 1.25); at3 = [(x, 0, 0) for x in X]
    with part('Post feet', 'Heavy rubber, so that the posts stay up when the ship rolls.', order=4, inst=at3, ex=(0, 0, -.4)): cz(0, .05, .17, 'rubber', seg=36, ch=.015); cz(.05, .08, .06, 'rubber', seg=24)
    with part('Posts', 'Plastic, so that they do not conduct.', order=3, inst=at3, ex=(0, 0, 0)): [cz(.08 + .2 * k, .28 + .2 * k, .03, 'red' if k % 2 else 'white', seg=20, ch=0) for k in range(5)]
    with part('Post caps', 'Hold the end of the barrier tape.', order=2, inst=at3, ex=(0, 0, .5)): cz(1.08, 1.17, .045, 'dark', seg=24)
    for z, n in ((1.02, 'Upper tape'), (.62, 'Lower tape')):
        with part(n, 'Red and white means: stop, do not cross.', (0, -.5 if z > 1 else -.35, .2 if z > 1 else 0), 1): [bx(-1.22 + .122 * k, -1.22 + .122 * (k + 1), -.045, -.041, z - .035, z + .035, 'red' if k % 2 else 'white', 0) for k in range(20)]
    with part('Voltage sign', 'The black lightning in a yellow triangle warns of electricity.', (-.3, -1.0, .2), 0): sign(-.62, .8, .4, .4, 'hv', -.075)
    with part('Danger sign', 'Says what the danger is, in words.', (.3, -1.0, .2), 0): sign(.62, .8, .58, .34, 'text:DANGER/6600 VOLTS', -.075)
    with part('Sign hooks', 'Carry the signs on the upper tape.', order=1, inst=[(-.75, 0, 0), (-.49, 0, 0), (.42, 0, 0), (.82, 0, 0)], ex=(0, -.5, .5)): pipe([(0, -.063, .96), (0, -.06, 1.07), (0, -.03, 1.07), (0, -.03, 1.0)], .005, 'steel', .01, 8)
    with part('Stand sign', 'Names the only people who may pass.', (1.0, -.8, .2), 0): sign(1.85, 1.05, .52, .4, 'text:ONLY FOR/AUTHORISED/PERSONS', -.02)
    with part('Stand', 'Carries the third sign at eye height.', (.9, 0, 0), 3): cz(.04, 1.25, .018, 'steel', 1.85, .01, seg=16); cz(0, .04, .18, 'dark', 1.85, .01, seg=36)
    with part('Cones', 'Keep trolleys away from the corners.', order=2, inst=[(-1.75, -.25, 0), (1.45, -.45, 0)], ex=(0, -.5, 0)): cz(.03, .5, .13, 'orange', r2=.03, seg=28); cz(.2, .3, .098, 'white', r2=.076, seg=28)
    with part('Cone feet', 'Keep the cones upright.', order=3, inst=[(-1.75, -.25, 0), (1.45, -.45, 0)], ex=(0, -.5, -.3)): bx(-.17, .17, -.17, .17, 0, .035, 'rubber', .01)
    with part('Warning lamp', 'Flashes while the work goes on.', (0, 0, .8), 1): cz(1.17, 1.22, .05, 'dark', seg=24); cz(1.22, 1.32, .045, 'lens_a', seg=24, ch=.015)
    with part('Marked floor', 'Shows the hazard area also when the barrier is away.', (0, .6, -.3), 5): bx(-1.9, 2.1, .42, .54, 0, .005, 'yellow', 0); [prism([(x, .42), (x + .1, .42), (x + .22, .54), (x + .12, .54)], .005, .007, 'black', 'z', ch=0) for x in [-1.88 + .26 * k for k in range(15)]]

@model('permit_board', 'Permit board', GROUP)
def permit_board():
    P = [(-.58, 'Permit for 6.6 kV work', 'text:PERMIT/HIGH VOLTAGE', 'Names the panel, the people, the time and each step that has made it safe. Nobody starts without it.'), (-.195, 'Permit for hot work', 'text:PERMIT/HOT WORK', 'For welding, cutting and grinding. A second person watches for fire.'), (.195, 'Permit for enclosed spaces', 'text:PERMIT/TANK ENTRY', 'For tanks and voids. The air is tested before anyone goes in.'), (.58, 'Permit for work aloft', 'text:PERMIT/WORK ALOFT', 'For masts and funnels. The radars and the horn are switched off first.')]
    with part('Legs', 'Fixed to the deck.', (0, .5, 0), 6): [bx(x - .025, x + .025, .03, .08, 0, 1.95, 'dark', .006) for x in (-.7, .7)]; [bx(x - .05, x + .05, -.18, .28, 0, .03, 'dark', .008) for x in (-.7, .7)]
    with part('Back board', 'Hangs where everyone passes, so all can see which work is going on.', (0, .25, 0), 5): bx(-.85, .85, .0, .03, .85, 1.95, 'white', .006)
    with part('Frame', 'Aluminium edge.', (0, -.2, 0), 4): [bx(-.87, .87, -.02, .035, z - .02, z + .02, 'alu', .004) for z in (.85, 1.95)]; [bx(x - .02, x + .02, -.02, .035, .83, 1.97, 'alu', .004) for x in (-.87, .87)]
    with part('Title', 'PTW stands for permit to work.', (0, -.4, .35), 1): sign(0, 1.84, 1.0, .13, 'wide:PERMITS TO WORK', -.012)
    for k, (x, n, kind, info) in enumerate(P):
        with part(n, info, (0, -.85 - .1 * (k % 2), 0), 1): bx(x - .16, x + .16, -.012, -.008, 1.18, 1.62, 'wplastic', 0); decal((x, -.012, 1.52), '-y', .3, .17, kind); decal((x, -.012, 1.31), '-y', .3, .22, 'form')
    with part('Clips', 'Hold one permit each.', order=2, inst=[(p[0], 0, 0) for p in P], ex=(0, -.6, .2)): bx(-.05, .05, -.03, -.0, 1.61, 1.66, 'steel', .005); cx(-.045, .045, .008, 'steel', y=-.032, z=1.655, seg=12)
    with part('Status plates', 'Red: work is going on. Green: finished and signed off.', order=2, inst=[(p[0], 0, 0) for p in P], ex=(0, -.6, -.2)): bx(-.12, .12, -.014, 0, 1.06, 1.13, 'dark', .004)
    with part('Red lamp', 'The 6.6 kV permit is open.', (-.2, -.9, -.25), 1): lamp((-.62, -.014, 1.095), '-y', .02, 'lens_r')
    with part('Green lamps', 'These permits are closed.', order=1, inst=[(p[0] + .04, 0, 0) for p in P[1:]], ex=(0, -.9, -.25)): lamp((0, -.014, 1.095), '-y', .02, 'lens_g')
    with part('Shelf', 'For the log book.', (0, -.4, -.35), 3): bx(-.6, .6, -.26, 0, .9, .925, 'alu', .005); [prism([(0, .9), (-.2, .9), (0, .8)], x - .006, x + .006, 'alu', 'x', ch=0) for x in (-.5, .5)]
    with part('Log book', 'Every permit is written down and kept.', (-.2, -.75, -.1), 1): bx(-.4, -.08, -.24, -.02, .927, .96, 'blue', .006); bx(-.39, -.075, -.235, -.025, .933, .954, 'white', 0)
    with part('Pens', 'The person in charge and the person who does the work both sign.', order=1, inst=[(.1, 0, 0), (.16, 0, 0)], ex=(.2, -.75, 0)): cyl((0, -.2, .936), (.02, -.06, .936), .006, 'cblue', seg=10)
    with part('Radio', 'Keeps the workers in touch with the control room.', (.4, -.75, 0), 1): bx(.36, .43, -.16, -.12, .925, 1.05, 'dark', .008); cz(1.05, 1.2, .006, 'black', .375, -.14, seg=10); bx(.37, .42, -.163, -.16, .99, 1.03, 'gplastic', 0)

@model('arc_suit', 'Arc flash suit', GROUP)
def arc_suit():
    with part('Foot plate', 'Of the stand that carries the suit.', (0, 0, -.5), 6): cz(0, .03, .32, 'dark', seg=44); cz(.03, .06, .04, 'steel', seg=20)
    with part('Stand', 'A pole with a wooden bust.', (0, .7, 0), 6): cz(.06, 1.5, .022, 'steel', seg=16); ball((0, 0, 1.68), .1, 'wood', 24, 1.2); cz(1.42, 1.58, .045, 'wood', seg=20); bx(-.17, .17, -.03, .03, 1.38, 1.43, 'wood', .01)
    with part('Ear plugs', 'An arc explodes with a noise louder than a gunshot.', order=2, inst=[(-.115, 0, 0), (.115, 0, 0)], exi=lambda i: ((-.35, 0, .3), (.35, 0, .3))[i]): ball((0, 0, 1.68), .016, 'orange', 12)
    with part('Helmet', 'Worn under the hood.', (0, 0, .75), 3): lathe([(0, .125), (0, .165), (.012, .165), (.02, .13), (.09, .1), (.125, .0), (.115, 0), (.08, .09), (.02, .12)], 'yellow', (0, 0, 1.73), 'z', 36, ch=0)
    with part('Hood', 'Several layers of a cloth that chars but does not burn or melt.', (0, 0, 1.25), 1): lathe([(0, .19), (0, .2), (.28, .185), (.38, .13), (.42, 0), (.41, 0), (.37, .12), (.275, .175)], 'blue', (0, 0, 1.5), 'z', 40, -50, 230, ch=0); lathe([(0, .19), (0, .2), (.1, .2), (.1, .19)], 'blue', (0, 0, 1.5), 'z', 40, 230, 310, ch=0); lathe([(.33, .15), (.33, .165), (.4, .1), (.42, 0), (.41, 0), (.39, .09)], 'blue', (0, 0, 1.5), 'z', 40, 230, 310, ch=0)
    with part('Visor', 'Tinted, so that the flash does not blind.', (0, -.75, .6), 0): lathe([(0, .19), (0, .196), (.25, .185), (.25, .179)], 'glass', (0, 0, 1.59), 'z', 30, 230, 310, ch=0)
    arm = [((s * .23, 0, 1.38), (s * .33, -.03, 1.1), (s * .36, -.1, .86)) for s in (-1, 1)]
    with part('Jacket', 'The suit is rated for the heat of the arc. The label states how much.', (0, 0, .35), 3):
        lathe([(0, .19), (0, .205), (.25, .2), (.45, .25), (.55, .22), (.6, .1), (.58, .09), (.53, .2), (.45, .235), (.25, .185)], 'blue', (0, 0, .9), 'z', 40, ch=0, scale=(.72, 1))
        for a, b, c in arm: cyl(a, b, .075, 'blue', r2=.066, seg=22); cyl(b, c, .066, 'blue', r2=.062, seg=22); ball(b, .067, 'blue', 18); ball(a, .077, 'blue', 18)
    with part('Label', 'Must match the panel. Work with a higher rating on the panel is forbidden.', (0, -.6, .35), 1): decal((-.0, -.182, 1.3), '-y', .14, .09, 'text:ARC 40/CAL')
    with part('Zip and flap', 'Closed up to the chin.', (0, -.35, .35), 2): bx(-.018, .018, -.172, -.15, .93, 1.36, 'dark', .004)
    with part('Trousers', 'No pockets or cuffs that could catch hot metal.', (0, 0, -.1), 4): [cyl((s * .1, 0, .93), (s * .125, .0, .14), .1, 'blue', r2=.085, seg=24) for s in (-1, 1)]
    with part('Insulating gloves', 'Rubber, tested for the voltage. The user fills them with air before each use to look for holes.', order=2, inst=[(-.36, 0, 0), (.36, 0, 0)], exi=lambda i: ((-.45, -.2, -.1), (.45, -.2, -.1))[i]): cz(.7, .93, .052, 'cred', 0, -.1, r2=.07, seg=22); box((0, -.1, .66), (.05, .09, .1), 'cred', .02); cyl((0, -.14, .7), (0, -.18, .64), .014, 'cred', seg=10)
    with part('Leather gloves', 'Worn on top, to protect the rubber.', order=1, inst=[(-.36, 0, 0), (.36, 0, 0)], exi=lambda i: ((-.45, -.2, -.6), (.45, -.2, -.6))[i]): cz(.68, .83, .058, 'foam', 0, -.1, r2=.064, seg=22); box((0, -.1, .63), (.06, .105, .12), 'foam', .022); [box((0, -.135 + .024 * k, .545), (.024, .02, .08), 'foam', .008) for k in range(4)]; cyl((0, -.15, .69), (0, -.2, .61), .017, 'foam', seg=10)
    with part('Insulating boots', 'Thick rubber soles, without any metal.', order=3, inst=[(-.125, 0, 0), (.125, 0, 0)], ex=(0, -.3, -.3)): cz(.05, .3, .075, 'rubber', seg=22, r2=.085); box((0, -.07, .07), (.13, .32, .11), 'rubber', .04); bx(-.066, .066, -.235, .095, .0, .025, 'black', .006)

@model('rescue_point', 'Rescue and first-aid point', GROUP)
def rescue_point():
    with part('Legs', 'Bolted to the deck.', (0, .4, 0), 6): [bx(x - .03, x + .03, .02, .07, 0, 2.0, 'dark', .006) for x in (-.75, .75)]; [bx(x - .06, x + .06, -.18, .22, 0, .03, 'dark', .008) for x in (-.75, .75)]
    with part('Back board', 'Green means: help is here. It stands beside every high-voltage room.', (0, .2, 0), 5): bx(-.9, .9, 0, .02, .5, 2.0, 'cgreen', .006)
    with part('Rescue hook', 'Pulls a person off a live part. Never use bare hands: the helper would become the next victim.', (-.3, -.9, 0), 1): cz(.35, 1.72, .017, 'cyellow', -.72, -.07, seg=18); torus((-.72, -.07, 1.86), 'y', .13, .014, 'cyellow', 36, 10, -60, 180); [cz(z, z + .03, .03, 'rubber', -.72, -.07, seg=20) for z in (.75, .95)]
    with part('Hook brackets', 'The hook lifts off in one movement.', order=4, inst=[(-.72, 0, .62), (-.72, 0, 1.5)], ex=(-.3, -.35, 0)): bx(-.035, .035, -.095, 0, -.012, .012, 'galv', .004)
    with part('Title', 'First aid and rescue.', (0, -.4, .4), 2): sign(.1, 1.9, 1.1, .13, 'wide:RESCUE AND FIRST AID', -.012)
    with part('Steps to follow', 'Call for help, cut the power, free the person, then begin first aid.', (0, -.55, .2), 2): sign(-.33, 1.52, .42, .5, 'text:1 CALL/2 SWITCH OFF/3 FREE/4 HELP', -.012)
    with part('Defibrillator', 'Finds out by itself if the heart needs a shock, and speaks each step aloud.', (.2, -.9, .1), 1): bx(.0, .3, -.13, -.0, 1.34, 1.64, 'white', .02); sign(.15, 1.52, .2, .12, 'text:AED', -.135, frame='white'); lamp((.05, -.13, 1.39), '-y', .012, 'lens_g'); pipe([(.09, -.07, 1.64), (.09, -.07, 1.69), (.21, -.07, 1.69), (.21, -.07, 1.64)], .008, 'dark', .02, 8)
    with part('Defibrillator pads', 'Stuck to the bare chest.', (.2, -1.3, .1), 0): [box((.1 + .1 * k, -.14, 1.4), (.07, .006, .09), 'wplastic', .003) for k in (0, 1)]
    with part('First-aid box', 'Burn dressings, bandages and gloves.', (.3, -.9, .1), 1): bx(.42, .82, -.15, 0, 1.32, 1.66, 'white', .015); bx(.6, .64, -.154, -.15, 1.4, 1.58, 'cgreen', 0); bx(.53, .71, -.154, -.15, 1.47, 1.51, 'cgreen', 0)
    with part('Glove box', 'Keeps the rubber gloves dark, dry and flat.', (.2, -.8, -.1), 1): bx(.0, .42, -.13, 0, .92, 1.18, 'lgrey', .01); sign(.21, 1.06, .36, .13, 'wide:GLOVES 7.5 kV', -.135, frame='lgrey')
    with part('Insulated cutters', 'For a last resort: cutting a small cable.', (.4, -.9, 0), 1): [cyl((.62 + s * .07, -.03, .72), (.66 - s * .01, -.03, 1.0), .014, 'cred', seg=12) for s in (-1, 1)]; [prism([(.64, 1.0), (.68, 1.0), (.66 + s * .03, 1.12)], -.04, -.02, 'steel', 'y', ch=0) for s in (-1, 1)]
    with part('Insulating mat', 'The helper stands on it.', (0, -.9, -.2), 2): bx(-.8, .8, -.75, -.15, 0, .012, 'rubber', .004); [bx(-.79, .79, -.74 + .1 * k, -.73 + .1 * k, .012, .015, 'rubber', 0) for k in range(6)]
    with part('Fire blanket', 'Smothers burning clothes.', (-.2, -.8, 0), 1): bx(-.52, -.14, -.07, 0, .78, 1.16, 'red', .012); [bx(x - .02, x + .02, -.075, -.07, .74, .84, 'black', 0) for x in (-.42, -.24)]
    with part('Emergency telephone', 'Goes straight to the bridge.', (.4, -.8, -.2), 1): bx(.6, .82, -.09, 0, .58, .68, 'red', .012); [cyl((.63, -.11, .63), (.79, -.11, .63), .018, 'red', seg=16)]; [ball((x, -.11, .63), .028, 'red', 14) for x in (.63, .79)]

@model('key_safe', 'Key safe, padlocks and tags', GROUP)
def key_safe():
    with part('Stand', 'Fixed to the deck beside the switchboard.', (0, .4, 0), 6): [bx(x - .02, x + .02, .0, .04, 0, 1.75, 'dark', .005) for x in (-.5, .5)]; [bx(x - .04, x + .04, -.16, .2, 0, .025, 'dark', .006) for x in (-.5, .5)]
    with part('Back plate', 'Holds the safe and the lock station.', (0, .2, 0), 5): bx(-.65, .65, -.02, 0, .72, 1.75, 'white', .005)
    with part('Key safe', 'The key of the isolated panel stays inside until the work is done.', (-.3, -.3, 0), 4): bx(-.55, -.05, -.04, -.02, 1.02, 1.62, 'red', .004); [bx(x - .01, x + .01, -.16, -.02, 1.02, 1.62, 'red', .003) for x in (-.55, -.05)]; [bx(-.55, -.05, -.16, -.02, z - .01, z + .01, 'red', .003) for z in (1.02, 1.62)]
    with part('Safe door', 'Glass, so everybody can see whether the key is there.', (-.3, -1.0, 0), 0): bx(-.54, -.06, -.166, -.162, 1.03, 1.61, 'glass', 0); [bx(x - .018, x + .018, -.175, -.16, 1.02, 1.62, 'red', .003) for x in (-.542, -.058)]; [bx(-.55, -.05, -.175, -.16, z - .018, z + .018, 'red', .003) for z in (1.03, 1.61)]
    with part('Keys', 'One key for each isolated panel. Only this key opens its lock.', order=2, inst=[(-.44 + .14 * k, 0, z) for z in (1.42, 1.2) for k in range(3)], ex=(-.3, -.65, 0)): torus((0, -.06, .03), 'y', .017, .004, 'brass', 18, 6); bx(-.004, .004, -.063, -.057, -.05, .013, 'brass', 0); bx(0, .014, -.063, -.057, -.05, -.035, 'brass', 0); bx(-.022, .022, -.05, -.047, -.1, -.06, 'cyellow', 0)
    with part('Key hooks', 'Numbered like the panels.', order=3, inst=[(-.44 + .14 * k, 0, z) for z in (1.42, 1.2) for k in range(3)], ex=(-.3, -.45, 0)): cy(-.07, -.04, .005, 'steel', 0, .055, seg=10)
    with part('Hasp', 'Each worker adds a lock of their own. The safe opens only when the last one has gone.', (-.3, -1.35, 0), 0): prism(rrect(.05, .16, .02, -.03, 1.3), -.2, -.194, 'red', 'y', [circ(.007, 12, -.03 + s * .012, 1.25 + .035 * k) for s in (-1, 1) for k in range(3)], ch=0); torus((-.03, -.197, 1.39), 'y', .022, .006, 'steel', 24, 8)
    with part('Personal padlocks', 'One worker, one lock, one key. Nobody removes the lock of someone else.', order=0, inst=[(0, 0, 0), (0, 0, -.045), (0, 0, -.09)], ex=(-.3, -1.8, -.1)): padlock(-.018, -.21, 1.315, 'red', .9)
    with part('Spare padlocks', 'Ready for the next job.', order=1, inst=[(.12 + .12 * k, 0, 0) for k in range(4)], ex=(.3, -.7, 0)): padlock(0, -.045, 1.5, 'blue', 1.5); cy(-.06, -.02, .005, 'steel', 0, 1.515, seg=10)
    with part('Tags', 'Say who locked the breaker, when, and why.', order=1, inst=[(.15 + .17 * k, 0, 0) for k in range(3)], ex=(.3, -.8, 0)): prism(rrect(.12, .2, .015, 0, 1.2), -.04, -.036, 'cyellow', 'y', [circ(.007, 12, 0, 1.28)], ch=0); decal((0, -.04, 1.19), '-y', .1, .13, 'text:DO NOT/SWITCH ON')
    with part('Tag strings', 'Fix the tag to the handle.', order=2, inst=[(.15 + .17 * k, 0, 0) for k in range(3)], ex=(.3, -.5, .2)): torus((0, -.038, 1.31), 'y', .03, .003, 'white', 20, 6)
    with part('Breaker locks', 'Clamp over the handle of a breaker, so that it cannot be closed.', order=1, inst=[(.14, 0, 0), (.32, 0, 0), (.5, 0, 0)], ex=(.3, -.7, -.2)): bx(-.05, .05, -.07, -.02, .86, .94, 'red', .008); cy(-.085, -.07, .012, 'steel', .025, .9, seg=12); bx(-.05, .0, -.075, -.07, .87, .93, 'yellow', 0)
    with part('Title', 'Lock out, tag out: lock the switch, and say why.', (0, -.4, .3), 1): sign(.31, 1.68, .56, .1, 'wide:LOCK AND TAG', -.034)
    with part('Voltage detector', 'Proves that a part is dead. It is tried on a live part before and after.', (-.3, -.7, -.2), 1): cyl((-.55, -.05, .8), (-.2, -.05, .8), .014, 'cyellow', seg=16); cyl((-.2, -.05, .8), (-.1, -.05, .8), .022, 'red', seg=16); cyl((-.1, -.05, .8), (-.05, -.05, .8), .006, 'steel', seg=10); torus((-.42, -.05, .8), 'x', .016, .006, 'rubber', 20, 8)

def pole_frame(name, gas):
    """What the two cutaway poles share: base, mechanism, push rod and terminals."""
    with part('Base frame', 'Stands on wheels, so the breaker can be rolled out of its panel.', (0, 0, -.6), 6): bx(-.34, .34, -.32, .32, .1, .16, 'galv', .006); [cy(y - .02, y + .02, .06, 'dsteel', x, .06, seg=24) for x in (-.26, .26) for y in (-.27, .27)]
    with part('Drive housing', 'Holds the springs that move the contacts.', (0, -.8, -.25), 3): bx(-.3, .3, -.28, .24, .16, .5, 'lgrey', .012); decal((.12, -.282, .4), '-y', .2, .11, 'text:' + name)
    with part('Buttons', 'Close and open by hand.', (0, -1.2, -.25), 1): button((-.2, -.28, .4), '-y', .025, 'green'); button((-.1, -.28, .4), '-y', .025, 'red'); bx(-.22, -.08, -.286, -.28, .24, .3, 'yellow', .003)
    with part('Closing springs', 'Wound up by a small motor, so the breaker can open even when the power is gone.', order=4, inst=[(-.16, 0, 0), (.16, 0, 0)], ex=(0, .8, -.25)): pipe(helix((0, .29, .2), 'z', .045, .026, 10, 14), .008, 'steel', 0, 6)
    with part('Push rod', 'Insulating rod between the drive and the moving contact.', (0, -.35, -.12), 4): lathe([(0, 0), (0, .03), (.03, .03), (.05, .045), (.07, .03), (.09, .045), (.11, .03), (.13, .03), (.13, 0)], 'epoxy', (0, 0, .52), 'z', 28, ch=0)
    with part('Upper terminal', 'Joins the busbar.', (0, .7, .45), 3): bx(-.05, .05, .06, .42, 1.42, 1.455, 'copper', .004); cy(.42, .5, .04, 'silver', 0, 1.437, ri=.024, seg=24)
    with part('Lower terminal', 'Joins the outgoing cable.', (0, .7, 0), 3): bx(-.05, .05, .06, .42, .72, .755, 'copper', .004); cy(.42, .5, .04, 'silver', 0, .737, ri=.024, seg=24)

@model('vacuum_breaker', 'Vacuum breaker, cut open', GROUP)
def vacuum_breaker():
    pole_frame('VACUUM', False)
    with part('Epoxy pole', 'Insulates the bottle and holds it in line.', (0, .8, .2), 4): lathe([(0, .15), (0, .18), (.86, .18), (.86, .15)], 'primer', (0, 0, .62), 'z', 44, 0, 180, ch=.004)
    with part('Ceramic bottle', 'Sealed for life. Inside is almost nothing: a millionth of normal air pressure or less.', order=3, inst=[(0, 0, .82), (0, 0, 1.12)], ex=(0, .42, .1)): lathe([(0, .105), (0, .125), (.23, .125), (.23, .105)], 'ceramic', (0, 0, 0), 'z', 44, -45, 190, ch=.003)
    with part('Metal shield', 'Catches the metal vapour, so that it does not coat the ceramic.', (0, .25, .1), 2): lathe([(0, .075), (0, .082), (.22, .082), (.22, .075)], 'stainless', (0, 0, .975), 'z', 40, -45, 190, ch=0); lathe([(.09, .082), (.09, .125), (.13, .125), (.13, .082)], 'stainless', (0, 0, .975), 'z', 40, -45, 190, ch=0)
    with part('End plates', 'Welded to the ceramic, so that no air can enter.', order=4, inst=[(0, 0, .8), (0, 0, 1.35)], exi=lambda i: ((0, 0, -.12), (0, 0, .35))[i]): lathe([(0, .03), (0, .125), (.02, .125), (.02, .03)], 'stainless', (0, 0, 0), 'z', 40, -45, 190, ch=0)
    with part('Fixed contact', 'Copper with chromium. Its slots make the arc run round, so that no spot melts.', (0, -.5, .35), 1): cz(1.11, 1.44, .028, 'copper', seg=28); cz(1.09, 1.115, .062, 'copper', seg=40); [bx(.02, .062, -.004, .004, 1.088, 1.092, 'black', 0)]
    with part('Moving contact', 'Moves only about a centimetre. In a vacuum, that is enough for 6.6 kV.', (0, -.5, 0), 1): cz(.65, 1.03, .026, 'copper', seg=28); cz(1.03, 1.055, .062, 'copper', seg=40)
    with part('Arc', 'A thin cloud of metal vapour. Without gas to feed it, it goes out when the current next passes zero.', (0, -.9, .17), 0): cz(1.056, 1.089, .045, 'lens_b', seg=28, ch=0)
    with part('Bellows', 'Thin folded steel. It lets the contact move, and stays airtight.', (0, -.2, -.1), 2): lathe([(0, .03)] + [(.008 + .012 * k, .055 if k % 2 else .036) for k in range(12)] + [(.15, .03)], 'steel', (0, 0, .83), 'z', 32, ch=0)

@model('sf6_breaker', 'SF6 gas breaker, cut open', GROUP)
def sf6_breaker():
    pole_frame('SF6 GAS', True)
    with part('Gas housing', 'Filled with sulphur hexafluoride, a gas that insulates about two and a half times better than air.', (0, .8, .2), 4): lathe([(0, .13), (0, .175), (.86, .175), (.86, .13)], 'epoxy', (0, 0, .62), 'z', 44, -45, 190, ch=.006); [lathe([(z, .175), (z, .195), (z + .03, .195), (z + .03, .175)], 'epoxy', (0, 0, .62), 'z', 44, -45, 190, ch=0) for z in (.05, .28, .55, .8)]
    with part('End caps', 'Seal the gas in.', order=4, inst=[(0, 0, .6), (0, 0, 1.47)], exi=lambda i: ((0, 0, -.12), (0, 0, .4))[i]): cz(0, .035, .175, 'alu', seg=44)
    with part('Fixed contact fingers', 'Carry the normal current.', (0, -.3, .4), 2): [cyl((.05 * math.cos(a), .05 * math.sin(a), 1.12), (.05 * math.cos(a), .05 * math.sin(a), 1.4), .011, 'copper', seg=10) for a in [PI * k / 5 for k in range(10)]]; cz(1.38, 1.44, .065, 'copper', seg=32)
    with part('Fixed arcing contact', 'Takes the arc, so that the main contacts stay clean.', (0, -.65, .4), 1): cz(1.1, 1.4, .014, 'dsteel', seg=20)
    with part('Moving contact', 'Slides down out of the fingers.', (0, -.4, 0), 2): cz(.66, 1.0, .03, 'copper', seg=28, ri=.017); cz(.99, 1.03, .042, 'copper', seg=28, ri=.017)
    with part('Nozzle', 'Guides the gas straight at the arc.', (0, -.7, .12), 1): lathe([(0, .044), (0, .062), (.1, .058), (.12, .03), (.1, .022), (.05, .03)], 'white', (0, 0, 1.0), 'z', 32, -45, 190, ch=0)
    with part('Gas cylinder', 'Moves with the contact and squeezes the gas, like a bicycle pump.', (0, -.2, -.05), 3): lathe([(0, .095), (0, .105), (.17, .105), (.17, .045), (.16, .045), (.16, .095)], 'alu', (0, 0, .83), 'z', 40, -45, 190, ch=0)
    with part('Piston', 'Stands still while the cylinder moves over it.', (0, -.2, -.25), 3): cz(.84, .86, .093, 'dsteel', seg=40, ri=.034); cz(.68, .84, .042, 'dsteel', seg=28, ri=.034)
    with part('Arc', 'The gas blows it out like a candle.', (0, -1.0, .2), 0): cz(1.03, 1.1, .02, 'lens_b', seg=20, ch=0)
    with part('Gas pressure gauge', 'A breaker that has lost its gas must not open. The gauge warns in time.', (.4, -.5, .3), 1): cyl((.12, -.12, 1.32), (.19, -.19, 1.32), .012, 'brass', seg=12); gauge((.19, -.19, 1.32), (1, -1, 0), .05)
    with part('Moisture filter', 'Absorbs water and the harmful remains of the arc.', (0, -.5, .8), 2): cz(1.45, 1.47, .1, 'white', seg=32)

@model('open_panel', 'High-voltage panel, opened', GROUP)
def open_panel():
    P3 = (-.24, 0, .24); w, h, y0, y1 = 1.0, 2.35, -.85, .85
    with part('Frame', 'Earthed steel. It parts the panel into closed rooms.', (0, 0, 0), 9): cabinet_frame(-w / 2, w / 2, y0, y1, 0, h, (-w / 2, w / 2)); bx(-.48, .48, y0, y1, 1.62, 1.635, 'galv', .002); bx(-.48, .48, -.02, 0, .8, 1.62, 'galv', .002); bx(-.48, .48, y0, -.02, .79, .805, 'galv', .002)
    with part('Right side panel', 'The left one is taken off, so you can see through.', (.9, 0, 0), 3): bx(.5, .52, y0, y1, .1, h, 'lgrey', .004)
    with part('Back cover', 'Opened only when the cables are earthed.', (0, .9, 0), 3): bx(-.48, .48, y1, y1 + .018, .12, 1.6, 'lgrey', .004)
    with at(x=.5, y=y0, rz=100), at(x=-w):
        with part('Breaker door', 'Built to hold back an arc. Shown open here.', (0, -.9, 0), 1): bx(0, w, -.025, 0, .81, 1.6, 'lgrey', .006); decal((w / 2, -.025, 1.4), '-y', .16, .16, 'hv'); bx(.25, .75, -.032, -.025, 1.0, 1.25, 'glass', 0); [pipe([(.08, -.025, 1.1), (.08, -.07, 1.1), (.08, -.07, 1.3), (.08, -.025, 1.3)], .01, 'steel', .02, 8)]
    with part('Relay door', 'Protection relay, meters and lamps.', (0, -.8, .25), 1): door(-.5, .5, 1.64, h - .02, y0); bx(-.13, .13, y0 - .045, y0 - .022, 1.88, 2.16, 'plastic', .005); decal((0, y0 - .045, 2.06), '-y', .22, .12, 'mimic'); [lamp((-.36 + .08 * k, y0 - .022, 1.76), '-y', .013, c) for k, c in enumerate(('lens_g', 'lens_r', 'lens_a'))]; decal((.32, y0 - .024, 2.05), '-y', .15, .15, 'meter')
    with part('Cable door', 'Will not open until the earth switch is closed.', (0, -.8, -.25), 1): door(-.5, .5, .12, .78, y0, vent=(.12, .36)); decal((0, y0 - .023, .62), '-y', .3, .1, 'wide:SPARE FEEDER')
    with part('Main busbars', 'Always live while the ship has power, also when this breaker is out.', (0, .5, 1.1), 6): [bx(-.62, .62, .2 + .16 * k, .212 + .16 * k, 1.95, 2.07, 'copper', .003) for k in range(3)]
    with part('Busbar sleeves', 'Red, yellow and blue mark the three phases.', (0, .5, 1.45), 5): [bx(-.36, -.22, .19 + .16 * k, .222 + .16 * k, 1.94, 2.08, c, .004) for k, c in enumerate(('cred', 'cyellow', 'cblue'))]
    with part('Busbar supports', 'Hold the bars against the huge forces of a short circuit.', order=7, inst=[(x, .206 + .16 * k, 0) for x in (.38, -.44) for k in range(3)], ex=(0, .5, .75)): insulator((0, 0, 1.64), 'z', .045, .31)
    with part('Droppers', 'Lead from the bars to the breaker.', (0, .5, .4), 5): [bx(p - .03, p + .03, .2 + .16 * k, .212 + .16 * k, 1.5, 1.96, 'copper', .003) or bx(p - .03, p + .03, .06, .212 + .16 * k, 1.488, 1.5, 'copper', .003) for k, p in enumerate(P3)]
    with part('Fixed contacts', 'The breaker plugs into these. Shutters close in front of them when it leaves.', order=5, inst=[(p, 0, z) for p in P3 for z in (1.0, 1.44)], ex=(0, .5, 0)): cy(-.02, .1, .06, 'epoxy', 0, .05, ri=.042, seg=28); cy(.0, .2, .022, 'copper', 0, .05, seg=18)
    with part('Hot joint', 'A loose bolt. The current heats it, and only a thermal camera shows it in time.', (0, 1.0, -.1), 4): bolt((.24, .3, 1.05), 'y', .02, 'brass'); cy(.22, .3, .035, 'hot', .24, 1.05, seg=20)
    f = -.5
    with part('Breaker body', 'Rolls out on wheels. Rolled out means visibly isolated.', (0, -1.0, 0), 3): bx(-.34, .34, f - .1, f + .1, .86, 1.55, 'lgrey', .01); bx(-.36, .36, f - .1, -.12, .815, .85, 'galv', .004); [cx(s * .34 - .015, s * .34 + .015, .03, 'steel', y=y, z=.835, seg=16) for s in (-1, 1) for y in (f - .04, -.2)]; bx(-.22, .22, f - .108, f - .1, 1.15, 1.48, 'dark', .004); button((-.12, f - .108, 1.38), '-y', .022, 'green'); button((.0, f - .108, 1.38), '-y', .022, 'red'); [pipe([(s * .29, f - .1, .98), (s * .29, f - .16, .98), (s * .29, f - .16, 1.18), (s * .29, f - .1, 1.18)], .01, 'steel', .02, 8) for s in (-1, 1)]
    with part('Breaker poles', 'One vacuum bottle for each phase.', order=4, inst=[(p, 0, 0) for p in P3], ex=(0, -.6, 0)): cz(1.0, 1.5, .075, 'primer', 0, -.26, seg=30); [cy(-.26, -.06, .02, 'copper', 0, z, seg=16) or cy(-.09, -.03, .034, 'silver', 0, z, seg=20, ri=.02) for z in (1.05, 1.45)]
    with part('Padlock and tag', 'Keeps the shutters closed while people work.', (0, -1.6, -.1), 0): padlock(.34, f - .13, .93, 'red', 2.2); prism(rrect(.13, .2, .01, .2, .86), f - .135, f - .131, 'cyellow', 'y', ch=0); decal((.2, f - .135, .86), '-y', .11, .14, 'text:DO NOT/SWITCH ON')
    with part('Current transformers', 'Tell the relay how much current flows.', order=5, inst=[(p, 0, 0) for p in P3], ex=(0, 1.1, 0)): bx(-.07, .07, .24, .46, .84, 1.12, 'epoxy', .014); bx(-.025, .025, .18, .24, 1.03, 1.05, 'copper', .002)
    with part('Cables', 'Go to the machine.', order=6, inst=[(p, 0, 0) for p in P3], ex=(0, 1.1, -.5)): cz(-.0, .62, .026, 'cred', 0, .55, seg=20); lathe([(.58, 0), (.58, .038), (.72, .032), (.72, 0)], 'rubber', (0, .55, 0), 'z', 20); bx(-.02, .02, .46, .57, .84, .85, 'copper', .002); cz(.72, .85, .012, 'copper', 0, .55, seg=12)
    with part('Earth blades', 'Join all three phases to the hull, so the cable cannot become live.', (0, .45, -.6), 5): cx(-.42, .42, .018, 'steel', y=.3, z=.42); [bx(p - .02, p + .02, .29, .31, .42, .72, 'copper', .003) for p in P3]
    with part('Earth bar', 'Bolted to the hull.', (0, .45, -.9), 7): bx(-.48, .48, .28, .3, .16, .21, 'copper', .003); [bolt((-.4 + .2 * k, .28, .185), '-y', .01) for k in range(5)]; cable([(.42, .3, .42), (.45, .33, .32), (.42, .29, .2)], .012, 'copper')

@model('earth_switch', 'Earth switch', GROUP)
def earth_switch():
    P3 = (-.3, 0, .3)
    with part('Frame', 'Joined to the hull.', (0, 0, -.35), 7): bx(-.55, .55, -.25, .3, .0, .05, 'galv', .006); [bx(s * .52 - .012, s * .52 + .012, -.2, .25, .05, .62, 'galv', .005) for s in (-1, 1)]
    with part('Stand', 'Raises the switch to eye level here.', (0, 0, -.7), 8): [bx(x - .025, x + .025, y - .025, y + .025, -.7, 0, 'dark', .005) for x in (-.48, .48) for y in (-.2, .24)]; bx(-.5, .5, -.22, .26, -.55, -.53, 'dark', .004)
    with part('Insulators', 'Keep the cable contacts away from the frame.', order=6, inst=[(p, .12, .05) for p in P3], ex=(0, .5, 0)): insulator((0, 0, 0), 'z', .06, .55, ribs=6)
    with part('Cable contacts', 'Each one is joined to a phase of the cable.', order=4, inst=[(p, 0, 0) for p in P3], ex=(0, .2, .5)): bx(-.04, .04, .06, .2, .6, .63, 'copper', .004); [bx(s * .022 - .005, s * .022 + .005, .05, .12, .63, .76, 'silver', .002) for s in (-1, 1)]; bx(-.03, .03, .2, .4, .61, .625, 'copper', .003)
    with part('Contact springs', 'Press the contacts onto the blade.', order=3, inst=[(p + s * .034, .085, .71) for p in P3 for s in (-1, 1)], ex=(0, -.1, .75)): cx(-.008, .008, .014, 'steel', seg=16)
    with part('Blades', 'All three close together, fast enough to survive a mistake.', (0, -.65, .25), 2): [bx(p - .014, p + .014, .065, .105, .2, .74, 'copper', .004) for p in P3]
    with part('Shaft', 'Turns the three blades.', (0, -.65, -.05), 3): cx(-.62, .62, .022, 'steel', y=.085, z=.2); [cx(p - .035, p + .035, .042, 'dsteel', y=.085, z=.2, seg=24) for p in P3]
    with part('Closing spring', 'Snaps the blades in. The speed does not depend on the person.', (.7, 0, 0), 3): pipe(helix((.6, .2, .1), 'z', .04, .022, 14, 14), .007, 'steel', 0, 6); cz(.06, .44, .008, 'steel', .6, .2, seg=10)
    with part('Lever arm', 'Joins the spring to the shaft.', (.7, -.4, 0), 2): prism([(.02, .17), (.15, .4), (.22, .42), (.12, .17)], .56, .575, 'steel', 'x', ch=.003)
    with part('Hand lever', 'Can be put in only when the breaker is out.', (-.6, -.5, 0), 1): cx(-.72, -.62, .03, 'dsteel', y=.085, z=.2, seg=6); cyl((-.7, .085, .2), (-.7, -.4, .42), .014, 'red', seg=14); cyl((-.7, -.3, .375), (-.7, -.45, .443), .022, 'rubber', seg=16)
    with part('Interlock bolt', 'Blocks the lever while the breaker is in.', (-.6, .4, 0), 2): cx(-.6, -.5, .014, 'brass', y=-.05, z=.3, seg=14); bx(-.6, -.57, -.09, -.01, .24, .36, 'yellow', .004)
    with part('Position sign', 'Shows the true position of the blades, not that of the lever.', (0, -.9, -.1), 1): bx(-.16, .16, -.25, -.235, .06, .2, 'dark', .004); decal((0, -.25, .13), '-y', .28, .11, 'wide:EARTHED')
    with part('Earth strap', 'Thick copper to the hull. It must carry the full fault current.', (0, -.5, -.5), 5): [cable([(p, .085, .17), (p, -.0, .1), (p, -.1, .07)], .014, 'copper') for p in P3]; bx(-.5, .5, -.16, -.09, .052, .066, 'copper', .003)

@model('portable_earths', 'Portable earths', GROUP)
def portable_earths():
    P3 = (-.35, 0, .35); C = [(p, 0, 0) for p in P3]
    with part('Stand', 'Stands in for the busbar room of a panel.', (0, .5, 0), 7): [bx(x - .025, x + .025, .1, .15, 0, 1.5, 'dark', .005) for x in (-.6, .6)]; bx(-.62, .62, .1, .15, 1.45, 1.5, 'dark', .005); [bx(x - .04, x + .04, -.25, .35, 0, .03, 'dark', .006) for x in (-.6, .6)]; bx(-.62, .62, .1, .13, .9, .95, 'dark', .005)
    with part('Insulators', 'Carry the bars.', order=6, inst=[(p, .1, 1.28) for p in P3], ex=(0, .25, 0)): insulator((0, 0, 0), '-y', .05, .16)
    with part('Busbars', 'Switched off, locked and proved dead before anyone comes near.', order=5, inst=C, ex=(0, 0, .35)): bx(-.035, .035, -.075, -.063, .98, 1.7, 'copper', .003)
    with part('Clamps', 'Screwed on tight. A loose clamp would fly off in a short circuit.', order=2, inst=C, ex=(0, -.55, .15)): prism([(-.045, 1.17), (.045, 1.17), (.045, 1.27), (-.045, 1.27)], -.12, -.08, 'alu', 'y', ch=.004); bx(-.045, .045, -.08, -.04, 1.255, 1.275, 'alu', .003); bx(-.045, .045, -.055, -.04, 1.18, 1.27, 'alu', .003)
    with part('Clamp screws', 'Turned with the insulating pole.', order=1, inst=C, ex=(0, -.85, .15)): cy(-.2, -.12, .01, 'steel', 0, 1.22, seg=14); torus((0, -.215, 1.22), 'x', .018, .005, 'steel', 18, 6)
    with part('Earth cables', 'Flexible copper in clear plastic, so that a broken strand can be seen.', order=3, inst=[(0, 0, 0)], ex=(0, -.35, -.25)): [cable([(p, -.1, 1.17), (p, -.13, .95), (p * .5, -.2, .62), (p * .12, -.18, .42)], .016, 'corange') for p in P3]
    with part('Joining piece', 'Brings the three cables together.', (0, -.6, -.35), 3): cy(-.21, -.15, .06, 'alu', 0, .4, seg=32); bolts((0, -.21, .4), '-y', .04, 3, .008)
    with part('Cable to the hull', 'Fitted first and taken off last.', (.3, -.35, -.35), 3): cable([(0, -.18, .35), (.05, -.2, .2), (.25, -.2, .1), (.42, -.1, .09)], .018, 'cgreen')
    with part('Earth clamp', 'On bare steel, never on paint.', (.5, -.3, -.3), 2): bx(.39, .47, -.14, -.06, .05, .13, 'alu', .006); cz(.13, .2, .01, 'steel', .43, -.1, seg=12); cx(.38, .48, .008, 'steel', y=-.1, z=.2, seg=10)
    with part('Hull', 'Bare steel plate.', (.3, 0, -.6), 6): bx(.2, .62, -.3, .06, .03, .05, 'steel', .003)
    with part('Insulating pole', 'Keeps the hands at a distance while the clamps go on.', (-.4, -1.1, 0), 0): cyl((-.35, -.24, 1.22), (-.35, -.95, .75), .015, 'cyellow', seg=16); cyl((-.35, -.7, .915), (-.35, -.95, .75), .022, 'cred', seg=18)
    with part('Hand guard', 'Hands stay behind this ring.', (-.4, -1.3, .1), 1): lathe([(0, .015), (0, .05), (.012, .05), (.012, .015)], 'black', (-.35, -.69, .92), (0, -.71, -.47), 28, ch=0)
    with part('Sign', 'Tells everyone that earths are in place.', (0, -.5, .5), 1): sign(0, 1.62, .5, .13, 'wide:EARTHS FITTED', -.1)

@model('insulation_tester', 'Insulation tester on a generator', GROUP)
def insulation_tester():
    with part('Trolley', 'Brings the tester to the machine.', (-.3, 0, -.4), 6): [cz(.08, .8, .014, 'steel', x, y, seg=12) for x in (-.8, -.25) for y in (-.2, .2)]; bx(-.83, -.22, -.23, .23, .8, .825, 'lgrey', .006); bx(-.82, -.23, -.22, .22, .3, .32, 'lgrey', .006)
    with part('Wheels', 'With brakes, because the ship moves.', order=7, inst=[(x, y, 0) for x in (-.8, -.25) for y in (-.2, .2)], ex=(-.3, 0, -.65)): cy(-.014, .014, .04, 'rubber', 0, .04, seg=20)
    with part('Tester case', 'Makes 5000 volts, but with almost no current behind it.', (-.35, 0, .0), 4): bx(-.75, -.3, -.17, .17, .826, .98, 'yellow', .02)
    with part('Lid', 'Protects the screen on the way.', (-.35, .5, .3), 2): bx(-.75, -.3, .17, .2, .97, 1.26, 'yellow', .015)
    with part('Front plate', 'Holds the screen and the buttons.', (-.35, -.1, .35), 3): bx(-.73, -.32, -.155, .155, .98, .988, 'dark', .003)
    with part('Screen', 'Shows the resistance of the insulation. A healthy generator has many millions of ohms.', (-.35, -.1, .7), 1): decal((-.58, .04, .99), 'z', .24, .15, 'reading:850/megaohm', 'y')
    with part('Voltage knob', 'Set to suit the machine.', (-.35, -.1, .6), 1): cz(.988, 1.01, .032, 'plastic', -.39, .06, seg=28); bx(-.393, -.387, .06, .09, 1.01, 1.013, 'white', 0)
    with part('Test button', 'Held down for a whole minute, or ten for a second check.', (-.35, -.4, .5), 1): button((-.39, -.07, .988), 'z', .02, 'red')
    with part('Sockets', 'Red for the winding, black for the frame, green for the guard.', order=2, inst=[(-.68, -.1, 0), (-.6, -.1, 0), (-.52, -.1, 0)], ex=(-.35, -.35, .35)): cz(.988, 1.005, .014, 'black', seg=16)
    with part('Test lead, winding', 'Goes to one phase of the generator.', (0, -.6, .3), 2): cable([(-.68, -.1, 1.0), (-.68, -.12, 1.08), (-.3, -.32, 1.0), (.1, -.36, .85), (.42, -.3, 1.12)], .008, 'cred')
    with part('Test lead, frame', 'Goes to bare metal of the frame.', (0, -.75, .0), 2): cable([(-.6, -.1, 1.0), (-.6, -.14, 1.06), (-.25, -.36, .9), (.1, -.38, .6), (.3, -.3, .62)], .008, 'cblack')
    with part('Clips', 'Insulated crocodile clips.', order=1, inst=[(.42, -.27, 1.13), (.3, -.27, .62)], ex=(0, -.75, .2)): cyl((0, -.04, 0), (0, .02, 0), .015, 'plastic', r2=.01, seg=14); bx(-.008, .008, .015, .06, -.008, .008, 'steel', .002)
    with part('Generator frame', 'Only a part of it is drawn here.', (.5, .3, 0), 6): bx(.25, 1.05, -.22, .3, .1, 1.4, 'green', .02); [bx(x, x + .02, -.235, -.22, .15, .7, 'green', .003) for x in [.32 + .1 * k for k in range(7)]]
    with part('Terminal box', 'Opened, after the generator has been stopped, isolated and earthed.', (.5, -.15, .15), 4): [bx(a, b, -.32, -.22, c, d, 'green', .005) for a, b, c, d in ((.32, .34, .85, 1.32), (.96, .98, .85, 1.32), (.32, .98, .85, .87), (.32, .98, 1.3, 1.32))]
    with part('Terminals', 'The ends of the three windings.', order=3, inst=[(.42 + .22 * k, 0, 0) for k in range(3)], ex=(.5, -.45, .2)): insulator((0, -.22, 1.08), '-y', .04, .07, ribs=2); cy(-.31, -.22, .012, 'brass', 0, 1.08, seg=14)
    with part('Box cover', 'Put aside, with its bolts.', (.5, -.6, -.2), 1): bx(.36, .96, -.32, -.305, .12, .56, 'green', .006); [bolt((x, -.32, z), '-y', .01) for x in (.4, .92) for z in (.16, .52)]

@model('thermal_camera', 'Thermal camera', GROUP)
def thermal_camera():
    H = 1.32
    with part('Tripod legs', 'Keep the picture steady.', order=6, inst=[(0, 0, 0)], ex=(0, 0, -.35)): [cyl((.05 * math.cos(a), .05 * math.sin(a), .95), (.42 * math.cos(a), .42 * math.sin(a), .02), .016, 'dark', r2=.011, seg=12) for a in (PI / 2, PI / 2 + 2.094, PI / 2 + 4.189)]
    with part('Leg feet', 'Rubber, so that they do not slip.', order=7, inst=[(.42 * math.cos(a), .42 * math.sin(a), 0) for a in (PI / 2, PI / 2 + 2.094, PI / 2 + 4.189)], ex=(0, 0, -.6)): cz(0, .035, .02, 'rubber', seg=16)
    with part('Column', 'Sets the height.', (0, 0, -.18), 5): cz(.8, 1.16, .016, 'alu', seg=16); cz(.93, .99, .055, 'dark', seg=24)
    with part('Tilting head', 'Turns the camera to the panel.', (0, 0, -.08), 4): cz(1.16, 1.2, .04, 'dark', seg=24); cx(-.05, .05, .025, 'dark', z=1.22, seg=20); cyl((.0, .03, 1.2), (.0, .28, 1.12), .008, 'dark', seg=12); bx(-.05, .05, -.05, .05, 1.245, 1.258, 'dark', .003)
    with part('Housing', 'Takes rough handling.', (0, 0, 0), 3): bx(-.075, .075, -.16, .1, H - .06, H + .075, 'yellow', .025); bx(-.06, .06, -.06, .06, H + .075, H + .09, 'dark', .006)
    with part('Lens ring', 'Focus by hand.', (0, -.35, 0), 2): cy(-.225, -.16, .058, 'dark', 0, H, ri=.042, seg=36); [cy(-.215, -.17, .0035, 'black', .058 * math.cos(a), H + .058 * math.sin(a), seg=6) for a in [2 * PI * k / 24 for k in range(24)]]
    with part('Lens', 'Made of germanium. Glass would block the heat rays.', (0, -.65, 0), 1): lathe([(0, 0), (.006, .024), (.018, .04), (.03, .04), (.03, 0)], 'castdark', (0, -.22, H), 'y', 36, ch=0)
    with part('Lens cap', 'Protects the soft lens.', (.0, -.95, -.05), 0): cyl((.075, -.2, H - .13), (.075, -.21, H - .13), .055, 'plastic', seg=32); cable([(.075, -.2, H - .08), (.07, -.19, H - .05), (.05, -.18, H - .045)], .003, 'black')
    with part('Normal camera', 'Takes an ordinary picture as well, to find the spot again.', (-.2, -.45, .2), 1): cy(-.168, -.155, .012, 'black', -.05, H + .05, seg=18)
    with part('Heat sensor', 'Thousands of tiny resistors, each one warmed by its own point of the picture.', (0, .0, .45), 2): bx(-.03, .03, -.13, -.12, H - .025, H + .025, 'dark', .002); bx(-.045, .045, -.12, -.114, H - .04, H + .04, 'pcb', 0)
    with part('Electronics', 'Turn each temperature into a colour.', (0, .2, .45), 2): bx(-.055, .055, -.06, -.054, H - .045, H + .055, 'pcb', 0); [bx(x - .012, x + .012, -.066, -.06, z - .012, z + .012, 'black', 0) for x, z in ((-.03, H), (.02, H + .02), (.02, H - .025))]
    with part('Screen frame', 'Folds out.', (0, .4, 0), 2): bx(-.1, .1, .115, .135, H - .075, H + .085, 'dark', .008)
    with part('Screen', 'White and yellow are hot, blue is cold. One joint glows: its bolt is loose.', (0, .7, 0), 1): decal((0, .136, H + .005), 'y', .185, .14, 'thermal')
    with part('Handle', 'For use without the tripod.', (.35, 0, -.05), 2): bx(.085, .12, -.05, .06, H - .15, H + .04, 'dark', .014); bx(.07, .1, -.04, .04, H - .02, H + .02, 'dark', .008)
    with part('Trigger', 'Saves the picture for the report.', (.5, -.2, -.05), 1): bx(.09, .115, -.066, -.05, H - .03, H + .005, 'red', .005)
    with part('Battery', 'Lasts about four hours.', (.35, 0, -.35), 1): bx(.083, .122, -.045, .055, H - .2, H - .152, 'castgrey', .006)

@model('stator_cutaway', 'Generator with an earth fault', GROUP)
def stator_cutaway():
    x0, x1, z = -.55, .55, 1.02
    core, wind = stator(x0, x1, .72, .46, 42, head=.2)
    with at(z=z):
        with part('Frame', 'Joined to the hull, so it stays at zero volts during a fault.', (0, .9, 0), 7): lathe([(0, .74), (0, .8), (1.7, .8), (1.7, .74)], 'green', (-.85, 0, 0), 'x', 60, 165, 345, ch=.004); [lathe([(a, .8), (a, .86), (a + .05, .86), (a + .05, .8)], 'green', (0, 0, 0), 'x', 60, 165, 345, ch=0) for a in (-.85, -.3, .25, .8)]
        with part('Stator core', 'Thin steel sheets, also joined to the hull.', (0, 0, 0), 6): core()
        with part('Windings', 'Copper bars at 6.6 kV, wrapped in mica tape.', (0, 0, 1.6), 5): wind()
        with part('Rotor', 'The turning magnet.', (1.7, 0, 0), 3): cage_rotor(x0 + .02, x1 - .02, .43, .12)
        with part('Shaft', 'Driven by the engine.', (1.7, 0, -.9), 3): cx(-1.0, 1.15, .1, 'machined'); cx(1.1, 1.15, .22, 'machined', seg=40)
        a = math.radians(222); fy, fz = .66 * math.cos(a), .66 * math.sin(a)
        with part('Fault', 'The insulation has failed here. The copper touches the core.', (-.6, -1.2, -.2), 1): ball((-.68, fy * .9, fz * .9), .055, 'lens_a', 18); ball((-.6, fy, fz), .035, 'lens_r', 14)
        with part('Burnt insulation', 'Age, dirt and moisture wear it down over the years.', (-.6, -.9, -.2), 2): torus((-.7, fy * .9, fz * .9), (0, -fz, fy), .05, .02, 'castdark', 22, 8, 0, 250)
        with part('Fault current', 'Flows through the core and the frame to the earth connection.', (-.6, -.7, -.6), 1): pipe([(-.6, fy, fz), (-.62, fy * 1.15, fz * 1.2), (-.7, -.62, -.86), (-1.05, -.62, -.9)], .018, 'lens_r', .06)
    with part('Feet', 'Bolted to the deck.', (0, 0, -.5), 8): [bx(x - .08, x + .08, -.62, .62, 0, .1, 'dgreen', .01) or [bx(x - .06, x + .06, s * .45 - .06, s * .45 + .06, .1, .5, 'dgreen', .008) for s in (-1, 1)] for x in (-.7, .7)]
    with part('Earthing resistor', 'Between the middle of the windings and the hull. It keeps the fault current to a few amperes.', (-.7, -.5, 0), 3): bx(-1.75, -1.25, -.75, -.35, .05, .6, 'galv', .008); [pipe([(-1.68 + .09 * k, -.76, .15), (-1.68 + .09 * k, -.78, .15), (-1.68 + .09 * k, -.78, .5), (-1.68 + .09 * k, -.76, .5)], .012, 'castdark', .01, 8) for k in range(5)]
    with part('Neutral cable', 'Comes from the point where the three windings meet.', (-.7, -.2, .3), 3): cable([(-1.5, -.55, .6), (-1.5, -.5, 1.0), (-1.2, -.35, 1.35), (-.82, -.2, 1.5)], .022, 'cblue')
    with part('Current sensor', 'A ring around the neutral cable. In a healthy generator it feels nothing.', (-.9, -.4, .5), 2): torus((-1.5, -.51, .85), 'z', .07, .026, 'epoxy', 36, 12)
    with part('Protection relay', 'Sees the current in the ring, opens the breaker and removes the field.', (-1.0, -.7, .7), 1): bx(-1.82, -1.62, -.62, -.42, .9, 1.2, 'dark', .01); decal((-1.72, -.622, 1.08), '-y', .16, .12, 'text:TRIP'); lamp((-1.72, -.62, .95), '-y', .013, 'lens_r'); cable([(-1.57, -.5, .86), (-1.72, -.5, .84), (-1.72, -.5, .9)], .006)
    with part('Earth strap', 'Closes the circuit through the hull.', (-.7, -.4, -.4), 4): cable([(-1.5, -.55, .05), (-1.5, -.6, .02), (-1.1, -.62, .03), (-.72, -.62, .05)], .02, 'cgreen')

@model('sync_panel', 'Synchronizing panel', GROUP)
def sync_panel():
    w, d, h = 1.5, .7, 2.2; x0, x1, y0, y1 = -w / 2, w / 2, -d / 2, d / 2; f = y0 - .022
    shell(x0, x1, y0, y1, h, [x0, x1], back=.9, up=.7, rail=.29)
    with part('Upper door', 'Carries the instruments for joining a generator to the others.', (0, -.7, .2), 2): door(x0, x1, 1.22, h - .02, y0)
    with part('Lower door', 'Behind it are the relays.', (0, -.7, -.2), 2): door(x0, x1, .12, .64, y0, vent=(.2, .6))
    with part('Screen frame', 'Shows how the load is shared.', (0, -.9, 0), 2): bx(x0 + .01, x1 - .01, f, y0, .66, 1.2, 'lgrey', .005); bx(-.6, .6, f - .02, f, .69, 1.17, 'dark', .006)
    with part('Load screen', 'One bar for each generator.', (0, -1.3, 0), 1): decal((0, f - .02, .93), '-y', 1.14, .43, 'dark:LOAD')
    with part('Synchroscope', 'Compares the new generator with the switchboard. Turning clockwise means that the generator is too fast.', (0, -1.1, .3), 1): cy(f - .03, f, .17, 'dark', 0, 1.85, seg=48); disc((0, f - .031, 1.85), '-y', .155, 'synchro')
    with part('Synchroscope pointer', 'The breaker is closed as the pointer reaches the top, slowly and clockwise.', (0, -1.6, .3), 0): prism([(-.012, 1.8), (.012, 1.8), (.004, 1.985), (-.004, 1.985)], f - .04, f - .036, 'red', 'y', ch=0); cy(f - .045, f - .034, .014, 'black', 0, 1.85, seg=18)
    for s, n in ((-1, 'Switchboard'), (1, 'Generator')):
        with part(f'{n} meters', 'Voltage above and frequency below. Both pairs must match.', (s * .5, -1.0, .25), 1): [bx(s * .4 - .075, s * .4 + .075, f - .018, f, zz - .075, zz + .075, 'plastic', .004) or decal((s * .4, f - .018, zz), '-y', .135, .135, 'meter') for zz in (1.96, 1.78)]
    with part('Lamps', 'They grow bright and dark in turn. When all three are dark, the voltages meet.', order=1, inst=[(-.12, 0, 0), (0, 0, 0), (.12, 0, 0)], ex=(0, -1.0, .1)): lamp((0, f, 1.58), '-y', .028, 'lens_w')
    with part('Generator switch', 'Chooses the generator to be joined.', (-.3, -1.0, 0), 1): cy(f - .012, f, .04, 'dark', -.36, 1.42, seg=28); bx(-.37, -.35, f - .045, f - .012, 1.385, 1.455, 'plastic', .005); sign(-.36, 1.33, .2, .05, 'wide:GENERATOR', f - .004)
    with part('Speed switch', 'Gives the engine a little more or less fuel.', (0, -1.0, 0), 1): cy(f - .012, f, .04, 'dark', 0, 1.42, seg=28); bx(-.01, .01, f - .045, f - .012, 1.385, 1.455, 'plastic', .005); sign(0, 1.33, .2, .05, 'wide:SPEED', f - .004)
    with part('Breaker buttons', 'Close and open the breaker of the generator.', (.3, -1.0, 0), 1): button((.3, f, 1.42), '-y', .022, 'green'); button((.42, f, 1.42), '-y', .022, 'red'); sign(.36, 1.33, .2, .05, 'wide:BREAKER', f - .004)
    with part('Automatic synchronizer', 'Does all this by itself, and checks each condition.', (0, -.3, .3), 4): bx(-.25, .05, -.12, .1, 1.5, 1.8, 'dark', .01); bx(.15, .4, -.12, .1, 1.5, 1.75, 'gplastic', .01)
    with part('Wiring', 'Brings the small copies of each voltage.', (0, .0, -.1), 5): [cable([(-.5 + .03 * k, .1, .15), (-.5 + .03 * k, .1, 1.35), (-.1 + .03 * k, .05, 1.5)], .007, c) for k, c in enumerate(('cred', 'cyellow', 'cblue', 'cblack'))]

@model('bridge_panel', 'Bridge alarm panel', 'Control and starters')
def bridge_panel():
    w = 1.5; x0, x1 = -w / 2, w / 2
    with part('Cabinet', 'Stands beside the navigation console.', (0, 0, 0), 7): bx(x0, x1, -.2, .35, .1, .82, 'lgrey', .012); bx(x0 + .03, x1 - .03, -.16, .33, 0, .1, 'dark', .005)
    with part('Doors', 'Give access to the network connection.', order=3, inst=[(-.375, 0, 0), (.375, 0, 0)], ex=(0, -.7, 0)): door(-.365, .365, .13, .8, -.2, vent=(.65, .9))
    with part('Desk', 'Slopes towards the officer.', (0, -.35, .12), 5): prism([(-.42, .8), (-.42, .84), (.35, .96), (.35, .82)], x0 - .02, x1 + .02, 'grey', 'x', ch=.006)
    with part('Screen back', 'Holds both screens and shades them from the sun.', (0, .3, .3), 6): bx(x0, x1, .16, .3, .92, 1.62, 'dark', .015); prism([(.02, 1.6), (.3, 1.6), (.3, 1.64), (-.0, 1.64)], x0, x1, 'dark', 'x', ch=.004)
    with part('Screen frames', 'One for the machinery, one for the alarms.', order=2, inst=[(-.37, 0, 0), (.37, 0, 0)], ex=(0, -.45, .25)): prism(rrect(.7, .5, .015, 0, 1.3), .135, .16, 'plastic', 'y', [rrect(.64, .4, .008, 0, 1.31)], ch=.003)
    with part('Machinery screen', 'Shows each group as healthy or in alarm.', (0, -.8, .25), 1): decal((-.37, .142, 1.31), '-y', .64, .4, 'hmi')
    with part('Alarm screen', 'The same list as in the control room.', (0, -.8, .25), 1): decal((.37, .142, 1.31), '-y', .64, .4, 'dark:ALARMS')
    top = lambda y: .84 + (y + .42) * .12 / .77
    with part('Silence buttons', 'Stop the sound on the bridge. The alarm itself stays until the engine room acknowledges it.', order=1, inst=[(-.12, 0, 0), (0, 0, 0), (.12, 0, 0)], ex=(0, -.5, .45)): button((0, -.24, top(-.24)), (0, -.15, 1), .026, 'yellow')
    with part('Call buttons', 'Call the engineer on duty to the engine room or to the bridge.', order=1, inst=[(.35, 0, 0), (.45, 0, 0), (.55, 0, 0)], ex=(0, -.5, .45)): button((0, -.24, top(-.24)), (0, -.15, 1), .02, 'blue')
    with part('Buzzer', 'Sounds until someone answers.', (-.2, -.5, .5), 2): cyl((-.6, -.2, top(-.2)), (-.6, -.204, top(-.2) + .025), .05, 'dark', seg=30); [cyl((-.6 + .024 * math.cos(a), -.204 + .024 * math.sin(a), top(-.2) + .025), (-.6 + .024 * math.cos(a), -.205 + .024 * math.sin(a), top(-.2) + .027), .006, 'black', seg=8) for a in [PI * k / 3 for k in range(6)]]
    with part('Dimmer', 'Turns the screens down at night, so that eyes stay used to the dark.', (-.1, -.5, .5), 2): cyl((-.4, -.2, top(-.2)), (-.4, -.206, top(-.2) + .035), .028, 'plastic', seg=24)
    with part('Telephone', 'Joined straight to the control room.', (.3, .1, .55), 2): bx(.52, .7, -.06, .12, .885, .925, 'plastic', .01); cyl((.555, -.03, .945), (.555, .1, .965), .017, 'plastic', seg=16); [ball((.555, y, z), .026, 'plastic', 14) for y, z in ((-.03, .945), (.1, .965))]
    with part('Handrail', 'To hold on to in heavy weather.', (0, -.7, 0), 1): pipe([(x0 + .04, -.42, .78), (x0 + .04, -.5, .78), (x1 - .04, -.5, .78), (x1 - .04, -.42, .78)], .016, 'stainless', .04, 12)
    with part('Network cables', 'Two of them, along different ways.', (0, .4, -.45), 4): [cable([(s * .2, .2, .7), (s * .2, .36, .55), (s * .2, .4, .2), (s * .2, .42, .02)], .012, 'cblue') for s in (-1, 1)]
