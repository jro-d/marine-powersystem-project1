// Draw only what somebody can see. Large shapes are joined in blocks, so that the graphics card skips those behind the eye; bolts and handles are
// joined on their own and left out where they would be smaller than a few pixels; and of the furniture only the pieces in view are drawn.
// And build without holding up the picture: long work stops now and then until the next picture is there.
import * as THREE from 'three';

// ---------------------------------------------------------------------------------------------------------------------
// Building beside the walk
// ---------------------------------------------------------------------------------------------------------------------
/** `gentle`: somebody walks while the next decks are built, so each picture gets a small slice of the work only. */
export const pace = { gentle: false };
let began = performance.now(), share = 5; // milliseconds of each picture: a third of it, where pictures take long
/** Between two steps of long work: waits for the next picture once this one has had its share. */
export async function breathe() {
  if (performance.now() - began < (pace.gentle ? share : 40)) return;
  await new Promise<void>((done) => { if (!pace.gentle || document.hidden) { setTimeout(done); return; } const late = setTimeout(done, 120); requestAnimationFrame(() => { clearTimeout(late); setTimeout(done); }); });
  const now = performance.now(); share = Math.min(20, Math.max(5, (now - began) / 3)); began = now;
}
/** Waits for the next picture in any case: for what keeps the graphics card busy and not this program. */
export async function nextPicture() { if (!pace.gentle || document.hidden) return breathe(); await new Promise<void>((done) => { const late = setTimeout(done, 120); requestAnimationFrame(() => { clearTimeout(late); setTimeout(done); }); }); began = performance.now(); }
/** Work that comes in steps, a few for each picture; answers with what the work made. */
export async function steps<T>(work: Generator<unknown, T>): Promise<T> { for (;;) { const s = work.next(); if (s.done) return s.value; await breathe(); } }
/** The same work at once. */
export function atOnce<T>(work: Generator<unknown, T>): T { for (;;) { const s = work.next(); if (s.done) return s.value; } }
/** Work that comes in steps, a few for each picture. */
export async function inSteps(steps: Iterable<unknown>) { for (const _ of steps) { void _; await breathe(); } }

// ---------------------------------------------------------------------------------------------------------------------
// Joining shapes
// ---------------------------------------------------------------------------------------------------------------------
/** Shapes with the same attributes as one. */
export function join(list: THREE.BufferGeometry[]): THREE.BufferGeometry {
  let corners = 0, count = 0; for (const g of list) { corners += g.attributes.position.count; count += g.index ? g.index.count : g.attributes.position.count; }
  const out = new THREE.BufferGeometry(), index = corners > 65535 ? new Uint32Array(count) : new Uint16Array(count);
  for (const [name, first] of Object.entries(list[0].attributes) as [string, THREE.BufferAttribute][]) {
    const data = new (first.array.constructor as Float32ArrayConstructor)(corners * first.itemSize); let at = 0; for (const g of list) { const a = g.attributes[name] as THREE.BufferAttribute; if (!a || a.itemSize !== first.itemSize) throw new Error(`Shapes cannot be joined: ${name}`); data.set(a.array as Float32Array, at); at += a.array.length; }
    out.setAttribute(name, new THREE.BufferAttribute(data, first.itemSize, first.normalized));
  }
  let at = 0, base = 0; for (const g of list) { const n = g.attributes.position.count, own = g.index?.array; if (own) for (let i = 0; i < own.length; i++) index[at++] = own[i] + base; else for (let i = 0; i < n; i++) index[at++] = i + base; base += n; }
  out.setIndex(new THREE.BufferAttribute(index, 1)); return out;
}

/** From how far off, in metres, things up to this size are left out. They are about three pixels high there. */
const SMALL = [[0.04, 14], [0.09, 30], [0.2, 62]] as const;
/** What is known of a mesh that need not always be drawn. */
export interface Lean { box: THREE.Box3; far: number; room: string }
const CELL = 9;
/** The room that a thing stands in, or '' for what is seen from several. */
export type ZoneOf = (b: THREE.Box3) => string;
/** Join many parts in blocks of some metres, the small ones on their own, and each room's on their own. */
export async function blocks(parts: THREE.BufferGeometry[], material: THREE.Material, zoneOf: ZoneOf = () => ''): Promise<THREE.Mesh[]> {
  const sets = new Map<string, { far: number; room: string; list: THREE.BufferGeometry[]; box: THREE.Box3 }>(), size = new THREE.Vector3(), mid = new THREE.Vector3();
  for (const g of parts) {
    if (!g.boundingBox) g.computeBoundingBox(); const b = g.boundingBox!; b.getSize(size); b.getCenter(mid); const long = size.length(), far = SMALL.find(([s]) => long < s)?.[1] ?? Infinity, cell = far < 20 ? CELL / 2 : Math.max(size.x, size.y, size.z) > CELL * 1.5 ? CELL * 4 : CELL, room = zoneOf(b);
    const key = `${room}|${far}|${cell}|${Math.floor(mid.x / cell)}|${Math.floor(mid.y / cell)}|${Math.floor(mid.z / cell)}`; let s = sets.get(key); if (!s) sets.set(key, s = { far, room, list: [], box: new THREE.Box3() }); s.list.push(g); s.box.union(b);
  }
  const out: THREE.Mesh[] = []; for (const { far, room, list, box } of sets.values()) { const g = join(list); g.boundingBox = box; g.boundingSphere = box.getBoundingSphere(new THREE.Sphere()); const m = new THREE.Mesh(g, material); m.userData.lean = { box, far, room } satisfies Lean; m.matrixAutoUpdate = false; out.push(m); await breathe(); }
  return out;
}

/** From near to far, so that the graphics card does not paint what is covered a moment later. Joined shapes all have their origin at the stern, so each knows itself how many metres off it is. */
export function nearFirst(camera: THREE.PerspectiveCamera) {
  interface Item { id: number; object: THREE.Object3D; groupOrder: number; renderOrder: number; z: number } const off = (i: Item) => i.object.userData.off as number | undefined ?? 8 * camera.near / Math.max(1e-5, 1 - i.z);
  return (a: Item, b: Item) => a.groupOrder - b.groupOrder || a.renderOrder - b.renderOrder || off(a) - off(b) || a.id - b.id;
}

// ---------------------------------------------------------------------------------------------------------------------
// Leaving out
// ---------------------------------------------------------------------------------------------------------------------
/** Copies of one shape, of which only those in view are drawn. */
class Copies {
  private readonly all: Float32Array; private readonly boxes: THREE.Box3[] = []; private readonly rooms: string[]; private drawn = ''; private readonly far: number;
  constructor(private readonly mesh: THREE.InstancedMesh, zoneOf: ZoneOf) {
    const g = mesh.geometry, m = new THREE.Matrix4(); if (!g.boundingBox) g.computeBoundingBox(); this.all = (mesh.instanceMatrix.array as Float32Array).slice(0, mesh.count * 16);
    for (let i = 0; i < mesh.count; i++) this.boxes.push(g.boundingBox!.clone().applyMatrix4(m.fromArray(this.all, i * 16))); this.rooms = this.boxes.map(zoneOf);
    const long = this.boxes[0].getSize(new THREE.Vector3()).length(); this.far = SMALL.find(([s]) => long < s)?.[1] ?? Infinity; mesh.frustumCulled = false; mesh.computeBoundingSphere();
  }
  /** `null`: all of them. */
  look(eye: THREE.Vector3, view: THREE.Frustum | null, rooms: Set<string> | null) {
    const seen: number[] = []; let near = Infinity; for (let i = 0; i < this.boxes.length; i++) if (!view || (!rooms || !this.rooms[i] || rooms.has(this.rooms[i])) && (this.far === Infinity || this.boxes[i].distanceToPoint(eye) < this.far) && view.intersectsBox(this.boxes[i])) { seen.push(i); near = Math.min(near, this.boxes[i].distanceToPoint(eye)); }
    this.mesh.userData.off = near; const now = seen.join(); this.mesh.visible = seen.length > 0; if (now === this.drawn && this.mesh.count === seen.length) return; this.drawn = now; const to = this.mesh.instanceMatrix.array as Float32Array; seen.forEach((i, k) => { for (let c = 0; c < 16; c++) to[k * 16 + c] = this.all[i * 16 + c]; }); this.mesh.count = seen.length; this.mesh.instanceMatrix.needsUpdate = true;
  }
}

/** One deck of the walk, of which only what is in view is drawn. */
export class LeanDeck {
  private blocks: { mesh: THREE.Mesh; lean: Lean }[] = []; private copies: Copies[] = [];
  constructor(group: THREE.Object3D, zoneOf: ZoneOf = () => '') {
    group.traverse((o) => {
      if (!(o instanceof THREE.Mesh) || o.userData.moves) return; const lean = o.userData.lean as Lean | undefined; if (lean) this.blocks.push({ mesh: o, lean });
      else if (o instanceof THREE.InstancedMesh && o.count && (o.geometry.index ?? o.geometry.attributes.position).count / 3 * o.count > 600) this.copies.push(new Copies(o, zoneOf));
    });
  }
  look(eye: THREE.Vector3, view: THREE.Frustum | null, rooms: Set<string> | null) {
    for (const { mesh, lean } of this.blocks) { const off = mesh.userData.off = lean.box.distanceToPoint(eye); mesh.visible = !view || (!rooms || !lean.room || rooms.has(lean.room)) && off < lean.far; }
    for (const c of this.copies) c.look(eye, view, rooms);
  }
}
