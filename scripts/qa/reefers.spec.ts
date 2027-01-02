// The lashing bridges beside the refrigerated containers: a test person climbs them on both sides, walks across every floor, pushes against
// every rail and reads the sockets. Positions come from core/reefer-bays.ts and from the ladders of the ship, never from numbers in here.
import { expect, test, type Page } from './no-mouse';
import { isReeferMachine, plugged, REEFER_BRIDGE, REEFER_BRIDGES, REEFER_END, REEFER_FLOORS, REEFER_ROWS, REEFER_SLOTS, REEFER_TIERS, socketAt } from '../../src/core/reefer-bays';

/** Numbers of the open deck and of the four floors, which all four bridges share. */
const DECK = 10, AREAS = [84, 85, 86, 87];
const SOCKETS = REEFER_SLOTS.map((slot) => ({ ...slot, area: AREAS[slot.tier], at: socketAt(slot), name: plugged(slot) ? 'Reefer socket, connected' : 'Reefer socket, not connected' }));
const PLAN = { DECK, AREAS, FLOORS: [...REEFER_FLOORS], XS: REEFER_BRIDGES.map((b) => b.x), HALF: REEFER_BRIDGE.half, FLOOR: [...REEFER_BRIDGE.floor], RAIL: REEFER_BRIDGE.rail, SOCKETS };

async function open(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 400)); });
  await page.goto('/'); await page.waitForFunction(() => Boolean((window as any).app?.vessel?.hull?.userData?.hullRoot), null, { timeout: 25_000 });
  await page.locator('#startWalk').click();
  await page.waitForFunction(() => (window as any).app.vessel.walk?.group.visible, null, { timeout: 60_000 });
  // Only the open deck and what belongs to it is needed: it is built at once and without the pauses that keep a real walk smooth
  await page.evaluate(async () => { const file = '/src/vessel/lean.ts', { pace } = await import(/* @vite-ignore */ file); pace.gentle = false; await (window as any).app.vessel.walk.prepare(10); });
  return errors;
}
/** Tools for the test person, in the page. */
async function teach(page: Page) {
  await page.evaluate((plan) => {
    const { app } = window as any, v = app.vessel, walk = v.walk, w = walk.walker, C = 0.05, GRAB = 0.36;
    const ladders = w.places.ladders as any[], spots = ladders.flatMap((l) => [[l, l.foot, l.y0], [l, l.top, l.y1]] as [any, [number, number], number][]);
    const key = (code: string, down: boolean) => document.body.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { code, bubbles: true, cancelable: true }));
    /** Time passes: the walker takes the steps that the pressed keys ask for. */
    const tick = (dt = 1 / 60) => w.step(dt, v.steps), rest = (s: number) => { for (let i = 0; i < s * 30; i++) tick(1 / 30); };
    const where = () => `level ${w.level} ${w.x.toFixed(2)} ${w.y.toFixed(2)} ${w.z.toFixed(2)}`;
    /** Way over one floor in small steps, inside [x0, x1, z0, z1]. It never leads towards a ladder within reach, which would take hold of whoever walks there. */
    const route = (n: number, y: number, from: number[], to: number[], [x0, x1, z0, z1]: number[], room = 0.235, near = 0.3) => {
      const nx = Math.round((x1 - x0) / C), nz = Math.round((z1 - z0) / C), came = new Int32Array(nx * nz).fill(-1), at = (k: number): [number, number] => [x0 + (k % nx + 0.5) * C, z0 + (Math.floor(k / nx) + 0.5) * C], ok = (k: number) => { const [x, z] = at(k); return w.at(x, z, y) === n && w.free(x, z, y, room); };
      const nearest = ([x, z]: number[]) => { let best = -1, d = near; for (let k = 0; k < nx * nz; k++) { const [a, b] = at(k), e = Math.hypot(a - x, b - z); if (e < d && ok(k)) { d = e; best = k; } } return best; };
      const a = nearest(from), b = nearest(to); if (a < 0 || b < 0) return null; const grabs = spots.filter(([, [x, z], h]) => Math.abs(h - y) < 0.4 && x > x0 - 1 && x < x1 + 1 && z > z0 - 1 && z < z1 + 1), queue = [a]; came[a] = a;
      for (let q = 0; q < queue.length && came[b] < 0; q++) { const c = queue[q], i = c % nx, j = Math.floor(c / nx), [x, z] = at(c); for (const [p, r] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) { const k = c + r * nx + p; if (i + p < 0 || i + p >= nx || j + r < 0 || j + r >= nz || came[k] >= 0 || !ok(k)) continue; if (grabs.some(([l, [u, s]]) => Math.hypot(x - u, z - s) < GRAB && (p * (l.x - u) + r * (l.z - s)) / Math.hypot(l.x - u, l.z - s) > 0.3)) continue; came[k] = c; queue.push(k); } }
      if (came[b] < 0) return null; const list = [b]; while (list.at(-1) !== a) list.push(came[list.at(-1)!]); return list.reverse().filter((_, i) => i % 2 === 0 || i === list.length - 1).map(at);
    };
    /** Walk along points with the key for ahead held down. Answers what went wrong, or null. */
    const follow = (points: [number, number][] | null, y: number, want?: any) => {
      if (!points) return `no way from ${where()}`; key('KeyW', true); let k = 0, idle = 0, bad: string | null = null;
      while (k < points.length && !bad) { const dx = points[k][0] - w.x, dz = points[k][1] - w.z; if (Math.hypot(dx, dz) < 0.07) { k++; idle = 0; continue; } w.yaw = Math.atan2(dz, dx); tick(); if (want && w.climbing?.ladder === want) break; /* the ladder that the way leads to may take hold a step early */ if (w.climbing) bad = `taken by a ladder at ${where()}`; else if (Math.abs(w.y - y) > 0.05) bad = `off the floor at ${where()}`; else if (!w.free(w.x, w.z, w.y, 0.2)) bad = `in a wall at ${where()}`; else if (++idle > 240) bad = `stuck at ${where()}`; }
      key('KeyW', false); rest(0.5); return bad;
    };
    /** Up or down one ladder, from wherever somebody stands on that floor. */
    const climb = (l: any, up: boolean, box: number[]) => {
      const [from, y0, y1, n0, n1] = up ? [l.foot, l.y0, l.y1, l.low, l.high] : [l.top, l.y1, l.y0, l.high, l.low], what = `ladder ${n0} to ${n1} at ${l.x.toFixed(1)} ${l.z.toFixed(1)}`; if (w.level !== n0) return `${what}: starts on ${where()}`;
      const way = follow(route(n0, y0, [w.x, w.z], from, box), y0, l); if (way) return `${what}: ${way}`; w.yaw = Math.atan2(l.z - from[1], l.x - from[0]); key('KeyW', true); let t = 0; while (!w.climbing && t++ < 90) tick();
      if (w.climbing?.ladder !== l || w.climbing.way !== (up ? 1 : -1)) { key('KeyW', false); return `${what}: no hold on it at ${where()}`; }
      let last = w.y, back = false; for (t = 0; w.climbing && t < 1200; t++) { tick(); if ((w.y - last) * (up ? 1 : -1) < -0.001) back = true; last = w.y; } key('KeyW', false); rest(0.5);
      if (w.climbing || Math.abs(w.y - y1) > 0.02 || w.level !== n1) return `${what}: ends at ${where()}, not on ${n1} at ${y1}`; if (back) return `${what}: slips back`; if (!w.free(w.x, w.z, w.y, 0.2)) return `${what}: ends in a wall at ${where()}`; if (n1 >= plan.AREAS[0] && !walk.near.includes(plan.DECK)) return `${what}: the ship outside is not drawn on ${n1}`; return null;
    };
    /** The ladders of one bridge on one side, from the open deck upwards. */
    const ladder = (x: number, side: number) => [plan.DECK, ...plan.AREAS.slice(0, -1)].map((low) => ladders.find((l) => l.low === low && Math.abs(l.x - x) < 1.2 && l.z * side > 0));
    (window as any).reefer = { plan, app, v, walk, w, key, tick, rest, where, route, follow, climb, ladder, on: (x: number) => [x - 1.2, x + 1.2, -plan.HALF - 0.3, plan.HALF + 0.3], beside: (x: number, side: number) => side > 0 ? [x - 8, x + 8, 22, 31] : [x - 8, x + 8, -31, -22] };
  }, PLAN);
}
/** The floors are there, and each has a map of what stands on it. */
const floors = async (page: Page) => expect(await page.evaluate(() => { const { w, plan } = (window as any).reefer; return plan.AREAS.filter((n: number, i: number) => w.maps.has(n) && plan.XS.every((x: number) => w.at(x + 0.3, 0, plan.FLOORS[i]) === n)); }), 'floors of the reefer bridges, on all four of them').toEqual(AREAS);

test('every refrigerated container has a socket of its own within reach, and some are connected on every bridge', () => {
  expect(SOCKETS.length).toBe(REEFER_BRIDGES.length * REEFER_ROWS * REEFER_TIERS); expect(new Set(SOCKETS.map((s) => s.at.map((v) => v.toFixed(3)).join())).size).toBe(SOCKETS.length); expect(new Set(SOCKETS.map((s) => `${s.bay}/${s.row}/${s.tier}`)).size).toBe(SOCKETS.length);
  let nearest = Infinity; SOCKETS.forEach((a, i) => { for (const b of SOCKETS.slice(i + 1)) nearest = Math.min(nearest, Math.hypot(...a.at.map((v, k) => v - b.at[k]))); }); expect(nearest).toBeGreaterThan(0.3);
  for (const s of SOCKETS) {
    const what = `bay ${s.bay}, row ${s.row}, tier ${s.tier}`, [x, y, z] = s.at, off = x - REEFER_BRIDGES[s.bridge].x, high = y - REEFER_FLOORS[s.tier]; expect(high, what).toBeGreaterThanOrEqual(0.9); expect(high, what).toBeLessThanOrEqual(1.6);
    expect(off, `${what}: beside the way`).toBeGreaterThan(REEFER_BRIDGE.way[1]); expect(off, `${what}: clear of the containers`).toBeLessThan(REEFER_END); expect(off - REEFER_BRIDGE.way[1], `${what}: an arm's length`).toBeLessThan(0.6); expect(Math.abs(z), `${what}: on the bridge`).toBeLessThan(REEFER_BRIDGE.half);
  }
  REEFER_BRIDGES.forEach(({ bay }, bridge) => { const own = REEFER_SLOTS.filter((s) => s.bridge === bridge), on = own.filter(plugged).length; expect(own.every((s) => s.bay === bay)).toBe(true); expect(on, `connected at bay ${bay}`).toBeGreaterThan(0); expect(on, `connected at bay ${bay}`).toBeLessThan(own.length); });
  const share = REEFER_SLOTS.filter(plugged).length / REEFER_SLOTS.length, machines = REEFER_SLOTS.filter(isReeferMachine); console.log(`${SOCKETS.length} sockets, nearest two ${nearest.toFixed(2)} m apart, ${Math.round(share * 100)} % connected`);
  expect(share).toBeGreaterThanOrEqual(0.5); expect(share).toBeLessThanOrEqual(0.8); expect(machines.length).toBe(4); expect(machines.every(plugged)).toBe(true);
});

test('the ladders lead from the open deck to the top floor and down again, on all four bridges and both sides', async ({ page }) => {
  const errors = await open(page); await teach(page); await floors(page);
  const result = await page.evaluate(() => {
    const { plan, w, climb, ladder, on, beside } = (window as any).reefer, bad: string[] = [], ways: Record<string, [number, number][]> = {};
    for (const x of plan.XS) for (const side of [-1, 1]) {
      const what = `${x} ${side < 0 ? 'port' : 'starboard'}`, list = ladder(x, side), seen: [number, number][] = ways[what] = []; if (!list.every(Boolean)) { bad.push(`${what}: ladders from ${list.map((l: any) => l?.low)}`); continue; }
      w.place(plan.DECK, [x - 4, x + 4].find((a) => w.free(a, side * 28.4, 33.2, 0.3)) ?? x, side * 28.4); /* the rescue boat lies abaft one of them */ for (const up of [true, false]) for (const l of up ? list : [...list].reverse()) { if (bad.some((b) => b.startsWith(what))) break; const s = climb(l, up, (up ? l.low : l.high) === plan.DECK ? beside(x, side) : on(x)); if (s) bad.push(`${what}, ${s}`); else seen.push([w.level, +w.y.toFixed(2)]); }
    }
    return { bad, ways };
  });
  const up = AREAS.map((n, i) => [n, REEFER_FLOORS[i]]), there = [...up, ...up.slice(0, -1).reverse()]; expect(result.bad).toEqual([]); expect(Object.keys(result.ways).length).toBe(REEFER_BRIDGES.length * 2);
  for (const [what, way] of Object.entries(result.ways)) { expect(way.slice(0, -1), what).toEqual(there); expect(way.at(-1)![0], what).toBe(DECK); expect(way.at(-1)![1], what).toBeCloseTo(33.2, 1); }
  // Once more as it goes for a person: the key is held down while the pictures run
  const at = () => page.evaluate(() => { const { w } = (window as any).reefer; return [w.level, +w.y.toFixed(2), !!w.climbing]; }); await page.evaluate(() => { const { plan, w, ladder } = (window as any).reefer, [l] = ladder(plan.XS[1], 1); w.place(l.low, ...l.foot, Math.atan2(l.z - l.foot[1], l.x - l.foot[0])); });
  await page.keyboard.down('KeyW'); await expect.poll(at, { timeout: 15_000, intervals: [50] }).toEqual([AREAS[0], REEFER_FLOORS[0], false]); await page.keyboard.up('KeyW'); await page.waitForTimeout(300); expect(await at()).toEqual([AREAS[0], REEFER_FLOORS[0], false]); expect(errors).toEqual([]);
});

test('every floor leads from one side of the ship to the other, past the openings for the ladders', async ({ page }) => {
  const errors = await open(page); await teach(page); await floors(page);
  const result = await page.evaluate(() => {
    const { plan, w, route, follow, on } = (window as any).reefer, bad: string[] = []; let metres = 0;
    for (const x of plan.XS) for (const [i, n] of plan.AREAS.entries()) { const y = plan.FLOORS[i], ends = [-1, 1].map((d) => [x + 0.2, d * (plan.HALF - 0.6)]), way = route(n, y, ends[0], ends[1], on(x), 0.235, 0.8); if (!way) { bad.push(`${x} floor ${n}: no way across`); continue; }
      w.place(n, ...way[0]); for (const points of [way, [...way].reverse()]) { const s = follow(points, y); if (s) { bad.push(`${x} floor ${n}: ${s}`); break; } metres += way.length * 0.1; } }
    return { bad, metres: Math.round(metres) };
  });
  console.log(`${result.metres} m walked across the floors`); expect(result.bad).toEqual([]); expect(result.metres).toBeGreaterThan(1500); expect(errors).toEqual([]);
});

test('nobody who pushes against the rails, the posts and the ladder openings of a reefer bridge falls or gets through', async ({ page }) => {
  const errors = await open(page); await teach(page); await floors(page);
  const result = await page.evaluate(() => {
    const { plan, w, where, route, on } = (window as any).reefer, bad: string[] = [], levels = new Set<number>(); let seed = 29, metres = 0, pushes = 0; const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    /** One step, and what is wrong with it. On a ladder somebody may change floors; otherwise never. */
    const step = (dt: number, steps: any) => {
      const a = [w.x, w.y, w.z], l = w.level, held = !!w.climbing; w.step(dt, steps); const d = Math.hypot(w.x - a[0], w.z - a[2]), climbs = held || !!w.climbing, n = w.level; metres += d; levels.add(n); if (!n) return 'nowhere'; if (!climbs && n !== l) return `from ${l} to another floor`; if (!climbs && Math.abs(w.y - a[1]) > 0.05) return 'fall'; if (!climbs && d > 4.2 * dt + 0.12) return 'jump'; if (!w.climbing && !w.free(w.x, w.z, w.y, 0.2)) return 'in a wall';
      if (w.climbing || n === plan.DECK) return Math.abs(w.z) > 30.6 ? 'overboard' : null; const off = Math.min(...plan.XS.map((x: number) => Math.abs(w.x - x))); return !plan.AREAS.includes(n) ? 'on a wrong floor' : off > plan.RAIL || Math.abs(w.z) > plan.HALF ? 'through the rail' : null;
    };
    // Everywhere along every floor, hard against what is there, in twelve directions
    for (const x of plan.XS) for (const [i, n] of plan.AREAS.entries()) for (let z = -plan.HALF + 0.5; z < plan.HALF; z += 1.9) for (let q = 0; q < 12 && bad.length < 12; q++) {
      const off = [0.3, 0.2, 0.1, 0].find((o) => w.at(x + o, z, plan.FLOORS[i]) === n && w.free(x + o, z, plan.FLOORS[i], 0.235)); if (off === undefined) break; w.place(n, x + off, z, q * Math.PI / 6 + 0.1); pushes++; for (let t = 0; t < 36; t++) { const s = step(1 / 30, { ahead: 1, right: 0, fast: true }); if (s) { bad.push(`pushed at ${x} floor ${n} ${z.toFixed(1)} towards ${q * 30}: ${s}, ${where()}`); break; } }
    }
    // At random, as in walk.spec.ts, also with the long steps of a slow computer. Whoever has walked there can still walk to the side of the ship
    for (let run = 0; run < 96 && bad.length < 12; run++) {
      const x = plan.XS[run % 4], i = (run >> 2) % 4, z = (rand() - 0.5) * 2 * (plan.HALF - 1), start = [0.3, 0.2, 0.1, 0].map((o) => x + o).find((a) => w.at(a, z, plan.FLOORS[i]) === plan.AREAS[i] && w.free(a, z, plan.FLOORS[i], 0.235)); if (start === undefined) continue; w.place(plan.AREAS[i], start, z, rand() * 6.28); let turn = 0, side = 0, lost = false;
      for (let t = 0; t < 900; t++) { if (t % 25 === 0) { turn = (rand() - 0.5) * 0.16; side = Math.round(rand() * 2 - 1); } w.yaw += turn; const s = step(run % 4 === 1 ? 0.05 + rand() * 0.2 : 0.005 + rand() * 0.065, { ahead: rand() < 0.94 ? 1 : -1, right: side, fast: rand() < 0.5 }); if (s) { bad.push(`run ${run}/${t}: ${s}, ${where()}`); lost = true; break; } }
      const k = plan.AREAS.indexOf(w.level); if (!lost && !w.climbing && k >= 0 && ![-1, 1].some((d) => route(w.level, plan.FLOORS[k], [w.x, w.z], [plan.XS.reduce((a: number, b: number) => Math.abs(b - w.x) < Math.abs(a - w.x) ? b : a) + 0.2, d * (plan.HALF - 0.6)], on(plan.XS.reduce((a: number, b: number) => Math.abs(b - w.x) < Math.abs(a - w.x) ? b : a)), 0.225, 0.8))) bad.push(`caught, run ${run}: ${where()}`);
    }
    return { bad, pushes, metres: Math.round(metres), levels: [...levels].sort((a, b) => a - b) };
  });
  console.log(`${result.pushes} pushes, ${result.metres} m, on ${result.levels}`); expect(result.bad).toEqual([]); expect(result.pushes).toBeGreaterThan(4000); expect(result.metres).toBeGreaterThan(3000); for (const n of AREAS) expect(result.levels).toContain(n); expect(errors).toEqual([]);
});

test('the open deck stays passable on both sides beside the hatches, past all four bridges', async ({ page }) => {
  const errors = await open(page); await teach(page);
  const result = await page.evaluate(() => {
    const { plan, w, route, follow } = (window as any).reefer, bad: string[] = [], from = Math.min(...plan.XS) - 6, to = Math.max(...plan.XS) + 6; let metres = 0;
    for (const side of [-1, 1]) {
      const box = [from - 1, to + 1, side > 0 ? 24 : -31, side > 0 ? 31 : -24], way = route(plan.DECK, 33.2, [from, side * 28.4], [to, side * 28.4], box, 0.3, 1), what = side < 0 ? 'port' : 'starboard'; if (!way) { bad.push(`${what}: no way 0.6 m wide`); continue; }
      w.place(plan.DECK, ...way[0]); for (const points of [way, [...way].reverse()]) { const s = follow(points, 33.2); if (s) { bad.push(`${what}: ${s}`); break; } metres += to - from; }
    }
    return { bad, metres: Math.round(metres), length: to - from };
  });
  expect(result.bad).toEqual([]); expect(result.metres).toBe(Math.round(result.length * 4)); expect(errors).toEqual([]);
});

test('whoever looks at a socket reads whether the container is connected', async ({ page }) => {
  const errors = await open(page); await teach(page); await floors(page);
  /** Stand before a socket and look at it. */
  await page.evaluate(() => { const r = (window as any).reefer, { plan, w } = r; r.face = (s: any) => { const [x, y, z] = s.at, off = [0.4, 0.5, 0.6, 0.7, 0.8].find((o) => w.at(x - o, z, plan.FLOORS[s.tier]) === s.area && w.free(x - o, z, plan.FLOORS[s.tier], 0.235)); if (off === undefined) return false; w.place(s.area, x - off, z, 0); w.pitch = Math.atan2(y - w.y - 1.64, off); return true; }; });
  const wrong = await page.evaluate(() => { const { plan, walk, face } = (window as any).reefer; return plan.SOCKETS.map((s: any) => { const name = face(s) ? walk.look()?.name : 'nobody can stand before it'; return name === s.name ? null : `bay ${s.bay}, row ${s.row}, tier ${s.tier}: ${name}, not ${s.name}`; }).filter(Boolean); }); expect(wrong.slice(0, 12)).toEqual([]);
  const seen = page.locator('.walk-seen strong'); for (const s of [SOCKETS.find((q) => q.bridge === 1 && q.tier === 1 && plugged(q))!, SOCKETS.find((q) => q.bridge === 1 && q.tier === 1 && !plugged(q))!, SOCKETS.find(isReeferMachine)!]) { await page.evaluate((s) => (window as any).reefer.face(s), s); await expect(seen).toBeVisible(); await expect(seen).toHaveText(s.name); }
  expect(errors).toEqual([]);
});

test('the sockets are drawn beside whoever walks there, and not far away', async ({ page }) => {
  const errors = await open(page); await teach(page);
  const result = await page.evaluate(async (bow) => {
    const { plan, v, walk, w } = (window as any).reefer, V = v.camera.position.constructor; let top = v.hull; while (top.parent) top = top.parent; walk.lean = false; // also what this person does not look at
    /** Corners of everything that is drawn now inside a small box round each socket of a bridge, where nothing else has its place. */
    const count = (bridge: number) => {
      const list = plan.SOCKETS.filter((s: any) => s.bridge === bridge), n = list.map(() => 0), x = list[0].at[0], p = new V(), lo = new V(), hi = new V(); top.updateMatrixWorld(true);
      top.traverseVisible((o: any) => {
        const a = o.isMesh && o.layers.mask && o.geometry.attributes.position; if (!a) return; o.geometry.boundingBox ?? o.geometry.computeBoundingBox(); const b = o.geometry.boundingBox;
        for (let i = 0; i < (o.isInstancedMesh ? o.count : 1); i++) {
          const m = o.matrixWorld.clone(); if (o.isInstancedMesh) { const own = m.clone(); o.getMatrixAt(i, own); m.multiply(own); } lo.setScalar(Infinity); hi.setScalar(-Infinity); for (let c = 0; c < 8; c++) { p.set(c & 1 ? b.max.x : b.min.x, c & 2 ? b.max.y : b.min.y, c & 4 ? b.max.z : b.min.z).applyMatrix4(m); lo.min(p); hi.max(p); } if (hi.x * 4 + 200 < x - 0.11 || lo.x * 4 + 200 > x + 0.15) continue;
          for (let k = 0; k < a.count; k++) { p.fromBufferAttribute(a, k).applyMatrix4(m); const px = p.x * 4 + 200, py = p.y * 4 + 15.5, pz = p.z * 4; if (Math.abs(px - x - 0.02) > 0.13) continue; const row = list.findIndex((s: any) => Math.abs(pz - s.at[2]) < 0.2 && Math.abs(py - s.at[1]) < 0.25); if (row >= 0) n[row]++; }
        }
      }); return n;
    };
    const frames = async () => { for (let i = 0; i < 4; i++) await new Promise((r) => requestAnimationFrame(r)); }, out: { bare: number; near: number; far: number }[] = [];
    for (const [bridge, x] of plan.XS.entries()) { w.place(plan.DECK, x - 4, 28.4, 0); await frames(); const near = count(bridge); w.place(plan.DECK, x > 270 ? 120 : bow, x > 270 ? 28.4 : 0, 0); await frames(); const far = count(bridge), sum = (l: number[]) => l.reduce((a, b) => a + b, 0); out.push({ bare: near.filter((n: number) => n < 12).length, near: sum(near), far: sum(far) }); }
    walk.lean = true; return out;
  }, 390);
  console.log(`corners near and far: ${result.map((r) => `${r.near}/${r.far}`).join(', ')}`);
  for (const [i, r] of result.entries()) { expect(r.bare, `sockets that are not drawn, bridge ${i + 1}`).toBe(0); expect(r.far, `drawn from far away, bridge ${i + 1}`).toBeLessThan(r.near / 4); } expect(errors).toEqual([]);
});
