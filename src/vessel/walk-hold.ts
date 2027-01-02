// Cargo hold 3 as somebody sees it who climbs down into it: thirty metres from the hatch covers to the floor, with the cell guides, the
// containers that stand in them, and the stairs along the forward bulkhead. The port side is loaded and the starboard side is nearly empty,
// as in the view from outside (see twin-island/holds.ts). Metres.
import { REGIONS } from './soft-shade';
import * as THREE from 'three';
import { breathe } from './lean';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { FloorMap } from '../core/walk';
import { CARGO_HOLD as C, HOLD, HOLD_DOOR, HOLD_TOWER, Y } from '../core/walk-ship';
import type { Space } from './indoor';
import { BOX, hatchOf, loaded, rowAt, TIER, tierAt } from './twin-island/holds';
import { HOLDS, hull } from './twin-island/ship';
import type { Place } from './walk-ends';
import { box3, DARK, floorSurface, FRAME, grateSurface, PAINT, rails, RED, sheet, sheetWith, span, STEEL, towerStairs, YELLOW, lampArms, type Deck } from './walk-kit';

const sides = [-1, 1] as const, GREEN = { back: '#12733f', ink: '#ffffff' }, NAVY = { back: '#0f3050', ink: '#ffffff' };
const COLORS = [0xa8322d, 0x23507f, 0xd9dbd8, 0x2f7f78, 0xc98d2b, 0x7f3a2e, 0x8d9598, 0x243447];

/** A forty-foot container with its corrugated sides, corner posts and doors, in white: every one gets its own colour. */
function container(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [], l = BOX.l / 2, h = BOX.h, w = BOX.w / 2, tint = (g: THREE.BufferGeometry, v: number) => { const q = g.index ? g.toNonIndexed() : g; q.deleteAttribute('uv'); q.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: q.attributes.position.count * 3 }, () => v), 3)); parts.push(q); };
  const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, v = 1) => tint(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), v);
  /** Folded steel from one corner to the other. `at` turns a place along the wall and a depth into a point; `turn` keeps it facing outwards. */
  const folded = (length: number, at: (u: number, y: number, deep: number) => [number, number, number], turn: boolean) => {
    const n = Math.round(length / 0.28), line: [number, number][] = [[-length / 2, 0]]; for (let i = 0; i < n; i++) { const u = -length / 2 + length * i / n, s = length / n; line.push([u + s * 0.3, 0], [u + s * 0.42, 0.036], [u + s * 0.78, 0.036], [u + s * 0.9, 0]); } line.push([length / 2, 0]);
    const p: number[] = []; for (let i = 1; i < line.length; i++) { const a = at(line[i - 1][0], 0.14, line[i - 1][1]), b = at(line[i][0], 0.14, line[i][1]), c = at(line[i][0], h - 0.08, line[i][1]), d = at(line[i - 1][0], h - 0.08, line[i - 1][1]); p.push(...(turn ? [a, c, b, a, d, c] : [a, b, c, a, c, d]).flat()); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); tint(g, 0.96);
  };
  folded(BOX.l - 0.3, (u, y, d) => [u, y, w - 0.03 - d], false); folded(BOX.l - 0.3, (u, y, d) => [u, y, -w + 0.03 + d], true); folded(BOX.w - 0.3, (u, y, d) => [-l + 0.03 + d, y, u], false);
  for (const x of [-1, 1]) for (const z of [-1, 1]) { const [a, b] = x > 0 ? [l - 0.16, l] : [-l, -l + 0.16], [c, d] = z > 0 ? [w - 0.16, w] : [-w, -w + 0.16]; box(a, b, 0.12, h - 0.12, c, d); for (const y of [0, h - 0.12]) box(a - (x > 0 ? 0.02 : 0), b + (x < 0 ? 0.02 : 0), y, y + 0.12, c, d, 0.62); }
  for (const z of [-1, 1]) for (const [y0, y1] of [[0.02, 0.17], [h - 0.1, h - 0.01]]) box(-l + 0.16, l - 0.16, y0, y1, z > 0 ? w - 0.09 : -w, z > 0 ? w : -w + 0.09); for (const [y0, y1] of [[0.02, 0.17], [h - 0.12, h - 0.01]]) for (const x of [-1, 1]) box(x > 0 ? l - 0.09 : -l, x > 0 ? l : -l + 0.09, y0, y1, -w + 0.16, w - 0.16);
  box(-l + 0.05, l - 0.05, h - 0.05, h - 0.03, -w + 0.05, w - 0.05, 0.92); box(-l + 0.05, l - 0.05, 0.12, 0.16, -w + 0.05, w - 0.05, 0.4);
  // Two doors at the forward end, with the bars that lock them
  for (const z of [-1, 1]) { box(l - 0.08, l - 0.03, 0.17, h - 0.12, z > 0 ? 0.01 : -w + 0.16, z > 0 ? w - 0.16 : -0.01, 0.97); for (const o of [0.26, 0.78]) { box(l - 0.03, l - 0.004, 0.13, h - 0.1, z * o - 0.017, z * o + 0.017, 0.78); for (const y of [0.3, 1.1, 1.25, h - 0.4]) box(l - 0.035, l, y, y + 0.07, z * o - 0.05, z * o + 0.05, 0.7); } box(l - 0.02, l + 0.002, 1.16, 1.2, z * 0.3, z * 0.3 + z * 0.4 > z * 0.3 ? z * 0.3 + 0.4 : z * 0.3 + 0.001, 0.7); }
  return mergeGeometries(parts);
}

export async function buildHold(p: Place): Promise<Deck> {
  const { b, under, signs, solid, lay } = p, h = HOLDS.find((q) => q.no === 3)!, bay = h.bays[0], F = Y.hold, H = C.house, D = Y.main - 0.1, pairs = bay.pairs[0], W = C.z, hx0 = H.x0 + 0.08, hx1 = H.x1 - 0.08, hz0 = H.z0 + 0.08, hz1 = H.z1 - 0.08, hy = H.y1 - 0.08, top = HOLD_TOWER.near;
  const { open } = hatchOf(hull, bay.x, 24, pairs), hatch = [bay.x - BOX.l / 2 - 0.45, bay.x + BOX.l / 2 + 0.45, -open, open] as const, cover = C.cover, a = bay.x - BOX.l / 2, c = bay.x + BOX.l / 2, mid = HOLD_DOOR.mid;
  // Floor, painted red-brown; bulkheads with stiffeners; the sides, which are the inner walls of the ballast tanks
  await breathe(); const floor = floorSurface('steel', 0x8a5a4c).clone(); floor.roughness = 0.95; floor.color.setHex(0x7d5a50); lay(floor, sheet(C.x0 - 0.1, C.x1 + 0.1, -W - 0.1, W + 0.1, F));
  await breathe(); const steel = floorSurface('steel', 0x9aa6a0).clone(); steel.roughness = 0.95; steel.color.setHex(0x73877c);
  await breathe(); solid(C.x0 - 0.1, C.x0, F, D, -W, W, 0xc3ccc8); solid(C.x1, C.x1 + 0.1, F, D, -W, W, 0xc3ccc8); for (const d of sides) solid(C.x0 - 0.1, C.x1 + 0.1, F, D, ...span(d, W, W + 0.08), 0xc9d1cd);
  await breathe(); for (let z = -24.4; z <= 24.5; z += 1.22) { b.box(FRAME, C.x0, C.x0 + 0.14, F, D, z - 0.04, z + 0.04, 0.7); if (z < HOLD_TOWER.lanes[0] - 0.9 || z > HOLD_TOWER.lanes[1] + 0.9) b.box(FRAME, C.x1 - 0.14, C.x1, F, D, z - 0.04, z + 0.04, 0.7); }
  await breathe(); for (let y = 8; y < 32; y += 6) for (const x of [C.x0 + 0.08, C.x1 - 0.08]) for (const [z0, z1] of x > 250 ? [[-W, HOLD_TOWER.lanes[0] - 0.9], [HOLD_TOWER.lanes[1] + 0.9, W]] : [[-W, W]]) b.box(FRAME, x - 0.09, x + 0.09, y - 0.05, y + 0.05, z0, z1, 0.7);
  await breathe(); for (const d of sides) for (let y = 5; y < 32; y += 2.62) b.box(FRAME, C.x0, C.x1, y - 0.03, y + 0.03, ...span(d, W - 0.05, W), 0.7);
  // The covered stairs from the passages to the open deck stand in the upper corners
  await breathe(); for (const d of sides) solid(258.3, C.x1, 26.9, D, ...span(d, 24.3, W), 0xc3ccc8);
  // The deck above with its hatch, the upright edge round this, and the covers on top
  await breathe(); const house = [hx0, hx1, hz0, hz1]; under.add(PAINT, sheetWith([hatch, house], C.x0 - 0.1, C.x1 + 0.1, -W, W, D, true), 0.8); under.add(0xb7c0bc, sheet(hatch[0], hatch[1], hatch[2], hatch[3], cover, true), 0.8);
  await breathe(); for (const x of [hatch[0], hatch[1]]) under.box(FRAME, x - 0.05, x + 0.05, D - 0.5, cover, -open, open, 0.7); for (const d of sides) under.box(FRAME, hatch[0], hatch[1], D - 0.5, cover, ...span(d, open - 0.05, open + 0.05), 0.7);
  await breathe(); for (let i = 0; i <= 5; i++) { const z = -open + 2 * open * i / 5; under.box(FRAME, hatch[0], hatch[1], cover - 0.34, cover, z - 0.12, z + 0.12, 0.7); } for (let x = hatch[0] + 1.5; x < hatch[1] - 1; x += 1.7) under.box(FRAME, x - 0.05, x + 0.05, cover - 0.26, cover, -open, open, 0.7);
  await breathe(); for (let x = 259.4; x < C.x1; x += 1.1) for (const [z0, z1] of [[-W, hz0 - 0.1], [hz1 + 0.1, W]]) under.box(FRAME, x - 0.05, x + 0.05, D - 0.35, D, z0, z1, 0.7);

  // Cell guides: a pair of angle bars for every row at both ends of the containers, tied together every other layer, on seats on the floor
  await breathe(); for (const e of [-1, 1]) {
    await breathe(); const x = bay.x + e * (BOX.l / 2 + 0.07), y1 = cover - 0.4;
    await breathe(); for (let r = -pairs; r <= pairs; r++) { b.box(0xd9a441, x - 0.05, x + 0.05, F, y1, r * BOX.row - 0.025, r * BOX.row + 0.025, 0.7); b.box(0xd9a441, x + e * 0.03 - 0.02, x + e * 0.03 + 0.02, F, y1, r * BOX.row - 0.13, r * BOX.row + 0.13, 0.7); b.box(FRAME, x - 0.16, x + 0.16, F, F + 0.03, r * BOX.row - 0.2, r * BOX.row + 0.2, 0.7); }
    await breathe(); for (let k = 1; k < TIER.n; k += 2) b.box(0xc79538, x + e * 0.1 - 0.05, x + e * 0.1 + 0.05, tierAt(k) - 0.1, tierAt(k) + 0.1, -pairs * BOX.row, pairs * BOX.row, 0.7);
    await breathe(); for (let r = -pairs; r < pairs; r++) for (const o of [-1, 1]) b.box(DARK, bay.x + e * (BOX.l / 2 - 0.12) - 0.12, bay.x + e * (BOX.l / 2 - 0.12) + 0.12, F, TIER.y0, rowAt(r) + o * 1.08 - 0.1, rowAt(r) + o * 1.08 + 0.1, 0.8);
  }
  await breathe(); p.thing('Cell guides', 'Hold the containers at their four corners. Nothing has to be tied down in the hold', box3(c, c + 0.25, F, cover - 0.4, BOX.row - 0.1, pairs * BOX.row)); p.thing('Cell guides', 'Hold the containers at their four corners. Nothing has to be tied down in the hold', box3(a - 0.25, a, F, cover - 0.4, BOX.row - 0.1, pairs * BOX.row));

  // The containers
  await breathe(); const own: THREE.Matrix4[] = [], colors: THREE.Color[] = [], map = new FloorMap(C.x0, C.x1, -W, W), shade = new FloorMap(C.x0, C.x1, -W, W, 0.1); let seed = 19;
  await breathe(); for (let r = -pairs; r < pairs; r++) { let high = 0; for (let k = 0; k < TIER.n; k++) if (loaded(h, bay, k, r)) { own.push(new THREE.Matrix4().makeTranslation(bay.x, tierAt(k), rowAt(r))); seed = seed * 48271 % 2147483647; colors.push(new THREE.Color(COLORS[seed % COLORS.length])); high = k + 1; } if (!high) continue; for (const m of [map, shade]) m.box(a, c, r * BOX.row - 0.02, (r + 1) * BOX.row + 0.02); p.thing('Containers', `${high} high in this row`, box3(a, c, TIER.y0, tierAt(high), r * BOX.row, (r + 1) * BOX.row)); }
  await breathe(); const cargo = new THREE.InstancedMesh(container(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0.05 }), own.length); own.forEach((m, i) => { cargo.setMatrixAt(i, m); cargo.setColorAt(i, colors[i]); }); cargo.frustumCulled = false; p.group.add(cargo);
  await breathe(); p.walls.push(box3(a, c, TIER.y0, D, -pairs * BOX.row, BOX.row));

  // The stairs along the forward bulkhead, and the little house over them on deck
  await breathe(); for (const [z0, z1] of [[hz0 - 0.03, hz0], [hz1, hz1 + 0.03]]) solid(hx0, hx1, D, hy, z0, z1); solid(hx0 - 0.03, hx0, D, hy, hz0, hz1); const gap = HOLD_DOOR.width / 2; solid(hx1, hx1 + 0.03, Y.main, hy, hz0, mid - gap); solid(hx1, hx1 + 0.03, Y.main, hy, mid + gap, hz1); solid(hx1, hx1 + 0.03, Y.main + 2.08, hy, mid - gap, mid + gap);
  await breathe(); under.add(PAINT, sheet(hx0, hx1, hz0, hz1, hy, true), 0.8); under.add(PAINT, sheet(top, hx1, hz0, hz1, D, true), 0.8); lay(steel, sheet(top, hx1 + 0.1, hz0, hz1, Y.main)); b.box(FRAME, top - 0.03, top, D - 0.1, Y.main + 0.003, hz0, hz1);
  await breathe(); towerStairs(b, lay, HOLD_TOWER); rails(b, Y.main, [[top, hz0 + 0.05, top, mid - 0.06]]); p.thing('Stairs', 'Fourteen flights, from the floor of the hold to the open deck', box3(HOLD_TOWER.far, HOLD_TOWER.near, F, D, hz0, hz1));
  // The second way out: a ladder with a cage, and a platform to rest on half-way
  await breathe(); const lx = C.x0 + 0.42, lz = 21.5; b.ladder(lx, lz, F, D); for (let y = 4.8; y < 32; y += 0.95) for (const [z0, z1] of [[lz - 0.36, lz - 0.33], [lz + 0.33, lz + 0.36]]) b.box(YELLOW, lx, lx + 0.4, y, y + 0.05, z0, z1); for (let y = 4.8; y < 32; y += 0.95) { b.box(YELLOW, lx + 0.38, lx + 0.41, y, y + 0.05, lz - 0.36, lz + 0.36); for (const d of [-1, 1]) b.box(YELLOW, lx - 0.02, lx + 0.02, y, y + 0.05, Math.min(lz + d * 0.2, lz + d * 0.36), Math.max(lz + d * 0.2, lz + d * 0.36)); } for (const z of [lz - 0.3, lz, lz + 0.3]) b.box(YELLOW, lx + 0.38, lx + 0.4, 4.8, 31.45, z - 0.02, z + 0.02);
  await breathe(); p.thing('Ladder', 'The second way out of the hold', box3(lx - 0.1, lx + 0.42, F, D, lz - 0.4, lz + 0.4)); signs.put('Second way out', [C.x0 + 0.16, F + 1.7, lz - 1.1], 1, 0.9, 0.16, GREEN);

  // What keeps a hold safe: bilge wells, fans, smoke detection and carbon dioxide
  await breathe(); for (const d of sides) { const z = d * 23.6; b.box(DARK, 260.3, 261.3, F, F + 0.012, z - 0.5, z + 0.5, 0.9); lay(grateSurface(), sheet(260.32, 261.28, z - 0.48, z + 0.48, F + 0.03)); for (const [q, r, s, t] of [[260.26, 260.34, z - 0.54, z + 0.54], [261.26, 261.34, z - 0.54, z + 0.54], [260.26, 261.34, z - 0.54, z - 0.46], [260.26, 261.34, z + 0.46, z + 0.54]]) b.box(YELLOW, q, r, F, F + 0.035, s, t); b.rod(STEEL, [260.8, F - 0.2, z + d * 0.9], [260.8, 26.8, z + d * 0.9], 0.055); p.thing('Bilge well', 'Water in the hold collects here and is pumped out through the pipe', box3(260.2, 261.4, F, F + 0.3, z - 0.6, z + 0.6), 'bilge'); }
  await breathe(); for (const d of sides) {
    await breathe(); const z = d * C.fan; b.box(0xb7c0c2, C.x1 - 0.85, C.x1 - 0.15, F + 2.4, D, z - 0.55, z + 0.55, 0.5); for (let y = F + 5; y < 32; y += 3) b.box(0x99a4a7, C.x1 - 0.89, C.x1 - 0.14, y, y + 0.08, z - 0.59, z + 0.59, 0.5); b.box(DARK, C.x1 - 0.87, C.x1 - 0.85, F + 2.6, F + 3.7, z - 0.45, z + 0.45); for (let y = F + 2.7; y < F + 3.65; y += 0.14) b.box(0xb7c0c2, C.x1 - 0.9, C.x1 - 0.86, y, y + 0.05, z - 0.45, z + 0.45);
    await breathe(); p.thing('Air duct', 'A fan on deck changes the air in the hold', box3(C.x1 - 0.9, C.x1 - 0.1, F + 2.4, D, z - 0.6, z + 0.6)); signs.put('Hold fan', [C.x1 - 0.91, F + 4.1, z], 3, 0.8, 0.18, NAVY);
    await breathe(); b.rod(RED, [C.x1 - 0.3, D - 0.5, d * 1.5], [C.x1 - 0.3, D - 0.5, d * 24], 0.05); for (const o of [4, 10.8, 17.6]) b.rod(RED, [C.x1 - 0.3, D - 0.5, d * o], [C.x1 - 0.3, D - 1, d * o], 0.035); p.thing('Fire pipe', 'Carbon dioxide from the CO₂ room comes out here if cargo burns', box3(C.x1 - 0.4, C.x1 - 0.2, D - 1.1, D - 0.4, d * 1.5, d * 24));
  }
  await breathe(); b.rod(STEEL, [C.x1 - 0.2, F + 1.6, 4.9], [C.x1 - 0.2, D, 4.9], 0.03); b.box(0xd9dcda, C.x1 - 0.3, C.x1 - 0.12, F + 1.35, F + 1.65, 4.77, 5.03); signs.put('Smoke detection', [C.x1 - 0.235, F + 1.86, 4.9], 3, 0.9, 0.16, NAVY); p.thing('Smoke detection', 'A fan draws air from the hold through this pipe to a detector on the bridge', box3(C.x1 - 0.34, C.x1 - 0.1, F + 1.3, D, 4.7, 5.1));
  await breathe(); signs.put('HOLD 3', [C.x1 - 0.17, F + 4.6, 1.6], 3, 3.2, 0.9); signs.put('HOLD 3', [C.x0 + 0.17, F + 4.6, 12.6], 1, 3.2, 0.9); signs.put('Way out: open deck', [C.x1 - 0.02, F + 2.5, mid], 3, 1.5, 0.24, GREEN); signs.put('Cargo hold 3', [hx1 - 0.015, Y.main + 2.2, mid], 3, 0.8, 0.1, GREEN); signs.put('Watertight bulkhead', [C.x1 - 0.17, F + 1.7, -1.4], 3, 1.5, 0.2);
  await breathe(); for (let k = 1; k < TIER.n; k++) signs.put(String(k + 1), [C.x1 - 0.16, tierAt(k) + 0.6, 10.2], 3, 0.5, 0.5, { size: 0.8, deep: 0.17 });

  // Lamps on the bulkheads at four heights, below the deck, and on the stairs
  await breathe(); const lamps: Space['lamps'] = []; for (const [i, y] of [6.6, 14.4, 22.2, 30.4].entries()) { for (const z of [-15, -2.4, 14.6, 21]) lamps.push(p.lamp([C.x1 - 0.55, y, z], F, i ? 26 : 18, i === 1 && z === 14.6, [0.22, 1.4])); for (const z of [10, 17]) lamps.push(p.lamp([C.x0 + 0.5, y, z], F, i ? 24 : 18, i === 2 && z === 10, [0.22, 1.4])); for (const z of [-15, -2.4, 14.6, 21]) lampArms(b, [C.x1 - 0.55, y, z], [0.22, 1.4], { x: C.x1 }); for (const z of [10, 17]) lampArms(b, [C.x0 + 0.5, y, z], [0.22, 1.4], { x: C.x0 }); }
  await breathe(); const up = [p.lamp([259.4, hy - 0.08, mid], Y.main, 2.6, true, [0.9, 0.18]), p.lamp([261.5, hy - 0.08, mid], Y.main, 2.2, false, [0.9, 0.18])];
  await breathe(); const spaces: Space[] = [{ box: [C.x0 - 0.2, C.x1 + 0.2, -W - 0.1, W + 0.1], walls: [C.x0, C.x1, -W, W], height: cover - F, floor: 0x7d5a50, lamps, plans: [0, 0], ambient: 1.05 }, { box: [H.x0, H.x1 - 0.02, H.z0, H.z1], y: Y.main, height: hy - Y.main, floor: 0x86968c, lamps: up, plans: [1, 1], ambient: 1.3 }, { box: [hatch[0], hatch[1], -open, open], y: F, walls: [C.x0, C.x1, -W, W], height: cover - F, floor: 0x7d5a50, lamps, plans: [1, 1], ambient: 1.05 }];
  await breathe(); p.map(HOLD, F, map); p.landings(HOLD_TOWER);
  return p.finish([C.x0 - 0.2, H.x1 + 0.1, -W - 0.2, W + 0.2], F, spaces, [[shade, F], [undefined, 0]], { tops: [D - 0.02], cell: 0.05, wear: 0.45, region: REGIONS.hold }, HOLD_DOOR);
}
