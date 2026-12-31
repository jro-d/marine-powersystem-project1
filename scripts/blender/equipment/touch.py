"""Which parts of a model pass through each other on their way apart? The exact test beside scripts/qa/equipment-moves.mjs, which plans the moves:
blender -b --factory-startup -P scripts/blender/equipment/touch.py -- names...   Run it from the project folder. No names: all models.
At 100 steps it finds where the surfaces of every two parts cross. A place where they touched at home, on the one or on the other part, is a tight fit that
slides off, such as a bolt in its hole. All other places are new. A pair is listed when its new crossings are wider than 2% of the model.
Fully apart nothing is let off: two parts that have moved away from each other must not touch at all, however little. Parts that stay together, such as a winding
in its core, are left out. If any still touch, the script ends with an error."""
import glob, importlib, json, os, sys
here = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, here)
import kit
from kit import S
from mathutils import Vector as V
from mathutils.bvhtree import BVHTree
from mathutils.geometry import intersect_ray_tri
from mathutils.kdtree import KDTree
for f in glob.glob(here + '/*.py'):
    if (n := os.path.basename(f)[:-3]) not in ('build', 'ship', 'kit', 'touch'): importlib.import_module(n)
with open('src/equipment-review/moves.json', encoding='utf8') as f: MOVES = json.load(f)
STEPS = 100; AXES = (('x', 0), ('z', 1), ('y', 2)) # the web page has y up

def between(a, b, t): u = min(1, max(0, (t - a) / (b - a))); return (u + u * u * (3 - 2 * u)) / 2

def crossing(v, f, w, g, pairs, gap, most=260):
    """Points on the lines where the faces f cross the faces g, not further apart than gap."""
    out = []
    for x, y in pairs[::max(1, len(pairs) // most)]:
        P = [v[k] for k in f[x]]; Q = [w[k] for k in g[y]]; ends = []
        for F, G in ((P, Q), (Q, P)):
            for k in range(len(F)):
                o = F[k - 1]; r = F[k] - o; n = r.length
                if n < 1e-7: continue
                for m in range(1, len(G) - 1):
                    c = intersect_ray_tri(G[0], G[m], G[m + 1], r, o, True)
                    if c and (c - o).length <= n * 1.0001 and (c - o).dot(r) >= 0: ends.append(c)
        if len(ends) > 1:
            a = ends[0]; b = max(ends, key=lambda e: (e - a).length); n = min(60, int((b - a).length / gap) + 1); out += [a + (b - a) * (k / n) for k in range(n + 1)]
        else: out += ends
    return out

def test(name):
    kit.begin(); kit.MODELS[name][0](); move = MOVES.get(name, {}); spread = move.get('spread', 1); last = max(1, max(p.order for p in S.parts)); bodies = []
    share = lambda order, t: between(order / last * .3, order / last * .3 + .7, t)
    for p in S.parts: # pieces that move alike are one body
        same = {}
        for i, e in enumerate(p.ex): same.setdefault(tuple(round(k, 4) for k in e), []).append(i)
        for e, ids in same.items():
            v = []; f = []
            for i in ids: b = len(v); v += [q + p.inst[i] for q in p.v]; f += [[b + k for k in q] for q in p.f]
            o = move.get('parts', {}).get(p.label, {}); by = o.get('by', (0, 0, 0))
            if f: bodies.append((p, V(e) * spread + V((by[0], -by[2], by[1])), v, f, o))
    def at(body, t): # as shift() in src/equipment-review/main.ts
        p, e, _, _, o = body; wait = p.since + (p.until - p.since) * .7; when = o.get('when') or p.when; leg = o.get('leg', '')
        own = between(*when, t) if when else share(p.order, max(0, t - wait) / (1 - wait)); first = between(*o['legWhen'], t) if leg else 0; r = V((0, 0, 0))
        for a, k in AXES: r[k] = e[k] * (first if a in leg else own)
        return r + p.lift * spread * (between(p.since, p.until, t) if p.until else share(p.first, t))
    lo, hi = ([V([m(q[a] for q in b[2]) for a in range(3)]) for b in bodies] for m in (min, max)); size = max(max(h[a] for h in hi) - min(l[a] for l in lo) for a in range(3)); trees = [BVHTree.FromPolygons(b[2], b[3]) for b in bodies]; found = []; stuck = []; near = size * .01
    for i, A in enumerate(bodies):
        for j in range(i + 1, len(bodies)):
            B = bodies[j]; steps = []; wide = 0; most = 0; home = None; fit = 0
            for s in range(1, STEPS + 1):
                d = at(A, s / STEPS) - at(B, s / STEPS)
                if d.length < size * .012 or any(lo[i][a] + d[a] > hi[j][a] or hi[i][a] + d[a] < lo[j][a] for a in range(3)): continue
                v = [q + d for q in A[2]]; pairs = BVHTree.FromPolygons(v, A[3]).overlap(trees[j])
                if not pairs: continue
                if home is None:
                    h = crossing(A[2], A[3], B[2], B[3], trees[i].overlap(trees[j]), near, 2500); home = KDTree(max(1, len(h))); [home.insert(q, k) for k, q in enumerate(h)]; home.balance(); fit = len(h)
                new = [q for q in crossing(v, A[3], B[2], B[3], pairs, near) if not fit or home.find(q)[2] > near * 1.5 and home.find(q - d)[2] > near * 1.5]
                if not new: continue
                w = max(max(q[a] for q in new) - min(q[a] for q in new) for a in range(3)) / size
                if w > .02: steps.append(s); wide = max(wide, w); most = max(most, len(new))
            d = at(A, 1) - at(B, 1)
            if d.length >= size * .003 and (pairs := BVHTree.FromPolygons([q + d for q in A[2]], A[3]).overlap(trees[j])) and crossing([q + d for q in A[2]], A[3], B[2], B[3], pairs, near, 3000): stuck.append((A[0].label, B[0].label))
            if len(steps) > 1: found.append((wide * len(steps), wide, most, fit, steps[0] / STEPS, steps[-1] / STEPS, A[0].label, B[0].label))
    print(f'TOUCH {name}: {len(found)} pairs of {len(bodies)} bodies, {len(stuck)} still touch fully apart')
    for _, w, n, h, a, b, x, y in sorted(found, reverse=True): print(f'   {x} x {y}: {w:.0%} wide, {n} places (at home {h}), from {a:.0%} to {b:.0%} of the way')
    for x, y in stuck: print(f'   FULLY APART {x} x {y}: still touch')
    return len(stuck)

if sum([test(n) for n in sys.argv[sys.argv.index('--') + 1:] or list(kit.MODELS)]): sys.exit(1)
