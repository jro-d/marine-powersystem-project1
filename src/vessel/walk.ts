// The ship as somebody sees it who walks through it. This file has the house: whole walls, ceilings, windows, doors that open, the stairs
// and the lift. The rooms, their furniture and the safety equipment are those of core/rooms.ts and core/safety.ts. The open deck is in
// walk-deck.ts, the engine room with the passages in walk-below.ts, and the rooms at both ends of the ship in walk-ends.ts. Metres.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CORE, corridorFrom, LEVELS, SIDE, X, type LevelId, type Room } from '../core/rooms';
import { beamsOf, SAFETY, type Spot } from '../core/safety';
import { nameOf } from '../core/groups';
import { BRIDGE_FLOOR, BRIDGE_LEVEL, CAR, CEILING, cabinName, deckFloor, deckMap, deckWalls, EYE, FloorMap, HOUSE, HOUSE_STAIRS, inStairs, openingsIn, roomsOn, stampFlight, STAIRS, THIN, Walker, WHEELHOUSE as W, WING_FLOOR, type Door } from '../core/walk';
import { AUX, AUX_DOOR, BOW_DOOR, BOW_LOBBY, CASING, CASE_DOORS, DECK, drawnAs, HATCH, HOLD, HOLD_DOOR, isBelow, isOutdoors, PASSAGE, placeName, PLACES, ROPE_DOOR, ROPES, STEER_DOOR, STEERING, THRUSTERS, TRUNK, TRUNK_TOP } from '../core/walk-ship';
import { bodyMaterial } from './equipment';
import { DeckLight, levels, type Lamp, type Space } from './indoor';
import { corridorDetail } from './walk-detail';
import { buildNear } from './walk-near';
import { loadBridgeParts, loadCabinParts, loadWalkParts } from './walk-parts';
import { roomDetail } from './walk-rooms';
import { wheelhouse, type Opening } from './walk-bridge';
import { Build, cabinKind, FLOORS, inScene, placeOf, turned } from './rooms';
import SIZES from './ship-models.json';
import type { Ship } from './twin-island/kit';
import { toScene } from './twin-island/ship';
import { buildBelow } from './walk-below';
import { buildEnds } from './walk-ends';
import { deckEquipment, deckMaps, deckThings, Facade, GEAR, openTo, ShipParts, stampPuts } from './walk-deck';
import { tankById } from '../core/tanks';
import { hasPower } from '../core/trace';
import { PipeWork, SERVICES, type Piece } from './pipe-work';
import { pipeWork } from './trace';
import { REGIONS } from './soft-shade';
import { ceilingSurface, DARK, doorLeaf, fill, floorSurface, glass, HEAD, lampOn, lampSafe, LEAF, OUTSIDE, PANEL, parts, RAIL, SHAFT, sheet, sheets, Signs, SILL, sizeOf, SKIRT, split, stamp, STEEL, WALL, type Deck, type Leaf, type Put, type Thing, type V3 } from './walk-kit';

/** Devices of the bridge that stand there twice, one on each side of the middle. */
const TWINS = new Set(['b-radar', 'b-ecdis', 'b-chair', 'b-repeater', 'b-search']);
/** What is connected to something: a lamp of a lighting circuit, a machine, or the pipes at a place. Its box is in metres. */
export interface Ask { name: string; id?: string; lamp?: THREE.Box3; pipes?: Piece[]; box?: THREE.Box3 }
/** What somebody looks at, and what a click does. `ask`: a click shows what it is connected to. */
export interface Seen { name: string; note: string; id?: string; door?: Door; ask?: Ask }
export type Machines = (n: number) => { id: string; name: string; object: THREE.Object3D }[];
/** The ship round the house: her hull and deck, the machines on the open deck, and the cable trays below it. */
export interface Yard { ship: Ship; onDeck: { id: string; name: string; object: THREE.Object3D }[]; vent: THREE.Object3D; trays: THREE.Object3D[] }

export class WalkView {
  readonly group = new THREE.Group();
  readonly walker = new Walker(PLACES);
  private decks = new Map<number, Deck>();
  private asked = new Map<number, Promise<void>>();
  private car = new THREE.Group(); private carDoors: THREE.Object3D[] = []; private carLight: DeckLight; private carLamp?: THREE.Mesh; private display = () => {}; private wipers?: (seconds: number) => void;
  /** Makes the materials of a deck ready on the graphics card before anybody can enter it. Otherwise the walk would stand still at the first look into a room. */
  warm: (d: { n: number; group: THREE.Object3D; light: DeckLight }) => Promise<unknown> = async () => {};
  private shown: number[] = []; private turning: THREE.Object3D[] = []; private parts?: ShipParts;

  /** `machines`: those that stand on a deck, loaded. `devices`: what the bridge shows. */
  constructor(private machines: Machines, private devices: () => { group: THREE.Object3D; things: { id: string; name: string; box: THREE.Box3 }[] }, private yard: () => Yard, /** Every machine and tank with its box, in metres. */ private boxes: () => { id: string; box: THREE.Box3 }[]) {
    this.group.name = 'Inside the ship'; this.car.userData.moves = true; toScene(this.group); this.group.add(this.car);
    this.carLight = new DeckLight([274.4, 276.75, 3.1, 5.6], 0, [{ box: [274.4, 276.75, 3.1, 5.6], height: 2.12, floor: 0x9fb4c4, lamps: [{ kind: 'emergency', at: [CAR.x, 2.08, CAR.z + 0.25], half: [0.4, 0.2], power: 4 }] }], [], { wear: 0.1 }); // it moves, so the baked soft shadows cannot follow it
  }
  /** Build a deck the first time it is needed. */
  prepare(n: number): Promise<void> { if (n > DECK) n = DECK; if (!this.asked.has(n)) this.asked.set(n, n >= DECK ? this.outdoors() : n === BRIDGE_LEVEL ? this.bridge() : this.deck(n)); return this.asked.get(n)!; }
  /** Is this deck built? */
  has(n: number) { return this.decks.has(n); }
  /** The deck where the walk begins, and the way to the next ones. */
  async prepareNear() { await Promise.all([this.lift(), ...this.near.filter((n) => n < DECK || this.walker.level >= DECK).map((n) => this.prepare(n))]); }
  async prepareAll() { await this.lift(); for (const n of [1, DECK, 9, 8, 2, 3, 4, 5, 6, 7]) await this.prepare(n); }
  /** Decks of the house that are built, with their walls outside. */
  get built() { return [1, 2, 3, 4, 5, 6, 7, 8].filter((n) => this.decks.has(n)); }
  /** The deck gear, the boats and the people on deck load on their own; the maps wait for them, but not for ever. */
  private async gear() { const { ship } = this.yard(); for (let i = 0; i < 100 && !GEAR.every((name) => ship.group.children.some((o) => o.name === name && o.visible)); i++) await new Promise((r) => setTimeout(r, 100)); }
  private get ship() { const { ship, onDeck, vent } = this.yard(); return this.parts ??= new ShipParts(ship, [...onDeck.map((m) => m.object), vent]); }

  // -------------------------------------------------------------------------------------------------------------------
  // One deck
  // -------------------------------------------------------------------------------------------------------------------
  private async deck(n: number) {
    await Promise.all([loadWalkParts(), loadCabinParts()]);
    if (n > 1) await this.gear();
    const id = String(n) as LevelId, y = deckFloor(n), rooms = roomsOn(n), doors = this.walker.doors.get(n)!, walls = deckWalls(n), group = new THREE.Group(), from = corridorFrom(id), { corridorAft: ca, corridorFore: cf } = X, mid = (ca + cf) / 2;
    // Furniture and safety equipment
    const puts: Put[] = []; for (const r of rooms) { const w = (r.box[3] - r.box[2]) / (r.cabins ?? 1); if (r.cabins) for (let i = 0; i < r.cabins; i++) puts.push([cabinKind(r), turned(r.box[0] === cf ? cf : ca, y, r.box[2] + (i + 0.5) * w, r.box[0] === cf ? 1 : 3)]); for (const put of r.items) puts.push([put[0], placeOf(r, put, y)]); }
    const spots: { id: string; name: string; model: string; spot: Spot }[] = SAFETY.flatMap((s) => s.spots.filter((p) => p.level === id && s.model !== 'fire_door').map((spot) => ({ id: s.id, name: s.short, model: s.model, spot }))); for (const s of spots) puts.push([s.model, turned(...s.spot.at, s.spot.turn)]);
    const machines = this.machines(n), models = new Map<string, Awaited<ReturnType<typeof parts>>>(); await Promise.all([...new Set([...puts.map(([p]) => p), 'stairs', 'fire_door']), ...machines.map((m) => m.id)].map(async (p) => { const m = machines.find((q) => q.id === p); if (m) await m.object.userData.load(); else models.set(p, await parts(p)); }));

    // What stands in the way, and what the floor is dark under
    const map = deckMap(n, doors), under = new FloorMap(269.8, 285.2, -24.2, 24.2), maps: [FloorMap, number, number][] = [[map, y + 0.3, y + 1.78], [under, y + 0.004, y + 0.6]], tall: THREE.Box3[] = [], bounds = (piece: string) => models.get(piece)!.reduce((b, p) => { p.geometry.computeBoundingBox(); return b.union(p.geometry.boundingBox!); }, new THREE.Box3());
    for (const [piece, m] of puts) { for (const p of models.get(piece)!) stamp(maps, p.geometry, m); if (!piece.startsWith('cabin')) { const b = bounds(piece).clone().applyMatrix4(m); if (b.max.y > y + 1.5 && b.min.y < y + 1.9) tall.push(b); } }
    const toShip = inScene.clone().invert(); for (const { object } of machines) { object.updateMatrixWorld(true); object.traverse((o) => { if (o instanceof THREE.Mesh && !o.userData.halo && (o.material as THREE.Material).opacity > 0.75) stamp(maps, o.geometry, toShip.clone().multiply(o.matrixWorld)); }); }
    this.outside(n, map); map.finish(); under.finish();

    // Walls, with openings for doors and windows, a skirting, and joints between the panels
    const b = new Build(), solid: THREE.Box3[] = [], panes: THREE.BufferGeometry[] = [], spaces: Space[] = [];
    const slab = (color: number, w: { along: 'x' | 'z'; at: number }, a: number, c: number, y0: number, y1: number, t: number, off = 0) => { if (c - a < 0.004) return; const at = w.at + off; if (w.along === 'z') b.box(color, at - t / 2, at + t / 2, y0, y1, a, c, 0.62); else b.box(color, a, c, y0, y1, at - t / 2, at + t / 2, 0.62); if (t > 0.05) solid.push(w.along === 'z' ? new THREE.Box3(new THREE.Vector3(at - t / 2, y0, a), new THREE.Vector3(at + t / 2, y1, c)) : new THREE.Box3(new THREE.Vector3(a, y0, at - t / 2), new THREE.Vector3(c, y1, at + t / 2))); };
    const inShaft = (w: { along: 'x' | 'z'; at: number }, a: number) => (w.along === 'x' && (w.at === CORE.passage || w.at === CORE.stairs) && a < STAIRS.x1);
    const windows = this.windowsOf(rooms, tall);
    for (const w of walls) {
      const color = w.outer ? OUTSIDE : WALL, top = y + CEILING + 0.03, holes = openingsIn(w, doors); let at = w.a;
      const own = windows.filter((q) => q.along === w.along && Math.abs(q.at - w.at) < 0.1);
      const piece = (a: number, c: number) => {
        if (c - a < 0.01) return; let p = a; for (const q of own.filter((o) => o.mid > a && o.mid < c).sort((o, r) => o.mid - r.mid)) { const l = q.mid - q.w / 2, r = q.mid + q.w / 2; slab(color, w, p, l, y, top, w.thick); slab(color, w, l, r, y, y + SILL, w.thick); slab(color, w, l, r, y + HEAD, top, w.thick); p = r; } slab(color, w, p, c, y, top, w.thick);
        for (const s of [-1, 1]) { if (w.outer && s * (w.along === 'z' ? 277.5 - w.at : -w.at) < 0) continue; slab(SKIRT, w, a, c, y, y + 0.09, 0.012, s * (w.thick / 2 + 0.006)); for (let q = Math.ceil(a / 1.2) * 1.2; q < c - 0.05; q += 1.2) if (q > a + 0.05 && !own.some((o) => Math.abs(o.mid - q) < o.w / 2 + 0.06)) slab(PANEL, w, q - 0.004, q + 0.004, y + 0.09, top, 0.004, s * (w.thick / 2 + 0.001)); }
      };
      for (const [a, c] of holes) { piece(at, a); at = c; const sill = 2.08; if (doors.find((d) => d.along === w.along && Math.abs(d.at - w.at) < 0.12 && Math.abs(d.mid - (a + c) / 2) < 0.02)!.kind !== 'fire') slab(color, w, a, c, y + sill, top, w.thick); } piece(at, w.b);
      // The shaft of the stairs goes on above the ceiling
      if (inShaft(w, w.a)) slab(SHAFT, w, STAIRS.x0, STAIRS.x1, y + CEILING, y + 4, w.thick);
    }
    { const w = { along: 'z' as const, at: 270.08 }; slab(SHAFT, w, STAIRS.z0, STAIRS.z1, y + CEILING, y + 4, 0.16); slab(SHAFT, { along: 'z', at: STAIRS.x1 + 0.04 }, STAIRS.z0, STAIRS.z1, y + CEILING, y + 3.97, 0.08); b.box(STEEL, STAIRS.x0, 271.12, y + 1.9, y + 2, STAIRS.z0, STAIRS.z1); if (n === 1) slab(WALL, { along: 'z', at: STAIRS.x1 - 0.03 }, STAIRS.z0, STAIRS.middle - 0.1, y, y + CEILING, 0.06); }
    for (const q of windows) {
      const w = { along: q.along, at: q.at }, l = q.mid - q.w / 2, r = q.mid + q.w / 2, s = q.in; for (const [a, c, y0, y1] of [[l - 0.05, r + 0.05, SILL - 0.05, SILL], [l - 0.05, r + 0.05, HEAD, HEAD + 0.05], [l - 0.05, l, SILL, HEAD], [r, r + 0.05, SILL, HEAD]]) slab(0xfbfaf6, w, a, c, y + y0, y + y1, 0.03, s * 0.09);
      for (const [a, c, y0, y1] of [[l, r, SILL, SILL + 0.04], [l, r, HEAD - 0.04, HEAD], [l, l + 0.04, SILL, HEAD], [r - 0.04, r, SILL, HEAD]]) slab(STEEL, w, a, c, y + y0, y + y1, 0.04, -s * 0.03);
      panes.push(new THREE.PlaneGeometry(q.w, HEAD - SILL).applyMatrix4(turned(q.along === 'z' ? q.at - s * 0.03 : q.mid, y + (SILL + HEAD) / 2, q.along === 'z' ? q.mid : q.at - s * 0.03, q.along === 'z' ? (s > 0 ? 1 : 3) : s > 0 ? 0 : 2)));
    }

    // Hand rails along the corridor, between the doors and what hangs on the walls
    for (const [side, at] of [[1, ca + THIN / 2], [-1, cf - THIN / 2]] as const) {
      const taken: [number, number][] = doors.filter((d) => d.along === 'z' && Math.abs(d.at - (side > 0 ? ca : cf)) < 0.05).map((d) => [d.mid - d.width / 2 - 0.12, d.mid + d.width / 2 + 0.12]); if (side > 0) taken.push([CORE.from - 0.02, CORE.passage + 0.02], [0, 2.62], [3.0, 5.65]);
      for (const { spot, model } of spots) if (Math.abs(spot.at[0] - at) < 0.45 && spot.at[1] < y + 1.5) { const s = (SIZES as unknown as Record<string, { min: number[]; max: number[] }>)[model]; taken.push([spot.at[2] - (s.max[0] - s.min[0]) / 2 - 0.12, spot.at[2] + (s.max[0] - s.min[0]) / 2 + 0.12]); }
      let a = from + 0.15; for (const [p, q] of [...taken.sort((p, r) => p[0] - r[0]), [SIDE - 0.15, SIDE] as [number, number]]) { if (p - a > 0.5) { b.rod(RAIL, [at + side * 0.065, y + 0.92, a], [at + side * 0.065, y + 0.92, p], 0.02); for (const e of [a, p]) { b.add(RAIL, new THREE.SphereGeometry(0.0205, 12, 8).translate(at + side * 0.065, y + 0.92, e), 0.4); b.rod(RAIL, [at, y + 0.92, e], [at + side * 0.065, y + 0.92, e], 0.0195); } const k = Math.max(1, Math.round((p - a) / 1.2)); for (let i = 0; i <= k; i++) { const z = a + 0.08 + (p - a - 0.16) * i / k; b.rod(STEEL, [at, y + 0.88, z], [at + side * 0.065, y + 0.915, z], 0.009); } } a = Math.max(a, q); }
    }

    // Floors and ceilings
    const floors = new Map<THREE.Material, THREE.BufferGeometry[]>(), lay = (m: THREE.Material, g: THREE.BufferGeometry) => floors.set(m, [...floors.get(m) ?? [], g]);
    const hall = floorSurface('vinyl', 0xa9b7b8); lay(hall, sheet(ca, cf, from, SIDE, y)); lay(hall, sheet(270, ca, CORE.from, CORE.passage, y)); lay(hall, n === 1 ? sheet(270, ca, 0, CORE.stairs, y) : sheet(STAIRS.x1, ca, 0, CORE.stairs, y)); if (n > 1) b.box(STEEL, STAIRS.x1 - 0.02, STAIRS.x1 + 0.03, y - 0.06, y + 0.004, 0, 3.1);
    lay(hall, sheet(276.57, ca, CORE.stairs, CORE.lift, y)); for (const r of rooms) lay(floorSurface(r.floor === 'grey' ? 'vinyl' : r.floor, FLOORS[r.floor]), sheet(...r.box, y));
    lay(ceilingSurface(), sheets(270, 285, -24, 24, y + CEILING, true, [270, STAIRS.x1, 0, CORE.stairs]));
    for (const [m, list] of floors) group.add(new THREE.Mesh(mergeGeometries(list), m));

    // Lamps: panels in the ceiling. Some of them hang on the emergency board
    const lamps: { box: [number, number, number, number]; safe: boolean }[] = [], day = (r: [number, number, number, number]): Lamp[] => windows.filter((q) => q.along === 'z' ? q.mid > r[2] && q.mid < r[3] && (q.in > 0 ? Math.abs(r[0] - q.at) < 0.4 : Math.abs(r[1] - q.at) < 0.4) : q.mid > r[0] && q.mid < r[1] && (q.in > 0 ? Math.abs(r[2] - q.at) < 0.4 : Math.abs(r[3] - q.at) < 0.4)).map((q) => ({ kind: 'day', at: q.along === 'z' ? [q.at, (SILL + HEAD) / 2, q.mid] : [q.mid, (SILL + HEAD) / 2, q.at], half: q.along === 'z' ? [0, q.w / 2] : [q.w / 2, 0], power: 5.5, face: [q.along === 'z' ? 'x' : 'z', q.in] }));
    const lamp = (x: number, z: number, hx: number, hz: number, safe = false, power = 7): Lamp => { lamps.push({ box: [x - hx, x + hx, z - hz, z + hz], safe }); return { kind: safe ? 'emergency' : 'main', at: [x, CEILING - 0.02, z], half: [hx, hz], power }; };
    const grid = (r: [number, number, number, number], safe: boolean) => { const nx = Math.max(1, Math.round((r[1] - r[0]) / 3.2)), nz = Math.max(1, Math.round((r[3] - r[2]) / 3)); return Array.from({ length: nx * nz }, (_, i) => lamp(r[0] + (r[1] - r[0]) * (i % nx + 0.5) / nx, r[2] + (r[3] - r[2]) * (Math.floor(i / nx) + 0.5) / nz, 0.3, 0.3, safe && i === Math.floor(nx * nz / 2))); };
    const beams = beamsOf(id), corridor: Lamp[] = []; for (let z = beams[0] - 1.8; z < SIDE; z += 3.6) if (z > from + 0.6 && z < SIDE - 0.5) corridor.push(lamp(mid, z, 0.15, 0.6, corridor.length % 3 === 1, 5.4)); spaces.push({ box: [ca, cf, from, SIDE], height: CEILING, floor: 0xa9b7b8, lamps: corridor });
    spaces.push({ box: [270, ca, CORE.from, CORE.passage], height: CEILING, floor: 0xa9b7b8, lamps: [lamp(272, -0.6, 0.6, 0.12, false, 3.4), lamp(275, -0.6, 0.6, 0.12, true, 3.4)] });
    spaces.push({ box: [270, ca, CORE.passage, CORE.stairs], height: 4.2, floor: 0x9fb4c4, lamps: [lamp(275.95, 1.55, 0.3, 0.3, true, 6), { kind: 'emergency', at: [270.35, 4.05, 1.55], half: [0.1, 0.5], power: 6 }, { kind: 'main', at: [273.6, 5.6, 0.85], half: [0.6, 0.15], power: 7 }] }); b.box(STEEL, 270.16, 270.46, y + 3.98, y + 4.0, 1.0, 2.1);
    for (const r of rooms) { const w = (r.box[3] - r.box[2]) / (r.cabins ?? 1); for (let i = 0; i < (r.cabins ?? 1); i++) { const box: [number, number, number, number] = r.cabins ? [r.box[0], r.box[1], r.box[2] + i * w, r.box[2] + (i + 1) * w] : r.box, fore = box[0] === cf, zc = (box[2] + box[3]) / 2; const own = r.cabins ? [lamp(fore ? cf + 4.3 : ca - 4.3, zc, 0.3, 0.3, false, 9.5), lamp(fore ? cf + 1 : ca - 1, zc - (fore ? -1 : 1) * (cabinKind(r) === 'cabin_officer' ? 1.35 : 1), 0.12, 0.12, false, 2.2)] : grid(box, r.floor !== 'steel' || w > 6); spaces.push({ box, height: CEILING, floor: FLOORS[r.floor], lamps: [...own, ...day(box)] }); } }
    for (const safe of [false, true]) { const own = lamps.filter((l) => l.safe === safe); if (!own.length) continue; const m = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.02, 1), safe ? lampSafe : lampOn, own.length); own.forEach(({ box: [p, q, r, s] }, i) => m.setMatrixAt(i, new THREE.Matrix4().makeScale(q - p, 1, s - r).setPosition((p + q) / 2, y + CEILING - 0.012, (r + s) / 2))); group.add(m); }
    for (const { box: [p, q, r, s] } of lamps) for (const [e, f, g, h] of [[p - 0.03, q + 0.03, r - 0.03, r], [p - 0.03, q + 0.03, s, s + 0.03], [p - 0.03, p, r, s], [q, q + 0.03, r, s]]) b.box(0xd9dcda, e, f, y + CEILING - 0.03, y + CEILING, g, h);

    // Door frames, and the names of the rooms over the doors
    const signs = new Signs(), air = new Signs(8), light = new DeckLight([269.8, 285.2, -24.2, 24.2], y, spaces, [under], { region: REGIONS.house, wear: 0.12 }), leaves: Leaf[] = [], targets: Deck['doors'] = [], paint = light.of(bodyMaterial);
    for (const d of doors) {
      const w = { along: d.along, at: d.at }, l = d.mid - d.width / 2, r = d.mid + d.width / 2; const outer = d.kind === 'outside', deep = outer ? 0.22 : 0.13;
      const hit = d.along === 'z' ? new THREE.Box3(new THREE.Vector3(d.at - 0.12, y, l), new THREE.Vector3(d.at + 0.12, y + 2.1, r)) : new THREE.Box3(new THREE.Vector3(l, y, d.at - 0.12), new THREE.Vector3(r, y + 2.1, d.at + 0.12)); targets.push({ door: d, box: hit });
      if (d.kind === 'fire') { leaves.push(this.fireDoor(d, y, group, light, models.get('fire_door')!)); continue; }
      const trim = d.kind === 'lift' ? 0x8f999d : STEEL; slab(trim, w, l - 0.02, l + 0.045, y, y + 2.1, deep); slab(trim, w, r - 0.045, r + 0.02, y, y + 2.1, deep); slab(trim, w, l - 0.02, r + 0.02, y + 2.05, y + 2.1, deep);
      if (d.kind === 'lift') { leaves.push(...this.landingDoors(d, y, group, paint)); b.box(0xcfd4d6, ca + 0.045, ca + 0.06, y + 0.95, y + 1.35, 5.06, 5.2, 0.3); b.box(0xf3d27a, ca + 0.058, ca + 0.068, y + 1.12, y + 1.17, 5.105, 5.155); signs.put(`Deck ${n}`, [ca + 0.07, y + 2.19, 4.35], 1, 0.6, 0.15, { back: '#20282c', ink: '#f3f3ee' }); continue; }
      leaves.push(doorLeaf(d, y, group, paint, map, true)); const other = d.along === 'x' ? 0 : 1, face = other ? (d.into > 0 ? 3 : 1) : d.into > 0 ? 2 : 0, off = d.at - d.into * ((outer ? 0.11 : 0.066) + 0.004);
      signs.put(d.name, d.along === 'z' ? [off, y + 2.2, d.mid] : [d.mid, y + 2.2, off], face, Math.min(0.9, 0.16 + d.name.length * 0.034), 0.13, outer ? { back: '#12733f', ink: '#ffffff' } : {});
      if (outer) { const o = d.at + d.into * 0.12; air.put(d.back!, d.along === 'z' ? [o, y + 2.3, d.mid] : [d.mid, y + 2.3, o], (face + 2) % 4, Math.min(1.5, 0.3 + d.back!.length * 0.05), 0.2, { back: '#0f3050', ink: '#ffffff' }); }
    }
    {
      const small = new Build(), notes = new Signs(40); small.fine = true; corridorDetail(small, notes, n, y, CEILING, [ca + THIN / 2, cf - THIN / 2, from, SIDE], doors, spots.filter((s) => s.spot.at[1] < y + 2).map(({ model, spot }) => { const s = (SIZES as unknown as Record<string, { min: number[]; max: number[] }>)[model]; return [spot.at[0], spot.at[2], (s.max[0] - s.min[0]) / 2]; }), corridor.map((l) => l.at[2]));
      group.userData.level = n; group.userData.small = roomDetail(small, y, CEILING, rooms, doors, windows, [...puts.filter(([p]) => !p.startsWith('cabin')).map(([p, m]) => bounds(p).clone().applyMatrix4(m)), ...machines.map((m) => sizeOf(m.object).applyMatrix4(toShip))]);
      // The exit signs hang free: their back says so too
      for (const { model, spot } of spots) if (model === 'escape_route_light' && spot.at[0] > ca && spot.at[0] < cf) { const back = new THREE.Vector3(0, 0.1, -0.0585).applyMatrix4(turned(...spot.at, spot.turn)); notes.put('Exit', [back.x, back.y, back.z], (spot.turn + 2) % 4, 0.47, 0.17, { back: '#12733f', ink: '#ffffff', size: 0.74 }); }
      group.add(new THREE.Mesh(small.geometry(), bodyMaterial), notes.mesh(light));
    }
    // In the stairs: the number of the deck, and where up and down lead
    signs.put(String(n), [275.95, y + 1.5, STAIRS.z1 - THIN / 2 - 0.004], 2, 0.55, 0.55, { back: '#1d5d96', ink: '#ffffff', size: 0.8, rows: 4 });
    signs.put(`Deck ${n}\n${LEVELS.find((l) => l.id === id)!.about.replace(/\.$/, '')}`, [ca + THIN / 2 + 0.02, y + 1.72, 3.5], 1, 0.62, 0.24, { size: 0.62, back: '#e4e8e6', deep: 0.016, rows: 2 }); signs.put([n < 8 ? `Up: deck ${n + 1}` : 'Up: bridge', n > 1 ? `Down: deck ${n - 1}` : ''].filter(Boolean).join('\n'), [275.95, y + 1.5, THIN / 2 + 0.004], 0, 0.7, 0.3, { back: '#12733f', ink: '#ffffff', size: 0.72, rows: 3 });
    group.add(signs.mesh(light));

    puts.push(['stairs', turned(270.35, y, 1.55, 1)]); fill(group, puts, models); group.add(new THREE.Mesh(b.geometry(), bodyMaterial)); if (panes.length) { const m = new THREE.Mesh(mergeGeometries(panes), glass); m.renderOrder = 4; group.add(m); }
    light.dress(group, true);
    const things: Thing[] = spots.map((s) => { const z = (SIZES as unknown as Record<string, { min: V3; max: V3 }>)[s.model]; return { id: s.id, name: s.name, kind: 'item' as const, box: new THREE.Box3(new THREE.Vector3(...z.min), new THREE.Vector3(...z.max)).applyMatrix4(turned(...s.spot.at, s.spot.turn)).expandByScalar(0.03) }; });
    for (const m of machines) things.push({ id: m.id, name: m.name, kind: 'item', box: sizeOf(m.object).applyMatrix4(toShip) });
    for (const r of rooms) for (const put of r.items) if (r.models?.includes(put[0])) things.push({ id: r.id, name: r.name, kind: 'room', box: bounds(put[0]).clone().applyMatrix4(placeOf(r, put, y)) });
    // The lamps in the ceiling stand for the two lighting circuits
    for (const { box: [p, q, r, s], safe } of lamps) { const id = safe ? 'eLights' : 'lightsA'; things.push({ id, name: nameOf(id), kind: 'item', box: new THREE.Box3(new THREE.Vector3(p, y + CEILING - 0.03, r), new THREE.Vector3(q, y + CEILING + 0.02, s)) }); }
    const { outer, blind } = this.facade(y, windows, doors); outer.add(air.mesh()); this.group.add(outer, blind); await this.finish([{ n, group, light, leaves, walls: solid, things, doors: targets, blind }], new Map([[n, map]]));
  }
  /** The walls of a deck from outside. */
  private facade(y: number, windows: { along: 'x' | 'z'; at: number; mid: number; w: number; in: 1 | -1 }[], doors: Door[]) {
    const f = new Facade(), y0 = y - 0.03, outer = doors.filter((d) => d.kind === 'outside'); for (const [along, at, out, a, c] of [['z', HOUSE.x0, -1, -HOUSE.z, HOUSE.z], ['z', HOUSE.x1, 1, -HOUSE.z, HOUSE.z], ['x', -HOUSE.z, -1, HOUSE.x0, HOUSE.x1], ['x', HOUSE.z, 1, HOUSE.x0, HOUSE.x1]] as const) {
      const holes: [number, number, number, number][] = []; for (const w of windows) if (w.along === along && Math.abs(w.at - at) < 0.2) { holes.push([w.mid - w.w / 2, w.mid + w.w / 2, y + SILL, y + HEAD]); f.window(along, at, out, w.mid, w.w, y + SILL, y + HEAD); }
      for (const d of outer) if (d.along === along && Math.abs(d.at - at) < 0.2) { holes.push([d.mid - d.width / 2, d.mid + d.width / 2, y, y + 2.09]); f.door(along, at, out, d.mid, d.width, y); } f.wall(along, at, out, a - 0.012, c + 0.012, y0, y0 + 4, holes);
    }
    return f.finish();
  }
  /** What stands on the walkways outside this deck. */
  private outside(n: number, map: FloorMap) { if (n === 1) { openTo(map, []); return; } this.ship.stamp(map, () => n === BRIDGE_LEVEL ? WING_FLOOR : deckFloor(n)); for (const f of HOUSE_STAIRS) if (f.low === n || f.high === n) stampFlight(map, f, n); for (const d of this.walker.doors.get(n)!) if (d.kind === 'outside') openTo(map, [d]); }
  /** The open deck, the engine casing, the engine room and the passages. */
  private async outdoors() {
    await loadWalkParts();
    const { onDeck, trays } = this.yard(), [below, ends, gear] = await Promise.all([buildBelow(this.machines(CASING), trays), buildEnds(this.machines(STEERING), this.machines(THRUSTERS), this.machines(AUX)), deckEquipment(), this.gear()]), deck = below.decks[0], { things, walls } = deckThings(), toShip = inScene.clone().invert();
    for (const m of onDeck) things.push({ id: m.id, name: m.name, kind: 'item', box: sizeOf(m.object).applyMatrix4(toShip) }); const maps = deckMaps(this.ship, (map) => { stampPuts(map, 33.55, 34.98, [...below.puts, ...gear.puts], new Map([...below.models, ...gear.models])); });
    openTo(maps.get(DECK)!, this.walker.doors.get(1)!.filter((d) => d.kind === 'outside')); deck.group.add(gear.group, ...ends.outer); deck.leaves.push(...ends.leaves); deck.doors.push(...ends.doors); deck.things.push(...things, ...gear.things); deck.walls.push(...walls); this.turning = below.turns;
    for (const map of maps.values()) { map.finish(); await new Promise((r) => setTimeout(r)); } await buildNear(this.yard().ship); await this.finish([...below.decks, ...ends.decks], new Map([...maps, ...below.maps, ...ends.maps]));
  }
  /** The doors to these decks open from now on, because their maps are there. */
  private async finish(decks: Deck[], maps: Map<number, FloorMap>) {
    await Promise.all(decks.map((d) => this.warm(d))); for (const [n, map] of maps) this.walker.maps.set(n, map);
    for (const d of decks) { d.group.traverse((o) => { o.raycast = () => {}; }); d.group.visible = this.shown.includes(d.n); if (d.blind) d.blind.visible = !d.group.visible; this.group.add(d.group); this.decks.set(d.n, d); }
  }
  /** Windows of the rooms along the outer walls, where no tall furniture stands. */
  private windowsOf(rooms: Room[], tall: THREE.Box3[]) {
    const list: { along: 'x' | 'z'; at: number; mid: number; w: number; in: 1 | -1; curtain: number }[] = [], colors = [0x5f7f97, 0x7c9a86, 0xb08a6a, 0x8f6f7c];
    const blocked = (x0: number, x1: number, z0: number, z1: number) => tall.some((b) => b.min.x < x1 && b.max.x > x0 && b.min.z < z1 && b.max.z > z0);
    rooms.forEach((r, k) => {
      if (['grey', 'steel'].includes(r.floor) || /toilets|changing|fire-store|luggage|linen|drying|pantry/.test(r.id)) return; const [x0, x1, z0, z1] = r.box, fore = x0 === X.corridorFore, at = fore ? 284.98 : 270.08, s: 1 | -1 = fore ? -1 : 1, home = r.floor === 'sand' || r.floor === 'oak' || r.floor === 'blue' || !!r.cabins, curtain = home ? colors[k % 4] : 0;
      const put = (mid: number, w: number) => { if (!blocked(fore ? 284.5 : 270, fore ? 285 : 270.6, mid - w / 2, mid + w / 2)) list.push({ along: 'z', at, mid, w, in: s, curtain }); };
      if (r.cabins) { const w = (z1 - z0) / r.cabins; for (let i = 0; i < r.cabins; i++) put(z0 + (i + 0.5) * w + (fore ? 0.1 : -0.1), 1.0); }
      else { const n = Math.max(1, Math.floor((z1 - z0 - 0.4) / 2.2)); for (let i = 0; i < n; i++) put(z0 + (z1 - z0) * (i + 0.5) / n, 1.1); }
      for (const d of [-1, 1] as const) if (Math.abs((d < 0 ? z0 : z1) - d * SIDE) < 0.1) for (const x of [x0 + (x1 - x0) * 0.3, x0 + (x1 - x0) * 0.72]) if (!r.cabins && !blocked(x - 0.5, x + 0.5, d > 0 ? 23.4 : -24, d > 0 ? 24 : -23.4)) list.push({ along: 'x', at: d * 23.92, mid: x, w: 1.0, in: -d as 1 | -1, curtain });
    });
    return list;
  }

  // -------------------------------------------------------------------------------------------------------------------
  // Doors and the lift
  // -------------------------------------------------------------------------------------------------------------------
  private fireDoor(d: Door, y: number, group: THREE.Object3D, light: DeckLight, model: Awaited<ReturnType<typeof parts>>): Leaf {
    const place = turned(d.at, y, d.mid, 1), frame = new THREE.Group(), swing = new THREE.Group(), pin = new THREE.Vector3(-0.462, 0, 0.048); frame.applyMatrix4(place); swing.position.copy(pin); frame.add(swing); group.add(frame);
    for (const { geometry, material } of model) { const [leaf, rest] = split(geometry, (x, h, z) => x > -0.466 && x < 0.47 && h > 0.021 && h < 2.0035 && z > -0.021); if (leaf) swing.add(new THREE.Mesh(leaf.translate(-pin.x, 0, -pin.z), light.of(material))); if (rest) frame.add(new THREE.Mesh(rest, light.of(material))); }
    d.into = 1; return { door: d, shown: 0, move: (open) => { swing.rotation.y = -Math.PI * 0.47 * open * open * (3 - 2 * open); } };
  }
  private landingDoors(d: Door, y: number, group: THREE.Object3D, material: THREE.Material): Leaf[] {
    return [-1, 1].map((s) => { const b = new Build(); b.box(0xb7bfc2, -0.01, 0.01, 0.01, 2.07, -0.21, 0.21, 0.3); b.box(0x9aa3a7, -0.013, 0.013, 0.01, 2.07, s > 0 ? -0.21 : 0.204, s > 0 ? -0.204 : 0.21, 0.4); const m = new THREE.Mesh(b.geometry(), material); m.position.set(d.at - 0.065, y, d.mid + s * 0.21); group.add(m); return { door: d, shown: 0, move: (open: number) => { m.position.z = d.mid + s * (0.21 + 0.4 * open); } }; });
  }
  private async lift() {
    if (this.car.children.length) return; const model = await parts('passenger_lift'), place = turned(CAR.x, -0.436, CAR.z, 1), body = new THREE.Group(); body.applyMatrix4(place); this.car.add(body);
    for (const { geometry, material } of model) { let rest: THREE.BufferGeometry | null = geometry; for (const s of [-1, 1, 0]) { if (!rest) break; const [door, others] = split(rest, (x, h, z) => (s ? s * x > -0.004 : Math.abs(x) < 0.03) && Math.abs(x) < 0.42 && h > 0.43 && h < 2.53 && z > 0.627 && z < 0.68); rest = others; if (door) { const m = new THREE.Mesh(door, material); m.userData.side = s || 1; body.add(m); this.carDoors.push(m); } } if (rest) body.add(new THREE.Mesh(rest, material)); }
    this.carLamp = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.01, 0.4), lampSafe); this.carLamp.position.set(CAR.x, 2.095, CAR.z + 0.25); this.car.add(this.carLamp); this.carLight.dress(this.car, true);
    // The display over the buttons: where the car is, and which way it goes
    const c = document.createElement('canvas'), g = c.getContext('2d')!, map = new THREE.CanvasTexture(c), sign = new THREE.Mesh(new THREE.PlaneGeometry(0.17, 0.17), new THREE.MeshBasicMaterial({ map })); c.width = c.height = 128; map.colorSpace = THREE.SRGBColorSpace; sign.position.set(0.5815, 2.2, 0.35); sign.rotation.y = -Math.PI / 2; body.add(sign); let said = '';
    this.display = () => { const { lift } = this.walker, way = lift.moving ? Math.sign(deckFloor(lift.to) - lift.y) : 0, text = `${lift.level}${way}`; if (text === said) return; said = text; g.fillStyle = '#101416'; g.fillRect(0, 0, 128, 128); g.fillStyle = '#ffb347'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '700 92px "IBM Plex Sans", Arial, sans-serif'; g.fillText(String(lift.level), way ? 46 : 64, 70); if (way) { g.beginPath(); g.moveTo(84, 64 + way * 14); g.lineTo(116, 64 + way * 14); g.lineTo(100, 64 - way * 18); g.fill(); } map.needsUpdate = true; }; this.car.traverse((o) => { o.raycast = () => {}; });
  }

  // -------------------------------------------------------------------------------------------------------------------
  // The bridge
  // -------------------------------------------------------------------------------------------------------------------
  private async bridge() {
    await Promise.all([this.gear(), loadWalkParts(), loadBridgeParts()]);
    const y = BRIDGE_FLOOR, group = new THREE.Group(), b = new Build(), doors = this.walker.doors.get(BRIDGE_LEVEL)!, machines = this.machines(BRIDGE_LEVEL); await Promise.all(machines.map((m) => m.object.userData.load()));
    const map = deckMap(BRIDGE_LEVEL, doors), under = new FloorMap(269.8, 287, -31, 31), maps: [FloorMap, number, number][] = [[map, y + 0.3, y + 1.78], [under, y + 0.004, y + 0.6]], toShip = inScene.clone().invert(), { group: devices, things } = this.devices();
    for (const object of [devices, ...machines.map((m) => m.object)]) { object.updateWorldMatrix(true, true); object.traverse((o) => { if (o instanceof THREE.Mesh && !(o instanceof THREE.InstancedMesh) && !o.userData.halo && o.geometry.attributes.position && !((o.material as THREE.Material).opacity <= 0.75) && !(o.material instanceof THREE.ShaderMaterial)) stamp(maps, o.geometry, toShip.clone().multiply(o.matrixWorld)); }); }
    this.outside(BRIDGE_LEVEL, map); map.finish(); under.finish();
    const top = y + 2.94, sill = y + 1.17, solid: THREE.Box3[] = [], panes: THREE.BufferGeometry[] = [], hole = [270, STAIRS.x1, STAIRS.z0, STAIRS.z1], openings: Opening[] = []; b.fine = true;
    const put = (color: number, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, rough = 0.6) => b.box(color, x0, x1, y0, y1, z0, z1, rough);
    // Windows: posts every two metres, a head over them, and glass. `corners`: how far another wall reaches into this one at either end
    const row = (along: 'x' | 'z', at: number, from: number, to: number, face: number, pitch = 2, corners = [0, 0]) => { const n = Math.max(1, Math.round((to - from) / pitch)), at0 = at - 0.07, at1 = at + 0.07, place = (c: number, a: number, e: number, y0: number, y1: number) => along === 'z' ? put(c, at0, at1, y0, y1, a, e) : put(c, a, e, y0, y1, at0, at1);
      place(OUTSIDE, from, to, y, sill); place(OUTSIDE, from, to, y + 2.5, top); const edge = (i: number, d: number) => from + (to - from) * i / n + d * (0.05 + (i === 0 ? corners[0] : i === n ? corners[1] : 0)); for (let i = 0; i <= n; i++) place(OUTSIDE, Math.max(from, edge(i, -1)), Math.min(to, edge(i, 1)), sill, y + 2.5); for (let i = 0; i < n; i++) openings.push({ along, at, from: edge(i, 1), to: edge(i + 1, -1), face }); panes.push(new THREE.PlaneGeometry(to - from, y + 2.5 - sill).applyMatrix4(turned(along === 'z' ? at : (from + to) / 2, (y + 2.5 + sill) / 2, along === 'z' ? (from + to) / 2 : at, face))); };
    const face = new Facade(), roofAt = y + 3.06, sheer = (along: 'x' | 'z', at: number, out: number, from: number, to: number) => { face.wall(along, at, out, from, to, y - 0.09, sill); face.wall(along, at, out, from, to, y + 2.5, roofAt); };
    const wall = (x0: number, x1: number, z0: number, z1: number, y0 = y, y1 = top) => { put(WALL, x0, x1, y0, y1, z0, z1); solid.push(new THREE.Box3(new THREE.Vector3(x0, y0, z0), new THREE.Vector3(x1, y1, z1))); };
    const C = 0.15; row('z', W.fore - 0.07, -W.wide, W.wide, 3, 2, [C, C]); sheer('z', W.fore, 1, -W.wide, W.wide);
    for (const d of [-1, 1]) {
      const z = d * (W.wide - 0.07); row('x', z, W.step, W.door - 0.6, d > 0 ? 2 : 0, 2, [C, 0]); row('x', z, W.door + 0.6, W.fore, d > 0 ? 2 : 0, 2, [0, C]); put(OUTSIDE, W.door - 0.6, W.door + 0.6, y + 2.1, top, z - 0.07, z + 0.07);
      row('z', W.step + 0.07, Math.min(d * W.narrow, d * W.wide), Math.max(d * W.narrow, d * W.wide), 1, 2, [C, C]); row('x', d * W.narrow, 277.4, W.step, d > 0 ? 2 : 0, 2, [0, C]);
      wall(W.aft, 277.4, Math.min(d * W.narrow, d * (W.narrow - 0.12)), Math.max(d * W.narrow, d * (W.narrow - 0.12)));
      // After wall: windows between solid parts, and the door to the outside stairs
      const ways: [number, number, boolean][] = [[4.2, 7.4, true], [8.2, 11.4, true], [W.back - 0.46, W.back + 0.46, false], [13.6, 16.8, true]], holes: [number, number, number, number][] = []; let from = 0;
      for (const [p, q, glazed] of ways) { const [a, e] = d > 0 ? [p, q] : [-q, -p]; if (glazed) { row('z', W.aft + 0.06, a, e, 1, 1.6); holes.push([a, e, sill, y + 2.5]); } else { wall(W.aft, W.aft + 0.12, a, e, y + 2.09, top); holes.push([a, e, y - 0.05, y + 2.09]); for (const [s, t, u, v] of [[a, a + 0.05, y, y + 2.09], [e - 0.05, e, y, y + 2.09], [a, e, y + 2.04, y + 2.09]]) put(STEEL, W.aft - 0.05, W.aft + 0.17, u, v, s, t); } const [f, g] = d > 0 ? [from, p] : [-p, -from]; wall(W.aft, W.aft + 0.12, f, g); from = q; } wall(W.aft, W.aft + 0.12, d > 0 ? from : -W.narrow, d > 0 ? W.narrow : -from);
      face.wall('z', W.aft - 0.025, -1, d > 0 ? 0 : -W.narrow - 0.012, d > 0 ? W.narrow + 0.012 : 0, y - 0.09, roofAt, holes); face.wall('x', d * W.narrow, d, W.aft - 0.036, 277.4, y - 0.09, roofAt); sheer('x', d * W.narrow, d, 277.4, W.step); sheer('z', W.step, -1, d > 0 ? W.narrow : -W.wide - 0.012, d > 0 ? W.wide + 0.012 : -W.narrow); sheer('x', d * W.wide, d, W.step - 0.012, W.door - 0.6); sheer('x', d * W.wide, d, W.door + 0.6, W.fore); face.wall('x', d * W.wide, d, W.door - 0.6, W.door + 0.6, y + 2.1, roofAt); for (const [p, q] of [[W.step - 0.012, W.step + 0.16], [W.fore - 0.16, W.fore]]) face.wall('x', d * W.wide, d, p, q, sill, y + 2.5);
      for (const [at, out, p, q] of [[W.fore, 1, W.wide - 0.16, W.wide], [W.step, -1, W.wide - 0.16, W.wide + 0.012], [W.step, -1, W.narrow, W.narrow + 0.16]]) face.wall('z', at, out, d > 0 ? p : -q, d > 0 ? q : -p, sill, y + 2.5); // the posts at the corners
      put(STEEL, W.door - 0.6, W.door - 0.5, y, y + 2.1, z - 0.1, z + 0.1); put(STEEL, W.door + 0.5, W.door + 0.6, y, y + 2.1, z - 0.1, z + 0.1); put(STEEL, W.door - 0.6, W.door + 0.6, y + 2.05, y + 2.12, z - 0.1, z + 0.1);
    }
    put(OUTSIDE, W.aft, W.step - 0.2, y + 3.02, y + 3.9, -W.narrow, W.narrow);
    // Rails round the stairs
    const yellow = 0xd8dcdc, r0: V3 = [271.2, y, -0.02], r1: V3 = [STAIRS.x1, y, -0.02]; b.rail(r0, r1, yellow); b.rail([271.2, y, 3.12], [STAIRS.x1, y, 3.12], yellow); b.rail([STAIRS.x1, y, 1.5], [STAIRS.x1, y, 3.12], yellow); b.box(STEEL, STAIRS.x1 - 0.03, STAIRS.x1 + 0.04, y - 0.1, y + 0.003, 0, 3.1); for (const z of [-0.03, 3.1]) b.box(0xe6e9e7, 271, STAIRS.x1, 65.1, y + 0.1, z, z + 0.03); b.box(0xe6e9e7, STAIRS.x1 - 0.02, STAIRS.x1, y - 0.15, y + 0.1, 1.5, 3.1);
    // The stairs reach a little further aft than the wheelhouse, under a low cover
    b.box(OUTSIDE, 269.96, 271.12, y - 0.02, y + 0.08, -0.05, 3.15); solid.push(new THREE.Box3(new THREE.Vector3(269.96, y - 0.02, -0.05), new THREE.Vector3(271.12, y + 0.08, 3.15)));

    const open = new Build(); open.fine = true; const wipers = wheelhouse(b, open, openings, sill, y + 2.5, top); this.wipers = wipers.move;
    const lamps: [number, number, boolean][] = [], list: Lamp[] = []; for (const z of [-15, -9, -3, 3, 9, 15]) for (const x of [274.5, 283.2]) { const safe = x > 280 && Math.abs(z) === 3; lamps.push([x, z, safe]); list.push({ kind: safe ? 'emergency' : 'main', at: [x, 2.92, z], half: [0.3, 0.3], power: 7 }); }
    for (const z of [-13, 0, 13]) list.push({ kind: 'day', at: [W.fore - 0.1, 1.85, z], half: [0, 6], power: 26, face: ['x', -1] }); list.push({ kind: 'day', at: [283.5, 1.85, W.wide], half: [2.5, 0], power: 14, face: ['z', -1] });
    const light = new DeckLight([269.8, 287, -31, 31], y, [{ box: [W.aft, W.fore, -W.wide, W.wide], height: 2.94, floor: 0x5f7a86, lamps: list, ambient: 1.7 }], [under], { region: REGIONS.house, wear: 0.08 });
    const carpet = floorSurface('blue', 0x5f7a86), roof = ceilingSurface(); group.add(new THREE.Mesh(mergeGeometries([sheets(W.aft, W.step + 0.2, -W.narrow, W.narrow, y + 0.004, false, hole), sheet(W.step + 0.2, W.fore - 0.07, -W.wide, W.wide, y + 0.004)]), carpet), new THREE.Mesh(sheet(W.aft, W.fore, -W.wide, W.wide, top, true), roof));
    for (const safe of [false, true]) { const own = lamps.filter((l) => l[2] === safe), m = new THREE.InstancedMesh(new THREE.BoxGeometry(0.6, 0.02, 0.6), safe ? lampSafe : lampOn, own.length); own.forEach(([x, z], i) => { m.setMatrixAt(i, new THREE.Matrix4().makeTranslation(x, top - 0.012, z)); }); group.add(m); }
    const signs = new Signs(), air = new Signs(8), leaves: Leaf[] = [], targets: Deck['doors'] = [], paint = light.of(bodyMaterial);
    for (const d of doors) {
      leaves.push(doorLeaf(d, y, group, paint, map, true)); const aft = d.along === 'z', h = d.width / 2; targets.push({ door: d, box: aft ? new THREE.Box3(new THREE.Vector3(d.at - 0.12, y, d.mid - h), new THREE.Vector3(d.at + 0.12, y + 2.1, d.mid + h)) : new THREE.Box3(new THREE.Vector3(d.mid - h, y, d.at - 0.12), new THREE.Vector3(d.mid + h, y + 2.1, d.at + 0.12)) });
      if (aft) { signs.put(d.name, [d.at + 0.075, y + 2.25, d.mid], 1, 0.8, 0.14, { back: '#12733f', ink: '#ffffff' }); air.put('Bridge', [d.at - 0.13, y + 2.25, d.mid], 3, 0.6, 0.16, { back: '#0f3050', ink: '#ffffff' }); } else signs.put(d.name, [d.mid, y + 2.25, d.at - Math.sign(d.at) * 0.08], d.at > 0 ? 2 : 0, 0.8, 0.14);
    }
    signs.put('Down: deck 8', [272.2, y - 0.6, 0.06], 0, 0.7, 0.16, { back: '#12733f', ink: '#ffffff' }); group.add(signs.mesh(light)); const pane = new THREE.Mesh(mergeGeometries(panes), glass); pane.renderOrder = 4; group.add(new THREE.Mesh(b.geometry(), bodyMaterial), pane); light.dress(group, true); group.add(face.finish().outer, air.mesh(), open.mesh(), wipers.mesh);
    const items: Thing[] = things.map((t) => ({ ...t, kind: 'item', box: t.box.clone().applyMatrix4(toShip) }));
    for (const t of items.filter((i) => TWINS.has(i.id))) items.push({ ...t, box: new THREE.Box3(new THREE.Vector3(t.box.min.x, t.box.min.y, -t.box.max.z), new THREE.Vector3(t.box.max.x, t.box.max.y, -t.box.min.z)) });
    for (const m of machines) items.push({ id: m.id, name: m.name, kind: 'item', box: sizeOf(m.object).applyMatrix4(toShip) });
    await this.finish([{ n: BRIDGE_LEVEL, group, light, leaves, walls: solid, things: items, doors: targets }], new Map([[BRIDGE_LEVEL, map]]));
  }

  // -------------------------------------------------------------------------------------------------------------------
  // While somebody walks
  // -------------------------------------------------------------------------------------------------------------------
  /** Outside the walls, although on a level of the house. */
  private get out() { const { x, z, level: n } = this.walker; return n < BRIDGE_LEVEL ? x < HOUSE.x0 || x > HOUSE.x1 || Math.abs(z) > HOUSE.z : x < W.aft || Math.abs(z) > W.wide || x < W.step && Math.abs(z) > W.narrow; }
  /** What to draw: the decks of the house whose rooms are seen, the open deck (10), the engine room and the passages (11), the rooms at the stern (19) and at the bow (20), the cargo hold (56), the rooms between the fuel tanks (72) and the rope store (82). */
  get near(): number[] {
    const { x, z, y, level: n } = this.walker, onStairs = x < HOUSE.aft && x > 266.3 && z > 10.7 && z < 17.9; if (!n) return this.shown.length ? this.shown : [1, DECK];
    if (drawnAs(n) >= STEERING) return n === BOW_LOBBY && x > 364 || y > (drawnAs(n) === ROPES ? 34.6 : 30) ? [DECK, drawnAs(n)] : [drawnAs(n)]; if (isBelow(n)) return n === CASING || y > 27 && z > TRUNK.z0 && z < TRUNK.z1 && x < TRUNK.x1 ? [DECK, CASING] : n === PASSAGE && x > 240 ? [1, DECK, CASING] : [CASING];
    if (isOutdoors(n)) return n !== DECK ? [DECK] : [...(x > 200 && x < 350 ? [1] : []), ...(onStairs && y > 33.6 ? [2] : []), DECK, ...(CASE_DOORS.some((d) => Math.hypot(x - d.mid, z - d.at) < 14) || Math.hypot(x - TRUNK_TOP.at, z - TRUNK_TOP.mid) < 14 || x > HATCH.x0 - 14 && x < HATCH.x1 + 5 && Math.abs(z) > 10 ? [CASING] : []), ...(Math.hypot(x - STEER_DOOR.at, z) < 12 ? [STEERING] : []), ...(Math.hypot(x - HOLD_DOOR.at, z - HOLD_DOOR.mid) < 12 ? [HOLD] : []), ...(Math.hypot(x - AUX_DOOR.at, z) < 12 ? [AUX] : []), ...(Math.hypot(x - ROPE_DOOR.at, z) < 12 ? [ROPES] : []), ...(Math.hypot(x - BOW_DOOR.mid, z - BOW_DOOR.at) < 12 ? [THRUSTERS] : [])];
    if (n === BRIDGE_LEVEL) return [8, 9, DECK]; if (this.out) return onStairs ? [...(y < deckFloor(n) - 0.1 ? [n - 1] : []), n, ...(y > deckFloor(n) + 0.1 && n < 9 ? [n + 1] : []), DECK] : [n, DECK];
    const core = x < X.corridorFore + 0.2 && z > -4 && z < 7; if (this.walker.riding && this.walker.lift.moving) return [n, y > deckFloor(n) ? Math.min(8, n + 1) : Math.max(1, n - 1), DECK];
    return [...(core ? [n - 1, n, n + 1].filter((k) => k >= 1 && k <= BRIDGE_LEVEL && (k !== BRIDGE_LEVEL || x < X.corridorAft)) : [n]), DECK];
  }
  /** How bright the lamps burn now, 0 to 1. */
  get lamps() { return { ...levels }; }
  /** Light of the ship's network. */
  setLight(main: number, emergency: number, day: number, dt: number) {
    const to = (key: keyof typeof levels, v: number) => { levels[key] += (v - levels[key]) * (dt ? 1 - Math.exp(-dt * (v > levels[key] ? 5 : 14)) : 1); }; to('main', main); to('emergency', emergency); to('day', day);
    lampOn.color.setHex(0xfffbf0).multiplyScalar(0.12 + 1.5 * levels.main); lampSafe.color.setHex(0xfff3d8).multiplyScalar(0.12 + 1.5 * levels.emergency);
  }
  tick() {
    const { walker } = this, near = this.near; if (near.join() !== this.shown.join()) { this.shown = near; for (const [n, d] of this.decks) { d.group.visible = near.includes(n); if (d.blind) d.blind.visible = !d.group.visible; } }
    for (const n of near) { const d = this.decks.get(n); if (!d) continue; d.light.tick(); for (const l of d.leaves) if (l.shown !== l.door.open) { l.shown = l.door.open; l.move(l.shown); } }
    this.car.position.y = walker.lift.y; this.carLight.floor = walker.lift.y; this.carLight.tick(); this.car.visible = near.some((n) => n < BRIDGE_LEVEL); this.display(); if (near.includes(BRIDGE_LEVEL)) this.wipers?.(performance.now() / 1000); for (const m of this.carDoors) m.position.x = m.userData.side * 0.4 * walker.lift.doors;
  }
  /** The propeller shafts turn with the main engines: angle of each, port and starboard. */
  turnShafts(angles: number[]) { this.turning.forEach((o, i) => { o.rotation.x = angles[i]; }); }
  /** The ship's machines on this deck take its light. */
  dress(n: number, object: THREE.Object3D, on: boolean) { this.decks.get(n)?.light.dress(object, on); }
  eye(to: THREE.Vector3) { const { x, y, z } = this.walker; return to.set(x, y + EYE, z).applyMatrix4(inScene); }
  /** What somebody looks at, within reach or a few steps away. */
  look(): Seen | null {
    const { walker } = this, n = walker.level, own = drawnAs(n), decks = (own < DECK && !this.out ? [own] : [own, ...(own === DECK ? this.near.filter((k) => k < DECK) : own < DECK ? [DECK] : [])]).map((k) => this.decks.get(k)).filter((d) => !!d); if (!decks.length) return null; const c = Math.cos(walker.pitch), ray = new THREE.Ray(new THREE.Vector3(walker.x, walker.y + EYE, walker.z), new THREE.Vector3(Math.cos(walker.yaw) * c, Math.sin(walker.pitch), Math.sin(walker.yaw) * c)), at = new THREE.Vector3();
    const far = (b: THREE.Box3) => ray.intersectBox(b, at) ? at.distanceTo(ray.origin) : Infinity, wall = Math.min(Infinity, ...decks.flatMap((d) => d.walls.map(far))); let best: Seen | null = null, first = Math.min(wall + 0.12, own >= DECK || this.out ? 14 : n === BRIDGE_LEVEL ? 9 : 7), size = Infinity;
    if (walker.riding && !walker.lift.doors && !walker.lift.moving || walker.riding && walker.lift.doors) return { name: 'Lift', note: 'Press 1 to 8 for a deck' };
    if (walker.riding) return { name: 'Lift', note: `Going to deck ${walker.lift.to}` };
    const mine = walker.doors.get(n) ?? []; for (const { door, box: whole } of decks.flatMap((d) => d.doors)) { const slides = door.kind === 'sliding'; if (door.open > 0.4 && !slides) continue; /* the open leaf of a watertight door stands beside the opening */ const box = slides && door.open > 0.4 ? whole.clone().translate(at.set(0, 0, door.hinge * (door.width + 0.1))) : whole, d = far(box), side = Math.sign(door.along === 'z' ? walker.x - door.at : walker.z - door.at); if (d < Math.min(first, 3.2) && mine.includes(door)) { first = d; best = { name: slides ? `Watertight door ${door.no}: ${(side === door.into ? door.back! : door.name).replace(/^P/, 'p')}` : door.kind === 'fire' ? 'Stairs' : side === door.into && door.back || door.name, door, note: door.kind === 'lift' ? 'Click to call it' : door.kind === 'shut' ? 'Stays shut' : slides && door.open > 0.4 ? 'Click to close' : 'Click to open' }; } else if (d < first) { first = d; best = null; } }
    // The nearest thing, or the smallest one that belongs to it: a screen before the console it sits in
    const all = decks.flatMap((k) => k.things).map((t) => ({ t, d: far(t.box) })).filter(({ d }) => d < first + (best?.door ? 0 : 0.25)).sort((a, b) => a.d - b.d);
    // Somebody who leans over a chair looks past it, at what is in front
    const past = all.filter(({ t }) => !t.box.containsPoint(ray.origin)), hits = past.length ? past : all, front = hits[0]; if (!front) return decks.some((d) => d.n > DECK) ? this.pipeAt(ray, first, best) ?? best : best;
    for (const { t, d } of hits) { if (d > front.d + 0.25 && !front.t.box.containsPoint(t.box.getCenter(at))) continue; const s = t.box.getSize(new THREE.Vector3()), volume = s.x * s.y * s.z; if (volume < size || best?.door) { size = volume; best = { name: t.name, id: t.id || undefined, note: t.id ? 'Click for details' : t.note ?? '', ...this.asks(t) }; } }
    // A pipe counts only when nothing stands before it, because machines are wrapped in pipes
    const pipe = decks.some((d) => d.n > DECK) ? this.pipeAt(ray, front.d, best) : null; return pipe ?? best;
  }
  /** The pipes of the ship; made when somebody first looks at one, and again when more rooms have been built. */
  private work?: PipeWork; private workSize = 0; private pipeBoxes: { piece: Piece; box: THREE.Box3 }[] = []; private known = new Map<Thing, Ask | null>();
  get pipes() { if (!this.work || this.workSize !== PipeWork.size) { this.work = pipeWork(this.boxes()); this.workSize = PipeWork.size; this.known.clear(); this.pipeBoxes = this.work.pieces.filter((s) => !s.line).map((piece) => ({ piece, box: new THREE.Box3().setFromPoints([new THREE.Vector3(...piece.a), new THREE.Vector3(...piece.b)]).expandByScalar(piece.r + 0.02) })); } return this.work; }
  private pipeAt(ray: THREE.Ray, nearest: number, best: Seen | null): Seen | null {
    if (best?.door) return null; const work = this.pipes, at = new THREE.Vector3(); let hit: Piece | null = null, d = nearest;
    for (const { piece, box } of this.pipeBoxes) if (ray.intersectBox(box, at) && at.distanceTo(ray.origin) < d) { d = at.distanceTo(ray.origin); hit = piece; }
    if (!hit || !work) return null; const name = `${SERVICES[hit.service].name} pipe`; return { name, note: 'Click to see where it runs', ask: { name, pipes: [hit] } };
  }
  /** What a click on a thing can follow, if it has cables or pipes. */
  private asks(t: Thing): { name?: string; note?: string; ask?: Ask } {
    if (t.kind === 'room' || t.id && !hasPower(t.id)) return {};
    if (t.id === 'lightsA' || t.id === 'eLights') { const name = t.id === 'eLights' ? 'Emergency lamp' : 'Lamp'; return { name, note: 'Click to see its wiring', ask: { name, id: t.id, lamp: t.box } }; }
    if (t.id) return { note: 'Click to see its connections', ask: { name: t.name, id: t.id } };
    let ask = this.known.get(t); if (ask === undefined) { const mid = t.box.getCenter(new THREE.Vector3()), tank = this.pipes.machines.find((m) => tankById[m.id] && m.box.getCenter(new THREE.Vector3()).distanceTo(mid) < 1.2); if (tank) { this.known.set(t, ask = { name: t.name, id: tank.id }); return { note: `${t.note}. Click to see its pipes`, ask }; } const own = this.pipes.at(t.box), pipes = own.length ? own : this.pipes.through(t.box); this.known.set(t, ask = pipes.length ? { name: t.name, box: t.box, pipes } : null); } return ask ? { note: `${t.note}. Click to see its pipes`, ask } : {};
  }
  /** Name of the place where somebody stands. */
  get place(): { deck: string; room: string; id?: string } {
    const { x, z, level: n } = this.walker; if (n >= DECK) return placeName(n, x, z); if (this.out && x < HOUSE.aft) return { deck: n === BRIDGE_LEVEL ? 'Bridge' : `Deck ${n}`, room: 'Outside stairs' }; if (this.out && (n < BRIDGE_LEVEL || x < W.wingAft)) return { deck: n === BRIDGE_LEVEL ? 'Bridge' : `Deck ${n}`, room: n === 2 && Math.abs(z) > HOUSE.z ? 'Lifeboat deck' : 'Outside walkway' }; if (n === BRIDGE_LEVEL) return { deck: 'Bridge', room: Math.abs(z) > W.wide ? (z < 0 ? 'Port wing' : 'Starboard wing') : inStairs(x, z) ? 'Stairs' : 'Wheelhouse' };
    const deck = `Deck ${n}`, r = roomsOn(n).find((q) => x > q.box[0] && x < q.box[1] && z > q.box[2] && z < q.box[3]); if (this.walker.riding) return { deck, room: 'Lift' };
    if (r) return { deck, room: r.cabins ? cabinName(n, r, Math.min(r.cabins - 1, Math.floor((z - r.box[2]) / (r.box[3] - r.box[2]) * r.cabins))) : r.name, id: r.id };
    return { deck, room: x < X.corridorAft && z > CORE.passage && z < CORE.stairs ? 'Stairs' : 'Corridor' };
  }
}
