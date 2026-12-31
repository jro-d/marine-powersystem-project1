"""Sub-assemblies shared by several machines: electric motors, bearings, couplings, railings, cabinets."""
from kit import *

def ring_bearing(x, r_in, r_out, w, mat='steel', roller=True, seg=44):
    """Rolling bearing around the x axis: two races with grooves, a riveted cage and balls."""
    t = (r_out - r_in); rm = (r_in + r_out) / 2; br = min(t * .27, w * .42); c = t * .05; g = br * .55
    lathe([(0, r_in), (0, r_in + t * .3), (w / 2 - g, r_in + t * .3), (w / 2, r_in + t * .3 - g * .35), (w / 2 + g, r_in + t * .3), (w, r_in + t * .3), (w, r_in)], mat, (x, 0, 0), 'x', seg, ch=c * .4); lathe([(0, r_out - t * .3), (0, r_out), (w, r_out), (w, r_out - t * .3), (w / 2 + g, r_out - t * .3), (w / 2, r_out - t * .3 + g * .35), (w / 2 - g, r_out - t * .3)], mat, (x, 0, 0), 'x', seg, ch=c * .4)
    n = max(7, int(2 * PI * rm / (br * 2.6)))
    for i in range(n): a = 2 * PI * i / n; ball((x + w / 2, rm * math.cos(a), rm * math.sin(a)), br, 'machined', 12); cx(x + w * .5 - br * .5, x + w * .5 + br * .5, br * .2, 'brass', y=rm * math.cos(a + PI / n), z=rm * math.sin(a + PI / n), seg=6, ch=0)
    for s in (-1, 1): cx(x + w * .5 + s * br * .34, x + w * .5 + s * br * .46, rm + br * .5, 'brass', ri=rm - br * .5, seg=seg, ch=0)

def keyway_shaft(x0, x1, r, mat='machined', key=.0):
    cx(x0, x1, r, mat, ch=r * .08)
    if key: bx(x0 + key * .15, x0 + key, -r * .13, r * .13, r * .8, r * 1.16, 'steel', .001)

def stator(x0, x1, ro, ri, slots=48, ins='enamel', head=.12, lam='lam', slide=False):
    """Laminated core with coil ends; draws two parts' worth of geometry through the callables it returns. slide: the bars lie free in their slots, so that they can be drawn out."""
    def core():
        L = x1 - x0; n = max(3, int(L / .12)); g = .008 if L > .4 else .002; w = (L - g * (n - 1)) / n
        teeth = []; k = .52 if slide else .38
        for i in range(slots):
            a = 2 * PI * i / slots; h = PI / slots
            for r, t in ((ri, k - 1), (ri, 1 - k), (ri + (ro - ri) * .5, 1 - k), (ri + (ro - ri) * .5, 1 + k)): teeth.append((r * math.cos(a + h * t), r * math.sin(a + h * t)))
        for i in range(n): prism(circ(ro, 64), x0 + i * (w + g), x0 + i * (w + g) + w, lam, 'x', [teeth], ch=0)
        for i in range(8): a = 2 * PI * (i + .5) / 8; bx_r = ro * 1.004; cx(x0 - .004, x1 + .004, ro * .018, 'dsteel', y=bx_r * math.cos(a), z=bx_r * math.sin(a), seg=8)
    def winding(ends=(-1, 1), bars=True):
        rm = ri + (ro - ri) * .26; w = 2 * PI * rm / slots; sides = [q for q in ((x0, -1), (x1, 1)) if q[1] in ends]
        for i in range(slots):
            a = 2 * PI * (i + (.5 if slide else 0)) / slots; b = a + 2 * PI * 7 / slots; p = lambda x, r, t: (x, r * math.cos(t), r * math.sin(t))
            c = circ(w * .24, 7)
            if bars: sweep([p(x0 - head * .15, rm, a), p(x1 + head * .15, rm, a)], c, ins)
            for xe, s in sides:
                sweep([p(xe + s * head * .12, rm, a), p(xe + s * head * .4, rm * 1.02, a + (b - a) * .12), p(xe + s * head * .92, rm * 1.05, (a + b) / 2), p(xe + s * head, rm * 1.1, (a + b) / 2 + w * .3 / rm),
                       p(xe + s * head * .92, rm * 1.15, (a + b) / 2 + w * .1 / rm), p(xe + s * head * .4, rm * 1.17, b - (b - a) * .12), p(xe + s * head * .1, rm * 1.15, b)], c, ins)
        for xe, s in sides: torus((xe + s * head * .55, 0, 0), 'x', rm * 1.2, w * .25, 'tape', 48, 8)
    return core, winding

def cage_rotor(x0, x1, r, rs, bars=28):
    """Squirrel cage: core sheets in packets with air gaps, skewed bars that show at the surface, end rings with fan blades."""
    L = x1 - x0; n = max(3, int(L / .07))
    for i in range(n): cx(x0 + L * i / n + L * .003, x0 + L * (i + 1) / n - L * .003, r, 'lam', ri=rs, seg=64, ch=r * .006)
    for i in range(bars):
        a = 2 * PI * i / bars; q = r * .985; pts = [(x0 - L * .03 + L * 1.06 * k / 4, q * math.cos(a + .16 * k / 4), q * math.sin(a + .16 * k / 4)) for k in range(5)]; sweep(pts, circ(r * .026, 6), 'alu')
    for x, s in ((x0, -1), (x1, 1)):
        cx(x + s * L * .015, x + s * L * .075, r * .99, 'alu', ri=r * .76, seg=64, ch=r * .02)
        for i in range(12):
            with at(rx=30 * i): bx(min(x + s * L * .07, x + s * L * .13), max(x + s * L * .07, x + s * L * .13), -r * .02, r * .02, r * .8, r * .95, 'alu', r * .006)

def tefc(L, R, paint='blue', name='Motor', ex=1.0, feet=True, box_side='top', shaft=None, order=1, flange_mount=False, fan=True, rotor_out=.95):
    """Totally enclosed fan-cooled motor along x. Drive-end face at x = 0, body towards -x, axis at z = 0. Draws ten parts.
    It comes apart along its own axis, as on the bench: cowl, fan and rear shield to the back; front shield, rotor and stator to the front."""
    e = ex * L; b0, b1 = -L * .84, -L * .06; rs = R * .2; shaft = shaft or L * .2; cm = 'cast' + paint if 'cast' + paint in MATS else paint; xm = (b0 + b1) / 2
    back = -max(0, .78 * L - e * .5); out = e * (.5 + .52 * rotor_out / .95); off = shaft + .13 * L; front = max(1.42 * e, out + off + .06 * L) # far enough that core, rotor and bearings end clear of each other
    with part(f'{name} frame', 'Cast frame with cooling fins. Air from the external fan runs along the fins, so the inside stays sealed.', (back, 0, 0), 9, case=True):
        cx(b0, b1, R * .885, cm, ri=R * .8, seg=64)
        n = 44
        for i in range(n):
            a = 360 * i / n
            if feet and 146 < a < 214: continue
            if box_side == 'top' and (a < 30 or a > 330): continue
            if 82 < a < 98: continue # flat pad for the nameplate
            with at(rx=-a): prism([(-R * .017, R * .86), (R * .017, R * .86), (R * .0085, R * 1.0), (-R * .0085, R * 1.0)], b0 + L * .012, b1 - L * .012, cm, 'x', ch=R * .003)
        for x, s in ((b0, -1), (b1, 1)): lathe([(-L * .012, R * .8), (-L * .012, R * .965), (L * .004, R * .97), (L * .012, R * .95), (L * .012, R * .8)], cm, (x, 0, 0), 'x' if s > 0 else '-x', 64, ch=0); [bx(x - L * .011, x + L * .011, R * .86 * math.cos(q) - R * .05, R * .86 * math.cos(q) + R * .05, R * .86 * math.sin(q) - R * .05, R * .86 * math.sin(q) + R * .05, cm, R * .012) for q in [PI / 8 + PI / 4 * j for j in range(8)]]
        if feet:
            for x in (b0 + L * .12, b1 - L * .12):
                for s in (-1, 1):
                    prism(fillet([(s * R * .28, -R * .8), (s * R * .8, -R * .42), (s * R * .9, -R * .5), (s * R * .86, -R * .98), (s * R * 1.04, -R * 1.02), (s * R * 1.04, -R * 1.12), (s * R * .42, -R * 1.12), (s * R * .28, -R * 1.0)], R * .06, 3), x - L * .045, x + L * .045, cm, 'x', ch=R * .012); bolt((x, s * R * .95, -R * 1.02), 'z', R * .06)
        eyebolt((xm - L * .2, 0, R * .9), R * .09); bx(xm - L * .2 - R * .1, xm - L * .2 + R * .1, -R * .09, R * .09, R * .84, R * .91, cm, R * .015)
        bx(xm - L * .1, xm + L * .1, -R * .975, -R * .85, -R * .13, R * .13, cm, R * .02); nameplate((xm, -R * .975, 0), '-y', L * .17, R * .22)
        bx(b1 - L * .1, b1 - L * .06, R * .6, R * .7, -R * .66, -R * .56, cm, R * .01); bolt((b1 - L * .08, R * .7, -R * .61), 'y', R * .035, 'brass')
    for lab, x, s, info, o, go in ((f'{name} drive-end shield', b1, 1, 'Holds the drive-end bearing and centres the rotor in the stator.', 1, front), (f'{name} non-drive-end shield', b0, -1, 'Holds the fan-side bearing.', 2, back - .3 * e)):
        with part(lab, info, (go, 0, 0), o + order, case=True):
            r = R * (1.12 if flange_mount and s > 0 else .955); d = 'x' if s > 0 else '-x'
            lathe([(0, rs * 1.3), (0, R * .8), (L * .012, R * .8), (L * .012, r), (L * .035, r), (L * .042, R * .84), (L * .066, R * .46), (L * .09, R * .42), (L * .09, rs * 1.9), (L * .1, rs * 1.85), (L * .1, rs * 1.3)], cm, (x, 0, 0), d, 56, ch=R * .012)
            for i in range(8):
                with at(rx=45 * i): add([V((x + s * L * a, w, q)) for w in (-R * .02, R * .02) for a, q in ((.03, R * .8), (.044, R * .82), (.088, R * .44), (.03, R * .4))], [[0, 1, 2, 3], [4, 7, 6, 5], [0, 4, 5, 1], [1, 5, 6, 2], [2, 6, 7, 3], [3, 7, 4, 0]], cm)
            bolts((x + s * L * .035, 0, 0), d, R * .895, 8, R * .036, a0=22.5, a1=382.5); bolts((x + s * L * .1, 0, 0), d, rs * 1.6, 4, R * .022, a0=45, a1=405); nipple((x + s * L * .06, 0, R * .62), 'z', R * .025)
    core, wind = stator(b0 + L * .16, b1 - L * .15, R * .79, R * .5, 36, head=L * .1)
    with part(f'{name} stator core', 'Stack of thin insulated steel sheets. The slots carry the windings.', (e * .5, 0, 0), 5 + order): core()
    with part(f'{name} stator winding', 'Three-phase copper coils. Alternating current makes a rotating magnetic field.', (e * .5, 0, 0), 5 + order): wind()
    with part(f'{name} rotor', 'Squirrel-cage rotor: conductor bars in a laminated core, shorted by end rings.', (out, 0, 0), 3 + order): cage_rotor(b0 + L * .17, b1 - L * .16, R * .49, rs)
    with part(f'{name} shaft', 'Carries the rotor and drives the machine through the key at its end.', (out, 0, 0), 3 + order):
        lathe([(b0 - L * .1, 0), (b0 - L * .1, rs * .62), (b0 - L * .055, rs * .62), (b0 - L * .055, rs * .84), (b0 + L * .06, rs * .84), (b0 + L * .06, rs), (b1 - L * .04, rs), (b1 - L * .04, rs * .86), (L * .02, rs * .86), (L * .02, rs * .72), (shaft, rs * .72), (shaft, 0)], 'machined', seg=36, ch=rs * .05); prism(rrect(shaft * .92 - L * .05, rs * .3, rs * .148, (shaft * .92 + L * .05) / 2, 0, 4), rs * .5, rs * .86, 'steel', 'z', ch=.0006)
    with part(f'{name} bearings', 'Greased ball bearings, one at each end.', order=2 + order, inst=[(b1 - L * .01, 0, 0), (b0 - L * .05, 0, 0)], exi=lambda i: ((out + off, 0, 0), (back - e * .16, 0, 0))[i]): ring_bearing(0, rs * .86, rs * 1.75, L * .055)
    if fan:
        with part(f'{name} cooling fan', 'Turns with the shaft and blows air over the fins.', (back - e * .46, 0, 0), 1 + order):
            x = b0 - L * .09; lathe([(-L * .035, rs * .62), (-L * .035, rs * 1.05), (-L * .02, rs * 1.3), (L * .012, rs * 1.5), (L * .018, R * .78), (L * .024, R * .78), (L * .024, rs * .62)], 'plastic', (x, 0, 0), 'x', 40, ch=.0006)
            for i in range(9):
                with at(rx=40 * i): prism([(x + L * .02, rs * 1.2), (x + L * .02, R * .78), (x - L * .02, R * .78), (x - L * .034, R * .66), (x - L * .034, rs * 1.6), (x - L * .02, rs * 1.2)], -R * .009, R * .009, 'plastic', 'y', ch=.0006)
        with part(f'{name} fan cowl', 'Guards the fan and guides the air onto the fins.', (back - e * .66, 0, 0), 0 + order, case=True):
            lathe([(0, R * .982), (0, R * .992), (-L * .125, R * .992), (-L * .148, R * .955), (-L * .156, R * .9), (-L * .156, R * .85), (-L * .152, R * .85), (-L * .152, R * .9), (-L * .144, R * .945), (-L * .125, R * .982)], paint, (b0 + L * .02, 0, 0), 'x', 56, ch=0); xg = b0 - L * .1335
            for q in range(1, 9): torus((xg, 0, 0), 'x', R * .105 * q, R * .009, 'dsteel' if q % 4 else paint, 44, 6)
            for i in range(4):
                with at(rx=45 * i): bx(xg + R * .006, xg + R * .02, -R * .88, R * .88, -R * .011, R * .011, 'dsteel', 0)
            cx(xg - R * .01, xg + R * .012, R * .1, paint, seg=20); [bolt((b0 + L * .008, R * .992 * math.cos(q), R * .992 * math.sin(q)), (0, math.cos(q), math.sin(q)), R * .026) for q in (PI / 4, 3 * PI / 4, 5 * PI / 4, 7 * PI / 4)]
    up = {'top': (0, 0, 1), 'front': (0, -1, 0)}[box_side]
    with part(f'{name} terminal box', 'Where the power cable is connected.', (back, up[1] * R * .75, up[2] * R * .6), 0 + order, case=True):
        with at(x=b1 - L * .24, rx=90 if box_side == 'front' else 0):
            c = R * .02; bx(-L * .085, L * .085, -R * .25, R * .25, R * .84, R * .94, cm, c); bx(-L * .11, L * .11, -R * .3, R * .3, R * .92, R * 1.185, cm, c); bx(-L * .108, L * .108, -R * .298, R * .298, R * 1.185, R * 1.193, 'rubber', 0); bx(-L * .118, L * .118, -R * .325, R * .325, R * 1.193, R * 1.26, cm, c)
            boltgrid((0, 0, R * 1.25), 'z', (-R * .265, R * .265), (-L * .095, L * .095), R * .032); [gland((s * L * .05, -R * .3, R * 1.05), '-y', R * .07, 'brass', 'cblack' if s < 0 else None, R * .5) for s in (-1, 1)]; cyl((L * .11, R * .1, R * 1.05), (L * .125, R * .1, R * 1.05), R * .05, 'brass', seg=6); decal((0, 0, R * 1.2605), 'z', L * .1, L * .1, 'hv', '-x')

def coupling(x0, x1, r, rs, order=2, ex=(0, 0, 0), name='Flexible coupling', guard=True, gex=None, when=None, glift=0):
    """Two hubs joined by rubber-bushed pins around the x axis, under a guard."""
    m = (x0 + x1) / 2; W = x1 - x0; g = W * .02
    with part(name, 'Two hubs joined by pins in rubber bushes. It takes up small misalignment and shock.', ex, order, when=when):
        for s, xe in ((-1, x0), (1, x1)): h = abs(xe - m); lathe([(0, rs), (0, rs * 1.65), (h * .5, rs * 1.7), (h * .6, rs * 1.9), (h * .6, r), (h - g, r), (h - g, rs)], 'castgrey', (xe, 0, 0), 'x' if s < 0 else '-x', 48, ch=r * .02); bolt((xe - s * h * .25, 0, rs * 1.67), 'z', rs * .16)
        for i in range(8):
            a = PI * i / 4; y, z = r * .76 * math.cos(a), r * .76 * math.sin(a); [cx(m + W * (.012 + .045 * k), m + W * (.012 + .045 * k) + W * .034, r * .105, 'rubber', y=y, z=z, seg=16, ch=r * .012) for k in range(4)]; cx(m - W * .23, m + W * .22, r * .045, 'steel', y=y, z=z, seg=10); bolt((m + W * .2, y, z), 'x', r * .055); bolt((m - W * .2, y, z), '-x', r * .055)
    if guard:
        with moved(0, 0, glift, until=.12 if glift else 0), part('Coupling guard', 'Keeps hands and rags away from the turning coupling.', gex or (ex[0], ex[1], ex[2] + r * 2.6), 1, case=True):
            t = r * .02; R = r * 1.26; lathe([(0, R - t), (0, R), (W, R), (W, R - t)], 'yellow', (x0, 0, 0), 'x', 56, -125, 125, ch=0)
            for xe in (x0, x1 - W * .05): lathe([(0, R), (0, R + r * .06), (W * .05, R + r * .06), (W * .05, R)], 'yellow', (xe, 0, 0), 'x', 56, -125, 125, ch=0)
            if S.detail >= 1:
                for i in range(15):
                    a = math.radians(-105 + 15 * i); d = V((0, math.sin(a), math.cos(a)))
                    for q in range(4): p = V((x0 + W * (.2 + .2 * q), 0, 0)) + d * R; lathe([(0, 0), (0, r * .055), (r * .004, r * .055), (r * .004, 0)], 'black', p, d, 10, ch=0)
            for s in (-1, 1): y = s * R * math.sin(math.radians(125)); z = R * math.cos(math.radians(125)); bx(x0, x1, min(y, y + s * r * .3), max(y, y + s * r * .3), z - t, z + t, 'yellow', .0006); [bolt((x0 + W * q, y + s * r * .18, z + t), 'z', r * .05) for q in (.15, .85)]

def railing(pts, h=1.05, mat='yellow', r=.02, step=1.2):
    P = [V(p) for p in pts]
    for k in (.5, 1): pipe([p + V((0, 0, h * k)) for p in P], r, mat, 0, 8)
    for a, b in zip(P, P[1:]):
        n = max(1, round((b - a).length / step))
        for i in range(n + 1): p = a.lerp(b, i / n); cyl(p, p + V((0, 0, h)), r, mat, seg=8, ch=0)
def grating(x0, x1, y0, y1, z, mat='galv', pitch=.12):
    """Walkway: bearing bars, edge frame."""
    for y in (y0, y1): bx(x0, x1, y - .012, y + .012, z - .07, z, mat, .002)
    for x in (x0, x1): bx(x - .012, x + .012, y0, y1, z - .07, z, mat, .002)
    n = int((x1 - x0) / pitch)
    for i in range(1, n): x = x0 + (x1 - x0) * i / n; bx(x - .006, x + .006, y0, y1, z - .04, z - .002, mat, 0)
    for k in range(1, 4): y = y0 + (y1 - y0) * k / 4; bx(x0, x1, y - .006, y + .006, z - .02, z - .004, mat, 0)
def ladder(p, h, w=.5, mat='yellow', d='y'):
    x, y, z = p; dx, dy = (w / 2, 0) if d == 'y' else (0, w / 2)
    for s in (-1, 1): cyl((x + s * dx, y + s * dy, z), (x + s * dx, y + s * dy, z + h), .025, mat, seg=8)
    for i in range(int(h / .3)): cyl((x - dx, y - dy, z + .2 + i * .3), (x + dx, y + dy, z + .2 + i * .3), .014, mat, seg=6)
def anti_vib(p, r, h, mat='rubber'):
    x, y, z = p; cz(z, z + h * .15, r * 1.3, 'dsteel', x, y, seg=24); cz(z + h * .15, z + h * .85, r, mat, x, y, seg=24); cz(z + h * .85, z + h, r * 1.2, 'dsteel', x, y, seg=24)
def louvre(x0, x1, z0, z1, y, mat, n=None, t=.012):
    """Louvred opening in a panel that faces -y."""
    n = n or max(3, int((z1 - z0) / .028)); bx(x0, x1, y - .001, y + .003, z0, z1, 'black', 0)
    for i in range(n): z = z0 + (z1 - z0) * (i + .5) / n; prism([(y, z + (z1 - z0) / n * .4), (y - t, z - (z1 - z0) / n * .25), (y - t, z - (z1 - z0) / n * .4), (y, z - (z1 - z0) / n * .1)], x0, x1, mat, 'x', ch=0)
def door(x0, x1, z0, z1, y, mat='lgrey', handle='r', hinges=True, vent=None, holes=()):
    """Folded sheet door facing -y, with a rubber seal and stiffeners inside, barrel hinges and a swing handle. holes: cut-outs as outlines (x, z)."""
    t = .022; cut = list(holes)
    if vent: cut += slots(x0 + (x1 - x0) * .16, x1 - (x1 - x0) * .16, z0 + (z1 - z0) * vent[0], z0 + (z1 - z0) * vent[1], 3, .022, .008)
    panel(x0 + .003, x1 - .003, z0 + .003, z1 - .003, y - t, mat, .002, t - .001, holes=cut); zm = (z0 + z1) / 2
    if S.detail >= 1:
        if vent: bx(x0 + (x1 - x0) * .13, x1 - (x1 - x0) * .13, y - t + .003, y - t + .004, z0 + (z1 - z0) * vent[0] - .01, z0 + (z1 - z0) * vent[1] + .01, 'dark', 0)
        q = .014; [bx(a, b, y - .006, y + .001, c, d, 'rubber', .001) for a, b, c, d in ((x0 + q, x1 - q, z0 + q, z0 + q + .008), (x0 + q, x1 - q, z1 - q - .008, z1 - q), (x0 + q, x0 + q + .008, z0 + q, z1 - q), (x1 - q - .008, x1 - q, z0 + q, z1 - q))]
        for x in (x0 + .05, x1 - .05): bx(x - .012, x + .012, y - t + .002, y - .004, z0 + .05, z1 - .05, 'galv', .001)
    hx = x1 - .045 if handle == 'r' else x0 + .045
    if handle and z1 - z0 > .25: swing(hx, y - t, zm, min(.17, (z1 - z0) * .4)); [cy(y - t - .003, y - t, .009, 'steel', hx, z, seg=14, ch=.0006) for z in (z0 + .07, z1 - .07) if z1 - z0 > .5]
    elif handle: cy(y - t - .01, y - t, .013, 'steel', hx, zm, seg=18, ch=.001); bx(hx - .002, hx + .002, y - t - .0108, y - t - .0095, zm - .008, zm + .008, 'black', 0)
    if hinges:
        q, s = (x0 + .001, 1) if handle != 'l' else (x1 - .001, -1)
        for z in ((z0 + (z1 - z0) * .15, z1 - (z1 - z0) * .15) if z1 - z0 > .25 else (zm,)): hinge((q, y - t, z), min(.06, (z1 - z0) * .3), .006, 'steel', s)

def cabinet_frame(x0, x1, y0, y1, z0, z1, posts, mat='galv', plinth=.1, ties=True):
    """Framework of folded C-sections with punched holes, corner gussets and a dark plinth."""
    w = .045; t = .0025
    for y, s in ((y0 + .02, 1), (y1, -1)): bx(x0, x1, min(y, y + s * .003), max(y, y + s * .003), z0, z0 + plinth, 'dark', .001); bx(x0, x1, min(y, y + s * .04), max(y, y + s * .04), z0 + plinth - .003, z0 + plinth, 'dark', .001)
    for x, s in ((x0, 1), (x1, -1)): bx(min(x, x + s * .003), max(x, x + s * .003), y0 + .02, y1, z0, z0 + plinth, 'dark', .001)
    if S.detail < 1:
        for x in posts:
            for y in (y0 + w / 2, y1 - w / 2): bx(x - w / 2, x + w / 2, y - w / 2, y + w / 2, z0 + plinth, z1, mat, .003)
            for z in (z0 + plinth + w / 2, z1 - w / 2): bx(x - w / 2, x + w / 2, y0, y1, z - w / 2, z + w / 2, mat, .003)
        for y in (y0 + w / 2, y1 - w / 2):
            for z in (z0 + plinth + w / 2, z1 - w / 2): bx(x0, x1, y - w / 2, y + w / 2, z - w / 2, z + w / 2, mat, .003)
        return
    h = w / 2; C = lambda u, v, s: [(u - h, v - s * h), (u + h, v - s * h), (u + h, v + s * h), (u + h * .5, v + s * h), (u + h * .5, v + s * (h - t)), (u + h - t, v + s * (h - t)), (u + h - t, v - s * (h - t)), (u - h + t, v - s * (h - t)), (u - h + t, v + s * (h - t)), (u - h * .5, v + s * (h - t)), (u - h * .5, v + s * h), (u - h, v + s * h)]
    for x in posts:
        x = min(max(x, x0 + h), x1 - h)
        for y, s in ((y0 + h, 1), (y1 - h, -1)):
            prism(C(x, y, s), z0 + plinth, z1, mat, 'z', ch=0); n = int((z1 - z0 - plinth) / .1); f = y - s * h
            for i in range(1, n): z = z0 + plinth + (z1 - z0 - plinth) * i / n; cy(*sorted((f, f - s * .0004)), .006, 'black', x, z, seg=8, ch=0)
            for z, e in ((z0 + plinth + w, 1), (z1 - w, -1)): add([(x - h, f + s * a, z + e * b) for a, b in ((h, 0), (h + .07, 0), (h, .07))] + [(x - h - t, f + s * a, z + e * b) for a, b in ((h, 0), (h + .07, 0), (h, .07))], [[0, 1, 2], [5, 4, 3], [0, 3, 4, 1], [1, 4, 5, 2], [2, 5, 3, 0]], mat)
        for z, s in ((z0 + plinth + h, 1), (z1 - h, -1)) if ties or x in (x0 + h, x1 - h) else ((z0 + plinth + h, 1),): prism([(q, r) for q, r in C(x, z, s)], y0 + w, y1 - w, mat, 'y', ch=0)
    for y in (y0 + h, y1 - h):
        for z, s in ((z0 + plinth + h, 1), (z1 - h, -1)): prism([(q, r) for q, r in C(y, z, s)], x0 + w, x1 - w, mat, 'x', ch=0)

def busbars(x0, x1, y, z, n=3, pitch=.12, w=.01, h=.08, axis='z', sleeves=None):
    """Three flat bars along x."""
    for i in range(n):
        zz = z + (i - (n - 1) / 2) * pitch if axis == 'z' else z; yy = y if axis == 'z' else y + (i - (n - 1) / 2) * pitch
        bx(x0, x1, yy - w / 2, yy + w / 2, zz - h / 2, zz + h / 2, 'copper', .002)
        if sleeves: bx(x0 + .02, x0 + .02 + sleeves, yy - w * .7, yy + w * .7, zz - h * .55, zz + h * .55, ('cred', 'cyellow', 'cblue')[i % 3], .002)
def insulator(p, d, r, L, mat='epoxy', ribs=4):
    """Post insulator with round sheds and metal inserts at both ends."""
    prof = [(L * .05, 0), (L * .05, r * .8), (L * .1, r * .86)]
    for i in range(ribs): a = L * (.1 + .8 * (i + .5) / ribs); q = L * .8 / ribs; prof += [(a - q * .32, r * .72), (a - q * .14, r * .98), (a, r), (a + q * .12, r * .95), (a + q * .3, r * .72)]
    lathe(prof + [(L * .9, r * .82), (L * .95, r * .76), (L * .95, 0)], mat, p, d, 28, ch=0); p = V(p); d = frame(d)[0]; cyl(p, p + d * L * .06, r * .5, 'steel', seg=16, ch=0); cyl(p + d * L * .94, p + d * L, r * .5, 'steel', seg=16, ch=0)

# ---------- fittings that turn up on many machines
TURN = {'-y': 0, 'x': 90, 'y': 180, '-x': -90}
def jbox(c, w, h, d, mat='lgrey', face='-y', glands=2, cable='cblack', drop=.12, label=None):
    """Junction box whose back stands on c: a cast body, a lid with a seal and four screws, cable glands below."""
    with at(*c, rz=TURN[face]):
        t = d * .22; bx(-w / 2, w / 2, -d + t, 0, -h / 2, h / 2, mat, min(w, h) * .05); bx(-w * .485, w * .485, -d + t * .8, -d + t, -h * .485, h * .485, 'rubber', 0); bx(-w / 2, w / 2, -d, -d + t * .8, -h / 2, h / 2, mat, min(w, h) * .045)
        for sx in (-1, 1):
            for sz in (-1, 1): bolt((sx * w * .42, -d, sz * h * .42), '-y', min(w, h) * .032)
        for i in range(glands): gland((w * ((i + .5) / glands - .5) * .8, -d * .5, -h / 2), '-z', min(d * .16, w * .5 / max(1, glands) * .42), 'brass', cable, drop)
        if label: decal((0, -d - .0004, 0), '-y', w * .6, h * .34, label)
def lagged(p0, p1, r, mat='insul', pitch=.6, strap='galv'):
    """Insulated pipe or drum: sheet jacket with rounded ends, straps over the joints and a seam along its side."""
    p0, p1 = V(p0), V(p1); d = p1 - p0; L = d.length; k = min(r * .22, L * .1); lathe([(0, 0), (0, r - k), (k * .3, r - k * .3), (k, r), (L - k, r), (L - k * .3, r - k * .3), (L, r - k), (L, 0)], mat, p0, d, 48, ch=0)
    n = max(1, round(L / pitch)); u = d.normalized(); a, b = frame(u)[1:]
    for i in range(n + 1): q = p0 + d * ((k + (L - 2 * k) * i / n) / L); cyl(q - u * r * .025, q + u * r * .025, r * 1.012, strap, ri=r * .99, seg=48, ch=0)
    if S.detail >= 1: s = (a * -.5 + b * .866); sweep([p0 + u * k + s * r, p1 - u * k + s * r], rect(r * .012, r * .05), strap)
def thermometer(p, d, r, L=None):
    """Dial thermometer on a stem in a brass pocket."""
    p = V(p); d = frame(d)[0]; L = L or r * 2.4; lathe([(0, 0), (0, r * .4), (r * .5, r * .4), (r * .5, 0)], 'brass', p, d, 6, ch=0); cyl(p + d * r * .4, p + d * L, r * .14, 'stainless', seg=10); up = V((0, 0, 1)) if abs(d.z) < .7 else V((0, -1, 0)); gauge(p + d * L, d if abs(d.z) < .7 else up, r, 'stainless', 'gauge')
def clip(p, axis, r, stand=.05, down=(0, 0, -1), mat='galv'):
    """Pipe clamp: two half rings with ears and a foot."""
    p = V(p); ax = frame(axis)[0]; dn = V(down); w = r * .5; cyl(p - ax * w, p + ax * w, r * 1.12, mat, ri=r * 1.0, seg=24, ch=0); s = ax.cross(dn).normalized()
    for e in (-1, 1): q = p + s * e * r * 1.3; cyl(q - dn * r * .25, q + dn * r * .25, r * .28, mat, seg=8, ch=0); bolt(q - dn * r * .25, -dn, r * .14)
    cyl(p + dn * r, p + dn * (r + stand), r * .2, mat, seg=8, ch=0)
def cutwheel(p, d, r, n=6, mat='castgrey'):
    """Blind cover with bolts and a grip in the middle."""
    p = V(p); d = frame(d)[0]; cyl(p, p + d * r * .14, r, mat, seg=36); bolts(p + d * r * .14, d, r * .82, n, r * .075); lathe([(0, 0), (0, r * .4), (r * .1, r * .36), (r * .12, 0)], mat, p + d * r * .14, d, 28, ch=0)
