// What helps somebody who walks through the ship to find the way: the floors with the names that stand on the deck plan, the free floor
// of a level, and the eighteen stops of the guided tour. Metres from the stern, the keel and the centre line. walk-ui.ts and walk-plan.ts show it.
import { REEFER_BRIDGES, REEFER_FLOORS } from './reefer-bays';
import { CORE, corridorFrom, ROOMS, X } from './rooms';
import { BRIDGE_LEVEL, deckFloor, HOUSE, levelName, STAIRS, type FloorMap, type Places, type Walker } from './walk';
import { AUX, AUX_ROOM, BOARDS, BOW_LOBBY, BOW_ROOM, CARGO_HOLD, CASE, CASING, CASING_TOP, DECK, ENGINE, FLAT, GRATING, HOLD, LASH, MIDDLE, PASS, PASSAGE, ROPE_ROOM, ROPES, SEWAGE, SHAFT, SHAFT_HIGH, SHAFT_LOW, STEER, STEERING, TANK_TOP, TREATMENT, TRUNK, THRUSTERS, TUNNELS, UPPER, WALK_1, WALK_2, Y } from './walk-ship';

type Point = [x: number, z: number];
/** A name on the plan. `wide`: metres that the name may take. `stand`: where somebody stands who goes there, if not at the name itself. `box`: the walls of a room. `tilt`: how far they look up, in radians. */
export interface Spot { name: string; x: number; z: number; wide?: number; stand?: Point; box?: [x0: number, x1: number, z0: number, z1: number]; tilt?: number }
/** `part`: the part of the ship on the plan as [x0, x1, z0, z1]. `long`: from stern to bow and height, for the view from the side. `up`: the bow is at the top, not on the right. */
export interface Floor { id: number; name: string; group: 'House' | 'Outside' | 'Engine room' | 'Cargo hold' | 'Below the house' | 'Bow and stern'; part: [number, number, number, number]; long: [x0: number, x1: number, y: number, h: number]; up?: boolean; spots: Spot[] }

const both = (name: string, x: number, z: number, more: Partial<Spot> = {}): Spot[] => [-1, 1].map((d) => ({ name: `${d < 0 ? 'Port' : 'Starboard'} ${name}`, x, z: d * z, ...more, ...(more.stand ? { stand: [more.stand[0], d * more.stand[1]] as Point } : {}) }));
/** The rooms of a deck of the house. */
const rooms = (n: number): Spot[] => ROOMS.filter((r) => r.level === String(n)).map(({ name, box: [x0, x1, z0, z1] }) => ({ name, x: (x0 + x1) / 2, z: (z0 + z1) / 2, wide: z1 - z0, box: [x0, x1, z0, z1] }));
const engine = (id: number, name: string, y: number, h: number, spots: Spot[], part: Floor['part'] = [ENGINE.aft, ENGINE.fore, -29, 29]): Floor => ({ id, name, group: 'Engine room', part, long: [part[0], part[1], y, h], spots });

export const FLOORS: Floor[] = [
  { id: BRIDGE_LEVEL, name: 'Bridge', group: 'House', part: [265.6, 287.4, -31.2, 31.2], long: [271, 287, 65.3, 4], up: true, spots: [...both('wing', 284.1, 26.4), { name: 'Steering stand', x: 282.7, z: 3.1, stand: [279.6, 3.1] }, { name: 'Captain’s chair', x: 278.2, z: -1, stand: [278.2, -1] }, { name: 'Chart table', x: 274.6, z: -4.4, stand: [274.6, -4.4] }, { name: 'Front windows', x: 285.6, z: 10, stand: [284.8, 10] }] },
  ...[8, 7, 6, 5, 4, 3, 2, 1].map((n): Floor => ({ id: n, name: levelName(n), group: 'House', part: n === 1 ? [269.4, 285.6, -24.6, 24.6] : [265.6, 285.6, n === 2 ? -30 : -25.6, n === 2 ? 30 : 25.6], long: [HOUSE.x0, HOUSE.x1, deckFloor(n), 4], up: true, spots: [...rooms(n), ...(n === 2 ? both('lifeboat', 277.5, 27.6, { stand: [274, 24.9], wide: 7 }) : [])] })),
  { id: DECK, name: 'Open deck', group: 'Outside', part: [-3, 404, -31, 31], long: [0, 402, Y.main - 1.2, 1.2], spots: [{ name: 'Forecastle', x: 389, z: 10, stand: [372, 0] }, ...both('side', 190, 28.6), /* the other names stand beside the ship, with a line to their place */ { name: 'After mooring deck', x: 25, z: -38, stand: [3, 7] }, { name: 'Garbage room', x: 70, z: -38, stand: [98.8, -19.5] }, { name: 'Shore connection', x: 103, z: -50, stand: [103, -28.6] }, { name: 'CO₂ room', x: 128, z: -38, stand: [105, -19.5] }, { name: 'Port stairs down', x: 236, z: -38, stand: [269.4, -25.2] }, { name: 'Rooms below the house', x: 269, z: -50, stand: [269, 0] }, { name: 'Bunker station', x: 300, z: -38, stand: [270.1, -27.2] }, { name: 'Rope store', x: 388, z: -38, stand: [387, 0] }, { name: 'To the steering gear', x: 28, z: 38, stand: [14.6, 0] }, { name: 'Gas bottles', x: 82, z: 38, stand: [103.4, 19.5] }, { name: 'Paint store', x: 130, z: 38, stand: [106.6, 19.5] }, { name: 'Starboard stairs down', x: 230, z: 38, stand: [269.4, 25.2] }, { name: 'To cargo hold 3', x: 263.4, z: 50, stand: [263.4, 7.56] }, { name: 'Rescue boat', x: 300, z: 38, stand: [289.6, 27] }, { name: 'To the bow thrusters', x: 356, z: 38, stand: [366.2, 6.2] }] },
  ...([[WALK_1, 'Casing, lower walkway', Y.walk1], [WALK_2, 'Casing, upper walkway', Y.walk2], [CASING_TOP, 'Casing top', Y.top]] as const).map(([id, name, y]): Floor => ({ id, name, group: 'Outside', part: [77.5, 110.2, -19.2, 19.2], long: [78, CASE.x1, y, 2.6], spots: id === CASING_TOP ? [{ name: 'Below the funnels', x: 105, z: 0 }] : both('walkway', 96, 17.6) })),
  ...LASH.map((id, k): Floor => ({ id, name: `Reefer bridges, ${['first', 'second', 'third', 'top'][k]} floor`, group: 'Outside', part: [227, 309, -31, 31], long: [REEFER_BRIDGES[0].x - 1, REEFER_BRIDGES[3].x + 1, REEFER_FLOORS[k], 2.4], spots: REEFER_BRIDGES.flatMap(({ x, bay }) => both(`bay ${bay}`, x, 13, { stand: [x - 0.05, 13] })) })),
  engine(CASING, 'Upper platform', Y.main, 2.6, [...both('door to the deck', 86, 14.6, { stand: [84.2, 16.4] }), { name: 'Ventilation fan', x: 100, z: 8, stand: [103.8, 8] }], [CASE.x0 - 0.6, CASE.x1 + 0.6, -17.6, 17.6]),
  engine(UPPER, 'Fifth floor', Y.upper, 5.4, [{ name: 'Incinerator room', x: 110.5, z: -20, box: [106.5, 114.5, -23.5, -16.5] }, { name: 'Changing room', x: 98, z: -24.5, box: [92.5, 103.5, -28, -21] }, { name: 'Laboratory', x: 98, z: 24.5, box: [92.5, 103.5, 21, 28] }, { name: 'Port fan', x: 78, z: -23.4, stand: [82, -25.8] }, { name: 'Starboard fan', x: 84.2, z: 27, stand: [88, 25.8] }, { name: 'Feed water', x: 84.7, z: -18, stand: [84.7, -19.6] }, { name: 'Hot well', x: 85, z: 20.4, stand: [85, 23.4] }, { name: 'Cooling water', x: 110, z: 18, stand: [108.6, 18] }, ...both('passage', 122, 23.5, { stand: [125.6, 27] })]),
  engine(FLAT, 'Fourth floor', Y.flat, 4.6, [{ name: 'Control room', x: 114, z: 0 }, { name: 'Switchboard room A', x: 97.4, z: 0 }, { name: 'Switchboard room B', x: 117, z: -7.2, stand: [122.6, 0] }, { name: 'Workshop', x: 99, z: 24 }, { name: 'Spare parts store', x: 99, z: -24 }, { name: 'After end', x: 80, z: 0 }]),
  engine(MIDDLE, 'Third floor', Y.middle, 5.8, [{ name: 'Engine stores', x: 114, z: -19, box: [106, 122, -21.9, -15.9] }, { name: 'Electrical workshop', x: 110, z: 16.6, box: [106, 114, 15.9, 21.9] }, { name: 'Welding shop', x: 119, z: 20.8, box: [115, 123, 15.9, 21.9] }, { name: 'Spare pistons', x: 111, z: 0, stand: [108, 3.4] }, { name: 'Engine 2 top', x: 94, z: -10.4, stand: [95, -5.25] }, { name: 'Engine 1 top', x: 94, z: 10.4, stand: [95, 5.25] }]),
  engine(GRATING, 'Second floor', Y.grating, 5.8, [{ name: 'Fuel heater room', x: 112, z: -19.4, box: [106, 118.6, -21.9, -16.9] }, { name: 'Coolers', x: 113, z: 14.4, stand: [113, 16] }, { name: 'Starting air', x: 111, z: 0, stand: [111, 4.6] }, { name: 'Fresh water maker', x: 122.4, z: -13.4, stand: [122.8, -16.4] }, { name: 'Main engine 2', x: 94, z: -10.4, stand: [95, -5.25] }, { name: 'Main engine 1', x: 94, z: 10.4, stand: [95, 5.25] }]),
  engine(TANK_TOP, 'Lowest floor', Y.tankTop, 6, [{ name: 'Purifier room', x: 114, z: -19.4, box: [109.9, 118.6, -21.9, -16.6] }, { name: 'Oily water separator', x: 78.4, z: -3.4, stand: [81.8, 2.6] }, { name: 'Between the main engines', x: 96, z: 0 }, { name: 'Generators', x: 125.4, z: 0 }, ...both('shaft', 79, 10.4, { stand: [79, 13.7] }), { name: 'Escape trunk', x: 79.6, z: TRUNK.mid, stand: [83, TRUNK.mid] }]),
  engine(SHAFT_LOW, 'Shaft tunnels', Y.tankTop, 5.3, both('shaft tunnel', 71, 10, { stand: [71.5, 8.85] }), [SHAFT.step - 1, SHAFT.fore + 1, -13, 13]),
  engine(SHAFT_HIGH, 'Shaft tunnels, after end', Y.shaft, 3.3, both('stern tube seal', 60, 10, { stand: [58.6, 8.85] }), [SHAFT.aft - 1, SHAFT.step + 1, -13, 13]),
  engine(PASSAGE, 'Passages', Y.passage, 5, both('passage', 200, 23, { stand: [200, 28] }), [PASS.x0 - 1, PASS.x1 + 1, -31, 31]),
  { id: HOLD, name: 'Cargo hold 3', group: 'Cargo hold', part: [CARGO_HOLD.x0 - 0.8, CARGO_HOLD.x1 + 0.8, -26, 26], long: [CARGO_HOLD.x0, CARGO_HOLD.x1, Y.hold, 31], up: true, spots: [{ name: 'Containers', x: 251.4, z: -11.5, stand: [259.6, -6] }, { name: 'Empty cells', x: 251.4, z: 11.5 }, { name: 'Stairs', x: 260.3, z: 10.4, stand: [259.4, 9.6] }] },
  ...([[BOARDS, 'Container switchboards', Y.boards, 4.7, [...both('transformer 1', 271, 7, { stand: [271, 3.4] }), ...both('transformer 2', 283.4, 7, { stand: [283.4, 3.4] }), { name: 'Stairs', x: 265.4, z: 0, stand: [268.2, 0] }]],
    [SEWAGE, 'Sewage treatment', Y.sewage, 6.5, [{ name: 'Sewage plant', x: 275.7, z: -8.5, stand: [275.7, -6] }, { name: 'Sewage tank', x: 287.3, z: -8, stand: [284.4, -4] }, { name: 'Used water tank', x: 287.3, z: 8, stand: [284.4, 4] }, { name: 'Hot water', x: 273.2, z: 8, stand: [273.2, 6] }]],
    [TREATMENT, 'Ballast water treatment', Y.treatment, 6.5, [{ name: 'Filters', x: 274.8, z: -7.4, stand: [274.8, -5.6] }, { name: 'Ultraviolet lamps', x: 281, z: -7.4, stand: [281, -5] }, { name: 'Cooling machines', x: 274.4, z: 6.8, stand: [274.4, 3.2] }, { name: 'Food cooling', x: 284.2, z: 7, stand: [282, 7] }]],
    [AUX, 'Emergency fire pump', Y.tankTop, 6.5, [{ name: 'Emergency fire pump', x: 276, z: 8, stand: [276, 5.4] }, { name: 'Fuel transfer pumps', x: 277.2, z: -6, stand: [277.2, -4.4] }, { name: 'Hydraulic pump set', x: 264.8, z: 10.2, stand: [267, 7.4], tilt: -0.3 }]]] as [number, string, number, number, Spot[]][]).map(([id, name, y, h, spots]): Floor => ({ id, name, group: 'Below the house', part: [AUX_ROOM.x0 - 0.8, AUX_ROOM.x1 + 0.8, -12.7, 12.7], long: [AUX_ROOM.x0, AUX_ROOM.x1, y, h], spots })),
  { id: ROPES, name: 'Rope store', group: 'Bow and stern', part: [ROPE_ROOM.x0 - 0.8, ROPE_ROOM.x1 + 0.8, -21, 21], long: [ROPE_ROOM.x0, ROPE_ROOM.x1, Y.ropes, 5], up: true, spots: [...both('anchor chain', 378, 6.5, { stand: [378, 4.7], tilt: -0.85 }), { name: 'Mooring ropes', x: 378, z: 0, stand: [376, 0] }, ...both('wire drum', 384, 7.6, { stand: [384, 5.4] })] },
  { id: STEERING, name: 'Steering gear room', group: 'Bow and stern', part: [0.4, 22.6, -17, 17], long: [STEER.x0, STEER.x1, Y.steering, 6.2], spots: [{ name: 'Steering gear 1', x: 9.7, z: 10.4, stand: [13.7, 9] }, { name: 'Steering gear 2', x: 9.7, z: -10.4, stand: [13.7, -9] }, { name: 'Telephone', x: 16.6, z: 0, stand: [14.7, 0] }] },
  { id: BOW_LOBBY, name: 'Bow stairs', group: 'Bow and stern', part: [359, 367.6, -5.7, 5.2], long: [BOW_ROOM.lobby.x0, BOW_ROOM.lobby.x1, Y.lobby, 5], spots: [{ name: 'Collision bulkhead', x: 364.6, z: -3, stand: [364, -3] }] },
  { id: THRUSTERS, name: 'Bow thruster room', group: 'Bow and stern', part: [335.4, 362.6, -18, 18], long: [BOW_ROOM.x0, BOW_ROOM.x1, Y.thrusters, 5.8], spots: [{ name: 'Bow thruster 1', x: 341.6, z: -1.8, stand: [345.4, -3] }, { name: 'Bow thruster 2', x: 349.2, z: 1.8, stand: [345.8, 3] }] },
  { id: TUNNELS, name: 'Below the tunnels', group: 'Bow and stern', part: [335.4, 362.6, -13, 13], long: [BOW_ROOM.x0, BOW_ROOM.x1, Y.tunnels, 5.4], spots: [{ name: 'Tunnel 1', x: 342, z: 5 }, { name: 'Tunnel 2', x: 349.6, z: 5 }, { name: 'Work bench', x: 354, z: -4.6, stand: [354, -2.4] }] }
];
export const floorOfLevel = (n: number) => FLOORS.find((f) => f.id === n);

// ---------------------------------------------------------------------------------------------------------------------
// Free floor
// ---------------------------------------------------------------------------------------------------------------------
/** Half the width that somebody needs, as walk.ts has it, less the size of the squares. */
const ROOM_FOR = 0.218;
/** The floor of one level that can be reached from its doors, stairs and ladders. */
export class FreeFloor {
  /** 1 where somebody can stand, 2 where the floor goes on up to a wall. */
  readonly kind: Uint8Array;
  /** `later`: the caller fills it in small steps. */
  constructor(readonly map: FloorMap, private has: (x: number, z: number) => boolean, private from: Point[], later = false) { this.kind = new Uint8Array(map.nx * map.nz); if (!later) for (const _ of this.filling()) void _; }
  *filling(): Generator<undefined, void, undefined> {
    const { has, from, kind } = this, { nx, nz, cell, dist, x0, z0 } = this.map, queue = new Int32Array(nx * nz); let end = 0;
    const at = (x: number, z: number) => { const i = Math.floor((x - x0) / cell), j = Math.floor((z - z0) / cell); return i < 0 || j < 0 || i >= nx || j >= nz ? -1 : j * nx + i; }, step = [1, -1, nx, -nx],
    /* the outermost squares stay empty, so that no step leaves the map */ inner = (k: number) => k >= nx && k < nx * (nz - 1) && k % nx > 0 && k % nx < nx - 1;
    const put = (k: number) => { if (!inner(k) || kind[k] || dist[k] < ROOM_FOR || !has(x0 + (k % nx + 0.5) * cell, z0 + (Math.floor(k / nx) + 0.5) * cell)) return; kind[k] = 1; queue[end++] = k; };
    for (const [x, z] of from) put(at(x, z)); for (let q = 0; q < end; q++) { for (const s of step) put(queue[q] + s); if (q % 8000 === 0) yield; }
    // Up to the walls
    for (let q = 0, ring = Math.ceil(0.32 / cell); ring > 0; ring--) for (const last = end; q < last; q++) { for (const s of step) { const k = queue[q] + s; if (!inner(k) || kind[k] || dist[k] <= 0) continue; kind[k] = 2; queue[end++] = k; } if (q % 8000 === 0) yield; }
  }
  /** The nearest place to stand, no further away than `reach`, or null. */
  nearest(x: number, z: number, reach = 3): Point | null {
    const { nx, nz, cell, dist, x0, z0 } = this.map, i = Math.floor((x - x0) / cell), j = Math.floor((z - z0) / cell), r = Math.ceil(reach / cell); let best = -1, least = reach * reach;
    for (let b = Math.max(0, j - r); b <= Math.min(nz - 1, j + r); b++) for (let a = Math.max(0, i - r); a <= Math.min(nx - 1, i + r); a++) { const k = b * nx + a; if (this.kind[k] !== 1 || dist[k] < ROOM_FOR + 0.04) continue; const d = ((a - i) ** 2 + (b - j) ** 2) * cell * cell; if (d < least) { least = d; best = k; } }
    return best < 0 ? null : [x0 + (best % nx + 0.5) * cell, z0 + (Math.floor(best / nx) + 0.5) * cell];
  }
}
const inStairs = (x: number, z: number) => x > HOUSE.x0 && x < STAIRS.x1 + 0.1 && z > STAIRS.z0 && z < STAIRS.z1;
/** The free floor of a level, or null while the level is not built. */
export function freeFloor(walker: Walker, places: Places, n: number, later = false): FreeFloor | null {
  const map = walker.maps.get(n), area = places.areas.find((a) => a.id === n); if (!map) return null; const from: Point[] = n < BRIDGE_LEVEL ? [[(X.corridorAft + X.corridorFore) / 2, Math.max(corridorFrom('1'), CORE.lift + 4)]] : n === BRIDGE_LEVEL ? [[277.45, 2.2]] : [];
  for (const d of walker.doors.get(n) ?? []) if (d.kind !== 'shut' && d.kind !== 'lift') for (const s of [-0.7, 0.7]) from.push(d.along === 'z' ? [d.at + s, d.mid] : [d.mid, d.at + s]);
  const steps = places.flights.filter((f) => f.low === n || f.high === n); for (const f of steps) { const way = Math.sign(f.to - f.from); for (const u of [...(f.low === n ? [f.from - way * 0.4] : []), ...(f.high === n ? [f.to + way * 0.4] : [])]) from.push(f.along === 'x' ? [u, f.mid] : [f.mid, u]); }
  for (const l of places.ladders) { if (l.low === n) from.push(l.foot); if (l.high === n) from.push(l.top); }
  const onStep = (x: number, z: number) => steps.some((f) => { const [u, v] = f.along === 'x' ? [x, z] : [z, x]; return Math.abs(v - f.mid) <= f.width / 2 && (u - f.from) * (u - f.to) <= 0; });
  return new FreeFloor(map, (x, z) => (area ? area.has(x, z) : !inStairs(x, z) && (n > 1 || x > HOUSE.x0 && x < HOUSE.x1 && Math.abs(z) < HOUSE.z)) && !onStep(x, z), from, later);
}
/** Where somebody stands who goes to a name on the plan, and which way they look: just inside the door of a room, or beside the thing. */
export function placeAt(walker: Walker, floor: FreeFloor, n: number, s: Spot): { at: Point; yaw: number; tilt: number } | null {
  const b = s.box, door = b && (walker.doors.get(n) ?? []).flatMap((d) => [-0.75, 0.75].map((o): Point => d.along === 'z' ? [d.at + o, d.mid] : [d.mid, d.at + o])).find(([x, z]) => x > b[0] && x < b[1] && z > b[2] && z < b[3]);
  const at = floor.nearest(...(door ?? s.stand ?? [s.x, s.z]) as Point, 6); if (!at) return null; const dx = s.x - at[0], dz = s.z - at[1]; let yaw = Math.hypot(dx, dz) > 0.6 ? Math.atan2(dz, dx) : 0;
  // In a room nobody wants to stand with the nose to the wall: then they look where most of it lies before them
  if (!s.stand) { const { map, kind } = floor, far = (a: number) => { let d = 0; for (; d < 6; d += 0.1) { const i = Math.floor((at[0] + Math.cos(a) * d - map.x0) / map.cell), j = Math.floor((at[1] + Math.sin(a) * d - map.z0) / map.cell); if (i < 0 || j < 0 || i >= map.nx || j >= map.nz || !kind[j * map.nx + i]) break; } return d; }; if (far(yaw) < 1.5) { let most = 0, best = yaw; for (let k = 0; k < 24; k++) { const a = k * Math.PI / 12, x = b ? (at[0] + Math.cos(a) - b[0]) * (b[1] - at[0] - Math.cos(a)) > 0 && (at[1] + Math.sin(a) - b[2]) * (b[3] - at[1] - Math.sin(a)) > 0 : true, d = x ? far(a) : 0; if (d > most + 0.05) { most = d; best = a; } } yaw = best; } }
  return { at, yaw, tilt: s.tilt ?? 0 };
}

// ---------------------------------------------------------------------------------------------------------------------
// The guided tour
// ---------------------------------------------------------------------------------------------------------------------
/** `way`: where somebody begins, and where they walk. `look`: what they turn to at the end, as x, height, z. */
export interface Stop { name: string; text: string; level: number; way: Point[]; look: [number, number, number] }
export const TOUR: Stop[] = [
  { name: 'Bridge', text: 'The officers on watch steer the ship from here, 50 metres above the water. The screens show the chart, other ships and the state of the engines.', level: BRIDGE_LEVEL, way: [[278.8, 14], [278.4, 8.6]], look: [282.6, 66.2, -1.4] },
  { name: 'Crew mess', text: 'Hot meals come from the counter three times a day, and for the night watch as well. The officers eat in a room of their own on the port side.', level: 2, way: [[278.9, 21.6], [279.2, 17]], look: [282.6, 38.2, 12] },
  { name: 'Lifeboats', text: 'A boat hangs on each side, and each has room for everyone on board. It goes down by its own weight, so it needs no electricity.', level: 2, way: [[269.4, 21], [269.4, 24.4], [271, 24.5]], look: [277.5, 38.9, 27.3] },
  { name: 'Emergency generator', text: 'This generator starts by itself after a blackout. It stands high above the water and far from the engine room, so that a fire or a flood there cannot stop it.', level: 1, way: [[277.5, -22.6], [278, -20]], look: [274, 34.1, -15.8] },
  { name: 'Rescue boat', text: 'This fast boat picks up anybody who falls into the sea. The crane beside it lifts the boat over the side with its crew already on board.', level: DECK, way: [[280.6, 25.4], [285, 25.6]], look: [288.6, 34.8, 29] },
  { name: 'Forecastle', text: 'The two windlasses lift the anchors by their chains. The winches further ahead pull the ship to the quay with ropes.', level: DECK, way: [[368.6, 6], [371.4, 2.4]], look: [379, 37.9, 5] },
  { name: 'Rope store and chain lockers', text: 'Spare mooring ropes are kept dry below the forecastle. On each side an opening shows the anchor chain, piled up in a deep locker of its own.', level: ROPES, way: [[374, 0], [378, -1.6], [378, -4.7]], look: [378, 26.2, -6.7] },
  { name: 'Bow thruster room', text: 'Each motor turns a propeller in a tunnel right through the ship. They push the bow sideways when the ship comes to a quay.', level: THRUSTERS, way: [[357, 5], [352.6, 4.6]], look: [349.6, 9.4, 0] },
  { name: 'Cargo hold', text: 'The hold goes down almost to the bottom of the ship. Containers slide down between steel guides, which keep the stacks upright in heavy seas.', level: HOLD, way: [[259.4, 4], [259.4, -3]], look: [250, 14, 9] },
  { name: 'Ballast water treatment', text: 'Sea water in the ballast tanks keeps the ship steady. Filters and ultraviolet lamps clean it first, so that no small sea animals travel to another part of the world.', level: TREATMENT, way: [[270, 0], [277.4, -1]], look: [280.4, 10.2, -7.4] },
  { name: 'Sewage treatment', text: 'Bacteria clean the waste water from toilets, showers and the galley. Clean water goes into the sea, and the rest stays in the tank until the ship is in port.', level: SEWAGE, way: [[284, 0.6], [279.4, -1.4]], look: [275.7, 16.8, -8.5] },
  { name: 'Emergency fire pump', text: 'If a fire stops the pumps in the engine room, this one still brings sea water to the fire hoses. It has its own room and gets its power from the emergency generator.', level: AUX, way: [[268.6, 0.8], [273.4, 3.4]], look: [276, 3.3, 8] },
  { name: 'Passage below deck', text: 'People reach the engine room through this passage in any weather. Watertight doors divide it, so that water in one part of the ship cannot run into the next.', level: PASSAGE, way: [[169, 28], [159, 28]], look: [156.6, 28.3, 28] },
  { name: 'Engine control room', text: 'The engineer on watch sees every engine, pump and generator on these screens. The main switchboards stand in the rooms around it.', level: FLAT, way: [[110.4, 2.3], [112.6, 2.3]], look: [117, 23.2, 0] },
  { name: 'Purifier room', text: 'Heavy fuel comes on board dirty. These machines spin it so fast that water and dirt are thrown out, and only clean fuel goes to the engines.', level: TANK_TOP, way: [[113.4, -17.4], [111, -17.3]], look: [115.4, 3.5, -20.2] },
  { name: 'Main engines', text: 'Each of the two engines gives up to 30 megawatts. It turns its own propeller directly, without a gearbox.', level: TANK_TOP, way: [[112, 0], [106.4, 0]], look: [97, 7, 10] },
  { name: 'Shaft tunnel', text: 'This long steel shaft turns with the engine and drives the propeller behind the ship. A watertight door closes the tunnel if water ever comes in.', level: SHAFT_HIGH, way: [[60.6, 8.85], [57, 8.85]], look: [63, 5.35, 10.1] },
  { name: 'Steering gear room', text: 'Large hydraulic cylinders turn the two rudders below this floor. Each gear has its own power supply, so one failure never leaves the ship without steering.', level: STEERING, way: [[18.6, 4], [14.4, 7.4]], look: [9.7, 19, 10.4] }
];
