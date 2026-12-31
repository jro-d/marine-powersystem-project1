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
const wrap = (x0: number, x1: number, top = 27) => ({ x: [x0, x1] as [number, number], y: [0.35, top] as [number, number], z: [1.7, 99] as [number, number], step: TANK_TOP });

export const TANK_SHAPES: Record<string, TankShape> = Object.fromEntries([
  ['forePeak', { side: 0, x: [367.8, 379], y: [2, 22], z: [0, 99] }],
  ...both('bowBallast', { x: [336.4, 355.6], y: [14.4, 26.6], z: [6, 99] }),
  // One pair for every cargo hold and one below the house, each between two bulkheads
  ...both('wbt1', wrap(321.5, 335.4)), ...both('wbt2', wrap(290.6, 320.3)), ...both('wbtH', wrap(262.6, 289.4)), ...both('wbt3', wrap(244.7, 261.4)),
  ...both('wbt4', wrap(215.5, 243.5)), ...both('wbt5', wrap(186.3, 214.3, 14.4)), ...both('wbt6', wrap(157.1, 185.1)), ...both('wbt7', wrap(127.9, 155.9)),
  ...both('wbt8', { x: [61.1, 74.5], y: [9, 27], z: [20, 99], step: 9 }), ...both('wbt9', { x: [36, 59.9], y: [9, 27], z: [20, 99], step: 9 }),
  // Above ballast tank 5, in the ship's sides
  ...both('heel', { x: [186.3, 214.3], y: [15, 27], z: [26.5, 99] }),
  ['aftPeak', { side: 0, x: [12.6, 21.4], y: [12.5, 17.5], z: [0, 99] }],
  // Fuel under the forward island and at the engine room sides, always behind a double hull. No fuel tank may hold more than 2,500 m³
  ...([[1, 283.1, 289.3], [2, 276.6, 282.8], [3, 269.4, 275.8], [4, 262.7, 269.1]] as const).flatMap(([n, a, b]) => both(`fo${n}`, { x: [a, b], y: [2.6, 24], z: [12, 26.1], gap: 2.8 })),
  ['foSettling', { side: -1, x: [103, 109], y: [8, 20], z: [22, 27.2] }], ['foService', { side: -1, x: [110, 116], y: [8, 20], z: [22, 27.2] }],
  ['doService', { side: -1, x: [117, 122], y: [8, 20], z: [22, 27.2] }], ['doStorage', { side: 1, x: [110, 126.6], y: [6.2, 20], z: [22, 27.2] }],
  // Two settling and two service tanks for each fuel, so that one can rest or be cleaned while the other is in use
  ['foSettling2', { side: -1, x: [96, 102], y: [8, 20], z: [22, 27.2] }], ['foService2', { side: -1, x: [89.4, 95], y: [8, 20], z: [22, 27.2] }], ['doService2', { side: -1, x: [122.7, 126.6], y: [8, 20], z: [22, 27.2] }],
  ['foOverflow', { side: -1, x: [114.4, 126.6], y: [0.6, 1.95], z: [2.2, 17] }],
  ['egTank', { side: -1, x: [277.6, 279], y: [34.6, 35.8], z: [14.9, 17] }],
  ['loStorage', { side: 1, x: [97, 104], y: [8, 20], z: [22, 27.2] }], ['cylOil', { side: 1, x: [89, 96], y: [8, 20], z: [22, 27.2] }],
  ['usedOil', { side: 1, x: [104.7, 109.3], y: [8, 20], z: [22, 27.2] }], ['loDrain', { side: 1, x: [103, 109], y: [0.6, 1.95], z: [2.6, 9] }],
  // Cooling water and boiler water. The three high ones stand free on the fifth floor of the engine room
  ['cwDrain', { side: -1, x: [82, 87], y: [0.7, 1.95], z: [2.2, 7.2] }], ['cwExpansion', { side: 1, x: [104.7, 107.3], y: [29, 31], z: [16.8, 19.4] }],
  ['feedWater', { side: -1, x: [82, 87.4], y: [27.4, 30.2], z: [21.2, 26.8] }], ['hotWell', { side: 1, x: [83, 87], y: [27.6, 29.4], z: [19.6, 22] }],
  ...both('loSump', { x: [88, 100], y: [0.6, 1.95], z: [7.4, 13.4] }),
  ...both('fw', { x: [22.6, 30.7], y: [19.5, 26.5], z: [12, 19.5] }),
  ['bilgeWell', { side: 1, x: [82, 87], y: [0.7, 1.95], z: [2.2, 8.2] }], ['bilgeHolding', { side: 1, x: [114.4, 126.6], y: [0.6, 1.95], z: [2.2, 17] }],
  ['sludge', { side: -1, x: [103.5, 111.6], y: [0.6, 1.95], z: [2.2, 10] }],
  // Between the fuel tanks, and free-standing beside the steering gears
  ['sewage', { side: -1, x: [285.4, 289.2], y: [15.7, 20.6], z: [4.6, 11.6] }], ['grey', { side: 1, x: [285.4, 289.2], y: [15.7, 20.6], z: [4.6, 11.6] }],
  ...both('steerOil', { x: [14.7, 16.1], y: [18.9, 20.9], z: [14, 15.4] })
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

export type PipeService = 'ballast' | 'fuel' | 'diesel' | 'lube' | 'water' | 'waste' | 'sewage';
/** `ends`: the machines and tanks it connects, which it may touch. The flow with the same id animates it, in the order of the points. */
export interface Pipe { id: string; service: PipeService; r: number; path: P3[]; ends: string[] }
const pipe = (id: string, service: PipeService, r: number, ends: string[], ...path: P3[]): Pipe => ({ id, service, r, ends, path });

const mirror = ([x, y, z]: P3): P3 => [x, y, -z];
function pipes(): Pipe[] {
  const out: Pipe[] = [
    // Sea water: sea chest, ballast pump, mains in the pipe duct along the keel
    pipe('sea', 'ballast', 0.3, ['ballast'], [112.8, 3.6, 29.4], [112.8, 3.6, 20]),
    pipe('main', 'ballast', 0.3, ['ballast'], [112.8, 2.75, 19.3], [112.8, 2.75, 17.6], [112.8, 1.2, 17.6], [112.8, 1.2, 0]),
    pipe('mainP', 'ballast', 0.28, ['forePeak'], [112.8, 1.2, 0], [112.8, 1.2, -0.95], [358, 1.2, -0.95], [358, 4, -0.95], [369.5, 4, -0.95]),
    pipe('mainS', 'ballast', 0.28, [], [112.8, 1.2, 0], [112.8, 1.2, 0.95], [337.4, 1.2, 0.95]),
    pipe('mainAft', 'ballast', 0.28, ['aftPeak'], [112.8, 1.2, 0], [81, 1.2, 0], [81, 6.5, 0], [46, 6.5, 0], [46, 9.4, 0], [29.5, 9.4, 0], [29.5, 13.6, 0], [20.5, 13.6, 0]), // below the floors of the after holds
    // From one side of the ship to the other, along the bulkhead behind hold 5
    pipe('heelCross', 'ballast', 0.2, ['heelP', 'heelS'], [186.5, 15.6, -26.9], [186.5, 15.6, 26.9]),
    ...['cooling1', 'cooling2'].map((id, i) => { const s = i ? 1 : -1; return pipe(`sea_${id}`, 'ballast', 0.24, [id], [108, 3.1, s * 29.2], [108, 3.1, s * 19.9]); }),
    // Fuel: storage, settling tank, purifier, service tank, booster unit, engines
    pipe('transfer', 'fuel', 0.17, ['foSettling'], [284.6, 1.75, 0], [110.4, 1.75, 0], [110.4, 2.65, 0], [110.4, 2.65, -21.2], [106, 2.65, -21.2], [106, 9, -21.2], [106, 9, -22.6]),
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
    pipe('doTransfer', 'diesel', 0.13, ['doStorage', 'doService'], [111.6, 7, 22.6], [111.6, 7, 21.3], [111.6, 5.7, 21.3], [111.6, 5.7, -20.9], [119.5, 5.7, -20.9], [119.5, 9, -20.9], [119.5, 9, -22.6]),
    pipe('doOut', 'diesel', 0.13, ['doService'], [117.8, 8.7, -22.6], [117.8, 8.7, -21.4], [117.8, 6.6, -21.4], [111.4, 6.6, -21.4]),
    // Lubricating oil
    pipe('loFill', 'lube', 0.1, ['loStorage', 'loSumpS'], [101.9, 8.7, 22.6], [101.9, 8.7, 21.3], [101.9, 2.65, 21.3], [101.9, 2.65, 13], [101.9, 1.3, 13], [99.4, 1.3, 13]),
    pipe('cylOil', 'lube', 0.1, ['cylOil', 'mainEngine', 'mainEngine2'], [94, 8.7, 22.6], [94, 8.7, 21], [94, 14.9, 21], [94, 14.9, -10.4], [94, 14.6, -10.4]),
    // Bilge and sludge
    pipe('bilgeSuction', 'waste', 0.13, ['bilgeWell', 'bilge'], [85.6, 0.95, 3], [85.6, 0.95, 1.55], [113.7, 0.95, 1.55], [113.7, 0.95, 17.3], [113.7, 2.6, 17.3], [116.8, 2.6, 17.3], [116.8, 2.6, 19.5]),
    pipe('bilgeOut', 'waste', 0.13, ['bilge', 'bilgeHolding'], [117.6, 2.6, 19.5], [117.6, 2.6, 16.4], [117.6, 1.3, 16.4], [117.6, 1.3, 13]),
    pipe('overboard', 'waste', 0.13, ['bilge'], [117.2, 2.8, 19.8], [117.2, 5, 19.8], [117.2, 5, 29.9]),
    pipe('sludgeOut', 'waste', 0.1, ['purifier', 'sludge'], [112.4, 2.7, -19], [112.4, 2.7, -17], [112.4, 1.2, -17], [110, 1.2, -17], [110, 1.2, -9.4]),
    // Fresh water to the accommodation
    pipe('fwCross', 'water', 0.12, ['fwP', 'fwS'], [27, 25.9, -14], [27, 27.6, -14], [27, 27.6, 14], [27, 25.9, 14]),
    pipe('fwSupply', 'water', 0.12, ['fwS'], [30, 25.9, 18], [30, 26.75, 18], [30, 26.75, 25.75], [272, 26.75, 25.75], [272, 26.75, 22], [272, 33.6, 22]),
    // The second settling and service tanks, and the tank that catches fuel when another one is filled too far
    pipe('transfer2', 'fuel', 0.17, ['foSettling2'], [106, 2.65, -21.2], [97, 2.65, -21.2], [97, 9, -21.2], [97, 9, -22.6]),
    pipe('toPurifier2', 'fuel', 0.14, ['foSettling2'], [101, 9, -22.6], [101, 9, -21.72], [101, 5.2, -21.72], [108.2, 5.2, -21.72], [108.2, 5.2, -21.4]),
    pipe('purified2', 'fuel', 0.14, ['foService2'], [114.4, 9, -19.8], [92, 9, -19.8], [92, 9, -22.6]),
    pipe('foOut2', 'fuel', 0.14, ['foService2'], [90.5, 8.7, -22.6], [90.5, 8.7, -20.7], [90.5, 6.6, -20.7], [102.4, 6.6, -20.7]),
    pipe('foOverflow', 'fuel', 0.1, ['foSettling', 'foOverflow'], [108.7, 19.5, -22.5], [108.7, 19.5, -20.7], [108.7, 0.85, -20.7], [108.7, 0.85, -16.5], [115, 0.85, -16.5]),
    pipe('doTransfer2', 'diesel', 0.13, ['doService2'], [119.5, 9, -20.9], [124.6, 9, -20.9], [124.6, 9, -22.6]),
    pipe('doOut2', 'diesel', 0.13, ['doService2'], [123.4, 8.7, -22.6], [123.4, 8.7, -21.4], [123.4, 6.6, -21.4], [117.8, 6.6, -21.4]),
    // Used oil, cooling water and boiler water
    pipe('usedOil', 'lube', 0.1, ['loDrain', 'usedOil'], [105.9, 1.3, 8.6], [105.9, 1.3, 21.3], [105.9, 8.7, 21.3], [105.9, 8.7, 22.6]),
    pipe('cwDrain', 'water', 0.1, ['mainEngine', 'cwDrain'], [87.2, 3, -9], [85.4, 3, -9], [85.4, 3, -6], [85.4, 1.3, -6]),
    pipe('cwExpansion', 'water', 0.1, ['cwExpansion', 'mainEngine2'], [106.4, 29.2, 18.2], [106.4, 14.6, 18.2], [99, 14.6, 18.2], [99, 14.6, 13.5]),
    pipe('feedSupply', 'water', 0.1, ['feedWater', 'hotWell'], [86.8, 27.9, -22], [88, 27.9, -22], [88, 26.65, -22], [88, 26.65, 20.6], [88, 27.9, 20.6], [86.8, 27.9, 20.6]),
    pipe('feed', 'water', 0.1, ['hotWell', 'boiler'], [86.8, 27.9, 19.9], [87.6, 27.9, 19.9], [87.6, 26.2, 19.9], [87.6, 26.2, 17.6], [89.6, 26.2, 17.6]),
    // Up through the ballast water treatment and down again
    pipe('treat', 'ballast', 0.26, [], [272.2, 1.2, -0.95], [272.2, 2.75, -0.95], [272.2, 2.75, -2.4], [272.2, 13.6, -2.4], [272.2, 13.6, -7.4], [286, 13.6, -7.4], [286, 13.6, -2.4], [286, 2.75, -2.4], [286, 2.75, -0.95], [286, 1.2, -0.95]),
    // From the house to the two tanks, to the sewage plant and overboard
    ...[['sewage', -1], ['grey', 1]].map(([id, d]) => { const s = d as number; return pipe(`${id}In`, 'sewage', 0.1, [id as string], [278, 33, s * 3.5], [278, 27.5, s * 3.5], [288.5, 27.5, s * 3.5], [288.5, 27.5, s * 11.3], [288.5, 20.5, s * 11.3]); }),
    pipe('sewageOut', 'sewage', 0.1, ['sewage'], [285.6, 16.7, -5.6], [280.4, 16.7, -5.6], [280.4, 16.7, -7.8], [279, 16.7, -7.8]),
    pipe('sewageOver', 'sewage', 0.1, [], [279, 17.7, -9.4], [280.2, 17.7, -9.4], [280.2, 17.7, -11.3], [280.2, 27.6, -11.3], [280.2, 27.6, -30]),
    pipe('greyOut', 'sewage', 0.1, ['grey'], [285.6, 17.2, 11.3], [281.4, 17.2, 11.3], [281.4, 27.6, 11.3], [281.4, 27.6, 30]),
    // Under the floor of the steering gear room
    ...([['steerOilP', -1, 'eSteer'], ['steerOilS', 1, 'steer1']] as const).map(([id, s, gear]) => pipe(id, 'lube', 0.05, [id, gear], [14.8, 19.2, s * 14.6], [14.3, 19.2, s * 14.6], [14.3, 17.8, s * 14.6], [14.3, 17.8, s * 10.4], [11.5, 17.8, s * 10.4], [11.5, 18.6, s * 10.4]))
  ];
  // The main engines' oil pumps draw from the sump under each engine
  for (const s of [-1, 1]) {
    const pump = `lubePump${s < 0 ? 1 : 2}`, sump = `loSump${s < 0 ? 'P' : 'S'}`, at = (x: number, y: number, z: number): P3 => [x, y, s * z];
    out.push(pipe(`lo_${pump}`, 'lube', 0.12, [pump, sump], at(98.8, 1.3, 8), at(98.8, 1.3, 3.4), at(98.8, 2.8, 3.4), at(98.8, 2.8, 2.6)), pipe(`loUp_${pump}`, 'lube', 0.12, [pump, s < 0 ? 'mainEngine' : 'mainEngine2'], at(99.8, 3, 2.6), at(99.8, 5, 2.6), at(99.8, 5, 7.2)));
  }
  // Ballast branches end in a bellmouth at the aft end of each tank; fuel branches leave from the tank bottoms through the pump room
  for (const n of [1, 2, 'H', 3, 4, 5, 6, 7]) { const x = TANK_SHAPES[`wbt${n}P`].x[0] + 1.8, p: P3[] = [[x, 1.2, 0.95], [x, 1.2, 4.5]]; out.push(pipe(`wbt${n}S`, 'ballast', 0.22, [`wbt${n}S`], ...p), pipe(`wbt${n}P`, 'ballast', 0.22, [`wbt${n}P`], ...p.map(mirror))); }
  for (const s of [-1, 1]) out.push(pipe(`bowBallast${s < 0 ? 'P' : 'S'}`, 'ballast', 0.2, [`bowBallast${s < 0 ? 'P' : 'S'}`], [337.4, 1.2, s * 0.95], [337.4, 1.9, s * 0.95], [337.4, 1.9, s * 2.4], [337.4, 13.9, s * 2.4], [337.4, 13.9, s * 6.8], [337.4, 14.9, s * 6.8]));
  for (const [n, x] of [[8, 74.45], [9, 59.65]]) { const p: P3[] = [[x, 6.5, 0], [x, 8.3, 0], [x, 8.3, 26.9], [x, 9.6, 26.9]]; out.push(pipe(`wbt${n}S`, 'ballast', 0.22, [`wbt${n}S`], ...p), pipe(`wbt${n}P`, 'ballast', 0.22, [`wbt${n}P`], ...p.map(mirror))); }
  for (const [n, x] of [[1, 284.6], [2, 278.1], [3, 270.9], [4, 264.2]]) { const p: P3[] = [[x, 3.2, 13], [x, 3.2, 0], [x, 1.75, 0]]; out.push(pipe(`fo${n}S`, 'fuel', 0.15, [`fo${n}S`], ...p), pipe(`fo${n}P`, 'fuel', 0.15, [`fo${n}P`], ...p.map(mirror))); }
  return out;
}
export const PIPES = pipes();

/** Air pipes: from the top of each tank up the ship's side to a vent head on deck. */
export const VENTS: { id: string; path: P3[] }[] = Object.entries(TANK_SHAPES).filter(([id, t]) => t.y[1] > 12 && !['egTank', 'cwExpansion', 'feedWater', 'hotWell', 'steerOilP', 'steerOilS'].includes(id)).map(([id, t]) => {
  const x = t.x[0] + (t.x[1] - t.x[0]) * (id.startsWith('heel') ? 0.4 : 0.72), s = t.side || 1, top = hull.D + Math.max(0, hull.riseAt(x) - 1.3) + 0.9, out = hull.halfBreadth(x, hull.D) - 0.95;
  const [a, b] = tankWalls(t, x, t.y[1]), z = t.side ? Math.min(b - 0.4, out) : (a + b) * 0.6, up = t.side && t.y[1] < 26 && id !== 'sewage' && id !== 'grey' ? out : z;
  return { id, path: [[x, t.y[1] - 0.05, s * z], [x, t.y[1] + 1, s * z], ...(up === z ? [] : [[x, t.y[1] + 1, s * up]]), [x, top, s * up]] as P3[] };
});
