// The machines of the container terminal, drawn from simple shapes in metres: quay crane, yard crane, truck and the frame that holds a container.
// Each function gives one body with its colours in it. Their moving parts are separate bodies, with the origin where they hang or turn.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { APEX, BACK, BOOM, PORTAL, REACH, craneBars, type Bar } from './quay-crane';

type P3 = [number, number, number];
/** A shape, its colour, and for a wheel that rolls along x: the middle of its axle and its radius. */
type Part = [THREE.BufferGeometry, number, [number, number, number]?];
const UP = new THREE.Vector3(0, 1, 0);
const BLUE = 0x2f6fa3, DEEP = 0x265c88, WHITE = 0xeef1f1, GREY = 0xb9c3c8, DARK = 0x3a444b, BLACK = 0x1d2123, YELLOW = 0xf0b52c, RED = 0xc8402f, GLASS = 0x2a4656, STEEL = 0x8d9aa4, CREAM = 0xf3f5f3;

/** Joins shapes into one, with a colour for each point and flat faces. */
export function painted(parts: Part[]) {
  return mergeGeometries(parts.map(([g, hex, axle]) => {
    const flat = g.index ? g.toNonIndexed() : g, n = flat.attributes.position.count, a = new Float32Array(n * 3), c = new THREE.Color().setHex(hex, THREE.LinearSRGBColorSpace);
    for (let i = 0; i < n; i++) c.toArray(a, i * 3); flat.deleteAttribute('uv'); flat.computeVertexNormals(); flat.setAttribute('paint', new THREE.BufferAttribute(a, 3));
    const turns = new Float32Array(n * 3); if (axle) for (let i = 0; i < n; i++) turns.set(axle, i * 3); flat.setAttribute('axle', new THREE.BufferAttribute(turns, 3)); return flat;
  }))!;
}
export const box = (x: number, y: number, z: number, sx: number, sy: number, sz: number) => new THREE.BoxGeometry(sx, sy, sz).translate(x, y, z);
const along = (g: (length: number) => THREE.BufferGeometry, a: P3, b: P3) => { const A = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(A), l = d.length(); return g(l).translate(0, l / 2, 0).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, d.normalize())).translate(...a); };
export const beam = ([a, b, t]: Bar) => along((l) => new THREE.BoxGeometry(t, l, t), a, b);
const rod = (a: P3, b: P3, r: number, sides = 6) => along((l) => new THREE.CylinderGeometry(r, r, l, sides), a, b);
/** A wheel or drum whose axle points along x or z. */
const wheel = (x: number, y: number, z: number, r: number, wide: number, axle: 'x' | 'z', sides = 18) => { const g = new THREE.CylinderGeometry(r, r, wide, sides); return (axle === 'x' ? g.rotateZ(Math.PI / 2) : g.rotateX(Math.PI / 2)).translate(x, y, z); };
/** A walkway from a to b with a handrail on its open sides (`sides`: -1 left, 1 right). */
function walkway(a: P3, b: P3, wide: number, sides: number[], out: Part[], every = 3) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), l = d.length(), across = new THREE.Vector3(-d.z, 0, d.x).normalize(), n = Math.max(1, Math.round(l / every)), at = (t: number, s: number, up: number): P3 => { const p = A.clone().addScaledVector(d, t).addScaledVector(across, s * wide / 2); return [p.x, p.y + up, p.z]; };
  const turn = new THREE.Matrix4().makeBasis(d.clone().normalize(), new THREE.Vector3().crossVectors(across, d.clone().normalize()).normalize(), across); out.push([new THREE.BoxGeometry(l, 0.08, wide).applyMatrix4(turn).translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), GREY]);
  for (const s of sides) { for (const h of [0.55, 1.1]) out.push([beam([at(0, s, h), at(1, s, h), 0.05]), YELLOW]); for (let i = 0; i <= n; i++) out.push([beam([at(i / n, s, 0), at(i / n, s, 1.1), 0.05]), YELLOW]); }
}

/** Frame of the quay crane, without its trolley. */
export function quayCrane(down: boolean) {
  const parts: Part[] = craneBars(down).map((b): Part => [beam(b), BLUE]);
  // Sills with warning stripes, and eight wheels under each corner
  for (const d of [-15, 15]) {
    parts.push([box(0, 3, d, 18, 1.7, 1.5), BLUE]); for (let i = 0; i < 9; i++) parts.push([box(-4.8 + i * 1.2, 3, d, 0.6, 1.72, 1.54), i % 2 ? BLACK : YELLOW]);
    for (const k of [-1, 1]) {
      parts.push([box(k * 9, 1.75, d, 4.2, 0.7, 0.9), DEEP], [box(k * 12.9, 0.95, d, 0.5, 0.5, 0.7), RED]);
      for (const e of [-1, 1]) { parts.push([box(k * 9 + e * 1.9, 1.1, d, 3.3, 0.75, 1), DARK]); for (const w of [-1.15, -0.38, 0.38, 1.15]) { const x = k * 9 + e * 1.9 + w, axle: [number, number, number] = [x, 0.42, 0.36]; parts.push([wheel(x, 0.42, d, 0.36, 0.5, 'z', 14), STEEL, axle]); for (const s of [-1, 1]) parts.push([box(x, 0.42, d + s * 0.26, 0.5, 0.1, 0.03), DARK, axle]); } }
    }
  }
  // Stairs up one landside leg, from landing to landing, and the lift beside another
  const flights = 8, rise = (BOOM - 4) / flights;
  for (let i = 0; i < flights; i++) { const y = 3.6 + i * rise, s = i % 2 ? 1 : -1; walkway([10.9, y, -15 + s * 2.6], [10.9, y + rise, -15 - s * 2.6], 0.8, [-1, 1], parts, 1.8); parts.push([box(11, y + rise, -15 - s * 3.3, 1.8, 0.1, 1.6), GREY], ...[0.55, 1.1].map((h): Part => [beam([[11.85, y + rise + h, -15 - s * 4.1], [11.85, y + rise + h, -15 - s * 2.5], 0.05]), YELLOW]), ...[2.5, 4.1].map((d): Part => [beam([[11.85, y + rise, -15 - s * d], [11.85, y + rise + 1.1, -15 - s * d], 0.05]), YELLOW]), [beam([[9.4, y + rise - 0.1, -15 - s * 1], [11, y + rise - 0.1, -15 - s * 3], 0.16]), BLUE]); }
  // Lowest landing, and the ladder from the quay up to it
  parts.push([box(11, 3.6, -18.2, 1.8, 0.1, 1.4), GREY], [beam([[9.4, 3.5, -15.9], [11, 3.5, -18], 0.16]), BLUE]); for (const k of [10.65, 11.15]) parts.push([beam([[k, 0.35, -18.98], [k, 4.7, -18.98], 0.06]), YELLOW]); for (let y = 0.6; y < 3.6; y += 0.3) parts.push([box(10.9, y, -18.98, 0.5, 0.04, 0.04), YELLOW]);
  parts.push([box(-10.9, BOOM / 2 + 2, -15, 1.7, BOOM - 6, 1.7), GREY], [box(-10.9, 9, -15, 1.9, 2.6, 1.9), YELLOW]);
  // Machinery house with the winches, its vents, door and roof rail
  parts.push([box(0, BOOM + 4.6, -26, 8.6, 6.4, 15), WHITE], [box(0, BOOM + 7.95, -26, 9, 0.35, 15.5), GREY], [box(0, BOOM + 1.2, -26, 9.4, 0.4, 16), DARK]);
  for (let i = 0; i < 5; i++) for (const k of [-1, 1]) parts.push([box(k * 4.33, BOOM + 5.4, -31.5 + i * 2.8, 0.06, 1.3, 1.8), 0x7c8b92]); parts.push([box(4.34, BOOM + 2.9, -19.8, 0.06, 2.2, 1), DEEP], [box(2, BOOM + 8.6, -30, 2, 1, 2), GREY], [box(-2, BOOM + 8.6, -24, 2.4, 1, 1.6), GREY]);
  for (const k of [-1, 1]) for (const h of [0.55, 1.1]) parts.push([beam([[k * 4.3, BOOM + 8.1 + h, -33.6], [k * 4.3, BOOM + 8.1 + h, -18.4], 0.05]), YELLOW]);
  // Walkways outside both girders, rails for the trolley, and lamps under the boom
  for (const k of [-1, 1]) { walkway([k * 4.5, BOOM + 0.2, BACK], [k * 4.5, BOOM + 0.2, 15], 0.9, [k * -1], parts); if (down) walkway([k * 4.4, BOOM + 0.2, 17.4], [k * 4.4, BOOM + 0.2, REACH - 1], 0.9, [k * -1], parts); }
  if (down) for (const k of [-1, 1]) { parts.push([box(k * 2.1, BOOM - 0.55, (REACH + BACK) / 2, 0.22, 0.3, REACH - BACK - 2), STEEL]); for (let z = 24; z < REACH; z += 15) parts.push([box(k * 3.2, BOOM - 1.1, z, 0.9, 0.35, 0.6), 0xfff3cf]); }
  // Hinges of the boom, sheaves at the top, red lights and the wind meter
  for (const k of [-1, 1]) parts.push([wheel(k * 3, BOOM, 16.5, 1.15, 1.9, 'x'), DEEP], [wheel(k * 1.6, APEX + 0.7, 11, 0.8, 0.4, 'x'), DARK], [new THREE.SphereGeometry(0.32, 8, 6).translate(k * 3, APEX + 1, 11), RED], [new THREE.SphereGeometry(0.28, 8, 6).translate(k * 3, down ? BOOM + 1.2 : BOOM + 69, down ? REACH - 0.4 : 30.2), RED]);
  parts.push([rod([0, APEX + 0.5, 11], [0, APEX + 3.4, 11], 0.05), WHITE], [box(0, APEX + 3.4, 11, 1, 0.08, 0.08), WHITE]);
  // Reel with the crane's own supply cable, on the landside sill, and the cable down to its channel
  parts.push([wheel(4.8, 7, -16.4, 2.7, 0.5, 'z', 28), YELLOW], [wheel(4.8, 7, -16.4, 0.7, 0.9, 'z'), DARK], [wheel(4.8, 7, -16.4, 2.2, 0.56, 'z', 28), BLACK], [box(4.8, 5.2, -15.7, 1.2, 3.4, 0.6), BLUE], [rod([2.12, 7, -16.4], [2.12, 0, -16.4], 0.06), BLACK]);
  parts.push([box(-4.6, 5, -15, 2.6, 2.4, 1.4), WHITE], [box(0, PORTAL + 0.9, -15, 17, 0.08, 2), GREY]);
  return painted(parts);
}
/** Trolley that runs under the boom, with the driver's cabin. Origin: its middle, at the middle of the boom. */
export function trolley() {
  const parts: Part[] = [[box(0, -1.25, -2, 5, 0.5, 0.6), DARK], [box(0, -1.25, 2, 5, 0.5, 0.6), DARK]];
  for (const k of [-1, 1]) { parts.push([box(k * 2.1, -1.2, 0, 0.5, 0.6, 6), DARK]); for (const z of [-2.4, 2.4]) parts.push([wheel(k * 2.1, -0.75, z, 0.32, 0.3, 'x', 14), STEEL]); for (const z of [-1, 1]) parts.push([wheel(k * 1.3, -1.1, z, 0.5, 0.35, 'x', 16), STEEL]); }
  // Cabin: glass all round and in the floor, so that the driver looks straight down on the container
  parts.push([box(2.2, -1.9, 4.6, 0.3, 1, 0.3), DARK], [box(2.2, -1.5, 3.4, 0.3, 0.3, 2.6), DARK], [box(2.2, -2.45, 4.9, 2.3, 0.25, 2.8), WHITE], [box(2.2, -3.6, 4.9, 2.1, 2.1, 2.6), GLASS], [box(2.2, -4.55, 5.2, 2.2, 0.5, 2.1), WHITE], [box(2.2, -3.5, 3.55, 2.25, 2.2, 0.12), WHITE], ...[-1, 1].flatMap((k): Part[] => [-1, 1].map((s): Part => [box(2.2 + k * 1.06, -3.6, 4.9 + s * 1.28, 0.12, 2.2, 0.12), WHITE])));
  walkway([-3.2, -2.3, 3.6], [1, -2.3, 3.6], 0.9, [-1, 1], parts, 1.4); return painted(parts);
}
/** Spreader: grips a container of 40 feet by its four top corners. Origin: its underside. */
export function spreader() {
  const parts: Part[] = [[box(0, 0.42, 0, 6.6, 0.46, 0.95), YELLOW], [box(0, 0.42, -0.36, 11.7, 0.3, 0.22), DARK], [box(0, 0.42, 0.36, 11.7, 0.3, 0.22), DARK], [box(0, 0.95, 0, 2.6, 0.6, 1), DARK], [box(-2.1, 0.85, 0, 1, 0.45, 0.7), WHITE]];
  for (const k of [-1, 1]) {
    parts.push([box(k * 5.95, 0.32, 0, 0.36, 0.42, 2.42), YELLOW]);
    for (const s of [-1, 1]) { parts.push([box(k * 5.95, 0.1, s * 1.13, 0.3, 0.2, 0.2), STEEL], [box(k * 6.2, 0.02, s * 1.13, 0.1, 0.62, 0.34), RED], [wheel(k * 1.1, 1.65, s * 0.42, 0.42, 0.16, 'z', 16), STEEL]); }
  }
  parts.push([box(0, 1.35, 0, 3.4, 0.36, 1.1), YELLOW]); return painted(parts);
}
/** Where the ropes meet the trolley and the spreader, seen from above. */
export const ROPES: [number, number][] = [[-1.45, -0.42], [-1.45, 0.42], [1.45, -0.42], [1.45, 0.42]];
/** One metre of rope, hanging down from its origin. */
export const rope = () => painted([[new THREE.CylinderGeometry(0.05, 0.05, 1, 5).translate(0, -0.5, 0), BLACK]]);

/** Twist lock, which holds a container down on the one below it. Origin: the corner of the container. */
export const twistLock = () => painted([[box(0, -0.05, 0, 0.2, 0.1, 0.2), YELLOW], [new THREE.CylinderGeometry(0.07, 0.03, 0.12, 8).translate(0, -0.15, 0), STEEL], [box(0.16, -0.05, 0, 0.16, 0.04, 0.05), RED]]);
/** Open bin for the locks. */
export const lockBin = () => painted([[box(0, 0.1, 0, 1.2, 0.08, 0.9), DARK], ...[-1, 1].flatMap((k): Part[] => [[box(k * 0.58, 0.4, 0, 0.05, 0.6, 0.9), YELLOW], [box(0, 0.4, k * 0.43, 1.2, 0.6, 0.05), YELLOW]]), [box(0, 0.42, 0, 1.05, 0.1, 0.75), STEEL]]);

/** Yard crane on rubber tyres, over six rows of boxes and a truck lane, without its trolley. */
export function yardCrane() {
  const parts: Part[] = [[beam([[-3, 12, -12.4], [3, 12, -12.4], 0.6]), CREAM]];
  for (const k of [-1, 1]) {
    for (const s of [-1, 1]) parts.push([beam([[k * 3.6, 2, s * 12.4], [k * 3, 21, s * 12.4], 0.95]), CREAM]); parts.push([box(k * 3, 21.4, 0, 1, 1.5, 26.4), CREAM], [box(k * 3, 22.25, 0, 0.16, 0.2, 26), STEEL], [box(0, 1.9, k * 12.4, 9.4, 1, 1), CREAM], [box(0, 21.4, k * 12.9, 6, 0.8, 0.6), CREAM]);
    for (const s of [-1, 1]) { parts.push([box(s * 3.7, 1.35, k * 12.4, 2.2, 0.5, 1.3), YELLOW]); for (const w of [-0.75, 0.75]) parts.push([wheel(s * 3.7 + w, 0.72, k * 12.4, 0.72, 0.6, 'z', 20), BLACK], [wheel(s * 3.7 + w, 0.72, k * 12.4, 0.34, 0.64, 'z', 12), GREY]); parts.push([box(s * 4.75, 1.9, k * 12.4, 0.12, 1, 1), RED]); }
    walkway([k * 4, 21.9, -12.8], [k * 4, 21.9, 12.8], 0.8, [k * -1], parts);
  }
  // Generator at the foot of one side, and the ladder up
  parts.push([box(0, 3.7, 13.5, 4.8, 2.6, 1.7), WHITE], [box(0, 5.1, 13.5, 5, 0.15, 1.9), GREY]); for (let i = 0; i < 4; i++) parts.push([box(-1.8 + i * 1.2, 3.8, 14.38, 0.8, 1.6, 0.05), 0x7c8b92]);
  for (const k of [-0.25, 0.25]) parts.push([beam([[4.25 + k * 0, 2.4, -12.4 + k], [3.65, 21.4, -12.4 + k], 0.07]), YELLOW]); for (let y = 3; y < 21; y += 0.6) parts.push([box(4.25 - (y - 2.4) * 0.0316, y, -12.4, 0.05, 0.05, 0.5), YELLOW]);
  return painted(parts);
}
/** Trolley on top of the yard crane, with the cabin below it. Origin: its middle, at the height of the rails. */
export function yardTrolley() {
  const parts: Part[] = [[box(0, 0.55, 0, 7, 0.45, 3.6), DARK], [box(0, 1.4, -0.4, 4.4, 1.3, 2.4), WHITE], [wheel(0, 1.2, 1.3, 0.5, 3.6, 'x', 18), STEEL]];
  for (const k of [-1, 1]) for (const z of [-1.4, 1.4]) parts.push([wheel(k * 3, 0.25, z, 0.25, 0.3, 'x', 14), STEEL]);
  parts.push([box(1.3, -0.5, -2.5, 0.25, 2.2, 0.25), DARK], [box(1.3, -1.6, -3.1, 2, 0.2, 2), WHITE], [box(1.3, -2.6, -3.1, 1.8, 1.8, 1.8), GLASS], [box(1.3, -3.45, -3.1, 1.95, 0.3, 1.95), WHITE], ...[-1, 1].flatMap((k): Part[] => [-1, 1].map((s): Part => [box(1.3 + k * 0.92, -2.6, -3.1 + s * 0.92, 0.1, 1.9, 0.1), WHITE])));
  return painted(parts);
}

const tyres = (x: number, r: number, parts: Part[]) => { for (const s of [-1, 1]) { const axle: [number, number, number] = [x, r, r]; parts.push([wheel(x, r, s * 0.92, r, 0.56, 'z', 20), BLACK, axle], [wheel(x, r, s * 0.93, r * 0.52, 0.58, 'z', 14), GREY, axle], [wheel(x, r, s * 1.22, r * 0.2, 0.06, 'z', 10), DARK, axle]); for (let i = 0; i < 5; i++) { const a = i * Math.PI * 0.4; parts.push([box(x + Math.cos(a) * r * 0.37, r + Math.sin(a) * r * 0.37, s * 1.225, r * 0.16, r * 0.16, 0.03), DARK, axle]); } } };
/** Terminal tractor, front to +x. Origin: halfway between its axles. */
export function tractor() {
  const parts: Part[] = [[box(0.3, 0.95, 0, 5, 0.36, 1), DARK]]; tyres(-1.6, 0.5, parts); tyres(1.6, 0.5, parts);
  // The cab stands on the left, beside the engine
  parts.push([box(1.15, 1.55, 0.02, 2.3, 0.85, 2.3), WHITE], [box(0.9, 2.5, -0.35, 1.75, 1.25, 1.55), GLASS], [box(0.9, 3.18, -0.35, 1.95, 0.14, 1.72), WHITE], [box(1.4, 2.1, 0.8, 1.7, 0.4, 0.66), WHITE], ...[-1, 1].flatMap((k): Part[] => [-1, 1].map((s): Part => [box(0.9 + k * 0.86, 2.5, -0.35 + s * 0.76, 0.12, 1.3, 0.12), WHITE])));
  parts.push([box(2.55, 0.85, 0, 0.3, 0.5, 2.35), DARK], [box(2.33, 1.45, 0, 0.06, 0.4, 1.3), DARK], [box(2.33, 1.4, 0.9, 0.08, 0.22, 0.3), 0xfff3cf], [box(2.33, 1.4, -0.9, 0.08, 0.22, 0.3), 0xfff3cf], [new THREE.CylinderGeometry(0.1, 0.12, 0.2, 10).translate(0.9, 3.35, -0.35), 0xf08a1c], [rod([0.35, 1.2, 0.85], [0.35, 3.3, 0.85], 0.08, 8), STEEL], [box(-1.7, 1.12, 0, 1.1, 0.1, 0.9), STEEL]);
  return painted(parts);
}
/** Trailer with corner guides that lead a container into place. Origin: its middle. */
export function trailer() {
  const parts: Part[] = []; for (const s of [-1, 1]) parts.push([box(0, 1.16, s * 0.5, 12.3, 0.34, 0.2), RED]); for (const x of [-6, -3, 0, 3, 6]) parts.push([box(x, 1.32, 0, 0.3, 0.24, 2.44), RED]);
  tyres(-5.2, 0.5, parts); tyres(-4, 0.5, parts); parts.push([box(-4.6, 0.85, 0, 2.2, 0.3, 1), DARK], [box(3.2, 0.62, 0.62, 0.16, 1.1, 0.16), STEEL], [box(3.2, 0.62, -0.62, 0.16, 1.1, 0.16), STEEL]);
  for (const k of [-1, 1]) for (const s of [-1, 1]) parts.push([box(k * 5.4, 1.62, s * 1.36, 0.9, 0.62, 0.08), YELLOW]); for (const s of [-1, 1]) parts.push([box(-6.18, 1.05, s * 0.9, 0.06, 0.2, 0.3), 0xe0301e]);
  return painted(parts);
}
/** Mast with four lamps. */
export const lampPost = () => painted([[new THREE.CylinderGeometry(0.22, 0.4, 32, 6).translate(0, 16, 0), GREY], [box(0, 32, 0, 5, 0.6, 1.4), WHITE]]);
/** The frame of a quay crane as plain beams, for its shadow. */
export const craneShadow = () => painted([...craneBars(true).map((b): Part => [beam(b), DARK]), [box(0, BOOM + 4.6, -26, 8.6, 6.4, 15), DARK]]);
