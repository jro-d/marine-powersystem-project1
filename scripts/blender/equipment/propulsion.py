"""Main engine, shaft generator, propeller and shaft, bow thruster, steering gear and the diesel generating sets."""
from common import *

@model('main_engine', 'Two-stroke main engine', 'Propulsion')
def main_engine():
    N, P = 8, 1.36; X = [(i - 3.5) * P for i in range(N)]; ZC = 3.35; R = 1.45; ROD = 2.9; TH = [0, 180, 90, 270, 45, 225, 315, 135]
    x0, x1 = X[0] - P / 2, X[-1] + P / 2; run = -15; S.spread = .72   # running gear is exploded to the front
    pin = lambda i: (R * math.sin(math.radians(TH[i])), R * math.cos(math.radians(TH[i])))
    cross = lambda i: pin(i)[1] + math.sqrt(ROD ** 2 - pin(i)[0] ** 2)
    with part('Bedplate', 'Welded base of the engine. It carries the main bearings and passes the propeller thrust and the engine weight to the ship.', (0, 0, -3.1), 9):
        for s in (-1, 1):
            prism([(s * 2.0, .55), (s * 2.9, .55), (s * 2.9, 1.0), (s * 2.75, 1.1), (s * 2.55, 3.15), (s * 2.9, 3.25), (s * 2.9, 3.4), (s * 1.9, 3.4), (s * 1.9, 3.2), (s * 2.0, 1.1)], x0 - .55, x1 + .55, 'seagreen', 'x', ch=.02)
            for i in range(N + 1): x = x0 + i * P; prism([(s * 2.75, 1.0), (s * 3.0, 1.0), (s * 3.0, 1.1), (s * 2.68, 2.9)], x - .03, x + .03, 'seagreen', 'x', ch=.004)
            for i in range(17): bolt((x0 - .3 + i * .715, s * 2.95 - s * .1, 1.0), 'z', .06)
        for i in range(N + 1):
            x = x0 + i * P
            prism([(-2.0, .6), (2.0, .6), (2.0, 3.2), (.85, 3.2)] + circ(.5, 16, 0, ZC, 0, -180)[::1] + [(-.85, 3.2), (-2.0, 3.2)], x - .17, x + .17, 'castseagreen', 'x', [circ(.32, 20, -1.25, 1.7), circ(.32, 20, 1.25, 1.7)], ch=.015)
        bx(x0 - .5, x1 + .5, -2.0, 2.0, .55, .62, 'seagreen')
        for s in (-1, 1): bead([(x0 - .5, s * 2.9, 1.01), (x1 + .5, s * 2.9, 1.01)], .02, 'seagreen'); bead([(x0 - .5, s * 2.62, 3.17), (x1 + .5, s * 2.62, 3.17)], .018, 'seagreen'); [cutwheel((x, s * 2.665, 2.1), (0, s, .1), .26, 8, 'seagreen') for x in X[1::2]]
        nameplate((x0 + P * .5, -2.72, 1.75), (0, -1, .1), .9, .6)
    with part('Oil pan', 'Collects the lubricating oil that drains from the bearings.', (0, 0, -5.2), 8):
        prism([(-2.0, .5), (2.0, .5), (1.1, -.05), (-1.1, -.05)], x0 - .5, x1 + .5, 'seagreen', 'x', ch=.02)
        for x in X[::2]: cz(-.3, -.05, .16, 'seagreen', x)
    with part('Holding-down bolts and chocks', 'Fasten the bedplate to the ship and keep it level.', (0, 0, -6.9), 7):
        for s in (-1, 1):
            for i in range(12): x = x0 - .2 + i * 1.03; bx(x - .16, x + .16, s * 2.75 - .13, s * 2.75 + .13, .47, .55, 'steel'); cz(-.15, .47, .04, 'dsteel', x, s * 2.75, seg=12); bolt((x, s * 2.75, -.15), '-z', .05, 'dsteel')
    for lab, a, b, e in (('Main bearing shells', 92, 268, (0, 0, -1.7)), ('Main bearing shells, upper halves', -88, 88, (0, run, 2.1))):
      with part(lab, 'White-metal lined shells. The crankshaft floats on a film of oil inside them.', order=6, inst=[(x0 + i * P, 0, ZC) for i in range(N + 1)], ex=e):
        lathe([(-.19, .43), (-.19, .475), (.19, .475), (.19, .43)], 'dsteel', a0=a, a1=b); lathe([(-.18, .415), (-.18, .43), (.18, .43), (.18, .415)], 'babbitt', a0=a, a1=b, ch=0)
    with part('Main bearing caps', 'Hold the crankshaft down in its bearings against the firing force.', order=5, inst=[(x0 + i * P, 0, ZC) for i in range(N + 1)], ex=(0, run, 3.3)):
        prism([(-.8, -.12)] + circ(.5, 16, 0, 0, 180, 0)[1:-1] + [(.8, -.12), (.8, .25), (.5, .72), (-.5, .72), (-.8, .25)], -.16, .16, 'castseagreen', 'x', ch=.015)
        for s in (-1, 1): cz(.2, .62, .055, 'steel', 0, s * .68, seg=12); bolt((0, s * .68, .62), 'z', .07)
    with part('Crankshaft', 'Turns the up-and-down stroke of the pistons into rotation. It drives the propeller directly, with no gearbox.', (0, run, 0), 6):
        with at(z=ZC):
            for i in range(N + 1): cx(x0 + i * P - .2, x0 + i * P + .2, .41, 'machined', seg=48)
            for i, x in enumerate(X):
                with at(x=x, rx=-TH[i]):
                    for s in (-1, 1): prism([(-.62, -.55), (.62, -.55), (.68, .1), (.56, R + .28), (.3, R + .52), (-.3, R + .52), (-.56, R + .28), (-.68, .1)], s * .22, s * .48, 'castdark', 'x', ch=.02)
                    cx(-.24, .24, .42, 'machined', z=R, seg=48)
            cx(x0 - 1.5, x0 - .2, .43, 'machined', seg=48); cx(x1 + .2, x1 + .75, .4, 'machined', seg=48)
    with part('Thrust bearing', 'Takes the push of the propeller and passes it to the ship through the bedplate.', (-1.5, run, 0), 5):
        with at(x=x0 - .95, z=ZC):
            cx(-.09, .09, 1.0, 'machined', ri=.43, seg=56)
            for s in (-1, 1):
                for i in range(8): lathe([(s * .1, .5), (s * .1, .95), (s * .22, .95), (s * .22, .5)], 'babbitt', a0=45 * i + 3, a1=45 * i + 42, ch=.01)
    with part('Turning wheel', 'Toothed wheel at the aft end. A small turning-gear motor rotates the engine slowly through it for maintenance.', (-4.0, run, 0), 4):
        with at(x=x0 - 1.5, z=ZC):
            n = 96; t = [(r * math.cos(2 * PI * (i + o) / n), r * math.sin(2 * PI * (i + o) / n)) for i in range(n) for o, r in ((-.27, 1.62), (-.15, 1.74), (.15, 1.74), (.27, 1.62))]
            prism(t, -.16, .08, 'dsteel', 'x', [circ(.5, 40)] + [circ(.26, 20, .98 * math.cos(k * PI / 3), .98 * math.sin(k * PI / 3)) for k in range(6)], ch=.008)
            cx(-.42, .1, .62, 'machined', ri=.1, seg=48); bolts((-.42, 0, 0), '-x', .5, 12, .075); 
    with part('Turning gear', 'Electric motor and gearbox that turns the engine slowly when it is stopped.', (-4.5, 3.5, 0), 3):
        with at(x=x0 - 1.55, y=2.35, z=ZC):
            cx(-.2, .2, .24, 'dsteel', seg=24); bx(.2, .7, -.35, .35, -.4, .35, 'castgrey', .03); cx(.7, 1.0, .16, 'blue'); cx(1.0, 1.55, .22, 'blue', seg=28)
            for i in range(20):
                with at(rx=18 * i): bx(1.03, 1.52, -.008, .008, .2, .26, 'blue', 0)
        with at(x=x0 - 1.55, y=2.35, z=ZC): cx(1.55, 1.64, .2, 'plastic', seg=28); bolts((.2, 0, 0), '-x', .29, 8, .02); bx(1.15, 1.4, -.1, .1, .22, .34, 'blue', .012); plug((.45, -.35, .1), '-y', .03)
    with part('Torsional vibration damper', 'Damps the twisting vibration that the firing strokes put into the crankshaft.', (3.4, run, 0), 4):
        with at(x=x1 + .75, z=ZC): cx(0, .32, 1.0, 'castdark', ri=.2, seg=56); cx(.32, .4, .55, 'dsteel', ri=.1); bolts((.32, 0, 0), 'x', .85, 20, .045); bolts((.4, 0, 0), 'x', .4, 8, .06)
    # Each rod stands at its own crank angle, so every cylinder is a piece of its own.
    def rods(i, low=False):
        y, z = pin(i); a = math.degrees(math.asin(y / ROD))
        with at(x=X[i], y=-y, z=ZC + z, rx=-a):
            if low:
                lathe([(-.2, .42), (-.2, .66), (.2, .66), (.2, .42)], 'castgrey', a0=110, a1=250, ch=.02)
                for s in (-1, 1): bx(-.2, .2, s * .64 - .15, s * .64 + .15, -.16, -.03, 'castgrey', .02); cz(-.3, .42, .06, 'steel', 0, s * .7, seg=12); bolt((0, s * .7, .42), 'z', .075); bolt((0, s * .7, -.3), '-z', .075)
                return
            lathe([(-.2, .42), (-.2, .66), (.2, .66), (.2, .42)], 'castgrey', a0=-70, a1=70, ch=.02)
            for s in (-1, 1): bx(-.2, .2, s * .64 - .15, s * .64 + .15, .03, .2, 'castgrey', .02)
            lathe([(.6, 0), (.6, .2), (.85, .19), (ROD - .75, .17), (ROD - .45, .3), (ROD - .45, 0)], 'machined', d='z', seg=36, ch=0)
            bx(-.33, .33, -.42, .42, ROD - .5, ROD - .32, 'castgrey', .02); lathe([(-.36, .32), (-.36, .45), (.36, .45), (.36, .32)], 'castgrey', (0, 0, ROD), a0=95, a1=265, ch=.01)
    with part('Connecting rods', 'Link each crosshead to its crankpin. The lower end turns with the crank, the upper end swings on the crosshead.', (0, run, 2.2), 5):
        for i in range(N): rods(i)
    with part('Crankpin bearing caps', 'The lower halves of the crankpin bearings. Two bolts hold each one to its connecting rod.', (0, run, -2.2), 5):
        for i in range(N): rods(i, True)
    with part('Crossheads and guide shoes', 'Keep the piston rod moving in a straight line. The shoes slide in the frame and take the side force.', (0, run, 4.4), 4):
        for i in range(N):
            with at(x=X[i], z=ZC + cross(i)):
                cx(-.6, .6, .31, 'machined', seg=40); bx(-.24, .24, -.36, .36, .16, .44, 'castgrey', .02)
                for s in (-1, 1): bx(s * .44, s * .6, -.8, .8, -.42, .42, 'castgrey', .02); [bx(s * .44, s * .6, t * .8, t * .84, -.4, .4, 'babbitt', .004) for t in (-1, 1)]
    with part('Pistons and rods', 'The combustion pressure pushes the piston down. The rod carries the force to the crosshead.', (0, 0, 14.6), 3):
        for i in range(N):
            with at(x=X[i], z=ZC + cross(i)):
                cz(.42, .5, .3, 'machined'); cz(.5, 3.0, .15, 'machined', seg=36)
                lathe([(2.95, 0), (2.95, .38), (3.3, .385), (3.3, .395), (3.62, .395), (3.7, .36), (3.74, 0)], 'castdark', d='z', seg=48)
                for k in range(4): cz(3.36 + k * .062, 3.385 + k * .062, .4, 'steel', ri=.36, seg=48, ch=0)
    with part('Frame box', 'Stiff housing between bedplate and cylinders. Its inner guide faces steer the crossheads.', (0, 0, 6.9), 7):
        for i in range(N + 1):
            x = x0 + i * P
            prism([(-2.55, 3.4), (-1.35, 7.85), (1.35, 7.85), (2.55, 3.4), (1.75, 3.4), (1.0, 4.4), (-1.0, 4.4), (-1.75, 3.4)], x - .06, x + .06, 'castseagreen', 'x', ch=.012)
            for s in (-1, 1): bx(x - .13, x + .13, s * .86, s * .98, 4.5, 7.7, 'steel', .008)
        prism(rect(x1 - x0 + .2, 3.2), 7.72, 7.85, 'seagreen', 'z', [circ(.34, 32, x) for x in X], ch=.01)
        for s in (-1, 1):
            bx(x0 - .1, x1 + .1, s * 2.4, s * 2.9, 3.4, 3.52, 'seagreen', .01)
            prism([(s * 1.38, 7.72), (s * 1.46, 7.72), (s * 1.92, 6.05), (s * 1.84, 6.05)], x0, x1, 'seagreen', 'x', ch=.005)
            for i in range(12): bolt((x0 + .3 + i * .93, s * 2.75, 3.52), 'z', .055)
        for s in (-1, 1):
            bead([(x0, s * 1.93, 6.05), (x1, s * 1.93, 6.05)], .016, 'seagreen')
            for i in range(N + 1): x = x0 + i * P; bead([(x + .07, s * 2.53, 3.55), (x + .07, s * 1.4, 7.68)], .014, 'seagreen')
            for x in X: prism([(s * 1.78, 6.55), (s * 1.86, 6.58), (s * 1.62, 7.42), (s * 1.54, 7.4)], x - .4, x + .4, 'seagreen', 'x', ch=.012)
    for s in (-1, 1):
        with part('Crankcase doors, ' + ('front' if s < 0 else 'back'), 'Give access to the crankcase for inspection of the bearings and running gear.', order=1, inst=[(x, 0, 0) for x in X], ex=(0, s * 2.8, 6.9)):
            with at(y=s * 2.2, z=4.78, rx=s * 15.2):
                q = (lambda a, b: (min(s * a, s * b), max(s * a, s * b)))
                y = q(-.03, .05); bx(-.64, .64, y[0], y[1], -1.2, 1.2, 'cream', .02)
                y = q(.05, .09); bx(-.44, .44, y[0], y[1], -1.1, 1.1, 'cream', .015)
                for u in (-.48, .48):
                    for v in (-1.0, -.5, 0, .5, 1.0): bolt((u, s * .05, v), 'y' if s > 0 else '-y', .03)
                cyl((0, s * .09, .35), (0, s * .13, .35), .27, 'castgrey', seg=36); [cyl((0, s * (.13 + .022 * k), .35), (0, s * (.142 + .022 * k), .35), .235, 'castdark', seg=36, ch=0) for k in range(3)]; lathe([(0, 0), (0, .27), (.03, .27), (.055, .2), (.06, 0)], 'red', (0, s * .196, .35), 'y' if s > 0 else '-y', 36, ch=.004); bolts((0, s * .25, .35), 'y' if s > 0 else '-y', .12, 4, .014)
                for u in (-.15, .15): pipe([(u, s * .09, -.5), (u, s * .17, -.5), (u, s * .17, -.75), (u, s * .09, -.75)], .014, 'steel', .02, 8)
    with part('Stay bolts', 'Long bolts that clamp cylinder frame, frame box and bedplate together against the firing force.', (0, 0, 20.7), 6):
        for i in range(N + 1):
            for s in (-1, 1): cz(1.6, 9.35, .065, 'steel', x0 + i * P, s * 1.12, seg=14); cz(9.35, 9.55, .13, 'dsteel', x0 + i * P, s * 1.12, seg=6); cz(9.55, 9.7, .07, 'steel', x0 + i * P, s * 1.12, seg=12)
    with part('Cylinder frame', 'Holds the cylinder liners. The space around them is filled with scavenge air.', (0, 0, 9.6), 6):
        for s in (-1, 1):
            bx(x0 - .1, x1 + .1, s * 1.3 - .06, s * 1.3 + .06, 7.87, 9.3, 'castseagreen', .015)
            for x in X: cy(s * 1.3, s * 1.42, .34, 'cream', x, 8.55, seg=32) if s < 0 else None; bolts((x, -1.42, 8.55), '-y', .28, 8, .03) if s < 0 else None
        for i in range(N + 1): bx(x0 + i * P - .05, x0 + i * P + .05, -1.3, 1.3, 7.87, 9.3, 'castseagreen', .01)
        prism(rect(x1 - x0 + .2, 2.7), 9.28, 9.42, 'seagreen', 'z', [circ(.52, 40, x) for x in X]); prism(rect(x1 - x0 + .2, 2.7), 7.87, 7.97, 'seagreen', 'z', [circ(.34, 32, x) for x in X])
        for i, x in enumerate(X): decal((x, -1.362, 9.12), '-y', .3, .2, f'text:{i + 1}')
        bead([(x0 - .1, -1.36, 7.99), (x1 + .1, -1.36, 7.99)], .015, 'seagreen')
    with part('Piston rod stuffing boxes', 'Seal the rod where it passes from the clean crankcase into the scavenge space.', order=5, inst=[(x, 0, 7.75) for x in X], ex=(0, 0, 14.6)):
        lathe([(0, .16), (0, .3), (.22, .3), (.22, .395), (.3, .395), (.3, .27), (.45, .27), (.45, .16)], 'castgrey', d='z', seg=40, ch=.01); bolts((0, 0, .3), 'z', .34, 10, .022)
    with part('Cylinder liners', 'The pistons slide in these. Scavenge air enters through the ring of slots near the bottom.', order=4, inst=[(x, 0, 8.15) for x in X], ex=(0, 0, 12.4)):
        n = 24; lathe([(.3, .405), (.3, .47), (3.1, .47), (3.1, .405)], 'castgrey', d='z', seg=48); lathe([(2.55, .47), (2.55, .55), (3.1, .55), (3.1, .47)], 'castgrey', d='z', seg=48); cz(-.05, .06, .47, 'castgrey', ri=.405, seg=48)
        for i in range(n): lathe([(.05, .405), (.05, .47), (.31, .47), (.31, .405)], 'castgrey', d='z', a0=15 * i, a1=15 * i + 6.5, ch=0, seg=72)
    with part('Cooling jackets', 'Guide cooling water around the hot top of each liner.', order=3, inst=[(x, 0, 10.35) for x in X], ex=(0, 0, 12.9)):
        lathe([(0, .56), (0, .66), (.72, .66), (.72, .56)], 'castgreen', d='z', seg=44, ch=.015); [torus((0, 0, z), 'z', .66, .018, 'castgreen', 44) for z in (.12, .6)]; cyl((0, -.64, .36), (0, -.78, .36), .09, 'castgreen')
    with part('Cylinder covers', 'Close the top of the cylinder. They hold the exhaust valve and the fuel valves.', order=2, inst=[(x, 0, 11.08) for x in X], ex=(0, 0, 15.6)):
        lathe([(0, .2), (0, .6), (.12, .64), (.55, .64), (.62, .58), (.62, .2)], 'castgrey', d='z', seg=48, ch=.02)
        for i in range(8): a = PI * (i + .5) / 4; cz(-.2, .86, .036, 'steel', .56 * math.cos(a), .56 * math.sin(a), seg=12); cz(.62, .78, .07, 'dsteel', .56 * math.cos(a), .56 * math.sin(a), seg=6)
    with part('Exhaust valves', 'One large valve per cylinder, opened by oil pressure and closed by compressed air.', order=1, inst=[(x, 0, 11.2) for x in X], ex=(0, 0, 17.6)):
        lathe([(-.06, 0), (-.06, .2), (0, .21), (.06, .07), (.1, .03), (1.5, .03), (1.5, 0)], 'machined', d='z', seg=36, ch=0)
        lathe([(.3, .12), (.3, .24), (.52, .26), (.55, .34), (.95, .34), (1.0, .2), (1.35, .17), (1.35, .12)], 'castgrey', d='z', seg=40, ch=.015); cz(1.35, 1.9, .22, 'dsteel', seg=36); cz(1.9, 1.98, .26, 'dsteel', seg=36); bolts((0, 0, 1.98), 'z', .2, 6, .025); cyl((0, .2, .76), (0, .62, .82), .2, 'castgrey', seg=28); flange((0, .62, .82), (0, -1, -.14), .28, 'castgrey', n=10)
        bolts((0, 0, .95), 'z', .28, 8, .022); lathe([(1.02, .2), (1.02, .235), (1.3, .235), (1.3, .2)], 'dsteel', d='z', seg=40); [torus((0, 0, 1.07 + .06 * k), 'z', .237, .008, 'steel', 36, 6) for k in range(4)]; thermometer((-.18, .56, 1.0), 'z', .045)
    with part('Fuel valves', 'Spray fuel oil into the hot compressed air. Three per cylinder.', order=1, inst=[(x + .36 * math.cos(a), .36 * math.sin(a), 11.45) for x in X for a in (PI * .5 + PI * 2 / 3, PI * 1.5 + .0, PI * 1.5 + PI * .33)], ex=(0, -1.6, 18.0)):
        cz(-.3, .3, .045, 'machined', seg=16); cz(.3, .42, .075, 'dsteel', seg=6); cz(.42, .6, .035, 'steel', seg=12); lathe([(-.42, 0), (-.42, .02), (-.3, .035), (-.3, 0)], 'steel', d='z', seg=12, ch=0)
    with part('Hydraulic cylinder units', 'Electronically controlled oil units that inject the fuel and open the exhaust valve, one per cylinder.', order=1, inst=[(x, -1.75, 9.5) for x in X], ex=(0, -4.6, 9.0)):
        bx(-.42, .42, -.28, .28, 0, .42, 'castgrey', .02); cz(.42, 1.0, .15, 'dsteel', -.2, 0); cz(1.0, 1.06, .18, 'dsteel', -.2, 0); cz(.42, .85, .13, 'dsteel', .2, 0); cz(.42, .75, .09, 'machined', 0, -.15); boltgrid((0, 0, .42), 'z', (-.2, .2), (-.36, .36), .03); bx(-.3, .3, -.36, -.28, .08, .34, 'blue', .01)
        nameplate((0, -.361, .28), '-y', .22, .09); jbox((-.42, 0, .2), .16, .2, .09, 'lgrey', '-x', 1); bolts((-.2, 0, 1.06), 'z', .13, 6, .014)
    with part('High-pressure fuel pipes', 'Carry fuel from the hydraulic units to the fuel valves. Double-walled against leaks.', (0, -3.0, 16.6), 1):
        for x in X:
            for k, a in enumerate((PI * 1.5, PI * 1.5 + PI * .33, PI * .5 + PI * 2 / 3)): pipe([(x + .15 + k * .05, -1.7, 10.35), (x + .15 + k * .05, -1.7, 11.75 + k * .07), (x + .36 * math.cos(a), .36 * math.sin(a) - .1, 11.95 + k * .07), (x + .36 * math.cos(a), .36 * math.sin(a), 12.02)], .022, 'steel', .15, 8)
    with part('Exhaust gas receiver', 'Collects the exhaust of all cylinders, so the turbochargers get a steady gas flow.', (0, 4.6, 11.6), 3):
        lagged((x0 - .1, 2.05, 11.9), (x1 + .1, 2.05, 11.9), .72, 'insul', P)
        for s, x in ((-1, x0 - .1), (1, x1 + .1)): bolts((x, 2.05, 11.9), 'x' if s > 0 else '-x', .42, 16, .02)
        for x in X: cyl((x, .68, 12.02), (x, 1.5, 12.0), .24, 'insul', seg=28); [torus((x, .75 + k * .07, 12.02), 'y', .24, .03, 'stainless', 28, 6) for k in range(4)]
    with part('Turbochargers', 'The exhaust spins a turbine, which drives a compressor that feeds the engine with air.', order=2, inst=[(x, 3.0, 10.2) for x in (-3.0, 3.0)], ex=(0, 7.4, 11.2)):
        lathe([(-1.05, .3), (-1.05, .62), (-.6, .75), (-.25, .7), (-.2, .45), (-.2, .3)], 'insul', d='x', seg=48, ch=.03); lathe([(-.2, .2), (-.2, .48), (.3, .48), (.3, .2)], 'castgrey', d='x', seg=48)
        n = 26; sweep([(.55, .55 * math.cos(2 * PI * i / n) , .55 * math.sin(2 * PI * i / n)) for i in range(n)], circ(.24, 16), 'castgrey', True); lathe([(.3, .2), (.3, .62), (.5, .66), (.8, .5), (.8, .2)], 'castgrey', d='x', seg=48, ch=.02)
        lathe([(.8, .3), (.8, .62), (.86, .66), (1.7, .66), (1.75, .6), (1.75, .3)], 'galv', d='x', seg=40, ch=.02); [torus((.95 + .14 * k, 0, 0), 'x', .665, .018, 'dark', 40, 6) for k in range(6)]
        cyl((-.62, 0, .5), (-.62, -.5, 1.2), .34, 'insul', seg=32); cyl((.55, 0, -.6), (.55, -.2, -1.15), .3, 'castgrey', seg=32); cz(.6, 1.6, .42, 'insul', -.85, .1, seg=36); flange((-.85, .1, 1.6), '-z', .55, 'galv', n=16)
        bx(-.3, .5, -.35, .35, -.75, -.45, 'castgrey', .02)
        bolts((-.2, 0, 0), '-x', .56, 16, .02); bolts((.3, 0, 0), 'x', .58, 16, .02); [torus((-1.0 + .16 * k, 0, 0), 'x', (.625, .66, .69)[k], .012, 'galv', 48, 6) for k in range(3)]; nameplate((.05, -.482, .1), '-y', .24, .14); [pipe([(.05 + a, .1, -.45), (.05 + a, .1, -.62), (.05 + a, .4, -.7)], .03, 'yellow', .06, 10) for a in (-.1, .1)]; thermometer((.55, -.2, .74), 'z', .05)
    with part('Scavenge air receiver', 'Large tank that stores the compressed air before it enters the cylinders.', (0, 4.6, 7.2), 4):
        cx(x0 - .1, x1 + .1, .95, 'seagreen', y=2.45, z=8.35, seg=48, ch=.12)
        for x in X: bx(x - .4, x + .4, 1.36, 1.75, 8.05, 8.65, 'seagreen', .03)
        for s in (x0 - .1, x1 + .1): cx(s - .03, s + .03, .36, 'seagreen', y=2.45, z=8.35, seg=32); bolts((s + (.03 if s > 0 else -.03), 2.45, 8.35), 'x' if s > 0 else '-x', .3, 12, .03)
        [torus((x0 + i * P, 2.45, 8.35), 'x', .955, .016, 'seagreen', 56, 6) for i in range(1, N)]; [cutwheel((x, 3.4, 8.2), 'y', .3, 10, 'seagreen') for x in X[1::3]]; lathe([(0, 0), (0, .16), (.12, .16), (.16, .1), (.3, .1), (.34, .14), (.36, 0)], 'castgrey', (X[4], 2.45, 9.28), 'z', 32); thermometer((X[2], 2.9, 9.18), 'z', .07)
    with part('Air coolers', 'Cool the compressed air with water, so more air fits in the cylinder.', order=3, inst=[(x, 3.45, 6.55) for x in (-3.0, 3.0)], ex=(0, 7.4, 7.2)):
        bx(-.9, .9, -.55, .55, -.75, .75, 'castseagreen', .03); bx(-1.0, 1.0, -.62, .62, .75, .85, 'seagreen', .01); bx(.9, 1.15, -.5, .5, -.65, .65, 'castgreen', .05); bx(-1.12, -.9, -.5, .5, -.65, .65, 'castgreen', .05)
        for k in (-.3, .3): cx(1.15, 1.45, .12, 'castgreen', z=k); flange((1.45, 0, k), '-x', .2, 'castgreen')
        cyl((0, -.4, .85), (0, -.9, 1.5), .38, 'seagreen', seg=32); [bx(-.8 + .2 * k, -.77 + .2 * k, .55, .6, -.7, .7, 'seagreen', .004) for k in range(9)]
        boltgrid((0, 0, .85), 'z', (-.56, .56), (-.9, -.45, 0, .45, .9), .022); boltgrid((1.14, 0, 0), 'x', (-.44, 0, .44), (-.58, .58), .02); boltgrid((-1.11, 0, 0), '-x', (-.44, 0, .44), (-.58, .58), .02); plug((.4, .1, -.75), '-z', .035); nameplate((0, .605, .3), 'y', .26, .16)
    with part('Auxiliary blowers', 'Electric fans that supply air at low speed, when the turbochargers cannot.', order=2, inst=[(-.75, 3.5, 7.45), (.75, 3.5, 7.45)], ex=(0, 7.6, 6.6)):
        cz(-.6, -.1, .42, 'castblue', seg=36); cz(-.1, .8, .24, 'blue', seg=32); [bx(.23 * math.cos(a) - .01, .23 * math.cos(a) + .01, 0, 0.0001, 0, .0001, 'blue', 0) for a in ()]; cz(.8, .95, .25, 'blue', seg=32); cyl((0, -.3, -.35), (0, -.75, -.1), .2, 'castblue'); bx(.2, .4, -.12, .12, .2, .45, 'blue', .01)
        for i in range(24):
            with at(rz=15 * i): bx(.235, .262, -.005, .005, -.02, .72, 'blue', 0)
        bolts((0, 0, -.1), 'z', .36, 12, .016); jbox((0, -.24, .5), .2, .2, .1, 'blue', '-y', 2)
    with part('Starting air pipe and valves', 'Compressed air at 30 bar turns the engine for starting.', (0, 2.6, 12.0), 2):
        pipe([(x1 + .4, 1.15, 10.7), (x0, 1.15, 10.7)], .1, 'lblue', 0, 20); flange((x1 + .4, 1.15, 10.7), '-x', .2, 'lblue')
        for x in X: pipe([(x + .3, 1.15, 10.7), (x + .3, 1.15, 11.35), (x + .3, .5, 11.5)], .055, 'lblue', .15, 12); cyl((x + .3, .5, 11.4), (x + .3, .5, 11.75), .09, 'dsteel', seg=20)
        [clip((x0 + P * k, 1.15, 10.7), 'x', .1, .15, (0, 0, -1)) for k in range(1, N)]; valve((x1 + .05, 1.15, 10.7), 'x', 'z', .1, 'castgrey')
    with part('Cooling water pipes', 'Bring jacket cooling water to the cylinders and take it away again.', (0, -2.4, 11.4), 2):
        for z, r in ((10.05, .1), (10.72, .085)):
            pipe([(x0 - .2, -1.12, z), (x1 + .3, -1.12, z)], r, 'green', 0, 18); flange((x1 + .3, -1.12, z), '-x', r * 1.8, 'green')
            for x in X: cyl((x, -1.1, z), (x, -.45, z), .045, 'green', seg=12)
        for z, r in ((10.05, .1), (10.72, .085)): [flange((x0 + P * k, -1.12, z), d, r * 1.8, 'green') for k in (3, 6) for d in ('-x', 'x')]
        [thermometer((x + .14, -1.12, 10.8), 'z', .05) for x in X]
    with part('Lubricating oil pipes', 'Feed oil to the main bearings, crossheads and piston cooling.', (0, 4.2, 3.2), 3):
        pipe_run([(x0 - .3, 2.75, 5.6), (x1 + .3, 2.75, 5.6)], .11, 'yellow', 0)
        for x in X: pipe([(x + .5, 2.75, 5.6), (x + .5, 2.75, 5.1), (x + .5, 2.2, 5.1)], .045, 'yellow', .1, 10)
        [clip((x0 + P * k, 2.75, 5.6), 'x', .11, .35, (0, -1, 0)) for k in range(1, N)]; [flange((x + .5, 2.2, 5.1), 'y', .085, 'yellow', n=4) for x in X]
    with part('Cylinder oil lubricators', 'Inject a small, metered amount of oil onto the liner wall.', order=1, inst=[(x, -1.62, 8.9) for x in X], ex=(0, -4.0, 7.4)):
        bx(-.2, .2, -.12, .12, -.2, .2, 'castgrey', .01); bx(-.07, .07, .11, .19, -.1, .1, 'castgrey', .005); [cz(.2, .3, .02, 'brass', -.15 + .1 * k, 0, seg=8) for k in range(4)]; decal((0, -.121, 0), '-y', .2, .12, 'plate')
    with part('Local control stand', 'For running the engine from the engine side if the bridge or control room fails.', (6.4, -4.6, 0), 1):
        with at(x=x1 - 1.2, y=-3.35, z=3.52): bx(-.4, .4, -.25, .25, 0, 1.0, 'lgrey', .01); bx(-.45, .45, -.3, .5, -.06, 0, 'lgrey', .01); prism([(-.25, 1.0), (.25, 1.0), (.25, 1.5), (.05, 1.5)], -.4, .4, 'lgrey', 'x'); [gauge((-.27 + .18 * k, -.1, 1.27), (0, -.93, .37), .07) for k in range(4)]; estop((.25, -.2, 1.06), (0, -.93, .37), .035)
        with at(x=x1 - 1.2, y=-3.35, z=3.52): panel(-.36, .36, .06, .92, -.255, 'lgrey', .003, .01); swing(.3, -.255, .5, .16); [hinge((-.37, -.25, z), .06, .008) for z in (.2, .78)]
    # Galleries with railings at three levels
    for lab, z, w, h0 in (('Lower gallery', 5.95, 3.5, 3.5), ('Middle gallery', 8.0, 2.75, 5.95), ('Top gallery', 10.2, 3.0, 8.0)):
        with part(lab, 'Walkway with railings for maintenance along the engine.', (0, -5.2, 5.6 + z * .3), 0):
            in_ = {5.95: 2.0, 8.0: 1.7, 10.2: 2.2}[z]; grating(x0 - .4, x1 + .4, -w, -in_, z, pitch=.2); railing([(x0 - .4, -w, z), (x1 + .4, -w, z)]); ladder((x0 + .6 if z != 8.0 else x1 - .6, -w - .03, h0), z - h0 + .9)
            bx(x0 - .4, x1 + .4, -w + .07, -w + .13, z - .09, z - .02, 'yellow')
            for i in range(5): x = x0 + i * (x1 - x0) / 4; pipe([(x, -w + .1, z - .06), (x, -1.33 if z > 10 else -in_ + .2, z - (.85 if z > 10 else .8))], .03, 'yellow', 0, 8)

@model('shaft_generator', 'Shaft generator / motor', 'Propulsion')
def shaft_generator():
    ZA = 1.6; RO, RI = 1.42, 1.02; h = .75
    with part('Foundation frame', 'Carries the stator. Its shims set an even air gap around the rotor.', (0, 0, -2.1), 6):
        for s in (-1, 1): bx(-1.5, 1.5, s * 1.2 - .25, s * 1.2 + .25, 0, .14, 'dark', .01); bx(-1.5, 1.5, s * 1.2 - .03, s * 1.2 + .03, .14, .42, 'dark'); bx(-1.5, 1.5, s * 1.2 - .22, s * 1.2 + .22, .42, .5, 'dark', .008); [bx(x - .02, x + .02, s * 1.2 - .2, s * 1.2 + .2, .14, .42, 'dark') for x in (-1.2, -.6, 0, .6, 1.2)]; boltgrid((0, s * 1.2 + s * .16, .14), 'z', (0,), (-1.35, -.45, .45, 1.35), .035)
        for x in (-1.45, 1.45): bx(x - .05, x + .05, -1.2, 1.2, .05, .35, 'dark', .008)
        [bead([(-1.5, s * 1.2 + q * .032, z), (1.5, s * 1.2 + q * .032, z)], .007, 'dark') for s in (-1, 1) for q in (-1, 1) for z in (.142, .418)]; [bolt((x, s * 1.06, .5), 'z', .03) for x in (-.95, -.3, .3, .95) for s in (-1, 1)]
    with at(z=ZA):
        for lab, a, e in (('Stator frame, lower half', 90, (0, 0, -1.2)), ('Stator frame, upper half', -90, (0, 0, 2.6))):
            with part(lab, 'The housing is split, so it can be fitted around the propeller shaft without removing the shaft.', e, 5 if a == 90 else 2):
                lathe([(-h - .3, RO + .1), (-h - .3, RO + .22), (h + .3, RO + .22), (h + .3, RO + .1)], 'blue', a0=a, a1=a + 180, seg=72, ch=.008)
                for x in (-h - .3, -h * .5, 0, h * .5, h + .3): lathe([(x - .025, RO + .05), (x - .025, RO + .32), (x + .025, RO + .32), (x + .025, RO + .05)], 'blue', a0=a, a1=a + 180, seg=72, ch=.006)
                for s in (-1, 1): z = .04 * (1 if a < 0 else -1); bx(-h - .3, h + .3, s * (RO + .27) - .11, s * (RO + .27) + .11, z - .03, z + .03, 'blue'); boltgrid((0, s * (RO + .32), z * 1.75), 'z' if a < 0 else '-z', (0,), (-.9, -.45, 0, .45, .9), .03)
                if a == 90: [bx(-1.05, 1.05, s * 1.25 - .28, s * 1.25 + .28, -1.1, -1.02, 'blue') or [prism([(s * .98, -1.03), (s * 1.5, -1.03), (s * 1.62, -.4), (s * 1.3, -.75)], x - .02, x + .02, 'blue', 'x') for x in (-.95, -.35, .35, .95)] for s in (-1, 1)]
                else: [eyebolt((x, 0, RO + .32), .06) for x in (-.75, .75)]; nameplate((-.2, -.94 * (RO + .225), .342 * (RO + .225)), (0, -.94, .342), .42, .26); [bead([(x + .027, (RO + .225) * math.sin(math.radians(t)), (RO + .225) * math.cos(math.radians(t))) for t in range(-84, 85, 4)], .008, 'blue') for x in (-h * .5, 0, h * .5)]
        core, wind = stator(-h, h, RO, RI, 72, head=.24, slide=True)
        with part('Stator core', 'Stack of thin insulated steel sheets that carries the magnetic field.', (-3.15, 0, 0), 4): core()
        with part('Stator winding', '6.6 kV coils. As a generator they deliver power to the ship; as a motor they help to turn the propeller.', (-5.2, 0, 0), 4): wind((-1,))
        with part('Winding ends', 'Join the coils on the other side. For a repair they are cut off, and then the old coils can be pulled out of the slots.', (-3.05, 0, 0), 3): wind((1,), False)
        def hub(a):
            lathe([(-.62, .32), (-.62, .48), (-.1, .5), (-.1, .8), (-h, .8), (-h, .86), (h, .86), (h, .8), (.1, .8), (.1, .5), (.62, .48), (.62, .32)], 'castgrey', a0=a + 1, a1=a + 179, seg=64, ch=.01); s = 1 if a else -1
            for x in (-.45, -.25, .25, .45): bolt((x, s * .42, .16), 'z', .035)
            [bolt((.62, s * .42 * math.cos(q), .42 * math.sin(q)), 'x', .018) for q in [math.radians(-75 + 30 * k) for k in range(6)]]
        with part('Rotor hub', 'Split hub clamped on the propeller shaft, so the rotor turns with the engine and needs no bearings of its own.', (0, -2.6, 0), 4): hub(0)
        with part('Rotor hub, back half', 'The hub is split like the housing, so it can be clamped around a shaft that is already in place.', (0, 2.6, 0), 4): hub(180)
        with part('Rotor poles', 'Magnet poles around the hub. Their moving field makes the voltage in the stator.', (4.95, 0, 0), 3):
            n = 24
            for i in range(n): lathe([(-h, .865), (-h, 1.0), (h, 1.0), (h, .865)], 'lam', a0=15 * i + 1.6, a1=15 * i + 13.4, seg=144, ch=.006); lathe([(-h - .03, .87), (-h - .03, .95), (h + .03, .95), (h + .03, .87)], 'copper', a0=15 * i + .4, a1=15 * i + 1.5, seg=720, ch=0); lathe([(-h - .03, .87), (-h - .03, .95), (h + .03, .95), (h + .03, .87)], 'copper', a0=15 * i + 13.5, a1=15 * i + 14.6, seg=720, ch=0)
        with part('Propeller shaft', 'Runs from the main engine to the propeller, straight through the machine.', (0, 0, 0), 5):
            cx(-2.2, 2.2, .315, 'machined', seg=56)
            for s in (-1, 1): cx(s * 2.2 - .07, s * 2.2 + .07, .56, 'machined', seg=56); bolts((s * 2.13, 0, 0), '-x' if s > 0 else 'x', .46, 12, .05)
        for s in (-1, 1):
            with part('End cover, ' + ('aft' if s < 0 else 'forward'), 'Keeps oil and water out of the windings.', (s * (6.5 if s < 0 else 6.2), 0, 0), 1):
                for a in (0, 180): lathe([(0, .6), (0, RO + .1), (.02, RO + .1), (.14, RO - .15), (.14, .72), (.18, .68), (.18, .6)], 'blue', (s * (h + .32), 0, 0), 'x' if s > 0 else '-x', a0=a + 90.4, a1=a + 269.6, seg=64, ch=.005)
                bolts((s * (h + .345), 0, 0), 'x' if s > 0 else '-x', RO + .05, 24, .02)
                for k in range(6):
                    with at(rx=60 * k + 30): bx(s * (h + .4) - .06, s * (h + .4) + .075, -.18, .18, .85, 1.1, 'blue', .01); [bx(s * (h + .47) - .01, s * (h + .47) + .012, -.15, .15, .88 + .05 * j, .895 + .05 * j, 'black', 0) for j in range(4)]
                thermometer((s * (h + .5), -.75 * s, .55), 'x' if s > 0 else '-x', .05); bolts((s * (h + .5), 0, 0), 'x' if s > 0 else '-x', .64, 12, .014)
        with part('Air-to-water coolers', 'Fans blow the warm air inside the machine through water-cooled tubes.', order=1, inst=[(-.62, 0, RO + .3), (.62, 0, RO + .3)], ex=(0, 0, 3.6)):
            bx(-.42, .42, -.75, .75, .02, .5, 'blue', .012); bx(-.36, .36, -.76, -.75, .08, .44, 'castblue', .01); [cyl((x, -.76, .26), (x, -.98, .26), .055, 'castblue', seg=18) or flange((x, -.98, .26), 'y', .1, 'castblue', n=6) for x in (-.18, .18)]; boltgrid((0, 0, .5), 'z', (-.68, 0, .68), (-.36, .36), .018); [eyebolt((x, 0, .5), .025) for x in (-.3, .3)]
            nameplate((0, .7505, .28), 'y', .24, .15); plug((.3, -.76, .1), '-y', .02); [bead([(q * .425, -.72, .03), (q * .425, .72, .03)], .006, 'blue') for q in (-1, 1)]
        with part('Main terminal box', 'Connects the 6.6 kV cables from the frequency converter.', (0, 3.4, 1.0), 1):
            bx(-.55, .55, RO + .25, RO + .75, .3, 1.15, 'blue', .012); bx(-.5, .5, RO + .75, RO + .78, .35, 1.1, 'blue', .006); boltgrid((0, RO + .78, .72), 'y', (-.46, 0, .46), (-.33, .33), .018); [gland((-.33 + .22 * k, RO + .5, .3), '-z', .045, 'brass', 'cred', .5) for k in range(4)]; decal((0, RO + .7815, .85), 'y', .3, .2, 'hv')
        with part('Terminal bushings', 'Insulate the 6.6 kV phases from the housing.', order=2, inst=[(x, RO + .5, .3) for x in (-.3, 0, .3)], ex=(0, 3.4, 1.9)): insulator((0, 0, 0), 'z', .06, .28); cz(.28, .4, .022, 'copper'); bolt((0, 0, .4), 'z', .02, 'brass')
        with part('Speed and position sensor', 'Tells the converter the exact rotor position.', (1.5, -2.3, 0), 1): torus((1.35, 0, 0), 'x', .36, .03, 'dsteel', 60, 10, 0, 180); bx(1.28, 1.42, -.55, -.4, -.06, .06, 'dsteel', .005); pipe([(1.35, -.55, 0), (1.35, -.9, 0), (1.35, -.9, -.6)], .014, 'cblack', .08, 8)

def blade(R, r0, skew=28, tmax=.05, pitch=1.0, mat='propbronze', n=22, m=20, cmax=.62, thick0=None):
    """One propeller blade around the x axis with real pitch, skew, rake and thinning towards the tip."""
    vs = []; f = []
    for j in range(n + 1):
        t = j / n; r = r0 + (R - r0) * t; q = r / R
        c = R * cmax * (max(0, 1 - ((q - .62) / (.385 if q > .62 else 1.0)) ** 2)) ** .5 * 1.0 if q > .62 else R * cmax * (.62 + .38 * math.sin(PI / 2 * min(1, (q - r0 / R) / (.62 - r0 / R))))
        c = max(c, R * .015); th = R * tmax * (1 - q) ** 1.05 + R * .0035; ph = math.atan(pitch / (PI * max(q, .15))); sk = math.radians(skew) * (1.35 * max(0, (q - .35)) ** 1.6 - .18 * math.sin(PI * q)); rake = -R * .06 * q
        for i in range(2 * m):
            u = i / m if i <= m else 2 - i / m; e = .5 * (1 - math.cos(PI * u)); y = (1 if i <= m else -1) * th * (2.6 * math.sqrt(max(0, e)) * (1 - e) ** .8) * .75 + th * .35 * math.sin(PI * e)
            s = (e - .5) * c; ax = s * math.sin(ph) + y * math.cos(ph); tang = s * math.cos(ph) - y * math.sin(ph); a = tang / r + sk; vs.append((ax + rake, r * math.sin(a), r * math.cos(a)))
    k = 2 * m
    for j in range(n):
        for i in range(k): f.append([j * k + i, j * k + (i + 1) % k, (j + 1) * k + (i + 1) % k, (j + 1) * k + i])
    f += [list(range(k)), [n * k + i for i in range(k)]]; add(vs, f, mat)

@model('propeller', 'Propeller and shaft line', 'Propulsion')
def propeller():
    R = 4.9
    with part('Propeller hub', 'Heavy bronze centre. It is pushed onto the shaft taper with hydraulic pressure.', (0, 0, 0), 7): lathe([(-.95, .3), (-.95, .72), (-.5, .86), (.1, .92), (.75, .84), (.95, .76), (.95, .4)], 'propbronze', seg=72, ch=.03)
    for i in range(4):
        with part(f'Blade {i + 1}', 'Nickel-aluminium bronze. The skewed shape enters the slow water behind the hull gradually, which reduces vibration. Hub and blades are cast in one piece; they are separated here only to show them.', (0, 2.6 * math.sin(math.radians(90 * i + 20)), 2.6 * math.cos(math.radians(90 * i + 20))), 5):
            with at(rx=-90 * i): blade(R, .7, 30, .055, 1.0)
    with part('Boss cap', 'Smooths the water flow behind the hub and covers the nut.', (-4.6, 0, 0), 1):
        lathe([(-2.0, 0), (-1.97, .2), (-1.8, .4), (-1.4, .6), (-.97, .71), (-.97, .5), (-1.4, .4), (-1.7, 0)], 'propbronze', seg=56, ch=0)
        for i in range(5):
            with at(rx=72 * i): prism([(-1.65, .42), (-1.05, .62), (-1.05, .95), (-1.55, .8)], -.025, .025, 'propbronze', 'y')
    with part('Cap bolts', 'Fasten the boss cap to the hub.', (-6.2, 0, 0), 0): bolts((-.97 - .28, 0, 0), '-x', .655, 12, .035, 'bronze')
    with part('Propeller nut', 'Locks the propeller on the shaft.', (-3.0, 0, 0), 2):
        cx(-1.32, -.97, .5, 'bronze', ri=.27, seg=56); [cyl((-1.15, .5 * math.cos(a), .5 * math.sin(a)), (-1.15, .53 * math.cos(a), .53 * math.sin(a)), .05, 'castdark', seg=12) for a in [k * PI / 4 for k in range(8)]]
    with part('Propeller shaft', 'Forged steel shaft through the stern tube. The taper at its end carries the propeller.', (4.0, 0, 0), 4):
        cx(-1.45, -.95, .27, 'machined', seg=48); cx(-.95, .95, .3, 'machined', r2=.4, seg=56); cx(.95, 9.0, .42, 'machined', seg=56); lathe([(8.7, .42), (8.9, .78), (9.12, .78), (9.12, .42)], 'machined', seg=56, ch=.01)
    with part('Rope guard', 'Keeps ropes and fishing lines out of the seal.', (1.15, 0, 0), 2):
        for a in (0, 180): lathe([(.98, .86), (.98, .89), (1.5, .95), (1.5, .92)], 'steel', a0=a + 1, a1=a + 179, seg=56, ch=0)
    with part('Aft stern tube seal', 'Lip rings that keep sea water out and oil in.', (2.2, 0, 0), 3):
        lathe([(1.0, .43), (1.0, .7), (1.08, .74), (1.14, .7), (1.42, .7), (1.42, .8), (1.5, .8), (1.5, .43)], 'bronze', seg=56, ch=.01); [torus((1.18 + .08 * k, 0, 0), 'x', .7, .014, 'rubber', 56, 6) for k in range(3)]; bolts((1.42, 0, 0), '-x', .755, 16, .02)
    with part('Stern tube', 'Oil-filled tube that takes the shaft through the hull.', (4.0, 0, -3.0), 5):
        lathe([(1.5, .62), (1.5, .95), (2.2, 1.0), (2.2, .78), (6.6, .78), (6.6, .98), (6.75, .98), (6.75, .62)], 'castdark', seg=60, a0=45, a1=315, ch=.01)
        [lathe([(x, .78), (x, .84), (x + .04, .84), (x + .04, .78)], 'castdark', seg=60, a0=45, a1=315, ch=.004) for x in (3.2, 4.4, 5.6)]; bolts((6.75, 0, 0), 'x', .9, 13, .03, 'steel', 50, 310); pipe([(4.9, 0, -.78), (4.9, 0, -1.0), (5.9, 0, -1.0), (5.9, 0, -.78)], .035, 'steel', .08); plug((3.8, 0, -.78), '-z', .035)
    for lab, a, b, o in (('Aft stern tube bearing', 1.6, 3.4, 2.4), ('Forward stern tube bearing', 5.7, 6.5, 6.6)):
        with part(lab, 'White-metal lined bush. The shaft runs on an oil film; the aft bearing carries most of the propeller weight.', (1.4 if a < 3 else 6.2, 0, -3.0), 4): lathe([(a, .46), (a, .62), (b, .62), (b, .46)], 'castgrey', seg=56, a0=85, a1=275, ch=.01); lathe([(a, .425), (a, .46), (b, .46), (b, .425)], 'babbitt', seg=56, a0=85, a1=275, ch=0)
    with part('Forward stern tube seal', 'Keeps the stern tube oil out of the engine room.', (5.2, 0, 0), 2):
        lathe([(6.75, .43), (6.75, .9), (6.85, .9), (6.85, .68), (7.15, .68), (7.2, .6), (7.2, .43)], 'bronze', seg=56, ch=.01); bolts((6.85, 0, 0), 'x', .8, 16, .025)
        [torus((6.93 + .08 * k, 0, 0), 'x', .685, .012, 'rubber', 56, 6) for k in range(3)]; pipe([(7.0, 0, .68), (7.0, 0, .95), (7.0, -.35, 1.1)], .022, 'steel', .08); plug((7.05, 0, -.68), '-z', .03)
    with part('Coupling bolts', 'Fitted bolts that join the propeller shaft to the intermediate shaft.', (6.6, 0, 0), 3):
        for i in range(12): a = PI * i / 6; y, z = .62 * math.cos(a), .62 * math.sin(a); cx(8.8, 9.4, .05, 'steel', y=y, z=z, seg=14); bolt((9.4, y, z), 'x', .065); bolt((8.8, y, z), '-x', .065)
    with part('Intermediate shaft', 'Links the propeller shaft to the shaft generator and engine.', (8.6, 0, 0), 4):
        lathe([(9.14, 0), (9.14, .78), (9.36, .78), (9.56, .4), (13.2, .4), (13.4, .78), (13.62, .78), (13.62, 0)], 'machined', seg=56, ch=.01)
        [torus((x, 0, 0), 'x', .402, .008, 'steel', 48, 6) for x in (10.7, 12.1)]
    with part('Shaft bearing, lower half', 'Plummer block that supports the shaft between the stern tube and the engine.', (8.6, 0, -2.6), 5):
        with at(x=11.4):
            prism([(-1.0, -1.35), (1.0, -1.35), (1.0, -1.22), (.8, -1.15), (.78, 0)] + circ(.5, 20, 0, 0, 0, -180) + [(-.78, 0), (-.8, -1.15), (-1.0, -1.22)], -.45, .45, 'castgreen', 'x', ch=.015); lathe([(-.4, .405), (-.4, .5), (.4, .5), (.4, .405)], 'babbitt', a0=92, a1=268, ch=0); boltgrid((0, 0, -1.22), 'z', (-.9, .9), (-.3, .3), .05)
        with at(x=11.4): [bead([(q, s * .79, -.05), (q, s * .82, -1.12)], .01, 'castgreen') for q in (-.43, .43) for s in (-1, 1)]; plug((0, -.8, -.85), '-y', .04); disc((.25, -.7905, -.45), '-y', .06, 'level'); nameplate((-.15, -.7925, -.35), '-y', .26, .16)
    with part('Shaft bearing, upper half', 'Cover of the plummer block, with the oil level and temperature gauges.', (8.6, 0, 2.6), 2):
        with at(x=11.4):
            lathe([(-.45, .5), (-.45, .76), (.45, .76), (.45, .5)], 'castgreen', a0=-90, a1=90, ch=.015); [bx(-.4, .4, s * .87 - .12, s * .87 + .12, .01, .1, 'castgreen', .01) or boltgrid((0, s * .9, .1), 'z', (0,), (-.28, .28), .04) for s in (-1, 1)]; cz(.74, .84, .12, 'castgreen'); eyebolt((0, 0, .84), .06); gauge((.2, -.55, .55), (0, -.7, .7), .07); 
        with at(x=11.4): thermometer((-.2, .3, .72), 'z', .06); pipe([(-.45, 0, .62), (-.6, 0, .75), (-.6, -.6, .75)], .02, 'cblack', .06, 8); lathe([(0, 0), (0, .1), (.03, .1), (.05, .06), (.09, .06), (.1, 0)], 'brass', (.25, .25, .72), 'z', 20)

@model('bow_thruster', 'Bow thruster', 'Propulsion')
def bow_thruster():
    R = 1.42
    for lab, a, e in (('Tunnel, lower half', 90.05, (0, 0, -2.0)), ('Tunnel, upper half', -89.95, (0, 0, 0))):
        with part(lab, 'Steel tube welded across the bow. The propeller blows water through it to push the bow sideways.', e, 6):
            lathe([(-1.7, R), (-1.7, R + .035), (1.7, R + .035), (1.7, R)], 'primer', d='y', a0=a, a1=a + 179.9, seg=80, ch=0); [lathe([(y - .015, R + .035), (y - .015, R + .16), (y + .015, R + .16), (y + .015, R + .035)], 'primer', d='y', a0=a, a1=a + 179.9, seg=80, ch=0) for y in (-1.5, -.75, .75, 1.5)]
            [bead([((R + .037) * math.cos(math.radians(t)), y + q, (R + .037) * math.sin(math.radians(t)) * (-1 if a > 0 else 1)) for t in range(2, 179, 4)], .008, 'primer') for y in (-.75, .75) for q in (-.02, .02)]
    for s in (-1, 1):
        with part('Tunnel grid, ' + ('starboard' if s < 0 else 'port'), 'Bars that keep driftwood and ropes out of the propeller.', (0, s * (3.9 if s < 0 else 1.6), 0), 1):
            for k in range(-4, 5): x = k * .28; z = math.sqrt(R * R - x * x); prism([(s * 1.6, -z), (s * 1.72, -z), (s * 1.72, z), (s * 1.6, z)], x - .012, x + .012, 'steel', 'x')
            for z in (-.6, .6): w = math.sqrt(R * R - z * z); bx(-w, w, s * 1.64 - .01, s * 1.64 + .01, z - .03, z + .03, 'steel')
            w = math.sqrt(R * R - .36) - .06; [bolt((q, s * 1.65, z), 'y' if s > 0 else '-y', .016) for q in (-w, w) for z in (-.6, .6)]
    with part('Gear housing', 'Streamlined pod in the middle of the tunnel. It holds the bevel gears in oil.', (0, 0, 0), 5):
        lathe([(-.62, .2), (-.6, .34), (-.4, .42), (.2, .42), (.62, .3), (.8, .12), (.82, .0), (.7, 0), (.6, .2), (.2, .34), (-.55, .28)], 'castred', d='y', seg=48, a0=-118, a1=118, ch=.006)
        prism([(p[0] * .26, p[1] * .36) for p in circ(1, 24)], .36, R + .02, 'castred', 'z', [circ(.17, 20)], ch=.01); prism(circ(.55, 40), R + .0, R + .07, 'castred', 'z', [circ(.17, 20)]); bolts((0, 0, R + .07), 'z', .47, 16, .025)
        bolts((0, -.6, 0), '-y', .27, 6, .012, 'steel', -100, 100); [lathe([(y, .415), (y, .432), (y + .03, .432), (y + .03, .415)], 'castred', d='y', seg=48, a0=-118, a1=118, ch=.003) for y in (-.2, .05)]
    with part('Gear housing cover', 'Opens the pod from below for inspection of the gears.', (0, 0, -1.45), 3):
        lathe([(-.62, .2), (-.6, .34), (-.4, .42), (.2, .42), (.62, .3), (.8, .12), (.7, .06), (.6, .2), (.2, .34), (-.55, .28)], 'castred', d='y', seg=48, a0=119, a1=241, ch=.006); plug((0, -.1, -.42), '-z', .025)
        for s in (-1, 1): [bolt((s * .39 * math.sin(math.radians(56)), y, -.39 * math.cos(math.radians(56))), (s * .83, 0, -.56), .012) for y in (-.35, -.15, .05, .2)]
    with part('Bevel gears', 'Turn the vertical motor drive into the horizontal propeller shaft.', (0, 0, -.8), 4):
        n = 32
        lathe([(.12, .08), (.12, .3), (.2, .3), (.3, .14), (.3, .08)], 'machined', d='y', seg=48); 
        for i in range(n):
            with at(ry=360 * i / n): sweep([(0, .2, .3), (0, .3, .15)], rect(.03, .022), 'machined')
        lathe([(.12, .08), (.32, .2), (.38, .2), (.42, .13), (.42, .08), ], 'machined', d='z', seg=36, ch=0)
        for i in range(16):
            with at(rz=22.5 * i): sweep([(.1, 0, .14), (.205, 0, .33)], rect(.024, .026), 'machined')
    with part('Propeller shaft', 'Carries the propeller and the large bevel wheel.', (0, -1.5, 0), 3): cy(-1.05, .55, .085, 'machined', seg=36); cy(-1.0, -.85, .12, 'machined', seg=36)
    with part('Shaft bearings', 'Roller bearings that carry the thrust of the propeller.', order=4, inst=[(0, -.42, 0), (0, .42, 0)], exi=lambda i: (0, (-.45, .75)[i], -.8)):
        with at(rz=90): ring_bearing(-.04, .085, .2, .08)
    with part('Shaft seal', 'Keeps sea water out of the gear oil.', (0, -.75, 0), 3): lathe([(-.62, .09), (-.62, .2), (-.7, .24), (-.76, .2), (-.76, .09)], 'bronze', d='y', seg=40); bolts((0, -.76, 0), '-y', .16, 8, .012)
    with part('Hub', 'Holds the blades. Inside, an oil piston turns them to change the thrust.', (0, -2.1, 0), 3):
        lathe([(-1.35, 0), (-1.33, .14), (-1.22, .24), (-1.05, .3), (-.78, .3), (-.78, 0)], 'bronze', d='y', seg=48, ch=0)
        bolts((0, -1.2, 0), '-y', .2, 8, .014)
    for i in range(4):
        with part(f'Blade {i + 1}', 'Turning the blades in the hub changes the push from port to starboard without stopping the motor.', (.7 * math.cos(PI / 2 * i), -2.7, .7 * math.sin(PI / 2 * i)), 2):
            with at(y=-.92, ry=-90 * i + 90, rz=0):
                cz(.24, .33, .17, 'bronze', seg=32)
                with at(rz=90): blade(1.36, .3, 4, .06, .85, 'propbronze', 14, 14, .5)
    with part('Input shaft', 'Vertical shaft from the motor down to the gears.', (0, 0, 1.27), 3): cz(.36, 1.95, .075, 'machined', seg=32); cz(1.7, 1.95, .1, 'machined', seg=32)
    with part('Mounting stool', 'Supports the motor above the tunnel, clear of the water.', (2.3, 0, 1.37), 4):
        cz(R + .08, R + .14, .62, 'dgreen', ri=.2, seg=48); cz(R + .95, R + 1.02, .62, 'dgreen', ri=.3, seg=48); bolts((0, 0, R + .14), 'z', .54, 12, .022)
        for i in range(4):
            with at(rz=90 * i + 45): prism([(.32, R + .14), (.58, R + .14), (.5, R + .95), (.38, R + .95)], -.06, .06, 'dgreen', 'y', ch=.01)
        for i in range(4):
            with at(rz=90 * i + 45): [bead([(.33, q * .062, R + .145), (.57, q * .062, R + .145)], .006, 'dgreen') for q in (-1, 1)]; bead([(.39, .062, R + .94), (.49, .062, R + .94)], .006, 'dgreen')
        bolts((0, 0, R + .95), '-z', .56, 12, .018); nameplate((0, -.621, R + .985), '-y', .2, .05)
    with part('Flexible coupling', 'Rubber element between motor and gear shaft.', (0, 0, 1.52), 3): cz(R + .5, R + .62, .2, 'dsteel'); cz(R + .62, R + .72, .23, 'rubber'); cz(R + .72, R + .84, .2, 'dsteel'); bolts((0, 0, R + .84), 'z', .16, 8, .015)
    with part('Pitch control oil unit', 'Pump and valves that set the blade angle.', (-2.4, 0, 1.2), 1):
        with at(x=-1.25, z=R + .1): bx(-.3, -.24, -.4, .4, -.62, 0, 'dgreen'); bx(.24, .3, -.4, .4, -.98 + .5, 0, 'dgreen'); bx(-.35, .35, -.45, .45, 0, .5, 'lgrey', .012); cz(.5, .85, .14, 'blue', 0, .2); cz(.85, .92, .15, 'blue', 0, .2); bx(-.15, .15, -.35, -.1, .5, .65, 'dsteel', .008); [cz(.65, .76, .03, 'black', -.08 + .08 * k, -.22, seg=12) for k in range(3)]; gauge((.36, -.2, .3), 'x', .05); pipe([(.35, .1, .15), (.7, .1, .15), (.7, .1, .05)], .02, 'steel', .05); disc((-.1, -.4505, .25), '-y', .04, 'level')
        with at(x=-1.25, z=R + .1): bx(-.36, .36, -.46, .46, .5, .52, 'lgrey', .006); boltgrid((0, 0, .52), 'z', (-.42, .42), (-.3, .3), .012); jbox((-.1, .335, .7), .13, .12, .06, 'blue', 'y', 1); lathe([(0, 0), (0, .05), (.03, .05), (.05, .035), (.06, 0)], 'black', (.24, .3, .52), 'z', 20); plug((.25, -.45, .06), '-y', .018); nameplate((.18, -.4505, .32), '-y', .14, .09)
    with at(z=R + 1.02):
        # Vertical motor: drawn along x, stood on its drive end
        with moved(0, 0, 3.87), at(ry=90): tefc(1.55, .56, 'lblue', 'Motor', 1.0, feet=False, box_side='front', shaft=.3, order=0, flange_mount=True)

@model('steering_gear', 'Steering gear', 'Propulsion')
def steering_gear():
    zt = 1.12
    with part('Foundation', 'Welded to the steering gear flat. It takes the full rudder force.', (0, 0, -.8), 7):
        prism(rect(3, 2.1), 0, .06, 'dark', 'z', [circ(.36, 40)], ch=.008); bx(-2.12, 2.12, 1.12, 1.88, 0, .06, 'dark', .008)
        for x in (-1.25, 1.25): bx(x - .22, x + .22, -1.0, 1.0, .06, .72, 'dgreen', .015); [bolt((x + (.32 if x < 0 else -.32), y, .06), 'z', .025) for y in (-.9, -.3, .3, .9)]
        prism(rect(1.5, 1.5), .06, .5, 'dgreen', 'z', [circ(.36, 40)], ch=.02)
        for x in (-1.25, 1.25):
            for s in (-1, 1): bead([(x - .22, s * 1.005, .065), (x + .22, s * 1.005, .065)], .008, 'dgreen'); [prism([(s * 1.0, .06), (s * 1.045, .06), (s * 1.0, .4)], x + q - .008, x + q + .008, 'dgreen', 'x', ch=.002) for q in (-.12, .12)]
        [bead([(q * .752, -.75, .066), (q * .752, .75, .066)], .008, 'dgreen') for q in (-1, 1)]; [bolt((x, y, .06), 'z', .022) for x in (-1.95, -.9, .2, .95, 2.0) for y in (1.17, 1.83)]
    with part('Rudder stops', 'Solid steel blocks that stop the tiller at 37 degrees if the control fails.', order=6, inst=[(x, y, 0) for x in (-.62, .62) for y in (-.55, .55)], ex=(0, 0, .55)): bx(-.07, .07, -.09, .09, .5, 1.0, 'dgreen', .01); bx(-.075, .075, -.095, .095, 1.0, 1.06, 'yellow', .004)
    with part('Rudder stock', 'The thick shaft that turns the rudder below.', (0, 0, -2.2), 6): cz(-.8, 1.42, .3, 'machined', seg=56); cz(1.42, 1.55, .22, 'machined', seg=40)
    with part('Rudder carrier bearing', 'Carries the weight of the rudder and seals the stock.', (0, 0, -.2), 6): lathe([(.5, .31), (.5, .6), (.58, .6), (.64, .48), (.82, .46), (.82, .31)], 'castgrey', d='z', seg=56, ch=.01); bolts((0, 0, .58), 'z', .54, 16, .022)
    with part('Tiller', 'Lever clamped on the stock. The rams push its two arms in opposite directions.', (0, 0, 1.3), 4):
        lathe([(.88, .305), (.88, .5), (1.4, .5), (1.4, .305)], 'castgreen', d='z', seg=56, ch=.015)
        for s in (-1, 1):
            prism([(-.2, s * .4), (.2, s * .4), (.14, s * .74), (-.14, s * .74)], zt - .17, zt + .17, 'castgreen', 'z', ch=.02)
            for z in (zt - .15, zt + .15): prism([(-.13, s * .7), (.13, s * .7), (.13, s * .98), (-.13, s * .98)], z - .05, z + .05, 'castgreen', 'z', ch=.012)
    with part('Tiller locking ring', 'Pressed on with oil pressure. It grips the stock by friction and needs no key.', (0, 0, 2.0), 3):
        cz(1.4, 1.46, .4, 'dsteel', seg=40, ri=.225); bolts((0, 0, 1.46), 'z', .33, 10, .03)
        [plug((.36 * math.cos(q), .36 * math.sin(q), 1.46), 'z', .014, 'steel') for q in (.3, 3.45)]
    with part('Crosshead pins and blocks', 'Sliding blocks that let the straight-moving ram turn the tiller arm.', order=3, inst=[(0, -.8, zt), (0, .8, zt)], ex=(0, 0, 2.2)): cz(-.26, .26, .075, 'machined'); bx(-.1, .1, -.1, .1, -.09, .09, 'bronze', .008); cz(.26, .29, .1, 'dsteel')
    with part('Rams', 'Hardened steel plungers pushed by oil at up to about 250 bar.', order=3, inst=[(0, -.8, zt), (0, .8, zt)], exi=lambda i: (0, (-1.5, 1.5)[i], .6)): 
        cx(-1.15, -.13, .115, 'machined', seg=40); cx(.13, 1.15, .115, 'machined', seg=40); [bx(-.15, .15, -.13, .13, s * .13 - .03, s * .13 + .03, 'machined', .008) for s in (-1, 1)]
    for sx in (-1, 1):
        with part('Ram cylinders, ' + ('aft' if sx < 0 else 'forward'), 'Oil enters one diagonal pair of cylinders and leaves the other, which turns the rudder.', order=2, inst=[(0, -.8, 0), (0, .8, 0)], exi=lambda i, sx=sx: (sx * 1.7, (-1.5, 1.5)[i], .6)):
            d = 'x' if sx > 0 else '-x'
            lathe([(.55, .12), (.55, .22), (.6, .22), (.6, .12)], 'bronze', (0, 0, zt), d, 40); bolts((sx * .55, 0, zt), '-x' if sx > 0 else 'x', .18, 8, .012)
            lathe([(.62, .12), (.62, .24), (.72, .24), (.72, .185), (1.5, .185), (1.5, .24), (1.56, .24), (1.56, .12)], 'castgreen', (0, 0, zt), d, 44, ch=.008); bx(sx * 1.25 - .2, sx * 1.25 + .2, -.22, .22, .73, .97, 'castgreen', .015); cz(zt + .17, zt + .26, .05, 'castgreen', sx * 1.4, 0); flange((sx * 1.4, 0, zt + .26), '-z', .085, 'castgreen', n=4)
            lathe([(.86, .185), (.86, .2), (.9, .2), (.9, .185)], 'castgreen', (0, 0, zt), d, 44, ch=.003); boltgrid((sx * 1.25, 0, .75), 'z', (-.19, .19), (-.16, .16), .02); nameplate((sx * 1.18, -.1862, zt), '-y', .16, .09); bolts((sx * 1.5, 0, zt), '-x' if sx > 0 else 'x', .213, 10, .016); bolts((sx * .72, 0, zt), 'x' if sx > 0 else '-x', .213, 8, .014)
    with part('Cylinder end covers', 'Bolted covers with an air vent. Trapped air would make the steering soft.', order=1, inst=[(sx * 1.56, y, zt) for sx in (-1, 1) for y in (-.8, .8)], exi=lambda i: ((-2.6, 2.6)[i // 2], (-1.5, 1.5)[i % 2], .6)): cx(-.05, .05, .2, 'castgreen', seg=40); [bolts((s * .05, 0, 0), 'x' if s > 0 else '-x', .155, 10, .02) for s in (-1, 1)]; cz(.2, .235, .014, 'brass', 0, 0, seg=6)
    with part('Ram seals', 'Packing rings that stop oil leaking along the ram.', order=1, inst=[(sx * .6875, y, zt) for sx in (-1, 1) for y in (-.8, .8)], exi=lambda i: ((-.95, .95)[i // 2], (-1.5, 1.5)[i % 2], .6)): [torus((-.0375 + .025 * k, 0, 0), 'x', .13, .011, 'rubber', 40, 8) for k in range(4)]
    def tank():
        plug((.92, -.302, .06), '-y', .02); nameplate((.2, -.3012, .25), '-y', .22, .14); cutwheel((.45, .3, .2), 'y', .13, 8, 'lgrey')
        bx(-1.0, 1.0, -.3, .3, 0, .42, 'lgrey', .02); disc((-.6, -.3012, .22), '-y', .05, 'level'); gauge((.75, -.31, .28), '-y', .05); cz(.45, .53, .05, 'black', -.88, .15); bx(-1.03, 1.03, -.33, .33, .42, .45, 'lgrey', .006); boltgrid((0, 0, .45), 'z', (-.29, .29), (-.95, -.3, .3, .95), .014)
    def pump(): cx(.12, .42, .13, 'castdark', z=.74, seg=32); cx(.42, .5, .1, 'castdark', z=.74, seg=6); bx(.2, .4, -.06, .06, .86, .96, 'castdark', .008); [cy(s * .12, s * .2, .035, 'steel', .32, .74, seg=18) for s in (-1, 1)]
    def block(): bx(.58, .95, -.2, .2, .45, .62, 'dsteel', .01); [cz(.62, .74, .04, 'black', .64 + .09 * k, 0, seg=14) or cz(.74, .755, .012, 'steel', .64 + .09 * k, 0, seg=6) for k in range(4)]
    with moved(-2.4, 2.4, 0), at(x=-1.06, y=1.5, z=.06):
        with part('Pump unit 1, oil tank', 'Either unit can steer the ship alone. One of them is fed from the emergency switchboard.', (0, 0, 0), 3): tank()
        with part('Pump unit 1, hydraulic pump', 'Its stroke changes on command, so the oil can flow in either direction or not at all.', (1.2, 0, .9), 2): pump()
        with part('Pump unit 1, valve block', 'Isolates the unit automatically if oil is lost.', (1.6, 0, .35), 2): block()
        with part('Pump unit 1, coupling housing', 'Joins motor and pump.', (.85, 0, .9), 2): cx(-.05, .12, .15, 'dsteel', z=.74, seg=32)
        with moved(-.3, 0, .9), at(x=-.06, z=.74): tefc(.86, .235, 'blue', 'Pump motor', .7, order=1)
    with at(x=1.06, y=1.5, z=.06), part('Pump unit 2', 'The same as unit 1, shown in one piece. The second unit stands ready and starts by itself.', (2.4, 2.4, 0), 2):
        tank(); pump(); block(); cx(-.05, .12, .15, 'dsteel', z=.74, seg=32); cx(-.72, -.05, .2, 'castblue', z=.74, seg=40); cx(-.84, -.72, .22, 'blue', z=.74, seg=40); cx(-.1, -.05, .22, 'blue', z=.74, seg=40)
        with at(z=.74):
            for k in range(36):
                with at(rx=10 * k): bx(-.7, -.12, -.004, .004, .19, .228, 'blue', 0)
            bx(-.5, -.28, -.09, .09, .2, .33, 'blue', .008); [bx(x - .04, x + .04, -.18, .18, -.29, -.18, 'blue', .008) for x in (-.6, -.2)]
    with part('Hydraulic pipes', 'High-pressure lines that join the pumps to the four cylinders.', (0, 1.0, 3.0), 1):
        for sy in (-1, 1):
            for sx in (-1, 1): y = sy * .8; h = 1.52 + .07 * sy; pipe([(sx * 1.4, y, zt + .26), (sx * 1.4, y, h), (sx * (1.4 + .05 * sy), 1.36, h), (sx * (1.4 + .05 * sy) if sx > 0 else -.4 + .05 * sy, 1.36, h) , (sx * (1.4 + .05 * sy) if sx > 0 else -.4 + .05 * sy, 1.36, .68)], .024, 'steel', .08, 10)
    with part('Rudder angle feedback', 'Measures the real rudder angle and reports it to the bridge.', (0, 0, 2.6), 0):
        cz(1.55, 1.7, .09, 'dsteel'); cz(1.7, 1.78, .16, 'alu', seg=40); prism([(0, -.012), (.42, -.006), (.42, .006), (0, .012)], 1.78, 1.79, 'red', 'z', ch=0); disc((0, 0, 1.781), 'z', .15, 'rudder')
        jbox((0, -.085, 1.62), .08, .07, .05, 'lgrey', '-y', 1, 'cblack', .05)
    with part('Expansion tank', 'Keeps the oil system full.', (0, 2.0, 2.0), 0):
        bx(-.35, .35, 1.95, 2.35, 1.6, 2.0, 'lgrey', .012); [bx(x - .03, x + .03, 2.12, 2.18, 0, 1.6, 'lgrey', .006) for x in (-.28, .28)]; disc((0, 1.9488, 1.82), '-y', .05, 'level')
        nameplate((.2, 1.9488, 1.92), '-y', .12, .07); lathe([(0, 0), (0, .06), (.04, .06), (.05, 0)], 'black', (-.2, 2.15, 2.0), 'z', 20); plug((0, 2.0, 1.6), '-z', .02); [bx(x - .06, x + .06, 2.09, 2.21, 0, .012, 'lgrey', .003) or bolt((x, 2.11, .012), 'z', .01) for x in (-.28, .28)]


def handle_lever(x):
    """Change-over lever between two filters."""
    cy(-.16, -.13, .022, 'steel', x, .06, seg=16); bx(x - .012, x + .012, -.172, -.16, .05, .2, 'red', .005)
def fanblade(a, mat):
    with at(rx=a): add([(.63, -.03, .2), (.63, .0, .33), (.72, .03, .33), (.72, .01, .2), (.634, -.03, .2), (.634, .0, .33), (.724, .03, .33), (.724, .01, .2)], [[0, 1, 2, 3], [7, 6, 5, 4], [0, 4, 5, 1], [1, 5, 6, 2], [2, 6, 7, 3], [3, 7, 4, 0]], mat)

@model('diesel_generator', 'Diesel generator set', 'Generation and storage')
def diesel_generator():
    N, P = 7, .62; X = [.5 + (i - 3) * P + 1.0 for i in range(N)]; x0, x1 = X[0] - P * .6, X[-1] + P * .62; ZC = 1.35; R = .2; ROD = .82; TH = [0, 103, 206, 309, 51, 154, 257]; G, D = 'castgreen', 'castdgreen'
    pin = lambda i: (R * math.sin(math.radians(TH[i])), R * math.cos(math.radians(TH[i]))); cr = lambda i: pin(i)[1] + math.sqrt(ROD ** 2 - pin(i)[0] ** 2); INS = [(x, 0, 0) for x in X]; B = [X[0] - P / 2 + i * P for i in range(N + 1)]
    with part('Common base frame', 'Carries engine and alternator as one unit, and holds the lubricating oil.', (0, 0, -1.05), 0):
        for s in (-1, 1):
            bx(-4.1, 3.95, s * .85 - .012, s * .85 + .012, .13, .7, 'dgreen', .003); [bx(-4.1, 3.95, s * .85 - .13, s * .85 + .13, a, b, 'dgreen', .004) for a, b in ((.12, .145), (.68, .705))]; [bx(x - .008, x + .008, *sorted((s * .862, s * .975)), .145, .68, 'dgreen', .002) for x in [-3.7 + .62 * k for k in range(13)]]
            [bx(a, b, s * .85 - .2, s * .85 + .2, .705, .74, 'dgreen', .004) for a, b in ((-3.95, -1.6), (x0 - .02, x1 + .02))]; bead([(-4.08, s * .865, .147), (3.93, s * .865, .147)], .006, 'dgreen')
        for x in (-4.05, -3.0, -1.9, -.8, .3, 1.5, 2.7, 3.9): bx(x - .01, x + .01, -.84, .84, .16, .68, 'dgreen', .003); [bx(x - .06, x + .06, -.84, .84, a, a + .018, 'dgreen', .003) for a in (.15, .662)]
        bx(-.7, 3.4, -.75, .75, .16, .22, 'dgreen', .01); [lug((x, s * .985, .5), 'y', .12, .16, .03, 'dgreen') or bx(x - .05, x + .05, *sorted((s * .855, s * .99)), .44, .56, 'dgreen', .004) for x in (-3.5, 3.4) for s in (-1, 1)]; plug((3.4, -.4, .19), 'x', .025); cy(-.98, -.86, .05, 'dgreen', 1.9, .42, seg=24); cy(-1.0, -.98, .055, 'brass', 1.9, .42, seg=8)
    with part('Rubber mounts', 'Keep engine vibration out of the ship structure.', order=1, inst=[(x, s * .85, 0) for x in (-3.8, -2.4, -.9, .7, 2.2, 3.6) for s in (-1, 1)], ex=(0, 0, -1.3)):
        bx(-.13, .13, -.1, .1, 0, .016, 'dsteel', .004); [bolt((x, y, .016), 'z', .012) for x in (-.1, .1) for y in (-.07, .07)]; lathe([(.016, .0), (.016, .095), (.03, .1), (.045, .085), (.06, .092), (.075, .085), (.098, .078), (.098, 0)], 'rubber', (0, 0, 0), 'z', 36, ch=0); cz(.096, .12, .08, 'dsteel', seg=32)
    with part('Engine block', 'One-piece casting that holds the crankshaft, cylinder liners and camshaft.', (0, 0, 0), 9, case=True):
        prism([(.56, .76), (.76, .76), (.76, .83), (.66, .86), (.62, .95), (.62, 1.75), (.54, 2.2), (.44, 2.2), (.44, 1.8), (.56, 1.7)], x0, x1, D, 'x', ch=.012); prism([(-.76, .76), (-.56, .76), (-.56, .98), (-.62, .98), (-.66, .86), (-.76, .83)], x0, x1, D, 'x', ch=.012)
        prism(rect(x1 - x0, .74, (x0 + x1) / 2, 1.33), -.62, -.57, D, 'y', [rrect(.36, .46, .05, x, 1.35, 4) for x in X], ch=.008); prism([(-.63, 1.64), (-.63, 1.7), (-.32, 1.7), (-.3, 1.72), (-.3, 2.0), (-.26, 2.0), (-.26, 1.64)], x0, x1, D, 'x', ch=.008); prism([(-.75, 1.98), (-.75, 2.02), (-.52, 2.03), (-.5, 2.06), (-.5, 2.2), (-.42, 2.2), (-.42, 2.05), (-.26, 2.03), (-.26, 1.98)], x0, x1, D, 'x', ch=.008)
        for x in X: prism(rrect(.44, .56, .06, x, 1.35, 4), -.634, -.618, D, 'y', [rrect(.36, .46, .05, x, 1.35, 4)], ch=.003); prism(rrect(.4, .5, .06, x, 1.35, 4), .62, .64, G, 'y', ch=.006); boltgrid((x, .64, 1.35), 'y', (-.17, .17), (-.21, 0, .21), .011)
        for i, b in enumerate(B): x = min(max(b, x0 + .04), x1 - .04); bx(x - .022, x + .022, .6, .665, .86, 2.14, D, .01); bx(x - .022, x + .022, -.665, -.6, .84, 1.65, D, .01); [bolt((x, s * .7, .83), 'z', .022) for s in (-1, 1)]
        for b in B: prism([(-.58, 1.0), (-.2, 1.0)] + circ(.17, 20, 0, ZC, 200, -20) + [(.2, 1.0), (.58, 1.0), (.58, 1.7), (.45, 1.8), (.45, 2.16), (-.43, 2.16), (-.43, 2.0), (-.29, 1.98), (-.29, 1.66), (-.58, 1.66)], b - .04, b + .04, D, 'x', ch=.006)
        prism(rect(x1 - x0, .98, (x0 + x1) / 2, .02), 2.14, 2.2, D, 'z', [circ(.2, 40, x) for x in X], ch=.008); [cz(2.2, 2.215, .03, D, x + a, b, seg=20) for x in X for a in (-.21, .21) for b in (-.27, .27)]
        for x in (x0, x1): prism([(-.6, .8), (-.42, .8)] + circ(.42, 24, 0, ZC, 180, 0) + [(.42, .8), (.6, .8), (.6, 1.72), (.45, 2.14), (-.42, 2.14), (-.42, 2.0), (-.29, 1.98), (-.29, 1.66), (-.6, 1.66)], x - .012, x + .012, D, 'x', ch=.004)
        nameplate((X[3] + P / 2, .665, 1.9), 'y', .22, .14)
    with part('Crankcase doors', 'Inspection doors with relief valves that open if oil mist ignites.', order=1, inst=INS, ex=(0, -1.15, -1.38), case=True):
        prism(rrect(.43, .55, .06, 0, 1.35, 4), -.652, -.636, G, 'y', ch=.004); prism(rrect(.34, .46, .05, 0, 1.35, 4), -.66, -.65, G, 'y', ch=.004); lathe([(0, 0), (0, .125), (.012, .125), (.016, .108), (.05, .108), (.062, .1), (.062, .03), (.075, .02), (.075, 0)], 'red', (0, -.658, 1.37), '-y', 40, ch=0); [bx(.112 * math.cos(a) - .006, .112 * math.cos(a) + .006, -.705, -.672, 1.37 + .112 * math.sin(a) - .006, 1.37 + .112 * math.sin(a) + .006, 'black', 0) for a in [2 * PI * k / 20 for k in range(20)]]
        boltgrid((0, -.652, 1.35), '-y', (-.185, .185), (-.23, 0, .23), .012); [bolt((0, -.652, 1.35 + s * .25), '-y', .012) for s in (-1, 1)]; bow((-.06, -.66, 1.185), (.06, -.66, 1.185), '-y', .03, .007, 'steel')
    with part('Camshaft doors', 'Cover the camshaft and fuel pump drive.', order=1, inst=INS, ex=(0, -1.15, -1.32), case=True): bx(-.3092, .3092, -.65, -.634, 1.655, 2.0, G, .003); prism(rrect(.5, .24, .04, 0, 1.828, 3), -.658, -.65, G, 'y', ch=.004); [bolt((x, -.65, z), '-y', .01) for x in (-.27, 0, .27) for z in (1.682, 1.974)]
    with part('Crankshaft', 'Forged shaft with one throw per cylinder. The counterweights balance the moving masses.', (0, 0, -1.02), 6):
        with at(z=ZC):
            for b in B: cx(b - .07, b + .07, .155, 'machined', seg=48); cx(b - .072, b - .068, .165, 'castdark', seg=48, ch=0); cx(b + .068, b + .072, .165, 'castdark', seg=48, ch=0)
            for i, x in enumerate(X):
                with at(x=x, rx=-TH[i]):
                    cx(-.12, .12, .13, 'machined', z=R, seg=48); cz(R + .1285, R + .1305, .012, 'black', 0, 0, seg=12, ch=0)
                    for s in (-1, 1): prism(fillet([(-.1, .335), (.1, .335), (.175, .22), (.185, -.06), (-.185, -.06), (-.175, .22)], .04, 4), *sorted((s * .115, s * .2)), 'castdark', 'x', ch=.01); prism([(-.185, -.05), (-.27, -.12)] + circ(.335, 16, 0, 0, 205, 335) + [(.27, -.12), (.185, -.05)], *sorted((s * .118, s * .197)), 'castdark', 'x', ch=.008); [bolt((s * .1575, y, -.325), '-z', .016) for y in (-.09, .09)]
            cx(x0 - .28, B[0], .16, 'machined', seg=48); cx(x0 - .3, x0 - .25, .24, 'machined', seg=56); cx(B[-1], x1 + .16, .13, 'machined', seg=40); n = 44; prism([(r * math.cos(2 * PI * (i + o) / n), r * math.sin(2 * PI * (i + o) / n)) for i in range(n) for o, r in ((-.27, .2), (-.12, .222), (.12, .222), (.27, .2))], x1 + .03, x1 + .1, 'steel', 'x', ch=.002)
    with part('Main bearing caps', 'Bolted from below. They hold the crankshaft in the block.', order=5, inst=[(b, 0, ZC) for b in B], ex=(0, 0, -1.22)): prism([(-.26, -.002)] + circ(.175, 20, 0, 0, 180, 360) + [(.26, -.002), (.25, -.2), (.2, -.27), (-.2, -.27), (-.25, -.2)], -.05, .05, 'castgrey', 'x', ch=.008); lathe([(-.045, .158), (-.045, .174), (.045, .174), (.045, .158)], 'bronze', seg=40, a0=92, a1=268, ch=0); [bolt((0, s * .215, -.24), '-z', .022) for s in (-1, 1)]
    def end(a, b): lathe([(-.068, .145), (-.068, .18), (-.06, .188), (.06, .188), (.068, .18), (.068, .145)], 'castgrey', seg=48, a0=a, a1=b, ch=0); lathe([(-.066, .132), (-.066, .146), (.066, .146), (.066, .132)], 'bronze', seg=48, a0=a, a1=b, ch=0)
    with part('Connecting rod caps', 'Lower halves of the crank bearings. Two bolts hold each one to its rod.', (0, 0, -1.25), 5):
        for i in range(N):
            y, z = pin(i)
            with at(x=X[i], y=-y, z=ZC + z, rx=-math.degrees(math.asin(y / ROD))):
                end(92, 268)
                for s in (-1, 1): bx(-.055, .055, *sorted((s * .15, s * .235)), -.07, -.001, 'castgrey', .01); cz(-.12, -.05, .018, 'steel', 0, s * .205, seg=16); lathe([(0, 0), (0, .03), (.03, .03), (.036, .024), (.036, 0)], 'steel', (0, s * .205, -.07), '-z', 6, ch=0)
    with part('Connecting rods', 'Join pistons and crankshaft.', (0, 0, -.62), 6):
        for i in range(N):
            y, z = pin(i)
            with at(x=X[i], y=-y, z=ZC + z, rx=-math.degrees(math.asin(y / ROD))):
                end(-74, 74)
                for s in (-1, 1): bx(-.055, .055, *sorted((s * .15, s * .235)), .001, .07, 'castgrey', .01); cz(.05, .1, .018, 'steel', 0, s * .205, seg=16); lathe([(0, 0), (0, .03), (.03, .03), (.036, .024), (.036, 0)], 'steel', (0, s * .205, .07), 'z', 6, ch=0)
                prism([(-.085, .165), (.085, .165), (.055, .3), (.045, .7), (-.045, .7), (-.055, .3)], -.012, .012, 'castgrey', 'x', ch=.004); [prism([(s * .085, .165), (s * .062, .3), (s * .052, .72), (s * .03, .72), (s * .038, .3), (s * .055, .165)], -.034, .034, 'castgrey', 'x', ch=.005) for s in (-1, 1)]
                lathe([(-.06, .066), (-.06, .092), (-.052, .1), (.052, .1), (.06, .092), (.06, .066)], 'castgrey', (0, 0, ROD), seg=40, ch=0); lathe([(-.058, .056), (-.058, .067), (.058, .067), (.058, .056)], 'bronze', (0, 0, ROD), seg=40, ch=0)
    with part('Pistons', 'Steel crown with an iron skirt, cooled by oil. The rings seal the gas.', (0, 0, 1.05), 4):
        for i in range(N):
            with at(x=X[i], z=ZC + cr(i)):
                lathe([(-.17, .13), (-.17, .154), (-.16, .157), (.055, .157), (.06, .152), (.066, .152), (.07, .157), (.098, .157), (.098, .148), (.113, .148), (.113, .157), (.128, .157), (.128, .148), (.143, .148), (.143, .157), (.158, .157), (.158, .148), (.173, .148), (.173, .156), (.2, .155), (.207, .148), (.205, .135), (.172, .1), (.165, .05), (.176, 0), (.12, 0), (.12, .12)], 'castgrey', d='z', seg=56, ch=0); [cz(z, z + .0115, .1585, 'steel', ri=.147, seg=56, ch=0) for z in (.1, .13, .16)]
                cx(-.135, .135, .055, 'machined', seg=32); [cx(*sorted((s * .1, s * .15)), .078, 'castgrey', ri=.055, seg=32) for s in (-1, 1)]
    with part('Cylinder liners', 'Replaceable sleeves in which the pistons run.', order=5, inst=INS, ex=(0, 0, .52)): lathe([(1.62, .16), (1.62, .18), (1.64, .186), (1.98, .186), (1.99, .194), (2.0, .194), (2.01, .186), (2.03, .186), (2.04, .195), (2.196, .195), (2.2, .2), (2.2, .235), (2.29, .235), (2.3, .23), (2.3, .16)], 'castgrey', d='z', seg=60, ch=0); [torus((0, 0, z), 'z', .19, .0055, 'rubber', 56, 8) for z in (1.995, 2.035)]; [cz(z, z + .002, .161, 'dsteel', ri=.1595, seg=48, ch=0) for z in (2.25, 2.27)]
    with part('Cylinder heads', 'One per cylinder, with inlet and exhaust valves and the injector.', order=3, inst=INS, ex=(0, 0, 1.55)):
        prism(rrect(.52, .68, .05, 0, 0, 4), 2.302, 2.6, D, 'z', [circ(.034, 20, 0, -.02)], ch=.014); prism(rrect(.49, .63, .04, 0, -.01, 4), 2.6, 2.625, D, 'z', [circ(.034, 20, 0, -.02)], ch=.004); cz(2.285, 2.304, .19, 'steel', ri=.15, seg=48, ch=.003)
        for sx in (-1, 1):
            for sy in (-1, 1): cz(2.6, 2.76, .024, 'steel', sx * .205, sy * .27, seg=20); lathe([(2.625, 0), (2.625, .044), (2.69, .044), (2.7, .036), (2.7, 0)], 'steel', (sx * .205, sy * .27, 0), 'z', 6, ch=0); cz(2.618, 2.626, .05, 'steel', sx * .205, sy * .27, seg=24, ch=0)
            for y in (.07, .2): cz(2.262, 2.3, .062, 'steel', sx * .085, y - .05, seg=36, r2=.03, ch=0)
        cyl((0, .33, 2.47), (0, .395, 2.47), .1, D, seg=36); lathe([(0, .07), (0, .125), (.018, .125), (.018, .07)], D, (0, .377, 2.47), 'y', 36); cyl((0, -.33, 2.5), (0, -.36, 2.5), .055, D, seg=28); [cy(-.355, -.335, .032, 'dsteel', x, 2.4, seg=6) for x in (-.16, .16)]; cy(-.4, -.335, .014, 'brass', .1, 2.36, seg=12); cy(-.42, -.4, .024, 'red', .1, 2.36, seg=8)
    with part('Rocker arms and valve springs', 'Open the inlet and exhaust valves when the push rods lift them.', order=2, inst=INS, ex=(0, 0, 1.8)):
        for sx in (-1, 1):
            for y in (.07, .2): pipe(helix((sx * .1, y, 2.635), 'z', .029, .0185, 5, 16), .0048, 'steel', 0, 8); cz(2.628, 2.77, .008, 'machined', sx * .1, y, seg=12); lathe([(2.732, .012), (2.732, .036), (2.74, .037), (2.75, .02), (2.75, .012)], 'steel', (sx * .1, y, 0), 'z', 24, ch=0); cz(2.627, 2.635, .038, 'steel', sx * .1, y, seg=24, ch=0)
            prism(fillet([(-.255, 2.775), (-.24, 2.815), (-.1, 2.85), (0, 2.852), (.215, 2.8), (.225, 2.775), (.1, 2.775), (-.05, 2.755), (-.2, 2.765)], .012, 3), sx * .1 - .017, sx * .1 + .017, 'castgrey', 'x', ch=.004); cx(sx * .1 - .035, sx * .1 + .035, .036, 'castgrey', y=-.05, z=2.8, seg=28); cx(sx * .1 - .055, sx * .1 + .055, .022, 'machined', y=-.05, z=2.8, seg=24); bx(sx * .1 - .02, sx * .1 + .02, .05, .22, 2.768, 2.782, 'steel', .003)
            bx(sx * .148 - .009, sx * .148 + .009, -.085, -.015, 2.627, 2.825, 'castgrey', .006); cz(2.628, 2.78, .011, 'steel', sx * .1, -.235, seg=14); cz(2.815, 2.84, .008, 'steel', sx * .1, -.235, seg=10); cz(2.822, 2.832, .015, 'steel', sx * .1, -.235, seg=6, ch=0)
    with part('Head covers', 'Keep the oil in and the noise down.', order=1, inst=INS, ex=(0, 0, 2.4), case=True):
        prism(rrect(.5, .64, .05, 0, -.01, 4), 2.628, 2.65, G, 'z', [rrect(.46, .6, .035, 0, -.01, 4)], ch=.003); t = [rrect(.47 - d, .61 - d, .05, 0, -.01, 4) for d in (0, .012, .05, .1)]; zs = (2.65, 2.88, 2.935, 2.95); n = len(t[0]); add([(p[0], p[1], z) for q, z in zip(t, zs) for p in q], [[a * n + j, a * n + (j + 1) % n, (a + 1) * n + (j + 1) % n, (a + 1) * n + j] for a in range(3) for j in range(n)] + [[3 * n + j for j in range(n)]], G)
        for y in (-.19, .17): cz(2.945, 2.955, .03, 'steel', 0, y, seg=24, ch=0); lathe([(0, 0), (0, .014), (.012, .014), (.014, .032), (.03, .034), (.036, .028), (.036, 0)], 'plastic', (0, y, 2.952), 'z', 10, ch=0)
        pipe([(-.1, -.01, 2.945), (-.1, -.01, 3.01), (.1, -.01, 3.01), (.1, -.01, 2.945)], .0095, 'steel', .02, 12); bx(-.235, .235, -.3305, -.324, 2.72, 2.8, G, .004)
    with part('Fuel injectors', 'Spray fuel into the cylinder at high pressure.', order=2, inst=[(x, -.02, 0) for x in X], ex=(0, 0, 2.2)): lathe([(2.245, 0), (2.25, .012), (2.29, .014), (2.292, .02), (2.36, .022), (2.37, .028), (2.62, .028), (2.625, .038), (2.65, .038), (2.655, .03), (2.7, .03), (2.7, 0)], 'machined', (0, 0, 0), 'z', 28, ch=0); cz(2.7, 2.735, .034, 'dsteel', seg=6); cz(2.735, 2.78, .016, 'steel', seg=20); torus((0, 0, 2.45), 'z', .028, .003, 'rubber', 28, 6); bx(-.052, .052, -.02, .02, 2.655, 2.675, 'dsteel', .005)
    with part('Fuel injection pumps', 'One per cylinder, driven by the camshaft.', order=1, inst=[(x, -.62, 2.02) for x in X], ex=(0, -.8, .7)):
        prism(rrect(.19, .17, .02, 0, 0, 3), .012, .035, 'dsteel', 'z', ch=.003); [bolt((a, b, .035), 'z', .009) for a in (-.075, .075) for b in (-.062, .062)]; lathe([(.03, 0), (.03, .058), (.05, .066), (.16, .066), (.175, .072), (.215, .072), (.23, .062), (.26, .056), (.28, .042), (.28, 0)], 'castgrey', (0, 0, 0), 'z', 40, ch=0); lathe([(.28, 0), (.28, .036), (.29, .04), (.33, .04), (.34, .034), (.34, .018), (.36, .018), (.36, 0)], 'dsteel', (0, 0, 0), 'z', 6, ch=0); cx(-.13, .13, .009, 'machined', y=-.05, z=.1, seg=12); cy(-.095, -.05, .02, 'steel', z=.2, seg=6); bx(-.03, .03, -.071, -.06, .115, .16, 'stainless', .002)
    with part('Fuel pipes', 'High-pressure pipes from pump to injector, in a shielding sleeve.', (0, -1.25, .95), 1):
        for x in X: pipe([(x, -.62, 2.385), (x, -.62, 2.56), (x, -.35, 2.56)], .013, 'steel', .06, 14); cz(2.385, 2.41, .021, 'dsteel', x, -.62, seg=6); cy(-.372, -.35, .022, 'dsteel', x, 2.56, seg=6); cy(-.78, -.7, .014, 'corange', x, 2.12, seg=12); cz(2.1, 2.14, .04, 'corange', x, -.78, seg=20, ch=.006)
        pipe([(x0, -.78, 2.12), (x1, -.78, 2.12)], .03, 'corange', 0, 24); [cx(*sorted((x, x + s * .02)), .042, 'dsteel', y=-.78, z=2.12, seg=6) for x, s in ((x0, -1), (x1, 1))]
    with part('Camshaft', 'Its cams time the valves and fuel pumps. It turns at half engine speed.', (0, -.62, 0), 4):
        cx(x0 - .02, x1 + .04, .045, 'machined', y=-.46, z=1.86, seg=36); [cx(b - .035, b + .035, .072, 'machined', y=-.46, z=1.86, seg=40) for b in B[1:-1]]; [cx(b + s * .05 - .012, b + s * .05 + .012, .062, 'castdark', y=-.46, z=1.86, seg=36) or bolts((b + s * .062, -.46, 1.86), 'x' if s > 0 else '-x', .052, 6, .005) for b in B[1:-1] for s in (-1, 1)]
        for i, x in enumerate(X): [prism([(-.46 + (.08 + .05 * max(0, math.cos(t - math.radians(TH[i] / 2 + o))) ** 5) * math.cos(t), 1.86 + (.08 + .05 * max(0, math.cos(t - math.radians(TH[i] / 2 + o))) ** 5) * math.sin(t)) for t in [2 * PI * k / 48 for k in range(48)]], x + d - .025, x + d + .025, 'steel', 'x', ch=.003) for d, o in ((-.12, 0), (0, 120), (.12, 230))]
    with part('Exhaust manifold', 'Insulated pipe that leads the exhaust to the turbocharger.', (0, .55, 1.55), 2):
        for i, x in enumerate(X): a = x - P / 2 + (.012 if i else -.1); b = x + P / 2 - (.012 if i < N - 1 else .1); cx(a, b, .16, 'galv', y=.62, z=2.62, seg=48, ch=.006); [torus((q, .62, 2.62), 'x', .1605, .005, 'galv', 48, 6) for q in (a + .03, x - .12, x + .12, b - .03)]; cyl((x, .398, 2.47), (x, .56, 2.585), .085, 'galv', seg=32); lathe([(0, .07), (0, .12), (.016, .12), (.016, .07)], 'dsteel', (x, .397, 2.47), 'y', 32); [bolt((x + s * .102, .413, 2.47), 'y', .01) for s in (-1, 1)]; cy(.62, .8, .006, 'stainless', x + .05, 2.62, seg=10); cy(.8, .85, .018, 'gplastic', x + .05, 2.62, seg=16)
        for b in B[1:-1]: lathe([(-.012 + .004 * k, .15 if k % 2 else .13) for k in range(7)] + [(.012, .1), (-.012, .1)], 'stainless', (b, .62, 2.62), 'x', 40, ch=0)
        cx(B[-1] - .1, x1 + .0, .15, 'galv', y=.62, z=2.62, seg=40)
    with part('Charge air manifold', 'Feeds cooled, compressed air to the cylinders.', (0, .75, 0), 3):
        prism(fillet([(.57, 1.96), (.84, 1.96), (.84, 2.24), (.64, 2.26), (.57, 2.2)], .05, 4), x0, x1, D, 'x', ch=.012)
        for x in X: prism(rrect(.17, .16, .03, x, 2.28, 3), .4, .62, D, 'y', ch=.006); prism(rrect(.13, .15, .02, x, 2.1, 3), .84, .85, G, 'y', ch=.003); boltgrid((x, .85, 2.1), 'y', (-.05, .05), (-.06, .06), .007)
    with part('Turbocharger', 'Exhaust gas drives its turbine; the compressor pushes more air into the engine.', (.8, 0, .95), 2):
        with at(x=x1 + .3, y=.15, z=2.78):
            lathe([(-.42, .1), (-.42, .2), (-.4, .27), (-.36, .285), (-.2, .33), (-.1, .32), (-.08, .28), (-.08, .12)], 'insul', seg=56, ch=.01); [torus((x, 0, 0), 'x', r, .006, 'galv', 56, 6) for x, r in ((-.36, .288), (-.21, .33))]; lathe([(-.085, .1), (-.085, .24), (-.06, .25), (-.045, .24), (-.045, .19), (.09, .19), (.09, .24), (.12, .25), (.12, .1)], 'castgrey', seg=48); bolts((-.045, 0, 0), 'x', .218, 16, .008)
            v = [((.2 + .02 * i / 40) * math.cos(2 * PI * i / 40), (.2 + .02 * i / 40) * math.sin(2 * PI * i / 40), .055 + .045 * i / 40) for i in range(41)]; k = 18; add([(.21 + r * math.sin(2 * PI * j / k), (math.hypot(a, b) + r * math.cos(2 * PI * j / k)) * a / math.hypot(a, b), (math.hypot(a, b) + r * math.cos(2 * PI * j / k)) * b / math.hypot(a, b)) for a, b, r in v for j in range(k)], [[i * k + j, i * k + (j + 1) % k, (i + 1) * k + (j + 1) % k, (i + 1) * k + j] for i in range(40) for j in range(k)] + [list(range(k)), [40 * k + j for j in range(k)]], 'castgrey')
            lathe([(.12, .1), (.12, .25), (.3, .25), (.34, .2), (.37, .175), (.37, .13), (.3, .12)], 'castgrey', seg=48); bolts((.3, 0, 0), 'x', .232, 12, .008); lathe([(.37, .12), (.37, .235), (.385, .245), (.4, .25), (.4, .12)], 'galv', seg=48, ch=.003); lathe([(.72, 0), (.72, .268), (.735, .27), (.75, .262), (.75, 0)], 'galv', seg=48, ch=.003); cx(.4, .72, .235, 'black', seg=40, ch=0); [bx(.4, .72, .262 * math.cos(a) - .004, .262 * math.cos(a) + .004, .262 * math.sin(a) - .004, .262 * math.sin(a) + .004, 'galv', .001) for a in [2 * PI * j / 12 for j in range(12)]]; [torus((.42 + .031 * j, 0, 0), 'x', .25, .006, 'galv', 48, 6) for j in range(10)]
            cz(.2, .6, .17, 'insul', -.25, 0, seg=40); [torus((-.25, 0, z), 'z', .171, .005, 'galv', 48, 6) for z in (.34, .5)]; flange((-.25, 0, .62), '-z', .25, 'galv', n=12, bore=.15); cyl((.22, .03, -.24), (.22, .24, -.44), .09, 'castgrey', seg=32); lathe([(0, .07), (0, .13), (.02, .13), (.02, .07)], 'castgrey', (.22, .225, -.43), (0, .21, -.2), 32); cyl((-.2, .25, -.05), (-.33, .45, -.15), .12, 'insul', seg=32)
            prism([(-.16, -.42), (.16, -.42), (.13, -.19), (-.13, -.19)], -.05, .1, D, 'x', ch=.01); bx(-.09, .14, -.2, .2, -.44, -.415, D, .006); [bolt((x, s * .17, -.415), 'z', .012) for x in (-.06, .11) for s in (-1, 1)]; nameplate((.02, -.19, 0), '-y', .1, .06); pipe([(.02, 0, .19), (.02, 0, .26), (.02, -.2, .3), (.02, -.3, .1)], .012, 'steel', .05, 10)
    with part('Charge air cooler', 'Cools the compressed air so more of it fits in the cylinder.', (.85, 0, 0), 3):
        with at(x=x1 + .42, y=.35, z=1.8):
            prism(rrect(.65, .72, .03, .025, 0, 3), -.36, .28, D, 'z', ch=.012); [bx(-.302, .352, -.363, .363, z - .012, z + .012, D, .005) for z in (-.33, -.1, .1, .25)]; prism(rrect(.55, .56, .03, .025, -.04, 3), -.392, -.355, G, 'y', ch=.006); boltgrid((.025, -.392, -.04), '-y', (-.24, -.08, .08, .24), (-.25, .25), .01); boltgrid((.025, -.392, -.04), '-y', (-.24, .24), (-.1, .06), .01)
            for z in (-.2, .1): cyl((.025, -.39, z), (.025, -.5, z), .05, G, seg=28); flange((.025, -.52, z), 'y', .085, G, n=4, bore=.045)
            plug((.2, -.392, -.3), '-y', .012); nameplate((.025, -.392, -.05), '-y', .14, .08)
    with part('Gear-driven pumps', 'Cooling water and lubricating oil pumps on the free end, driven by the crankshaft.', (.95, 0, -.45), 3):
        with at(x=x1 + .02):
            prism(rrect(1.24, .54, .08, 0, 1.12, 5), .17, .21, D, 'x', ch=.01); prism(rrect(1.2, .5, .08, 0, 1.12, 5), 0, .18, D, 'x', [circ(.25, 32, 0, 1.12)], ch=.004); [bolt((.21, y, z), 'x', .012) for y in (-.58, -.2, .2, .58) for z in (.88, 1.36)]
            for y, z, r in ((-.38, 1.12, .165), (.38, 1.12, .165), (0, 1.02, .12)): lathe([(.2, 0), (.2, r * .8), (.24, r * .8), (.25, r), (.37, r), (.38, r * 1.08), (.4, r * 1.08), (.41, r * .9), (.43, r * .55), (.46, r * .5), (.46, 0)], G, (0, y, z), 'x', 44, ch=0); bolts((.4, y, z), 'x', r * .98, 8, .008); cyl((.31, y, z + r * .7), (.31, y, z + r * 1.35), r * .36, G, seg=24); lathe([(0, 0), (0, r * .58), (.014, r * .58), (.014, 0)], G, (.31, y, z + r * 1.3), 'z', 28); cyl((.46, y, z), (.5, y, z), r * .4, G, seg=24); lathe([(0, r * .3), (0, r * .64), (.014, r * .64), (.014, r * .3)], G, (.5, y, z), 'x', 28)
    with part('Oil cooler and filters', 'Clean and cool the lubricating oil.', (0, -1.3, -1.05), 0):
        with at(x=X[0] + .25, y=-.92, z=.78):
            for k in range(3): x = .26 * k; lathe([(0, 0), (0, .09), (.03, .11), (.46, .11), (.47, .128), (.5, .128), (.505, .118), (.55, .1), (.575, .05), (.575, 0)], 'castgrey', (x, 0, 0), 'z', 44, ch=0); bolts((x, 0, .5), 'z', .119, 8, .007); cz(.575, .6, .022, 'steel', x, 0, seg=6); cz(.6, .625, .01, 'brass', x, 0, seg=12); plug((x, -.1, .05), '-y', .011)
            bx(-.14, .66, -.13, .13, -.04, .03, 'castgrey', .012); [handle_lever(.13 + .26 * k) for k in range(2)]; gauge((.13, -.14, .53), '-y', .045); cz(.03, .49, .007, 'steel', .13, -.12, seg=8)
            [bx(a, a + .035, -.13, .13, -.04, .5, D, .006) for a in (1.0, 1.73)]; [bx(1.043 + .0262 * k, 1.054 + .0262 * k, -.115, .115, 0, .46, 'stainless', .002) for k in range(26)]; [cx(.98, 1.79, .011, 'steel', y=y, z=z, seg=12) for y in (-.105, .105) for z in (.03, .43)]; [cx(1.765, 1.79, .02, 'steel', y=y, z=z, seg=6) for y in (-.105, .105) for z in (.03, .43)]; [cx(.93, 1.0, .035, D, y=y, z=z, seg=24) for y in (-.05, .05) for z in (.1, .36)]; [flange((.92, y, z), 'x', .06, D, n=4, t=.012) for y in (-.05,) for z in (.1, .36)]
    with part('Flywheel', 'Smooths the turning speed between firing strokes.', (-.42, 0, 0), 5):
        n = 110
        with at(z=ZC): prism([(r * math.cos(2 * PI * (i + o) / n), r * math.sin(2 * PI * (i + o) / n)) for i in range(n) for o, r in ((-.27, .56), (-.14, .585), (.14, .585), (.27, .56))], x0 - .36, x0 - .32, 'steel', 'x', [circ(.5, 48)], ch=.002); lathe([(x0 - .36, .1), (x0 - .36, .26), (x0 - .34, .3), (x0 - .34, .46), (x0 - .365, .5), (x0 - .365, .552), (x0 - .302, .552), (x0 - .302, .1)], 'castdark', seg=72, ch=.004); bolts((x0 - .36, 0, 0), '-x', .2, 12, .022); [cx(x0 - .342, x0 - .338, .03, 'black', y=.38 * math.cos(a), z=.38 * math.sin(a), seg=20, ch=0) for a in [2 * PI * k / 8 for k in range(8)]]
    with part('Flywheel guard', 'Covers the flywheel and coupling.', (0, 0, 1.3), 1, case=True):
        lathe([(x0 - .62, .624), (x0 - .62, .63), (x0 - .05, .63), (x0 - .05, .624)], 'yellow', (0, 0, ZC), a0=-90, a1=90, seg=72, ch=0); [lathe([(a, .625), (a, .65), (a + .02, .65), (a + .02, .625)], 'yellow', (0, 0, ZC), a0=-90, a1=90, seg=72, ch=0) for a in (x0 - .62, x0 - .345, x0 - .07)]
        for s in (-1, 1): bx(x0 - .62, x0 - .05, *sorted((s * .624, s * .63)), ZC - .3, ZC, 'yellow', 0); [bx(a, a + .02, *sorted((s * .625, s * .65)), ZC - .3, ZC, 'yellow', 0) for a in (x0 - .62, x0 - .345, x0 - .07)] ; [(bx(a, a + .05, *sorted((s * .624, s * .65)), .7, ZC - .28, 'yellow', .002), bx(a, a + .05, *sorted((s * .624, s * .8)), .7, .725, 'yellow', .002)) for a in (x0 - .62, x0 - .1)] # straight sides, so that it lifts off the wheel
        for q in range(-7, 8):
            a = math.radians(q * 12); d = V((0, math.sin(a), math.cos(a))); [lathe([(0, 0), (0, .02), (.0012, .02), (.0012, 0)], 'black', V((x0 + b, 0, ZC)) + d * .6295, d, 10, ch=0) for b in (-.55, -.48, -.41, -.27, -.2, -.13)] if S.detail >= 1 else None
        bow((x0 - .42, 0, ZC + .64), (x0 - .26, 0, ZC + .64), 'z', .05, .008, 'steel')
    xa = x0 - 2.0  # alternator, centred on xa
    with moved(-.5, 0, 0, order=1), at(x=xa, z=ZC):
        L = 'lgrey'
        with part('Alternator frame', 'Welded housing around the stator.', (0, 0, 0), 7, case=True):
            for s in (-1, 1): bx(-.95, .95, *sorted((s * .84, s * .85)), -.62, .62, L, .003); [bx(x - .008, x + .008, *sorted((s * .57, s * .84)), -.6, .6, L, .003) for x in (-.55, -.18, .18, .55)]
            [bx(-.95, .95, s * .85 - .24 * (s > 0), s * .85 + .24 * (s < 0), .6, .62, L, .003) for s in (-1, 1)]; [bx(*sorted((s * .95, s * .78)), -.84, .84, .6, .62, L, .003) for s in (-1, 1)]; bx(-.95, .95, -.85, .85, -.62, -.6, L, .003); [prism(rect(1.69, 1.23), *sorted((s * .95, s * .925)), L, 'x', [circ(.575, 56)], ch=.004) for s in (-1, 1)]
            for s in (-1, 1): bx(-.95, .95, s * .85 - .08, s * .85 + .16, -.62, -.585, L, .006); [prism([(s * .85, -.59), (s * 1.0, -.59), (s * .85, .1)], x - .012, x + .012, L, 'x', ch=.003) for x in (-.7, 0, .7)]; [bolt((x, s * .94, -.585), 'z', .024) for x in (-.82, -.4, .4, .82)]; bead([(-.94, s * .853, -.58), (.94, s * .853, -.58)], .006, L)
            [lug((x, s * .8, .62), 'y', .11, .13, .025, L) for x in (-.87, .87) for s in (-1, 1)]; nameplate((0, -.85, .3), '-y', .3, .2); [prism(rrect(.5, .4, .03, x, .12, 3), -.858, -.849, L, 'y', ch=.002) or boltgrid((x, -.858, .12), '-y', (-.22, 0, .22), (-.17, .17), .009) for x in (-.6, .6)]; decal((.6, -.859, .12), '-y', .14, .14, 'hv')
        core, wind = stator(-.55, .55, .55, .36, 60, head=.17)
        with part('Alternator stator core', 'Laminated core that carries the 6.6 kV winding.', (0, 0, 1.28), 6, when=(.5, 1)): core()
        with part('Alternator stator winding', 'The rotating field makes 6.6 kV three-phase power in these coils.', (0, 0, 1.28), 6, when=(.5, 1)): wind()
        with part('Alternator rotor', 'Ten electromagnet poles. At 720 rpm they give 60 Hz.', (-1.98, 0, 0), 4, when=(.04, .54)):
            lathe([(-1.25, 0), (-1.25, .06), (-1.18, .06), (-1.18, .09), (-.96, .09), (-.96, .11), (.96, .11), (.96, .1), (1.12, .1), (1.12, .22), (1.2, .22), (1.2, 0)], 'machined', seg=48, ch=.003); lathe([(-.52, .11), (-.52, .2), (.52, .2), (.52, .11)], 'castdark', seg=60); bolts((1.12, 0, 0), '-x', .18, 10, .016)
            for i in range(10):
                with at(rx=36 * i):
                    bx(-.5, .5, -.045, .045, .19, .3, 'lam', .003); lathe([(-.52, .3), (-.52, .345), (-.51, .35), (.51, .35), (.52, .345), (.52, .3)], 'lam', a0=-13, a1=13, seg=120, ch=0); [bx(*sorted((s * .505, s * .525)), -.075, .075, .2, .325, 'steel', .003) for s in (-1, 1)]
                    for k in range(7): z = .2 + .0135 * k; prism(rrect(1.12, .16, .03, 0, 0, 3), z, z + .0125, 'enamel', 'z', [rrect(1.05, .094, .01, 0, 0, 2)], ch=.0025)
                    [cx(-.5, .5, .007, 'copper', y=y, z=.343, seg=8, ch=0) for y in (-.05, -.025, 0, .025, .05)]
            [torus((s * .535, 0, 0), 'x', .338, .009, 'copper', 72, 8) for s in (-1, 1)]; lathe([(.6, .11), (.6, .2), (.62, .2), (.62, .33), (.63, .33), (.63, .11)], L, seg=48, ch=.002); [fanblade(36 * k, L) for k in range(10)]
        with part('Exciter and rotating diodes', 'Small generator on the same shaft. It feeds the rotor magnets without brushes.', (-2.2, 0, 0), 3, when=(.03, .54)):
            with at(x=-.755): cx(-.07, .07, .18, 'lam', ri=.112, seg=48); [cx(-.095, .095, .013, 'enamel', y=.158 * math.cos(a), z=.158 * math.sin(a), seg=10) for a in [k * PI / 12 for k in range(24)]]; [torus((s * .095, 0, 0), 'x', .158, .016, 'enamel', 48, 8) for s in (-1, 1)]; cx(-.15, -.125, .195, 'alu', ri=.112, seg=48); [cx(-.175, -.15, .022, 'steel', y=.155 * math.cos(k * PI / 3), z=.155 * math.sin(k * PI / 3), seg=6) or cx(-.19, -.175, .013, 'ceramic', y=.155 * math.cos(k * PI / 3), z=.155 * math.sin(k * PI / 3), seg=14) or pipe([(-.19, .155 * math.cos(k * PI / 3), .155 * math.sin(k * PI / 3)), (-.197, .15 * math.cos(k * PI / 3 + .25), .15 * math.sin(k * PI / 3 + .25)), (-.15, .15 * math.cos(k * PI / 3 + .5), .15 * math.sin(k * PI / 3 + .5))], .005, 'cred', .01, 6) for k in range(6)]
        for s in (-1, 1):
            with part('Alternator bearing shield, ' + ('free end' if s < 0 else 'engine end'), 'Holds the bearing that carries the rotor.', (-2.5 if s < 0 else .2, 0, 0), 2 if s < 0 else 3, case=True, when=(0, .54) if s < 0 else None):
                d = 'x' if s > 0 else '-x'; h = .112 if s < 0 else .235; prism(rrect(1.7, 1.24, .02, 0, 0, 2), *sorted((s * .952, s * .97)), L, 'x', [circ(h, 40)], ch=.003); lathe([(.96, h), (.96, .36), (.985, .36), (1.0, .32), (1.02, .27), (1.1 if s < 0 else 1.0, .25), (1.12 if s < 0 else 1.02, h * 1.0 + .01), (1.12 if s < 0 else 1.02, h)], L, d=d, seg=56, ch=0)
                for a in range(8):
                    with at(rx=45 * a + 22.5): prism([(s * .97, .25), (s * 1.06, .25), (s * .985, .54), (s * .97, .54)], -.007, .007, L, 'y', ch=.002)
                [bolt((s * .97, y, z), d, .014) for y in (-.8, -.4, 0, .4, .8) for z in (-.57, .57)]; [bolt((s * .97, y, z), d, .014) for y in (-.8, .8) for z in (-.2, .2)]
                if s < 0: bolts((-1.1, 0, 0), '-x', .215, 8, .012); nipple((-1.06, 0, .25), 'z', .01); cy(-.27, -.24, .02, 'lens_a', -1.06, -.05, seg=20); lathe([(1.0, .092), (1.0, .11), (1.1, .11), (1.1, .092)], 'bronze', d='-x', seg=40, ch=.002); [prism(rrect(.4, .5, .03, y, .0, 3), -.978, -.969, L, 'x', slots(y - .16, y + .16, -.2, .2, 1, .036, .012), ch=.002) for y in (-.6, .6)]
        with part('Alternator cooler', 'Sea or fresh water tubes cool the air that circulates inside.', (0, 0, 2.62), 2, when=(.05, .95)):
            bx(-.75, .75, -.64, .64, .622, .645, L, .004); bx(-.7, .7, -.62, .62, .64, 1.135, L, .01); prism(rect(1.44, 1.28), 1.135, 1.15, L, 'z', ch=.004); [bolt((x, y, 1.15), 'z', .01) for x in (-.68, -.34, 0, .34, .68) for y in (-.6, .6)]; [bolt((x, y, .645), 'z', .01) for x in (-.725, .725) for y in (-.5, 0, .5)]; [bx(x - .006, x + .006, .62, .645, .66, 1.12, L, .002) for x in (-.5, 0, .5)]
            prism(rrect(1.2, .4, .05, 0, .89, 4), -.66, -.618, 'castgrey', 'y', ch=.004); prism(fillet([(-.66, .72), (-.7, .76), (-.7, 1.02), (-.66, 1.06)], .02, 3), -.55, .55, 'castgrey', 'x', ch=.01); [bolt((x, -.66, z), '-y', .011) for x in (-.56, -.37, -.18, 0, .18, .37, .56) for z in (.71, 1.07)]; [cyl((x, -.7, .89), (x, -.8, .89), .05, 'castgrey', seg=28) or flange((x, -.82, .89), 'y', .09, 'castgrey', n=4, bore=.045) for x in (-.35, .35)]; plug((0, -.7, .79), '-y', .014); nipple((0, -.68, 1.06), 'z', .01)
        with part('High-voltage terminal box', 'The 6.6 kV cables to the switchboard leave here.', (0, .7, 0), 1): bx(-.5, .5, .86, 1.28, -.3, .5, L, .008); bx(-.48, .48, 1.28, 1.3, -.28, .48, L, .004); [bolt((x, 1.3 - .012, z), 'y', .008) for x in (-.45, 0, .45) for z in (-.25, .45)]; decal((0, 1.3015, .2), 'y', .22, .22, 'hv'); bx(-.42, .42, .95, 1.2, -.312, -.3, 'alu', .002); [gland((x, 1.07, -.312), '-z', .04, 'brass', 'cred', .35) for x in (-.3, 0, .3)]; bolt((.5, 1.0, -.2), 'x', .014, 'brass')
    with part('Local control panel', 'Start, stop and engine readings at the machine.', (-.55, -.85, -1.05), 0):
        with at(x=x0 - .1, y=-1.12, z=.74):
            bx(-.3, .3, -.113, .13, .35, 1.25, 'lgrey', .006); f = -.13; prism(rrect(.58, .88, .01, 0, .8, 3), f, f + .015, 'lgrey', 'y', ch=.002); [hinge((-.29, f, z), .06, .006) for z in (.5, 1.1)]; swing(.262, f + .0085, .86, .13); [bx(x - .025, x + .025, -.03, .03, 0, .35, 'dark', .006) for x in (-.2, .2)]; bx(-.26, .26, -.07, .07, 0, .012, 'dark', .003)
            bx(-.2, .16, f - .004, f, .9, 1.14, 'plastic', .003); decal((-.02, f - .004, 1.02), '-y', .33, .21, 'hmi')
            for k, c in enumerate(('lens_g', 'lens_r', 'lens_a', 'lens_w')): lamp((-.2 + .085 * k, f, .78), '-y', .013, c); decal((-.2 + .085 * k, f - .0003, .815), '-y', .06, .015, 'wide:' + ('RUN', 'TRIP', 'ALARM', 'READY')[k])
            for k, c in enumerate(('green', 'red', 'black')): button((-.2 + .085 * k, f, .67), '-y', .013, c); decal((-.2 + .085 * k, f - .0003, .705), '-y', .06, .015, 'wide:' + ('START', 'STOP', 'RESET')[k])
            estop((.14, f, .67), '-y', .022); nameplate((-.05, f, 1.19), '-y', .3, .04, 'wide:DIESEL GENERATOR', 'wplastic'); [gland((x, 0, .35), '-z', .013, 'brass', 'cblack', .16) for x in (-.1, 0, .1)]
    with part('Water pipes', 'Cooling water supply and return along the engine.', (0, -.55, 1.55), 1): pipe([(x0 - .02, -.42, 2.5), (x1 + .2, -.42, 2.5), (x1 + .2, -.42, 2.15)], .045, G, .1, 28); flange((x1 + .2, -.42, 2.14), 'z', .085, G, n=4, neck=.045); cx(x0 - .035, x0 - .02, .06, G, y=-.42, z=2.5, seg=28); [cy(-.42, -.362, .024, G, x, 2.5, seg=20) or cy(-.374, -.361, .045, G, x, 2.5, seg=24, ch=.002) or [bolt((x + s * .034, -.374, 2.5), '-y', .006) for s in (-1, 1)] for x in X]; [cy(-.48, -.45, .012, 'brass', x, 2.5, seg=8) for x in (B[1], B[4])]

@model('emergency_generator', 'Emergency generator', 'Generation and storage')
def emergency_generator():
    X = [.0 + (i - 2.5) * .19 for i in range(6)]; ZC = .82; fr = -2.3; S.spread = 1.15
    with part('Base frame with fuel tank', 'Skid that carries the set.', (0, 0, -0.6), 7):
        for s in (-1, 1): prism([(s * .5, .0), (s * .68, 0), (s * .68, .03), (s * .59, .03), (s * .59, .25), (s * .68, .25), (s * .68, .28), (s * .5, .28), (s * .5, .25), (s * .56, .25), (s * .56, .03), (s * .5, .03)], -1.95, 1.95, 'dark', 'x', ch=.002)
        for x in (-1.9, -1.1, -.3, .5, 1.3, 1.9): bx(x - .04, x + .04, -.55, .55, .03, .25, 'dark')
        bx(-1.05, .5, -.5, .5, .04, .23, 'dark', .012); [bx(x - .09, x + .09, -.52, .52, .23, .28, 'dark', .004) for x in (-1.45, -.75, .55)]
        [cy(s * .562, s * .575, .05, 'black', x, .14, seg=24) for x in (-1.6, 1.6) for s in (-1, 1)]; lathe([(0, 0), (0, .045), (.03, .045), (.04, 0)], 'red', (-.88, -.42, .23), 'z', 20); disc((-.2, -.5008, .15), '-y', .035, 'level'); [bolt((x, s * .64, .28), 'z', .012) for x in (-1.8, -1.0, 0, 1.0, 1.8) for s in (-1, 1)]
    with part('Engine feet', 'Cast brackets that rest on the rubber mounts.', order=5, inst=[(-.75, 0, 0), (.55, 0, 0)], ex=(0, 0, -.12)): [bx(-.07, .07, s * .18, s * .46, .36, .385, 'castgrey', .004) or prism([(s * .18, .38), (s * .44, .38), (s * .24, .56), (s * .18, .56)], -.012, .012, 'castgrey', 'x') or bolt((0, s * .38, .385), 'z', .014) for s in (-1, 1)]
    with part('Rubber mounts', 'Keep vibration out of the deck.', order=6, inst=[(x, s * .38, .28) for x in (-1.45, -.75, .55) for s in (-1, 1)], ex=(0, 0, -.25)): anti_vib((0, 0, 0), .05, .08)
    with part('Engine block', 'Twelve cylinders in a V, compact and quick to start.', (0, 0, 0), 9):
        prism([(-.3, .52), (.3, .52), (.33, .75), (.3, .95), (.44, 1.12), (.26, 1.3), (.08, 1.12), (-.08, 1.12), (-.26, 1.3), (-.44, 1.12), (-.3, .95), (-.33, .75)], -.62, .62, 'castgrey', 'x', [circ(.17, 28, 0, ZC)], ch=.012)
        for x in [-.6 + .2 * k for k in range(7)]: [prism([(s * .3, .6), (s * .35, .62), (s * .35, .92), (s * .3, .95)], x - .012, x + .012, 'castgrey', 'x', ch=.003) for s in (-1, 1)]
        [cy(s * .33 - .01, s * .33 + .012, .035, 'steel', x, .7, seg=20) for x in X[::2] for s in (-1, 1)]
        [bolt((x + .1, s * .31, .53), 'z', .01) for x in X for s in (-1, 1)]; nameplate((-.1, -.336, .78), '-y', .14, .08); [plug((x, -.32, .6), '-y', .012) for x in (-.4, .3)]; pipe([(-.55, -.345, .66), (.45, -.345, .66)], .014, 'steel', 0, 10); lathe([(0, 0), (0, .03), (.02, .03), (.025, .012), (.12, .01), (.13, .02), (.14, 0)], 'yellow', (.5, -.33, .92), (0, -.5, 1), 14, ch=0)
    with part('Oil pan', 'Holds the lubricating oil.', (0, 0, -0.45), 6): prism([(-.3, .5), (.3, .5), (.22, .34), (-.22, .34)], -.6, .6, 'black', 'x', ch=.012); [bolt((x, s * .285, .5), 'z', .008) for x in X for s in (-1, 1)]; bolt((.3, 0, .34), '-z', .015)
    with part('Crankshaft', 'Each crankpin carries two connecting rods, one from each bank.', (0, -2.3, -0.1), 5):
        with at(z=ZC):
            for i in range(7): cx(-.57 + .19 * i - .03, -.57 + .19 * i + .03, .055, 'machined', seg=28)
            for i, x in enumerate(X):
                with at(x=x, rx=(0, 120, 240, 240, 120, 0)[i]): cx(-.04, .04, .045, 'machined', z=.08, seg=24); [prism([(-.06, .12), (.06, .12), (.09, 0), (.12, -.07), (.07, -.13), (-.07, -.13), (-.12, -.07), (-.09, 0)], s * .045, s * .072, 'castdark', 'x', ch=.004) for s in (-1, 1)]
            cx(-.72, -.57, .05, 'machined'); cx(.57, .74, .05, 'machined')
    with part('Pistons and rods', 'Turn combustion pressure into rotation.', (0, -2.3, 0.55), 4):
        for i, x in enumerate(X):
            a = math.radians((0, 120, 240, 240, 120, 0)[i]); y0, z0 = -.08 * math.sin(a), ZC + .08 * math.cos(a)
            for s in (-1, 1):
                d = V((0, s * .58, .815)); c = V((x + s * .02, 0, ZC)) + d * (.3 + .08 * math.cos(a) * .8); p = V((x + s * .02, y0, z0)); cyl(p, c, .018, 'castgrey', seg=10); cyl(p + V((-.014, 0, 0)), p + V((.014, 0, 0)), .065, 'castgrey', seg=24); cyl(c - d * .05, c + d * .06, .074, 'alu', seg=36); [cyl(c + d * (.02 + .013 * k), c + d * (.026 + .013 * k), .0755, 'steel', seg=36, ch=0) for k in range(3)]
    for s in (-1, 1):
        nm = 'front bank' if s < 0 else 'back bank'
        with at(y=s * .35, z=1.21, rx=-s * 45):
            with part(f'Cylinder heads, {nm}', 'Hold the valves and injectors.', order=3, inst=[(x, 0, 0) for x in X], ex=(0, 0, .55)): bx(-.09, .09, -.13, .13, .0, .13, 'castgrey', .01); [cz(.13, .16, .013, 'steel', sx * .07, sy * .1, seg=6) for sx in (-1, 1) for sy in (-1, 1)]
            with part(f'Valve covers, {nm}', 'Seal the valve gear.', order=2, inst=[(x, 0, 0) for x in X], ex=(0, 0, .95)):
                bx(-.085, .085, -.1, .1, .14, .26, 'yellow', .022); cz(.26, .275, .014, 'steel', 0, 0, seg=6)
                [bolt((q * .07, w * .085, .255), 'z', .006) for q in (-1, 1) for w in (-1, 1)]; bx(-.09, .09, -.105, .105, .128, .142, 'gasket', 0)
            with part(f'Injectors, {nm}', 'Spray diesel into the cylinder.', order=2, inst=[(x + .05, s * -.02, 0) for x in X], ex=(0, 0, 1.35)): cz(.02, .3, .011, 'machined', seg=14); cz(.3, .34, .018, 'dsteel', seg=6)
        with part(f'Exhaust manifold, {nm}', 'Leads the hot gas to the turbocharger.', (0, s * 1.1, .2), 2):
            pipe([(X[-1], s * .57, 1.2), (X[0] - .12, s * .57, 1.2), (-.75, s * .4, 1.5)], .05, 'hot', .1, 18); [cyl((x, s * .46, 1.14), (x, s * .55, 1.19), .032, 'hot', seg=14) for x in X]
            [bolt((x + q * .05, s * .49, 1.155 + q * .02), (0, s, .5), .007) for x in X for q in (-1, 1)]; [torus((x + .095, s * .57, 1.2), 'x', .053, .007, 'hot', 18, 6) for x in X[:-1]]
        with part(f'Turbocharger, {nm}', 'Pushes extra air into the engine.', (-.5, s * .8, 1.0), 1):
            with at(x=-.78, y=s * .3, z=1.55): sweep([(-.05, .1 * math.cos(2 * PI * i / 22), .1 * math.sin(2 * PI * i / 22)) for i in range(22)], circ(.045, 12), 'hot', True); lathe([(-.11, .0), (-.11, .08), (0, .09), (0, 0)], 'hot', seg=28); cx(0, .07, .05, 'castgrey', seg=24); sweep([(.12, .105 * math.cos(2 * PI * i / 22), .105 * math.sin(2 * PI * i / 22)) for i in range(22)], circ(.045, 12), 'alu', True); lathe([(.07, 0), (.07, .1), (.17, .1), (.2, .06), (.27, .06), (.27, .045), (.18, .045), (.18, 0)], 'alu', seg=28, ch=0)
            with at(x=-.78, y=s * .3, z=1.55): bolts((.07, 0, 0), 'x', .085, 6, .005); pipe([(.03, 0, .05), (.03, s * -.02, .13), (.2, s * -.06, .13), (.3, s * -.1, -.1)], .008, 'steel', .03, 8); pipe([(.03, 0, -.05), (.03, 0, -.2)], .014, 'steel', 0, 10); torus((-.12, 0, 0), 'x', .085, .008, 'dsteel', 28, 6)
        with part(f'Air filter, {nm}', 'Cleans the intake air.', (.4, s * .7, 1.7), 0):
            cx(-.45, .0, .13, 'white', y=s * .3, z=1.58, seg=36, ch=.012); [torus((-.42 + .05 * k, s * .3, 1.58), 'x', .131, .006, 'dark', 36, 6) for k in range(9)]; cx(-.5, -.45, .07, 'rubber', y=s * .3, z=1.58)
            torus((-.02, s * .3, 1.58), 'x', .132, .004, 'steel', 40, 6); torus((-.47, s * .3, 1.58), 'x', .072, .005, 'steel', 32, 6); decal((-.12, s * .3, 1.7105), 'z', .09, .05, 'plate')
    with part('Intake manifold', 'Lies in the V and feeds both banks.', (0, 0, 1.5), 3): bx(-.5, .55, -.1, .1, 1.24, 1.38, 'alu', .025); [cyl((x, s * .08, 1.3), (x, s * .24, 1.3), .03, 'alu', seg=14) for x in X for s in (-1, 1)]
    with part('Fuel pump and filters', 'Supply clean diesel to the injectors.', (.3, -1.3, .1), 1):
        bx(.05, .4, -.5, -.36, .72, .86, 'dsteel', .01); [cz(.84 - .24, .84 - .02, .045, 'white', -.3 + .12 * k, -.44, seg=24) for k in range(3)]; bx(-.38, .02, -.5, -.36, .82, .87, 'castgrey', .008)
        [torus((-.3 + .12 * k, -.44, .8), 'z', .046, .003, 'steel', 24, 6) for k in range(3)]; [lathe([(0, 0), (0, .018), (.012, .018), (.012, 0)], 'white', (-.3 + .12 * k, -.44, .6), '-z', 6, ch=0) for k in range(3)]; [cz(.86, .885, .01, 'steel', .08 + .045 * k, -.43, seg=8) for k in range(6)]; [pipe([(.08 + .045 * k, -.43, .88), (.08 + .045 * k, -.43, .94 + .01 * k), (X[k], -.38, 1.02 + .01 * k)], .004, 'steel', .02, 6) for k in range(6)]
    with part('Starter motor', 'Cranks the engine from its own batteries, so it starts in a dead ship.', (-.7, -1.3, -.15), 1): cx(-.55, -.2, .065, 'black', y=-.42, z=.62, seg=28); cx(-.5, -.3, .035, 'black', y=-.42, z=.72, seg=20); cx(-.62, -.55, .05, 'castgrey', y=-.42, z=.62)
    with part('Flywheel and housing', 'Toothed rim for the starter, bolted to the alternator.', (-.35, 0, 0), 5): lathe([(-.88, .32), (-.88, .4), (-.66, .4), (-.66, .32)], 'castgrey', (0, 0, ZC), seg=48, ch=.006); cx(-.84, -.76, .3, 'dsteel', z=ZC, seg=64); bolts((-.84, 0, ZC), '-x', .15, 8, .014); bolts((-.88, 0, ZC), '-x', .36, 12, .01)
    with at(x=-1.42, z=ZC):
        with part('Alternator frame', 'Housing with the feet of the generator.', (-1.0, 0, 0), 6):
            cx(-.42, .5, .4, 'orange', ri=.36, seg=56); [cx(x - .012, x + .012, .42, 'orange', ri=.36, seg=56) for x in (-.42, .5)]; [bx(-.3, .35, s * .38 - .07, s * .38 + .07, -.46, -.43, 'orange') or [prism([(s * .32, -.43), (s * .44, -.43), (s * .36, -.18)], x - .008, x + .008, 'orange', 'x') for x in (-.25, .3)] for s in (-1, 1)]; decal((.04, -.402, 0), '-y', .16, .1, 'plate')
            bolts((-.432, 0, 0), '-x', .39, 12, .008); [bx(-.38, .46, .4 * math.sin(q) - .006, .4 * math.sin(q) + .006, .4 * math.cos(q) - .012, .4 * math.cos(q) + .012, 'orange', .003) for q in (1.2, 1.9, -1.2, -1.9)]; plug((.3, -.28, -.285), (0, -.7, -.7), .012)
        core, wind = stator(-.22, .3, .355, .235, 48, head=.09, slide=True)
        with part('Alternator stator core', 'Laminated core with the slots for the winding.', (-1.3, 0, 1.3), 5): core()
        with part('Alternator stator winding', 'Delivers 440 V to the emergency switchboard.', (-2.05, 0, 1.3), 4): wind((-1,))
        with part('Alternator winding ends', 'Join the coils on the other side.', (-1.1, 0, 1.3), 4): wind((1,), False)
        with part('Alternator rotor', 'Four magnet poles, turning at 1,800 rpm for 60 Hz.', (-1.9, fr, 0), 4):
            cx(-.6, .55, .045, 'machined', seg=28)
            for i in range(4):
                with at(rx=90 * i): bx(-.24, .24, -.06, .06, .04, .16, 'lam', .004); lathe([(-.25, .16), (-.25, .23), (.25, .23), (.25, .16)], 'lam', a0=-33, a1=33, seg=80, ch=.004); [bx(-.27, .27, s * .085 - .022, s * .085 + .022, .06, .155, 'enamel', .008) for s in (-1, 1)]
            cx(.36, .44, .25, 'alu', ri=.05, seg=40); [bx(.35, .45, .14, .15, -.05, .05, 'alu', 0) for _ in ()]
        with part('Exciter', 'Feeds the rotor magnets without brushes.', (-2.7, fr, 0), 3): cx(-.42, -.34, .13, 'lam', ri=.045, seg=32); [cx(-.44, -.32, .014, 'enamel', y=.11 * math.cos(a), z=.11 * math.sin(a), seg=8) for a in [k * PI / 8 for k in range(16)]]; cx(-.5, -.47, .1, 'alu', ri=.045, seg=28)
        with part('Alternator end cover', 'Air inlet with louvres and the rear bearing.', (-2.2, 0, 0), 3): lathe([(-.43, .05), (-.43, .41), (-.5, .4), (-.58, .3), (-.58, .05)], 'orange', seg=48, ch=.006); [bx(-.585, -.575, -.2, .2, -.16 + .04 * k, -.145 + .04 * k, 'black', 0) for k in range(9)]
        with part('Terminal and control box', 'Output breaker and controller on top of the alternator.', (-1.0, 0, .8 + 2.2), 1):
            bx(-.35, .42, -.3, .3, .42, .98, 'lgrey', .01); door(-.31, .38, .46, .94, -.3, 'lgrey'); decal((-.1, -.3235, .76), '-y', .24, .15, 'hmi'); [lamp((.12 + .05 * k, -.322, .8), '-y', .01, c) for k, c in enumerate(('lens_g', 'lens_r', 'lens_a'))]; estop((.17, -.322, .62), '-y', .02); [button((-.18 + .06 * k, -.322, .6), '-y', .01, c) for k, c in enumerate(('green', 'red', 'black'))]
    with part('Radiator core', 'Cools the engine water with air, so the set does not need sea water.', (1.4, 0, 0), 3):
        bx(1.25, 1.35, -.55, .55, .5, 1.6, 'black', .004); [bx(1.243, 1.357, -.55, .55, .5 + .018 * k, .504 + .018 * k, 'alu', 0) for k in range(1, 61)]; [cz(.5, 1.6, .008, 'copper', 1.247, -.53 + .053 * k, seg=6) for k in range(21)]
    with part('Radiator frame and guard', 'Holds the core and guards it.', (2.0, 0, 0), 1):
        for s in (-1, 1): bx(1.2, 1.42, s * .6 - .05, s * .6 + .05, .28, 1.72, 'black', .006)
        bx(1.2, 1.42, -.65, .65, 1.62, 1.8, 'black', .012); bx(1.2, 1.42, -.55, .55, .36, .48, 'black', .012); cz(1.8, 1.84, .05, 'dsteel', 1.31, 0); [bx(1.42, 1.425, -.55, .55, .5 + .05 * k, .506 + .05 * k, 'dark', 0) for k in range(22)]; [bx(1.42, 1.425, -.55 + .05 * k, -.544 + .05 * k, .5, 1.6, 'dark', 0) for k in range(23)]
        [bolt((1.31, s * .652, z), 'y' if s > 0 else '-y', .012) for s in (-1, 1) for z in (.45, .8, 1.15, 1.5)]; nameplate((1.4205, 0, 1.71), 'x', .16, .08); plug((1.31, -.2, .36), '-z', .016)
    with part('Fan shroud', 'Makes the fan pull air through the whole core.', (.75, 0, .0), 2): lathe([(1.22, .57), (1.22, .59), (1.05, .5), (.98, .5), (.98, .485), (1.05, .485)], 'black', (0, 0, 1.05), seg=56, ch=0)
    with part('Cooling fan', 'Belt-driven fan.', (.45, 0, .0), 3):
        with at(x=1.02, z=1.05): cx(-.05, .03, .08, 'dsteel', seg=28); [None for _ in ()]; 
        for i in range(8):
            with at(x=1.0, z=1.05, rx=45 * i):
                with at(z=.27, rz=28): bx(-.004, .004, -.075, .075, -.2, .2, 'yellow', .002)
    with part('Belts and pulleys', 'Drive the fan and water pump.', (.6, fr, .1), 4):
        for y, z, r in ((0, ZC, .1), (0, 1.05, .08), (.2, .95, .05)): cx(.7, .78, r, 'dsteel', y=y, z=z, seg=36)
        for k in (-.02, .02): [bx(.735 + k, .748 + k, a - .006, a + .006, ZC, 1.05, 'rubber', 0) for a in (-.09, .09)]; torus((.742 + k, 0, 1.05), 'x', .082, .008, 'rubber', 32, 6, -90, 90); torus((.742 + k, 0, ZC), 'x', .1, .008, 'rubber', 32, 6, 90, 270)
    with part('Coolant hoses', 'Carry water between engine and radiator.', (.6, .0, 1.3), 2):
        pipe([(.6, .1, 1.2), (.85, .18, 1.35), (1.05, .3, 1.68), (1.22, .3, 1.7)], .035, 'rubber', .1, 16); pipe([(.62, -.2, .7), (.95, -.35, .55), (1.22, -.35, .43)], .035, 'rubber', .1, 16)
        torus((1.2, .3, 1.7), 'x', .036, .004, 'steel', 20, 6); torus((.65, -.2, .69), 'x', .036, .004, 'steel', 20, 6); torus((1.2, -.35, .43), 'x', .036, .004, 'steel', 20, 6)
    with part('Starting batteries', 'Two sets of batteries, as the safety rules require two ways to start.', order=1, inst=[(-.42 + .32 * k, 0, 0) for k in range(2)], ex=(0, -1.4, -0.3)):
        bx(-.14, .14, -.68, -.5, .28, .49, 'plastic', .008); bx(-.14, .14, -.68, -.5, .49, .512, 'gplastic', .005); [cz(.512, .535, .012, 'brass', x, -.59, seg=12) for x in (-.09, .09)]
        bx(-.145, .145, -.69, -.49, .4, .42, 'dsteel', .002); [cablelug((x, -.59, .537), (0, 1, 0), .018, 'brass') for x in (-.09, .09)]; pipe([(-.09, -.56, .537), (-.09, -.5, .545), (-.09, -.42, .5)], .009, 'cred', .02, 8); pipe([(.09, -.56, .537), (.09, -.5, .545), (.09, -.42, .5)], .009, 'cblack', .02, 8); decal((0, -.6805, .34), '-y', .12, .05, 'text:12 V')
