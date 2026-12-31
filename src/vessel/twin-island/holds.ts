// The nine cargo holds. Each lies between two watertight bulkheads and goes from the bottom of the ship up to the hatch covers. Containers stand
// in it twelve high between steel cell guides. In the middle of the ship a hold is as wide at the bottom as at the top; near the ends its
// sides go in like stairs, because the hull is narrower there. Metres from the stern, the keel and the centre line.
import * as THREE from 'three';
import GA from '../general-arrangement.json';
import { DEPTH, M, mx } from './frame';
import type { makeHull } from './hull-form';
import type { Ship } from './kit';

export const BOX = { l: GA.cargo.length * M, w: GA.cargo.width * M, h: GA.cargo.height * M, row: GA.cargo.rowPitch * M };
/** Layers of containers in a hold: bottom of the lowest one, height of each with its corner fittings, and how many. */
export const TIER = { y0: 2.6, h: 2.62, n: 12 } as const;
export const tierAt = (k: number) => TIER.y0 + k * TIER.h;
/** Roof of the shaft tunnels, which run below the two after holds. */
const TUNNEL_ROOF = 7.7;
/** `pairs`: how many rows of containers stand on each side of the centre line in every layer; 0 where the hull is too narrow or too shallow. */
export interface HoldBay { index: number; x: number; x0: number; x1: number; pairs: number[] }
export interface Hold { no: number; x0: number; x1: number; bays: HoldBay[]; capacity: number }
type Hull = ReturnType<typeof makeHull>;

export function makeHolds(hull: Hull): Hold[] {
  const walls = GA.bulkheads.map((b) => mx(b.x)), bays = GA.cargo.bays.map((x) => mx(x));
  return GA.compartments.order.flatMap((id, i): Hold[] => {
    const no = Number(/^hold(\d)$/.exec(id)?.[1]); if (!no) return []; const x0 = walls[i - 1], x1 = walls[i], own = bays.map((x, index) => ({ x, index })).filter(({ x }) => x > x0 && x < x1);
    const list = own.map(({ x, index }, j): HoldBay => {
      const ends = [x - BOX.l / 2, x + BOX.l / 2], pairs = Array.from({ length: TIER.n }, (_, k) => {
        const y = tierAt(k); if (ends.some((e) => y < hull.bottom(e) + 0.5) || ends[0] < walls[3] && ends[1] > 56 && y < TUNNEL_ROOF) return 0;
        return Math.floor(Math.min(26.3, ...ends.map((e) => hull.halfBreadth(e, y) - 2.75)) / BOX.row);
      });
      return { index, x, x0: j ? (own[j - 1].x + x) / 2 : x0, x1: j < own.length - 1 ? (x + own[j + 1].x) / 2 : x1, pairs };
    });
    return [{ no, x0, x1, bays: list, capacity: list.reduce((a, b) => a + b.pairs.reduce((s, p) => s + p * 2, 0), 0) }];
  }).sort((a, b) => a.no - b.no);
}
/** Middle of a row: rows count from 0 on the starboard side of the centre line, and from -1 to port. */
export const rowAt = (r: number) => (r + 0.5) * BOX.row;
/** Lowest layer of a bay that has containers. */
export const lowest = (b: HoldBay) => b.pairs.findIndex((p) => p > 0);
/** Whether a place is taken. The holds are shown partly unloaded, so that the guides and the floor can be seen. */
export function loaded(h: Hold, b: HoldBay, k: number, r: number): boolean {
  const out = r < 0 ? -1 - r : r, most = Math.max(...b.pairs), from = lowest(b); if (out >= b.pairs[k]) return false;
  if (h.no === 3) return r <= 0 || r === most - 1 && k < 4 || r === most - 2 && k < 2;
  if (h.bays.length > 1 && b === h.bays[0]) return true;
  const edge = most - 1 - out; return edge < 2 ? false : edge < 6 ? k < from + (edge - 1) * 2 : true;
}
export const loadedIn = (h: Hold) => h.bays.reduce((sum, b) => sum + b.pairs.reduce((s, p, k) => s + Array.from({ length: p * 2 }, (_, i) => Number(loaded(h, b, k, i - p))).reduce((a, v) => a + v, 0), 0), 0);

/** Where the hatch covers lie over a bay, in half widths: the covers with their coaming, and the opening in the deck. */
export function hatchOf(hull: Hull, x: number, rows: number, pairs: number) { const cover = Math.min(rows * BOX.row, hull.B - 7, hull.halfBreadth(x + BOX.l / 2 + 0.6, DEPTH) * 2 - 3.4) / 2; return { cover, open: Math.min(cover - 0.25, pairs * BOX.row + 0.3) }; }

/** Walls that lean in like stairs, seen from inside the hold only: the side nearest to the camera is never in the way. */
function sideWalls(h: Hold): THREE.BufferGeometry {
  const pos: number[] = [], quad = (a: number[], b: number[], c: number[], d: number[]) => pos.push(...a, ...b, ...c, ...a, ...c, ...d), F = 0.3;
  for (const b of h.bays) for (const s of [-1, 1]) {
    const wide = (k: number) => b.pairs[k] * BOX.row + 0.14, from = lowest(b), put = (a: number[], c: number[], d: number[], e: number[]) => s > 0 ? quad(a, e, d, c) : quad(a, c, d, e);
    for (let k = from; k < TIER.n; k++) {
      const z = s * wide(k), y0 = tierAt(k) - F, y1 = k === TIER.n - 1 ? DEPTH : tierAt(k + 1) - F; put([b.x0, y0, z], [b.x1, y0, z], [b.x1, y1, z], [b.x0, y1, z]);
      const inner = k === from ? 0 : s * wide(k - 1); if (inner !== z) put([b.x0, y0, inner], [b.x1, y0, inner], [b.x1, y0, z], [b.x0, y0, z]);
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return g;
}

/** Everything inside the holds: floor and walls, cell guides and containers. Seen when a hold is opened; the translucent ship shows the room for the containers only. */
export function buildHolds(s: Ship, hull: Hull, holds: Hold[], colors: number[], rand: () => number) {
  for (const h of holds) {
    // The space that the containers take, in the translucent look
    for (const b of h.bays) for (let k = lowest(b), from = k; k < TIER.n; k++) if (b.pairs[k + 1] !== b.pairs[k]) { s.block('holdGhost', b.x - BOX.l / 2, b.x + BOX.l / 2, tierAt(from), tierAt(k + 1), b.pairs[k] * 2 * BOX.row, { edge: true }); from = k + 1; }
    s.in(`hold-${h.no}`, () => {
      s.mesh('holdSide', sideWalls(h), { shadow: false });
      for (const [x, d, b] of [[h.x0, 1, h.bays[0]], [h.x1, -1, h.bays.at(-1)!]] as const) {
        const floor = tierAt(lowest(b)) - 0.3; s.mesh('holdWall', hull.bulkhead(x + d * 0.05, floor, DEPTH), { shadow: false });
        const top = Math.max(...b.pairs); for (let r = -top; r <= top; r++) { const k = b.pairs.findIndex((p) => p >= Math.abs(r) && p > 0); s.box('holdRib', x + d * 0.2, (tierAt(k) - 0.3 + DEPTH) / 2, r * BOX.row, 0.3, DEPTH - tierAt(k) + 0.3, 0.12); }
        for (const y of [11, 19, 27]) { const k = Math.max(lowest(b), Math.floor((y - TIER.y0) / TIER.h)); s.box('holdRib', x + d * 0.2, y, 0, 0.3, 0.12, b.pairs[k] * 2 * BOX.row); }
      }
      for (const b of h.bays) {
        const top = Math.max(...b.pairs);
        for (const e of [-1, 1]) {
          const x = b.x + e * (BOX.l / 2 + 0.075);
          for (let r = -top; r <= top; r++) { const k = b.pairs.findIndex((p) => p >= Math.abs(r) && p > 0), y0 = tierAt(k) - 0.3, y1 = 34.3; s.box('guide', x, (y0 + y1) / 2, r * BOX.row, 0.1, y1 - y0, 0.06); s.box('guide', x + e * 0.04, (y0 + y1) / 2, r * BOX.row, 0.04, y1 - y0, 0.3); }
          for (let k = lowest(b) + 2; k < TIER.n; k += 2) s.box('guide', x + e * 0.12, tierAt(k), 0, 0.12, 0.22, b.pairs[k - 1] * 2 * BOX.row);
        }
        b.pairs.forEach((p, k) => { for (let r = -p; r < p; r++) {
          const below = k ? b.pairs[k - 1] : 0; if (r >= below || r < -below) for (const e of [-1, 1]) s.box('dark', b.x + e * (BOX.l / 2 - 0.2), tierAt(k) - 0.15, rowAt(r), 0.4, 0.28, 2.2);
          if (loaded(h, b, k, r)) s.box('box', b.x, tierAt(k) + BOX.h / 2, rowAt(r), BOX.l, BOX.h, BOX.w, { color: colors[Math.floor(rand() * colors.length)] });
        } });
      }
    });
  }
}
