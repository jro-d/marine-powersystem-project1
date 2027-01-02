// The two deckhouses. Forward: accommodation with the navigation bridge and its open wings. Aft: engine casing and funnels.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { AUX_ROOM, ROPE_ROOM } from '../../core/walk-ship';
import GA from '../general-arrangement.json';
import { drawLogo } from './brand';
import { BEAM, DEPTH as D, M, lerp, mx, my, ux, uy } from './frame';
import { paintDecal, type Ship } from './kit';

const HALF = Math.PI / 2, MAIN = D;
/** Middle of the corridor that crosses every deck of the house. */
export const CORRIDOR = mx(GA.house.minX) + 7.45;
/** Where the starboard lifeboat stands, on a platform beside the first deck of the forward island. */
export const BOAT_DECK = { x: mx(GA.house.minX) + 7.5, y: my(GA.house.firstDeck) + GA.house.deckHeight * M, z: GA.house.halfWidth * M + 3.5 };
/** Feet of the two radar scanners on the mast platforms, in scene units (see createRadars in equipment.ts). */
export const RADARS: THREE.Vector3[] = [];

/** A framed window. `face` is the way it looks: along x (fore and aft) or z (to the side). */
function pane(s: Ship, x: number, y: number, z: number, face: 'x' | 'z', dir: number, w = 1) {
  const [dx, dz] = face === 'x' ? [dir, 0] : [0, dir], size = (a: number, d: number): [number, number] => face === 'x' ? [d, a] : [a, d];
  const [fx, fz] = size(w + 0.22, 0.07), [gx, gz] = size(w, 0.1);
  s.box('steel', x + dx * 0.03, y, z + dz * 0.03, fx, 1.17, fz); s.box('window', x + dx * 0.05, y, z + dz * 0.05, gx, 0.95, gz);
  const [ex, ez] = size(w + 0.36, 0.26); s.box('house', x + dx * 0.12, y + 0.66, z + dz * 0.12, ex, 0.05, ez); // rain ledge
}
/** A weathertight door with its frame, handwheel and port light. y is the deck it stands on. */
function door(s: Ship, x: number, y: number, z: number, face: 'x' | 'z', dir: number) {
  const put = (key: 'steel' | 'door' | 'window', side: number, up: number, w: number, h: number, d: number, out: number) => face === 'x'
    ? s.box(key, x + dir * out, y + up, z + side, d, h, w) : s.box(key, x + side, y + up, z + dir * out, w, h, d);
  put('steel', 0, 1.15, 1.06, 2.1, 0.1, 0.03); put('door', 0, 1.15, 0.86, 1.9, 0.12, 0.07); put('window', 0, 1.62, 0.32, 0.36, 0.05, 0.13); put('steel', 0.3, 1.05, 0.08, 0.36, 0.1, 0.17);
}
function windowsOn(s: Ship, x0: number, x1: number, w: number, y: number, { ends = true, pitch = 2.7, skip = [] as number[], aft = [] as number[] } = {}) {
  const nz = Math.floor((w - 3) / pitch), nx = Math.floor((x1 - x0 - 2) / pitch);
  if (ends) for (let i = 0; i <= nz; i++) { const z = (i - nz / 2) * pitch; pane(s, x1, y, z, 'x', 1, 1.05); if (i % 2 === 0 && !aft.includes(i)) pane(s, x0, y, z, 'x', -1, 0.85); }
  for (let i = 0; i <= nx; i++) if (!skip.includes(i)) { const x = (x0 + x1) / 2 + (i - nx / 2) * pitch; for (const d of [-1, 1]) pane(s, x, y, d * w / 2, 'z', d); }
}
/** Outside stair with treads, sloping sides and handrails, from a to b (both at the centre of the stair). */
export function stair(s: Ship, a: [number, number, number], b: [number, number, number], width = 0.8, key: 'rail' | 'gear' = 'rail') {
  s.stairs(key, a, b, width, () => plainStair(s, a, b, width, key));
}
function plainStair(s: Ship, a: [number, number, number], b: [number, number, number], width: number, key: 'rail' | 'gear') {
  const run = new THREE.Vector3(b[0] - a[0], 0, b[2] - a[2]).normalize(), nx = -run.z * width / 2, nz = run.x * width / 2, n = Math.round(Math.abs(b[1] - a[1]) / 0.26), alongX = Math.abs(run.x) > 0.5;
  for (let i = 1; i < n; i++) { const t = i / n; s.box(key, lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t), alongX ? 0.27 : width, 0.05, alongX ? width : 0.27); }
  for (const k of [-1, 1]) {
    const A = [a[0] + nx * k, a[1], a[2] + nz * k] as const, B = [b[0] + nx * k, b[1], b[2] + nz * k] as const;
    s.beam(key, [...A], [...B], 0.26, 0.05);
    for (const h of [0.55, 1.05]) s.tube(key, [A[0], A[1] + h, A[2]], [B[0], B[1] + h, B[2]], h > 1 ? 0.035 : 0.022);
    for (const t of [0, 1 / 3, 2 / 3, 1]) { const p = A.map((v, i) => lerp(v, B[i], t)); s.tube(key, [p[0], p[1], p[2]], [p[0], p[1] + 1.05, p[2]], 0.03); }
  }
}
/**
 * Outside stairway between decks: flights lie in two lanes side by side, so that every landing leads on to the next flight and
 * back to the walkway. `edges`: how far aft the walkway of each level reaches. Returns the gap each landing needs in the walkway's rail.
 */
function stairway(s: Ship, levels: number[], edges: number[], z0: number, z1: number, width = 0.85, house = false): [number, number][] {
  const aft = Math.min(...edges.slice(1)), lane = (i: number) => aft - 0.12 - width / 2 - (i % 2) * (width + 0.14), outer = lane(1) - width / 2 - 0.06, gaps: [number, number][] = [[0, 0]];
  for (let i = 0; i < levels.length - 1; i++) {
    if (house) s.deck = i + 1;
    const up = levels[i + 1], [a, b] = i % 2 ? [z1, z0] : [z0, z1], dir = Math.sign(b - a), far = b + dir * 1.25;
    stair(s, [lane(i), levels[i], a], [lane(i), up, b], width);
    s.box('steel', (edges[i + 1] + outer) / 2, up - 0.065, (b + far) / 2, edges[i + 1] - outer, 0.12, 1.25); // a little below the walkway, so that the two do not flicker
    s.rail([[edges[i + 1], up, far], [outer, up, far], [outer, up, b]], 1.1, 1.3);
    if (i === levels.length - 2) s.rail([[lane(i + 1) - width / 2, up, b], [lane(i + 1) + width / 2, up, b]], 1.1, 1); // nothing goes on from the top landing
    for (const x of [edges[i + 1], outer + 0.1]) s.beam('steel', [x, up - 0.15, b], [x, up - 0.15, far], 0.16, 0.1);
    s.beam('steel', [outer + 0.1, up - 0.2, (b + far) / 2], [Math.max(...edges), up - 1.5, (b + far) / 2], 0.14, 0.1);
    gaps.push([Math.min(b, far), Math.max(b, far)]);
  }
  s.deck = 0;
  return gaps;
}
/** Rail athwart the ship at x from -w to w, open between the two heights of `gap`. */
function railWithGap(s: Ship, x: number, y: number, w: number, gap: [number, number]) { s.rail([[x, y, w], [x, y, gap[1]]], 1.1, 2.6); s.rail([[x, y, gap[0]], [x, y, -w]], 1.1, 2.6); }
/** Vertical ladder with safety hoops, on a wall that faces `dir` along x. */
function cagedLadder(s: Ship, x: number, z: number, y0: number, y1: number, dir: number) {
  const at = x + dir * 0.22;
  for (const k of [-0.22, 0.22]) s.tube('steel', [at, y0, z + k], [at, y1 + 1, z + k], 0.03);
  for (let y = y0 + 0.3; y < y1; y += 0.4) s.box('steel', at, y, z, 0.03, 0.03, 0.44);
  for (let y = y0 + 2.4; y < y1 + 0.9; y += 1.2) { s.box('steel', at + dir * 0.7, y, z, 0.03, 0.06, 0.5); for (const k of [-1, 1]) s.beam('steel', [at, y, z + k * 0.24], [at + dir * 0.7, y, z + k * 0.26], 0.06, 0.03); }
}
/** Mushroom ventilator. */
function mushroom(s: Ship, x: number, y: number, z: number, r = 0.4, h = 1.1) { s.tube('house', [x, y, z], [x, y + h, z], r * 0.62); s.tube('house', [x, y + h, z], [x, y + h + r * 0.55, z], r); s.tube('dark', [x, y + h - 0.12, z], [x, y + h, z], r * 0.8); }
function floodlight(s: Ship, x: number, y: number, z: number, dx: number, dz = 0) { s.tube('steel', [x, y, z], [x, y + 0.5, z], 0.04); s.box('dark', x, y + 0.62, z, 0.3, 0.32, 0.3); s.box('lamp', x + dx * 0.17, y + 0.62, z + dz * 0.17, dx ? 0.03 : 0.24, 0.24, dz ? 0.03 : 0.24); }
/** Louvred air intake on a side wall. */
function louvre(s: Ship, x: number, y: number, z: number, w: number, h: number, dir: number) {
  s.box('dark', x, y, z + dir * 0.03, w, h, 0.06); for (const k of [-1, 1]) s.box('house', x + k * w / 2, y, z + dir * 0.09, 0.12, h + 0.12, 0.2);
  const n = Math.round(h / 0.32); for (let i = 0; i <= n; i++) s.box('house', x, y + (i / n - 0.5) * h, z + dir * 0.1, w, 0.09, 0.18);
}
/** Lifebuoy hung flat against a rail or wall. */
function lifebuoy(s: Ship, x: number, y: number, z: number, face: 'x' | 'z') { s.ring('boat', x, y, z, face === 'x' ? HALF : 0); }

/** Platform the lifeboat and its davit stand on (the boat itself is a model, see fittings.ts). */
function boatPlatform(s: Ship, side: number) {
  const { x, y, z } = BOAT_DECK, w = GA.house.halfWidth * M, outer = z + 2.1, l = 11.6;
  s.box('house', x, y - 0.11, side * (w + outer) / 2, l, 0.22, outer - w, { edge: true });
  for (const d of [-l / 2 + 0.4, 0, l / 2 - 0.4]) { s.tube('house', [x + d, D, side * (outer - 0.4)], [x + d, y - 0.2, side * (outer - 0.4)], 0.17); s.box('house', x + d, y - 0.42, side * (w + outer) / 2, 0.2, 0.4, outer - w); }
  for (const d of [-l / 2, l / 2]) s.rail([[x + d, y, side * w], [x + d, y, side * outer]]);
}

/** Open lookout space at one end of the bridge: bulwark, instruments for berthing, lights and a sliding door. */
function bridgeWing(s: Ship, side: number, x0: number, x1: number, y: number, inner: number) {
  const outer = BEAM / 2, mid = (inner + outer) / 2, len = outer - inner, h = 1.12;
  s.box('house', (x0 + x1) / 2, y - 0.14, side * mid, x1 - x0, 0.28, len, { edge: true });
  s.box('teak', (x0 + x1) / 2, y + 0.02, side * mid, x1 - x0 - 0.3, 0.04, len - 0.3);
  for (const x of [x0 + 0.06, x1 - 0.06]) s.box('house', x, y + h / 2, side * mid, 0.12, h, len, { edge: true });
  s.box('house', (x0 + x1) / 2, y + h / 2, side * (outer - 0.06), x1 - x0, h, 0.12, { edge: true });
  // Varnished cap rail, and a clear windscreen above the forward bulwark
  s.box('teak', x0 + 0.06, y + h + 0.04, side * mid, 0.24, 0.07, len); s.box('teak', x1 - 0.06, y + h + 0.04, side * mid, 0.24, 0.07, len); s.box('teak', (x0 + x1) / 2, y + h + 0.04, side * (outer - 0.06), x1 - x0, 0.07, 0.24);
  s.box('screen', x1 - 0.04, y + h + 0.42, side * mid, 0.05, 0.68, len - 0.2); const post = (i: number) => side * (inner + 0.1 + (len - 0.2) * i / 4); s.plain(() => { for (let i = 0; i <= 4; i++) s.box('steel', x1 - 0.04, y + h + 0.42, post(i), 0.08, 0.72, 0.06); }); for (let i = 0; i <= 4; i++) s.detail('screenpost', 'steel', [x1 - 0.04, y + h + 0.075, post(i)], [1, 0, 0]); s.box('steel', x1 - 0.04, y + h + 0.79, side * mid, 0.09, 0.05, len - 0.14);
  // Control stand, compass repeater on its pedestal, searchlight, engine telegraph lamp
  s.detail('wingdesk', 'steel', [x1 - 0.55, y + 0.04, side * (outer - 2.2)], [-1, 0, 0]);
  s.plain(() => { s.box('steel', x1 - 0.55, y + 0.55, side * (outer - 2.2), 0.6, 1.1, 1.5); s.box('dark', x1 - 0.6, y + 1.14, side * (outer - 2.2), 0.62, 0.08, 1.4, { tiltZ: 0.28 }); for (const d of [-0.4, 0, 0.4]) s.box('lamp', x1 - 0.68, y + 1.18, side * (outer - 2.2 + d), 0.2, 0.05, 0.24, { tiltZ: 0.28 }); });
  // The seams between the planks of the deck
  for (let z = inner + 0.3; z < outer - 0.2; z += 0.15) s.trim('dark', [(x0 + x1) / 2, y + 0.0405, side * z], [x1 - x0 - 0.56, 0.002, 0.007]); for (const d of [-1, 1]) s.trim('dark', [(x0 + x1) / 2 + d * (x1 - x0 - 0.56) / 2, y + 0.0405, side * mid], [0.007, 0.002, len - 0.5]);
  // Ribs that stiffen the bulwark, and a socket for a hand lamp
  for (let i = 0; i < 6; i++) for (const d of [-1, 1]) { const z = side * (inner + 0.9 + (len - 1.9) * i / 5), x = d > 0 ? x1 - 0.12 : x0 + 0.12; if (d < 0 || Math.abs(z - side * (outer - 2.2)) > 0.8) s.detail('rib', 'house', [x, y + 0.03, z], [-d, 0, 0]); }
  for (let i = 0; i < 4; i++) s.detail('rib', 'house', [x0 + 0.85 + (x1 - x0 - 1.7) * i / 3, y + 0.03, side * (outer - 0.12)], [0, 0, -side]);
  s.detail('deckbox', 'house', [x0 + 0.12, y + 0.82, side * (inner + 1.5)], [1, 0, 0]); s.detail('deckbox', 'house', [x1 - 2.15, y + 0.82, side * (outer - 0.12)], [0, 0, -side]);
  s.in('bridge-simple', () => {
  s.tube('steel', [x1 - 0.7, y, side * (outer - 0.75)], [x1 - 0.7, y + 1.15, side * (outer - 0.75)], 0.13); s.tube('shaft', [x1 - 0.7, y + 1.15, side * (outer - 0.75)], [x1 - 0.7, y + 1.28, side * (outer - 0.75)], 0.2);
  s.tube('steel', [x0 + 0.6, y, side * (outer - 0.6)], [x0 + 0.6, y + 1.5, side * (outer - 0.6)], 0.06); s.tube('dark', [x0 + 0.45, y + 1.75, side * (outer - 0.6)], [x0 + 0.85, y + 1.75, side * (outer - 0.6)], 0.27); s.tube('lamp', [x0 + 0.85, y + 1.75, side * (outer - 0.6)], [x0 + 0.88, y + 1.75, side * (outer - 0.6)], 0.23);
  });
  // Side light in its screen: red to port, green to starboard
  s.box('dark', x1 - 1.9, y + 0.5, side * (outer + 0.22), 1.5, 0.75, 0.08); s.box('dark', x1 - 2.6, y + 0.5, side * (outer + 0.32), 0.08, 0.75, 0.55); s.box('dark', x1 - 1.9, y + 0.13, side * (outer + 0.32), 1.5, 0.06, 0.55); s.tube(side < 0 ? 'redLight' : 'greenLight', [x1 - 2.2, y + 0.17, side * (outer + 0.38)], [x1 - 2.2, y + 0.6, side * (outer + 0.38)], 0.16);
  lifebuoy(s, x0 + 1.9, y + 0.62, side * (outer + 0.1), 'z');
  // Sliding door from the wheelhouse, under a short canopy
  s.in('wing-doors', () => {s.box('steel', (x0 + x1) / 2, y + 1.1, side * (inner + 0.02), 1.3, 2.2, 0.1); s.box('door', (x0 + x1) / 2, y + 1.08, side * (inner + 0.06), 1.1, 2.05, 0.1); s.box('window', (x0 + x1) / 2, y + 1.5, side * (inner + 0.1), 0.8, 0.95, 0.08); });
}

/** After and forward edge of the open bridge wings, from the front of the house. */
const WING = { aft: -3.3, fore: 1.6 };

/** Forward island: accommodation with the navigation bridge on top. */
export function forwardIsland(s: Ship) {
  const x0 = mx(GA.house.minX), x1 = x0 + 15, w = GA.house.halfWidth * 2 * M, dh = GA.house.deckHeight * M, count = GA.house.deckCount;
  let y = my(GA.house.firstDeck);
  const y0 = y, side = w / 2 + 1.1;
  const gaps = stairway(s, Array.from({ length: count + 1 }, (_, i) => y0 + i * dh), Array.from({ length: count + 1 }, () => x0 - 1.6), 12, 16.6, undefined, true);
  for (let i = 0; i < count; i++, y += dh) {
    s.deck = i + 1; const up = y + dh; s.in('house-slab', () => {
      s.block('house', x0 - 1.6, x1 + 0.3, up - 0.22, up, w + 2.4, { edge: true });
      s.block('steel', x0 - 1.62, x1 + 0.32, up - 0.07, up - 0.02, w + 2.44); // deck edge
    });
    // The same slab without its middle, where rooms and stairs are
    s.in('walk-slab', () => {
      const ring = (key: 'house' | 'steel', aft: number, fore: number, side: number, wide: number, low: number, high: number) => {
        const put = (a: number, b: number, c: number, d: number) => s.box(key, (a + b) / 2, up - (low + high) / 2, (c + d) / 2, b - a, low - high, d - c);
        put(aft, wide ? aft + wide : x0 + 0.06, -side, side); put(wide ? fore - wide : x1 - 0.06, fore, -side, side); for (const d of [-1, 1]) { const inner = wide ? side - wide : w / 2 - 0.06; put(x0, x1, d > 0 ? inner : -side, d > 0 ? side : -inner); }
      };
      // The top one is the roof beside the wheelhouse and behind it
      if (i === count - 1) {
        for (const d of [-1, 1]) s.box('house', (x0 + x1) / 2, up - 0.11, d * (18.6 + w / 2 - 0.06) / 2, x1 - x0 - 0.12, 0.22, w / 2 - 18.66);
        const flat = (a: number, b: number, low: number, high: number, c: number, d: number) => s.box('house', (a + b) / 2, up + (low + high) / 2, (c + d) / 2, b - a, high - low, d - c);
        // The stairs end below a low cover
        flat(x0 + 0.06, x0 + 1.1, -0.22, 0, -18.6, -0.05); flat(x0 + 0.06, x0 + 1.1, -0.22, 0, 3.15, 18.6); flat(x0 - 0.1, x0 + 1, 0.08, 0.2, -0.13, 3.23); flat(x0 - 0.1, x0 - 0.03, 0, 0.08, -0.13, 3.23); for (const z of [-0.13, 3.16]) flat(x0 - 0.1, x0 + 1, 0, 0.08, z, z + 0.07);
      }
      ring('house', x0 - 1.6, x1 + 0.3, w / 2 + 1.2, 0, 0.22, 0); ring('steel', x0 - 1.62, x1 + 0.32, w / 2 + 1.22, 0.1, 0.07, 0.02);
    });
    s.in('house-walls', () => {
      s.block('house', x0, x1, y, up, w, { edge: true });
      windowsOn(s, x0, x1, w, y + 2.1, { skip: [0, 2], aft: [8] }); // the corridor ends in a door on either side, and the passage by the stairs in one aft
      for (const d of [-1, 1]) door(s, CORRIDOR, y, d * w / 2, 'z', d); door(s, x0, y, -0.6, 'x', -1);
    });
    for (const d of [-1, 1]) { lifebuoy(s, x0 - 1.56, y + dh + 0.65, d * 7, 'x'); floodlight(s, x0 - 1.3, y + dh, d * (side - 0.2), -1); }
    for (const [z, r] of [[1.6, 0.16], [2.1, 0.1], [2.45, 0.1], [-2.2, 0.2]]) s.tube('steel', [x0 - 0.2, y, z], [x0 - 0.2, y + dh - 0.03, z], r); // pipe and cable runs
    {
      // Walkways round the aft end and along both sides; the lifeboat platform takes the place of the first one's rail, and the top one's stops at the bridge wing
      railWithGap(s, x0 - 1.5, y + dh, side, gaps[i + 1]);
      for (const d of [-1, 1]) for (const [a, b] of i ? [[x0 - 1.5, i === count - 1 ? x1 + WING.aft : x1 + 0.2]] : [[x0 - 1.5, BOAT_DECK.x - 5.8]]) s.rail([[a, y + dh, d * side], [b, y + dh, d * side]], 1.1, 2.4);
    }
  }
  s.deck = 0;
  // Air conditioning units on the deck beside the aft wall
  for (const z of [-19, -15.8]) s.detail('acunit', 'house', [x0 - 3.2, D, z], [1, 0, 0]);
  for (const z of [-19, -15.8]) s.plain(() => { s.box('dark', x0 - 3.2, D + 0.05, z, 1.5, 0.12, 2.4); s.box('house', x0 - 3.2, D + 1, z, 1.7, 1.8, 2.6); s.box('dark', x0 - 4.07, D + 1.05, z, 0.05, 1.3, 2.1); for (const k of [-0.6, 0.6]) s.tube('dark', [x0 - 3.2, D + 1.9, z + k], [x0 - 3.2, D + 1.98, z + k], 0.45); });

  s.deck = 9;
  // Navigation bridge: wheelhouse across the middle, open lookout wings out to the ship's sides
  const bx0 = x0 + 1, bx1 = x1 + WING.fore, bh = 4, half = 20.6, aft = bx1 - 6.5;
  // The room under the roof: floor, low walls all round, and a clear window ahead
  const hz = w * 0.39, wall = (xa: number, xb: number, za: number, zb: number) => s.box('house', (xa + xb) / 2, y + 0.62, (za + zb) / 2, Math.max(0.14, xb - xa), 1.24, Math.max(0.14, zb - za));
  s.block('house', x1 + 0.2, bx1, y - 0.2, y, half * 2); s.in('bridge-floor', () => s.block('hatch', bx0 + 0.03, aft, y, y + 0.09, hz * 2 - 0.06)); s.block('hatch', aft, bx1 - 0.05, y, y + 0.09, half * 2 - 0.1);
  s.in('bridge-room', () => {
    wall(bx0 + 0.07, bx0 + 0.07, -hz, hz);
    for (const d of [-1, 1]) { wall(bx0, aft, d * hz, d * hz); wall(aft + 0.07, aft + 0.07, Math.min(d * hz, d * half), Math.max(d * hz, d * half)); const at = x1 + (WING.aft + WING.fore) / 2; wall(aft, at - 0.55, d * (half - 0.07), d * (half - 0.07)); wall(at + 0.55, bx1, d * (half - 0.07), d * (half - 0.07)); }
    wall(bx1 - 0.07, bx1 - 0.07, -half, half);
    s.box('screen', bx1 - 0.07, y + 2.15, 0, 0.04, 1.8, half * 2 - 0.3); s.box('house', bx1 - 0.07, y + 3.1, 0, 0.16, 0.12, half * 2);
    for (let i = 0; i <= 20; i++) s.box('house', bx1 - 0.07, y + 2.15, (i / 20 - 0.5) * (half * 2 - 0.2), 0.12, 1.85, 0.1);
  });
  s.in('bridge-walls', () => {
  s.block('house', aft, bx1, y, y + 1.25, half * 2, { edge: true });
  s.block('house', bx0, bx1 - 0.6, y, y + bh, hz * 2, { edge: true });
  s.block('window', aft + 0.15, bx1 - 0.12, y + 1.25, y + 3.05, half * 2 - 0.3);
  const nm = Math.floor(half * 2 / 2);
  for (let i = 0; i <= nm; i++) { const z = (i / nm - 0.5) * (half * 2 - 0.35); for (const x of [bx1 - 0.06, aft + 0.1]) s.box('house', x, y + 2.15, z, 0.16, 1.9, 0.14); if (i < nm && i % 2 === 0) s.beam('dark', [bx1 + 0.03, y + 3, z + 0.5], [bx1 + 0.03, y + 2, z + 1.1], 0.05, 0.03); } // wipers
  for (const d of [-1, 1]) for (let x = aft + 1.6; x < bx1 - 0.6; x += 1.6) s.box('house', x, y + 2.15, d * (half - 0.08), 0.12, 1.9, 0.14);
  });
  s.in('bridge-top', () => {
  s.block('house', aft - 0.2, bx1 + 0.75, y + 3.05, y + bh, half * 2 + 1.6, { edge: true });
  ['accent', 'green', 'clay'].forEach((c, i) => s.block(c as 'accent', aft - 0.25, bx1 + 0.8, y + 3.2 + i * 0.2, y + 3.4 + i * 0.2, half * 2 + 1.7));
  });
  for (const d of [-1, 1]) {
    bridgeWing(s, d, x1 + WING.aft, x1 + WING.fore, y, half);
    // Brackets that carry the wing down to the house
    for (const x of [bx1 - 0.9, bx1 - 4.2]) { s.tube('house', [x, y - 0.2, d * (BEAM / 2 - 1.6)], [x, y - 5.2, d * (w / 2 - 0.2)], 0.24); s.beam('house', [x, y - 0.45, d * (w / 2)], [x, y - 0.45, d * (BEAM / 2 - 0.6)], 0.5, 0.2); }
    s.in('bridge-walls', () => { door(s, bx0, y, d * 12, 'x', -1); for (const z of [3, 6, 9, 15]) pane(s, bx0, y + 2.1, d * z, 'x', -1); });
  }
  const front = y; y += bh;

  // Compass deck
  s.in('bridge-top', () => {
  s.rail([[bx0 + 0.1, y, 13.7], [bx0 + 0.1, y, -18.2], [bx1 - 0.4, y, -18.2], [bx1 - 0.4, y, 18.2], [bx0 + 0.1, y, 18.2], [bx0 + 0.1, y, 14.7]]); cagedLadder(s, bx0, 14.2, front, y, -1);
  const m = (bx0 + bx1) / 2 - 1.5;
  // The maker's name, small and pale, on the roof just abaft the flags, in the gap between two of them; it reads from ahead
  paintDecal(s, new THREE.PlaneGeometry(5.12, 0.4).applyMatrix4(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, -1), new THREE.Vector3(-1, 0, 0), new THREE.Vector3(0, 1, 0))).translate(281.6, y + 0.03, -4.3), 1024, 80, (g, W, H) => {
    g.fillStyle = '#4a545b'; g.font = `600 ${H * 0.72}px Archivo, Arial, sans-serif`; g.letterSpacing = '6px'; g.textBaseline = 'middle'; g.textAlign = 'center'; g.fillText('JOHN RAY O. DALIDA', W / 2, H * 0.54, W * 0.98);
  }, 0.5);
  for (const z of [-1.5, 1.5]) s.tube('house', [m - 1, y, z * 1.4], [m, y + 10, z * 0.4], 0.24);
  s.tube('house', [m + 2.4, y, 0], [m, y + 10, 0], 0.24); s.tube('house', [m, y + 9, 0], [m, y + 15, 0], 0.16);
  for (const h of [2.4, 4.4, 8]) { const t = h / 10, z = 2.1 - 1.5 * t; s.beam('house', [m - 1 + t, y + h, -z], [m - 1 + t, y + h, z], 0.16, 0.12); for (const d of [-1, 1]) s.beam('house', [m - 1 + t, y + h, d * z], [m + 2.4 * (1 - t), y + h, 0], 0.12, 0.1); }
  RADARS.splice(0, 2, ...[6.3, 9.7].map((h) => new THREE.Vector3(ux(m + 1.5), uy(y + h), 0)));
  s.box('house', m + 0.8, y + 6.2, 0, 3, 0.2, 3.6); s.box('house', m + 0.8, y + 9.6, 0, 3, 0.2, 3);
  for (const [h, z] of [[6.3, 1.75], [9.7, 1.45]]) for (const d of [-1, 1]) s.rail([[m - 0.6, y + h, d * z], [m + 0.6, y + h, d * z]], 0.9, 1.2);
  cagedLadder(s, m - 1.1, 0, y, y + 9, -1);
  // Signal yard with its lights, wind gauge, whistle and whip aerials
  s.tube('house', [m, y + 12.4, -3.4], [m, y + 12.4, 3.4], 0.09); s.tube('house', [m, y + 11.2, -2], [m, y + 11.2, 2], 0.07);
  for (const z of [-3.3, -2, 2, 3.3]) { s.tube('dark', [m, y + 12.45, z], [m, y + 12.6, z], 0.13); s.tube(z === -2 ? 'redLight' : z === 2 ? 'greenLight' : 'lamp', [m, y + 12.6, z], [m, y + 12.85, z], 0.11); }
  s.in('bridge-simple', () => {
  s.tube('dark', [m + 0.25, y + 14, 0], [m + 0.25, y + 14.15, 0], 0.2); s.tube('lamp', [m + 0.25, y + 14.15, 0], [m + 0.25, y + 14.45, 0], 0.16);
  s.tube('steel', [m, y + 15, 0], [m, y + 15.7, 0], 0.04); s.box('dark', m - 0.2, y + 15.7, 0, 0.7, 0.05, 0.05); s.ball('dark', m + 0.2, y + 15.75, 0, 0.1);
  s.tube('dark', [m + 0.4, y + 7.6, 0.9], [m + 1.5, y + 7.6, 0.9], 0.16); s.tube('dark', [m + 1.3, y + 7.6, 0.9], [m + 1.55, y + 7.6, 0.9], 0.3);
  });
  for (const [x, z, h] of [[bx0 + 1, -10, 7], [bx0 + 1, 9, 6], [bx1 - 1.4, -16.5, 5], [bx1 - 1.4, 16.5, 5]]) { s.tube('steel', [x, y, z], [x, y + 0.7, z], 0.07); s.tube('rail', [x, y + 0.7, z], [x, y + h, z], 0.025); }
  for (const z of [-5.5, 5.5, 8]) s.in(z < 0 ? 'bridge-simple' : 'bridge-top', () => { s.tube('steel', [bx1 - 2, y, z], [bx1 - 2, y + 1.6, z], 0.05); s.ball('house', bx1 - 2, y + 1.7, z, 0.24, 0.16); }); // satellite positioning
  s.in('bridge-simple', () => { s.tube('steel', [bx1 - 2.4, y, 0], [bx1 - 2.4, y + 1.1, 0], 0.22); s.ball('shaft', bx1 - 2.4, y + 1.2, 0, 0.26); }); // magnetic compass
  for (const z of [-11, 11]) { mushroom(s, bx0 + 4.5, y, z * 0.62, 0.45); floodlight(s, bx1 - 0.8, y, z, 1); }
  for (const z of [-1, 1]) {
    s.ball('house', m - 2.5, y + 2.4, z * w * 0.26, 1.35); s.tube('house', [m - 2.5, y, z * w * 0.26], [m - 2.5, y + 1.4, z * w * 0.26], 0.35);
    s.ball('house', m + 3, y + 1.6, z * w * 0.3, 0.7); s.tube('house', [m + 3, y, z * w * 0.3], [m + 3, y + 1.1, z * w * 0.3], 0.18);
  }
  });
  paintDecal(s, new THREE.PlaneGeometry(34, 1).rotateY(HALF).translate(bx1 + 0.02, front + 0.62, 0), 2048, 60, (g, W, H) => {
    g.fillStyle = '#b3241c'; g.font = `800 ${H * 0.92}px Arial, sans-serif`; g.textBaseline = 'middle'; g.textAlign = 'center'; g.fillText('SAFETY FIRST', W * 0.25, H * 0.54); g.fillText('NO SMOKING', W * 0.75, H * 0.54);
  }, 0.5);
  s.deck = 0;
  for (const z of [-1, 1]) boatPlatform(s, z);
  deckGear(s);
}

/** Stores beside the engine casing: gas bottles and paint to starboard, the CO2 room to port. Closed, until people look inside (see vessel/rooms.ts). */
function deckStores(s: Ship) {
  s.in('stores', () => {
    for (const [a, b, d, doors] of [[96.3, 101.4, -1, [97.6]], [101.5, 108.5, -1, [102.8]], [101.5, 104.9, 1, [103.2]], [105.1, 108.5, 1, [106.8]]] as const) {
      const x = (a + b) / 2, z = d * 19.55, h = 3; s.box('house', x, D + h / 2, z, b - a, h, 4.9, { edge: true }); s.box('steel', x, D + h + 0.05, z, b - a + 0.3, 0.1, 5.2);
      for (const at of doors) door(s, at, D, d * 22, 'z', d); mushroom(s, b - 0.8, D + h + 0.1, z, 0.3, 0.7);
    }
    for (const x of [105.2, 106.4, 107.6]) s.box('dark', x, D + 2.1, -22.02, 0.8, 0.5, 0.05);
  });
  // While somebody walks on deck: the stores with open doorways, and the little houses over the stairs that lead below
  s.in('walk-casing', () => {
    const t = 0.05, shell = (a: number, b: number, c: number, e: number, h: number, way: 'x' | 'z', at: number, face: number, D = MAIN) => {
      const put = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number) => s.box('house', (x0 + x1) / 2, D + (y0 + y1) / 2, (z0 + z1) / 2, x1 - x0, y1 - y0, z1 - z0);
      for (const [x0, x1, z0, z1, open] of [[a, a + t, c, e, false], [b - t, b, c, e, way === 'x'], [a, b, c, c + t, way === 'z' && face < 0], [a, b, e - t, e, way === 'z' && face > 0]] as const) {
        if (!open) put(x0, x1, 0, h, z0, z1); else if (way === 'x') { put(x0, x1, 0, h, z0, at - 0.46); put(x0, x1, 0, h, at + 0.46, z1); put(x0, x1, 2.08, h, at - 0.46, at + 0.46); } else { put(x0, at - 0.46, 0, h, z0, z1); put(at + 0.46, x1, 0, h, z0, z1); put(at - 0.46, at + 0.46, 2.08, h, z0, z1); }
      }
      s.box('steel', (a + b) / 2, D + h + 0.05, (c + e) / 2, b - a + 0.3, 0.1, e - c + 0.3);
    };
    for (const [a, b, d, at] of [[96.3, 101.4, -1, 97.6], [101.5, 108.5, -1, 102.8], [101.5, 104.9, 1, 103.2], [105.1, 108.5, 1, 106.8]] as const) { shell(a, b, d > 0 ? 17.1 : -22, d > 0 ? 22 : -17.1, 3, 'z', at, d); mushroom(s, b - 0.8, D + 3.1, d * 19.55, 0.3, 0.7); }
    for (const x of [105.2, 106.4, 107.6]) s.box('dark', x, D + 2.1, -22.02, 0.8, 0.5, 0.05);
    for (const d of [-1, 1]) { shell(262.7, 268.2, d > 0 ? 24.35 : -26.05, d > 0 ? 26.05 : -24.35, 2.35, 'x', d * 25.2, 1); mushroom(s, 263.6, D + 2.45, d * 25.2, 0.24, 0.45); floodlight(s, 268, D + 2.45, d * 25.2, 1); }
    // The same at both ends of the ship: down to the steering gear, and at the bow down to the thrusters
    shell(7.55, 13.35, -1.06, 1.06, 2.35, 'x', 0, 1); mushroom(s, 8.5, D + 2.45, 0, 0.24, 0.45); floodlight(s, 13.15, D + 2.45, 0, 1); shell(365.4, 367.1, -0.7, 4.8, 2.35, 'z', 366.25, 1); mushroom(s, 366.25, D + 2.45, 0.3, 0.24, 0.45); shell(75.55, 81.35, 21.25, 23.35, 2.35, 'x', 22.3, 1); mushroom(s, 76.5, D + 2.45, 22.3, 0.24, 0.45); floodlight(s, 81.15, D + 2.45, 22.3, 1); floodlight(s, 366.25, D + 2.45, 4.6, 0, 1);
    // Down into cargo hold 3, and the fans of this hold
    shell(258.25, 262.3, 6.5, 8.62, 2.35, 'x', 7.56, 1); mushroom(s, 260.6, D + 2.45, 7.56, 0.24, 0.45); floodlight(s, 262.1, D + 2.45, 7.56, 1); for (const z of [-13, 13]) mushroom(s, 261.2, D, z, 0.45, 1.2);
    // Down to the rooms between the fuel tanks, and on the forecastle down to the rope store
    for (const { house: h, base } of [{ house: AUX_ROOM.house, base: D }, { house: ROPE_ROOM.house, base: ROPE_ROOM.deck }]) { shell(h.x0, h.x1, -h.z, h.z, 2.35, 'x', 0, 1, base); mushroom(s, h.x0 + 0.9, base + 2.45, 0, 0.24, 0.45); floodlight(s, h.x1 - 0.2, base + 2.45, 0, 1); }
  });
}

/** Where the rescue boat lies on its cradle, to starboard ahead of the house (the boat and its crane are a model, see fittings.ts). */
export const RESCUE_BOAT = { x: 288.6, y: D, z: 29.05 };
/** On the open deck beside and behind the house: bunker stations and the provision crane. */
function deckGear(s: Ship) {
  for (const d of [-1, 1]) {
    // Where the fuel comes on board: a tray that catches drops, and pipe ends with covers that look over the side
    s.detail('bunker', 'steel', [270.1, D, d * 29.05], [1, 0, 0], [1, 1, d]);
    const z = (v: number) => d * v; s.plain(() => { s.box('dark', 270.1, D + 0.06, z(29.05), 2.7, 0.08, 1.8); for (const v of [28.11, 29.99]) s.box('accent', 270.1, D + 0.14, z(v), 2.86, 0.28, 0.06); for (const x of [268.7, 271.5]) s.box('accent', x, D + 0.14, z(29.05), 0.06, 0.28, 1.82);
    s.tube('steel', [268.9, D + 0.95, z(28.6)], [271.3, D + 0.95, z(28.6)], 0.17); for (const x of [269, 271.2]) s.box('steel', x, D + 0.5, z(28.6), 0.14, 0.9, 0.3);
    for (const [x, r] of [[269.3, 0.15], [270.1, 0.15], [270.9, 0.1]] as const) { s.tube('steel', [x, D + 0.95, z(28.6)], [x, D + 0.95, z(29.6)], r); s.tube('dark', [x, D + 0.95, z(29.6)], [x, D + 0.95, z(29.68)], r + 0.12); s.tube('accent', [x, D + 0.95, z(29.69)], [x, D + 0.95, z(29.74)], r + 0.1); s.tube('dark', [x, D + 0.95, z(29.1)], [x, D + 1.4, z(29.1)], 0.04); s.tube('boat', [x, D + 1.4, z(29.1)], [x, D + 1.44, z(29.1)], 0.16); }
    s.tube('house', [268.4, D, z(29.4)], [268.4, D + 3.4, z(29.4)], 0.1); s.beam('house', [268.4, D + 3.3, z(29.4)], [270.2, D + 3.7, z(29.4)], 0.16, 0.12); s.tube('dark', [270.1, D + 3.6, z(29.4)], [270.1, D + 2.7, z(29.4)], 0.02); s.box('dark', 270.1, D + 2.6, z(29.4), 0.16, 0.24, 0.16); });
  }
  // Provision crane, laid down to port across the ship
  const [x, z, top] = [266.2, -8, 46.4]; s.tube('house', [x, D, z], [x, D + 0.5, z], 0.95); s.tube('house', [x, D + 0.5, z], [x, top, z], 0.55); s.tube('steel', [x, top, z], [x, top + 0.3, z], 0.8); s.box('house', x, top + 1.2, z, 1.6, 1.8, 1.8, { edge: true }); s.box('window', x, top + 1.5, z - 0.92, 1.1, 0.8, 0.05); s.box('dark', x, top + 1, z + 1.3, 1.3, 1, 0.8);
  s.beam('clay', [x, top + 1.7, z - 0.8], [x, top + 2.3, z - 17], 0.55, 0.4); s.beam('clay', [x, top + 0.6, z - 0.9], [x, top + 1.75, z - 6], 0.26, 0.2); s.tube('dark', [x, top + 2, z - 16.8], [x, top - 1.6, z - 16.8], 0.03); s.box('dark', x, top - 1.9, z - 16.8, 0.25, 0.55, 0.25); for (let y = D + 0.8; y < top; y += 0.4) s.box('steel', x - 0.62, y, z, 0.05, 0.04, 0.5); for (const d of [-0.25, 0.25]) s.tube('steel', [x - 0.63, D + 0.5, z + d], [x - 0.63, top, z + d], 0.025);
}

const FUNNEL = { x0: 86, x1: 101, z: 7, height: 17.6, width: 8.5 };
/** Exhaust pipes of one funnel: distance along it, sideways, radius, height above the top. Main engine first. */
const EXHAUSTS: [number, number, number, number][] = [[2.6, 0, 1.05, 3.4], [5.6, -1.5, 0.5, 2.6], [5.6, 1.5, 0.5, 2.6], [8.1, -1.3, 0.42, 2.3], [8.1, 1.3, 0.42, 2.3], [10.6, 0, 0.6, 2.4], [12.8, 0, 0.32, 1.9]];
/** Aft island: engine casing and twin funnels. */
export function aftIsland(s: Ship) {
  const x0 = mx(GA.casing.minX), x1 = mx(GA.casing.maxX), w = GA.casing.halfWidth * 2 * M, y1 = my(GA.casing.top), cx = (x0 + x1) / 2, side = w / 2;
  s.in('casing-walls', () => { s.block('house', x0, x1, D, y1, w, { edge: true }); for (const d of [-1, 1]) door(s, x0 + 2.2, D, d * side, 'z', d); });
  // The same as a shell with two doorways, for somebody who walks inside
  s.in('walk-casing', () => {
    const t = 0.05, put = (a: number, b: number, y0: number, y2: number, c: number, d: number) => s.box('house', (a + b) / 2, (y0 + y2) / 2, (c + d) / 2, b - a, y2 - y0, d - c), at = x0 + 2.2;
    put(x0, x0 + t, D, y1, -side, side); put(x1 - t, x1, D, y1, -side, side); for (const d of [-1, 1]) { const [p, q] = d > 0 ? [side - t, side] : [-side, t - side]; put(x0, at - 0.46, D, y1, p, q); put(at + 0.46, x1, D, y1, p, q); put(at - 0.46, at + 0.46, D + 2.08, y1, p, q); }
  });
  s.block('house', x0 - 0.5, x1 + 0.5, y1, y1 + 0.4, w + 1); s.block('steel', x0 - 0.52, x1 + 0.52, y1 + 0.28, y1 + 0.34, w + 1.04);
  const levels = [D + 7, D + 14];
  for (let k = 0; k < 6; k++) windowsOn(s, x0, x1, w, D + 2 + k * 3.4, { ends: false, pitch: 5.2, skip: k ? [0, 2, 3] : [0, 2, 3, 4] }); // the stores on deck stand there
  for (const d of [-1, 1]) {
    // Engine room air intakes, doors at each level, welded stiffeners
    louvre(s, cx + 0.6, D + 11, d * side, 8, 4, d); louvre(s, cx + 0.6, D + 17.4, d * side, 8, 3, d); louvre(s, cx - 1.4, D + 4.3, d * side, 3.4, 2.6, d);
    for (const y of [D, ...levels]) { if (y > D) door(s, x0 + 2.2, y, d * side, 'z', d); door(s, x0, y, d * 12, 'x', -1); }
    for (let x = x0 + 4.4; x < x1; x += 5.2) s.box('house', x, (D + y1) / 2, d * (side + 0.04), 0.12, y1 - D, 0.1);
    for (const x of [x0, x1]) s.box('house', x, (D + y1) / 2, d * side, 0.3, y1 - D, 0.3);
    for (const [x, r] of [[x1 - 1.5, 0.14], [x1 - 1.1, 0.09]]) { s.tube('steel', [x, D + 3.1, d * (side + 0.2)], [x, y1, d * (side + 0.2)], r); s.tube('steel', [x, D + 3.1, d * (side + 0.2)], [x, D + 3.2, d * (side + 0.2)], r + 0.05); } // they end on the roofs of the stores on deck
    lifebuoy(s, x0 + 3.4, D + 1.4, d * (side + 0.1), 'z'); floodlight(s, x0 + 0.4, y1 + 0.4, d * (side - 0.3), 0, d); floodlight(s, x1 - 0.4, y1 + 0.4, d * (side - 0.3), 0, d);
    for (const x of [x0 + 1.8, x1 - 1.8, x1 - 4]) mushroom(s, x, y1 + 0.4, d * (side - 2), 0.75, 1.5);
    // Fan rooms beside the funnels
    s.box('house', cx + 3, y1 + 1.5, d * (side - 2.6), 5, 2.2, 3, { edge: true }); louvre(s, cx + 3, y1 + 1.5, d * (side - 1.1), 3.8, 1.4, d);
  }
  deckStores(s);
  // Walkways round the aft end and both sides, joined by an outside stairway up to the casing top
  const gaps = stairway(s, [D, ...levels, y1 + 0.4], [x0 - 1.4, x0 - 1.4, x0 - 1.4, x0 - 0.5], -4.5, 4.5, 0.95);
  for (const y of levels) {
    s.box('steel', x0 - 0.7, y - 0.06, 0, 1.4, 0.12, w + 2.6); railWithGap(s, x0 - 1.35, y, side + 1.2, gaps[levels.indexOf(y) + 1]);
    for (const d of [-1, 1]) { s.box('steel', cx, y - 0.06, d * (side + 0.65), x1 - x0, 0.12, 1.3); s.rail([[x0 - 1.35, y, d * (side + 1.25)], [x1, y, d * (side + 1.25)], [x1, y, d * side]], 1.1, 2.6); for (let x = x0 + 1; x < x1; x += 4.2) s.beam('steel', [x, y - 1.1, d * side], [x, y - 0.1, d * (side + 1.2)], 0.12, 0.1); }
  }
  s.rail([[x0 - 0.4, y1 + 0.4, gaps[3][1]], [x0 - 0.4, y1 + 0.4, side + 0.3], [x1, y1 + 0.4, side + 0.3], [x1, y1 + 0.4, -side - 0.3], [x0 - 0.4, y1 + 0.4, -side - 0.3], [x0 - 0.4, y1 + 0.4, gaps[3][0]]]);
  // Stores crane on the casing top
  const crane: [number, number] = [x1 - 3, 0], base = y1 + 0.4;
  s.tube('house', [crane[0], base, 0], [crane[0], base + 4.6, 0], 0.65); s.box('house', crane[0], base + 5.3, 0, 1.9, 1.5, 1.7); s.box('window', crane[0] + 0.96, base + 5.5, 0, 0.05, 0.7, 1.2);
  s.beam('clay', [crane[0] + 0.6, base + 5.6, 0], [crane[0] + 0.6, base + 7.4, 13.5], 0.6, 0.4); s.tube('dark', [crane[0] + 0.6, base + 7.1, 13.3], [crane[0] + 0.6, base + 4.6, 13.3], 0.03); s.box('dark', crane[0] + 0.6, base + 4.4, 13.3, 0.25, 0.5, 0.25);

  const f = FUNNEL, y0 = y1 + 0.4, top = y0 + f.height, len = f.x1 - f.x0, r = 1.7;
  /** Rounded shell of a funnel, `grow` larger all round. */
  const shell = (a: number, b: number, grow = 0) => {
    const X = len / 2 + grow, Z = f.width / 2 + grow, R = r + grow, p = new THREE.Shape();
    p.moveTo(-X + R, -Z); p.lineTo(X - R, -Z); p.absarc(X - R, -Z + R, R, -HALF, 0, false); p.lineTo(X, Z - R); p.absarc(X - R, Z - R, R, 0, HALF, false); p.lineTo(-X + R, Z); p.absarc(-X + R, Z - R, R, HALF, Math.PI, false); p.lineTo(-X, -Z + R); p.absarc(-X + R, -Z + R, R, Math.PI, Math.PI * 1.5, false);
    return new THREE.ExtrudeGeometry(p, { depth: b - a, bevelEnabled: false, curveSegments: 7 }).rotateX(-HALF).translate((f.x0 + f.x1) / 2, a, 0);
  };
  const both = (...g: THREE.BufferGeometry[]) => mergeGeometries([-f.z, f.z].flatMap((z) => g.map((q) => q.clone().translate(0, 0, z))));
  const band = [y0 + f.height * 0.42, y0 + f.height * 0.82], ledge = band[0] - 0.15;
  s.mesh('house', both(shell(y0, band[0]), shell(ledge - 0.1, ledge + 0.1, 0.12)));
  (['accent', 'green', 'clay'] as const).forEach((c, i) => s.mesh(c, both(shell(lerp(band[0], band[1], i / 3), lerp(band[0], band[1], (i + 1) / 3)))));
  s.mesh('dark', both(shell(band[1], top), shell(top - 0.35, top, 0.18), shell(band[1] - 0.05, band[1] + 0.08, 0.06)));
  for (const z of [-f.z, f.z]) s.within(new THREE.Matrix4().makeTranslation(0, 0, z), () => {
    const out = Math.sign(z), wall = f.width / 2;
    for (const [dx, dz, pr, h] of EXHAUSTS) {
      const x = f.x0 + dx, tip = top + h, lean = 0.35;
      s.tube('steel', [x, top - 0.1, dz], [x, top + h * 0.55, dz], pr); s.tube('dark', [x, top + h * 0.55, dz], [x - lean, tip, dz], pr * 0.96);
      s.tube('steel', [x, top + h * 0.5, dz], [x, top + h * 0.58, dz], pr * 1.12); s.tube('dark', [x, top, dz], [x, top + 0.14, dz], pr * 1.3); // clamp and deck collar
      s.tube('bore', [x - lean - 0.01, tip - 0.02, dz], [x - lean - 0.012, tip + 0.02, dz], pr * 0.8);
    }
    for (const d of [-1, 1]) { louvre(s, (f.x0 + f.x1) / 2 - 1, y0 + 3.6, d * wall, 7.5, 3.6, d); for (const x of [f.x0 + 2.2, f.x1 - 2.2]) s.box('steel', x, band[1] + 1.2, d * (wall + 0.04), 1.4, 0.9, 0.08); }
    // Way up: ladder on the aft end, a work platform below the top, rails round the top
    const stage = band[1] - 0.54, [low, high] = [1.5, -1.4]; // the lower ladder comes up through a hatch; the upper one starts beside it
    cagedLadder(s, f.x0, low, y0, stage, -1); cagedLadder(s, f.x0, high, stage, top, -1); door(s, f.x1, y0, 0, 'x', 1);
    s.box('steel', f.x0 - 0.75, stage - 0.06, -0.85, 1.5, 0.12, 3.5); s.box('steel', f.x0 - 0.75, stage - 0.06, 2.2, 1.5, 0.12, 0.4); s.box('steel', f.x0 - 1.32, stage - 0.06, 1.45, 0.36, 0.12, 1.1); s.rail([[f.x0, band[1] - 0.54, -2.4], [f.x0 - 1.45, band[1] - 0.54, -2.4], [f.x0 - 1.45, band[1] - 0.54, 2.4], [f.x0, band[1] - 0.54, 2.4]], 1.1, 1.6);
    { const a = f.x0 + 0.3, b = f.x1 - 0.5, h = wall - 0.5; s.rail([[a, top, high - 0.45], [a, top, -h + 0.9], [a + 0.9, top, -h], [b, top, -h], [b, top, h], [a + 0.9, top, h], [a, top, h - 0.9], [a, top, high + 0.45]]); }
    s.tube('shaft', [f.x1 - 0.2, top - 1, 1.6], [f.x1 + 0.9, top - 1, 1.6], 0.14); s.tube('shaft', [f.x1 + 0.8, top - 1, 1.6], [f.x1 + 1.05, top - 1, 1.6], 0.3); // whistle
    paintDecal(s, new THREE.PlaneGeometry(5.2, 5.2).rotateY(out > 0 ? 0 : Math.PI).translate((f.x0 + f.x1) / 2, (band[0] + band[1]) / 2, z + out * (wall + 0.03)), 256, 256, (g, W) => drawLogo(g, W / 2, W / 2, W * 0.49), 0.6);
  });
}
/** Main engine exhaust outlets in scene units, for the smoke effect. */
export const FUNNEL_TOPS = [-1, 1].map((k) => new THREE.Vector3(ux(FUNNEL.x0 + EXHAUSTS[0][0] - 0.35), uy(my(GA.casing.top) + 0.4 + FUNNEL.height + EXHAUSTS[0][3]), k * FUNNEL.z / M));
