// The outside of the ship for somebody who walks on it: what stands in the way on the open deck and on the walkways of the house and the
// casing, the names of the deck gear, and the painted walls of the house with real windows and doors. Metres.
import { breathe } from './lean';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { REEFER_BRIDGE, REEFER_BRIDGES, REEFER_FLOORS } from '../core/reefer-bays';
import { SAFETY } from '../core/safety';
import { FloorMap, HOUSE, stampFlight, type Door } from '../core/walk';
import { AUX_DOOR, AUX_ROOM, AUX_TOWERS, BOW_DOOR, BOW_ROOM, CARGO_HOLD, CASE, CASE_DOORS, CASING_TOP, DECK, deckAt, flightsAt, HATCH, HATCH_DOORS, HOLD_DOOR, HOLD_TOWER, holeOf, LASH, LASH_HOLE, LASH_LADDERS, ROPE_DOOR, ROPE_ROOM, ROPE_TOWER, STEER, STEER_DOOR, STEER_TOWER, STORE_DOORS, TRUNK, TRUNK_TOP, TRUNK_TOWER, WALK_1, WALK_2, walkway, Y } from '../core/walk-ship';
import GA from './general-arrangement.json';
import { bodyMaterial } from './equipment';
import { Build, inScene, turned } from './rooms';
import SIZES from './ship-models.json';
import { COLOR } from './twin-island/brand';
import { plated, type Layer, type Ship } from './twin-island/kit';
import { reeferThings } from './twin-island/reefer-power';
import { BOW, hull } from './twin-island/ship';
import { DARK, fill, GREEN, parts, stamp, type Put, type Thing, type V3 } from './walk-kit';

/** What is there while somebody walks: the painted walls of the house and the casing have made way. */
const AWAY = new Set<Layer>(['bridge-walls', 'bridge-simple', 'bridge-room', 'wing-doors', 'bridge-floor', 'house-walls', 'house-slab', 'casing-walls', 'stores', 'near']);
export const GEAR = ['Forecastle', 'AftMooringDeck', 'Lifeboats', 'RescueBoat', 'Seafarers', 'Lookout'];
const ROPE = [0xd8, 0xcb, 0xa2].map((v) => v / 255);

/** Everything that stands on the ship outside, to be marked on the maps of the floors. */
export class ShipParts {
  private list: { g: THREE.BufferGeometry; m: THREE.Matrix4; box: THREE.Box3; rope: boolean }[] = [];
  constructor(ship: Ship, others: THREE.Object3D[]) {
    const add = (g: THREE.BufferGeometry, m: THREE.Matrix4, rope = false) => { if (!g.boundingBox) g.computeBoundingBox(); const box = g.boundingBox!.clone().applyMatrix4(m); if (box.max.y > Y.main + 0.2 && box.min.y < 68) this.list.push({ g, m, box, rope }); };
    for (const o of ship.group.children) {
      if (AWAY.has(o.userData.layer)) continue; if (o instanceof THREE.InstancedMesh) for (let i = 0; i < o.count; i++) { const m = new THREE.Matrix4(); o.getMatrixAt(i, m); add(o.geometry, m); } else if (o instanceof THREE.Mesh && GEAR.includes(o.name)) add(o.geometry, new THREE.Matrix4(), true);
    }
    const toShip = inScene.clone().invert(); for (const object of others) { object.updateWorldMatrix(true, true); object.traverse((o) => { if (o instanceof THREE.Mesh && !(o instanceof THREE.InstancedMesh) && !o.userData.halo) add(o.geometry, toShip.clone().multiply(o.matrixWorld)); }); }
  }
  /** Mark what lies between knee and head over a floor whose height is `floor`. The mooring lines are left out: one steps over them. `where`: only what lies there. */
  async stamp(map: FloorMap, floor: (x: number) => number, where: (b: THREE.Box3) => boolean = () => true) {
    const v = new THREE.Vector3(), t = new Float64Array(9), x1 = map.x0 + map.nx * map.cell, z1 = map.z0 + map.nz * map.cell;
    for (const { g, m, box, rope } of this.list) {
      await breathe();
      const large = box.max.x - box.min.x > 30, y = floor((box.min.x + box.max.x) / 2); if (box.max.x < map.x0 || box.min.x > x1 || box.max.z < map.z0 || box.min.z > z1 || !large && (box.max.y < y + 0.3 || box.min.y > y + 1.76) || !where(box)) continue;
      const p = g.attributes.position, c = rope ? g.attributes.tint : null, index = g.index; for (let i = 0; i < (index?.count ?? p.count); i += 3) {
        if (i % 1200 === 1197) await breathe(); const a = index ? index.getX(i) : i; if (c && Math.abs(c.getX(a) - ROPE[0]) + Math.abs(c.getY(a) - ROPE[1]) + Math.abs(c.getZ(a) - ROPE[2]) < 0.03) continue;
        for (let k = 0; k < 3; k++) v.fromBufferAttribute(p, index ? index.getX(i + k) : i + k).applyMatrix4(m).toArray(t, k * 3); const at = floor((t[0] + t[3] + t[6]) / 3); map.triangle(t[0], t[1], t[2], t[3], t[4], t[5], t[6], t[7], t[8], at + 0.3, at + 1.76);
      }
    }
  }
}

/** Maps of the open deck and of the walkways round the engine casing. `stores` marks what stands in the stores. */
export async function deckMaps(ship: ShipParts, stores: (map: FloorMap) => Promise<void>): Promise<Map<number, FloorMap>> {
  const maps = new Map<number, FloorMap>(), m = new FloorMap(-3, 404, -31, 31, 0.1), c = 0.1;
  for (let i = 0; i < m.nx; i++) { const x = m.x0 + i * c, y = deckAt(x + c / 2), h = x < hull.xStart(Y.main) + 0.3 || x > hull.xEnd(y) - 0.3 ? 0 : Math.max(0, (hull.halfBreadth(x + c / 2, y) || 0) - (x > 366 ? 0.08 : 0.25)); m.box(x, x + c, -31, -h); m.box(x, x + c, h, 31); }
  m.box(HOUSE.x0, HOUSE.x1, -HOUSE.z, HOUSE.z); m.box(CASE.x0, CASE.x1, -CASE.z, CASE.z); await ship.stamp(m, deckAt); await stores(m); await breathe();
  for (const t of [STEER_TOWER, TRUNK_TOWER, HOLD_TOWER, AUX_TOWERS[3], ROPE_TOWER]) m.box(...holeOf(t)); for (const d of [...CASE_DOORS, ...HATCH_DOORS, ...STORE_DOORS, STEER_DOOR, BOW_DOOR, TRUNK_TOP, HOLD_DOOR, AUX_DOOR, ROPE_DOOR]) { const w = 0.44 /* the squares are 0.1 m wide: no wider than the frame */, t = 0.12; if (d.along === 'x') m.box(d.mid - w, d.mid + w, d.at - t, d.at + t, false); else m.box(d.at - t, d.at + t, d.mid - w, d.mid + w, false); }
  for (const d of CASE_DOORS) { const s = Math.sign(d.at); m.box(d.mid - 0.44, d.mid + 0.44, Math.min(d.at, d.at - s * 0.7), Math.max(d.at, d.at - s * 0.7), false); }
  maps.set(DECK, m);
  for (const [id, y] of [[WALK_1, Y.walk1], [WALK_2, Y.walk2], [CASING_TOP, Y.top]] as const) {
    const w = new FloorMap(77.5, 110, -19, 19, 0.05, true); for (const [x0, x1, z0, z1] of walkway(id)) w.box(x0, x1, z0, z1, false); await ship.stamp(w, () => y); if (id === CASING_TOP) for (const s of [-1, 1]) w.box(85.95, 101.05, s > 0 ? 2.7 : -11.3, s > 0 ? 11.3 : -2.7); maps.set(id, w);
  }
  // The floors of the lashing bridges. Their edges and openings lie on whole squares of 0.1 m
  for (const [k, id] of LASH.entries()) {
    await breathe(); const [a, b] = REEFER_BRIDGE.way, end = 30.1, w = new FloorMap(228, 308, -31, 31, 0.1, true); for (const { x } of REEFER_BRIDGES) w.box(x + a, x + b, -end, end, false);
    await ship.stamp(w, () => REEFER_FLOORS[k], (q) => REEFER_BRIDGES.some(({ x }) => q.max.x > x - 1 && q.min.x < x + 1));
    for (const { x } of REEFER_BRIDGES) for (const d of [-1, 1]) { const [p, q, r, s] = LASH_HOLE(k, d); w.box(x + q, x + b, r - 0.2, s + 0.2, false); /* the way past the opening */ w.box(x + p, x + q, r, s); } maps.set(id, w);
  }
  for (const [id, map] of maps) for (const f of flightsAt(id)) stampFlight(map, f, id); return maps;
}
/** The doors of deck 1 open to the open deck. */
export function openTo(map: FloorMap, doors: Door[]) { for (const d of doors) { const w = d.width / 2, t = 0.7; if (d.along === 'x') map.box(d.mid - w, d.mid + w, d.at - t, d.at + t, false); else map.box(d.at - t, d.at + t, d.mid - w, d.mid + w, false); } }

const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number) => new THREE.Box3(new THREE.Vector3(x0, y0, Math.min(z0, z1)), new THREE.Vector3(x1, y1, Math.max(z0, z1)));
/** Names of what one meets on deck, and the walls behind which nothing is seen. */
export function deckThings(): { things: Thing[]; walls: THREE.Box3[] } {
  const things: Thing[] = [], D = Y.main, F = BOW.deck, add = (name: string, note: string, b: THREE.Box3, id = '') => things.push({ id, name, note, box: b, kind: 'item' }), both = (name: string, note: string, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, id = '') => { for (const s of [-1, 1]) add(name, note, box(x0, x1, y0, y1, s * z0, s * z1), id); };
  both('Windlass', 'Lifts the anchor and its chain', 375.6, 380.6, F, F + 2.6, 4, 9.6); both('Mooring winch', 'Pulls the ropes that hold the ship at the quay', 388.8, 393, F, F + 2.4, 0.8, 6.4); both('Bitts', 'The ropes are made fast here', 377.9, 380.1, F, F + 1.2, 17, 18.2); both('Bitts', 'The ropes are made fast here', 384.4, 386.6, F, F + 1.2, 13.7, 15.5); both('Bitts', 'The ropes are made fast here', 394, 396, F, F + 1.2, 8.8, 10.4); both('Rope roller', 'Leads a mooring rope round a corner', 387.2, 388, F, F + 1.2, 10.6, 11.4);
  for (const x of BOW.chocks) { const z = hull.halfBreadth(x, F + 0.66); both('Fairlead', 'A mooring rope goes over the side here', x - 0.8, x + 0.8, F, F + 1.3, z - 0.7, z + 0.4); }
  for (const z of [7.5, 20]) both('Mooring winch', 'Pulls the ropes that hold the ship at the quay', 7.4, 11.6, D, D + 2.4, z - 3.2, z + 3.2); both('Bitts', 'The ropes are made fast here', 2.4, 3.6, D, D + 1.2, 13.1, 15.3); both('Bitts', 'The ropes are made fast here', 11.5, 13.7, D, D + 1.2, 24.7, 25.8); both('Rope roller', 'Leads a mooring rope round a corner', 3.6, 4.4, D, D + 1.2, 23.2, 24); both('Mooring rope', 'Coiled down, ready for use', 3.9, 5.3, D, D + 0.5, 11.3, 12.7); both('Mooring rope', 'Coiled down, ready for use', 14.1, 15.5, D, D + 0.5, 24.2, 25.6);
  add('Foremast', 'Carries the forward masthead light', box(373.4, 374.6, F, F + 15, -0.6, 0.6)); add('Seafarer', 'On watch at the bow', box(396.8, 397.6, F, F + 1.85, -1.6, -0.8)); add('Seafarer', 'On the after mooring deck', box(1.9, 2.7, D, D + 1.85, -1.8, -1)); add('Lookout', 'Keeps watch from the bridge wing', box(285.35, 286.15, 65.24, 67.1, -26, -25.2));
  both('Lifeboat', 'Click for details', 272.6, 282.4, 37.4, 41.6, 25.9, 29.2, 's-boat'); both('Liferaft', 'Click for details', 273.1, 276.4, D, D + 1.3, 27.6, 28.8, 's-raft');
  both('Accommodation ladder', 'The way on board, stowed at sea', 246.5, 268, D - 1.4, D + 1.1, 30.6, 32.6); both('Winch', 'Lowers the accommodation ladder', 251.6, 254, D, D + 1.1, 28.5, 29.7); both('Covered stairs', 'Down to the passage below deck', HATCH.x0, HATCH.x1, D, HATCH.y1, HATCH.z0, HATCH.z1); add('Covered stairs', 'Down to the steering gear room', box(STEER.house.x0, STEER.house.x1, D, STEER.house.y1, -STEER.house.z, STEER.house.z)); add('Covered stairs', 'Down into cargo hold 3', box(CARGO_HOLD.house.x0, CARGO_HOLD.house.x1, D, CARGO_HOLD.house.y1, CARGO_HOLD.house.z0, CARGO_HOLD.house.z1)); both('Hold fan', 'Changes the air in cargo hold 3', 260.6, 261.8, D, D + 1.8, CARGO_HOLD.fan - 0.6, CARGO_HOLD.fan + 0.6); add('Escape trunk', 'People come up here from the lowest floor of the engine room', box(TRUNK.x0, TRUNK.x1, D, TRUNK.y1, TRUNK.z0, TRUNK.z1)); add('Covered stairs', 'Down to the bow thruster room', box(BOW_ROOM.house.x0, BOW_ROOM.house.x1, D, BOW_ROOM.house.y1, BOW_ROOM.house.z0, BOW_ROOM.house.z1));
  for (const z of [-19, -15.8]) add('Air conditioning unit', 'Cool air for the house', box(265.9, 267.7, D, D + 2, z - 1.3, z + 1.3)); add('Exhaust flap', 'Lets pressure out if a switchboard has an arc fault', box(90.4, 92, D, D + 5, -29.3, -27.6)); add('Stores crane', 'Lifts stores and spare parts on board', box(105, 107, Y.top, Y.top + 6.2, -1, 1)); both('Funnel', 'Exhaust pipes from the engines lead up inside', 86, 101, Y.top, Y.top + 17.6, 2.75, 11.25);
  { const a = AUX_ROOM.house, r = ROPE_ROOM.house; add('Covered stairs', 'Down to the rooms between the fuel tanks', box(a.x0, a.x1, D, a.y1, -a.z, a.z)); add('Covered stairs', 'Down to the rope store', box(r.x0, r.x1, F, r.y1, -r.z, r.z)); }
  both('Bunker station', 'Fuel comes on board here: a barge lies alongside and connects its hose', 268.7, 271.5, D, D + 1.7, 28.1, 30); add('Provision crane', 'Lifts food and spare parts from a boat or the quay', box(265.5, 266.9, D, 48.8, -8.7, -7.3)); add('Rescue boat', 'A fast boat to pick up somebody who fell into the sea', box(285.5, 291.3, D + 0.3, D + 2.4, 28, 30.1)); add('Rescue boat crane', 'Swings the boat out and lowers it in a few minutes', box(288, 289.2, D, D + 4.8, 26.6, 27.8));
  const walls = [box(HOUSE.x0, HOUSE.x1, D, 65.2, -HOUSE.z, HOUSE.z), box(CASE.x0, CASE.x1, D, Y.top - 0.4, -CASE.z, CASE.z)];
  GA.cargo.bays.forEach((bay, i) => { const x = bay * 4 + 200, lim = Math.min(hull.halfBreadth(x - 6.1, D), hull.halfBreadth(x + 6.1, D)) - 0.4, w = Math.min(lim, 27.2, hull.halfBreadth(x + 6.7, D) - 1.7); add('Hatch cover', 'The holds are below; containers stand on top', box(x - 6.7, x + 6.7, D, D + 2.25, -w, w)); add('Containers', `${GA.cargo.tiers[i]} high here`, box(x - 6.1, x + 6.1, D + 2.3, D + 2.3 + GA.cargo.tiers[i] * 2.61, -lim, lim)); if (!REEFER_BRIDGES.some((r) => Math.abs(r.x - x - 7.3) < 0.1)) add('Lashing bridge', 'From here seafarers secure the containers', box(x + 6.9, x + 7.7, D, D + 2.3 + Math.min(3, GA.cargo.tiers[i] - 2) * 2.61, -lim, lim)); });
  // Named from the open deck. On the floors above, the sockets and the ladders have their own names
  for (const { x } of REEFER_BRIDGES) add('Lashing bridge', 'Ladders on both sides lead up to its floors', box(x - 1, x + 1, D, REEFER_FLOORS[0], -REEFER_BRIDGE.half, REEFER_BRIDGE.half)); for (const { x, z, y0, y1 } of LASH_LADDERS) { const s = Math.sign(z), r = z - s * 0.35; add('Ladder', 'Walk up to it to climb', box(x - 0.24, x + 0.24, y0, y1 + 1.1, r - 0.04, r + 0.04)); }
  for (const tier of [0, 1, 2]) things.push(...reeferThings(tier));
  return { things, walls };
}
/** Safety equipment that stands in the open air, drawn while somebody walks there. The boats and rafts are always on the ship. */
export async function deckEquipment(): Promise<{ group: THREE.Group; things: Thing[]; puts: Put[]; models: Map<string, Awaited<ReturnType<typeof parts>>> }> {
  const spots = SAFETY.flatMap((s) => s.id === 's-boat' || s.id === 's-raft' ? [] : s.spots.filter((p) => p.level === 'out').map((p) => ({ id: s.id, name: s.short, model: s.model, p }))), models = new Map<string, Awaited<ReturnType<typeof parts>>>(), group = new THREE.Group(), sizes = SIZES as unknown as Record<string, { min: V3; max: V3 }>;
  await Promise.all([...new Set(spots.map((s) => s.model))].map(async (m) => { models.set(m, await parts(m)); })); const puts = spots.map((s): Put => [s.model, turned(...s.p.at, s.p.turn)]); fill(group, puts, models); group.traverse((o) => { o.castShadow = o.receiveShadow = true; });
  return { group, puts, models, things: spots.map((s) => ({ id: s.id, name: s.name, kind: 'item' as const, box: new THREE.Box3(new THREE.Vector3(...sizes[s.model].min), new THREE.Vector3(...sizes[s.model].max)).applyMatrix4(turned(...s.p.at, s.p.turn)).expandByScalar(0.03) })) };
}
export const stampPuts = async (map: FloorMap, low: number, high: number, puts: Put[], models: Map<string, Awaited<ReturnType<typeof parts>>>) => { for (const [piece, m] of puts) for (const p of models.get(piece)!) { await breathe(); stamp([[map, low, high]], p.geometry, m); } };

// ---------------------------------------------------------------------------------------------------------------------
// Walls of the house from outside
// ---------------------------------------------------------------------------------------------------------------------
const PAINT = new THREE.MeshStandardMaterial({ color: COLOR.white, roughness: 0.5, metalness: 0.05, shadowSide: THREE.DoubleSide }), PANE = new THREE.MeshStandardMaterial({ color: 0x14222c, roughness: 0.12, metalness: 0.4 });
plated(PAINT, { value: 1 }, 'wall');
const FRAME = 0x8e979c, EDGE = 0xf0f0f0;
/** Painted plates with openings, frames round these, and what fills them while nobody can look in: dark windows and shut doors. */
export class Facade {
  private plates: THREE.BufferGeometry[] = []; private frames = new Build(); private shut = new Build(); private dark: THREE.BufferGeometry[] = []; private any = false;
  /** A wall in the plane x = at or z = at from a to b, seen from the side `out`. */
  wall(along: 'x' | 'z', at: number, out: number, a: number, b: number, y0: number, y1: number, holes: [number, number, number, number][] = []) {
    const face = along === 'z' ? (out > 0 ? 1 : 3) : out > 0 ? 0 : 2, off = at + out * 0.01, put = (p: number, q: number, r: number, s: number) => { if (q - p < 0.004 || s - r < 0.004) return; this.plates.push(new THREE.PlaneGeometry(q - p, s - r).applyMatrix4(turned(along === 'z' ? off : (p + q) / 2, (r + s) / 2, along === 'z' ? (p + q) / 2 : off, face))); };
    let from = a; for (const [p, q, r, s] of [...holes].sort((m, n) => m[0] - n[0])) { put(from, p, y0, y1); put(p, q, y0, r); put(p, q, s, y1); from = q; } put(from, b, y0, y1);
  }
  private box(b: Build, color: number, along: 'x' | 'z', at: number, out: number, p: number, q: number, y0: number, y1: number, d0: number, d1: number, rough = 0.6) { const u = at + out * d0, v = at + out * d1, lo = Math.min(u, v), hi = Math.max(u, v); if (along === 'z') b.box(color, lo, hi, y0, y1, p, q, rough); else b.box(color, p, q, y0, y1, lo, hi, rough); this.any = true; }
  window(along: 'x' | 'z', at: number, out: number, mid: number, w: number, y0: number, y1: number) {
    const l = mid - w / 2, r = mid + w / 2, k = 0.1, f = this.frames; for (const [p, q, s, t] of [[l - k, r + k, y0 - k, y0], [l - k, r + k, y1, y1 + k], [l - k, l, y0, y1], [r, r + k, y0, y1]]) this.box(f, FRAME, along, at, out, p, q, s, t, -0.02, 0.05); this.box(f, EDGE, along, at, out, l - 0.18, r + 0.18, y1 + k + 0.03, y1 + k + 0.08, 0, 0.22, 0.5);
    this.dark.push(new THREE.PlaneGeometry(w, y1 - y0).applyMatrix4(turned(along === 'z' ? at - out * 0.015 : mid, (y0 + y1) / 2, along === 'z' ? mid : at - out * 0.015, along === 'z' ? (out > 0 ? 1 : 3) : out > 0 ? 0 : 2)));
  }
  door(along: 'x' | 'z', at: number, out: number, mid: number, w: number, y: number) {
    const b = this.shut, l = mid - w / 2, r = mid + w / 2; this.box(b, GREEN, along, at, out, l, r, y, y + 2.09, -0.06, -0.01, 0.5); for (const [p, q, s, t] of [[l, l + 0.05, y, y + 2.09], [r - 0.05, r, y, y + 2.09], [l, r, y + 2.04, y + 2.09]]) this.box(b, 0xb9c2c6, along, at, out, p, q, s, t, -0.05, 0.03); this.box(b, 0xd5dadc, along, at, out, mid - 0.13, mid + 0.13, y + 1.09, y + 1.11, -0.01, 0.05, 0.3); this.box(b, 0xd5dadc, along, at, out, mid - 0.01, mid + 0.01, y + 0.97, y + 1.23, -0.01, 0.05, 0.3); this.box(b, DARK, along, at, out, l + 0.08, l + 0.12, y + 0.98, y + 1.12, -0.01, 0.01, 0.4);
  }
  /** `outer` is always there; `blind` while the rooms behind are not drawn. */
  finish() {
    const outer = new THREE.Group(), blind = new THREE.Group(), mesh = (g: THREE.BufferGeometry, m: THREE.Material, to: THREE.Group, cast = true) => { const o = new THREE.Mesh(g, m); o.castShadow = cast; o.receiveShadow = true; o.raycast = () => {}; to.add(o); };
    mesh(mergeGeometries(this.plates), PAINT, outer); if (this.any) mesh(this.frames.geometry(), bodyMaterial, outer); if (this.dark.length) mesh(mergeGeometries(this.dark), PANE, blind, false); try { mesh(this.shut.geometry(), bodyMaterial, blind); } catch { /* no doors in it */ } return { outer, blind };
  }
}
