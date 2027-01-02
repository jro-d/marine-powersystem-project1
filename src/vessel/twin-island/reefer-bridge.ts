// The lashing bridges beside the refrigerated containers, with floors that somebody can walk on and the ladders up to them. The legs stand
// between the hatches; the frame above them lies abaft the way, so that the forward side is free for the sockets. Metres.
import { REEFER_BRIDGE as R, REEFER_BRIDGES, REEFER_FLOORS } from '../../core/reefer-bays';
import { LASH_HOLE, LASH_LADDER, LASH_RUNGS, Y } from '../../core/walk-ship';
import type { Ship } from './kit';

/** Half the gap between the hatches, and how far these reach to the side. */
const GAP = 0.58, HATCH = 27.3;

/** A rail with three thin bars, the same from close by and from afar: there is so much of it here that bent ends and foot plates would cost a quarter of the picture.
 * Ahead of the way the cables of the containers pass under the lowest bar, 0.22 to 0.25 m above the floor, and the sockets hold on to the upper two; the posts stand between the sockets. */
function rail(s: Ship, y: number, pts: [x: number, z: number][]) {
  for (let i = 1; i < pts.length; i++) {
    const [[xa, za], [xb, zb]] = [pts[i - 1], pts[i]], l = Math.hypot(xb - xa, zb - za), ux = (xb - xa) / l * 0.02, uz = (zb - za) / l * 0.02, n = Math.max(1, Math.round(l / 2.52));
    for (const h of [0.4, 0.75, 1.1]) s.tube('rail', [xa - ux, y + h, za - uz], [xb + ux, y + h, zb + uz], h > 1 ? 0.025 : 0.02); for (let k = i > 1 ? 1 : 0; k <= n; k++) { const x = xa + (xb - xa) * k / n, z = za + (zb - za) * k / n; s.tube('rail', [x, y, z], [x, y + 1.1, z], 0.023); }
  }
}

export function reeferBridge(s: Ship, bridge: number) {
  const { x } = REEFER_BRIDGES[bridge], D = Y.main, [f0, f1] = R.floor, after = x + R.posts, n = Math.floor(R.half / R.post + 0.01), top = REEFER_FLOORS.at(-1)!, across = (key: 'steel', a: number, b: number, y0: number, y1: number, z: number, w: number) => s.box(key, x + (a + b) / 2, (y0 + y1) / 2, z, b - a, y1 - y0, w);
  // Legs and posts. A leg between two hatches stands in the gap, and its post above goes up abaft the way
  for (let i = -n; i <= n; i++) {
    const z = i * R.post, inner = Math.abs(z) < HATCH, low = REEFER_FLOORS[0], leg = inner ? x - 0.47 : after; s.detail('shoe', 'steel', [leg, D, z], [1, 0, 0]);
    if (inner) { s.box('steel', leg, (D + low - 0.1) / 2, z, 0.22, low - 0.1 - D, 0.22); across('steel', -0.93, -0.3, low - 0.07, low - 0.006, z, 0.3); }
    const from = inner ? low - 0.07 : D; s.box('steel', after, (from + top) / 2, z, 0.2, top - from, 0.2);
    REEFER_FLOORS.forEach((y, k) => { const [a, b] = !k && inner ? [-GAP, GAP] : [-0.9, 0.9]; across('steel', a, b, y - 0.2, y - 0.05, z, 0.12); });
  }
  REEFER_FLOORS.forEach((y, k) => {
    const holes = [-1, 1].map((d) => LASH_HOLE(k, d)), low = k ? y - 0.12 : y - 0.04, L = R.half * 2;
    // Beams along the floor, and the plates at its edges that keep feet and tools on it
    if (k) s.box('steel', after, y - 0.13, 0, 0.1, 0.16, L); else s.box('steel', x - 0.47, y - 0.13, 0, 0.1, 0.16, HATCH * 2 - 0.3); s.box('steel', x + 0.53, y - 0.13, 0, 0.1, 0.16, L);
    for (const e of [f0 + 0.01, f1 - 0.01]) s.box('steel', x + e, (low + y + 0.1) / 2, 0, 0.02, y + 0.1 - low, L); for (const d of [-1, 1]) across('steel', f0, f1, low, y + 0.1, d * (R.half - 0.01), 0.02);
    // The floor: a grating from close by, a plate further off
    const [, hx] = holes[0], [p, q, t, u] = [holes[0][2], holes[0][3], holes[1][2], holes[1][3]]; s.fine.grates.push({ x0: x + f0, x1: x + f1, z0: -R.half, z1: R.half, y, holes: holes.map(([a, b, c, e]) => [x + a, x + b, c, e]) });
    s.plain(() => { const slab = (a: number, b: number, c: number, e: number) => s.box('steel', x + (a + b) / 2, y - 0.03, (c + e) / 2, b - a, 0.04, e - c); slab(hx, f1, -R.half, R.half); for (const [c, e] of [[-R.half, p], [q, t], [u, R.half]]) slab(f0, hx, c, e); slab(f0, holes[0][0], p, q); slab(f0, holes[0][0], t, u); });
    const e = R.half - 0.05, a = x - R.rail, b = x + R.rail; rail(s, y, [[a, -e], [b, -e], [b, e], [a, e], [a, -e]]);
    for (const d of [-1, 1]) {
      const at = LASH_RUNGS[k], near = d * (at - 0.1), far = d * (at + 0.7), z = d * at, lx = x + LASH_LADDER, foot = k ? REEFER_FLOORS[k - 1] : D;
      // Round the opening: a rail on two sides, the after rail on the third, and the ladder on the fourth
      rail(s, y, [[x + hx, near], [x + hx, far], [a, far]]); s.trim('steel', [x + hx, y + 0.03, (near + far) / 2], [0.012, 0.16, 0.8]); for (const v of [near, far]) s.trim('steel', [x - 0.3, y + (v === far ? 0.03 : -0.03), v], [0.8, v === far ? 0.16 : 0.06, 0.012]);
      for (const v of [-0.21, 0.21]) s.tube('guide', [lx + v, foot, z], [lx + v, y + 1.1, z], 0.028); for (let h = foot + 0.3; h < y - 0.05; h += 0.3) s.tube('guide', [lx - 0.21, h, z], [lx + 0.21, h, z], 0.016);
      for (const h of [0.55, 1.1]) { s.tube('guide', [lx + 0.21, y + h, z], [x + hx, y + h, near], 0.02); s.tube('guide', [lx - 0.21, y + h, z], [a, y + h, near], 0.02); }
    }
    if (!k) return;
    // Braces: crossed in the plane of the posts, one way and then the other at the ends, where they are seen from the sea
    const y0 = REEFER_FLOORS[k - 1]; for (const mid of [-12.6, 12.6]) for (const v of [-1, 1]) s.tube('steel', [after - 0.05, y0, mid - v * R.post / 2], [after - 0.05, y - 0.2, mid + v * R.post / 2], 0.045);
    for (const d of [-1, 1]) { const v = k % 2 ? 1 : -1; s.tube('steel', [x - v * 0.82, y0 + 0.1, d * (R.half - 0.02)], [x + v * 0.82, y - 0.15, d * (R.half - 0.02)], 0.045); }
  });
  for (const d of [-1, 1]) s.box('steel', x + 0.88, (D + top) / 2, d * R.half, 0.12, top - D, 0.12);
}
