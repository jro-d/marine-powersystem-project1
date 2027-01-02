"""The lookout on the bridge wing: the same seafarer, holding binoculars to the eyes with both hands.

blender -b -t 6 --factory-startup -P scripts/blender/people/lookout.py -- <folder with the MakeHuman base files>

Writes public/models/people/lookout.glb (facing +x). The arms, palms and fingers are placed against the barrels, each finger joint until it lies on them."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from figures import *

GRIP, SKIN = .0295, .0105 # radius of a barrel where it is held, and from a finger's bone to the outside of its glove
def along(a, b, t): return np.array(a) + (np.array(b) - np.array(a)) * t

class Hold:
    """One arm whose hand lies round a barrel that runs along `axis` through `at`."""
    def __init__(self, B, s, at, axis):
        self.B, self.s, self.at, self.axis = B, s, np.array(at), unit(axis); self.side = 1 if B.head(f'wrist.{s}')[0] > 0 else -1
    def off(self, p): d = p - self.at; return np.linalg.norm(d - self.axis * (d @ self.axis))
    def joint(self, b, end=False): return self.B.point(b, self.B.tail(b) if end else self.B.head(b))
    def solve(self):
        B, s, k = self.B, self.s, self.side; w, k2, k5, k3 = (B.head(f'{b}.{s}') for b in ('wrist', 'finger2-1', 'finger5-1', 'finger3-1'))
        # The hand at rest, and as it has to be: forefinger towards the face, palm against the outer side of the barrel, fingers up and over it
        L0 = unit((k2 + k5 + k3) / 3 - w); K0 = unit((k2 - k5) - L0 * ((k2 - k5) @ L0)); K1 = unit(self.axis * 1.0); L1 = unit(np.array([-k * .30, 0, .95]) - K1 * (np.array([-k * .30, 0, .95]) @ K1))
        N0 = np.cross(L0, K0); N1 = np.cross(L1, K1); inward = np.array([-k, 0, -.3]); R = np.stack([L1, K1, N1], 1) @ np.stack([L0, K0, N0], 1).T; palm = N1 if N1 @ inward > 0 else -N1
        mid = (k2 + k5 + k3) / 3; goal = self.at - palm * (GRIP + SKIN + .006) - L1 * .012; wrist = goal - R @ (mid - w)
        # Two bones from the shoulder to the wrist, with the elbow down and a little out
        B.turns[f'clavicle.{s}'] = rot([0, 1, 0], -k * 5); B.turns[f'shoulder01.{s}'] = rot([1, 0, 0], 9)
        for _ in range(3):
            a = B.point(f'upperarm01.{s}', B.head(f'upperarm01.{s}')); u, f = np.linalg.norm(B.head(f'lowerarm01.{s}') - B.head(f'upperarm01.{s}')), np.linalg.norm(w - B.head(f'lowerarm01.{s}')); d = wrist - a; D = min(np.linalg.norm(d), (u + f) * .999); d = unit(d)
            c = (u * u + D * D - f * f) / (2 * u * D); h = np.array([k * .55, .12, -1.]); e = unit(h - d * (h @ d)); elbow = a + d * u * c + e * u * math.sqrt(max(0, 1 - c * c))
            B.aim(f'upperarm01.{s}', B.head(f'lowerarm01.{s}') - B.head(f'upperarm01.{s}'), elbow - a); B.turns.pop(f'lowerarm02.{s}', 0); B.aim(f'lowerarm01.{s}', w - B.head(f'lowerarm01.{s}'), wrist - elbow)
        # The forearm turns half of the way with the hand, as its two bones do
        ax = unit(w - B.head(f'lowerarm01.{s}')); P = B.frames()[f'lowerarm02.{s}'][:3, :3]; Q = P.T @ R; v = np.array([Q[2, 1] - Q[1, 2], Q[0, 2] - Q[2, 0], Q[1, 0] - Q[0, 1]]); tw = 2 * math.degrees(math.atan2(v @ ax, 1 + np.trace(Q))); tw = (tw + 180) % 360 - 180
        B.turns[f'lowerarm02.{s}'] = rot(ax, tw * .55); B.turns[f'wrist.{s}'] = B.frames()[f'lowerarm02.{s}'][:3, :3].T @ R
        # Fingers: every joint bends until the end of its bone lies on the barrel
        n = np.cross(L0, K0); bend = np.cross(L0, R.T @ palm)
        for i in range(2, 6):
            for j in (1, 2, 3):
                b = f'finger{i}-{j}.{s}'; best = None
                for q in range(-10, 92, 2):
                    B.turns[b] = rot(bend, q); p = self.joint(b, True); m = (p + self.joint(b)) / 2; r = GRIP + SKIN; cost = abs(self.off(p) - r) + 3 * max(0, r - .001 - self.off(m)) + 3 * max(0, r - .001 - self.off(p)) + q * 3e-6
                    if best is None or cost < best[0]: best = (cost, q)
                B.turns[b] = rot(bend, best[1])
        # The thumb comes round from below
        q = np.zeros(4); T = [f'finger1-{j}.{s}' for j in (1, 2, 3)]; d1 = B.dir(T[0]); ax1, ax2 = unit(np.cross(d1, K0)), K0; want = self.at + self.axis * .012 + unit(np.array([-k * .5, 0, -.85])) * (GRIP + SKIN)
        def put(q): B.turns[T[0]] = rot(ax1, q[0]) @ rot(ax2, q[1]); B.turns[T[1]] = rot(unit(np.cross(B.dir(T[1]), R.T @ unit(self.at - self.joint(T[1])))) , q[2]); B.turns[T[2]] = rot(unit(np.cross(B.dir(T[2]), R.T @ unit(self.at - self.joint(T[2])))), q[3])
        def cost(q):
            put(q); r = GRIP + SKIN + .001; pts = [self.joint(T[1]), (self.joint(T[1]) + self.joint(T[2])) / 2, self.joint(T[2]), (self.joint(T[2]) + self.joint(T[2], True)) / 2, self.joint(T[2], True)]
            return np.linalg.norm(pts[-1] - want) + 4 * sum(max(0, r - self.off(p)) for p in pts) + .00012 * np.abs(q).sum()
        lim = ((-45, 45), (-60, 60), (-10, 45), (-5, 60)); now = cost(q)
        for step in (16, 8, 4, 2, 1):
            go = True
            while go:
                go = False
                for a in range(4):
                    for z in (-step, step):
                        t = q.copy(); t[a] = np.clip(t[a] + z, *lim[a]); c = cost(t)
                        if c < now - 1e-6: q, now, go = t, c, True
        put(q); print('HAND', s, 'thumb', q.tolist(), 'off', round(now, 4), 'knuckles', [round(self.off(self.joint(f'finger{i}-3.{s}', True)) * 1000) for i in range(2, 6)], 'wrist twist', round(tw))

def ring(n, prof, at, axis, mat, k=28):
    """A turned part: (distance along the axis, radius) from its beginning to its end."""
    a = unit(axis); u = unit(np.cross(a, [0, 0, 1])); v = np.cross(a, u); vs = [np.array(at) + a * q + (u * math.cos(2 * PI * j / k) + v * math.sin(2 * PI * j / k)) * r for q, r in prof for j in range(k)]
    o = obj(n, vs, [[i * k + j, i * k + (j + 1) % k, (i + 1) * k + (j + 1) % k, (i + 1) * k + j] for i in range(len(prof) - 1) for j in range(k)], mat); o.data.set_sharp_from_angle(angle=.6); return o
def straight_bands(base):
    """The reflective bands cut out of the cloth once more with flat planes, so that their edges run straight."""
    X = coords(base); faces = [list(q.vertices) for q in base.data.polygons if q.material_index == 1]; top = {v: v for f in faces for v in f}
    def root(i):
        while top[i] != i: top[i] = top[top[i]]; i = top[i]
        return i
    for f in faces: [top.__setitem__(root(v), root(f[0])) for v in f[1:]]
    sets = {}; [sets.setdefault(root(v), []).append(v) for v in top]; T = []
    for l in sets.values():
        if len(l) < 40: continue
        P = X[l]; c = P.mean(0); n = np.linalg.svd(P - c, full_matrices=False)[2][2]; n = np.array([0, 0, 1.]) if np.ptp(P[:, 0]) > .22 else n; t = KDTree(len(P)); [t.insert(V(q), i) for i, q in enumerate(P)]; t.balance()
        o = only(copy(base, 'l bands'), lambda f: abs(float((f.calc_center_median() - V(c)).dot(V(n)))) < .08 and t.find(f.calc_center_median())[2] < .06)
        bm = bmesh.new(); bm.from_mesh(o.data)
        for s in (-1, 1): bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], dist=1e-5, plane_co=c + n * s * .026, plane_no=n * s, clear_outer=True)
        # A sleeve hangs close to the chest: keep only the ring that the band lay on
        rings, seen = [], set()
        for v in bm.verts:
            if v in seen: continue
            g, todo = [], [v]; seen.add(v)
            while todo:
                q = todo.pop(); g.append(q)
                for e in q.link_edges:
                    r = e.other_vert(q)
                    if r not in seen: seen.add(r); todo.append(r)
            rings.append(g)
        good = max(rings, key=lambda g: sum(t.find(q.co)[2] < .004 for q in g)); good = set(good); bmesh.ops.delete(bm, geom=[v for v in bm.verts if v not in good], context='VERTS'); bm.to_mesh(o.data); bm.free(); T.append(o)
    return T
MATS.update(lens=('20384a', .1), strapblack=('1b1d20', .8))

if __name__ == '__main__':
    folder = sys.argv[sys.argv.index('--') + 1]; out = build(folder); B, rule, rigid = parts(out); G0 = B.frames(); name = lambda o: o.name.split('.')[0]; cloth = next(o for o in out if o.name == 'suit'); z = np.concatenate([coords(o) for o in out])[:, 2]; k = HEIGHT / (z.max() - z.min()); low = z.min(); cl = rule(cloth)
    figure, W = [], {}
    def take(o, mat, f=None):
        f = f or rule(o); W[o.name] = cl(coords(o), o) if f is cl else f(coords(o)); o.data.materials.clear(); o.data.materials.append(material(mat)); o.data.polygons.foreach_set('material_index', [0] * len(o.data.polygons)); figure.append(o); return o
    every = lambda *n: [o for o in out if name(o) in n]; one = lambda n: every(n)[0]
    # Suit and bands come from the same cloth with its fine points, so that the edges of the bands stay straight and the suit does not show through
    base = softer(copy(cloth, 'base'), 5); take(shrink(copy(base, 'l suit'), 15000), 'suit', cl)
    for i, b in enumerate(straight_bands(base)): b.name = f'l bands {i}'; take(shrink(out_by(b, .0068 if np.ptp(coords(b)[:, 0]) > .22 else .0042), 1500), 'reflect', cl)
    for n, c in (('collar', 1200), ('cuff', 420)): [take(shrink(copy(o, f'l {n} {i}'), c), 'suit', cl) for i, o in enumerate(every(n))]
    [take(shrink(copy(o, f'l flap {i}'), 130), 'suit', cl) for i, o in enumerate(every('chest flap', 'leg flap', 'chest pocket', 'leg pocket', 'zip cover'))]
    h = one('head'); hc = np.empty(len(h.data.vertices) * 4); h.data.color_attributes['Color'].data.foreach_get('color', hc); dark = hc.reshape(-1, 4)[:, :3].sum(1) < .25; body = rule(h); hairy = lambda f: all(dark[v.index] for v in f.verts) and f.calc_center_median().z > low + 1.5
    take(shrink(only(copy(h, 'l hair'), hairy), 900), 'hair', body); take(shrink(only(copy(h, 'l face'), lambda f: not hairy(f)), 4200), 'skin', body)
    for i, o in enumerate(every('eye')): take(shrink(copy(o, f'l eye {i}'), 120), 'hair', rule(o))
    for i, o in enumerate([o for o in out if o.data.materials[0].name == 'helmet']): take(shrink(copy(o, f'l helmet {i}'), 3000), 'helmet', rule(o))
    for i, o in enumerate(every('chin strap')): take(shrink(copy(o, f'l chin {i}'), 200), 'shoe', rule(o))
    take(shrink(copy(one('gloves'), 'l gloves'), 7000), 'glove', rule(one('gloves')))
    for i, o in enumerate(every('shoe', 'sole')): take(shrink(copy(o, f'l shoe {i}'), 500), 'shoe' if name(o) == 'shoe' else 'sole', rule(o))
    P0 = {o.name: coords(o) for o in figure}
    for n, X in P0.items():
        if n.startswith('l cuff'): # even rings in place of the ragged ones
            R = X.reshape(5, 28, 3); mid = np.median(R, 1, keepdims=True); d = R - mid; r = np.linalg.norm(d, axis=2); r = np.minimum(r, np.median(r, 1, keepdims=True) * 1.12)
            for _ in range(30): r = r * .5 + (np.roll(r, 1, 1) + np.roll(r, -1, 1)) * .25
            P0[n] = (mid + d / np.linalg.norm(d, axis=2, keepdims=True) * r[:, :, None]).reshape(-1, 3)
        if n.startswith('l helmet'): c = np.array([0, X[:, 1].mean(), X[:, 2].min() + .03]); P0[n] = (X - c) @ rot([1, 0, 0], -9).T + c + [0, 0, .008] # tipped back, clear of the fingers
    # Raised arms must not pull at the chest: below the shoulders the trunk follows only the trunk, and the change between them is spread over the cloth
    ARM = np.array([n.startswith(('upperarm', 'lowerarm', 'wrist', 'finger', 'metacarpal')) for n in B.names]); J = lambda b: B.point(b, B.head(b))
    for o in figure:
        n = o.name; w = W[n]
        if n.startswith('l cuff'): left = (P0[n][:, 0].mean() > 0) == (B.head('wrist.L')[0] > 0); W[n] = rigid('lowerarm02.L' if left else 'lowerarm02.R')(P0[n]); continue
        if n.startswith('l collar'): W[n] = rigid('spine01')(P0[n]); continue
        if not n.startswith(('l suit', 'l bands', 'l flap')): continue
        a = w[:, ARM].sum(1); trunk = (a <= .5) & (P0[n][:, 2] < low + 1.34) if n == 'l suit' else np.full(len(w), a.mean() <= .4); w[np.ix_(trunk, ARM)] = 0; w[w.sum(1) < 1e-3, B.names.index('spine01')] = 1; w /= w.sum(1, keepdims=True)
        if n == 'l suit':
            e = np.empty(len(o.data.edges) * 2, int); o.data.edges.foreach_get('vertices', e); e = e.reshape(-1, 2); deg = np.maximum(np.bincount(e.ravel(), minlength=len(w)), 1)[:, None]
            for _ in range(7): q = np.zeros_like(w); np.add.at(q, e[:, 0], w[e[:, 1]]); np.add.at(q, e[:, 1], w[e[:, 0]]); w = w * .5 + q / deg * .5
            T = KDTree(len(w)); [T.insert(V(p), i) for i, p in enumerate(P0[n]) if a[i] > .7 and w[i, ARM].sum() > .85]; T.balance(); smooth = w
        else: w = np.stack([smooth[T.find(V(p))[1]] for p in P0[n]]) if n.startswith('l bands') and a.mean() > .4 else w
        W[n] = w
    # The pose: a wide stand, the head a little down to the eyepieces, and both hands on the barrels
    arms, feet = limbs('stand'); set_pose(B, arms, (.07, -.05), .17, (0, 0)); e = B.posed()[np.unique(np.ravel(B.faces['helper-l-eye']))].mean(0); r = B.posed()[np.unique(np.ravel(B.faces['helper-r-eye']))].mean(0); e = (e + r) / 2; eye = abs(r[0] - e[0]); way = unit([0, -1, .0]); X = .0365
    start = np.array([0, e[1] - .019, e[2] - .002]); at = lambda s, q: start + np.array([s * X, 0, 0]) + way * q
    for s in 'LR': side = 1 if B.head(f'wrist.{s}')[0] > 0 else -1; Hold(B, s, at(side, .088), -way).solve()
    extra = []
    for s in (-1, 1):
        extra += [ring('x barrel', [(.0, .012), (.0, .0195), (.004, .0215), (.02, .0205), (.022, .0185), (.03, .0185), (.034, .0235), (.045, .0285), (.05, GRIP), (.128, GRIP), (.131, .0275), (.136, .0275), (.14, .0325), (.17, .0345), (.172, .0335), (.172, .0305), (.165, .0295)], at(s, 0), way, 'radio'), ring('x lens', [(.164, .0296), (.167, .018), (.168, .0001)], at(s, 0), way, 'lens')]
        for q in (.143, .149, .155): extra.append(ring('x rib', [(q, .0325), (q + .001, .0352), (q + .003, .0352), (q + .004, .0325)], at(s, 0), way, 'radio'))
    for q, l in ((.058, .016), (.122, .016)): extra.append(box('x hinge', start + way * (q + l / 2), (.03, l, .016), 'radio', .003))
    extra.append(ring('x wheel', [(.03, .0001), (.03, .009), (.032, .0105), (.048, .0105), (.05, .009), (.05, .0001)], start + np.array([0, 0, .004]), way, 'radio', 20))
    # Its strap hangs from both sides and goes round the neck under the collar
    nk = B.point('neck01', B.head('neck01'))
    for s in (-1, 1):
        a = at(s, .04) + [s * .024, 0, -.008]; c = np.array([s * .088, nk[1] - .055, nk[2] + .012]); pts = [along(a, c, t) + np.array([s * .012, -.018, -.1]) * math.sin(PI * t) for t in np.linspace(0, 1, 14)]; extra.append(tube('x strap', pts, .0055, 'strapblack', 6, .3, up=(0, 1, 0)))
    G = B.frames(); foot = np.concatenate([rep(P0[o.name], W[o.name], G0, G)[:, 2] for o in figure if o.name.startswith('l shoe')]).min(); group = {}; done = []
    for o in figure + extra:
        q = copy(o, 'c'); X1 = rep(P0[o.name], W[o.name], G0, G) if o in figure else coords(o); q.data.vertices.foreach_set('co', X1.ravel()); q.data.update()
        if o.name.startswith('l suit'): softer(q, 2, .4) # the folds inside the bent elbows
        X1 = (coords(q) - [0, 0, foot]) * k; q.data.vertices.foreach_set('co', np.stack([-X1[:, 1], X1[:, 0], X1[:, 2]], 1).ravel()); q.data.update(); group.setdefault(o.data.materials[0].name, []).append(q)
    for m, l in group.items():
        with bpy.context.temp_override(active_object=l[0], selected_editable_objects=l, selected_objects=l, object=l[0]): bpy.ops.object.join()
        l[0].name = f'lookout-{m}'; done.append(l[0])
        if m in ('suit', 'skin', 'glove'): soft_light(l[0], 1)
    print('LOOKOUT', sum(len(tris(o)) for o in done), 'triangles', {o.name: len(tris(o)) for o in done})
    for o in bpy.context.scene.objects: o.select_set(o in done)
    path = os.path.abspath('public/models/people/lookout.glb'); bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_yup=True, export_animations=False, export_texcoords=False, export_attributes=False, export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=7, export_draco_position_quantization=13, export_draco_normal_quantization=9); print('LOOKOUT', os.path.getsize(path) // 1024, 'kB')
    if '--look' in sys.argv: # pictures for checking
        to = sys.argv[sys.argv.index('--look') + 1]; S = bpy.context.scene
        for o in S.objects: o.hide_render = o not in done
        for n, c in (('suit', '1f3f66'), ('skin', 'c68f6a'), ('helmet', 'f3f5f4'), ('glove', '3b4046'), ('reflect', 'e9efd2')): material(n).node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (*srgb(c), 1)
        S.render.engine = 'CYCLES'; pr = bpy.context.preferences.addons['cycles'].preferences; pr.compute_device_type = 'OPTIX'; pr.get_devices(); [setattr(d, 'use', d.type == 'OPTIX') for d in pr.devices]; S.cycles.device = 'GPU'; S.cycles.samples = 48; S.cycles.use_denoising = True; S.render.resolution_x, S.render.resolution_y = 700, 800
        w = bpy.data.worlds.new('w'); S.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.6, .72, .85, 1); su = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN')); su.data.energy = 3; su.rotation_euler = (.7, .3, .6); S.collection.objects.link(su)
        cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); S.collection.objects.link(cam); S.camera = cam
        for n, p, t, f in (('front', (2.2, .5, 1.75), (.1, 0, 1.45), 85), ('side', (.5, 2.1, 1.65), (.15, 0, 1.45), 85), ('back', (-1.6, 1.6, 2.0), (.05, 0, 1.4), 80), ('whole', (3.4, 1.6, 1.5), (0, 0, .92), 60), ('low', (1.5, -1.5, 1.2), (.15, 0, 1.45), 80)):
            cam.location = p; cam.rotation_euler = (V(t) - V(p)).to_track_quat('-Z', 'Y').to_euler(); cam.data.lens = f; S.render.filepath = os.path.join(to, f'look-{n}.png'); bpy.ops.render.render(write_still=True)
