// The small things that make a room look used: cable ladders, sprinklers, supports and labels of pipes, feet of posts, drains, marks on the
// floor, and in a corridor the hinges, closers, skirtings and notices. Nothing here stands in the way or can be clicked. Metres.
import { breathe } from './lean';
import * as THREE from 'three';
import type { Door, FloorMap } from '../core/walk';
import { ENGINE, ENGINE_FLOORS, FLAT, FLAT_DOORS, GRATING, BOARDS_TO, TANK_TOP, Y } from '../core/walk-ship';
import { Build } from './rooms';
import { BLUE, BROWN, DARK, RED, SEA, Signs, span, STEEL, YELLOW, type V3 } from './walk-kit';

const sides = [-1, 1] as const, ZINC = 0xa9b1b3, CABLE = 0x23282b, CABLES = [0x23282b, 0x2b3136, 0x1d2124, 0x39332c], WHITE = 0xf2f2ec;
type Rect = readonly number[];
/** Cut a line from `a` to `c` where it passes one of the `gaps`. */
const pieces = (a: number, c: number, gaps: [number, number][]) => { const out: [number, number][] = []; let from = a; for (const [p, q] of [...gaps].sort((u, v) => u[0] - v[0])) { if (p > from) out.push([from, Math.min(p, c)]); from = Math.max(from, q); } if (from < c) out.push([from, c]); return out.filter(([p, q]) => q - p > 0.3); };

/** Two rails with rungs and a bundle of cables on it, along x. */
function cableLadder(b: Build, x0: number, x1: number, y: number, z: number, wide: number, hang: number) {
  for (const k of [-1, 1]) b.box(ZINC, x0, x1, y, y + 0.09, z + k * wide / 2 - 0.012, z + k * wide / 2 + 0.012, 0.42);
  for (let x = x0 + 0.15; x < x1; x += 0.45) b.box(ZINC, x - 0.02, x + 0.02, y, y + 0.02, z - wide / 2, z + wide / 2, 0.42);
  const n = Math.floor((wide - 0.06) / 0.055); for (let i = 0; i < n; i++) { if (i % 7 === 5) continue; const r = 0.018 + (i * 7 % 4) * 0.004, at = z - wide / 2 + 0.05 + i * 0.055; b.rod(CABLES[i % 4], [x0, y + 0.02 + r, at], [x1, y + 0.02 + r, at], r); }
  if (hang) for (let x = x0 + 0.6; x < x1; x += 2.4) { for (const k of [-1, 1]) b.rod(ZINC, [x, y - 0.03, z + k * (wide / 2 + 0.03)], [x, y + hang, z + k * (wide / 2 + 0.03)], 0.007); b.box(ZINC, x - 0.02, x + 0.02, y - 0.045, y - 0.005, z - wide / 2 - 0.06, z + wide / 2 + 0.06, 0.42); }
}
/** A pipe for cables, on clips, with a grey box where it ends. */
function conduit(b: Build, x: number, y0: number, y1: number, z: number, d: number, box = true) {
  b.rod(ZINC, [x, y0, z - d * 0.03], [x, y1, z - d * 0.03], 0.014); for (let y = y0 + 0.4; y < y1; y += 0.9) b.box(ZINC, x - 0.035, x + 0.035, y - 0.012, y + 0.012, ...span(d, Math.abs(z) - 0.05, Math.abs(z)), 0.45);
  if (!box) return; b.box(0xbfc6c6, x - 0.12, x + 0.12, y0 - 0.3, y0, ...span(d, Math.abs(z) - 0.1, Math.abs(z)), 0.5); for (const [p, q] of [[-0.09, -0.27], [0.09, -0.27], [-0.09, -0.03], [0.09, -0.03]]) b.rod(0x6c7578, [x + p, y0 + q, z - d * 0.1], [x + p, y0 + q, z - d * 0.106], 0.009); b.rod(ZINC, [x - 0.06, y0 - 0.34, z - d * 0.05], [x - 0.06, y0 - 0.3, z - d * 0.05], 0.018);
}
/** Water pipe below the ceiling with a nozzle every few metres. */
function nozzles(b: Build, x0: number, x1: number, y: number, z: number, hang: number, step = 3) {
  b.rod(RED, [x0, y, z], [x1, y, z], 0.027); for (let x = x0 + 0.8; x < x1 - 0.1; x += step) { b.rod(RED, [x, y - 0.1, z], [x, y, z], 0.016); b.rod(0xc8a24a, [x, y - 0.15, z], [x, y - 0.1, z], 0.02); b.rod(0xc8a24a, [x, y - 0.165, z], [x, y - 0.16, z], 0.036); b.rod(ZINC, [x + 0.4, y, z], [x + 0.4, y + hang, z], 0.006); b.box(ZINC, x + 0.385, x + 0.415, y - 0.034, y + 0.034, z - 0.034, z + 0.034, 0.4); }
}

const POSTS = [[76.4, 5.6], [76.4, 16.6], [104.3, 9.6], [113.4, 9], [113.4, 15.6], [125.6, 9], [125.6, 17.6]] as const;
/** Everything small in the engine room. `inner`: half the width between the walls at a place. `free`: the floor of each level, where nothing stands. */
export async function engineRoomDetail(b: Build, signs: Signs, inner: (x: number, y: number) => number, free: (n: number, x: number, z: number) => number) {
  const E = ENGINE, levels = [{ n: TANK_TOP, y: Y.tankTop, holes: [] as Rect[] }, ...ENGINE_FLOORS.map((f) => ({ n: f.id, y: f.y, holes: f.holes as Rect[] }))].sort((p, q) => p.y - q.y), lids = [...levels.slice(1).map((l) => l.y - 0.12), E.roof];
  for (const [i, { n, y }] of levels.entries()) {
    const top = lids[i], above = levels[i + 1]?.holes ?? [[88, 104, -16, 16]], gaps = (z: number) => above.filter((r) => z > r[2] - 0.3 && z < r[3] + 0.3).map((r): [number, number] => [r[0] - 0.2, r[1] + 0.2]);
    for (const d of sides) {
      await breathe();
      for (const z of [17.35, 9.4, 3.2]) for (const [p, q] of pieces(E.aft + 0.4, E.fore - 0.4, [...gaps(d * z), ...(n === FLAT && z < 9.5 ? [[87, BOARDS_TO + 0.3]] as [number, number][] : [])])) nozzles(b, p, q, top - 0.62, d * z, 0.62);
      // A cable ladder high up along the side, with pipes that lead down to small boxes
      const low = y < Y.flat - 1, from = low ? E.tankFrom + 0.6 : E.aft + 6, z = Math.min(inner(from + 1, top - 1.2), inner(E.fore - 1, top - 1.2)) - 0.55; cableLadder(b, from, E.fore - 0.4, top - 1.25, d * z, 0.42, 1.1);
      if (low) for (let x = from + 2.2, k = 0; x < E.fore - 1; x += 6.4, k++) { const wall = inner(x, y + 2); if (n === TANK_TOP) conduit(b, x, y + 4.0, top - 1.2, d * (wall - 0.02), d); else conduit(b, x, y + 1.55, top - 1.2, d * (wall - 0.02), d, true); if (k % 3 === 1 && n !== TANK_TOP) signs.put(['Hearing protection\nmust be worn', 'Mind your head', 'Keep clear of\nmoving parts'][(k + i) % 3], [x + 0.9, y + 1.75, d * (wall - 0.015)], d > 0 ? 2 : 0, 0.62, 0.3, { back: k % 2 ? '#1d5d96' : '#f1c21b', ink: k % 2 ? '#ffffff' : '#20282c', size: 0.62, rows: 2 }); }
      await breathe();
      // Small pipes along both bulkheads
      for (const [x, s] of [[E.aft, 1], [E.fore, -1]] as const) for (const [k, c] of [ZINC, ZINC, 0xc9cdd0].entries()) { const h = top - 0.95 - k * 0.09; b.rod(c, [x + s * 0.24, h, d * 3], [x + s * 0.24, h, d * (inner(x + s, h) - 1.2)], 0.02 + k * 0.006); }
      // Feet and bands of the posts, and their numbers
      for (const [k, [x, z2]] of POSTS.entries()) {
        if (z2 < 9.2 && y >= Y.flat || n !== TANK_TOP && above.length && levels[i].holes.some((r) => x > r[0] && x < r[1] && d * z2 > r[2] && d * z2 < r[3])) continue; const r = y >= Y.flat ? 0.14 : 0.16; if (n === FLAT && Math.abs(z2) < 9.45 && x < BOARDS_TO) continue;
        b.box(ZINC, x - 0.28, x + 0.28, y, y + 0.022, d * z2 - 0.28, d * z2 + 0.28, 0.5); for (const p of [-1, 1]) { for (const q of [-1, 1]) bolt(b, [x + p * 0.22, y + 0.022, d * z2 + q * 0.22], 0.02); b.box(0xdfe3db, x + Math.min(p * r, p * (r + 0.1)), x + Math.max(p * r, p * (r + 0.1)), y + 0.02, y + 0.2, d * z2 - 0.008, d * z2 + 0.008); b.box(0xdfe3db, x - 0.008, x + 0.008, y + 0.02, y + 0.2, d * z2 + Math.min(p * r, p * (r + 0.1)), d * z2 + Math.max(p * r, p * (r + 0.1))); }
        for (let s = 0; s < 6; s++) b.rod(s % 2 ? 0x24292c : YELLOW, [x, y + 0.85 + s * 0.1, d * z2], [x, y + 0.95 + s * 0.1, d * z2], r + 0.0065);
        b.rod(ZINC, [x, y + 1.5, d * (z2 + r + 0.02)], [x, top - 0.45, d * (z2 + r + 0.02)], 0.014); b.box(0xbfc6c6, x - 0.08, x + 0.08, y + 1.34, y + 1.56, ...span(d, z2 + r, z2 + r + 0.08), 0.5); if (k % 2 === 0) for (const turn of [1, 3]) signs.put(`${'ABCDE'[i]}${k + 1}${d < 0 ? 'P' : 'S'}`, [x + (turn === 1 ? r + 0.008 : -r - 0.008), y + 2.05, d * z2], turn, 0.2, 0.12, { back: '#20282c', ink: '#ffffff', size: 0.74 });
      }
    }
    if (y < Y.middle + 0.1) for (const d of sides) for (const [x, z] of [[86, 16], [94, 16], [102.4, 16], [86, 4.8], [94, 4.8], [102.4, 4.8]]) { if (n !== TANK_TOP && n !== GRATING) continue; b.box(ZINC, x - 0.15, x + 0.15, y, y + 0.016, d * z - 0.15, d * z + 0.15, 0.5); for (const p of [-1, 1]) for (const q of [-1, 1]) bolt(b, [x + p * 0.11, y + 0.016, d * z + q * 0.11], 0.016); if (n === TANK_TOP) for (let s = 0; s < 6; s++) b.rod(s % 2 ? 0x24292c : YELLOW, [x, y + 0.9 + s * 0.08, d * z], [x, y + 0.98 + s * 0.08, d * z], 0.0745); }
    await breathe();
    marks(b, n, y, free);
  }
  // Long pipes along the tanks: brackets on the wall, and names with the way the water goes
  for (const d of sides) {
    for (let x = E.tankFrom + 1.1; x < E.tankTo; x += 2.3) { b.box(ZINC, x - 0.035, x + 0.035, 3.95, 6.05, ...span(d, 21.56, 21.62), 0.45); for (const h of [4.05, 5.95]) b.box(ZINC, x - 0.03, x + 0.03, h - 0.03, h + 0.03, ...span(d, 21.62, E.tanks), 0.45); for (const [y, r] of [[4.3, 0.17], [4.9, 0.12], [5.35, 0.09], [5.75, 0.11]] as const) { b.box(ZINC, x - 0.03, x + 0.03, y - r - 0.045, y - r, ...span(d, 21.2, 21.58), 0.45); const g = new THREE.TorusGeometry(r + 0.008, 0.008, 5, 16, Math.PI * 1.1).rotateY(Math.PI / 2).rotateX(0).translate(x, y, d * (y === 4.3 ? 21.35 : y === 4.9 ? 21.4 : 21.45)); b.add(ZINC, g, 0.4); } }
    for (const [k, [name, y, z, r, c, back]] of ([['Sea water', 4.3, 21.35, 0.17, SEA, '#0f6b3c'], ['Fresh water', 4.9, 21.4, 0.12, BLUE, '#1d5d96'], ['Fuel oil', 5.35, 21.45, 0.09, BROWN, '#5d3f22'], ['Fire water', 5.75, 21.45, 0.11, RED, '#9c2018']] as const).entries()) for (let x = 92.9 + (k % 2) * 0.5; x < E.tankTo - 1; x += 11.5) {
      for (const e of [-0.42, 0.42]) b.rod(WHITE, [x + e - 0.03, y, d * z], [x + e + 0.03, y, d * z], r + 0.004); void c; signs.put(name, [x, y, d * (z - r - 0.006)], d > 0 ? 2 : 0, 0.62, Math.min(0.13, r * 1.3), { back, ink: '#ffffff', size: 0.72 });
    }
  }
  // The outside of the switchboard rooms: panels with their joints, a plinth, a cable ladder on top and notices
  { const x0 = 87.4, x1 = BOARDS_TO, z = 9.45, top = Y.flat + 3, doors = FLAT_DOORS.filter((d) => d.along === 'x' && Math.abs(Math.abs(d.at) - 9.4) < 0.1).map((d): [number, number, number] => [Math.sign(d.at), d.mid - 0.55, d.mid + 0.55]);
    for (const d of sides) { const own = doors.filter((q) => q[0] === d).map(([, p, q]): [number, number] => [p, q]); for (const [p, q] of pieces(x0, x1, own)) { b.box(0x5f6b70, p, q, Y.flat, Y.flat + 0.14, ...span(d, z, z + 0.012), 0.5); b.box(0xd7d6cd, p, q, Y.flat + 1.02, Y.flat + 1.1, ...span(d, z, z + 0.014), 0.45); for (let x = Math.ceil(p / 1.2) * 1.2; x < q; x += 1.2) { b.box(0xd7d6cd, x - 0.022, x + 0.022, Y.flat + 0.14, top, ...span(d, z, z + 0.01), 0.45); for (let h = 0.4; h < 2.9; h += 0.5) b.rod(0x9aa3a5, [x, Y.flat + h, d * (z + 0.008)], [x, Y.flat + h, d * (z + 0.014)], 0.009); } }
      cableLadder(b, x0 + 0.5, x1 - 0.5, top + 0.25, d * (z - 0.5), 0.6, 0); for (let x = x0 + 2; x < x1; x += 4.8) for (const k of [-0.2, 0.2]) b.box(ZINC, x - 0.03, x + 0.03, top + 0.1, top + 0.25, ...span(d, z - 0.5 + k - 0.03, z - 0.5 + k + 0.03), 0.45);
      for (const x of [90.6, 97.8, 111, 118.2]) { signs.put('Danger\nHigh voltage', [x, Y.flat + 1.75, d * (z + 0.006)], d > 0 ? 0 : 2, 0.5, 0.34, { back: '#f1c21b', ink: '#20282c', size: 0.7, rows: 3 }); conduit(b, x + 1.5, Y.flat + 1.45, top + 0.2, d * (z + 0.13), -d * -1); } }
    for (const [x, s, turn] of [[x0 - 0.05, -1, 3], [x1 + 0.05, 1, 1]] as const) for (const [p, q] of pieces(-9.45, 9.45, [[-0.55, 0.55]])) { const at = (t: number): [number, number] => s > 0 ? [x, x + t] : [x - t, x]; b.box(0x5f6b70, ...at(0.012), Y.flat, Y.flat + 0.14, p, q, 0.5); b.box(0xd7d6cd, ...at(0.014), Y.flat + 1.02, Y.flat + 1.1, p, q, 0.45); for (let v = Math.ceil(p / 1.2) * 1.2; v < q; v += 1.2) b.box(0xd7d6cd, ...at(0.01), Y.flat + 0.14, top, v - 0.022, v + 0.022, 0.45); signs.put('Authorised persons only', [x + s * 0.006, Y.flat + 1.75, (p + q) / 2], turn, 0.7, 0.16, { back: '#9c2018', ink: '#ffffff' }); }
  }
}
/** Loose things along the forward bulkhead. People walk round them, so they belong to the room itself and not to its small details. */
export function looseGoods(b: Build) {
  const wall = ENGINE.fore - 0.3;
  // A work bench with a vice, drawers, and tools on a board above it
  { const y = Y.tankTop, x0 = wall - 0.7, z0 = -1.5, z1 = 1.5; b.box(0x8a5f38, x0 - 0.03, wall, y + 0.86, y + 0.92, z0, z1, 0.6); for (const z of [z0 + 0.05, z1 - 0.1]) for (const x of [x0 + 0.02, wall - 0.08]) b.box(0x3f5b6b, x, x + 0.06, y, y + 0.86, z, z + 0.06, 0.5); b.box(0x3f5b6b, x0 + 0.03, wall - 0.04, y + 0.2, y + 0.25, z0 + 0.1, z1 - 0.1, 0.5);
    b.box(0x2f6f9a, x0 + 0.01, wall - 0.1, y + 0.25, y + 0.84, 0.5, 1.3, 0.4); for (let i = 0; i < 4; i++) { b.box(0x3b82ae, x0 - 0.006, x0 + 0.012, y + 0.27 + i * 0.143, y + 0.4 + i * 0.143, 0.52, 1.28, 0.4); b.rod(0xd5dadc, [x0 - 0.02, y + 0.36 + i * 0.143, 0.72], [x0 - 0.02, y + 0.36 + i * 0.143, 1.08], 0.007); }
    b.box(0x35565f, x0 + 0.06, x0 + 0.28, y + 0.92, y + 1.02, -1.15, -0.95, 0.45); b.box(0x35565f, x0 + 0.02, x0 + 0.1, y + 1.0, y + 1.12, -1.17, -0.93, 0.45); b.box(0x35565f, x0 + 0.14, x0 + 0.24, y + 1.0, y + 1.12, -1.17, -0.93, 0.45); b.rod(0xc8cdcf, [x0 - 0.1, y + 1.03, -1.05], [x0 + 0.1, y + 1.03, -1.05], 0.014); b.rod(0xc8cdcf, [x0 - 0.09, y + 1.03, -1.18], [x0 - 0.09, y + 1.03, -0.92], 0.008);
    b.box(0xd8dad4, wall + 0.02, wall + 0.06, y + 1.1, y + 1.9, z0, z1, 0.7); for (let i = 0; i < 9; i++) { const z = -1.3 + i * 0.17, l = 0.42 - i * 0.03; b.rod(0xaeb6b8, [wall + 0.008, y + 1.78 - l, z], [wall + 0.008, y + 1.78, z], 0.011 - i * 0.0005); b.box(0xaeb6b8, wall, wall + 0.02, y + 1.76, y + 1.82, z - 0.025, z + 0.025, 0.35); b.box(0xaeb6b8, wall, wall + 0.02, y + 1.74 - l, y + 1.8 - l, z - 0.022, z + 0.022, 0.35); } for (let i = 0; i < 4; i++) { const z = 0.5 + i * 0.22; b.rod(0xb04a2a, [wall + 0.005, y + 1.25, z], [wall + 0.005, y + 1.6, z], 0.014); b.box(0x59646a, wall - 0.03, wall + 0.03, y + 1.6, y + 1.66, z - 0.06, z + 0.06, 0.4); } }
  // Oil drums in a tray that catches what they spill, and bins for three kinds of waste
  { const y = Y.flat, x = wall - 0.42; b.box(0xe9c13b, x - 0.42, x + 0.4, y, y + 0.05, 22.1, 24.6, 0.5); for (const z of [22.1, 24.55]) b.box(0xe9c13b, x - 0.42, x + 0.4, y + 0.05, y + 0.2, z, z + 0.05, 0.5); for (const e of [x - 0.42, x + 0.35]) b.box(0xe9c13b, e, e + 0.05, y + 0.05, y + 0.2, 22.15, 24.55, 0.5);
    for (const [i, c] of [0x2b5f8c, 0x2b5f8c, 0xb0392c].entries()) { const z = 22.6 + i * 0.75; b.rod(c, [x, y + 0.06, z], [x, y + 0.94, z], 0.288); for (const h of [0.07, 0.35, 0.64, 0.93]) b.rod(c, [x, y + h - 0.013, z], [x, y + h + 0.013, z], 0.3); b.rod(0x3c464c, [x, y + 0.94, z], [x, y + 0.95, z], 0.27); b.rod(0xc8cdcf, [x - 0.14, y + 0.95, z], [x - 0.14, y + 0.975, z], 0.03); }
    for (const [i, c] of [0x3a8a55, 0xd9b526, 0x3f7fb5].entries()) { const z = -22.4 - i * 0.68; b.box(c, x - 0.26, x + 0.26, y + 0.06, y + 0.86, z - 0.25, z + 0.25, 0.5); b.box(c, x - 0.31, x + 0.28, y + 0.86, y + 0.93, z - 0.28, z + 0.28, 0.45); for (const k of [-0.2, 0.2]) b.rod(0x24292c, [x + 0.2, y + 0.07, z + k - 0.02], [x + 0.2, y + 0.07, z + k + 0.02], 0.07); } }
}
function bolt(b: Build, [x, y, z]: V3, r: number) { b.add(0x8d9799, new THREE.CylinderGeometry(r, r, r, 6).translate(x, y + r / 2, z), 0.35); }
/** Drains, covers of the tanks below and yellow lines, where the floor is free. */
function marks(b: Build, n: number, y: number, free: (n: number, x: number, z: number) => number) {
  const lie = y + 0.0035;
  for (const d of sides) for (const z of n === TANK_TOP ? [16.55, 17.85] : [17.0, 18.3]) { let from: number | null = null; for (let x = 86; x <= 126.5; x += 0.25) { const ok = free(n, x, d * z) > 0.12 && x < 126.3; if (ok && from === null) from = x; if (!ok && from !== null) { if (x - from > 1) b.box(YELLOW, from, x - 0.25, y, lie, d * z - 0.04, d * z + 0.04, 0.5); from = null; } } }
  if (n === TANK_TOP) for (const [x, z] of [[107.5, 5.4], [107.5, -5.4], [121, 14.4], [115, -13.8], [79, 2], [84, -14]] as const) if (free(n, x, z) > 0.55) {
    const g = new THREE.CylinderGeometry(0.3, 0.3, 0.02, 32).scale(1.35, 1, 1).translate(x, y + 0.01, z); b.add(0x6f7c78, g, 0.5); for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8; bolt(b, [x + Math.cos(a) * 0.36, y + 0.02, z + Math.sin(a) * 0.255], 0.012); } for (const k of [-0.14, 0.14]) b.rod(STEEL, [x + k, y + 0.045, z - 0.05], [x + k, y + 0.045, z + 0.05], 0.008);
  }
  for (const x of [80.5, 87, 106.2, 117.6, 124]) for (const z of [-20.2, -13, 0.8, 13, 20.2]) if (free(n, x, z) > 0.35) { b.box(0x3a4345, x - 0.13, x + 0.13, y, y + 0.005, z - 0.13, z + 0.13, 0.6); for (let i = 0; i < 5; i++) b.box(ZINC, x - 0.11, x + 0.11, y, y + 0.009, z - 0.1 + i * 0.044, z - 0.076 + i * 0.044, 0.4); }
}

/** What belongs to a corridor between `x0` and `x1`, from `z0` to `z1`. `spots`: what already hangs on its walls, as [x, z, half its width]. */
export function corridorDetail(b: Build, signs: Signs, n: number, y: number, high: number, [x0, x1, z0, z1]: [number, number, number, number], doors: Door[], spots: [number, number, number][], lamps: number[]) {
  const mid = (x0 + x1) / 2, top = y + high;
  for (const [x, s] of [[x0, 1], [x1, -1]] as const) {
    const own = doors.filter((d) => d.along === 'z' && Math.abs(d.at - x) < 0.12), cuts = own.map((d): [number, number] => [d.mid - d.width / 2 - 0.025, d.mid + d.width / 2 + 0.025]), at = (a: number, c: number): [number, number] => s > 0 ? [x + a, x + c] : [x - c, x - a];
    // A rounded skirting, a green line that glows in the dark above it, and a trim below the ceiling
    for (const [p, q] of pieces(z0, z1, s > 0 ? [...cuts, [-1.2, 0]] : cuts)) { b.box(0x59646a, ...at(0.012, 0.02), y, y + 0.1, p, q, 0.45); b.box(0x59646a, ...at(0.012, 0.045), y, y + 0.012, p, q, 0.45); b.box(0xc9ccc6, ...at(0, 0.012), y + 0.268, y + 0.332, p, q, 0.35); b.box(0xd3e8b4, ...at(0.012, 0.0135), y + 0.28, y + 0.32, p, q, 0.5); }
    b.box(0xd9dcda, ...at(0, 0.03), top - 0.035, top, z0, z1, 0.4);
    for (const d of own) {
      if (d.kind === 'fire' || d.kind === 'lift') continue; const l = d.mid - d.width / 2, r = d.mid + d.width / 2;
      // A flat frame round the door, a metal strip on the floor, and a plate that says how long the door holds back a fire
      for (const [p, q] of [[l - 0.075, l + 0.012], [r - 0.012, r + 0.075]]) b.box(0xa5afb3, ...at(0, 0.019), y, y + 2.15, p, q, 0.38); b.box(0xa5afb3, ...at(0, 0.019), y + 2.085, y + 2.15, l - 0.075, r + 0.075, 0.38); b.box(ZINC, d.at - 0.065, d.at + 0.065, y, y + 0.008, l + 0.04, r - 0.04, 0.35);
      for (const h of [0.25, 1.05, 1.85]) { const e = d.hinge > 0 ? r - 0.03 : l + 0.03; b.rod(0xc8cdcf, [x + s * 0.024, y + h - 0.05, e], [x + s * 0.024, y + h + 0.05, e], 0.009); }
      const side = d.hinge > 0 ? l - 0.19 : r + 0.19; if (!cuts.some(([p, q]) => side > p - 0.06 && side < q + 0.06) && !spots.some(([a, c, w]) => Math.abs(a - x) < 0.5 && Math.abs(c - side) < w + 0.08)) { b.box(0xf3f3ee, ...at(0, 0.01), y + 1.03, y + 1.115, side - 0.043, side + 0.043, 0.35); b.box(0xffffff, ...at(0.01, 0.015), y + 1.045, y + 1.1, side - 0.025, side + 0.025, 0.3); }
    }
    // Pictures, notices and the plan of the deck, where there is a free stretch of wall
    const taken = [...cuts.map(([p, q]): [number, number] => [p - 0.3, q + 0.3]), ...spots.filter(([a]) => Math.abs(a - x) < 0.5).map(([, c, w]): [number, number] => [c - w - 0.15, c + w + 0.15]), ...(s > 0 ? [[-1.3, 5.7]] as [number, number][] : [])]; let k = 0;
    for (const [p, q] of pieces(z0 + 0.4, z1 - 0.4, taken)) { if (q - p < 0.95) continue; const c = (p + q) / 2, i = (k++ + (s > 0 ? 0 : 2)) % 4, w = [0.66, 0.5, 0.7, 0.44][i], h = [0.5, 0.36, 0.4, 0.6][i], v = y + 1.56, face = x + s * 0.017; b.box([0x8a9397, 0x8a9397, 0x6a4a2f, 0x8a9397][i], ...at(0, 0.016), v - h / 2 - 0.022, v + h / 2 + 0.022, c - w / 2 - 0.022, c + w / 2 + 0.022, 0.35);
      signs.put([`Deck ${n}\nFire and safety plan\nYou are here`, 'Muster station\nmain deck, starboard', 'Notice board\nNo smoking in cabins\nQuiet hours 20:00 to 08:00', 'In case of fire\n1 Sound the alarm\n2 Close the doors\n3 Go to your station'][i], [face, v, c], s > 0 ? 1 : 3, w, h, { back: ['#f7f7f2', '#12733f', '#efe6d0', '#9c2018'][i], ink: ['#20282c', '#ffffff', '#3a2c1c', '#ffffff'][i], size: 0.66, rows: 4 }); }
  }
  // Ceiling: nozzles, loudspeakers and covers between the lamps
  lamps.forEach((z, i) => { const e = z + 1.25; if (e < z1 - 0.3) { b.rod(0xf0f0ec, [mid, top - 0.008, e], [mid, top, e], 0.042); b.rod(0xc8a24a, [mid, top - 0.05, e], [mid, top - 0.008, e], 0.009); b.rod(0xd5dadc, [mid, top - 0.054, e], [mid, top - 0.05, e], 0.021); } const f = z - 1.15; if (i % 2 === 0 && f > z0 + 0.3) { b.rod(0xe9eae6, [mid, top - 0.014, f], [mid, top, f], 0.115); for (let r = 1; r < 5; r++) b.add(0x7f888b, new THREE.TorusGeometry(r * 0.022, 0.0035, 4, 24).rotateX(Math.PI / 2).translate(mid, top - 0.014, f), 0.5); } else if (f > z0 + 0.3) { for (const [p, q, a, c] of [[-0.15, 0.15, -0.15, -0.135], [-0.15, 0.15, 0.135, 0.15], [-0.15, -0.135, -0.135, 0.135], [0.135, 0.15, -0.135, 0.135]]) b.box(0xf0f0ec, mid + p, mid + q, top - 0.012, top, f + a, f + c, 0.4); for (let q = -4; q <= 4; q++) b.box(0xe3e5e1, mid - 0.135, mid + 0.135, top - 0.011, top - 0.002, f + q * 0.029 - 0.004, f + q * 0.029 + 0.004, 0.4); b.box(DARK, mid - 0.135, mid + 0.135, top - 0.002, top, f - 0.135, f + 0.135, 0.9); } });
}
