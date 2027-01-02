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
  const begun = Date.now(), answer = await page.evaluate(async () => {
    const { REGIONS, cellsOf } = await import(/* @vite-ignore */ new URL('src/vessel/soft-shade.ts', location.href).href), v = window.app.vessel, walk = Object.assign(v.walk, { lean: false }) /* every part, also those out of sight */, w = walk.walker, regions = Object.values(REGIONS).map((r) => { const n = cellsOf(r); return { ...r, n, fill: new Float32Array(n[0] * n[1] * n[2]) }; });
    const done = new Set(), blind = new Set([...walk.decks.values()].map((d) => d.blind)), used = new Map(); let top = v.hull; while (top.parent) top = top.parent; let triangles = 0;
    /** Shares the area of a triangle among the cubes it runs through: it is halved until each piece is small. */
    const lay = (r, ax, ay, az, bx, by, bz, cx, cy, cz) => {
      const { box, cell, n, fill } = r; if (Math.max(ax, bx, cx) < box[0] || Math.min(ax, bx, cx) > box[1] || Math.max(ay, by, cy) < r.low || Math.min(ay, by, cy) > r.high || Math.max(az, bz, cz) < box[4] || Math.min(az, bz, cz) > box[5]) return;
      const ab = (ax - bx) ** 2 + (ay - by) ** 2 + (az - bz) ** 2, bc = (bx - cx) ** 2 + (by - cy) ** 2 + (bz - cz) ** 2, ca = (cx - ax) ** 2 + (cy - ay) ** 2 + (cz - az) ** 2, long = Math.max(ab, bc, ca);
      if (long > cell * cell * 0.36) {
        if (long > ab) return long === bc ? lay(r, bx, by, bz, cx, cy, cz, ax, ay, az) : lay(r, cx, cy, cz, ax, ay, az, bx, by, bz);
        const x = (ax + bx) / 2, y = (ay + by) / 2, z = (az + bz) / 2; lay(r, ax, ay, az, x, y, z, cx, cy, cz); lay(r, x, y, z, bx, by, bz, cx, cy, cz); return;
      }
      const i = Math.floor(((ax + bx + cx) / 3 - box[0]) / cell), high = (ay + by + cy) / 3, j = Math.floor((high - box[2]) / cell), k = Math.floor(((az + bz + cz) / 3 - box[4]) / cell); if (high < r.low || high >= r.high || i < 0 || j < 0 || k < 0 || i >= n[0] || j >= n[1] || k >= n[2]) return;
      const ux = bx - ax, uy = by - ay, uz = bz - az, vx = cx - ax, vy = cy - ay, vz = cz - az; fill[(k * n[1] + j) * n[0] + i] += Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) / 2 / (cell * cell);
    };
    const add = (o) => {
      if (done.has(o.uuid)) return; done.add(o.uuid); const g = o.geometry, m = o.material, pos = g.attributes.position, index = g.index, M = o.matrixWorld.clone(), T = M.clone(), count = o.isInstancedMesh ? o.count : 1, from = g.drawRange.start, to = Math.min(index ? index.count : pos.count, from + g.drawRange.count); if (!g.boundingBox) g.computeBoundingBox(); let hit = 0, local, P, corners;
      for (let i = 0; i < count; i++) {
        if (o.isInstancedMesh) { o.getMatrixAt(i, T); T.premultiply(M); } const b = g.boundingBox.clone().applyMatrix4(T), lo = [b.min.x * 4 + 200, b.min.y * 4 + 15.5, b.min.z * 4], hi = [b.max.x * 4 + 200, b.max.y * 4 + 15.5, b.max.z * 4], own = regions.filter(({ box, low, high }) => high > low && hi[1] > low && lo[1] < high && [0, 2].every((k) => hi[k] > box[k * 2] && lo[k] < box[k * 2 + 1])); if (!own.length) continue; hit++;
        if (!local) { local = new Float32Array(pos.count * 3); P = new Float32Array(pos.count * 3); for (let j = 0; j < pos.count; j++) { local[j * 3] = pos.getX(j); local[j * 3 + 1] = pos.getY(j); local[j * 3 + 2] = pos.getZ(j); } corners = index?.array; }
        const e = T.elements; for (let j = 0, k = 0; j < local.length; j += 3) { const x = local[j], y = local[j + 1], z = local[j + 2]; P[k++] = (e[0] * x + e[4] * y + e[8] * z + e[12]) * 4 + 200; P[k++] = (e[1] * x + e[5] * y + e[9] * z + e[13]) * 4 + 15.5; P[k++] = (e[2] * x + e[6] * y + e[10] * z + e[14]) * 4; }
        for (let j = from; j + 2 < to; j += 3) { const a = (corners ? corners[j] : j) * 3, b = (corners ? corners[j + 1] : j + 1) * 3, c = (corners ? corners[j + 2] : j + 2) * 3; triangles++; for (const r of own) lay(r, P[a], P[a + 1], P[a + 2], P[b], P[b + 1], P[b + 2], P[c], P[c + 1], P[c + 2]); }
      }
      if (hit) { const key = `${o.name || o.parent?.name || o.parent?.parent?.name || '-'} ${m.type}`; used.set(key, (used.get(key) ?? 0) + hit); }
    };
    const solid = (o) => { if (!o.visible || o.name === 'Seafarers' || o.userData.moves || o.userData.halo || blind.has(o)) return; if (o.isMesh && !o.isSkinnedMesh && o.geometry.attributes.position && !Array.isArray(o.material) && o.material.visible && !o.material.transparent && (o.material.isMeshStandardMaterial || o.material.isMeshBasicMaterial)) add(o); for (const c of o.children) solid(c); };
    // Each deck of the house as it is seen from that deck: from elsewhere a simple copy may stand in its place
    const house = regions.find((r) => r.file === 'house'), visit = async (n, x, z, range) => { for (const r of regions) r.low = r.high = 0; w.place(n, x, z); await new Promise((r) => setTimeout(r, 700)); range(); done.clear(); top.updateMatrixWorld(true); solid(top); };
    const floors = []; for (let n = 1; n <= 9; n++) { w.place(n, 277.45, 2.2); floors.push(w.y - 0.2); } floors.push(1e3);
    for (let n = 1; n <= 9; n++) await visit(n, 277.45, 2.2, () => { house.low = n === 1 ? house.box[2] : floors[n - 1]; house.high = Math.min(floors[n], house.box[3]); });
    // The other rooms are seen whole from one place each
    const at = { engine: [100, 0], steering: [14, 5], thrusters: [345.4, -3], hold: [259.6, -6], 'aux-rooms': [272, 3.6], ropes: [376, 0], stores: [98.8, -19.5] };
    for (const r of regions) if (r !== house) { await visit(r.level, ...at[r.file], () => { r.low = r.box[2]; r.high = r.box[3]; }); if (!walk.near.includes({ steering: 19, thrusters: 20, hold: 56, 'aux-rooms': 72, ropes: 82, stores: 10 }[r.file] ?? 11)) throw new Error(`${r.file}: its room is not drawn`); }
    // The stores on deck have the walls of the ship right behind their own: counted twice, they would make black corners
    { const { STORES } = await import(/* @vite-ignore */ new URL('src/core/walk-ship.ts', location.href).href), { box, cell, n, fill } = regions.find((r) => r.file === 'stores'), rooms = Object.values(STORES); for (let k = 0; k < n[2]; k++) for (let i = 0; i < n[0]; i++) { const x = box[0] + (i + 0.5) * cell, z = box[4] + (k + 0.5) * cell; if (!rooms.some(([a, b, c, d]) => x > a - cell / 2 && x < b + cell / 2 && z > c - cell / 2 && z < d + cell / 2)) for (let j = 0; j < n[1]; j++) fill[(k * n[1] + j) * n[0] + i] = 0; } }
    return { triangles, used: [...used].sort((a, b) => b[1] - a[1]), files: regions.map(({ file, n, fill }) => { const p = new Uint8Array(Math.ceil(fill.length / 4)); let some = 0; for (let i = 0; i < fill.length; i++) { const s = Math.min(3, Math.round(fill[i] * 3)); if (s) some++; p[i >> 2] |= s << (i & 3) * 2; } let text = ''; for (let i = 0; i < p.length; i += 32768) text += String.fromCharCode(...p.subarray(i, i + 32768)); return { file, n, filled: some / fill.length, data: btoa(text) }; }) };
  });
  if (process.env.DEBUG) console.log(answer.used);
  for (const { file, n, filled, data } of answer.files) {
    const bytes = Buffer.from(data, 'base64'), at = path.join(out, `${file}.bin`);
    if (check) { const old = gunzipSync(fs.readFileSync(at)); let off = old.length === bytes.length ? 0 : bytes.length * 4; if (!off) for (let i = 0; i < bytes.length * 4; i++) { const a = bytes[i >> 2] >> (i & 3) * 2 & 3, b = old[i >> 2] >> (i & 3) * 2 & 3; if (Math.abs(a - b) > 1) off++; } const share = off / (bytes.length * 4 * filled); console.log(`${file}: ${(share * 100).toFixed(2)} % of what is solid has changed`); if (share > 0.01) far = true; continue; }
    fs.mkdirSync(out, { recursive: true }); const packed = gzipSync(bytes, { level: 9 }); fs.writeFileSync(at, packed); console.log(`${file}: ${n.join(' x ')} cubes, ${(filled * 100).toFixed(1)} % filled, ${Math.round(packed.length / 1024)} kB`);
  }
  console.log(`${answer.triangles} triangles in ${Math.round((Date.now() - begun) / 1000)} s`);
} finally { await browser.close(); }
if (far) { console.log('The soft shadows are out of date: run npm run build:shade'); process.exitCode = 1; }
