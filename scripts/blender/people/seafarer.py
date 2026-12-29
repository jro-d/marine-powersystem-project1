"""Draws the seafarer who stands next to large equipment, as public/models/people/seafarer.glb.

blender -b -t 6 --factory-startup -P scripts/blender/people/seafarer.py -- <folder with the MakeHuman base files>

The body comes from the MakeHuman base mesh (CC0, see README). Suit, helmet, gloves and shoes are made here; the folds of the suit come from a cloth simulation."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy, bmesh
from mathutils import Vector as V
from mathutils.bvhtree import BVHTree
from body import *

HEIGHT = 1.78
MATS = {'suit': ('bd7450', .92), 'seam': ('8f452a', .92), 'reflect': ('c9d0d2', .38), 'skin': ('ffffff', .56), 'eye': ('ffffff', .12), 'helmet': ('f1f3f2', .32), 'strap': ('3a4146', .8), 'glove': ('5d666b', .88), 'shoe': ('32373a', .55), 'sole': ('23272a', .85), 'zip': ('8d959a', .4), 'radio': ('2f3437', .5)}
srgb = lambda h: [((int(h[i:i + 2], 16) / 255 + .055) / 1.055) ** 2.4 if int(h[i:i + 2], 16) > 10 else int(h[i:i + 2], 16) / 3294.6 for i in (0, 2, 4)]
def material(n):
    m = bpy.data.materials.get(n)
    if m: return m
    m = bpy.data.materials.new(n); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; c = (*srgb(MATS[n][0]), 1); b.inputs['Base Color'].default_value = c; m.diffuse_color = c; b.inputs['Roughness'].default_value = MATS[n][1]; m.use_backface_culling = False; return m
def obj(n, vs, fs, mats, idx=None):
    me = bpy.data.meshes.new(n); me.from_pydata([tuple(v) for v in vs], [], fs); [me.materials.append(material(m)) for m in ([mats] if isinstance(mats, str) else mats)]
    if idx is not None: me.polygons.foreach_set('material_index', idx)
    me.polygons.foreach_set('use_smooth', [True] * len(me.polygons)); o = bpy.data.objects.new(n, me); bpy.context.scene.collection.objects.link(o); return o
def apply(o):
    dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); o.modifiers.clear(); o.data = me; return o
def subset(faces): u = np.unique(np.concatenate([np.ravel(f) for f in faces])); m = {k: i for i, k in enumerate(u)}; return u, [[m[k] for k in f] for f in faces]
def coords(o): a = np.empty(len(o.data.vertices) * 3); o.data.vertices.foreach_get('co', a); return a.reshape(-1, 3)
def tree(o): return BVHTree.FromPolygons([v.co for v in o.data.vertices], [p.vertices[:] for p in o.data.polygons])
def tube(n, pts, r, mat, k=8, flat=1.0, closed=False, up=(0, 0, 1)):
    P = [V(p) for p in pts]; vs = []; fs = []; m = len(P)
    for i, p in enumerate(P):
        t = ((P[(i + 1) % m] if closed or i < m - 1 else p) - (P[i - 1] if closed or i else p)).normalized(); a = t.cross(V(up)); a = a.normalized() if a.length > 1e-4 else V((1, 0, 0)); b = t.cross(a); vs += [p + a * r * math.cos(2 * PI * j / k) + b * r * flat * math.sin(2 * PI * j / k) for j in range(k)]
    fs = [[i * k + j, i * k + (j + 1) % k, (i + 1) % m * k + (j + 1) % k, (i + 1) % m * k + j] for i in range(m if closed else m - 1) for j in range(k)]
    if not closed: fs += [list(range(k)), [(m - 1) * k + j for j in range(k)]]
    return obj(n, vs, fs, mat)
def box(n, c, s, mat, b=.004):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); [setattr(v, 'co', V([c[i] + v.co[i] * s[i] for i in range(3)])) for v in bm.verts]; bmesh.ops.bevel(bm, geom=list(bm.edges), offset=b, segments=2, affect='EDGES'); me = bpy.data.meshes.new(n); bm.to_mesh(me); bm.free(); me.materials.append(material(mat)); me.polygons.foreach_set('use_smooth', [True] * len(me.polygons)); me.set_sharp_from_angle(angle=.7); o = bpy.data.objects.new(n, me); bpy.context.scene.collection.objects.link(o); return o

SUIT = {}
def suit(B, pose):
    """Boiler suit: the close-fitting helper surface of the base, let out, cut into bands and left to fall over the body."""
    F = B.faces['helper-tights']; u, f = subset(F); P = pose[u]; W = B.W[u]; N = B.names
    share = lambda *keys: W[:, [i for i, n in enumerate(N) if any(n.startswith(k) for k in keys)]].sum(1)
    arm = share('upperarm', 'lowerarm', 'wrist', 'finger', 'metacarpal'); fore = share('lowerarm', 'wrist', 'finger', 'metacarpal'); shin = share('lowerleg', 'foot', 'toe'); leg = share('upperleg', 'lowerleg', 'foot', 'toe'); side = np.sign(P[:, 0])
    o = obj('suit', P, f, ['suit', 'reflect', 'seam']); me = o.data; bm = bmesh.new(); bm.from_mesh(me); lay = bm.faces.layers.int.new('zone'); bm.verts.ensure_lookup_table(); bm.faces.ensure_lookup_table()
    for q in bm.faces: i = [v.index for v in q.verts]; a, l = arm[i].mean(), leg[i].mean(); q[lay] = (1 if a > .5 else 2 if l > .55 else 0) * 10 + (1 if P[i, 0].mean() > 0 else 0)
    J = lambda b: B.point(b, B.head(b))
    def cut(c, n, zones): g = [q for q in bm.faces if q[lay] in zones]; bmesh.ops.bisect_plane(bm, geom=g + list({e for q in g for e in q.edges}) + list({v for q in g for v in q.verts}), dist=1e-5, plane_co=c, plane_no=n)
    bands = []
    def band(c, n, w, zones): n = V(n).normalized(); c = V(c); [cut(c + n * s * w / 2, n, zones) for s in (-1, 1)]; bands.append((c, n, w / 2, zones))
    band((0, 0, 1.235), (0, 0, 1), .05, (0, 1))
    for s in ('L', 'R'):
        a, b, w = J(f'upperarm01.{s}'), J(f'lowerarm01.{s}'), J(f'wrist.{s}'); k = 1 if a[0] > 0 else 0; band(a + (b - a) * .62, b - a, .05, (10 + k,)); kn, an = J(f'lowerleg01.{s}'), J(f'foot.{s}'); band(kn + (an - kn) * .42, an - kn, .05, (20 + k,))
    drop = []
    for s in ('L', 'R'):
        a, w = J(f'lowerarm01.{s}'), J(f'wrist.{s}'); k = 1 if w[0] > 0 else 0; c = a + (w - a) * .97; cut(c, w - a, (10 + k,)); drop.append((c, unit(w - a), 10 + k)); an = J(f'foot.{s}'); c = np.array([an[0], an[1], .066]); cut(c, (0, 0, 1), (20 + k,)); drop.append((c, np.array([0, 0, -1.0]), 20 + k))
    neck = J('neck01'); nc = neck + [0, 0, .012]; nn = unit([0, -.32, 1]); cut(nc, nn, (0, 1)); drop += [(nc, nn, 0), (nc, nn, 1)]
    bmesh.ops.delete(bm, geom=[q for q in bm.faces if any(q[lay] == z and (q.calc_center_median() - V(c)).dot(V(n)) > 0 for c, n, z in drop)], context='FACES')
    for q in bm.faces: c = q.calc_center_median(); q.material_index = 1 if any(q[lay] in z and abs((c - p).dot(n)) < w for p, n, w, z in bands) else 0
    bmesh.ops.triangulate(bm, faces=[q for q in bm.faces if len(q.verts) > 4])
    near = [v for v in bm.verts if not any(abs((v.co - p).dot(n)) < w + 2e-4 and abs((v.co - p).dot(n)) > w - 2e-4 for p, n, w, z in bands)]; bmesh.ops.remove_doubles(bm, verts=near, dist=.0015); bm.to_mesh(me); bm.free()
    m = o.modifiers.new('s', 'SUBSURF'); m.levels = 2; m.render_levels = 2; apply(o); me = o.data
    # Let it out: loose everywhere, close at collar, waist and cuffs, wide at the bottom of the legs
    X = coords(o); nr = np.empty(len(X) * 3); me.vertices.foreach_get('normal', nr); nr = nr.reshape(-1, 3); T = BVHTree.FromPolygons([V(p) for p in P], f); g = np.array([W[list(f[T.find_nearest(V(x))[2]])].mean(0) for x in X]); S = lambda *keys: g[:, [i for i, n in enumerate(N) if any(n.startswith(k) for k in keys)]].sum(1)
    a, fo, l, sh = S('upperarm', 'lowerarm', 'wrist', 'finger', 'metacarpal'), S('lowerarm', 'wrist', 'finger', 'metacarpal'), S('upperleg', 'lowerleg', 'foot', 'toe'), S('lowerleg', 'foot', 'toe'); z = X[:, 2]
    off = .02 * (1 - a) * (1 - l) + .017 * a + .017 * l + .012 * sh + .016 * np.clip((.34 - z) / .28, 0, 1) * l; off -= .013 * np.exp(-((z - 1.03) / .018) ** 2) * (1 - a); wr = np.min([np.linalg.norm(X - J(f'wrist.{s}'), axis=1) for s in 'LR'], 0); off -= .009 * np.exp(-(wr / .045) ** 2) * a
    for _ in range(12): # smooth the direction in which it is let out, so that it does not tear at armpits and crotch
        e = np.empty(len(me.edges) * 2, int); me.edges.foreach_get('vertices', e); e = e.reshape(-1, 2); q = nr.copy(); np.add.at(q, e[:, 0], nr[e[:, 1]]); np.add.at(q, e[:, 1], nr[e[:, 0]]); nr = q / np.linalg.norm(q, axis=1, keepdims=True)
    X = X + nr * off[:, None]; me.vertices.foreach_set('co', X.ravel()); me.update()
    SUIT['W'] = g  # which bones each point follows; its order stays the same through the simulation
    pin = np.zeros(len(X)); pin = np.maximum(pin, np.exp(-((z - 1.03) / .009) ** 2) * (a < .5)); pin = np.maximum(pin, (wr < .035) * (a > .5)); nd = (X - nc) @ nn; pin = np.maximum(pin, np.clip((nd + .045) / .03, 0, 1) * (a < .4)); vg = o.vertex_groups.new(name='pin'); [vg.add([int(i)], float(w), 'REPLACE') for i, w in enumerate(pin) if w > .02]
    return o

def simulate(o, solid, frames=56):
    sc = bpy.context.scene
    for b in solid: b.modifiers.new('c', 'COLLISION'); b.collision.thickness_outer = .004; b.collision.cloth_friction = 12
    m = o.modifiers.new('cloth', 'CLOTH'); c = m.settings; c.quality = 7; c.mass = .28; c.tension_stiffness = c.compression_stiffness = 18; c.shear_stiffness = 7; c.bending_stiffness = .22; c.tension_damping = c.compression_damping = 8; c.shear_damping = 5; c.bending_damping = .6; c.air_damping = 2; c.vertex_group_mass = 'pin'; c.shrink_min = -.12
    m.collision_settings.distance_min = .004; m.collision_settings.collision_quality = 3; m.point_cache.frame_start = 1; m.point_cache.frame_end = frames
    for i in range(1, frames + 1): sc.frame_set(i)
    apply(o); [b.modifiers.clear() for b in solid]; s = o.modifiers.new('sm', 'SMOOTH'); s.factor = .35; s.iterations = 2; return apply(o)

def build(folder):
    bpy.ops.wm.read_factory_settings(use_empty=True); B = Body(folder)
    B.arm('L', 9, 2, 14, -20); B.arm('R', 10, -1, 20, -20); B.leg('L', .115, .0, 0, 7); B.leg('R', .15, .045, .012, 14); B.turns['head'] = rot([0, 0, 1], -7) @ rot([1, 0, 0], 2); B.turns['spine03'] = rot([0, 1, 0], 1.2)
    pose = B.posed(); out = []; J = lambda b: B.point(b, B.head(b))
    bu, bf = subset(B.faces['body']); body = obj('body', pose[bu], bf, 'skin'); shoes = []
    # Safety shoes: sections from heel to toe
    for s in ('L', 'R'):
        a = J(f'foot.{s}'); Rf = B.frames()[f'foot.{s}'][:3, :3]; fd = V(Rf @ np.array([0, -1.0, 0])); fd.z = 0; fd.normalize(); sd = V((-fd.y, fd.x, 0)); toe = 1 if a[0] > 0 else -1; o0 = V((a[0], a[1], 0)) - fd * .083; L = .305; nS, nR = 30, 28
        wd = np.interp(np.linspace(0, 1, nS), [0, .04, .12, .3, .5, .68, .82, .92, .975, 1], [.012, .026, .034, .036, .040, .050, .051, .043, .028, .008]); hg = np.interp(np.linspace(0, 1, nS), [0, .03, .1, .28, .4, .52, .66, .8, .92, .98, 1], [.06, .1, .125, .13, .118, .095, .078, .069, .062, .05, .034]); mid = np.interp(np.linspace(0, 1, nS), [0, .3, .6, 1], [0, .002, -.004, .004]) * toe
        def loft(n, sec, mat):
            vs = []; [vs.extend(sec(i)) for i in range(nS)]; k = len(vs) // nS; fs = [[i * k + j, i * k + (j + 1) % k, (i + 1) * k + (j + 1) % k, (i + 1) * k + j] for i in range(nS - 1) for j in range(k)] + [list(range(k)), [(nS - 1) * k + j for j in range(k)]]; return obj(n, vs, fs, mat)
        at_ = lambda i, x, z: o0 + fd * (L * i / (nS - 1)) + sd * (mid[i] + x) + V((0, 0, z)); lift = lambda i: .012 * max(0, i / (nS - 1) - .78) ** 2 / .0484
        shoes.append(loft('shoe', lambda i: [at_(i, wd[i] * 1.0 * math.copysign(abs(math.cos(t)) ** .72, math.cos(t)), .026 + lift(i) + (hg[i] - .026) * max(0, math.sin(t)) ** .8 - (.006 if math.sin(t) < 0 else 0)) for t in [2 * PI * j / nR for j in range(nR)]], 'shoe'))
        heel = lambda i: .009 if .34 < i / (nS - 1) < .52 else .0
        shoes.append(loft('sole', lambda i: [at_(i, (wd[i] + .0045) * x, z) for x, z in ((-1, .03 + lift(i)), (-1.03, .022 + lift(i)), (-1, heel(i) + .003 + lift(i)), (-.92, heel(i) + lift(i)), (.92, heel(i) + lift(i)), (1, heel(i) + .003 + lift(i)), (1.03, .022 + lift(i)), (1, .03 + lift(i)))], 'sole')); ST = tree(shoes[-2])
        for k in range(5):
            y0 = .4 + .055 * k; P = []
            for j in range(9): q = o0 + fd * (L * y0) + sd * ((-.024 + .006 * j) * 1.0); h = ST.ray_cast(q + V((0, 0, .3)), V((0, 0, -1)), .4)[0]; P.append((h if h else q) + V((0, 0, .002)))
            shoes.append(tube('lace', P, .0024, 'strap', 6))
    out += shoes; cloth = simulate(suit(B, pose), [body, *[o for o in shoes if o.name.startswith('shoe')]]); out.append(cloth); T = tree(cloth); BT = tree(body)

    # Pockets, zip and seams lie on the finished folds
    def patch(n, f, w, h, mat='suit', th=.004, nu=14, nv=16, taper=0):
        """Sewn-on piece: f(u, v) gives the start and direction of a line that looks for the cloth; u, v run from -1 to 1."""
        vs = []; ok = True
        for j in range(nv + 1):
            for i in range(nu + 1):
                u, v = 2 * i / nu - 1, 2 * j / nv - 1; p, d = f(u * w / 2 * (1 - taper * max(0, -v)), v * h / 2); hit = T.ray_cast(V(p), V(d).normalized(), .5); e = min(1 - abs(u), (1 - abs(v)) * h / w) * w / 2; k = .0016 + th * min(1, e / .006) ** .5
                vs.append((hit[0] - V(d).normalized() * k) if hit[0] else (vs[-1] if vs else V(p)))
        P = np.array([tuple(v) for v in vs]).reshape(nv + 1, nu + 1, 3); d0 = P.copy()
        for _ in range(2): P[1:-1, 1:-1] = P[1:-1, 1:-1] * .5 + (P[:-2, 1:-1] + P[2:, 1:-1] + P[1:-1, :-2] + P[1:-1, 2:]) * .125
        k = nu + 1; o = obj(n, P.reshape(-1, 3), [[j * k + i, j * k + i + 1, (j + 1) * k + i + 1, (j + 1) * k + i] for j in range(nv) for i in range(nu)], mat); out.append(o); rim = [P[0, i] for i in range(nu)] + [P[j, nu] for j in range(nv)] + [P[nv, i] for i in range(nu, 0, -1)] + [P[j, 0] for j in range(nv, 0, -1)]; out.append(tube(n + ' seam', rim, .0014, 'seam', 4, closed=True)); return o
    front = lambda x, z: lambda u, v: ((x + u, -.4, z + v), (0, 1, 0))
    for s in (-1, 1):
        patch('chest pocket', front(s * .083, 1.325), .105, .115, taper=.0); patch('chest flap', front(s * .083, 1.372), .112, .036, th=.0065, nv=8)
        c = np.array([s * .16, 0, .72]); patch('leg pocket', lambda u, v, s=s: ((s * .5, -.03 + u * 1, .715 + v), (-s, 0, 0)), .135, .17, taper=.06); patch('leg flap', lambda u, v, s=s: ((s * .5, -.03 + u, .795 + v), (-s, 0, 0)), .142, .05, th=.0065, nv=8)
        patch('back pocket', lambda u, v, s=s: ((s * .078 + u, .4, .905 + v), (0, -1, 0)), .11, .12)
    patch('zip cover', front(0, 1.175), .034, .54, th=.0035, nu=6, nv=60); z = []
    for i in range(70): q = T.ray_cast(V((.0, -.4, 1.445 - .54 * i / 69)), V((0, 1, 0)), .5)[0]; z.append((q[0], q[1] - .0052, q[2])) if q else None
    out.append(tube('zip', z, .0026, 'zip', 6, .5)); out.append(box('zip tab', (z[1][0], z[1][1] - .004, z[1][2] - .012), (.006, .002, .022), 'zip', .0008))
    # Collar: a folded strip round the neck, open at the front
    nk = J('neck01'); ring = []
    for i in range(41):
        a = math.radians(24 + 312 * i / 40); d = V((math.sin(a), -math.cos(a), 0)); lean = -.32 * math.cos(a); c = V(nk) + V((0, 0, .004)); q = [BT.ray_cast(c + V((0, 0, z)) + d * .3, -d, .3)[0] for z in (0, .035)]; r = max((p - c).xy.length if p else .07 for p in q); base = c + d * (r + .012); f = max(0, math.cos(a)); up = V((0, 0, 1)); y = -.0 - .028 * f
        ring.append([base + up * (y - .016) + d * .006, base + up * (y + .014), base + up * (y + .036) + d * .002, base + up * (y + .043) + d * .007, base + up * (y + .034) + d * .014, base + up * (y + .006) + d * (.021 + .004 * f), base + up * (y - .012 - .018 * f) + d * (.026 + .008 * f), base + up * (y - .011 - .018 * f) + d * (.022 + .008 * f), base + up * (y + .006) + d * .016])
    k = len(ring[0]); out.append(obj('collar', [p for r in ring for p in r], [[i * k + j, i * k + j + 1, (i + 1) * k + j + 1, (i + 1) * k + j] for i in range(len(ring) - 1) for j in range(k - 1)], 'suit'))
    m = out[-1].modifiers.new('s', 'SUBSURF'); m.levels = 1; apply(out[-1])
    for s in ('L', 'R'): # cuffs
        w, a = J(f'wrist.{s}'), J(f'lowerarm01.{s}'); d = V(unit(w - a)); c = V(a) + V(w - a) * .955; _, x, y = None, *(lambda t: (t, d.cross(t).normalized()))(d.cross(V((0, 1, 0))).normalized()); L = []
        for j, (h, e) in enumerate(((-.03, .0015), (-.026, .0045), (.012, .005), (.017, .002), (.014, -.003))):
            for i in range(28): q = x * math.cos(2 * PI * i / 28) + y * math.sin(2 * PI * i / 28); hit = T.ray_cast(c + d * min(h, 0) + q * .12, -q, .12)[0]; r = (hit - c - d * min(h, 0)).length if hit and (hit - c).length < .09 else .042; L.append(c + d * h + q * (r + e))
        out.append(obj('cuff', L, [[j * 28 + i, j * 28 + (i + 1) % 28, (j + 1) * 28 + (i + 1) % 28, (j + 1) * 28 + i] for j in range(4) for i in range(28)], 'suit'))

    # Head and neck
    hd = B.names.index('head'); W = B.W; heads = [i for i, n in enumerate(B.names) if n in ('head', 'neck01', 'neck02', 'neck03', 'jaw') or n.split('0')[0] in ('levator', 'oculi', 'orbicularis', 'oris', 'risorius', 'special', 'temporalis', 'tongue') or n.startswith('eye')]
    keep = [f for f in B.faces['body'] if B.rest[f, 2].mean() > 1.452 and abs(B.rest[f, 0]).max() < .1]; u, f = subset(keep); H = obj('head', pose[u], f, 'skin'); at = H.data.attributes.new('rest', 'FLOAT_VECTOR', 'POINT'); at.data.foreach_set('vector', B.rest[u].ravel()); m = H.modifiers.new('s', 'SUBSURF'); m.levels = 1; apply(H)
    R = np.empty(len(H.data.vertices) * 3); H.data.attributes['rest'].data.foreach_get('vector', R); R = R.reshape(-1, 3); ey = B.rest[np.unique(np.ravel(B.faces['helper-l-eye']))]; ec = (ey.max(0) + ey.min(0)) / 2; er = (ey[:, 0].max() - ey[:, 0].min()) / 2; ec = np.array([abs(ec[0]), ec[1], ec[2]]); x, y, z = abs(R[:, 0]), R[:, 1], R[:, 2]
    g = lambda d, w: np.exp(-(d / w) ** 2); st = lambda a, b, t: (lambda q: q * q * (3 - 2 * q))(np.clip((t - a) / (b - a), 0, 1)); lp = B.head('oris05') if 'oris05' in B.bones else ec; mouth = (B.head('oris01')[2] + B.head('oris05')[2]) / 2
    col = np.tile(srgb('cb9877'), (len(R), 1)); mix = lambda c, k: col.__iadd__((np.array(srgb(c)) - col) * np.clip(k, 0, 1)[:, None])
    mix('b06f55', .5 * g(np.hypot(x - .042, z - (ec[2] - .038)), .022) * (y < -.08)); mix('ab6a52', .55 * g(np.hypot(x, z - (ec[2] - .045)), .013) * (y < -.13)); mix('ad6e57', .5 * (x > .073) * st(1.59, 1.6, z))
    mix('9a5a4c', .8 * g(z - mouth, .0085) * st(.029, .02, x) * (y < -.12)); mix('6d4538', .75 * g(z - mouth, .0016) * st(.027, .021, x) * (y < -.115)); mix('8d6552', .34 * st(ec[2] - .035, ec[2] - .06, z) * st(-.03, -.07, y) * st(1.535, 1.55, z) * (1 - g(z - mouth, .007) * (x < .025)))
    arch = ec[2] + .0225 + .0045 * np.sin(np.clip((x - .012) / .036, 0, 1) * PI * .8); mix('35241c', .92 * st(.0052, .0022, abs(z - arch)) * st(.009, .014, x) * st(.053, .045, x) * (y < -.09)); de = np.linalg.norm(np.stack([x, y, z], 1) - ec, axis=1); mix('4a2f26', .8 * st(er + .0032, er + .0008, de) * st(-.002, .004, z - ec[2]) * (y < ec[1])); mix('94604e', .35 * g(de - er - .004, .004) * (z < ec[2]))
    hair = np.maximum(st(-.052, -.044, y - .0 * z) * st(1.592, 1.606, z + .22 * np.clip(y + .03, -1, .03)), st(ec[2] + .062, ec[2] + .072, z)) * (1 - st(.0755, .078, x) * (z < ec[2] + .03) * (z > ec[2] - .05) * (y < .02)); mix('2b211d', .96 * hair)
    X = coords(H); nr = np.empty(len(X) * 3); H.data.vertices.foreach_get('normal', nr); X += nr.reshape(-1, 3) * (.0028 * hair)[:, None]; H.data.vertices.foreach_set('co', X.ravel())
    def paint(o, c): q = o.data.color_attributes.new('Color', 'FLOAT_COLOR', 'POINT'); q.data.foreach_set('color', np.concatenate([c, np.ones((len(c), 1))], 1).ravel()); o.data.color_attributes.active_color = q
    paint(H, col); out.append(H); G = B.frames()['head']; HT = tree(H); on = lambda p: V((G @ np.append(p, 1))[:3])
    for s in (-1, 1): # eyes: rings round the line of sight, so that iris and pupil are round
        c = np.array([s * ec[0], ec[1], ec[2]]); rr = er * .985; vs = []; cs = []; n = 28; A = [0, .1, .17, .175, .3, .42, .435, .47, .7, 1.0, 1.4, 2.0]
        for a in A:
            for j in range(n): t = 2 * PI * j / n; vs.append(on(c + rr * np.array([math.sin(a) * math.cos(t), -math.cos(a), math.sin(a) * math.sin(t)]))); cs.append(srgb('0c0a0a') if a < .173 else srgb('5a3d28') if a < .3 else srgb('4b3222') if a < .43 else srgb('2c2220') if a < .44 else srgb('e4ddd6') if a < 1.2 else srgb('c99b8c'))
        o = obj('eye', vs, [[i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j] for i in range(len(A) - 1) for j in range(n)], 'eye'); paint(o, np.array(cs)); out.append(o)

    # Helmet, in the frame of the head
    hc = np.array([0, -.040, ec[2] + .036]); ax, ay, hz = .107, .131, .125; vs = []; nT, nP = 72, 18
    def shell(t, p, e=0): # t round the head from the front, p from the rim (0) to the top (1)
        c, s = math.cos(p * PI / 2), math.sin(p * PI / 2); c = c ** .72; q = np.array([ax * math.sin(t) * c, -ay * math.cos(t) * c, hz * s ** .95]); rib = sum(.0045 * math.exp(-((q[0] - o) / .0075) ** 2) for o in (-.034, 0, .034)) * st(.42, .62, np.array([p]))[0]; q = q * (1 + (rib + e) / np.linalg.norm(q)); return q
    tilt = rot([1, 0, 0], -5); put = lambda q: on(hc + tilt @ q)
    for i in range(nP + 1): vs += [put(shell(2 * PI * j / nT, i / nP)) for j in range(nT)]
    fs = [[i * nT + j, i * nT + (j + 1) % nT, (i + 1) * nT + (j + 1) % nT, (i + 1) * nT + j] for i in range(nP) for j in range(nT)]; prof = ((.0, 0), (.006, -.003), (.011, -.006), (.012, -.0085), (.009, -.0095), (-.003, -.007)); b = len(vs)
    for k, (r, dz) in enumerate(prof):
        for j in range(nT): t = 2 * PI * j / nT; pk = max(0, math.cos(t)) ** 2.2; e = np.array([math.sin(t) * ax, -math.cos(t) * ay, 0]); w = 0 if k == 0 else 1; o = r + (.036 * pk * min(1, r / .011) if r > 0 else 0); n = unit([math.sin(t) / ax, -math.cos(t) / ay, 0]); vs.append(put(e + n * o + [0, 0, dz - .012 * pk * max(0, r) / .012]))
    fs += [[b + k * nT + j, b + k * nT + (j + 1) % nT, b + (k + 1) * nT + (j + 1) % nT, b + (k + 1) * nT + j] for k in range(len(prof) - 1) for j in range(nT)]; out.append(obj('helmet', vs, fs, 'helmet')); m = out[-1].modifiers.new('w', 'WELD'); m.merge_threshold = 1e-4; apply(out[-1])
    band = [put(np.array([.094 * math.sin(2 * PI * j / 48), -.112 * math.cos(2 * PI * j / 48), -.006])) for j in range(48)]; out.append(tube('head band', band, .0026, 'strap', 8, 4.0, True))
    for s in (-1, 1): # chin strap: laid on the skin
        pts = [np.array(q) for q in ((s * .083, -.058, ec[2] + .03), (s * .081, -.072, ec[2] - .012), (s * .074, -.082, ec[2] - .05), (s * .052, -.092, ec[2] - .085), (s * .02, -.1, ec[2] - .103), (0, -.101, ec[2] - .105))]; P = []
        for a, c in zip(pts, pts[1:]):
            for i in range(7): q = on(a + (c - a) * i / 7); h = HT.find_nearest(q); P.append(h[0] + h[1] * .0022 if h[0] is not None and (h[0] - q).length < .03 else q)
        for _ in range(3): P = [P[0]] + [(P[i - 1] + P[i] * 2 + P[i + 1]) / 4 for i in range(1, len(P) - 1)] + [P[-1]]
        out.append(tube('chin strap', P, .0062, 'strap', 8, .2, up=(s, -.15, 0)))

    # Gloves
    hands = [i for i, n in enumerate(B.names) if n.startswith(('wrist', 'finger', 'metacarpal'))]; hw = W[:, hands].sum(1); far = [i for i, n in enumerate(B.names) if n.startswith('lowerarm02')]; fw = W[:, far].sum(1); keep = [f for f in B.faces['body'] if (hw[f] + fw[f]).mean() > .62 and min(np.linalg.norm(pose[f].mean(0) - J(f'wrist.{s}')) for s in 'LR') < .2 and min(np.linalg.norm(pose[f].mean(0) - J(f'lowerarm01.{s}')) for s in 'LR') > .17]
    u, f = subset(keep); o = obj('gloves', pose[u], f, 'glove'); s = o.modifiers.new('sm', 'SMOOTH'); s.iterations = 3; s.factor = .4; m = o.modifiers.new('s', 'SUBSURF'); m.levels = 1; d = o.modifiers.new('d', 'DISPLACE'); d.strength = .0032; d.mid_level = 0; out.append(apply(o))

    # Radio clipped to the chest pocket
    q = T.ray_cast(V((.083, -.4, 1.365)), V((0, 1, 0)), .5)[0]; c = q + V((0, -.021, .012)); out.append(box('radio', c, (.054, .028, .105), 'radio', .005)); out.append(tube('aerial', [c + V((-.016, .002, .05)), c + V((-.016, .002, .155))], .0048, 'radio', 10)); out.append(tube('knob', [c + V((.014, .0, .05)), c + V((.014, .0, .066))], .0065, 'strap', 12)); out.append(box('radio screen', c + V((0, -.0142, .028)), (.034, .0016, .018), 'zip', .0005)); [out.append(box('grille', c + V((0, -.0142, -.006 - .007 * i)), (.036, .0014, .002), 'strap', .0004)) for i in range(5)]
    SUIT.update(B=B, pose=pose); bpy.data.objects.remove(body); return out

def export(out, path, keep):
    """One mesh per material, scaled to the height of the man with his helmet and shoes on, feet at z = 0 round the origin."""
    n = {}; [n.setdefault(o.data.materials[0].name if len(o.data.materials) == 1 else 'suit', []).append(o) for o in out]
    for o in out:
        if o.name.startswith('suit') and keep < 1: m = o.modifiers.new('d', 'DECIMATE'); m.ratio = keep; apply(o)
    P = np.concatenate([coords(o) for o in out]); lo, hi = P.min(0), P.max(0); k = HEIGHT / (hi[2] - lo[2]); c = np.array([0, -.03, lo[2]]); objs = []
    for m, l in n.items():
        with bpy.context.temp_override(active_object=l[0], selected_editable_objects=l, selected_objects=l, object=l[0]): bpy.ops.object.join()
        o = l[0]; o.name = m; X = (coords(o) - c) * k; o.data.vertices.foreach_set('co', X.ravel()); o.data.update(); objs.append(o)
    os.makedirs(os.path.dirname(path), exist_ok=True); bpy.ops.object.select_all(action='DESELECT') if bpy.context.view_layer.objects.active else None; [o.select_set(True) for o in objs]
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_yup=True, export_animations=False, export_texcoords=False, export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=7, export_draco_position_quantization=14, export_draco_normal_quantization=10, export_draco_color_quantization=10)
    t = sum(len(p.vertices) - 2 for o in objs for p in o.data.polygons); print(f'SEAFARER {t} triangles, {os.path.getsize(path) // 1024} kB'); return objs

if __name__ == '__main__':
    a = sys.argv[sys.argv.index('--') + 1:]; objs = export(build(a[0]), os.path.abspath('public/models/people/seafarer.glb'), 1)
    if len(a) > 1: bpy.ops.wm.save_as_mainfile(filepath=a[1])
