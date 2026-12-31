// The shaft tunnels behind the engine room, and the escape trunk that leads from its lowest floor up to the open deck. The layout is that
// of core/walk-ship.ts. Metres.
import * as THREE from 'three';
import { landingsOf, SHAFT, SHAFT_STEPS, TRUNK, TRUNK_TOWER, ENGINE, Y } from '../core/walk-ship';
import type { Lamp, Space } from './indoor';
import type { Build } from './rooms';
import { box3, floorSurface, FRAME, PAINT, rails, RED, SEA, sheet, span, stair, STEEL, towerStairs, YELLOW, type Signs } from './walk-kit';

const sides = [-1, 1] as const, GREEN = { back: '#12733f', ink: '#ffffff' }, NAVY = { back: '#0f3050', ink: '#ffffff' }, BRONZE = 0xa9793a, BEARING = 0x4b6f63, PLINTH = 0x66747b;
/** What the engine room is put together with (see walk-below.ts). */
export interface Tools {
  b: Build; under: Build; signs: Signs; lay: (m: THREE.Material, g: THREE.BufferGeometry) => void;
  solid: (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, color?: number) => void;
  thing: (name: string, note: string, box: THREE.Box3, id?: string) => void;
  lamp: (x: number, y: number, z: number, floor: number, power: number, safe?: boolean, size?: [number, number], hang?: number) => Lamp;
}

/** Bearings that carry the shafts in the tunnels, with the floor that each stands on. */
const BEARINGS = [[70, Y.tankTop], [62.4, Y.shaft]] as const;
export function shaftTunnels({ b, under, signs, lay, solid, thing, lamp }: Tools): Space[] {
  const S = SHAFT, low = Y.tankTop, high = Y.shaft, steel = floorSurface('steel', 0x9aa6a0), spaces: Space[] = [], stairs = S.step - 2.6;
  for (const d of sides) {
    const z = (v: number) => d * v, w = (x0: number, x1: number, y0: number, y1: number, a: number, c: number, color = PAINT) => solid(x0, x1, y0, y1, ...span(d, a, c), color), f = SHAFT_STEPS[d < 0 ? 0 : 1];
    // Floors on two heights with a step between them, walls, and the roof below the holds
    lay(steel, sheet(S.step, S.fore, ...span(d, S.z0, S.z1), low)); lay(steel, sheet(S.aft, stairs, ...span(d, S.z0, S.z1), high)); lay(steel, sheet(stairs, S.step, ...span(d, 9.4, S.z1), high)); w(S.step - 0.05, S.step, low, high, 9.4, S.z1); w(stairs, S.step, low, high - 0.02, 9.38, 9.42); b.bar(FRAME, [S.step + 0.2, low - 0.02, z(8.8)], [stairs, high - 0.12, z(8.8)], 1.2, 0.04, [0, 0, 1], 0.7);
    w(S.aft - 0.06, S.fore - 0.1, low, S.roof, S.z0 - 0.05, S.z0); w(S.aft - 0.06, S.fore - 0.1, low, S.roof, S.z1, S.z1 + 0.05); w(S.aft - 0.06, S.aft, low, S.roof, S.z0, S.z1); under.add(PAINT, sheet(S.aft, S.fore, ...span(d, S.z0, S.z1), S.roof, true), 0.8);
    for (let x = S.aft + 1.6; x < S.fore - 0.6; x += 2.2) { if (Math.abs(x - S.ring) < 0.5) continue; const y = x < S.step ? high : low; b.box(FRAME, x - 0.05, x + 0.05, y, S.roof, ...span(d, S.z0, S.z0 + 0.07), 0.7); b.box(FRAME, x - 0.05, x + 0.05, y, S.roof, ...span(d, S.z1 - 0.16, S.z1), 0.7); under.box(FRAME, x - 0.05, x + 0.05, S.roof - 0.16, S.roof, ...span(d, S.z0, S.z1), 0.7); }
    // Where the tunnel passes the bulkhead between two holds, a strong ring stands round it
    b.box(FRAME, S.ring - 0.12, S.ring + 0.12, high, S.roof, ...span(d, S.z0, S.z0 + 0.1), 0.6); b.box(FRAME, S.ring - 0.12, S.ring + 0.12, high, S.roof, ...span(d, S.z1 - 0.24, S.z1), 0.6); b.box(FRAME, S.ring - 0.12, S.ring + 0.12, S.roof - 0.28, S.roof, ...span(d, S.z0, S.z1), 0.6);
    stair(b, f); rails(b, high, [[S.aft + 0.2, z(S.rail), S.step - 0.06, z(S.rail)], [S.step - 0.06, z(S.rail), S.step - 0.06, z(S.z1 - 0.2)]]); rails(b, low, [[S.step + 0.5, z(S.rail), S.fore - 0.75, z(S.rail)]]);
    // The bearings; the seals where the shaft goes through a bulkhead and where it leaves the ship
    for (const [x, floor] of BEARINGS) { b.box(PLINTH, x - 0.6, x + 0.6, floor, S.line - 0.3, ...span(d, S.at - 0.75, S.at + 0.75)); for (const k of [-0.5, 0, 0.5]) b.box(0x7b8990, x - 0.7, x + 0.7, floor, S.line - 0.34, ...span(d, S.at + k - 0.04, S.at + k + 0.04)); b.box(0x7b8990, x - 0.72, x + 0.72, S.line - 0.36, S.line - 0.28, ...span(d, S.at - 0.8, S.at + 0.8)); b.box(BEARING, x - 0.55, x + 0.55, S.line - 0.3, S.line + 0.62, ...span(d, S.at - 0.68, S.at + 0.68)); b.rod(0xd5dadc, [x, S.line + 0.62, z(S.at - 0.3)], [x, S.line + 0.82, z(S.at - 0.3)], 0.05); thing('Shaft bearing', 'Carries the shaft on a film of oil', box3(x - 0.6, x + 0.6, floor, S.line + 0.8, z(S.at - 0.75), z(S.at + 0.75)), d < 0 ? 'prop' : 'prop2'); }
    const ring = (x0: number, x1: number, r: number, color: number) => b.add(color, new THREE.CylinderGeometry(r, r, x1 - x0, 28).rotateZ(Math.PI / 2).translate((x0 + x1) / 2, S.line, z(S.at)), 0.4), bolts = (x: number, r: number) => { for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; b.rod(0x5f686a, [x - 0.03, S.line + r * Math.sin(a), z(S.at) + r * Math.cos(a)], [x + 0.03, S.line + r * Math.sin(a), z(S.at) + r * Math.cos(a)], 0.035); } };
    ring(S.fore - 0.28, S.fore + 0.14, 0.56, BRONZE); ring(S.fore - 0.14, S.fore + 0.03, 0.72, STEEL); bolts(S.fore - 0.15, 0.64); thing('Bulkhead seal', 'Lets the shaft turn, and keeps the water back', box3(S.fore - 0.3, S.fore + 0.15, S.line - 0.7, S.line + 0.7, z(S.at - 0.7), z(S.at + 0.7)));
    ring(S.aft, S.aft + 0.12, 0.95, STEEL); bolts(S.aft + 0.13, 0.84); ring(S.aft + 0.12, S.aft + 0.5, 0.68, BRONZE); ring(S.aft + 0.5, S.aft + 0.62, 0.6, STEEL); thing('Stern tube seal', 'Behind it the shaft runs out to the propeller', box3(S.aft, S.aft + 0.62, S.line - 0.95, S.line + 0.95, z(S.at - 0.95), z(S.at + 0.95)));
    b.box(0x8c989d, S.aft + 0.02, S.aft + 0.34, 6.55, 7.05, ...span(d, 9.0, 9.4), 0.4); b.rod(BRONZE, [S.aft + 0.18, 6.55, z(9.2)], [S.aft + 0.18, S.line, z(S.at - 0.9)], 0.025); thing('Oil tank of the seal', 'Its level falls when the seal leaks', box3(S.aft, S.aft + 0.36, 6.5, 7.1, z(8.95), z(9.45)));
    // Air duct and pipes along the outer side
    b.box(0xc5cccc, S.aft + 0.3, S.fore - 0.1, 7.02, 7.38, ...span(d, 10.9, 11.6), 0.45); for (const [y, r, c] of [[5.15, 0.1, RED], [5.5, 0.12, SEA], [4.8, 0.07, 0x6d6f58]] as const) b.rod(c, [S.aft, y, z(11.58)], [S.fore + 0.2, y, z(11.58)], r); thing('Pipes', 'Green sea water, red fire water, and the bilge pipe', box3(S.aft, S.fore, 4.7, 5.7, z(11.4), z(11.75)));
    signs.put('Way out: engine room', [S.fore - 0.125, low + 2.55, z(S.door)], 3, 1.1, 0.2, GREEN); signs.put(d < 0 ? 'Shaft tunnel, port' : 'Shaft tunnel, starboard', [S.fore + 0.012, low + 2.55, z(S.door)], 1, 1.3, 0.22, NAVY); signs.put('End of the tunnel.\nThe only way out is forward', [S.aft + 0.012, high + 1.65, z(S.z0 + 0.42)], 1, 0.74, 0.26, { size: 0.72, rows: 2 }); signs.put(`${Math.round(S.ring)} m from the stern`, [S.ring + 1, high + 1.6, z(S.z0 + 0.012)], d > 0 ? 0 : 2, 0.8, 0.16);

    const lampAt = (x: number, floor: number, safe: boolean) => lamp(x, S.roof - 0.42, z(8.85), floor, 5, safe, [1.2, 0.2], 0.3), near = [lampAt(73.2, low, false), lampAt(69, low, true)], far = [lampAt(64.6, high, false), lampAt(61.6, high, false), lampAt(57.8, high, true)], moved = (l: Lamp, by: number): Lamp => ({ ...l, at: [l.at[0], l.at[1] + by, l.at[2]] }), across = span(d, S.z0 - 0.1, S.z1 + 0.1), walls: Space['walls'] = [S.aft, S.fore - 0.1, ...span(d, S.z0, S.z1)];
    spaces.push({ box: [S.step, S.fore - 0.06, ...across], walls, y: low, height: S.roof - low, floor: 0x86968c, lamps: [...near, ...far.slice(0, 2).map((l) => moved(l, high - low))], plans: [0, 0], ambient: 0.9 }, { box: [S.aft - 0.1, S.step, ...across], walls, y: high, height: S.roof - high, floor: 0x86968c, lamps: [...far, moved(near[1], low - high)], plans: [0, 0], ambient: 0.9 });
  }
  return spaces;
}

export function escapeTrunk({ b, under, signs, lay, solid, thing, lamp }: Tools): Space {
  const T = TRUNK, t = 0.08, [x0, x1, z0, z1] = [T.x0 + t, T.x1 - t, T.z0 + t, T.z1 - t], [a, c] = [T.mid - 0.46, T.mid + 0.46], low = Y.tankTop, roof = ENGINE.roof, top = T.y1 - 0.08, near = TRUNK_TOWER.near, steel = floorSurface('steel', 0x9aa6a0);
  // Walls from the tank top up into the little house on deck, whose outside belongs to the ship (see twin-island/islands.ts)
  for (const [y0, y1, out] of [[low, roof, 0], [roof, top, 0.05]] as const) { solid(T.x0 + out, x0, y0, y1, T.z0 + out, T.z1 - out); solid(x0, x1, y0, y1, T.z0 + out, z0); solid(x0, x1, y0, y1, z1, T.z1 - out); const from = out ? Y.main : low, e = T.x1 - out; if (out) solid(x1, e, y0, from, z0, z1); solid(x1, e, from, y1, z0, a); solid(x1, e, from, y1, c, z1); solid(x1, e, from + 2.08, y1, a, c); }
  // Stiffeners outside, with the insulation that keeps the heat of a fire out
  for (let y = low + 2.7; y < roof; y += 2.4) { if ([Y.grating, Y.middle, ENGINE.flat, Y.upper].some((v) => Math.abs(y - v) < 0.3)) continue; b.box(FRAME, T.x0, T.x1 + 0.05, y, y + 0.08, T.z0 - 0.05, T.z0, 0.7); b.box(FRAME, T.x0, T.x1 + 0.05, y, y + 0.08, T.z1, T.z1 + 0.05, 0.7); b.box(FRAME, T.x1, T.x1 + 0.05, y, y + 0.08, T.z0, T.z1, 0.7); }
  towerStairs(b, lay, TRUNK_TOWER); lay(steel, sheet(near, x1 + 0.1, z0, z1, Y.main)); b.box(FRAME, near - 0.03, near, Y.main - 0.2, Y.main + 0.003, z0, z1); under.add(PAINT, sheet(near, x1, z0, z1, Y.main - 0.1, true), 0.8); under.add(PAINT, sheet(x0, x1, z0, z1, top, true), 0.8); rails(b, Y.main, [[near, z0 + 0.05, near, T.mid - 0.06]]);
  for (const x of [x0 + 0.01, x1 - 0.01]) b.box(YELLOW, x - 0.012, x + 0.012, low, low + 0.12, z0, z1);
  signs.put('Escape trunk:\nup to the open deck', [T.x1 + 0.012, low + 2.4, T.mid], 1, 1.2, 0.34, { ...GREEN, size: 0.74, rows: 2 }); signs.put('Escape trunk: no door here', [T.x1 + 0.012, Y.flat + 1.6, T.mid], 1, 1.2, 0.18); signs.put('Way out: open deck', [x1 - 0.012, Y.main + 2.2, T.mid], 3, 0.92, 0.1, GREEN);
  const lamps = [lamp(x1 - 0.14, low + 2.75, T.mid, low, 1.8, true, [0.18, 0.9])];
  for (const { k, y } of landingsOf(TRUNK_TOWER)) { const far = k % 2 === 1, x = far ? x0 + 0.14 : x1 - 0.14; lamps.push(lamp(x, y + 2.7, T.mid, low, 1.8, true, [0.18, 0.9])); signs.put(`Up: open deck, ${Math.round(Y.main - y)} m`, [far ? x0 + 0.012 : x1 - 0.012, y + 1.65, T.mid], far ? 1 : 3, 0.9, 0.17, GREEN); }
  thing('Escape trunk', 'Closed stairs from the lowest floor to the open deck. Fire and smoke stay outside', box3(T.x0, T.x1, low, roof, T.z0, T.z1));
  return { box: [T.x0 + 0.02, T.x1 - 0.02, T.z0 + 0.02, T.z1 - 0.02], walls: [x0, x1, z0, z1], y: low, height: top - low, floor: 0x86968c, lamps, plans: [0, 6], ambient: 0.6 };
}
