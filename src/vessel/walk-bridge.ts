// What makes the wheelhouse look real from an arm's length: window frames with their seals and screws, wipers outside, the ledge with its hand
// rail under the front windows, panels above them, fittings in the ceiling, and what hangs on the walls. The parts are modelled in Blender
// (scripts/blender/equipment/bridgekit.py). Only looks: nothing here can be clicked or stands in the way. Metres.
import * as THREE from 'three';
import { breathe } from './lean';
import { BRIDGE_FLOOR, STAIRS, WHEELHOUSE as W } from '../core/walk';
import { bodyMaterial } from './equipment';
import type { Build } from './rooms';
import { DARK, PANEL, SKIRT, STEEL, type V3 } from './walk-kit';
import { walkPart } from './walk-parts';

const PALE = 0xe4e6e3, GREY = 0x8b969c, FRAME = 0xd3d8d8, RAIL = 0xc4c9cb, y = BRIDGE_FLOOR;
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const go = (p: V3, ...ways: [V3, number][]): V3 => p.map((v, k) => v + ways.reduce((s, [d, l]) => s + d[k] * l, 0)) as V3;

/** The frame round an opening `w` by `h` with its middle at `at`, on a wall that looks to `n`. It lies 4 cm on the wall. `screws`: metres between them. */
export function windowFrame(b: Build, at: V3, n: V3, w: number, h: number, color = FRAME, screws = 0.3) {
  const up: V3 = [0, 1, 0], half = [w / 2 + 0.04, h / 2 + 0.04], CORNER = 0.12;
  // Each bar runs along `dir` with the glass on the side n x dir; the next one starts where it ends
  let dir = up; for (let k = 0; k < 4; k++) {
    const glass = cross(n, dir), long = k % 2 ? half[0] : half[1], far = k % 2 ? half[1] : half[0], edge = go(at, [glass, -far]), l = long * 2 - CORNER * 2;
    b.part('winbar', color, go(edge, [dir, -l / 2]), n, dir, [1, l, 1]); b.part('wincorner', color, go(edge, [dir, long]), n, dir);
    const count = Math.max(1, Math.round(l / screws)); for (let i = 0; i <= count; i++) b.part('winscrew', color, go(edge, [dir, (i / count - 0.5) * l], [glass, 0.022], [n, 0.0165]), n, dir);
    dir = glass;
  }
}

export interface Opening { along: 'x' | 'z'; at: number; from: number; to: number; face: number }
/** Everything in the wheelhouse that is not in the way. `open` takes what stands outside, in daylight. `openings`: the glass of all windows, `face`: 0 to 3 as in walk-kit, the way into the room. */
export async function wheelhouse(b: Build, open: Build, openings: Opening[], sill: number, head: number, top: number): Promise<{ mesh: THREE.Group; move: (seconds: number) => void }> {
  await breathe(); const middle = (sill + head) / 2, tall = head - sill, into = (face: number): V3 => face === 0 ? [0, 0, 1] : face === 1 ? [1, 0, 0] : face === 2 ? [0, 0, -1] : [-1, 0, 0], DOWN: V3 = [0, -1, 0], AFT: V3 = [-1, 0, 0], FORE: V3 = [1, 0, 0];
  await breathe(); for (const { along, at, from, to, face } of openings) for (const s of [1, -1]) { const n = into(face).map((v) => v * s) as V3, mid = (from + to) / 2, w = to - from, p: V3 = along === 'z' ? [at, middle, mid] : [mid, middle, at]; windowFrame(s > 0 ? b : open, go(p, [n, s > 0 ? 0.07 : 0.08]), n, w, tall); }
  // Front windows: wipers outside, and under them the ledge with warm air against mist
  await breathe(); const front = openings.filter((o) => o.along === 'z' && o.at > W.step + 1), inner = W.fore - 0.14;
  await breathe(); front.forEach((o, i) => {
    const mid = (o.from + o.to) / 2, w = o.to - o.from; b.part('ledge', PALE, [inner, sill - 0.045, mid], AFT, undefined, [1, 1, (w + 0.1) / 1.958]); open.part('wiper', PALE, [W.fore + 0.01, head, mid], FORE);
    if (i === 6 || i === front.length - 7) for (const s of [1, -1]) (s > 0 ? open : b).part('clearview', PALE, [o.at + s * 0.006, middle + 0.12, mid + 0.05], [s, 0, 0]);
    const k = i - (front.length - 1) / 2; if (k === 0 || Math.abs(k) === 3) b.part(k ? 'switches' : 'dials', GREY, [inner, head + 0.215, mid], AFT); else if (Math.abs(k) === 6) b.part('switches', GREY, [inner, head + 0.215, mid], AFT);
  });
  await breathe(); if (front.length) {
    await breathe(); const a = front[0].from, e = front.at(-1)!.to, x = inner - 0.125, h = sill - 0.14; for (const f of [0, 1, 2]) { const p = a + (e - a) * f / 3 + 0.12, q = a + (e - a) * (f + 1) / 3 - 0.12; b.rod(RAIL, [x - 0.09, h, p], [x - 0.09, h, q], 0.0155); for (const z of [p, q]) b.add(RAIL, new THREE.SphereGeometry(0.0156, 12, 8).translate(x - 0.09, h, z), 0.3); const n = Math.round((q - p) / 1.3); for (let i = 0; i <= n; i++) b.part('railfoot', RAIL, [x, h, p + 0.06 + (q - p - 0.12) * i / n], AFT); }
    // Cables along the edge of the ceiling, in a closed duct
    await breathe(); b.box(PALE, inner - 0.07, inner, top - 0.045, top - 0.001, -W.wide + 0.14, W.wide - 0.14, 0.5);
  }
  // Ceiling: lamps in frames, air, smoke detectors, loudspeakers, reading lamps, and a rail to hold on to behind the consoles
  await breathe(); for (const z of [-15, -9, -3, 3, 9, 15]) for (const x of [274.5, 283.2]) b.part('louvrelamp', PALE, [x, top, z]);
  await breathe(); for (const z of [-12, -6, 0, 6, 12]) b.part('airoutlet', PALE, [278.9, top, z]); for (const z of [-17, 17]) b.part('airoutlet', PALE, [283.2, top, z]);
  await breathe(); for (const [x, z] of [[276.4, -9], [276.4, 9], [284.9, -6], [284.9, 6], [284.9, -17.5], [284.9, 17.5]]) b.part('detector', PALE, [x, top, z]);
  await breathe(); for (const [x, z] of [[277.2, -6], [277.2, 6], [284.9, 0], [284.9, -12], [284.9, 12]]) b.part('loudspeaker', PALE, [x, top, z]);
  await breathe(); for (const [x, z] of [[275.4, -4.9], [275.4, -3.9], [280.1, 3.1], [280.1, 4.5], [280.1, -6], [280.2, -13.7], [280.2, 8.4], [279, -0.95], [279, 0.95]]) b.part('spot', PALE, [x, top, z]);
  await breathe(); for (const [p, q] of [[-7.4, -0.3], [0.3, 7.4]]) { const h = top - 0.09; b.rod(RAIL, [279.7, h, p], [279.7, h, q], 0.0155); for (const z of [p, q]) b.add(RAIL, new THREE.SphereGeometry(0.0156, 12, 8).translate(279.7, h, z), 0.3); for (let i = 0; i <= 4; i++) b.part('railfoot', RAIL, [279.7, top, p + 0.08 + (q - p - 0.16) * i / 4], DOWN, [0, 0, 1]); }
  // Walls behind: joints between the panels, a skirting, a rail, and what an officer keeps at hand
  await breathe(); const aft = W.aft + 0.12, holes = (d: number): [number, number][] => [[W.back - 0.5, W.back + 0.5]].map(([p, q]) => d > 0 ? [p, q] : [-q, -p]);
  await breathe(); for (const d of [-1, 1]) {
    await breathe(); const glazed = openings.filter((o) => o.along === 'z' && o.at < W.aft + 1 && Math.sign(o.from + o.to) === d), shut = (z: number) => !glazed.some((o) => z > o.from - 0.06 && z < o.to + 0.06) && !holes(d).some(([p, q]) => z > p && z < q);
    await breathe(); for (let z = 1.2; z < W.narrow - 0.2; z += 1.2) if (shut(d * z)) b.part('panelstrip', PANEL, [aft, y + 0.11, d * z], FORE, undefined, [1, top - y - 0.11, 1]); for (let x = W.aft + 1.2; x < 277.3; x += 1.2) { const z = d * (W.narrow - 0.12); b.part('panelstrip', PANEL, [x, y + 0.11, z], [0, 0, -d], undefined, [1, top - y - 0.11, 1]); }
    await breathe(); for (const [p, q] of d > 0 ? [[STAIRS.z1 + 0.1, W.back - 0.5], [W.back + 0.5, W.narrow - 0.12]] : [[-W.narrow + 0.12, -W.back - 0.5], [-W.back + 0.5, -0.05]]) b.box(SKIRT, aft - 0.001, aft + 0.012, y + 0.002, y + 0.11, p, q, 0.55);
    await breathe(); const z = d * (W.narrow - 0.12); b.box(SKIRT, aft, 277.4, y + 0.002, y + 0.11, Math.min(z, z - d * 0.012), Math.max(z, z - d * 0.012), 0.55);
    await breathe(); for (const [p, q] of [[3.95, 11.2], [13.2, 17]]) { const h = y + 1.0, a = d * p, e = d * q; b.rod(RAIL, [aft + 0.09, h, a], [aft + 0.09, h, e], 0.0155); for (const s of [a, e]) b.add(RAIL, new THREE.SphereGeometry(0.0156, 12, 8).translate(aft + 0.09, h, s), 0.3); const n = Math.round((q - p) / 1.2); for (let i = 0; i <= n; i++) b.part('railfoot', RAIL, [aft, h, a + d * 0.06 + (e - a - d * 0.12) * i / n], FORE); }
    await breathe(); b.part('binoculars', PALE, [275.2, y + 1.42, z], [0, 0, -d]); b.part('papers', PALE, [273.4, y + 1.6, z], [0, 0, -d]);
  }
  await breathe(); b.part('flags', PALE, [aft, y + 1.62, -2.6], FORE); b.part('papers', PALE, [aft, y + 1.6, -1.15], FORE);
  // Frames of the doors to the wings: a lamp outside over each, a sill plate and a seal
  await breathe(); for (const d of [-1, 1]) { const z = d * W.wide; b.box(STEEL, W.door - 0.5, W.door + 0.5, y + 0.004, y + 0.016, Math.min(z, z - d * 0.16), Math.max(z, z - d * 0.16), 0.35); for (let i = 0; i < 5; i++) b.box(DARK, W.door - 0.48, W.door + 0.48, y + 0.016, y + 0.019, z - d * (0.03 + i * 0.024) - 0.004, z - d * (0.03 + i * 0.024) + 0.004, 0.7); open.part('sidelight', PALE, [W.door, y + 2.3, z + d * 0.011], [0, 0, d]); }
  return wipers(front.map((o) => [W.fore + 0.01, head, (o.from + o.to) / 2]));
}
/** The arms and blades of the wipers. Two arms of the same length on two axles keep each blade upright. They wipe once, and then rest for a while at one side. */
function wipers(at: V3[]) {
  const mesh = new THREE.Group(), LONG = 0.77, WIDE = 0.68, ONCE = 2.8, EVERY = 6.5, arms = new THREE.InstancedMesh(walkPart('wiperarm', PALE, [0, 0, 0]), bodyMaterial, at.length * 2), blades = new THREE.InstancedMesh(walkPart('wiperblade', PALE, [0, 0, 0]), bodyMaterial, at.length), m = new THREE.Matrix4();
  for (const o of [arms, blades]) { o.userData.moves = true; o.frustumCulled = false; mesh.add(o); }
  const move = (seconds: number) => at.forEach(([x, top, z], i) => {
    const t = (seconds + (i % 3) * 0.12) % EVERY / ONCE, a = WIDE * -Math.cos(Math.min(1, t) * Math.PI * 2), axle: V3 = [x + 0.152, top + 0.13, z]; m.makeRotationX(-a);
    for (const s of [0, 1]) arms.setMatrixAt(i * 2 + s, m.setPosition(axle[0], axle[1], axle[2] + (s ? 0.06 : -0.06)));
    blades.setMatrixAt(i, m.makeTranslation(axle[0] - 0.066, axle[1] - LONG * Math.cos(a), axle[2] + LONG * Math.sin(a))); arms.instanceMatrix.needsUpdate = blades.instanceMatrix.needsUpdate = true;
  });
  move(0); return { mesh, move };
}
