// Where somebody can walk outside the house: the open deck, the walkways round the engine casing, the engine room with its stairs and
// ladders, the passages below deck that join it to the house, the steering gear room at the stern and the bow thruster room. Metres from
// the stern, the keel and the centre line.
import { deckFloor, door, HOUSE_STAIRS, type Area, type Door, type Flight, type Ladder, type Places, type Wall } from './walk';

/** Numbers of the places, after the decks of the house. 21 to 32 and 35 to 44: landings of the stairs. */
export const DECK = 10, CASING = 11, FLAT = 12, GRATING = 13, TANK_TOP = 14, PASSAGE = 15, WALK_1 = 16, WALK_2 = 17, CASING_TOP = 18, STEERING = 19, THRUSTERS = 20, TUNNELS = 33, BOW_LOBBY = 34;
/** Heights of the floors. */
export const Y = { main: 33.2, flat: 22.1, grating: 9.4, tankTop: 2.3, passage: 27.1, walk1: 40.2, walk2: 47.2, top: 54.6, steering: 18.1, thrusters: 8.05, tunnels: 2.5, lobby: 27.1 } as const;
/** The open deck rises to the forecastle. */
export const deckAt = (x: number) => { const t = Math.min(1, Math.max(0, (x - 364) / 10)); return Y.main + Math.max(0, 5.2 * t * t * (3 - 2 * t) - 1.3); };
/** The engine casing: a tall shaft over the engine room, with a door to the open deck on each side. */
export const CASE = { x0: 82, x1: 109, z: 17, in: 16.9, door: 84.2 } as const;
/** The engine room between its two bulkheads, and the tanks along its sides. */
export const ENGINE = { aft: 68, fore: 132, flat: 22.1, roof: 32.8, tanks: 22, tankFrom: 89, tankTo: 130 } as const;
/** Openings in the flat over the main engines, on both sides. */
export const WELL = { x0: 88.5, x1: 103, z0: 10.8, z1: 15.4 } as const;
/** The passages, one on each side, and the covered stairs that lead from them to the open deck. */
export const PASS = { x0: ENGINE.fore, x1: 268, z0: 26.4, z1: 29.6, roof: 32.3, door: 27.9, landing: 129, stairs: [24.45, 25.95], from: 258.4 } as const;
export const HATCH = { x0: 262.7, x1: 268.2, z0: 24.35, z1: 26.05, y1: 35.55, mid: 25.2 } as const;
/** The steering gear room between the stern and the after peak bulkhead, and the covered stairs that lead down to it from the after mooring deck. */
export const STEER = { x0: 1, x1: 21.9, z: 16.5, roof: 24.3, house: { x0: 7.55, x1: 13.35, z: 1.06, y1: 35.55 } } as const;
/** The bow thruster room between its two bulkheads: a floor beside the motors and one below the tunnels. Stairs lead up from it to a lobby
 * ahead of the collision bulkhead, high above the water, and from there to the open deck at the bow. */
export const BOW_ROOM = { x0: 336.1, x1: 361.9, roof: 13.9, tunnels: [342, 349.6], tunnelY: 6.5, tunnelR: 1.45, trunk: { x0: 356.25, x1: 361.9, z: 1.05, roof: 30 }, lobby: { x0: 362.1, x1: 367.03, z0: -5.2, z1: 3.7, roof: 32.3 }, house: { x0: 365.4, x1: 367.1, z0: -0.7, z1: 4.8, y1: 35.55 }, mid: 366.25 } as const;
/** Stores on the open deck, as [x0, x1, z0, z1]. */
export const STORES = { 'r-co2': [101.6, 108.4, -21.9, -17.2], 'r-gas': [101.6, 104.8, 17.2, 21.9], 'r-paint': [105.2, 108.4, 17.2, 21.9] } as const;

type Rect = [x0: number, x1: number, z0: number, z1: number];
const inside = (r: Rect, x: number, z: number) => x >= r[0] && x <= r[1] && z >= r[2] && z <= r[3];
const sides = [-1, 1] as const;
/** The same rectangle on one side of the ship: `z0` is the edge nearer to the middle. */
export const at = (d: number, x0: number, x1: number, z0: number, z1: number): Rect => d > 0 ? [x0, x1, z0, z1] : [x0, x1, -z1, -z0];

/** Gratings inside the casing at the height of the deck. The ventilation fan stands on the starboard one. */
export const CASING_FLOOR: Rect[] = [...sides.flatMap((d) => [at(d, 82.12, 83.2, 14.1, CASE.in), at(d, 83.2, d > 0 ? 104.5 : 88.4, 16, CASE.in)]), at(1, 103, 104.5, 11.2, 16), at(1, 97.6, 104.5, 5.2, 11.2)];
/** Gratings half-way up both main engines. */
export const GRATINGS: Rect[] = [...sides.flatMap((d) => [at(d, 85.6, 102.6, 15, 16.1), at(d, 85.6, 102.6, 4.7, 5.8), at(d, 84.4, 85.6, 0, 18.9), at(d, 83.3, 84.4, 16.95, 18.9)])];

/** Stairs with an even number of flights, four unless `n` says otherwise, in two lanes side by side. */
export interface Tower { d: number; first: number; near: number; far: number; lanes: [number, number]; y0: number; y1: number; low: number; high: number; n?: number }
const WIDE = 0.8, DEEP = 0.95;
/** `near`: the end where they are entered at the bottom and at the top. Landings are numbered from `first`. */
export const TOWERS: Tower[] = sides.flatMap((d, i) => [
  { d, first: 21 + i * 3, near: 83.2, far: 86.4, lanes: [14.55, 15.5], y0: Y.flat, y1: Y.main, low: FLAT, high: CASING },
  { d, first: 27 + i * 3, near: 83.3, far: 79.9, lanes: [17.45, 18.4], y0: Y.grating, y1: Y.flat, low: GRATING, high: FLAT }
]);
/** The stairs down to the steering gear, and those down to the bow thrusters. */
export const STEER_TOWER: Tower = { d: 1, first: 35, near: 12, far: 8.6, lanes: [-0.475, 0.475], y0: Y.steering, y1: Y.main, low: STEERING, high: DECK, n: 6 };
export const BOW_TOWER: Tower = { d: 1, first: 40, near: 360.7, far: 357.3, lanes: [-0.475, 0.475], y0: Y.thrusters, y1: Y.lobby, low: THRUSTERS, high: BOW_LOBBY, n: 6 };
/** Landings of a stair, with their numbers and heights. */
export const landingsOf = (t: Tower) => Array.from({ length: (t.n ?? 4) - 1 }, (_, i) => ({ id: t.first + i, k: i + 1, y: t.y0 + (t.y1 - t.y0) * (i + 1) / (t.n ?? 4) }));
export const landingOf = (t: Tower, k: number): Rect => { const end = k % 2 ? t.far : t.near, out = k % 2 ? Math.sign(t.far - t.near) : -Math.sign(t.far - t.near); return at(t.d, Math.min(end, end + out * DEEP), Math.max(end, end + out * DEEP), t.lanes[0] - WIDE / 2 - 0.05, t.lanes[1] + WIDE / 2 + 0.05); };
export const flightsOf = (t: Tower): Flight[] => Array.from({ length: t.n ?? 4 }, (_, k) => { const h = (t.y1 - t.y0) / (t.n ?? 4), id = (n: number) => n === 0 ? t.low : n === (t.n ?? 4) ? t.high : t.first + n - 1; return { along: 'x', from: k % 2 ? t.far : t.near, to: k % 2 ? t.near : t.far, mid: t.d * t.lanes[k % 2], width: WIDE, y0: t.y0 + h * k, y1: t.y0 + h * (k + 1), low: id(k), high: id(k + 1) }; });
/** Hole that a stair needs in the floor above it. */
export const holeOf = (t: Tower): Rect => { const [a, b] = [Math.min(t.near, t.far), Math.max(t.near, t.far)], out = t.far > t.near ? [a, b + DEEP] : [a - DEEP, b]; return at(t.d, out[0], out[1], t.lanes[0] - WIDE / 2 - 0.05, t.lanes[1] + WIDE / 2 + 0.05); };

/** From the gratings to the tank top, from the flat to the passages, and from those up to the open deck. */
export const LOWER: Flight[] = sides.map((d) => ({ along: 'x', from: 78.15, to: 84.4, mid: d * 15.55, width: 0.9, y0: Y.tankTop, y1: Y.grating, low: TANK_TOP, high: GRATING }));
export const TO_PASSAGE: Flight[] = sides.map((d) => ({ along: 'x', from: 123.4, to: PASS.landing, mid: d * 27, width: 1, y0: Y.flat, y1: Y.passage, low: FLAT, high: PASSAGE }));
export const TO_DECK: Flight[] = sides.map((d) => ({ along: 'x', from: 259.9, to: 266.9, mid: d * HATCH.mid, width: 1.1, y0: Y.passage, y1: Y.main, low: PASSAGE, high: DECK }));
/** From the open deck at the bow to the lobby, and from the thruster motors to the floor below the tunnels. */
export const TO_BOW: Flight = { along: 'z', from: -3.5, to: 3.5, mid: BOW_ROOM.mid, width: 1.1, y0: Y.lobby, y1: Y.main, low: BOW_LOBBY, high: DECK };
export const TO_TUNNELS: Flight = { along: 'x', from: 357.4, to: 352, mid: 3.4, width: 0.9, y0: Y.tunnels, y1: Y.thrusters, low: TUNNELS, high: THRUSTERS };
/** Outside stairs on the after side of the casing. */
export const CASING_STAIRS: Flight[] = ([[Y.main, Y.walk1, DECK, WALK_1], [Y.walk1, Y.walk2, WALK_1, WALK_2], [Y.walk2, Y.top, WALK_2, CASING_TOP]] as const).map(([y0, y1, low, high], i) => ({ along: 'z', from: i % 2 ? 4.5 : -4.5, to: i % 2 ? -4.5 : 4.5, mid: i % 2 ? 78.915 : 80.005, width: 0.93, y0, y1, low, high }));
/** Floors of the walkways round the casing: behind it, along its sides, and the landing of the stairs. */
export const walkway = (n: number): Rect[] => { const d = n === WALK_2 ? -1 : 1; return n === CASING_TOP ? [[81.75, 109.35, -17.35, 17.35], at(d, 78.45, 81.75, 4.45, 5.7)] : [[80.7, CASE.x0, -18.2, 18.2], ...sides.map((s) => at(s, CASE.x0, CASE.x1 - 0.05, CASE.z, 18.2)), at(d, 78.45, 80.7, 4.45, 5.7)]; };
export const LADDERS: Ladder[] = sides.map((d) => ({ x: 103.05, z: d * 5.25, y0: Y.tankTop, y1: Y.grating, low: TANK_TOP, high: GRATING, foot: [103.55, d * 5.25], top: [102.2, d * 5.25] }));

/** Walls of the rooms on the flat. The doors stand in some of them; the partition between the switchboard rooms has open ways. */
export const FLAT_WALLS: Wall[] = (() => { const list: Wall[] = [], box = (x0: number, x1: number, z0: number, z1: number) => { for (const x of [x0, x1]) list.push({ along: 'z', at: x, a: z0, b: z1, thick: 0.1 }); for (const z of [z0, z1]) list.push({ along: 'x', at: z, a: x0, b: x1, thick: 0.1 }); }; box(87.4, 126.8, -9.4, 9.4); box(109.4, 118.6, -4.3, 4.3); box(92, 106, 20.6, 27.4); box(92, 106, -27.4, -20.6); list.push({ along: 'z', at: 107.4, a: -9.4, b: 9.4, thick: 0.1 }); return list; })();
export const FLAT_WAYS: [x: number, z: number, wide: number][] = sides.map((d) => [107.4, d * 4.6, 1.1]);
const ROOM = 'Engine room';
export const FLAT_DOORS: Door[] = [
  door(FLAT, 'steel', 'z', 87.4, 0, 'Switchboard rooms', { back: ROOM }), door(FLAT, 'steel', 'z', 126.8, 0, 'Switchboard rooms', { into: -1, back: ROOM }), ...sides.map((d) => door(FLAT, 'steel', 'x', d * 9.4, 103.5, 'Switchboard rooms', { into: -d as 1 | -1, back: ROOM })),
  door(FLAT, 'steel', 'z', 109.4, 2.3, 'Engine control room', { back: 'Switchboard rooms' }), ...[95, 103].map((x) => door(FLAT, 'steel', 'x', 20.6, x, 'Workshop', { back: ROOM })), ...[93.6, 104.4].map((x) => door(FLAT, 'steel', 'x', -20.6, x, 'Spare parts store', { into: -1, back: ROOM }))
];
export const CASE_DOORS: Door[] = sides.map((d) => door(CASING, 'outside', 'x', d * (CASE.z - 0.05), CASE.door, 'Open deck', { into: d, back: ROOM }));
export const PASS_DOORS: Door[] = sides.map((d) => door(PASSAGE, 'steel', 'z', PASS.x0, d * PASS.door, d < 0 ? 'Port passage' : 'Starboard passage', { back: ROOM }));
export const HATCH_DOORS: Door[] = sides.map((d) => door(DECK, 'outside', 'z', HATCH.x1 - 0.05, d * HATCH.mid, 'Open deck', { into: 1, back: 'Passage to the engine room' }));
/** Doors of the covered stairs at the stern and at the bow, and the one in the collision bulkhead. */
export const STEER_DOOR = door(DECK, 'outside', 'z', STEER.house.x1 - 0.05, 0, 'Open deck', { into: 1, back: 'Steering gear room' }), BOW_DOOR = door(DECK, 'outside', 'x', BOW_ROOM.house.z1 - 0.05, BOW_ROOM.mid, 'Open deck', { into: 1, back: 'Bow thruster room' });
export const LOBBY_DOOR = door(BOW_LOBBY, 'steel', 'z', 362, 0, 'Way to the open deck', { into: 1, back: 'Bow thruster room' });
export const STORE_DOORS: Door[] = ([['r-co2', 102.8, 'CO₂ room'], ['r-gas', 103.2, 'Gas bottle store'], ['r-paint', 106.8, 'Paint store']] as const).map(([id, x, name]) => { const d = STORES[id][2] < 0 ? -1 : 1; return door(DECK, 'outside', 'x', d * 21.95, x, 'Open deck', { into: d as 1 | -1, back: name }); });

const inCase = (x: number, z: number) => x > CASE.x0 && x < CASE.x1 && Math.abs(z) < CASE.z;
const area = (id: number, y: number, has: Area['has']): Area => ({ id, has, floor: () => y });
/** Everything together, for the person who walks (see walk.ts). */
export const PLACES: Places = {
  areas: [
    area(CASING, Y.main, inCase), { id: DECK, has: (x, z) => x > -3 && x < 404 && Math.abs(z) < 31 && !inCase(x, z), floor: deckAt },
    area(FLAT, Y.flat, (x) => x > ENGINE.aft && x < ENGINE.fore), area(TANK_TOP, Y.tankTop, (x) => x > ENGINE.aft && x < ENGINE.fore), area(GRATING, Y.grating, (x, z) => GRATINGS.some((r) => inside(r, x, z))),
    area(PASSAGE, Y.passage, (x, z) => x > PASS.landing && x < PASS.x1 + 0.3 && Math.abs(z) > 24 && Math.abs(z) < 30), ...[...TOWERS, STEER_TOWER, BOW_TOWER].flatMap((t) => landingsOf(t).map(({ id, k, y }) => area(id, y, (x, z) => inside(landingOf(t, k), x, z)))),
    area(STEERING, Y.steering, (x, z) => x > STEER.x0 && x < STEER.x1 && Math.abs(z) < STEER.z), ...([[THRUSTERS, Y.thrusters], [TUNNELS, Y.tunnels]] as const).map(([id, y]) => area(id, y, (x) => x > BOW_ROOM.x0 && x < BOW_ROOM.x1)),
    area(BOW_LOBBY, Y.lobby, (x, z) => x > BOW_TOWER.near - 0.05 && x < BOW_ROOM.lobby.x1 && z > BOW_ROOM.lobby.z0 && z < BOW_ROOM.lobby.z1),
    ...([[WALK_1, Y.walk1], [WALK_2, Y.walk2], [CASING_TOP, Y.top]] as const).map(([id, y]) => area(id, y, (x, z) => walkway(id).some((r) => inside(r, x, z))))
  ],
  flights: [...HOUSE_STAIRS, ...TOWERS.flatMap(flightsOf), ...LOWER, ...TO_PASSAGE, ...TO_DECK, ...CASING_STAIRS, ...flightsOf(STEER_TOWER), ...flightsOf(BOW_TOWER), TO_BOW, TO_TUNNELS],
  ladders: LADDERS,
  doors: new Map([[DECK, [...CASE_DOORS, ...HATCH_DOORS, ...STORE_DOORS, STEER_DOOR, BOW_DOOR]], [CASING, CASE_DOORS], [FLAT, FLAT_DOORS], [PASSAGE, PASS_DOORS], [BOW_LOBBY, [LOBBY_DOOR]]])
};
/** Places that are drawn together: the decks of the house, the open deck, the engine room with the casing and the passages, and the two rooms at the ends. */
export const isOutdoors = (n: number) => n === DECK || n >= WALK_1 && n <= CASING_TOP;
export const isBelow = (n: number) => n >= CASING && !isOutdoors(n);
/** Number under which a place is drawn. */
export const drawnAs = (n: number) => n <= DECK ? n : isOutdoors(n) ? DECK : n === STEERING || n >= 35 && n <= 39 ? STEERING : n === THRUSTERS || n === TUNNELS || n === BOW_LOBBY || n >= 40 && n <= 44 ? THRUSTERS : CASING;
export const flightsAt = (n: number) => PLACES.flights.filter((f) => f.low === n || f.high === n);

/** What the place is called where somebody stands. */
export function placeName(n: number, x: number, z: number): { deck: string; room: string; id?: string } {
  const side = z < 0 ? 'port' : 'starboard';
  if (n === DECK) {
    for (const [id, r] of Object.entries(STORES)) if (inside(r as unknown as Rect, x, z)) return { deck: 'Open deck', room: id === 'r-co2' ? 'CO₂ room' : id === 'r-gas' ? 'Gas bottle store' : 'Paint store', id };
    if (x > HATCH.x0 && x < HATCH.x1 && Math.abs(z) > HATCH.z0 && Math.abs(z) < HATCH.z1) return { deck: 'Open deck', room: 'Stairs to the passage' };
    if (x > STEER.house.x0 && x < STEER.house.x1 && Math.abs(z) < STEER.house.z) return { deck: 'Open deck', room: 'Stairs to the steering gear' }; if (x > BOW_ROOM.house.x0 && x < BOW_ROOM.house.x1 && z > BOW_ROOM.house.z0 && z < BOW_ROOM.house.z1) return { deck: 'Open deck', room: 'Stairs to the bow thrusters' };
    return { deck: 'Open deck', room: x > 366 ? 'Forecastle' : x < 18 ? 'After mooring deck' : Math.abs(z) > 26 ? `${side} side` : x > 258 && x < 292 ? 'Beside the house' : x > 74 && x < 113 ? 'Beside the engine casing' : 'Between the containers' };
  }
  if (n === WALK_1 || n === WALK_2) return { deck: 'Engine casing', room: 'Outside walkway' }; if (n === CASING_TOP) return { deck: 'Engine casing', room: 'Top, below the funnels' };
  if (n === CASING) return { deck: 'Engine room', room: z > 0 && x > 97 && z < 11.5 ? 'Ventilation fan' : 'Upper platform' };
  if (n === FLAT) { const id = Math.abs(z) < 4.3 && x > 109.4 && x < 118.6 ? 'r-ecr' : Math.abs(z) < 9.4 && x > 87.4 && x < 126.8 ? 'r-boards' : x > 92 && x < 106 && Math.abs(z) > 20.6 && Math.abs(z) < 27.4 ? (z > 0 ? 'r-workshop' : 'r-spares') : undefined; return { deck: 'Engine room', room: id === 'r-ecr' ? 'Control room' : id === 'r-boards' ? 'Main switchboard rooms' : id === 'r-workshop' ? 'Workshop' : id ? 'Spare parts store' : 'Upper floor', id }; }
  if (n === GRATING) return { deck: 'Engine room', room: 'Walkways along the engines' }; if (n === TANK_TOP) return { deck: 'Engine room', room: 'Lowest floor' };
  if (n === PASSAGE) return x < PASS.x0 ? { deck: 'Engine room', room: 'Way to the passage' } : { deck: 'Below deck', room: `${side} passage` };
  if (n === STEERING) return { deck: 'Stern', room: 'Steering gear room' }; if (n === THRUSTERS) return { deck: 'Bow', room: 'Bow thruster room', id: 'r-thrusters' }; if (n === TUNNELS) return { deck: 'Bow', room: 'Below the thruster tunnels', id: 'r-thrusters' };
  if (n === BOW_LOBBY) return { deck: 'Bow', room: 'Stairs to the bow thrusters' };
  return { deck: drawnAs(n) === STEERING ? 'Stern' : drawnAs(n) === THRUSTERS ? 'Bow' : 'Engine room', room: 'Stairs' };
}
/** Decks of the house whose stairs outside lead here. */
export const houseFloor = deckFloor;
