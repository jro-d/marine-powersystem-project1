"""The human base of the seafarer: the MakeHuman base mesh with its male targets, all released as CC0 (see README).

Reads the original files (base.obj, *.target, default.mhskel, default_weights.mhw) from one folder.
The four body shapes: african-male-young, asian-male-young, caucasian-male-young, universal-male-young-averagemuscle-averageweight. Metres, z up, facing -y."""
import json, math, os, glob
import numpy as np

PI = math.pi
def unit(v): v = np.asarray(v, float); return v / np.linalg.norm(v)
def rot(axis, deg):
    x, y, z = unit(axis); a = math.radians(deg); c, s = math.cos(a), math.sin(a); C = 1 - c
    return np.array([[c + x * x * C, x * y * C - z * s, x * z * C + y * s], [y * x * C + z * s, c + y * y * C, y * z * C - x * s], [z * x * C - y * s, z * y * C + x * s, c + z * z * C]])
def turn(a, b, share=1.0):
    """Rotation that brings direction a to direction b (or a share of the way)."""
    a, b = unit(a), unit(b); ax = np.cross(a, b); s = np.linalg.norm(ax)
    return np.eye(3) if s < 1e-6 else rot(ax, math.degrees(math.atan2(s, a @ b)) * share)

class Body:
    def __init__(self, folder):
        V = []; self.faces = {}; g = None
        for l in open(os.path.join(folder, 'base.obj'), encoding='utf8'):
            if l.startswith('v '): V.append([float(q) for q in l.split()[1:4]])
            elif l.startswith('g '): g = l.split()[1]
            elif l.startswith('f '): self.faces.setdefault(g, []).append([int(q.split('/')[0]) - 1 for q in l.split()[1:]])
        V = np.array(V)
        # An even mix of the three source shapes: an ordinary adult man who is nobody in particular
        files = sorted(glob.glob(os.path.join(folder, '*.target')))
        for f in files:
            k = 1.0 if os.path.basename(f).startswith('universal') else 1 / 3
            for l in open(f, encoding='utf8'):
                q = l.split()
                if len(q) == 4 and q[0].isdigit(): V[int(q[0])] += k * np.array([float(w) for w in q[1:]])
        V = np.stack([V[:, 0], -V[:, 2], V[:, 1]], 1) * .1; body = np.unique(np.concatenate([np.ravel(f) for f in self.faces['body']]))
        lo, hi = V[body].min(0), V[body].max(0); self.scale = 1.75 / (hi[2] - lo[2]); V = (V - [0, 0, lo[2]]) * self.scale; self.rest = V; self.body = body
        s = json.load(open(os.path.join(folder, 'default.mhskel'), encoding='utf8')); self.bones = s['bones']; self.joint = {k: V[v].mean(0) for k, v in s['joints'].items()}
        w = json.load(open(os.path.join(folder, 'default_weights.mhw'), encoding='utf8'))['weights']; self.names = list(self.bones); self.W = np.zeros((len(V), len(self.names)), np.float32)
        for n, l in w.items():
            for i, k in l: self.W[int(i), self.names.index(n)] = k
        t = self.W.sum(1, keepdims=True); self.W[t[:, 0] < 1e-6, self.names.index('root')] = 1; t[t < 1e-6] = 1; self.W /= t
        self.turns = {}
    def head(self, b): return self.joint[self.bones[b]['head']]
    def tail(self, b): return self.joint[self.bones[b]['tail']]
    def dir(self, b): return unit(self.tail(b) - self.head(b))
    def bend(self, b, R): self.turns[b] = R @ self.turns.get(b, np.eye(3))
    def frames(self):
        out = {}
        def get(b):
            if b in out: return out[b]
            p = self.bones[b]['parent']; G = get(p) if p else np.eye(4); M = np.eye(4); R = self.turns.get(b)
            if R is not None: h = self.head(b); M[:3, :3] = R; M[:3, 3] = h - R @ h
            out[b] = G @ M; return out[b]
        for b in self.names: get(b)
        return out
    def posed(self, V=None, W=None):
        """Skin points of the rest shape (default: all) to the pose."""
        V = self.rest if V is None else V; W = self.W if W is None else W; G = self.frames(); A = np.stack([G[n] for n in self.names]); H = np.concatenate([V, np.ones((len(V), 1))], 1)
        return np.einsum('ij,jkl,il->ik', W, A, H)[:, :3]
    def point(self, b, p): return (self.frames()[b] @ np.append(p, 1))[:3]

    def aim(self, b, d, t, share=1.0):
        """Turn bone b so that the rest direction d ends up along t, whatever its parents do."""
        p = self.bones[b]['parent']; R = self.frames()[p][:3, :3]; self.turns[b] = turn(d, R.T @ unit(t), share)
    def arm(self, s, out, fwd, elbow, twist=0):
        """Let an arm hang. out, fwd: how far the upper arm stands off the body and swings forward; elbow: bend; twist: turns the hand (degrees)."""
        k = 1 if self.head(f'wrist.{s}')[0] > 0 else -1; T = math.tan; r = math.radians; a = self.head(f'lowerarm01.{s}') - self.head(f'upperarm01.{s}'); t = np.array([k * T(r(out)), -T(r(fwd)), -1])
        self.turns[f'clavicle.{s}'] = turn(a, t, .08); self.turns[f'shoulder01.{s}'] = turn(a, t, .17); self.aim(f'upperarm01.{s}', a, t)
        f = self.head(f'wrist.{s}') - self.head(f'lowerarm01.{s}'); self.aim(f'lowerarm01.{s}', f, [k * T(r(out)) * .1, -T(r(fwd + elbow)), -1]); self.turns[f'lowerarm02.{s}'] = rot(f, twist * k)
        n = unit(np.cross(self.dir(f'finger2-1.{s}'), self.head(f'finger5-1.{s}') - self.head(f'finger2-1.{s}'))); n = n if n[2] < 0 else -n
        for i in range(2, 6):
            for j, q in ((1, 16 + 5 * i), (2, 26 + 4 * i), (3, 16 + 3 * i)): b = f'finger{i}-{j}.{s}'; self.turns[b] = rot(np.cross(self.dir(b), n), q)
        for j, q in ((2, 12), (3, 18)): b = f'finger1-{j}.{s}'; self.turns[b] = rot(np.cross(self.dir(b), n), q)
    def leg(self, s, x, fwd=0, knee=0, yaw=0):
        """Put a foot x metres out from the middle and fwd metres forward, with the sole flat on the deck."""
        k = 1 if self.head(f'foot.{s}')[0] > 0 else -1; h, n, a = self.head(f'upperleg01.{s}'), self.head(f'lowerleg01.{s}'), self.head(f'foot.{s}'); t = np.array([k * x, a[1] - fwd, a[2]]); u, l = np.linalg.norm(n - h), np.linalg.norm(a - n); d = t - h; D = min(np.linalg.norm(d), (u + l) * (1 - .0006 - knee)); d = unit(d)
        c = (u * u + D * D - l * l) / (2 * u * D); e = unit(np.array([k * .12, -1, 0]) - d * (d @ np.array([k * .12, -1, 0]))); q = h + d * u * c + e * u * math.sqrt(max(0, 1 - c * c)); self.aim(f'upperleg01.{s}', n - h, q - h); self.aim(f'lowerleg01.{s}', a - n, h + d * D - q)
        P = self.frames()[f'lowerleg02.{s}'][:3, :3]; self.turns[f'foot.{s}'] = P.T @ rot([0, 0, 1], yaw * k)
