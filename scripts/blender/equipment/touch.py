"""Which parts of a model pass through each other on their way apart? Exact, but slower to read than scripts/qa/equipment-moves.mjs, which plans the moves:
blender -b --factory-startup -P scripts/blender/equipment/touch.py -- names...   Run it from the project folder.
Counts the crossing triangles of every two parts at 40 steps. Parts that only leave their seat cross for a moment at the start, and fewer than at home."""
import glob, importlib, json, os, sys
here = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, here)
import kit
from kit import S
from mathutils import Vector as V
from mathutils.bvhtree import BVHTree
for f in glob.glob(here + '/*.py'):
    if (n := os.path.basename(f)[:-3]) not in ('build', 'ship', 'kit', 'touch'): importlib.import_module(n)
with open('src/equipment-review/moves.json', encoding='utf8') as f: MOVES = json.load(f)
STEPS = 40; AXES = (('x', 0), ('z', 1), ('y', 2)) # the web page has y up

def between(a, b, t): u = min(1, max(0, (t - a) / (b - a))); return (u + u * u * (3 - 2 * u)) / 2

def test(name):
    kit.begin(); kit.MODELS[name][0](); move = MOVES.get(name, {}); spread = move.get('spread', 1); last = max(1, max(p.order for p in S.parts)); bodies = []
    share = lambda order, t: between(order / last * .3, order / last * .3 + .7, t)
    for p in S.parts: # pieces that move alike are one body
        same = {}
        for i, e in enumerate(p.ex): same.setdefault(tuple(round(k, 4) for k in e), []).append(i)
        for e, ids in same.items():
            v = []; f = []
            for i in ids: b = len(v); v += [q + p.inst[i] for q in p.v]; f += [[b + k for k in q] for q in p.f]
            if f: bodies.append((p, V(e) * spread, v, f, move.get('parts', {}).get(p.label, {})))
    def at(body, t): # as shift() in src/equipment-review/main.ts
        p, e, _, _, o = body; wait = p.since + (p.until - p.since) * .7; when = o.get('when') or p.when; leg = o.get('leg', '')
        own = between(*when, t) if when else share(p.order, max(0, t - wait) / (1 - wait)); first = between(*o['legWhen'], t) if leg else 0; r = V((0, 0, 0))
        for a, k in AXES: r[k] = e[k] * (first if a in leg else own)
        return r + p.lift * spread * (between(p.since, p.until, t) if p.until else share(p.first, t))
    lo, hi = ([V([m(q[a] for q in b[2]) for a in range(3)]) for b in bodies] for m in (min, max)); size = max(max(h[a] for h in hi) - min(l[a] for l in lo) for a in range(3)); trees = [BVHTree.FromPolygons(b[2], b[3]) for b in bodies]; found = []
    for i, A in enumerate(bodies):
        for j in range(i + 1, len(bodies)):
            B = bodies[j]; n = []
            for s in range(1, STEPS + 1):
                d = at(A, s / STEPS) - at(B, s / STEPS); apart = any(lo[i][a] + d[a] > hi[j][a] or hi[i][a] + d[a] < lo[j][a] for a in range(3))
                n.append(0 if d.length < size * .012 or apart else len(BVHTree.FromPolygons([q + d for q in A[2]], A[3]).overlap(trees[j])))
            if max(n): on = [s for s, c in enumerate(n, 1) if c]; found.append((max(n), len(trees[i].overlap(trees[j])), on[0] / STEPS, on[-1] / STEPS, A[0].label, B[0].label))
    print(f'TOUCH {name}: {len(found)} pairs of {len(bodies)} bodies')
    for n, home, a, b, x, y in sorted(found, reverse=True): print(f'   {x} x {y}: up to {n} triangles (at home {home}), from {a:.0%} to {b:.0%} of the way')

for n in sys.argv[sys.argv.index('--') + 1:] or kit.MODELS: test(n)
