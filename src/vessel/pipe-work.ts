// Every pipe that is drawn on a walk, and the pipes between the tanks, as straight pieces that know what flows in them.
// Pieces of one kind that touch belong together, so that somebody can click a pipe and see where it runs. Metres.
import * as THREE from 'three';
import { CONTENTS, tankById } from '../core/tanks';
import { deckFloor } from '../core/walk';
import { PIPES } from './twin-island/tank-plan';

type V3 = THREE.Vector3Tuple;
export type Service = 'ballast' | 'fuel' | 'diesel' | 'lube' | 'water' | 'waste' | 'sewage' | 'steam' | 'air' | 'fire' | 'cold';
/** `line`: the pipe of the tank plan that it is part of. `from`: metres from the start of that pipe. */
export interface Piece { service: Service; a: V3; b: V3; r: number; line?: string; from?: number }
export interface Fixture { name: string; box: THREE.Box3 }
export const SERVICES: Record<Service, { name: string; color: string }> = {
  ballast: { name: 'Sea water', color: '#16a085' }, fuel: { name: 'Fuel oil', color: '#9a5527' }, diesel: { name: 'Marine diesel', color: '#c98a2e' }, lube: { name: 'Lubricating oil', color: '#f08a12' },
  water: { name: 'Fresh water', color: '#2486e0' }, waste: { name: CONTENTS.waste.label, color: '#5b6670' }, sewage: { name: CONTENTS.sewage.label, color: '#8d8348' },
  steam: { name: 'Steam', color: '#8a97a3' }, air: { name: 'Compressed air', color: '#5b93b5' }, fire: { name: 'Fire water and foam', color: '#dc3a2c' }, cold: { name: 'Refrigerant', color: '#7c8cc4' }
};
/** The colours that pipes are painted in (see engine-fit.ts and walk-kit.ts). */
const PAINT: Record<number, Service> = { 0x2f8f5b: 'ballast', 0x3f7fb5: 'water', 0xb8392f: 'fire', 0x7a5a3c: 'fuel', 0xe08a1e: 'lube', 0x776f4e: 'sewage', 0x8c9a92: 'sewage', 0x7c8a55: 'waste', 0x6d6f58: 'waste', 0xc9cdd0: 'steam', 0x9fb7c4: 'air', 0xcfd6d9: 'cold' };
const RUNS = new Set(['Pipes', 'Ballast water pipe', 'Fire main']);

const drawn: Piece[][] = [], placed: Fixture[][] = [];
/** From now on, remember the pipes that are drawn with this set of tools. */
export function record(b: { pipes?: Piece[] }, list?: Fixture[]) { if (!b.pipes) drawn.push(b.pipes = []); if (list) placed.push(list); }
/** A rod may be a pipe: it has a pipe's colour and shape. */
export function noteRod(into: Piece[], color: number, a: V3, b: V3, r: number) {
  const service = PAINT[color]; if (!service || r < 0.035 || r > 0.32) return; const l = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); if (l > r * 1.2 && l > 0.12) into.push({ service, a: [...a], b: [...b], r });
}

const A = new THREE.Vector3(), B = new THREE.Vector3(), P = new THREE.Vector3(), Q = new THREE.Vector3(), L = new THREE.Line3();
const reach = (p: V3, s: Piece) => { L.set(A.set(...s.a), B.set(...s.b)); return L.closestPointToPoint(P.set(...p), true, Q).distanceTo(P); };
const touch = (s: Piece, t: Piece) => {
  const near = s.line && t.line ? 0.05 : s.line || t.line ? 0.36 : Math.max(s.r, t.r) + 0.15;
  for (const k of [0, 1, 2]) if (Math.min(s.a[k], s.b[k]) - near > Math.max(t.a[k], t.b[k]) || Math.min(t.a[k], t.b[k]) - near > Math.max(s.a[k], s.b[k])) return false;
  return [s.a, s.b].some((p) => reach(p, t) < near) || [t.a, t.b].some((p) => reach(p, s) < near);
};

/** The long pipes along the rooms: [service, r, from x, to x, y, z]. The walk draws them where it builds each room (walk-below, walk-aux, walk-tunnels, walk-ends). */
const MAINS: [Service, number, number, number, number, number][] = [
  ['ballast', 0.17, 89, 127.3, 4.3, 21.35], ['water', 0.12, 89, 127.3, 4.9, 21.4], ['fuel', 0.09, 89, 127.3, 5.35, 21.45], ['fire', 0.11, 89, 127.3, 5.75, 21.45],
  ['ballast', 0.2, 75.1, 127.3, 20.7, 19.45], ['water', 0.14, 75.1, 127.3, 20.7, 19.9], ['fuel', 0.1, 75.1, 127.3, 20.7, 20.25], ['fire', 0.1, 75.1, 127.3, 20.7, 20.55], ['ballast', 0.16, 75.1, 127.3, 20.7, 2],
  ['ballast', 0.13, 127.4, 268, 27.75, 29.05], ['fire', 0.1, 127.4, 268, 28.15, 29.05], ['water', 0.08, 127.4, 268, 28.5, 29.05],
  ...[7.93, 14.53, 21.13].flatMap((y) => [['fire', 0.1, 262.3, 289.7, y, 11.5], ['ballast', 0.12, 262.3, 289.7, y, 11.15], ['water', 0.07, 262.3, 289.7, y, 10.85]] as [Service, number, number, number, number, number][]),
  ['fire', 0.1, 56, 75.1, 5.15, 11.58], ['ballast', 0.12, 56, 75.1, 5.5, 11.58], ['waste', 0.07, 56, 75.1, 4.8, 11.58], ['fire', 0.09, 1, 21.9, 23.4, 15.6], ['ballast', 0.12, 1, 21.9, 23.4, 15.2], ['water', 0.07, 1, 21.9, 23.4, 14.9], ['ballast', 0.14, 336.1, 361.9, 7.4, 4.4], ['fire', 0.09, 336.1, 361.9, 7.4, 4.8]
];
const mains = (): Piece[] => [-1, 1].flatMap((d) => [...MAINS.map(([service, r, x0, x1, y, z]): Piece => ({ service, r, a: [x0, y, d * z], b: [x1, y, d * z] })),
  // and, on the lowest floor of the engine room, their stubs at the ship's side and down to the pumps
  ...MAINS.slice(0, 4).map(([service, r, x, , y, z]): Piece => ({ service, r, a: [x, y, d * z], b: [x, y, d * 22.05] })),
  ...([[108, 0], [104, 3], [112.8, d > 0 ? 0 : 2]] as const).flatMap(([x, k]): Piece[] => { const [service, , , , y, z] = MAINS[k], r = [0.14, 0.12, 0.12, 0.1][k] - (x === 112.8 && !k ? 0.02 : 0); return [{ service, r, a: [x, 2.3, d * 20.6], b: [x, y, d * 20.6] }, { service, r, a: [x, y, d * 20.6], b: [x, y, d * z] }]; })]);

/** Where the suction pipes of the fuel tanks beside the forward room go down. */
const FEET = [271.6, 266, 285.4, 279.7];
/** Ends that are as they should be: a blank flange where the last branch of a long pipe has left it, a drain valve, a spray head, or a suction foot at the bottom of a tank. */
export function blanks(): { at: V3; axis: number; r: number }[] {
  return [-1, 1].flatMap((d) => [...MAINS.filter(([, , x]) => x === 262.3 || x === 56).map(([, r, x, , y, z]) => ({ at: [x, y, d * z] as V3, axis: 0, r })), ...MAINS.filter(([, , , x]) => x === 268).map(([, r, , x, y, z]) => ({ at: [x, y, d * z] as V3, axis: 0, r })),
    ...[[86, 0.15], [86.5, 0.12], [87, 0.08], [87.5, 0.08]].map(([x, r]) => ({ at: [x, 2.3, d * 27.2] as V3, axis: 1, r })), { at: [87, 32.6, d * 29.6] as V3, axis: 2, r: 0.08 }, { at: [261.55, 32.6, d * 1.5] as V3, axis: 2, r: 0.05 }, ...[4, 10.8, 17.6].map((z) => ({ at: [261.55, 32.1, d * z] as V3, axis: 1, r: 0.035 })),
    ...FEET.map((x) => ({ at: [x, 3.1, d * 12.9] as V3, axis: 1, r: 0.13 }))]).concat([{ at: [281.4, 4.9, 6.1] as V3, axis: 0, r: 0.14 }, ...[83, 85.4].map((x) => ({ at: [x, 16, 23.9] as V3, axis: 2, r: 0.06 })), { at: [79.4, 6.9, -20.6] as V3, axis: 0, r: 0.3 }]);
}

/** Where the refrigerant arrives: the coolers of both cold stores. */
export const COLD = { x: 276.65, y: deckFloor(2) + 1.6, z: [9.8, 15.8] } as const;

/** Stretches that nobody sees on a walk, under the floor plates, behind linings and through the bulkheads. They join the pipes that are seen.
    The see-through ship draws them, and so does the view of where a pipe runs. */
function hidden(): Piece[] {
  const out: Piece[] = [], link = (service: Service, r: number, ...p: V3[]) => { for (let i = 1; i < p.length; i++) if (p[i].some((v, k) => v !== p[i - 1][k])) out.push({ service, r, a: p[i - 1], b: p[i] }); };
  for (const d of [-1, 1]) {
    // At the forward bulkhead the pipes of all floors meet, and so do both sides of the ship at the stern and at the bow. They cross at different heights
    for (const [k, [s, r, low, z0, z1, z2]] of ([['ballast', 0.15, 4.3, 21.35, 20.35, 19.45], ['water', 0.12, 4.9, 21.4, 20.73, 19.9], ['fuel', 0.08, 5.35, 21.45, 21.11, 20.25], ['fire', 0.08, 5.75, 21.45, 21.49, 20.55]] as const).entries()) { const up = 18 + k * 0.4; link(s, r, [127.3, low, d * z0], [127.4, low, d * z1], [127.4, 15.1, d * z1], [127.4, up, d * z1], [127.4, up, d * z2], [127.4, 20.7, d * z2], [127.3, 20.7, d * z2]); }
    link('ballast', 0.15, [127.3, 20.7, d * 2], [127.3, 20.7, d * 19.45]); link('fire', 0.05, [261.55, 32.6, d * 1.5], [261.55, 32.6, d * 24]); for (const z of [4, 10.8, 17.6]) link('fire', 0.035, [261.55, 32.6, d * z], [261.55, 32.1, d * z]); for (const [s, r, z] of [['ballast', 0.12, 11.15], ['water', 0.07, 10.85], ['fire', 0.09, 11.5]] as const) link(s, r, [289.7, 7.93, d * z], [289.7, 14.53, d * z], [289.7, 21.13, d * z]);
    // The risers go on to the pipes that lead aft, and the fuel riser to where a barge fills the tanks
    for (const [s, r, x, y] of [['ballast', 0.15, 86, 25.6], ['water', 0.1, 86.5, 25.3], ['fire', 0.09, 87.5, 25.9]] as const) link(s, r, [x, 22, d * 27.2], [x, y, d * 27.2], [x, y, d * 24], [75.1, y, d * 24]); link('fuel', 0.08, [87, 22, d * 27.2], [87, 32.6, d * 27.2], [87, 32.6, d * 29.6]);
    // Into the fuel tanks beside the forward room, down to their bottom
    for (const [x, next] of [[271.6, 266], [285.4, 279.7]]) { link('fuel', 0.13, [x, 7.5, d * 11.9], [x, 7.5, d * 12.9], [x, 3.1, d * 12.9]); link('fuel', 0.11, [x, 7.5, d * 12.9], [next, 7.5, d * 12.9], [next, 3.1, d * 12.9]); }
    // Each kind has a riser on the ship's side in the engine room, a main on every floor, and one along the passage: [kind, r, x of the riser, z under the flat, heights of the mains on the lowest floor and in the passage]
    for (const [s, r, x, z, low, pass] of [['ballast', 0.15, 86, 19.45, 4.3, 27.75], ['water', 0.1, 86.5, 19.9, 4.9, 28.5], ['fire', 0.09, 87.5, 20.55, 5.75, 28.15]] as const) {
      link(s, r, [89, low, d * 22.05], [x, low, d * 22.05], [x, low, d * 27.2]); link(s, r, [x, 20.7, d * z], [x, 20.7, d * 27.2]); link(s, r, [127.3, 20.7, d * z], [127.4, 20.7, d * 29.05], [127.4, pass, d * 29.05]);
      const k = { ballast: [263, 25.6, 11.15, 15.2, 261.95], water: [262.6, 25.3, 10.85, 14.9, 261.65], fire: [263.4, 25.9, 11.5, 15.6, 262.25] }[s]; // across the ship in the gap between two ballast tanks
      link(s, r, [k[4], pass, d * 29.05], [k[4], k[1], d * 29.05], [k[4], k[1], d * k[2]], [k[0], k[1], d * k[2]], [k[0], 7.93, d * k[2]]); link(s, r, [75.1, 20.7, d * z], [75.1, k[1], d * z], [75.1, k[1], d * 24], [21.9, k[1], d * 24], [21.9, 23.4, d * 24], [21.9, 23.4, d * k[3]]);
      if (s !== 'water') { const [a, b, t, v, c] = s === 'fire' ? [290.1, 335.8, 4.8, 2.05, 0.9] : [289.7, 336.1, 4.4, 1.75, 1.4], y = s === 'fire' ? 5.15 : 5.5; // forward in the pipe tunnel between the double bottom tanks
        link(s, r, [289.7, 7.93, d * k[2]], [a, 7.93, d * k[2]], [a, v, d * k[2]], [a, v, d * c], [b, v, d * c], [b, v, d * t], [b, 7.4, d * t], [336.1, 7.4, d * t]); link(s, r, [75.1, y, d * 11.58], [75.6, y, d * 11.58], [75.6, y, d * 27.2], [x, y, d * 27.2]); }
    }
    link('ballast', 0.12, [86, 20.7, d * 2], [86, 20.7, d * 19.45]); link('fuel', 0.08, [89, 5.35, d * 22.05], [87, 5.35, d * 22.05], [87, 5.35, d * 27.2]); link('fuel', 0.08, [87, 20.7, d * 20.25], [87, 20.7, d * 27.2]);
    link('waste', 0.07, [75.1, 4.8, d * 11.58], [75.6, 4.8, d * 11.58], [75.6, 0.95, d * 11.58], [75.6, 0.95, 1.55], [85.6, 0.95, 1.55]); link('fire', 0.05, [261.55, 32.6, d * 24], [261.55, 32.6, d * 29.05], [261.55, 28.15, d * 29.05]);
    // Pumps on the lowest floor, the oil coolers, starting air and exhaust boilers
    link('ballast', 0.14, [108, 2.35, d * 20.6], [108, 2.35, d * 20.1], [108, 3.1, d * 20.1]); link('fire', 0.1, [104, 2.35, d * 20.6], [104, 2.35, d * 20.4]);
    link('water', 0.12, [94.7, 2.6, d * 2.4], [94.7, 2.12, d * 2.4], [94.7, 2.12, d * 1.2], [101.5, 2.12, d * 1.2], [101.5, 2.12, d * 21.4], [101.5, 4.9, d * 21.4]); link('water', 0.1, [101.5, 2.12, d * 10], [100.5, 2.12, d * 10], [100.5, 2.6, d * 10]);
    const hot = d * 8.4 - 0.23, cold = d * 8.4 + 0.23; link('water', 0.1, [104.9, 10.9, cold], [104.7, 10.9, cold], [104.7, 9.85, cold], [104.7, 8.43, cold]); link('water', 0.1, [104.9, 9.85, cold], [104.7, 9.85, cold]);
    link('lube', 0.1, [104.9, 9.85, hot], [104.5, 9.85, hot], [104.5, 6, hot], [100.8, 6, hot], [100.5, 6, hot]); link('lube', 0.1, [103.4, 2.35, hot], [103.4, 2.35, d * 2.4], [100.4, 2.35, d * 2.4]);
    link('air', 0.08, [103.9, 15.6, d * 2.1], [103.9, 15.6, d * 8], [103.9, 15.2, d * 8], [100.5, 15.2, d * 8]); link('steam', 0.12, [88.6, 33.2, d * 10.6], [88.6, 26.9, d * 10.6], [90, 26.9, d * 10.6], [90, 26.9, 17]);
    // Coolers of the generators: the first one of each side for the outer generator, the second for the inner one
    for (const [x, inner] of [[117.3, 0], [121.3, 1]]) { const w = d * 12.2 - 0.216, s = d * 12.2 + 0.216, [yw, ys, zw, zs] = d > 0 ? [8.75, 8.75, 20.73, 20.35] : [4.9, 4.3, -21.4, -21.35]; link('water', 0.08, [x, 9.85, w], [x, yw, w], [x, yw, zw]); const out = x + 1.1; link('ballast', 0.08, [x, 10.7, s], [x, 9.85, s], [out, 9.85, s], [out, 9.85, d * 15], [out, ys, d * 15], [out, ys, zs]); link('water', 0.08, [x, 9.85, w], [x, 10.7, w], ...(inner ? [[x, 10.7, d * 5.2], [x, 5.5, d * 5.2]] : [[x - 0.2, 10.7, w], [x - 0.2, 5.5, w]]) as V3[]); }
  }
  for (const x of [107.9, 113.9]) { link('ballast', 0.15, [x, 8.9, 20.7], [x, 8.75, 20.35]); link('water', 0.14, [x, 9.05, 16], [x, 8.75, 16], [x, 8.75, 20.73]); link('water', 0.14, [x, 15.6, 16], [x, 15.6, 20.73], [x, 15.1, 20.73]); }
  // Starting air and working air from the compressor
  link('air', 0.07, [124.2, 22.2, -5.6], [124.2, 21.6, -5.6], [124.2, 21.6, -2.1], [111, 21.6, -2.1], [111, 12.8, -2.1]); link('air', 0.07, [111, 21.6, -2.1], [111, 21.6, 2.1], [111, 12.8, 2.1]); link('air', 0.05, [111, 21.6, -2.1], [111, 21.6, -23.6], [80.1, 21.6, -23.6], [80.1, 16.95, -23.6], [79, 16.95, -23.6], [79, 16.95, -25.4]);
  // Fresh water maker, drinking water, fuel on its way to the engines, steam from the boiler, and its feed water
  link('ballast', 0.08, [123.915, 9.9, -20.4], [123.915, 4.3, -20.4], [123.915, 4.3, -21.35]); link('water', 0.08, [121.915, 9.9, -20.4], [121.915, 4.9, -20.4], [121.915, 4.9, -21.4]); link('water', 0.08, [127.35, 13.6, -18.6], [127.35, 20.7, -18.6], [127.35, 20.7, -19.9]); link('water', 0.07, [80.1, 10.7, -25.6], [80.1, 10.7, -23.8], [81.5, 10.7, -23.8], [81.5, 20.7, -23.8], [81.5, 20.7, -19.9]);
  link('fuel', 0.07, [113.68, 10.5, -20.8], [113.68, 10.5, -20.3], [111.4, 10.5, -20.3], [111.4, 8.7, -20.3], [111.4, 8.7, -21.4]); link('fuel', 0.12, [120.4, 3.05, -20.4], [120.4, 2.65, -20.4], [120.4, 2.65, -21.2], [110.4, 2.65, -21.2]); link('fuel', 0.1, [271.4, 3.05, -9.8], [272.6, 3.05, -9.8]);
  link('steam', 0.1, [108.4, 12, -21.7], [108.4, 21.5, -21.7], [108.4, 21.5, 17], [93, 21.5, 17], [93, 22.5, 17]); link('steam', 0.1, [84.4, 21.9, -26.2], [84.4, 21.9, -23.8], [84.4, 21.9, 17], [84.4, 21.5, 17], [93, 21.5, 17]); link('water', 0.07, [85.88, 27.9, 18.1], [85.88, 27.9, 19], [86.8, 27.9, 19], [86.8, 27.9, 19.9]);
  // Ballast and bilge valves, the sea water pumps and filters, and foam
  link('ballast', 0.15, [117, 3.05, 18.1], [112.8, 3.05, 18.1], [112.8, 2.75, 18.1]); link('ballast', 0.12, [112.8, 2.35, 20.6], [112.8, 2.35, 19.3], [112.8, 2.75, 19.3]); link('fuel', 0.1, [112.8, 2.35, -20.6], [112.8, 2.35, -21.2], [112.8, 2.65, -21.2]); link('waste', 0.13, [119, 3.05, 20.5], [116.8, 3.05, 20.5], [116.8, 2.6, 20.5], [116.8, 2.6, 19.5]); link('ballast', 0.25, [89, 9.05, -20.6], [89, 9.05, -20.35], [89, 8.75, -20.35]); link('ballast', 0.15, [87, 11.3, 27.2], [86, 11.3, 27.2]); link('fire', 0.08, [86.35, 10.35, -24.6], [87.5, 10.35, -24.6], [87.5, 10.35, -27.2]);
  // Between the fuel tanks, and up into the house
  for (const z of [5, 8.6]) link('water', 0.09, [281.02, 15.27, z], [281.02, 21.13, z], [281.02, 21.13, 10.85]); link('water', 0.09, [277.8, 21.8, 8], [277.8, 21.8, 10.85], [277.8, 21.13, 10.85]); link('water', 0.07, [270.68, 21.88, 4.2], [270.68, 21.88, 5.2], [270.68, 21.88, 10.85], [270.68, 21.13, 10.85]);
  link('ballast', 0.12, [289.7, 4.9, 6.1], [289.7, 7.93, 6.1], [289.7, 7.93, 11.15]); link('sewage', 0.09, [271.8, 21.88, -3], [271.8, 27.5, -3], [278, 27.5, -3], [278, 27.5, -3.5]); link('water', 0.1, [260, 26.75, 25.75], [260, 28.5, 25.75], [260, 28.5, 29.05]);
  // The bilge pipe runs aft between the double bottom tanks to the bilge pumps, the refrigerant up to the cold stores, and the feed water up the casing to the exhaust gas boilers. Aft, the fuel pipes of both sides meet
  link('waste', 0.07, [262.3, 7.9, 5.2], [262.05, 7.9, 5.2], [262.05, 1.75, 5.2], [262.05, 1.75, 1.5], [113.7, 1.75, 1.5], [113.7, 0.95, 1.55]); const cold = COLD.y; link('cold', 0.05, [283.6, 13.7, 11.9], [283.6, 27.4, 11.9], [276.65, 27.4, 11.9], [276.65, cold, 11.9], [276.65, cold, 9.8]); link('cold', 0.05, [276.65, cold, 11.9], [276.65, cold, 15.8]);
  link('water', 0.07, [85.88, 32.8, 19], [85.88, 32.8, 18.1], [85.88, 32.8, 12.6], [86.6, 32.8, 12.6], [86.6, 44.2, 12.6], [86.6, 44.2, 7], [86.6, 46.2, 7], [87, 46.2, 7]); link('water', 0.07, [86.6, 44.2, 7], [86.6, 44.2, -7], [86.6, 46.2, -7], [87, 46.2, -7]); link('fuel', 0.08, [75.1, 20.7, -20.25], [75.1, 20.2, -20.25], [75.1, 20.2, 20.25], [75.1, 20.7, 20.25]);
  link('ballast', 0.16, [75.1, 20.7, -2], [75.1, 20.7, 2]);
  for (const [s, r, x, y, z, low] of [['water', 0.07, 1, 23.4, 14.9, 23.4], ['ballast', 0.12, 1, 23.4, 15.2, 23], ['fire', 0.09, 1, 23.4, 15.6, 22.6], ['ballast', 0.14, 361.9, 7.4, 4.4, 7.4], ['fire', 0.09, 361.9, 7.4, 4.8, 6.9]] as const) link(s, r, ...(low === y ? [[x, y, -z], [x, y, z]] : [[x, y, -z], [x, low, -z], [x, low, z], [x, y, z]]) as V3[]);
  return out;
}
let between: Piece[] | undefined;
/** The long pipes and the stretches between them: with the pipes of the machines and of the tanks, every pipe on board. */
export const joining = () => between ??= [...mains(), ...hidden()];

export class PipeWork {
  readonly pieces: Piece[] = []; readonly fixtures: Fixture[] = [];
  /** `machines`: the boxes of everything that has a page of its own. */
  constructor(readonly machines: { id: string; box: THREE.Box3 }[]) {
    const key = (...v: number[]) => v.map((x) => x.toFixed(2)).join(), seen = new Set<string>();
    for (const p of PIPES) { let from = 0; for (let i = 1; i < p.path.length; i++) { const a = p.path[i - 1], b = p.path[i]; this.pieces.push({ service: p.service, a, b, r: p.r, line: p.id, from }); from += Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); } }
    for (const s of [...drawn.flat(), ...joining()]) { const k = key(...s.a, ...s.b); if (!seen.has(k)) { seen.add(k); this.pieces.push(s); } }
    for (const f of placed.flat()) { const k = f.name + key(...f.box.min, ...f.box.max); if (!seen.has(k) && !RUNS.has(f.name)) { seen.add(k); this.fixtures.push(f); } }
  }
  /** How much is known now; more is added while rooms are built. */
  static get size() { return drawn.reduce((n, l) => n + l.length, 0); }
  /** Pipes that start, end or bend in a box. */
  at(box: THREE.Box3, margin = 0.12): Piece[] { const b = box.clone().expandByScalar(margin); return this.pieces.filter((s) => !s.line && (b.containsPoint(P.set(...s.a)) || b.containsPoint(P.set(...s.b)))); }
  /** Pipes that run through a box. */
  through(box: THREE.Box3): Piece[] { const b = box.clone().expandByScalar(0.1), ray = new THREE.Ray(); return this.pieces.filter((s) => { if (s.line) return false; A.set(...s.a); B.set(...s.b); const l = A.distanceTo(B); ray.set(A.clone(), B.clone().sub(A).divideScalar(l)); return !!ray.intersectBox(b, Q) && Q.distanceTo(A) <= l; }); }
  of(id: string): Piece[] { const lines = new Set(PIPES.filter((p) => p.ends.includes(id)).map((p) => p.id)), m = tankById[id] ? undefined : this.machines.find((x) => x.id === id); return [...this.pieces.filter((s) => s.line && lines.has(s.line)), ...(m ? this.at(m.box, 0.05) : [])]; }
  /** Everything of the same kind that these pipes lead to, and the machines, tanks and fixtures at their ends. */
  follow(seeds: Piece[]): { pieces: Piece[]; ids: string[]; fixtures: Fixture[] } {
    const found = new Set(seeds), queue = [...seeds]; while (queue.length) { const s = queue.pop()!; for (const t of this.pieces) if (!found.has(t) && t.service === s.service && touch(s, t)) { found.add(t); queue.push(t); } }
    const pieces = [...found], lines = new Set(pieces.map((s) => s.line)), ids = new Set(PIPES.filter((p) => lines.has(p.id)).flatMap((p) => p.ends)), own = pieces.filter((s) => !s.line), ends = (box: THREE.Box3) => { const b = box.clone().expandByScalar(0.05); return own.some((s) => b.containsPoint(P.set(...s.a)) || b.containsPoint(P.set(...s.b))); };
    for (const m of this.machines) if (!tankById[m.id] && ends(m.box)) ids.add(m.id);
    return { pieces, ids: [...ids], fixtures: this.fixtures.filter((f) => ends(f.box)) };
  }
}
