"""Pumps, purifier, compressor, boiler, chiller, fan, separator, reefer container and bridge equipment."""
from common import *
def cable(pts, r, mat='cblack'): pipe(pts, r, mat, None, 12)

G1, G2, G3 = 'Pumps', 'Engine room auxiliaries', 'Bridge, deck and accommodation'

# ---------- shapes shared by the machines
def volute(xc, R0, r0, r1, mat, top, flange_r=None, seg=28, wall=None):
    """Snail-shaped pump casing around the x axis with its outlet pointing up on the +y side. Returns the y of the outlet."""
    n = 64; vs = []; f = []
    for i in range(n + 1):
        t = 2 * PI * i / n; r = r0 + (r1 - r0) * i / n; q = R0 + r * .88
        for j in range(seg): a = 2 * PI * j / seg; k = q + r * math.cos(a); vs.append((xc + r * math.sin(a), k * math.cos(t), k * math.sin(t)))
    for i in range(n):
        for j in range(seg): f.append([i * seg + j, i * seg + (j + 1) % seg, (i + 1) * seg + (j + 1) % seg, (i + 1) * seg + j])
    f += [list(range(seg)), [n * seg + j for j in range(seg)]]; add(vs, f, mat); y = R0 + r1 * .88; F = flange_r or r1 * 1.8
    lathe([(-.01, r1 * .8), (-.01, r1), (top * .55, r1 * .97), (top - .06, r1 * .97), (top - .022, r1 * 1.12), (top - .022, r1 * .8)], mat, (xc, y, 0), 'z', 40, ch=0); flange((xc, y, top), '-z', F, mat, t=.024, n=8, bore=r1 * .8)
    for a in (0, 90, 180, 270):
        with at(x=xc, y=y, rz=a): prism([(r1 * .9, top - .024), (F * .62, top - .024), (r1 * .95, top - .024 - F * .5)], -r1 * .06, r1 * .06, mat, 'y', ch=.001)
    return y

def twist(poly, x0, x1, deg, mat, n=60, ex=0, y=0, z=0):
    """Extrude an outline along x while it turns. ex: distance of the outline from the axis (for a single-screw rotor)."""
    vs = []; f = []; k = len(poly)
    for i in range(n + 1):
        a = math.radians(deg) * i / n; c, s = math.cos(a), math.sin(a)
        for u, v in poly: u += ex; vs.append((x0 + (x1 - x0) * i / n, y + u * c - v * s, z + u * s + v * c))
    for i in range(n):
        for j in range(k): f.append([i * k + j, i * k + (j + 1) % k, (i + 1) * k + (j + 1) % k, (i + 1) * k + j])
    f += [list(range(k)), [n * k + j for j in range(k)]]; add(vs, f, mat)

def lobes(R, r, n, m=72): return [((r + (R - r) * (.5 + .5 * math.cos(n * 2 * PI * i / m)) ** .8) * math.cos(2 * PI * i / m), (r + (R - r) * (.5 + .5 * math.cos(n * 2 * PI * i / m)) ** .8) * math.sin(2 * PI * i / m)) for i in range(m)]

def vanes(x0, x1, ri, ro, n, mat, sweep_deg=70, t=.05):
    for i in range(n):
        a0 = 2 * PI * i / n; L = []; Rr = []
        for k in range(11): u = k / 10; r = ri + (ro - ri) * u; a = a0 - math.radians(sweep_deg) * u; h = t * ro * (.5 + .5 * math.sin(PI * min(1, u + .25))) / r / 1.6; L.append((r * math.cos(a + h), r * math.sin(a + h))); Rr.append((r * math.cos(a - h), r * math.sin(a - h)))
        prism(L + Rr[::-1], x0, x1, mat, 'x', ch=0)

def impeller(x0, w, R, eye, rs, mat='bronze', order=3, ex=(0, 0, 0), double=False, name='Impeller', when=None):
    """Closed impeller; its eye faces +x."""
    with part(name, 'Its curved vanes throw the liquid outwards and give it speed. The casing turns that speed into pressure.', ex, order, when=when):
        t = w * .1
        if double: lathe([(w * .5 - t * .5, rs), (w * .5 - t * .5, R), (w * .5 + t * .5, R), (w * .5 + t * .5, rs)], mat, (x0, 0, 0), 'x', 64, ch=.001); cx(x0, x0 + w, rs * 1.6, mat, ri=rs); vanes(x0 + w * .2, x0 + w * .8, eye * .6, R, 6, mat)
        else: lathe([(0, rs), (0, R), (t, R), (w * .3, rs * 2.3), (w * .6, rs * 1.8), (w, rs * 1.6), (w, rs)], mat, (x0, 0, 0), 'x', 64, ch=.001); vanes(x0 + t * .5, x0 + w * .72, eye * .55, R, 6, mat)
        for s in ((-1, 1) if double else (1,)):
            o = x0 + w * .5 if double else x0; d = 'x' if s > 0 else '-x'; W = w * .5 if double else w
            lathe([(W * .6, R), (W * .6 + t, R), (W * .68 + t, R * .82), (W * .85 + t * .3, eye * 1.35), (W * .95, eye * 1.14), (W * 1.25, eye * 1.12), (W * 1.25, eye), (W * .9, eye * 1.01), (W * .8, eye * 1.12), (W * .7, R * .78)], mat, (o, 0, 0), d, 64, ch=0)
            torus((o + s * W * .97, 0, 0), 'x', eye * 1.13, eye * .012, mat, 48, 6)
        if not double: [cx(x0 - w * .004, x0 + w * .02, R * .035, 'dsteel', y=R * .45 * math.cos(a), z=R * .45 * math.sin(a), seg=12) for a in [2 * PI * k / 6 for k in range(6)]]
    with part(name + ' wear rings', 'Bronze rings that take the wear between impeller and casing. They are cheap to replace.', order=order, when=when, inst=[(0, 0, 0), (-w * 1.24 - .022, 0, 0)] if double else None, exi=lambda i: (ex[0] + w * (.75, -.75)[i], ex[1], ex[2])):
        for s in (1,): o = x0 + w * .5; q = o + s * w * (.62 if double else .55); cx(q, q + s * .022, eye * 1.28, 'bronze', ri=eye * 1.14, seg=56, ch=.0015); [cx(q + s * .008, q + s * .013, eye * 1.283, 'dsteel', ri=eye * 1.27, seg=56, ch=0)]

def skid(x0, x1, w, h, mat='dgreen', beams=4, drip=True, ex=-.85, holes=.02):
    with part('Base frame', 'Welded steel frame that keeps the motor and the machine in line. A lip catches drips.', (0, 0, max(ex, -h * 1.4)), 8):
        t = max(.006, h * .06); f = min(.07, w * .2)
        for s in (-1, 1): prism([(s * (w - f), 0), (s * w, 0), (s * w, h), (s * (w - f), h), (s * (w - f), h - t), (s * (w - t), h - t), (s * (w - t), t), (s * (w - f), t)], x0, x1, mat, 'x', ch=t * .25)
        for i in range(beams):
            x = x0 + f * .5 + (x1 - x0 - f) * i / (beams - 1); u = f * .5; prism([(x - u, .002), (x + u, .002), (x + u, h - .001), (x - u, h - .001), (x - u, h - t), (x + u - t, h - t), (x + u - t, t), (x - u, t)], -w + t, w - t, mat, 'y', ch=t * .2)
            [bead([(x + u + .001, s * (w - t - .001), .01), (x + u + .001, s * (w - t - .001), h - .01)], t * .35, mat) for s in (-1, 1)]
        bx(x0, x1, -w, w, h, h + .01, mat, .002)
        if drip:
            for s in (-1, 1): bx(x0, x1, s * w - (t * .5 if s > 0 else 0), s * w + (0 if s > 0 else t * .5), h + .008, h + .034, mat, t * .2)
            for x, s in ((x0, 1), (x1, -1)): bx(min(x, x + s * t * .5), max(x, x + s * t * .5), -w, w, h + .008, h + .034, mat, t * .2)
            bead([(x0 + t, -w + t, h + .011), (x1 - t, -w + t, h + .011), (x1 - t, w - t, h + .011), (x0 + t, w - t, h + .011)], t * .3, mat, True); plug((x1 - f, -w + t, h * .22), '-y', h * .06, 'steel') if t > .1 else None
        for x in (x0 + .07, (x0 + x1) / 2, x1 - .07):
            for y in (-w + .035, w - .035): cz(h + .01, h + .014, holes * 1.5, 'steel', x, y, seg=18); bolt((x, y, h + .014), 'z', holes * .8)
        for x in (x0 + (x1 - x0) * .2, x1 - (x1 - x0) * .2):
            for s in (-1, 1): cy(min(s * w, s * (w + .001)), max(s * w, s * (w + .001)), h * .2, 'black', x, h * .5, seg=24, ch=0); torus((x, s * (w + .001), h * .5), 'y', h * .2, h * .035, mat, 28, 6)

def seal(x, r, order=4, ex=(0, 0, 0), when=None):
    with part('Mechanical seal', 'Two very flat faces, one turning and one still, stop liquid from leaking along the shaft.', ex, order, when=when):
        cx(x, x + .018, r * 1.75, 'ceramic', ri=r, seg=44, ch=.0015); cx(x + .018, x + .032, r * 1.6, 'castdark', ri=r, seg=44, ch=.0015); lathe([(.03, r), (.03, r * 1.82), (.05, r * 1.82), (.05, r * 1.7), (.044, r * 1.7), (.044, r)], 'stainless', (x, 0, 0), 'x', 44, ch=.001)
        for k in range(8): a = 2 * PI * k / 8; pipe(helix((x + .046, r * 1.42 * math.cos(a), r * 1.42 * math.sin(a)), 'x', r * .16, .0058, 6, 10), .0011, 'stainless', 0, 6)
        lathe([(.08, r), (.08, r * 1.82), (.1, r * 1.82), (.1, r)], 'stainless', (x, 0, 0), 'x', 44, ch=.0015); [bolt((x + .09, r * 1.8 * math.cos(a), r * 1.8 * math.sin(a)), (0, math.cos(a), math.sin(a)), r * .09) for a in (0, 2.09, 4.19)]; torus((x + .009, 0, 0), 'x', r * 1.78, .004, 'rubber', 44, 8); torus((x + .072, 0, 0), 'x', r * 1.1, .004, 'rubber', 36, 8)

def bearing_bracket(x0, x1, r, rs, za, paint, ex, order=5, when=None):
    with part('Bearing housing', 'Holds the two bearings in an oil bath. The sight glass shows the oil level.', ex, order, case=True, when=when):
        L = x1 - x0; c = 'cast' + paint; lathe([(0, r * .69), (0, r * .9), (L * .06, r), (L * .2, r), (L * .25, r * .84), (L * .74, r * .84), (L * .8, r), (L * .94, r), (L, r * .9), (L, r * .69)], c, (x0, 0, 0), 'x', 48, ch=r * .03)
        for a in range(10):
            if a == 5: continue
            with at(rx=36 * a): prism([(x0 + L * .25, r * .8), (x0 + L * .74, r * .8), (x0 + L * .74, r * .97), (x0 + L * .25, r * .97)], -.004, .004, c, 'y', ch=.001)
        bx(x0 + L * .15, x0 + L * .4, -r * .9, r * .9, -za, -za + .02, c, .005); prism([(-r * .3, -za + .015), (r * .3, -za + .015), (r * .42, -r * .6), (-r * .42, -r * .6)], x0 + L * .24, x0 + L * .31, c, 'x', ch=.004); prism([(x0 + L * .18, -za + .015), (x0 + L * .37, -za + .015), (x0 + L * .42, -r * .6), (x0 + L * .15, -r * .6)], -.008, .008, c, 'y', ch=.002); [bolt((x0 + L * .275, s * r * .72, -za + .02), 'z', .014) for s in (-1, 1)]
        lathe([(0, 0), (0, r * .24), (r * .1, r * .24), (r * .1, r * .19), (r * .07, r * .19), (r * .07, 0)], 'brass', (x0 + L * .5, -r * .84, -r * .3), '-y', 24, ch=r * .01); cy(-r * .93, -r * .9, r * .19, 'lens_a', x0 + L * .5, -r * .3, seg=24, ch=0)
        lathe([(0, 0), (0, r * .12), (r * .2, r * .12), (r * .2, r * .2), (r * .42, r * .2), (r * .5, r * .12), (r * .5, 0)], 'brass', (x0 + L * .5, 0, r * .8), 'z', 20, ch=r * .01); plug((x0 + L * .5, r * .3, -r * .8), '-z', r * .1); nameplate((x0 + L * .5, -r * .93, r * .12), '-y', L * .24, r * .3)
    with part('Bearings', 'Carry the shaft and the thrust of the impeller.', order=order - 1, inst=[(x0 + (x1 - x0) * .08, 0, 0), (x0 + (x1 - x0) * .8, 0, 0)], exi=lambda i: (ex[0] + (-.11, .11)[i], ex[1], ex[2]), when=when): ring_bearing(0, rs, r * .68, (x1 - x0) * .11)
    with part('Bearing covers', 'Close the housing at both ends. A rubber lip keeps the oil in and water out.', order=order - 1, inst=[(x0, 0, 0), (x1, 0, 0)], exi=lambda i: (ex[0] + (-.13, .14)[i], ex[1], ex[2]), when=when, case=True):
        # one shape for both ends, so it is the same seen from either side
        lathe([(-.014, rs * 1.2), (-.014, rs * 1.9), (-.008, r * .74), (.008, r * .74), (.014, rs * 1.9), (.014, rs * 1.2)], 'cast' + paint, seg=44, ch=.0015); [bolts((s * .008, 0, 0), 'x' if s > 0 else '-x', r * .64, 6, .006) for s in (-1, 1)]; [cx(*sorted((s * .013, s * .018)), rs * 1.5, 'rubber', ri=rs, seg=28, ch=0) for s in (-1, 1)]

def gauges(items, ex=(0, 0, .5)):
    with part('Pressure gauges', 'Show the suction and discharge pressure.', ex, 0):
        for x, y, z0, z1 in items:
            zv = z0 + (z1 - z0) * .4; cz(z0, z1 - .055, .006, 'stainless', x, y, seg=12); cz(z0, z0 + .014, .013, 'stainless', x, y, seg=6)
            cz(zv - .02, zv + .022, .012, 'brass', x, y, seg=16); [cz(zv + s * .024 - .006, zv + s * .024 + .006, .013, 'brass', x, y, seg=6) for s in (-1, 1)]; cy(y - .034, y, .006, 'brass', x, zv, seg=12); bx(x - .026, x + .026, y - .04, y - .034, zv - .006, zv + .006, 'red', .0015)
            gauge((x, y - .012, z1), '-y', .055); cz(z1 - .068, z1 - .048, .012, 'brass', x, y, seg=6)

# ---------- pumps
@model('cooling_pump', 'Sea water cooling pump', G1)
def cooling_pump():
    za = .54; W = (.24, 1); skid(-1.3, 1.0, .4, .16, 'dgreen')
    with at(z=za):
        with moved(-.2, 0, 1.4, until=.4), at(x=-.12): tefc(1.12, .33, 'green', 'Motor', .92, order=1)
        coupling(-.08, .13, .12, .036, 2, (-2.02, 0, 0), gex=(-.45, -.62, 0), glift=.5, when=(.2, .95)); f = 'castgreen'
        with part('Pump shaft', 'Stainless steel, because sea water is corrosive.', (-1.16, 0, 0), 5, when=W): lathe([(0, 0), (0, .03), (.12, .03), (.12, .034), (.5, .034), (.5, .03), (.92, .03), (.92, .02), (.955, .02), (.955, 0)], 'stainless', seg=36, ch=.0015); prism(rrect(.1, .012, .006, .07, 0, 4), .026, .038, 'steel', 'z', ch=.0006); prism(rrect(.1, .01, .005, .77, 0, 4), .026, .034, 'steel', 'z', ch=.0006); [cx(x, x + .003, .0345, 'dsteel', seg=36, ch=0) for x in (.21, .43)]
        bearing_bracket(.16, .5, .13, .034, za - .17, 'green', (-1.84, 0, 0), 4, W); seal(.6, .03, 5, (-.78, 0, 0), W)
        with part('Casing back cover', 'Closes the casing behind the impeller and holds the seal.', (-.56, 0, 0), 5, case=True, when=W):
            lathe([(0, .036), (0, .1), (.02, .115), (.125, .13), (.13, .3), (.155, .3), (.155, .24), (.165, .24), (.165, .06), (.14, .036)], f, (.52, 0, 0), 'x', 56, ch=.004); bolts((.65, 0, 0), '-x', .275, 12, .012)
            for a in range(4):
                with at(rx=45 + 90 * a): prism([(.53, .1), (.65, .12), (.65, .25), (.63, .25), (.53, .13)], -.007, .007, f, 'y', ch=.002)
            torus((.677, 0, 0), 'x', .243, .004, 'rubber', 56, 8); plug((.6, 0, -.125), '-z', .008)
        impeller(.69, .15, .23, .11, .03, 'bronze', 5, (-.3, 0, 0), when=W)
        with part('Impeller nut', 'Locks the impeller on the shaft.', (-.12, 0, 0), 5, when=W): lathe([(0, 0), (0, .034), (.024, .034), (.03, .03), (.045, .026), (.06, .012), (.065, 0)], 'bronze', (.9, 0, 0), 'x', 6, ch=.001); cx(.892, .9, .038, 'stainless', seg=28)
        with part('Volute casing', 'Snail-shaped casing. It widens towards the outlet, so the water slows down and its pressure rises.', (0, 0, 0), 9, case=True):
            y = volute(.77, .235, .035, .105, f, .62, .2); lathe([(-.09, .24), (-.09, .3), (-.06, .3), (-.06, .262), (.05, .25), (.1, .16), (.13, .125), (.21, .125), (.21, .11), (.1, .11), (.03, .235)], f, (.77, 0, 0), 'x', 56, ch=.004); flange((.98, 0, 0), 'x', .21, f, .024, 8, .11); bolts((.71, 0, 0), 'x', .283, 12, .009)
            for s in (-1, 1): bx(.7, .84, s * .2 - .055, s * .2 + .055, -za + .17, -za + .192, f, .005); prism([(s * .2 - .05, -za + .185), (s * .2 + .05, -za + .185), (s * .2 + .03, -.2), (s * .2 - .03, -.2)], .755, .785, f, 'x', ch=.004); prism([(.715, -za + .185), (.825, -za + .185), (.79, -.2), (.75, -.2)], s * .2 - .009, s * .2 + .009, f, 'y', ch=.003); bolt((.72, s * .225, -za + .192), 'z', .012); bolt((.82, s * .225, -za + .192), 'z', .012)
            plug((.77, 0, -.325), '-z', .016); nameplate((.77 + .0, -.322, .0), '-y', .11, .06); decal((.77, y - .1055, .42), '-y', .05, .1, 'arrow')
        with part('Suction pipe and strainer cone', 'The cone catches shells and debris before they reach the impeller.', (.42, 0, 0), 1):
            m = 'castdgreen'; flange((1.034, 0, 0), '-x', .21, m, .024, 8, .11, bolted=False); gasket((1.006, 0, 0), 'x', .165, .11, .004); cx(1.03, 1.3, .125, m, ri=.11, seg=48); flange((1.3, 0, 0), '-x', .21, m, .024, 8, .11, neck=.125, bolted=False); bolts((1.276, 0, 0), '-x', .172, 8, .0146); bolts((1.3036, 0, 0), 'x', .172, 8, .0146); lathe([(0, .108), (0, .111), (-.24, .03), (-.24, .027)], 'stainless', (1.29, 0, 0), 'x', 32, ch=0); cx(1.3, 1.3036, .2, 'stainless', ri=.108, seg=48, ch=0)
            if S.detail >= 1:
                for k in range(8):
                    for j in range(14): u = (k + .5) / 8; R = .1115 - .081 * u; a = 2 * PI * (j + .5 * (k % 2)) / 14; d = V((-.32, math.cos(a), math.sin(a))); lathe([(0, 0), (0, .0052), (.0006, .0052), (.0006, 0)], 'black', V((1.29 - .24 * u, R * math.cos(a), R * math.sin(a))), d, 8, ch=0)
        with part('Discharge valve', 'Butterfly valve. It is closed before the pump starts, to keep the starting current low.', (0, 0, .2), 0):
            with at(x=.77, y=y, z=.66):
                gasket((0, 0, -.036), 'z', .17, .1, .005); cz(-.03, .05, .13, 'castblue', seg=48, ri=.1, ch=.006); [cz(-.012, .032, .024, 'castblue', .165 * math.cos(a), .165 * math.sin(a), seg=20, ri=.012, ch=.002) for a in (PI / 4, 3 * PI / 4, 5 * PI / 4, 7 * PI / 4)]; [bx(-.018, .018, s * .13 - .02, s * .13 + .03 * s + .02, -.008, .028, 'castblue', .006) for s in (-1, 1)]
                cz(-.03, .051, .104, 'rubber', ri=.098, seg=48, ch=.001); cz(.0, .018, .0975, 'bronze', seg=48, ch=.004); cy(-.095, .095, .017, 'bronze', 0, .01, seg=20); cy(-.3, .14, .014, 'stainless', 0, .01); lathe([(.1, 0), (.1, .034), (.12, .034), (.13, .026), (.28, .024), (.3, .018), (.3, 0)], 'castblue', (0, 0, .01), 'y', 24, ch=.002)
                cy(-.27, -.12, .026, 'castblue', 0, .01, seg=24, ch=.002); bx(-.06, .06, -.365, -.265, -.055, .075, 'castblue', .012); cy(-.375, -.365, .045, 'castblue', 0, .01, seg=28); disc((0, -.3755, .01), '-y', .036, 'level'); [bolt((x, -.365, z), '-y', .006) for x in (-.047, .047) for z in (-.042, .062)]
                cx(.06, .12, .01, 'steel', y=-.33, z=-.02, seg=12); handwheel((0, -.452, .01), '-y', .11, 'red'); cy(-.452, -.375, .01, 'steel', 0, .01, seg=12)
        gauges([(.77, y - .1, .3, .55), (1.12, 0, .12, .42)], (.0, -.3, .12))
        with part('Vent and drain cocks', 'Let air out before starting and drain the casing for repair.', (0, -.22, .12), 1): cz(.33, .4, .009, 'brass', .77, 0, seg=12); cz(.355, .368, .014, 'brass', .77, 0, seg=6); ball((.77, 0, .4), .018, 'brass', 20); cy(0, .034, .008, 'brass', .77, .4, seg=12); cz(.4, .424, .005, 'steel', .77, 0, seg=8); bx(.765, .84, -.007, .007, .42, .424, 'red', .001)

@model('fire_pump', 'Fire pump', G1)
def fire_pump():
    za = .5; skid(-1.3, .98, .36, .14, 'red'); f = 'castred'
    with at(z=za):
        with moved(-1.05, 0, 0), at(x=-.16): tefc(1.06, .31, 'red', 'Motor', .85, order=1)
        coupling(-.12, .08, .11, .032, 2, (0, -.95, 0)); xc = .5
        with part('Pump shaft', 'Supported by a bearing on both sides of the impeller.', (.95, 0, .95), 5): cx(-.04, .96, .03, 'machined'); cx(xc - .12, xc + .12, .036, 'stainless'); bx(-.02, .07, -.005, .005, .026, .038, 'steel', .001)
        impeller(xc - .08, .16, .19, .09, .034, 'bronze', 4, (.95, 0, 1.6), True)
        with part('Shaft sleeves and packing', 'Bronze sleeves protect the shaft. Rings of packing seal around them.', order=4, inst=[(xc - .27, 0, 0), (xc + .15, 0, 0)], exi=lambda i: ((.55, 1.35)[i], 0, .95)): cx(0, .12, .04, 'bronze', ri=.031); [torus((.02 + .016 * k, 0, 0), 'x', .049, .008, 'gasket', 32, 8) for k in range(5)]; lathe([(.1, .042), (.1, .058), (.12, .058), (.12, .078), (.135, .078), (.135, .042)], 'bronze', d='x', seg=32)
        def half(a0, a1, s):
            lathe([(-.3, .06), (-.3, .08), (-.17, .1), (-.15, .17), (-.075, .2), (-.06, .29), (.06, .29), (.075, .2), (.15, .17), (.17, .1), (.3, .08), (.3, .06), (.15, .062), (.13, .15), (.06, .18), (.045, .27), (-.045, .27), (-.06, .18), (-.13, .15), (-.15, .062)], f, (xc, 0, 0), 'x', 56, a0, a1, ch=0)
            z0, z1 = (0, .028) if s > 0 else (-.028, 0)
            for t in (-1, 1): prism([(xc - .32, t * .085), (xc - .17, t * .18), (xc - .08, t * .3), (xc + .08, t * .3), (xc + .17, t * .18), (xc + .32, t * .085), (xc + .32, t * .125), (xc + .2, t * .225), (xc + .1, t * .345), (xc - .1, t * .345), (xc - .2, t * .225), (xc - .32, t * .125)], z0, z1, f, 'z'); [bolt((xc + a, t * b, s * .028), 'z' if s > 0 else '-z', .013) for a, b in ((-.28, .115), (-.19, .2), (-.09, .325), (0, .325), (.09, .325), (.19, .2), (.28, .115))]
        with part('Casing, upper half', 'Lifts off without moving the pipes or the motor, so the pump can be opened quickly.', (.95, 0, 2.6), 1):
            half(-90, 90, 1); eyebolt((xc, 0, .285), .026); cz(.26, .32, .012, 'brass', xc + .1, 0, seg=8); nameplate((xc, -.169, .238), (0, -.58, .815), .12, .07)
            for a in (-50, 0, 50):
                with at(rx=a): prism([(xc - .29, .075), (xc - .165, .095), (xc - .145, .165), (xc - .075, .195), (xc - .16, .195), (xc - .27, .11)], -.006, .006, f, 'y', ch=.002); prism([(xc + .29, .075), (xc + .165, .095), (xc + .145, .165), (xc + .075, .195), (xc + .16, .195), (xc + .27, .11)], -.006, .006, f, 'y', ch=.002)
            cz(.3, .335, .008, 'brass', xc + .1, 0, seg=12); bx(xc + .095, xc + .15, -.006, .006, .335, .34, 'red', .001); plug((xc - .1, 0, .29), 'z', .014)
        with part('Casing gasket', 'Seals the joint between both halves.', (.95, 0, .55), 2): [prism([(xc - .32, t * .085), (xc - .08, t * .29), (xc + .08, t * .29), (xc + .32, t * .085), (xc + .32, t * .12), (xc + .1, t * .34), (xc - .1, t * .34), (xc - .32, t * .12)], -.001, .001, 'gasket', 'z', ch=0) for t in (-1, 1)]
        with part('Casing, lower half', 'Stays on the frame with the suction and discharge pipes connected.', (.95, 0, 0), 6):
            half(90, 270, -1); [cyl((xc, t * .2, -.12), (xc, t * .42, -.12), .085, f, seg=32) or flange((xc, t * .42, -.12), 'y' if t > 0 else '-y', .15, f, .022, 8, .07) for t in (-1, 1)]; [bx(xc + a - .03, xc + a + .03, -.18, .18, -za + .15, -.14, f, .008) for a in (-.1, .1)]
            [prism([(-.17, -za + .16), (.17, -za + .16), (.12, -.2), (-.12, -.2)], xc + a - .007, xc + a + .007, f, 'x', ch=.003) for a in (-.1, .1)]; [bx(xc + a - .045, xc + a + .045, -.2, .2, -za + .15, -za + .17, f, .004) or [bolt((xc + a, y, -za + .17), 'z', .013) for y in (-.17, .17)] for a in (-.1, .1)]; plug((xc, 0, -.29), '-z', .016); [gasket((xc, t * .432, -.12), 'y', .14, .07, .003) for t in (-1, 1)]; [bead([(xc + .088 * math.cos(q), t * .215, -.12 + .088 * math.sin(q)) for q in [2 * PI * k / 28 for k in range(29)]], .006, f) for t in (-1, 1)]
        for s, lab, x in ((-1, 'Drive-end bearing', xc - .42), (1, 'Outer bearing', xc + .42)):
            with part(lab, 'Ball bearing in a split housing.', (.95 + s * .55, -.0, .0 if s > 0 else 0), 3): cx(x - .05, x + .05, .078, f, ri=.062, seg=36); ring_bearing(x - .018, .03, .062, .036); bx(x - .04, x + .04, -.07, .07, -za + .15, -.06, f, .008); bolts((x + s * .05, 0, 0), 'x' if s > 0 else '-x', .068, 6, .006); nipple((x, 0, .078), 'z', .008); [prism([(y0_, -za + .165), (y1_, -za + .165), (y0_ * .6, -.07)], x - .006, x + .006, f, 'x', ch=.002) for y0_, y1_ in ((.03, .11), (-.03, -.11))]; bx(x - .045, x + .045, -.13, .13, -za + .15, -za + .168, f, .003); [bolt((x, y_, -za + .168), 'z', .011) for y_ in (-.11, .11)]; thermometer((x, -.074, .02), '-y', .022, .05); cx(x - s * .058, x - s * .05, .05, 'rubber', ri=.031, seg=30)
        with part('Hydrant discharge valve', 'Opens the line to the fire main.', (.95, 1.2, 0), 0): valve((xc, .68, -.12), 'y', 'z', .07, f, 'red', .44)
        with part('Suction elbow', 'From the sea chest.', (.95, -1.2, 0), 0):
            pipe_run([(xc, -.47, -.12), (xc, -.62, -.12), (xc, -.62, .2)], .075, 'castdgreen', .13)
            nameplate((xc, -.697, .0), '-y', .1, .05); plug((xc, -.62, -.197), '-z', .014); gasket((xc, -.455, -.12), 'y', .14, .07, .003)
        gauges([(xc + .16, -.3, -.1, .42), (xc - .12, .3, -.1, .46)], (.95, -.9, 1.1))

@model('ballast_pump', 'Ballast pump', G1)
def ballast_pump():
    f = 'castblue'; zp = .55
    with part('Base plate', 'Bolted to the tank top.', (0, 0, -.4), 8): prism(rrect(1.1, .95, .06), 0, .035, 'dark', 'z'); [bolt((x, y, .035), 'z', .024) for x in (-.47, .47) for y in (-.4, 0, .4)]
    with part('Volute casing', 'Suction and discharge are in one line, so the pump fits straight into the ballast pipe.', (0, 0, 0), 6):
        with at(z=zp):
            with at(ry=-90): lathe([(-.16, .13), (-.16, .16), (-.1, .24), (-.03, .36), (.09, .38), (.09, .42), (.12, .42), (.12, .3), (.06, .3), (.0, .3), (-.09, .19), (-.13, .13)], f, d='x', seg=56)
            n = 40; vs = []; fs = []; sg = 20
            for i in range(n + 1):
                t = 2 * PI * i / n; r = .05 + .075 * i / n; q = .32 + r * .85
                for j in range(sg): a = 2 * PI * j / sg; k = q + r * math.cos(a); vs.append((k * math.sin(t), -k * math.cos(t), -.02 + r * math.sin(a)))
            for i in range(n):
                for j in range(sg): fs.append([i * sg + j, i * sg + (j + 1) % sg, (i + 1) * sg + (j + 1) % sg, (i + 1) * sg + j])
            add(vs, fs + [list(range(sg)), [n * sg + j for j in range(sg)]], f)
            pipe([(-.02, -.43, -.02), (.25, -.42, -.02), (.42, -.25, -.02), (.52, 0, -.02), (.7, 0, -.02)], .125, f, .12, 24); flange((.72, 0, -.02), '-x', .22, f, .03, 8); pipe([(-.7, 0, -.02), (-.5, 0, -.1), (-.3, 0, -.22), (0, 0, -.2)], .13, f, .16, 24); flange((-.72, 0, -.02), 'x', .22, f, .03, 8); cz(-.3, -.12, .15, f, seg=32)
            for a in (40, 140, 220, 320): a = math.radians(a); bx(.3 * math.cos(a) - .04, .3 * math.cos(a) + .04, .3 * math.sin(a) - .04, .3 * math.sin(a) + .04, -zp + .035, -.05, f, .008)
        plug((.0, .12, zp - .33), '-z', .018); nameplate((0, -.505, zp - .02), '-y', .14, .08); [gasket((s * .738, 0, zp - .02), 'x', .2, .12, .004) for s in (-1, 1)]; [bolt((.3 * math.cos(math.radians(a)) + dx, .3 * math.sin(math.radians(a)) + dy, .035), 'z', .016) for a in (40, 140, 220, 320) for dx, dy in ((.055 if math.cos(math.radians(a)) > 0 else -.055, 0),)]; [bx(.3 * math.cos(math.radians(a)) - .075, .3 * math.cos(math.radians(a)) + .075, .3 * math.sin(math.radians(a)) - .055, .3 * math.sin(math.radians(a)) + .055, .035, .055, f, .004) for a in (40, 140, 220, 320)]
    with at(z=zp + .08, ry=90): impeller(.0, .15, .27, .13, .034, 'bronze', 4, (-.62, 0, 0))
    with part('Pump shaft', 'Hangs from the motor side and carries the impeller at its lower end.', (0, 0, 1.45), 4): cz(zp - .06, zp + .62, .033, 'stainless'); cz(zp + .62, zp + .78, .03, 'machined'); cz(zp - .1, zp - .06, .03, 'stainless')
    with part('Impeller nut', 'Holds the impeller on the shaft.', (0, 0, .34), 5): cz(zp - .1, zp - .06, .045, 'bronze', seg=6, ri=.031)
    with part('Casing cover', 'Closes the casing from above and holds the seal.', (0, 0, .95), 4):
        with at(z=zp, ry=-90): lathe([(.12, .036), (.12, .42), (.15, .42), (.15, .2), (.24, .15), (.24, .036)], f, d='x', seg=56); bolts((.15, 0, 0), 'x', .395, 16, .014)
        torus((0, 0, zp + .121), 'z', .3, .005, 'rubber', 56, 8)
        for a in range(8):
            with at(z=zp, rz=45 * a): prism([(.05, .15), (.19, .15), (.145, .23), (.05, .235)], -.007, .007, f, 'y', ch=.002)
        cz(zp + .15, zp + .2, .01, 'brass', .33, 0, seg=12); bx(.325, .37, -.006, .006, zp + .2, zp + .205, 'red', .001)
    with at(z=zp + .36, ry=90): seal(0, .033, 4, (-2.0, 0, 0))
    with part('Motor stool', 'Carries the motor above the pump. The openings give access to the coupling and seal.', (0, 1.15, .4), 3):
        with at(z=zp, ry=-90):
            lathe([(.15, .27), (.15, .33), (.18, .33), (.18, .27)], f, d='x', seg=48); lathe([(.92, .22), (.92, .36), (.95, .36), (.95, .22)], f, d='x', seg=48)
            for a in range(4): lathe([(.17, .28), (.17, .305), (.93, .305), (.93, .28)], f, d='x', seg=48, a0=34 + 90 * a, a1=56 + 90 * a, ch=0)
        with at(z=zp, ry=-90): bolts((.92, 0, 0), '-x', .335, 8, .014); bolts((.18, 0, 0), 'x', .315, 8, .011)
        nameplate((0, -.3055, zp + .55), '-y', .12, .07)
    with at(z=zp + .02, ry=-90): coupling(.68, .88, .1, .03, 3, (1.75, -.9, 0), guard=False)
    with moved(0, 0, 2.7), at(z=zp + .96, ry=90): tefc(1.12, .34, 'blue', 'Motor', .7, feet=False, box_side='front', flange_mount=True, order=0)
    with part('Suction valve', 'Remote-controlled butterfly valve. Its actuator is driven from the ballast control panel.', (-1.2, 0, 0), 1):
        with at(x=-.78, z=zp - .02): cx(-.04, .04, .21, 'castseagreen', ri=.125, seg=40); cx(-.008, .008, .125, 'bronze', seg=40); cz(.2, .42, .03, 'castseagreen'); cy(-.16, .16, .065, 'blue', 0, .47); [bolts((0, s * .16, .47), 'y' if s > 0 else '-y', .05, 4, .007) for s in (-1, 1)]; bx(-.05, .05, -.07, .07, .4, .54, 'blue', .008); cz(.54, .58, .035, 'yellow', seg=20)
        with at(x=-.78, z=zp - .02): [cx(-.04, .04, .024, 'castseagreen', y=.24 * math.cos(q), z=.24 * math.sin(q), ri=.013, seg=18) for q in (PI / 4, 3 * PI / 4, 5 * PI / 4, 7 * PI / 4)]; cx(-.042, .042, .128, 'rubber', ri=.1245, seg=48); [gland((s * .03, -.07, .43), '-y', .009, 'brass', 'cblack', .1) for s in (-1, 1)]; nameplate((0, -.0705, .5), '-y', .07, .035); [cz(.4, .412, .009, 'steel', a, b, seg=6) for a in (-.035, .035) for b in (-.05, .05)]; bx(-.004, .004, -.03, .03, .58, .584, 'black', 0)
    with part('Discharge non-return valve', 'Stops the ballast water from running back when the pump stops.', (1.2, 0, 0), 1):
        with at(x=.88, z=zp - .02): cx(-.12, .12, .16, f, seg=36); [flange((s * .14, 0, 0), '-x' if s > 0 else 'x', .22, f, .028, 8) for s in (-1, 1)]; cz(.12, .24, .1, f); cz(.24, .27, .14, f); bolts((0, 0, .27), 'z', .115, 8, .011)
        with at(x=.88, z=zp - .02): eyebolt((0, 0, .27), .022); plug((0, 0, -.16), '-z', .014); nameplate((0, -.1605, .0), '-y', .1, .05); [cy(*sorted((s * .1, s * .14)), .022, 'steel', 0, .19, seg=6) for s in (-1, 1)]; decal((0, -.161, .07), '-y', .1, .03, 'text:FLOW'); [bead([(s * .118, .161 * math.cos(q), .161 * math.sin(q)) for q in [2 * PI * k / 30 for k in range(31)]], .004, f) for s in (-1, 1)]
    with part('Pressure gauges', 'Show the suction and discharge pressure.', (0, -1.0, .5), 0): [pipe([(x, 0, zp + .02), (x, -.3, zp + .22), (x, -.42, zp + .42)], .006, 'copper', .05, 10) or gauge((x, -.43, zp + .48), '-y', .06) or cz(zp + .3, zp + .33, .014, 'brass', x, -.36, seg=6) or bx(x - .03, x + .03, -.4, -.37, zp + .31, zp + .322, 'red', .001) for x in (-.55, .55)]

@model('bilge_pump', 'Bilge pump', G1)
def bilge_pump():
    za = .34; skid(-.8, .82, .24, .1, 'grey', 4, ex=-.5, holes=.014)
    with at(z=za):
        with moved(-1.1, 0, .12), at(x=-.24): tefc(.54, .2, 'blue', 'Motor', .85, order=1)
        with part('Reduction gearbox', 'Slows the motor down. This pump turns slowly, so oil and water are not mixed.', (0, 0, 0), 5): cx(-.23, -.2, .175, 'castblue', ri=.151); lathe([(0, .151), (0, .165), (.02, .168), (.1, .16), (.14, .14), (.17, .09), (.2, .07), (.2, .05), (.165, .05), (.14, .12), (.09, .148)], 'castblue', (-.2, 0, 0), 'x', 40); bolts((-.2, 0, 0), 'x', .155, 8, .009); prism([(-.14, -za + .11), (.14, -za + .11), (.1, -.1), (-.1, -.1)], -.15, -.08, 'castblue', 'x', ch=.005); bx(-.18, -.05, -.15, .15, -za + .11, -za + .125, 'castblue', .003); [bolt((x, y, -za + .125), 'z', .009) for x in (-.16, -.07) for y in (-.125, .125)]; plug((-.12, 0, .148), 'z', .012); plug((-.1, -.02, -.146), '-z', .01); lathe([(0, 0), (0, .02), (.006, .02), (.008, .015), (.008, 0)], 'brass', (-.13, -.146, 0), '-y', 20, ch=.0006); cy(-.1555, -.154, .014, 'lens_a', -.13, 0, seg=20, ch=0); nameplate((-.12, -.13, .068), (0, -.89, .45), .07, .04); [bolt((-.23, .16 * math.cos(q), .16 * math.sin(q)), '-x', .008) for q in [PI / 4 + PI / 2 * k for k in range(4)]]
        with part('Gears', 'Helical gears that cut the speed to a few hundred turns per minute.', (-.32, 0, 0), 4): [twist([(r * (1 + (.06 if k % 2 else -.03)) * math.cos(2 * PI * k / (2 * n)), r * (1 + (.06 if k % 2 else -.03)) * math.sin(2 * PI * k / (2 * n))) for k in range(2 * n)], x, x + .04, 12 * s, 'machined', 6, 0, 0, z) for r, n, x, z, s in ((.026, 14, -.17, 0, 1), (.057, 32, -.17, .085, -1), (.03, 16, -.11, .085, 1), (.053, 30, -.11, .0, -1))]; cx(-.19, -.04, .014, 'steel', z=.085)
        with part('Drive shaft and joint', 'A universal joint lets the rotor swing off-centre as it turns.', (.45, 0, .55), 4): cx(-.06, .07, .026, 'machined'); cx(.07, .12, .038, 'dsteel'); cy(-.045, .045, .01, 'steel', .095, 0); cx(.12, .27, .016, 'stainless'); cx(.27, .32, .034, 'dsteel'); cy(-.04, .04, .009, 'steel', .295, 0)
        with part('Suction casing', 'Bilge water enters here through the large flange.', (.5, 0, 0), 4): lathe([(0, .045), (0, .09), (.02, .09), (.02, .08), (.05, .095), (.26, .095), (.26, .11), (.28, .11), (.28, .08), (.06, .08), (.04, .045)], 'castgrey', (.03, 0, 0), 'x', 40); cz(.07, .19, .06, 'castgrey', .16, 0, ri=.048); flange((.16, 0, .2), '-z', .1, 'castgrey', .018, 6, .048); prism([(-.11, -za + .11), (.11, -za + .11), (.07, -.085), (-.07, -.085)], .12, .2, 'castgrey', 'x', ch=.005); bx(.09, .23, -.12, .12, -za + .11, -za + .122, 'castgrey', .003); [bolt((x, y, -za + .122), 'z', .009) for x in (.11, .21) for y in (-.1, .1)]; plug((.24, 0, -.095), '-z', .012); [bolts((.03, 0, 0), '-x', .078, 6, .006)]; gasket((.16, 0, .211), 'z', .09, .048, .003); prism(rrect(.09, .06, .008, .2, .01, 3), -.108, -.09, 'castgrey', 'y', ch=.002); [bolt((x, -.108, z), '-y', .006) for x in (.168, .232) for z in (-.012, .032)]
        with part('Shaft seal', 'Keeps bilge water away from the gearbox.', (.5, 0, -.45), 4): cx(.0, .03, .044, 'bronze', ri=.027); [torus((.008 + .01 * k, 0, 0), 'x', .034, .005, 'gasket', 28, 6) for k in range(4)]
        with part('Rotor', 'Polished screw-shaped steel rotor. Closed pockets move along it and carry the water with no valves.', (1.35, 0, .55), 3): twist(circ(.03, 28), .32, .78, 900, 'machined', 150, .012)
        with part('Stator', 'Rubber-lined tube. It can handle dirt and small solids.', (1.35, 0, 0), 3):
            cx(.31, .77, .078, 'grey', ri=.07, seg=40); cx(.312, .768, .07, 'rubber', ri=.044, seg=40)
            for x in (.312, .755): cx(x, x + .014, .084, 'grey', ri=.0775, seg=44)
            nameplate((.54, -.0785, .01), '-y', .1, .036); decal((.54, -.0725, .042), (0, -.88, .48), .12, .022, 'text:FLOW')
        with part('Tie rods', 'Clamp the stator between the casings.', order=2, inst=[(0, .085 * math.cos(a), .085 * math.sin(a)) for a in (PI / 4, 3 * PI / 4, 5 * PI / 4, 7 * PI / 4)], exi=lambda i: (1.35, .3 * math.cos(PI / 4 + i * PI / 2), .3 * math.sin(PI / 4 + i * PI / 2))): cx(.27, .82, .006, 'steel', seg=12); [cx(x, x + .012, .012, 'steel', seg=6) for x in (.265, .81)]
        with part('Discharge casing', 'Leads to the oily water separator, never straight overboard.', (2.2, 0, 0), 2):
            lathe([(0, .06), (0, .11), (.02, .11), (.02, .085), (.06, .07), (.12, .06), (.12, .045), (.05, .055)], 'castgrey', (.77, 0, 0), 'x', 40); flange((.9, 0, 0), '-x', .1, 'castgrey', .018, 6, .045); bx(.79, .83, -.08, .08, -za + .11, -.07, 'castgrey', .008)
            [bolts((.79, 0, 0), 'x', .098, 6, .006)]; [bolt((.81, y, -za + .122), 'z', .009) for y in (-.095, .095)]; bx(.78, .84, -.11, .11, -za + .11, -za + .122, 'castgrey', .003); gasket((.912, 0, 0), 'x', .09, .045, .003)
        gauges([(.84, 0, .06, .3)], (2.2, -.3, .4))
        with part('Dry-run sensor', 'Stops the pump if no water arrives, because the rubber would burn.', (.5, -.55, .1), 1):
            cy(-.17, -.09, .016, 'stainless', .16, 0); cy(-.23, -.17, .024, 'plastic', .16, 0); pipe([(.16, -.23, 0), (.16, -.27, 0), (.16, -.27, -.12)], .005, 'cblack', .02, 8)
            [cy(-.23 + .01 * k, -.226 + .01 * k, .0248, 'gplastic', .16, 0, seg=24, ch=.0006) for k in range(5)]; cy(-.175, -.165, .02, 'brass', .16, 0, seg=6)

@model('lube_oil_pump', 'Lubricating oil screw pump', G1)
def lube_oil_pump():
    za = .5; f = 'castdgreen'; skid(-1.32, 1.15, .38, .14, 'dgreen', 5)
    with at(z=za):
        with moved(-1.1, 0, 0), at(x=-.1): tefc(1.1, .31, 'green', 'Motor', .85, order=1)
        coupling(-.06, .16, .115, .03, 2, (0, -1.0, 0), gex=(0, -1.0, .1), glift=.35); m = 0
        def body(a0, a1): lathe([(0, .16), (0, .24), (.03, .24), (.03, .2), (.7, .2), (.7, .24), (.73, .24), (.73, .16)], f, (.28, 0, 0), 'x', 56, a0, a1)
        with part('Pump casing', 'Holds the screw liner. The oil flows along the screws from both ends to the middle.', (.5, 0, 0), 6):
            body(0, 360); cz(.15, .36, .095, f, .64, 0, ri=.075); flange((.64, 0, .38), '-z', .16, f, .024, 8, .075); cy(-.36, -.15, .095, f, .44, 0, ri=.075); flange((.44, -.38, 0), 'y', .16, f, .024, 8, .075); [prism([(-.2, -za + .16), (.2, -za + .16), (.15, -.13), (-.15, -.13)], x - .012, x + .012, f, 'x', ch=.004) or bx(x - .05, x + .05, -.24, .24, -za + .15, -za + .17, f, .004) or [bolt((x, y, -za + .17), 'z', .013) for y in (-.2, .2)] for x in (.38, .92)]; nameplate((.76, -.2005, .02), '-y', .13, .08); [bead([(.31, .2 * math.sin(math.radians(q)), .2 * math.cos(math.radians(q))), (.98, .2 * math.sin(math.radians(q)), .2 * math.cos(math.radians(q)))], .006, f) for q in (60, 120, 240, 300)]; plug((.64, 0, -.2), '-z', .016); [bolts((x, 0, 0), d, .222, 12, .011) for x, d in ((.31, 'x'), (.98, '-x'))]; gasket((.64, 0, .394), 'z', .145, .075, .003); gasket((.44, -.394, 0), 'y', .145, .075, .003); eyebolt((.95, 0, .24), .018)
        with part('Drive-end cover', 'Carries the shaft seal and bearing.', (.25, 0, .0), 4):
            lathe([(0, .032), (0, .08), (.07, .09), (.09, .24), (.115, .24), (.115, .032)], f, (.165, 0, 0), 'x', 48); bolts((.255, 0, 0), '-x', .22, 10, .012)
            for a in range(6):
                with at(rx=60 * a + 30): prism([(.17, .075), (.235, .085), (.258, .2), (.25, .2), (.17, .1)], -.006, .006, f, 'y', ch=.002)
            nipple((.2, 0, .083), 'z', .007)
        L0, L1 = .33, .96
        with part('Screw liner', 'Precisely bored block of white metal and cast iron around the three screws.', (1.75, 0, 0), 4): prism(circ(.155, 56), L0 + .06, L1 - .02, 'castgrey', 'x', [circ(.068, 40), circ(.042, 28, .098, 0), circ(.042, 28, -.098, 0)], ch=.003); lathe([(0, .15), (0, .16), (.03, .16), (.03, .15)], 'babbitt', (L1 - .05, 0, 0), 'x', 56)
        with part('Driving screw', 'Turned by the motor. It moves the oil without pulses, which is what bearings need.', (2.75, 0, .0), 3): twist(lobes(.066, .038, 2), L0 + .06, L1 - .02, 900, 'machined', 140); cx(.1, L0 + .06, .029, 'machined'); cx(L1 - .02, 1.02, .026, 'machined'); bx(.02 + .1, .16, -.005, .005, .026, .036, 'steel', .001)
        with part('Driven screws', 'Turned by the oil itself. They seal the pockets of the driving screw.', order=3, inst=[(0, -.098, 0), (0, .098, 0)], exi=lambda i: (2.75, (-.35, .35)[i], 0)): twist(lobes(.04, .022, 2), L0 + .06, L1 - .02, -900, 'steel', 140); cx(L1 - .02, 1.0, .018, 'machined')
        seal(.2, .029, 3, (.25, 0, .6))
        with part('Bearing', 'Outside the oil flow, greased for life.', (.25, 0, .32), 3): ring_bearing(.17, .029, .06, .03)
        with part('End cover', 'Closes the far end and supports the screws.', (3.6, 0, 0), 2):
            lathe([(0, 0), (0, .24), (.03, .24), (.03, .15), (.08, .13), (.1, .06), (.1, 0)], f, (1.01, 0, 0), 'x', 48); bolts((1.04, 0, 0), 'x', .22, 10, .012)
            [plug((1.09, .0, z), 'x', .014) for z in (.09,)]; [prism([(1.035, .145), (1.085, .125), (1.04, .205)], -.006, .006, f, 'y', ch=.002)]; thermometer((1.1, 0, 0), 'x', .035, .05)
        with part('Relief valve', 'Sends oil back to the inlet if the pressure gets too high.', (.5, 0, 1.0), 1):
            with at(x=.86, z=.18): cz(0, .1, .06, f); cz(.1, .13, .075, f); cz(.13, .27, .045, f); cz(.27, .31, .03, 'steel', seg=6)
            with at(x=.86, z=.18): bolts((0, 0, .13), 'z', .062, 6, .007); cz(.27, .276, .048, f, seg=32); cz(.31, .33, .012, 'brass', seg=12); nameplate((0, -.0455, .2), '-y', .045, .03); torus((0, 0, .1), 'z', .066, .003, 'rubber', 32, 6)
        with part('Relief valve spring and cone', 'The spring force sets the opening pressure.', (.5, 0, 1.55), 2):
            with at(x=.86, z=.18): lathe([(.04, 0), (.06, .034), (.09, .034), (.09, 0)], 'bronze', d='z', seg=24); pipe(helix((0, 0, .1), 'z', .022, .02, 7, 16), .0035, 'steel', 0, 8)
        with part('Oil filter', 'Duplex filter: one side works while the other is cleaned.', (.5, 1.3, 0), 1):
            [lathe([(-.2, 0), (-.19, .07), (-.16, .085), (.16, .085), (.16, .1), (.19, .1), (.19, .05), (.21, .04), (.21, 0)], 'castgrey', (x, .3, 0), 'z', 32) or bolts((x, .3, .19), 'z', .088, 6, .008) or handwheel((x, .3, .25), 'z', .045, 'black', 3) for x in (.5, .74)]; bx(.42, .82, .24, .36, -.06, .06, 'castgrey', .015); bx(.6, .64, .26, .34, .05, .13, 'castgrey', .005); cyl((.62, .3, .13), (.62, .2, .22), .01, 'red', seg=10); bx(.45, .8, .24, .36, -za + .15, -.19, 'dgreen', .006)
            [plug((x, .3, -.2), '-z', .012) or cz(.205, .24, .008, 'brass', x + .05, .3, seg=10) or thermometer((x, .215, .02), '-y', .026, .05) for x in (.5, .74)]; [flange((x, .3, 0), d, .075, 'castgrey', .014, 6) for x, d in ((.42, 'x'), (.82, '-x'))]; cz(.13, .17, .02, 'steel', .62, .3, seg=16)
        gauges([(.64, -.1, .28, .56), (.44, -.3, .06, .4)], (.5, -.8, .5))

@model('fuel_pump', 'Fuel oil supply pump unit', G1)
def fuel_pump():
    z = .3; skid(-.92, .92, .32, .08, 'grey', 5, ex=-.5, holes=.012)
    with at(y=.05, z=z):
        with moved(-0.65, 0, 0), at(x=-.12): tefc(.62, .17, 'lblue', 'Motor', .85, order=1)
        coupling(-.09, .05, .065, .018, 2, (0, -.55, 0), gex=(0, -.55, .05), glift=.2)
        with part('Gear pump casing', 'Heavy casing with an oval bore for the two gears.', (.55, 0, 0), 5):
            prism(rrect(.2, .3, .095, 0, -.045), .12, .24, 'castdgreen', 'x', [[p for p in circ(.0585, 24, 0, 0, 0, 180)] + [p for p in circ(.0585, 24, 0, -.1, 180, 360)]]); [cy(s * .1, s * .15, .042, 'castdgreen', .18, -.045) or flange((.18, s * .16, -.045), '-y' if s > 0 else 'y', .07, 'castdgreen', .015, 4) for s in (-1, 1)]; bx(.12, .24, -.09, .09, -z + .09, -.18, 'castdgreen', .006)
            nameplate((.18, 0, .1055), 'z', .07, .04); [gasket((.18, s * .1675, -.045), 'y', .062, .03, .003) for s in (-1, 1)]; bx(.11, .25, -.12, .12, -z + .09, -z + .102, 'castdgreen', .003); [bolt((x, y, -z + .102), 'z', .008) for x in (.13, .23) for y in (-.105, .105)]; plug((.18, .06, -.193), '-z', .008); [cx(*q, .006, 'steel', y=a, z=b, seg=12) for a, b in ((-.088, -.0), (.088, -.09)) for q in ((.112, .12), (.24, .248))]
        g = lambda n, r: [(r * (1.14 if k % 4 in (1, 2) else .84) * math.cos(2 * PI * (k + .5 * (k % 2)) / (4 * n)), r * (1.14 if k % 4 in (1, 2) else .84) * math.sin(2 * PI * (k + .5 * (k % 2)) / (4 * n))) for k in range(4 * n)]
        with part('Driving gear', 'Turned by the motor.', (1.15, 0, .16), 4): twist(g(12, .05), .123, .237, 15, 'machined', 10); cx(.0, .3, .017, 'machined')
        with part('Driven gear', 'The two gears carry fuel around the outside, from the inlet to the outlet.', (1.15, 0, -.16), 4): twist([(x * math.cos(.13) - y * math.sin(.13), x * math.sin(.13) + y * math.cos(.13)) for x, y in g(12, .05)], .123, .237, -15, 'machined', 10, z=-.1); cx(.08, .3, .017, 'machined', z=-.1)
        with part('Front cover', 'Holds bushes and the shaft seal.', (.28, 0, 0), 3): prism(rrect(.2, .3, .095, 0, -.045), .085, .118, 'castdgreen', 'x', [circ(.02, 20), circ(.02, 20, 0, -.1)]); [bolt((.085, a, b), '-x', .008) for a, b in ((-.075, .05), (.075, .05), (-.08, -.05), (.08, -.05), (-.06, -.16), (.06, -.16))]; cx(.06, .085, .034, 'bronze', ri=.02)
        with part('Rear cover with relief valve', 'Bypasses fuel if the outlet is blocked.', (1.75, 0, 0), 3):
            prism(rrect(.2, .3, .095, 0, -.045), .242, .275, 'castdgreen', 'x'); [bolt((.275, a, b), 'x', .008) for a, b in ((-.075, .05), (.075, .05), (-.08, -.05), (.08, -.05), (-.06, -.16), (.06, -.16))]; cx(.275, .36, .034, 'castdgreen', z=-.03); cx(.36, .385, .02, 'steel', z=-.03, seg=6)
            cx(.302, .308, .038, 'castdgreen', z=-.03, seg=36); cx(.352, .36, .038, 'castdgreen', z=-.03, seg=36); cx(.385, .4, .008, 'steel', z=-.03, seg=12); nameplate((.2755, 0, -.13), 'x', .06, .03)
        with part('Bearing bushes', 'Lubricated by the fuel itself.', order=4, inst=[(x, 0, b) for x in (.095, .248) for b in (0, -.1)], exi=lambda i: ((.8, 1.45)[i // 2], 0, (.16, -.16)[i % 2])): cx(0, .022, .026, 'bronze', ri=.0175, seg=24)
    with part('Fuel filters', 'Fine mesh filters. One is in use and one is spare.', order=1, inst=[(.52, -.08, 0), (.76, -.08, 0)], ex=(1.35, -.7, .15)):
        lathe([(.12, 0), (.13, .06), (.16, .075), (.42, .075), (.42, .09), (.45, .09), (.45, .06), (.48, .05), (.49, 0)], 'castgrey', d='z', seg=32); bolts((0, 0, .45), 'z', .08, 6, .007); cz(.49, .52, .012, 'brass', seg=6); cz(.09, .12, .01, 'brass', seg=6)
        plug((0, 0, .09), '-z', .012); decal((0, -.0755, .3), '-y', .05, .05, 'plate'); bx(-.05, .05, -.004, .004, .52, .53, 'brass', .002); [cx(*sorted((s * .07, s * .095)), .018, 'castgrey', z=.36, seg=24) for s in (-1, 1)]; torus((0, 0, .42), 'z', .076, .003, 'rubber', 36, 6)
    with part('Filter elements', 'Stainless mesh. They are taken out and washed.', order=2, inst=[(.52, -.08, 0), (.76, -.08, 0)], ex=(1.35, -.7, .85)):
        cz(.18, .4, .055, 'insul', ri=.03, seg=32); [cz(a, a + .012, .058, 'stainless', ri=.028, seg=32) for a in (.17, .4)]
        [cz(a, a + .002, .0556, 'stainless', ri=.054, seg=36, ch=0) for a in [.195 + .012 * k for k in range(17)]]
    with part('Changeover valve', 'Switches the flow between the filters without stopping the pump.', (1.35, -1.0, 0), 1):
        bx(.44, .84, -.23, -.17, .3, .37, 'castgrey', .01); bx(.61, .67, -.26, -.17, .28, .39, 'castgrey', .006); cy(-.3, -.26, .014, 'steel', .64, .335, seg=12); bx(.625, .655, -.31, -.295, .33, .46, 'red', .006)
        [bolt((x, -.231, z), '-y', .007) for x in (.46, .82) for z in (.315, .355)]; decal((.54, -.2305, .335), '-y', .06, .03, 'text:FILTER 1'); decal((.74, -.2305, .335), '-y', .06, .03, 'text:FILTER 2'); ball((.64, -.303, .465), .016, 'red', 20)
    with part('Fuel pipes', 'Double-walled where they are under pressure, so a leak cannot spray onto hot surfaces.', (.1, 0, .95), 1):
        pipe([(.18 + .0, .22, .255), (.18, .27, .255), (.64, .27, .255), (.64, .05, .34)], .024, 'steel', .06, 14); pipe([(-.85, -.28, .16), (-.2, -.28, .16), (.18, -.28, .2), (.18, -.12, .255)], .024, 'steel', .07, 14); flange((-.86, -.28, .16), 'x', .055, 'steel', .014, 4)
        gasket((-.867, -.28, .16), 'x', .05, .024, .003); [clip(p, ax, .024, .05) for p, ax in (((-.5, -.28, .16), 'x'),)]; [cy(y - .012, y + .012, .034, 'brass', .18, .255, seg=6) for y in (.235, -.16)]; valve((-.62, -.28, .16), 'x', 'z', .024, 'castgrey', 'red')
    with part('Pressure gauges', 'The difference between both shows when a filter is dirty.', (1.35, -1.35, .35), 0): bx(.47, .81, -.262, -.255, .53, .67, 'galv', .002); [gauge((x, -.262, .6), '-y', .05) for x in (.56, .72)]; [pipe([(x, -.25, .6), (x, -.22, .55), (x, -.2, .37)], .004, 'copper', .02, 8) for x in (.56, .72)]
    with part('Control box', 'Starts the standby pump when the pressure falls.', (-.4, -1.1, .1), 0): bx(-.72, -.4, -.288, -.2, .32, .7, 'lgrey', .004); door(-.72, -.4, .32, .7, -.288); bx(-.59, -.53, -.28, -.23, .09, .32, 'grey', .003); bx(-.63, -.49, -.3, -.21, .09, .098, 'grey', .002); [bolt((x, -.255, .098), 'z', .007) for x in (-.61, -.51)]; [gland((-.66 + .04 * k, -.24, .32), '-z', .009, 'brass', 'cblack', .14) for k in range(3)]; bx(-.67, -.45, -.316, -.31, .53, .67, 'plastic', .003); decal((-.56, -.316, .6), '-y', .2, .125, 'hmi'); [decal((-.65 + .06 * k, -.3102, .482), '-y', .045, .011, 'wide:' + t) for k, t in enumerate(('START', 'STOP', 'RESET'))]; [button((-.65 + .06 * k, -.31, .46), '-y', .011, c) for k, c in enumerate(('green', 'red', 'blue'))]; estop((-.47, -.31, .4), '-y', .015)

@model('oily_water_separator', 'Oily water separator', G1)
def oily_water_separator():
    skid(-1.1, 1.1, .6, .12, 'dgreen', 5); f = 'lblue'
    for i, (x, lab, info) in enumerate(((-.6, 'First stage vessel', 'Slows the bilge water down, so most of the oil floats to the top.'), (.12, 'Second stage vessel', 'Catches the fine oil drops that are left.'))):
        with part(lab, info, (0, 0, 0), 6): lathe([(.45, .29), (.45, .3), (1.42, .3), (1.42, .37), (1.45, .37), (1.45, .29)], f, (x, .12, 0), 'z', 48); lathe([(.45, .3), (.38, .27), (.33, .18), (.32, 0), (.335, 0), (.345, .17), (.39, .26), (.45, .285)], f, (x, .12, 0), 'z', 48, ch=0); [cz(.13, .42, .035, f, x + .23 * math.cos(a), .12 + .23 * math.sin(a)) or cz(.13, .145, .07, f, x + .23 * math.cos(a), .12 + .23 * math.sin(a)) for a in (PI / 6, 5 * PI / 6, 3 * PI / 2)]; nameplate((x, -.1815, 1.15), '-y', .15, .09); [bead([(x + .3 * math.cos(q), .12 + .3 * math.sin(q), zz) for q in [2 * PI * k / 40 for k in range(41)]], .006, f) for zz in (.452, 1.418)]; bead([(x + .3 * math.sin(.5), .12 + .3 * math.cos(.5), .46), (x + .3 * math.sin(.5), .12 + .3 * math.cos(.5), 1.41)], .005, f); plug((x, .12, .32), '-z', .022); cy(-.21, -.175, .085, f, x, .82, seg=40); cutwheel((x, -.21, .82), '-y', .085, 8, f); [bolt((x + .23 * math.cos(a) + .045 * math.cos(a + 1.57 * s), .12 + .23 * math.sin(a) + .045 * math.sin(a + 1.57 * s), .145), 'z', .011) for a in (PI / 6, 5 * PI / 6, 3 * PI / 2) for s in (-1, 1)]; [cx(*sorted((x + s * .28, x + s * .34)), .02, 'stainless', y=.12, z=zz, seg=18) for s in (-1,) for zz in (.62, 1.22)]; cz(.6, 1.24, .012, 'glass', x - .335, .12, seg=18); cz(.62, .98, .008, 'lens_a', x - .335, .12, seg=12)
        with part(lab.replace('vessel', 'cover'), 'Bolted cover with an air vent. Oil collects under it.', (0, 0, 1.75), 1): lathe([(1.455, 0), (1.455, .37), (1.485, .37), (1.485, .3), (1.55, .24), (1.6, .12), (1.61, 0)], f, (x, .12, 0), 'z', 48); bolts((x, .12, 1.485), 'z', .335, 16, .012); cz(1.6, 1.68, .025, 'brass', x, .12); cz(1.56, 1.66, .02, 'brass', x + .1, .12, seg=6); [eyebolt((x + s * .22, .12, 1.52), .02) for s in (-1, 1)]; bx(x - .035, x + .035, .114, .126, 1.68, 1.688, 'red', .001); bead([(x + .3 * math.cos(q), .12 + .3 * math.sin(q), 1.487) for q in [2 * PI * k / 40 for k in range(41)]], .006, f)
        with part(lab.replace('vessel', 'cover gasket'), 'Seals the cover.', (0, 0, 1.4), 2): cz(1.451, 1.4545, .37, 'gasket', x, .12, ri=.29, seg=48)
        with part(lab.replace('vessel', 'oil sensor'), 'Feels the oil layer and opens the valve to the sludge tank.', (-.0, -.75, .3), 1): cyl((x + .12, -.13, 1.33), (x + .12, -.32, 1.33), .018, 'stainless'); cyl((x + .12, -.32, 1.33), (x + .12, -.4, 1.33), .035, 'plastic', seg=28); cyl((x + .12, -.17, 1.33), (x + .12, -.19, 1.33), .03, 'brass', seg=6); cyl((x + .12, -.4, 1.33), (x + .12, -.406, 1.33), .033, 'gplastic', seg=28); gland((x + .12, -.36, 1.297), '-z', .01, 'brass', 'cblack', .14)
    with part('Separating plates', 'Stacked cones. Small oil drops meet on them and join into larger drops that rise faster.', (0, 0, 1.2), 4): [lathe([(.55 + .055 * k, .06), (.555 + .055 * k, .06), (.505 + .055 * k + .0, .27), (.5 + .055 * k, .27)], 'stainless', (-.6, .12, 0), 'z', 40, ch=0) for k in range(14)]; cz(.48, 1.36, .035, 'stainless', -.6, .12)
    with part('Coalescer cartridges', 'Fibre filters that force the last fine drops to stick together.', (0, 0, 1.2), 4): [cz(.5, 1.3, .07, 'lagging', .12 + .14 * math.cos(a), .12 + .14 * math.sin(a), seg=28) or [cz(z, z + .02, .074, 'plastic', .12 + .14 * math.cos(a), .12 + .14 * math.sin(a), seg=28) for z in (.49, 1.29)] for a in [k * PI * 2 / 5 for k in range(5)]]
    with moved(1.0, 0, 0), at(x=.92, y=.3, z=.3, rz=90): tefc(.4, .13, 'blue', 'Pump motor', .7, order=1)
    with part('Feed pump', 'Slow screw pump that sucks the water through the unit, so the oil is not churned.', (1.0, .8, 0), 2):
        cy(.31, .55, .07, 'castblue', .92, .3); flange((.92, .31, .3), 'y', .11, 'castblue', .015, 6); cz(.36, .46, .035, 'castblue', .92, .45); flange((.92, .45, .47), '-z', .065, 'castblue', .012, 4)
        [bolts((.92, .54, .3), 'y', .055, 6, .006)]; gasket((.92, .305, .3), 'y', .1, .05, .003); plug((.92, .43, .23), '-z', .01)
    with part('Oil content meter', 'Measures the oil in the water. Above 15 parts per million the water goes back to the bilge.', (.9, -.9, .2), 1): bx(.62, .98, -.398, -.25, 1.0, 1.45, 'lgrey', .004); door(.62, .98, 1.0, 1.45, -.398); bx(.67, .93, -.426, -.42, 1.235, 1.405, 'plastic', .003); decal((.8, -.426, 1.32), '-y', .24, .15, 'hmi'); nameplate((.8, -.42, 1.1), '-y', .2, .04, 'wide:OIL CONTENT 15 PPM', 'wplastic'); [decal((.71 + .09 * k, -.4202, 1.18), '-y', .06, .013, 'wide:' + t) for k, t in enumerate(('OK', 'WARN', 'ALARM'))]; [gland((.66 + .05 * k, -.32, 1.0), '-z', .01, 'brass', 'cblack', .16) for k in range(2)]; bx(.73, .87, -.39, -.27, .13, .14, 'dgreen', .002); [bolt((q, -.33, .14), 'z', .009) for q in (.75, .85)]; [lamp((.71 + .09 * k, -.42, 1.205), '-y', .01, c) for k, c in enumerate(('lens_g', 'lens_a', 'lens_r'))]; bx(.77, .83, -.36, -.3, .13, 1.0, 'dgreen', .004)
    with part('Overboard and recirculation valve', 'Three-way valve worked by air. It closes the way overboard at once if the oil content is too high.', (1.3, -.3, .4), 1): cx(.62, .92, .035, 'bronze', y=.12, z=1.12); cx(.72, .82, .055, 'bronze', y=.12, z=1.12); [flange((x, .12, 1.12), d, .065, 'bronze', .012, 4) for x, d in ((.62, 'x'), (.92, '-x'))]; cz(1.12, 1.24, .02, 'steel', .77, .12); lathe([(1.24, 0), (1.24, .05), (1.27, .09), (1.31, .09), (1.34, .05), (1.35, 0)], 'blue', (.77, .12, 0), 'z', 32)
    with part('Pipes', 'Link both stages, the pump and the valves.', (0, 1.1, 0), 1):
        pipe([(-.6, .42, 1.1), (-.6, .54, 1.1), (-.24, .54, 1.1), (-.24, .54, .5), (.12, .54, .5), (.12, .42, .5)], .03, 'galv', .07, 14); pipe([(.42, .12, 1.12), (.62, .12, 1.12)], .03, 'galv'); pipe([(-1.05, .3, .5), (-1.0, .2, .5), (-.88, .12, .5)], .03, 'galv', .05, 14); flange((-1.06, .31, .5), (1, -1, 0), .065, 'galv', .012, 4); pipe([(.92, .45, .48), (.92, .45, .8), (.92, .12, .9), (.92, .12, 1.08)], .03, 'galv', .08, 14)
        [clip(p, ax, .03, .06, dn) for p, ax, dn in (((-.42, .54, 1.1), 'x', (0, -1, 0)), ((-.24, .54, .8), 'z', (0, -1, 0)), ((-.06, .54, .5), 'x', (0, -1, 0)))]; flange((-.6, .45, 1.1), '-y', .062, 'galv', .012, 4); flange((.12, .45, .5), '-y', .062, 'galv', .012, 4); [flange((.92, .45, .62), d, .06, 'galv', .01, 4) for d in ('z',)]
    with part('Sampling cocks', 'Used by the crew and by port inspectors.', (0, -.6, 0), 0): [cy(-.24, -.17, .01, 'brass', x, z, seg=10) or cz(z - .05, z, .008, 'brass', x, -.235, seg=10) or bx(x - .006, x + .03, -.232, -.225, z + .01, z + .018, 'red', .001) for x in (-.6, .12) for z in (.6, .85)]; gauge((-.42, -.13, 1.33), (-.0, -1, 0), .05) 

# ---------- engine room
@model('purifier', 'Fuel oil purifier', G2)
def purifier():
    skid(-1.6, 1.6, .95, .16, 'grey', 6, ex=-.7); f = 'castseagreen'; X = -.45
    with at(x=X, z=.17):
        with part('Frame, lower', 'Heavy cast frame on rubber feet. It holds the drive and the oil bath.', (0, 0, 0), 8):
            lathe([(.12, .25), (.12, .4), (.18, .42), (.55, .4), (.62, .5), (.66, .5), (.66, .36), (.55, .34), (.2, .34), (.16, .25)], f, d='z', seg=56); [bx(.38 * math.cos(a) - .08, .38 * math.cos(a) + .08, .38 * math.sin(a) - .08, .38 * math.sin(a) + .08, .06, .2, f, .015) or anti_vib((.38 * math.cos(a), .38 * math.sin(a), 0), .05, .06) for a in (PI / 4, 3 * PI / 4, 5 * PI / 4, 7 * PI / 4)]; bx(.3, .62, -.2, .2, .14, .5, f, .02); cy(-.43, -.38, .05, 'brass', 0, .3); cy(-.435, -.43, .038, 'lens_a', 0, .3)
            bolts((0, 0, .66), 'z', .48, 12, .013); plug((0, -.4, .2), '-y', .022); plug((-.2, -.36, .46), (-.4, -.9, 0), .018); nameplate((.0, -.402, .42), '-y', .16, .09)
            for k in range(8):
                if k in (0, 6): continue
                with at(rz=45 * k): prism([(.4, .2), (.44, .2), (.49, .6), (.4, .56)], -.01, .01, f, 'y', ch=.003)
            [bolt((x, y, .5), 'z', .011) for x in (.36, .56) for y in (-.16, .16)]; bx(.31, .61, -.19, .19, .5, .512, f, .003)
        with part('Belt drive', 'The flat belt makes the bowl turn at about 9,000 turns per minute.', (0, -1.6, -.0), 6):
            cz(.24, .34, .07, 'machined'); cz(.23, .35, .2, 'dsteel', .75, 0, ri=.03, seg=48); [cz(.24, .34, .2, 'dsteel', .75, 0, ri=.17, seg=48)]; sweep([(.07 * math.cos(a), .07 * math.sin(a), .29) for a in [PI / 2 + .17 + k * (PI - .34) / 10 for k in range(11)]] + [(.75 + .202 * math.cos(a), .202 * math.sin(a), .29) for a in [-PI / 2 - .17 + k * (PI + .34) / 16 for k in range(17)]], [(-.045, -.003), (.045, -.003), (.045, .003), (-.045, .003)], 'rubber', True, (0, 0, 1))
            [box((.75 + .1 * math.cos(a), .1 * math.sin(a), .29), (.14 if abs(math.cos(a)) > .7 else .03, .14 if abs(math.sin(a)) > .7 else .03, .07), 'dsteel', .004) for a in (0, PI / 2, PI, 3 * PI / 2)]; cz(.225, .355, .05, 'dsteel', .75, 0, ri=.03, seg=36)
        with part('Vertical spindle', 'Carries the bowl. Springs around its top bearing let it find its own balance.', (0, 0, .75), 6): cz(.16, .72, .032, 'machined'); lathe([(.72, 0), (.72, .032), (.84, .02), (.84, 0)], 'machined', d='z', seg=32)
        with part('Spindle bearings', 'Ball bearings, lubricated with oil mist.', order=6, inst=[(0, 0, .17), (0, 0, .56)], exi=lambda i: (0, -.9, .1 + .4 * i)):
            with at(ry=-90): ring_bearing(0, .032, .075, .035)
        with part('Bearing springs', 'Hold the top bearing softly in the middle.', order=6, inst=[(.115 * math.cos(a), .115 * math.sin(a), .577) for a in [k * PI / 3 for k in range(6)]], exi=lambda i: (.35 * math.cos(i * PI / 3), -.9 + .35 * math.sin(i * PI / 3), .7)):
            pipe(helix((0, -.02, 0), 'y', .012, .007, 6, 12), .002, 'steel', 0, 6)
        b = lambda z: z + .72
        with part('Bowl body', 'Forged stainless steel. The forces here are thousands of times the weight of the oil.', (0, 0, 1.25), 5):
            lathe([(b(0), .022), (b(0), .1), (b(.05), .27), (b(.09), .315), (b(.3), .315), (b(.3), .275), (b(.12), .275), (b(.08), .1), (b(.07), .022)], 'stainless', d='z', seg=64); [cyl((.31 * math.cos(a), .31 * math.sin(a), b(.13)), (.318 * math.cos(a), .318 * math.sin(a), b(.13)), .014, 'black', seg=12) for a in [k * PI / 6 for k in range(12)]]
            lathe([(b(.27), .3155), (b(.27), .322), (b(.285), .322), (b(.285), .3155)], 'machined', d='z', seg=72); [cz(b(.3), b(.306), .008, 'machined', .295 * math.cos(q), .295 * math.sin(q), seg=12) for q in (0, PI)]
        with part('Sliding bowl bottom', 'Drops for a tenth of a second to throw out the sludge, then water pressure closes it again.', (0, 0, 1.7), 5): lathe([(b(.09), .1), (b(.13), .27), (b(.15), .27), (b(.15), .24), (b(.115), .1)], 'machined', d='z', seg=64)
        with part('Distributor', 'Leads the dirty fuel to the bottom of the disc stack.', (0, 0, 2.1), 4): lathe([(b(.12), .09), (b(.14), .23), (b(.146), .23), (b(.17), .08), (b(.42), .065), (b(.42), .055), (b(.16), .07), (b(.12), .08)], 'stainless', d='z', seg=48, ch=0); [bx(-.003, .003, .062, .075, b(.2), b(.4), 'stainless', 0)]
        with part('Disc stack', 'About a hundred thin cones. Dirt and water only have to travel the tiny gap between two discs.', (0, 0, 2.65), 4): [lathe([(b(.165 + .0062 * k), .225), (b(.1662 + .0062 * k), .225), (b(.285 + .0062 * k), .078), (b(.2838 + .0062 * k), .078)], 'stainless' if k % 2 else 'machined', d='z', seg=48, ch=0) for k in range(24)]
        with part('Bowl hood', 'Closes the bowl from above.', (0, 0, 3.25), 3): lathe([(b(.27), .275), (b(.3), .298), (b(.325), .298), (b(.34), .27), (b(.47), .1), (b(.54), .09), (b(.54), .075), (b(.46), .082), (b(.31), .262)], 'stainless', d='z', seg=64)
        with part('Lock ring', 'Large threaded ring that holds the hood down.', (0, 0, 3.75), 3):
            lathe([(b(.3), .3), (b(.3), .335), (b(.36), .335), (b(.37), .29), (b(.345), .275), (b(.33), .3)], 'steel', d='z', seg=64); [box((.335 * math.cos(a), .335 * math.sin(a), b(.33)), (.02, .02, .03), 'dsteel', .002) for a in [k * PI / 4 for k in range(8)]]
            [cyl((.335 * math.cos(a), .335 * math.sin(a), b(.345)), (.3365 * math.cos(a), .3365 * math.sin(a), b(.345)), .007, 'black', seg=12) for a in [PI / 8 + k * PI / 4 for k in range(8)]]; decal((0, -.318, b(.361)), 'z', .05, .018, 'text:OPEN', 'y') if S.detail >= 1 else None
        with part('Paring disc', 'A pump wheel that stands still. It peels off the clean fuel and pushes it out under pressure.', (0, 0, 4.1), 3): cz(b(.49), b(.51), .068, 'bronze', ri=.02, seg=40); cz(b(.5), b(.74), .025, 'stainless', ri=.018)
        with part('Hood cover', 'Swings open for cleaning. A switch stops the machine if it is opened.', (0, 0, 4.75), 1):
            lathe([(.67, .44), (.67, .5), (.71, .5), (.71, .46), (1.0, .43), (1.2, .28), (1.27, .14), (1.36, .12), (1.36, .1), (1.26, .12), (1.19, .26), (.99, .41), (.71, .44)], f, d='z', seg=56); [cyl((.48 * math.cos(a), .48 * math.sin(a), .69), (.48 * math.cos(a), .48 * math.sin(a), .79), .012, 'steel', seg=12) or ball((.48 * math.cos(a), .48 * math.sin(a), .8), .024, 'black', 14) for a in (.6, 2.2, 4.0, 5.4)]
            bolts((0, 0, 1.36), 'z', .11, 6, .007); [bead([(.5 * math.cos(q), .5 * math.sin(q), .69) for q in [2 * PI * k / 48 for k in range(49)]], .006, f)]; [bx(-.52 - .0, -.44, s * .1 - .02, s * .1 + .02, .68, .76, f, .006) for s in (-1, 1)]; cy(-.14, .14, .014, 'steel', -.49, .735, seg=16); pipe([(.0, -.36, 1.12), (.0, -.44, 1.16), (.16, -.42, 1.16), (.16, -.325, 1.12)], .012, 'stainless', .03, 10); eyebolt((.0, .2, 1.24), .02); nameplate((-.22, -.36, 1.02), (-.42, -.72, .55), .14, .08); decal((.2, -.375, 1.0), (.4, -.75, .55), .1, .1, 'hv')
        with part('Inlet and outlet head', 'Dirty fuel goes in through the middle, clean fuel and water come out at the sides.', (0, 0, 5.3), 1): cz(1.36, 1.52, .075, f); cz(1.52, 1.55, .1, f); [cyl((0, 0, z), (.2 * math.cos(a), .2 * math.sin(a), z), .028, f) or flange((.2 * math.cos(a), .2 * math.sin(a), z), (-math.cos(a), -math.sin(a), 0), .06, f, .012, 4) for z, a in ((1.42, 0), (1.47, 2.2), (1.42, 4.2))]; cz(1.55, 1.68, .025, 'stainless'); flange((0, 0, 1.68), '-z', .055, 'stainless', .012, 4)
        with moved(1.3, 0, 1.0), at(x=.75, z=.4, ry=90): tefc(.7, .19, 'seagreen', 'Motor', .7, feet=False, box_side='front', flange_mount=True, order=1)
        with part('Motor stand', 'Carries the vertical motor above the belt drive.', (1.3, 0, -.0), 6):
            cz(.37, .4, .23, f, .75, 0, ri=.05, seg=40); [bx(.75 + sx * .16 - .02, .75 + sx * .16 + .02, sy * .16 - .02, sy * .16 + .02, 0, .37, f, .004) for sx in (-1, 1) for sy in (-1, 1)]
            bolts((.75, 0, .37), '-z', .2, 8, .01); [bx(.75 + sx * .16 - .045, .75 + sx * .16 + .045, sy * .16 - .045, sy * .16 + .045, 0, .012, f, .002) or bolt((.75 + sx * .185, sy * .185, .012), 'z', .01) for sx in (-1, 1) for sy in (-1, 1)]; [bx(.75 - .15, .75 + .15, s * .16 - .008, s * .16 + .008, .14, .2, f, .003) for s in (-1, 1)]
    with part('Fuel heater', 'Plate heat exchanger. Steam heats the fuel to about 98 °C, so it gets thin and the dirt separates more easily.', (3.0, .0, 0), 3):
        [bx(1.0 + .011 * k, 1.007 + .011 * k, .38, .7, .3, 1.1, 'stainless', .001) for k in range(26)]; [bx(x - .015, x + .015, .32, .76, .17, 1.2, 'blue', .005) for x in (.97, 1.31)]; [cx(.92, 1.38, .012, 'steel', y=y, z=z, seg=10) for y in (.35, .73) for z in (.35, .6, .85, 1.1)]; [cx(1.32, 1.42, .035, 'stainless', y=y, z=z) or flange((1.42, y, z), '-x', .065, 'stainless', .012, 4) for y in (.44, .64) for z in (.4, 1.0)]
        [bolt((x, y, z), d, .013) for x, d in ((.945, '-x'), (1.335, 'x')) for y in (.35, .73) for z in (.35, .6, .85, 1.1)]; cx(.94, 1.4, .018, 'steel', y=.54, z=1.17, seg=14); cx(.94, 1.4, .018, 'steel', y=.54, z=.22, seg=14); nameplate((.954, .54, .9), '-x', .2, .1); [thermometer((1.37, y, z + .035), 'z', .028, .07) for y, z in ((.64, 1.0), (.44, .4))]; [gasket((1.426, y, z), 'x', .06, .035, .003) for y in (.44, .64) for z in (.4, 1.0)]
    with part('Control cabinet', 'Runs the start, the sludge discharge and the alarms by itself.', (.6, -1.6, 0), 2): bx(.75, 1.45, -.85, -.5, .5, 1.7, 'lgrey', .004); [bx(x, x + .06, -.8, -.55, .17, .5, 'grey', .003) or bx(x - .02, x + .08, -.82, -.53, .17, .18, 'grey', .002) or [bolt((x + .03, y, .18), 'z', .01) for y in (-.8, -.55)] for x in (.78, 1.36)]; door(.75, 1.45, .5, 1.7, -.85, vent=(.04, .14)); fy = -.872; bx(.89, 1.31, fy - .008, fy, 1.27, 1.53, 'plastic', .004); decal((1.1, fy - .008, 1.4), '-y', .36, .225, 'hmi'); nameplate((1.1, fy, 1.6), '-y', .26, .045, 'wide:PURIFIER', 'wplastic'); [decal((.92 + .09 * k, fy - .0002, 1.21), '-y', .07, .015, 'wide:' + t) for k, t in enumerate(('START', 'STOP', 'SLUDGE', 'RESET'))]; decal((1.0, fy - .0002, .88), '-y', .1, .1, 'hv'); [gland((.86 + .08 * k, -.65, .5), '-z', .013, 'brass', 'cblack', .25) for k in range(5)]; [button((.92 + .09 * k, fy, 1.18), '-y', .014, c) for k, c in enumerate(('green', 'red', 'blue', 'lgrey'))]; estop((1.3, fy, 1.02), '-y', .024); [lamp((.92 + .09 * k, fy, 1.08), '-y', .012, c) for k, c in enumerate(('lens_g', 'lens_a', 'lens_r'))]
    with part('Feed pump', 'Gear pump that sends fuel from the settling tank to the purifier.', (-1.6, -.6, 0), 3):
        with at(x=-1.22, y=-.55, z=.33): cx(-.3, -.05, .1, 'seagreen', seg=36); [cx(-.36, -.3, .098, 'seagreen', seg=36)]; cx(-.05, .06, .05, 'castgrey'); bx(.05, .2, -.08, .08, -.1, .09, f, .02); cx(.2, .23, .06, f); [cy(s * .08, s * .14, .03, f, .125) or flange((.125, s * .15, 0), '-y' if s > 0 else 'y', .055, f, .012, 4) for s in (-1, 1)]; [bx(x - .03, x + .03, -.1, .1, -.16, -.07, 'grey', .004) for x in (-.18, .12)]
        with at(x=-1.22, y=-.55, z=.33):
            for k in range(24):
                with at(rx=15 * k): prism([(-.29, .098), (-.07, .098), (-.07, .112), (-.29, .112)], -.0025, .0025, 'seagreen', 'y', ch=0)
            [torus((-.3605, 0, 0), 'x', .02 * k, .002, 'black', 28, 6) for k in range(1, 5)]; bx(-.24, -.12, -.05, .05, .1, .15, 'seagreen', .006); boltgrid((-.18, 0, .15), 'z', (-.04, .04), (-.05, .05), .004); bolts((.23, 0, 0), 'x', .048, 4, .006); plug((.125, 0, .09), 'z', .012); [bolt((x, y, -.158), 'z', .009) for x in (-.18, .12) for y in (-.085, .085)]; nameplate((.125, -.0805, .055), '-y', .05, .025)
    with part('Pipes and valves', 'Feed, clean fuel, water and steam lines.', (2.4, 2.4, .2), 2):
        zt = 1.59; pipe([(X + .21, 0, zt), (.4, 0, zt), (.4, .64, zt), (1.55, .64, zt), (1.55, .64, .4), (1.44, .64, .4)], .028, 'steel', .09, 14); pipe([(X, 0, 1.87), (X, 0, 2.02), (X, .85, 2.02), (1.5, .85, 2.02), (1.5, .44, 2.0), (1.5, .44, 1.0), (1.44, .44, 1.0)], .028, 'steel', .09, 14); valve((.1, .85, 2.02), 'x', 'z', .026, 'castgrey', 'red'); valve((.95, .64, zt), 'x', 'z', .026, 'castgrey', 'blue')
        [flange(p, d, .058, 'steel', .012, 4) for p, d in (((X + .21, 0, zt), 'x'), ((X, 0, 1.87), 'z'), ((1.44, .64, .4), 'x'), ((1.44, .44, 1.0), 'x'))]; [cx(x - .008, x + .008, .0285, 'corange', y=.85, z=2.02, ri=.0275, seg=20, ch=0) for x in (-.3, .5, 1.2)]
    with part('Solenoid valve block', 'Opens and closes the operating water that moves the bowl.', (-1.3, .8, .5), 1):
        bx(-1.45, -1.05, .5, .62, .75, .85, 'brass', .006); [cz(.85, .95, .028, 'plastic', -1.38 + .13 * k, .56) or cz(.95, .965, .012, 'steel', -1.38 + .13 * k, .56, seg=6) or cy(.44, .5, .012, 'brass', -1.38 + .13 * k, .8, seg=10) for k in range(3)]; bx(-1.28, -1.22, .53, .59, .17, .75, 'grey', .003)
        [bolt((-1.38 + .13 * k, .56, .965), 'z', .006, 'brass') for k in range(3)]; [cyl((-1.38 + .13 * k + .028, .56, .9), (-1.38 + .13 * k + .05, .56, .9), .012, 'black', seg=12) for k in range(3)]; [cy(.42, .445, .016, 'brass', -1.38 + .13 * k, .8, seg=6) for k in range(3)]; nameplate((-1.25, .4995, .77), '-y', .1, .03); bx(-1.31, -1.19, .5, .62, .17, .18, 'grey', .002)
    with part('Sludge outlet', 'Takes the thrown-out dirt to the sludge tank.', (-.9, 0, -.0), 4):
        pipe([(X - .4, 0, .72), (X - .75, 0, .66), (X - .95, 0, .3), (X - .95, 0, .19)], .07, 'castdark', .16, 18); flange((X - .95, 0, .19), 'z', .12, 'castdark', .016, 6)
        [bead([(X - .95 + .072 * math.cos(q), .072 * math.sin(q), .21) for q in [2 * PI * k / 24 for k in range(25)]], .005, 'castdark')]; cutwheel((X - .82, -.07, .5), '-y', .05, 6, 'castdark')

@model('air_compressor', 'Starting air compressor', G2)
def air_compressor():
    skid(-1.15, 1.05, .52, .12, 'dgreen', 5); za = .55; f = 'castgreen'; r = .07; l = .3; phi = 42
    with at(z=za):
        with moved(-1.45, 0, 0), at(x=-.12): tefc(.95, .29, 'green', 'Motor', .85, order=1)
        with part('Flywheel', 'Evens out the turning force between the strokes. Its spokes blow cooling air.', (.0, 0, -.0), 3):
            lathe([(0, .24), (0, .31), (.09, .31), (.09, .24)], 'castdark', (0, 0, 0), 'x', 56); cx(0, .09, .07, 'castdark', ri=.035); [box((.045, .155 * math.cos(a), .155 * math.sin(a)), (.05, .2 if abs(math.cos(a)) > .7 else .05, .2 if abs(math.sin(a)) > .7 else .05), 'castdark', .008) for a in (0, PI / 2, PI, 3 * PI / 2)]
            bolts((.09, 0, 0), 'x', .055, 6, .008); [lathe([(x, .3095), (x, .3115), (x + .004, .3115), (x + .004, .3095)], 'yellow', (0, 0, 0), 'x', 56, 0, 20, ch=0) for x in (.04,)]
        with part('Crankcase', 'Holds the crankshaft and the lubricating oil.', (.75, 0, 0), 7):
            prism([(-.27, -.4), (.27, -.4), (.27, -.05), (.24, .09), (.12, .2), (-.12, .2), (-.24, .09), (-.27, -.05)], .2, .72, f, 'x', [circ(.13, 36, 0, 0)], ch=.015); [bx(.24, .68, s * .27 - .012, s * .27 + .012, -.34, -.08, f, .008) or boltgrid((.46, s * .282, -.21), 'y' if s > 0 else '-y', (-.1, .1), (-.19, 0, .19), .008) for s in (-1, 1)]; [bx(x - .04, x + .04, -.32, .32, -.42, -.385, f, .005) for x in (.27, .65)]; cy(-.3, -.27, .035, 'brass', .3, -.32); cy(-.302, -.3, .026, 'lens_a', .3, -.32)
            nameplate((.46, -.2835, -.2), '-y', .12, .07); plug((.2, 0, -.3), '-x', .016); lathe([(0, 0), (0, .03), (.05, .03), (.05, .045), (.075, .045), (.08, 0)], 'black', (.3, 0, .2), 'z', 24, ch=.002); [bolt((x, s * .29, -.385), 'z', .014) for x in (.27, .65) for s in (-1, 1)]; [prism([(s * .24, .09), (s * .27, -.05), (s * .27, -.38), (s * .31, -.38)], x - .008, x + .008, f, 'x', ch=.003) for s in (-1, 1) for x in (.215, .7)]; cz(.2, .26, .012, 'steel', .6, .03, seg=12); ball((.6, .03, .265), .016, 'yellow', 16)
        with part('Crankshaft', 'Forged shaft. One crank pin carries both connecting rods.', (1.5, 0, 0), 6): cx(.02, .33, .035, 'machined'); cx(.58, .74, .035, 'machined'); cx(.38, .53, .032, 'machined', z=r); [prism([(-.045, -.13), (.045, -.13), (.075, -.06), (.05, .1), (-.05, .1), (-.075, -.06)], a, a + .045, 'dsteel', 'x') for a in (.335, .53)]
        with part('Main bearings', 'Roller bearings in the end covers.', order=5, inst=[(.21, 0, 0), (.67, 0, 0)], exi=lambda i: ((.35, 1.66)[i], 0, 0)): ring_bearing(0, .035, .08, .04)
        with part('End covers', 'Close the crankcase and hold the bearings.', order=4, inst=[(.17, 0, 0), (.72, 0, 0)], exi=lambda i: ((.25, 1.8)[i], 0, 0)): cx(0, .03, .16, f, ri=.04, seg=40); bolts((.03, 0, 0), 'x', .145, 8, .008); bolts((0, 0, 0), '-x', .145, 8, .008)
        with part('Oil pump and filter', 'Driven by the crankshaft. It feeds oil to the bearings.', (1.6, -.45, -.1), 3): cx(.75, .82, .06, 'alu'); bolts((.82, 0, 0), 'x', .045, 4, .006); cx(.77, .9, .042, 'blue', y=-.17, z=-.12); cx(.75, .77, .05, 'alu', y=-.17, z=-.12); pipe([(.78, -.05, 0), (.78, -.14, -.02), (.78, -.17, -.08)], .008, 'steel', .03, 8)
        for s, x, R, lab, n in ((-1, .415, .115, 'Low-pressure', 9), (1, .495, .068, 'High-pressure', 9)):
            a = math.radians(phi * s); pin = r * math.cos(a) + math.sqrt(l * l - (r * math.sin(a)) ** 2)
            with moved(.75, s * 1.0, .3), at(x=x, rx=-phi * s):
                yy = -r * math.sin(a); zc = .2; zp = pin; top = pin + .1
                with part(f'{lab} cylinder', 'First stage: takes in air from the room and presses it to about 5 bar.' if s < 0 else 'Second stage: smaller, because the air is already compressed. It delivers about 30 bar.', (0, 0, .55), 4):
                    lathe([(zc, R + .003), (zc, R + .06), (zc + .025, R + .06), (zc + .025, R + .02), (top + .02, R + .02), (top + .02, R + .05), (top + .045, R + .05), (top + .045, R + .003)], f, d='z', seg=44); [cz(zc + .05 + .021 * k, zc + .058 + .021 * k, R + .05, f, ri=R + .015, seg=44) for k in range(int((top - zc - .06) / .021) + 1)]
                    bolts((0, 0, zc + .025), 'z', R + .04, 6, .009)
                with part(f'{lab} piston', 'Moves up and down in the cylinder.', (0, 0, -.0 + 0), 6): lathe([(zp - .05, R - .02), (zp - .05, R - .002), (zp + .06, R - .002), (zp + .06, 0), (zp + .045, 0), (zp + .045, R - .02)], 'alu', d='z', seg=40); cx(-R * .8, R * .8, .016, 'machined', z=zp)
                with part(f'{lab} piston rings', 'Seal the piston and control the oil film.', (0, 0, .22), 5): [torus((0, 0, zp + .045 - .016 * k), 'z', R - .001, .0035, 'steel', 48, 6, 4, 356) for k in range(4)]
                with part(f'{lab} connecting rod', 'Turns the rotation of the crank into a straight stroke.', (0, 0, -.35), 7): cx(-.028, .028, .055, 'steel', y=yy, z=r * math.cos(a), ri=.033); cx(-.022, .022, .03, 'steel', z=zp, ri=.0165); cyl((0, yy * .7, r * math.cos(a) + .045), (0, 0, zp - .024), .019, 'steel', r2=.014)
                with part(f'{lab} valve plate', 'Thin spring-steel plates that open and close with the air pressure.', (0, 0, .95), 3): cz(top + .046, top + .066, R + .04, 'machined', seg=44); [torus((0, 0, top + .067), 'z', R * k, .004, 'dsteel', 36, 6) for k in (.3, .55, .8)]; [cz(top + .066, top + .072, .006, 'black', R * .42 * math.cos(q), R * .42 * math.sin(q), seg=10) for q in [k * PI / 4 for k in range(8)]]
                with part(f'{lab} cylinder head', 'Water-cooled. The air passes through it on its way in and out.', (0, 0, 1.3), 2):
                    lathe([(top + .07, 0), (top + .07, R + .05), (top + .15, R + .05), (top + .17, R + .03), (top + .17, 0)], f, d='z', seg=44); bolts((0, 0, top + .16), 'z', R + .03, 6, .012); cy(-(R + .1), -(R + .02), .025, f, 0, top + .11); cy(R + .02, R + .1, .025, f, 0, top + .11)
                    nameplate((0, 0, top + .1702), 'z', R * .8, R * .45); [flange((0, s_ * (R + .1), top + .11), 'y' if s_ < 0 else '-y', .042, f, .01, 4) for s_ in (-1, 1)]; plug((R + .048, 0, top + .1), 'x', .01)
        with part('Air intake filter', 'Keeps dust out and reduces the noise.', (.75, -2.6, 1.9), 1):
            cy(-.605, -.5, .1, 'black', .415, .56, seg=36); [cy(-.6 + .016 * k, -.592 + .016 * k, .105, 'wplastic', .415, .56, seg=36) for k in range(6)]; cy(-.52, -.4, .03, 'steel', .415, .56)
            cy(-.618, -.604, .108, 'black', .415, .56, seg=36, ch=.003); bolt((.415, -.618, .56), '-y', .012); [torus((.415, -.594 + .008 * k, .56), 'y', .1045, .002, 'gplastic', 40, 6) for k in range(12)]; cy(-.5, -.485, .034, 'steel', .415, .56, seg=24)
    with part('Intercooler', 'Tubes in sea water cool the air between both stages.', (1.4, 1.5, .15), 3):
        cx(.1, .95, .085, 'blue', y=.42, z=.26, seg=36); [flange((x, .42, .26), d, .12, 'blue', .016, 8) for x, d in ((.1, 'x'), (.95, '-x'))]; [lathe([(0, 0), (0, .12), (.02, .12), (.05, .08), (.06, 0)], 'blue', (x, .42, .26), d, 32) for x, d in ((.95, 'x'), (.1, '-x'))]; [bx(x - .02, x + .02, .34, .5, .13, .2, 'dgreen', .004) for x in (.25, .8)]; [cz(.33, .4, .02, 'blue', x, .42) for x in (.2, .85)]
        nameplate((.52, .334, .28), '-y', .12, .06); plug((.52, .42, .174), '-z', .012); [flange((x, .42, .4), '-z', .045, 'blue', .01, 4) for x in (.2, .85)]; [cx(*sorted((x, x + s * .05)), .03, 'blue', y=.42, z=.26, seg=24) or flange((x + s * .055, .42, .26), 'x' if s < 0 else '-x', .055, 'blue', .01, 4) for x, s in ((1.0, 1), (.05, -1))]; [bolt((x, .36, .2), 'z', .008) for x in (.25, .8)]
    with part('Air pipes', 'Join the stages, the coolers and the receiver.', (1.4, .6, 2.0), 2):
        pipe([(.415, -.22, 1.1), (.3, -.05, 1.22), (.2, .3, 1.1), (.2, .42, .8), (.2, .42, .4)], .02, 'copper', .1, 14); pipe([(.85, .42, .4), (.85, .42, .9), (.7, .5, 1.0), (.495, .42, .95)], .02, 'copper', .09, 14); pipe([(.495, .22, 1.08), (.7, .1, 1.18), (.98, .1, 1.1), (.98, .1, .3)], .016, 'copper', .09, 14)
        [lathe([(0, .02), (0, .03), (.022, .03), (.022, .02)], 'brass', p, d, 6, ch=.001) for p, d in (((.2, .42, .42), 'z'), ((.85, .42, .42), 'z'), ((.98, .1, .5), 'z'), ((.2, .42, .74), 'z'), ((.85, .42, .8), 'z'))]
    with part('Safety valves', 'Open if a pressure stage goes above its limit.', (1.9, .2, 2.2), 0):
        [cz(z, z + .05, .014, 'brass', x, y, seg=8) or cz(z + .05, z + .13, .02, 'brass', x, y) or bx(x - .003, x + .05, y - .004, y + .004, z + .13, z + .137, 'steel', .001) for x, y, z in ((.2, .41, .83), (.98, .1, 1.08))]
        [lathe([(0, 0), (0, .017), (.004, .017), (.012, .021)] + [(.02 + .008 * k, .0215 if k % 2 else .019) for k in range(6)] + [(.065, .016), (.065, 0)], 'brass', (x, y, z + .05), 'z', 20, ch=0) for x, y, z in ((.2, .41, .83), (.98, .1, 1.08))]; [cyl((x, y, z + .03), (x + .045, y, z + .03), .009, 'brass', seg=12) for x, y, z in ((.2, .41, .83), (.98, .1, 1.08))]
    with part('Instrument panel', 'Pressure of both stages, oil pressure and temperature.', (1.6, -1.5, .6), 1):
        bx(.55, 1.0, -.47, -.44, .85, 1.12, 'lgrey', .005); [bx(x - .015, x + .015, -.46, -.43, .13, .9, 'dgreen', .003) for x in (.6, .95)]; [gauge((.62 + .1 * k, -.47, .985), '-y', .043) for k in range(4)]
        [bolt((x, -.47, z), '-y', .006) for x in (.565, .985) for z in (.865, 1.105)]; [decal((.62 + .1 * k, -.4702, .925), '-y', .075, .015, 'wide:' + t) for k, t in enumerate(('STAGE 1', 'STAGE 2', 'OIL', 'WATER'))]; decal((.775, -.4702, 1.06), '-y', .3, .024, 'wide:STARTING AIR COMPRESSOR'); [bx(x - .04, x + .04, -.49, -.4, .13, .14, 'dgreen', .002) for x in (.6, .95)]; [pipe([(.62 + .1 * k, -.44, .985), (.62 + .1 * k, -.41, .96), (.66 + .06 * k, -.38, .62), (.6 + .05 * k, -.31, .5)], .004, 'copper', .04, 8) for k in range(4)]
    with part('Water separator', 'Takes out the water that condenses in the cooled air.', (2.3, 0, .2), 1):
        lathe([(.2, 0), (.21, .05), (.24, .065), (.5, .065), (.53, .05), (.54, 0)], 'blue', (.98, .1, 0), 'z', 28); cz(.13, .2, .012, 'brass', .98, .1, seg=8)
        nameplate((.98, .0345, .4), '-y', .07, .045); [cz(z, z + .012, .068, 'blue', .98, .1, seg=36) for z in (.245, .49)]; valve((.98, .1, .17), 'z', '-y', .01, 'brass', 'red', .05) if S.detail >= 1 else None

@model('boiler', 'Auxiliary steam boiler', G2)
def boiler():
    R = 1.15; f = 'lgrey'
    with part('Foundation ring', 'Bolted to the deck.', (0, 0, -.7), 8):
        cz(0, .05, 1.3, 'dark', ri=.95, seg=64); bolts((0, 0, .05), 'z', 1.22, 16, .03); [bx(1.1 * math.cos(a) - .06, 1.1 * math.cos(a) + .06, 1.1 * math.sin(a) - .06, 1.1 * math.sin(a) + .06, .05, .42, 'dark', .01) for a in [k * PI / 4 + PI / 8 for k in range(8)]]
        [bead([(1.1 * math.cos(a) + sx * .062, 1.1 * math.sin(a) + sy * .062, .055) for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1), (-1, -1))], .008, 'dark') for a in [k * PI / 4 + PI / 8 for k in range(8)]]
    for s, lab in ((-1, 'front'), (1, 'back')):
        with part(f'Cladding, {lab}', 'Thin painted sheet that protects the insulation.', (0, s * 3.0, 0), 1):
            a0 = 90 if s > 0 else 270
            q = (-88, 88); lathe([(.45, R + .1), (.45, R + .106), (3.7, R + .106), (3.7, R + .1)], 'lgrey', d='z', seg=72, a0=(90 if s > 0 else -90) + q[0], a1=(90 if s > 0 else -90) + q[1], ch=0); [lathe([(z, R + .106), (z, R + .112), (z + .04, R + .112), (z + .04, R + .106)], 'galv', d='z', seg=72, a0=(90 if s > 0 else -90) + q[0], a1=(90 if s > 0 else -90) + q[1], ch=0) for z in (.46, 1.25, 2.05, 2.85, 3.65)]
            for z in (.86, 1.65, 2.45, 3.25):
                for q_ in (-60, -20, 20, 60): t_ = math.radians((90 if s > 0 else -90) + q_); [bolt(((R + .106) * math.cos(t_), (R + .106) * math.sin(t_), z + w), (math.cos(t_), math.sin(t_), 0), .007) for w in (-.3, 0, .3)]
            [lathe([(.45, R + .106), (.45, R + .1085), (3.7, R + .1085), (3.7, R + .106)], 'galv', d='z', seg=720, a0=(90 if s > 0 else -90) + q_ - .4, a1=(90 if s > 0 else -90) + q_ + .4, ch=0) for q_ in (-40, 0, 40)]
            if s < 0: nameplate(((R + .11) * math.cos(math.radians(-112)), (R + .11) * math.sin(math.radians(-112)), 1.95), (math.cos(math.radians(-112)), math.sin(math.radians(-112)), 0), .34, .2)
    for s, lab in ((-1, 'front'), (1, 'back')):
        with part(f'Insulation, {lab}', 'Mineral wool, about 100 mm thick.', (0, s * 2.1, 0), 2): lathe([(.47, R + .012), (.47, R + .098), (3.68, R + .098), (3.68, R + .012)], 'foam', d='z', seg=72, a0=(90 if s > 0 else -90) - 88, a1=(90 if s > 0 else -90) + 88, ch=0)
    with part('Pressure shell', 'Thick steel drum. The water boils in here at about 7 bar.', (0, 0, 0), 6): lathe([(.42, R - .025), (.42, R), (3.66, R), (3.66, R - .025)], 'primer', d='z', seg=72, a0=-125, a1=180, ch=0); [torus((0, 0, z), 'z', R + .003, .008, 'dsteel', 72, 6, -125, 180) for z in (1.3, 2.4, 3.3)]
    with part('Furnace', 'The flame burns inside this drum. All around it is water, which keeps the steel cool.', (0, 0, -.0), 7):
        lathe([(.45, .82), (.45, .84), (1.35, .84), (1.6, .72), (1.72, .5), (1.72, .48), (1.58, .7), (1.34, .82)], 'hot', d='z', seg=64, a0=-125, a1=180, ch=0); cz(.42, .47, .86, 'cast', ri=.0, seg=64)
        [lathe([(.6 + .14 * k, .84), (.6 + .14 * k, .852), (.64 + .14 * k, .852), (.64 + .14 * k, .84)], 'hot', d='z', seg=64, a0=-125, a1=180, ch=0) for k in range(5)]
    with part('Lower tube plate', 'The tubes are welded into it.', (0, 0, 1.55), 6):
        cz(1.73, 1.765, .86, 'primer', seg=64)
        [bead([(.862 * math.cos(q), .862 * math.sin(q), 1.747) for q in [2 * PI * k / 48 for k in range(49)]], .009, 'primer')]
    with part('Smoke tubes', 'Hot gas rises through the tubes and gives its heat to the water around them.', (0, 0, 2.3), 5): [cz(1.77, 3.6, .032, 'steel', .105 * (i + .5 * (j % 2)), .091 * j, seg=12, ri=.026) for i in range(-8, 9) for j in range(-8, 9) if math.hypot(.105 * (i + .5 * (j % 2)), .091 * j) < .78]
    with part('Upper tube plate', 'Top of the water space.', (0, 0, 2.95), 4): prism(circ(1.12, 64), 3.6, 3.635, 'primer', 'z', [circ(.034, 8, .105 * (i + .5 * (j % 2)), .091 * j) for i in range(-8, 9) for j in range(-8, 9) if math.hypot(.105 * (i + .5 * (j % 2)), .091 * j) < .78], ch=0)
    with part('Smoke hood', 'Collects the gas above the tubes. A hatch gives access for cleaning.', (0, 0, 3.4), 3):
        lathe([(3.66, 1.13), (3.66, 1.2), (3.7, 1.2), (3.7, 1.13), (3.95, 1.05), (4.2, .62), (4.35, .38), (4.35, .36), (4.18, .6), (3.93, 1.02), (3.7, 1.1)], f, d='z', seg=64, ch=0); bolts((0, 0, 3.7), 'z', 1.165, 24, .016); cyl((0, -.86, 4.02), (0, -.93, 4.07), .2, f, seg=32); bolts((0, -.93, 4.07), (0, -.82, .57), .17, 8, .012)
        pipe([(.05, -.92, 4.065), (.05, -1.0, 4.115), (-.05, -1.0, 4.115), (-.05, -.92, 4.065)], .01, 'steel', .015, 10); [eyebolt((.9 * math.cos(a), .9 * math.sin(a), 4.03), .03) for a in (.3, PI - .3, 1.57)]; thermometer((.45, -.45, 4.22), (.5, -.5, .7), .05, .12)
    with part('Exhaust uptake', 'Leads the gas to the funnel.', (0, 0, 4.0), 2):
        cz(4.35, 4.95, .37, 'insul', ri=.35, seg=48); flange((0, 0, 4.36), 'z', .46, 'dsteel', .025, 16, .35); flange((0, 0, 4.98), '-z', .46, 'dsteel', .025, 16, .35)
        [cz(z, z + .03, .373, 'galv', ri=.369, seg=48, ch=0) for z in (4.5, 4.8)]; thermometer((0, -.37, 4.66), '-y', .06, .1)
    # burner on the -x side
    with at(x=-1.28, z=1.0):
        with part('Burner windbox', 'Spreads the combustion air evenly around the flame.', (-1.4, 0, 0), 3):
            cx(-.32, 0, .34, 'blue', ri=.32, seg=48); cx(-.34, -.32, .34, 'blue', seg=48); flange((0, 0, 0), '-x', .42, 'blue', .025, 12, .3); [bx(-.36, -.34, .3 * math.cos(a) - .03, .3 * math.cos(a) + .03, .3 * math.sin(a) - .03, .3 * math.sin(a) + .03, 'steel', .003) for a in (PI / 4, 3 * PI / 4, 5 * PI / 4, 7 * PI / 4)]; cx(-.37, -.34, .035, 'brass', y=.17, z=.12); cx(-.372, -.37, .026, 'lens_a', y=.17, z=.12)
            nameplate((-.17, -.3405, .05), '-y', .16, .09); [bx(-.3, -.04, s * .345 - .01, s * .345 + .01, -.04, .04, 'blue', .003) for s in (1,)]; handwheel((-.2, 0, .39), 'z', .05, 'black', 3); cz(.33, .39, .01, 'steel', -.2, 0, seg=12); [cyl((-.34, .24 * math.cos(q), .24 * math.sin(q)), (-.352, .24 * math.cos(q), .24 * math.sin(q)), .02, 'castblue', seg=20) for q in (0, PI / 2, 3 * PI / 2)]; cx(-.4, -.34, .05, 'castblue', seg=28); gland((-.4, 0, .0), '-x', .014, 'brass', 'cblack', .1)
        with part('Burner lance and flame tube', 'Sprays fuel into the furnace as a fine mist and lights it with a spark.', (-.75, 0, 0), 4): cx(-.3, .55, .018, 'stainless'); lathe([(.1, .2), (.1, .21), (.48, .21), (.48, .2)], 'hot', d='x', seg=40, ch=0); cx(.38, .395, .16, 'stainless', ri=.05, seg=40); [cx(-.25, .46, .007, 'ceramic', y=s * .05, z=.05, seg=8) for s in (-1, 1)]; lathe([(.55, .018), (.57, .02), (.6, .008), (.6, 0), (.55, 0)], 'brass', d='x', seg=20, ch=0); vanes(.36, .378, .05, .16, 10, 'stainless', 30, .03)
        with part('Combustion air fan', 'Supplies the air for the flame.', (-1.6, 1.2, .2), 2):
            with at(x=-.17, y=.62, z=.1): cx(-.13, .13, .36, 'blue', seg=48); [cx(s * .13 - .008, s * .13 + .008, .375, 'blue', seg=48) for s in (-1, 1)]; bx(-.13, .13, -.36, -.02, -.33, -.05, 'blue', .01); cx(.13, .16, .17, 'black'); [torus((.165, 0, 0), 'x', .035 * k, .004, 'steel', 32, 6) for k in range(1, 5)]
            with at(x=-.17, y=.62, z=.1): [bolts((s * .138, 0, 0), 'x' if s > 0 else '-x', .355, 14, .007) for s in (-1, 1)]; [torus((s * .13, 0, 0), 'x', .36, .006, 'blue', 48, 6) for s in (-1, 1)]; nameplate((0, .3605, .05), 'y', .1, .06); [bolt((s * .1, -.36, z), '-y', .008) for s in (-1, 1) for z in (-.31, -.19, -.07)]; plug((0, 0, -.361), '-z', .016)
        with moved(-2.6, 1.2, .2), at(x=-.31, y=.62, z=.1): tefc(.42, .15, 'blue', 'Fan motor', .7, feet=False, order=1, box_side='front')
        with part('Fuel pump and valves', 'Two shut-off valves in a row, so fuel can never leak into a hot furnace.', (-1.6, -1.2, 0), 2): 
            with at(x=-.2, y=-.62, z=-.2): bx(-.25, .25, -.02, .02, -.2, .25, 'galv', .004); cy(-.12, -.02, .06, 'castgrey', -.14, .1); cx(-.08, .22, .012, 'copper', y=-.07, z=.1, seg=12); [bx(x - .03, x + .03, -.1, -.03, .07, .13, 'brass', .004) or cz(.13, .2, .024, 'plastic', x, -.065) for x in (.02, .14)]; gauge((-.12, -.03, -.08), '-y', .05); gauge((.08, -.03, -.08), '-y', .05); pipe([(.22, -.07, .1), (.24, .15, .1), (.0, .4, .2), (-.18, .62, .2)], .01, 'copper', .08, 10)
            bx(-.23, -.17, -.66, -.6, -1.0, -.4, 'dark', .004)
            with at(x=-.2, y=-.62, z=-.2): [bolt((x, -.02, z), '-y', .008) for x in (-.23, .23) for z in (-.18, .23)]; decal((.08, -.0202, .22), '-y', .2, .03, 'wide:FUEL OIL'); cx(-.23, -.2, .02, 'steel', y=-.07, z=.1, seg=6); bolts((-.14, -.12, .1), '-y', .045, 6, .005); [bolt((x, -.065, .2), 'z', .008) for x in (.02, .14)]; [cyl((x, -.041, .165), (x, -.02, .165), .01, 'black', seg=10) for x in (.02, .14)]
    with part('Main steam valve', 'Sends steam to the heaters and the galley.', (.6, 0, 2.5), 1):
        pipe([(1.05, .35, 3.4), (1.4, .47, 3.4), (1.4, .47, 4.0)], .055, 'insul', .12, 18); valve((1.4, .47, 4.1), 'z', 'x', .05, 'castdark', 'red'); pipe_run([(1.4, .47, 4.25), (1.4, .47, 4.6)], .05, 'insul')
        [lathe([(0, .055), (0, .058), (.02, .058), (.02, .055)], 'galv', p, d, 28, ch=0) for p, d in (((1.4, .47, 3.62), 'z'), ((1.2, .4, 3.4), (.95, .325, 0)), ((1.4, .47, 3.86), 'z'), ((1.4, .47, 4.4), 'z'))]
    with part('Safety valves', 'Two spring-loaded valves. They open by themselves if the pressure gets too high.', (1.2, -.6, 1.6), 1):
        [cyl((1.1 * math.cos(a), 1.1 * math.sin(a), 3.35), (1.42 * math.cos(a), 1.42 * math.sin(a), 3.35), .045, 'castdark') or cz(3.3, 3.5, .06, 'castdark', 1.42 * math.cos(a), 1.42 * math.sin(a)) or cz(3.5, 3.78, .042, 'castdark', 1.42 * math.cos(a), 1.42 * math.sin(a)) or cz(3.78, 3.84, .025, 'steel', 1.42 * math.cos(a), 1.42 * math.sin(a), seg=6) for a in (-.35, -.12)]
        [cz(3.49, 3.515, .075, 'castdark', 1.42 * math.cos(a), 1.42 * math.sin(a), seg=32) or bolts((1.42 * math.cos(a), 1.42 * math.sin(a), 3.515), 'z', .06, 6, .008) or box((1.42 * math.cos(a) + .045, 1.42 * math.sin(a), 3.86), (.13, .014, .012), 'red', .003) or flange((1.42 * math.cos(a), 1.42 * math.sin(a), 3.3), 'z', .09, 'castdark', .016, 6) for a in (-.35, -.12)]
    with part('Water level gauges', 'Glass gauges. The water level is the most important reading on a boiler.', order=0, inst=[(0, 0, 0), (.36, .13, 0)], exi=lambda i: (.2 + .25 * i, -3.5, 0)):
        x, y = .22, -1.33; [cyl((x, -1.0, z), (x, y, z), .018, 'steel') or bx(x - .03, x + .03, y - .03, y + .03, z - .04, z + .04, 'castdark', .005) or cyl((x + .03, y, z), (x + .09, y, z), .006, 'steel', seg=8) for z in (2.55, 3.05)]; cz(2.55, 3.05, .011, 'glass', x, y); cz(2.56, 2.82, .008, 'cblue', x, y); [cz(2.55, 3.05, .004, 'steel', x + dx, y - .02, seg=8) for dx in (-.025, .025)]
        [bx(.25, .262, -1.352, -1.346, 2.55, 3.05, 'wplastic', .001)]; [bx(.25, .257 if k % 5 else .262, -1.3525, -1.352, 2.57 + .023 * k, 2.573 + .023 * k, 'black', 0) for k in range(21)]; [cy(-1.375, -1.36, .012, 'brass', .22, z, seg=6) for z in (2.55, 3.05)]; [bx(.31, .37, -1.335, -1.325, z - .004, z + .004, 'red', .002) for z in (2.55, 3.05)]; plug((.22, -1.33, 2.51), '-z', .01)
    with part('Feed water valves', 'A pump keeps the level constant through these valves.', (2.2, .2, 0), 1):
        pipe([(1.13, .1, 1.95), (1.45, .1, 1.95), (1.45, .1, .5)], .04, 'steel', .1, 16); [valve((1.45, .1, z), 'z', 'x', .032, 'castdark', 'blue') for z in (1.5, .95)]; flange((1.45, .1, .5), 'z', .08, 'steel', .016, 6)
        cx(1.2, 1.26, .062, 'steel', y=.1, z=1.95, seg=28); [flange((1.45, .1, z), 'z', .075, 'steel', .012, 6) for z in (1.72,)]
    with part('Blow-down valve', 'Drains salt and sludge from the bottom.', (1.6, -1.1, -.2), 1): pipe([(.9, -.72, .6), (1.19, -.953, .6)], .035, 'steel'); valve((1.23, -.985, .6), (.78, -.62, 0), 'z', .03, 'castdark', 'red')
    with part('Manhole', 'For inspection of the water side.', (-.6, -3.6, .4), 1):
        with at(x=-.5, y=-1.1, z=2.6, rz=-24): cy(-.2, .06, .24, f, ri=.2, seg=40); cy(-.235, -.2, .28, f, seg=40); bolts((0, -.235, 0), '-y', .25, 14, .014); torus((0, -.255, .06), 'y', .05, .008, 'steel', 20, 8)
        with at(x=-.5, y=-1.1, z=2.6, rz=-24): pipe([(-.1, -.235, -.08), (-.1, -.28, -.08), (.1, -.28, -.08), (.1, -.235, -.08)], .01, 'steel', .02, 10); [bx(-.3 + 0 * z, -.2, -.23, -.2, z - .03, z + .03, f, .004) for z in (-.1, .1)]; cz(-.14, .14, .014, 'steel', -.3, -.215, seg=14)
    with part('Control cabinet', 'Lights the burner and shuts it down on low water or flame failure.', (.9, -3.8, 0), 1): bx(.62, 1.2, -1.748, -1.42, .25, 1.75, 'lgrey', .004); bx(.64, 1.18, -1.72, -1.45, 0, .25, 'dark', .004); door(.62, 1.2, .25, 1.75, -1.748, vent=(.04, .13)); y = -1.77; bx(.72, 1.1, y - .006, y, 1.325, 1.575, 'plastic', .004); decal((.91, y - .006, 1.45), '-y', .34, .21, 'hmi'); nameplate((.91, y, 1.65), '-y', .24, .045, 'wide:BOILER', 'wplastic'); [decal((.76 + .1 * k, y - .0002, 1.268), '-y', .075, .015, 'wide:' + t) for k, t in enumerate(('FLAME', 'LOW WATER', 'TRIP', 'POWER'))]; decal((.8, y - .0002, .88), '-y', .1, .1, 'hv'); [gland((.75 + .08 * k, -1.52, 1.75), 'z', .013, 'brass', 'cblack', .2) for k in range(4)]; [lamp((.76 + .1 * k, y, 1.24), '-y', .013, c) for k, c in enumerate(('lens_g', 'lens_a', 'lens_r', 'lens_w'))]; [button((.78 + .09 * k, y, 1.12), '-y', .014, c) for k, c in enumerate(('green', 'red', 'blue'))]; estop((1.1, y, .98), '-y', .024)
    with part('Ladder and platform', 'For work on the valves at the top.', (0, 3.6, 0), 0): lathe([(3.1, R + .1), (3.1, R + .75), (3.13, R + .75), (3.13, R + .1)], 'checker', d='z', seg=72, a0=50, a1=125, ch=0); pts = [((R + .72) * math.cos(a), (R + .72) * math.sin(a), 3.13) for a in [math.radians(50 + 75 * k / 8) for k in range(9)]]; railing(pts, 1.0, 'yellow', .018, .9); pts0 = (R + .8) * math.cos(math.radians(88)), (R + .8) * math.sin(math.radians(88)); [cz(0, 4.1, .02, 'yellow', pts0[0] + s * .22, pts0[1], seg=10) for s in (-1, 1)]; [cx(pts0[0] - .22, pts0[0] + .22, .012, 'yellow', y=pts0[1], z=.3 * k, seg=8) for k in range(1, 14)]

@model('chiller', 'Air-conditioning chiller', G2)
def chiller():
    f = 'castgrey'
    with part('Base frame', 'Steel frame on rubber mounts.', (0, 0, -.6), 8): [bx(-1.9, 1.9, s * .75 - .05, s * .75 + .05, .08, .2, 'dark', .008) for s in (-1, 1)]; [bx(x - .05, x + .05, -.75, .75, .09, .19, 'dark', .006) for x in (-1.75, -.6, .6, 1.75)]; [anti_vib((x, y, 0), .07, .08) for x in (-1.75, 0, 1.75) for y in (-.75, .75)]
    def exchanger(y, z, R, L, paint, name, info, ex, tinfo, n):
        with moved(*ex, 4, until=.4):
            with part(f'{name} shell', info, (0, 0, 0), 5):
                lathe([(-L / 2, R - .012), (-L / 2, R), (L / 2, R), (L / 2, R - .012)], paint, (0, y, z), 'x', 60, -140, 180, ch=0); [flange((s * L / 2, y, z), 'x' if s < 0 else '-x', R + .06, paint, .03, 18, R - .012) for s in (-1, 1)]; [prism([(y - R * .85, .2), (y + R * .85, .2), (y + R * .8, z - R * .3), (y, z - R * .9), (y - R * .8, z - R * .3)], x - .02, x + .02, paint, 'x') for x in (-L * .32, L * .32)]
                nameplate((-L * .1, y - R * .985, z + R * .2), (0, -.98, .2), .22, .13); [bead([(s * L * q, y + (R + .001) * math.cos(t_), z + (R + .001) * math.sin(t_)) for t_ in [-.9 + .17 * k for k in range(24)]], .006, paint) for s in (-1, 1) for q in (.17,)]; [cz(z + R * .98, z + R + .09, .022, 'brass', x_, y, seg=6) for x_ in (L * .42,)]; plug((L * .4, y - R * .3, z - R * .955), '-z', .018)
            with part(f'{name} tubes', tinfo, (-2.6, 0, 0), 4): s = R * .16; [cx(-L / 2 - .01, L / 2 + .01, s * .32, 'copper', y=y + s * (i + .5 * (j % 2)), z=z + s * .87 * j, seg=10) for i in range(-6, 7) for j in range(-6, 7) if math.hypot(s * (i + .5 * (j % 2)), s * .87 * j) < R * .86]; [cx(x - .006, x + .006, R * .96, 'brass', y=y, z=z, seg=48) for x in (-L * .3, 0, L * .3)]
            with part(f'{name} tube plates', 'The tubes are rolled tight into these plates.', order=3, inst=[(-L / 2 - .035, y, z), (L / 2 + .005, y, z)], exi=lambda i: ((-3.0, .3)[i], 0, 0)): cx(0, .03, R + .06, 'bronze', seg=60)
            with part(f'{name} water covers', 'Turn the water around, so it passes through the tubes more than once.', order=2, inst=[(0, 0, 0)], ex=(-3.3, 0, 0)): lathe([(0, 0), (0, R + .06), (.03, R + .06), (.05, R * .98), (.17, R * .8), (.2, 0)], f, (-L / 2 - .037, y, z), '-x', 56); bolts((-L / 2 - .067, y, z), '-x', R + .035, 18, .014); [cx(-L / 2 - .36, -L / 2 - .15, R * .28, f, y=y, z=z + s * R * .45) or flange((-L / 2 - .36, y, z + s * R * .45), 'x', R * .46, f, .02, 8) for s in (-1, 1)]
            with part(f'{name} end cover', 'Closes the far end.', (.6, 0, 0), 2): lathe([(0, 0), (0, R + .06), (.03, R + .06), (.05, R * .98), (.15, R * .75), (.17, 0)], f, (L / 2 + .037, y, z), 'x', 56); bolts((L / 2 + .067, y, z), 'x', R + .035, 18, .014)
    exchanger(-.4, .62, .33, 2.7, 'blue', 'Condenser', 'Hot refrigerant gas gives its heat to cooling water here and turns to liquid.', (0, -1.7, 0), 'Copper-nickel tubes with sea water inside.', 0)
    exchanger(.42, .62, .33, 2.7, 'lblue', 'Evaporator', 'Liquid refrigerant boils here at low pressure and cools the fresh water for the air-conditioning.', (0, 1.7, 0), 'The chilled water flows through these tubes.', 0)
    with part('Evaporator insulation', 'Black foam that stops water from condensing on the cold shell.', (0, 1.7, 1.2), 1):
        lathe([(-1.28, .335), (-1.28, .36), (1.28, .36), (1.28, .335)], 'rubber', (0, .42, .62), 'x', 60, -90, 90, ch=0)
        [lathe([(x, .36), (x, .3625), (x + .03, .3625), (x + .03, .36)], 'galv', (0, .42, .62), 'x', 60, -90, 90, ch=0) for x in (-1.2, -.6, 0, .6, 1.17)]
    with at(z=1.35):
        with part('Compressor stand', 'Steel frame that carries the compressor.', (0, 0, .0), 7): bx(-.9, .95, -.35, .35, -.29, -.25, 'dark', .006); [bx(x - .04, x + .04, y - .04, y + .04, -1.15, -.27, 'dark', .005) for x in (-.85, .9) for y in (-.03, .03)]; [bx(x - .03, x + .03, -.6, .6, -.42, -.36, 'dark', .004) for x in (-.85, .9)]
        with part('Compressor casing', 'Holds the two screws in one very precise double bore.', (0, 0, 0), 5):
            prism(rrect(.5, .42, .18), -.1, .55, 'castblue', 'x', [[p for p in circ(.108, 28, -.075, 0, 45, 315)] + [p for p in circ(.108, 28, .075, 0, -135, 135)]], ch=.012); [prism(rrect(.56, .48, .2), x, x + .03, 'castblue', 'x', [circ(.18, 32)]) for x in (-.1, .52)]; [bx(x - .05, x + .05, -.25, .25, -.25, -.19, 'castblue', .008) for x in (0, .45)]; cz(.2, .3, .07, 'castblue', .1, 0); flange((.1, 0, .32), '-z', .12, 'castblue', .02, 6)
            [cx(-.07, .52, .008, 'castblue', y=s * .252, z=z_, seg=10) for s in (-1, 1) for z_ in (-.09, 0, .09)]; nameplate((.3, -.2525, .045), '-y', .14, .08); eyebolt((.38, 0, .21), .024); [bolt((x, y_, -.19), 'z', .012) for x in (0, .45) for y_ in (-.225, .225)]; plug((.4, .1, .21), 'z', .014); [bolts((x, 0, 0), d, .212, 12, .012) for x, d in ((.55, 'x'),)]
        with part('Male screw', 'Five lobes. It is turned by the motor.', (1.15, -.42, .85), 3): twist(lobes(.105, .064, 5, 100), -.04, .5, 300, 'machined', 70, y=-.075); cx(-.5, .62, .03, 'machined', y=-.075)
        with part('Female screw', 'Six grooves. The gas is squeezed as the lobes roll into them.', (1.15, .42, .85), 3): twist(lobes(.1, .062, 6, 108), -.04, .5, -250, 'machined', 70, y=.075); cx(-.1, .62, .028, 'machined', y=.075)
        with part('Capacity slide', 'Moves along the screws to give less cooling when it is not needed.', (1.0, 0, 0), 4): prism([(-.06, -.17), (.06, -.17), (.06, -.115), (.0, -.085), (-.06, -.115)], 0, .42, 'bronze', 'x'); cx(.42, .78, .012, 'steel', z=-.145)
        with part('Bearing housing and oil filter', 'Bearings at the discharge end take the thrust of the screws.', (1.2, 0, 1.0), 3):
            prism(rrect(.5, .42, .18), .56, .82, 'castblue', 'x', ch=.02); boltgrid((.82, 0, 0), 'x', (-.15, .15), (-.19, 0, .19), .012); cy(-.36, -.25, .05, 'red', .7, -.06); cx(.82, .98, .06, 'castblue', z=-.05); flange((.98, 0, -.05), '-x', .1, 'castblue', .016, 6)
            cutwheel((.7, -.36, -.06), '-y', .05, 6, 'castblue'); thermometer((.62, 0, .21), 'z', .028, .06)
        with part('Screw bearings', 'Rolling bearings for both screws.', order=3, inst=[(.575, -.075, 0), (.575, .075, 0), (-.095, -.075, 0), (-.095, .075, 0)], exi=lambda i: ((1.35, .7)[i // 2], (-.42, .42)[i % 2], .85)): ring_bearing(0, .03, .068, .035)
        with moved(-.6, 0, .1):
            with part('Motor casing', 'The cold refrigerant gas flows through the motor and cools it.', (-1.6, 0, 0), 4):
                lathe([(-.92, 0), (-.92, .2), (-.88, .25), (-.13, .25), (-.13, .22), (-.86, .22), (-.89, .18), (-.89, 0)], 'castblue', d='x', seg=52); flange((-.13, 0, 0), '-x', .29, 'castblue', .025, 14, .22); cz(.22, .36, .085, 'castblue', -.72, 0); flange((-.72, 0, .38), '-z', .14, 'castblue', .02, 8); bx(-.55, -.25, -.16, .16, .22, .4, 'lgrey', .008); bx(-.6, -.4, -.2, .2, -.25, -.2, 'castblue', .008)
                [bolt((x, -.16, z_), '-y', .006) for x in (-.53, -.27) for z_ in (.24, .38)]; decal((-.4, -.1605, .31), '-y', .1, .1, 'hv'); [gland((-.48 + .08 * k, .16, .3), 'y', .02, 'brass', 'cblack', .16) for k in range(3)]; eyebolt((-.8, 0, .25), .02); nameplate((-.65, -.2505, .0), '-y', .13, .08)
            core, wind = stator(-.72, -.3, .213, .14, 36, head=.08, slide=True)
            with part('Motor stator', 'Laminated core with slots for the windings.', (-.3, 0, .85), 4): core()
            with part('Motor winding', 'Copper coils, resistant to refrigerant and oil.', (.4, 0, .85), 4): wind((1,))
            with part('Motor winding ends', 'Join the coils on the other side.', (-.42, 0, .85), 4): wind((-1,), False)
            with part('Motor rotor', 'Sits directly on the male screw shaft.', (-1.0, 0, 0), 3): cage_rotor(-.7, -.31, .135, .031)
    with part('Suction pipe', 'Cold gas from the evaporator to the compressor.', (-.7, .9, 1.9), 1): pipe([(-.72, .42, .93), (-.72, .42, 1.95), (-.72, 0, 1.95), (-.72, 0, 1.74)], .075, 'rubber', .16, 20); flange((-.72, 0, 1.735), 'z', .14, 'steel', .02, 8)
    with part('Oil separator', 'Takes the compressor oil out of the hot gas and sends it back.', (1.5, 0, .6), 2):
        lathe([(.62, 0), (.63, .1), (.68, .17), (1.5, .17), (1.55, .1), (1.56, 0)], 'blue', (1.42, 0, 0), 'z', 40); [cz(.2, .72, .03, 'blue', 1.42 + .11 * math.cos(a), .11 * math.sin(a)) for a in (.5, 2.6, 4.7)]; cx(1.02, 1.28, .055, 'blue', z=1.3); cy(-.18, -.16, .035, 'brass', 1.42, .85); cy(-.182, -.18, .026, 'lens_a', 1.42, .85)
        nameplate((1.42, -.1705, 1.2), '-y', .12, .08); [bead([(1.42 + .171 * math.cos(q), .171 * math.sin(q), z_) for q in [2 * PI * k / 36 for k in range(37)]], .005, 'blue') for z_ in (.69, 1.49)]; plug((1.42, 0, .62), '-z', .016); [cz(.2, .21, .055, 'blue', 1.42 + .11 * math.cos(a), .11 * math.sin(a), seg=24) for a in (.5, 2.6, 4.7)]; flange((1.27, 0, 1.3), 'x', .1, 'blue', .014, 6); flange((1.42, 0, 1.57), 'z', .095, 'blue', .014, 6)
    with part('Discharge pipe', 'Hot, high-pressure gas to the condenser.', (1.2, -.9, 1.6), 1):
        pipe([(1.42, 0, 1.55), (1.42, 0, 1.78), (1.42, -.4, 1.78), (1.1, -.4, 1.5), (.95, -.4, 1.2), (.95, -.4, .93)], .05, 'copper', .13, 18)
        [lathe([(0, .05), (0, .058), (.03, .058), (.03, .05)], 'brass', p, 'z', 24, ch=.001) for p in ((.95, -.4, .95), (1.42, 0, 1.6))]
    with part('Liquid line and expansion valve', 'The pressure drops here, and the refrigerant becomes very cold.', (0, .0, -1.0), 3):
        pipe([(-.2, -.4, .3), (-.2, -.1, .25), (-.2, .2, .25), (-.2, .42, .3)], .028, 'copper', .06, 14); cy(-.05, .09, .05, 'brass', -.2, .25) ; cz(.25, .38, .035, 'steel', -.2, .02)
        cz(.38, .4, .05, 'steel', -.2, .02, seg=28); pipe([(-.2, .02, .4), (-.2, .02, .44), (-.1, .1, .44), (-.02, .3, .34)], .004, 'copper', .03, 8); [cy(y_ - .012, y_ + .012, .038, 'brass', -.2, .25, seg=6) for y_ in (-.07, .11)]; lathe([(0, 0), (0, .026), (.006, .026), (.006, 0)], 'brass', (-.255, .18, .25), '-x', 20, ch=0)
    with part('Filter drier', 'Takes moisture and dirt out of the refrigerant.', (1.0, 0, -1.0), 2):
        cx(.15, .6, .06, 'cream', z=.27, seg=32); [cx(x, x + s * .09, .02, 'copper', z=.27) for x, s in ((.6, 1), (.15, -1))]
        [cx(x, x + .012, .063, 'galv', z=.27, seg=36) for x in (.22, .52)]; decal((.375, -.0605, .27), '-y', .16, .05, 'text:FLOW'); [cx(x - .01, x + .01, .028, 'brass', z=.27, seg=6) for x in (.1, .65)]
    with part('Control panel', 'Shows pressures and temperatures and controls the capacity.', (.6, -2.7, 1.2), 0): bx(.05, .75, -.958, -.72, 1.02, 1.82, 'lgrey', .004); door(.05, .75, 1.02, 1.82, -.958); y = -.98; bx(.19, .61, y - .006, y, 1.44, 1.72, 'plastic', .004); decal((.4, y - .006, 1.58), '-y', .38, .24, 'hmi'); [decal((.22 + .09 * k, y - .0002, 1.386), '-y', .07, .014, 'wide:' + t) for k, t in enumerate(('RUN', 'ALARM', 'TRIP', 'POWER'))]; [decal((.24 + .09 * k, y - .0002, 1.268), '-y', .07, .014, 'wide:' + t) for k, t in enumerate(('START', 'STOP', 'RESET'))]; decal((.4, y - .0002, 1.12), '-y', .09, .09, 'hv'); [gland((.2 + .08 * k, -.84, 1.02), '-z', .012, 'brass', 'cblack', .16) for k in range(4)]; [lamp((.22 + .09 * k, y, 1.36), '-y', .012, c) for k, c in enumerate(('lens_g', 'lens_a', 'lens_r', 'lens_w'))]; [button((.24 + .09 * k, y, 1.24), '-y', .013, c) for k, c in enumerate(('green', 'red', 'blue'))]; estop((.62, y, 1.24), '-y', .022); [bx(x - .025, x + .025, -.8, -.75, .2, 1.05, 'dark', .004) for x in (.12, .68)]
    with part('Safety valve and gauges', 'Protect the condenser from too much pressure.', (-1.0, -2.4, 1.0), 0):
        cz(.94, 1.06, .025, 'brass', -.9, -.4) or cz(1.06, 1.2, .034, 'brass', -.9, -.4); cz(.94, 1.12, .008, 'copper', -.55, -.4, seg=10); gauge((-.55, -.41, 1.17), '-y', .055); cz(.94, 1.12, .008, 'copper', -.38, -.4, seg=10); gauge((-.38, -.41, 1.17), '-y', .055)
        bx(-.93, -.8, -.406, -.394, 1.205, 1.215, 'red', .002); [cz(.985, 1.01, .014, 'brass', x, -.4, seg=6) for x in (-.55, -.38)]; [bx(x - .02, x + .02, -.426, -.42, .99, 1.0, 'blue', .001) for x in (-.55, -.38)]

@model('engine_room_fan', 'Engine room supply fan', G2)
def engine_room_fan():
    R = .62; za = .92; f = 'lgrey'
    # Pulled apart along the air stream, with every part clear of the next. The motor is lifted into a row of its own above.

    with part('Support frame', 'Bolted to the deck of the fan room.', (0, 0, -.95), 7):
        [bx(-.75, .75, s * .5 - .04, s * .5 + .04, .1, .18, 'dark', .006) for s in (-1, 1)]; [bx(x - .04, x + .04, -.5, .5, .1, .18, 'dark', .006) for x in (-.6, .6)]; [prism([(s * .52, .18), (s * .44, .18), (s * .3, .42), (s * .52, .5)], x - .02, x + .02, 'dark', 'x') for s in (-1, 1) for x in (-.5, .5)]
        [bolt((x, s * .5, .18), 'z', .012) for x in (-.68, .68) for s in (-1, 1)]; [bead([(x + q * .022, s * .5, .185), (x + q * .022, s * .47, .185)], .005, 'dark') for x in (-.5, .5) for s in (-1, 1) for q in (-1, 1)]
    with part('Vibration mounts', 'Keep the hum of the fan away from the ship structure.', order=7, inst=[(x, y, 0) for x in (-.6, .6) for y in (-.5, .5)], ex=(0, 0, -1.5)): anti_vib((0, 0, 0), .06, .1)
    with at(z=za):
        with part('Fan casing', 'Rolled steel tube with a very small gap to the blade tips.', (1.05, 0, 0), 4): cx(-.55, .55, R + .022, f, ri=R + .012, seg=72); [flange((s * .55, 0, 0), '-x' if s > 0 else 'x', R + .08, f, .012, 20, R + .012) for s in (-1, 1)]; cx(-.02, .02, R + .035, f, ri=R + .02, seg=72); bx(-.12, .14, -R - .05, -R - .025, -.13, .13, f, .01); nameplate((.3, -R - .023, 0), '-y', .14, .09); [eyebolt((x, 0, R + .02), .02) for x in (-.4, .4)]; [bead([(x, (R + .0225) * math.cos(q), (R + .0225) * math.sin(q)) for q in [2 * PI * k / 60 for k in range(61)]], .004, f) for x in (-.535, .535)]; bead([(-.53, (R + .0225) * math.cos(1.1), (R + .0225) * math.sin(1.1)), (.53, (R + .0225) * math.cos(1.1), (R + .0225) * math.sin(1.1))], .004, f); hinge((-.115, -R - .05, .0), .1, .008, 'steel', 1); swing(.1, -R - .05, 0, .12)
        with part('Hub', 'Cast aluminium. The angle of the blades is set by hand when the ship is built.', (-.75, 0, 0), 4): lathe([(0, .04), (0, .2), (.02, .215), (.15, .215), (.17, .2), (.17, .04)], 'alu', (-.35, 0, 0), 'x', 48); bolts((-.35, 0, 0), '-x', .12, 6, .012); [cyl((-.265, .21 * math.cos(a), .21 * math.sin(a)), (-.265, .225 * math.cos(a), .225 * math.sin(a)), .05, 'alu', seg=20) for a in [k * PI / 5 for k in range(10)]]
        def blade():
            vs = []; fs = []; n = 12
            for i in range(9):
                u = i / 8; r = .225 + (R - .235) * u; c = .19 - .05 * u; th = math.radians(52 - 28 * u); prof = [(math.cos(PI * k / n) * .5, (.055 * math.sin(PI * k / n) + .05 * (1 - (2 * k / n - 1) ** 2)) ) for k in range(n + 1)] + [(-math.cos(PI * k / n) * .5, -.0 + .05 * (1 - (2 * k / n - 1) ** 2) - .02 * math.sin(PI * k / n)) for k in range(1, n)]
                for a, b in prof: a *= c; b *= c; vs.append((-.265 + a * math.sin(th) + b * math.cos(th), a * math.cos(th) - b * math.sin(th), r))
            k = 2 * n
            for i in range(8): fs += [[i * k + j, i * k + (j + 1) % k, (i + 1) * k + (j + 1) % k, (i + 1) * k + j] for j in range(k)]
            add(vs, fs + [list(range(k)), [8 * k + j for j in range(k)]], 'alu')
        with part('Blades', 'Ten twisted aluminium blades. Each one can be replaced by itself.', (-1.0, 0, 0), 3):
            for i in range(10):
                with at(rx=36 * i): blade(); cz(.2, .24, .03, 'alu', -.265, 0, seg=16)
        with part('Hub cap', 'Guides the air smoothly into the blades.', (-1.15, 0, 0), 2): lathe([(-.35, .19), (-.35, .2), (-.42, .18), (-.47, .12), (-.5, .05), (-.505, 0), (-.5, 0), (-.46, .11), (-.41, .17)], 'alu', d='x', seg=44, ch=0)
        with moved(0, 0, 1.75, 5, since=.5, until=.85), at(x=-.12, rz=180): tefc(.62, .2, 'lblue', 'Motor', 1.75, feet=False, box_side='front', order=3, fan=False, rotor_out=1.5)
        with part('Motor support vanes', 'Hold the motor and straighten the spinning air behind the blades.', (-.85, 0, 0), 5): [cx(x, x + .03, .225, 'galv', ri=.2, seg=44) for x in (.02, .4)]; 
        with part('Guide vanes', 'Curved plates between the motor and the casing.', (-.55, 0, 0), 5): 
            for i in range(9):
                with at(rx=40 * i + 20): sweep([(.02 + .4 * k / 6, .035 * math.sin(PI * k / 12) - .035, .225) for k in range(7)], [(0, -.003), (R - .218, -.003), (R - .218, .003), (0, .003)], 'galv', up=(0, 0, 1))
        with part('Inlet bell mouth', 'Rounded inlet that lets the air in without noise.', (-1.15, 0, 0), 1): n = 10; p = [(-.55 - .2 * math.sin(PI / 2 * k / n), R + .012 + .16 * (1 - math.cos(PI / 2 * k / n))) for k in range(n + 1)]; lathe(p + [(a - .004, b + .008) for a, b in p[::-1]], f, d='x', seg=72, ch=0); flange((-.56, 0, 0), '-x', R + .08, f, .012, 20, R + .012)
        with part('Protection grille', 'Stops objects and hands from reaching the blades.', (-1.35, 0, 0), 0): [torus((-.77, 0, 0), 'x', .075 * k, .004, 'galv', 56, 6) for k in range(1, 11)]; [cyl((-.765, 0, 0), (-.765, .78 * math.cos(a), .78 * math.sin(a)), .006, 'galv', seg=8) for a in [k * PI / 4 for k in range(8)]]
        with part('Outlet silencer', 'Lined with sound-absorbing wool behind a perforated sheet.', (1.15, 0, 0), 2):
            cx(.58, 1.15, R + .12, f, ri=R + .11, seg=72); cx(.58, .592, R + .12, f, ri=R + .012, seg=72); 
            [cx(x, x + .006, R + .1215, f, ri=R + .119, seg=72, ch=0) for x in (.72, .86, 1.0)]; bolts((.58, 0, 0), '-x', R + .06, 20, .009); nameplate((.86, -R - .1205, .0), '-y', .12, .07)
        with part('Silencer end ring', 'Bolted on. Without it the lining can be pulled out.', (1.62, 0, 0), 1): cx(1.138, 1.15, R + .12, f, ri=R + .012, seg=72); bolts((1.15, 0, 0), 'x', R + .06, 20, .009)
        with part('Silencer lining', 'Mineral wool ring.', (1.55, 0, 0), 1): cx(.6, 1.13, R + .105, 'foam', ri=R + .02, seg=72); cx(.6, 1.13, R + .018, 'galv', ri=R + .014, seg=72)
        with part('Fire damper', 'Closes the air duct in a fire. It is worked from outside the engine room.', (1.75, 0, 0), 0):
            cx(1.17, 1.33, R + .03, f, ri=R + .015, seg=72); [flange((x, 0, 0), d, R + .08, f, .012, 20, R + .015) for x, d in ((1.17, 'x'), (1.33, '-x'))]; [[bx(1.25 - .1, 1.25 + .1, -w, w, z - .004, z + .004, 'galv', .001), cy(-w - .02, w + .02, .01, 'steel', 1.25, z)] for z in (-.45, -.225, 0, .225, .45) for w in (math.sqrt(R * R - z * z) - .01,)]; bx(1.18, 1.32, -R - .17, -R - .02, -.1, .1, 'blue', .008); cy(-R - .2, -R - .17, .02, 'yellow', 1.25, 0)
            nameplate((1.25, -R - .1705, .04), '-y', .09, .045); bx(1.21, 1.29, -R - .215, -R - .2, -.008, .008, 'red', .002); decal((1.25, -R - .1702, -.05), '-y', .1, .03, 'wide:FIRE DAMPER'); gland((1.22, -R - .1, -.1), '-z', .01, 'brass', 'cblack', .12)
        with part('Terminal box', 'Electrical connection outside the air stream.', (1.05, -.55, 0), 3):
            bx(-.42, -.22, -R - .14, -R - .02, -.08, .1, 'lgrey', .005); gland((-.32, -R - .08, -.08), '-z', .012, 'brass', 'cblack', .16)
            [bolt((x, -R - .14, z_), '-y', .006) for x in (-.405, -.235) for z_ in (-.065, .085)]; decal((-.32, -R - .1402, .01), '-y', .08, .08, 'hv')

# ---------- deck and bridge
@model('reefer_container', 'Refrigerated container', G3)
def reefer_container():
    L, W, H = 12.19, 2.44, 2.59; x0, x1 = -L / 2, L / 2; y0, y1 = -W / 2, W / 2
    with part('Container frame', 'Steel frame. All loads of the stack go through the corner posts and castings.', (0, 0, 0), 8):
        for x in (x0 + .08, x1 - .08):
            for y in (y0 + .07, y1 - .07): bx(x - .06, x + .06, y - .06, y + .06, .1, H - .1, 'white', .008); [bx(x - .088, x + .088, y - .078, y + .078, z, z + .118, 'castgrey', .01) or bx(x - .035, x + .035, y - .08, y + .08, z + .035, z + .085, 'black', 0) for z in (0, H - .118)]
        for y in (y0 + .05, y1 - .05): bx(x0, x1, y - .05, y + .05, .02, .17, 'white', .006); bx(x0, x1, y - .035, y + .035, H - .09, H - .015, 'white', .006)
        for x in (x0 + .05, x1 - .05): bx(x - .05, x + .05, y0, y1, .02, .17, 'white', .006); bx(x - .035, x + .035, y0, y1, H - .09, H - .015, 'white', .006)
        [bx(x - .03, x + .03, y0 + .08, y1 - .08, .03, .13, 'grey', .004) for x in [x0 + .5 * k for k in range(1, 24)]]
        [bx(x1 - .08, x1 - .0, s * (W / 2 - .3) - .06, s * (W / 2 - .3) + .06, .02, .06, 'galv', .003) for s in (-1, 1)]; [bead([(x, s * (W / 2 - .135), z), (x, s * (W / 2 - .02), z)], .006, 'white') for x in (x0 + .02, x1 - .02) for s in (-1, 1) for z in (.172, H - .092)]
    def wall(y, s):
        n = 44; a, b = x0 + .97, x1 - .14; p = [(a + (b - a) * (i + o) / n, y + s * d) for i in range(n) for o, d in ((0, 0), (.3, 0), (.42, .018), (.88, .018))] + [(b, y)]; prism(p + [(x, q - s * .004) for x, q in p[::-1]], .17, H - .09, 'white', 'z', ch=0)
    for s, lab in ((-1, 'front'), (1, 'back')):
        y = s * (W / 2 - .03)
        with part(f'Outer wall, {lab}', 'Painted aluminium sheet.', (0, s * 3.4, 0), 1):
            wall(y, s)
            decal((x1 - 2.1, s * 1.2095, 2.2), '-y' if s < 0 else 'y', 2.2, .22, 'wide:GCCU 402618 5'); decal((x1 - 1.55, s * 1.2095, 1.95), '-y' if s < 0 else 'y', .5, .2, 'wide:45R1'); decal((x0 + 2.6, s * 1.2095, 1.5), '-y' if s < 0 else 'y', 1.8, .7, 'text:GCC/REEFER')
        with part(f'Wall insulation, {lab}', 'Polyurethane foam that also makes the wall stiff.', (0, s * 2.5, 0), 2):
            bx(x0 + .97, x1 - .14, y - s * .008, y - s * .07, .2, H - .12, 'foam', .004)
            [bx(x - .02, x + .02, y - s * .008 - .001, y - s * .008 + .001, .2, H - .12, 'galv', 0) for x in [x0 + 1.4 + 1.2 * k for k in range(9)]]
        with part(f'Inner wall, {lab}', 'Stainless steel sheet, easy to wash.', (0, s * 1.6, 0), 3): bx(x0 + .97, x1 - .14, y - s * .072, y - s * .077, .24, H - .13, 'stainless', 0); [bx(x - .012, x + .012, y - s * .077, y - s * .084, .24, H - .13, 'stainless', .001) for x in [x0 + 1.2 + .4 * k for k in range(27)]]
    with part('Roof', 'Aluminium roof.', (0, 0, 2.7), 1):
        bx(x0 + .1, x1 - .1, y0 + .08, y1 - .08, H - .03, H - .022, 'white', .002); [bx(x - .03, x + .03, y0 + .1, y1 - .1, H - .022, H - .014, 'white', .002) for x in [x0 + .4 + .4 * k for k in range(29)]]
        [bolt((x, s * (W / 2 - .1), H - .022), 'z', .006) for x in [x0 + .6 + .8 * k for k in range(14)] for s in (-1, 1)]; decal((x1 - 1.2, 0, H - .0215), 'z', 1.4, .2, 'wide:GCCU 402618 5')
    with part('Roof insulation', 'Foam under the roof sheet.', (0, 0, 2.0), 2): bx(x0 + .97, x1 - .14, y0 + .1, y1 - .1, H - .12, H - .035, 'foam', .004)
    with part('T-bar floor', 'Cold air flows through the channels under the cargo.', (0, 0, .55), 4): [bx(x0 + .97, x1 - .16, y - .015, y + .015, .262, .27, 'alu', 0) or bx(x0 + .97, x1 - .16, y - .004, y + .004, .2, .264, 'alu', 0) for y in [y0 + .14 + .06 * k for k in range(37)]]; bx(x0 + .97, x1 - .16, y0 + .11, y1 - .11, .19, .2, 'alu', 0)
    with part('Floor insulation', 'Foam under the floor.', (0, 0, -.6), 4): bx(x0 + .97, x1 - .14, y0 + .1, y1 - .1, .135, .188, 'foam', .003)
    for s in (-1, 1):
        with part('Cargo door, ' + ('left' if s < 0 else 'right'), 'Insulated door with a double rubber seal and locking bars.', (2.2, s * .5, 0), 1):
            bx(x1 - .1, x1 - .015, min(s * .005, s * (W / 2 - .14)), max(s * .005, s * (W / 2 - .14)), .18, H - .1, 'white', .01); [cz(.2, H - .12, .016, 'galv', x1 + .012, s * y, seg=12) or [bx(x1 - .015, x1 + .03, s * y - .03, s * y + .03, z, z + .06, 'galv', .004) for z in (.3, 1.0, 1.7, 2.3)] or bx(x1 + .02, x1 + .035, min(s * y, s * (y - .28)), max(s * y, s * (y - .28)), 1.13, 1.16, 'galv', .003) for y in (.33, .8)]; [bx(x1 - .05, x1 + .01, s * (W / 2 - .13) - .04, s * (W / 2 - .13) + .04, z, z + .1, 'galv', .005) for z in (.35, 1.0, 1.65, 2.25)]
            y = W / 4 - .03; decal((x1 - .0145, s * (W / 4 - .05), 2.05), 'x', .3, .19, 'text:-25 °C' if s < 0 else 'plate')
            [bx(x1 - .015, x1 + .026, s * y - .028, s * y + .028, z, z + .05, 'dsteel', .003) for y in (.33, .8) for z in (.2, H - .17)]; [bolt((x1 - .015, s * y + d, z), 'x', .006) for y in (.33, .8) for z in (.33, 1.03, 1.73, 2.33) for d in (-.022, .022)]; [bx(x1 - .015, x1 + .02, s * (y - .24) - .025, s * (y - .24) + .025, 1.1, 1.19, 'galv', .003) for y in (.33, .8)]; [cz(z - .015, z + .115, .012, 'steel', x1 + .0, s * (W / 2 - .1), seg=12) for z in (.35, 1.0, 1.65, 2.25)]
    with part('Door seals', 'Keep the cold in and the salt water out.', (1.3, 0, 0), 2): [pipe([(x1 - .12, s * .03, .2), (x1 - .12, s * 1.06, .2), (x1 - .12, s * 1.06, H - .12), (x1 - .12, s * .03, H - .12)], .012, 'rubber', .03, 8, closed=True) for s in (-1, 1)]
    # The refrigeration unit fills the -x end. It is drawn facing -y, then turned.
    with at(x=x0 + .98, rz=-90):
        F = -.96; w = 1.13
        with part('Unit frame', 'Aluminium frame that closes the front end of the container.', (0, -1.2, 0), 7): bx(-w, w, -.08, 0, .18, H - .1, 'white', .008); [bx(s * w - .03, s * w + .03, F + .06, -.08, .18, H - .1, 'white', .006) for s in (-1, 1)]; bx(-w, w, F + .06, -.08, 1.42, 1.48, 'white', .006); bx(-w, w, F + .06, -.08, .18, .24, 'white', .006); bx(-w, w, F + .06, F + .1, H - .16, H - .1, 'white', .004)
        with part('Compressor', 'Scroll compressor. It pumps the refrigerant round the circuit.', (0, -3.1, -.0), 4):
            with at(x=-.62, y=-.6, z=.24):
                lathe([(.02, 0), (.03, .1), (.07, .125), (.46, .125), (.52, .09), (.54, 0)], 'black', d='z', seg=40); cz(0, .025, .15, 'black', seg=4); [cyl((.1, 0, z), (.22, 0, z), .02, 'copper') for z in (.2, .43)]; bx(-.07, .07, -.18, -.11, .2, .36, 'plastic', .006)
                [torus((0, 0, z), 'z', .125, .003, 'black', 40, 6) for z in (.075, .455)]; [bolt((-.06 + .12 * i, -.181, .22 + .12 * j), '-y', .004) for i in (0, 1) for j in (0, 1)]; [cx(.1, .14, .028, 'brass', y=0, z=z, seg=6) for z in (.2, .43)]; [cz(.0, .035, .02, 'rubber', .11 * a, .11 * b, seg=16) for a in (-1, 1) for b in (-1, 1)]; decal((-.07, -.105, .4), (-.55, -.83, 0), .07, .05, 'plate')
        with part('Condenser coil', 'Finned copper tubes give the heat from the cargo to the outside air.', (0, -1.9, -.0), 4):
            [bx(-.3 + .0065 * k, -.299 + .0065 * k, -.42, -.3, .3, 1.36, 'alu', 0) for k in range(185)]; [cx(-.33, .93, .008, 'copper', y=y, z=.34 + .066 * k, seg=8) for k in range(16) for y in (-.39, -.33)]; [bx(x - .004, x + .004, -.43, -.29, .28, 1.38, 'galv', .001) for x in (-.31, .91)]
            [torus((.93, y, .373 + .132 * k), 'y', .033, .008, 'copper', 16, 8, -90, 90) for k in range(8) for y in (-.39, -.33)]; bx(-.31, .91, -.43, -.29, 1.375, 1.38, 'galv', .001); bx(-.31, .91, -.43, -.29, .28, .285, 'galv', .001)
        with part('Condenser fan', 'Pulls outside air through the condenser.', (0, -2.6, 0), 3):
            with at(x=.3, y=-.62, z=.83): cy(-.03, .2, .06, 'black')
            with at(x=.3, y=-.62, z=.83):
                for i in range(5):
                    with at(ry=72 * i): prism([(-.03, .05), (.05, .05), (.17, .3), (-.0, .37), (-.09, .25)], -.012, -.004, 'black', 'y', ch=.001)
                torus((0, 0, 0), 'y', .4, .012, 'white', 56, 8)
        with part('Condenser grille', 'Guard over the fan.', (0, -3.3, 0), 1):
            [torus((.3, F + .1, .83), 'y', .045 * k, .004, 'galv', 48, 6) for k in range(1, 10)]; [cyl((.3, F + .1, .83), (.3 + .42 * math.cos(a), F + .1, .83 + .42 * math.sin(a)), .005, 'galv', seg=6) for a in [k * PI / 4 for k in range(8)]]; prism(rect(1.26, 1.14, .3, .83), F + .06, F + .08, 'white', 'y', [circ(.43, 48, .3, .83)], ch=.003)
            [bolt((x, F + .06, z), '-y', .005) for x in (-.3, .3, .9) for z in (.29, 1.37)]; cy(F + .085, F + .1, .04, 'galv', .3, .83, seg=24)
        with part('Control box', 'Computer that keeps the cargo within a quarter of a degree and records the temperature.', (0, -3.3, -.0), 2):
            bx(-.95, -.4, F + .06, -.7, .86, 1.4, 'lgrey', .01); y = F + .06; decal((-.67, y, 1.24), '-y', .3, .18, 'hmi'); [button((-.8 + .06 * k, y, 1.08), '-y', .012, 'lgrey') for k in range(5)]; decal((-.67, y, .96), '-y', .34, .07, 'dark:-18.0 °C')
            [bolt((x, y, z), '-y', .005) for x in (-.93, -.42) for z in (.88, 1.38)]; [gland((x, -.82, .86), '-z', .012, 'brass', 'cblack', .1) for x in (-.85, -.75, -.5)]; [hinge((-.955, y, z), .05, .005) for z in (.95, 1.3)]; decal((-.67, y, 1.37), '-y', .3, .03, 'wide:-25 °C TO +25 °C')
        with part('Power cable and plug', 'Eighteen metres of 440 V cable. It plugs into the socket board on deck.', (0, -4.0, -.3), 0):
            [torus((-.62, F + .12 + .03 * (k % 2), .62), 'y', .15 + .022 * (k // 2), .012, 'cyellow', 48, 8) for k in range(6)]
            if S.detail >= 1: # on the ship its plug is in the socket on the lashing bridge (deckkit.py)
                cyl((-.42, F + .08, .5), (-.36, F + .08, .36), .04, 'red'); cyl((-.36, F + .08, .36), (-.345, F + .08, .32), .048, 'red')
                torus((-.42, F + .08, .5), (.4, 0, -.92), .036, .004, 'black', 20, 6); [cyl((-.345 + d, F + .08, .325), (-.34 + d, F + .08, .305), .006, 'brass', seg=8) for d in (-.02, 0, .02)]
        with part('Evaporator coil', 'The cold side: refrigerant boils in these tubes and cools the air inside.', (0, -1.9, 1.2), 4):
            [bx(-.9 + .0075 * k, -.899 + .0075 * k, -.5, -.18, 1.55, 1.95, 'alu', 0) for k in range(240)]; [cx(-.94, .94, .008, 'copper', y=-.46 + .08 * j, z=1.59 + .08 * k, seg=8) for k in range(5) for j in range(4)]
            [torus((.94, -.46 + .08 * j, 1.63 + .16 * k), 'y', .04, .008, 'copper', 16, 8, -90, 90) for k in range(2) for j in range(4)]; [bx(x - .003, x + .003, -.51, -.17, 1.54, 1.96, 'galv', .001) for x in (-.91, .91)]
        with part('Evaporator fans', 'Blow the cold air down into the floor channels.', order=3, inst=[(-.48, 0, 0), (.48, 0, 0)], ex=(0, -1.9, 2.0)): 
            with at(y=-.34, z=2.12): cz(-.04, .04, .05, 'black'); torus((0, 0, 0), 'z', .24, .01, 'galv', 48, 8); [cz(.04, .18, .06, 'grey')]
            for i in range(6):
                with at(y=-.34, z=2.12, rz=60 * i): prism([(-.03, .045), (.05, .045), (.08, .22), (-.05, .22)], -.006, .002, 'alu', 'z', ch=.001)
        with part('Defrost heaters', 'Melt the ice from the coil a few times a day.', (0, -1.9, .35), 4): [pipe([(-.88, -.44 + .12 * k, 1.52), (.88, -.44 + .12 * k, 1.52), (.88, -.38 + .12 * k, 1.52), (-.88, -.38 + .12 * k, 1.52)], .007, 'stainless', .02, 8) for k in range(2)]
        with part('Access panels', 'Cover the evaporator section.', order=1, inst=[(-.5, 0, 0), (.5, 0, 0)], ex=(0, -3.0, .9)):
            bx(-.48, .48, F + .06, F + .08, 1.5, H - .17, 'white', .006); [cy(F + .05, F + .06, .014, 'steel', x, z, seg=10) for x in (-.44, .44) for z in (1.55, 2.0, H - .21)]
            bx(-.18, .18, F + .055, F + .06, 1.85, 1.9, 'grey', .002); [bx(x - .004, x + .004, F + .048, F + .05, z - .01, z + .01, 'black', 0) for x in (-.44, .44) for z in (1.55, 2.0, H - .21)]
        with part('Fresh air vent', 'Lets in fresh air for fruit, which still breathes.', (-.0, -3.6, 1.2), 0): cy(F + .035, F + .06, .11, 'gplastic', -.7, 2.05, seg=36); [bx(-.7 - .07, -.7 + .07, F + .03, F + .036, 2.0 + .03 * k, 2.012 + .03 * k, 'plastic', .001) for k in range(4)]
        with part('Refrigerant pipes and receiver', 'Copper pipes join all parts of the circuit.', (0, -2.4, -.7), 3):
            cz(.28, .62, .06, 'black', -.88, -.35); pipe([(-.4, -.6, .67), (-.38, -.5, .67), (-.38, -.36, 1.2), (-.3, -.36, 1.3)], .012, 'copper', .04, 10); pipe([(-.4, -.6, .44), (-.42, -.25, .44), (-.42, -.2, 1.6)], .016, 'copper', .05, 10); pipe([(-.88, -.35, .62), (-.88, -.35, .75), (-.95, -.15, .8), (-.95, -.15, 1.6)], .01, 'copper', .04, 10)
            [torus((-.88, -.35, z), 'z', .06, .003, 'black', 28, 6) for z in (.32, .58)]; cz(.62, .66, .02, 'brass', -.88, -.35, seg=6)

@model('navigation_console', 'Navigation console', G3)
def navigation_console():
    W, n = .72, 5; X = [(i - 2) * W for i in range(n)]
    side = [(-.42, 0), (.42, 0), (.42, 1.12), (.3, 1.18), (-.02, .98), (-.5, .82), (-.5, .74), (-.42, .7)]
    with part('Console frame', 'Bolted to the bridge deck.', (0, 0, 0), 8):
        [prism([(y * .985, z * .985 + .005) for y, z in side], x - .012, x + .012, 'dark', 'x', [[(-.3, .12), (.3, .12), (.3, .95), (.1, .92), (-.3, .68)]]) for x in [-1.8 + W * i for i in range(n + 1)]]; bx(-1.8, 1.8, -.36, .4, 0, .08, 'dark', .004); [cx(-1.8, 1.8, .014, 'galv', y=y, z=z, seg=10) for y, z in ((.38, .6), (.28, 1.13), (-.4, .72))]
        [bolt((-1.7 + .68 * k, y, .08), 'z', .012) for k in range(6) for y in (-.33, .37)]
    for s in (-1, 1):
        with part('End panel, ' + ('port' if s < 0 else 'starboard'), 'Closes the console.', (s * .8, 0, 0), 2):
            prism(side, s * 1.812, s * 1.84, 'grey', 'x', ch=.006)
            [bolt((s * 1.838, y, z), 'x' if s > 0 else '-x', .006) for y, z in ((-.36, .08), (.36, .08), (.36, 1.08), (-.36, .68))]
    with part('Front doors', 'Give access to the computers and wiring.', order=1, inst=[(x, 0, 0) for x in X], ex=(0, -1.1, -.15)):
        door(-W / 2, W / 2, .09, .7, -.42, 'lgrey', vent=(.08, .3))
        decal((0, -.4225 - .001, .6), '-y', .14, .03, 'plate')
    with part('Back covers', 'Removable covers at the window side.', order=1, inst=[(x, 0, 0) for x in X], ex=(0, 1.1, 0)): bx(-W / 2 + .004, W / 2 - .004, .42, .435, .09, 1.1, 'lgrey', .004); [bolt((x, .435, z), 'y', .006) for x in (-.32, .32) for z in (.14, .6, 1.05)]
    with part('Desk plates', 'Carry the keyboards, levers and buttons.', order=3, inst=[(x, 0, 0) for x in X], ex=(0, -.35, .5)):
        prism([(-.5, .82), (-.02, .98), (-.02, .995), (-.502, .835)], -W / 2 + .003, W / 2 - .003, 'dark', 'x', ch=.002); bx(-W / 2 + .003, W / 2 - .003, -.5, -.42, .705, .82, 'dark', .003)
        [bolt((x, -.45, .8445), (0, -.316, .949), .004) for x in (-.33, .33)]; [bolt((x, -.06, .9765), (0, -.316, .949), .004) for x in (-.33, .33)]
    with part('Handrail', 'Something to hold in heavy seas.', (0, -1.6, .0), 0):
        pipe([(-1.75, -.48, .78), (-1.75, -.56, .8), (1.75, -.56, .8), (1.75, -.48, .78)], .017, 'stainless', .05, 12); [cyl((x, -.56, .8), (x, -.48, .78), .011, 'stainless', seg=10) for x in (-.87, 0, .87)]
        [cyl((x, -.485, .782), (x, -.478, .78), .022, 'stainless', seg=20) for x in (-1.75, -.87, 0, .87, 1.75)]
    kinds = ('radar', 'ecdis', 'hmi', 'ecdis', 'radar'); labs = ('Radar display, 10 cm', 'Electronic chart', 'Conning display', 'Electronic chart, backup', 'Radar display, 3 cm'); infos = ('Sees through rain and is used for long range.', 'Shows the ship on the official sea chart.', 'Speed, heading, rudder, engine and wind in one picture.', 'An independent second chart computer. The rules demand it on ships without paper charts.', 'Gives a sharper picture and is used close to the coast.')
    for i in range(n):
        with part(labs[i], infos[i], (X[i] * .25, -.3, 1.25), 2):
            with at(x=X[i], y=.08, z=1.07, rx=-22): bx(-.33, .33, -.02, .05, -.03, .46, 'plastic', .012); bx(-.2, .2, .05, .09, .05, .38, 'plastic', .01); w, h = (.4, .4) if kinds[i] == 'radar' else (.6, .4); 
            with at(x=X[i], y=.08, z=1.07, rx=-22): decal((0 if w > .5 else -.1, -.02, .22), '-y', w, h, kinds[i]); 
            with at(x=X[i], y=.08, z=1.07, rx=-22): prism(rrect(.64, .47, .012, 0, .215), -.0215, -.0195, 'black', 'y', [rrect(.612, .412, .006, 0, .22)], ch=.0006); [cy(-.024, -.02, .004, 'gplastic', .2 + .02 * k, -.0125, seg=12) for k in range(5)]; lamp((-.3, -.02, -.0125), '-y', .003, 'lens_g'); [bx(-.3 + .03 * k, -.28 + .03 * k, .0495, .0505, .41, .43, 'black', 0) for k in range(20)]
            if kinds[i] == 'radar':
                with at(x=X[i], y=.08, z=1.07, rx=-22): decal((.21, -.02, .22), '-y', .2, .4, 'hmi')
    sl = math.degrees(math.atan2(.16, .48))
    def desk(x): return at(x=x, y=-.26, z=.918, rx=sl)
    with part('Trackball keyboards', 'Used to work the radar and chart computers.', order=1, inst=[(X[i], 0, 0) for i in (0, 1, 3, 4)], ex=(0, -.75, .85)):
        with desk(0):
            bx(-.2, .2, -.09, .09, .0, .018, 'plastic', .005); [bx(-.18 + .026 * k, -.158 + .026 * k, -.07 + .03 * j, -.046 + .03 * j, .018, .024, 'gplastic', .002) for k in range(9) for j in range(4)]; ball((.12, -.01, .02), .026, 'red', 24); [bx(.08 + .03 * k, .105 + .03 * k, -.075, -.05, .018, .024, 'gplastic', .002) for k in range(3)]
            torus((.12, -.01, .018), 'z', .028, .003, 'gplastic', 28, 6); bx(-.18, -.05, .055, .08, .018, .0195, 'black', 0); [bx(-.12, -.0, -.088, -.076, .018, .024, 'gplastic', .002)]
    with part('Steering wheel', 'Small, because the rudder is moved by hydraulics. The autopilot steers most of the time.', (0, -1.1, .55), 1):
        with at(x=X[2] - .14, y=-.3, z=.99, rx=30):
            torus((0, 0, 0), 'y', .13, .014, 'black', 44, 10); cy(-.02, .06, .035, 'black'); [cyl((0, 0, 0), (.125 * math.cos(a), 0, .125 * math.sin(a)), .01, 'black', seg=10) for a in (PI / 2, PI * 7 / 6, PI * 11 / 6)]; cy(.05, .13, .025, 'steel')
            torus((0, 0, 0), 'y', .13, .0155, 'rubber', 44, 10, 60, 120); torus((0, 0, 0), 'y', .13, .0155, 'rubber', 44, 10, 240, 300); cy(-.024, -.02, .022, 'steel', seg=24); torus((0, .1, 0), 'y', .03, .006, 'rubber', 24, 6)
    with part('Engine telegraph', 'Two levers, one for each engine and propeller.', (0, -.9, .85), 1):
        with desk(X[2] + .2):
            bx(-.1, .1, -.12, .12, 0, .05, 'plastic', .01); [bx(s * .045 - .008, s * .045 + .008, -.09, .09, .05, .052, 'black', 0) or cyl((s * .045, .02, .04), (s * .045, .05, .16), .009, 'stainless', seg=12) or cx(s * .045 - .03, s * .045 + .03, .018, 'red' if s < 0 else 'cgreen', y=.052, z=.168) for s in (-1, 1)]; [bx(-.002, .002, -.08 + .02 * k, -.078 + .02 * k, .05, .0525, 'wplastic', 0) for k in range(9)]
            decal((0, -.105, .0505), 'z', .16, .02, 'wide:PORT  STBD'); [bolt((x, y, .05), 'z', .003) for x in (-.09, .09) for y in (-.11, .11)]; [cx(s * .045 - .031, s * .045 + .031, .006, 'steel', y=.052, z=.168, seg=10) for s in (-1, 1)]
    with part('Bow thruster control', 'Pushes the bow to the left or right in port.', (.3, -.75, 1.05), 1):
        with desk(X[2] + .36):
            bx(-.045, .045, -.09, .09, 0, .025, 'plastic', .006); cyl((0, 0, .02), (0, 0, .07), .008, 'stainless', seg=12); ball((0, 0, .08), .02, 'black', 16); [lamp((s * .025, .065, .025), 'z', .007, c) for s, c in ((-1, 'lens_g'), (1, 'lens_r'))]
            torus((0, 0, .025), 'z', .016, .004, 'rubber', 22, 6); decal((0, -.06, .0255), 'z', .07, .02, 'wide:BOW THRUSTER')
    with part('VHF radios', 'For talking to other ships and the port.', order=1, inst=[(X[0] + .29, 0, 0), (X[4] + .29, 0, 0)], ex=(.0, -.6, 1.05)):
        with desk(0):
            bx(-.05, .05, -.1, .1, 0, .03, 'plastic', .006); prism(rrect(.045, .19, .018), .03, .055, 'black', 'z', ch=.006); decal((0, .0, .0552), 'z', .03, .05, 'hmi'); pipe(helix((-.03, -.1, .015), '-y', .009, .006, 14, 10), .002, 'cblack', 0, 6)
            [bx(-.012 + .01 * k, -.006 + .01 * k, -.045 - .012 * j, -.037 - .012 * j, .055, .0565, 'gplastic', 0) for k in range(3) for j in range(3)]; cy(-.106, -.094, .006, 'steel', .035, .02, seg=16)
    with part('Alarm panel', 'General alarm, fire alarm and watch alarm.', (0, .35, 1.75), 1):
        bx(-.6, .6, .3, .36, 1.62, 1.76, 'lgrey', .006) ; [button((-.52 + .08 * k, .3, 1.69), '-y', .014, ('red', 'yellow', 'green', 'blue', 'lgrey')[k % 5]) for k in range(14)]; [bx(x - .01, x + .01, .33, .35, 1.13, 1.63, 'galv', .002) for x in (-.55, .55)]
        [decal((-.52 + .08 * k, .2995, 1.655), '-y', .055, .012, 'text:' + t) for k, t in enumerate(('FIRE', 'HIGH TEMP', 'POWER', 'TEST', 'MUTE', 'BILGE', 'STEERING', 'GYRO', 'GPS', 'WATCH', 'DOOR', 'RADIO', 'LIGHTS', 'RESET'))]; [bolt((x, .3, z), '-y', .004) for x in (-.585, .585) for z in (1.635, 1.745)]
    with part('Rudder and speed indicators', 'Large dials that can be read from anywhere on the bridge.', (0, .35, 2.15), 1):
        [cy(.29, .35, .085, 'plastic', x, 1.87, seg=40) or disc((x, .29, 1.87), '-y', .078, k) for x, k in ((-.4, 'rudder'), (-.13, 'gauge'), (.13, 'gauge'), (.4, 'rudder'))]; bx(-.5, .5, .33, .345, 1.76, 1.8, 'galv', .002)
        [lathe([(0, .078), (0, .088), (.008, .086), (.008, .078)], 'steel', (x, .29, 1.87), '-y', 44, ch=0) for x in (-.4, -.13, .13, .4)]
    with part('Navigation computers', 'Marine computers without moving fans. They keep running on battery power.', order=4, inst=[(x, 0, 0) for x in X], ex=(0, -.6, -.1)):
        bx(-.2, .2, -.2, .15, .12, .28, 'black', .005); [bx(-.19 + .02 * k, -.186 + .02 * k, -.2, .15, .28, .3, 'black', 0) for k in range(20)]; [bx(-.17 + .05 * k, -.14 + .05 * k, -.203, -.2, .17, .19, 'gplastic', 0) for k in range(5)]; lamp((.16, -.2, .2), '-y', .005, 'lens_g'); 
        [bx(s * .2 - .02, s * .2 + .02, -.18, .13, .105, .12, 'galv', .001) for s in (-1, 1)]; [bolt((x, -.2, z), '-y', .003) for x in (-.19, .19) for z in (.13, .27)]; decal((.1, -.2005, .25), '-y', .1, .03, 'plate'); cable([(-.1, .15, .2), (-.1, .19, .2), (-.12, .2, .15)], .005, 'cblue')
    with part('Power supplies and terminals', 'Fed by 220 V and by the 24 V emergency battery.', order=4, inst=[(x, 0, 0) for x in X], ex=(0, .55, .1)):
        bx(-.3, .3, .28, .285, .35, .85, 'galv', .002); [bx(-.26 + .11 * k, -.17 + .11 * k, .2, .28, .62, .78, ('gplastic', 'plastic')[k % 2], .004) for k in range(4)]; [bx(-.27 + .018 * k, -.256 + .018 * k, .24, .28, .44, .5, ('wplastic', 'cblue', 'cred', 'wplastic')[k % 4], .001) for k in range(30)]
        [bolt((-.26 + .11 * k + .02 + .025 * j, .2, .635), '-y', .003, 'brass') for k in range(4) for j in range(3)]; bx(-.28, .28, .27, .28, .455, .485, 'steel', .001); [bolt((x, .28, z), '-y', .004) for x in (-.285, .285) for z in (.37, .83)]
    with part('Cable tray', 'Data and power cables along the console.', (0, .5, -.5), 5): bx(-1.78, 1.78, .2, .36, .1, .104, 'galv', .001); [bx(-1.78, 1.78, y - .001, y + .001, .1, .13, 'galv', 0) for y in (.2, .36)]; [cx(-1.76, 1.76, .009, c, y=.22 + .02 * k, z=.115, seg=8) for k, c in enumerate(('cblack', 'cblue', 'cblack', 'gplastic', 'cblack', 'cyellow', 'cblack'))]

@model('radar_scanner', 'Radar scanner', G3)
def radar_scanner():
    with part('Mast platform', 'High on the mast, so nothing blocks the view.', (0, 0, -.5), 7):
        prism(circ(.42, 8), 0, .02, 'white', 'z'); cz(-.3, 0, .11, 'white', ri=.1); [prism([(0, -.2), (0, 0), (.32, 0), (.12, -.2)], -.006, .006, 'white', 'y') for _ in (0,)]; bolts((0, 0, .02), 'z', .22, 8, .014)
        bead_ring((0, 0, -.001), 'z', .113, .005, 'white'); bolts((0, 0, .02), 'z', .38, 8, .01)
    with part('Lower housing', 'Watertight aluminium casting.', (0, 0, 0), 6):
        lathe([(.03, .1), (.03, .24), (.05, .24), (.06, .2), (.12, .19), (.36, .19), (.36, .21), (.375, .21), (.375, .175), (.13, .175), (.07, .1)], 'white', d='z', seg=48, scale=(1.25, 1)); [gland((x, -.18, .12), '-y', .012, 'brass', 'cblack', .2) for x in (-.05, .05)]
        [bolt((1.25 * .225 * math.cos(q), .225 * math.sin(q), .05), 'z', .012) for q in [PI / 8 + PI / 4 * k for k in range(8)]]; [bolt((1.25 * .2 * math.cos(q), .2 * math.sin(q), .362), '-z', .007) for q in [PI * k / 6 for k in range(12)]]; decal((0, -.1905, .24), '-y', .16, .08, 'plate'); [prism([(1.25 * .19, .06), (1.25 * .205, .06), (1.25 * .205, .34), (1.25 * .19, .34)], -.004, .004, 'white', 'y')]
    with part('Transceiver', 'Sends short pulses of radio waves and listens for the echoes.', (-.75, 0, .35), 4):
        bx(-.17, .03, -.1, .1, .15, .3, 'alu', .004); [bx(-.17 + .02 * k, -.165 + .02 * k, -.1, .1, .3, .325, 'alu', 0) for k in range(10)]; decal((-.07, -.1, .22), '-y', .12, .07, 'plate'); cz(.325, .345, .02, 'copper', -.1, 0)
        [bolt((-.155 + .17 * i, -.1, .165 + .12 * j), '-y', .004) for i in (0, 1) for j in (0, 1)]; cable([(.03, 0, .2), (.05, 0, .2), (.055, .03, .175)], .004, 'cblack')
    with part('Control board', 'Forms the pulses and sends the picture data to the bridge.', (.75, 0, .35), 4): bx(.06, .2, -.11, .11, .16, .163, 'pcb', 0); [bx(.07 + .03 * (k % 4), .09 + .03 * (k % 4), -.09 + .06 * (k // 4), -.055 + .06 * (k // 4), .163, .172, 'plastic', .001) for k in range(12)]; [cz(.163, .19, .008, 'dsteel', .19, -.08 + .04 * k, seg=12) for k in range(5)]
    with part('Drive motor', 'Turns the antenna 24 times per minute, also in storm.', (.75, -.75, .3), 4):
        cz(.17, .33, .045, 'blue', .12, 0) ; cz(.33, .345, .05, 'blue', .12, 0); cz(.345, .4, .008, 'machined', .12, 0); cz(.375, .4, .018, 'brass', .12, 0, seg=18)
        [torus((.12, 0, z), 'z', .046, .002, 'blue', 32, 6) for z in [.19 + .015 * k for k in range(9)]]; bx(.1, .14, -.07, -.04, .2, .24, 'blue', .003); cz(.39, .4005, .012, 'steel', .12, 0, seg=6)
    with part('Main gear', 'Large gear on the hollow antenna shaft.', (0, 0, 1.05), 4):
        k = 72; prism([(r * math.cos(2 * PI * (i + o) / k), r * math.sin(2 * PI * (i + o) / k)) for i in range(k) for o, r in ((-.3, .094), (-.15, .102), (.15, .102), (.3, .094))], .377, .398, 'bronze', 'z', [circ(.032, 24)], ch=0)
        lathe([(.372, .032), (.372, .05), (.403, .05), (.403, .032)], 'bronze', d='z', seg=40); [bolt((.065 * math.cos(q), .065 * math.sin(q), .398), 'z', .006) for q in [PI / 3 * k for k in range(6)]]
    with part('Antenna shaft and bearings', 'The radar waves pass through a rotary joint inside the shaft.', (0, 0, .62), 4):
        cz(.2, .62, .03, 'machined', ri=.018); 
        for z in (.4, .52):
            with at(z=z, ry=-90): ring_bearing(0, .03, .062, .025)
    with part('Upper housing', 'Covers the gear and holds the bearings.', (0, 0, 1.6), 3):
        lathe([(.378, .175), (.378, .21), (.395, .21), (.4, .19), (.44, .15), (.5, .085), (.56, .08), (.56, .064), (.43, .064), (.42, .13), (.395, .175)], 'white', d='z', seg=48, scale=(1.25, 1))
        [bolt((1.25 * .2 * math.cos(q), .2 * math.sin(q), .395), 'z', .007) for q in [PI * k / 6 for k in range(12)]]
    with part('Housing seal', 'Keeps rain and salt out.', (0, 0, 1.35), 3): lathe([(.3752, .18), (.3752, .2), (.3778, .2), (.3778, .18)], 'rubber', d='z', seg=48, scale=(1.25, 1), ch=0)
    with part('Antenna bracket', 'Clamps the antenna on the turning shaft.', (0, 0, 2.05), 2):
        cz(.57, .6, .1, 'white'); bx(-.3, .3, -.06, .06, .6, .635, 'white', .008); bolts((0, 0, .6), 'z', .08, 4, .008); [bx(s * .27 - .02, s * .27 + .02, -.07, .07, .63, .67, 'white', .005) for s in (-1, 1)]
        [prism([(s * .1, .6), (s * .1, .58), (s * .28, .6)], -.004, .004, 'white', 'y') for s in (-1, 1)]
    with part('Slotted waveguide', 'Metal tube with many narrow slots. Each slot sends out a little of the energy, which together make a beam less than one degree wide.', (0, 0, 2.9), 2):
        bx(-1.75, 1.75, -.0, .025, .7, .75, 'brass', .001); [bx(-1.72 + .05 * k, -1.716 + .05 * k, -.0006, 0, .705, .745, 'black', 0) for k in range(70)]; pipe([(0, .012, .7), (0, .012, .62)], .015, 'brass')
        [bx(s * 1.75 - .003, s * 1.75 + .003, -.008, .033, .692, .758, 'brass', .001) for s in (-1, 1)]; [bolt((0 + d, .025, .725), 'y', .004) for d in (-.04, .04)]
    with part('Beam-forming horn', 'Flared metal plates that shape the beam vertically.', (0, -.5, 2.45), 2):
        [prism([(-.01, .727 + s * .028), (-.1, .727 + s * .075), (-.1, .727 + s * .078), (-.01, .727 + s * .031)], -1.76, 1.76, 'alu', 'x', ch=0) for s in (-1, 1)]
        [bx(-1.76, 1.76, -.012, -.006, .727 + s * .031 - .003, .727 + s * .031 + .003, 'alu', 0) for s in (-1, 1)]
    with part('Radome, front half', 'Plastic cover that lets the radar waves through.', (0, -1.1, 2.9), 1):
        prism([(-.02, .66), (-.1, .64), (-.14, .67), (-.15, .727), (-.14, .785), (-.1, .815), (-.02, .8), (-.02, .796), (-.1, .81), (-.135, .782), (-.145, .727), (-.135, .673), (-.1, .645), (-.02, .664)], -1.85, 1.85, 'wplastic', 'x', ch=0)
        decal((0, -.1505, .727), '-y', .9, .06, 'wide:KEEP CLEAR  ROTATING ANTENNA')
    with part('Radome, back half', 'Closes the antenna.', (0, .9, 2.9), 1): prism([(-.02, .66), (.03, .665), (.05, .69), (.05, .77), (.03, .795), (-.02, .8), (-.02, .796), (.028, .791), (.046, .768), (.046, .692), (.028, .669), (-.02, .664)], -1.85, 1.85, 'wplastic', 'x', ch=0)
    with part('End caps', 'Seal both ends of the antenna.', order=1, inst=[(-1.86, 0, 0), (1.86, 0, 0)], exi=lambda i: ((-.6, .6)[i], 0, 2.9)):
        prism([(-.145, .727), (-.135, .672), (-.1, .645), (.028, .667), (.048, .69), (.048, .77), (.028, .793), (-.1, .81), (-.135, .782)], -.012, .012, 'wplastic', 'x')
