// The rooms inside the ship and the safety equipment on board. Each deck is built the first time it is opened. Walls are cut at the height
// of a door, so that the rooms can be seen from above like those of a doll's house. Equal pieces are drawn together.
import * as THREE from 'three';
import { noteRod, type Piece } from './pipe-work';
import { atOnce, blocks, join, steps, type ZoneOf } from './lean';
import { CORE, corridorFrom, DECK_HEIGHT, floorOf, ROOMS, SIDE, X, type Floor, type LevelId, type OpenLevel, type Put, type Room } from '../core/rooms';
import { BEAM, beamsOf, cabinDoors, levelOf, SAFETY, safetyById, type Spot } from '../core/safety';
import { bodyGeometry, bodyMaterial, loadParts } from './equipment';
import { hasWalkParts, railParts, walkPart, type PartName, type RailLine } from './walk-parts';
import SIZES from './ship-models.json';
import { M, ux, uy } from './twin-island/frame';
import { toScene } from './twin-island/ship';

const UP = new THREE.Vector3(0, 1, 0), ONE = new THREE.Vector3(1, 1, 1);
const WALL = 0xf0eee6, OUTER = 0xffffff, STEEL = 0xb9c2c6, DOOR = 0xb58a5c, DARK = 0x3c464c;
export const FLOORS: Record<Floor, number> = { oak: 0xc49a6a, blue: 0x7f9db3, green: 0x86ab97, grey: 0xaab1b3, tile: 0xd6dcda, red: 0xb9705f, steel: 0x8f9a9e, sand: 0xcdb892 };
/** Height of the inner walls, and of what is left of the outer ones. */
const H = BEAM, SILL = 0.9, T = 0.09;
export const inScene = new THREE.Matrix4().makeScale(1 / M, 1 / M, 1 / M).setPosition(ux(0), uy(0), 0);

/** A box whose edges are cut off a little and shaded as if they were round, so that they catch the light. Large and thin ones stay sharp: they are walls and sheets. */
function bevelled(x: number, y: number, z: number) {
  const least = Math.min(x, y, z), c = Math.min(0.012, least * 0.22); if (least < 0.015 || Math.max(x, y, z) > 9 || [x, y, z].filter((v) => v > 2.2).length > 1) return new THREE.BoxGeometry(x, y, z);
  const h = [x / 2, y / 2, z / 2], pos: number[] = [], nor: number[] = [], idx: number[] = [], id = (axis: number, s: number[]) => axis * 8 + (s[0] > 0 ? 1 : 0) + (s[1] > 0 ? 2 : 0) + (s[2] > 0 ? 4 : 0);
  for (let axis = 0; axis < 3; axis++) for (let k = 0; k < 8; k++) { const s = [k & 1 ? 1 : -1, k & 2 ? 1 : -1, k & 4 ? 1 : -1]; for (let i = 0; i < 3; i++) { pos.push(s[i] * (i === axis ? h[i] : h[i] - c)); nor.push(i === axis ? s[i] : 0); } }
  const face = (q: number[], out: number[]) => { const p = (i: number) => new THREE.Vector3().fromArray(pos, q[i] * 3), turn = p(1).sub(p(0)).cross(p(2).sub(p(0))).dot(new THREE.Vector3(...out)) > 0; for (let i = 2; i < q.length; i++) idx.push(q[0], ...(turn ? [q[i - 1], q[i]] : [q[i], q[i - 1]])); };
  const at = (a: number, u: number, b: number, v: number, c2: number, w: number) => { const s = [0, 0, 0]; s[a] = u; s[b] = v; s[c2] = w; return s; };
  for (let a = 0; a < 3; a++) { const b = (a + 1) % 3, d = (a + 2) % 3; for (const u of [-1, 1]) { face([at(a, u, b, -1, d, -1), at(a, u, b, 1, d, -1), at(a, u, b, 1, d, 1), at(a, u, b, -1, d, 1)].map((s) => id(a, s)), at(a, u, b, 0, d, 0)); for (const v of [-1, 1]) { const p = at(a, u, b, v, d, -1), q = at(a, u, b, v, d, 1); face([id(a, p), id(b, p), id(b, q), id(a, q)], at(a, u, b, v, d, 0)); } } }
  for (const u of [-1, 1]) for (const v of [-1, 1]) for (const w of [-1, 1]) { const s = [u, v, w]; face([id(0, s), id(1, s), id(2, s)], s); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx); return g;
}

/** Collects boxes and draws them as one mesh. */
export class Build {
  private parts: THREE.BufferGeometry[] = [];
  /** The pipes among its rods, once somebody asks for them (see pipe-work.ts). */
  pipes?: Piece[];
  /** Round edges, rounder rods, bolts on flanges and feet on rails: for what somebody sees from an arm's length. */
  fine = false;
  private lines: RailLine[] = [];
  /** Draws with the parts from Blender? */
  get parted() { return this.fine && hasWalkParts(); }
  /** A part from Blender (see walk-parts.ts). */
  part(name: PartName, color: number, at: THREE.Vector3Tuple, x?: THREE.Vector3Tuple, y?: THREE.Vector3Tuple, scale?: THREE.Vector3Tuple) { this.parts.push(walkPart(name, color, at, x, y, scale)); }
  /** Draws something from Blender parts where they are there, and from simple shapes elsewhere. The pipes among the simple shapes count in both cases. */
  swap(simple: () => void, detailed: () => void) {
    if (!this.parted) { simple(); return; } const keep = this.parts; this.parts = []; simple(); this.parts = keep; const notes = this.pipes; this.pipes = undefined; detailed(); this.pipes = notes;
  }
  /** A pipe along points, with bends at its square corners. */
  pipe(color: number, r: number, p: THREE.Vector3Tuple[]) {
    const way = p.slice(1).map((q, i) => { const d = q.map((v, k) => v - p[i][k]) as THREE.Vector3Tuple, l = Math.hypot(...d); return { l, d: d.map((v) => v / l) as THREE.Vector3Tuple }; }), left = way.map((w) => w.l), bends = p.map((_, i) => { const fits = this.parted && i > 0 && i < p.length - 1 && Math.min(left[i - 1], left[i]) > r * 2.02 && Math.abs(way[i - 1].d.reduce((s, v, k) => s + v * way[i].d[k], 0)) < 0.02; if (fits) { left[i - 1] -= r * 2; left[i] -= r * 2; } return fits; }); // each bend takes two radii of the pipes beside it
    for (const [i, { l, d }] of way.entries()) {
      const a = p[i], b = p[i + 1], from = bends[i] ? r * 2 : 0, to = bends[i + 1] ? r * 2 : 0, at = (s: number) => a.map((v, k) => v + d[k] * s) as THREE.Vector3Tuple; if (this.pipes) noteRod(this.pipes, color, a, b, r); const notes = this.pipes; this.pipes = undefined; this.rod(color, at(from), at(l - to), r); this.pipes = notes;
      if (bends[i + 1]) { const u = d.map((v) => -v) as THREE.Vector3Tuple, v = way[i + 1].d; this.part('elbow', color, b, u, [v[1] * u[2] - v[2] * u[1], v[2] * u[0] - v[0] * u[2], v[0] * u[1] - v[1] * u[0]], [r, r, r]); } else if (i < way.length - 1) this.add(color, new THREE.SphereGeometry(r * 1.02, 12, 8).translate(...b), 0.5);
      if (l < 0.5) continue; for (const s of [Math.max(0.16, from + 0.06), l - Math.max(0.16, to + 0.06)]) if (l > from + to + 0.3) this.rod(0x8d999d, at(s - 0.03), at(s + 0.03), r + 0.045);
    }
  }
  /** Box by its extents. */
  box(color: number, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, rough = 0.8) { if (x1 - x0 < 0.002 || z1 - z0 < 0.002 || y1 <= y0) return; this.parts.push(bodyGeometry((this.fine ? bevelled(x1 - x0, y1 - y0, z1 - z0) : new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0)).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), color, rough)); }
  rod(color: number, a: THREE.Vector3Tuple, b: THREE.Vector3Tuple, r: number) { if (this.pipes) noteRod(this.pipes, color, a, b, r); const A = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(A), l = d.length(); if (this.parted && l > 0.045 && l < 0.09 && r > 0.07 && r < 0.45) { this.part('flange', color, A.clone().addScaledVector(d, 0.5).toArray(), d.toArray(), undefined, [l / 0.06, r / 0.15, r / 0.15]); return; } if (this.fine && l < 0.09 && r > 0.1 && r < 0.75) this.bolts(A, d.clone().normalize(), l, r); this.parts.push(bodyGeometry(new THREE.CylinderGeometry(r, r, l, this.fine ? r > 0.3 ? 40 : r > 0.06 ? 22 : r > 0.01 ? 12 : 6 : r > 0.3 ? 28 : r > 0.1 ? 14 : 8).translate(0, l / 2, 0).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, d.normalize())).translate(...a), color, 0.5)); }
  /** Bolts round the rim of a flange. */
  private bolts(a: THREE.Vector3, along: THREE.Vector3, l: number, r: number) {
    const q = new THREE.Quaternion().setFromUnitVectors(UP, along), n = Math.max(6, Math.round(r * 34)), s = Math.min(0.02, 0.006 + r * 0.055), ring = r - s * 1.5; for (let i = 0; i < n; i++) { const t = i / n * Math.PI * 2; this.parts.push(bodyGeometry(new THREE.CylinderGeometry(s, s, l + s * 1.6, 6).translate(Math.cos(t) * ring, l / 2, Math.sin(t) * ring).applyQuaternion(q).translate(a.x, a.y, a.z), 0x6f797c, 0.35)); }
  }
  /** Any shape, painted in one colour. */
  add(color: number, g: THREE.BufferGeometry, rough = 0.6) { this.parts.push(bodyGeometry(g, color, rough)); }
  /** Bar from a to b, `w` wide towards `side` and `t` thick. */
  bar(color: number, a: THREE.Vector3Tuple, b: THREE.Vector3Tuple, w: number, t: number, side: THREE.Vector3Tuple = [0, 1, 0], rough = 0.6) {
    const A = new THREE.Vector3(...a), dir = new THREE.Vector3(...b).sub(A), l = dir.length(); dir.normalize(); const Z = dir.clone().cross(new THREE.Vector3(...side)).normalize(), Y = Z.clone().cross(dir);
    this.add(color, new THREE.BoxGeometry(l, w, t).applyMatrix4(new THREE.Matrix4().makeBasis(dir, Y, Z)).translate(...A.addScaledVector(dir, l / 2).toArray()), rough);
  }
  /** Rail with three bars along x or z. */
  rail(a: THREE.Vector3Tuple, b: THREE.Vector3Tuple, color = 0xe3b23c) {
    if (this.parted) { this.lines.push([a, b, color]); return; }
    for (const h of [0.4, 0.75, 1.1]) this.rod(color, [a[0], a[1] + h, a[2]], [b[0], b[1] + h, b[2]], 0.025); if (this.fine) for (const p of [a, b]) this.add(color, new THREE.SphereGeometry(0.0255, 10, 6).translate(p[0], p[1] + 1.1, p[2]));
    const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[2] - a[2]) / 2)); for (let i = 0; i <= n; i++) { const p = a.map((v, k) => v + (b[k] - v) * i / n) as THREE.Vector3Tuple; this.rod(color, p, [p[0], p[1] + 1.1, p[2]], 0.025); if (!this.fine) continue; this.box(color, p[0] - 0.055, p[0] + 0.055, p[1], p[1] + 0.012, p[2] - 0.055, p[2] + 0.055); for (const h of [0.4, 0.75]) this.rod(color, [p[0], p[1] + h - 0.03, p[2]], [p[0], p[1] + h + 0.03, p[2]], 0.029); }
  }
  ladder(x: number, z: number, y0: number, y1: number) { if (this.parted) for (const k of [-0.22, 0.22]) this.part('foot', 0xe3b23c, [x, y0, z + k]); for (const k of [-0.22, 0.22]) this.rod(0xe3b23c, [x, y0, z + k], [x, y1, z + k], 0.03); for (let y = y0 + 0.3; y < y1; y += 0.3) this.rod(0xe3b23c, [x, y, z - 0.22], [x, y, z + 0.22], 0.016); }
  /** Wall in the plane x = at or z = at from a to b, with openings for doors `[middle, height above the opening]`. */
  wall(along: 'x' | 'z', at: number, a: number, b: number, y: number, doors: number[] = [], { h = H, color = WALL, leaf = DOOR, thick = T } = {}) {
    const put = (c: number, p: number, q: number, y0: number, y1: number, t: number) => along === 'z' ? this.box(c, at - t / 2, at + t / 2, y0, y1, p, q) : this.box(c, p, q, y0, y1, at - t / 2, at + t / 2);
    let from = a; for (const d of [...doors].sort((p, q) => p - q)) {
      put(color, from, d - 0.46, y, y + h, thick); from = d + 0.46;
      if (h < 2.1) continue; put(color, d - 0.46, d + 0.46, y + 2.08, y + h, thick);
      for (const k of [-1, 1]) put(STEEL, d + k * 0.44 - 0.025, d + k * 0.44 + 0.025, y, y + 2.1, thick + 0.05); put(leaf, d - 0.42, d + 0.42, y + 0.02, y + 2.07, 0.05); put(DARK, d + 0.28, d + 0.38, y + 1, y + 1.04, 0.16);
    } put(color, from, b, y, y + h, thick);
  }
  /** A finished shape in its colour. */
  put(g: THREE.BufferGeometry) { this.parts.push(g); }
  /** Draws the rails, which wait until all of them are known. */
  *pieceSteps(): Generator<unknown, THREE.BufferGeometry[]> { const lines = this.lines; this.lines = []; if (lines.length) this.parts.push(...yield* railParts(lines, (color, a, b, r) => this.rod(color, a, b, r))); return this.parts; }
  geometry() { return join(this.pieces()); }
  /** The same in blocks, of which only those in view are drawn. */
  async blocks(zoneOf?: ZoneOf) { return blocks(await steps(this.pieceSteps()), bodyMaterial, zoneOf); }
  /** Its parts, before they are joined. */
  pieces() { return atOnce(this.pieceSteps()); }
  mesh() { const m = new THREE.Mesh(this.geometry(), bodyMaterial); m.castShadow = m.receiveShadow = true; return m; }
}
interface Level { group: THREE.Group; section: THREE.Group; front: THREE.Object3D; ready: Promise<unknown> }
export const turned = (x: number, y: number, z: number, turn: number) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(UP, turn * Math.PI / 2), ONE);
/** Where a piece of a room stands. */
export function placeOf(r: Room, [piece, wall, along, up = 0, turn = 0]: Put, y: number): THREE.Matrix4 {
  // Machines have their origin in the middle, so they stand off the wall by half their depth; furniture has it at the back
  const [x0, x1, z0, z1] = r.box, gap = 0.06 + Math.max(0, -((SIZES as Record<string, { min: number[] }>)[piece]?.min[2] ?? 0));
  return wall === 'c' ? turned(x0 + along, y, z0 + up, turn) : wall === 'a' ? turned(x0 + gap, y + up, z0 + along, 1) : wall === 'f' ? turned(x1 - gap, y + up, z0 + along, 3) : wall === 'p' ? turned(x0 + along, y + up, z0 + gap, 0) : turned(x0 + along, y + up, z1 - gap, 2);
}
export const cabinKind = (r: Room) => /officer|pilot|spare|eto/.test(r.id) ? 'cabin_officer' : 'cabin_crew';

export class RoomsView {
  readonly group = new THREE.Group();
  /** Rooms and safety equipment, in the scene. */
  readonly boxes = new Map<string, THREE.Box3>();
  readonly frames = new Map<string, THREE.Box3>();
  readonly helper = new THREE.Box3Helper(new THREE.Box3(), 0xe07a3f);
  private levels = new Map<string, Level>();
  private lamps = new THREE.MeshBasicMaterial({ color: 0xfff6dc });
  open: OpenLevel | null = null;
  /** Which things have names and can be clicked. */
  show: 'rooms' | 'safety' = 'rooms';
  /** In a scene only the chosen device has a name. */
  quiet = false;
  private chosen = '';

  constructor() {
    for (const r of ROOMS) {
      const y = r.y ?? floorOf(r.level), box = new THREE.Box3(new THREE.Vector3(r.box[0], y, r.box[2]), new THREE.Vector3(r.box[1], y + (r.open ? 1.6 : 2.3), r.box[3])).applyMatrix4(inScene); this.boxes.set(r.id, box);
      const w = (r.box[3] - r.box[2]) / (r.cabins ?? 1), mid = (r.box[2] + r.box[3]) / 2; this.frames.set(r.id, r.cabins && r.cabins > 3 ? new THREE.Box3(new THREE.Vector3(r.box[0], y, mid - w * 1.5), new THREE.Vector3(r.box[1], y + 2, mid + w * 1.5)).applyMatrix4(inScene) : box);
    }
    for (const s of SAFETY) { const size = SIZES[s.model]; this.boxes.set(s.id, new THREE.Box3(new THREE.Vector3(...size.min as THREE.Vector3Tuple), new THREE.Vector3(...size.max as THREE.Vector3Tuple)).applyMatrix4(this.at(s.spots[0])).applyMatrix4(inScene)); }
    for (const id of ['1', '2', '3', '4', '5', '6', '7', '8', 'stores', 'below', 'all']) this.frames.set(`level-${id}`, id === 'below' ? this.frames.get('r-boards')!.clone().union(this.boxes.get('r-workshop')!).union(this.boxes.get('r-spares')!).union(this.boxes.get('r-engines')!) : ROOMS.filter((r) => id === 'all' ? /^\d$/.test(r.level) : r.level === id).reduce((all, r) => all.union(this.boxes.get(r.id)!), new THREE.Box3()));
    this.frames.set('level-stores', this.boxes.get('r-gas')!.clone().union(this.boxes.get('r-paint')!)); // the CO2 room is on the other side of the casing
    this.group.name = 'Rooms'; toScene(this.group); this.helper.visible = false; this.helper.raycast = () => {};
  }
  private at(s: Spot) { return turned(...s.at, s.turn); }

  /** Build what `level` needs, then show only that. */
  async setOpen(level: OpenLevel | null) {
    this.open = level; const wanted = this.wanted(level); const ready = Promise.all(wanted.map((id) => this.level(id).ready)); this.look(); await ready; this.look();
  }
  private wanted(level: OpenLevel | null): (LevelId | 'out')[] { return ['out', ...(level === 'all' ? ['1', '2', '3', '4', '5', '6', '7', '8'] as LevelId[] : level ? [level] : [])]; }
  /** Levels that people have looked at so far. */
  get built() { return [...this.levels.keys()]; }
  private look() {
    const wanted = this.wanted(this.open) as string[]; for (const [id, l] of this.levels) { l.group.visible = wanted.includes(id); l.section.visible = this.open === 'all'; l.front.visible = this.open !== 'all'; }
  }
  private level(id: LevelId | 'out'): Level {
    const known = this.levels.get(id); if (known) return known;
    const group = new THREE.Group(), section = new THREE.Group(), front = new THREE.Group(), pieces = new Map<string, THREE.Matrix4[]>(), add = (piece: string, m: THREE.Matrix4) => { pieces.set(piece, [...pieces.get(piece) ?? [], m]); };
    if (id !== 'out') { if (id === 'below') this.below(group, add); else if (id === 'stores') this.stores(group, add); else this.deck(id, group, section, front, add); }
    for (const s of SAFETY) for (const spot of s.spots) if (spot.level === id && !(id === 'out' && (s.id === 's-boat' || s.id === 's-raft'))) add(s.model, this.at(spot)); // boats and rafts are part of the ship
    group.add(section, front); group.visible = false; this.group.add(group);
    const ready = Promise.all([...pieces].map(async ([piece, list]) => {
      for (const { geometry, material } of await loadParts(piece)) { const m = new THREE.InstancedMesh(geometry, material, list.length); list.forEach((at, i) => m.setMatrixAt(i, at)); m.castShadow = m.receiveShadow = material === bodyMaterial; m.raycast = () => {}; m.computeBoundingSphere(); group.add(m); }
    }));
    group.traverse((o) => { o.raycast = () => {}; });
    const l = { group, section, front, ready }; this.levels.set(id, l); return l;
  }
  private light(group: THREE.Group, at: THREE.Vector3Tuple[], size: THREE.Vector3Tuple) { const m = new THREE.InstancedMesh(new THREE.BoxGeometry(...size), this.lamps, at.length); at.forEach((p, i) => m.setMatrixAt(i, new THREE.Matrix4().makeTranslation(...p))); group.add(m); }
  private furnish(r: Room, y: number, add: (piece: string, m: THREE.Matrix4) => void) { for (const put of r.items) add(put[0], placeOf(r, put, y)); }

  /** One deck of the house. */
  private deck(id: LevelId, group: THREE.Group, section: THREE.Group, front: THREE.Group, add: (piece: string, m: THREE.Matrix4) => void) {
    const b = new Build(), y = floorOf(id), n = Number(id), from = corridorFrom(id), { corridorAft: ca, corridorFore: cf } = X, x0 = 270, x1 = 285, side = 24, rooms = ROOMS.filter((r) => r.level === id), F = y + 0.03;
    // Floors
    b.box(0x8b9aa0, ca, cf, y, F, from, SIDE); b.box(0x8b9aa0, x0, ca, y, F, CORE.from, CORE.passage); b.box(0x6f7c82, x0, ca, y, F, CORE.passage, CORE.lift);
    for (const r of rooms) b.box(FLOORS[r.floor], r.box[0], r.box[1], y, F + (r.floor === 'tile' ? 0.004 : 0), r.box[2], r.box[3]);
    // What is left of the outer walls, with doors at both ends of the corridor and behind the stairs
    const mid = (ca + cf) / 2, ends = id === '1' ? [1] : [-1, 1], low = { h: SILL, color: OUTER, thick: 0.16 };
    b.wall('z', x0 + 0.08, -side, side, y, [-0.6], low); for (const d of [-1, 1]) b.wall('x', d * (side - 0.08), x0, x1, y, d < 0 && id === '1' ? [277.45] : [mid], low);
    const outside = (x: number, z: number, along: 'x' | 'z') => { const w = 0.46; for (const k of [-1, 1]) along === 'x' ? b.box(STEEL, x + k * w - 0.04, x + k * w + 0.04, y, y + 2.15, z - 0.1, z + 0.1) : b.box(STEEL, x - 0.1, x + 0.1, y, y + 2.15, z + k * w - 0.04, z + k * w + 0.04); along === 'x' ? b.box(STEEL, x - 0.5, x + 0.5, y + 2.07, y + 2.15, z - 0.1, z + 0.1) : b.box(STEEL, x - 0.1, x + 0.1, y + 2.07, y + 2.15, z - 0.5, z + 0.5); along === 'x' ? b.box(0x2e6f73, x - 0.42, x + 0.42, y + 0.04, y + 2.07, z - 0.04, z + 0.04) : b.box(0x2e6f73, x - 0.04, x + 0.04, y + 0.04, y + 2.07, z - 0.42, z + 0.42); };
    for (const d of id === '1' ? [-1, 1] : ends) outside(mid, d * (side - 0.08), 'x'); outside(x0 + 0.08, -0.6, 'z');
    const f = new Build(); f.wall('z', x1 - 0.08, -side, side, y, [], low); front.add(f.mesh());
    // Walls along the corridor and between the rooms
    const doorsOn = (wall: 'a' | 'f', x: number) => rooms.filter((r) => (wall === 'a' ? r.box[0] : r.box[1]) === x).flatMap((r) => r.cabins ? cabinDoors(r) : (r.doors ?? []).filter(([w]) => w === wall).map(([, z]) => r.box[2] + z));
    b.wall('z', cf, from, SIDE, y, doorsOn('a', cf)); b.wall('z', ca, from, CORE.from, y, doorsOn('f', ca).filter((z) => z < 0)); b.wall('z', ca, CORE.lift, SIDE, y, doorsOn('f', ca).filter((z) => z > CORE.lift));
    for (const r of rooms) {
      const [a, c, z0, z1] = r.box, w = (z1 - z0) / (r.cabins ?? 1); for (let i = 1; i < (r.cabins ?? 1); i++) b.wall('x', z0 + i * w, a, c, y);
      if (z1 < SIDE - 0.01) b.wall('x', r.id === 'r-emergency' ? -11.95 : z1, a, c, y, [...(r.doors ?? []).filter(([s]) => s === 's').map(([, x]) => a + x), ...rooms.filter((q) => q.box[2] === z1 && q.box[0] === a).flatMap((q) => (q.doors ?? []).filter(([s]) => s === 'p').map(([, x]) => a + x))]);
      if (r.cabins) for (let i = 0; i < r.cabins; i++) add(cabinKind(r), turned(r.box[0] === cf ? a : c, F, z0 + (i + 0.5) * w, r.box[0] === cf ? 1 : 3));
      this.furnish(r, F, add);
    }
    // Stairs behind a fire door, the lift, and the shaft for pipes and ducts behind it
    b.wall('x', CORE.passage, x0 + 0.1, ca, y); b.wall('x', CORE.stairs, x0 + 0.1, ca, y); b.wall('x', CORE.lift, x0 + 0.1, ca, y); b.wall('z', ca, CORE.passage, 0.6, y); b.wall('z', ca, 2.5, CORE.stairs, y); b.wall('z', ca, CORE.stairs, 3.52, y); b.wall('z', ca, 5.18, CORE.lift, y);
    b.wall('z', 274.4, CORE.stairs, CORE.lift, y); for (const [z, r, c] of [[3.6, 0.16, 0x9fb4bd], [4.1, 0.12, 0x5f8f6f], [4.5, 0.1, 0xb5483a]] as const) b.rod(c, [271, y, z], [271, y + H, z], r); b.box(0xc3cbce, 272, 273.6, y, y + H, 3.6, 5.1);
    add('stairs', turned(270.35, F, 1.55, 1)); add('passenger_lift', turned(275.95, F, 4.35, 1));
    // Beams across the corridor, with lamps
    const beams = beamsOf(id); for (const z of beams) b.box(STEEL, ca, cf, y + H, y + H + 0.08, z - 0.05, z + 0.05); b.box(STEEL, ca - 0.8, ca - 0.7, y + H, y + H + 0.08, CORE.passage, CORE.stairs);
    this.light(group, beams.filter((_, i) => i % 2 === 1).map((z) => [mid, y + H - 0.03, z]), [0.9, 0.05, 0.16]);
    if (id === '2') { b.box(STEEL, 280.55, 280.65, y + H, y + H + 0.1, -9, 9); this.light(group, [-6, 0.8, 6.6].map((z) => [280.6, y + H - 0.03, z]), [0.16, 0.05, 1.1]); }
    if (id === '4') { b.box(STEEL, 273.35, 273.45, y + H, y + H + 0.1, CORE.lift, 16.5); this.light(group, [8, 14].map((z) => [273.4, y + H - 0.03, z]), [0.16, 0.05, 1.1]); }
    group.add(b.mesh());
    // For the whole house seen from ahead: the deck itself, the space above the ceilings, and the other outer walls
    const c = new Build(), top = y + DECK_HEIGHT; c.box(OUTER, 268.4, 285.3, y - 0.22, y - 0.002, -25.2, 25.2); c.box(OUTER, x0, x1, y + H + 0.1, top - 0.22, -side, side); c.box(OUTER, x0, x0 + 0.16, y + SILL, y + H + 0.1, -side, side); for (const d of [-1, 1]) c.box(OUTER, x0, x1, y + SILL, y + H + 0.1, d * (side - 0.08) - 0.08, d * (side - 0.08) + 0.08);
    if (n === 1) c.box(STEEL, x0, x1, y - 0.24, y - 0.22, -side, side); section.add(c.mesh());
  }

  /** Stores on the open deck, without their roofs. */
  private stores(group: THREE.Group, add: (piece: string, m: THREE.Matrix4) => void) {
    const b = new Build(); for (const r of ROOMS) if (r.level === 'stores') {
      const [x0, x1, z0, z1] = r.box, y = floorOf('stores'), port = z0 < 0; b.box(FLOORS[r.floor], x0, x1, y, y + 0.05, z0, z1);
      for (const [x, d] of [[x0 - 0.05, 0], [x1 + 0.05, 0]] as const) b.wall('z', x + d, z0, z1, y, [], { h: 1.5, color: OUTER, thick: 0.1 });
      for (const z of [z0, z1]) { const outer = port ? z === z0 : z === z1, door = x0 + r.doors![0][1]; b.wall('x', outer ? z + (port ? 0.02 : -0.02) : z, x0 - 0.1, x1 + 0.1, y, outer ? [door] : [], { h: outer ? 1.2 : 2.6, color: OUTER, thick: 0.1 });
        if (outer) { b.box(0x2e6f73, door - 0.46, door - 0.4, y + 0.05, y + 2.05, port ? z - 0.88 : z, port ? z : z + 0.88); for (const k of [-0.48, 0.48]) b.box(STEEL, door + k - 0.03, door + k + 0.03, y, y + 2.1, z - 0.07, z + 0.07); b.box(STEEL, door - 0.5, door + 0.5, y + 2.05, y + 2.12, z - 0.07, z + 0.07); } } // the door stands open, outwards
      this.furnish({ ...r, items: r.items.filter(([piece]) => piece !== 'co2_bank') }, y + 0.05, add);
    }
    group.add(b.mesh());
  }

  /** Workshop, stores and walkways of the engine room, and the forward spaces. */
  private below(group: THREE.Group, add: (piece: string, m: THREE.Matrix4) => void) {
    const b = new Build(), RAIL = 0xe3b23c, GRATE = 0x7c878c;
    for (const r of ROOMS) if (r.level === 'below') {
      const [x0, x1, z0, z1] = r.box, y = r.y!; this.furnish(r, y + 0.03, add); if (r.open) continue;
      b.box(FLOORS[r.floor], x0, x1, y, y + 0.03, z0, z1); const doors = (s: string) => (r.doors ?? []).filter(([w]) => w === s).map(([, a]) => (s === 'p' || s === 's' ? x0 : z0) + a), o = { h: 1.25, color: WALL };
      b.wall('z', x0, z0, z1, y, doors('a'), o); b.wall('z', x1, z0, z1, y, doors('f'), o); b.wall('x', z0, x0, x1, y, doors('p'), o); b.wall('x', z1, x0, x1, y, doors('s'), o);
    }
    // Beams with lamps and detectors over the workshop and the spare parts
    for (const d of [-1, 1]) { for (const z of [20.6, 27.4]) b.box(STEEL, 98.95, 99.05, 22.1, 24.65, d * z - 0.05, d * z + 0.05); b.box(STEEL, 98.9, 99.1, 24.55, 24.68, d > 0 ? 20.6 : -27.4, d > 0 ? 27.4 : -20.6); }
    this.light(group, [22.2, 25.8, -22.2, -25.8].map((z) => [99, 24.52, z]), [0.16, 0.05, 1.3]);
    // Switchboard rooms: a low edge where the walls stand, and rubber mats before the boards
    const [sx0, sx1, sz0, sz1] = [87.4, 126.8, -9.4, 9.4], edge = { h: 0.35, color: WALL }; b.wall('z', sx0, sz0, sz1, 22.1, [0], edge); b.wall('z', sx1, sz0, sz1, 22.1, [0], edge); for (const z of [sz0, sz1]) b.wall('x', z, sx0, sx1, 22.1, [103.5], edge); b.wall('z', 107.4, sz0, sz1, 22.1, [-1, 1].map((d) => d * 4.6), edge);
    for (const d of [-1, 1]) { for (const [x, l, deep] of [[93.6, 9.6, 0.95], [114.4, 9.6, 0.75]] as const) for (const k of [-1, 1]) { const z = d * 6 + k * (deep + 0.55); if (Math.abs(z) > 4.4) b.box(DARK, x - l / 2, x + l / 2, 22.1, 22.12, z - 0.45, z + 0.45, 1); } b.box(DARK, 118.4, 124.8, 22.1, 22.12, d * 15.75 - 0.45, d * 15.75 + 0.45, 1); }
    // Gratings half-way up both main engines, with stairs from the tank top and lamps above
    const y = 9.4; for (const d of [-1, 1]) {
      const slab = (xa: number, xb: number, za: number, zb: number) => { b.box(GRATE, xa, xb, y - 0.06, y, Math.min(za, zb), Math.max(za, zb)); };
      slab(85.6, 102.6, d * 15, d * 16.1); slab(85.6, 102.6, d * 5.8, d * 4.7); slab(84.4, 85.6, d * 16.1, d * 4.7);
      b.rail([84.4, y, d * 16.1], [102.6, y, d * 16.1], RAIL); b.rail([85.6, y, d * 4.7], [102.6, y, d * 4.7], RAIL); b.rail([84.4, y, d * 14.9], [84.4, y, d * 1.2], RAIL); b.rail([102.6, y, d * 16.1], [102.6, y, d * 15], RAIL); b.rail([102.6, y, d * 5.8], [102.6, y, d * 4.7], RAIL);
      for (const [x, z] of [[86, 16], [94, 16], [102.4, 16], [86, 4.8], [94, 4.8], [102.4, 4.8]]) b.rod(STEEL, [x, 2.3, d * z], [x, y, d * z], 0.07);
      for (let i = 0; i < 28; i++) b.box(GRATE, 84.1 - i * 0.22, 84.35 - i * 0.22, y - 0.05 - (i + 1) * 0.245, y - 0.01 - (i + 1) * 0.245, d > 0 ? 15.1 : -16, d > 0 ? 16 : -15.1); for (const z of [15.05, 16.05]) { b.rod(RAIL, [84.35, y + 0.95, d * z], [78.15, 2.3 + 1, d * z], 0.03); b.rod(RAIL, [84.35, y - 0.1, d * z], [78.15, 2.35, d * z], 0.05); }
    }
    b.box(GRATE, 84.4, 85.6, y - 0.06, y, -4.7, 4.7); b.rail([85.6, y, -4.7], [85.6, y, 4.7], RAIL);
    this.light(group, [-15.6, -5.2, 5.2, 15.6].flatMap((z) => [88, 94, 100].map((x): THREE.Vector3Tuple => [x, 21.4, z])), [1.4, 0.08, 0.2]);
    // Posts for the flame detectors
    for (const [x, z] of [[111, -17.25], [103.55, 0]]) b.rod(STEEL, [x, 2.3, z], [x, 5.7, z], 0.05);
    // Forward spaces: ladders to the deck, a hatch, lamps
    for (const [x, z, y0] of [[287.4, 11, 2.3], [354.4, 0, 2.5]] as const) { b.ladder(x, z, y0, 32.6); for (let h = y0 + 7; h < 30; h += 7.5) { b.box(GRATE, x - 1.7, x - 0.25, h - 0.05, h, z - 0.8, z + 0.8); b.rail([x - 1.7, h, z - 0.8], [x - 1.7, h, z + 0.8], RAIL); } b.box(STEEL, x - 0.8, x + 0.3, 32.6, 32.8, z - 0.55, z + 0.55); }
    this.light(group, [[270, 8, 3], [270, 8, 11], [280, 8, 3], [280, 8, 11], [342, 12, -3], [342, 12, 3], [349.6, 12, -3], [349.6, 12, 3]], [1.4, 0.08, 0.2]); for (const [x, z0, z1, h] of [[270, 1, 13, 8.1], [280, 1, 13, 8.1], [342, -5, 5, 12.1], [349.6, -5, 5, 12.1]]) { b.box(STEEL, x - 0.06, x + 0.06, h, h + 0.1, z0, z1); for (const z of [z0, z1]) b.box(STEEL, x - 0.06, x + 0.06, 2.3, h, z - 0.06, z + 0.06); }
    b.box(FLOORS.steel, 264, 288, 2.3, 2.33, -7, 13); b.box(FLOORS.steel, 338, 356, 2.47, 2.53, -5.2, 5.2);
    group.add(b.mesh());
  }

  /** Direction of the camera for a room, a level or a device. */
  sideOf(id: string, open: OpenLevel | null): THREE.Vector3Tuple | undefined {
    const s = safetyById[id]; if (s) { const a = s.spots[0].turn * Math.PI / 2, tall = s.model === 'co2_bank' || s.model === 'fire_door' ? 0.7 : 0.45; 
      // In the narrow corridor the camera looks along it, and into it from above for the door
      if (s.model === 'smoke_detector') return [0.14, -0.3, 1]; if (s.model === 'heat_detector') return [0.9, -0.25, 0.5];
      if (s.model === 'fire_door') return [0.5, 0.95, 0.75]; const at = s.spots[0].at[0]; if (/^\d$/.test(s.spots[0].level) && at > X.corridorAft && at < X.corridorFore) return [Math.sin(a) * 0.5, 0.32, 0.85];
      return [Math.sin(a) + 0.35 * Math.cos(a), tall, Math.cos(a) - 0.35 * Math.sin(a)]; }
    if (id === 'level-all' || open === 'all' && id.startsWith('r-')) return [1, 0.22, 0.12]; if (id === 'level-below') return [-0.7, 1, 0.55]; if (id === 'level-stores') return [0.5, 1, 0.7]; if (id.startsWith('level-')) return [0.8, 1.05, 0.08];
    const r = ROOMS.find((q) => q.id === id); if (!r) return; if (r.level === 'stores') return [0.5, 1, r.box[2] < 0 ? -0.7 : 0.7]; if (r.level === 'below') return [-0.6, 0.9, r.box[2] > 0 ? -0.7 : 0.7]; return r.box[0] === X.corridorFore || r.id === 'r-emergency' ? [1, 1.25, 0.12] : [-1, 1.25, 0.12];
  }
  /** Whether a room or a device is part of what is shown. */
  shows(id: string) { if (this.quiet && id !== this.chosen) return false; const s = safetyById[id]; if (s) { const l = levelOf(s); return this.show === 'safety' && (l === null || l === this.open || this.open === 'all'); } const r = ROOMS.find((q) => q.id === id); return !!r && this.show === 'rooms' && (r.level === this.open || this.open === 'all' && /^\d$/.test(r.level) && r.box[1] > 280); }
  update(selected: string) { this.chosen = selected; const box = this.boxes.get(selected); this.helper.visible = !!box && this.group.visible && this.shows(selected); if (box) this.helper.box.copy(box).expandByScalar(safetyById[selected] ? 0.015 : 0.01); }
  pick(ray: THREE.Ray): { id: string; distance: number } | null {
    const at = new THREE.Vector3(), near: { id: string; distance: number }[] = [];
    if (this.show === 'safety') for (const s of SAFETY) for (const spot of s.spots) { if (spot.level !== 'out' && spot.level !== this.open && this.open !== 'all') continue; const size = SIZES[s.model], box = new THREE.Box3(new THREE.Vector3(...size.min as THREE.Vector3Tuple), new THREE.Vector3(...size.max as THREE.Vector3Tuple)).applyMatrix4(this.at(spot)).applyMatrix4(inScene).expandByScalar(0.03); if (ray.intersectBox(box, at)) near.push({ id: s.id, distance: at.distanceTo(ray.origin) }); }
    // A room is picked by its floor: from above, the walls of its neighbours do not get in the way
    else for (const r of ROOMS) if (this.shows(r.id)) { const box = this.boxes.get(r.id)!, floor = this.open === 'all' ? box : box.clone(); if (floor !== box) floor.max.y = floor.min.y + 0.05; if (ray.intersectBox(floor, at)) near.push({ id: r.id, distance: at.distanceTo(ray.origin) }); }
    return near.sort((a, b) => a.distance - b.distance)[0] ?? null;
  }
}
