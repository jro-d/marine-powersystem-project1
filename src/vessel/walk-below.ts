// What somebody sees who walks below deck: the inside of the engine casing, the engine room with its floors, stairs and rooms, and the
// passages that lead forward to the house. The stores on the open deck are here too. The layout is that of core/walk-ship.ts. Metres.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ROOMS } from '../core/rooms';
import { SAFETY, type Spot } from '../core/safety';
import { FloorMap, openingsIn, stampFlight, type Door, type Flight } from '../core/walk';
import { at, CASE, CASE_DOORS, CASING, CASING_FLOOR, DECK, ENGINE, FLAT, FLAT_DOORS, FLAT_WALLS, FLAT_WAYS, flightsAt, flightsOf, GRATING, GRATINGS, HATCH, HATCH_DOORS, holeOf, LADDERS, landingOf, LOWER, PASS, PASSAGE, PASS_DOORS, STORE_DOORS, STORES, TANK_TOP, TO_DECK, TO_PASSAGE, TOWERS, WELL, Y } from '../core/walk-ship';
import { bodyMaterial } from './equipment';
import { DeckLight, type Lamp, type Space } from './indoor';
import { Build, FLOORS, inScene, placeOf, turned } from './rooms';
import SIZES from './ship-models.json';
import { hull } from './twin-island/ship';
import { BLUE, box3, BROWN, ceilingSurface, DARK, doorLeaf, fill, floorSurface, FRAME, glass, GRATE, grating, lampOn, lampSafe, PAINT, parts, PIPE, platingOf, HANDRAIL, rails, RED, SEA, sheet, sheetWith, Signs, sizeOf, span, stair, stamp, STEEL, towerStairs, WALL, YELLOW, type Deck, type Put, type Thing, type V3 } from './walk-kit';

const sides = [-1, 1] as const;
type Rect = [number, number, number, number];
/** Inner face of the side plating of the engine room. The tanks along the sides stand further in. */
const lining = (x: number, y: number) => { const h = hull.halfBreadth(x, y) - 0.5; return y < ENGINE.flat - 0.1 && x > ENGINE.tankFrom && x < ENGINE.tankTo ? Math.min(ENGINE.tanks, h) : h; };

interface Made { decks: Deck[]; maps: Map<number, FloorMap>; turns: THREE.Object3D[]; /** What stands in the stores on deck. */ puts: Put[]; models: Map<string, Awaited<ReturnType<typeof parts>>> }
export async function buildBelow(machines: { id: string; name: string; object: THREE.Object3D }[], trays: THREE.Object3D[]): Promise<Made> {
  const b = new Build(), group = new THREE.Group(), outer = new THREE.Group(), stores = new THREE.Group(), things: Thing[] = [], walls: THREE.Box3[] = [], floors = new Map<THREE.Material, THREE.BufferGeometry[]>(), lay = (m: THREE.Material, g: THREE.BufferGeometry) => { floors.set(m, [...floors.get(m) ?? [], g]); };
  const solid = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, color = PAINT, rough = 0.7) => { b.box(color, x0, x1, y0, y1, z0, z1, rough); walls.push(box3(x0, x1, y0, y1, z0, z1)); };
  const thing = (name: string, note: string, box: THREE.Box3, id = '') => things.push({ id, name, note, box, kind: 'item' });

  // Furniture, tools and safety equipment
  const rooms = ROOMS.filter((r) => r.level === 'below' && r.box[1] < 140), puts: Put[] = rooms.flatMap((r) => r.items.map((put): Put => [put[0], placeOf(r, put, r.y! + 0.03)]));
  const storeRooms = ROOMS.filter((r) => r.level === 'stores'), storePuts: Put[] = storeRooms.flatMap((r) => r.items.filter(([p]) => p !== 'co2_bank').map((put): Put => [put[0], placeOf(r, put, Y.main + 0.05)]));
  const spots: { id: string; name: string; model: string; spot: Spot }[] = SAFETY.flatMap((s) => s.spots.filter((p) => p.level === 'below' && p.at[0] < 140 || p.level === 'stores').map((spot) => ({ id: s.id, name: s.short, model: s.model, spot })));
  for (const s of spots) (s.spot.level === 'below' ? puts : storePuts).push([s.model, turned(...s.spot.at, s.spot.turn)]);
  const models = new Map<string, Awaited<ReturnType<typeof parts>>>(); await Promise.all([...[...new Set([...puts, ...storePuts].map(([p]) => p))].map(async (p) => { models.set(p, await parts(p)); }), ...machines.map((m) => m.object.userData.load())]);

  // -------------------------------------------------------------------------------------------------------------------
  // Shell of the engine room
  // -------------------------------------------------------------------------------------------------------------------
  const E = ENGINE, xs: number[] = []; for (let x: number = E.aft; x <= E.fore; x += 2) xs.push(x); xs.push(E.tankFrom - 0.01, E.tankFrom + 0.01, E.tankTo - 0.01, E.tankTo + 0.01); xs.sort((p, q) => p - q);
  const plating = (d: number, ys: number[]) => platingOf(d, xs, ys, lining);
  const low = [Y.tankTop, 4, 6, 8, 10.5, 13, 16, 19, E.flat - 0.12], high = [E.flat, 25, 28, 30.5, E.roof];
  for (const d of sides) {
    for (const ys of [low, high]) { b.add(PAINT, plating(d, ys), 0.75); for (let x = E.aft + 2.4; x < E.fore - 0.5; x += 3.2) { if (Math.abs(x - E.tankFrom) < 0.3) continue; for (let j = 1; j < ys.length; j++) b.bar(FRAME, [x, ys[j - 1], d * (lining(x, ys[j - 1]) - 0.16)], [x, ys[j], d * (lining(x, ys[j]) - 0.16)], 0.36, 0.1, [0, 0, d], 0.7); } for (const y of ys.slice(1, -1)) for (let i = 1; i < xs.length; i++) if (xs[i] - xs[i - 1] > 0.1) b.bar(FRAME, [xs[i - 1], y, d * (lining(xs[i - 1] + 0.02, y) - 0.06)], [xs[i], y, d * (lining(xs[i] - 0.02, y) - 0.06)], 0.14, 0.05, [0, 1, 0], 0.7); }
    walls.push(box3(E.tankFrom, E.tankTo, Y.tankTop, E.flat, d * E.tanks, d * 24), box3(E.aft, E.fore, Y.tankTop, E.roof, d * 29.6, d * 32));
  }
  // Bulkheads at both ends, with stiffeners. The after one lets the shafts through; the forward one has a door to each passage
  const pass = PASS_DOORS.map((d): Rect => [d.mid - 0.46, d.mid + 0.46, Y.passage, Y.passage + 2.08]);
  const bulkhead = (x: number, s: number, ways: Rect[]) => { const cuts = [...new Set([-31, 31, ...ways.flatMap((w) => [w[0], w[1]])])].sort((p, q) => p - q); for (let i = 1; i < cuts.length; i++) { const w = ways.find((r) => Math.abs(r[0] - cuts[i - 1]) < 1e-6 && Math.abs(r[1] - cuts[i]) < 1e-6), from = Math.min(x, x + s * 0.1), to = Math.max(x, x + s * 0.1); for (const [y0, y1] of w ? [[Y.tankTop, w[2]], [w[3], E.roof]] : [[Y.tankTop, E.roof]]) solid(from, to, y0, y1, cuts[i - 1], cuts[i]); } for (let z = -28.8; z <= 28.8; z += 1.6) if (!ways.some((w) => z > w[0] - 0.12 && z < w[1] + 0.12)) for (const [y0, y1] of [[Y.tankTop, E.flat - 0.12], [E.flat, E.roof]]) b.box(FRAME, Math.min(x, x - s * 0.18), Math.max(x, x - s * 0.18), y0, y1, z - 0.05, z + 0.05, 0.7); };
  bulkhead(E.aft, -1, []); bulkhead(E.fore, 1, pass);

  // Floors: the tank top, the flat with its openings, and the ceilings under the flat and the open deck
  const wells: Rect[] = sides.map((d) => at(d, WELL.x0, WELL.x1, WELL.z0, WELL.z1)), towers = TOWERS.map((t) => ({ t, hole: holeOf(t) })), holes: Rect[] = [...wells, ...towers.filter(({ t }) => t.high === FLAT).map(({ hole }) => hole)], shaft: Rect = [CASE.x0, CASE.x1, -CASE.z, CASE.z];
  lay(floorSurface('steel', 0x86968c), sheet(E.aft, E.fore, -30, 30, Y.tankTop)); const flat = floorSurface('steel', 0x9aa6a0); flat.color.setHex(0x73877c); lay(flat, sheetWith([...holes, [87.4, 126.8, -9.4, 9.4], [92, 106, 20.6, 27.4], [92, 106, -27.4, -20.6]], E.aft, E.fore, -31, 31, Y.flat));
  const under = new Build(); under.add(PAINT, sheetWith(holes, E.aft, E.fore, -31, 31, Y.flat - 0.12, true), 0.8); under.add(PAINT, sheetWith([shaft], E.aft, E.fore, -31, 31, E.roof, true), 0.8);
  // Beams under both ceilings
  const over = (x: number, z0: number, z1: number, y: number, h: number, gaps: Rect[]) => { let from = z0; for (const g of gaps.filter((r) => x > r[0] - 0.2 && x < r[1] + 0.2).sort((p, q) => p[2] - q[2])) { under.box(FRAME, x - 0.06, x + 0.06, y - h, y, from, g[2], 0.7); from = g[3]; } under.box(FRAME, x - 0.06, x + 0.06, y - h, y, from, z1, 0.7); };
  for (let x = E.aft + 2.4; x < E.fore; x += 3.2) { over(x, -30, 30, Y.flat - 0.12, 0.45, holes); over(x, -30, 30, E.roof, 0.6, [shaft]); }
  for (const z of [-21.6, -16.2, -10, -4, 4, 10, 16.2, 21.6]) for (const [y, h, gaps] of [[Y.flat - 0.12, 0.6, holes], [E.roof, 0.75, [shaft]]] as const) { const cuts = gaps.filter((r) => z > r[2] - 0.2 && z < r[3] + 0.2).sort((p, q) => p[0] - q[0]); let from: number = E.aft; for (const g of cuts) { under.box(FRAME, from, g[0], y - h, y, z - 0.08, z + 0.08, 0.7); from = g[1]; } under.box(FRAME, from, E.fore, y - h, y, z - 0.08, z + 0.08, 0.7); }
  for (const [x, z] of [[76, 5.6], [76, 16.6], [104.3, 9.6], [113.4, 9], [113.4, 15.6], [127.6, 9], [127.6, 17.6]]) for (const d of sides) { b.rod(PAINT, [x, Y.tankTop, d * z], [x, Y.flat - 0.12, d * z], 0.16); if (z > 9.2) b.rod(PAINT, [x, Y.flat, d * z], [x, E.roof, d * z], 0.14); b.rod(YELLOW, [x, Y.tankTop + 0.9, d * z], [x, Y.tankTop + 1.3, d * z], 0.165); }
  // Edges of the openings in the flat, with rails
  for (const [x0, x1, z0, z1] of holes) for (const [p, q, r, s] of [[x0 - 0.05, x1 + 0.05, z0 - 0.05, z0], [x0 - 0.05, x1 + 0.05, z1, z1 + 0.05], [x0 - 0.05, x0, z0, z1], [x1, x1 + 0.05, z0, z1]]) b.box(FRAME, p, q, Y.flat - 0.5, Y.flat + 0.1, r, s, 0.7);
  for (const [x0, x1, z0, z1] of wells) rails(b, Y.flat, [[x0 - 0.06, z0 - 0.06, x1 + 0.06, z0 - 0.06], [x0 - 0.06, z1 + 0.06, x1 + 0.06, z1 + 0.06], [x0 - 0.06, z0 - 0.06, x0 - 0.06, z1 + 0.06], [x1 + 0.06, z0 - 0.06, x1 + 0.06, z1 + 0.06]]);
  // Yellow lines along the ways to walk
  for (const [xa, za, xb, zb] of [[70, -14, 70, 14], [70, 24.6, 122.5, 28.6], [107.6, 10, 107.6, 20]] as const) if (xa === xb) for (const d of sides) b.box(YELLOW, xa - 0.05, xa + 0.05, Y.flat, Y.flat + 0.004, Math.min(d * za, d * zb), Math.max(d * za, d * zb));

  // -------------------------------------------------------------------------------------------------------------------
  // Rooms on the flat
  // -------------------------------------------------------------------------------------------------------------------
  const H = 3, top = Y.flat + H, frames = (d: Door, y: number, out: Build, deep = 0.16) => { const l = d.mid - d.width / 2, r = d.mid + d.width / 2, put = (a: number, c: number, y0: number, y1: number) => d.along === 'z' ? out.box(STEEL, d.at - deep / 2, d.at + deep / 2, y0, y1, a, c, 0.5) : out.box(STEEL, a, c, y0, y1, d.at - deep / 2, d.at + deep / 2, 0.5); put(l - 0.02, l + 0.045, y, y + 2.1); put(r - 0.045, r + 0.02, y, y + 2.1); put(l - 0.02, r + 0.02, y + 2.05, y + 2.1); };
  const panes: THREE.BufferGeometry[] = [], windows = [{ at: 4.3, mid: 114.6, w: 5 }, { at: -4.3, mid: 112, w: 2.6 }];
  for (const w of FLAT_WALLS) {
    const slab = (a: number, c: number, y0: number, y1: number) => { if (c - a < 0.01) return; if (w.along === 'z') solid(w.at - w.thick / 2, w.at + w.thick / 2, y0, y1, a, c, WALL); else solid(a, c, y0, y1, w.at - w.thick / 2, w.at + w.thick / 2, WALL); };
    const ways = [...openingsIn(w, FLAT_DOORS), ...(w.along === 'z' ? FLAT_WAYS.filter(([x]) => Math.abs(x - w.at) < 0.1).map(([, z, wide]): [number, number] => [z - wide / 2, z + wide / 2]) : [])].sort((p, q) => p[0] - q[0]), own = windows.filter((q) => w.along === 'x' && Math.abs(q.at - w.at) < 0.05);
    let from = w.a; const run = (a: number, c: number) => { let p = a; for (const q of own.filter((o) => o.mid > a && o.mid < c)) { const l = q.mid - q.w / 2, r = q.mid + q.w / 2; slab(p, l, Y.flat, top); slab(l, r, Y.flat, Y.flat + 0.95); slab(l, r, Y.flat + 2.1, top); for (let x = l; x <= r + 0.01; x += q.w / Math.round(q.w / 1.3)) b.box(STEEL, x - 0.03, x + 0.03, Y.flat + 0.95, Y.flat + 2.1, w.at - 0.06, w.at + 0.06); panes.push(new THREE.PlaneGeometry(q.w, 1.15).applyMatrix4(turned(q.mid, Y.flat + 1.525, w.at, 0))); p = r; } slab(p, c, Y.flat, top); };
    for (const [a, c] of ways) { run(from, a); slab(a, c, Y.flat + 2.08, top); from = c; } run(from, w.b);
  }
  const roomAt: { box: Rect; floor: number; name: string }[] = [{ box: [87.4, 126.8, -9.4, 9.4], floor: 0xa9b1b0, name: 'boards' }, { box: [92, 106, 20.6, 27.4], floor: FLOORS.green, name: 'workshop' }, { box: [92, 106, -27.4, -20.6], floor: FLOORS.grey, name: 'spares' }];
  for (const { box: r, floor, name } of roomAt) { lay(floorSurface('vinyl', floor), name === 'boards' ? sheetWith([[109.4, 118.6, -4.3, 4.3]], ...r, Y.flat + 0.012) : sheet(...r, Y.flat + 0.03)); lay(ceilingSurface(), sheet(...r, top, true)); lay(floorSurface('steel', 0x9aa6a0), sheet(r[0] - 0.05, r[1] + 0.05, r[2] - 0.05, r[3] + 0.05, top + 0.1)); for (const [p, q, s, t] of [[r[0] - 0.05, r[1] + 0.05, r[2] - 0.05, r[2]], [r[0] - 0.05, r[1] + 0.05, r[3], r[3] + 0.05], [r[0] - 0.05, r[0], r[2], r[3]], [r[1], r[1] + 0.05, r[2], r[3]]]) b.box(WALL, p, q, top, top + 0.1, s, t); }
  lay(floorSurface('blue', FLOORS.blue), sheet(109.4, 118.6, -4.3, 4.3, Y.flat + 0.03));
  for (const d of sides) { for (const [x, l, deep] of [[93.6, 9.6, 0.95], [114.4, 9.6, 0.75]] as const) for (const k of [-1, 1]) { const z = d * 6 + k * (deep + 0.55); if (Math.abs(z) > 4.8 || x < 100) b.box(DARK, x - l / 2, x + l / 2, Y.flat, Y.flat + 0.03, z - 0.42, z + 0.42, 1); } b.box(DARK, 118.4, 124.8, Y.flat, Y.flat + 0.02, d * 15.75 - 0.45, d * 15.75 + 0.45, 1); }
  for (const d of sides) b.box(STEEL, 98.9, 99.1, 24.55, top, ...span(d, 20.65, 27.35)); // carries the smoke detectors

  // -------------------------------------------------------------------------------------------------------------------
  // Gratings, stairs and ladders
  // -------------------------------------------------------------------------------------------------------------------
  for (const [list, y] of [[GRATINGS, Y.grating], [CASING_FLOOR, Y.main]] as const) for (const r of list) grating(b, lay, r, y);
  for (const d of sides) {
    const g = Y.grating, z = (v: number) => d * v, line = (xa: number, za: number, xb: number, zb: number): [number, number, number, number] => [xa, z(za), xb, z(zb)];
    rails(b, g, [line(85.6, 16.1, 102.6, 16.1), line(85.6, 15, 102.6, 15), line(102.6, 15, 102.6, 16.1), line(85.6, 4.7, 102.6, 4.7), line(85.6, 5.8, 102.6, 5.8), line(84.4, 0, 84.4, 15.05), line(84.4, 16.05, 84.4, 16.95), line(83.3, 16.95, 84.4, 16.95), line(83.3, 18.9, 85.6, 18.9), line(83.3, 17.95, 83.3, 18.9), line(85.6, 0, 85.6, 4.7), line(85.6, 5.8, 85.6, 15), line(85.6, 16.1, 85.6, 18.9)]);
    for (const [x, v] of [[86, 16], [94, 16], [102.4, 16], [86, 4.8], [94, 4.8], [102.4, 4.8], [85.5, 18.8], [83.4, 18.8]]) b.rod(STEEL, [x, Y.tankTop, z(v)], [x, g - 0.1, z(v)], 0.07);
    const c = Y.main; rails(b, c, [line(83.2, 16, d > 0 ? 103 : 88.4, 16), line(82.12, 14.1, 83.2, 14.1), line(83.2, 14.1, 83.2, 15.05), ...(d > 0 ? [line(103, 11.2, 103, 16), line(104.5, 5.2, 104.5, 16.85), line(97.6, 11.2, 103, 11.2), line(97.6, 5.2, 97.6, 11.2), line(97.6, 5.2, 104.5, 5.2)] : [line(88.4, 16, 88.4, 16.85)])]);
    for (let x = 84.4; x < (d > 0 ? 104 : 88); x += 3) b.bar(GRATE, [x, c - 0.12, z(16.05)], [x, c - 1, z(16.9)], 0.1, 0.08);
  }
  for (const x of [98.4, 103.8]) b.bar(GRATE, [x, Y.main - 0.2, 5.2], [x, Y.main - 0.2, 16.85], 0.24, 0.12);
  for (const { t, hole } of towers) {
    towerStairs(b, lay, t); const [x0, x1, z0, z1] = hole;
    if (t.high === FLAT) { const l = t.d * (t.lanes[0] + 0.45), n = t.d > 0 ? z0 : z1; rails(b, t.y1, [[x0 - 0.06, z0 - 0.06, x1 + 0.06, z0 - 0.06], [x0 - 0.06, z1 + 0.06, x1 + 0.06, z1 + 0.06], [x0 - 0.06, z0 - 0.06, x0 - 0.06, z1 + 0.06], [x1 + 0.06, n, x1 + 0.06, l]]); }
  }
  for (const f of [...LOWER, ...TO_PASSAGE, ...TO_DECK]) stair(b, f);
  for (const l of LADDERS) { const x = 102.72; for (const k of [-0.22, 0.22]) b.rod(HANDRAIL, [x, l.y0, l.z + k], [x, l.y1 + 1.1, l.z + k], 0.028); for (let y = l.y0 + 0.3; y < l.y1 + 0.05; y += 0.3) b.rod(HANDRAIL, [x, y, l.z - 0.22], [x, y, l.z + 0.22], 0.016); for (const k of [-0.55, 0.55]) b.rod(HANDRAIL, [102.6, l.y1, l.z + k], [102.6, l.y1 + 1.1, l.z + k], 0.025); for (const k of [-1, 1]) for (const h of [0.55, 1.1]) b.rod(HANDRAIL, [102.6, l.y1 + h, l.z + k * 0.24], [102.6, l.y1 + h, l.z + k * 0.55], 0.02); }
  // The floor before the passages
  for (const d of sides) { const r = at(d, PASS.landing, E.fore, 25.6, 29.4), y = Y.passage; grating(b, lay, r, y); rails(b, y, [[PASS.landing, d * 25.6, E.fore, d * 25.6], [PASS.landing, d * 25.6, PASS.landing, d * 26.45], [PASS.landing, d * 27.55, PASS.landing, d * 29.4]]); for (const x of [129.1, 131.8]) b.rod(STEEL, [x, Y.flat, d * 25.7], [x, y - 0.1, d * 25.7], 0.07); }

  // -------------------------------------------------------------------------------------------------------------------
  // Inside the casing: walls up to its roof, and the exhaust pipes on their way to the funnels
  // -------------------------------------------------------------------------------------------------------------------
  const roof = 54.1, cx0 = CASE.x0 + 0.1, cx1 = CASE.x1 - 0.1;
  for (const [x, s] of [[cx0, -1], [cx1, 1]]) { solid(Math.min(x, x + s * 0.06), Math.max(x, x + s * 0.06), E.roof - 0.05, roof, -CASE.in, CASE.in); for (let z = -16; z <= 16; z += 1.6) b.box(FRAME, Math.min(x, x - s * 0.14), Math.max(x, x - s * 0.14), Y.main + 0.2, roof, z - 0.04, z + 0.04, 0.7); }
  for (const d of sides) {
    const [a, c] = [CASE.door - 0.46, CASE.door + 0.46], z = span(d, CASE.in, CASE.in + 0.03); solid(cx0, a, E.roof - 0.05, roof, ...z); solid(c, cx1, E.roof - 0.05, roof, ...z); solid(a, c, Y.main + 2.08, roof, ...z); solid(a, c, E.roof - 0.05, Y.main, ...z);
    for (let x = 85.6; x < 108.5; x += 1.6) b.box(FRAME, x - 0.04, x + 0.04, Y.main + 0.2, roof, ...span(d, CASE.in - 0.14, CASE.in), 0.7);
    for (let y = 37; y < roof; y += 4) b.box(FRAME, cx0, cx1, y - 0.08, y + 0.08, ...span(d, CASE.in - 0.22, CASE.in), 0.7);
  }
  under.add(PAINT, sheet(CASE.x0, CASE.x1, -CASE.z, CASE.z, roof, true), 0.8);
  for (const [p, q, r, s] of [[CASE.x0, CASE.x1, -CASE.z - 0.02, -CASE.in], [CASE.x0, CASE.x1, CASE.in, CASE.z + 0.02], [CASE.x0 - 0.02, cx0, -CASE.z, CASE.z], [cx1, CASE.x1 + 0.02, -CASE.z, CASE.z]]) b.box(FRAME, p, q, E.roof - 0.75, E.roof, r, s, 0.7);
  const pipe = (points: V3[], r: number, color = PIPE, rough = 0.38) => { const c = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), false, 'centripetal'), n = Math.max(8, Math.round(c.getLength() / 0.5)); b.add(color, new THREE.TubeGeometry(c, n, r, r > 0.3 ? 20 : 10), rough); const bands = Math.floor(c.getLength() / 2.6), up = new THREE.Vector3(0, 1, 0); for (let i = 1; i < bands; i++) { const p = c.getPointAt(i / bands), t = c.getTangentAt(i / bands); b.add(0xa9b0b1, new THREE.CylinderGeometry(r * 1.05, r * 1.05, 0.09, r > 0.3 ? 20 : 10).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, t)).translate(p.x, p.y, p.z), 0.4); } };
  for (const d of sides) {
    const z = (v: number) => d * v, side = d < 0 ? 'port' : 'starboard';
    pipe([[90, 15.4, z(12)], [90, 16.6, z(12.4)], [90, 18.6, z(14.2)], [90, 21, z(14.35)], [90, 33.5, z(14.35)], [89.8, 37, z(12.6)], [88.8, 41.5, z(8)], [88.6, 45, z(7)], [88.6, roof, z(7)]], 0.62);
    for (const [k, own, x, to] of [[0, 12, 101, [94.1, 8.3]], [1, 5.2, 102.1, [94.1, 5.7]]] as const) pipe([[117.2, 5.2, z(own)], [117.2, 8, z(own + 0.05)], [117, 18.6, z(own + 0.1)], [115.8, 20.3 - k * 0.8, z(own + (14 - own) * 0.2)], [104.6, 20.3 - k * 0.8, z(13.8)], [x, 21.4, z(14.3)], [x, 24, z(14.4)], [x, 35.5, z(14.4)], [x - 1.4, 39, z(12.4)], [to[0] + 0.6, 44, z(to[1] + 0.8)], [to[0], 47, z(to[1])], [to[0], roof, z(to[1])]], 0.3);
    thing('Exhaust pipe', `From the ${side} main engine up to its funnel`, box3(89.3, 90.7, 18, 34, z(13.7), z(15)));
    // Pipes along the sides: sea water green, fresh water blue, fuel brown, fire water red
    for (const [y, r, c, v] of [[4.3, 0.17, SEA, 21.6], [4.9, 0.12, BLUE, 21.65], [5.35, 0.09, BROWN, 21.7], [5.75, 0.11, RED, 21.7]] as const) { b.rod(c, [E.tankFrom + 0.6, y, z(v - 0.25)], [E.tankTo - 0.4, y, z(v - 0.25)], r); for (let x = 92; x < 129; x += 4.6) { b.rod(0x9aa3a5, [x, y, z(v - 0.25)], [x + 0.08, y, z(v - 0.25)], r + 0.045); } }
    for (const [x, c, r] of [[108, SEA, 0.14], [104, RED, 0.1], [112.8, d > 0 ? SEA : BROWN, 0.12]] as const) { b.rod(c, [x, 3.2, z(20.6)], [x, 4.6, z(20.6)], r); b.rod(c, [x, 4.6, z(20.6)], [x, 4.6, z(21.3)], r); }
    for (const [v, r, c] of [[19.45, 0.2, SEA], [19.9, 0.14, BLUE], [20.25, 0.1, BROWN], [20.55, 0.1, RED], [2.0, 0.16, SEA]] as const) b.rod(c, [E.aft + 0.2, 20.7, z(v)], [E.fore - 0.2, 20.7, z(v)], r);
    thing('Pipes', 'Green sea water, blue fresh water, brown fuel, red fire water', box3(E.tankFrom + 1, E.tankTo - 1, 3.9, 6, z(21), z(21.9)));
    thing('Side tank', 'Fuel and ballast behind this wall', box3(E.tankFrom, E.tankTo, 8, 21, z(E.tanks - 0.05), z(23)));
  }

  // The propeller shafts
  const line = 5.7, turns: THREE.Object3D[] = sides.map((d) => {
    const s = new Build(), z = d * 10.4; for (const [p, q] of [[E.aft, 76.7], [81.7, 86.9]]) { s.rod(0xb9bdbb, [p, 0, 0], [q, 0, 0], 0.36); for (const x of [p + 0.5, (p + q) / 2, q - 0.5]) { s.rod(0x8d9594, [x - 0.12, 0, 0], [x + 0.12, 0, 0], 0.56); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; s.rod(0x5f686a, [x - 0.18, Math.sin(a) * 0.46, Math.cos(a) * 0.46], [x + 0.18, Math.sin(a) * 0.46, Math.cos(a) * 0.46], 0.04); } } s.bar(YELLOW, [p + 1, 0.36, 0], [q - 1, 0.36, 0], 0.012, 0.08); }
    const m = new THREE.Mesh(s.geometry(), bodyMaterial); m.position.set(0, line, z); group.add(m); b.box(DARK, 69.4, 70.6, Y.tankTop, line - 0.3, z - 0.8, z + 0.8); b.box(0x4b6f63, 69.45, 70.55, line - 0.3, line + 0.62, z - 0.72, z + 0.72); b.box(DARK, 77.36, 81.04, Y.tankTop, 4.12, z - 1.84, z + 1.84); b.box(DARK, 84, 84.8, Y.tankTop, line - 0.35, z - 0.6, z + 0.6); b.box(0x4b6f63, 84.05, 84.75, line - 0.35, line + 0.5, z - 0.52, z + 0.52);
    for (const [p, q] of [[71, 76.4], [81.9, 83.8]]) for (const k of [-1, 1]) rails(b, Y.tankTop, [[p, z + k * 1.1, q, z + k * 1.1]]); thing('Propeller shaft', 'Turns with the main engine', box3(E.aft, 87, line - 0.6, line + 0.6, z - 0.6, z + 0.6), d < 0 ? 'prop' : 'prop2'); return m;
  });

  // -------------------------------------------------------------------------------------------------------------------
  // The passages, and the stairs from them to the open deck
  // -------------------------------------------------------------------------------------------------------------------
  const P = PASS, py = Y.passage, deckSteel = floorSurface('steel', 0x9aa6a0);
  for (const d of sides) {
    const z = (v: number) => d * v, w = (x0: number, x1: number, y0: number, y1: number, a: number, c: number, color = PAINT) => solid(x0, x1, y0, y1, ...span(d, a, c), color), x0 = P.x0 + 0.1;
    lay(deckSteel, sheet(x0, P.x1, ...span(d, P.z0, P.z1), py)); lay(deckSteel, sheet(P.from, P.x1, ...span(d, P.stairs[0], P.z0), py)); under.add(PAINT, sheet(x0, P.x1, ...span(d, P.z0, P.z1), P.roof, true), 0.8); under.add(PAINT, sheet(P.from, HATCH.x0, ...span(d, P.stairs[0] - 0.1, P.z0), P.roof, true), 0.8);
    w(x0, P.x1, py, P.roof, P.z1, P.z1 + 0.05); w(x0, P.from, py, P.roof, P.z0 - 0.05, P.z0); w(260.05, P.x1, py, P.roof, P.z0 - 0.05, P.z0); w(P.x1, P.x1 + 0.06, py, P.roof, P.stairs[0] - 0.1, P.z1); w(P.from - 0.05, P.from, py, P.roof, P.stairs[0] - 0.05, P.z0); w(P.from, P.x1, py, Y.main, P.stairs[0] - 0.05, P.stairs[0]); w(262.7, P.x1, py, Y.main, P.stairs[1] + 0.02, P.stairs[1] + 0.07); w(HATCH.x0 - 0.05, HATCH.x0, P.roof, Y.main, ...P.stairs);
    w(262.7, 262.75, py, P.roof, P.stairs[1] + 0.07, P.z0 - 0.05); under.add(PAINT, sheet(262.7, P.x1, ...span(d, P.stairs[1] + 0.02, P.z0), P.roof, true), 0.8);
    // A bulkhead of the holds: the cables pass through it above the opening for people
    w(261.96, 262.04, 29.26, P.roof, P.z0, P.z1, STEEL); w(261.96, 262.04, py, 29.26, P.z0, P.z0 + 0.28, STEEL); w(261.96, 262.04, py, 29.26, 28.86, P.z1, STEEL);
    // Frames, a rail and pipes along the ship's side, and numbers that tell how far one has come
    for (let x = 135.2, i = 0; x < P.x1; x += 3.6, i++) { const deep = i % 4 ? 0.14 : 0.34; b.box(FRAME, x - 0.05, x + 0.05, py, P.roof, ...span(d, P.z1 - deep, P.z1), 0.7); if (x < P.from || x > 260.5) b.box(FRAME, x - 0.05, x + 0.05, py, P.roof, ...span(d, P.z0, P.z0 + 0.08), 0.7); under.box(FRAME, x - 0.05, x + 0.05, P.roof - (i % 4 ? 0.16 : 0.3), P.roof, ...span(d, P.z0, P.z1), 0.7); }
    for (const [y, r, c] of [[27.75, 0.13, SEA], [28.15, 0.1, RED], [28.5, 0.08, BLUE]] as const) { b.rod(c, [x0, y, z(29.05)], [P.x1, y, z(29.05)], r); for (let x = 136; x < P.x1; x += 7.2) b.rod(0x9aa3a5, [x, y, z(29.05)], [x + 0.09, y, z(29.05)], r + 0.04); } for (let x = 137; x < P.x1; x += 7.2) b.box(STEEL, x - 0.04, x + 0.04, py, 28.6, ...span(d, 29.1, 29.2));
    b.box(YELLOW, x0, P.x1, py, py + 0.004, ...span(d, 28.78, 28.84)); b.rod(HANDRAIL, [133.4, py + 0.95, z(P.z0 + 0.14)], [P.from - 0.4, py + 0.95, z(P.z0 + 0.14)], 0.02); for (let x = 135.2; x < P.from; x += 3.6) b.rod(HANDRAIL, [x, py + 0.95, z(P.z0)], [x, py + 0.95, z(P.z0 + 0.14)], 0.014);
    thing('Pipes', 'Green ballast, red fire main, blue fresh water', box3(x0, P.x1, 27.5, 28.7, z(28.85), z(29.25)));
    // Landing at the top, and the inside of the little house over the stairs
    const [l0, l1] = [266.9, HATCH.x1 - 0.1], inner = [HATCH.z0 + 0.08, HATCH.z1 - 0.08] as const; lay(deckSteel, sheet(l0, l1 + 0.1, ...span(d, ...inner), Y.main)); under.add(PAINT, sheet(l0, l1, ...span(d, ...inner), Y.main - 0.1, true), 0.8); b.box(FRAME, l0 - 0.03, l0, Y.main - 0.2, Y.main + 0.003, ...span(d, ...inner));
    const hy = HATCH.y1 - 0.08; w(HATCH.x0 + 0.06, l1, Y.main - 0.3, hy, inner[0] - 0.03, inner[0]); w(HATCH.x0 + 0.06, l1, Y.main - 0.3, hy, inner[1], inner[1] + 0.03); w(HATCH.x0 + 0.05, HATCH.x0 + 0.08, Y.main - 0.3, hy, ...inner); w(l1, l1 + 0.03, Y.main, hy, inner[0], HATCH.mid - 0.46); w(l1, l1 + 0.03, Y.main, hy, HATCH.mid + 0.46, inner[1]); w(l1, l1 + 0.03, Y.main + 2.08, hy, HATCH.mid - 0.46, HATCH.mid + 0.46); under.add(PAINT, sheet(HATCH.x0, HATCH.x1, ...span(d, ...inner), hy, true), 0.8);
  }

  // -------------------------------------------------------------------------------------------------------------------
  // Doors and signs
  // -------------------------------------------------------------------------------------------------------------------
  const signs = new Signs(), outside = new Build(), boxes: Deck['doors'] = [], shut: Deck['doors'] = [], hit = (d: Door, y: number) => d.along === 'z' ? box3(d.at - 0.12, d.at + 0.12, y, y + 2.1, d.mid - d.width / 2, d.mid + d.width / 2) : box3(d.mid - d.width / 2, d.mid + d.width / 2, y, y + 2.1, d.at - 0.12, d.at + 0.12);
  for (const [list, y] of [[FLAT_DOORS, Y.flat], [PASS_DOORS, Y.passage]] as const) for (const d of list) { frames(d, y, b); boxes.push({ door: d, box: hit(d, y) }); for (const s of [-1, 1]) signs.put(s === d.into ? d.back! : d.name, d.along === 'z' ? [d.at + s * 0.085, y + 2.24, d.mid] : [d.mid, y + 2.24, d.at + s * 0.085], d.along === 'z' ? (s > 0 ? 1 : 3) : s > 0 ? 0 : 2, 1.05, 0.17); }
  for (const d of [...CASE_DOORS, ...HATCH_DOORS, ...STORE_DOORS]) { frames(d, Y.main, outside, 0.24); shut.push({ door: d, box: hit(d, Y.main) }); if (!STORE_DOORS.includes(d)) boxes.push({ door: d, box: hit(d, Y.main) }); }
  const green = { back: '#12733f', ink: '#ffffff' };
  for (const d of sides) {
    signs.put('Way out: open deck', [84.2, Y.main + 2.3, d * (CASE.in - 0.16)], d > 0 ? 2 : 0, 0.9, 0.16, green); signs.put('Way out', [82.2, Y.flat + 2.5, d * 15], 1, 0.8, 0.2, green);
    for (let x = 142.4, i = 1; x < 255; x += 14.4, i++) signs.put(i % 2 ? `${Math.round(x)} m from the stern` : 'Aft: engine room\nForward: house', [x, py + 1.6, d * (P.z0 + 0.03)], d > 0 ? 0 : 2, i % 2 ? 0.8 : 0.9, i % 2 ? 0.16 : 0.32, i % 2 ? {} : { ...green, size: 0.72, rows: 2 });
    signs.put('Up: open deck', [P.from + 0.03, py + 1.7, d * 25.2], 1, 0.9, 0.2, green); signs.put('Up: open deck', [259.6, py + 2.3, d * (P.z1 - 0.36)], d > 0 ? 2 : 0, 0.9, 0.2, green); signs.put('Passage to the house', [128.4, Y.flat + 2.2, d * 29.05], d > 0 ? 2 : 0, 1.1, 0.2, green);
    signs.put(d < 0 ? 'PORT' : 'STARBOARD', [131.99, Y.flat + 3.4, d * 17], 3, 2.4, 0.5); signs.put(d < 0 ? 'PORT' : 'STARBOARD', [68.01, Y.tankTop + 3.2, d * 17], 1, 2.4, 0.5);
    signs.put('Fuel and ballast tanks', [108, 9.2, d * (E.tanks - 0.38)], d > 0 ? 2 : 0, 2.2, 0.34); signs.put('Danger: high voltage', [101.9, Y.flat + 1.6, d * 9.47], d > 0 ? 0 : 2, 0.7, 0.18, { back: '#f1c21b' });
  }
  signs.put('Danger: high voltage', [87.33, Y.flat + 1.6, 1.1], 3, 0.7, 0.18, { back: '#f1c21b' });

  // -------------------------------------------------------------------------------------------------------------------
  // Lamps, and the light of each space
  // -------------------------------------------------------------------------------------------------------------------
  const lamps: { at: V3; size: V3; safe: boolean }[] = [];
  /** A lamp `y` metres above the keel; its light is worked out from the floor of its space. */
  const lamp = (x: number, y: number, z: number, floor: number, power: number, safe = false, size: [number, number] = [1.4, 0.22], hang = 0): Lamp => { lamps.push({ at: [x, y, z], size: [size[0], 0.09, size[1]], safe }); b.box(0xd9dcda, x - size[0] / 2 - 0.03, x + size[0] / 2 + 0.03, y + 0.045, y + 0.1, z - size[1] / 2 - 0.03, z + size[1] / 2 + 0.03); if (hang) for (const k of [-1, 1]) b.rod(STEEL, [x + k * size[0] * 0.35, y + 0.1, z], [x + k * size[0] * 0.35, y + hang, z], 0.012); return { kind: safe ? 'emergency' : 'main', at: [x, y - floor, z], half: [size[0] / 2, size[1] / 2], power }; };
  const pattern = (list: [number, number][], y: number, floor: number, power: number, hang: number) => list.map(([x, z], i) => lamp(x, y, z, floor, power, i % 5 === 2, [1.4, 0.22], hang));
  const both = (list: [number, number][]) => list.flatMap(([x, z]): [number, number][] => [[x, z], [x, -z]]);
  const lowLamps = [...pattern(both([[88, 15.6], [94, 15.6], [100, 15.6], [88, 5.2], [94, 5.2], [100, 5.2], [72, 6], [72, 16], [79, 14], [79, 21], [108, 8.6], [108, 17], [116, 8.6], [120, 17], [124, 8.6], [129, 14]]), 21.2, Y.tankTop, 48, 0.75), ...pattern(both([[91, 19], [100, 18.4], [109, 2], [118, 2], [128, 3]]), 8.4, Y.tankTop, 9, 0), lamp(79, 21.2, 0, Y.tankTop, 40, true, [1.4, 0.22], 0.75), lamp(94, 8.6, 0, Y.tankTop, 11, true)];
  for (const [x, z] of [[91, 19], [100, 18.4], [128, 3]]) for (const d of sides) b.rod(STEEL, [x, 8.5, d * z], [x, Y.flat - 0.15, d * z], 0.02);
  const flatLamps = pattern(both([[72, 6], [72, 18], [78, 22], [80, 5], [86, 24], [90, 19.2], [98, 17.8], [104.4, 12.6], [104.4, 18], [111, 14.6], [118, 14.6], [116, 22], [124, 22], [129.6, 9], [129.6, 18], [110, 27.6], [122, 27.6]]), 28.4, Y.flat, 30, 4.4);
  const panel = (r: Rect, nx: number, nz: number, y: number, floor: number, power: number, safe: number, list: Lamp[] = []) => { for (let i = 0; i < nx * nz; i++) list.push(lamp(r[0] + (r[1] - r[0]) * (i % nx + 0.5) / nx, y, r[2] + (r[3] - r[2]) * (Math.floor(i / nx) + 0.5) / nz, floor, power, i % safe === 1, [1.2, 0.3])); return list; };
  const boardsA = panel([87.4, 107.4, -9.4, 9.4], 4, 4, top - 0.06, Y.flat, 8, 5), boardsB = [...panel([107.4, 126.8, -9.4, -4.3], 4, 1, top - 0.06, Y.flat, 9, 3), ...panel([107.4, 126.8, 4.3, 9.4], 4, 1, top - 0.06, Y.flat, 9, 3), lamp(122.6, top - 0.06, 0, Y.flat, 9, true, [1.2, 0.3])];
  const caseLamps = [...sides.flatMap((d) => [lamp(86.4, 36.4, d * 16.5, Y.main, 9, d > 0, [1, 0.2]), lamp(94, 36.4, d * 16.5, Y.main, 9, false, [1, 0.2]), lamp(101.4, 36.4, d * 16.5, Y.main, 9, false, [1, 0.2]), lamp(84, 45, d * 10, Y.main, 20, false, [1, 0.2]), lamp(105, 45, d * 10, Y.main, 20, false, [1, 0.2])]), lamp(100.8, 36.6, 6, Y.main, 10, true, [1, 0.2])];
  for (const d of sides) for (const x of [86.4, 94, 101.4]) b.bar(STEEL, [x, 36.52, d * 16.5], [x, 36.7, d * 16.9], 0.05, 0.05);
  const spaces: Space[] = [
    { box: [E.aft - 0.2, E.fore + 0.3, -30.6, 30.6], walls: [E.aft, E.fore, -29.6, 29.6], y: Y.tankTop, height: E.flat - Y.tankTop, floor: 0x86968c, lamps: lowLamps, plans: [0, 0], ambient: 0.8 },
    { box: [E.aft - 0.2, E.fore + 0.3, -30.6, 30.6], walls: [E.aft, E.fore, -29.8, 29.8], y: Y.flat, height: E.roof - Y.flat, floor: 0x86968c, lamps: flatLamps, plans: [1, 2], ambient: 1.05 },
    { box: [87.4, 107.4, -9.4, 9.4], y: Y.flat, height: H, floor: 0xa9b1b0, lamps: boardsA, plans: [1, 1] }, { box: [107.4, 126.8, -9.4, 9.4], y: Y.flat, height: H, floor: 0xa9b1b0, lamps: boardsB, plans: [1, 1] },
    { box: [109.4, 118.6, -4.3, 4.3], y: Y.flat, height: H, floor: FLOORS.blue, lamps: panel([109.4, 118.6, -4.3, 4.3], 3, 2, top - 0.06, Y.flat, 7, 4), plans: [1, 1] },
    { box: [92, 106, 20.6, 27.4], y: Y.flat, height: H, floor: FLOORS.green, lamps: panel([92, 106, 20.6, 27.4], 3, 2, top - 0.06, Y.flat, 9, 4), plans: [1, 1] }, { box: [92, 106, -27.4, -20.6], y: Y.flat, height: H, floor: FLOORS.grey, lamps: panel([92, 106, -27.4, -20.6], 3, 2, top - 0.06, Y.flat, 9, 4), plans: [1, 1] },
    { box: [CASE.x0, CASE.x1, -CASE.z, CASE.z], y: Y.main, height: roof - Y.main, floor: 0x8a9290, lamps: caseLamps, plans: [3, 3], ambient: 1.5 }
  ];
  for (const d of sides) {
    const list: Lamp[] = []; for (let x = 137, i = 0; x < P.x1; x += 7.2, i++) list.push(lamp(x, 29.95, d * (P.z0 + 0.32), py, 6.5, i % 3 === 1, [1.2, 0.18]));
    // Each stretch of the passage has its own list of lamps, so the lamps near its ends are in both
    for (const [a, c] of [[P.x0, 177.2], [177.2, 222.4], [222.4, P.x1 + 0.1]]) spaces.push({ box: [a, c, ...span(d, P.z0, P.z1 + 0.3)], walls: [P.x0, P.x1, ...span(d, P.z0, P.z1)], y: py, height: P.roof - py, floor: 0x86968c, lamps: list.filter((l) => l.at[0] > a - 8 && l.at[0] < c + 8), plans: [2, 2], ambient: 1.15 });
    spaces.push({ box: [P.from - 0.1, P.x1 + 0.1, ...span(d, P.stairs[0] - 0.1, P.z0)], walls: [P.from, P.x1, ...span(d, P.stairs[0], P.z1)], y: py, height: 8.4, floor: 0x86968c, lamps: [...list.filter((l) => l.at[0] > 252), lamp(265, HATCH.y1 - 0.16, d * HATCH.mid, py, 9, true, [0.9, 0.18])], plans: [2, 2], ambient: 1 });
    spaces.push({ box: [HATCH.x0, HATCH.x1 - 0.02, ...span(d, HATCH.z0, HATCH.z1)], y: Y.main, height: HATCH.y1 - Y.main, floor: 0x86968c, lamps: [{ kind: 'emergency', at: [265, HATCH.y1 - 0.16 - Y.main, d * HATCH.mid], half: [0.45, 0.09], power: 6 }], plans: [3, 3] });
  }

  // -------------------------------------------------------------------------------------------------------------------
  // Free floor: everything drawn between knee and head stands in the way
  // -------------------------------------------------------------------------------------------------------------------
  const shape = b.geometry(), maps = new Map<number, FloorMap>(), heights = new Map<number, number>(), start = (n: number, y: number, m: FloorMap, free: (readonly number[])[]) => { for (const [p, q, r, s] of free) m.box(p, q, r, s, false); maps.set(n, m); heights.set(n, y); };
  start(CASING, Y.main, new FloorMap(82, 109, -17.8, 17.8, 0.05, true), CASING_FLOOR);
  for (const n of [FLAT, TANK_TOP]) { const y = n === FLAT ? Y.flat : Y.tankTop, m = new FloorMap(E.aft, E.fore, -30, 30); for (let x: number = E.aft; x < E.fore; x += 0.5) for (const d of sides) m.box(x, x + 0.5, ...span(d, Math.min(...[x + 0.02, x + 0.48].map((u) => lining(u, y + 0.4))) - 0.36, 31)); start(n, y, m, []); }
  start(GRATING, Y.grating, new FloorMap(77, 104, -19.4, 19.4, 0.05, true), GRATINGS);
  start(PASSAGE, Y.passage, new FloorMap(122, 269, -30, 30, 0.1, true), sides.flatMap((d) => [at(d, P.landing, E.fore, 25.65, 29.35), at(d, E.fore - 0.4, E.fore + 0.5, P.door - 0.46, P.door + 0.46), at(d, E.fore + 0.15, P.x1, P.z0 + 0.02, P.z1), at(d, P.from + 0.02, 260, P.stairs[0] + 0.02, P.z0 + 0.1)]));
  for (const t of TOWERS) { const [x0, x1, z0, z1] = holeOf(t); for (const k of [1, 2, 3]) start(t.first + k - 1, t.y0 + (t.y1 - t.y0) * k / 4, new FloorMap(x0 - 0.5, x1 + 1.5, z0 - 0.5, z1 + 0.5, 0.05, true), [landingOf(t, k)]); }
  const shades = [TANK_TOP, FLAT].map((n) => new FloorMap(E.aft, E.fore, -30, 30, 0.1)), bands: [FloorMap, number, number][] = [...maps].map(([n, m]) => [m, heights.get(n)! + 0.3, heights.get(n)! + 1.76]), dark: typeof bands = shades.map((m, i) => [m, [Y.tankTop, Y.flat][i] + 0.03, [Y.tankTop, Y.flat][i] + 0.6]);
  for (const h of holes) maps.get(FLAT)!.box(...h);
  const one = new THREE.Matrix4(), toShip = inScene.clone().invert(); stamp([...bands, ...dark], shape, one); for (const [piece, m] of puts) for (const p of models.get(piece)!) stamp([...bands, ...dark], p.geometry, m);
  for (const object of machines.map((m) => m.object)) { object.updateWorldMatrix(true, true); object.traverse((o) => { if (o instanceof THREE.Mesh && !o.userData.halo && (o.material as THREE.Material).opacity > 0.75) stamp([...bands, ...dark], o.geometry, toShip.clone().multiply(o.matrixWorld)); }); }
  for (const tray of trays) { tray.updateWorldMatrix(true, true); tray.traverse((o) => { if (!(o instanceof THREE.InstancedMesh)) return; const m = new THREE.Matrix4(), base = toShip.clone().multiply(o.matrixWorld), p = new THREE.Vector3(); for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m); m.premultiply(base); p.setFromMatrixPosition(m); if (p.x > 60 && p.x < 275 && p.y < 31) stamp(bands, o.geometry, m); } }); }
  for (const [n, m] of maps) { for (const f of flightsAt(n)) stampFlight(m, f, n); if (n === CASING) for (const d of CASE_DOORS) m.box(d.mid - 0.46, d.mid + 0.46, d.at - 0.75, d.at + 0.75, false); if (n === PASSAGE) for (const d of sides) m.box(E.fore - 0.5, E.fore + 0.5, d * P.door - 0.46, d * P.door + 0.46, false); m.finish(); }
  for (const m of shades) m.finish();

  // -------------------------------------------------------------------------------------------------------------------
  // Put it together
  // -------------------------------------------------------------------------------------------------------------------
  const light = new DeckLight([E.aft - 0.2, HATCH.x1 + 0.2, -30.6, 30.6], Y.tankTop, spaces, shades, { tops: [E.flat - 0.06, top + 0.05, E.roof + 0.1], cell: 0.1, most: 44, dark: Y.main - 0.3 });
  for (const [m, list] of floors) group.add(new THREE.Mesh(mergeGeometries(list), m));
  const air = new Signs(8), navy = { back: '#0f3050', ink: '#ffffff' };
  for (const d of [...CASE_DOORS, ...HATCH_DOORS]) { const o = d.at + d.into * 0.13; air.put(d.back!, d.along === 'z' ? [o, Y.main + 2.21, d.mid] : [d.mid, Y.main + 2.3, o], d.along === 'z' ? (d.into > 0 ? 1 : 3) : d.into > 0 ? 0 : 2, Math.min(1.5, 0.3 + d.back!.length * 0.05), d.along === 'z' ? 0.16 : 0.2, navy); }

  for (const safe of [false, true]) { const own = lamps.filter((l) => l.safe === safe), m = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), safe ? lampSafe : lampOn, own.length); own.forEach((l, i) => m.setMatrixAt(i, new THREE.Matrix4().makeScale(...l.size).setPosition(...l.at))); m.frustumCulled = false; group.add(m); }
  for (const { at: p, size, safe } of lamps) { const id = safe ? 'eLights' : 'lightsA'; things.push({ id, name: safe ? 'Emergency lights' : 'Lighting', kind: 'item', box: box3(p[0] - size[0] / 2, p[0] + size[0] / 2, p[1] - 0.06, p[1] + 0.1, p[2] - size[2] / 2, p[2] + size[2] / 2) }); }
  group.add(new THREE.Mesh(shape, bodyMaterial), new THREE.Mesh(under.geometry(), bodyMaterial), signs.mesh(light)); fill(group, puts, models); const pane = new THREE.Mesh(mergeGeometries(panes), glass); pane.renderOrder = 4; group.add(pane); light.dress(group, true);
  const paint = light.of(bodyMaterial), flatMap = maps.get(FLAT)!, leaves = [...FLAT_DOORS.map((d) => doorLeaf(d, Y.flat, group, paint, flatMap)), ...PASS_DOORS.map((d) => doorLeaf(d, Y.passage, group, paint, maps.get(PASSAGE)!))];
  const bounds = (piece: string) => models.get(piece)!.reduce((all, p) => { p.geometry.computeBoundingBox(); return all.union(p.geometry.boundingBox!); }, new THREE.Box3()), sizes = SIZES as unknown as Record<string, { min: V3; max: V3 }>;
  const equipment = (level: string): Thing[] => spots.filter((s) => s.spot.level === level).map((s) => ({ id: s.id, name: s.name, kind: 'item' as const, box: new THREE.Box3(new THREE.Vector3(...sizes[s.model].min), new THREE.Vector3(...sizes[s.model].max)).applyMatrix4(turned(...s.spot.at, s.spot.turn)).expandByScalar(0.03) }));
  things.push(...equipment('below')); for (const m of machines) things.push({ id: m.id, name: m.name, kind: 'item', box: sizeOf(m.object).applyMatrix4(toShip) });
  for (const r of rooms) for (const put of r.items) things.push({ id: r.id, name: r.name, kind: 'room', box: bounds(put[0]).clone().applyMatrix4(placeOf(r, put, r.y! + 0.03)) });

  // The stores on the open deck: a small room each, with its own light. Their outer walls are part of the ship (see islands.ts)
  const s = new Build(), storeLamps: typeof lamps = [], storeSpaces: Space[] = [], storeThings: Thing[] = equipment('stores'), storeWalls: THREE.Box3[] = [], y = Y.main + 0.05, storeSigns = new Signs();
  for (const r of storeRooms) {
    const [x0, x1, z0, z1] = STORES[r.id as keyof typeof STORES], d = z0 < 0 ? -1 : 1, door = STORE_DOORS.find((q) => q.back === r.name)!, wall = (a: number, c: number, y0: number, y1: number, e: number, f: number) => { s.box(WALL, a, c, y0, y1, e, f, 0.7); storeWalls.push(box3(a, c, y0, y1, e, f)); }, end = d > 0 ? z1 : z0, [o0, o1] = [Math.min(end, end - d * 0.03), Math.max(end, end - d * 0.03)], hy = Y.main + 2.9;
    wall(x0, x0 + 0.03, y, hy, z0, z1); wall(x1 - 0.03, x1, y, hy, z0, z1); { const back = d > 0 ? z0 : z1; wall(x0, x1, y, hy, Math.min(back, back + d * 0.03), Math.max(back, back + d * 0.03)); } wall(x0, door.mid - 0.46, y, hy, o0, o1); wall(door.mid + 0.46, x1, y, hy, o0, o1); wall(door.mid - 0.46, door.mid + 0.46, y + 2.05, hy, o0, o1);
    s.add(PAINT, sheet(x0, x1, z0, z1, hy, true), 0.8); s.box(FRAME, door.mid - 0.46, door.mid + 0.46, Y.main, y, ...span(d, 21.8, 22.02)); stores.add(new THREE.Mesh(sheet(x0, x1, z0, z1, y), floorSurface('steel', 0x9aa6a0))); const list: Lamp[] = []; for (let x = x0 + 1.6; x < x1; x += 3.4) { storeLamps.push({ at: [x, hy - 0.05, (z0 + z1) / 2], size: [0.9, 0.08, 0.2], safe: false }); list.push({ kind: 'main', at: [x, 2.8, (z0 + z1) / 2], half: [0.45, 0.1], power: 9 }); } storeSpaces.push({ box: [x0, x1, z0, z1], height: 2.9, floor: 0x86968c, lamps: list });
    storeSigns.put(r.name, [door.mid, Y.main + 2.36, d * 22.02], d > 0 ? 0 : 2, 1.1, 0.18, { back: r.id === 'r-co2' ? '#b3241c' : '#f7f7f2', ink: r.id === 'r-co2' ? '#ffffff' : '#20282c' }); for (const put of r.items) if (put[0] !== 'co2_bank') storeThings.push({ id: r.id, name: r.name, kind: 'room', box: bounds(put[0]).clone().applyMatrix4(placeOf(r, put, y)) });
  }
  const storeLight = new DeckLight([101.4, 108.6, -22, 22], y, storeSpaces); { const m = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), lampOn, storeLamps.length); storeLamps.forEach((l, i) => m.setMatrixAt(i, new THREE.Matrix4().makeScale(...l.size).setPosition(...l.at))); stores.add(m); }
  stores.add(new THREE.Mesh(s.geometry(), bodyMaterial)); outer.add(storeSigns.mesh()); fill(stores, storePuts, models); storeLight.dress(stores, true);
  const outLeaves = [...CASE_DOORS, ...HATCH_DOORS].map((d) => doorLeaf(d, Y.main, outer, paint, maps.get(CASING)!)); outLeaves.push(...STORE_DOORS.map((d) => doorLeaf(d, Y.main, outer, storeLight.of(bodyMaterial), maps.get(CASING)!))); const rim = new THREE.Mesh(outside.geometry(), bodyMaterial); rim.castShadow = rim.receiveShadow = true; outer.add(rim, stores, air.mesh());
  return { decks: [{ n: DECK, group: outer, light: storeLight, leaves: outLeaves, walls: storeWalls, things: storeThings, doors: shut }, { n: CASING, group, light, leaves, walls, things, doors: boxes }], maps, turns, puts: storePuts, models };
}
