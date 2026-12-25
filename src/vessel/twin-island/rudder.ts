// A flap rudder: fixed headbox under the hull, swept blade with a twisted leading edge, bulb behind the propeller hub, hinged flap.
// Metres, with the rudder stock at the origin of x and z. The blade turns about it.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Ship } from './kit';

const FLAP = 0.76; // where the flap begins, as a part of the chord
/** Half thickness of the section at c (0 = leading edge), for a chord of 1. */
const half = (c: number, t: number) => 5 * t * (0.2969 * Math.sqrt(c) - 0.126 * c - 0.3516 * c * c + 0.2843 * c ** 3 - 0.1036 * c ** 4);

interface Form { y0: number; y1: number; chord: number; shaftY: number; lead: number }
const chordAt = (f: Form, y: number) => f.chord * (0.86 + 0.2 * THREE.MathUtils.clamp((y - f.y0) / (f.y1 - f.y0), 0, 1));
/** Point on the surface: c along the chord, s = side, `grow` outside it. */
function point(f: Form, c: number, y: number, s: number, grow = 0) {
  const chord = chordAt(f, y), lead = f.lead * (0.9 + 0.1 * chord / f.chord), turn = 0.26 * Math.tanh((y - f.shaftY) / 0.7) * Math.max(0, 1 - c / 0.3) ** 2; // nose turned into the propeller's swirl
  return new THREE.Vector3(lead - c * chord, y, s * (half(c, 0.17) * chord + grow) + turn);
}
/** Closed skin between two heights and two places on the chord. */
function skin(f: Form, y0: number, y1: number, c0: number, c1: number, rows: number, grow = 0, n = 18) {
  const ring: [number, number][] = [], pos: number[] = [], idx: number[] = [];
  for (let i = 0; i <= n; i++) ring.push([c0 + (c1 - c0) * (0.5 - 0.5 * Math.cos(Math.PI * i / n)), 1]);
  for (let i = n; i >= 0; i--) ring.push([ring[i][0], -1]);
  const m = ring.length;
  for (let j = 0; j <= rows; j++) for (const [c, s] of ring) pos.push(...point(f, c, y0 + (y1 - y0) * j / rows, s, grow).toArray());
  for (let j = 0; j < rows; j++) for (let i = 0; i < m; i++) { const a = j * m + i, b = j * m + (i + 1) % m; idx.push(a, b + m, b, a, a + m, b + m); }
  for (let i = 0; i < n; i++) for (const [j, up] of [[0, false], [rows, true]] as const) { const a = j * m + i, b = a + 1, c = j * m + m - 1 - i, d = c - 1; up ? idx.push(a, d, b, a, c, d) : idx.push(a, b, d, a, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Adds one rudder per stock position and returns the turning parts. `headY`: height of the hull above the stock. */
export function addRudders(s: Ship, { x, z, headY, chord, shaftY }: { x: number; z: number[]; headY: number; chord: number; shaftY: number }): THREE.Object3D[] {
  const f: Form = { y0: 1.3, y1: headY - 1.25, chord, shaftY, lead: chord * 0.26 };
  const seams = [0.2, 0.4, 0.6, 0.8].map((t) => f.y0 + (f.y1 - f.y0) * t), box = (sx: number, sy: number, sz: number, p: THREE.Vector3) => new THREE.BoxGeometry(sx, sy, sz).translate(p.x, p.y, p.z);
  const cyl = (r: number, h: number, px: number, py: number, pz = 0) => new THREE.CylinderGeometry(r, r, h, 16).translate(px, py, pz);
  const bulb = new THREE.SphereGeometry(1, 28, 18).scale(1.75, 0.86, 0.86).translate(f.lead - 0.35, shaftY, 0);
  const plate = (y: number, grow: number) => skin(f, y - 0.07, y + 0.07, 0, 1, 1, grow);
  const paint = [skin(f, f.y0, f.y1, 0, FLAP - 0.006, 26), skin(f, f.y0 + 0.05, f.y1 - 0.05, FLAP + 0.006, 1, 20, 0, 10), bulb, plate(f.y0, 0.2), plate(f.y1, 0.12),
    ...seams.map((y) => skin(f, y - 0.022, y + 0.022, 0.02, FLAP - 0.02, 1, 0.012)),
    ...[0.3, 0.52].flatMap((c) => [-1, 1].map((k) => { const a = point(f, c, f.y0 + 0.2, k, 0.008), b = point(f, c, f.y1 - 0.2, k, 0.008); return new THREE.TubeGeometry(new THREE.LineCurve3(a, b), 1, 0.02, 5); }))];
  // Zinc anodes, inspection covers, and the flap's hinge pins with the link that makes it turn further than the blade
  const zinc: THREE.BufferGeometry[] = [], dark: THREE.BufferGeometry[] = [], hinge = -FLAP;
  for (const k of [-1, 1]) {
    for (const y of [seams[0] - 0.6, seams[0] + 0.7, seams[2] + 0.5, seams[3] + 0.6]) for (const c of [0.4, 0.62]) zinc.push(box(0.75, 0.2, 0.09, point(f, c, y, k, 0.04)));
    for (const y of [seams[1] + 0.8, seams[3] - 0.7]) { const p = point(f, 0.22, y, k, 0.01); zinc.push(new THREE.CylinderGeometry(0.3, 0.3, 0.04, 18).rotateX(Math.PI / 2).translate(p.x, p.y, p.z)); }
  }
  for (const y of [f.y0 + 0.5, ...seams, f.y1 - 0.5]) dark.push(cyl(0.2, 0.55, f.lead + hinge * chordAt(f, y), y));
  dark.push(skin(f, f.y0 + 0.1, f.y1 - 0.1, FLAP - 0.02, FLAP + 0.02, 1, -0.05, 4), box(2.1, 0.16, 0.3, new THREE.Vector3(f.lead + hinge * chordAt(f, f.y1) + 0.6, f.y1 + 0.22, 0)), cyl(0.2, 0.42, f.lead + hinge * chordAt(f, f.y1) - 0.4, f.y1 + 0.2), cyl(0.62, 1.5, 0, f.y1 + 0.6));
  const merge = (g: THREE.BufferGeometry[]) => mergeGeometries(g.map((q) => q.index ? q.toNonIndexed() : q))!;
  const parts = [['under', merge(paint)], ['zinc', merge(zinc)], ['dark', merge(dark)]] as const;
  // The headbox is part of the hull: it fills the space between the counter and the blade
  const head = { ...f, chord: chord * 0.72, lead: chord * 0.3 }, fixed = mergeGeometries([skin(head, f.y1 + 0.42, headY + 2.4, 0, 1, 4)])!;
  return z.flatMap((at) => {
    s.mesh('under', fixed, { shadow: false }).position.set(x, 0, at);
    return parts.map(([key, g]) => { const m = s.mesh(key, g, { shadow: false }); m.name = 'Rudder'; m.position.set(x, 0, at); return m; });
  });
}
