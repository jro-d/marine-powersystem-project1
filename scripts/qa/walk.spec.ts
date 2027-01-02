// A test person walks through the ship: to every room and back, along the open deck and through the engine room, up and down stairs and
// ladders, in the lift, and at random against everything.
import { expect, test, type Page } from './no-mouse';

async function open(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 400)); });
  await page.goto('/'); await page.waitForFunction(() => Boolean((window as any).app?.vessel?.hull?.userData?.hullRoot), null, { timeout: 25_000 });
  await page.locator('#startWalk').click();
  await page.waitForFunction(() => { const w = (window as any).app.vessel.walk; return w?.group.visible && [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 19, 20, 56, 72, 82].every((n) => w.has(n)); }, null, { timeout: 60_000 });
  return errors;
}
/** Tools for the test person, in the page. */
async function teach(page: Page) {
  await page.evaluate(() => {
    const { app } = window as any, walk = app.vessel.walk, w = walk.walker, C = 0.1, X0 = 269.9, Z0 = -31, NX = 172, NZ = 620, HOME = [277.45, 2.2];
    const floorY = (n: number) => { const [x, y, z] = [w.x, w.y, w.z]; w.place(n, HOME[0], HOME[1], w.yaw); const at = w.y; w.x = x; w.y = y; w.z = z; return at; };
    /** Cells of a deck that can be reached from the corridor, each with the cell it was reached from. */
    const flood = (n: number, from = HOME) => {
      const y = floorY(n), came = new Int32Array(NX * NZ).fill(-1), at = (i: number, j: number) => [X0 + (i + 0.5) * C, Z0 + (j + 0.5) * C] as const;
      const ok = (x: number, z: number) => w.free(x, z, y, 0.235) && !(n < 9 && (Math.abs(z) > 23.75 || x < 270.3 || x > 275.2 && x < 276.95 && z > 3.7 && z < 5) || x < 275.3 && z > -0.05 && z < 3.15);
      const start = Math.floor((from[1] - Z0) / C) * NX + Math.floor((from[0] - X0) / C), queue = [start]; came[start] = start;
      for (let q = 0; q < queue.length; q++) { const c = queue[q], i = c % NX, j = Math.floor(c / NX); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const p = i + a, r = j + b, k = r * NX + p; if (p < 0 || r < 0 || p >= NX || r >= NZ || came[k] >= 0 || !ok(...at(p, r))) continue; came[k] = c; queue.push(k); } }
      return { came, at: (k: number) => at(k % NX, Math.floor(k / NX)), cell: (x: number, z: number) => Math.floor((z - Z0) / C) * NX + Math.floor((x - X0) / C), start, cells: queue };
    };
    /** Walk along points with the real steps of the walker. Answers the point where it got stuck, or null. */
    const follow = (points: (readonly [number, number])[]) => {
      let k = 0, idle = 0, held = false; for (let t = 0; t < 40_000 && k < points.length; t++) {
        // Off a ladder the way goes on from its end, also when it took hold a step early
        if (held && !w.climbing) { const j = points.findIndex(([x, z], i) => i >= k && Math.hypot(x - w.x, z - w.z) < 0.16); if (j >= 0) k = j; } held = !!w.climbing;
        const [x, z] = points[k], dx = x - w.x, dz = z - w.z, d = Math.hypot(dx, dz); if (d < 0.16) { k++; idle = 0; continue; }
        w.yaw = Math.atan2(dz, dx); w.step(1 / 30, { ahead: 1, right: 0, fast: false }); if (++idle > 240) return [w.level, +w.x.toFixed(2), +w.z.toFixed(2), +x.toFixed(2), +z.toFixed(2)];
      }
      return k < points.length ? [w.level, w.x, w.z] : null;
    };
    const path = (f: ReturnType<typeof flood>, to: number) => { const list: number[] = []; for (let c = to; c !== f.start; c = f.came[c]) list.push(c); list.reverse(); const p = list.filter((_, i) => i % 3 === 2 || i === list.length - 1).map((c) => f.at(c)); return p; };
    /** The same for the whole ship at once: every place that can be reached from the corridor of deck 1 without a ladder or the lift,
     * and the floors of the lashing bridges (84 to 87), to which only ladders lead. */
    const survey = () => {
      const SX = -3, SZ = -32, SNX = 4075, SNZ = 640, seen = new Map<number, Int32Array>(), key: number[] = [], ys: number[] = [], came: number[] = [], levels: number[] = [], spots = w.places.ladders.filter((l: any) => l.high >= 84).flatMap((l: any) => [[l.low, l.foot, l.top, l.y1], [l.high, l.top, l.foot, l.y0]].map(([n, at, to, y]: any) => ({ n, at, to, y }))) as { n: number; at: [number, number]; to: [number, number]; y: number }[], layer = (n: number) => { let s = seen.get(n); if (!s) seen.set(n, s = new Int32Array(SNX * SNZ).fill(-1)); return s; };
      const cell = (x: number, z: number) => Math.floor((z - SZ) / C) * SNX + Math.floor((x - SX) / C), at = (k: number) => [SX + (k % SNX + 0.5) * C, SZ + (Math.floor(k / SNX) + 0.5) * C] as [number, number];
      const put = (k: number, y: number, from: number, own?: Int32Array) => { if (own && own[k] >= 0) return; const [x, z] = at(k), f = w.floor(x, z, y); if (f === null || !w.free(x, z, f, 0.235)) return; const n = w.at(x, z, f), s = layer(n); if (s[k] >= 0) return; s[k] = key.length; key.push(k); ys.push(f); came.push(from); levels.push(n); };
      put(cell(277.45, 10.05), 33.23, -1); for (let q = 0; q < key.length; q++) { const own = layer(levels[q]), k = key[q]; 
        // At its foot and at its top a ladder takes hold of whoever walks towards it: close by, ways lead only past it, along the ship, so that they can be walked both ways, and from the very spot one leads up or down
        const [x, z] = at(k), n = levels[q], near = n === 10 || n >= 84 ? spots.filter((p) => p.n === n && Math.hypot(p.at[0] - x, p.at[1] - z) < 0.5) : []; for (const p of near) if (Math.hypot(p.at[0] - x, p.at[1] - z) < 0.08) put(cell(...p.to), p.y, q);
        for (const o of [1, -1, SNX, -SNX]) if (!near.length || Math.abs(o) === 1) put(k + o, ys[q], q, own);
      }
      /** Way from the corridor to the reached place that is nearest to this one, or null. */
      const find = (n: number, x: number, z: number, reach = 0.8) => { const s = layer(n); let best = -1, d = reach; const r = Math.ceil(reach / C); for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { const k = cell(x + i * C, z + j * C), q = s[k]; if (q === undefined || q < 0) continue; const [a, b] = at(k), e = Math.hypot(a - x, b - z); if (e < d) { d = e; best = q; } } return best; };
      const back = (q: number) => { const list: number[] = []; for (; q >= 0; q = came[q]) list.push(q); return list; }, points = (list: number[]) => list.filter((q, i) => i % 3 === 2 || i === list.length - 1 || Math.abs(ys[list[i + 1]] - ys[q]) > 1 || i > 0 && Math.abs(ys[list[i - 1]] - ys[q]) > 1).map((q) => at(key[q]));
      const way = (n: number, x: number, z: number, reach = 0.8) => { const best = find(n, x, z, reach); return best < 0 ? null : points(back(best).reverse()); };
      /** From one reached place to another: back to where the two ways part, and on from there. */
      const between = (a: number, b: number) => { const from = back(a), to = back(b); while (from.length > 1 && to.length > 1 && from.at(-2) === to.at(-2)) { from.pop(); to.pop(); } return points([...from, ...to.reverse().slice(1)]); };
      return { way, find, between, size: key.length, pick: (r: number) => { const q = Math.floor(r * key.length); return { n: levels[q], at: at(key[q]), y: ys[q] }; }, known: (n: number, x: number, z: number) => { const s = seen.get(n); if (!s) return false; for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) if (s[cell(x + i * C, z + j * C)] >= 0) return true; return false; }, levels: [...seen.keys()].sort((a, b) => a - b), area: (n: number) => (seen.get(n) ?? []).reduce((a, v) => a + Number(v >= 0), 0) / 100 };
    };
    (window as any).tour = { app, walk, w, flood, follow, path, HOME, floorY, survey };
  });
}

test('every room, cabin and bridge wing can be walked to and left again', async ({ page }) => {
  const errors = await open(page); await teach(page);
  const result = await page.evaluate(() => {
    const { app, walk, w, flood, follow, path, HOME } = (window as any).tour, closed: string[] = [], stuck: string[] = [], wrong: string[] = []; let visited = 0;
    for (let n = 1; n <= 9; n++) {
      const f = flood(n), goals: { name: string; box: number[] }[] = [];
      if (n === 9) for (const [name, ...box] of [['Port wing', 282, 286.4, -30, -21.5], ['Starboard wing', 282, 286.4, 21.5, 30], ['Chart table', 271.5, 279, -18, -6], ['Front windows', 284, 286, -19, 19]] as [string, ...number[]][]) goals.push({ name, box });
      else for (const r of app.ROOMS.filter((q: any) => q.level === String(n) && q.id !== 'r-emergency')) { const c = r.cabins ?? 1, d = (r.box[3] - r.box[2]) / c; for (let i = 0; i < c; i++) goals.push({ name: `${r.id}${c > 1 ? ` ${i + 1}` : ''}`, box: [r.box[0], r.box[1], r.box[2] + i * d, r.box[2] + (i + 1) * d] }); }
      for (const g of goals) {
        // The free place that lies farthest from the walls of the room
        let best = -1, score = 0, free = 0; for (const c of f.cells) { const [x, z] = f.at(c); const s = Math.min(x - g.box[0], g.box[1] - x, z - g.box[2], g.box[3] - z); if (s < 0.3) continue; free++; if (s > score) { score = s; best = c; } }
        if (best < 0) { closed.push(`${n} ${g.name}`); continue; }
        w.place(n, HOME[0], HOME[1]); const there = path(f, best), a = follow(there); if (a) { stuck.push(`${n} to ${g.name}: ${a}`); continue; }
        const place = walk.place; if (n < 9 && place.id !== undefined && !g.name.startsWith(place.id)) wrong.push(`${g.name} is called ${place.room}`);
        for (let i = 0; i < 150; i++) w.step(1 / 30, { ahead: 0, right: 0 }); // the door falls shut
        const b = follow([...there].reverse().concat([HOME])); if (b) stuck.push(`${n} from ${g.name}: ${b}`); visited++;
      }
    }
    return { closed, stuck, wrong, visited };
  });
  console.log(`${result.visited} places visited`); expect(result.closed).toEqual([]); expect(result.stuck).toEqual([]); expect(result.wrong).toEqual([]); expect(result.visited).toBeGreaterThan(60); expect(errors).toEqual([]);
});

test('the lift goes through an open shaft: no floor or ceiling lies in its way', async ({ page }) => {
  const errors = await open(page); await teach(page);
  const decks: number[] = []; for (const n of [1, 4, 8]) { await page.evaluate((n) => (window as any).app.vessel.walk.walker.place(n, 277.45, 4.35), n); await page.waitForFunction((n) => (window as any).app.vessel.walk.has(n), n, { timeout: 60_000 }); decks.push(n); }
  const flat = await page.evaluate(() => {
    const v = (window as any).app.vessel, walk = v.walk, V = v.camera.position.constructor, found: string[] = []; let ceilings = 0; walk.group.updateMatrixWorld(true); const back = walk.group.matrixWorld.clone().invert(), P = [new V(), new V(), new V()];
    const over = (x: number, z: number) => { const s = P.map((t, k) => { const u = P[(k + 1) % 3]; return (u.x - t.x) * (z - t.z) - (u.z - t.z) * (x - t.x); }); return s.every((e) => e > 0) || s.every((e) => e < 0); };
    walk.group.traverse((o: any) => {
      const at = o.isMesh && !o.isInstancedMesh && o.geometry.attributes.position; if (!at) return; for (let q = o; q; q = q.parent) if (q === walk.car) return; const ix = o.geometry.index, m = back.clone().multiply(o.matrixWorld);
      for (let i = 0; i < (ix ? ix.count : at.count); i += 3) { for (let k = 0; k < 3; k++) P[k].fromBufferAttribute(at, ix ? ix.getX(i + k) : i + k).applyMatrix4(m); const ys = P.map((t) => t.y); if (Math.max(...ys) - Math.min(...ys) > .05 || ys[0] < 33.5 || ys[0] > 63.4) continue; if (over(277.45, 7.3)) ceilings++; for (const [x, z] of [[275.5, 3.9], [275.95, 4.35], [276.45, 4.85]]) if (over(x, z)) found.push(`${ys[0].toFixed(2)} at ${x}`); }
    }); return { found, ceilings };
  });
  expect(flat.ceilings).toBeGreaterThan(2); expect(flat.found).toEqual([]); expect(errors).toEqual([]);
});

test('the stairs lead from deck 1 to the bridge and down again, and the lift stops at every deck', async ({ page }) => {
  const errors = await open(page); await teach(page);
  const result = await page.evaluate(() => {
    const { w, follow, HOME } = (window as any).tour, up: number[] = [], down: number[] = [], lift: number[] = [], stuck: string[] = []; w.place(1, HOME[0], 1.55);
    const go = (what: string, points: [number, number][]) => { const s = follow(points); if (s) stuck.push(`${what}: ${s}`); };
    for (let n = 1; n < 9; n++) { go(`up from ${n}`, [[275.9, 1.55], [275.6, 2.25], [272.2, 2.25], [271.7, 1.55], [272.2, 0.85], [275.6, 0.85], [275.9, 1.2]]); up.push(w.level); }
    const top = w.y; for (let n = 9; n > 1; n--) { go(`down from ${n}`, [[275.6, 0.85], [272.2, 0.85], [271.7, 1.55], [272.2, 2.25], [275.6, 2.25], [275.9, 1.9]]); down.push(w.level); }
    go('to the lift', [[277.45, 1.55], [277.45, 4.35]]); const wait = (until: () => boolean) => { for (let i = 0; i < 3000 && !until(); i++) w.step(1 / 30, { ahead: 0, right: 0 }); };
    for (const n of [4, 8, 2, 7, 1]) {
      w.push(w.doors.get(w.level).find((d: any) => d.kind === 'lift')); wait(() => w.lift.doors === 1 && w.lift.level === w.level); go(`into the lift for ${n}`, [[276, 4.35]]); if (!w.riding) stuck.push(`not in the car for ${n}`);
      w.lift.call(n, true); wait(() => !w.lift.moving && w.lift.doors === 1); lift.push(w.level); go(`out of the lift at ${n}`, [[277.45, 4.35]]);
    }
    return { up, down, lift, stuck, top, end: w.y };
  });
  expect(result.stuck).toEqual([]); expect(result.up).toEqual([2, 3, 4, 5, 6, 7, 8, 9]); expect(result.down).toEqual([8, 7, 6, 5, 4, 3, 2, 1]); expect(result.lift).toEqual([4, 8, 2, 7, 1]); expect(result.top).toBeCloseTo(65.29, 1); expect(result.end).toBeCloseTo(33.23, 1); expect(errors).toEqual([]);
});

test('nobody gets past a door that is shut, and every door opens for whoever walks against it', async ({ page }) => {
  const errors = await open(page); await teach(page);
  const result = await page.evaluate(() => {
    const { w } = (window as any).tour, past: string[] = [], held: string[] = []; let doors = 0, tries = 0;
    for (const [n, list] of w.doors) for (const d of list) {
      if (d.level !== n) continue; doors++; const z = d.along === 'z', across = () => (z ? w.x : w.z) - d.at, beside = () => Math.abs((z ? w.z : w.x) - d.mid);
      for (const side of [1, -1]) { let went = false, asked = false, stood = false;
        for (let off = -d.width / 2 - 0.45; off <= d.width / 2 + 0.451; off += 0.075) {
          const x = z ? d.at + side * 0.5 : d.mid + off, y = z ? d.mid + off : d.at + side * 0.5; for (const l of w.doors.values()) for (const q of l) { q.open = 0; q.want = false; } w.place(n, x, y); if (w.level !== n || !w.free(x, y, w.y, 0.235)) continue; tries++; stood ||= Math.abs(off) < 0.1;
          w.yaw = z ? (side > 0 ? Math.PI : 0) : -side * Math.PI / 2; for (let i = 0; i < (d.kind === 'sliding' ? 90 : 40); i++) { const before = across(), y0 = w.y; w.step(1 / 30, { ahead: 1, right: 0 }); if (d.want && Math.abs(off) < 0.1) asked = true; if (Math.abs(w.y - y0) > 0.3) break; if (before * side > 0 && across() * side <= 0) { const gap = beside() > d.width / 2 + 0.2 && d.kind !== 'fire'; /* another opening beside it */ if (!gap && (d.open <= 0.6 || beside() > d.width / 2)) past.push(`${d.kind} ${d.name} on ${n}, ${off.toFixed(2)} from its middle, open ${d.open.toFixed(2)}`); else if (!gap) went = true; break; } }
        }
        if (stood && !went && d.kind !== 'lift' && d.kind !== 'shut') held.push(`${d.kind} ${d.name} on ${n} from side ${side}, asked ${asked}`);
      }
    }
    return { past, held, doors, tries };
  });
  console.log(`${result.doors} doors tried ${result.tries} times`); expect(result.past).toEqual([]); expect(result.held).toEqual([]); expect(result.doors).toBeGreaterThan(100); expect(errors).toEqual([]);
});

/** Places outside the house: where somebody stands there, and what the place is called. */
const PLACES: [name: string, level: number, x: number, z: number, room: string | RegExp][] = [
  ['bow', 10, 396, 3, 'Forecastle'], ['stern', 10, 2, 6, 'After mooring deck'], ['port side amidships', 10, 200, -29.3, 'port side'], ['starboard side amidships', 10, 200, 29.3, 'starboard side'], ['shore connection', 10, 103, -28, 'port side'], ['last passage before the bow, port', 10, 357, -25, /Between|port/], ['last passage before the bow, starboard', 10, 357, 25, /Between|starboard/],
  ['emergency generator room', 1, 277.5, -12.5, /mergency/], ['CO2 room', 10, 104, -19, 'CO₂ room'], ['gas bottle store', 10, 103.4, 19.5, 'Gas bottle store'], ['paint store', 10, 106.6, 19.5, 'Paint store'], ['port casing platform', 11, 84.2, -16.4, 'Upper platform'], ['ventilation fan', 11, 103.8, 8, 'Ventilation fan'],
  ['fourth floor, aft', 12, 77.6, 0, 'Fourth floor'], ['switchboard room A', 12, 97, 0, 'Main switchboard rooms'], ['control room', 12, 113, 2.5, 'Control room'], ['workshop', 12, 99, 22, 'Workshop'], ['spare parts store', 12, 95, -22, 'Spare parts store'], ['walkway along the port engine', 13, 95, -5.25, 'Walkways along the engines'], ['walkway along the starboard engine', 13, 95, 15.55, 'Walkways along the engines'],
  ['second floor, aft', 13, 83.5, 0, 'Second floor'], ['fuel heater room', 13, 107.6, -18, 'Fuel heater room'], ['coolers on the second floor', 13, 113, 17, 'Second floor'],
  ['third floor, aft', 70, 84, 0, 'Third floor'], ['engine stores', 70, 107.6, -16.8, 'Engine stores'], ['electrical workshop', 70, 108, 17, 'Electrical workshop'], ['welding shop', 70, 121, 17, 'Welding shop'],
  ['fifth floor, forward', 71, 116, 0, 'Fifth floor'], ['incinerator room', 71, 108.2, -17.4, 'Incinerator room'], ['engine changing room', 71, 98, -22, 'Engine changing room'], ['laboratory', 71, 98, 22, 'Oil and water laboratory'], ['purifier room', 14, 111.4, -17.4, 'Purifier room'],
  ['between the main engines', 14, 96, 0, 'Lowest floor'], ['generators', 14, 125.4, 0, 'Lowest floor'], ['shaft line', 14, 79, 13.7, 'Lowest floor'], ['beside the escape trunk', 14, 78, 25, 'Lowest floor'], ['port shaft tunnel', 45, 69, -8.85, 'port shaft tunnel'], ['starboard stern tube seal', 46, 57.6, 8.85, 'starboard shaft tunnel'], ['port stern tube seal', 46, 57.6, -8.85, 'port shaft tunnel'], ['top of the escape trunk', 10, 80.7, 22.3, 'Escape trunk'], ['port passage', 15, 200, -28, 'port passage'], ['starboard passage, forward end', 15, 266, 28, 'starboard passage'],
  ['casing, lower walkway', 16, 105, 17.6, 'Outside walkway'], ['casing, upper walkway', 17, 105, -17.6, 'Outside walkway'], ['casing top', 18, 105, 6, 'Top, below the funnels'], ['port lifeboat', 2, 274, -24.9, 'Lifeboat deck'], ['walkway of deck 5', 5, 278, 24.6, 'Outside walkway'], ['walkway behind the bridge', 9, 268.6, 12, 'Outside walkway'],
  ['steering gear room, port', 19, 9.7, -14.5, 'Steering gear room'], ['steering gear room, starboard', 19, 4, 12, 'Steering gear room'], ['telephone to the bridge', 19, 14.9, 0, 'Steering gear room'], ['lobby at the bow', 34, 363.8, -2, 'Stairs to the bow thrusters'], ['bow thruster motors', 20, 345.8, 6, 'Bow thruster room'], ['forward end of the bow thruster room', 20, 360, 4, 'Bow thruster room'], ['below the thruster tunnels', 33, 345.8, 0, 'Below the thruster tunnels'], ['work bench below the tunnels', 33, 354, -2.4, 'Below the thruster tunnels'],
  ['empty cells of hold 3', 56, 251, 12, 'Cargo hold 3'], ['port side of hold 3', 56, 259.6, -23, 'Cargo hold 3'], ['behind the containers in hold 3', 56, 244.7, -20, 'Cargo hold 3'],
  ['emergency fire pump', 72, 276, 5.4, 'Emergency fire pump room'], ['fuel transfer pumps', 72, 277.2, -4.2, 'Emergency fire pump room'], ['ballast filters', 73, 274.8, -5.4, 'Ballast water treatment room'], ['cooling machines', 73, 274.4, 3.2, 'Ballast water treatment room'], ['sewage plant', 74, 275.7, -5.8, 'Sewage treatment room'], ['hot water tanks', 74, 273.2, 6, 'Sewage treatment room'], ['refrigerated container switchboards, port', 75, 277, -5, 'Refrigerated container switchboards'], ['refrigerated container switchboards, starboard', 75, 277, 5, 'Refrigerated container switchboards'],
  ['rope store', 82, 376, 0, 'Rope store'], ['port chain locker', 82, 375.8, -6.5, 'Rope store'], ['garbage room', 10, 98.8, -19.5, 'Garbage room'], ['port bunker station', 10, 270.1, -27.2, 'port side'], ['rescue boat', 10, 289.6, 27.2, 'starboard side'],
  ['first floor of a lashing bridge, port end', 84, 229.7, -29.5, /bay 12/], ['second floor of a lashing bridge', 85, 244.3, 3, /bay 13/], ['third floor of a lashing bridge', 86, 291.9, 12, /bay 14/], ['top floor of a lashing bridge, starboard end', 87, 306.5, 29.5, /bay 15/]
];

test('the open deck, the engine room and the passages can be walked to and left again, and the ladders climbed', async ({ page }) => {
  const errors = await open(page); await teach(page);
  const result = await page.evaluate((places) => {
    const { walk, w, follow, survey } = (window as any).tour, s = survey(), closed: string[] = [], stuck: string[] = [], names: Record<string, string> = {}, ladders: number[] = [], start: [number, number] = [277.45, 10.05]; let metres = 0;
    const rest = () => { for (let i = 0; i < 150; i++) w.step(1 / 30, { ahead: 0, right: 0 }); };
    for (const [name, n, x, z] of places) {
      const there = s.way(n, x, z); if (!there) { closed.push(name); continue; } w.place(1, ...start); const a = follow(there); if (a) { stuck.push(`to ${name}: ${a}`); continue; } if (w.level !== n) stuck.push(`${name}: on level ${w.level}, not ${n}`);
      names[name] = walk.place.room; rest(); const b = follow([...there].reverse().concat([start])); if (b || w.level !== 1) stuck.push(`from ${name}: ${b} level ${w.level}`); for (let i = 1; i < there.length; i++) metres += 2 * Math.hypot(there[i][0] - there[i - 1][0], there[i][1] - there[i - 1][1]);
    }
    for (const l of w.places.ladders) for (const [from, to, y0, y1, n] of [[l.foot, l.top, l.y0, l.y1, l.low], [l.top, l.foot, l.y1, l.y0, l.high]]) {
      w.place(n, from[0] + (from[0] - l.x) * 0.6, from[1] + (from[1] - l.z) * 0.6); w.yaw = Math.atan2(to[1] - from[1], to[0] - from[0]); if (Math.abs(w.y - y0) > 0.1) stuck.push(`ladder from ${n}: starts at ${w.y}`); for (let i = 0; i < 900 && Math.abs(w.y - y1) > 0.01; i++) w.step(1 / 30, { ahead: 1, right: 0 }); if (Math.abs(w.y - y1) > 0.01 || w.climbing) stuck.push(`ladder from ${n}: ends at ${w.y}`); else ladders.push(w.level); if (!s.known(w.level, w.x, w.z)) stuck.push(`ladder from ${n}: caught at its end`);
    }
    return { closed, stuck, names, ladders, metres: Math.round(metres), levels: s.levels, area: Math.round(s.size / 100) };
  }, PLACES.map(([name, n, x, z]) => [name, n, x, z] as [string, number, number, number]));
  console.log(`${result.metres} m walked to ${PLACES.length} places outside the house and back; ${result.area} m2 can be walked on`);
  expect(result.closed).toEqual([]); expect(result.stuck).toEqual([]); for (const [name, , , , room] of PLACES) expect(result.names[name], name).toMatch(room); expect(result.ladders).toEqual([13, 14, 13, 14, ...Array.from({ length: 8 }, () => [84, 10, 85, 84, 86, 85, 87, 86]).flat()]) /* both sides of four lashing bridges */; expect(result.levels).toEqual(Array.from({ length: 87 }, (_, i) => i + 1).filter((n) => n < 29 || n > 32)) /* 29 to 32 are not in use */; expect(errors).toEqual([]);
});

test('one person walks round the whole ship without a break, to every name on the deck plan, and comes home', async ({ page }) => {
  test.setTimeout(180_000); const errors = await open(page); await teach(page);
  const result = await page.evaluate(() => {
    const { app, walk, w, follow, survey } = (window as any).tour, s = survey(), ui = app.walkUi, bad: string[] = [], goals: { what: string; n: number; q: number }[] = [], levels = new Set<number>(), root = document.querySelector('#walkPlan')!, take = ui.take; let metres = 0;
    // Where the names of the plan are
    ui.take = async () => true; ui.setPlan(true); for (const n of [...root.querySelectorAll<HTMLElement>('nav [data-floor]')].map((b) => Number(b.dataset.floor))) {
      ui.setPlan(true); root.querySelector<HTMLElement>(`nav [data-floor="${n}"]`)!.click(); const names = [...root.querySelectorAll<HTMLElement>('.plan-names button')].map((b) => b.textContent);
      names.forEach((name, i) => { ui.setPlan(true); root.querySelector<HTMLElement>(`nav [data-floor="${n}"]`)!.click(); root.querySelectorAll<HTMLElement>('.plan-names button')[i].click(); const what = `${name} on ${n}`, q = s.find(n, w.x, w.z, 0.6); if (q < 0) bad.push(`no way to ${what}`); else goals.push({ what, n, q }); });
    }
    ui.setPlan(false); ui.take = take;
    // From here on nobody is put anywhere: every metre is walked, and every step is watched
    const start: [number, number] = [277.45, 10.05], home = s.find(1, ...start), step = w.step.bind(w); let now = home, goal = ''; w.place(1, ...start);
    w.step = (dt: number, steps: any) => { const a = [w.x, w.y, w.z], held = !!w.climbing; step(dt, steps); const climbs = held || !!w.climbing, d = Math.hypot(w.x - a[0], w.z - a[2]), where = `to ${goal}: level ${w.level} ${w.x.toFixed(2)} ${w.y.toFixed(2)} ${w.z.toFixed(2)}`; metres += d; levels.add(w.level); if (bad.length > 12) return; if (!w.level) bad.push(`nowhere ${where}`); else if (climbs) return; else if (d > 0.2) bad.push(`jump ${where}`); else if (Math.abs(w.y - a[1]) > 0.3) bad.push(`fall ${where}`); else if (!w.free(w.x, w.z, w.y, 0.2)) bad.push(`in a wall ${where}`); };
    let reached = 0; for (const g of [...goals, { what: 'home', n: 1, q: home }]) {
      goal = g.what; const stuck = follow(s.between(now, g.q)); if (stuck) { bad.push(`stuck to ${g.what}: ${stuck}`); break; } now = g.q; if (w.level !== g.n) bad.push(`${g.what}: on level ${w.level}`); if (!walk.place.room && !walk.place.deck) bad.push(`${g.what} has no name`); reached++;
      for (let i = 0; i < 90; i++) w.step(1 / 30, { ahead: 0, right: 0 }); // looks around, and the doors fall shut
    }
    delete w.step; return { bad, goals: goals.length, reached, metres: Math.round(metres), levels: levels.size, end: [w.level, Math.hypot(w.x - start[0], w.z - start[1])] };
  });
  console.log(`${result.metres} m in one walk to ${result.goals} names on ${result.levels} levels, and home`); expect(result.bad).toEqual([]); expect(result.goals).toBeGreaterThan(100); expect(result.reached).toBe(result.goals + 1); expect(result.end[0]).toBe(1); expect(result.end[1]).toBeLessThan(0.5); expect(errors).toEqual([]);
});

test('there is a floor to be seen under everybody, wherever they stand', async ({ page }) => {
  const errors = await open(page); await teach(page);
  const result = await page.evaluate(async () => {
    const { app, w, survey } = (window as any).tour, v = app.vessel, s = survey(), ray = new v.ray.constructor(), V = v.camera.position.constructor, holes: string[] = [], groups = new Map<number, any[]>(); let seed = 5, tries = 0; const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647; let top = v.hull; while (top.parent) top = top.parent; v.walk.lean = false; // also the rooms that this person does not see
    // The stairs and the lift in the house are drawn only from near by; the landings of the stairs are left out
    for (let i = 0; i < 8000; i++) { const p = s.pick(rand()), [x, z] = p.at; if (p.n > 20 && ![33, 34, 45, 46, 56, 70, 71, 72, 73, 74, 75, 82, 84, 85, 86, 87].includes(p.n) || (p.n < 10 && x > 270 && x < 276.7 && z > 0 && z < 5.3)) continue; const g = groups.get(p.n) ?? []; groups.set(p.n, g); if (g.length < 40) g.push(p); }
    for (const [n, list] of groups) {
      w.place(n, ...list[0].at); w.y = list[0].y; await new Promise((r) => setTimeout(r, 400)); const meshes: any[] = []; top.updateMatrixWorld(true); top.traverseVisible((o: any) => { if (o.isMesh && o.geometry.attributes.position) meshes.push(o); });
      // A foot is longer than the gap between two treads of an open stair, and wider than the holes of a grating: where three rays find nothing, a sole of 8 by 8 cm is looked at closely
      const sole = [[0, 0], [0.07, 0.07], [-0.07, -0.07], ...Array.from({ length: 20 }, (_, i) => [i * 0.004 - 0.04, i * 0.004 - 0.04])];
      for (const p of list) { tries++; if (!sole.some(([a, b]) => { ray.set(new V((p.at[0] + a - 200) / 4, (p.y + 0.5 - 15.5) / 4, (p.at[1] + b) / 4), new V(0, -1, 0)); ray.near = 0; ray.far = 0.75 / 4; return meshes.some((m) => { const out: any[] = []; Object.getPrototypeOf(m).raycast.call(m, ray, out); return out.length > 0; }); })) holes.push(`level ${n} ${p.at.map((q: number) => q.toFixed(1))} at ${p.y.toFixed(2)}`); }
    }
    // With only the rooms in view drawn, everybody still sees the floor where they stand
    v.walk.lean = true; const dark: string[] = [];
    for (const [n, list] of groups) for (const p of list.slice(0, 6)) {
      w.place(n, ...p.at); w.y = p.y; w.pitch = -1.2; await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(r)))); ray.near = 0; ray.far = 0.75 / 4; let found = false;
      top.traverseVisible((m: any) => { if (found || !m.isMesh || !m.geometry.attributes.position || !m.layers.mask) return; for (const [a, b] of [[0, 0], [0.07, 0.07], [-0.07, -0.07], ...Array.from({ length: 20 }, (_, i) => [i * 0.004 - 0.04, i * 0.004 - 0.04])]) { ray.set(new V((p.at[0] + a - 200) / 4, (p.y + 0.5 - 15.5) / 4, (p.at[1] + b) / 4), new V(0, -1, 0)); const out: any[] = []; Object.getPrototypeOf(m).raycast.call(m, ray, out); if (out.length) { found = true; return; } } });
      if (!found) dark.push(`level ${n} ${p.at.map((q: number) => q.toFixed(1))}`);
    }
    return { holes, dark, tries, levels: groups.size };
  });
  console.log(`${result.tries} places on ${result.levels} levels have a floor`); expect(result.holes).toEqual([]); expect(result.dark).toEqual([]); expect(result.levels).toBe(36); expect(errors).toEqual([]);
});

test('watertight doors slide shut behind people but never onto them, and the panel on the bridge shows and closes them', async ({ page }) => {
  const errors = await open(page); await teach(page);
  const result = await page.evaluate(() => {
    const { w } = (window as any).tour, bad: string[] = [], list = [...new Set([...w.doors.values()].flat().filter((d: any) => d.kind === 'sliding'))] as any[], rest = (s: number) => { for (let i = 0; i < s * 30; i++) w.step(1 / 30, { ahead: 0, right: 0 }); };
    for (const d of list) for (const side of [1, -1]) {
      const what = `door ${d.no} from ${side}`; w.place(d.level, d.at + side * 0.8, d.mid); w.push(d); rest(2.2); if (d.open !== 1) bad.push(`${what} is open ${d.open}`);
      // Somebody stands in the doorway when the bridge closes the door
      w.place(d.level, d.at, d.mid); d.want = false; d.rest = 0; for (let i = 0; i < 240; i++) { w.step(1 / 30, { ahead: 0, right: 0 }); if (d.open < 0.6) { bad.push(`${what} catches somebody, open ${d.open}`); break; } }
      w.place(d.level, d.at + side * 2.4, d.mid); rest(7); if (d.open || d.want) bad.push(`${what} stays open`);
      // A handle closes it for whoever stands beside it
      w.place(d.level, d.at + side * 0.8, d.mid); w.push(d); rest(2.2); w.pull(d); rest(2.6); if (d.open) bad.push(`${what} does not close by its handle, ${d.open}`);
    }
    return { bad, numbers: list.map((d) => d.no).sort((a, b) => a - b), furthest: Math.max(...list.map((d) => d.at)) };
  });
  expect(result.bad).toEqual([]); expect(result.numbers).toEqual(Array.from({ length: 14 }, (_, i) => i + 1)); expect(result.furthest, 'no door in the bulkheads ahead of the house').toBeLessThan(290);
  // A click opens the door that somebody looks at, and closes it again
  const open5 = () => page.evaluate(() => (window as any).tour.w.doors.get(15).find((d: any) => d.no === 5).open as number); await page.evaluate(() => { const { w } = (window as any).tour, d = w.doors.get(15).find((q: any) => q.no === 5); w.place(15, d.at - 1.05, d.mid, 0, 0); });
  await expect(page.locator('.walk-seen strong')).toHaveText('Watertight door 5: passage beside hold 6'); await page.keyboard.press('KeyE'); await expect.poll(open5, { timeout: 8000 }).toBe(1);
  await page.evaluate(() => { const { w } = (window as any).tour, d = w.doors.get(15).find((q: any) => q.no === 5); w.place(15, d.at + 1.05, d.mid + 0.1, -2.52, 0); }); await expect(page.locator('.walk-seen span').first()).toHaveText('Click to close'); await page.keyboard.press('KeyE'); await expect.poll(open5, { timeout: 8000 }).toBe(0);
  // The panel: with its switch on, doors stay as they are left until the button is pushed
  await page.evaluate(() => { const { w } = (window as any).tour; w.place(9, 279.6, 11.37, 0, -0.05); }); await expect(page.locator('.walk-seen strong')).toHaveText('Watertight doors'); await page.keyboard.press('KeyE'); await page.waitForFunction(() => !document.pointerLockElement); const pane = page.locator('#inspector'); await expect(pane).toContainText('Watertight door panel'); await expect(pane.locator('.bridge-screen')).toHaveCount(1); await pane.locator('#doorsStay').check();
  const count = () => page.evaluate(() => { const { w } = (window as any).tour; return new Set([...w.doors.values()].flat().filter((d: any) => d.kind === 'sliding' && d.open > 0)).size; });
  await page.evaluate(() => { const { w } = (window as any).tour; for (const [n, no] of [[14, 1], [15, 6], [15, 14]]) w.push(w.doors.get(n).find((d: any) => d.no === no)); for (let i = 0; i < 900; i++) w.step(1 / 30, { ahead: 0, right: 0 }); }); expect(await count()).toBe(3);
  await pane.locator('#closeDoors').click(); await expect.poll(count, { timeout: 8000 }).toBe(0); await pane.locator('#doorsStay').uncheck();
  // It works for whoever has ended the walk, too
  await page.evaluate(() => { const { w } = (window as any).tour; for (const d of w.doors.get(15)) { d.want = true; d.open = 1; } }); await page.evaluate(() => (window as any).app.endWalk()); await expect(page.locator('#walkHud')).toBeHidden(); expect(await count()).toBe(12);
  await page.evaluate(() => (window as any).app.reset()); await expect.poll(count, { timeout: 8000 }).toBe(0); expect(errors).toEqual([]);
});

for (const part of [1, 2]) test(`nobody who pushes against everything gets through a wall, falls, goes overboard or is caught, part ${part}`, async ({ page }) => {
  const errors = await open(page); await teach(page);
  const result = await page.evaluate((part) => {
    const { w, survey } = (window as any).tour, s = survey(), bad: string[] = [], levels = new Set<number>(); let seed = 11 * part, metres = 0; const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    // Half of the walks begin on the open deck or the wide floors of the engine room, the others on a level that is small
    const small = Array.from({ length: 4000 }, () => s.pick(rand())).filter((p) => p.n !== 10 && p.n !== 12 && p.n !== 14), deck = s.levels.filter((n: number) => n < 10), wide = [10, 12, 14].map((n) => { let p; do p = s.pick(rand()); while (p.n !== n); return p; });
    for (let run = 0; run < 130 && bad.length < 12; run++) {
      const from = run < 6 && run % 2 ? wide[run >> 1] : run % 2 ? s.pick(rand()) : small.filter((p) => p.n === deck[run / 2 % 9])[0] && run % 4 ? small.filter((p) => p.n === deck[(run >> 1) % 9])[Math.floor(rand() * 5)] ?? small[run] : small[Math.floor(rand() * small.length)]; w.place(from.n, ...from.at, rand() * 6.28); w.y = from.y; let turn = 0, side = 0;
      for (let t = 0; t < 1200; t++) {
        if (t % 25 === 0) { turn = (rand() - 0.5) * 0.16; side = Math.round(rand() * 2 - 1); } w.yaw += turn; const a = [w.x, w.y, w.z], l = w.level, onLadder = !!w.climbing, dt = run % 4 === 1 ? 0.05 + rand() * 0.2 /* a slow computer */ : 0.005 + rand() * 0.065; w.step(dt, { ahead: rand() < 0.94 ? 1 : -1, right: side, fast: rand() < 0.5 });
        const d = Math.hypot(w.x - a[0], w.z - a[2]), climbs = onLadder || !!w.climbing; metres += d; levels.add(w.level); const where = `${run}/${t} level ${l} to ${w.level} ${w.x.toFixed(2)} ${w.y.toFixed(2)} ${w.z.toFixed(2)}`;
        if (!w.level) { bad.push(`nowhere ${where}`); break; } if (!climbs && d > 4.2 * dt + 0.12) { bad.push(`jump ${where}`); break; } if (w.speed > 4.21) { bad.push(`${w.speed.toFixed(1)} m/s ${where}`); break; } if (!climbs && Math.abs(w.y - a[1]) > 4.2 * dt + 0.1 && !w.riding) { bad.push(`fall ${where}`); break; } if (!w.climbing && !w.free(w.x, w.z, w.y, 0.2)) { bad.push(`in a wall ${where}`); break; }
        if (w.level === 10 && (w.x < -2 || w.x > 403.2 || Math.abs(w.z) > 30.6)) { bad.push(`overboard ${where}`); break; }
      }
      // Whoever has walked there can still go everywhere. The survey leaves out narrow gaps that one can squeeze into: there, somebody tries to walk out in every direction
      const out = () => { const [n, x, y, z, yaw] = [w.level, w.x, w.y, w.z, w.yaw]; let free = false; for (let i = 0; i < 72 && !free; i++) { w.place(n, x, z); w.y = y; w.yaw = i * Math.PI / 36; for (let t = 0; t < 150 && !free; t++) { w.step(1 / 30, { ahead: 1, right: 0 }); free = s.known(w.level, w.x, w.z); } } w.place(n, x, z); w.y = y; w.yaw = yaw; return free; };
      if (!w.climbing && !w.riding && !s.known(w.level, w.x, w.z) && !out()) bad.push(`caught ${run} level ${w.level} ${w.x.toFixed(2)} ${w.y.toFixed(2)} ${w.z.toFixed(2)}, from ${from.n} ${from.at}`);
    }
    return { bad, metres: Math.round(metres), levels: [...levels].sort((a, b) => a - b) };
  }, part);
  console.log(`${result.metres} m walked at random on ${result.levels.length} levels`); expect(result.bad).toEqual([]); expect(result.metres).toBeGreaterThan(3000); for (const n of [1, 5, 9, 10, 12, 14]) expect(result.levels).toContain(n); expect(errors).toEqual([]);
});

test('the walk starts and ends with its keys, opens details, and goes dark in a blackout', async ({ page }) => {
  const errors = await open(page), view = () => page.evaluate(() => { const v = (window as any).app.vessel; return { fov: v.camera.fov, at: v.camera.position.toArray().map((x: number) => +x.toFixed(3)), walking: v.walking }; });
  await expect(page.locator('#walkHud')).toBeVisible(); await expect(page.locator('#viewTools')).toBeHidden(); await expect(page.locator('.walk-place')).toHaveText('Deck 1, corridor');
  const place = () => page.evaluate(() => { const w = (window as any).app.vessel.walk.walker; return [w.x, w.z, w.y]; }), before = await place(); await page.keyboard.down('KeyW'); await page.waitForTimeout(900); await page.keyboard.up('KeyW'); const after = await place(); expect(before[1] - after[1]).toBeGreaterThan(0.8); expect(Math.abs(before[0] - after[0])).toBeLessThan(0.05);
  // What is looked at has a name, and E opens its details
  await page.evaluate(() => { const w = (window as any).app.vessel.walk.walker; w.place(9, 278.6, 3.1, 0, -0.25); }); await expect(page.locator('.walk-seen strong')).toHaveText(/Steering|Rudder/); await page.keyboard.press('KeyE'); await expect(page.locator('#inspector')).toContainText('Steering'); expect((await view()).walking).toBe(true);
  // A screen is named before the console it sits in
  const lookAt = (id: string, side: 1 | -1, off: number) => page.evaluate(([id, side, off]) => { const { app } = window as any, w = app.vessel.walk.walker, r = app.vessel.bridgeView.boxes.get(id), x = (r.min.x + r.max.x) * 2 + 200, y = (r.min.y + r.max.y) * 2 + 15.5, z = side * (r.min.z + r.max.z) * 2; w.place(9, x - off, z, 0, Math.atan2(y - 65.29 - 1.64, off)); }, [id, side, off] as const);
  for (const side of [1, -1] as const) for (const [id, name] of [['b-radar', 'Radar'], ['b-ecdis', 'Electronic chart']]) { await lookAt(id, side, 1.3); await expect(page.locator('.walk-seen strong'), `${id} on side ${side}`).toHaveText(name); }
  for (const side of [1, -1] as const) { await lookAt('b-repeater', side, 1.6); await expect(page.locator('.walk-seen strong'), `repeater on side ${side}`).toHaveText(/repeater/i); }
  await lookAt('b-radar', 1, 1.3); await expect(page.locator('.walk-seen strong')).toHaveText('Radar');
  await page.keyboard.press('e'); await page.waitForTimeout(400);
  expect(await page.evaluate(() => (window as any).app.vessel.bridgeView.helper.visible), 'no frame round the chosen screen while walking').toBe(false);
  // Blackout: the ordinary lamps go out, the emergency lamps stay on
  const lamps = () => page.evaluate(() => (window as any).app.vessel.walk.lamps); expect((await lamps()).main).toBeGreaterThan(0.95);
  await page.evaluate(() => { const { app } = window as any; app.vessel.walk.walker.place(4, 277.45, 10, -1.57); app.simEngine.triggerBlackout(app.getState(), () => app.refresh()); app.refresh(); });
  await page.waitForFunction(() => (window as any).app.vessel.walk.lamps.main < 0.1, null, { timeout: 8000 }); expect((await lamps()).emergency).toBeGreaterThan(0.35);
  await page.evaluate(() => (window as any).app.vessel.walk.walker.place(1, 277.45, 10, -1.57)); await expect(page.locator('#details')).toBeVisible(); await page.keyboard.press('Escape'); await expect(page.locator('#details')).toBeHidden(); await expect(page.locator('#walkHud')).toBeVisible(); await page.keyboard.press('Escape'); await expect(page.locator('#walkHud')).toBeHidden(); await expect(page.locator('#viewTools')).toBeVisible(); const end = await view(); expect(end.walking).toBe(false); expect(end.fov).toBe(43);
  // The ship is whole again
  const whole = await page.evaluate(() => { const s = (window as any).app.vessel.hull.userData.twinIsland; const v = (window as any).app.vessel, moved = s.group.children.filter((o: any) => o.userData.whole && o.userData.whole.some((x: number, i: number) => x !== o.instanceMatrix.array[i])).length; return { house: s.house, hidden: [...s.hidden], moved, shown: s.group.visible, walkOn: s.walkOn.value, wires: v.realWires, dressed: v.dressed.size, cablesAt: v.cablesAt }; }); expect(whole.house.below).toBe(99); expect(whole.hidden).toEqual(['bridge-room', ...Array.from({ length: 9 }, (_, i) => `hold-${i + 1}`), 'near', 'walk-slab', 'walk-casing']); expect(whole).toMatchObject({ moved: 0, shown: true, walkOn: 0, wires: false, dressed: 0, cablesAt: 0 }); expect(errors).toEqual([]);
});

test('the deck plan opens from its key and from the corner, and leads to every name on it', async ({ page }) => {
  const errors = await open(page), where = () => page.evaluate(() => { const w = (window as any).app.vessel.walk.walker; return [w.level, w.x, w.z] as [number, number, number]; });
  await page.keyboard.press('KeyM'); const plan = page.locator('#walkPlan'); await expect(plan).toBeVisible(); await expect(plan.locator('.plan-sheet h3')).toHaveText('Deck 1: you are here'); await page.keyboard.press('Escape'); await expect(plan).toBeHidden(); expect(await page.evaluate(() => (window as any).app.vessel.walking)).toBe(true); await page.locator('.walk-mini').click(); await expect(plan).toBeVisible(); await plan.locator('.plan-close').click(); await expect(plan).toBeHidden();
  // Whoever goes to a name stands on that floor, on free floor, and can walk away from there
  await teach(page); const result = await page.evaluate(async () => {
    const { app, w, survey } = (window as any).tour, s = survey(), ui = app.walkUi, bad: string[] = [], root = document.querySelector('#walkPlan')!; let names = 0, over = 0; const take = ui.take; ui.take = async () => true; /* nobody asks for the mouse a hundred times in a few seconds */ ui.setPlan(true); const floors = [...root.querySelectorAll<HTMLElement>('nav [data-floor]')].map((b) => Number(b.dataset.floor));
    for (const n of floors) {
      ui.setPlan(true); root.querySelector<HTMLElement>(`nav [data-floor="${n}"]`)!.click(); const list = [...root.querySelectorAll<HTMLElement>('.plan-names button')], boxes = list.map((b) => b.getBoundingClientRect()), sheet = root.querySelector('.plan-sheet')!.getBoundingClientRect(); if (!list.length) bad.push(`no names on ${n}`);
      boxes.forEach((a, i) => { if (a.left < sheet.left || a.right > sheet.right || a.top < sheet.top || a.bottom > sheet.bottom) bad.push(`${list[i].textContent} on ${n} is cut off`); for (const b of boxes.slice(i + 1)) if (a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom) over++; });
      for (let i = 0; i < list.length; i++) { ui.setPlan(true); root.querySelector<HTMLElement>(`nav [data-floor="${n}"]`)!.click(); root.querySelectorAll<HTMLElement>('.plan-names button')[i].click(); names++; const what = `${list[i].textContent} on ${n}: ${w.level} ${w.x.toFixed(1)} ${w.z.toFixed(1)}`; if (ui.plan.open) { bad.push(`stays open, ${what}`); continue; } if (w.level !== n) bad.push(`wrong floor, ${what}`); else if (!w.free(w.x, w.z, w.y, 0.23)) bad.push(`no room, ${what}`); else if (!s.known(n, w.x, w.z)) bad.push(`cannot leave, ${what}`); }
    }
    ui.take = take; return { bad, names, over, floors: floors.length };
  });
  console.log(`${result.names} names on ${result.floors} floors lead somewhere`); expect(result.bad).toEqual([]); expect(result.over, 'names that lie over each other').toBe(0); /* nor in a small window */ await page.setViewportSize({ width: 1000, height: 640 }); expect(await page.evaluate(() => { const ui = (window as any).app.walkUi, root = document.querySelector('#walkPlan')!, bad: string[] = []; ui.setPlan(true); for (const b of root.querySelectorAll<HTMLElement>('nav [data-floor]')) { b.click(); const list = [...root.querySelectorAll('.plan-names button')].map((e) => e.getBoundingClientRect()); list.forEach((p, i) => { for (const q of list.slice(i + 1)) if (p.left < q.right && q.left < p.right && p.top < q.bottom && q.top < p.bottom) bad.push(b.textContent!); }); } ui.setPlan(false); return bad; })).toEqual([]); await page.setViewportSize({ width: 1500, height: 860 }); expect(result.floors).toBe(36); expect(result.names).toBeGreaterThan(90);
  // A place on the floor, and one where nobody can stand
  await page.keyboard.press('KeyM'); await plan.locator('nav [data-floor="14"]').click(); const sheet = (await plan.locator('.plan-names').boundingBox())!, spot = await page.evaluate(() => { const p = (window as any).app.walkUi.plan; return { scale: p.scale, from: p.from, part: p.shown.part }; }), click = (x: number, z: number) => page.mouse.click(sheet.x + spot.from[0] + (x - spot.part[0]) * spot.scale, sheet.y + spot.from[1] + (z - spot.part[2]) * spot.scale);
  await click(94, 10.4); await expect(plan).toBeVisible(); await expect(plan.locator('header p')).toContainText('Nobody can stand there'); await click(108, 6); await expect(plan).toBeHidden(); const [level, x, z] = await where(); expect(level).toBe(14); expect(Math.hypot(x - 108, z - 6)).toBeLessThan(1);
  // The mouse looks around again, and M gives it back
  await page.waitForFunction(() => Boolean(document.pointerLockElement), null, { timeout: 5000 }); await page.keyboard.press('KeyM'); await plan.locator('nav [data-floor="9"]').click(); await plan.getByRole('button', { name: 'Chart table' }).click(); await expect(page.locator('.walk-place')).toContainText('Bridge'); expect(errors).toEqual([]);
});

for (const part of [0, 1, 2]) test(`the guided tour walks to its stops and stands before what it tells about, part ${part + 1}`, async ({ page }) => {
  const errors = await open(page); await page.keyboard.press('KeyT'); const card = page.locator('.walk-card'); await expect(card).toBeVisible(); await expect(card.locator('footer span')).toHaveText('1 of 18'); await expect(card.locator('[data-tour="back"]')).toBeDisabled();
  const names = ['Bridge', 'Deck 2', 'Deck 2', 'Deck 1', 'Open deck', 'Open deck', 'Bow, rope store', 'Bow, bow thruster', 'cargo hold 3', 'ballast water treatment', 'sewage treatment', 'emergency fire pump', 'Below deck', 'Engine room', 'purifier room', 'Engine room', 'shaft tunnel', 'Stern'], seen = [/./, /./, /Lifeboat/, /Emergency generator/, /Rescue boat/, /Windlass/, /Anchor chain/, /Bow thruster/, /Containers/, /Ultraviolet/, /Sewage plant/, /Emergency fire pump/, /Watertight door 5/, /control room/i, /Purifiers/, /main engine/i, /Shaft bearing/, /Steering gear/];
  for (let k = 0; k < 18; k++) {
    if (k) await page.keyboard.press('KeyN'); await expect(card.locator('footer span')).toHaveText(`${k + 1} of 18`); if (Math.floor(k / 6) !== part) continue;
    // Arrives on foot well before the time is up
    await page.waitForFunction(() => !(window as any).app.walkUi.drive, null, { timeout: 12_000 }); const end = await page.evaluate((k) => { const { app } = window as any, w = app.vessel.walk.walker, last = app.tour[k].way.at(-1); return { off: Math.hypot(w.x - last[0], w.z - last[1]), level: w.level, want: app.tour[k].level }; }, k); expect(end.off, `stop ${k + 1}`).toBeLessThan(0.45); expect(end.level).toBe(end.want);
    await expect(page.locator('.walk-place')).toContainText(names[k]); if (seen[k].source !== '.') await expect(page.locator('.walk-seen strong'), `stop ${k + 1}`).toHaveText(seen[k]);
  }
  await expect(card.locator('[data-tour="next"]')).toBeHidden();
  // Whoever walks takes over, and the card stays until the tour ends
  await page.keyboard.press('KeyB'); await page.waitForTimeout(300); await page.keyboard.down('KeyS'); await page.waitForTimeout(400); await page.keyboard.up('KeyS'); expect(await page.evaluate(() => (window as any).app.walkUi.drive)).toBeNull(); await expect(card).toBeVisible();
  await page.keyboard.press('KeyT'); await expect(card).toBeHidden(); expect(await page.evaluate(() => (window as any).app.vessel.walking)).toBe(true); await page.keyboard.press('Escape'); await expect(page.locator('#walkHud')).toBeHidden(); expect(errors).toEqual([]);
});

/** Stand at a place on board and look at a point, all in metres. */
const aim = (page: Page, deck: number, x: number, z: number, to: [number, number, number]) => page.evaluate(([deck, x, z, to]) => { const w = (window as any).app.vessel.walk.walker; w.place(deck, x, z, 0, 0); w.yaw = Math.atan2(to[2] - w.z, to[0] - w.x); w.pitch = Math.atan2(to[1] - w.y - 1.64, Math.hypot(to[0] - w.x, to[2] - w.z)); }, [deck, x, z, to] as const);
const stance = (page: Page) => page.evaluate(() => { const v = (window as any).app.vessel, w = v.walk.walker; return { walking: v.walking, solid: v.solid, tracing: !!v.tracing, fov: Math.round(v.camera.fov), mouse: !!document.pointerLockElement, at: [w.level, +w.x.toFixed(2), +w.z.toFixed(2), +w.yaw.toFixed(3), +w.pitch.toFixed(3)] }; });

test('a click on a lamp, a machine or a pipe shows its connections through the ship, and Escape goes on with the walk at the same spot', async ({ page }) => {
  const errors = await open(page), seen = page.locator('.walk-seen'), card = page.locator('#traceCard');
  const ask = async (name: string | RegExp, ...place: [number, number, number, [number, number, number]]) => { await aim(page, ...place); await expect(seen.locator('strong')).toHaveText(name); await expect(seen).toContainText('Click to see'); const before = await stance(page); await page.keyboard.press('KeyE'); await expect(card.locator('h2')).toHaveText(name); return before; };
  const lit = () => page.evaluate(() => { const v = (window as any).app.vessel, t = v.traceView; return { lines: t.group.children.filter((o: any) => o.isLineSegments2).length, reach: +(t.bounds.max.x - t.bounds.min.x).toFixed(1), solid: v.solid, walking: v.walking, rooms: v.walk.group.visible }; });

  // An emergency lamp in a corridor, all the way from the engine room
  let before = await ask('Emergency lamp', 4, 277.45, -15, [277.45, 47.55, -19.6]); await expect(card).toContainText('Deck 4, corridor');
  const way = await card.locator('ol li button').allTextContents(); expect(way.slice(-5)).toEqual(['440 V board A', 'Emergency board', 'Emergency transformer', 'Emergency lighting panel', 'This lamp']); expect(way[0]).toBe('Port main engine'); expect(way.indexOf('Shaft generator 1 converter')).toBe(way.indexOf('Shaft generator 1') + 1);
  const view = await lit(); expect(view).toMatchObject({ solid: false, walking: false }); expect(view.lines).toBeGreaterThan(2); expect(view.reach, 'from the engine room to the house, 4 m each').toBeGreaterThan(30);
  await page.keyboard.press('Escape'); await expect(card).toBeHidden(); await expect.poll(() => stance(page)).toEqual(before);

  // An ordinary lamp at the bow hangs on the other circuit
  before = await ask('Lamp', 20, 343, -5, [338.6, 13.1, -8]); expect((await card.locator('ol li button').allTextContents()).slice(-4)).toEqual(['220 V transformer A', '220 V board A', 'Lighting panel', 'This lamp']); await page.keyboard.press('Escape'); await expect.poll(() => stance(page)).toEqual(before);

  // A machine has cables and pipes. The button on the card works like Escape.
  before = await ask('Ballast pump', 14, 112.8, 16.5, [112.8, 3.4, 19.5]); await expect(card).toContainText('440 V board B'); await expect(card).toContainText('Breaker open'); await card.getByRole('button', { name: 'Pipes' }).click(); await expect(card).toContainText('Sea water'); await expect(card).toContainText('Fore peak ballast tank'); await expect(card).toContainText('Aft peak ballast tank');
  await card.getByRole('button', { name: 'Fore peak ballast tank' }).click(); await card.locator('[data-trace-back]').click(); await expect.poll(() => stance(page)).toEqual(before);

  // A single pipe leads to the coolers and to all engines
  before = await ask('Fresh water pipe', 13, 107.9, 15, [107.9, 13.9, 17]); for (const end of ['Central cooler 1', 'Port main engine', 'Starboard main engine', 'Diesel generator 1', 'Diesel generator 2', 'Diesel generator 3', 'Diesel generator 4']) await expect(card.getByRole('button', { name: end, exact: true })).toHaveCount(1);
  expect((await card.locator('.trace-way li button').allTextContents()).filter((n, i, all) => all.indexOf(n) !== i), 'no name twice').toEqual([]); await page.keyboard.press('Escape'); await expect.poll(() => stance(page)).toEqual(before);

  // Another Escape ends the walk, and the whole ship is as it was
  await page.keyboard.press('Escape'); await expect(page.locator('#walkHud')).toBeHidden(); const end = await stance(page); expect(end).toMatchObject({ walking: false, tracing: false, fov: 43 }); expect(await page.evaluate(() => (window as any).app.vessel.traceView.group.visible)).toBe(false); expect(errors).toEqual([]);
});

test('the connections follow what happens on board: in a blackout a lamp is dark, and the walk can end from there', async ({ page }) => {
  const errors = await open(page), card = page.locator('#traceCard');
  await aim(page, 20, 343, -5, [338.6, 13.1, -8]); await expect(page.locator('.walk-seen strong')).toHaveText('Lamp'); await page.keyboard.press('KeyE'); await expect(card.locator('li.here')).toHaveText('This lamp');
  await page.evaluate(() => { const { app } = window as any; app.simEngine.triggerBlackout(app.getState(), () => app.refresh()); app.refresh(); }); await expect(card.locator('li.here')).toContainText('Dark');
  await page.keyboard.press('Escape'); await expect(card).toBeHidden(); await page.keyboard.press('Escape'); await expect(page.locator('#walkHud')).toBeHidden();
  expect(await page.evaluate(() => { const v = (window as any).app.vessel; return { filter: v.flowFilter, wires: v.realWires }; }), 'the ship as before the walk').toEqual({ filter: 'all', wires: false }); expect(errors).toEqual([]);
});

test('every pipe on board leads somewhere: no end is open, and nothing runs through a machine or a tank', async ({ page }) => {
  const errors = await open(page); const found = await page.evaluate(async () => {
    type V = [number, number, number]; type P = { service: string; a: V; b: V; r: number; line?: string };
    const at = (f: string) => import(/* @vite-ignore */ `/src/vessel/${f}.ts`), { allFittings } = await at('ship-fit'), { PipeWork, blanks, joining, COLD } = await at('pipe-work'), { inScene } = await at('rooms'), { vesselLayout } = await at('vessel-layout'), { TANK_SHAPES, insideTank } = await at('twin-island/tank-plan');
    allFittings(); const v = (window as any).app.vessel, back = inScene.clone().invert(), machines = [...v.objects.keys()].filter((id: string) => vesselLayout[id] && vesselLayout[id].space !== 'cargo').map((id: string) => ({ id, box: v.box(id).clone().applyMatrix4(back) }));
    const work = new PipeWork(machines), all: P[] = work.pieces, things = [...machines.map((m: any) => ({ name: m.id, box: m.box })), ...work.fixtures], sub = (a: V, b: V) => a.map((x, i) => x - b[i]) as V, dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    const along = (s: P, t: number) => s.a.map((x, i) => x + (s.b[i] - x) * t) as V, dist = (q: V, s: P) => { const d = sub(s.b, s.a); return Math.hypot(...sub(q, along(s, Math.max(0, Math.min(1, dot(sub(q, s.a), d) / dot(d, d)))))); };
    const inside = (q: V, c: any, m: number) => q[0] > c.min.x - m && q[0] < c.max.x + m && q[1] > c.min.y - m && q[1] < c.max.y + m && q[2] > c.min.z - m && q[2] < c.max.z + m, f = (q: V) => q.map((x) => +x.toFixed(2)).join();
    // Another pipe closes an end when it touches it and does not merely lie behind it on the same line
    const closes = (q: V, o: V, s: P, t: P) => dist(q, t) < Math.max(s.r + t.r, 0.1) && ![t.a, t.b].every((e) => { const d = sub(q, o), l = Math.hypot(...d), g = sub(e, q), n = dot(g, d) / l; return n < 0.02 && Math.hypot(...g.map((x, i) => x - d[i] / l * n)) < 0.05; });
    const shut: V[] = [...blanks().map((b: any) => b.at), ...COLD.z.map((z: number) => [COLD.x, COLD.y, z])], open: string[] = [], through: string[] = [];
    for (const s of all) if (!s.line) for (const [q, o] of [[s.a, s.b], [s.b, s.a]]) if (!shut.some((c) => Math.hypot(...sub(q, c)) < 0.05) && !all.some((t) => t !== s && t.service === s.service && closes(q, o, s, t)) && !things.some((m) => inside(q, m.box, 0.1))) open.push(`${s.service} at ${f(q)}`);
    for (const s of joining() as P[]) { const n = Math.ceil(Math.hypot(...sub(s.a, s.b)) / 0.1); for (const m of things) if (!inside(s.a, m.box, 0.15) && !inside(s.b, m.box, 0.15) && Array.from({ length: n + 1 }, (_, i) => along(s, i / n)).some((q) => inside(q, m.box, -0.02))) through.push(`${s.service} ${f(s.a)} > ${f(s.b)} through ${m.name}`);
      for (const [id, t] of Object.entries(TANK_SHAPES)) if (!(s.service === 'fuel' && id.startsWith('fo')) && id !== 'hotWell' && Array.from({ length: n + 1 }, (_, i) => along(s, i / n)).some((q) => insideTank(t, q))) through.push(`${s.service} ${f(s.a)} > ${f(s.b)} through tank ${id}`); }
    return { open, through, pieces: all.length, services: new Set(all.map((s) => s.service)).size };
  });
  expect(found.pieces).toBeGreaterThan(1100); expect(found.services).toBe(11); expect(found.open).toEqual([]); expect(found.through).toEqual([]); expect(errors).toEqual([]);
});
