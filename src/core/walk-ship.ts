// Where somebody can walk outside the house: the open deck, the walkways round the engine casing, the engine room with its stairs and
// ladders, the shaft tunnels behind it, the escape trunk, the passages below deck that join it to the house, the steering gear room at the
// stern, the bow thruster room and one of the cargo holds. Watertight bulkheads divide the ship; sliding doors stand where people pass them. Metres from the stern,
// the keel and the centre line.
import GA from '../vessel/general-arrangement.json';
import { REEFER_BRIDGE, REEFER_BRIDGES, REEFER_FLOORS } from './reefer-bays';
import { ROOMS } from './rooms';
import { deckFloor, door, HOUSE_STAIRS, type Area, type Door, type Flight, type Ladder, type Places, type Wall } from './walk';

/** Numbers of the places, after the decks of the house. 21 to 32, 35 to 44, 47 to 55 and 57 to 69: landings of the stairs. 70 and 71 are the third and the fifth floor of the engine room.
 * 72 to 75 are the four floors between the fuel tanks, 76 to 81 the landings of their stairs, 82 the rope store under the forecastle and 83 its landing.
 * 84 to 87 are the floors of the four lashing bridges beside the refrigerated containers: one number for each height. */
export const DECK = 10, CASING = 11, FLAT = 12, GRATING = 13, TANK_TOP = 14, PASSAGE = 15, WALK_1 = 16, WALK_2 = 17, CASING_TOP = 18, STEERING = 19, THRUSTERS = 20, TUNNELS = 33, BOW_LOBBY = 34, SHAFT_LOW = 45, SHAFT_HIGH = 46, HOLD = 56, MIDDLE = 70, UPPER = 71, AUX = 72, TREATMENT = 73, SEWAGE = 74, BOARDS = 75, ROPES = 82, LASH_1 = 84, LASH_2 = 85, LASH_3 = 86, LASH_4 = 87;
export const LASH = [LASH_1, LASH_2, LASH_3, LASH_4] as const;
/** Heights of the floors. */
export const Y = { main: 33.2, flat: 22.1, grating: 9.4, middle: 15.75, upper: 27.1, tankTop: 2.3, passage: 27.1, walk1: 40.2, walk2: 47.2, top: 54.6, steering: 18.1, thrusters: 8.05, tunnels: 2.5, lobby: 27.1, shaft: 4.3, hold: 2.3, treatment: 8.9, sewage: 15.5, boards: 22.1, ropes: 31.6 } as const;
/** The open deck rises to the forecastle. */
export const deckAt = (x: number) => { const t = Math.min(1, Math.max(0, (x - 364) / 10)); return Y.main + Math.max(0, 5.2 * t * t * (3 - 2 * t) - 1.3); };
/** The engine casing: a tall shaft over the engine room, with a door to the open deck on each side. */
export const CASE = { x0: 82, x1: 109, z: 17, in: 16.9, door: 84.2 } as const;
/** Where a watertight bulkhead stands. */
const bulkhead = (name: string) => Math.round((GA.bulkheads.find((b) => b.name === name)!.x * 4 + 200) * 100) / 100;
/** All watertight bulkheads, from the stern to the bow. */
export const BULKHEADS = GA.bulkheads.map((b) => bulkhead(b.name));
/** The engine room between its two bulkheads, and the tanks along its sides. */
export const ENGINE = { aft: bulkhead('Engine room aft'), fore: bulkhead('Engine room forward'), flat: 22.1, roof: 32.8, tanks: 22, tankFrom: 89, tankTo: 126.6 } as const;
/** The propeller shafts run aft through a tunnel each. The floor rises with the bottom of the ship: `step` is where the higher part begins, and
 * `ring` where the tunnel passes a bulkhead. Widths are distances from the middle of the ship; `rail` keeps people off the shaft. */
export const SHAFT = { aft: 56, step: 66.2, fore: ENGINE.aft, ring: bulkhead('Hold 8 aft'), roof: 7.6, z0: 8.2, z1: 11.9, rail: 9.5, door: 8.9, line: 5.7, at: 10.4 } as const;
/** The escape trunk: closed stairs with walls that keep out fire and smoke, from the lowest floor of the engine room to the open deck. */
export const TRUNK = { x0: 75.55, x1: 81.35, z0: 21.25, z1: 23.35, mid: 22.3, y1: 35.55 } as const;
/** Openings in the flat over the main engines, on both sides. */
export const WELL = { x0: 88.5, x1: 103, z0: 10.8, z1: 15.4 } as const;
/** The passages, one on each side, and the covered stairs that lead from them to the open deck. */
export const PASS = { x0: ENGINE.fore, x1: 268, z0: 26.4, z1: 29.6, roof: 32.3, door: 28.15, landing: ENGINE.fore - 3, stairs: [24.45, 25.95], from: 258.4 } as const;
/** Bulkheads that the passages go through, each with a sliding door, and what lies beside the passage ahead of each. */
export const PASS_BULKHEADS = ([['Engine room forward', 'hold 7'], ['Hold 6 aft', 'hold 6'], ['Hold 5 aft', 'hold 5'], ['Hold 4 aft', 'hold 4'], ['Hold 3 aft', 'hold 3'], ['Below the house aft', 'the house']] as const).map(([name, beside]) => ({ name, x: bulkhead(name), beside }));
export const HATCH = { x0: 262.7, x1: 268.2, z0: 24.35, z1: 26.05, y1: 35.55, mid: 25.2 } as const;
/** The steering gear room between the stern and the after peak bulkhead, and the covered stairs that lead down to it from the after mooring deck. */
export const STEER = { x0: 1, x1: 21.9, z: 16.5, roof: 24.3, house: { x0: 7.55, x1: 13.35, z: 1.06, y1: 35.55 } } as const;
/** The bow thruster room: a floor beside the motors and one below the tunnels. Stairs lead up from it to a lobby just abaft the collision
 * bulkhead, and from there to the open deck. So no door is needed in the collision bulkhead itself. */
export const BOW_ROOM = { x0: 336.1, x1: 361.9, roof: 13.9, tunnels: [342, 349.6], tunnelY: 6.5, tunnelR: 1.45, trunk: { x0: 356.25, x1: 361.9, z: 1.05, roof: 30 }, lobby: { x0: 362.1, x1: 367.03, z0: -5.2, z1: 3.7, roof: 32.3 }, house: { x0: 365.4, x1: 367.1, z0: -0.7, z1: 4.8, y1: 35.55 }, mid: 366.25 } as const;
/** Cargo hold 3 between its two bulkheads, half its width, the underside of the hatch covers, the covered stairs that lead down to it from the open
 * deck, and how far from the middle its fans stand. */
export const CARGO_HOLD = { x0: 244.25, x1: 261.85, z: 25.3, cover: 34.7, house: { x0: 258.25, x1: 262.3, z0: 6.5, z1: 8.62, y1: 35.55 }, fan: 13 } as const;
/** The rooms between the fuel tanks, below the house: four floors, and the covered stairs that lead down to them from the open deck. */
export const AUX_ROOM = { x0: 262.3, x1: 289.7, z: 11.9, roof: 26.9, house: { x0: 262.62, x1: 268.42, z: 1.06, y1: 35.55 } } as const;
/** The rope store under the forecastle, ahead of the collision bulkhead. The chain lockers lie below it: `locker` is the one to starboard, and `hatch`
 * the opening in the floor through which the chain falls into it. */
export const ROPE_ROOM = { x0: 373.2, x1: 387.2, roof: 36.6, deck: 37.1, house: { x0: 380.4, x1: 386.2, z: 1.06, y1: 39.45 }, locker: [375.2, 380.8, 3.6, 9.2], bottom: 22.6, hatch: [376.7, 379.3, 5.2, 7.8] } as const;
/** Stores on the open deck, as [x0, x1, z0, z1]. */
export const STORES = { 'r-garbage': [96.4, 101.3, -21.9, -17.2], 'r-co2': [101.6, 108.4, -21.9, -17.2], 'r-gas': [101.6, 104.8, 17.2, 21.9], 'r-paint': [105.2, 108.4, 17.2, 21.9] } as const;

type Rect = [x0: number, x1: number, z0: number, z1: number];
const inside = (r: Rect, x: number, z: number) => x >= r[0] && x <= r[1] && z >= r[2] && z <= r[3];
const sides = [-1, 1] as const;
/** The same rectangle on one side of the ship: `z0` is the edge nearer to the middle. */
export const at = (d: number, x0: number, x1: number, z0: number, z1: number): Rect => d > 0 ? [x0, x1, z0, z1] : [x0, x1, -z1, -z0];

/** Gratings inside the casing at the height of the deck. The ventilation fan stands on the starboard one. */
export const CASING_FLOOR: Rect[] = [...sides.flatMap((d) => [at(d, 82.12, 83.2, 14.1, CASE.in), at(d, 83.2, d > 0 ? 104.5 : 88.4, 16, CASE.in)]), at(1, 103, 104.5, 11.2, 16), at(1, 97.6, 104.5, 5.2, 11.2)];
/** Gratings along both main engines, on the second and the third floor. */
export const GRATINGS: Rect[] = [...sides.flatMap((d) => [at(d, 85.6, 102.6, 15, 16.1), at(d, 85.6, 102.6, 4.7, 5.8), at(d, 84.4, 85.6, 0, 18.9), at(d, 83.3, 84.4, 16.95, 18.9)])];

/** Stairs with an even number of flights, four unless `n` says otherwise, in two lanes side by side. */
export interface Tower { d: number; first: number; near: number; far: number; lanes: [number, number]; y0: number; y1: number; low: number; high: number; n?: number }
const WIDE = 0.8, DEEP = 0.95;
/** `near`: the end where they are entered at the bottom and at the top. Landings are numbered from `first`. */
export const TOWERS: Tower[] = sides.flatMap((d, i) => [
  { d, first: 21 + i * 4, near: 83.2, far: 86.4, lanes: [14.55, 15.5], y0: Y.flat, y1: Y.upper, low: FLAT, high: UPPER, n: 2 },
  { d, first: 22 + i * 4, near: 83.2, far: 86.4, lanes: [14.55, 15.5], y0: Y.upper, y1: Y.main, low: UPPER, high: CASING, n: 2 },
  { d, first: 23 + i * 4, near: 83.3, far: 79.9, lanes: [17.45, 18.4], y0: Y.grating, y1: Y.middle, low: GRATING, high: MIDDLE, n: 2 },
  { d, first: 24 + i * 4, near: 83.3, far: 79.9, lanes: [17.45, 18.4], y0: Y.middle, y1: Y.flat, low: MIDDLE, high: FLAT, n: 2 }
]);
/** The stairs in the escape trunk. */
export const TRUNK_TOWER: Tower = { d: 1, first: 47, near: 80, far: 76.6, lanes: [TRUNK.mid - 0.475, TRUNK.mid + 0.475], y0: Y.tankTop, y1: Y.main, low: TANK_TOP, high: DECK, n: 10 };
/** The stairs down to the steering gear, and those down to the bow thrusters. */
export const STEER_TOWER: Tower = { d: 1, first: 35, near: 12, far: 8.6, lanes: [-0.475, 0.475], y0: Y.steering, y1: Y.main, low: STEERING, high: DECK, n: 6 };
export const BOW_TOWER: Tower = { d: 1, first: 40, near: 360.7, far: 357.3, lanes: [-0.475, 0.475], y0: Y.thrusters, y1: Y.lobby, low: THRUSTERS, high: BOW_LOBBY, n: 6 };
/** The stairs down into the cargo hold: fourteen steep flights. */
export const HOLD_TOWER: Tower = { d: 1, first: 57, near: 260.85, far: 258.7, lanes: [7.085, 8.035], y0: Y.hold, y1: Y.main, low: HOLD, high: DECK, n: 14 };
/** Between the fuel tanks: two flights from floor to floor, and four from the highest one to the open deck. The rope store has two. */
export const AUX_TOWERS: Tower[] = ([[76, Y.tankTop, Y.treatment, AUX, TREATMENT, 2], [77, Y.treatment, Y.sewage, TREATMENT, SEWAGE, 2], [78, Y.sewage, Y.boards, SEWAGE, BOARDS, 2], [79, Y.boards, Y.main, BOARDS, DECK, 4]] as const).map(([first, y0, y1, low, high, n]) => ({ d: 1, first, near: 267.07, far: 263.67, lanes: [-0.475, 0.475], y0, y1, low, high, n }));
export const ROPE_TOWER: Tower = { d: 1, first: 83, near: 384.85, far: 381.45, lanes: [-0.475, 0.475], y0: Y.ropes, y1: ROPE_ROOM.deck, low: ROPES, high: DECK, n: 2 };
/** Landings of a stair, with their numbers and heights. */
export const landingsOf = (t: Tower) => Array.from({ length: (t.n ?? 4) - 1 }, (_, i) => ({ id: t.first + i, k: i + 1, y: t.y0 + (t.y1 - t.y0) * (i + 1) / (t.n ?? 4) }));
export const landingOf = (t: Tower, k: number): Rect => { const end = k % 2 ? t.far : t.near, out = k % 2 ? Math.sign(t.far - t.near) : -Math.sign(t.far - t.near); return at(t.d, Math.min(end, end + out * DEEP), Math.max(end, end + out * DEEP), t.lanes[0] - WIDE / 2 - 0.05, t.lanes[1] + WIDE / 2 + 0.05); };
export const flightsOf = (t: Tower): Flight[] => Array.from({ length: t.n ?? 4 }, (_, k) => { const h = (t.y1 - t.y0) / (t.n ?? 4), id = (n: number) => n === 0 ? t.low : n === (t.n ?? 4) ? t.high : t.first + n - 1; return { along: 'x', from: k % 2 ? t.far : t.near, to: k % 2 ? t.near : t.far, mid: t.d * t.lanes[k % 2], width: WIDE, y0: t.y0 + h * k, y1: t.y0 + h * (k + 1), low: id(k), high: id(k + 1) }; });
/** Hole that a stair needs in the floor above it. */
export const holeOf = (t: Tower): Rect => { const [a, b] = [Math.min(t.near, t.far), Math.max(t.near, t.far)], out = t.far > t.near ? [a, b + DEEP] : [a - DEEP, b]; return at(t.d, out[0], out[1], t.lanes[0] - WIDE / 2 - 0.05, t.lanes[1] + WIDE / 2 + 0.05); };

/** From the gratings to the tank top, from the flat to the passages, and from those up to the open deck. */
export const LOWER: Flight[] = sides.map((d) => ({ along: 'x', from: 78.15, to: 84.4, mid: d * 15.55, width: 0.9, y0: Y.tankTop, y1: Y.grating, low: TANK_TOP, high: GRATING }));
/** Steps to the higher part of the shaft tunnels. */
export const SHAFT_STEPS: Flight[] = sides.map((d) => ({ along: 'x', from: SHAFT.step + 0.4, to: SHAFT.step - 2.6, mid: d * 8.85, width: 0.9, y0: Y.tankTop, y1: Y.shaft, low: SHAFT_LOW, high: SHAFT_HIGH }));
export const TO_PASSAGE: Flight[] = sides.map((d) => ({ along: 'x', from: PASS.landing - 5.6, to: PASS.landing, mid: d * 27, width: 1, y0: Y.flat, y1: Y.passage, low: FLAT, high: UPPER }));
export const TO_DECK: Flight[] = sides.map((d) => ({ along: 'x', from: 259.9, to: 266.9, mid: d * HATCH.mid, width: 1.1, y0: Y.passage, y1: Y.main, low: PASSAGE, high: DECK }));
/** From the open deck at the bow to the lobby, and from the thruster motors to the floor below the tunnels. */
export const TO_BOW: Flight = { along: 'z', from: -3.5, to: 3.5, mid: BOW_ROOM.mid, width: 1.1, y0: Y.lobby, y1: Y.main, low: BOW_LOBBY, high: DECK };
export const TO_TUNNELS: Flight = { along: 'x', from: 357.4, to: 352, mid: 3.4, width: 0.9, y0: Y.tunnels, y1: Y.thrusters, low: TUNNELS, high: THRUSTERS };
/** Outside stairs on the after side of the casing. */
export const CASING_STAIRS: Flight[] = ([[Y.main, Y.walk1, DECK, WALK_1], [Y.walk1, Y.walk2, WALK_1, WALK_2], [Y.walk2, Y.top, WALK_2, CASING_TOP]] as const).map(([y0, y1, low, high], i) => ({ along: 'z', from: i % 2 ? 4.5 : -4.5, to: i % 2 ? -4.5 : 4.5, mid: i % 2 ? 78.915 : 80.005, width: 0.93, y0, y1, low, high }));
/** Floors of the walkways round the casing: behind it, along its sides, and the landing of the stairs. */
export const walkway = (n: number): Rect[] => { const d = n === WALK_2 ? -1 : 1; return n === CASING_TOP ? [[81.75, 109.35, -17.35, 17.35], at(d, 78.45, 81.75, 4.45, 5.7)] : [[80.7, CASE.x0, -18.2, 18.2], ...sides.map((s) => at(s, CASE.x0, CASE.x1 - 0.05, CASE.z, 18.2)), at(d, 78.45, 80.7, 4.45, 5.7)]; };
export const LADDERS: Ladder[] = sides.map((d) => ({ x: 103.05, z: d * 5.25, y0: Y.tankTop, y1: Y.grating, low: TANK_TOP, high: GRATING, foot: [103.55, d * 5.25], top: [102.2, d * 5.25] }));

/** Ladders on the lashing bridges beside the refrigerated containers, the same on both sides of each: how far from the middle of the ship the rungs of each
 * flight are, and where they are along the ship, from the middle of the bridge. People climb them towards the middle of the ship. The lowest stands well
 * out to the side, so that whoever walks along the deck passes inboard of it, also beside the rescue boat. */
export const LASH_RUNGS = [28.6, 23.9, 21.5, 18.5] as const, LASH_LADDER = -0.3;
/** The opening for a flight in the floor above it, from the middle of the bridge. */
export const LASH_HOLE = (k: number, d: number): Rect => at(d, LASH_LADDER - 0.4, LASH_LADDER + 0.4, LASH_RUNGS[k] - 0.1, LASH_RUNGS[k] + 0.7);
export const LASH_LADDERS: Ladder[] = REEFER_BRIDGES.flatMap((b) => sides.flatMap((d) => LASH_RUNGS.map((z, k) => { const x = b.x + LASH_LADDER; return { x, z: d * (z + 0.35), y0: k ? REEFER_FLOORS[k - 1] : Y.main, y1: REEFER_FLOORS[k], low: k ? LASH[k - 1] : DECK, high: LASH[k], foot: [x, d * (z + 0.9)], top: [x, d * (z - 0.5)] }; })));

/** Openings in the second and third floor: round the main engines, and between them. */
export const PITS: Rect[] = [[85.6, 102.6, -4.7, 4.7], ...sides.map((d) => at(d, 85.6, 102.6, 5.8, 15))];
/** Openings in the fifth floor: below the casing, and over the boiler. */
export const SHAFTS: Rect[] = [[88.4, 104, -15.4, 15.4], [88.7, 93.7, 15.4, 20]];
/** The floors of the engine room between the lowest one and the open deck, with all their openings. */
export const ENGINE_FLOORS: { id: number; y: number; holes: Rect[] }[] = [
  { id: GRATING, y: Y.grating, holes: [...PITS, ...sides.flatMap((d) => [at(d, 79.3, 84.4, 15.05, 16.05), at(d, 102.6, 103.85, 4.7, 5.8)])] },
  { id: MIDDLE, y: Y.middle, holes: [...PITS, ...TOWERS.filter((t) => t.high === MIDDLE).map(holeOf)] },
  { id: FLAT, y: Y.flat, holes: [...sides.map((d) => at(d, WELL.x0, WELL.x1, WELL.z0, WELL.z1)), ...TOWERS.filter((t) => t.high === FLAT).map(holeOf)] },
  { id: UPPER, y: Y.upper, holes: [...SHAFTS, ...TOWERS.filter((t) => t.high === UPPER).map(holeOf), ...sides.map((d) => at(d, PASS.landing - 5.4, PASS.landing, 26.42, 27.58))] }
];

/** Forward wall of the switchboard rooms. */
export const BOARDS_TO = 121.6;
/** Walls of the rooms on the flat. The doors stand in some of them; the partition between the switchboard rooms has open ways. */
export const FLAT_WALLS: Wall[] = (() => { const list: Wall[] = [], box = (x0: number, x1: number, z0: number, z1: number) => { for (const x of [x0, x1]) list.push({ along: 'z', at: x, a: z0, b: z1, thick: 0.1 }); for (const z of [z0, z1]) list.push({ along: 'x', at: z, a: x0, b: x1, thick: 0.1 }); }; box(87.4, BOARDS_TO, -9.4, 9.4); box(109.4, 118.6, -4.3, 4.3); box(92, 106, 20.6, 27.4); box(92, 106, -27.4, -20.6); list.push({ along: 'z', at: 107.4, a: -9.4, b: 9.4, thick: 0.1 }); return list; })();
export const FLAT_WAYS: [x: number, z: number, wide: number][] = sides.map((d) => [107.4, d * 4.6, 1.1]);
const ROOM = 'Engine room';
export const FLAT_DOORS: Door[] = [
  door(FLAT, 'steel', 'z', 87.4, 0, 'Switchboard rooms', { back: ROOM }), door(FLAT, 'steel', 'z', BOARDS_TO, 0, 'Switchboard rooms', { into: -1, back: ROOM }), ...sides.map((d) => door(FLAT, 'steel', 'x', d * 9.4, 103.5, 'Switchboard rooms', { into: -d as 1 | -1, back: ROOM })),
  door(FLAT, 'steel', 'z', 109.4, 2.3, 'Engine control room', { back: 'Switchboard rooms' }), ...[95, 103].map((x) => door(FLAT, 'steel', 'x', 20.6, x, 'Workshop', { back: ROOM })), ...[93.6, 104.4].map((x) => door(FLAT, 'steel', 'x', -20.6, x, 'Spare parts store', { into: -1, back: ROOM }))
];
/** Rooms with walls on the other floors, and their doors, as core/rooms.ts has them. The purifier room reaches up to the floor above it. */
export const ENGINE_ROOMS = ROOMS.filter((r) => r.level === 'below' && !r.open && r.box[1] < 140 && Math.abs(r.y! - Y.flat) > 1).map((r) => ({ id: r.id, name: r.name, box: r.box as Rect, y: r.y!, level: [TANK_TOP, GRATING, MIDDLE, UPPER].find((n) => Math.abs({ [TANK_TOP]: Y.tankTop, [GRATING]: Y.grating, [MIDDLE]: Y.middle, [UPPER]: Y.upper }[n]! - r.y!) < 0.1)!, floor: r.floor, high: r.y! < 3 ? 6.9 : 3.1, doors: r.doors! }));
export const ENGINE_ROOM_DOORS: Door[] = ENGINE_ROOMS.flatMap(({ name, box: [x0, x1, z0, z1], level, doors }) => doors.map(([w, a]) => w === 'a' || w === 'f' ? door(level, 'steel', 'z', w === 'a' ? x0 : x1, z0 + a, name, { into: w === 'a' ? 1 : -1, back: ROOM }) : door(level, 'steel', 'x', w === 'p' ? z0 : z1, x0 + a, name, { into: w === 'p' ? 1 : -1, back: ROOM })));
const roomDoorsOn = (n: number) => ENGINE_ROOM_DOORS.filter((d) => d.level === n);
export const CASE_DOORS: Door[] = sides.map((d) => door(CASING, 'outside', 'x', d * (CASE.z - 0.05), CASE.door, 'Open deck', { into: d, back: ROOM }));
/** Watertight doors. They slide towards the middle of the ship, on the forward side of their bulkhead. Odd numbers are to starboard. */
const watertight = (level: number, x: number, d: 1 | -1, mid: number, pair: number, name: string, back: string) => door(level, 'sliding', 'z', x, d * mid, name, { back, width: 0.9, hinge: -d as 1 | -1, no: pair * 2 + (d > 0 ? 1 : 2) });
export const SHAFT_DOORS: Door[] = sides.map((d) => watertight(TANK_TOP, SHAFT.fore - 0.05, d, SHAFT.door, 0, ROOM, 'Shaft tunnel'));
export const PASS_DOORS: Door[] = PASS_BULKHEADS.flatMap(({ x, beside }, i) => sides.map((d) => watertight(PASSAGE, x + 0.05, d, PASS.door, i + 1, i ? `Passage beside ${beside}` : d < 0 ? 'Port passage' : 'Starboard passage', i ? `Passage beside ${PASS_BULKHEADS[i - 1].beside}` : ROOM)));
export const WATERTIGHT = [...SHAFT_DOORS, ...PASS_DOORS].sort((a, b) => a.no! - b.no!);
/** All watertight doors slide shut, as when the bridge closes them. One that touches somebody opens again (see Walker.step). */
export const closeWatertight = () => { for (const d of WATERTIGHT) { d.want = false; d.rest = 0; } };
/** At the foot and at the top of the escape trunk. */
export const TRUNK_DOOR = door(TANK_TOP, 'steel', 'z', TRUNK.x1 - 0.03, TRUNK.mid, ROOM, { back: 'Escape trunk' }), TRUNK_TOP = door(DECK, 'outside', 'z', TRUNK.x1 - 0.05, TRUNK.mid, 'Open deck', { into: 1, back: 'Escape from the engine room' });
export const HATCH_DOORS: Door[] = sides.map((d) => door(DECK, 'outside', 'z', HATCH.x1 - 0.05, d * HATCH.mid, 'Open deck', { into: 1, back: 'Passage to the engine room' }));
/** Doors of the covered stairs at the stern and at the bow, and the one between the bow stairs and the lobby. */
export const STEER_DOOR = door(DECK, 'outside', 'z', STEER.house.x1 - 0.05, 0, 'Open deck', { into: 1, back: 'Steering gear room' }), BOW_DOOR = door(DECK, 'outside', 'x', BOW_ROOM.house.z1 - 0.05, BOW_ROOM.mid, 'Open deck', { into: 1, back: 'Bow thruster room' });
export const HOLD_DOOR = door(DECK, 'outside', 'z', CARGO_HOLD.house.x1 - 0.05, 7.56, 'Open deck', { into: 1, back: 'Cargo hold 3' });
export const AUX_DOOR = door(DECK, 'outside', 'z', AUX_ROOM.house.x1 - 0.05, 0, 'Open deck', { into: 1, back: 'Rooms between the fuel tanks' }), ROPE_DOOR = door(DECK, 'outside', 'z', ROPE_ROOM.house.x1 - 0.05, 0, 'Open deck', { into: 1, back: 'Rope store' });
export const LOBBY_DOOR = door(BOW_LOBBY, 'steel', 'z', 362, 0, 'Way to the open deck', { into: 1, back: 'Bow thruster room' });
export const STORE_DOORS: Door[] = ([['r-garbage', 97.6, 'Garbage room'], ['r-co2', 102.8, 'CO₂ room'], ['r-gas', 103.2, 'Gas bottle store'], ['r-paint', 106.8, 'Paint store']] as const).map(([id, x, name]) => { const d = STORES[id][2] < 0 ? -1 : 1; return door(DECK, 'outside', 'x', d * 21.95, x, 'Open deck', { into: d as 1 | -1, back: name }); });

const inCase = (x: number, z: number) => x > CASE.x0 && x < CASE.x1 && Math.abs(z) < CASE.z;
const area = (id: number, y: number, has: Area['has']): Area => ({ id, has, floor: () => y });
/** Everything together, for the person who walks (see walk.ts). */
export const PLACES: Places = {
  areas: [
    area(CASING, Y.main, inCase), { id: DECK, has: (x, z) => x > -3 && x < 404 && Math.abs(z) < 31 && !inCase(x, z), floor: deckAt },
    area(FLAT, Y.flat, (x) => x > ENGINE.aft && x < ENGINE.fore), area(TANK_TOP, Y.tankTop, (x) => x > ENGINE.aft && x < ENGINE.fore), ...ENGINE_FLOORS.filter((f) => f.id !== FLAT).map(({ id, y, holes }) => area(id, y, (x, z) => x > ENGINE.aft && x < ENGINE.fore && !holes.some((r) => inside(r, x, z)))),
    area(SHAFT_LOW, Y.tankTop, (x, z) => x > SHAFT.step && x <= SHAFT.fore && Math.abs(z) > SHAFT.z0 && Math.abs(z) < SHAFT.z1), area(SHAFT_HIGH, Y.shaft, (x, z) => x > SHAFT.aft && x <= SHAFT.step && Math.abs(z) > SHAFT.z0 && Math.abs(z) < SHAFT.z1),
    area(PASSAGE, Y.passage, (x, z) => x >= ENGINE.fore && x < PASS.x1 + 0.3 && Math.abs(z) > 24 && Math.abs(z) < 30), ...[...TOWERS, STEER_TOWER, BOW_TOWER, TRUNK_TOWER, HOLD_TOWER, ...AUX_TOWERS, ROPE_TOWER].flatMap((t) => landingsOf(t).map(({ id, k, y }) => area(id, y, (x, z) => inside(landingOf(t, k), x, z)))),
    area(STEERING, Y.steering, (x, z) => x > STEER.x0 && x < STEER.x1 && Math.abs(z) < STEER.z), ...([[THRUSTERS, Y.thrusters], [TUNNELS, Y.tunnels]] as const).map(([id, y]) => area(id, y, (x) => x > BOW_ROOM.x0 && x < BOW_ROOM.x1)),
    area(HOLD, Y.hold, (x, z) => x > CARGO_HOLD.x0 && x < CARGO_HOLD.x1 && Math.abs(z) < CARGO_HOLD.z),
    ...([[AUX, Y.tankTop], [TREATMENT, Y.treatment], [SEWAGE, Y.sewage], [BOARDS, Y.boards]] as const).map(([id, y]) => area(id, y, (x, z) => x > AUX_ROOM.x0 && x < AUX_ROOM.x1 && Math.abs(z) < AUX_ROOM.z && !(id !== AUX && inside(holeOf(AUX_TOWERS[0]), x, z)))),
    area(ROPES, Y.ropes, (x, z) => x > ROPE_ROOM.x0 && x < ROPE_ROOM.x1 && !sides.some((d) => inside(at(d, ...ROPE_ROOM.hatch), x, z))),
    area(BOW_LOBBY, Y.lobby, (x, z) => x > BOW_TOWER.near - 0.05 && x < BOW_ROOM.lobby.x1 && z > BOW_ROOM.lobby.z0 && z < BOW_ROOM.lobby.z1),
    ...([[WALK_1, Y.walk1], [WALK_2, Y.walk2], [CASING_TOP, Y.top]] as const).map(([id, y]) => area(id, y, (x, z) => walkway(id).some((r) => inside(r, x, z)))),
    ...LASH.map((id, k) => area(id, REEFER_FLOORS[k], (x, z) => Math.abs(z) < REEFER_BRIDGE.half && REEFER_BRIDGES.some((b) => x > b.x + REEFER_BRIDGE.floor[0] && x < b.x + REEFER_BRIDGE.floor[1] && !inside(LASH_HOLE(k, Math.sign(z)), x - b.x, z))))
  ],
  flights: [...HOUSE_STAIRS, ...TOWERS.flatMap(flightsOf), ...LOWER, ...SHAFT_STEPS, ...flightsOf(TRUNK_TOWER), ...TO_PASSAGE, ...TO_DECK, ...CASING_STAIRS, ...flightsOf(STEER_TOWER), ...flightsOf(BOW_TOWER), ...flightsOf(HOLD_TOWER), ...AUX_TOWERS.flatMap(flightsOf), ...flightsOf(ROPE_TOWER), TO_BOW, TO_TUNNELS],
  ladders: [...LADDERS, ...LASH_LADDERS],
  doors: new Map([[DECK, [...CASE_DOORS, ...HATCH_DOORS, ...STORE_DOORS, STEER_DOOR, BOW_DOOR, TRUNK_TOP, HOLD_DOOR, AUX_DOOR, ROPE_DOOR]], [CASING, CASE_DOORS], [FLAT, FLAT_DOORS], [TANK_TOP, [...SHAFT_DOORS, TRUNK_DOOR, ...roomDoorsOn(TANK_TOP)]], [GRATING, roomDoorsOn(GRATING)], [MIDDLE, roomDoorsOn(MIDDLE)], [UPPER, [...PASS_DOORS.filter((d) => Math.abs(d.at - ENGINE.fore) < 0.2), ...roomDoorsOn(UPPER)]], [SHAFT_LOW, SHAFT_DOORS], [PASSAGE, PASS_DOORS], [BOW_LOBBY, [LOBBY_DOOR]]])
};
/** Places that are drawn together: the decks of the house, the open deck, the engine room with the casing and the passages, the two rooms at the ends, the cargo hold, the rooms between the fuel tanks, and the rope store. */
export const isOutdoors = (n: number) => n === DECK || n >= WALK_1 && n <= CASING_TOP || n >= LASH_1 && n <= LASH_4;
export const isBelow = (n: number) => n >= CASING && !isOutdoors(n);
/** Number under which a place is drawn. */
export const drawnAs = (n: number) => n <= DECK ? n : isOutdoors(n) ? DECK : n === STEERING || n >= 35 && n <= 39 ? STEERING : n === THRUSTERS || n === TUNNELS || n === BOW_LOBBY || n >= 40 && n <= 44 ? THRUSTERS : n >= HOLD && n <= 69 ? HOLD : n >= AUX && n <= 81 ? AUX : n >= ROPES ? ROPES : CASING;
export const flightsAt = (n: number) => PLACES.flights.filter((f) => f.low === n || f.high === n);

/** What the place is called where somebody stands. */
export function placeName(n: number, x: number, z: number): { deck: string; room: string; id?: string } {
  const side = z < 0 ? 'port' : 'starboard';
  if (n === DECK) {
    for (const [id, r] of Object.entries(STORES)) if (inside(r as unknown as Rect, x, z)) return { deck: 'Open deck', room: STORE_DOORS.find((d) => inside(r as unknown as Rect, d.mid, d.at - Math.sign(d.at) * 0.2))!.back!, id };
    if (x > HATCH.x0 && x < HATCH.x1 && Math.abs(z) > HATCH.z0 && Math.abs(z) < HATCH.z1) return { deck: 'Open deck', room: 'Stairs to the passage' };
    if (x > STEER.house.x0 && x < STEER.house.x1 && Math.abs(z) < STEER.house.z) return { deck: 'Open deck', room: 'Stairs to the steering gear' }; if (x > BOW_ROOM.house.x0 && x < BOW_ROOM.house.x1 && z > BOW_ROOM.house.z0 && z < BOW_ROOM.house.z1) return { deck: 'Open deck', room: 'Stairs to the bow thrusters' };
    if (x > TRUNK.x0 && x < TRUNK.x1 && z > TRUNK.z0 && z < TRUNK.z1) return { deck: 'Open deck', room: 'Escape trunk' };
    if (x > CARGO_HOLD.house.x0 && x < CARGO_HOLD.house.x1 && z > CARGO_HOLD.house.z0 && z < CARGO_HOLD.house.z1) return { deck: 'Open deck', room: 'Stairs to cargo hold 3' };
    if (x > AUX_ROOM.house.x0 && x < AUX_ROOM.house.x1 && Math.abs(z) < AUX_ROOM.house.z) return { deck: 'Open deck', room: 'Stairs to the rooms between the fuel tanks' }; if (x > ROPE_ROOM.house.x0 && x < ROPE_ROOM.house.x1 && Math.abs(z) < ROPE_ROOM.house.z) return { deck: 'Open deck', room: 'Stairs to the rope store' };
    return { deck: 'Open deck', room: x > 366 ? 'Forecastle' : x < 18 ? 'After mooring deck' : Math.abs(z) > 26 ? `${side} side` : x > 258 && x < 292 ? 'Beside the house' : x > 74 && x < 113 ? 'Beside the engine casing' : 'Between the containers' };
  }
  if (n === WALK_1 || n === WALK_2) return { deck: 'Engine casing', room: 'Outside walkway' }; if (n === CASING_TOP) return { deck: 'Engine casing', room: 'Top, below the funnels' };
  if (n >= LASH_1 && n <= LASH_4) return { deck: `Lashing bridge, ${['first', 'second', 'third', 'top'][n - LASH_1]} floor`, room: `Beside the refrigerated containers of bay ${REEFER_BRIDGES.find((b) => Math.abs(b.x - x) < 2)?.bay}` };
  if (n === CASING) return { deck: 'Engine room', room: z > 0 && x > 97 && z < 11.5 ? 'Ventilation fan' : 'Upper platform' };
  if (n === FLAT) { const id = Math.abs(z) < 4.3 && x > 109.4 && x < 118.6 ? 'r-ecr' : Math.abs(z) < 9.4 && x > 87.4 && x < BOARDS_TO ? 'r-boards' : x > 92 && x < 106 && Math.abs(z) > 20.6 && Math.abs(z) < 27.4 ? (z > 0 ? 'r-workshop' : 'r-spares') : undefined; return { deck: 'Engine room', room: id === 'r-ecr' ? 'Control room' : id === 'r-boards' ? 'Main switchboard rooms' : id === 'r-workshop' ? 'Workshop' : id ? 'Spare parts store' : 'Fourth floor', id }; }
  if ([TANK_TOP, GRATING, MIDDLE, UPPER].includes(n)) { const r = ENGINE_ROOMS.find((q) => q.level === n && inside(q.box, x, z)); if (r) return { deck: 'Engine room', room: r.name, id: r.id }; }
  if (n === MIDDLE) return { deck: 'Engine room', room: 'Third floor' }; if (n === UPPER) return { deck: 'Engine room', room: 'Fifth floor' };
  if (n === GRATING) return { deck: 'Engine room', room: x > 84.4 && x < 102.6 && Math.abs(z) < 16.1 ? 'Walkways along the engines' : 'Second floor' }; if (n === TANK_TOP) return { deck: 'Engine room', room: x < TRUNK.x1 && z > TRUNK.z0 && z < TRUNK.z1 ? 'Escape trunk' : 'Lowest floor' };
  if (n === SHAFT_LOW || n === SHAFT_HIGH) return { deck: 'Below the after holds', room: `${side} shaft tunnel` }; if (n >= TRUNK_TOWER.first && n < TRUNK_TOWER.first + 9) return { deck: 'Engine room', room: 'Escape trunk' };
  if (n === PASSAGE) return { deck: 'Below deck', room: `${side} passage` };
  if (n === HOLD) return { deck: 'Below the hatch covers', room: 'Cargo hold 3' }; if (drawnAs(n) === HOLD) return { deck: 'Cargo hold 3', room: 'Stairs' };
  if (drawnAs(n) === AUX) { const id = { [AUX]: 'r-ahead', [TREATMENT]: 'r-treatment', [SEWAGE]: 'r-sewage', [BOARDS]: 'r-reefer' }[n]; return { deck: 'Between the fuel tanks', room: id ? ROOMS.find((r) => r.id === id)!.name : 'Stairs', id }; }
  if (n === ROPES) return { deck: 'Bow', room: 'Rope store', id: 'r-ropes' }; if (drawnAs(n) === ROPES) return { deck: 'Bow', room: 'Stairs' };
  if (n === STEERING) return { deck: 'Stern', room: 'Steering gear room' }; if (n === THRUSTERS) return { deck: 'Bow', room: 'Bow thruster room', id: 'r-thrusters' }; if (n === TUNNELS) return { deck: 'Bow', room: 'Below the thruster tunnels', id: 'r-thrusters' };
  if (n === BOW_LOBBY) return { deck: 'Bow', room: 'Stairs to the bow thrusters' };
  return { deck: drawnAs(n) === STEERING ? 'Stern' : drawnAs(n) === THRUSTERS ? 'Bow' : 'Engine room', room: 'Stairs' };
}
/** Decks of the house whose stairs outside lead here. */
export const houseFloor = deckFloor;
