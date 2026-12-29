// Works out in which order and along which legs the parts of a model come apart, so that nothing passes through anything else.
// node scripts/qa/equipment-moves.mjs <page> [out.json] [model]...   Reads the end places from the models; writes only the timing.
// Without out.json the result goes into src/equipment-review/moves.json, where "spread" (a smaller distance for the whole model) is kept.
// The search starts from the moves that a model has there, so a plan can also be given by hand, for parts that have to move together.
// The surfaces are put on a grid of cells. Two parts collide when they share more cells on the way than they share at home.
import { chromium } from '@playwright/test'; import fs from 'node:fs';
const [url, ...rest] = process.argv.slice(2), out = rest[0]?.endsWith('.json') ? rest.shift() : null, ids = rest.length ? rest : JSON.parse(fs.readFileSync('public/models/equipment/index.json', 'utf8')).map((c) => c.id);
const browser = await chromium.launch({ channel: 'chrome', args: process.env.CI ? [] : ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] }), page = await browser.newPage({ viewport: { width: 500, height: 400 } }); page.on('pageerror', (e) => console.log('PAGE ERROR', e.message));
await page.goto(`${url}?plain#${ids[0]}`); await page.waitForFunction(() => document.querySelector('canvas').dataset.ready, null, { timeout: 40000 });
const result = {}, known = JSON.parse(fs.readFileSync('src/equipment-review/moves.json', 'utf8'));
for (const id of ids) {
  const r = await page.evaluate(async ([id, start]) => {
    const began = performance.now(), LIMIT = 45000; if (document.querySelector('canvas').dataset.ready !== id) await review.open(id); review.step(0); const parts = review.parts(), axes = ['x', 'y', 'z'];
    const near = [[1e9, 1e9, 1e9], [-1e9, -1e9, -1e9]]; for (const p of parts) for (const q of p.pieces) axes.forEach((a, k) => { near[0][k] = Math.min(near[0][k], q.box.min[a]); near[1][k] = Math.max(near[1][k], q.box.max[a]); });
    const size = near[1].map((v, k) => v - near[0][k]), h = Math.max(...size) / 170, STEPS = 28, between = (a, b, t) => { const u = Math.min(1, Math.max(0, (t - a) / (b - a))); return (u + u * u * (3 - 2 * u)) / 2; };
    const maxOrder = Math.max(1, ...parts.flatMap((p) => p.pieces.map((q) => q.order))), share = (o, t) => between(o / maxOrder * .3, o / maxOrder * .3 + .7, t);
    // Pieces of a part that move alike are one body.
    const bodies = []; parts.forEach((p, pi) => { const own = new Map(); for (const q of p.pieces) { const k = axes.map((a) => q.travel[a].toFixed(3)).join(); let b = own.get(k); if (!b) { b = { pi, q, set: new Set(), ex: axes.map((a) => q.travel[a]), lift: axes.map((a) => q.lift[a]) }; own.set(k, b); bodies.push(b); }
      for (const m of q.meshes) { const pos = m.geometry.attributes.position, ix = m.geometry.index, n = ix ? ix.count : pos.count, v = [0, 1, 2].map(() => m.position.clone());
        for (let i = 0; i < n; i += 3) { for (let k = 0; k < 3; k++) v[k].fromBufferAttribute(pos, ix ? ix.getX(i + k) : i + k).applyMatrix4(m.matrixWorld); const s = Math.max(1, Math.ceil(Math.max(v[0].distanceTo(v[1]), v[0].distanceTo(v[2]), v[1].distanceTo(v[2])) / (h * .8)));
          for (let a = 0; a <= s; a++) for (let c = 0; c <= s - a; c++) { const u = a / s, w = c / s, t = 1 - u - w, f = (e) => Math.floor((v[0][e] * t + v[1][e] * u + v[2][e] * w) / h) + 1024; b.set.add((f('x') * 2048 + f('y')) * 2048 + f('z')); } } } } });
    for (const b of bodies) { const n = b.set.size, c = b.c = new Int16Array(n * 3); b.lo = [1e9, 1e9, 1e9]; b.hi = [-1e9, -1e9, -1e9]; let i = 0; for (const k of b.set) { const z = k % 2048, y = Math.floor(k / 2048) % 2048, x = Math.floor(k / 4194304); [x, y, z].forEach((q, e) => { c[i++] = q; b.lo[e] = Math.min(b.lo[e], q); b.hi[e] = Math.max(b.hi[e], q); }); } b.n = n; b.dim = b.hi.map((q, e) => q - b.lo[e] + 1); b.grid = new Uint8Array(b.dim[0] * b.dim[1] * b.dim[2]); for (i = 0; i < c.length; i += 3) b.grid[((c[i] - b.lo[0]) * b.dim[1] + c[i + 1] - b.lo[1]) * b.dim[2] + c[i + 2] - b.lo[2]] = 1; delete b.set; }
    // Cells that A, moved by (x, y, z) cells against B, shares with B.
    const cells = (A, B, x, y, z) => { if (A.n > B.n) { [A, B] = [B, A]; x = -x; y = -y; z = -z; } const d = [x, y, z]; for (let e = 0; e < 3; e++) if (A.lo[e] + d[e] > B.hi[e] || A.hi[e] + d[e] < B.lo[e]) return 0;
      let n = 0; const c = A.c, [dx, dy, dz] = B.dim, ox = x - B.lo[0], oy = y - B.lo[1], oz = z - B.lo[2]; for (let i = 0; i < c.length; i += 3) { const p = c[i] + ox, q = c[i + 1] + oy, r = c[i + 2] + oz; if (p >= 0 && q >= 0 && r >= 0 && p < dx && q < dy && r < dz && B.grid[(p * dy + q) * dz + r]) n++; } return n; };
    const memo = new Map(), N = bodies.length, clash = (i, j, a, b) => { const A = bodies[i], B = bodies[j], x = Math.round((a[0] - b[0]) / h), y = Math.round((a[1] - b[1]) / h), z = Math.round((a[2] - b[2]) / h); if (Math.abs(x) + Math.abs(y) + Math.abs(z) < 3) return 0;
      for (let e = 0, d = [x, y, z]; e < 3; e++) if (A.lo[e] + d[e] > B.hi[e] || A.hi[e] + d[e] < B.lo[e]) return 0;
      const pair = i * N + j; let m = memo.get(pair); if (!m) { m = new Map(); m.home = cells(A, B, 0, 0, 0); memo.set(pair, m); } const k = ((x + 1024) * 2048 + y + 1024) * 2048 + z + 1024; let v = m.get(k); if (v === undefined) { const least = Math.min(A.n, B.n); v = Math.max(0, cells(A, B, x, y, z) - 1.25 * m.home - Math.max(6, .02 * least)) / Math.sqrt(least) * 4; if (v > 0) v += 2; m.set(k, v); } return v; };
    const TS = Array.from({ length: STEPS + 1 }, (_, s) => (s / STEPS) ** 1.1);
    const path = (b, o) => TS.map((t) => { const q = b.q, wait = q.since + (q.until - q.since) * .7, lf = q.until ? between(q.since, q.until, t) : share(q.first, t); let own = q.when && !o ? between(...q.when, t) : o ? between(...o.when, t) : share(q.order, Math.max(0, t - wait) / (1 - wait)); const leg = o?.leg ? between(...o.legWhen, t) : own; return b.ex.map((v, e) => v * (o?.leg?.includes(axes[e]) ? leg : own) + b.lift[e] * lf); });
    const plan = start?.parts ?? {}, choice = parts.map((p) => plan[p.label] ?? null), paths = bodies.map((b) => path(b, choice[b.pi])), of = parts.map((_, pi) => bodies.map((b, i) => b.pi === pi ? i : -1).filter((i) => i >= 0));
    const pairCost = (i, j, Pi, Pj, best = 1e9) => { let c = 0; for (let s = 1; s <= STEPS; s++) { c += i < j ? clash(i, j, Pi[s], Pj[s]) : clash(j, i, Pj[s], Pi[s]); if (c > best) return c; } return c; };
    const partCost = (pi, P, best) => { let c = 0; for (let k = 0; k < of[pi].length; k++) { const i = of[pi][k]; for (let j = 0; j < N; j++) { if (j === i) continue; const own = of[pi].indexOf(j); if (own >= 0 && own < k) continue; c += pairCost(i, j, P[k], own >= 0 ? P[own] : paths[j], best - c); if (c > best) return c; } } return c; };
    const total = () => { let c = 0; const bad = []; for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) { const w = pairCost(i, j, paths[i], paths[j]); if (w > 0) { c += w; bad.push([Math.round(w), parts[bodies[i].pi].label, parts[bodies[j].pi].label, clash(i, j, paths[i][STEPS], paths[j][STEPS]) > 0]); } } return [c, bad.sort((a, b) => b[0] - a[0])]; };
    const options = (pi) => { const list = [], used = axes.filter((_, e) => of[pi].some((i) => Math.abs(bodies[i].ex[e]) > h)); for (let a = 0; a <= .65; a += .1) for (const L of [.3, .45, .65]) if (a + L <= 1.01) list.push({ when: [a, Math.min(1, a + L)] });
      if (used.length > 1) for (const leg of [...used, ...(used.length > 2 ? ['xy', 'xz', 'yz'] : [])]) for (let a = 0; a <= .5; a += .1) for (const L of [.15, .25, .4]) for (const M of [.3, .45]) for (const over of [0, .1]) if (a + L + M - over <= 1.01) list.push({ leg, legWhen: [a, a + L], when: [a + L - over, Math.min(1, a + L + M - over)] }); return list.map((o) => ({ ...o, when: o.when.map((v) => +v.toFixed(2)), ...(o.legWhen ? { legWhen: o.legWhen.map((v) => +v.toFixed(2)) } : {}) })); };
    const first = total()[0]; let now = first;
    for (let round = 0; round < 6 && now > 0 && performance.now() - began < LIMIT; round++) {
      const costs = parts.map((_, pi) => [partCost(pi, of[pi].map((i) => paths[i]), 1e9), pi]).filter((c) => c[0] > 0).sort((a, b) => b[0] - a[0]); let better = false;
      for (const [, pi] of costs) { if (performance.now() - began > LIMIT) break; let best = partCost(pi, of[pi].map((i) => paths[i]), 1e9), pick; if (best <= 0) continue; const want = bodies[of[pi][0]].q.order / maxOrder * .3;
        for (const o of options(pi)) { const P = of[pi].map((i) => path(bodies[i], o)), c = partCost(pi, P, best) + .4 * Math.abs((o.legWhen ?? o.when)[0] - want) + (o.leg ? .4 : 0); if (c < best - .01) { best = c; pick = [o, P]; } }
        if (pick) { choice[pi] = pick[0]; of[pi].forEach((i, k) => paths[i] = pick[1][k]); better = true; } }
      now = total()[0]; if (!better) break; }
    const [left, bad] = total(), far = [[1e9, 1e9, 1e9], [-1e9, -1e9, -1e9]]; bodies.forEach((b, i) => axes.forEach((_, e) => { far[0][e] = Math.min(far[0][e], b.lo[e] * h + paths[i][STEPS][e]); far[1][e] = Math.max(far[1][e], b.hi[e] * h + paths[i][STEPS][e]); }));
    return { first, left, bad: bad.slice(0, 14), grow: far[1].map((v, e) => (v - far[0][e]) / Math.max(...size)), plan: Object.fromEntries(choice.map((c, i) => [parts[i].label, c]).filter(([, c]) => c)), ms: performance.now() - began };
  }, [id, known[id]]);
  console.log(`== ${id}: ${r.first.toFixed(0)} -> ${r.left.toFixed(0)}  grows to ${r.grow.map((v) => v.toFixed(1)).join(' x ')}  ${(r.ms / 1000).toFixed(0)} s`); for (const [c, a, b, end] of r.bad) console.log(String(c).padStart(7), `${a}  x  ${b}${end ? '  (still at the end)' : ''}`);
  result[id] = { parts: r.plan };
}
await browser.close();
if (out) fs.writeFileSync(out, JSON.stringify(result));
else {
  const file = 'src/equipment-review/moves.json', all = JSON.parse(fs.readFileSync(file, 'utf8'));
  for (const [id, r] of Object.entries(result)) { const spread = all[id]?.spread; delete all[id]; if (spread || Object.keys(r.parts).length) all[id] = { ...spread && { spread }, ...r }; }
  fs.writeFileSync(file, `{\n${Object.keys(all).sort().map((k) => ` ${JSON.stringify(k)}: ${JSON.stringify(all[k])}`).join(',\n')}\n}\n`);
}
