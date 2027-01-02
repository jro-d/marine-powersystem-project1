// Two places that one reaches by covered stairs from the open deck: the four floors between the fuel tanks, below the house, and the rope store
// under the forecastle with the chain lockers below it. The layout is that of core/walk-ship.ts, the machines are those of ship-fit.ts. Metres.
import { REGIONS } from './soft-shade';
import * as THREE from 'three';
import { breathe, steps } from './lean';
import { ROOMS } from '../core/rooms';
import { FloorMap } from '../core/walk';
import { AUX, AUX_DOOR, AUX_ROOM as A, AUX_TOWERS, BOARDS, holeOf, ROPE_DOOR, ROPE_ROOM as R, ROPE_TOWER, ROPES, SEWAGE, TREATMENT, Y } from '../core/walk-ship';
import type { Lamp, Space } from './indoor';
import { placeOf, turned } from './rooms';
import { auxFittings, ropeFittings } from './ship-fit';
import { hull } from './twin-island/ship';
import type { Place } from './walk-ends';
import { box3, DARK, floorSurface, FRAME, PAINT, platingOf, rails, RED, SEA, BLUE, sheet, sheetWith, span, STEEL, towerStairs, YELLOW, lampArms, type Deck } from './walk-kit';

const sides = [-1, 1] as const, GREEN = { back: '#12733f', ink: '#ffffff' }, NAVY = { back: '#0f3050', ink: '#ffffff' }, WARN = { back: '#f1c21b' };
type Rect = [x0: number, x1: number, z0: number, z1: number];
const worn = () => { const m = floorSurface('steel', 0x9aa6a0).clone(); m.roughness = 0.95; m.color.setHex(0x73877c); return m; };

/** Covered stairs: the shaft between the room below and the open deck, and the inside of the little house over it, with its door forward. */
function stairHouse(p: Place, H: { x0: number; x1: number; z: number; y1: number }, roof: number, deck: number, near: number, name: string, door: typeof AUX_DOOR, steel: THREE.Material): Rect {
  const { b, under, solid, lay, signs } = p, x0 = H.x0 + 0.08, x1 = H.x1 - 0.08, w = H.z - 0.08, end = H.x1 - 0.38, hy = H.y1 - 0.08, gap = door.width / 2;
  for (const d of sides) { solid(x0, end, roof, deck, ...span(d, w, w + 0.03)); solid(x0, x1, deck - 0.02, hy, ...span(d, w, w + 0.03)); } solid(x0 - 0.03, x0, roof, hy, -w, w); if (deck - roof > 0.8) solid(end, end + 0.03, roof, deck - 0.1, -w, w); solid(x1, x1 + 0.03, deck, hy, -w, -gap); solid(x1, x1 + 0.03, deck, hy, gap, w); solid(x1, x1 + 0.03, deck + 2.08, hy, -gap, gap);
  for (let y = roof + 1.6; y < deck; y += 2.4) for (const d of sides) b.box(FRAME, x0, end, y - 0.04, y + 0.04, ...span(d, w - 0.05, w), 0.7); under.add(PAINT, sheet(x0, x1, -w, w, hy, true), 0.8); under.add(PAINT, sheet(near, x1, -w, w, deck - 0.1, true), 0.8);
  lay(steel, sheet(near, x1 + 0.1, -w, w, deck)); b.box(FRAME, near - 0.03, near, deck - 0.2, deck + 0.003, -w, w); rails(b, deck, [[near, -w + 0.05, near, -0.06]]); signs.put(name, [x1 - 0.015, deck + 2.2, 0], 3, Math.min(1.5, 0.3 + name.length * 0.045), 0.1, GREEN);
  for (const [q, r, s, t] of [[x0 - 0.05, x0, -w, w], [end, end + 0.05, -w, w], [x0 - 0.05, end + 0.05, -w - 0.05, -w], [x0 - 0.05, end + 0.05, w, w + 0.05]]) under.box(FRAME, q, r, roof - 0.35, roof, s, t, 0.7);
  return [x0, end, -w, w];
}

// ---------------------------------------------------------------------------------------------------------------------
// Between the fuel tanks
// ---------------------------------------------------------------------------------------------------------------------
export async function buildAux(p: Place): Promise<Deck> {
  const { b, under, signs, solid, lay } = p, steel = worn(), hole = holeOf(AUX_TOWERS[0]), near = AUX_TOWERS[0].near, D = Y.main;
  await breathe(); const floors = [{ id: AUX, y: Y.tankTop, room: 'r-ahead' }, { id: TREATMENT, y: Y.treatment, room: 'r-treatment' }, { id: SEWAGE, y: Y.sewage, room: 'r-sewage' }, { id: BOARDS, y: Y.boards, room: 'r-reefer' }].map((f, i, all) => ({ ...f, top: i < 3 ? all[i + 1].y - 0.22 : A.roof }));
  await breathe(); const shaft = stairHouse(p, A.house, A.roof, D, near, 'Rooms between the fuel tanks', AUX_DOOR, steel);
  // Two bulkheads across the ship, and the sides of the fuel tanks to port and starboard
  await breathe(); solid(A.x0 - 0.06, A.x0, Y.tankTop, A.roof, -A.z, A.z); solid(A.x1, A.x1 + 0.06, Y.tankTop, A.roof, -A.z, A.z); for (const d of sides) solid(A.x0 - 0.06, A.x1 + 0.06, Y.tankTop, A.roof, ...span(d, A.z, A.z + 0.06));
  await breathe(); const spaces: Space[] = [], shades: [FloorMap | undefined, number][] = [], names = ['1', '2', '3', '4'];
  await breathe(); floors.forEach(({ id, y, top, room: rid }, i) => {
    const room = ROOMS.find((r) => r.id === rid)!, cut: Rect[] = i ? [hole] : [], over: Rect = i < 3 ? hole : shaft;
    lay(steel, sheetWith(cut, A.x0 - 0.1, A.x1 + 0.1, -A.z, A.z, y)); under.add(PAINT, sheetWith([over], A.x0 - 0.1, A.x1 + 0.1, -A.z, A.z, top, true), 0.8);
    p.walls.push(box3(over[1], A.x1, top, top + 0.08, -A.z, A.z), box3(A.x0, over[1], top, top + 0.08, over[3], A.z), box3(A.x0, over[1], top, top + 0.08, -A.z, over[2]));
    // Frames on the walls, beams below the ceiling
    for (let z = -11.2; z <= 11.3; z += 1.6) for (const [x, s] of [[A.x0, 1], [A.x1, -1]]) b.box(FRAME, Math.min(x, x + s * 0.14), Math.max(x, x + s * 0.14), y, top, z - 0.05, z + 0.05, 0.7); for (const d of sides) for (let x = 263.6; x < 289.4; x += 2.4) b.box(FRAME, x - 0.05, x + 0.05, y, top, ...span(d, A.z - 0.16, A.z), 0.7);
    for (let x = 263.6; x < 289.4; x += 2.4) for (const [z0, z1] of x < over[1] + 0.2 ? [[-A.z, over[2]], [over[3], A.z]] : [[-A.z, A.z]]) under.box(FRAME, x - 0.06, x + 0.06, top - 0.32, top, z0, z1, 0.7); for (const z of [-7.6, -3.8, 3.8, 7.6]) under.box(FRAME, A.x0, A.x1, top - 0.45, top, z - 0.07, z + 0.07, 0.7);
    if (i) { for (const [q, r, s, t] of [[hole[1], hole[1] + 0.05, hole[2] - 0.05, hole[3] + 0.05], [A.x0, hole[1], hole[2] - 0.05, hole[2]], [A.x0, hole[1], hole[3], hole[3] + 0.05]]) under.box(FRAME, q, r, y - 0.4, y + 0.04, s, t, 0.7); rails(b, y, [[A.x0 + 0.1, hole[2] - 0.04, near, hole[2] - 0.04], [A.x0 + 0.1, hole[3] + 0.04, near, hole[3] + 0.04]]); }
    // The way through the room, and its name
    for (const d of sides) b.box(YELLOW, 268.6, 288.6, y, y + 0.004, ...span(d, 1.42, 1.48)); signs.put(room.name, [A.x1 - 0.16, y + 3.6, 0], 3, Math.min(5, 0.8 + room.name.length * 0.13), 0.4, { deep: 0.17 }); for (const d of sides) signs.put(d > 0 ? 'STARBOARD' : 'PORT', [270, y + (i === 3 ? 4.3 : 4), d * (A.z - 0.17)], d > 0 ? 2 : 0, d > 0 ? 2 : 1, 0.32, { deep: 0.18 });
    for (const d of sides) names.forEach((n, k) => signs.put(`Fuel tank ${n}`, [[286.4, 279.7, 272.6, 266][k], y + 3.3, d * (A.z - 0.17)], d > 0 ? 2 : 0, 1.3, 0.2, { back: '#6b3f22', ink: '#ffffff', deep: 0.18 }));
    signs.put(i === 3 ? 'Up: open deck' : `Up: ${ROOMS.find((r) => r.id === floors[i + 1].room)!.name.toLowerCase()}`, [near + 0.02, y + 2.45, i === 3 ? 0 : 0.48], 1, i === 3 ? 1.3 : 1.7, 0.2, GREEN); b.box(DARK, near - 0.04, near + 0.01, y + 2.34, y + 2.56, i === 3 ? -0.87 : -0.4, i === 3 ? 0.87 : 1.36);
    // Pipes and a cable tray along both sides, high up
    for (const d of sides) { for (const [z, r, c] of [[11.5, 0.1, RED], [11.15, 0.12, SEA], [10.85, 0.07, BLUE]] as const) if (i < 3) b.rod(c, [A.x0, top - 0.75, d * z], [A.x1, top - 0.75, d * z], r); b.box(0x9aa3a5, A.x0, A.x1, top - 0.62, top - 0.56, ...span(d, 2.2, 2.9), 0.6); for (let k = 0; k < 5; k++) b.rod([DARK, 0x51606a, DARK, 0x7a3f34, DARK][k], [A.x0, top - 0.5, d * (2.32 + k * 0.11)], [A.x1, top - 0.5, d * (2.32 + k * 0.11)], 0.045); if (i < 3) p.thing('Pipes', 'Red fire water, green sea water, blue fresh water', box3(A.x0, A.x1, top - 0.95, top - 0.6, d * 10.75, d * 11.65)); }
    for (const put of room.items) p.put(put[0], placeOf(room, put, y + 0.02), ({ store_rack: 'Spare parts', work_bench: 'Work bench', lockers: 'Lockers' } as Record<string, string>)[put[0]] ?? room.name, '', room.id, 'item');
    for (const [x, z, t] of [[A.x0 + 0.1, 2.2, 1], [A.x1 - 0.1, 2.6, 3]]) p.put('fire_extinguisher', turned(x, y + 0.45, z, t), 'Extinguisher', '', 's-extinguisher');
    // The supply cable of the fire pump goes through every floor in a collar
    if (i) b.box(FRAME, 280.55, 281.05, y - 0.02, y + 0.12, 7.75, 8.25);
    const lamps: Lamp[] = []; for (const [k, x] of [268.4, 274.4, 280.4, 286.4].entries()) for (const [j, z] of [-9.2, -4.8, 0, 4.8, 9.2].entries()) if (!(j === 2 && k === 0)) lamps.push(p.lamp([x, top - 0.8, z], y, 7.4, (k + j + i) % 5 === 0, [1.4, 0.22], 0.82));
    spaces.push({ box: [A.x0 - 0.2, A.x1 + 0.2, -A.z - 0.2, A.z + 0.2], walls: [A.x0, A.x1, -A.z, A.z], y, height: top - y, floor: 0x86968c, lamps, plans: [i, i], ambient: 1.05 });
    const map = new FloorMap(A.x0, A.x1, -A.z, A.z); p.map(id, y, map); if (i) map.box(...hole); const shade = new FloorMap(A.x0, A.x1, -A.z, A.z, 0.1); if (i) shade.box(...hole); shades.push([shade, y]);
  });
  await breathe(); signs.put('Danger: high voltage', [274, Y.boards + 1.9, -11.72], 0, 1.3, 0.24, { ...WARN, deep: 0.19 }); signs.put('Danger: high voltage', [274, Y.boards + 1.9, 11.72], 2, 1.3, 0.24, { ...WARN, deep: 0.19 }); signs.put('Emergency fire pump', [277.2, Y.tankTop + 2.5, 11.72], 2, 2, 0.26, { back: '#b3241c', ink: '#ffffff', deep: 0.19 }); signs.put('No door leads into the holds.\nThe way out is up', [A.x0 + 0.16, Y.tankTop + 2.7, -2.6], 1, 1.9, 0.38, { size: 0.72, rows: 2 });
  await breathe(); for (const t of AUX_TOWERS) { towerStairs(b, lay, t); p.landings(t); } p.thing('Stairs', 'Ten flights, from the fire pump to the open deck', box3(AUX_TOWERS[0].far, near, Y.tankTop, D, -0.9, 0.9));
  await breathe(); for (const f of await steps(auxFittings(b))) p.thing(f.name, f.note, f.box);
  await breathe(); const up = [[263, 28.6], [267.8, 30.2], [263, 32]].map(([x, y], i) => p.lamp([x, y, 0], A.roof, 1.8, i === 1, [0.2, 1])); [A.house.x0 + 0.05, A.house.x1 - 0.05, A.house.x0 + 0.05].forEach((x, i) => lampArms(b, [[263, 28.6, 0], [267.8, 30.2, 0], [263, 32, 0]][i] as [number, number, number], [0.2, 1], { x })); up.push(p.lamp([265.5, A.house.y1 - 0.16, 0], A.roof, 2.4, true, [0.9, 0.18]));
  await breathe(); spaces.push({ box: [A.house.x0, A.house.x1 - 0.02, -A.house.z, A.house.z], y: A.roof, height: A.house.y1 - A.roof, floor: 0x86968c, lamps: up, plans: [4, 4], ambient: 1.3 }); shades.push([undefined, 0]);
  return p.finish([A.x0 - 0.3, A.x1 + 0.3, -A.z - 0.3, A.z + 0.3], Y.tankTop, spaces, shades, { tops: [Y.treatment - 0.06, Y.sewage - 0.06, Y.boards - 0.06, A.roof - 0.02], cell: 0.05, wear: 0.35, region: REGIONS.aux }, AUX_DOOR);
}

// ---------------------------------------------------------------------------------------------------------------------
// The rope store and the chain lockers
// ---------------------------------------------------------------------------------------------------------------------
export async function buildRopes(p: Place): Promise<Deck> {
  const { b, under, signs, solid, lay } = p, steel = worn(), F = Y.ropes, T = R.roof, D = R.deck, side = (x: number, y: number) => Math.max(0.6, hull.halfBreadth(x, y) - 0.4), room = ROOMS.find((r) => r.id === 'r-ropes')!, W = 23, xs: number[] = []; for (let x = R.x0 - 0.1; x < R.x1; x += 1.2) xs.push(x); xs.push(R.x1 + 0.1);
  await breathe(); const shaft = stairHouse(p, R.house, T, D, ROPE_TOWER.near, 'Rope store', ROPE_DOOR, steel), open = sides.map((d): Rect => [R.hatch[0], R.hatch[1], ...span(d, R.hatch[2], R.hatch[3])]), ys = [F, 33.2, 34.9, T];
  // The ship's side with its frames, and the walls at both ends
  await breathe(); for (const d of sides) { b.add(PAINT, platingOf(d, xs, ys, side), 0.75); for (let x = 374.4; x < R.x1; x += 1.8) for (let j = 1; j < ys.length; j++) b.bar(FRAME, [x, ys[j - 1], d * (side(x, ys[j - 1]) - 0.1)], [x, ys[j], d * (side(x, ys[j]) - 0.1)], 0.24, 0.09, [0, 0, d], 0.7); for (const y of ys.slice(1, -1)) for (let i = 1; i < xs.length; i++) b.bar(FRAME, [xs[i - 1], y, d * (side(xs[i - 1], y) - 0.05)], [xs[i], y, d * (side(xs[i], y) - 0.05)], 0.12, 0.05, [0, 1, 0], 0.7); }
  await breathe(); for (const [x, s] of [[R.x0, -1], [R.x1, 1]]) { solid(Math.min(x, x + s * 0.06), Math.max(x, x + s * 0.06), F, T, -W, W); for (let z = -20.8; z <= 20.8; z += 1.6) if (Math.abs(z) < side(x, F)) b.box(FRAME, Math.min(x, x - s * 0.14), Math.max(x, x - s * 0.14), F, T, z - 0.05, z + 0.05, 0.7); }
  await breathe(); lay(steel, sheetWith(open, R.x0 - 0.1, R.x1 + 0.1, -W, W, F)); under.add(PAINT, sheetWith([shaft], R.x0 - 0.1, R.x1 + 0.1, -W, W, T, true), 0.8); p.walls.push(box3(R.x0, shaft[0], T, T + 0.1, -W, W), box3(shaft[1], R.x1, T, T + 0.1, -W, W));
  await breathe(); for (let x = 374.4; x < R.x1; x += 1.8) for (const [z0, z1] of x > shaft[0] - 0.2 && x < shaft[1] + 0.2 ? [[-W, shaft[2]], [shaft[3], W]] : [[-W, W]]) under.box(FRAME, x - 0.06, x + 0.06, T - 0.32, T, z0, z1, 0.7);
  // Openings in the floor, through which one looks down on the chains, and the walls of the lockers
  await breathe(); const [l0, l1, m0, m1] = R.locker;
  await breathe(); for (const [i, d] of sides.entries()) {
    await breathe(); const [q, r, s, t] = open[i]; for (const [e, f, g, h] of [[q - 0.06, q, s - 0.06, t + 0.06], [r, r + 0.06, s - 0.06, t + 0.06], [q, r, s - 0.06, s], [q, r, t, t + 0.06]]) b.box(FRAME, e, f, F - 0.4, F + 0.1, g, h, 0.7); rails(b, F, [[q - 0.1, s - 0.1, r + 0.1, s - 0.1], [q - 0.1, t + 0.1, r + 0.1, t + 0.1], [q - 0.1, s - 0.1, q - 0.1, t + 0.1], [r + 0.1, s - 0.1, r + 0.1, t + 0.1]]);
    await breathe(); const z = span(d, m0, m1), rust = 0xb08a72; solid(l0 - 0.05, l0, R.bottom, F - 0.1, ...z, rust); solid(l1, l1 + 0.05, R.bottom, F - 0.1, ...z, rust); solid(l0, l1, R.bottom, F - 0.1, z[0] - 0.05, z[0], rust); solid(l0, l1, R.bottom, F - 0.1, z[1], z[1] + 0.05, rust); solid(l0, l1, R.bottom - 0.05, R.bottom, ...z, 0x5b4a40); under.add(rust, sheetWith([open[i]], l0, l1, ...z, F - 0.1, true), 0.9);
    await breathe(); for (let y = 24; y < F - 0.6; y += 1.5) for (const zz of z) b.box(0x7a5d4c, l0, l1, y - 0.05, y + 0.05, Math.min(zz, zz - Math.sign(zz - (z[0] + z[1]) / 2) * 0.1), Math.max(zz, zz - Math.sign(zz - (z[0] + z[1]) / 2) * 0.1), 0.8);
    await breathe(); signs.put(d > 0 ? 'Starboard anchor chain' : 'Port anchor chain', [q - 0.14, F + 0.94, d * 6.5], 3, 1.6, 0.24, { ...NAVY, deep: 0.1 }); signs.put('Danger: moving chain', [q - 0.14, F + 0.58, d * 6.5], 3, 1.2, 0.2, { ...WARN, deep: 0.1 }); signs.put(d > 0 ? 'Starboard anchor chain' : 'Port anchor chain', [r + 0.14, F + 0.94, d * 6.5], 1, 1.6, 0.24, { ...NAVY, deep: 0.1 });
    await breathe(); p.put('fire_extinguisher', turned(R.x0 + 0.1, F + 0.45, d * 1.4, 1), 'Extinguisher', '', 's-extinguisher');
    // Shackles on a board, fenders and coils of thin rope along the side
    await breathe(); const k = 383.6; for (let i = 0; i < 4; i++) { const x = k - 1.2 + i * 0.8, zz = d * (side(x, F + 1) - 0.9); b.add([0xd8cba2, 0x5f86a8, 0xd9772f, 0xd8cba2][i], new THREE.TorusGeometry(0.27, 0.1, 8, 20).rotateX(Math.PI / 2).translate(x, F + 0.12, zz), 0.9); b.add([0xd8cba2, 0x5f86a8, 0xd9772f, 0xd8cba2][i], new THREE.TorusGeometry(0.27, 0.1, 8, 20).rotateX(Math.PI / 2).translate(x, F + 0.31, zz), 0.9); } p.thing('Coils of rope', 'Thin rope for ladders, lashings and heaving lines', box3(k - 1.6, k + 1.7, F, F + 0.45, d * (side(k, F + 1) - 1.4), d * (side(k, F + 1) - 0.4)));
  }
  await breathe(); towerStairs(b, lay, ROPE_TOWER); p.landings(ROPE_TOWER); p.thing('Stairs', 'Up to the forecastle', box3(ROPE_TOWER.far, ROPE_TOWER.near, F, D, -0.9, 0.9));
  await breathe(); for (const f of await steps(ropeFittings(b))) p.thing(f.name, f.note, f.box);
  await breathe(); for (const put of room.items) p.put(put[0], placeOf(room, put, F + 0.02), put[0] === 'rope_coil' ? 'Mooring rope' : put[0] === 'store_rack' ? 'Deck stores' : put[0] === 'lockers' ? 'Lockers' : 'Work bench', put[0] === 'rope_coil' ? 'A spare one, more than 200 metres long' : put[0] === 'store_rack' ? 'Shackles, blocks, hooks and paint brushes' : '', '', 'item');
  await breathe(); signs.put('ROPE STORE', [R.x1 - 0.16, F + 3.4, 0], 3, 2.4, 0.42); signs.put('Up: open deck', [ROPE_TOWER.near + 0.02, F + 2.45, 0], 1, 1.3, 0.2, GREEN); b.box(DARK, ROPE_TOWER.near - 0.04, ROPE_TOWER.near + 0.01, F + 2.34, F + 2.56, -0.87, 0.87); signs.put('Chain lockers below', [R.x0 + 0.16, F + 3.4, 0], 1, 2.6, 0.34);
  await breathe(); for (const z of [-0.6, 0.6]) b.rod(STEEL, [ROPE_TOWER.near - 0.01, F + 2.5, z], [ROPE_TOWER.near - 0.01, T, z], 0.015);
  await breathe(); const lamps: Lamp[] = []; for (const [k, x] of [374.6, 380, 385.4].entries()) for (const [j, z] of [-14, -9.4, -3.6, 3.6, 9.4, 14].entries()) if (Math.abs(z) < side(x, T) - 1.4) lamps.push(p.lamp([x, T - 0.45, z], F, 7, (k + j) % 4 === 0, [1.2, 0.22], 0.4));
  await breathe(); const deep = sides.flatMap((d) => [p.lamp([l0 + 0.5, F - 0.35, d * 4.2], R.bottom, 7, d > 0, [0.22, 0.9], 0.27), p.lamp([l1 - 0.5, F - 0.35, d * 8.6], R.bottom, 7, false, [0.22, 0.9], 0.27)]), up = [p.lamp([383.3, R.house.y1 - 0.16, 0], T, 2.6, true, [0.9, 0.18]), p.lamp([385.6, R.house.y1 - 0.16, 0], T, 1.6, false, [0.18, 0.9])];
  await breathe(); const spaces: Space[] = [{ box: [R.x0 - 0.2, R.x1 + 0.2, -W, W], walls: [l0, l1, -m1, m1], y: R.bottom, height: F - R.bottom, floor: 0x8a6a56, lamps: deep, plans: [0, 0], ambient: 4 }, { box: [R.x0 - 0.2, R.x1 + 0.2, -W, W], walls: [R.x0, R.x1, -18, 18], y: F, height: T - F, floor: 0x86968c, lamps, plans: [1, 1], ambient: 1.05 }, { box: [R.house.x0, R.house.x1 - 0.02, -R.house.z, R.house.z], y: T, height: R.house.y1 - T, floor: 0x86968c, lamps: up, plans: [2, 2], ambient: 1.3 }];
  await breathe(); const maps = [0.05, 0.1].map((cell) => { const m = new FloorMap(R.x0, R.x1, -W, W, cell); for (let x: number = R.x0; x < R.x1; x += 0.3) for (const d of sides) m.box(x, x + 0.3, ...span(d, Math.min(side(x, F + 0.4), side(x + 0.3, F + 0.4)) - 0.3, W)); for (const o of open) m.box(...o); return m; }); p.map(ROPES, F, maps[0]);
  return p.finish([R.x0 - 0.3, R.x1 + 0.3, -W, W], R.bottom, spaces, [[undefined, 0], [maps[1], F], [undefined, 0]], { tops: [F - 0.12, T - 0.02], cell: 0.05, wear: 0.35, region: REGIONS.ropes }, ROPE_DOOR);
}
