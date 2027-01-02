// What somebody sees who walks below deck: the inside of the engine casing, the engine room with its floors, stairs and rooms, and the
// passages that lead forward to the house, with their watertight doors. The shaft tunnels and the escape trunk are in walk-tunnels.ts. The stores on the open deck are here too. The layout is that of core/walk-ship.ts. Metres.
import { blocks, breathe, inSteps, steps } from './lean';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ROOMS } from '../core/rooms';
import { SAFETY, type Spot } from '../core/safety';
import { FloorMap, openingsIn, stampFlight, type Door, type Flight } from '../core/walk';
import { at, BOARDS_TO, CASE, CASE_DOORS, CASING, CASING_FLOOR, DECK, ENGINE, ENGINE_FLOORS, ENGINE_ROOM_DOORS, ENGINE_ROOMS, FLAT, FLAT_DOORS, FLAT_WALLS, FLAT_WAYS, flightsAt, flightsOf, GRATING, GRATINGS, HATCH, HATCH_DOORS, holeOf, LADDERS, landingOf, landingsOf, LOWER, MIDDLE, PASS, PASS_BULKHEADS, PASSAGE, PASS_DOORS, SHAFT, SHAFT_DOORS, SHAFT_HIGH, SHAFT_LOW, STORE_DOORS, STORES, TANK_TOP, TO_DECK, TO_PASSAGE, TOWERS, TRUNK, TRUNK_DOOR, TRUNK_TOP, TRUNK_TOWER, UPPER, WATERTIGHT, WELL, Y } from '../core/walk-ship';
import CABLE_TRAYS from './cable-trays.json';
import cableTrays from './cable-trays.json';
import { fittingSteps } from './engine-fit';
import { REGIONS } from './soft-shade';
import { bodyMaterial } from './equipment';
import { DeckLight, type Lamp, type Space } from './indoor';
import { record } from './pipe-work';
import { engineRoomDetail, looseGoods } from './walk-detail';
import { Build, FLOORS, inScene, placeOf, turned } from './rooms';
import SIZES from './ship-models.json';
import { hull } from './twin-island/ship';
import { BLUE, box3, BROWN, ceilingSurface, DARK, doorLeaf, fill, floorSurface, FRAME, glass, GRATE, grating, lampArms, lampOn, lampSafe, PAINT, parts, PIPE, platingOf, HANDRAIL, rails, RED, SEA, sheet, sheetWith, Signs, sizeOf, slidingFrame, slidingLeaf, span, stair, stamp, STEEL, towerStairs, WALL, YELLOW, type Deck, type Put, type Thing, type V3 } from './walk-kit';
import { escapeTrunk, shaftTunnels } from './walk-tunnels';

const sides = [-1, 1] as const, PLINTH = 0x66747b;
type Rect = [number, number, number, number];
/** Inner face of the side plating of the engine room. The tanks along the sides stand further in. */
const lining = (x: number, y: number) => { const h = hull.halfBreadth(x, y) - 0.5; return y < ENGINE.flat - 0.1 && x > ENGINE.tankFrom && x < ENGINE.tankTo ? Math.min(ENGINE.tanks, h) : h; };

interface Made { decks: Deck[]; maps: Map<number, FloorMap>; turns: THREE.Object3D[]; /** What stands in the stores on deck. */ puts: Put[]; models: Map<string, Awaited<ReturnType<typeof parts>>> }
export async function buildBelow(machines: { id: string; name: string; object: THREE.Object3D }[], trays: THREE.Object3D[]): Promise<Made> {
  await breathe(); const b = new Build(); b.fine = true; record(b); const group = new THREE.Group(), outer = new THREE.Group(), stores = new THREE.Group(), things: Thing[] = [], walls: THREE.Box3[] = [], floors = new Map<THREE.Material, THREE.BufferGeometry[]>(), lay = (m: THREE.Material, g: THREE.BufferGeometry) => { floors.set(m, [...floors.get(m) ?? [], g]); };
  await breathe(); const solid = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, color = PAINT, rough = 0.7) => { b.box(color, x0, x1, y0, y1, z0, z1, rough); walls.push(box3(x0, x1, y0, y1, z0, z1)); };
  await breathe(); const thing = (name: string, note: string, box: THREE.Box3, id = '') => things.push({ id, name, note, box, kind: 'item' });

  // Furniture, tools and safety equipment
  await breathe(); const rooms = ROOMS.filter((r) => r.level === 'below' && r.box[1] < 140), puts: Put[] = rooms.flatMap((r) => r.items.map((put): Put => [put[0], placeOf(r, put, r.y! + 0.03)]));
  await breathe(); const storeRooms = ROOMS.filter((r) => r.level === 'stores'), storePuts: Put[] = storeRooms.flatMap((r) => r.items.filter(([p]) => p !== 'co2_bank').map((put): Put => [put[0], placeOf(r, put, Y.main + 0.05)]));
  await breathe(); const spots: { id: string; name: string; model: string; spot: Spot }[] = SAFETY.flatMap((s) => s.spots.filter((p) => p.level === 'below' && p.at[0] < 140 || p.level === 'stores').map((spot) => ({ id: s.id, name: s.short, model: s.model, spot })));
  await breathe(); for (const s of spots) (s.spot.level === 'below' ? puts : storePuts).push([s.model, turned(...s.spot.at, s.spot.turn)]);
  await breathe(); const models = new Map<string, Awaited<ReturnType<typeof parts>>>(); await Promise.all([...[...new Set([...puts, ...storePuts].map(([p]) => p))].map(async (p) => { models.set(p, await parts(p)); }), ...machines.map((m) => m.object.userData.load())]);

  // -------------------------------------------------------------------------------------------------------------------
  // Shell of the engine room
  // -------------------------------------------------------------------------------------------------------------------
  await breathe(); const E = ENGINE, xs: number[] = []; for (let x: number = E.aft; x <= E.fore; x += 2) xs.push(x); xs.push(E.fore, E.tankFrom - 0.01, E.tankFrom + 0.01, E.tankTo - 0.01, E.tankTo + 0.01); xs.sort((p, q) => p - q);
  await breathe(); const plating = (d: number, ys: number[]) => platingOf(d, xs, ys, lining);
  await breathe(); const low = [Y.tankTop, 4, 6, 8, 10.5, 13, 16, 19, E.flat - 0.12], high = [E.flat, 25, 28, 30.5, E.roof];
  await breathe(); for (const d of sides) {
    await breathe(); for (const ys of [low, high]) { b.add(PAINT, plating(d, ys), 0.75); for (let x = E.aft + 2.4; x < E.fore - 0.5; x += 3.2) { if (Math.abs(x - E.tankFrom) < 0.3) continue; for (let j = 1; j < ys.length; j++) b.bar(FRAME, [x, ys[j - 1], d * (lining(x, ys[j - 1]) - 0.16)], [x, ys[j], d * (lining(x, ys[j]) - 0.16)], 0.36, 0.1, [0, 0, d], 0.7); } for (const y of ys.slice(1, -1)) for (let i = 1; i < xs.length; i++) if (xs[i] - xs[i - 1] > 0.1) b.bar(FRAME, [xs[i - 1], y, d * (lining(xs[i - 1] + 0.02, y) - 0.06)], [xs[i], y, d * (lining(xs[i] - 0.02, y) - 0.06)], 0.14, 0.05, [0, 1, 0], 0.7); }
    await breathe(); walls.push(box3(E.tankFrom, E.tankTo, Y.tankTop, E.flat, d * E.tanks, d * 24), box3(E.aft, E.fore, Y.tankTop, E.roof, d * 29.6, d * 32));
  }
  // Bulkheads at both ends, with stiffeners. Both have two watertight doors: to the shaft tunnels, and to the passages
  await breathe(); const pass = (list: Door[], x: number, y: number) => list.filter((d) => Math.abs(d.at - x) < 0.2).map((d): Rect => [d.mid - 0.45, d.mid + 0.45, y, y + 2.06]);
  await breathe(); const bulkhead = (x: number, s: number, ways: Rect[]) => { const cuts = [...new Set([-31, 31, ...ways.flatMap((w) => [w[0], w[1]])])].sort((p, q) => p - q); for (let i = 1; i < cuts.length; i++) { const w = ways.find((r) => Math.abs(r[0] - cuts[i - 1]) < 1e-6 && Math.abs(r[1] - cuts[i]) < 1e-6), from = Math.min(x, x + s * 0.1), to = Math.max(x, x + s * 0.1); for (const [y0, y1] of w ? [[Y.tankTop, w[2]], [w[3], E.roof]] : [[Y.tankTop, E.roof]]) solid(from, to, y0, y1, cuts[i - 1], cuts[i]); } for (let z = -28.8; z <= 28.8; z += 1.6) if (!ways.some((w) => Math.abs(z) > Math.min(Math.abs(w[0]), Math.abs(w[1])) - 1.2 && Math.abs(z) < Math.max(Math.abs(w[0]), Math.abs(w[1])) + 0.4)) for (const [y0, y1] of [[Y.tankTop, E.flat - 0.12], [E.flat, E.roof]]) b.box(FRAME, Math.min(x, x - s * 0.18), Math.max(x, x - s * 0.18), y0, y1, z - 0.05, z + 0.05, 0.7); };
  await breathe(); bulkhead(E.aft, -1, pass(SHAFT_DOORS, E.aft, Y.tankTop)); bulkhead(E.fore, 1, pass(PASS_DOORS, E.fore, Y.passage));

  await breathe();
  // Floors: the tank top, the flat with its openings, and the ceilings under the flat and the open deck
  await breathe(); const wells: Rect[] = sides.map((d) => at(d, WELL.x0, WELL.x1, WELL.z0, WELL.z1)), towers = TOWERS.map((t) => ({ t, hole: holeOf(t) })), holes: Rect[] = ENGINE_FLOORS.find((f) => f.id === FLAT)!.holes, shaft: Rect = [CASE.x0, CASE.x1, -CASE.z, CASE.z], trunk: Rect = [TRUNK.x0, TRUNK.x1, TRUNK.z0, TRUNK.z1], cuts = [...holes, trunk];
  await breathe(); lay(floorSurface('steel', 0x86968c), sheet(E.aft, E.fore, -30, 30, Y.tankTop)); const flat = floorSurface('steel', 0x9aa6a0); flat.color.setHex(0x73877c); lay(flat, sheetWith([...cuts, [87.4, BOARDS_TO, -9.4, 9.4], [92, 106, 20.6, 27.4], [92, 106, -27.4, -20.6]], E.aft, E.fore, -31, 31, Y.flat));
  await breathe(); const under = new Build(); under.add(PAINT, sheetWith(cuts, E.aft, E.fore, -31, 31, Y.flat - 0.12, true), 0.8); under.add(PAINT, sheetWith([shaft, trunk], E.aft, E.fore, -31, 31, E.roof, true), 0.8);
  // The second, third and fifth floor: steel plates, with gratings along the engines and before the passages
  await breathe(); const newFloors = ENGINE_FLOORS.filter((f) => f.id !== FLAT), ahead = sides.map((d) => at(d, PASS.landing, E.fore, 25.6, 29.4));
  await breathe(); for (const { id, y, holes: open } of newFloors) { const own = ENGINE_ROOMS.filter((r) => r.level === id).map((r) => r.box), wide = 30.4; lay(flat, sheetWith([...open, trunk, ...own, ...(id === UPPER ? ahead : GRATINGS)], E.aft, E.fore, -wide, wide, y)); under.add(PAINT, sheetWith([...open, trunk, ...(id === UPPER ? ahead : GRATINGS)], E.aft, E.fore, -wide, wide, y - 0.12, true), 0.8); for (const r of id === UPPER ? ahead : GRATINGS) grating(b, lay, r, y); }
  // Beams under the ceilings
  await breathe(); const over = (x: number, z0: number, z1: number, y: number, h: number, gaps: Rect[]) => { let from = z0; for (const g of gaps.filter((r) => x > r[0] - 0.2 && x < r[1] + 0.2).sort((p, q) => p[2] - q[2])) { under.box(FRAME, x - 0.06, x + 0.06, y - h, y, from, g[2], 0.7); from = g[3]; } under.box(FRAME, x - 0.06, x + 0.06, y - h, y, from, z1, 0.7); };
  await breathe(); for (let x = E.aft + 2.4; x < E.fore; x += 3.2) { over(x, -30, 30, Y.flat - 0.12, 0.45, cuts); over(x, -30, 30, E.roof, 0.6, [shaft, trunk]); for (const f of newFloors) over(x, -30, 30, f.y - 0.12, 0.35, [...f.holes, trunk]); }
  await breathe(); for (const z of [-21.6, -16.2, -10, -4, 4, 10, 16.2, 21.6]) for (const [y, h, gaps] of [[Y.flat - 0.12, 0.6, cuts], [E.roof, 0.75, [shaft, trunk]], ...newFloors.map((f) => [f.y - 0.12, 0.45, [...f.holes, trunk]] as const)] as const) { const open = gaps.filter((r) => z > r[2] - 0.2 && z < r[3] + 0.2).sort((p, q) => p[0] - q[0]); let from: number = E.aft; for (const g of open) { under.box(FRAME, from, g[0], y - h, y, z - 0.08, z + 0.08, 0.7); from = g[1]; } under.box(FRAME, from, E.fore, y - h, y, z - 0.08, z + 0.08, 0.7); }
  await breathe(); for (const [x, z] of [[76.4, 5.6], [76.4, 16.6], [104.3, 9.6], [113.4, 9], [113.4, 15.6], [125.6, 9], [125.6, 17.6]]) for (const d of sides) { b.rod(PAINT, [x, Y.tankTop, d * z], [x, Y.flat - 0.12, d * z], 0.16); if (z > 9.2) b.rod(PAINT, [x, Y.flat, d * z], [x, E.roof, d * z], 0.14); b.rod(YELLOW, [x, Y.tankTop + 0.9, d * z], [x, Y.tankTop + 1.3, d * z], 0.165); }
  // Edges of the openings in the floors, with rails
  await breathe(); for (const { y, holes: list } of ENGINE_FLOORS) for (const [x0, x1, z0, z1] of list) for (const [p, q, r, s] of [[x0 - 0.05, x1 + 0.05, z0 - 0.05, z0], [x0 - 0.05, x1 + 0.05, z1, z1 + 0.05], [x0 - 0.05, x0, z0, z1], [x1, x1 + 0.05, z0, z1]]) b.box(FRAME, p, q, y - 0.4, y + (y === Y.flat ? 0.1 : 0.003), r, s, 0.7);
  await breathe(); for (const [x0, x1, z0, z1] of wells) rails(b, Y.flat, [[x0 - 0.06, z0 - 0.06, x1 + 0.06, z0 - 0.06], [x0 - 0.06, z1 + 0.06, x1 + 0.06, z1 + 0.06], [x0 - 0.06, z0 - 0.06, x0 - 0.06, z1 + 0.06], [x1 + 0.06, z0 - 0.06, x1 + 0.06, z1 + 0.06]]);
  // Yellow line along the way to walk
  await breathe(); for (const d of sides) b.box(YELLOW, 107.55, 107.65, Y.flat, Y.flat + 0.004, ...span(d, 10, 20));

  // -------------------------------------------------------------------------------------------------------------------
  // Rooms on the flat
  // -------------------------------------------------------------------------------------------------------------------
  await breathe(); const H = 3, top = Y.flat + H, frames = (d: Door, y: number, out: Build, deep = 0.16) => { const l = d.mid - d.width / 2, r = d.mid + d.width / 2, put = (a: number, c: number, y0: number, y1: number) => d.along === 'z' ? out.box(STEEL, d.at - deep / 2, d.at + deep / 2, y0, y1, a, c, 0.5) : out.box(STEEL, a, c, y0, y1, d.at - deep / 2, d.at + deep / 2, 0.5); put(l - 0.02, l + 0.045, y, y + 2.1); put(r - 0.045, r + 0.02, y, y + 2.1); put(l - 0.02, r + 0.02, y + 2.05, y + 2.1); };
  await breathe(); const panes: THREE.BufferGeometry[] = [], windows = [{ at: 4.3, mid: 114.6, w: 5 }, { at: -4.3, mid: 112, w: 2.6 }];
  await breathe(); for (const w of FLAT_WALLS) {
    await breathe(); const slab = (a: number, c: number, y0: number, y1: number) => { if (c - a < 0.01) return; if (w.along === 'z') solid(w.at - w.thick / 2, w.at + w.thick / 2, y0, y1, a, c, WALL); else solid(a, c, y0, y1, w.at - w.thick / 2, w.at + w.thick / 2, WALL); };
    await breathe(); const ways = [...openingsIn(w, FLAT_DOORS), ...(w.along === 'z' ? FLAT_WAYS.filter(([x]) => Math.abs(x - w.at) < 0.1).map(([, z, wide]): [number, number] => [z - wide / 2, z + wide / 2]) : [])].sort((p, q) => p[0] - q[0]), own = windows.filter((q) => w.along === 'x' && Math.abs(q.at - w.at) < 0.05);
    await breathe(); let from = w.a; const run = (a: number, c: number) => { let p = a; for (const q of own.filter((o) => o.mid > a && o.mid < c)) { const l = q.mid - q.w / 2, r = q.mid + q.w / 2; slab(p, l, Y.flat, top); slab(l, r, Y.flat, Y.flat + 0.95); slab(l, r, Y.flat + 2.1, top); for (let x = l; x <= r + 0.01; x += q.w / Math.round(q.w / 1.3)) b.box(STEEL, x - 0.03, x + 0.03, Y.flat + 0.95, Y.flat + 2.1, w.at - 0.06, w.at + 0.06); panes.push(new THREE.PlaneGeometry(q.w, 1.15).applyMatrix4(turned(q.mid, Y.flat + 1.525, w.at, 0))); p = r; } slab(p, c, Y.flat, top); };
    await breathe(); for (const [a, c] of ways) { run(from, a); slab(a, c, Y.flat + 2.08, top); from = c; } run(from, w.b);
  }
  await breathe(); const roomAt: { box: Rect; floor: number; name: string }[] = [{ box: [87.4, BOARDS_TO, -9.4, 9.4], floor: 0xa9b1b0, name: 'boards' }, { box: [92, 106, 20.6, 27.4], floor: FLOORS.green, name: 'workshop' }, { box: [92, 106, -27.4, -20.6], floor: FLOORS.grey, name: 'spares' }];
  await breathe(); for (const { box: r, floor, name } of roomAt) { lay(floorSurface('vinyl', floor), name === 'boards' ? sheetWith([[109.4, 118.6, -4.3, 4.3]], ...r, Y.flat + 0.012) : sheet(...r, Y.flat + 0.03)); lay(ceilingSurface(), sheet(...r, top, true)); lay(floorSurface('steel', 0x9aa6a0), sheet(r[0] - 0.05, r[1] + 0.05, r[2] - 0.05, r[3] + 0.05, top + 0.1)); for (const [p, q, s, t] of [[r[0] - 0.05, r[1] + 0.05, r[2] - 0.05, r[2]], [r[0] - 0.05, r[1] + 0.05, r[3], r[3] + 0.05], [r[0] - 0.05, r[0], r[2], r[3]], [r[1], r[1] + 0.05, r[2], r[3]]]) b.box(WALL, p, q, top, top + 0.1, s, t); }
  await breathe(); lay(floorSurface('blue', FLOORS.blue), sheet(109.4, 118.6, -4.3, 4.3, Y.flat + 0.03));
  await breathe(); for (const r of ENGINE_ROOMS) {
    await breathe(); const [x0, x1, z0, z1] = r.box, hy = r.y + r.high, own = ENGINE_ROOM_DOORS.filter((d) => d.level === r.level), steel = r.floor === 'steel';
    await breathe(); for (const [along, a, p, q] of [['z', x0, z0, z1], ['z', x1, z0, z1], ['x', z0, x0, x1], ['x', z1, x0, x1]] as const) {
      await breathe(); const slab = (m: number, n: number, y0: number, y1: number) => { if (n - m < 0.01) return; if (along === 'z') solid(a - 0.05, a + 0.05, y0, y1, m, n, steel ? PAINT : WALL); else solid(m, n, y0, y1, a - 0.05, a + 0.05, steel ? PAINT : WALL); };
      await breathe(); let from: number = p; for (const [m, n] of openingsIn({ along, at: a, a: p, b: q, thick: 0.1 }, own).sort((u, v) => u[0] - v[0])) { slab(from, m, r.y, hy); slab(m, n, r.y + 2.08, hy); from = n; } slab(from, q, r.y, hy);
    }
    await breathe(); lay(floorSurface(steel ? 'steel' : 'vinyl', FLOORS[r.floor]), sheet(x0, x1, z0, z1, r.y + 0.03)); lay(ceilingSurface(), sheet(x0, x1, z0, z1, hy, true)); if (r.high < 5) lay(floorSurface('steel', 0x9aa6a0), sheet(x0 - 0.05, x1 + 0.05, z0 - 0.05, z1 + 0.05, hy + 0.03));
  }
  await breathe(); for (const d of sides) { for (const [x, l, deep] of [[93.6, 9.6, 0.95], [114.4, 9.6, 0.75]] as const) for (const k of [-1, 1]) { const z = d * 6 + k * (deep + 0.55); if (Math.abs(z) > 4.8 || x < 100) b.box(DARK, x - l / 2, x + l / 2, Y.flat, Y.flat + 0.03, z - 0.42, z + 0.42, 1); } b.box(DARK, 118.4, 124.8, Y.flat, Y.flat + 0.02, d * 15.75 - 0.45, d * 15.75 + 0.45, 1); }
  await breathe(); for (const d of sides) b.box(STEEL, 98.9, 99.1, 24.55, top, ...span(d, 20.65, 27.35)); // carries the smoke detectors

  // -------------------------------------------------------------------------------------------------------------------
  // Gratings, stairs and ladders
  // -------------------------------------------------------------------------------------------------------------------
  await breathe(); for (const r of CASING_FLOOR) grating(b, lay, r, Y.main);
  await breathe(); for (const d of sides) {
    await breathe(); const z = (v: number) => d * v, line = (xa: number, za: number, xb: number, zb: number): [number, number, number, number] => [xa, z(za), xb, z(zb)];
    await breathe(); for (const g of [Y.grating, Y.middle]) rails(b, g, [line(85.6, 15, 102.6, 15), line(85.6, 5.8, 102.6, 5.8), line(85.6, 5.8, 85.6, 15), line(102.6, 5.8, 102.6, 15), line(85.6, 4.7, 102.6, 4.7), line(85.6, 0, 85.6, 4.7), line(102.6, 0, 102.6, g < 10 ? 4.7 : 4.7)]);
    await breathe(); rails(b, Y.grating, [line(79.3, 15.05, 84.4, 15.05), line(79.3, 16.05, 84.4, 16.05), line(79.3, 15.05, 79.3, 16.05), line(103.85, 4.7, 103.85, 5.8), line(102.6, 5.8, 103.85, 5.8), line(102.6, 4.7, 103.85, 4.7)]);
    await breathe(); for (const [x, v] of [[86, 16], [94, 16], [102.4, 16], [86, 4.8], [94, 4.8], [102.4, 4.8]]) for (const [y0, y1] of [[Y.tankTop, Y.grating], [Y.grating, Y.middle]]) b.rod(STEEL, [x, y0, z(v)], [x, y1 - 0.1, z(v)], 0.07);
    await breathe(); const c = Y.main; rails(b, c, [line(83.2, 16, d > 0 ? 103 : 88.4, 16), line(82.12, 14.1, 83.2, 14.1), line(83.2, 14.1, 83.2, 15.05), ...(d > 0 ? [line(103, 11.2, 103, 16), line(104.5, 5.2, 104.5, 16.85), line(97.6, 11.2, 103, 11.2), line(97.6, 5.2, 97.6, 11.2), line(97.6, 5.2, 104.5, 5.2)] : [line(88.4, 16, 88.4, 16.85)])]);
    await breathe(); for (let x = 84.4; x < (d > 0 ? 104 : 88); x += 3) b.bar(GRATE, [x, c - 0.12, z(16.05)], [x, c - 1, z(16.9)], 0.1, 0.08);
  }
  await breathe(); for (const x of [98.4, 103.8]) b.bar(GRATE, [x, Y.main - 0.2, 5.2], [x, Y.main - 0.2, 16.85], 0.24, 0.12);
  await breathe(); for (const { t, hole } of towers) {
    await breathe(); towerStairs(b, lay, t); const [x0, x1, z0, z1] = hole;
    await breathe(); if (t.high !== CASING) { const open = t.near > t.far ? x1 + 0.06 : x0 - 0.06, shut = t.near > t.far ? x0 - 0.06 : x1 + 0.06; rails(b, t.y1, [[x0 - 0.06, z0 - 0.06, x1 + 0.06, z0 - 0.06], [x0 - 0.06, z1 + 0.06, x1 + 0.06, z1 + 0.06], [shut, z0 - 0.06, shut, z1 + 0.06]]); if (t.high === FLAT) { const l = t.d * (t.lanes[0] + 0.45), n = t.d > 0 ? z0 : z1; rails(b, t.y1, [[open, n, open, l]]); } }
  }
  await breathe(); for (const f of [...LOWER, ...TO_PASSAGE, ...TO_DECK]) stair(b, f);
  await breathe(); for (const l of LADDERS) { const x = 102.72; for (const k of [-0.22, 0.22]) b.rod(HANDRAIL, [x, l.y0, l.z + k], [x, l.y1 + 1.1, l.z + k], 0.028); for (let y = l.y0 + 0.3; y < l.y1 + 0.05; y += 0.3) b.rod(HANDRAIL, [x, y, l.z - 0.22], [x, y, l.z + 0.22], 0.016); for (const k of [-0.55, 0.55]) b.rod(HANDRAIL, [102.6, l.y1, l.z + k], [102.6, l.y1 + 1.1, l.z + k], 0.025); for (const k of [-1, 1]) for (const h of [0.55, 1.1]) b.rod(HANDRAIL, [102.6, l.y1 + h, l.z + k * 0.24], [102.6, l.y1 + h, l.z + k * 0.55], 0.02); }
  // The fifth floor: rails round the shaft below the casing, over the boiler and round the stairs to the passages
  await breathe(); { const y = Y.upper, [[a, c, , w], [p, q, , r]] = [[88.4, 104, 0, 15.4], [88.7, 93.7, 0, 20]]; rails(b, y, [[a, -w, c, -w], [a, -w, a, w], [c, -w, c, w], [q, w, c, w], [a, w, p, w], [p, w, p, r], [q, w, q, r], [p, r, q, r]]); for (const d of sides) { const [x0, x1, z0, z1] = at(d, PASS.landing - 5.4, PASS.landing, 26.42, 27.58); rails(b, y, [[x0, z0 - 0.04, x1, z0 - 0.04], [x0, z1 + 0.04, x1, z1 + 0.04], [x0, z0, x0, z1]]); } }

  // -------------------------------------------------------------------------------------------------------------------
  // Inside the casing: walls up to its roof, and the exhaust pipes on their way to the funnels
  // -------------------------------------------------------------------------------------------------------------------
  await breathe();
  await breathe(); const roof = 54.1, cx0 = CASE.x0 + 0.1, cx1 = CASE.x1 - 0.1;
  await breathe(); for (const [x, s] of [[cx0, -1], [cx1, 1]]) { solid(Math.min(x, x + s * 0.06), Math.max(x, x + s * 0.06), E.roof - 0.05, roof, -CASE.in, CASE.in); for (let z = -16; z <= 16; z += 1.6) b.box(FRAME, Math.min(x, x - s * 0.14), Math.max(x, x - s * 0.14), Y.main + 0.2, roof, z - 0.04, z + 0.04, 0.7); }
  await breathe(); for (const d of sides) {
    await breathe(); const [a, c] = [CASE.door - 0.46, CASE.door + 0.46], z = span(d, CASE.in, CASE.in + 0.03); solid(cx0, a, E.roof - 0.05, roof, ...z); solid(c, cx1, E.roof - 0.05, roof, ...z); solid(a, c, Y.main + 2.08, roof, ...z); solid(a, c, E.roof - 0.05, Y.main, ...z);
    await breathe(); for (let x = 85.6; x < 108.5; x += 1.6) b.box(FRAME, x - 0.04, x + 0.04, Y.main + 0.2, roof, ...span(d, CASE.in - 0.14, CASE.in), 0.7);
    await breathe(); for (let y = 37; y < roof; y += 4) b.box(FRAME, cx0, cx1, y - 0.08, y + 0.08, ...span(d, CASE.in - 0.22, CASE.in), 0.7);
  }
  await breathe(); under.add(PAINT, sheet(CASE.x0, CASE.x1, -CASE.z, CASE.z, roof, true), 0.8);
  await breathe(); for (const [p, q, r, s] of [[CASE.x0, CASE.x1, -CASE.z - 0.02, -CASE.in], [CASE.x0, CASE.x1, CASE.in, CASE.z + 0.02], [CASE.x0 - 0.02, cx0, -CASE.z, CASE.z], [cx1, CASE.x1 + 0.02, -CASE.z, CASE.z]]) b.box(FRAME, p, q, E.roof - 0.75, E.roof, r, s, 0.7);
  await breathe();
  await breathe(); const pipe = (points: V3[], r: number, color = PIPE, rough = 0.38) => { const c = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), false, 'centripetal'), n = Math.max(8, Math.round(c.getLength() / 0.5)); b.add(color, new THREE.TubeGeometry(c, n, r, r > 0.3 ? 20 : 10), rough); const bands = Math.floor(c.getLength() / 2.6), up = new THREE.Vector3(0, 1, 0); for (let i = 1; i < bands; i++) { const p = c.getPointAt(i / bands), t = c.getTangentAt(i / bands); b.add(0xa9b0b1, new THREE.CylinderGeometry(r * 1.05, r * 1.05, 0.09, r > 0.3 ? 20 : 10).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, t)).translate(p.x, p.y, p.z), 0.4); } };
  await breathe(); for (const d of sides) {
    await breathe(); const z = (v: number) => d * v, side = d < 0 ? 'port' : 'starboard';
    // It starts on the two turbochargers. Those of the starboard engine are on its inner side, so their pipes cross over the engine, below the crane
    await breathe(); const t = z(d < 0 ? 13.5 : 7.3); for (const x of [90.15, 96.15]) { b.rod(0x8d999d, [x, 14.13, t], [x, 14.2, t], 0.55); pipe([[x, 14.15, t], [x, 15.6, t], [x, d < 0 ? 16 : 16.5, t + (d < 0 ? -0.05 : 0.4)], ...(x > 91 ? [[x - 1.2, d < 0 ? 16.7 : 16.95, z(d < 0 ? 13.7 : 9)] as V3, [91.6, 17, z(d < 0 ? 14 : 11.8)] as V3] : d < 0 ? [] : [[90, 16.95, z(9)] as V3, [90, 17, z(11.5)] as V3]), [90, d < 0 ? 17.6 : 17.4, z(d < 0 ? 14.1 : 13.1)], [90, 18.8, z(14.25)]], 0.42); }
    await breathe(); pipe([[90, d < 0 ? 17.2 : 17.3, z(d < 0 ? 14 : 12.8)], [90, 18.6, z(14.2)], [90, 21, z(14.35)], [90, 33.5, z(14.35)], [89.8, 37, z(12.6)], [88.8, 41.5, z(8)], [88.6, 45, z(7)], [88.6, roof, z(7)]], 0.62);
    await breathe(); for (const [k, own, x, to] of [[0, 12, 101, [94.1, 8.3]], [1, 5.2, 102.1, [94.1, 5.7]]] as const) pipe([[117.2, 5.2, z(own)], [117.2, 8, z(own + 0.05)], [117, 18.6, z(own + 0.1)], [115.8, 20.3 - k * 0.8, z(own + (14 - own) * 0.2)], [104.6, 20.3 - k * 0.8, z(13.8)], [x, 21.4, z(14.3)], [x, 24, z(14.4)], [x, 35.5, z(14.4)], [x - 1.4, 39, z(12.4)], [to[0] + 0.6, 44, z(to[1] + 0.8)], [to[0], 47, z(to[1])], [to[0], roof, z(to[1])]], 0.3);
    await breathe(); thing('Exhaust pipe', `From the ${side} main engine up to its funnel`, box3(89.3, 90.7, 18, 34, z(13.7), z(15)));
    // Pipes along the sides: sea water green, fresh water blue, fuel brown, fire water red
    await breathe(); for (const [y, r, c, v] of [[4.3, 0.17, SEA, 21.6], [4.9, 0.12, BLUE, 21.65], [5.35, 0.09, BROWN, 21.7], [5.75, 0.11, RED, 21.7]] as const) { b.pipe(c, r, [[E.fore, y, z(v - 0.25)], [E.tankFrom, y, z(v - 0.25)], [E.tankFrom, y, z(E.tanks + 0.05)]]); for (let x = 92; x < E.tankTo - 0.5; x += 4.6) { b.rod(0x9aa3a5, [x, y, z(v - 0.25)], [x + 0.08, y, z(v - 0.25)], r + 0.045); } }
    await breathe(); for (const [x, c, r, y, v] of [[108, SEA, 0.14, 4.3, 21.35], [104, RED, 0.1, 5.75, 21.45], d > 0 ? [112.8, SEA, 0.12, 4.3, 21.35] : [112.8, BROWN, 0.12, 5.35, 21.45]] as const) { b.pipe(c, r, [[x, Y.tankTop, z(20.6)], [x, y, z(20.6)], [x, y, z(v)]]); }
    await breathe(); for (const [v, r, c] of [[19.45, 0.2, SEA], [19.9, 0.14, BLUE], [20.25, 0.1, BROWN], [20.55, 0.1, RED], [2.0, 0.16, SEA]] as const) b.rod(c, [E.aft, 20.7, z(v)], [E.fore, 20.7, z(v)], r);
    await breathe(); thing('Pipes', 'Green sea water, blue fresh water, brown fuel, red fire water', box3(E.tankFrom + 1, E.tankTo - 1, 3.9, 6, z(21), z(21.9)));
    await breathe(); thing('Side tank', 'Fuel and ballast behind this wall', box3(E.tankFrom, E.tankTo, 8, 21, z(E.tanks - 0.05), z(23)));
  }

  // Frames round the cables where they go through a bulkhead: every cable lies between two blocks of rubber that swell in a fire
  await breathe(); for (const { position: p, width, height } of CABLE_TRAYS.mctTransits) {
    await breathe(); const [x, y, z, w, h] = [p[0] * 4 + 200, p[1] * 4 + 15.5, p[2] * 4, width * 2, height * 2]; if (x < 70 || x > 270) continue;
    await breathe(); for (const s of [-1, 1]) { const at = (t: number): [number, number] => s > 0 ? [x + 0.2, x + 0.2 + t] : [x - 0.2 - t, x - 0.2]; for (const [y0, y1, z0, z1] of [[y - h, y - h + 0.06, z - w, z + w], [y + h - 0.06, y + h, z - w, z + w], [y - h, y + h, z - w, z - w + 0.06], [y - h, y + h, z + w - 0.06, z + w]]) b.box(STEEL, ...(s > 0 ? [x, x + 0.23] as const : [x - 0.23, x] as const), y0, y1, z0, z1, 0.5); const n = Math.round(w * 2 / 0.16); for (let j = 0; j < 4; j++) for (let i = 0; i < n; i++) b.box((i + j) % 2 ? 0x66737a : 0x56636a, ...at(0.012), y - h + 0.075 + j * (h * 2 - 0.15) / 4, y - h + 0.06 + (j + 1) * (h * 2 - 0.15) / 4, z - w + 0.08 + i * (w * 2 - 0.16) / n, z - w + 0.065 + (i + 1) * (w * 2 - 0.16) / n, 0.9); }
  }

  // The propeller shafts
  await breathe();
  await breathe(); const line = SHAFT.line, turns: THREE.Object3D[] = sides.map((d) => {
    const s = new Build(), z = d * SHAFT.at; for (const [p, q] of [[SHAFT.aft, 66.4], [66.4, 76.7], [81.7, 86.9]]) { s.rod(0xb9bdbb, [p, 0, 0], [q, 0, 0], 0.36); for (const x of [p + 0.5, (p + q) / 2, q - 0.5]) { s.rod(0x8d9594, [x - 0.12, 0, 0], [x + 0.12, 0, 0], 0.56); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; s.rod(0x5f686a, [x - 0.18, Math.sin(a) * 0.46, Math.cos(a) * 0.46], [x + 0.18, Math.sin(a) * 0.46, Math.cos(a) * 0.46], 0.04); } } s.bar(YELLOW, [p + 1, 0.36, 0], [q - 1, 0.36, 0], 0.012, 0.08); }
    const m = new THREE.Mesh(s.geometry(), bodyMaterial); m.position.set(0, line, z); group.add(m); b.box(PLINTH, 77.36, 81.04, Y.tankTop, 4.12, z - 1.84, z + 1.84); b.box(PLINTH, 84, 84.8, Y.tankTop, line - 0.35, z - 0.6, z + 0.6); b.box(0x4b6f63, 84.05, 84.75, line - 0.35, line + 0.5, z - 0.52, z + 0.52);
    for (const [p, q, out] of [[E.aft + 0.7, 76.5, 0.85], [81.9, 83.8, 1.1]]) for (const k of [-1, 1]) rails(b, Y.tankTop, [[p, z + k * out, q, z + k * out]]); thing('Propeller shaft', 'Turns with the main engine', box3(SHAFT.aft, 87, line - 0.6, line + 0.6, z - 0.6, z + 0.6), d < 0 ? 'prop' : 'prop2'); return m;
  });

  // -------------------------------------------------------------------------------------------------------------------
  // The passages, and the stairs from them to the open deck
  // -------------------------------------------------------------------------------------------------------------------
  await breathe();
  await breathe(); const P = PASS, py = Y.passage, ends = [...PASS_BULKHEADS.slice(1).map((q) => q.x), P.x1], deckSteel = floorSurface('steel', 0x9aa6a0);
  await breathe(); for (const d of sides) {
    await breathe(); const z = (v: number) => d * v, w = (x0: number, x1: number, y0: number, y1: number, a: number, c: number, color = PAINT) => solid(x0, x1, y0, y1, ...span(d, a, c), color), x0 = P.x0 + 0.1;
    await breathe(); lay(deckSteel, sheet(x0, P.x1, ...span(d, P.z0, P.z1), py)); lay(deckSteel, sheet(P.from, P.x1, ...span(d, P.stairs[0], P.z0), py)); under.add(PAINT, sheet(x0, P.x1, ...span(d, P.z0, P.z1), P.roof, true), 0.8); under.add(PAINT, sheet(P.from, HATCH.x0, ...span(d, P.stairs[0] - 0.1, P.z0), P.roof, true), 0.8);
    await breathe(); w(x0, P.x1, py, P.roof, P.z1, P.z1 + 0.05); w(x0, P.from, py, P.roof, P.z0 - 0.05, P.z0); w(260.05, P.x1, py, P.roof, P.z0 - 0.05, P.z0); w(P.x1, P.x1 + 0.06, py, P.roof, P.stairs[0] - 0.1, P.z1); w(P.from - 0.05, P.from, py, P.roof, P.stairs[0] - 0.05, P.z0); w(P.from, P.x1, py, Y.main, P.stairs[0] - 0.05, P.stairs[0]); w(262.7, P.x1, py, Y.main, P.stairs[1] + 0.02, P.stairs[1] + 0.07); w(HATCH.x0 - 0.05, HATCH.x0, P.roof, Y.main, ...P.stairs);
    await breathe(); w(262.7, 262.75, py, P.roof, P.stairs[1] + 0.07, P.z0 - 0.05); under.add(PAINT, sheet(262.7, P.x1, ...span(d, P.stairs[1] + 0.02, P.z0), P.roof, true), 0.8);
    // The bulkheads between the holds, each with a watertight door. Pipes and cables go through collars and frames that are filled up
    await breathe(); for (const [i, { x }] of PASS_BULKHEADS.entries()) { if (i) { w(x, x + 0.1, py, P.roof, P.z0, P.door - 0.45); w(x, x + 0.1, py, P.roof, P.door + 0.45, P.z1); w(x, x + 0.1, py + 2.06, P.roof, P.door - 0.45, P.door + 0.45); } for (const [y, r] of [[27.75, 0.13], [28.15, 0.1], [28.5, 0.08]]) b.add(0x8c989d, new THREE.CylinderGeometry(r + 0.06, r + 0.06, 0.26, 20).rotateZ(Math.PI / 2).translate(x + 0.05, y, z(29.05)), 0.5); }
    await breathe(); const clear = (x: number, by = 0.6) => !PASS_BULKHEADS.some((q) => Math.abs(q.x + 0.05 - x) < by);
    // Frames, a rail and pipes along the ship's side, and numbers that tell how far one has come
    await breathe(); for (let x = P.x0 + 4.3, i = 0; x < P.x1; x += 3.6, i++) { if (!clear(x)) continue; const deep = i % 4 ? 0.14 : 0.34; b.box(FRAME, x - 0.05, x + 0.05, py, P.roof, ...span(d, P.z1 - deep, P.z1), 0.7); if (x < P.from || x > 260.5) b.box(FRAME, x - 0.05, x + 0.05, py, P.roof, ...span(d, P.z0, P.z0 + 0.08), 0.7); under.box(FRAME, x - 0.05, x + 0.05, P.roof - (i % 4 ? 0.16 : 0.3), P.roof, ...span(d, P.z0, P.z1), 0.7); }
    await breathe(); for (const [y, r, c] of [[27.75, 0.13, SEA], [28.15, 0.1, RED], [28.5, 0.08, BLUE]] as const) { b.rod(c, [x0, y, z(29.05)], [P.x1, y, z(29.05)], r); for (let x = P.x0 + 2.4; x < P.x1; x += 7.2) if (clear(x)) b.rod(0x9aa3a5, [x, y, z(29.05)], [x + 0.09, y, z(29.05)], r + 0.04); } for (let x = P.x0 + 3; x < P.x1; x += 7.2) if (clear(x)) b.box(STEEL, x - 0.04, x + 0.04, py, 28.6, ...span(d, 29.1, 29.2));
    await breathe(); b.box(YELLOW, x0, P.x1, py, py + 0.004, ...span(d, 28.78, 28.84)); PASS_BULKHEADS.slice(0, 5).forEach(({ x }, i) => b.rod(HANDRAIL, [x + 0.5, py + 0.95, z(P.z0 + 0.14)], [Math.min(ends[i], P.from) - 0.4, py + 0.95, z(P.z0 + 0.14)], 0.02)); for (let x = P.x0 + 4.3; x < P.from; x += 3.6) if (clear(x)) b.rod(HANDRAIL, [x, py + 0.95, z(P.z0)], [x, py + 0.95, z(P.z0 + 0.14)], 0.014);
    await breathe(); thing('Pipes', 'Green ballast, red fire main, blue fresh water', box3(x0, P.x1, 27.5, 28.7, z(28.85), z(29.25)));
    // Landing at the top, and the inside of the little house over the stairs
    await breathe(); const [l0, l1] = [266.9, HATCH.x1 - 0.1], inner = [HATCH.z0 + 0.08, HATCH.z1 - 0.08] as const; lay(deckSteel, sheet(l0, l1 + 0.1, ...span(d, ...inner), Y.main)); under.add(PAINT, sheet(l0, l1, ...span(d, ...inner), Y.main - 0.1, true), 0.8); b.box(FRAME, l0 - 0.03, l0, Y.main - 0.2, Y.main + 0.003, ...span(d, ...inner));
    await breathe(); const hy = HATCH.y1 - 0.08; w(HATCH.x0 + 0.06, l1, Y.main - 0.3, hy, inner[0] - 0.03, inner[0]); w(HATCH.x0 + 0.06, l1, Y.main - 0.3, hy, inner[1], inner[1] + 0.03); w(HATCH.x0 + 0.05, HATCH.x0 + 0.08, Y.main - 0.3, hy, ...inner); w(l1, l1 + 0.03, Y.main, hy, inner[0], HATCH.mid - 0.46); w(l1, l1 + 0.03, Y.main, hy, HATCH.mid + 0.46, inner[1]); w(l1, l1 + 0.03, Y.main + 2.08, hy, HATCH.mid - 0.46, HATCH.mid + 0.46); under.add(PAINT, sheet(HATCH.x0, HATCH.x1, ...span(d, ...inner), hy, true), 0.8);
  }

  // -------------------------------------------------------------------------------------------------------------------
  // Doors and signs
  // -------------------------------------------------------------------------------------------------------------------
  await breathe();
  await breathe(); const signs = new Signs(), outside = new Build(), boxes: Deck['doors'] = [], shut: Deck['doors'] = [], hit = (d: Door, y: number) => d.along === 'z' ? box3(d.at - 0.12, d.at + 0.12, y, y + 2.1, d.mid - d.width / 2, d.mid + d.width / 2) : box3(d.mid - d.width / 2, d.mid + d.width / 2, y, y + 2.1, d.at - 0.12, d.at + 0.12);
  await breathe(); frames(TRUNK_DOOR, Y.tankTop, b); boxes.push({ door: TRUNK_DOOR, box: hit(TRUNK_DOOR, Y.tankTop) });
  await breathe(); for (const [list, y] of [[FLAT_DOORS, Y.flat], ...ENGINE_ROOMS.map((r) => [ENGINE_ROOM_DOORS.filter((d) => d.level === r.level && d.name === r.name), r.y] as const)] as const) for (const d of list) { frames(d, y, b); boxes.push({ door: d, box: hit(d, y) }); for (const s of [-1, 1]) signs.put(s === d.into ? d.back! : d.name, d.along === 'z' ? [d.at + s * 0.085, y + 2.24, d.mid] : [d.mid, y + 2.24, d.at + s * 0.085], d.along === 'z' ? (s > 0 ? 1 : 3) : s > 0 ? 0 : 2, 1.05, 0.17); }
  await breathe(); for (const d of WATERTIGHT) { const y = SHAFT_DOORS.includes(d) ? Y.tankTop : Y.passage; slidingFrame(b, signs, d, y); boxes.push({ door: d, box: hit(d, y) }); }
  await breathe(); for (const d of [...CASE_DOORS, ...HATCH_DOORS, ...STORE_DOORS, TRUNK_TOP]) { frames(d, Y.main, outside, 0.24); shut.push({ door: d, box: hit(d, Y.main) }); if (!STORE_DOORS.includes(d)) boxes.push({ door: d, box: hit(d, Y.main) }); }
  await breathe(); const green = { back: '#12733f', ink: '#ffffff' };
  await breathe(); for (const d of sides) {
    await breathe(); signs.put('Way out: open deck', [84.2, Y.main + 2.3, d * (CASE.in - 0.16)], d > 0 ? 2 : 0, 0.9, 0.16, green); signs.put('Way out', [82.2, Y.flat + 2.5, d * 15], 1, 0.8, 0.2, green);
    await breathe(); for (const [k, { x: from }] of PASS_BULKHEADS.slice(0, 5).entries()) for (const i of [1, 2]) { const x = from + (Math.min(PASS_BULKHEADS[k + 1].x, 258) - from) * (i === 1 ? 0.35 : 0.65); signs.put(i % 2 ? `${Math.round(x)} m from the stern` : 'Aft: engine room\nForward: house', [x, py + 1.6, d * (P.z0 + 0.03)], d > 0 ? 0 : 2, i % 2 ? 0.8 : 0.9, i % 2 ? 0.16 : 0.32, i % 2 ? {} : { ...green, size: 0.72, rows: 2 }); }
    await breathe(); signs.put('Up: open deck', [P.from + 0.03, py + 1.7, d * 25.2], 1, 0.9, 0.2, green); signs.put('Up: open deck', [259.6, py + 2.3, d * (P.z1 - 0.36)], d > 0 ? 2 : 0, 0.9, 0.2, green); signs.put('Up: passage to the house', [E.fore - 3.6, Y.flat + 2.2, d * 29.05], d > 0 ? 2 : 0, 1.1, 0.2, green);
    await breathe(); signs.put(d < 0 ? 'PORT' : 'STARBOARD', [E.fore - 0.01, Y.flat + 3.4, d * 17], 3, 2.4, 0.5); signs.put(d < 0 ? 'PORT' : 'STARBOARD', [E.aft + 0.01, Y.tankTop + 3.4, d * 17.2], 1, 2.4, 0.5);
    await breathe(); signs.put('Fuel and oil tanks', [d < 0 ? 104 : 124, Y.grating + 1.9, d * (E.tanks - 0.38)], d > 0 ? 2 : 0, 1.9, 0.3); for (const [text, y] of [['1', Y.tankTop], ['2', Y.grating], ['3', Y.middle], ['4', Y.flat], ['5', Y.upper]] as const) { signs.put(`Floor ${text}`, [E.aft + 0.2, y + 2.3, d * 16.4], 1, 1.3, 0.36); signs.put(`Floor ${text}`, [E.fore - 0.2, y + 2.3, d * 20.4], 3, 1.3, 0.36); } signs.put('Danger: high voltage', [101.9, Y.flat + 1.6, d * 9.47], d > 0 ? 0 : 2, 0.7, 0.18, { back: '#f1c21b' });
  }
  await breathe(); signs.put('Danger: high voltage', [87.33, Y.flat + 1.6, 1.1], 3, 0.7, 0.18, { back: '#f1c21b' });

  // -------------------------------------------------------------------------------------------------------------------
  // Lamps, and the light of each space
  // -------------------------------------------------------------------------------------------------------------------
  await breathe(); const lamps: { at: V3; size: V3; safe: boolean }[] = [];
  /** A lamp `y` metres above the keel; its light is worked out from the floor of its space. */
  await breathe(); const lamp = (x: number, y: number, z: number, floor: number, power: number, safe = false, size: [number, number] = [1.4, 0.22], hang = 0): Lamp => { lamps.push({ at: [x, y, z], size: [size[0], 0.09, size[1]], safe }); b.box(0xd9dcda, x - size[0] / 2 - 0.03, x + size[0] / 2 + 0.03, y + 0.045, y + 0.1, z - size[1] / 2 - 0.03, z + size[1] / 2 + 0.03); if (hang) for (const k of [-1, 1]) b.rod(STEEL, [x + k * size[0] * 0.35, y + 0.1, z], [x + k * size[0] * 0.35, y + hang, z], 0.012); return { kind: safe ? 'emergency' : 'main', at: [x, y - floor, z], half: [size[0] / 2, size[1] / 2], power }; };
  await breathe(); const pattern = (list: [number, number][], y: number, floor: number, power: number, hang: number) => list.map(([x, z], i) => lamp(x, y, z, floor, power, i % 5 === 2, [1.4, 0.22], hang));
  await breathe(); const both = (list: [number, number][]) => list.flatMap(([x, z]): [number, number][] => [[x, z], [x, -z]]);
  // Lamps hang below every floor. Those beside the openings light the engines too
  await breathe(); const beside = both([[88, 15.6], [94, 15.6], [100, 15.6], [88, 5.2], [94, 5.2], [100, 5.2]]), aft = both([[77, 5], [82.6, 4.6], [77, 12.6], [77, 18.6], [82.6, 21.6], [82.6, 26.4], [79.4, 26.8]]), front = both([[105.8, 4], [112, 1.6], [119, 3], [125, 3], [105.8, 11.6], [111.6, 9], [119.6, 9.4], [125.4, 9], [112, 14.6], [120, 14.6], [125.4, 15.4]]), flank = both([[89, 18.2], [95, 18.2], [101, 18.2]]);
  await breathe(); const mid = (x: number, z: number) => lamp(x, Y.tankTop + 6.2, z, Y.tankTop, 8, true, [1.4, 0.22], 0.82);
  await breathe(); const lowLamps = [...pattern(beside, 9.02, Y.tankTop, 15, 0.38), ...pattern([...aft, ...front, ...flank], 8.62, Y.tankTop, 12, 0.72), mid(80, 0)];
  await breathe(); const secondLamps = [...pattern(beside, 15.38, Y.grating, 15, 0.38), ...pattern([...aft, ...front, ...flank], 14.98, Y.grating, 11, 0.71)];
  await breathe(); const thirdLamps = [...pattern(beside, 21.2, Y.middle, 18, 0.84), ...pattern([...aft, ...front, ...flank], 21.2, Y.middle, 11, 0.84)];
  await breathe(); const flatLamps = pattern(both([[77.4, 4], [77.4, 17.4], [78.4, 26], [84.8, 5], [86, 24], [90, 19.2], [98, 17.8], [104.4, 12.6], [105.4, 18], [111, 14.6], [118, 14.6], [112, 22], [120, 21], [125.2, 9], [125.2, 18], [110, 27.6]]), 26.4, Y.flat, 13, 0.64); flatLamps.push(...pattern(both([[90, 2.4], [95.6, 2.4], [101, 2.4], [90, 9.6], [97, 9.6]]), 29.4, Y.flat, 26, 3.25));
  await breathe(); const topLamps = pattern(both([[77, 4], [77, 13], [83.6, 5], [81.4, 20], [82, 27.4], [87.4, 9.6], [90.6, 24], [97, 17.6], [98, 25], [105.6, 5], [106, 13.4], [112, 5], [119, 5], [125, 5], [112, 14], [119, 13], [125, 14], [118, 21], [125, 22.6], [106, 26], [115, 26]]), 31.7, Y.upper, 13, 1.12);
  await breathe(); const panel = (r: Rect, nx: number, nz: number, y: number, floor: number, power: number, safe: number, list: Lamp[] = []) => { for (let i = 0; i < nx * nz; i++) list.push(lamp(r[0] + (r[1] - r[0]) * (i % nx + 0.5) / nx, y, r[2] + (r[3] - r[2]) * (Math.floor(i / nx) + 0.5) / nz, floor, power, i % safe === 1, [1.2, 0.3])); return list; };
  await breathe(); const boardsA = panel([87.4, 107.4, -9.4, 9.4], 4, 4, top - 0.06, Y.flat, 8, 5), boardsB = [...panel([107.4, BOARDS_TO, -9.4, -4.3], 4, 1, top - 0.06, Y.flat, 9, 3), ...panel([107.4, BOARDS_TO, 4.3, 9.4], 4, 1, top - 0.06, Y.flat, 9, 3), lamp(120.1, top - 0.06, 0, Y.flat, 9, true, [1.2, 0.3])];
  await breathe(); const caseLamps = [...sides.flatMap((d) => [lamp(86.4, 36.4, d * 16.5, Y.main, 9, d > 0, [1, 0.2]), lamp(94, 36.4, d * 16.5, Y.main, 9, false, [1, 0.2]), lamp(101.4, 36.4, d * 16.5, Y.main, 9, false, [1, 0.2]), lamp(84, 45, d * 10, Y.main, 20, false, [1, 0.2]), lamp(107, 45, d * 10, Y.main, 20, false, [1, 0.2])]), lamp(100.8, 36.6, 6, Y.main, 10, true, [1, 0.2])];
  // Over the engines the ceiling is open: there the lamps hang from beams across the casing, or from its walls
  await breathe(); for (const d of sides) { for (const z of [2.4, 9.6]) b.box(FRAME, cx0, cx1, 32.6, 32.8, d * z - 0.06, d * z + 0.06, 0.7); for (const [x, z, to] of [[83.6, 5, cx0], [105.6, 5, cx1], [106, 13.4, cx1]]) b.box(FRAME, Math.min(x - 0.6, to), Math.max(x + 0.6, to), 32.6, 32.8, d * z - 0.06, d * z + 0.06, 0.7); for (const [x, to] of [[84, cx0], [107, cx1]]) lampArms(b, [x, 45, d * 10], [1, 0.2], { x: to }); }
  await breathe(); b.rod(STEEL, [100.8, Y.main, 6], [100.8, 36.65, 6], 0.03);
  await breathe(); for (const d of sides) for (const x of [86.4, 94, 101.4]) b.bar(STEEL, [x, 36.52, d * 16.5], [x, 36.7, d * 16.9], 0.05, 0.05);
  await breathe();
  await breathe(); const spaces: Space[] = [
    ...([[Y.tankTop, Y.grating, lowLamps, 0, 2.15], [Y.grating, Y.middle, secondLamps, 1, 2.1], [Y.middle, Y.flat, thirdLamps, 2, 2], [Y.flat, Y.upper, flatLamps, 3, 1.85], [Y.upper, E.roof, topLamps, 5, 1.85]] as const).map(([y, up, lamps, n, ambient]): Space => ({ box: [E.aft - 0.2, E.fore + 0.3, -30.6, 30.6], walls: [E.aft, E.fore, -29.6, 29.6], y, height: up - y, floor: 0x86968c, lamps, plans: n === 3 ? [3, 4] : [n, n], ambient })),
    ...ENGINE_ROOMS.map((r): Space => { const n = [Y.tankTop, Y.grating, Y.middle, Y.flat, 0, Y.upper].indexOf(r.y as never), wide = r.box[1] - r.box[0] > 12 ? 4 : 3; return { box: r.box, y: r.y, height: r.high, floor: FLOORS[r.floor], lamps: panel(r.box, wide, 2, r.y + r.high - 0.06, r.y, r.high > 5 ? 17 : 9, 4), plans: [n, n] }; }),
    { box: [87.4, 107.4, -9.4, 9.4], y: Y.flat, height: H, floor: 0xa9b1b0, lamps: boardsA, plans: [3, 3] }, { box: [107.4, BOARDS_TO, -9.4, 9.4], y: Y.flat, height: H, floor: 0xa9b1b0, lamps: boardsB, plans: [3, 3] },
    { box: [109.4, 118.6, -4.3, 4.3], y: Y.flat, height: H, floor: FLOORS.blue, lamps: panel([109.4, 118.6, -4.3, 4.3], 3, 2, top - 0.06, Y.flat, 7, 4), plans: [3, 3] },
    { box: [92, 106, 20.6, 27.4], y: Y.flat, height: H, floor: FLOORS.green, lamps: panel([92, 106, 20.6, 27.4], 3, 2, top - 0.06, Y.flat, 9, 4), plans: [3, 3] }, { box: [92, 106, -27.4, -20.6], y: Y.flat, height: H, floor: FLOORS.grey, lamps: panel([92, 106, -27.4, -20.6], 3, 2, top - 0.06, Y.flat, 9, 4), plans: [3, 3] },
    { box: [CASE.x0, CASE.x1, -CASE.z, CASE.z], y: Y.main, height: roof - Y.main, floor: 0x8a9290, lamps: caseLamps, plans: [6, 6], ambient: 1.5 }
  ];
  await breathe(); const tools = { b, under, signs, lay, solid, thing, lamp }; spaces.push(...shaftTunnels(tools), escapeTrunk(tools));
  await breathe(); for (const d of sides) {
    await breathe(); const list: Lamp[] = []; for (const [i, c] of ends.entries()) { const a = PASS_BULKHEADS[i].x + 2.2, n = Math.round((c - 2.2 - a) / 6.5); for (let k = 0; k <= n; k++) list.push(lamp(a + (c - 2.2 - a) * k / Math.max(1, n), 29.95, d * (P.z0 + 0.32), py, 6.5, k % 3 === 1, [1.2, 0.18])); for (const l of list) lampArms(b, [l.at[0], 29.95, d * (P.z0 + 0.32)], [1.2, 0.18], { z: d * P.z0 }); }
    // The passage is dark or light between two bulkheads, each stretch with its own lamps
    await breathe(); for (const [i, c] of ends.entries()) { const a = PASS_BULKHEADS[i].x; spaces.push({ box: [a + 0.05, c + (c === P.x1 ? 0.1 : 0.05), ...span(d, P.z0, P.z1 + 0.3)], walls: [a + 0.1, c, ...span(d, P.z0, P.z1)], y: py, height: P.roof - py, floor: 0x86968c, lamps: list.filter((l) => l.at[0] > a && l.at[0] < c), plans: [5, 5], ambient: 1.15 }); }
    await breathe(); spaces.push({ box: [P.from - 0.1, P.x1 + 0.1, ...span(d, P.stairs[0] - 0.1, P.z0)], walls: [P.from, P.x1, ...span(d, P.stairs[0], P.z1)], y: py, height: 8.4, floor: 0x86968c, lamps: [...list.filter((l) => l.at[0] > 252), lamp(265, HATCH.y1 - 0.16, d * HATCH.mid, py, 9, true, [0.9, 0.18])], plans: [5, 5], ambient: 1 });
    await breathe(); spaces.push({ box: [HATCH.x0, HATCH.x1 - 0.02, ...span(d, HATCH.z0, HATCH.z1)], y: Y.main, height: HATCH.y1 - Y.main, floor: 0x86968c, lamps: [{ kind: 'emergency', at: [265, HATCH.y1 - 0.16 - Y.main, d * HATCH.mid], half: [0.45, 0.09], power: 6 }], plans: [6, 6] });
  }

  // -------------------------------------------------------------------------------------------------------------------
  // Free floor: everything drawn between knee and head stands in the way
  await breathe();
  // -------------------------------------------------------------------------------------------------------------------
  // Plates close the narrow gap between the bulkhead and the escape trunk, where somebody could get caught
  await breathe(); for (const z of [TRUNK.z0, TRUNK.z1 - 0.04]) b.box(PAINT, E.aft, TRUNK.x0 + 0.02, Y.tankTop, E.roof, z, z + 0.04, 0.8);
  // Collars where cables go through a floor or a roof, and the pressure ducts above the switchboard rooms
  await breathe(); const roofed = (x: number, z: number) => [[87.4, BOARDS_TO, -9.4, 9.4], ...sides.map((d) => at(d, 92, 106, 20.6, 27.4)), ...ENGINE_ROOMS.filter((r) => r.y === Y.flat).map((r) => r.box)].some(([p, q, r, s]) => x > p && x < q && z > r && z < s);
  await breathe(); { const seen = new Set<string>(), wander = (o: unknown): void => { if (Array.isArray(o) && Array.isArray(o[0])) { for (let i = 1; i < o.length; i++) { const [p, q] = [o[i - 1], o[i]].map(([x, y, z]: number[]) => [x * 4 + 200, y * 4 + 15.5, z * 4]); if (Math.hypot(p[0] - q[0], p[2] - q[2]) > 0.1 || p[0] < E.aft || p[0] > E.fore) continue; for (const y of [Y.grating, Y.middle, Y.flat, top + 0.02, Y.upper]) if ((y !== top + 0.02 || roofed(p[0], p[2])) && Math.min(p[1], q[1]) < y - 0.1 && Math.max(p[1], q[1]) > y + 0.1) { const key = `${Math.round(p[0] * 2)} ${y} ${Math.round(p[2] * 2)}`; if (seen.has(key)) continue; seen.add(key); b.box(0x59666c, p[0] - 0.3, p[0] + 0.3, y - 0.1, y + 0.16, p[2] - 0.3, p[2] + 0.3); } } } else if (o && typeof o === 'object') Object.values(o).forEach(wander); }; wander(cableTrays); }
  await breathe(); for (const d of sides) { b.box(0xb7c0c2, 89.2, 93.2, 24.9, 26, ...span(d, 4.8, 7.2), 0.5); b.box(0xb7c0c2, 90.5, 91.9, 26, 32.6, ...span(d, 5.3, 6.7), 0.5); for (const y of [27.6, 29.2, 30.8]) b.box(STEEL, 90.45, 91.95, y - 0.04, y + 0.04, ...span(d, 5.25, 6.75)); thing('Pressure duct', 'If a switchboard fails with a flash, the hot gas leaves the ship here', box3(90.5, 91.9, 26, 32, ...span(d, 5.3, 6.7))); } b.box(0xb7c0c2, 90.5, 91.9, 31.9, 32.7, -29.1, 5.3, 0.5);
  await breathe(); looseGoods(b); await breathe(); const fit = await steps(fittingSteps()); await breathe(); for (const f of fit.list) thing(f.name, f.note, f.box);
  await breathe(); const shape = await b.blocks(), fitted = await blocks(fit.parts, bodyMaterial), maps = new Map<number, FloorMap>(), heights = new Map<number, number>(), start = (n: number, y: number, m: FloorMap, free: (readonly number[])[]) => { for (const [p, q, r, s] of free) m.box(p, q, r, s, false); maps.set(n, m); heights.set(n, y); };
  await breathe();
  await breathe(); start(CASING, Y.main, new FloorMap(82, 109, -17.8, 17.8, 0.05, true), CASING_FLOOR);
  await breathe(); for (const { id: n, y, holes: open } of [{ id: TANK_TOP, y: Y.tankTop, holes: [] as Rect[] }, ...ENGINE_FLOORS]) { const m = new FloorMap(E.aft - 0.5, n === UPPER ? E.fore + 0.8 : E.fore, -30, 30); for (let x: number = E.aft; x < E.fore; x += 0.5) for (const d of sides) m.box(x, x + 0.5, ...span(d, Math.min(...[x + 0.02, x + 0.48].map((u) => lining(u, y + 0.4))) - 0.36, 31)); start(n, y, m, []); for (const r of open) m.box(...r); }
  await breathe(); start(SHAFT_LOW, Y.tankTop, new FloorMap(SHAFT.step - 1.8, SHAFT.fore + 0.6, -12.4, 12.4, 0.05, true), sides.map((d) => at(d, SHAFT.step + 0.02, SHAFT.fore + 0.6, SHAFT.z0, SHAFT.z1))); start(SHAFT_HIGH, Y.shaft, new FloorMap(SHAFT.aft - 0.4, SHAFT.step + 1, -12.4, 12.4, 0.05, true), sides.map((d) => at(d, SHAFT.aft, SHAFT.step, SHAFT.z0, SHAFT.z1)));
  await breathe(); start(PASSAGE, Y.passage, new FloorMap(E.fore - 0.8, 269, -30, 30, 0.1, true), sides.flatMap((d) => [at(d, E.fore + 0.15, P.x1, P.z0 + 0.02, P.z1), at(d, P.from + 0.02, 260, P.stairs[0] + 0.02, P.z0 + 0.1)]));
  await breathe(); for (const t of [...TOWERS, TRUNK_TOWER]) { const [x0, x1, z0, z1] = holeOf(t); for (const { id, k, y } of landingsOf(t)) start(id, y, new FloorMap(x0 - 0.5, x1 + 1.5, z0 - 0.5, z1 + 0.5, 0.05, true), [landingOf(t, k)]); }
  await breathe(); const under6 = [Y.tankTop, Y.grating, Y.middle, Y.flat, undefined, Y.upper], shades = under6.map((y) => y === undefined ? undefined : new FloorMap(E.aft, E.fore, -30, 30, 0.1)), bands: [FloorMap, number, number][] = [...maps].map(([n, m]) => [m, heights.get(n)! + 0.3, heights.get(n)! + 1.76]), dark: typeof bands = shades.flatMap((m, i): typeof bands => m ? [[m, under6[i]! + 0.03, under6[i]! + 0.6]] : []);
  await breathe(); for (const n of [TANK_TOP, GRATING, MIDDLE, FLAT, UPPER]) maps.get(n)!.box(E.aft, TRUNK.x0 + 0.02, TRUNK.z0, TRUNK.z1);
  await breathe(); const one = new THREE.Matrix4(), toShip = inScene.clone().invert(); for (const { geometry } of [...shape, ...fitted]) { stamp([...bands, ...dark], geometry, one); await breathe(); } for (const [piece, m] of puts) { for (const p of models.get(piece)!) stamp([...bands, ...dark], p.geometry, m); await breathe(); }
  await breathe(); for (const object of machines.map((m) => m.object)) { await breathe(); object.updateWorldMatrix(true, true); object.traverse((o) => { if (o instanceof THREE.Mesh && !o.userData.halo && (o.material as THREE.Material).opacity > 0.75) stamp([...bands, ...dark], o.geometry, toShip.clone().multiply(o.matrixWorld)); }); }
  await breathe(); for (const tray of trays) { await breathe(); tray.updateWorldMatrix(true, true); tray.traverse((o) => { if (!(o instanceof THREE.InstancedMesh)) return; const m = new THREE.Matrix4(), base = toShip.clone().multiply(o.matrixWorld), p = new THREE.Vector3(); for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m); m.premultiply(base); p.setFromMatrixPosition(m); if (p.x > 55 && p.x < 275 && p.y < 31) stamp(bands, o.geometry, m); } }); }
  await breathe(); for (const [n, m] of maps) { for (const f of flightsAt(n)) stampFlight(m, f, n); if (n === CASING) for (const d of CASE_DOORS) m.box(d.mid - 0.46, d.mid + 0.46, d.at - 0.75, d.at + 0.75, false); for (const d of WATERTIGHT) if (n === PASSAGE || n === UPPER ? d.level === PASSAGE && (n === PASSAGE || d.at < E.fore + 0.2) : d.level === TANK_TOP && (n === TANK_TOP || n === SHAFT_LOW)) m.box(d.at - 0.35, d.at + 0.35, d.mid - 0.45, d.mid + 0.45, false); if (n === TANK_TOP) m.box(TRUNK_DOOR.at - 0.3, TRUNK_DOOR.at + 0.3, TRUNK_DOOR.mid - 0.44, TRUNK_DOOR.mid + 0.44, false); await inSteps(m.finishing()); await breathe(); }
  await breathe(); for (const m of shades) { if (m) await inSteps(m.finishing()); }
  await breathe(); const small = new Build(), labels = new Signs(40); small.fine = true; await engineRoomDetail(small, labels, lining, (n, x, z) => maps.get(n)!.covers(x, z) ? maps.get(n)!.clear(x, z) : 0); await breathe();

  // -------------------------------------------------------------------------------------------------------------------
  // Put it together
  // -------------------------------------------------------------------------------------------------------------------
  await breathe(); const light = await DeckLight.make([SHAFT.aft - 0.2, HATCH.x1 + 0.2, -30.6, 30.6], Y.tankTop, spaces, shades, { tops: [Y.grating - 0.06, Y.middle - 0.06, E.flat - 0.06, top + 0.12, Y.upper - 0.06, E.roof + 0.08], cell: 0.1, most: 44, dark: Y.main - 0.3, wear: 0.42, region: REGIONS.engine });
  await breathe(); for (const [m, list] of floors) group.add(new THREE.Mesh(mergeGeometries(list), m));
  await breathe(); const air = new Signs(8), navy = { back: '#0f3050', ink: '#ffffff' };
  await breathe(); for (const d of [...CASE_DOORS, ...HATCH_DOORS, TRUNK_TOP]) { const o = d.at + d.into * 0.13; air.put(d.back!, d.along === 'z' ? [o, Y.main + 2.21, d.mid] : [d.mid, Y.main + 2.3, o], d.along === 'z' ? (d.into > 0 ? 1 : 3) : d.into > 0 ? 0 : 2, Math.min(1.5, 0.3 + d.back!.length * 0.05), d.along === 'z' ? 0.16 : 0.2, { ...navy, deep: 0.13 }); }

  await breathe(); for (const safe of [false, true]) { const own = lamps.filter((l) => l.safe === safe), m = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), safe ? lampSafe : lampOn, own.length); own.forEach((l, i) => m.setMatrixAt(i, new THREE.Matrix4().makeScale(...l.size).setPosition(...l.at))); m.frustumCulled = false; group.add(m); }
  await breathe(); for (const { at: p, size, safe } of lamps) { const id = safe ? 'eLights' : 'lightsA'; things.push({ id, name: safe ? 'Emergency lights' : 'Lighting', kind: 'item', box: box3(p[0] - size[0] / 2, p[0] + size[0] / 2, p[1] - 0.06, p[1] + 0.1, p[2] - size[2] / 2, p[2] + size[2] / 2) }); }
  await breathe(); group.add(...shape, ...fitted, ...await under.blocks(), ...await small.blocks(), signs.mesh(light), labels.mesh(light)); fill(group, puts, models); const pane = new THREE.Mesh(mergeGeometries(panes), glass); pane.renderOrder = 4; group.add(pane); light.dress(group, true);
  await breathe(); const paint = light.of(bodyMaterial), flatMap = maps.get(FLAT)!, leaves = [...FLAT_DOORS.map((d) => doorLeaf(d, Y.flat, group, paint, flatMap, true)), ...ENGINE_ROOM_DOORS.map((d) => doorLeaf(d, ENGINE_ROOMS.find((r) => r.level === d.level)!.y, group, paint, maps.get(d.level)!, true)), doorLeaf(TRUNK_DOOR, Y.tankTop, group, paint, maps.get(TANK_TOP)!, true), ...WATERTIGHT.map((d) => slidingLeaf(d, SHAFT_DOORS.includes(d) ? Y.tankTop : Y.passage, group, paint))];
  await breathe(); const bounds = (piece: string) => models.get(piece)!.reduce((all, p) => { p.geometry.computeBoundingBox(); return all.union(p.geometry.boundingBox!); }, new THREE.Box3()), sizes = SIZES as unknown as Record<string, { min: V3; max: V3 }>;
  await breathe(); const equipment = (level: string): Thing[] => spots.filter((s) => s.spot.level === level).map((s) => ({ id: s.id, name: s.name, kind: 'item' as const, box: new THREE.Box3(new THREE.Vector3(...sizes[s.model].min), new THREE.Vector3(...sizes[s.model].max)).applyMatrix4(turned(...s.spot.at, s.spot.turn)).expandByScalar(0.03) }));
  await breathe(); things.push(...equipment('below')); for (const m of machines) things.push({ id: m.id, name: m.name, kind: 'item', box: sizeOf(m.object).applyMatrix4(toShip) });
  await breathe(); for (const r of rooms) for (const put of r.items) things.push({ id: r.id, name: r.name, kind: 'room', box: bounds(put[0]).clone().applyMatrix4(placeOf(r, put, r.y! + 0.03)) });

  await breathe();
  // The stores on the open deck: a small room each, with its own light. Their outer walls are part of the ship (see islands.ts)
  await breathe(); const s = new Build(), storeLamps: typeof lamps = [], storeSpaces: Space[] = [], storeThings: Thing[] = equipment('stores'), storeWalls: THREE.Box3[] = [], y = Y.main + 0.05, storeSigns = new Signs();
  await breathe(); for (const r of storeRooms) {
    await breathe(); const [x0, x1, z0, z1] = STORES[r.id as keyof typeof STORES], d = z0 < 0 ? -1 : 1, door = STORE_DOORS.find((q) => q.back === r.name)!, wall = (a: number, c: number, y0: number, y1: number, e: number, f: number) => { s.box(WALL, a, c, y0, y1, e, f, 0.7); storeWalls.push(box3(a, c, y0, y1, e, f)); }, end = d > 0 ? z1 : z0, [o0, o1] = [Math.min(end, end - d * 0.03), Math.max(end, end - d * 0.03)], hy = Y.main + 2.9;
    await breathe(); wall(x0, x0 + 0.03, y, hy, z0, z1); wall(x1 - 0.03, x1, y, hy, z0, z1); { const back = d > 0 ? z0 : z1; wall(x0, x1, y, hy, Math.min(back, back + d * 0.03), Math.max(back, back + d * 0.03)); } wall(x0, door.mid - 0.46, y, hy, o0, o1); wall(door.mid + 0.46, x1, y, hy, o0, o1); wall(door.mid - 0.46, door.mid + 0.46, y + 2.05, hy, o0, o1);
    await breathe(); s.add(PAINT, sheet(x0, x1, z0, z1, hy, true), 0.8); s.box(FRAME, door.mid - 0.46, door.mid + 0.46, Y.main, y, ...span(d, 21.8, 22.02)); stores.add(new THREE.Mesh(sheet(x0, x1, z0, z1, y), floorSurface('steel', 0x9aa6a0))); const list: Lamp[] = []; for (let x = x0 + 1.6; x < x1; x += 3.4) { storeLamps.push({ at: [x, hy - 0.05, (z0 + z1) / 2], size: [0.9, 0.08, 0.2], safe: false }); list.push({ kind: 'main', at: [x, 2.8, (z0 + z1) / 2], half: [0.45, 0.1], power: 9 }); } storeSpaces.push({ box: [x0, x1, z0, z1], height: 2.9, floor: 0x86968c, lamps: list });
    await breathe(); storeSigns.put(r.name, [door.mid, Y.main + 2.36, d * 22.02], d > 0 ? 0 : 2, 1.1, 0.18, { back: r.id === 'r-co2' ? '#b3241c' : '#f7f7f2', ink: r.id === 'r-co2' ? '#ffffff' : '#20282c' }); for (const put of r.items) if (put[0] !== 'co2_bank') storeThings.push({ id: r.id, name: r.name, kind: 'room', box: bounds(put[0]).clone().applyMatrix4(placeOf(r, put, y)) });
  }
  await breathe(); const storeLight = await DeckLight.make([96.2, 108.6, -22, 22], y, storeSpaces, [], { wear: 0.3, region: REGIONS.stores }); { const m = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), lampOn, storeLamps.length); storeLamps.forEach((l, i) => m.setMatrixAt(i, new THREE.Matrix4().makeScale(...l.size).setPosition(...l.at))); stores.add(m); }
  await breathe(); stores.add(new THREE.Mesh(s.geometry(), bodyMaterial)); outer.add(storeSigns.mesh()); fill(stores, storePuts, models); storeLight.dress(stores, true);
  await breathe(); const outLeaves = [...CASE_DOORS, ...HATCH_DOORS, TRUNK_TOP].map((d) => doorLeaf(d, Y.main, outer, paint, maps.get(CASING)!)); outLeaves.push(...STORE_DOORS.map((d) => doorLeaf(d, Y.main, outer, storeLight.of(bodyMaterial), maps.get(CASING)!))); const rim = new THREE.Mesh(outside.geometry(), bodyMaterial); rim.castShadow = rim.receiveShadow = true; outer.add(rim, stores, air.mesh());
  return { decks: [{ n: DECK, group: outer, light: storeLight, leaves: outLeaves, walls: storeWalls, things: storeThings, doors: shut }, { n: CASING, group, light, leaves, walls, things, doors: boxes }], maps, turns, puts: storePuts, models };
}
