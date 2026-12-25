"""Sub-assemblies shared by several machines: electric motors, bearings, couplings, railings, cabinets."""
from kit import *

def ring_bearing(x, r_in, r_out, w, mat='steel', roller=True, seg=36):
    """Rolling bearing around the x axis: two races, a cage and balls."""
    t = (r_out - r_in); cx(x, x + w, r_in + t * .28, mat, ri=r_in, seg=seg); cx(x, x + w, r_out, mat, ri=r_out - t * .28, seg=seg)
    rm = (r_in + r_out) / 2; br = min(t * .24, w * .42); n = max(7, int(2 * PI * rm / (br * 2.7)))
    for i in range(n): a = 2 * PI * i / n; ball((x + w / 2, rm * math.cos(a), rm * math.sin(a)), br, 'machined', 10)
    cx(x + w * .42, x + w * .58, rm + br * .35, 'brass', ri=rm - br * .35, seg=seg)

def keyway_shaft(x0, x1, r, mat='machined', key=.0):
    cx(x0, x1, r, mat, ch=r * .08)
    if key: bx(x0 + key * .15, x0 + key, -r * .13, r * .13, r * .8, r * 1.16, 'steel', .001)

def stator(x0, x1, ro, ri, slots=48, ins='enamel', head=.12, lam='lam'):
    """Laminated core with coil ends; draws two parts' worth of geometry through the callables it returns."""
    def core():
        L = x1 - x0; n = max(3, int(L / .12)); g = .008 if L > .4 else .002; w = (L - g * (n - 1)) / n
        teeth = []
        for i in range(slots):
            a = 2 * PI * i / slots; h = PI / slots
            for r, t in ((ri, -.62), (ri, .62), (ri + (ro - ri) * .5, .62), (ri + (ro - ri) * .5, 1.38)): teeth.append((r * math.cos(a + h * t), r * math.sin(a + h * t)))
        for i in range(n): prism(circ(ro, 64), x0 + i * (w + g), x0 + i * (w + g) + w, lam, 'x', [teeth], ch=0)
        for i in range(8): a = 2 * PI * (i + .5) / 8; bx_r = ro * 1.004; cx(x0 - .004, x1 + .004, ro * .018, 'dsteel', y=bx_r * math.cos(a), z=bx_r * math.sin(a), seg=8)
    def winding():
        rm = ri + (ro - ri) * .26; w = 2 * PI * rm / slots
        for i in range(slots):
            a = 2 * PI * i / slots; b = a + 2 * PI * 7 / slots; p = lambda x, r, t: (x, r * math.cos(t), r * math.sin(t))
            c = circ(w * .24, 7)
            sweep([p(x0 - head * .15, rm, a), p(x1 + head * .15, rm, a)], c, ins)
            for xe, s in ((x0, -1), (x1, 1)):
                sweep([p(xe + s * head * .12, rm, a), p(xe + s * head * .4, rm * 1.02, a + (b - a) * .12), p(xe + s * head * .92, rm * 1.05, (a + b) / 2), p(xe + s * head, rm * 1.1, (a + b) / 2 + w * .3 / rm),
                       p(xe + s * head * .92, rm * 1.15, (a + b) / 2 + w * .1 / rm), p(xe + s * head * .4, rm * 1.17, b - (b - a) * .12), p(xe + s * head * .1, rm * 1.15, b)], c, ins)
        for xe, s in ((x0, -1), (x1, 1)): torus((xe + s * head * .55, 0, 0), 'x', rm * 1.2, w * .25, 'tape', 48, 8)
    return core, winding

def cage_rotor(x0, x1, r, rs, bars=28):
    L = x1 - x0
    for i in range(3): cx(x0 + L * i / 3 + .001, x0 + L * (i + 1) / 3 - .001, r, 'lam', ri=rs, seg=56, ch=.001)
    for i in range(bars): a = 2 * PI * i / bars; q = r * .955; cx(x0 - L * .03, x1 + L * .03, r * .035, 'copper', y=q * math.cos(a), z=q * math.sin(a), seg=8)
    for x, s in ((x0, -1), (x1, 1)): cx(x + s * L * .02, x + s * L * .075, r * .985, 'copper', ri=r * .8, seg=56)

def tefc(L, R, paint='blue', name='Motor', ex=1.0, feet=True, box_side='top', shaft=None, order=1, flange_mount=False, fan=True, rotor_out=.95):
    """Totally enclosed fan-cooled motor along x. Drive-end face at x = 0, body towards -x, axis at z = 0. Draws ten parts."""
    e = ex * L; b0, b1 = -L * .84, -L * .06; rs = R * .2; shaft = shaft or L * .2
    with part(f'{name} frame', 'Cast frame with cooling fins. Air from the external fan runs along the fins, so the inside stays sealed.', (0, 0, 0), 9):
        cx(b0, b1, R * .88, 'cast' + paint if 'cast' + paint in MATS else paint, ri=R * .8, seg=56)
        n = 44
        for i in range(n):
            a = 360 * i / n
            if feet and 150 < a < 210: continue
            if box_side == 'top' and (a < 26 or a > 334): continue
            with at(rx=-a): bx(b0 + .004, b1 - .004, -R * .012, R * .012, R * .86, R * 1.0, paint, .001)
        for x in (b0, b1): cx(x - .012, x + .012, R * .97, paint, ri=R * .8, seg=56)
        if feet:
            for x in (b0 + L * .12, b1 - L * .12):
                for s in (-1, 1): prism([(s * R * .3, -R * .8), (s * R * .86, -R * .45), (s * R * .98, -R * 1.02), (s * R * .98, -R * 1.12), (s * R * .3, -R * 1.12)], x - L * .05, x + L * .05, paint, 'x'); bolt((x, s * R * .84, -R * 1.02), 'z', R * .07)
        eyebolt((sum((b0, b1)) / 2 - L * .22, 0, R * .98), R * .09)
        decal((sum((b0, b1)) / 2, -R * 1.004, R * .02), '-y', L * .16, R * .22, 'plate')
    for lab, x, s, info, o in ((f'{name} drive-end shield', b1, 1, 'Holds the drive-end bearing and centres the rotor in the stator.', 4), (f'{name} non-drive-end shield', b0, -1, 'Holds the fan-side bearing.', 5)):
        with part(lab, info, (s * e * (.42 if s > 0 else .3), 0, 0), o + order):
            r = R * (1.12 if flange_mount and s > 0 else .95)
            lathe([(0, rs * 1.3), (0, R * .8), (-.0 + L * .015, R * .8), (L * .015, r), (L * .045, r), (L * .05, R * .8), (L * .075, R * .4), (L * .1, R * .36), (L * .1, rs * 1.3)], paint, (x, 0, 0), 'x' if s > 0 else '-x', 48)
            bolts((x + s * L * .045, 0, 0), 'x' if s > 0 else '-x', R * .88, 8, R * .045)
    core, wind = stator(b0 + L * .16, b1 - L * .15, R * .79, R * .5, 36, head=L * .1)
    with part(f'{name} stator core', 'Stack of thin insulated steel sheets. The slots carry the windings.', (0, 0, e * .62 + R * 1.6), 7 + order): core()
    with part(f'{name} stator winding', 'Three-phase copper coils. Alternating current makes a rotating magnetic field.', (0, 0, e * .62 + R * 4.0), 6 + order): wind()
    with part(f'{name} rotor', 'Squirrel-cage rotor: conductor bars in a laminated core, shorted by end rings.', (e * rotor_out, 0, 0), 3 + order): cage_rotor(b0 + L * .17, b1 - L * .16, R * .49, rs)
    with part(f'{name} shaft', 'Carries the rotor and drives the machine through the key at its end.', (e * rotor_out, 0, -R * 2.2), 3 + order):
        cx(b0 - L * .1, b0 + L * .06, rs * .8, 'machined'); cx(b0 + L * .06, b1 - L * .04, rs, 'machined'); cx(b1 - L * .04, L * .02, rs * .86, 'machined'); cx(L * .02, shaft, rs * .72, 'machined', ch=rs * .06); bx(L * .05, shaft * .92, -rs * .16, rs * .16, rs * .5, rs * .86, 'steel', .001)
    with part(f'{name} bearings', 'Greased ball bearings, one at each end.', order=4 + order, inst=[(b1 - L * .01, 0, 0), (b0 - L * .05, 0, 0)], exi=lambda i: ((e * .62, 0, 0), (-e * .42, 0, 0))[i]): ring_bearing(0, rs * .86, rs * 1.75, L * .055)
    if fan:
        with part(f'{name} cooling fan', 'Turns with the shaft and blows air over the fins.', (-e * .55, 0, 0), 2 + order):
            x = b0 - L * .09; cx(x - L * .03, x + L * .02, rs * 1.3, 'plastic'); cx(x + L * .01, x + L * .018, R * .78, 'plastic', ri=rs)
            for i in range(9):
                with at(rx=40 * i): bx(x - L * .035, x + L * .012, -R * .012, R * .012, rs * 1.2, R * .78, 'plastic', .001)
        with part(f'{name} fan cowl', 'Guards the fan and guides the air onto the fins.', (-e * .85, 0, 0), 1 + order):
            lathe([(0, R * .97), (0, R * .99), (-L * .13, R * .99), (-L * .16, R * .9), (-L * .16, R * .88), (-L * .128, R * .97)], paint, (b0 + L * .02, 0, 0), 'x', 48, ch=0)
            for k in range(1, 8): torus((b0 - L * .139, 0, 0), 'x', R * .12 * k, R * .013, paint, 40, 6)
            for i in range(4):
                with at(rx=45 * i): bx(b0 - L * .142, b0 - L * .136, -R * .9, R * .9, -R * .016, R * .016, paint, .001)
    up = {'top': (0, 0, 1), 'front': (0, -1, 0)}[box_side]
    with part(f'{name} terminal box', 'Where the power cable is connected.', (0, up[1] * R * 1.6, up[2] * R * 1.5), 1 + order):
        with at(x=b1 - L * .24, rx=90 if box_side == 'front' else 0):
            bx(-L * .11, L * .11, -R * .3, R * .3, R * .84, R * 1.2, paint, .006); bx(-L * .12, L * .12, -R * .33, R * .33, R * 1.2, R * 1.26, paint, .006); boltgrid((0, 0, R * 1.26), 'z', (-R * .28, R * .28), (-L * .1, L * .1), R * .035)
            for s in (-1, 1): gland((s * L * .05, -R * .3, R * 1.02), '-y', R * .07, 'brass', 'cblack', R * .5)

def coupling(x0, x1, r, rs, order=2, ex=(0, 0, 0), name='Flexible coupling', guard=True):
    """Two hubs joined by rubber-bushed pins around the x axis, under a guard."""
    m = (x0 + x1) / 2; g = (x1 - x0) * .03
    with part(name, 'Two hubs joined by pins in rubber bushes. It takes up small misalignment and shock.', ex, order):
        for s, xe in ((-1, x0), (1, x1)): lathe([(0, rs), (0, rs * 1.7), (abs(xe - m) * .55, rs * 1.75), (abs(xe - m) * .55, r), (abs(xe - m) - g, r), (abs(xe - m) - g, rs)], 'dsteel', (xe, 0, 0), 'x' if s < 0 else '-x', 40)
        for i in range(8): a = PI * i / 4; y, z = r * .76 * math.cos(a), r * .76 * math.sin(a); cx(m - (x1 - x0) * .22, m + (x1 - x0) * .22, r * .09, 'rubber', y=y, z=z, seg=14); bolt((m + (x1 - x0) * .22, y, z), 'x', r * .07)
    if guard:
        with part('Coupling guard', 'Keeps hands and rags away from the turning coupling.', (ex[0], ex[1] - r * 1.2, ex[2] + r * 3.4), 1):
            lathe([(0, r * 1.2), (0, r * 1.25), (x1 - x0, r * 1.25), (x1 - x0, r * 1.2)], 'yellow', (x0, 0, 0), 'x', 40, -115, 115, ch=0)
            for k in range(5): lathe([(0, r * 1.25), (0, r * 1.28), ((x1 - x0) * .05, r * 1.28), ((x1 - x0) * .05, r * 1.25)], 'yellow', (x0 + (x1 - x0) * (.1 + .185 * k), 0, 0), 'x', 40, -112, 112, ch=0)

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
def door(x0, x1, z0, z1, y, mat='lgrey', handle='r', hinges=True, vent=None):
    """Cabinet door facing -y with folded edges, hinges and a swing handle."""
    bx(x0 + .003, x1 - .003, y - .022, y, z0 + .003, z1 - .003, mat, .005); hx = x1 - .045 if handle == 'r' else x0 + .045; zm = (z0 + z1) / 2
    if handle and z1 - z0 > .25: h = min(.09, (z1 - z0) * .2); bx(hx - .014, hx + .014, y - .032, y - .02, zm - h, zm + h, 'plastic', .004); bx(hx - .009, hx + .009, y - .05, y - .032, zm - h * .3, zm + h * .85, 'steel', .004); cy(y - .036, y - .03, .007, 'steel', hx, zm - h * .7, seg=12)
    elif handle: cy(y - .034, y - .02, .013, 'steel', hx, zm, seg=16); bx(hx - .002, hx + .002, y - .036, y - .033, zm - .009, zm + .009, 'black', 0)
    if hinges:
        q = x0 + .004 if handle != 'l' else x1 - .004
        for z in ((z0 + (z1 - z0) * .15, z1 - (z1 - z0) * .15) if z1 - z0 > .25 else (zm,)): cz(z - .025, z + .025, .008, 'steel', q, y - .024, seg=10)
    if vent: louvre(x0 + (x1 - x0) * .18, x1 - (x1 - x0) * .18, z0 + (z1 - z0) * vent[0], z0 + (z1 - z0) * vent[1], y - .022, mat)
def cabinet_frame(x0, x1, y0, y1, z0, z1, posts, mat='galv', plinth=.1):
    """Folded steel framework with a dark plinth."""
    bx(x0, x1, y0 + .02, y1, z0, z0 + plinth, 'dark', .004); w = .045
    for x in posts:
        for y in (y0 + w / 2, y1 - w / 2):
            bx(x - w / 2, x + w / 2, y - w / 2, y + w / 2, z0 + plinth, z1, mat, .003)
        for z in (z0 + plinth + w / 2, z1 - w / 2): bx(x - w / 2, x + w / 2, y0, y1, z - w / 2, z + w / 2, mat, .003)
    for y in (y0 + w / 2, y1 - w / 2):
        for z in (z0 + plinth + w / 2, z1 - w / 2): bx(x0, x1, y - w / 2, y + w / 2, z - w / 2, z + w / 2, mat, .003)
def busbars(x0, x1, y, z, n=3, pitch=.12, w=.01, h=.08, axis='z', sleeves=None):
    """Three flat bars along x."""
    for i in range(n):
        zz = z + (i - (n - 1) / 2) * pitch if axis == 'z' else z; yy = y if axis == 'z' else y + (i - (n - 1) / 2) * pitch
        bx(x0, x1, yy - w / 2, yy + w / 2, zz - h / 2, zz + h / 2, 'copper', .002)
        if sleeves: bx(x0 + .02, x0 + .02 + sleeves, yy - w * .7, yy + w * .7, zz - h * .55, zz + h * .55, ('cred', 'cyellow', 'cblue')[i % 3], .002)
def insulator(p, d, r, L, mat='epoxy', ribs=4):
    prof = [(0, 0), (0, r)]
    for i in range(ribs): a = L * (i + .5) / ribs; q = L / ribs; prof += [(a - q * .3, r * .72), (a - q * .12, r * 1.0), (a + q * .12, r * 1.0), (a + q * .3, r * .72)]
    lathe(prof + [(L, r * .85), (L, 0)], mat, p, d, 24, ch=0)
