// Walking through the ship: where a person can stand, the doors, the stairs, the ladders and the lift. Metres from the stern, the keel
// and the centre line. This file has the house and the person; walk-ship.ts has the open deck, the engine room and the passages. Nothing
// is drawn here; src/vessel/walk.ts and walk-ship.ts draw the rooms and fill in what stands in the way.
import { CORE, corridorFrom, floorOf, ROOMS, SIDE, X, type LevelId, type Room } from './rooms';
import { cabinDoors } from './safety';

/** Eye height of a person of 1.75 m, half the width they need, and the height of the ceilings. */
export const EYE = 1.64, RADIUS = 0.23, CEILING = 2.3;
/** Decks of the house are 1 to 8; 9 is the bridge. */
export const BRIDGE_LEVEL = 9, BRIDGE_FLOOR = 65.29, WING_FLOOR = 65.24;
export const deckFloor = (n: number) => n >= BRIDGE_LEVEL ? BRIDGE_FLOOR : floorOf(String(n) as LevelId) + 0.03;
export const levelName = (n: number) => n >= BRIDGE_LEVEL ? 'Bridge' : `Deck ${n}`;

/** The wheelhouse: the wide part in front, the narrower part behind it, and the open wings. */
export const WHEELHOUSE = { aft: 271, step: 280.1, fore: 286.6, wide: 20.6, narrow: 18.72, wingAft: 281.7, wingFore: 286.6, wingOut: 30.7, door: 284.15, back: 12 } as const;
/** The house from outside, and the walkways round it: how far aft and to the side somebody can stand. */
export const HOUSE = { x0: 270, x1: 285, z: 24, aft: 268.65, side: 24.98 } as const;

// ---------------------------------------------------------------------------------------------------------------------
// Walls and doors of a deck
// ---------------------------------------------------------------------------------------------------------------------
/** `steel`: in the engine room and the passages. `sliding`: a watertight door, which oil pressure pushes aside. `shut`: stays shut. */
export type DoorKind = 'room' | 'fire' | 'lift' | 'outside' | 'wing' | 'steel' | 'sliding' | 'shut';
export interface Door {
  id: string; level: number; kind: DoorKind;
  /** The wall it stands in runs along x or z, at `at`; the opening has its middle at `mid`. */
  along: 'x' | 'z'; at: number; mid: number; width: number;
  /** Side of the wall that the door swings to, and the jamb that carries the hinges. A sliding door has its leaf on that side and goes that way. */
  into: 1 | -1; hinge: 1 | -1;
  name: string; room?: string;
  /** What is behind it for somebody who stands on the side it swings to. */
  back?: string;
  /** 0 shut, 1 open; `want` is where it goes, `rest` the seconds until it falls shut. */
  open: number; want: boolean; rest: number;
  /** Number of a watertight door. */
  no?: number;
}
/** Set on the bridge: whether the watertight doors stay as people leave them, or close by themselves behind them. */
export const sliding = { stay: false };
/** How far open a door must be before somebody gets through. */
const passable = (d: Door) => d.kind === 'sliding' ? 0.8 : 0.62;
/** Move a door for `dt` seconds. */
export const moveDoor = (d: Door, dt: number) => { const [shut, open] = d.kind === 'sliding' ? [0.45, 0.6] : [1.7, 2.4]; d.open += Math.max(-dt * shut, Math.min(dt * open, Number(d.want) - d.open)); };
export interface Wall { along: 'x' | 'z'; at: number; a: number; b: number; thick: number; outer?: boolean }
export const THIN = 0.09, OUTER = 0.16;

export const door = (level: number, kind: DoorKind, along: 'x' | 'z', at: number, mid: number, name: string, more: Partial<Door> = {}): Door =>
  ({ id: `d${level}-${kind}-${along}${at.toFixed(1)}-${mid.toFixed(2)}`, level, kind, along, at, mid, width: 0.92, into: 1, hinge: 1, name, open: 0, want: false, rest: 0, ...more });

/** Doors of one room, on its own side of the wall. */
function roomDoors(n: number, r: Room): Door[] {
  const [x0, x1, z0, z1] = r.box, fore = x0 === X.corridorFore, list: Door[] = [];
  if (r.cabins) { cabinDoors(r).forEach((z, i) => list.push(door(n, 'room', 'z', fore ? x0 : x1, z, cabinName(n, r, i), { into: fore ? 1 : -1, room: r.id }))); return list; }
  for (const [side, along] of r.doors ?? []) {
    if (r.id === 'r-emergency') list.push(door(n, 'outside', 'x', z0 - 0.02, x0 + along, 'Open deck', { into: -1, back: r.name }));
    else if (side === 'a' || side === 'f') list.push(door(n, 'room', 'z', side === 'a' ? x0 : x1, z0 + along, r.name, { into: side === 'a' ? 1 : -1, room: r.id }));
    else list.push(door(n, 'room', 'x', side === 'p' ? z0 : z1, x0 + along, r.name, { into: side === 'p' ? 1 : -1, room: r.id }));
  }
  return list;
}
/** Cabins have numbers: the deck, then odd numbers on the forward side and even ones on the after side, from port. */
export function cabinName(n: number, r: Room, i: number) {
  if (r.cabins === 1) return r.name;
  const fore = r.box[0] === X.corridorFore, same = ROOMS.filter((q) => q.cabins && q.level === r.level && (q.box[0] === X.corridorFore) === fore && q.box[2] < r.box[2]).reduce((s, q) => s + q.cabins!, 0);
  return `Cabin ${n}${String((same + i) * 2 + (fore ? 1 : 2)).padStart(2, '0')}`;
}
export const roomsOn = (n: number) => ROOMS.filter((r) => r.level === String(n));

export function deckDoors(n: number): Door[] {
  if (n >= BRIDGE_LEVEL) return [-1, 1].flatMap((d) => [door(n, 'wing', 'x', d * (WHEELHOUSE.wide - 0.07), WHEELHOUSE.door, d < 0 ? 'Port wing' : 'Starboard wing', { width: 1.1, into: d as 1 | -1, back: 'Bridge' }),
    door(n, 'outside', 'z', WHEELHOUSE.aft + 0.06, d * WHEELHOUSE.back, 'Outside stairs', { into: -1, back: 'Bridge' })]);
  const mid = (X.corridorAft + X.corridorFore) / 2, doors = roomsOn(n).flatMap((r) => roomDoors(n, r));
  doors.push(door(n, 'fire', 'z', X.corridorAft, 1.55, 'Stairs', { width: 0.95 }), door(n, 'lift', 'z', X.corridorAft, 4.35, 'Lift', { width: 0.84 }), door(n, 'outside', 'z', 270.08, -0.6, n === 1 ? 'Open deck' : 'Outside stairs', { into: -1, back: `Deck ${n}` }));
  for (const d of n === 1 ? [1] : [-1, 1]) doors.push(door(n, 'outside', 'x', d * 23.92, mid, n === 1 ? 'Open deck' : n === 2 ? 'Lifeboat deck' : 'Outside walkway', { into: d as 1 | -1, back: `Deck ${n}` }));
  return doors;
}
/** Walls of a deck without its doors: whoever draws them leaves the openings. */
export function deckWalls(n: number): Wall[] {
  if (n >= BRIDGE_LEVEL) return [];
  const from = corridorFrom(String(n) as LevelId), rooms = roomsOn(n), list: Wall[] = [], add = (along: 'x' | 'z', at: number, a: number, b: number, thick = THIN, outer = false) => { if (b - a > 0.02) list.push({ along, at, a, b, thick, outer }); };
  add('z', 270.08, -24, 24, OUTER, true); add('z', 284.98, -24, 24, OUTER, true); for (const d of [-1, 1]) add('x', d * 23.92, 270, 285, OUTER, true);
  add('z', X.corridorFore, from, SIDE); add('z', X.corridorAft, from, CORE.from); add('z', X.corridorAft, CORE.lift, SIDE);
  for (const r of rooms) {
    const [a, c, z0, z1] = r.box, w = (z1 - z0) / (r.cabins ?? 1);
    for (let i = 1; i < (r.cabins ?? 1); i++) add('x', z0 + i * w, a, c);
    if (z1 < SIDE - 0.01) add('x', r.id === 'r-emergency' ? -11.95 : z1, a, c);
  }
  for (const z of [CORE.passage, CORE.stairs, CORE.lift]) add('x', z, 270.1, X.corridorAft);
  for (const [a, b] of [[CORE.passage, 0.6], [2.5, CORE.stairs], [CORE.stairs, 3.93], [4.77, CORE.lift]]) add('z', X.corridorAft, a, b);
  add('z', 274.4, CORE.stairs, CORE.lift);
  return list;
}
/** Openings in a wall, as [from, to]. */
export const openingsIn = (w: Wall, doors: Door[]) => doors.filter((d) => d.along === w.along && Math.abs(d.at - w.at) < 0.12 && d.mid > w.a && d.mid < w.b).map((d): [number, number] => [d.mid - d.width / 2, d.mid + d.width / 2]).sort((p, q) => p[0] - q[0]);

// ---------------------------------------------------------------------------------------------------------------------
// The stairs
// ---------------------------------------------------------------------------------------------------------------------
/** Two flights for each deck, the first against the starboard wall, with a landing half-way at the after end. */
export const STAIRS = { x0: 270.1, landing: 272.45, x1: 275.25, z0: 0, middle: 1.55, z1: 3.1 } as const;
export const inStairs = (x: number, z: number) => x > HOUSE.x0 && x < STAIRS.x1 && z > STAIRS.z0 && z < STAIRS.z1;
/** Height of the step nearest to `y`, or null where there is none. */
export function stairFloor(x: number, z: number, y: number): number | null {
  const t = Math.min(1, Math.max(0, (STAIRS.x1 - x) / (STAIRS.x1 - STAIRS.landing))), n = Math.min(8, Math.max(1, Math.floor((y - deckFloor(1) + 0.4) / 4) + 1));
  let best: number | null = null;
  for (const k of [n - 1, n, n + 1]) {
    if (k < 1 || k > 8) continue; const low = deckFloor(k), high = low + 4, f = t === 1 ? low + 2 : z > STAIRS.middle ? low + 2 * t : high - 2 * t;
    if (best === null || Math.abs(f - y) < Math.abs(best - y)) best = f;
  }
  return best !== null && Math.abs(best - y) < 0.45 ? best : null;
}
export const levelAt = (y: number) => Math.min(BRIDGE_LEVEL, Math.max(1, Math.round((y - deckFloor(1)) / 4) + 1));

// ---------------------------------------------------------------------------------------------------------------------
// Free floor
// ---------------------------------------------------------------------------------------------------------------------
const corners = new Float64Array(24), cornersCut = new Float64Array(24);
/** The floor of one level as small squares, each with its distance to the nearest obstacle. */
export class FloorMap {
  readonly nx: number; readonly nz: number; readonly dist: Float32Array;
  private solid: Uint8Array;
  constructor(readonly x0: number, x1: number, readonly z0: number, z1: number, readonly cell = 0.05, full = false) {
    this.nx = Math.ceil((x1 - x0) / cell); this.nz = Math.ceil((z1 - z0) / cell); this.solid = new Uint8Array(this.nx * this.nz).fill(full ? 1 : 0); this.dist = new Float32Array(this.nx * this.nz);
  }
  box(x0: number, x1: number, z0: number, z1: number, solid = true) {
    const c = this.cell, i0 = Math.max(0, Math.floor((x0 - this.x0) / c + 0.5)), i1 = Math.min(this.nx, Math.max(i0 + 1, Math.floor((x1 - this.x0) / c + 0.5))), j0 = Math.max(0, Math.floor((z0 - this.z0) / c + 0.5)), j1 = Math.min(this.nz, Math.max(j0 + 1, Math.floor((z1 - this.z0) / c + 0.5)));
    for (let j = j0; j < j1; j++) this.solid.fill(solid ? 1 : 0, j * this.nx + i0, j * this.nx + i1);
  }
  private line(xa: number, za: number, xb: number, zb: number) {
    const { x0, z0, cell, nx, nz, solid } = this, n = Math.ceil(Math.max(Math.abs(xb - xa), Math.abs(zb - za)) / cell * 2) || 1;
    for (let k = 0; k <= n; k++) { const i = Math.floor((xa + (xb - xa) * k / n - x0) / cell), j = Math.floor((za + (zb - za) * k / n - z0) / cell); if (i >= 0 && j >= 0 && i < nx && j < nz) solid[j * nx + i] = 1; }
  }
  /** The part of a triangle between the heights `low` and `high`. Millions of them pass through here, so it makes no new objects. */
  triangle(ax: number, ay: number, az: number, bx: number, by: number, bz: number, cx: number, cy: number, cz: number, low: number, high: number) {
    const top = Math.max(ay, by, cy), foot = Math.min(ay, by, cy); if (top < low || foot > high) return; const { x0, z0, cell, nx, nz, solid } = this, x1 = x0 + nx * cell, z1 = z0 + nz * cell;
    if (Math.max(ax, bx, cx) < x0 || Math.min(ax, bx, cx) > x1 || Math.max(az, bz, cz) < z0 || Math.min(az, bz, cz) > z1) return;
    let p = corners, n = 3; p[0] = ax; p[1] = ay; p[2] = az; p[3] = bx; p[4] = by; p[5] = bz; p[6] = cx; p[7] = cy; p[8] = cz;
    if (foot >= low && top <= high) { // most are smaller than one square
      const i = Math.floor((ax - x0) / cell), j = Math.floor((az - z0) / cell); if (i >= 0 && j >= 0 && i < nx && j < nz && i === Math.floor((bx - x0) / cell) && i === Math.floor((cx - x0) / cell) && j === Math.floor((bz - z0) / cell) && j === Math.floor((cz - z0) / cell)) { solid[j * nx + i] = 1; return; }
    } else for (let side = 0; side < 2; side++) {
      const limit = side ? high : low, sign = side ? -1 : 1, out = side ? corners : cornersCut; let m = 0;
      for (let k = 0; k < n; k++) {
        const a = k * 3, b = (k + 1) % n * 3, da = (p[a + 1] - limit) * sign, db = (p[b + 1] - limit) * sign; if (da >= 0) { out[m++] = p[a]; out[m++] = p[a + 1]; out[m++] = p[a + 2]; }
        if ((da > 0 && db < 0) || (da < 0 && db > 0)) { const s = da / (da - db); for (let c = 0; c < 3; c++) out[m++] = p[a + c] + (p[b + c] - p[a + c]) * s; }
      }
      p = out; n = m / 3; if (!n) return;
    }
    let zLow = Infinity, zHigh = -Infinity; for (let k = 0; k < n; k++) { const a = k * 3, b = (k + 1) % n * 3; this.line(p[a], p[a + 2], p[b], p[b + 2]); if (p[a + 2] < zLow) zLow = p[a + 2]; if (p[a + 2] > zHigh) zHigh = p[a + 2]; }
    // The inside, row by row
    const j0 = Math.max(0, Math.floor((zLow - z0) / cell)), j1 = Math.min(nz - 1, Math.floor((zHigh - z0) / cell));
    for (let j = j0; j <= j1; j++) {
      const z = z0 + (j + 0.5) * cell; let lo = Infinity, hi = -Infinity;
      for (let k = 0; k < n; k++) { const a = k * 3, b = (k + 1) % n * 3; if ((p[a + 2] <= z) === (p[b + 2] <= z)) continue; const x = p[a] + (p[b] - p[a]) * (z - p[a + 2]) / (p[b + 2] - p[a + 2]); if (x < lo) lo = x; if (x > hi) hi = x; }
      if (hi > lo) solid.fill(1, j * nx + Math.max(0, Math.round((lo - x0) / cell)), j * nx + Math.min(nx, Math.max(0, Math.round((hi - x0) / cell))));
    }
  }
  /** Work out the distances, after everything has been put in. */
  finish() { for (const _ of this.finishing()) void _; return this; }
  /** The same in small steps, for work beside a walk. */
  *finishing(): Generator<undefined, void, undefined> {
    const { nx, nz, dist, solid } = this, INF = 1e9, size = Math.max(nx, nz), f = new Float64Array(size), d = new Float64Array(size), v = new Int32Array(size), z = new Float64Array(size + 1);
    const pass = (n: number, get: (i: number) => number, put: (i: number, value: number) => void) => {
      for (let i = 0; i < n; i++) f[i] = get(i);
      let k = 0; v[0] = 0; z[0] = -INF; z[1] = INF;
      for (let q = 1; q < n; q++) { let s = ((f[q] + q * q) - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]); while (s <= z[k]) { k--; s = ((f[q] + q * q) - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]); } k++; v[k] = q; z[k] = s; z[k + 1] = INF; }
      k = 0; for (let q = 0; q < n; q++) { while (z[k + 1] < q) k++; d[q] = (q - v[k]) ** 2 + f[v[k]]; } for (let i = 0; i < n; i++) put(i, d[i]);
    };
    for (let i = 0; i < dist.length; i++) dist[i] = solid[i] ? 0 : 1e6;
    for (let j = 0; j < nz; j++) { pass(nx, (i) => dist[j * nx + i], (i, s) => { dist[j * nx + i] = s; }); if (j % 40 === 0) yield; }
    for (let i = 0; i < nx; i++) { pass(nz, (j) => dist[j * nx + i], (j, s) => { dist[j * nx + i] = s; }); if (i % 40 === 0) yield; }
    for (let i = 0; i < dist.length; i++) dist[i] = Math.sqrt(dist[i]) * this.cell;
  }
  /** Is this place on the map? */
  covers(x: number, z: number) { return x > this.x0 && z > this.z0 && x < this.x0 + this.nx * this.cell && z < this.z0 + this.nz * this.cell; }
  /** Metres to the nearest obstacle. */
  clear(x: number, z: number): number {
    const u = (x - this.x0) / this.cell - 0.5, w = (z - this.z0) / this.cell - 0.5, i = Math.floor(u), j = Math.floor(w); if (i < 0 || j < 0 || i >= this.nx - 1 || j >= this.nz - 1) return 0;
    const a = u - i, b = w - j, k = j * this.nx + i, d = this.dist; return (d[k] * (1 - a) + d[k + 1] * a) * (1 - b) + (d[k + this.nx] * (1 - a) + d[k + this.nx + 1] * a) * b;
  }
  /** Way out of the nearest obstacle. */
  slope(x: number, z: number): [number, number] { const e = this.cell, gx = this.clear(x + e, z) - this.clear(x - e, z), gz = this.clear(x, z + e) - this.clear(x, z - e), l = Math.hypot(gx, gz) || 1; return [gx / l, gz / l]; }
}
/** What the layout itself puts in the way on a deck: walls, the sides of the stairs, and the walls of the lift. */
export function deckMap(n: number, doors: Door[]): FloorMap {
  if (n >= BRIDGE_LEVEL) {
    const w = WHEELHOUSE, m = new FloorMap(265.8, 287, -31, 31, 0.05, true); walkways(n, m);
    m.box(w.aft + 0.14, w.step + 0.2, -w.narrow + 0.07, w.narrow - 0.07, false); m.box(w.step + 0.14, w.fore - 0.14, -w.wide + 0.14, w.wide - 0.14, false);
    for (const d of [-1, 1]) { const [a, b] = [w.wide, w.wingOut - 0.14].map((z) => z * d).sort((p, q) => p - q), [c, e] = [w.wide - 0.3, w.wide + 0.3].map((z) => z * d).sort((p, q) => p - q); m.box(w.wingAft + 0.14, w.wingFore - 0.14, a, b, false); m.box(w.door - 0.5, w.door + 0.5, c, e, false); m.box(w.aft - 0.3, w.aft + 0.3, d * w.back - 0.46, d * w.back + 0.46, false); }
    // Rails round the opening for the stairs, which are entered from ahead on the port side
    m.box(STAIRS.x0, STAIRS.x1, STAIRS.z0, STAIRS.z1, false); stairSides(m); m.box(STAIRS.x1 - 0.06, STAIRS.x1 + 0.06, STAIRS.middle - 0.1, STAIRS.z1 + 0.05); return m;
  }
  const m = n === 1 ? new FloorMap(269, 286, -25, 25) : new FloorMap(265.8, 286, -30, 30); if (n > 1) walkways(n, m);
  for (const w of deckWalls(n)) {
    let from = w.a; const put = (a: number, b: number) => w.along === 'z' ? m.box(w.at - w.thick / 2, w.at + w.thick / 2, a, b) : m.box(a, b, w.at - w.thick / 2, w.at + w.thick / 2);
    for (const [a, b] of openingsIn(w, doors)) { put(from, a); from = b; } put(from, w.b);
  }
  // The door to the stairs stands between two fixed panels
  for (const d of doors) if (d.kind === 'fire') { m.box(d.at - 0.06, d.at + 0.06, 0.6, d.mid - d.width / 2); m.box(d.at - 0.06, d.at + 0.06, d.mid + d.width / 2, 2.5); }
  stairSides(m); if (n === 1) m.box(STAIRS.x1 - 0.06, STAIRS.x1, STAIRS.z0, STAIRS.middle);
  // Round the car of the lift
  m.box(274.4, 275.36, CORE.stairs, CORE.lift); m.box(274.4, X.corridorAft, CORE.stairs, 3.77); m.box(274.4, X.corridorAft, 4.93, CORE.lift); m.box(276.55, 276.75, CORE.stairs, 3.93); m.box(276.55, 276.75, 4.77, CORE.lift);
  m.box(270, 274.4, CORE.stairs, CORE.lift);
  return m;
}
/** Floor outside the house on this deck: behind it, along both sides, beside the lifeboats, and the landing of the outside stairs. */
function walkways(n: number, m: FloorMap) {
  const h = HOUSE, top = n === BRIDGE_LEVEL, out = (x0: number, x1: number, z0: number, z1: number, solid: boolean) => m.box(x0, x1, z0, z1, solid);
  if (!top) { out(260, h.x0, -40, 40, true); out(h.x1, 300, -40, 40, true); for (const d of [-1, 1]) out(260, 300, Math.min(d * h.z, d * 40), Math.max(d * h.z, d * 40), true); }
  const inner = top ? WHEELHOUSE.narrow + 0.12 : h.z, fore = top ? WHEELHOUSE.wingAft - 0.15 : n === 2 ? 283.1 : 284.95; out(h.aft, top ? WHEELHOUSE.aft - 0.05 : h.x0, -h.side, h.side, false);
  for (const d of [-1, 1]) for (const [x0, x1, z] of n === 2 ? [[h.aft, fore, h.side], [271.85, fore, 25.75]] : [[h.aft, fore, h.side]]) out(x0, x1, Math.min(d * inner, d * z), Math.max(d * inner, d * z), false);
  if (top) out(269.85, 271.2, -0.1, 3.2, true); // the low cover over the stairs
  const [z0, z1] = n % 2 ? [10.85, 12.02] : [16.58, 17.75]; out(266.48, h.aft + 0.1, z0, z1, false); for (const f of HOUSE_STAIRS) if (f.low === n || f.high === n) stampFlight(m, f, n);
}
/** The stairs outside behind the house, from the open deck to the bridge: two lanes, and a landing for each deck. */
export const HOUSE_STAIRS: Flight[] = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => ({ along: 'z', from: i % 2 ? 16.6 : 12, to: i % 2 ? 12 : 16.6, mid: i % 2 ? 266.865 : 267.855, width: 0.83, y0: i ? deckFloor(i + 1) : 33.2, y1: i === 7 ? WING_FLOOR : deckFloor(i + 2), low: i ? i + 1 : 10, high: i + 2 }));
function stairSides(m: FloorMap) { m.box(269.8, 270.3, STAIRS.z0, STAIRS.z1); m.box(STAIRS.x0, STAIRS.x1, -0.05, 0.2); m.box(STAIRS.x0, STAIRS.x1, 2.9, 3.15); m.box(STAIRS.landing - 0.05, STAIRS.x1, 1.44, 1.66); }

// ---------------------------------------------------------------------------------------------------------------------
// The lift
// ---------------------------------------------------------------------------------------------------------------------
export const CAR = { x: 275.95, z: 4.35, half: 0.6 } as const;
export const inCar = (x: number, z: number) => Math.abs(x - CAR.x) < 0.66 && Math.abs(z - CAR.z) < 0.6;
export class Lift {
  y = deckFloor(1); speed = 0; to = 1;
  /** How far the doors are open, 0 to 1. */
  doors = 0; private stay = 0; private wanted = false;
  get level() { return levelAt(this.y); }
  get moving() { return Math.abs(this.y - deckFloor(this.to)) > 0.001; }
  /** Send the car to a deck. For somebody who waits outside it is never far away. */
  call(n: number, inside: boolean) {
    if (n < 1 || n > 8) return; if (!inside && !this.moving && this.doors === 0 && Math.abs(this.level - n) > 2) this.y = deckFloor(n + (this.level > n ? 2 : -2));
    this.to = n; this.wanted = true; this.stay = 5;
  }
  tick(dt: number, inTheDoor: boolean, inside: boolean) {
    if (this.moving) {
      if (this.doors > 0) { if (inTheDoor) this.doors = Math.min(1, this.doors + dt * 1.6); else this.doors = Math.max(0, this.doors - dt * 1.1); return; }
      const left = deckFloor(this.to) - this.y, top = Math.min(2.6, Math.sqrt(2 * 1.3 * Math.abs(left)) + 0.05); this.speed = Math.min(top, this.speed + 1.3 * dt);
      this.y += Math.sign(left) * Math.min(Math.abs(left), this.speed * dt); if (!this.moving) { this.y = deckFloor(this.to); this.speed = 0; } return;
    }
    if (this.wanted) { this.doors = Math.min(1, this.doors + dt * 1.1); if (this.doors === 1) this.wanted = false; return; }
    if (this.doors === 0) return; if (inTheDoor || inside) { this.stay = 3; this.doors = Math.min(1, this.doors + dt * 1.6); return; }
    this.stay -= dt; if (this.stay < 0) this.doors = Math.max(0, this.doors - dt * 1.1);
  }
}

// ---------------------------------------------------------------------------------------------------------------------
// Places outside the house
// ---------------------------------------------------------------------------------------------------------------------
/** A floor outside the house. `id` counts on from the decks of the house. */
export interface Area { id: number; has: (x: number, z: number) => boolean; floor: (x: number, z: number) => number }
/** A straight stair. `from` and `to` are where it begins at the bottom and ends at the top, along x or z; `mid` is its middle across. */
export interface Flight { along: 'x' | 'z'; from: number; to: number; mid: number; width: number; y0: number; y1: number; low: number; high: number }
/** A ladder. Somebody climbs it at `x`, `z` and gets off at `foot` or at `top`. */
export interface Ladder { x: number; z: number; y0: number; y1: number; low: number; high: number; foot: [number, number]; top: [number, number] }
export interface Places { areas: Area[]; flights: Flight[]; ladders: Ladder[]; /** Doors by the areas and decks that they open to. */ doors: Map<number, Door[]> }
export const flightHeight = (f: Flight, x: number, z: number) => f.y0 + (f.y1 - f.y0) * ((f.along === 'x' ? x : z) - f.from) / (f.to - f.from);
const onFlight = (f: Flight, x: number, z: number) => { const [u, v] = f.along === 'x' ? [x, z] : [z, x]; return Math.abs(v - f.mid) <= f.width / 2 && (u - f.from) * (u - f.to) <= 0; };
/** Leave the way free over a stair, seen from its lower or its upper floor, with rails at its sides and where one could walk under it or into it. */
export function stampFlight(m: FloorMap, f: Flight, id: number) {
  const way = Math.sign(f.to - f.from), slope = (f.to - f.from) / (f.y1 - f.y0), half = (f.y1 - f.y0) / 2, h = f.width / 2, box = (a: number, b: number, c: number, d: number, solid: boolean) => { const [p, q] = a < b ? [a, b] : [b, a]; if (f.along === 'x') m.box(p, q, c, d, solid); else m.box(c, d, p, q, solid); };
  const rails = (a: number, b: number) => { box(a, b, f.mid - h - 0.07, f.mid - h, true); box(a, b, f.mid + h, f.mid + h + 0.07, true); };
  if (id === f.low) { const end = f.from + slope * (half + 0.45), roof = way * Math.max(way * end + 0.35, way * (f.from + slope * 2.05)); box(f.from, roof, f.mid - h, f.mid + h, true); box(f.from - way * 0.12, end, f.mid - h, f.mid + h, false); rails(f.from, roof); }
  if (id === f.high) { const end = f.from + slope * (half - 0.45); box(f.from, end, f.mid - h, f.mid + h, true); box(end, f.to + way * 0.12, f.mid - h, f.mid + h, false); rails(f.from, f.to); }
}

// ---------------------------------------------------------------------------------------------------------------------
// The person
// ---------------------------------------------------------------------------------------------------------------------
export interface Steps { ahead: number; right: number; fast?: boolean }
export class Walker {
  x = X.corridorAft + 0.75; z = 21.4; y = deckFloor(1);
  /** Direction of view: 0 looks to the bow, a quarter turn to starboard. Up is positive. */
  yaw = -Math.PI / 2; pitch = 0;
  readonly lift = new Lift();
  readonly doors = new Map<number, Door[]>();
  readonly maps = new Map<number, FloorMap>();
  private all: Set<Door>;
  /** On a ladder, and the way somebody goes who walks ahead: up or down. */
  climbing: { ladder: Ladder; way: 1 | -1 } | null = null;
  /** A door that stays shut was pushed. */
  onShut: (d: Door) => void = () => {};
  private vx = 0; private vz = 0;
  /** Without `places` there is only the house. */
  constructor(private places: Places = { areas: [], flights: [], ladders: [], doors: new Map() }) {
    for (let n = 1; n <= BRIDGE_LEVEL; n++) this.doors.set(n, deckDoors(n)); for (const [id, list] of places.doors) this.doors.set(id, [...this.doors.get(id) ?? [], ...list]);
    for (const a of places.areas) { if (!this.doors.has(a.id)) this.doors.set(a.id, []); if (a.id === 10) this.doors.get(10)!.push(...this.doors.get(1)!.filter((d) => d.kind === 'outside')); } this.all = new Set([...this.doors.values()].flat());
  }
  /** Deck of the house or number of the area that has a floor here, or 0. */
  at(x: number, z: number, y: number): number {
    const f = this.flight(x, z, y); if (f) return flightHeight(f, x, z) < (f.y0 + f.y1) / 2 ? f.low : f.high;
    const house = y > 32.5 && (x > HOUSE.x0 && x < HOUSE.x1 && Math.abs(z) < HOUSE.z || x > 262 && y > 35.6 && x < 290); if (house) return levelAt(y);
    for (const a of this.places.areas) if (a.has(x, z) && Math.abs(a.floor(x, z) - y) < 0.45) return a.id; return 0;
  }
  private flight(x: number, z: number, y: number) { for (const f of this.places.flights) if (onFlight(f, x, z) && Math.abs(flightHeight(f, x, z) - y) < 0.45) return f; return null; }
  get level(): number { const c = this.climbing; if (c) return this.y < (c.ladder.y0 + c.ladder.y1) / 2 ? c.ladder.low : c.ladder.high; return this.at(this.x, this.z, this.y); }
  get riding() { return inCar(this.x, this.z) && this.y > 32.5 && Math.abs(this.y - this.lift.y) < 0.6; }
  /** Metres to whatever is nearest. */
  get clearance() { return this.maps.get(this.level)?.clear(this.x, this.z) ?? 0; }
  get speed() { return Math.hypot(this.vx, this.vz); }
  place(n: number, x: number, z: number, yaw = this.yaw, pitch = 0) { this.climbing = null; this.x = x; this.z = z; this.y = this.places.areas.find((a) => a.id === n)?.floor(x, z) ?? deckFloor(n); this.yaw = yaw; this.pitch = pitch; this.vx = this.vz = 0; }
  floor(x: number, z: number, y: number): number | null {
    const s = this.flight(x, z, y); if (s) return flightHeight(s, x, z);
    const n = this.at(x, z, y); if (!n) return null; if (n > BRIDGE_LEVEL) return this.places.areas.find((a) => a.id === n)!.floor(x, z);
    if (inStairs(x, z)) return stairFloor(x, z, y); if (n < BRIDGE_LEVEL && inCar(x, z) && Math.abs(y - this.lift.y) < 0.6) return this.lift.y;
    const f = n === BRIDGE_LEVEL && (Math.abs(z) > WHEELHOUSE.wide || x < WHEELHOUSE.aft || x < WHEELHOUSE.step && Math.abs(z) > WHEELHOUSE.narrow) ? WING_FLOOR : deckFloor(n); return Math.abs(f - y) < 0.45 ? f : null;
  }
  /** Whether a person fits here, with every door open. */
  free(x: number, z: number, y = this.y, radius = RADIUS) { const m = this.maps.get(this.at(x, z, y)); return !!m && m.clear(x, z) >= radius - 0.012 && this.floor(x, z, y) !== null; }
  /** Close a watertight door by its lever. */
  pull(d: Door) { d.want = false; d.rest = 0; }
  /** Open the way through a door, or say why not. */
  push(d: Door) { if (!d.open && [...this.doors].some(([n, list]) => list.includes(d) && !this.maps.has(n))) return; if (d.kind === 'shut') this.onShut(d); else if (d.kind === 'lift') this.lift.call(d.level, false); else { d.want = true; d.rest = 2.2; } }

  step(dt: number, steps: Steps) {
    const length = Math.hypot(steps.ahead, steps.right) || 1, onStairs = inStairs(this.x, this.z) || !!this.flight(this.x, this.z, this.y), pace = (steps.fast ? 4.2 : 1.9) * (onStairs ? 0.7 : 1), k = 1 - Math.exp(-dt * 10);
    const ahead = steps.ahead / length * pace, right = steps.right / length * pace, c = Math.cos(this.yaw), s = Math.sin(this.yaw);
    this.vx += (ahead * c - right * s - this.vx) * k; this.vz += (ahead * s + right * c - this.vz) * k; if (Math.hypot(this.vx, this.vz) < 0.01) this.vx = this.vz = 0;
    const riding = this.riding, x0 = this.x, z0 = this.z, dx = this.vx * dt, dz = this.vz * dt, n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.03));
    if (this.climbing) { this.vx = this.vz = 0; this.climb(steps.ahead * (steps.fast ? 1.7 : 1) * dt); }
    else { for (let i = 0; i < n; i++) if (!this.move(dx / n, dz / n)) break; this.reach(ahead * c - right * s, ahead * s + right * c); /* whoever is stopped loses speed, but nobody gains any by being pushed aside */ if (dt > 0) { const v = Math.hypot(this.x - x0, this.z - z0) / dt, less = v > pace ? pace / v : 1; this.vx = (this.x - x0) / dt * less; this.vz = (this.z - z0) / dt * less; } }
    // The car carries whoever stands in it
    const inDoor = Math.abs(this.z - CAR.z) < 0.75 && this.x > 276.3 && this.x < 277.05 && this.level === this.lift.level; this.lift.tick(dt, inDoor && !(riding && this.x < 276.42), riding);
    if (riding) this.y = this.lift.y;
    const here = this.doors.get(this.level); for (const d of this.all) {
      if (d.kind === 'lift') { d.open = d.level === this.lift.level && Math.abs(this.lift.y - deckFloor(d.level)) < 0.02 ? this.lift.doors : 0; continue; }
      const near = !!here?.includes(d) && Math.hypot(...this.to(d)) < 1.15; if (d.want && !near && !(d.kind === 'sliding' && sliding.stay)) { d.rest -= dt; if (d.rest < 0) d.want = false; }
      // It stops and opens again when it touches somebody
      if (d.kind === 'sliding' && near && !d.want && d.open > 0) { const [u, v] = d.along === 'z' ? this.to(d) : this.to(d).reverse(); if (Math.abs(u) < RADIUS + 0.06 && Math.abs(v) < d.width / 2 + RADIUS) { d.want = true; d.rest = 2.2; } }
      moveDoor(d, dt);
    }
  }
  /** Take hold of a ladder when somebody walks up to its foot, or to the gap in the rail at its top. */
  private reach(vx: number, vz: number) {
    if (Math.hypot(vx, vz) < 0.3) return; for (const l of this.places.ladders) for (const way of [1, -1] as const) {
      const [px, pz] = way > 0 ? l.foot : l.top, y = way > 0 ? l.y0 : l.y1; if (Math.abs(this.y - y) > 0.4 || Math.hypot(this.x - px, this.z - pz) > 0.34) continue;
      const dx = l.x - px, dz = l.z - pz, d = Math.hypot(dx, dz); if ((vx * dx + vz * dz) / d < Math.hypot(vx, vz) * 0.6) continue; this.climbing = { ladder: l, way }; this.x = l.x; this.z = l.z; this.y = y + way * 0.05; return;
    }
  }
  private climb(d: number) {
    const { ladder: l, way } = this.climbing!; this.y += d * way; const end = this.y >= l.y1 ? l.top : this.y <= l.y0 ? l.foot : null; if (!end) return;
    this.y = this.y >= l.y1 ? l.y1 : l.y0; [this.x, this.z] = end; this.climbing = null;
  }
  private to(d: Door): [number, number] { return d.along === 'z' ? [this.x - d.at, this.z - d.mid] : [this.x - d.mid, this.z - d.at]; }
  /** One small step. Slides along whatever is in the way. */
  private move(dx: number, dz: number): boolean {
    const m = this.maps.get(this.level); if (!m) return false;
    for (const [ax, az] of [[dx, dz], [dx, 0], [0, dz]]) {
      if (!ax && !az) continue; let x = this.x + ax, z = this.z + az;
      [x, z] = this.shut(x, z, dx, dz);
      for (let i = 0; i < 3; i++) { const c = m.clear(x, z); if (c >= RADIUS) break; const [gx, gz] = m.slope(x, z); x += gx * (RADIUS - c); z += gz * (RADIUS - c); }
      if (m.clear(x, z) < RADIUS - 0.012 || Math.hypot(x - this.x, z - this.z) > 0.12) continue;
      const [sx, sz] = this.shut(x, z, 0, 0); if (Math.hypot(sx - x, sz - z) > 0.004) continue;
      let f = this.floor(x, z, this.y); if (f === null) continue;
      // Half-way up a stair the map of the next floor takes over, and its rail may stand a few centimetres further in
      const next = this.maps.get(this.at(x, z, f)), c = next && next !== m ? next.clear(x, z) : RADIUS; if (c < RADIUS) { const [gx, gz] = next!.slope(x, z), nx = x + gx * (RADIUS - c), nz = z + gz * (RADIUS - c), g = this.floor(nx, nz, f); if (g !== null && next!.clear(nx, nz) > c) { x = nx; z = nz; f = g; } }
      this.x = x; this.z = z; this.y = f; return true;
    }
    return false;
  }
  /** Keep out of doors that are not open. Whoever walks against one opens it. */
  private shut(x: number, z: number, dx: number, dz: number): [number, number] {
    for (const d of this.doors.get(this.level) ?? []) {
      if (d.open > passable(d)) continue; const u = d.along === 'z' ? x - d.at : z - d.at, w = Math.abs((d.along === 'z' ? z : x) - d.mid), deep = RADIUS + 0.05; if (Math.abs(u) >= deep || w > d.width / 2 + RADIUS) continue;
      const side = Math.sign(d.along === 'z' ? this.x - d.at : this.z - d.at) || 1, push = (d.along === 'z' ? dx : dz) * -side; if (push > 0.0005 && w < d.width / 2 + 0.12 && !(d.kind === 'lift' && side < 0)) this.push(d);
      if (d.along === 'z') x = d.at + side * deep; else z = d.at + side * deep;
    }
    return [x, z];
  }
}
