// The small things in the rooms of the house that somebody sees from an arm's length: frames and hinges of doors, switches, sockets,
// curtains, pictures, clocks, telephones, trims, and in the ceiling the air outlets, sprinklers and loudspeakers. The parts come from
// Blender (scripts/blender/equipment/cabinkit.py). They hang where a wall is free. Nothing here stands in the way or can be clicked. Metres.
import * as THREE from 'three';
import { breathe } from './lean';
import { SIDE, X, type Room } from '../core/rooms';
import { THIN, type Door } from '../core/walk';
import { cabinKind, type Build } from './rooms';
import type { PartName } from './walk-parts';
import { HEAD, type V3 } from './walk-kit';

export interface Window { along: 'x' | 'z'; at: number; mid: number; w: number; in: 1 | -1; curtain: number }
/** One wall of a room, seen from inside: its face, the way it looks, and where it begins and ends. */
interface Wall { along: 'x' | 'z'; face: number; s: 1 | -1; a: number; b: number; doors: Door[]; windows: Window[] }
const METAL = 0xa5afb3, ZINC = 0xa9b1b3, FOOT = 0x59646a, TRIM = 0xd9dcda, CEILING_WHITE = 0xf0f0ec;

const wallsOf = (box: readonly number[], doors: Door[], windows: Window[]): Wall[] => {
  const [x0, x1, z0, z1] = box, side = (along: 'x' | 'z', edge: number, s: 1 | -1, a: number, b: number): Wall => {
    const face = along === 'z' ? edge === X.aft ? 270.16 : edge === X.fore ? 284.9 : edge + s * THIN / 2 : Math.abs(edge) === SIDE ? Math.sign(edge) * 23.84 : edge + s * THIN / 2;
    return { along, face, s, a, b, doors: doors.filter((d) => d.along === along && d.mid > a && d.mid < b && Math.abs(d.at - edge) < 0.12), windows: windows.filter((w) => w.along === along && w.mid > a && w.mid < b && Math.abs(w.at - edge) < 0.2) };
  }, inner = (z: number, s: 1 | -1) => Math.abs(z) === SIDE ? Math.sign(z) * 23.84 : z + s * THIN / 2, xa = x0 === X.aft ? 270.16 : x0 + THIN / 2, xb = x1 === X.fore ? 284.9 : x1 - THIN / 2;
  return [side('z', x0, 1, inner(z0, 1), inner(z1, -1)), side('z', x1, -1, inner(z0, 1), inner(z1, -1)), side('x', z0, 1, xa, xb), side('x', z1, -1, xa, xb)];
};
const point = (w: Wall, y: number, u: number, out = 0): V3 => w.along === 'z' ? [w.face + w.s * out, y, u] : [u, y, w.face + w.s * out];
const way = (w: Wall): V3 => w.along === 'z' ? [w.s, 0, 0] : [0, 0, w.s];
/** A flat bar on a wall, from `p` to `q` along it. */
const bar = (b: Build, w: Wall, color: number, p: number, q: number, y0: number, y1: number, t0: number, t1: number, rough = 0.45) => { const [m, n] = [w.face + w.s * t0, w.face + w.s * t1].sort((i, j) => i - j); if (w.along === 'z') b.box(color, m, n, y0, y1, p, q, rough); else b.box(color, p, q, y0, y1, m, n, rough); };

/** One small part that was put up: its name and place. */
export interface Put { name: PartName; at: V3 }
/** Everything small in the rooms of a deck. Answers what hangs where. `things`: boxes of what stands or hangs there, except in cabins. */
export async function roomDetail(b: Build, y: number, high: number, rooms: Room[], doors: Door[], windows: Window[], things: THREE.Box3[]) {
  await breathe(); const top = y + high, list: Put[] = [], put = (name: PartName, color: number, at: V3, x?: V3, up?: V3, scale?: V3) => { list.push({ name, at }); b.part(name, color, at, x, up, scale); };
  await breathe(); for (const [k, r] of rooms.entries()) {
    await breathe(); if (r.id === 'r-emergency') continue; const n = r.cabins ?? 1, wide = (r.box[3] - r.box[2]) / n, fore = r.box[0] === X.corridorFore;
    await breathe(); for (let i = 0; i < n; i++) {
      await breathe(); const box = [r.box[0], r.box[1], r.box[2] + i * wide, r.box[2] + (i + 1) * wide] as [number, number, number, number]; box[3] = i === n - 1 ? r.box[3] : box[3];
      await breathe(); const walls = wallsOf(box, doors, windows), hung: THREE.Box3[] = [];
      await breathe(); for (const w of walls) {
        await breathe(); trims(b, w, y, top); for (const d of w.doors) if (d.kind === 'room' || d.kind === 'steel') frame(b, w, d, y, put);
        await breathe(); for (const q of w.windows) if (q.curtain) curtain(b, w, q, y, put);
      }
      await breathe(); if (r.cabins) {
        // All cabins are alike: what hangs in them keeps clear of their furniture (see cabin_crew and cabin_officer in furniture.py)
        await breathe(); const officer = cabinKind(r) === 'cabin_officer', zc = (box[2] + box[3]) / 2, local = (lx: number, deep: number): [number, number] => fore ? [X.corridorFore + deep, zc - lx] : [X.corridorAft - deep, zc + lx];
        await breathe(); const [px, pz] = local(officer ? -1 : 1, officer ? 4.55 : 3.55), wall = walls.find((w) => w.along === 'x' && Math.sign(w.face - zc) === Math.sign(pz - zc))!; put((i + k) % 2 ? 'chart' : 'painting', 0xffffff, point(wall, y + 1.63, px), way(wall));
        await breathe(); for (const [name, lx, deep] of [['nozzle', 0, 3.3], ['round', 0.9, 2.5], ['round', -0.45, 1.05]] as const) { const [x, z] = local(lx, deep); put(name, CEILING_WHITE, [x, top, z]); } continue;
      }
      /** A free place on a wall, as near to `u` as can be; `deep` is how far it stands out. */
      await breathe(); const find = (w: Wall, u: number, half: number, low: number, up: number, deep: number, far = 99): number | null => {
        for (let t = 0; t < Math.min(far, w.b - w.a); t = t + 0.1) for (const at of t ? [u - t, u + t] : [u]) {
          if (at - half < w.a + 0.1 || at + half > w.b - 0.1 || w.doors.some((d) => Math.abs(d.mid - at) < d.width / 2 + half + 0.1) || w.windows.some((q) => up > 0.9 && Math.abs(q.mid - at) < q.w / 2 + half + 0.32)) continue;
          const p = new THREE.Box3().setFromPoints([new THREE.Vector3(...point(w, y + low, at - half)), new THREE.Vector3(...point(w, y + up, at + half, deep))]); if ([...things, ...hung].some((o) => o.intersectsBox(p))) continue; hung.push(p.expandByScalar(0.05)); return at;
        } return null;
      };
      await breathe(); const hang = (name: PartName, w: Wall, u: number, [half, low, up, deep]: readonly [number, number, number, number], h: number, far?: number) => { const at = find(w, u, half, low, up, deep, far); if (at !== null) put(name, 0xffffff, point(w, y + h, at), way(w)); return at !== null; };
      // Beside each door: a switch, and the thermostat above it; a telephone where people work
      await breathe(); for (const w of walls) for (const [j, d] of w.doors.entries()) if (d.kind === 'room' || d.kind === 'steel') {
        await breathe(); const u = d.mid - d.hinge * (d.width / 2 + 0.22); hang('switch', w, u, [0.09, 1.0, 1.2, 0.05], 1.1, 0.5); if (!j && w.along === 'z' && r.floor !== 'steel') hang('thermostat', w, u, [0.05, 1.42, 1.56, 0.05], 1.49, 0.5);
        await breathe(); if (!j && w.along === 'z' && /office|galley|mess$|meeting|fire-control|laundry|hospital|engineers|gym|lounge/.test(r.id)) hang('phone', w, u - d.hinge * 0.45, [0.13, 1.1, 1.62, 0.12], 1.45, 1.6);
      }
      await breathe(); const long = [...walls].sort((p, q) => (q.b - q.a) - (p.b - p.a)), cold = r.id.startsWith('r-cold');
      await breathe(); if (!cold) { let sockets = Math.min(6, Math.ceil((box[1] - box[0]) * wide / 16)); for (const w of walls) for (let u = w.a + 0.8; u < w.b && sockets > 0; u += 4.2) if (hang('outlet', w, u, [0.09, 0.22, 0.38, 0.04], 0.3, 1.4)) sockets--; }
      await breathe(); if (/hospital|galley|pantry|laundry|toilets|changing/.test(r.id)) long.some((w) => hang('towels', w, w.a + 1, [0.3, 1.0, 1.55, 0.13], 1.35));
      await breathe(); if (/changing|drying|fire-store|deck-store|gym/.test(r.id)) long.some((w) => hang('hooks', w, w.b - 1, [0.46, 0.75, 1.75, 0.2], 1.65));
      await breathe(); if (['sand', 'oak', 'blue', 'green', 'red', 'tile'].includes(r.floor) && wide > 5) [walls[0], walls[1], walls[2], walls[3]].some((w) => hang('clock', w, (w.a + w.b) / 2, [0.17, 1.8, 2.14, 0.05], 1.97));
      await breathe(); if (['sand', 'oak', 'blue', 'green'].includes(r.floor)) { let left = Math.min(4, Math.round(wide / 3)); for (const w of walls) for (let u = w.a + 1.4; u < w.b && left > 0; u += 3.4) if (hang(left % 2 ? 'chart' : 'painting', w, u, [0.46, 1.22, 1.96, 0.05], 1.6, 1.6)) left--; }
      // In the ceiling, between the lamps
      await breathe(); const nx = Math.max(1, Math.round((box[1] - box[0]) / 3.2)), nz = Math.max(1, Math.round(wide / 3)), dz = wide / nz, dx = (box[1] - box[0]) / nx, cx = (box[0] + box[1]) / 2, cz = (box[2] + box[3]) / 2;
      await breathe(); for (let p = 0; p < nz; p++) { const z = box[2] + (p + 0.5) * dz; if (nz > 1 && p < nz - 1) { put('nozzle', CEILING_WHITE, [cx, top, z + dz / 2]); if (p % 2 === 0) put('speaker', CEILING_WHITE, [cx - dx * 0.35, top, z + dz / 2]); } } if (nz === 1) put('nozzle', CEILING_WHITE, [cx, top, cz + 0.6]);
      await breathe(); const from = [cx + 0.9, cz + Math.min(1.5, wide / 4)]; put('diffuser', CEILING_WHITE, [from[0], top, from[1]]); if (wide > 9) put('diffuser', CEILING_WHITE, [from[0], top, 2 * cz - from[1]]);
    }
  }
  return list;
}
/** A rounded foot on the floor and a strip below the ceiling. */
function trims(b: Build, w: Wall, y: number, top: number) {
  let from = w.a; for (const [p, q] of [...w.doors.map((d): [number, number] => [d.mid - d.width / 2 - 0.075, d.mid + d.width / 2 + 0.075]).sort((i, j) => i[0] - j[0]), [w.b, w.b] as [number, number]]) { if (p - from > 0.05) { bar(b, w, FOOT, from, p, y, y + 0.1, 0.012, 0.02); bar(b, w, FOOT, from, p, y, y + 0.012, 0.012, 0.045); } from = q; }
  bar(b, w, TRIM, w.a, w.b, top - 0.035, top, 0, 0.03, 0.4);
}
/** The inner side of a door: a flat frame, hinges, and a strip on the floor. */
function frame(b: Build, w: Wall, d: Door, y: number, put: (name: PartName, color: number, at: V3, x?: V3, up?: V3, scale?: V3) => void) {
  const l = d.mid - d.width / 2, r = d.mid + d.width / 2; for (const [p, q] of [[l - 0.075, l + 0.012], [r - 0.012, r + 0.075]]) bar(b, w, METAL, p, q, y, y + 2.15, 0, 0.019, 0.38); bar(b, w, METAL, l - 0.075, r + 0.075, y + 2.085, y + 2.15, 0, 0.019, 0.38);
  const into = Math.sign(w.face - d.at) === d.into; if (into) { const e = d.hinge > 0 ? r - 0.02 : l + 0.02; for (const h of [0.25, 1.05, 1.85]) put('hinge', 0xffffff, point(w, y + h, e, 0.0206), way(w), undefined, [1, 1, 0.7]); }
  if (w.along === 'x' && into) b.box(ZINC, l + 0.04, r - 0.04, y, y + 0.008, d.at - 0.065, d.at + 0.065, 0.35);
}
/** Two curtains on a rod. */
function curtain(b: Build, w: Wall, q: Window, y: number, put: (name: PartName, color: number, at: V3, x?: V3, up?: V3, scale?: V3) => void) {
  const rod = y + HEAD + 0.13, out = Math.abs(q.at + q.in * 0.1 - w.face), e = q.w / 2 + 0.26, dir = w.along === 'z' ? w.s : -w.s; b.rod(ZINC, point(w, rod, q.mid - e, out + 0.03), point(w, rod, q.mid + e, out + 0.03), 0.009);
  for (const d of [-1, 1]) { b.add(ZINC, new THREE.SphereGeometry(0.016, 14, 10).translate(...point(w, rod, q.mid + d * e, out + 0.03)), 0.35); b.rod(ZINC, point(w, rod, q.mid + d * (e - 0.05)), point(w, rod, q.mid + d * (e - 0.05), out + 0.03), 0.007); put('curtain', q.curtain, point(w, rod - 0.012, q.mid + d * (q.w / 2 + 0.1), out), way(w), undefined, [1, 1, -d === dir ? 1 : -1]); }
}
