// Small parts modelled in Blender that somebody sees from an arm's length on the walk: posts and corners of rails, pipe bends, flanges,
// handwheels, treads and handles (scripts/blender/equipment/walkkit.py). The code places them and gives them the colour of the place where
// they are used. Until they have loaded, whoever draws uses plain shapes instead. Metres.
import * as THREE from 'three';
import { loadNodes } from './equipment';

/** `elbow` and `corner` join what comes from +x and +z. `flange`, `wheel`, `bonnet` and `gauge` lie along x. The front edge of a `tread` is at +x. */
export type PartName = 'post' | 'end' | 'corner' | 'foot' | 'elbow' | 'flange' | 'wheel' | 'bonnet' | 'gauge' | 'tread' | 'lever' | 'dog'
  // Of the open deck (deckkit.py). `stay`, `cleat` and `socket` stand on a wall and look to +x
  | 'pump' | 'vpump' | 'valve' | 'drawer' | 'manway' | 'glasscock' | 'fan' | 'hoist' | 'hook' | 'compressor' | 'incinerator' | 'piston' | 'cover' | 'exvalve' | 'grille' | 'ahudoor' | 'plate' // of the engine room (enginekit.py)
  | 'stay' | 'cleat' | 'shoe' | 'ring' | 'socket' | 'bunker' | 'acunit' | 'ladderwinch' | 'reeferon' | 'reeferoff' | 'reeferfed' | 'reeferstowed'
  // Of the rooms in the house (cabinkit.py). On a wall they look to +x; those of the ceiling hang down from their place
  | 'switch' | 'outlet' | 'diffuser' | 'round' | 'nozzle' | 'speaker' | 'curtain' | 'hinge' | 'thermostat' | 'phone' | 'clock' | 'painting' | 'chart' | 'hooks' | 'vent' | 'towels'
  // Of the navigation bridge (bridgekit.py). What hangs on a wall or stands on a floor looks to +x, `loudspeaker` to `louvrelamp` hang below a ceiling
  | 'winbar' | 'wincorner' | 'winscrew' | 'wiper' | 'wiperarm' | 'wiperblade' | 'panelstrip' | 'clearview' | 'railfoot' | 'ledge' | 'switches' | 'dials' | 'loudspeaker' | 'detector' | 'airoutlet' | 'spot' | 'louvrelamp' | 'sidedesk' | 'binoculars' | 'flags' | 'doorhinge' | 'standfoot' | 'wingdesk' | 'rib' | 'screenpost' | 'deckbox' | 'closer' | 'sidelight' | 'papers';
type V3 = THREE.Vector3Tuple;
let set: Map<string, THREE.BufferGeometry> | undefined;
export const loadWalkParts = () => Promise.all([loadNodes('walk_kit'), loadNodes('engine_kit')]).then((kits) => { set = new Map([...set ?? [], ...kits.flatMap((k) => [...k])]); });
/** Those of the open deck as well. */
export const loadDeckParts = () => loadNodes('deck_kit').then((nodes) => { set = new Map([...set ?? [], ...nodes]); });
/** And those of the navigation bridge. */
export const loadBridgeParts = () => loadNodes('bridge_kit').then((nodes) => { set = new Map([...set ?? [], ...nodes]); });
export const hasBridgeParts = () => !!set?.has('winbar');
/** And those of the rooms in the house. */
export const loadCabinParts = () => loadNodes('cabin_kit').then((nodes) => { set = new Map([...set ?? [], ...nodes]); });
export const hasWalkParts = () => !!set?.has('post');

/** Where a part lies at `at`, turned so that its own x axis points to `x` and its y axis to `y`, as near as it can. */
export function partMatrix(at: V3, x: V3 = [1, 0, 0], y: V3 = [0, 1, 0], scale: V3 = [1, 1, 1]): THREE.Matrix4 {
  const X = new THREE.Vector3(...x).normalize(), Y = new THREE.Vector3(...y); if (Y.addScaledVector(X, -Y.dot(X)).lengthSq() < 1e-4) Y.set(0, 0, 1).addScaledVector(X, -X.z); Y.normalize();
  return new THREE.Matrix4().makeBasis(X, Y, X.clone().cross(Y)).scale(new THREE.Vector3(...scale)).setPosition(...at);
}
export function walkPart(name: PartName, color: number, at: V3, x?: V3, y?: V3, scale: V3 = [1, 1, 1]): THREE.BufferGeometry {
  const g = set!.get(name)!.clone().applyMatrix4(partMatrix(at, x, y, scale)), tint = g.attributes.tint.array as Uint8Array;
  // Mirrored: the other side of each triangle looks outwards
  if (scale[0] * scale[1] * scale[2] < 0) { const i = g.index!.array; for (let k = 0; k < i.length; k += 3) [i[k + 1], i[k + 2]] = [i[k + 2], i[k + 1]]; }
  for (let i = 0; i < tint.length; i += 4) if (Math.abs(tint[i] - 0xee) < 2 && Math.abs(tint[i + 1] - 0xf0) < 2 && Math.abs(tint[i + 2] - 0xef) < 2) { tint[i] = color >> 16; tint[i + 1] = color >> 8 & 255; tint[i + 2] = color & 255; }
  return g;
}

/** Rails that meet go round the corner; a rail that ends bends down to its last post. Lines are [from, to, colour], all with three bars. */
export type RailLine = [a: V3, b: V3, color: number];
/** `put` takes the posts, if they are to be drawn as copies. */
export function* railParts(lines: RailLine[], rod: (color: number, a: V3, b: V3, r: number) => void, put?: (name: PartName, color: number, at: V3, x: V3) => void): Generator<unknown, THREE.BufferGeometry[]> {
  yield; const out: THREE.BufferGeometry[] = [], R = 0.0242, BEND = 0.12, same = (p: V3, q: V3) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) < 0.04, done: V3[] = [], post = (p: V3, c: number, way: V3) => { if (done.some((q) => same(p, q))) return; done.push(p); if (put) put('post', c, p, way); else out.push(walkPart('post', c, p, way)); };
  yield; const ends = lines.flatMap(([a, b, color], line) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), way = a.map((v, k) => (b[k] - v) / l) as V3; return [{ line, p: a, way, l, color }, { line, p: b, way: way.map((v) => -v) as V3, l, color }]; });
  /** A point somewhere along another rail: this one only touches it. */
  yield; const onOther = (p: V3, own: number) => lines.some(([a, b], i) => { if (i === own) return false; const d = b.map((v, k) => v - a[k]), t = d.reduce((s, v, k) => s + v * (p[k] - a[k]), 0) / d.reduce((s, v) => s + v * v, 0); return t > 0 && t < 1 && same(p, a.map((v, k) => v + d[k] * t) as V3); });
  yield; const cut = new Map<number, number[]>(); for (const [i, e] of ends.entries()) {
    const level = Math.abs(e.way[1]) < 0.02, met = ends.filter((o, k) => k !== i && same(o.p, e.p)), other = met[0], from = (d: number) => e.p.map((v, k) => v + e.way[k] * d) as V3; let trim = 0;
    if (level && met.length === 1 && Math.abs(e.way[0] * other.way[0] + e.way[2] * other.way[2]) < 0.05 && Math.abs(other.way[1]) < 0.02 && Math.min(e.l, other.l) > 0.4) {
      trim = BEND; if (e.l > 0.7) post(from(0.3), e.color, e.way);
      const up = e.way[2] * other.way[0] - e.way[0] * other.way[2]; if (up < 0) out.push(walkPart('corner', e.color, e.p, e.way)); // one of the two draws it: the one from which the other lies on the side of +z
    } else if (level && !met.length && e.l > 0.4 && !onOther(e.p, e.line)) { trim = BEND; done.push(e.p); out.push(walkPart('end', e.color, e.p, e.way)); }
    else post(e.p, e.color, e.way);
    cut.set(e.line, [...cut.get(e.line) ?? [], trim]);
  }
  yield; for (const [i, [a, b, color]] of lines.entries()) {
    yield; const l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), [p, q] = cut.get(i)!, at = (d: number, h: number) => a.map((v, k) => v + (b[k] - v) * d / l + (k === 1 ? h : 0)) as V3; for (const h of [0.4, 0.75, 1.1]) rod(color, at(p, h), at(l - q, h), R);
    yield; const n = Math.max(1, Math.round(l / 2)); for (let k = 1; k < n; k++) post(at(l * k / n, 0), color, ends[i * 2].way);
  }
  return out;
}
