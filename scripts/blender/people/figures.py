"""The same seafarer in other poses: light people for the ship, and the shapes that fill the suits in the equipment viewer.

blender -b -t 6 --factory-startup -P scripts/blender/people/figures.py -- <folder with the MakeHuman base files>

Writes public/models/people/crew.glb (one mesh per pose and material, facing +x, about 9 000 triangles each) and scripts/blender/people/figures.npz (read by equipment/figure.py)."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from seafarer import *
from mathutils.kdtree import KDTree

MATS.update(hair=('2b211d', .8), jacket=('ff6a13', .8), jacketstrap=('24282b', .8), jacketband=('e9efd2', .4), air=('f0c419', .4), airstrap=('24282b', .8), mask=('1b1e21', .4))

# Shoulder, elbow and wrist of each arm (left, right) and the feet, as directions: forward, up, outward
def limbs(pose):
    rest = [((-.02, -.25, .075), (.12, -.3, .0))] * 2
    if pose == 'stepA': return [((.06, -.25, .06), (.16, -.31, .0)), ((-.1, -.25, .06), (.06, -.31, .0))], (-.24, .24)
    if pose == 'stepB': return [((-.1, -.25, .06), (.06, -.31, .0)), ((.06, -.25, .06), (.16, -.31, .0))], (.24, -.24)
    if pose == 'hose': return [((.03, -.25, .1), (.33, -.03, -.14)), ((.03, -.25, .1), (.33, -.03, -.14))], (-.2, .2)
    if pose == 'lookout': return [((.18, -.13, .16), (.03, .3, -.24))] * 2, (.03, -.03)
    if pose == 'radio': return [rest[0], ((.04, -.25, .11), (.17, .25, -.13))], (-.06, .06)
    if pose == 'wave': return [rest[0], ((.03, .06, .24), (.05, .32, .05))], (.03, -.03)
    return rest, (.03, -.03)
def set_pose(B, arms, feet, wide=.125, turn_=(0, 0)):
    B.turns = {}
    for i, s in enumerate('LR'):
        B.arm(s, 9, 2, 14, -20); k = 1 if B.head(f'wrist.{s}')[0] > 0 else -1; world = lambda d: np.array([k * d[2], -d[0], d[1]]); up, lo = (world(d) for d in arms[i])
        a = B.head(f'lowerarm01.{s}') - B.head(f'upperarm01.{s}'); high = np.clip((unit(up)[2] + .75) / 1.5, 0, 1); B.turns[f'clavicle.{s}'] = turn(a, up, .08 + .1 * high); B.turns[f'shoulder01.{s}'] = turn(a, up, .17 + .1 * high); B.aim(f'upperarm01.{s}', a, up); f = B.head(f'wrist.{s}') - B.head(f'lowerarm01.{s}'); B.aim(f'lowerarm01.{s}', f, lo)
        step = feet[i]; B.leg(s, wide, step, .012 if abs(step) < .1 else .02, 8)
    B.turns['head'] = rot([0, 0, 1], turn_[0]) @ rot([1, 0, 0], turn_[1])

def parts(out):
    """Every object with its points, and for each point the share of every bone."""
    B, pose = SUIT['B'], SUIT['pose']; N = B.names; cloth = next(o for o in out if o.name == 'suit'); bu = np.unique(np.concatenate([np.ravel(f) for f in B.faces['body']]))
    def nearest(P, W):
        t = KDTree(len(P)); [t.insert(V(p), i) for i, p in enumerate(P)]; t.balance(); return lambda X: W[[t.find(V(x))[1] for x in X]]
    # Sleeves and gloves hang against the hips, so points of an arm only look for others of an arm
    ARM = [i for i, n in enumerate(N) if n.startswith(('upperarm', 'lowerarm', 'wrist', 'finger', 'metacarpal'))]; ca = SUIT['W'][:, ARM].sum(1); g = cloth.vertex_groups.new(name='arm'); [g.add([i], float(w), 'REPLACE') for i, w in enumerate(ca)]; C = coords(cloth); hands = bu[B.W[bu][:, ARM].sum(1) > .5]
    sleeve, trunk = nearest(C[ca > .5], SUIT['W'][ca > .5]), nearest(C[ca <= .5], SUIT['W'][ca <= .5])
    def on_cloth(X, o=None):
        g = o.vertex_groups.get('arm') if o else None; a = np.array([sum(q.weight for q in v.groups if q.group == g.index) for v in o.data.vertices]) > .5 if g else np.full(len(X), bool(o) and 'cuff' in o.name); W = np.zeros((len(X), len(N)), np.float32)
        if o and 'bands' in o.name: # each loose band goes with one limb as a whole
            top = list(range(len(X)))
            def root(i):
                while top[i] != i: top[i] = top[top[i]]; i = top[i]
                return i
            for e in o.data.edges: top[root(e.vertices[0])] = root(e.vertices[1])
            k = np.array([root(i) for i in range(len(X))]); a = np.array([a[k == j].mean() > .5 for j in k])
        if a.any(): W[a] = sleeve(X[a])
        if (~a).any(): W[~a] = trunk(X[~a])
        return W
    by = {'cloth': on_cloth, 'body': nearest(pose[bu], B.W[bu]), 'hand': nearest(pose[hands], B.W[hands])}
    def rigid(b): w = np.zeros(len(N), np.float32); w[N.index(b)] = 1; return lambda X: np.tile(w, (len(X), 1))
    def rule(o):
        n = o.name.split('.')[0]
        if n in ('shoe', 'sole', 'lace'): left = (coords(o)[:, 0].mean() > 0) == (B.head('foot.L')[0] > 0); return rigid('foot.L' if left else 'foot.R')
        if n in ('eye', 'helmet', 'head band', 'chin strap', 'peak', 'ridge') or o.data.materials[0].name in ('helmet', 'strap') and coords(o)[:, 2].min() > 1.4: return rigid('head')
        return by['hand'] if n == 'gloves' else by['body'] if n in ('head', 'body') else by['cloth']
    return B, rule, rigid
def shrink(o, faces, weld=0):
    """Fewer triangles."""
    n = sum(len(p.vertices) - 2 for p in o.data.polygons)
    if n > faces: m = o.modifiers.new('d', 'DECIMATE'); m.ratio = faces / n; m.use_collapse_triangulate = True; apply(o)
    return o
def copy(o, name): q = o.copy(); q.data = o.data.copy(); q.name = name; bpy.context.scene.collection.objects.link(q); return q
def only(o, keep):
    bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.delete(bm, geom=[f for f in bm.faces if not keep(f)], context='FACES'); bm.to_mesh(o.data); bm.free(); return o
def softer(o, n, k=.5):
    """Round off the small creases, which a light figure is too coarse to show well."""
    X = coords(o); e = np.empty(len(o.data.edges) * 2, int); o.data.edges.foreach_get('vertices', e); e = e.reshape(-1, 2); deg = np.maximum(np.bincount(e.ravel(), minlength=len(X)), 1)[:, None]
    for _ in range(n): q = np.zeros_like(X); np.add.at(q, e[:, 0], X[e[:, 1]]); np.add.at(q, e[:, 1], X[e[:, 0]]); X = X * (1 - k) + q / deg * k
    o.data.vertices.foreach_set('co', X.ravel()); o.data.update(); return o
def soft_light(o, n=2):
    """Let neighbouring points share their normals, so that light runs smoothly over the large faces."""
    m = o.data; N = np.empty(len(m.vertices) * 3); m.vertices.foreach_get('normal', N); N = N.reshape(-1, 3); e = np.empty(len(m.edges) * 2, int); m.edges.foreach_get('vertices', e); e = e.reshape(-1, 2)
    for _ in range(n): q = N.copy(); np.add.at(q, e[:, 0], N[e[:, 1]]); np.add.at(q, e[:, 1], N[e[:, 0]]); N = q / np.maximum(np.linalg.norm(q, axis=1, keepdims=True), 1e-9)
    m.polygons.foreach_set('use_smooth', [True] * len(m.polygons)); m.normals_split_custom_set_from_vertices(N.tolist())
def out_by(o, d): nr = np.empty(len(o.data.vertices) * 3); o.data.vertices.foreach_get('normal', nr); o.data.vertices.foreach_set('co', (coords(o) + nr.reshape(-1, 3) * d).ravel()); o.data.update(); return o
def tris(o): o.data.calc_loop_triangles(); t = np.empty(len(o.data.loop_triangles) * 3, int); o.data.loop_triangles.foreach_get('vertices', t); return t.reshape(-1, 3)
def rep(P, W, G0, G1): A = np.stack([G1[n] @ np.linalg.inv(G0[n]) for n in SUIT['B'].names]); H = np.concatenate([P, np.ones((len(P), 1))], 1); return np.einsum('ij,jkl,il->ik', W, A, H)[:, :3]

if __name__ == '__main__':
    folder = sys.argv[sys.argv.index('--') + 1]; out = build(folder); B, rule, rigid = parts(out); G0 = B.frames(); name = lambda o: o.name.split('.')[0]; cloth = next(o for o in out if o.name == 'suit'); z = np.concatenate([coords(o) for o in out])[:, 2]; k = HEIGHT / (z.max() - z.min()); low = z.min()
    one = lambda n: next(o for o in out if name(o) == n); every = lambda *n: [o for o in out if name(o) in n]
    def join(l, n):
        l = [copy(o, n) for o in l]
        with bpy.context.temp_override(active_object=l[0], selected_editable_objects=l, selected_objects=l, object=l[0]): bpy.ops.object.join()
        return l[0]
    # ---- the light crew: suit, bands, head, helmet, gloves, shoes
    light = []; W = {}; cl = rule(cloth)
    def take(o, mat, f=None): f = f or rule(o); W[o.name] = cl(coords(o), o) if f is cl else f(coords(o)); o.data.materials.clear(); o.data.materials.append(material(mat)); o.data.polygons.foreach_set('material_index', [0] * len(o.data.polygons)); light.append(o); return o
    s = softer(copy(cloth, 'l suit'), 6); take(shrink(s, 3600), 'suit', cl)
    b = only(softer(copy(cloth, 'l bands'), 6), lambda f: f.material_index == 1); take(shrink(out_by(b, .0035), 900), 'reflect', cl)
    for n, c in (('collar', 260), ('cuff', 120)): [take(shrink(copy(o, f'l {n} {i}'), c), 'suit', cl) for i, o in enumerate(every(n))]
    fl = [o for o in out if name(o) in ('chest flap', 'leg flap', 'chest pocket', 'leg pocket')]; [take(shrink(copy(o, f'l flap {i}'), 36), 'suit', cl) for i, o in enumerate(fl)]
    h = one('head'); hc = np.empty(len(h.data.vertices) * 4); h.data.color_attributes['Color'].data.foreach_get('color', hc); dark = hc.reshape(-1, 4)[:, :3].sum(1) < .25; body = rule(h)
    hair = only(copy(h, 'l hair'), lambda f: all(dark[v.index] for v in f.verts) and f.calc_center_median().z > low + 1.5); face = only(copy(h, 'l face'), lambda f: not all(dark[v.index] for v in f.verts) or f.calc_center_median().z <= low + 1.5); take(shrink(hair, 300), 'hair', body); take(shrink(face, 1500), 'skin', body)
    for i, o in enumerate(every('eye')): take(shrink(copy(o, f'l eye {i}'), 60), 'hair', rule(o))
    for i, o in enumerate([o for o in out if o.data.materials[0].name == 'helmet']): take(shrink(copy(o, f'l helmet {i}'), 700), 'helmet', rule(o))
    take(shrink(copy(one('gloves'), 'l gloves'), 1500), 'glove', rule(one('gloves')))
    for i, o in enumerate(every('shoe', 'sole')): take(shrink(copy(o, f'l shoe {i}'), 190), 'shoe' if name(o) == 'shoe' else 'sole', rule(o))
    # Worn on top: a lifejacket, and an air set with its mask
    X = coords(cloth); tr = X[(abs(X[:, 0]) < .13) & (abs(X[:, 2] - low - 1.27) < .1)]; fr, back = tr[:, 1].min(), tr[:, 1].max(); chest = rigid('spine01'); nk = (B.frames()['neck01'] @ np.append(B.head('neck01'), 1))[:3]
    for s_ in (-1, 1): take(box(f'l foam {s_}', (s_ * .088, fr - .036, low + 1.25), (.162, .085, .37), 'jacket', .018), 'jacket', chest); [take(box(f'l tape {s_} {q}', (s_ * .088, fr - .0785, low + q), (.13, .006, .045), 'jacketband', .002), 'jacketband', chest) for q in (1.17, 1.35)]
    take(box('l back', (0, back + .012, low + 1.27), (.27, .045, .3), 'jacket', .02), 'jacket', chest); take(tube('l collar j', [(s_ * .1, nk[1] - .1, low + 1.42) if a is None else (.125 * math.sin(a), nk[1] + .015 - .115 * math.cos(a), low + 1.47 + .02 * (1 - math.cos(a))) for s_, a in [(1, None)] + [(0, math.radians(50 + 26 * q)) for q in range(11)] + [(-1, None)]], .045, 'jacket', 10, .75), 'jacket', chest)
    ring = [(.215 * math.sin(2 * PI * q / 28), (fr + back) / 2 - (back - fr + .1) / 2 * math.cos(2 * PI * q / 28) - .012, low + 1.12) for q in range(28)]; take(tube('l belt', ring, .02, 'airstrap', 6, .25, True, (1, 0, 0)), 'jacketstrap', chest)
    def lathe(n, prof, c, mat): vs = [(c[0] + r * math.cos(2 * PI * j / 18), c[1] + r * math.sin(2 * PI * j / 18), c[2] + q) for q, r in prof for j in range(18)]; return obj(n, vs, [[i * 18 + j, i * 18 + (j + 1) % 18, (i + 1) * 18 + (j + 1) % 18, (i + 1) * 18 + j] for i in range(len(prof) - 1) for j in range(18)], mat)
    take(lathe('l bottle', [(0, 0), (.0, .03), (.03, .07), (.44, .07), (.49, .045), (.51, .02), (.53, .02), (.53, 0)], (0, back + .1, low + .98), 'air'), 'air', chest); take(box('l plate', (0, back + .018, low + 1.24), (.22, .025, .5), 'strap', .01), 'airstrap', chest)
    st = only(softer(copy(cloth, 'l straps'), 6), lambda f: abs(abs(f.calc_center_median().x) - .1) < .024 and low + 1.12 < f.calc_center_median().z); take(shrink(out_by(st, .012), 300), 'airstrap', cl)
    hc = coords(face); fr = hc[hc[:, 1].argmin()]; mk = only(copy(h, 'l mask'), lambda f: f.calc_center_median().y < fr[1] + .062 and fr[2] - .062 < f.calc_center_median().z < fr[2] + .062); mk.modifiers.new('s', 'SMOOTH').iterations = 25; apply(mk); take(shrink(out_by(mk, .017), 260), 'mask', rule(h)); take(lathe('l valve', [(-.03, 0), (-.03, .024), (.03, .024), (.03, 0)], (0, fr[1] - .03, fr[2] - .045), 'mask'), 'mask', rule(one('eye')))
    P0 = {o.name: coords(o) for o in light}; done = []; hand = lambda s, G: (G[f'finger3-1.{s}'] @ np.append(B.tail(f'finger3-1.{s}'), 1))[:3]
    right = 'L' if B.head('wrist.L')[0] < 0 else 'R'; order = ('R', 'L') if right == 'L' else ('L', 'R')
    for p in ('stand', 'stepA', 'stepB', 'hose', 'radio', 'wave', 'lookout'):
        arms, feet = limbs(p); arms, feet = (arms, feet) if order[0] == 'L' else (arms[::-1], feet[::-1]); set_pose(B, arms, feet, turn_={'wave': (-8, 0), 'radio': (6, 2), 'hose': (0, 6)}.get(p, (0, 0)))
        if p == 'lookout': # bring the hands to the binoculars
            e = B.posed()[np.unique(np.ravel(B.faces['helper-l-eye']))].mean(0)
            for _ in range(8):
                G = B.frames(); arms = [list(map(list, a)) for a in arms]
                for i, s in enumerate('LR'):
                    side = 1 if B.head(f'wrist.{s}')[0] > 0 else -1; d = np.array([side * .062, e[1] - .085, e[2] - .012]) - hand(s, G); q = np.array([-d[1], d[2], side * d[0]]) * .6; arms[i] = [np.array(arms[i][0]) + q * .25, np.array(arms[i][1]) + q]
                set_pose(B, arms, feet)
        G = B.frames(); group = {}; shoes = np.concatenate([rep(P0[o.name], W[o.name], G0, G)[:, 2] for o in light if o.name.startswith('l shoe')]); foot = shoes.min()
        extra = []
        if p == 'radio': c = V(hand(right, G)) + V((.0, -.02, .02)); extra = [box('x radio', c, (.05, .03, .13), 'radio', .005), tube('x aerial', [c + V((0, 0, .06)), c + V((0, 0, .2))], .006, 'radio', 6)]
        if p == 'lookout': e = B.posed()[np.unique(np.ravel(B.faces['helper-l-eye']))].mean(0); extra = [tube('x glass', [(s * .034, e[1] - .02, e[2]), (s * .034, e[1] - .075, e[2]), (s * .036, e[1] - .15, e[2])], .024, 'radio', 12) for s in (-1, 1)] + [box('x bridge', (0, e[1] - .07, e[2]), (.05, .06, .02), 'radio', .004)]
        for o in light + extra:
            q = copy(o, 'c'); X = rep(P0[o.name], W[o.name], G0, G) if o in light else coords(o); X = (X - [0, 0, foot]) * k; q.data.vertices.foreach_set('co', np.stack([-X[:, 1], X[:, 0], X[:, 2]], 1).ravel()); q.data.update(); group.setdefault(o.data.materials[0].name, []).append(q)
        for o in extra: bpy.data.objects.remove(o)
        for m, l in group.items():
            with bpy.context.temp_override(active_object=l[0], selected_editable_objects=l, selected_objects=l, object=l[0]): bpy.ops.object.join()
            l[0].name = f'{p}-{m}'; done.append(l[0])
            if m in ('suit', 'skin', 'glove', 'reflect'): soft_light(l[0])
        print('CREW', p, sum(len(tris(l[0])) for m, l in group.items() if m not in ('jacket', 'jacketband', 'jacketstrap', 'air', 'airstrap', 'mask')), 'triangles')
    for o in bpy.context.scene.objects: o.select_set(o in done)
    path = os.path.abspath('public/models/people/crew.glb'); bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_yup=True, export_animations=False, export_texcoords=False, export_attributes=False, export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=7, export_draco_position_quantization=12, export_draco_normal_quantization=8); print('CREW', os.path.getsize(path) // 1024, 'kB')
    # ---- shapes for the suits of the equipment viewer: metres, facing -y, soles at z = 0
    A = {}; suit_ = shrink(copy(cloth, 'v suit'), 11000); glove = shrink(copy(one('gloves'), 'v glove'), 5000); shoe = join(every('shoe', 'sole'), 'v shoe'); bm = bmesh.new(); u, f = subset(B.faces['body']); skin = obj('v body', SUIT['pose'][u], f, 'skin'); skin = shrink(skin, 14000)
    keys = {'suit': (suit_, cl), 'glove': (glove, rule(one('gloves'))), 'shoe': (shoe, None), 'body': (skin, rule(one('head')))}; w = {}
    for n, (o, f) in keys.items(): X = coords(o); w[n] = cl(X, o) if f is cl else f(X) if f else np.where(((X[:, 0] > 0) == (B.head('foot.L')[0] > 0))[:, None], rule(every('shoe')[0])(X[:1]) if (coords(every('shoe')[0])[:, 0].mean() > 0) == (B.head('foot.L')[0] > 0) else rule(every('shoe')[1])(X[:1]), rule(every('shoe')[1])(X[:1]) if (coords(every('shoe')[0])[:, 0].mean() > 0) == (B.head('foot.L')[0] > 0) else rule(every('shoe')[0])(X[:1])); A[n + '_f'] = tris(o).astype(np.uint16)
    share = lambda n, *q: w[n][:, [i for i, b in enumerate(B.names) if b.startswith(q)]].sum(1); A['suit_arm'] = (share('suit', 'upperarm', 'lowerarm', 'wrist', 'finger', 'metacarpal') * 255).astype(np.uint8); A['body_arm'] = (share('body', 'upperarm', 'lowerarm', 'wrist', 'finger', 'metacarpal') * 255).astype(np.uint8)
    wide = lambda d: [((-.02, -.25, d), (.1, -.24, d * .55))] * 2
    reach = [((.03, -.18, .17), (.02, -.05, .24)), ((.0, -.26, .08), (.05, -.25, .02))]
    for n, (arms, feet) in {'arc': (wide(.14), (0, 0)), 'fire': (wide(.13), (0, 0)), 'wet': (wide(.2), (0, 0)), 'shock': (reach if order[0] == 'R' else reach, (0, 0))}.items():
        if n == 'shock': arms = arms if right == 'L' else arms[::-1]
        set_pose(B, arms, feet, .125); G = B.frames(); foot = rep(coords(shoe), w['shoe'], G0, G)[:, 2].min()
        for m, (o, _) in keys.items():
            if (m == 'body') != (n == 'shock') and m != 'shoe': continue
            X = (rep(coords(o), w[m], G0, G) - [0, 0, foot]) * k; A[f'{n}_{m}'] = np.round(X * 10000).astype(np.int16)
        A[n + '_at'] = np.array([(np.append((G[b] @ np.append(B.head(b), 1))[:3] - [0, 0, foot], 0) * k)[:3] for b in ('upperarm01.' + right, 'lowerarm01.' + right, 'wrist.' + right, 'upperarm01.' + order[0 if order[0] != right else 1], 'lowerarm01.' + order[0 if order[0] != right else 1], 'wrist.' + order[0 if order[0] != right else 1], 'foot.L', 'foot.R', 'head', 'neck01')], np.float32)
    path = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'figures.npz'); np.savez_compressed(path, **A); print('FIGURES', os.path.getsize(path) // 1024, 'kB', {n: a.shape for n, a in A.items()})
    for n in ('arc', 'fire', 'wet', 'shock'): print(n, np.round(A[n + '_at'], 3).tolist(), [(m, (A[f'{n}_{m}'].min(0) / 1e4).round(3).tolist(), (A[f'{n}_{m}'].max(0) / 1e4).round(3).tolist()) for m in keys if f'{n}_{m}' in A])
