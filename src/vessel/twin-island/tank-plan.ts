// Where every tank and its pipes lie. Metres: x from the stern, y above the keel, z port(-) to starboard(+).
// Shapes come from the hull itself, so capacities are those of the steel that is drawn.
import { hull } from './ship';

type P3 = [number, number, number];
export interface TankShape {
  /** Which side it lies on; 0 = right across the ship. */
  side: -1 | 0 | 1;
  x: [number, number]; y: [number, number];
  /** Distance from the centreline to the inboard and (at most) the outboard face. The outboard face never comes closer to the shell than `gap`. */
  z: [number, number]; gap?: number;
  /** A ballast tank that turns up the ship's side: above this height it is only the double hull. */
  step?: number;
}
const WING = 26.5, DOUBLE_HULL = 2.6, TANK_TOP = 2.2;
const both = (id: string, s: Omit<TankShape, 'side'>): [string, TankShape][] => [[`${id}P`, { side: -1, ...s }], [`${id}S`, { side: 1, ...s }]];
const wrap = (x0: number, x1: number) => ({ x: [x0, x1] as [number, number], y: [0.35, 27] as [number, number], z: [1.7, 99] as [number, number], step: TANK_TOP });

export const TANK_SHAPES: Record<string, TankShape> = Object.fromEntries([
  ['forePeak', { side: 0, x: [363, 379], y: [2, 22], z: [0, 99] }],
  ...both('wbt1', wrap(290.6, 335.4)), ...both('wbt2', wrap(262.6, 289.4)), ...both('wbt3', wrap(218.6, 261.4)),
  ...both('wbt4', wrap(175.6, 217.4)), ...both('wbt5', wrap(132.6, 174.4)),
  ...both('wbt6', { x: [36, 67.4], y: [9, 27], z: [20, 99], step: 9 }),
  ['aftPeak', { side: 0, x: [12.6, 21.4], y: [12.5, 17.5], z: [0, 99] }],
  // Fuel under the forward island and at the engine room sides, always behind a double hull
  ...both('fo1', { x: [276.6, 289.3], y: [2.6, 24], z: [12, 26.1], gap: 2.8 }), ...both('fo2', { x: [262.7, 275.8], y: [2.6, 24], z: [12, 26.1], gap: 2.8 }),
  ['foSettling', { side: -1, x: [103, 109], y: [8, 20], z: [22, 27.2] }], ['foService', { side: -1, x: [110, 116], y: [8, 20], z: [22, 27.2] }],
  ['doService', { side: -1, x: [117, 122], y: [8, 20], z: [22, 27.2] }], ['doStorage', { side: 1, x: [110, 130], y: [6.2, 20], z: [22, 27.2] }],
  ['egTank', { side: -1, x: [277.6, 279], y: [34.6, 35.8], z: [14.9, 17] }],
  ['loStorage', { side: 1, x: [97, 104], y: [8, 20], z: [22, 27.2] }], ['cylOil', { side: 1, x: [89, 96], y: [8, 20], z: [22, 27.2] }],
  ...both('loSump', { x: [88, 100], y: [0.6, 1.95], z: [7.4, 13.4] }),
  ...both('fw', { x: [24, 34], y: [19, 25], z: [20.5, 27] }),
  ['bilgeWell', { side: 1, x: [82, 87], y: [0.7, 1.95], z: [2.2, 8.2] }], ['bilgeHolding', { side: 1, x: [114.4, 130], y: [0.6, 1.95], z: [2.2, 14] }],
  ['sludge', { side: -1, x: [103.5, 111.6], y: [0.6, 1.95], z: [2.2, 10] }]
] as [string, TankShape][]);

export const tankFloor = (t: TankShape, x: number) => Math.max(t.y[0], hull.bottom(x) + 0.4);
/** Distance from the centreline to both faces at (x, y). */
export function tankWalls(t: TankShape, x: number, y: number): [number, number] {
  // Above the main deck a tank stands free of the shell
  const shell = y > hull.D ? 99 : hull.halfBreadth(x, y), inner = t.step !== undefined && y >= t.step ? Math.max(t.z[0], Math.min(WING, shell - DOUBLE_HULL)) : t.z[0];
  return [inner, Math.max(inner + 0.05, Math.min(t.z[1], shell - (t.gap ?? 0.35)))];
}
export function insideTank(t: TankShape, [x, y, z]: P3): boolean {
  if (x < t.x[0] || x > t.x[1] || y < tankFloor(t, x) || y > t.y[1]) return false;
  const [a, b] = tankWalls(t, x, y), d = t.side ? z * t.side : Math.abs(z); return d >= a && d <= b;
}

/** Volume below a height, in m³, and the height for a volume. */
export interface Sounding { capacity: number; height(volume: number): number }
export const SOUNDINGS: Record<string, Sounding> = Object.fromEntries(Object.entries(TANK_SHAPES).map(([id, t]) => {
  const NX = 16, NY = 60, table = [0], low = Math.min(...Array.from({ length: NX }, (_, i) => tankFloor(t, t.x[0] + (i + 0.5) / NX * (t.x[1] - t.x[0]))));
  const dx = (t.x[1] - t.x[0]) / NX, dy = (t.y[1] - low) / NY;
  for (let j = 0; j < NY; j++) {
    let area = 0; const y = low + (j + 0.5) * dy;
    for (let i = 0; i < NX; i++) { const x = t.x[0] + (i + 0.5) * dx; if (y > tankFloor(t, x)) { const [a, b] = tankWalls(t, x, y); area += (b - a) * (t.side ? 1 : 2) * dx; } }
    table.push(table[j] + area * dy * 0.98); // 2 % of the space is frames
  }
  return [id, {
    capacity: table[NY],
    height(v: number) { let j = 1; while (j < NY && table[j] < v) j++; return low + (j - 1 + Math.max(0, Math.min(1, (v - table[j - 1]) / Math.max(1e-9, table[j] - table[j - 1])))) * dy; }
  }];
}));

export type PipeService = 'ballast' | 'fuel' | 'diesel' | 'lube' | 'water' | 'waste';
/** `ends`: the machines and tanks it connects, which it may touch. The flow with the same id animates it, in the order of the points. */
export interface Pipe { id: string; service: PipeService; r: number; path: P3[]; ends: string[] }
const pipe = (id: string, service: PipeService, r: number, ends: string[], ...path: P3[]): Pipe => ({ id, service, r, ends, path });

const mirror = ([x, y, z]: P3): P3 => [x, y, -z];
function pipes(): Pipe[] {
  const out: Pipe[] = [
    // Sea water: sea chest, ballast pump, mains in the pipe duct along the keel
    pipe('sea', 'ballast', 0.3, ['ballast'], [112.8, 3.6, 29.4], [112.8, 3.6, 20]),
    pipe('main', 'ballast', 0.3, ['ballast'], [112.8, 2.75, 19.3], [112.8, 2.75, 17.6], [112.8, 1.2, 17.6], [112.8, 1.2, 0]),
    pipe('mainP', 'ballast', 0.28, ['forePeak'], [112.8, 1.2, 0], [112.8, 1.2, -0.95], [364.5, 1.2, -0.95], [364.5, 4, -0.95]),
    pipe('mainS', 'ballast', 0.28, [], [112.8, 1.2, 0], [112.8, 1.2, 0.95], [292.4, 1.2, 0.95]),
    pipe('mainAft', 'ballast', 0.28, ['aftPeak'], [112.8, 1.2, 0], [81, 1.2, 0], [81, 6.2, 0], [57, 6.2, 0], [57, 13.6, 0], [20.5, 13.6, 0]),
    ...['cooling1', 'cooling2'].map((id, i) => { const s = i ? 1 : -1; return pipe(`sea_${id}`, 'ballast', 0.24, [id], [108, 3.1, s * 29.2], [108, 3.1, s * 19.9]); }),
    // Fuel: storage, settling tank, purifier, service tank, booster unit, engines
    pipe('transfer', 'fuel', 0.17, ['foSettling'], [278.2, 1.75, 0], [110.4, 1.75, 0], [110.4, 2.65, 0], [110.4, 2.65, -21.2], [106, 2.65, -21.2], [106, 9, -21.2], [106, 9, -22.6]),
    pipe('toPurifier', 'fuel', 0.14, ['foSettling', 'purifier'], [108.2, 9, -22.6], [108.2, 9, -21.4], [108.2, 5.2, -21.4], [112.8, 5.2, -21.4], [112.8, 5.2, -19.8], [112.8, 4.2, -19.8]),
    pipe('purified', 'fuel', 0.14, ['purifier', 'foService'], [114.4, 4.2, -19.8], [114.4, 9, -19.8], [114.4, 9, -22.6]),
    pipe('foOut', 'fuel', 0.14, ['foService'], [111.4, 8.7, -22.6], [111.4, 8.7, -21.4], [111.4, 6.6, -21.4]),
    pipe('service', 'fuel', 0.16, ['fuelPump'], [111.4, 6.6, -21.4], [102.4, 6.6, -21.4], [102.4, 6.6, 0], [88.1, 6.6, 0], [88.1, 6.6, 2.4], [88.1, 2.9, 2.4]),
    pipe('booster', 'fuel', 0.14, ['fuelPump'], [88.9, 2.9, 2.4], [88.9, 7.6, 2.4], [88.9, 7.6, 0]),
    pipe('toEngineP', 'fuel', 0.13, ['mainEngine'], [88.9, 7.6, 0], [88.9, 7.6, -7.4]), pipe('toEngineS', 'fuel', 0.13, ['mainEngine2'], [88.9, 7.6, 2.4], [88.9, 7.6, 7.4]),
    pipe('toDg', 'fuel', 0.12, [], [88.9, 7.6, 0], [118, 7.6, 0]),
    ...['dg2', 'dg1', 'dg3', 'dg4'].map((id) => { const z = { dg1: -5.2, dg2: -12, dg3: 5.2, dg4: 12 }[id]!; return pipe(`to_${id}`, 'fuel', 0.1, [id], [118, 7.6, 0], [118, 7.6, z], [118, 4.4, z]); }),
    pipe('toBoiler', 'fuel', 0.1, ['boiler'], [102.4, 6.6, 0], [102.4, 6.6, 17.6], [102.4, 20.9, 17.6], [91.2, 20.9, 17.6], [91.2, 22.6, 17.6]),
    // Diesel
    pipe('doTransfer', 'diesel', 0.13, ['doStorage', 'doService'], [111.6, 7, 22.6], [111.6, 7, 21.3], [111.6, 5.7, 21.3], [111.6, 5.7, -20.9], [119.5, 5.7, -20.9], [119.5, 9.4, -20.9], [119.5, 9.4, -22.6]),
    pipe('doOut', 'diesel', 0.13, ['doService'], [117.8, 8.7, -22.6], [117.8, 8.7, -21.4], [117.8, 6.6, -21.4], [111.4, 6.6, -21.4]),
    // Lubricating oil
    pipe('loFill', 'lube', 0.1, ['loStorage', 'loSumpS'], [101.9, 8.7, 22.6], [101.9, 8.7, 21.3], [101.9, 2.65, 21.3], [101.9, 2.65, 13], [101.9, 1.3, 13], [99.4, 1.3, 13]),
    pipe('cylOil', 'lube', 0.1, ['cylOil', 'mainEngine', 'mainEngine2'], [94, 8.7, 22.6], [94, 8.7, 21], [94, 17, 21], [94, 17, -10.4], [94, 15, -10.4]),
    // Bilge and sludge
    pipe('bilgeSuction', 'waste', 0.13, ['bilgeWell', 'bilge'], [85.6, 0.95, 3], [85.6, 0.95, 1.55], [113.7, 0.95, 1.55], [113.7, 0.95, 17.3], [113.7, 2.6, 17.3], [116.8, 2.6, 17.3], [116.8, 2.6, 19.5]),
    pipe('bilgeOut', 'waste', 0.13, ['bilge', 'bilgeHolding'], [117.6, 2.6, 19.5], [117.6, 2.6, 16.4], [117.6, 1.3, 16.4], [117.6, 1.3, 13]),
    pipe('overboard', 'waste', 0.13, ['bilge'], [117.2, 2.8, 19.8], [117.2, 5, 19.8], [117.2, 5, 29.9]),
    pipe('sludgeOut', 'waste', 0.1, ['purifier', 'sludge'], [112.4, 2.7, -19], [112.4, 2.7, -17], [112.4, 1.2, -17], [110, 1.2, -17], [110, 1.2, -9.4]),
    // Fresh water to the accommodation
    pipe('fwCross', 'water', 0.12, ['fwP', 'fwS'], [32, 24.4, -21.5], [32, 25.9, -21.5], [32, 25.9, 21.5], [32, 24.4, 21.5]),
    pipe('fwSupply', 'water', 0.12, ['fwS'], [33, 24.4, 24], [33, 27.6, 24], [272, 27.6, 24], [272, 27.6, 22], [272, 33.6, 22])
  ];
  // The main engines' oil pumps draw from the sump under each engine
  for (const s of [-1, 1]) {
    const pump = `lubePump${s < 0 ? 1 : 2}`, sump = `loSump${s < 0 ? 'P' : 'S'}`, at = (x: number, y: number, z: number): P3 => [x, y, s * z];
    out.push(pipe(`lo_${pump}`, 'lube', 0.12, [pump, sump], at(98.8, 1.3, 8), at(98.8, 1.3, 3.4), at(98.8, 2.8, 3.4), at(98.8, 2.8, 2.6)), pipe(`loUp_${pump}`, 'lube', 0.12, [pump, s < 0 ? 'mainEngine' : 'mainEngine2'], at(99.8, 3, 2.6), at(99.8, 5, 2.6), at(99.8, 5, 7.2)));
  }
  // Ballast branches end in a bellmouth at the aft end of each tank; fuel branches leave from the tank bottoms through the pump room
  for (const n of [1, 2, 3, 4, 5]) { const x = TANK_SHAPES[`wbt${n}P`].x[0] + 1.8, p: P3[] = [[x, 1.2, 0.95], [x, 1.2, 4.5]]; out.push(pipe(`wbt${n}S`, 'ballast', 0.22, [`wbt${n}S`], ...p), pipe(`wbt${n}P`, 'ballast', 0.22, [`wbt${n}P`], ...p.map(mirror))); }
  { const p: P3[] = [[52, 13.6, 0], [52, 13.6, 27.6]]; out.push(pipe('wbt6S', 'ballast', 0.22, ['wbt6S'], ...p), pipe('wbt6P', 'ballast', 0.22, ['wbt6P'], ...p.map(mirror))); }
  for (const [n, x] of [[1, 278.2], [2, 264.2]]) { const p: P3[] = [[x, 3.2, 13], [x, 3.2, 0], [x, 1.75, 0]]; out.push(pipe(`fo${n}S`, 'fuel', 0.15, [`fo${n}S`], ...p), pipe(`fo${n}P`, 'fuel', 0.15, [`fo${n}P`], ...p.map(mirror))); }
  return out;
}
export const PIPES = pipes();

/** Air pipes: from the top of each tank up the ship's side to a vent head on deck. */
export const VENTS: { id: string; path: P3[] }[] = Object.entries(TANK_SHAPES).filter(([id, t]) => t.y[1] > 12 && id !== 'egTank').map(([id, t]) => {
  const x = t.x[0] + (t.x[1] - t.x[0]) * 0.72, s = t.side || 1, top = hull.D + Math.max(0, hull.riseAt(x) - 1.3) + 0.9, out = hull.halfBreadth(x, hull.D) - 0.95;
  const [a, b] = tankWalls(t, x, t.y[1]), z = t.side ? Math.min(b - 0.4, out) : (a + b) * 0.6, up = t.side && t.y[1] < 26 ? out : z;
  return { id, path: [[x, t.y[1] - 0.05, s * z], [x, t.y[1] + 1, s * z], ...(up === z ? [] : [[x, t.y[1] + 1, s * up]]), [x, top, s * up]] as P3[] };
});
