// Writes public/models/shade/*.bin: how much of every small cube inside the ship is filled, for the soft shadows (src/vessel/soft-shade.ts).
// Run it again after rooms, furniture or machines have changed. It needs a running `npm run dev`:
//   npm run build:shade -- http://localhost:5173        writes the files
//   npm run build:shade -- http://localhost:5173 --check  only says how far the files are from the ship as it is now
import fs from 'node:fs'; import path from 'node:path'; import { gunzipSync, gzipSync } from 'node:zlib'; import { fileURLToPath } from 'node:url'; import { chromium } from '@playwright/test';
const args = process.argv.slice(2), check = args.includes('--check'), url = args.find((a) => a.startsWith('http')) ?? 'http://localhost:5173', out = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../public/models/shade');
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: process.env.CI ? [] : ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] }); let far = false;
try {
  const page = await browser.newPage(); page.setDefaultTimeout(120_000); await page.goto(url); await page.waitForFunction(() => window.app?.vessel?.hull?.userData?.hullRoot); await page.locator('#startWalk').click();
  await page.waitForFunction(() => { const w = window.app.vessel.walk; return w?.group.visible && [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].every((n) => w.has(n)); });
  const answer = await page.evaluate(async () => {
    const { REGIONS, cellsOf } = await import(/* @vite-ignore */ new URL('src/vessel/soft-shade.ts', location.href).href), v = window.app.vessel, walk = v.walk, w = walk.walker, regions = Object.values(REGIONS).map((r) => { const n = cellsOf(r); return { ...r, n, fill: new Float32Array(n[0] * n[1] * n[2]) }; });
    const done = new Set(), blind = new Set([...walk.decks.values()].map((d) => d.blind)), used = new Map(); let top = v.hull; while (top.parent) top = top.parent; let triangles = 0;
    /** Shares the area of a triangle among the cubes it runs through: it is halved until each piece is small. */
    const lay = (r, p) => {
      const stack = [p], { box, cell, n, fill } = r, most = cell * 0.6;
      while (stack.length) {
        const t = stack.pop(); let out = false; for (let k = 0; k < 3; k++) { const a = Math.min(t[k], t[k + 3], t[k + 6]), b = Math.max(t[k], t[k + 3], t[k + 6]); if (b < box[k * 2] || a > box[k * 2 + 1]) { out = true; break; } } if (out) continue;
        let long = -1, l = most * most; for (let e = 0; e < 3; e++) { const a = e * 3, b = (e + 1) % 3 * 3, d = (t[a] - t[b]) ** 2 + (t[a + 1] - t[b + 1]) ** 2 + (t[a + 2] - t[b + 2]) ** 2; if (d > l) { l = d; long = e; } }
        if (long >= 0) { const a = long * 3, b = (long + 1) % 3 * 3, c = (long + 2) % 3 * 3, m = [0, 1, 2].map((k) => (t[a + k] + t[b + k]) / 2); stack.push([t[a], t[a + 1], t[a + 2], ...m, t[c], t[c + 1], t[c + 2]], [...m, t[b], t[b + 1], t[b + 2], t[c], t[c + 1], t[c + 2]]); continue; }
        const at = [0, 1, 2].map((k) => Math.floor(((t[k] + t[k + 3] + t[k + 6]) / 3 - box[k * 2]) / cell)); if (at.some((a, k) => a < 0 || a >= n[k])) continue;
        const u = [t[3] - t[0], t[4] - t[1], t[5] - t[2]], q = [t[6] - t[0], t[7] - t[1], t[8] - t[2]]; fill[(at[2] * n[1] + at[1]) * n[0] + at[0]] += Math.hypot(u[1] * q[2] - u[2] * q[1], u[2] * q[0] - u[0] * q[2], u[0] * q[1] - u[1] * q[0]) / 2 / (cell * cell);
      }
    };
    const add = (o) => {
      if (done.has(o.uuid)) return; done.add(o.uuid); const g = o.geometry, m = o.material, pos = g.attributes.position, index = g.index, M = o.matrixWorld.clone(), T = M.clone(), count = o.isInstancedMesh ? o.count : 1, from = g.drawRange.start, to = Math.min(index ? index.count : pos.count, from + g.drawRange.count); if (!g.boundingBox) g.computeBoundingBox(); let hit = 0;
      for (let i = 0; i < count; i++) {
        if (o.isInstancedMesh) { o.getMatrixAt(i, T); T.premultiply(M); } const b = g.boundingBox.clone().applyMatrix4(T), lo = [b.min.x * 4 + 200, b.min.y * 4 + 15.5, b.min.z * 4], hi = [b.max.x * 4 + 200, b.max.y * 4 + 15.5, b.max.z * 4], own = regions.filter(({ box }) => [0, 1, 2].every((k) => hi[k] > box[k * 2] && lo[k] < box[k * 2 + 1])); if (!own.length) continue; hit++;
        const P = new Float32Array(pos.count * 3), V = b.min.clone(); for (let j = 0; j < pos.count; j++) { V.fromBufferAttribute(pos, j).applyMatrix4(T); P.set([V.x * 4 + 200, V.y * 4 + 15.5, V.z * 4], j * 3); }
        for (let j = from; j + 2 < to; j += 3) { const t = []; for (let k = 0; k < 3; k++) { const c = (index ? index.getX(j + k) : j + k) * 3; t.push(P[c], P[c + 1], P[c + 2]); } triangles++; for (const r of own) lay(r, t); }
      }
      if (hit) { const key = `${o.name || o.parent?.name || o.parent?.parent?.name || '-'} ${m.type}`; used.set(key, (used.get(key) ?? 0) + hit); }
    };
    const solid = (o) => { if (!o.visible || o.name === 'Seafarers' || o.userData.moves || o.userData.halo || blind.has(o)) return; if (o.isMesh && !o.isSkinnedMesh && o.geometry.attributes.position && !Array.isArray(o.material) && o.material.visible && !o.material.transparent && (o.material.isMeshStandardMaterial || o.material.isMeshBasicMaterial)) add(o); for (const c of o.children) solid(c); };
    for (const [n, x, z] of [...[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => [n, 277.45, 2.2]), [12, 88, 0], [14, 100, 0]]) { w.place(n, x, z); await new Promise((r) => setTimeout(r, 700)); top.updateMatrixWorld(true); solid(top); }
    return { triangles, used: [...used].sort((a, b) => b[1] - a[1]), files: regions.map(({ file, n, fill }) => { const p = new Uint8Array(Math.ceil(fill.length / 4)); let some = 0; for (let i = 0; i < fill.length; i++) { const s = Math.min(3, Math.round(fill[i] * 3)); if (s) some++; p[i >> 2] |= s << (i & 3) * 2; } let text = ''; for (let i = 0; i < p.length; i += 32768) text += String.fromCharCode(...p.subarray(i, i + 32768)); return { file, n, filled: some / fill.length, data: btoa(text) }; }) };
  });
  if (process.env.DEBUG) console.log(answer.used);
  for (const { file, n, filled, data } of answer.files) {
    const bytes = Buffer.from(data, 'base64'), at = path.join(out, `${file}.bin`);
    if (check) { const old = gunzipSync(fs.readFileSync(at)); let off = old.length === bytes.length ? 0 : bytes.length * 4; if (!off) for (let i = 0; i < bytes.length * 4; i++) { const a = bytes[i >> 2] >> (i & 3) * 2 & 3, b = old[i >> 2] >> (i & 3) * 2 & 3; if (Math.abs(a - b) > 1) off++; } const share = off / (bytes.length * 4 * filled); console.log(`${file}: ${(share * 100).toFixed(2)} % of what is solid has changed`); if (share > 0.01) far = true; continue; }
    fs.mkdirSync(out, { recursive: true }); const packed = gzipSync(bytes, { level: 9 }); fs.writeFileSync(at, packed); console.log(`${file}: ${n.join(' x ')} cubes, ${(filled * 100).toFixed(1)} % filled, ${Math.round(packed.length / 1024)} kB`);
  }
  console.log(`${answer.triangles} triangles`);
} finally { await browser.close(); }
if (far) { console.log('The soft shadows are out of date: run npm run build:shade'); process.exitCode = 1; }
