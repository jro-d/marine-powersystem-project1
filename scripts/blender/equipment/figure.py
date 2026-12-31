"""A natural human shape for the models that show a person or something a person wears (the shapes come from scripts/blender/people/figures.py)."""
import os
import numpy as np
from kit import *

DATA = {}
def data():
    if not DATA: DATA.update(np.load(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../people/figures.npz')))
    return DATA
def joints(pose):
    """Right shoulder, elbow, wrist, left shoulder, elbow, wrist, ankles, head and neck."""
    return dict(zip(('rs', 're', 'rw', 'ls', 'le', 'lw', 'fl', 'fr', 'head', 'neck'), data()[pose + '_at'].tolist()))
def clip(P, X, n, F, arm, keep):
    """Cut the surface exactly along the edge of the part that is kept, so that hems and cuffs are clean."""
    test = lambda A, a: keep(A[:, 0], A[:, 1], A[:, 2], a); ok = test(P, arm); full = ok[F].all(1); some = F[ok[F].any(1) & ~full]; cuts = {}
    for f in some.tolist():
        for i, j in ((f[0], f[1]), (f[1], f[2]), (f[2], f[0])):
            if ok[i] != ok[j]: cuts.setdefault((i, j) if ok[i] else (j, i), len(cuts))
    if not cuts: return P, X, n, F[full]
    e = np.array(list(cuts)); lo, hi = np.zeros(len(e)), np.ones(len(e)); mix = lambda A, t: A[e[:, 0]] + (A[e[:, 1]] - A[e[:, 0]]) * (t if A.ndim == 1 else t[:, None])
    for _ in range(12): t = (lo + hi) / 2; o = test(mix(P, t), mix(arm, t)); lo, hi = np.where(o, t, lo), np.where(o, hi, t)
    k = len(P); new = []; at = lambda i, j: k + cuts[(i, j) if ok[i] else (j, i)]
    for f in some.tolist():
        q = []
        for i, j in ((f[0], f[1]), (f[1], f[2]), (f[2], f[0])): q += ([i] if ok[i] else []) + ([at(i, j)] if ok[i] != ok[j] else [])
        new += [[q[0], q[m], q[m + 1]] for m in range(1, len(q) - 1)]
    return np.concatenate([P, mix(P, lo)]), np.concatenate([X, mix(X, lo)]), np.concatenate([n, mix(n, lo)]), np.concatenate([F[full], np.array(new)])
def shape(pose, what, mat, keep=None, out=0, t=0, move=(0, 0, 0), smooth=0, zmat=None, fine=0):
    """Part of the figure. what: suit, glove, shoe or body. keep(x, y, z, arm): which points belong to it. out: how far it stands off, a number or a function of the points. t: thickness of the cloth, closed along its edges. zmat(x, y, z): another material for some faces. fine: split every face in four this many times, for bands narrower than a face."""
    D = data(); P = D[f'{pose}_{what}'].astype(float) / 1e4; F = D[what + '_f'].astype(int)
    n = np.zeros_like(P); c = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]])
    for i in range(3): np.add.at(n, F[:, i], c)
    n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12); X = P
    e = np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]); deg = np.bincount(e.ravel(), minlength=len(P))[:, None]
    for _ in range(smooth): q = np.zeros_like(X); np.add.at(q, e[:, 0], X[e[:, 1]]); np.add.at(q, e[:, 1], X[e[:, 0]]); X = X * .4 + q / np.maximum(deg, 1) * .6
    if smooth:
        n = np.zeros_like(X); c = np.cross(X[F[:, 1]] - X[F[:, 0]], X[F[:, 2]] - X[F[:, 0]])
        for i in range(3): np.add.at(n, F[:, i], c)
        n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)
    arm = D.get(what + '_arm'); arm = np.zeros(len(P)) if arm is None else arm / 255
    for _ in range(fine):
        q = np.sort(np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]), 1); q, at = np.unique(q, axis=0, return_inverse=True); a, b, c = at.reshape(3, -1) + len(P); half = lambda A: np.concatenate([A, (A[q[:, 0]] + A[q[:, 1]]) / 2]); P, X, n, arm = half(P), half(X), half(n), half(arm)
        F = np.concatenate([np.stack(t, 1) for t in ((F[:, 0], a, c), (a, F[:, 1], b), (c, b, F[:, 2]), (a, b, c))])
    if keep: X, P, n, F = clip(X, P, n, F, arm, keep)
    u, F = np.unique(F, return_inverse=True); F = F.reshape(-1, 3); X, n, P = X[u], n[u], P[u]
    d = out(P[:, 0], P[:, 1], P[:, 2])[:, None] if callable(out) else out; X = X + n * d + np.array(move); faces = F.tolist(); verts = X.tolist()
    if t:
        k = len(X); verts += (X - n * t).tolist(); edges = {}
        for a, b, c in F.tolist():
            for i, j in ((a, b), (b, c), (c, a)): edges[(i, j)] = 1
        faces += [[c + k, b + k, a + k] for a, b, c in F.tolist()] + [[j, i, i + k, j + k] for i, j in edges if (j, i) not in edges]
    if zmat:
        C = X[F].mean(1); m = [zmat(*q) for q in C.tolist()]; m += m if t else []; m += [m[0]] * (len(faces) - len(m))
        for name in dict.fromkeys(m): add(verts, [f for f, g in zip(faces, m) if g == name], name)
    else: add(verts, faces, mat)
def boots(pose, mat, sole, h, move=(0, 0, 0), out=.004, r=.062):
    """Boots over the shoes: the foot, a shaft up to height h with a turned rim, and a ribbed sole."""
    J = joints(pose); shape(pose, 'shoe', mat, None, out, move=move)
    for f in ('fl', 'fr'): x, y, _ = J[f]; k = 1 if x > 0 else -1; lathe([(.07, 0), (.07, r * .95), (.12, r * .9), (h * .6, r), (h - .02, r * 1.16), (h - .012, r * 1.22), (h, r * 1.2), (h, r * 1.08), (h * .6, r * .92), (.12, 0)], mat, (x + move[0], y + move[1] + .008, move[2]), 'z', 32, ch=0, scale=(1.12, 1)); torus((x + move[0], y + move[1] + .008, .1), 'z', r * .99, .004, sole, 32, 6)
def surface(pose, x, z, what='suit', side=-1, r=.022):
    """How far forward (side -1) or back (1) the figure reaches at this place."""
    P = data()[f'{pose}_{what}'].astype(float) / 1e4; q = P[(np.abs(P[:, 0] - x) < r) & (np.abs(P[:, 2] - z) < r)][:, 1]; return float(q.min() if side < 0 else q.max())
def glove_pair(pose, mat, out, L, r):
    """Gloves over both hands, with a cuff of length L up the sleeve."""
    J = joints(pose); shape(pose, 'glove', mat, out=out)
    for w, el in (('rw', 're'), ('lw', 'le')):
        a, b = V(J[w]), V(J[el]); lathe([(-.01, r * .72 + out), (.03, r * .8 + out), (L, r + out), (L + .004, r + out + .003), (L + .008, r + out), (L, r + out - .004), (0, r * .7 + out - .003)], mat, a, (b - a).normalized(), 32, ch=0)
