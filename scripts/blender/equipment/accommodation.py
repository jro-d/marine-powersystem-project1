"""Machines of the accommodation: galley, laundry, cold store, lift and air conditioning. Front is -y, metres."""
import math
from common import *
from bridge import cable, frame_box, board
import kit

GROUP = 'Accommodation and galley'
kit.MATS.update({'cavity': ('9aa3a8', .6, .35, 'brushed'), 'hotplate': ('3a3d3f', .5, .55, 'cast'), 'fin': ('d3d8da', .8, .4, 'brushed'), 'food': ('b5793a', 0, .8, 'plain'), 'milk': ('dfe6ea', 0, .5, 'plain'), 'leaf': ('5f9a4a', 0, .8, 'plain')})

def feet(xs, ys, h, r=.022, info='Bolted to the deck, so that the machine stays in place when the ship rolls.', ex=(0, 0, -.35)):
    pts = [(x, y, 0) for x in xs for y in ys]
    with part('Bolted feet', info, order=8, inst=pts, exi=lambda i: ex): cz(0, .008, r * 2.2, 'stainless', seg=20); cz(.008, h, r, 'stainless', seg=20); [bolt((s * r * 1.6, 0, .008), 'z', .006) for s in (-1, 1)]
def knobs(xs, y, z, r=.024, name='Switches', info='One for each plate, with steps from low to high.', ex=(0, -.4, 0)):
    with part(name, info, order=2, inst=[(x, 0, 0) for x in xs], exi=lambda i: ex): cy(y - .028, y, r, 'black', 0, z, seg=24); bx(-.003, .003, y - .032, y - .026, z, z + r * .9, 'white', 0)
def shell(x0, x1, y0, y1, z0, z1, mat='stainless', t=.012, skip=''):
    """Thin-walled box. skip: walls to leave out: l r f b (front, back) d u (bottom, top)."""
    if 'l' not in skip: bx(x0, x0 + t, y0, y1, z0, z1, mat, .003)
    if 'r' not in skip: bx(x1 - t, x1, y0, y1, z0, z1, mat, .003)
    if 'f' not in skip: bx(x0, x1, y0, y0 + t, z0, z1, mat, .003)
    if 'b' not in skip: bx(x0, x1, y1 - t, y1, z0, z1, mat, .003)
    if 'd' not in skip: bx(x0, x1, y0, y1, z0, z0 + t, mat, .003)
    if 'u' not in skip: bx(x0, x1, y0, y1, z1 - t, z1, mat, .003)
def small_fan(o, d, R, n=5, mat='plastic'):
    """Hub and blades, with its axis along d."""
    dd, a, b = frame(d); o = V(o); cyl(o - dd * R * .12, o + dd * R * .12, R * .26, mat, seg=18)
    for i in range(n):
        t = 2 * PI * i / n; e = a * math.cos(t) + b * math.sin(t); f = -a * math.sin(t) + b * math.cos(t)
        p = [o + e * R * .22 - f * R * .1 - dd * R * .08, o + e * R * .95 - f * R * .3 - dd * R * .1, o + e * R * .95 + f * R * .22 + dd * R * .1, o + e * R * .22 + f * R * .1 + dd * R * .08]
        add([q - dd * R * .012 for q in p] + [q + dd * R * .012 for q in p], [[3, 2, 1, 0], [4, 5, 6, 7]] + [[k, (k + 1) % 4, 4 + (k + 1) % 4, 4 + k] for k in range(4)], mat)
def hermetic(x, y, z, r=.1, h=.2):
    lathe([(0, 0), (0, r * .8), (h * .12, r), (h * .75, r), (h * .95, r * .75), (h, 0)], 'black', (x, y, z), 'z', 36); torus((x, y, z + h * .55), 'z', r, .004, 'dsteel', 36, 6); [cyl((x + s * r * .8, y - r * .5, z), (x + s * r * .8, y - r * .5, z + .02), .018, 'rubber', seg=14) for s in (-1, 1)]; bx(x + r * .85, x + r * 1.25, y - .035, y + .035, z + h * .35, z + h * .75, 'plastic', .004)
def coil_block(x0, x1, y0, y1, z0, z1, n=26, rows=5):
    """Fins along x with copper bends at both ends."""
    for i in range(n): x = x0 + (x1 - x0) * (i + .5) / n; bx(x - (x1 - x0) / n * .22, x + (x1 - x0) / n * .22, y0, y1, z0, z1, 'fin', 0)
    r = min((z1 - z0) / rows * .16, .012)
    for k in range(rows):
        z = z0 + (z1 - z0) * (k + .5) / rows
        for y in (y0 + (y1 - y0) * .28, y0 + (y1 - y0) * .72): cx(x0 - .01, x1 + .01, r, 'copper', y=y, z=z, seg=10)
        torus((x1 + .01, (y0 + y1) / 2, z), 'z', (y1 - y0) * .22, r, 'copper', 14, 8, 0, 360)

@model('galley_range', 'Galley range', GROUP)
def galley_range():
    W, D0, H = .8, .45, .9
    feet((-.72, .72), (-.36, .36), .12)
    with part('Oven casing', 'Stainless steel, easy to wash. Rock wool between the walls keeps the heat in.', (0, 0, 0), 9): shell(-W, W, -D0, D0, .12, H - .1, skip='f'); bx(-W, W, -D0, -D0 + .012, H - .22, H - .1, 'stainless', .003); bx(-.02, .02, -D0, D0, .12, H - .1, 'stainless', .003)
    with part('Oven linings', 'Smooth walls with ledges for the trays.', order=7, inst=[(-.41, 0, 0), (.41, 0, 0)], exi=lambda i: ((-1.1, 0, 0), (1.1, 0, 0))[i]):
        shell(-.33, .33, -.42, .36, .19, .64, 'cavity', .008, 'f'); [bx(s * .322 - .012, s * .322 + .012, -.38, .34, z, z + .008, 'cavity', 0) for s in (-1, 1) for z in (.3, .42, .54)]
    with part('Oven heaters', 'Rods that glow above and below the food.', order=6, inst=[(x, 0, z) for x in (-.41, .41) for z in (.215, .61)], exi=lambda i: ((-1.1, -.7, 0), (-1.1, -.7, .15), (1.1, -.7, 0), (1.1, -.7, .15))[i]):
        pipe([(-.24, .34, 0), (-.24, -.3, 0), (-.08, -.3, 0), (-.08, .26, 0), (.08, .26, 0), (.08, -.3, 0), (.24, -.3, 0), (.24, .34, 0)], .007, 'hot', .05, 8)
    with part('Trays', 'Slide on the ledges, against a stop so that they cannot shoot out.', order=5, inst=[(-.41, 0, 0), (.41, 0, 0)], exi=lambda i: ((-.45, -1.15, 0), (.45, -1.15, 0))[i]): shell(-.3, .3, -.36, .3, .43, .47, 'stainless', .006, 'u'); [ball((-.18 + .18 * i, -.2 + .2 * j, .465), .055, 'food', 14, .6) for i in range(3) for j in range(3)]
    with part('Oven doors', 'Open downwards. The catch holds them shut in rough sea.', order=3, inst=[(-.41, 0, 0), (.41, 0, 0)], exi=lambda i: ((-.45, -.62, -.2), (.45, -.62, -.2))[i]):
        bx(-.36, .36, -.49, -.45, .16, .67, 'stainless', .008); [cy(-.535, -.49, .01, 'steel', x, .6, seg=12) for x in (-.26, .26)]; cx(-.3, .3, .012, 'steel', y=-.535, z=.6, seg=14); bx(-.04, .04, -.5, -.488, .645, .665, 'dark', .002)
    with part('Hot plates', 'Cast iron, heated by coils inside. They stay hot long after they are switched off.', order=1, inst=[(-.59 + .394 * i, 0, 0) for i in range(4)], exi=lambda i: (0, 0, .75)): box((0, -.0, .905), (.36, .62, .03), 'hotplate', .012); [bx(-.16, .16, -.28 + .07 * k, -.276 + .07 * k, .9195, .921, 'black', 0) for k in range(9)]
    with part('Plate heaters', 'Coils of resistance wire in a ceramic bed.', order=4, inst=[(-.59 + .394 * i, 0, 0) for i in range(4)], exi=lambda i: (0, 0, .42)): box((0, 0, .87), (.34, .58, .025), 'ceramic', .008); [torus((0, y, .886), 'z', .03 + .035 * k, .006, 'hot', 30, 6) for y in (-.15, .15) for k in range(3)]
    with part('Top frame', 'Holds the plates and catches what boils over.', (0, 0, .22), 6): shell(-W, W, -D0, D0, H - .1, H, 'stainless', .02, 'u'); bx(-W, W, -.33, .33, H - .085, H - .075, 'stainless', 0)
    with part('Sea rails', 'Bars around the pots, so that nothing slides off when the ship rolls.', (0, 0, 1.15), 1):
        P = [(-.77, -.36, .985), (.77, -.36, .985), (.77, .36, .985), (-.77, .36, .985)]; pipe(P, .011, 'steel', .04, 12, closed=True); [cyl((x, y, .9), (x, y, .985), .009, 'steel', seg=10) for x in (-.77, -.26, .26, .77) for y in (-.36, .36)]; [cx(-.77, .77, .008, 'steel', y=y, z=.985, seg=10) for y in (-.12, .12)]; [cyl((x, -.36, .985), (x, .36, .985), .008, 'steel', seg=10) for x in (-.26, .26)]
    with part('Hand rail', 'Something to hold on to while cooking at sea.', (0, -.45, .15), 2): [cy(-.53, -.45, .012, 'steel', x, .86, seg=12) for x in (-.7, 0, .7)]; cx(-.76, .76, .014, 'steel', y=-.53, z=.86, seg=16)
    knobs([-.66 + .19 * i for i in range(8)], -.452, .745)
    with part('Warning lamps', 'Lit while a plate or an oven is hot.', (0, -.3, .06), 1): [lamp((-.565 + .19 * i, -.45, .745), '-y', .007, 'lens_r' if i % 3 == 0 else 'lens_a') for i in range(7)]
    with part('Splash plate', 'Protects the wall. The hood with its grease filters hangs above.', (0, .55, .3), 7): bx(-W, W, .43, .45, .88, 1.3, 'stainless', .004); bx(-W, W, .38, .45, 1.28, 1.3, 'stainless', .004)
    with part('Terminal box', 'The supply comes from the 440 V galley board.', (0, .6, -.05), 8): bx(.3, .62, .45, .55, .3, .52, 'lgrey', .006); gland((.46, .5, .3), '-z', .02, 'brass', 'cblack', .2)
    with part('Pot', 'Held by the sea rails.', (.25, 0, 1.35), 0): lathe([(0, 0), (0, .15), (.24, .15), (.24, .143), (.01, .143), (.01, 0)], 'stainless', (-.59, -.1, .921), 'z', 36); torus((-.59, -.1, 1.161), 'z', .15, .005, 'steel', 36, 6); [pipe([(-.59 + s * .148, -.15, 1.1), (-.59 + s * .19, -.15, 1.1), (-.59 + s * .19, -.05, 1.1), (-.59 + s * .148, -.05, 1.1)], .006, 'steel', .02, 8) for s in (-1, 1)]

@model('galley_oven', 'Fan oven', GROUP)
def galley_oven():
    with part('Stand', 'Bolted to the deck, with room for trays.', (0, 0, -.5), 9): [bx(x - .02, x + .02, y - .02, y + .02, 0, .7, 'stainless', .003) for x in (-.43, .43) for y in (-.33, .33)]; [bx(-.45, .45, y - .015, y + .015, z, z + .03, 'stainless', .003) for y in (-.33, .33) for z in (.1, .67)]; [bx(x - .015, x + .015, -.33, .33, z, z + .03, 'stainless', .003) for x in (-.43, .43) for z in (.1, .67)]; [bx(-.4, .4, -.3 + .1 * k, -.28 + .1 * k, .13, .14, 'stainless', 0) for k in range(7)]
    with part('Casing', 'Cool to the touch, because rock wool fills the gap behind it.', (0, 0, .85), 8): shell(-.46, .46, -.36, .38, .7, 1.5, 'stainless', .01, 'fd')
    with part('Insulation', 'Rock wool.', (-.95, 0, .1), 7): shell(-.44, .28, -.33, .34, .715, 1.48, 'foam', .035, 'f')
    with part('Oven chamber', 'Rounded corners are easy to clean.', (0, 0, 0), 9): shell(-.4, .24, -.36, .3, .76, 1.44, 'cavity', .008, 'f'); bx(-.46, .46, -.36, .38, .69, .702, 'stainless', .002)
    with part('Fan', 'Blows the hot air round, so all the trays bake alike. It changes direction from time to time.', (0, .62, 0), 5): small_fan((-.08, .2, 1.1), 'y', .15, 8, 'stainless'); cyl((-.08, .2, 1.1), (-.08, .3, 1.1), .014, 'steel', seg=14)
    with part('Ring heater', 'Heats the air as the fan throws it outwards.', (0, .38, 0), 4): [torus((-.08, .22 + .025 * k, 1.1), 'y', .2, .006, 'hot', 48, 8) for k in range(3)]; bx(-.13, -.03, .21, .3, 1.29, 1.32, 'steel', .003)
    with part('Fan guard', 'Keeps trays and fingers away from the fan.', (0, .14, 0), 6): bx(-.39, .23, .14, .146, .77, 1.43, 'cavity', .001); [torus((-.08, .138, 1.1), 'y', .03 + .022 * k, .004, 'black', 36, 6) for k in range(6)]; [bx(-.34 + .52 * a, -.32 + .52 * a, .135, .147, .82, 1.38, 'black', 0) for a in (0, 1)]
    with part('Fan motor', 'Outside the hot chamber.', (0, .95, 0), 6): cy(.31, .43, .075, 'dark', -.08, 1.1, seg=32); cy(.43, .45, .05, 'plastic', -.08, 1.1, seg=24)
    with part('Trays', 'Six fit at once. Side rails stop them from sliding at sea.', order=3, inst=[(0, 0, .1 * i) for i in range(6)], exi=lambda i: (0, -1.05, .02 * i)): shell(-.35, .19, -.32, .1, .8, .825, 'stainless', .005, 'u'); [ball((-.27 + .125 * a, -.24 + .13 * b, .83), .042, 'food', 12, .6) for a in range(4) for b in range(3)]
    with part('Tray rails', 'Hold the trays at the sides.', (-.55, -.5, 0), 5): [bx(x - .004, x + .004, -.32, .12, .79 + .1 * k, .8 + .1 * k, 'steel', 0) for x in (-.36, .2) for k in range(6)]; [cz(.77, 1.42, .006, 'steel', x, y, seg=8) for x in (-.36, .2) for y in (-.3, .1)]
    with part('Door seal', 'Heat-proof rubber.', (0, -.28, 0), 4): pipe([(-.41, -.365, .75), (.25, -.365, .75), (.25, -.365, 1.45), (-.41, -.365, 1.45)], .01, 'rubber', .05, 8, closed=True)
    with part('Door', 'Double glass, so the outside stays cooler. The fan stops when it opens.', (-.25, -.6, 0), 2):
        for a in ((-.44, -.36, .72, 1.48), (.2, .28, .72, 1.48), (-.36, .2, .72, .8), (-.36, .2, 1.4, 1.48)): bx(a[0], a[1], -.42, -.38, a[2], a[3], 'stainless', .004)
        bx(-.36, .2, -.415, -.41, .8, 1.4, 'glass', 0); bx(-.36, .2, -.39, -.385, .8, 1.4, 'glass', 0)
    with part('Door handle', 'Turns before it opens, so rough sea cannot throw the door open.', (-.1, -.85, 0), 1): cy(-.46, -.42, .014, 'steel', .24, 1.12, seg=14); bx(.226, .254, -.485, -.46, 1.0, 1.24, 'black', .008)
    with part('Control panel', 'Temperature, time and steam.', (.45, -.45, 0), 3): bx(.29, .455, -.4, -.36, .71, 1.49, 'plastic', .006); decal((.372, -.401, 1.36), '-y', .13, .08, 'reading:180/°C'); [cy(-.425, -.4, .025, 'stainless', .372, z, seg=24) for z in (1.2, 1.08, .96)]; [button((.372, -.4, z), '-y', .012, c) for z, c in ((.86, 'lens_g'), (.79, 'cred'))]
    with part('Electronics', 'Behind the control panel.', (.8, 0, 0), 6): board(.3, .44, .85, 1.35, -.2); bx(.3, .44, -.19, -.1, .9, 1.0, 'dark', .003)
    with part('Steam pipe', 'Lets the damp air out to the hood.', (.1, .2, .9), 4): cz(1.44, 1.62, .025, 'stainless', .1, .2, seg=20); torus((.1, .2, 1.62), 'z', .025, .004, 'steel', 20, 6)
    with part('Water and power', 'Water for the steam, and the 440 V supply.', (0, .7, -.3), 7): pipe([(.36, .38, .85), (.36, .46, .85), (.36, .46, .7)], .012, 'copper', .03, 10); gland((.18, .38, .85), 'y', .02, 'brass', 'cblack', .16)

@model('galley_refrigerator', 'Galley refrigerator', GROUP)
def galley_refrigerator():
    feet((-.62, .62), (-.3, .3), .12)
    with part('Cabinet', 'Stainless steel outside and inside, with foam in between.', (0, 0, 0), 9): shell(-.7, .7, -.38, .4, .12, 1.75, 'stainless', .012, 'f'); shell(-.65, .65, -.38, .35, .17, 1.7, 'wplastic', .006, 'f'); [bx(x, x + .05, -.385, -.375, .12, 1.75, 'stainless', 0) for x in (-.7, -.025, .65)]; [bx(-.7, .7, -.385, -.375, z, z + .05, 'stainless', 0) for z in (.12, 1.7)]
    with part('Shelves', 'With a raised edge at the front, so that food stays in at sea.', order=4, inst=[(s * .33, 0, .36 * i) for s in (-1, 1) for i in range(4)], exi=lambda i: (0, -1.0, 0)): [bx(-.29, .29, -.33 + .066 * k, -.325 + .066 * k, .3, .306, 'steel', 0) for k in range(9)]; [bx(x - .004, x + .004, -.34, .24, .292, .3, 'steel', 0) for x in (-.29, 0, .29)]; cx(-.29, .29, .006, 'steel', y=-.345, z=.36, seg=8)
    with part('Food', 'Raw and cooked food stay apart.', (0, -1.55, 0), 3):
        for s, z, kind in ((-1, .31, 'b'), (-1, .67, 'm'), (-1, 1.03, 'v'), (1, .31, 'b'), (1, .67, 'v'), (1, 1.03, 'm')):
            for i in range(3):
                x = s * .33 - .18 + .18 * i
                if kind == 'm': bx(x - .035, x + .035, -.2, -.13, z, z + .19, 'milk', .006); prism([(x - .035, z + .19), (x + .035, z + .19), (x, z + .235)], -.2, -.13, 'cblue')
                elif kind == 'v': ball((x, -.1, z + .07), .07, 'leaf' if i != 1 else 'cred', 16, .9)
                else: bx(x - .08, x + .08, -.28, .05, z, z + .11, 'gplastic', .01); bx(x - .082, x + .082, -.282, .052, z + .11, z + .12, 'cblue' if s < 0 else 'cred', .003)
    with part('Doors', 'Close by themselves.', order=1, inst=[(-.35, 0, 0), (.35, 0, 0)], exi=lambda i: ((-.42, -.6, 0), (.42, -.6, 0))[i]): bx(-.34, .34, -.445, -.39, .13, 1.74, 'stainless', .008)
    with part('Door seals', 'A magnet inside the rubber pulls the door shut.', order=2, inst=[(-.35, 0, 0), (.35, 0, 0)], exi=lambda i: ((-.42, -.32, 0), (.42, -.32, 0))[i]): pipe([(-.31, -.388, .16), (.31, -.388, .16), (.31, -.388, 1.71), (-.31, -.388, 1.71)], .008, 'gplastic', .02, 8, closed=True)
    with part('Handles and sea catches', 'The catch keeps the doors shut when the ship rolls.', (0, -.95, 0), 0):
        for s in (-1, 1): [cy(-.48, -.445, .008, 'steel', s * .07, z, seg=10) for z in (.85, 1.15)]; cz(.82, 1.18, .011, 'steel', s * .07, -.485, seg=12)
        bx(-.05, .05, -.46, -.445, 1.26, 1.3, 'dark', .003); cy(-.475, -.46, .012, 'steel', 0, 1.28, seg=14)
    with part('Machine panel', 'Shows the temperature, and sounds an alarm when it rises.', (0, -.55, .3), 2): bx(-.7, .7, -.42, -.4, 1.76, 2.02, 'stainless', .005); decal((-.42, -.4205, 1.89), '-y', .2, .12, 'reading:3/°C'); lamp((-.24, -.42, 1.89), '-y', .01, 'lens_g'); lamp((-.18, -.42, 1.89), '-y', .01, 'lens_r'); louvre(.0, .6, 1.8, 1.98, -.42, 'stainless')
    with part('Machine tray', 'Carries the cooling machinery on top, where it stays dry.', (0, 0, .3), 7): shell(-.68, .68, -.38, .38, 1.76, 1.79, 'galv', .006, 'u')
    with part('Compressor', 'Squeezes the gas, which makes it hot.', (.1, 0, .72), 5): hermetic(.42, .05, 1.79, .1, .2)
    with part('Condenser', 'Gives the heat to the room, and the gas turns liquid.', (-.1, 0, .72), 5): coil_block(-.32, .1, -.02, .08, 1.8, 2.0, 24, 4)
    with part('Fan', 'Pulls air through the condenser.', (-.1, .35, .72), 4): small_fan((-.11, .16, 1.9), 'y', .09, 5); cy(.18, .25, .03, 'dark', -.11, 1.9, seg=20)
    with part('Pipes', 'Carry the cooling gas between the parts.', (0, .3, .5), 6): pipe([(.36, .1, 1.95), (.3, .15, 1.97), (.12, .05, 1.97)], .006, 'copper', .03, 8); pipe([(-.33, .05, 1.83), (-.45, .1, 1.83), (-.45, .2, 1.83), (-.45, .28, 1.6)], .005, 'copper', .03, 8); pipe([(.48, .1, 1.83), (.5, .28, 1.83), (.4, .3, 1.6)], .008, 'copper', .04, 8)
    with part('Evaporator', 'The cold part. The liquid boils here and takes the heat out of the food.', (0, -.55, .42), 6): coil_block(-.55, .55, .2, .32, 1.52, 1.66, 34, 3); bx(-.58, .58, .17, .34, 1.48, 1.495, 'alu', .003)

@model('cold_store_cooler', 'Cold store cooling unit', GROUP)
def cold_store_cooler():
    with part('Hangers', 'The unit hangs from the ceiling.', (0, 0, .7), 7): [cz(.55, .8, .008, 'galv', x, y, seg=10) for x in (-.75, .75) for y in (-.2, .2)]; [bx(-.8, .8, y - .02, y + .02, .53, .55, 'galv', .003) for y in (-.2, .2)]; [cz(.555, .57, .016, 'steel', x, y, seg=6) for x in (-.75, .75) for y in (-.2, .2)]
    with part('Casing', 'Aluminium, so it does not rust in the damp cold.', (0, 0, .4), 6): prism([(-.28, .0), (.28, .06), (.28, .52), (-.28, .52)], -.8, -.788, 'alu', 'x'); prism([(-.28, .0), (.28, .06), (.28, .52), (-.28, .52)], .788, .8, 'alu', 'x'); bx(-.8, .8, -.28, .28, .508, .52, 'alu', .003)
    with part('Fan plate', 'Rings around the fans guide the air.', (0, -.42, 0), 4): prism(rect(1.576, .44, 0, .285), -.28, -.268, 'alu', 'y', [circ(.165, 32, x, .29) for x in (-.4, .4)]); [torus((x, -.285, .29), 'y', .17, .01, 'alu', 40, 8) for x in (-.4, .4)]
    with part('Fans', 'Blow the cold air over the food.', order=3, inst=[(-.4, 0, 0), (.4, 0, 0)], exi=lambda i: (0, -.75, 0)): small_fan((0, -.25, .29), 'y', .155, 5); cy(-.22, -.13, .045, 'dark', 0, .29, seg=24)
    with part('Fan guards', 'Keep fingers out.', order=1, inst=[(-.4, 0, 0), (.4, 0, 0)], exi=lambda i: (0, -1.15, 0)):
        [torus((0, -.32, .29), 'y', .03 + .027 * k, .0025, 'steel', 40, 6) for k in range(6)]
        for i in range(4): a = PI * i / 4; cyl((-.165 * math.cos(a), -.317, .29 - .165 * math.sin(a)), (.165 * math.cos(a), -.317, .29 + .165 * math.sin(a)), .003, 'steel', seg=6)
    with part('Cooling coil', 'Copper pipes in aluminium fins. The cooling liquid boils inside and takes the heat out of the room.', (0, 0, 0), 9): coil_block(-.68, .68, -.08, .22, .1, .5, 60, 7)
    with part('Defrost heaters', 'Melt the ice off the coil a few times a day.', (0, .45, .05), 5): [pipe([(-.7, y, .13 + .16 * k), (.72, y, .13 + .16 * k)], .006, 'hot', 0, 8) for y in (.235,) for k in range(3)]; [pipe([(.72, .235, .13 + .16 * k), (.76, .235, .13 + .16 * k), (.76, .235, .05)], .004, 'cred', .01, 6) for k in range(3)]
    with part('Expansion valve', 'Lets just enough liquid into the coil. Its sensor sits on the outlet pipe.', (.55, .1, .1), 4): cyl((.86, .1, .3), (.86, .1, .36), .018, 'brass', seg=6); cyl((.86, .1, .36), (.86, .1, .375), .035, 'brass', seg=24); pipe([(.86, .1, .375), (.86, .1, .42), (.8, .05, .46), (.74, .07, .47)], .002, 'copper', .02, 6); cx(.7, .76, .008, 'copper', y=.07, z=.47, seg=10)
    with part('Coolant pipes', 'Liquid comes in through the thin pipe, gas leaves through the thick one.', (.6, .35, .1), 5): pipe([(.69, .07, .15), (.86, .1, .15), (.86, .1, .3)], .007, 'copper', .03, 8); pipe([(.86, .1, .3), (.95, .1, .3), (.95, .1, .75)], .007, 'copper', .03, 8); pipe([(.69, .07, .47), (1.0, .07, .47), (1.0, .07, .75)], .014, 'copper', .04, 10)
    with part('Drip tray', 'Catches the melted ice. A heater keeps it from freezing again.', (0, 0, -.45), 3): prism([(-.29, -.02), (.29, .04), (.29, .07), (.28, .07), (.28, .052), (-.28, -.006), (-.28, .02), (-.29, .02)], -.8, .8, 'alu', 'x')
    with part('Drain pipe', 'Heated, and led out of the cold room.', (-.1, 0, -.8), 4): pipe([(-.5, -.2, -.02), (-.5, -.2, -.14), (-.5, .3, -.18), (-.5, .42, -.18)], .02, 'copper', .05, 12); pipe(helix((-.5, -.16, -.15), (0, 1, -.06), .024, .06, 7, 10), .003, 'cred', 0, 6)
    with part('Temperature sensor', 'Tells the controller when to cool.', (-.5, -.2, 0), 2): cyl((-.86, -.15, .3), (-.86, -.15, .42), .008, 'stainless', seg=12); pipe([(-.86, -.15, .42), (-.86, -.1, .56), (-.8, 0, .6)], .003, 'cblack', .03, 6)

@model('galley_dishwasher', 'Dishwasher', GROUP)
def galley_dishwasher():
    feet((-.28, .28), (-.28, .28), .14)
    with part('Base cabinet', 'Holds the pumps and the water tank.', (0, 0, 0), 9): shell(-.33, .33, -.34, .34, .14, .74, 'stainless', .01, 'f')
    with part('Front panel', 'Comes off for repairs.', (0, -.8, -.1), 3): bx(-.33, .33, -.35, -.34, .14, .6, 'stainless', .004); [bolt((x, -.35, z), '-y', .008) for x in (-.29, .29) for z in (.18, .56)]
    with part('Control panel', 'One button starts the wash.', (0, -.55, .02), 2): bx(-.33, .33, -.365, -.34, .605, .74, 'plastic', .005); button((-.22, -.365, .672), '-y', .022, 'lens_g'); decal((-.02, -.366, .672), '-y', .15, .09, 'reading:60/°C'); decal((.18, -.366, .672), '-y', .15, .09, 'reading:85/°C')
    with part('Wash tank', 'The same warm water washes many baskets.', (0, 0, .2), 7): shell(-.3, .3, -.31, .31, .5, .76, 'cavity', .008, 'u'); bx(-.3, .3, -.31, .31, .66, .664, 'glass', 0)
    with part('Tank heater', 'Keeps the washing water hot.', (0, -.05, .38), 6): pipe([(-.2, .3, .54), (-.2, -.2, .54), (.2, -.2, .54), (.2, .3, .54)], .008, 'hot', .06, 10)
    with part('Strainer', 'Holds back scraps before they reach the pump.', (0, 0, .52), 5): shell(-.27, .27, -.28, .28, .7, .73, 'steel', .005, 'ud'); [bx(-.27 + .034 * k, -.255 + .034 * k, -.28, .28, .7, .704, 'steel', 0) for k in range(17)]
    with part('Wash pump', 'Pushes the water through the arms.', (.75, 0, -.05), 5):
        with at(.02, .05, .3): lathe([(0, 0), (0, .07), (.05, .085), (.09, .05), (.09, 0)], 'stainless', (.02, 0, 0), 'x', 32); cx(-.2, .02, .062, 'blue', seg=30); [cx(-.18 + .02 * k, -.175 + .02 * k, .068, 'blue', seg=30) for k in range(9)]; cz(.05, .2, .025, 'gplastic', .07, 0, seg=18)
    with part('Rinse heater', 'Heats the clean water for the last rinse, hotter than the wash.', (-.75, .05, -.05), 5): cz(.18, .46, .09, 'stainless', -.2, .2, seg=32); cz(.46, .49, .05, 'brass', -.2, .2, seg=24); torus((-.2, .2, .3), 'z', .091, .004, 'steel', 32, 6)
    with part('Lower wash arm', 'Turns by the push of its own jets.', (0, 0, .72), 3): bx(-.25, .25, -.02, .02, .775, .79, 'stainless', .004); cz(.74, .8, .025, 'gplastic', seg=20); [cz(.79, .797, .006, 'black', x, 0, seg=10) for x in (-.22, -.15, -.08, .08, .15, .22)]
    with part('Basket with plates', 'Slides in from the side tables.', (-.95, -.1, .35), 1):
        [bx(-.25, .25, y - .005, y + .005, z, z + .008, 'cblue', 0) for y in (-.25, .25) for z in (.82, .9)]; [bx(x - .005, x + .005, -.25, .25, z, z + .008, 'cblue', 0) for x in (-.25, .25) for z in (.82, .9)]; [bx(-.25 + .0625 * k, -.245 + .0625 * k, -.25, .25, .82, .824, 'cblue', 0) for k in range(9)]
        for i in range(7):
            with at(-.18 + .06 * i, 0, .94, ry=12): lathe([(0, 0), (0, .08), (.014, .12), (.018, .12), (.005, .08), (.005, 0)], 'ceramic', (0, 0, 0), 'x', 36, ch=0)
    with part('Upper wash arm', 'Washes from above.', (0, 0, .85), 3): bx(-.25, .25, -.02, .02, 1.2, 1.215, 'stainless', .004); cz(1.19, 1.24, .025, 'gplastic', seg=20); [cz(1.193, 1.2, .006, 'black', x, 0, seg=10) for x in (-.22, -.15, -.08, .08, .15, .22)]
    with part('Riser pipe', 'Leads the water to the upper arm.', (0, .55, .2), 5): pipe([(0, .3, .7), (0, .3, 1.24), (0, 0, 1.24)], .015, 'stainless', .05, 12)
    with part('Hood', 'Lifts up to open the machine. The wash stops when it is lifted.', (0, 0, 1.3), 2): shell(-.33, .33, -.34, .34, .78, 1.28, 'stainless', .008, 'd')
    with part('Hood handle', 'Balanced by springs, so it lifts easily.', (0, -.35, 1.3), 1): pipe([(-.36, .1, .95), (-.36, -.42, .95), (.36, -.42, .95), (.36, .1, .95)], .012, 'steel', .05, 12); [cx(s * .345 - .02, s * .345 + .02, .02, 'dark', y=.1, z=.95, seg=16) for s in (-1, 1)]
    with part('Spring posts', 'Carry the hood.', (0, .6, .1), 6): [bx(x - .025, x + .025, .345, .395, .3, 1.4, 'stainless', .004) for x in (-.24, .24)]; [pipe(helix((x, .37, .5), 'z', .014, .012, 30, 8), .002, 'steel', 0, 5) for x in (-.24, .24)]
    with part('Water and drain', 'Hot fresh water in, dirty water out.', (0, .8, -.2), 7): pipe([(-.2, .2, .2), (-.2, .4, .2), (-.2, .4, .05)], .01, 'copper', .03, 10); pipe([(.15, .2, .48), (.15, .4, .42), (.15, .4, .02)], .022, 'gplastic', .05, 12)

@model('washing_machine', 'Washing machine', GROUP)
def washing_machine():
    c = (0, 0, .68)
    with part('Base frame', 'Bolted to the deck. A washing machine shakes hard when it spins.', (0, 0, -.35), 9): [bx(-.4, .4, y - .03, y + .03, 0, .08, 'dark', .004) for y in (-.34, .34)]; [bx(x - .03, x + .03, -.34, .34, 0, .08, 'dark', .004) for x in (-.37, .37)]; [bolt((x, y, .08), 'z', .012) for x in (-.37, .37) for y in (-.34, .34)]
    with part('Side and top panels', 'Stainless steel.', (0, 0, .95), 8): shell(-.4, .4, -.38, .4, .08, 1.2, 'stainless', .008, 'fbd')
    with part('Front panel', 'With the round opening for the door.', (0, -.48, 0), 4): prism(rect(.8, .98, 0, .57), -.39, -.38, 'stainless', 'y', [circ(.225, 40, 0, .68)])
    with part('Outer tub', 'Holds the water.', (0, 0, 0), 9): lathe([(-.28, .235), (-.28, .315), (.26, .315), (.26, 0), (.25, 0), (.25, .305), (-.27, .305), (-.27, .235)], 'cavity', c, 'y', 56); [torus((0, y, .68), 'y', .316, .006, 'steel', 56, 6) for y in (-.2, .0, .2)]
    with part('Drum', 'Full of holes, so that the water flies out when it spins.', (0, -1.2, 0), 5):
        lathe([(-.26, .22), (-.26, .285), (.23, .285), (.23, 0), (.222, 0), (.222, .279), (-.253, .279), (-.253, .22)], 'stainless', c, 'y', 56)
        for i in range(24):
            for k in range(6): a = 2 * PI * (i + .5 * (k % 2)) / 24; cyl((.2845 * math.cos(a), -.2 + .075 * k, .68 + .2845 * math.sin(a)), (.2865 * math.cos(a), -.2 + .075 * k, .68 + .2865 * math.sin(a)), .009, 'black', seg=8, ch=0)
        for i in range(3):
            with at(0, 0, .68, ry=120 * i + 30): prism([(-.04, -.28), (.04, -.28), (0, -.2)], -.24, .2, 'stainless', 'y')
    with part('Bearing housing', 'Carries the heavy drum on one side only.', (0, .45, 0), 6): lathe([(0, .03), (0, .17), (.015, .17), (.04, .07), (.12, .065), (.12, .03)], 'castgrey', (0, .262, .68), 'y', 40); [cyl((.06 * math.cos(a), .285, .68 + .06 * math.sin(a)), (.2 * math.cos(a), .272, .68 + .2 * math.sin(a)), .014, 'castgrey', seg=8) for a in [PI * k / 3 for k in range(6)]]
    with part('Drum shaft and pulley', 'The big wheel turns the drum.', (0, .85, 0), 5): cy(.2, .44, .025, 'machined', 0, .68, seg=20); lathe([(0, .17), (0, .19), (.03, .19), (.03, .17)], 'alu', (0, .4, .68), 'y', 48); cy(.4, .43, .045, 'alu', 0, .68, seg=24); [cyl((.04 * math.cos(a), .415, .68 + .04 * math.sin(a)), (.175 * math.cos(a), .415, .68 + .175 * math.sin(a)), .01, 'alu', seg=8) for a in [2 * PI * k / 5 for k in range(5)]]
    with part('Motor', 'Slow for washing, fast for spinning.', (.25, .8, -.1), 6): cy(.12, .36, .075, 'dark', .18, .2, seg=32); [cy(.14 + .025 * k, .146 + .025 * k, .081, 'dark', .18, .2, seg=32) for k in range(8)]; cy(.36, .44, .022, 'alu', .18, .2, seg=20); bx(.1, .26, .16, .32, .1, .125, 'dsteel', .003)
    with part('Belt', 'Drives the drum from the motor.', (0, 1.15, 0), 4):
        a = math.atan2(.2 - .68, .18); L = math.hypot(.18, .48); b = math.acos((.19 - .024) / L); pts = []
        for i in range(25): t = a + b + (2 * PI - 2 * b) * i / 24; pts.append((.192 * math.cos(t), .415, .68 + .192 * math.sin(t)))
        for i in range(9): t = a - b + 2 * b * i / 8; pts.append((.18 + .025 * math.cos(t), .415, .2 + .025 * math.sin(t)))
        sweep(pts, rect(.006, .022), 'rubber', True, up=(0, 1, 0))
    with part('Springs and dampers', 'Let the tub shake without shaking the ship.', (0, .1, .6), 7): [pipe(helix((s * .26, 0, .93), (s * .25, 0, 1), .016, .012, 14, 8), .003, 'steel', 0, 6) for s in (-1, 1)]; [cyl((s * .2, 0, .4), (s * .32, 0, .1), .014, 'dark', seg=12) for s in (-1, 1)]
    with part('Door seal', 'Rubber bellows between the tub and the front.', (0, -.75, 0), 3): lathe([(0, .222), (0, .235), (.03, .23), (.05, .238), (.09, .232), (.09, .222), (.05, .226), (.03, .219)], 'rubber', (0, -.375, .68), 'y', 48)
    with part('Door', 'Locked while there is water in the tub.', (-.12, -1.75, 0), 1): torus((0, -.41, .68), 'y', .225, .028, 'stainless', 48, 12); lathe([(0, 0), (0, .2), (.02, .2), (.09, .15), (.1, 0), (.09, 0), (.08, .14), (.012, .19), (.012, 0)], 'glass', (0, -.41, .68), 'y', 44, ch=0); bx(.215, .275, -.45, -.41, .63, .73, 'black', .008); bx(-.29, -.24, -.425, -.39, .6, .76, 'steel', .005)
    with part('Control panel', 'Programme, temperature and speed.', (0, -.65, .25), 2): bx(-.4, .4, -.4, -.375, 1.065, 1.2, 'plastic', .006); decal((.0, -.401, 1.135), '-y', .16, .1, 'reading:60/°C'); cy(-.43, -.4, .035, 'stainless', .22, 1.13, seg=28); [button((x, -.4, 1.13), '-y', .012, c) for x, c in ((.31, 'lens_g'), (.355, 'cred'))]
    with part('Soap drawer', 'Three boxes: before the wash, wash and softener.', (-.25, -.95, .3), 1): bx(-.38, -.13, -.408, -.4, 1.085, 1.18, 'gplastic', .004); shell(-.37, -.14, -.4, -.12, 1.09, 1.17, 'gplastic', .004, 'uf'); [bx(x, x + .004, -.4, -.12, 1.09, 1.165, 'gplastic', 0) for x in (-.295, -.215)]
    with part('Water valves', 'Hot and cold.', (-.3, .75, .35), 6): [cy(.36, .45, .016, 'brass', x, 1.1, seg=14) for x in (-.28, -.18)]; [bx(x - .02, x + .02, .3, .36, 1.08, 1.14, c, .004) for x, c in ((-.28, 'cred'), (-.18, 'cblue'))]
    with part('Drain valve', 'Opens to let the dirty water run away.', (-.25, .5, -.2), 7): pipe([(0, .1, .37), (0, .1, .22), (-.15, .3, .16), (-.15, .5, .16)], .03, 'gplastic', .06, 14); bx(-.05, .05, .05, .15, .25, .33, 'dark', .005)

@model('tumble_dryer', 'Tumble dryer', GROUP)
def tumble_dryer():
    c = (0, 0, .74)
    with part('Base', 'Bolted to the deck.', (0, 0, -.4), 9): bx(-.4, .4, -.38, .4, 0, .06, 'dark', .005); [bolt((x, y, .06), 'z', .01) for x in (-.36, .36) for y in (-.34, .36)]
    with part('Side and top panels', 'White enamel on steel.', (0, 0, .95), 8): shell(-.4, .4, -.38, .4, .06, 1.24, 'wplastic', .008, 'fbd')
    with part('Front panel', 'With the big round opening.', (0, -.45, 0), 4): prism(rect(.8, .8, 0, .7), -.39, -.38, 'wplastic', 'y', [circ(.24, 40, 0, .74)]); [bx(s * .33 - .07, s * .33 + .07, -.39, -.38, .06, .3, 'wplastic', 0) for s in (-1, 1)]
    with part('Drum', 'Turns slowly, so that the clothes keep falling through the warm air.', (0, -1.15, 0), 6):
        lathe([(-.33, .25), (-.33, .33), (.25, .33), (.25, 0), (.244, 0), (.244, .324), (-.324, .324), (-.324, .25)], 'stainless', c, 'y', 56)
        for i in range(3):
            with at(0, 0, .74, ry=120 * i + 20): prism([(-.045, -.325), (.045, -.325), (0, -.235)], -.31, .22, 'stainless', 'y')
        for r in (.08, .14, .2): [cy(.238, .25, .008, 'black', r * math.cos(a), .74 + r * math.sin(a), seg=8, ch=0) for a in [2 * PI * k / int(r * 110) for k in range(int(r * 110))]]
    with part('Drum rollers', 'Carry the drum.', order=7, inst=[(x, y, 0) for x in (-.2, .2) for y in (-.25, .15)], exi=lambda i: (0, 0, -.18)): cy(-.02, .02, .035, 'rubber', 0, .445, seg=24); cy(-.035, .035, .008, 'steel', 0, .445, seg=10); bx(-.03, .03, -.03, .03, .06, .42, 'galv', .003)
    with part('Heater', 'Warms the air before it enters the drum.', (0, .62, .1), 5): shell(-.24, .24, .27, .36, .62, .86, 'galv', .005, 'f'); [pipe(helix((-.2, .31, .66 + .05 * k), 'x', .014, .012, 33, 8), .002, 'hot', 0, 5) for k in range(4)]
    with part('Heat guards', 'Switch the heater off when the air gets too hot.', (.15, .95, .15), 4): [cy(.36, .375, .02, 'ceramic', x, .92, seg=20) for x in (-.06, .06)]; [bx(x - .012, x + .012, .375, .385, .915, .925, 'copper', 0) for x in (-.06, .06)]
    with part('Fan', 'Pulls the damp air out of the drum.', (-.55, .1, -.05), 5): lathe([(0, 0), (0, .1), (.09, .1), (.09, 0)], 'galv', (-.2, -.05, .2), 'y', 32); bx(-.3, -.2, -.05, .04, .2, .32, 'galv', .004)
    with part('Motor', 'Turns the drum and the fan together.', (.55, .1, -.05), 5): cy(-.1, .1, .07, 'dark', .16, .18, seg=32); cy(-.24, -.1, .012, 'steel', .16, .18, seg=12); cy(-.24, -.21, .025, 'alu', .16, .18, seg=20)
    with part('Belt', 'Runs round the whole drum.', (0, -.7, 0), 5):
        a = math.atan2(.18 - .74, .16); L = math.hypot(.16, .56); b = math.acos((.332 - .027) / L); pts = []
        for i in range(29): t = a + b + (2 * PI - 2 * b) * i / 28; pts.append((.333 * math.cos(t), -.225, .74 + .333 * math.sin(t)))
        for i in range(9): t = a - b + 2 * b * i / 8; pts.append((.16 + .027 * math.cos(t), -.225, .18 + .027 * math.sin(t)))
        sweep(pts, rect(.005, .02), 'rubber', True, up=(0, 1, 0))
    with part('Fluff filter', 'Catches the fluff. Cleaned after every load, because dry fluff burns easily.', (0, -.85, -.2), 2): bx(-.26, .26, -.41, -.39, .1, .29, 'gplastic', .006); bx(-.24, .24, -.39, -.1, .12, .126, 'steel', 0); [bx(-.24 + .03 * k, -.238 + .03 * k, -.39, -.1, .126, .16, 'steel', 0) for k in range(17)]; bx(-.06, .06, -.425, -.41, .18, .2, 'black', .004)
    with part('Door', 'The drum stops when it opens.', (-.12, -1.7, 0), 1): torus((0, -.41, .74), 'y', .24, .026, 'gplastic', 48, 12); lathe([(0, 0), (0, .22), (.02, .22), (.05, .17), (.055, 0), (.045, 0), (.04, .16), (.012, .21), (.012, 0)], 'glass', (0, -.41, .74), 'y', 44, ch=0); bx(.23, .285, -.45, -.41, .69, .79, 'black', .008)
    with part('Control panel', 'Time and heat.', (0, -.65, .22), 2): bx(-.4, .4, -.4, -.375, 1.105, 1.24, 'plastic', .006); decal((-.05, -.401, 1.17), '-y', .16, .1, 'reading:40/min'); cy(-.43, -.4, .035, 'stainless', .16, 1.17, seg=28); [button((x, -.4, 1.17), '-y', .012, m) for x, m in ((.28, 'lens_g'), (.34, 'cred'))]
    with part('Exhaust duct', 'Leads the damp air out of the ship.', (0, .75, .3), 6): lathe([(0, .055), (0, .06), (.12, .06), (.12, .055)], 'galv', (-.2, .4, .2), 'y', 28); pipe([(-.2, .5, .2), (-.2, .62, .2), (-.2, .62, .9)], .058, 'alu', .1, 20); [torus((-.2, .62, .36 + .05 * k), 'z', .059, .004, 'alu', 28, 6) for k in range(10)]

@model('passenger_lift', 'Lift', GROUP)
def passenger_lift():
    B, D0 = .62, .62
    with part('Pit buffers', 'Rubber and springs that catch the car if it comes down too far.', (0, 0, -.6), 9): [cz(.0, .05, .07, 'dark', x, 0, seg=24) for x in (-.3, .3)]; [pipe(helix((x, 0, .05), 'z', .045, .035, 5, 14), .007, 'steel', 0, 8) for x in (-.3, .3)]; [cz(.22, .25, .06, 'rubber', x, 0, seg=24) for x in (-.3, .3)]
    with part('Guide rails', 'Keep the car straight when the ship rolls.', order=9, inst=[(-.75, 0, 0), (.75, 0, 0)], exi=lambda i: ((-.45, 0, 0), (.45, 0, 0))[i]):
        prism([(-.045, -.006), (.045, -.006), (.045, .006), (.006, .006), (.006, .05), (-.006, .05), (-.006, .006), (-.045, .006)], 0, 4.4, 'machined', 'z', ch=.001)
    with part('Car floor', 'Steel with a hard-wearing cover.', (0, 0, -.35), 6): bx(-B, B, -D0, D0, .35, .43, 'dsteel', .004); bx(-B + .02, B - .02, -D0 + .02, D0 - .02, .43, .436, 'lblue', 0)
    with part('Car walls', 'Steel, with a hand rail.', (0, .85, 0), 5): bx(-B, -B + .02, -D0, D0, .436, 2.55, 'cream', .003); bx(B - .02, B, -D0, D0, .436, 2.55, 'cream', .003); bx(-B, B, D0 - .02, D0, .436, 2.55, 'cream', .003); pipe([(-.5, D0 - .02, 1.35), (-.5, D0 - .08, 1.35), (.5, D0 - .08, 1.35), (.5, D0 - .02, 1.35)], .016, 'steel', .03, 12); bx(-.4, .4, D0 - .024, D0 - .02, 1.5, 2.25, 'silver', 0)
    with part('Car roof', 'With the light.', (0, 0, .5), 4): prism(rect(B * 2, D0 * 2), 2.55, 2.6, 'lgrey', 'z', [rect(.5, .5, .25, .2)]); bx(-.45, -.05, -.4, .4, 2.535, 2.55, 'lens_w', .003)
    with part('Escape hatch', 'The way out through the roof if the lift stops between two decks.', (.1, .1, 1.0), 3): bx(-.02, .52, -.07, .47, 2.6, 2.625, 'yellow', .005); bx(.2, .3, .38, .41, 2.625, 2.65, 'steel', .004); [cx(.0 + .4 * k, .1 + .4 * k, .01, 'steel', y=-.07, z=2.62, seg=10) for k in (0, 1)]
    with part('Car doors', 'Two sliding halves. A light beam opens them again if somebody is in the way.', order=3, inst=[(-.21, 0, 0), (.21, 0, 0)], exi=lambda i: ((-.5, -.75, 0), (.5, -.75, 0))[i]): bx(-.2, .2, -D0 - .035, -D0 - .01, .44, 2.45, 'stainless', .004)
    with part('Car front', 'Frame of the opening.', (0, -.35, 0), 5): bx(-B, -.42, -D0, -D0 + .02, .436, 2.55, 'cream', .003); bx(.42, B, -D0, -D0 + .02, .436, 2.55, 'cream', .003); bx(-.42, .42, -D0, -D0 + .02, 2.45, 2.55, 'cream', .003)
    with part('Door motor', 'Moves both halves with one belt.', (0, -.85, .55), 3): bx(-.6, .6, -D0 - .05, -D0 - .02, 2.5, 2.62, 'galv', .003); cy(-D0 - .1, -D0 - .05, .04, 'dark', .4, 2.56, seg=20); [cy(-D0 - .07, -D0 - .05, .035, 'alu', x, 2.56, seg=20) for x in (-.5, .5)]; [bx(-.5, .5, -D0 - .065, -D0 - .06, z, z + .004, 'rubber', 0) for z in (2.524, 2.592)]
    with part('Car panel', 'A button for each deck, an alarm button and a telephone.', (.95, -.35, 0), 2):
        bx(.585, .6, -.45, -.25, 1.05, 1.75, 'stainless', .003); [cx(.575, .586, .016, 'lens_w' if k != 5 else 'lens_a', y=-.39 + .08 * (k % 2), z=1.25 + .07 * (k // 2), seg=16) for k in range(9)]; cx(.572, .586, .02, 'cred', y=-.35, z=1.14, seg=18); decal((.585, -.35, 1.66), '-x', .14, .09, 'dark:DECK 5')
    with part('Car frame', 'The strong frame that hangs on the ropes.', (0, 0, .25), 7): [bx(s * .66 - .025, s * .66 + .025, -.06, .06, .28, 2.75, 'yellow', .004) for s in (-1, 1)]; bx(-.69, .69, -.06, .06, 2.7, 2.82, 'yellow', .004); bx(-.69, .69, -.06, .06, .24, .35, 'yellow', .004)
    with part('Safety gear', 'Wedges that grip the rails and stop the car if it goes too fast.', order=6, inst=[(-.715, 0, 0), (.715, 0, 0)], exi=lambda i: ((-.3, -.2, -.2), (.3, -.2, -.2))[i]): bx(-.03, .03, -.07, .07, .14, .27, 'cred', .005); prism([(-.05, .15), (-.012, .15), (-.012, .26), (-.03, .26)], -.02, .02, 'machined', 'x')
    with part('Guide shoes', 'Slide or roll on the rails.', order=5, inst=[(s * .72, 0, z) for s in (-1, 1) for z in (.42, 2.86)], exi=lambda i: ((-.25, -.4, 0), (-.25, -.4, 0), (.25, -.4, 0), (.25, -.4, 0))[i]): bx(-.03, .03, -.05, .05, -.04, .04, 'dark', .004); [cx(-.012, .012, .03, 'rubber', y=y, z=0, seg=20) for y in (-.07, .07)]
    with part('Ropes', 'Several steel ropes share the load.', (0, .1, .75), 2): [cz(2.82, 4.35, .006, 'steel', x, -.02, seg=8) for x in (-.05, -.025, 0, .025, .05)]; [cz(1.7, 4.3, .006, 'steel', x, .82, seg=8) for x in (-.05, -.025, 0, .025, .05)]
    with part('Counterweight', 'Balances the car, so the motor has little to lift.', (0, 1.25, 0), 6): [bx(x - .025, x + .025, .77, .87, .5, 1.7, 'dsteel', .004) for x in (-.4, .4)]; [bx(-.375, .375, .775, .865, .55 + .1 * k, .64 + .1 * k, 'castdark', .005) for k in range(10)]; bx(-.42, .42, .77, .87, 1.6, 1.7, 'dsteel', .004)
    with part('Lift machine', 'An electric motor with a brake. The brake holds when the power fails.', (0, 0, 1.3), 1): bx(-.5, .5, -.2, 1.0, 4.3, 4.36, 'dark', .005); cx(-.42, -.12, .16, 'blue', y=.4, z=4.62, seg=40); [cx(-.4 + .03 * k, -.392 + .03 * k, .17, 'blue', y=.4, z=4.62, seg=40) for k in range(9)]; bx(-.4, -.14, .28, .52, 4.36, 4.5, 'blue', .006); cx(.12, .2, .17, 'castgrey', y=.4, z=4.62, seg=40); bx(.1, .24, .3, .5, 4.36, 4.55, 'castgrey', .006)
    with part('Driving wheel', 'The ropes lie in its grooves. Friction moves the car.', (.1, -.55, 1.45), 0): cx(-.09, .09, .3, 'castgreen', y=.4, z=4.62, seg=56); [torus((x, .4, 4.62), 'x', .3, .008, 'dsteel', 56, 6) for x in (-.05, -.025, 0, .025, .05)]
    with part('Speed guard', 'Turns with the car. When it turns too fast, it pulls the safety gear.', (.75, 0, 1.1), 1): cy(-.02, .02, .13, 'castred', .62, 4.5, seg=36); cz(.3, 4.5, .004, 'steel', .5, 0, seg=6); cz(.3, 4.5, .004, 'steel', .74, .0, seg=6); bx(.58, .66, -.05, .05, 4.3, 4.42, 'dark', .004)

@model('air_handling_unit', 'Air handling unit', GROUP)
def air_handling_unit():
    X = [-2.1, -1.5, -1.05, -.35, .35, 2.1]; Y0, Y1, Z0, Z1 = -.6, .6, .16, 1.46
    with part('Base frame', 'Steel beams on rubber feet.', (0, 0, -.45), 9): [bx(-2.12, 2.12, y - .04, y + .04, .06, .16, 'dark', .004) for y in (-.56, .56)]; [bx(x - .04, x + .04, -.56, .56, .06, .16, 'dark', .004) for x in (-2.08, -.7, .7, 2.08)]; [anti_vib((x, y, 0), .04, .06) for x in (-1.9, 0, 1.9) for y in (-.56, .56)]
    with part('Corner posts', 'Aluminium frame.', (0, 0, 0), 9):
        for y in (Y0, Y1):
            for z in (Z0, Z1): bx(X[0], X[-1], y - .02, y + .02, z - .02, z + .02, 'alu', .003)
            for x in X: bx(x - .02, x + .02, y - .02, y + .02, Z0, Z1, 'alu', .003)
        for x in X: [bx(x - .02, x + .02, Y0, Y1, z - .02, z + .02, 'alu', .003) for z in (Z0, Z1)]
    with part('Front panels', 'Foam between two sheets keeps the cold in and the noise down.', (0, -1.1, 0), 1):
        for a, b in zip(X, X[1:]): bx(a + .03, b - .03, Y0 - .025, Y0, Z0 + .03, Z1 - .03, 'lgrey', .006); [bx(b - .11, b - .08, Y0 - .045, Y0 - .025, z, z + .1, 'black', .005) for z in (.45, 1.1)] if b - a > .5 else None
        decal((1.3, Y0 - .0255, 1.0), '-y', .5, .16, 'text:SUPPLY FAN'); decal((-1.8, Y0 - .0255, 1.0), '-y', .42, .13, 'text:AIR IN')
    with part('Top panels', 'Lifted off for big repairs.', (0, 0, .95), 2): [bx(a + .03, b - .03, Y0 + .03, Y1 - .03, Z1, Z1 + .025, 'lgrey', .006) for a, b in list(zip(X, X[1:]))[1:4]]; bx(.38, 1.35, Y0 + .03, Y1 - .03, Z1, Z1 + .025, 'lgrey', .006)
    with part('Back panels', 'Closed side.', (0, .9, 0), 3): [bx(a + .03, b - .03, Y1, Y1 + .025, Z0 + .03, Z1 - .03, 'lgrey', .006) for a, b in zip(X, X[1:])]
    with part('Fresh air damper', 'Sets how much outside air is mixed with the air that comes back from the cabins. It closes in a fire.', (-.95, 0, 0), 4): prism(rect(1.1, 1.2, 0, .81), X[0] - .06, X[0] - .02, 'galv', 'x', [rect(1.0, 1.1, 0, .81)]); [box((X[0] - .04, 0, .37 + .22 * k), (.012, .98, .17), 'galv', .003) for k in range(5)]; bx(X[0] - .1, X[0] - .02, Y0 + .02, Y0 + .12, .7, .9, 'orange', .005)
    with part('Return air opening', 'Air from the cabins comes back here.', (-.2, .3, 1.35), 3): prism(rect(.52, .8, -1.8, 0), Z1, Z1 + .18, 'galv', 'z', [rect(.46, .74, -1.8, 0)])
    with part('Filters', 'Bags that catch dust and fluff.', order=5, inst=[(0, -.29, 0), (0, .29, 0)], exi=lambda i: (0, -1.75, .1)): prism(rect(.54, 1.2, 0, .81), -1.48, -1.45, 'galv', 'x', [rect(.48, 1.14, 0, .81)]); [prism([(-1.45, .27), (-1.1, .3), (-1.08, .81), (-1.1, 1.32), (-1.45, 1.35)], -.2 + .1 * k - .03, -.2 + .1 * k + .03, 'lagging', 'y') for k in range(5)]
    with part('Cooling coil', 'Cold liquid in the pipes cools and dries the air.', (0, 1.6, .1), 5):
        for i in range(44): y = -.54 + 1.08 * i / 43; bx(-1.0, -.75, y - .004, y + .004, .3, 1.36, 'fin', 0)
        [cy(-.58, .58, .012, 'copper', x, .36 + .105 * k, seg=10) for x in (-.93, -.82) for k in range(10)]; [cz(.3, 1.36, .025, 'copper', x, .57, seg=16) for x in (-.93, -.82)]
    with part('Drip tray', 'The water that drops out of the air runs away here.', (0, -.35, -.75), 6): shell(-1.03, -.45, -.56, .56, .19, .25, 'stainless', .006, 'u'); pipe([(-.7, -.5, .2), (-.7, -.5, .1), (-.7, -.72, .1), (-.7, -.72, .02)], .016, 'stainless', .04, 12)
    with part('Drop catcher', 'Bent plates stop drops from flying into the fan.', (0, -1.6, .15), 5): [sweep([(-.68, y, .8), (-.62, y + .025, .8), (-.56, y - .015, .8), (-.5, y + .01, .8)], rect(1.05, .004), 'gplastic', up=(0, 0, 1)) for y in [-.5 + .1 * k for k in range(11)]]
    with part('Heating coil', 'Steam or hot water warms the air in cold seas.', (0, 1.6, .1), 5):
        for i in range(30): y = -.54 + 1.08 * i / 29; bx(-.27, -.13, y - .004, y + .004, .3, 1.36, 'copper', 0)
        [cy(-.58, .58, .012, 'copper', -.2, .4 + .18 * k, seg=10) for k in range(6)]; [flange((-.2, .64, z), 'y', .05, 'steel', .012, 4) for z in (.36, 1.3)]
    with part('Steam pipe', 'Adds a little steam, because heated air is too dry.', (0, -1.6, .1), 4): cy(-.5, .5, .02, 'stainless', .12, .8, seg=16); [ball((.142, -.42 + .12 * k, .8), .008, 'black', 8) for k in range(8)]; pipe([(.12, .5, .8), (.12, .72, .8), (.12, .72, .5)], .016, 'stainless', .05, 12)
    with part('Fan housing', 'Turns the air and pushes it into the ducts.', (0, 0, .35), 6):
        o = (1.45, .05, .78); P = []
        for i in range(37): t = 2 * PI * i / 36; r = .36 + .13 * i / 36; P.append((o[0] + r * math.cos(t), o[2] - r * math.sin(t)))
        P += [(1.94, 1.44), (1.62, 1.44), (1.62, 1.1)]
        [prism(P, y, y + .008, 'galv', 'y', [circ(.24, 36, o[0], o[2])], ch=0) for y in (-.25, .33)]; [sweep([(P[i][0], -.25, P[i][1]), (P[i][0], .338, P[i][1])], rect(.075, .006), 'galv', up=(P[i + 1][0] - P[i][0], 0, P[i + 1][1] - P[i][1])) for i in range(37)]
    with part('Fan wheel', 'Pulls the air in at the sides and throws it out.', (0, -1.7, .1), 4):
        o = (1.45, .05, .78)
        for y in (-.2, .04, .28): lathe([(0, .27 if y != .04 else .04), (0, .33), (.008, .33), (.008, .27 if y != .04 else .04)], 'galv', (o[0], y, o[2]), 'y', 44)
        for i in range(24): a = 2 * PI * i / 24; [sweep([(o[0] + r * math.cos(a), -.2, o[2] + r * math.sin(a)), (o[0] + r * math.cos(a), .285, o[2] + r * math.sin(a))], rect(.05, .003), 'galv', up=(math.cos(a + .6), 0, math.sin(a + .6))) for r in (.3,)]
        cy(-.42, .5, .022, 'machined', o[0], o[2], seg=18)
    with part('Belt drive', 'Two pulleys set the speed of the fan.', (0, -1.35, .1), 3): cy(-.46, -.4, .13, 'castdark', 1.45, .78, seg=36); cy(-.46, -.4, .07, 'castdark', .72, .45, seg=30); a = math.atan2(.33, .73); [cyl((1.45 - .13 * s * math.sin(a + s * .075), -.43 + d, .78 + .13 * s * math.cos(a + s * .075)), (.72 - .07 * s * math.sin(a + s * .075), -.43 + d, .45 + .07 * s * math.cos(a + s * .075)), .008, 'rubber', seg=8) for s in (-1, 1) for d in (-.013, .013)]
    with part('Fan motor', 'Driven at different speeds to save power.', (0, 1.35, 0), 5): cy(-.36, .05, .14, 'blue', .72, .45, seg=40); [cy(-.33 + .04 * k, -.32 + .04 * k, .152, 'blue', .72, .45, seg=40) for k in range(9)]; cy(-.42, -.36, .02, 'machined', .72, .45, seg=16); bx(.6, .84, -.3, 0, .2, .33, 'blue', .006); bx(.66, .78, -.2, -.05, .59, .68, 'blue', .005)
    with part('Outlet', 'Ducts lead from here to every cabin.', (.2, 0, 1.35), 3): prism(rect(.4, .66, 1.78, .04), Z1, Z1 + .25, 'galv', 'z', [rect(.35, .61, 1.78, .04)]); bx(1.4, 1.56, Y0 + .03, Y1 - .03, Z1, Z1 + .025, 'lgrey', .006)
    with part('Pressure gauge', 'A growing difference across the filter means that it is dirty.', (-.1, -1.4, .05), 0): cy(Y0 - .06, Y0 - .025, .06, 'black', -1.28, 1.15, seg=30); disc((-1.28, Y0 - .06, 1.15), '-y', .052, 'gauge')
