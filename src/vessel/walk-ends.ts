// The two rooms at the ends of the ship as somebody sees them who walks there: the steering gear room at the stern and the bow thruster
// room, with the stairs that lead down to them from the open deck. The layout is that of core/walk-ship.ts. Metres.
import { breathe, inSteps, steps } from './lean';
import { REGIONS } from './soft-shade';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ROOMS } from '../core/rooms';
import { FloorMap, stampFlight, type Door } from '../core/walk';
import { AUX, BOW_DOOR, BOW_LOBBY, BOW_ROOM, BOW_TOWER, deckAt, flightsAt, HOLD, landingOf, landingsOf, holeOf, LOBBY_DOOR, ROPES, STEER, STEER_DOOR, STEER_TOWER, STEERING, THRUSTERS, TO_BOW, TO_TUNNELS, TUNNELS, Y, type Tower } from '../core/walk-ship';
import { bodyMaterial } from './equipment';
import { DeckLight, type Lamp, type Plans, type Space } from './indoor';
import { record } from './pipe-work';
import { Build, inScene, placeOf, turned } from './rooms';
import { steeringFittings } from './ship-fit';
import { hull } from './twin-island/ship';
import { buildAux, buildRopes } from './walk-aux';
import { buildHold } from './walk-hold';
import { BLUE, box3, DARK, doorLeaf, fill, floorSurface, FRAME, grating, lampArms, lampOn, lampSafe, PAINT, parts, platingOf, rails, RED, SEA, sheet, sheetWith, Signs, sizeOf, span, stair, stamp, STEEL, towerStairs, YELLOW, type Deck, type Leaf, type Put, type Thing, type V3 } from './walk-kit';

type Machine = { id: string; name: string; object: THREE.Object3D };
type Rect = [x0: number, x1: number, z0: number, z1: number];
type Models = Map<string, Awaited<ReturnType<typeof parts>>>;
/** Painted steel that has lost its shine: in these wide rooms a bright floor would hide the rest. */
const worn = (color: number) => { const m = floorSurface('steel', color).clone(); m.roughness = 0.95; m.color.setHex(0x73877c); return m; };
const sides = [-1, 1] as const, GREEN = { back: '#12733f', ink: '#ffffff' }, NAVY = { back: '#0f3050', ink: '#ffffff' }, WARN = { back: '#f1c21b' };

/** One of these rooms while it is put together. The cargo hold is one as well (see walk-hold.ts). */
export class Place {
  readonly b = new Build(); readonly under = new Build(); readonly group = new THREE.Group(); readonly things: Thing[] = []; readonly walls: THREE.Box3[] = []; readonly signs = new Signs(); readonly puts: Put[] = []; readonly doors: Deck['doors'] = []; readonly maps = new Map<number, FloorMap>();
  /** What belongs to it in the open air: the door of its covered stairs. */
  readonly outer = new THREE.Group(); readonly outside: Deck['doors'] = []; readonly leaves: Leaf[] = []; readonly outLeaves: Leaf[] = [];
  private floors = new Map<THREE.Material, THREE.BufferGeometry[]>(); private lamps: { at: V3; size: V3; safe: boolean }[] = []; private levels = new Map<number, number>();
  constructor(readonly n: number, private machines: Machine[], readonly models: Models) { record(this.b); }
  readonly lay = (m: THREE.Material, g: THREE.BufferGeometry) => { this.floors.set(m, [...this.floors.get(m) ?? [], g]); };
  readonly solid = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, color = PAINT) => { this.b.box(color, x0, x1, y0, y1, z0, z1, 0.7); this.walls.push(box3(x0, x1, y0, y1, z0, z1)); };
  thing(name: string, note: string, box: THREE.Box3, id = '') { this.things.push({ id, name, note, box, kind: 'item' }); }
  put(piece: string, m: THREE.Matrix4, name: string, note = '', id = '', kind: Thing['kind'] = 'item') { this.puts.push([piece, m]); const box = new THREE.Box3(); for (const p of this.models.get(piece)!) { p.geometry.computeBoundingBox(); box.union(p.geometry.boundingBox!); } this.things.push({ id, name, note, kind, box: box.applyMatrix4(m).expandByScalar(0.02) }); }
  /** A lamp at `at`; its light is worked out from the floor of its space. */
  lamp(at: V3, floor: number, power: number, safe = false, size: [number, number] = [1.4, 0.22], hang = 0): Lamp {
    const [x, y, z] = at; this.lamps.push({ at, size: [size[0], 0.09, size[1]], safe }); this.b.box(0xd9dcda, x - size[0] / 2 - 0.03, x + size[0] / 2 + 0.03, y + 0.045, y + 0.1, z - size[1] / 2 - 0.03, z + size[1] / 2 + 0.03); if (hang) for (const k of [-1, 1]) this.b.rod(STEEL, [x + k * size[0] * 0.35, y + 0.1, z], [x + k * size[0] * 0.35, y + hang, z], 0.012);
    return { kind: safe ? 'emergency' : 'main', at: [x, y - floor, z], half: [size[0] / 2, size[1] / 2], power };
  }
  /** Steel frame round a doorway. */
  frame(d: Door, y: number, out: Build, deep = 0.16) { const l = d.mid - d.width / 2, r = d.mid + d.width / 2, put = (a: number, c: number, y0: number, y1: number) => d.along === 'z' ? out.box(STEEL, d.at - deep / 2, d.at + deep / 2, y0, y1, a, c, 0.5) : out.box(STEEL, a, c, y0, y1, d.at - deep / 2, d.at + deep / 2, 0.5); put(l - 0.02, l + 0.045, y, y + 2.1); put(r - 0.045, r + 0.02, y, y + 2.1); put(l - 0.02, r + 0.02, y + 2.05, y + 2.1); }
  hit(d: Door, y: number) { return { door: d, box: d.along === 'z' ? box3(d.at - 0.12, d.at + 0.12, y, y + 2.1, d.mid - d.width / 2, d.mid + d.width / 2) : box3(d.mid - d.width / 2, d.mid + d.width / 2, y, y + 2.1, d.at - 0.12, d.at + 0.12) }; }
  /** A map of the floor `id` at the height `y`. */
  map(id: number, y: number, m: FloorMap, free: (readonly number[])[] = []) { for (const [p, q, r, s] of free) m.box(p, q, r, s, false); this.maps.set(id, m); this.levels.set(id, y); return m; }
  landings(t: Tower) { const [x0, x1, z0, z1] = holeOf(t); for (const { id, k, y } of landingsOf(t)) this.map(id, y, new FloorMap(x0 - 1.2, x1 + 1.5, z0 - 0.5, z1 + 0.5, 0.05, true), [landingOf(t, k)]); }
  /** Everything between knee and head stands in the way; then the lamps are lit and the parts joined. `shades`: floors that are darker below furniture. */
  async finish(rect: Rect, floor: number, spaces: Space[], shades: [FloorMap | undefined, number][], plans: Plans, door: Door, open: (m: FloorMap, id: number) => void = () => {}): Promise<Deck> {
    const { b, group, machines, maps, levels, puts, models } = this, deck = deckAt(door.along === 'z' ? door.at : door.mid), shape = await b.blocks(), toShip = inScene.clone().invert(), bands: [FloorMap, number, number][] = [...maps].map(([n, m]) => [m, levels.get(n)! + 0.3, levels.get(n)! + 1.76]); for (const [m, y] of shades) if (m) bands.push([m, y + 0.03, y + 0.6]);
    await breathe(); for (const { geometry } of shape) { stamp(bands, geometry, new THREE.Matrix4()); await breathe(); } for (const [piece, m] of puts) { for (const p of models.get(piece)!) stamp(bands, p.geometry, m); await breathe(); }
    await breathe(); for (const { object } of machines) { await breathe(); object.updateWorldMatrix(true, true); object.traverse((o) => { if (o instanceof THREE.Mesh && !o.userData.halo && (o.material as THREE.Material).opacity > 0.75) stamp(bands, o.geometry, toShip.clone().multiply(o.matrixWorld)); }); }
    await breathe(); for (const [n, m] of maps) { for (const f of flightsAt(n)) stampFlight(m, f, n); open(m, n); await inSteps(m.finishing()); await breathe(); } for (const [m] of shades) if (m) await inSteps(m.finishing()); await breathe();
    await breathe(); const light = await DeckLight.make(rect, floor, spaces, shades.map(([m]) => m), { ...plans, most: 28, dark: deck - 0.3 }), paint = light.of(bodyMaterial);
    await breathe(); for (const [m, list] of this.floors) group.add(new THREE.Mesh(mergeGeometries(list), m));
    await breathe(); for (const safe of [false, true]) { const own = this.lamps.filter((l) => l.safe === safe), m = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), safe ? lampSafe : lampOn, own.length); own.forEach((l, i) => m.setMatrixAt(i, new THREE.Matrix4().makeScale(...l.size).setPosition(...l.at))); m.frustumCulled = false; group.add(m); }
    await breathe(); for (const { at: p, size, safe } of this.lamps) this.thing(safe ? 'Emergency lights' : 'Lighting', '', box3(p[0] - size[0] / 2, p[0] + size[0] / 2, p[1] - 0.06, p[1] + 0.1, p[2] - size[2] / 2, p[2] + size[2] / 2), safe ? 'eLights' : 'lightsA');
    await breathe(); group.add(...shape, ...await this.under.blocks(), this.signs.mesh(light)); fill(group, puts, models); light.dress(group, true);
    await breathe(); for (const { door: d } of this.doors) if (d !== door) this.leaves.push(doorLeaf(d, levels.get(d.level)!, group, paint, maps.get(d.level)!));
    await breathe(); for (const m of machines) this.things.push({ id: m.id, name: m.name, kind: 'item', box: sizeOf(m.object).applyMatrix4(toShip) });
    // The door to the open air, its frame and its name
    await breathe(); const rim = new Build(), air = new Signs(8), o = door.at + door.into * 0.13; this.frame(door, deck, rim, 0.24); air.put(door.back!, door.along === 'z' ? [o, deck + 2.21, door.mid] : [door.mid, deck + 2.21, o], door.along === 'z' ? 1 : 0, Math.min(1.5, 0.3 + door.back!.length * 0.05), 0.16, { ...NAVY, deep: 0.13 });
    await breathe(); const m = new THREE.Mesh(rim.geometry(), bodyMaterial); m.castShadow = m.receiveShadow = true; this.outer.add(m, air.mesh()); this.outLeaves.push(doorLeaf(door, deck, this.outer, paint, [...maps.values()][0])); this.outside.push(this.hit(door, deck)); this.doors.push(this.hit(door, deck));
    return { n: this.n, group, light, leaves: this.leaves, walls: this.walls, things: this.things, doors: this.doors };
  }
}

export interface Ends { decks: Deck[]; maps: Map<number, FloorMap>; outer: THREE.Group[]; leaves: Leaf[]; doors: Deck['doors'] }
export async function buildEnds(steering: Machine[], thrusters: Machine[], forward: Machine[]): Promise<Ends> {
  const room = ROOMS.find((r) => r.id === 'r-thrusters')!, names = [...new Set(['work_bench', 'store_rack', 'lockers', 'fire_extinguisher', 'sound_powered_phone', 'lifejacket', 'rope_coil', ...room.items.map(([p]) => p)])], models: Models = new Map();
  await Promise.all([...names.map(async (p) => { models.set(p, await parts(p)); }), ...[...steering, ...thrusters, ...forward].map((m) => m.object.userData.load())]);
  const a = new Place(STEERING, steering, models), b = new Place(THRUSTERS, thrusters, models), c = new Place(HOLD, [], models), d = new Place(AUX, forward, models), e = new Place(ROPES, [], models), all = [a, b, c, d, e], decks: Deck[] = [];
  // One after another, so that the page answers in between
  for (const build of [() => stern(a), () => bow(b, room), () => buildHold(c), () => buildAux(d), () => buildRopes(e)]) { decks.push(await build()); await breathe(); }
  return { decks, maps: new Map(all.flatMap((q) => [...q.maps])), outer: all.map((q) => q.outer), leaves: all.flatMap((q) => q.outLeaves), doors: all.flatMap((q) => q.outside) };
}

// ---------------------------------------------------------------------------------------------------------------------
// The steering gear room
// ---------------------------------------------------------------------------------------------------------------------
async function stern(p: Place): Promise<Deck> {
  const { b, under, signs, solid, lay } = p, S = STEER, F = Y.steering, H = S.house, x0 = H.x0 + 0.08, x1 = H.x1 - 0.08, w = H.z - 0.08, shaft: Rect = [x0, 12.97, -w, w], hy = H.y1 - 0.08, top = STEER_TOWER.near;
  // Floor, walls with their stiffeners, and the deck above with its beams
  await breathe(); const steel = worn(0x9aa6a0); lay(steel, sheet(S.x0 - 0.1, 22, -S.z - 0.1, S.z + 0.1, F)); solid(S.x0 - 0.06, S.x0, F, S.roof, -S.z, S.z); solid(S.x1, 22, F, S.roof, -S.z, S.z); for (const d of sides) solid(S.x0 - 0.06, 22, F, S.roof, ...span(d, S.z, S.z + 0.06));
  await breathe(); for (let z = -16; z <= 16; z += 1.6) for (const [x, s] of [[S.x0, 1], [S.x1, -1]]) b.box(FRAME, Math.min(x, x + s * 0.16), Math.max(x, x + s * 0.16), F, S.roof, z - 0.05, z + 0.05, 0.7); for (const d of sides) for (let x = 2.6; x < 21.6; x += 2.4) b.box(FRAME, x - 0.05, x + 0.05, F, S.roof, ...span(d, S.z - 0.2, S.z), 0.7);
  await breathe(); under.add(PAINT, sheetWith([shaft], S.x0 - 0.1, 22, -S.z, S.z, S.roof, true), 0.8); p.walls.push(box3(S.x0, x0, S.roof, S.roof + 0.1, -S.z, S.z), box3(12.97, 22, S.roof, S.roof + 0.1, -S.z, S.z));
  await breathe(); for (let x = 2.6; x < 21.6; x += 2.4) { const cut = x > shaft[0] - 0.2 && x < shaft[1] + 0.2; for (const [z0, z1] of cut ? [[-S.z, -w], [w, S.z]] : [[-S.z, S.z]]) under.box(FRAME, x - 0.06, x + 0.06, S.roof - 0.4, S.roof, z0, z1, 0.7); } for (const z of [-13.6, -7, 7, 13.6]) under.box(FRAME, S.x0, S.x1, S.roof - 0.55, S.roof, z - 0.08, z + 0.08, 0.7);
  await breathe(); for (const [q, r, s, t] of [[x0 - 0.05, x0, -w, w], [12.97, 13.02, -w, w], [x0 - 0.05, 13.02, -w - 0.05, -w], [x0 - 0.05, 13.02, w, w + 0.05]]) under.box(FRAME, q, r, S.roof - 0.5, S.roof, s, t, 0.7);
  // The shaft of the stairs up to the open deck, and the inside of the little house over it
  await breathe(); for (const d of sides) { solid(x0, 12.97, S.roof, Y.main, ...span(d, w, w + 0.03)); solid(x0, x1, Y.main - 0.02, hy, ...span(d, w, w + 0.03)); } solid(x0 - 0.03, x0, S.roof, hy, -w, w); solid(12.97, 13, S.roof, Y.main - 0.1, -w, w); const gap = STEER_DOOR.width / 2; solid(x1, x1 + 0.03, Y.main, hy, -w, -gap); solid(x1, x1 + 0.03, Y.main, hy, gap, w); solid(x1, x1 + 0.03, Y.main + 2.08, hy, -gap, gap);
  await breathe(); for (let y = 26; y < 33; y += 2.4) for (const d of sides) b.box(FRAME, x0, 12.97, y - 0.04, y + 0.04, ...span(d, w - 0.05, w), 0.7); under.add(PAINT, sheet(x0, x1, -w, w, hy, true), 0.8); under.add(PAINT, sheet(top, x1, -w, w, Y.main - 0.1, true), 0.8);
  await breathe(); lay(steel, sheet(top, x1 + 0.1, -w, w, Y.main)); b.box(FRAME, top - 0.03, top, Y.main - 0.2, Y.main + 0.003, -w, w); towerStairs(b, lay, STEER_TOWER); rails(b, Y.main, [[top, -w + 0.05, top, -0.06]]);

  // Round each steering gear: rails, a warning on the floor, the end of its cable, and its name
  await breathe(); for (const m of sides) {
    await breathe(); const z = m * 10.4, r: Rect = [6.9, 12.5, z - 2.9, z + 2.9]; rails(b, F, [[r[0], r[2], r[1], r[2]], [r[0], r[3], r[1], r[3]], [r[0], r[2], r[0], r[3]], [r[1], r[2], r[1], r[3]]]);
    await breathe(); for (const [q, s, t, u] of [[r[0] - 0.35, r[0] - 0.25, r[2] - 0.35, r[3] + 0.35], [r[1] + 0.25, r[1] + 0.35, r[2] - 0.35, r[3] + 0.35], [r[0] - 0.35, r[1] + 0.35, r[2] - 0.35, r[2] - 0.25], [r[0] - 0.35, r[1] + 0.35, r[3] + 0.25, r[3] + 0.35]]) b.box(YELLOW, q, s, F, F + 0.004, t, u);
    await breathe(); signs.put(m > 0 ? 'Steering gear 1: starboard rudder' : 'Steering gear 2: port rudder', [r[1] + 0.05, F + 0.94, z], 1, 2.3, 0.26, { ...NAVY, deep: 0.05 }); signs.put('Moves without warning', [r[1] + 0.05, F + 0.58, z], 1, 1.2, 0.2, { ...WARN, deep: 0.05 });
    await breathe(); p.thing('Rudder stock', 'The shaft that turns the rudder below', box3(9.2, 10.2, F, F + 0.5, z - 0.5, z + 0.5), m > 0 ? 'steer1' : 'eSteer');
  }
  // The telephone to the bridge on its plate, and what is needed to steer from here
  await breathe(); for (const z of [-0.42, 0.42]) { b.box(STEEL, 16.05, 16.15, F, F + 2, z - 0.05, z + 0.05); b.box(STEEL, 15.65, 16.35, F, F + 0.05, z - 0.07, z + 0.07); } solid(16, 16.06, F + 0.5, F + 2, -0.5, 0.5, 0xd5dad9);
  await breathe(); p.put('sound_powered_phone', new THREE.Matrix4().compose(new THREE.Vector3(15.86, F + 1.25, 0), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), 1.5 * Math.PI), new THREE.Vector3(1.5, 1.5, 1.5)), 'Sound-powered phone', 'To the bridge, works without electricity', 'b-voice'); signs.put('To the bridge', [15.98, F + 1.86, 0], 3, 0.62, 0.13, NAVY); signs.put('If the bridge cannot steer:\ntake orders by this telephone', [15.98, F + 0.78, 0], 3, 0.86, 0.26, { size: 0.7, rows: 2 });
  // Workplace along the bulkhead
  await breathe(); p.put('work_bench', turned(21.7, F + 0.02, -4, 3), 'Work bench', 'For repairs on the steering gear'); p.put('store_rack', turned(21.7, F + 0.02, 5, 3), 'Spare parts', 'Seals, bolts and tools for the steering gear'); p.put('store_rack', turned(21.7, F + 0.02, 7.2, 3), 'Spare parts', 'Seals, bolts and tools for the steering gear'); p.put('lockers', turned(1.2, F + 0.02, 3.4, 1), 'Lockers', 'Work clothes and gloves');
  await breathe(); for (const [x, z, t] of [[21.66, 1.6, 3], [1.1, -2.4, 1]]) p.put('fire_extinguisher', turned(x, F + 0.45, z, t), 'Extinguisher', '', 's-extinguisher');
  await breathe(); signs.put('AFT PEAK BULKHEAD', [S.x1 - 0.17, F + 3.7, 0], 3, 3.2, 0.42); signs.put('STARBOARD', [11, F + 3.7, S.z - 0.21], 2, 2.6, 0.42, { deep: 0.22 }); signs.put('PORT', [11, F + 3.7, -S.z + 0.21], 0, 1.3, 0.42, { deep: 0.22 }); signs.put('Way out: open deck', [12.92, F + 2.5, 0], 1, 1.5, 0.24, GREEN); b.box(DARK, 12.86, 12.915, F + 2.38, F + 2.62, -0.75, 0.75); for (const z of [-0.6, 0.6]) b.rod(STEEL, [12.89, F + 2.6, z], [12.89, F + 4.95, z], 0.015); signs.put('Steering gear room', [x1 - 0.015, Y.main + 2.2, 0], 3, 0.92, 0.1, GREEN);
  // Pipes under the deck above, and the cables' way through it
  await breathe(); for (const d of sides) { for (const [z, r, c] of [[15.6, 0.09, RED], [15.2, 0.12, SEA], [14.9, 0.07, BLUE]] as const) { b.rod(c, [S.x0, 23.4, d * z], [S.x1, 23.4, d * z], r); for (let x = 3.8; x < 21; x += 4.8) b.rod(0x9aa3a5, [x, 23.4, d * z], [x + 0.08, 23.4, d * z], r + 0.04); } p.thing('Pipes', 'Red fire water, green sea water, blue fresh water', box3(S.x0, S.x1, 23.2, 23.6, d * 14.8, d * 15.8)); }

  await breathe(); for (const f of await steps(steeringFittings(b))) p.thing(f.name, f.note, f.box);
  await breathe(); const spots: [number, number][] = [[5, 4.2], [5, 14.4], [9.7, 6.6], [9.7, 10.4], [9.7, 14.6], [15.6, 3], [15.6, 9], [15.6, 14.4], [19.4, 5.6], [19.4, 12]], low = sides.flatMap((d) => spots.map(([x, z], i) => p.lamp([x, 23.35, d * z], F, 14, (i + (d > 0 ? 0 : 2)) % 3 === 1, [1.4, 0.22], 0.96)));
  await breathe(); const up = [[7.95, 25], [12.6, 27.5], [7.95, 30]].map(([x, y], i) => p.lamp([x, y, 0], S.roof, 1.8, i === 1, [0.2, 1])); [H.x0, H.x1, H.x0].forEach((x, i) => lampArms(p.b, [[7.95, 25, 0], [12.6, 27.5, 0], [7.95, 30, 0]][i] as V3, [0.2, 1], { x })); up.push(p.lamp([10.4, hy - 0.08, 0], S.roof, 2.4, true, [0.9, 0.18]));
  await breathe(); const spaces: Space[] = [{ box: [S.x0 - 0.2, 22.2, -S.z - 0.2, S.z + 0.2], walls: [S.x0, S.x1, -S.z, S.z], height: S.roof - F, floor: 0x86968c, lamps: low, plans: [0, 0], ambient: 0.85 }, { box: [H.x0, H.x1 - 0.02, -H.z, H.z], y: S.roof, height: hy - S.roof, floor: 0x86968c, lamps: up, plans: [1, 1], ambient: 1.3 }];
  await breathe(); p.map(STEERING, F, new FloorMap(S.x0, S.x1, -S.z, S.z)); p.landings(STEER_TOWER); const shade = new FloorMap(S.x0, S.x1, -S.z, S.z, 0.1);
  return p.finish([0.6, 22.4, -17, 17], F, spaces, [[shade, F], [undefined, 0]], { tops: [S.roof - 0.02], cell: 0.05, wear: 0.35, region: REGIONS.steering }, STEER_DOOR);
}

// ---------------------------------------------------------------------------------------------------------------------
// The bow thruster room, the stairs above it, and the lobby
// ---------------------------------------------------------------------------------------------------------------------
/** Wider to each side than the ship is there. */
const WIDE = 24;
async function bow(p: Place, room: (typeof ROOMS)[number]): Promise<Deck> {
  const { b, under, signs, solid, lay } = p, B = BOW_ROOM, F = Y.thrusters, L = Y.tunnels, G = Y.lobby, T = B.trunk, O = B.lobby, H = B.house, steel = worn(0x9aa6a0), side = (x: number, y: number) => Math.max(0.6, hull.halfBreadth(x, y) - 0.5), xs: number[] = []; for (let x = B.x0 - 0.1; x < 362; x += 1.3) xs.push(x); xs.push(362);
  // The ship's side on both floors, with its frames, and the bulkheads at both ends
  await breathe(); const low = [L, 4, 5.5, 7, F - 0.1], high = [F, 10, 12, B.roof];
  await breathe(); for (const d of sides) for (const ys of [low, high]) { b.add(PAINT, platingOf(d, xs, ys, side), 0.75); for (let x = 337.6; x < 361.6; x += 2.6) for (let j = 1; j < ys.length; j++) b.bar(FRAME, [x, ys[j - 1], d * (side(x, ys[j - 1]) - 0.12)], [x, ys[j], d * (side(x, ys[j]) - 0.12)], 0.28, 0.09, [0, 0, d], 0.7); for (const y of ys.slice(1, -1)) for (let i = 1; i < xs.length; i++) b.bar(FRAME, [xs[i - 1], y, d * (side(xs[i - 1], y) - 0.05)], [xs[i], y, d * (side(xs[i], y) - 0.05)], 0.12, 0.05, [0, 1, 0], 0.7); }
  await breathe(); for (const [x, s] of [[B.x0, -1], [B.x1, 1]]) { solid(Math.min(x, x + s * 0.1), Math.max(x, x + s * 0.1), L, B.roof, -WIDE, WIDE); for (let z = -20.8; z <= 20.8; z += 1.6) for (const [y0, y1] of [[L, F - 0.1], [F, B.roof]]) if (Math.abs(z) < side(x, y1)) b.box(FRAME, Math.min(x, x - s * 0.16), Math.max(x, x - s * 0.16), y0, y1, z - 0.05, z + 0.05, 0.7); }
  // Floors: below the tunnels, and beside the motors, where gratings let one look down
  await breathe(); const down: Rect = [TO_TUNNELS.to, TO_TUNNELS.from, TO_TUNNELS.mid - 0.5, TO_TUNNELS.mid + 0.5], grates: Rect[] = [[343.9, 347.6, -5, 5], [336.8, 340, -4, 4]], bed = B.tunnels.map((x): Rect => [x - 1.7, x + 0.75, -0.8, 0.85]);
  await breathe(); lay(steel, sheet(B.x0 - 0.1, 362, -14, 14, L)); lay(steel, sheetWith([down, ...grates, ...bed], B.x0 - 0.1, 362, -19, 19, F)); for (const g of grates) grating(b, lay, g, F); under.add(PAINT, sheetWith([down, ...grates, ...bed], B.x0 - 0.1, 362, -19, 19, F - 0.09, true), 0.8); p.walls.push(box3(B.x0, down[0], F - 0.1, F - 0.02, -19, 19), box3(down[1], 362, F - 0.1, F - 0.02, -19, 19), box3(down[0], down[1], F - 0.1, F - 0.02, -19, down[2]));
  await breathe(); for (const r of [down, ...bed]) for (const [q, s, t, u] of [[r[0] - 0.05, r[0], r[2] - 0.05, r[3] + 0.05], [r[1], r[1] + 0.05, r[2] - 0.05, r[3] + 0.05], [r[0], r[1], r[2] - 0.05, r[2]], [r[0], r[1], r[3], r[3] + 0.05]]) b.box(FRAME, q, s, F - 0.3, F + 0.06, t, u, 0.7);
  await breathe(); for (const x of [337.6, 340.2, 344.2, 347.4, 351.6, 354.2, 356.8, 359.4]) { const inHole = x > down[0] - 0.2 && x < down[1] + 0.2, z = side(x, F - 0.3); for (const [z0, z1] of inHole ? [[-z, down[2]], [down[3], z]] : [[-z, z]]) under.box(FRAME, x - 0.06, x + 0.06, F - 0.42, F - 0.09, z0, z1, 0.7); }
  await breathe(); stair(b, TO_TUNNELS); rails(b, F, [[down[0], down[2] - 0.04, down[1] + 0.04, down[2] - 0.04], [down[0], down[3] + 0.04, down[1] + 0.04, down[3] + 0.04], [down[1] + 0.04, down[2] - 0.04, down[1] + 0.04, down[3] + 0.04]]);
  // Ceiling with its beams, open where the stairs come down
  await breathe(); const shaft: Rect = [T.x0 + 0.05, B.x1, -T.z + 0.07, T.z - 0.07], w = T.z - 0.07; under.add(PAINT, sheetWith([shaft], B.x0 - 0.1, 362, -WIDE, WIDE, B.roof, true), 0.8); p.walls.push(box3(B.x0, shaft[0], B.roof, B.roof + 0.1, -WIDE, WIDE)); for (let x = 337.6; x < 361.6; x += 2.6) for (const [z0, z1] of x > shaft[0] - 0.2 ? [[-WIDE, -w], [w, WIDE]] : [[-WIDE, WIDE]]) under.box(FRAME, x - 0.06, x + 0.06, B.roof - 0.4, B.roof, z0, z1, 0.7); for (const [q, s, t, u] of [[shaft[0] - 0.05, shaft[0], -w - 0.05, w + 0.05], [shaft[0], 362, -w - 0.05, -w], [shaft[0], 362, w, w + 0.05]]) under.box(FRAME, q, s, B.roof - 0.5, B.roof, t, u, 0.7);
  // The thruster tunnels from side to side, on their stools, with a cover for people who look after the propeller
  await breathe(); B.tunnels.forEach((x, i) => {
    const y = B.tunnelY, r = B.tunnelR + 0.03, z = side(x, y) + 0.2, name = `Bow thruster ${i + 1}`; b.add(0xb9c4c6, new THREE.CylinderGeometry(r, r, z * 2, 40, 1, true).rotateX(Math.PI / 2).translate(x, y, 0), 0.5); for (let k = -5; k <= 5; k++) if (Math.abs(k * 2.4) < z) b.add(FRAME, new THREE.CylinderGeometry(r + 0.05, r + 0.05, 0.06, 40, 1).rotateX(Math.PI / 2).translate(x, y, k * 2.4), 0.6);
    for (const d of sides) for (const at of [3.2, 6.4]) b.box(FRAME, x - 0.9, x + 0.9, L, y - 0.95, ...span(d, at, at + 0.12), 0.7); b.add(0x8d9999, new THREE.CylinderGeometry(0.42, 0.42, 0.1, 24).rotateZ(1.05).translate(x - (r + 0.03) * Math.sin(1.05), y - (r + 0.03) * Math.cos(1.05), 1.2), 0.5);
    signs.put(name, [x - r - 0.12, y + 0.1, -2.4], 3, 1.5, 0.26, { ...NAVY, deep: 0.14 }); signs.put(name, [x + r + 0.12, y + 0.1, -2.4], 1, 1.5, 0.26, { ...NAVY, deep: 0.14 }); p.thing(`${name}, tunnel`, 'The propeller turns inside; the sea runs through', box3(x - r, x + r, y - r, y + r, -z, z), i ? 'bow2' : 'bow');
    // Rails round the motor, whose cable comes down from above
    const [q, s, t, u] = [x - 2.15, x + 1.4, i ? -1.35 : -4.9, i ? 4.9 : 1.35]; rails(b, F, [[q, t, s, t], [q, u, s, u], [q, t, q, u], [s, t, s, u]]); signs.put(name, [q - 0.04, F + 0.94, 0], 3, 1.4, 0.26, { ...NAVY, deep: 0.04 }); signs.put('Danger: high voltage', [q - 0.04, F + 0.58, 0], 3, 1.1, 0.2, { ...WARN, deep: 0.04 }); signs.put(name, [s + 0.04, F + 0.94, 0], 1, 1.4, 0.26, { ...NAVY, deep: 0.04 }); signs.put('Danger: high voltage', [s + 0.04, F + 0.58, 0], 1, 1.1, 0.2, { ...WARN, deep: 0.04 });
  });
  // The stairs in their shaft, from the motors up to the lobby
  await breathe(); for (const d of sides) { solid(shaft[0], 362, B.roof, T.roof, ...span(d, w, w + 0.05)); for (let y = 16; y < T.roof; y += 2.4) b.box(FRAME, shaft[0], B.x1, y - 0.04, y + 0.04, ...span(d, w - 0.05, w), 0.7); } solid(shaft[0] - 0.05, shaft[0], B.roof, T.roof, -w, w); under.add(PAINT, sheet(shaft[0], 362, -w, w, T.roof, true), 0.8);
  await breathe(); const gap = LOBBY_DOOR.width / 2; solid(B.x1, 362, B.roof, G, -w, w); solid(B.x1, O.x0, G, O.roof, O.z0, -gap); solid(B.x1, O.x0, G, O.roof, gap, O.z1); solid(B.x1, O.x0, G + 2.08, O.roof, -gap, gap); towerStairs(b, lay, BOW_TOWER); lay(steel, sheet(BOW_TOWER.near, O.x0, -w, w, G)); b.box(FRAME, BOW_TOWER.near - 0.03, BOW_TOWER.near, G - 0.2, G + 0.003, -w, w); under.add(PAINT, sheet(BOW_TOWER.near, B.x1, -w, w, G - 0.1, true), 0.8); rails(b, G, [[BOW_TOWER.near, -w + 0.05, BOW_TOWER.near, -0.06]]);
  // The lobby, and the straight stairs up to the little house on deck
  await breathe(); const hx0 = H.x0 + 0.06, hx1 = H.x1 - 0.07, hz0 = H.z0 + 0.07, hz1 = H.z1 - 0.07, hy = H.y1 - 0.08; lay(steel, sheet(O.x0, O.x1, O.z0, O.z1, G)); solid(O.x1, O.x1 + 0.05, G, O.roof, O.z0, O.z1); solid(O.x0, O.x1, G, O.roof, O.z0 - 0.05, O.z0); solid(O.x0, O.x1, G, Y.main - 0.1, O.z1, O.z1 + 0.05);
  await breathe(); under.add(PAINT, sheetWith([[hx0, O.x1, hz0, O.z1]], O.x0, O.x1, O.z0, O.z1, O.roof, true), 0.8); for (let z = O.z0 + 1; z < O.z1; z += 1.6) { b.box(FRAME, O.x1 - 0.14, O.x1, G, O.roof, z - 0.05, z + 0.05, 0.7); under.box(FRAME, O.x0, hx0, O.roof - 0.2, O.roof, z - 0.05, z + 0.05, 0.7); }
  await breathe(); solid(hx0 - 0.03, hx0, O.roof, hy, hz0, hz1); solid(hx1, hx1 + 0.03, O.roof, hy, hz0, hz1); solid(hx0, hx1, O.roof, hy, hz0 - 0.03, hz0); { const c = B.mid, g = BOW_DOOR.width / 2; solid(hx0, c - g, Y.main, hy, hz1, hz1 + 0.03); solid(c + g, hx1, Y.main, hy, hz1, hz1 + 0.03); solid(c - g, c + g, Y.main + 2.08, hy, hz1, hz1 + 0.03); } under.add(PAINT, sheet(hx0, hx1, hz0, hz1, hy, true), 0.8);
  await breathe(); stair(b, TO_BOW); lay(steel, sheet(hx0, hx1, TO_BOW.to, hz1 + 0.1, Y.main)); b.box(FRAME, hx0, hx1, Y.main - 0.2, Y.main + 0.003, TO_BOW.to - 0.03, TO_BOW.to); p.frame(LOBBY_DOOR, G, b, 0.22); p.doors.push(p.hit(LOBBY_DOOR, G));
  await breathe(); for (const [s, name] of [[-1, LOBBY_DOOR.name], [1, LOBBY_DOOR.back!]] as const) signs.put(name, [362 + s * 0.12, G + 2.24, 0], s > 0 ? 1 : 3, 1.05, 0.17); signs.put('Up: open deck', [O.x1 - 0.16, G + 1.7, -4.5], 3, 0.9, 0.2, GREEN); signs.put('COLLISION BULKHEAD', [O.x1 - 0.16, G + 3.3, -2.6], 3, 2.4, 0.34); signs.put('No door leads through this wall.\nIf the bow is hit, the sea stops here', [O.x1 - 0.16, G + 2.86, -2.6], 3, 1.9, 0.38, { size: 0.72, rows: 2 }); signs.put('Bow thruster room', [B.mid, Y.main + 2.2, hz1 - 0.015], 2, 0.86, 0.1, GREEN);
  // What stands and hangs in the room
  await breathe(); for (const put of room.items) p.put(put[0], placeOf(room, put, L + 0.02), room.name, '', room.id, 'room'); p.put('lockers', turned(337, F + 0.02, 7.4, 1), 'Lockers', 'Work clothes and gloves'); p.put('store_rack', turned(337, F + 0.02, -7.4, 1), 'Spare parts', 'Seals, bearings and tools for the thrusters');
  await breathe(); for (const [x, y, z, t] of [[361.8, F, 2.4, 3], [336.2, F, 5.4, 1], [336.2, L, -3, 1]]) p.put('fire_extinguisher', turned(x, y + 0.45, z, t), 'Extinguisher', '', 's-extinguisher');
  await breathe(); signs.put('STARBOARD', [354.4, F + 3.2, side(354.4, F + 3.2) - 0.36], 2, 2.6, 0.42); signs.put('PORT', [354.4, F + 3.2, -side(354.4, F + 3.2) + 0.36], 0, 1.3, 0.42); signs.put('BOW THRUSTER ROOM', [B.x0 + 0.17, F + 3.6, 0], 1, 3.4, 0.42); signs.put('Way out: open deck', [356.36, F + 2.6, 0], 3, 1.5, 0.24, GREEN); b.box(DARK, 356.365, 356.42, F + 2.48, F + 2.72, -0.75, 0.75); for (const z of [-0.6, 0.6]) b.rod(STEEL, [356.39, F + 2.7, z], [356.39, F + 3.1, z], 0.015); signs.put('Down: below the tunnels', [down[0] - 0.02, F + 0.94, down[2] - 0.55], 3, 1, 0.2, { ...NAVY, deep: 0.02 }); b.rod(STEEL, [down[0], F, down[2] - 1], [down[0], F + 1.04, down[2] - 1], 0.02); signs.put('Up: motors and way out', [357.4, L + 2.3, 4.6], 1, 1.3, 0.22, { ...GREEN, deep: 0.02 }); for (const z of [4.05, 5.15]) b.rod(STEEL, [357.38, L, z], [357.38, L + 2.41, z], 0.02);
  await breathe(); for (const d of sides) { for (const [z, r, c] of [[4.4, 0.14, SEA], [4.8, 0.09, RED]] as const) b.rod(c, [B.x0, F - 0.65, d * z], [B.x1, F - 0.65, d * z], r); } p.thing('Pipes', 'Green ballast water, red fire water', box3(B.x0, B.x1, F - 0.9, F - 0.5, -5, -4.2)); p.thing('Pipes', 'Green ballast water, red fire water', box3(B.x0, B.x1, F - 0.9, F - 0.5, 4.2, 5));

  await breathe(); const spots: [number, number][] = [[338.6, 8], [338.4, 2.6], [345.8, 3], [345.8, 10], [353.4, 6.6], [353.4, 1.6], [359.2, 4.6], [342, 13]], motor = sides.flatMap((d) => spots.map(([x, z], i) => p.lamp([x, 13.05, d * z], F, 12, (i + (d > 0 ? 0 : 1)) % 3 === 2, [1.4, 0.22], 0.87)));
  await breathe(); const deep = sides.flatMap((d) => ([[338.4, 5], [345.8, 5.6], [345.8, 1.8], [353.4, 2.2], [359.2, 2]] as [number, number][]).map(([x, z], i) => p.lamp([x, F - 0.5, d * z], L, 11, i === (d > 0 ? 2 : 3), [1.4, 0.22], 0.41)));
  await breathe(); const up = [[356.65, 16.9], [361.4, 20], [356.65, 23.2]].map(([x, y], i) => p.lamp([x, y, 0], B.roof, 1.8, i === 1, [0.2, 1])); [356.3, 361.95, 356.3].forEach((x, i) => lampArms(p.b, [[356.65, 16.9, 0], [361.4, 20, 0], [356.65, 23.2, 0]][i] as V3, [0.2, 1], { x })); up.push(p.lamp([359.6, T.roof - 0.1, 0], B.roof, 2.6, true, [0.9, 0.18]));
  await breathe(); const hall = [p.lamp([363.8, O.roof - 0.12, -3.4], G, 8, false, [1.2, 0.22]), p.lamp([363.8, O.roof - 0.12, 1.6], G, 8, true, [1.2, 0.22]), p.lamp([B.mid, hy - 0.08, 2.4], G, 9, true, [0.18, 0.9])];
  await breathe(); const spaces: Space[] = [{ box: [B.x0 - 0.2, 362.2, -WIDE, WIDE], walls: [B.x0, B.x1, -12, 12], y: L, height: F - L - 0.1, floor: 0x86968c, lamps: deep, plans: [0, 0], ambient: 1.1 }, { box: [B.x0 - 0.2, 362.2, -WIDE, WIDE], walls: [B.x0, B.x1, -17, 17], y: F, height: B.roof - F, floor: 0x86968c, lamps: motor, plans: [1, 1], ambient: 1 },
    { box: [T.x0, 362, -T.z, T.z], y: B.roof, height: T.roof - B.roof, floor: 0x86968c, lamps: up, plans: [2, 2], ambient: 1.3 }, { box: [362, 367.14, -5.4, 4.78], walls: [O.x0, O.x1, O.z0, 4.74], y: G, height: 8.4, floor: 0x86968c, lamps: hall, plans: [2, 2], ambient: 1.1 }];
  // Free floor, no further than the frames along the ship's side
  await breathe(); const shades: FloorMap[] = []; for (const [id, y] of [[THRUSTERS, F], [TUNNELS, L]] as const) for (const cell of [0.05, 0.1]) { const m = new FloorMap(B.x0, B.x1, -19, 19, cell); for (let x: number = B.x0; x < B.x1 + 0.3; x += 0.4) for (const d of sides) m.box(x, x + 0.4, ...span(d, Math.min(side(x, y + 0.4), side(x + 0.4, y + 0.4)) - 0.34, 20)); if (cell < 0.1) { p.map(id, y, m); if (id === THRUSTERS) m.box(...down); } else shades.unshift(m); }
  await breathe(); p.landings(BOW_TOWER); p.map(BOW_LOBBY, G, new FloorMap(357.6, 367.2, -5.4, 4, 0.05, true), [[BOW_TOWER.near + 0.02, B.x1, -w + 0.05, w - 0.05], [B.x1 - 0.2, O.x0 + 0.3, -gap, gap], [O.x0, O.x1, O.z0, O.z1]]);
  return p.finish([B.x0 - 0.3, 367.2, -WIDE, WIDE], L, spaces, [[shades[0], L], [shades[1], F], [undefined, 0]], { tops: [F - 0.12, B.roof - 0.02], cell: 0.05, wear: 0.35, region: REGIONS.thrusters }, BOW_DOOR, (m, id) => { if (id === BOW_LOBBY) m.box(361.5, 362.5, -gap, gap, false); });
}
