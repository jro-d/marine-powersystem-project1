// Pictures of the three emergency scenes: the fire, the people, the hose, the gas, the lifeboat and the water in a hold (see core/drill.ts). Metres.
import * as THREE from 'three';
import { CREW, drill, type DrillPlace } from '../core/drill';
import { CORE, floorOf, SIDE, X } from '../core/rooms';
import { bodyGeometry, bodyMaterial, loadBody } from './equipment';
import { seafarer, type Pose } from './twin-island/deck-life';
import { DEPTH as D, DRAUGHT as T, M, mx, ux, uy } from './twin-island/frame';
import { BOAT_DECK } from './twin-island/islands';
import { BOX, tierAt } from './twin-island/holds';
import { HOLDS, hull, toScene } from './twin-island/ship';
import { GENERAL_ARRANGEMENT as GA } from './vessel-layout';

type P3 = THREE.Vector3Tuple;
const UP = new THREE.Vector3(0, 1, 0), TANK = 2.3, FIRE: P3 = [113.4, TANK, -19.4], HYDRANT: P3 = [104.1, TANK + 0.9, -16.2], NOZZLE: P3 = [109.05, TANK + 1.13, -16.9];
const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number) => new THREE.Box3(new THREE.Vector3(ux(x0), uy(y0), z0 / M), new THREE.Vector3(ux(x1), uy(y1), z1 / M));
const smooth = (t: number) => t * t * (3 - 2 * t), clamp = (t: number) => Math.max(0, Math.min(1, t));
/** Where the head of the davit has carried the boat, sideways from where it is stowed, and how high its arm is there. */
const FOOT = -1.95, HEAD: [number, number] = [4.95, 1.83], ROLL = 2.7, TILT = 0.88, HOOK = 3.72;
/** The boat floats with about a metre of its hull under water. */
const AFLOAT = T - 1.95 - BOAT_DECK.y;
const SUITS = [0xe0561c, 0x1f3f66], SKINS = [0xb97f5c, 0x8d5a3c], HELMETS = [0xf3f5f4, 0xf0b91e];

/** One kind of figure, drawn many times. */
class Figures {
  readonly mesh: THREE.InstancedMesh; private n = 0;
  constructor(geometry: THREE.BufferGeometry, count: number, group: THREE.Group) { this.mesh = new THREE.InstancedMesh(geometry, bodyMaterial, count); this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.frustumCulled = false; this.mesh.raycast = () => {}; group.add(this.mesh); }
  clear() { this.n = 0; }
  add(m: THREE.Matrix4) { if (this.n < this.mesh.instanceMatrix.count) this.mesh.setMatrixAt(this.n++, m); }
  flush() { this.mesh.count = this.n; this.mesh.visible = this.n > 0; this.mesh.instanceMatrix.needsUpdate = true; }
}
/** Round puffs: flames, smoke, gas, drops of water. */
class Puffs {
  readonly mesh: THREE.InstancedMesh; private seeds: number[][]; private m = new THREE.Matrix4(); private c = new THREE.Color();
  constructor(readonly count: number, material: THREE.Material, group: THREE.Group, order: number) { this.mesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 2), material, count); this.mesh.frustumCulled = false; this.mesh.raycast = () => {}; this.mesh.renderOrder = order; this.seeds = Array.from({ length: count }, (_, i) => [1, 2, 3, 4].map((k) => { const v = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return v - Math.floor(v); })); group.add(this.mesh); }
  draw(shown: boolean, fn: (seed: number[], i: number, c: THREE.Color) => [number, number, number, number, number?]) {
    this.mesh.visible = shown; if (!shown) return;
    for (let i = 0; i < this.count; i++) { const [x, y, z, r, tall = 1] = fn(this.seeds[i], i, this.c); this.mesh.setMatrixAt(i, this.m.makeScale(r, r * tall, r).setPosition(x, y, z)); this.mesh.setColorAt(i, this.c); }
    this.mesh.instanceMatrix.needsUpdate = true; if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
}

const HOLD = HOLDS.find((h) => h.no === 3)!, ROW = BOX.row, LOW = tierAt(0) - 0.3;
/** The hole: below the water, through the outer and the inner side of the ship. */
const HOLE = { x: (HOLD.x0 + HOLD.x1) / 2, y: 14, z: HOLD.bays[0].pairs[4] * ROW + 0.14 };

export class DrillView {
  private flooded = new THREE.Group(); private hole = new THREE.Group(); private layers: { mesh: THREE.Mesh; y0: number; y1: number; w: number }[] = []; private surface!: THREE.Mesh<THREE.PlaneGeometry>; private jet!: Puffs;
  readonly group = new THREE.Group();
  readonly frames = new Map<string, THREE.Box3>(); readonly sides = new Map<string, P3>();
  readonly ready: Promise<unknown>;
  /** The boats and rafts of the ship itself give way to those drawn here. */
  boatsReady = false;
  private time = 0;
  private people = new Map<string, Figures>(); private fighters?: Figures;
  private flames: Puffs; private smoke: Puffs; private gas: Puffs; private water: Puffs; private glow = new THREE.PointLight(0xff8a2a, 0, 14, 1.4);
  private shutters: THREE.Mesh[] = []; private boat = new THREE.Group(); private arms = new THREE.Group(); private falls: THREE.Mesh[] = []; private boats = new THREE.Group(); private hose: THREE.Mesh; private wake: Puffs;
  constructor() {
    this.group.name = 'Drill';
    const place = (id: DrillPlace, b: THREE.Box3, side: P3) => { this.frames.set(id, b); this.sides.set(id, side); };
    place('drill-fire', box(105.5, 117.5, TANK, 7.5, -22, -14.5), [0.12, 0.42, 1]); place('drill-room', box(90, 125, TANK, 13, -22, 2), [0.2, 0.5, 1]);
    place('drill-corridor', box(X.corridorAft, X.corridorFore, floorOf('5'), floorOf('5') + 2.3, 0.5, 8), [0.4, 1.1, 0.45]); place('drill-muster', box(285.6, 292.4, D, D + 2.4, 13.4, 23.6), [0.02, 0.5, 1]);
    place('drill-platform', box(271.5, 279, BOAT_DECK.y, BOAT_DECK.y + 4.4, 23.8, 28), [-1, 0.5, 0.42]); place('drill-boat', box(270, 285, BOAT_DECK.y - 2, BOAT_DECK.y + 7, 23, 36), [0.8, 0.3, 0.8]);
    place('drill-side', box(262, 296, T - 1, BOAT_DECK.y + 7, 24, 42), [0.75, 0.22, 1]); place('drill-water', box(270, 300, T - 1, T + 9, 28, 46), [0.6, 0.4, 1]);
    const { minX, maxX, halfWidth } = GA.casing, cx = (mx(minX) + mx(maxX)) / 2, side = halfWidth * M; place('drill-vents', box(cx - 5, cx + 6, D + 1, D + 20, side - 2, side + 1), [-0.4, 0.3, 1]);

    place('drill-hold', box(HOLD.x0 - 1, HOLD.x1 + 1, -4, 23, 14, 30), [0.34, 0.8, 1]); place('drill-parts', box(185, 325, -8, D, -31, 31), [0.3, 0.32, 1]);
    const flame = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.82, depthWrite: false, toneMapped: false }), dark = new THREE.MeshLambertMaterial({ transparent: true, opacity: 0.16, depthWrite: false }), white = new THREE.MeshLambertMaterial({ transparent: true, opacity: 0.14, depthWrite: false }), drops = new THREE.MeshBasicMaterial({ color: 0xd9f1fb, transparent: true, opacity: 0.8, depthWrite: false });
    this.smoke = new Puffs(150, dark, this.group, 20); this.gas = new Puffs(240, white, this.group, 21); this.flames = new Puffs(90, flame, this.group, 22); this.water = new Puffs(120, drops, this.group, 23); this.wake = new Puffs(60, drops, this.group, 23);
    this.glow.position.set(...FIRE).y += 2; this.glow.visible = false; this.group.add(this.glow);
    // From the hydrant along the floor, and up to the hands
    const line = new THREE.CatmullRomCurve3([HYDRANT, [104.6, TANK + 0.3, -15.6], [105.4, TANK + 0.06, -14.8], [106.6, TANK + 0.06, -15.6], [107.3, TANK + 0.7, -16.2], [107.9, TANK + 1.12, -16.4], NOZZLE].map((p) => new THREE.Vector3(...p as P3)), false, 'centripetal');
    this.hose = new THREE.Mesh(bodyGeometry(new THREE.TubeGeometry(line, 60, 0.035, 8), 0xe8dcc0, 0.9), bodyMaterial); this.group.add(this.hose);
    for (const [x, y, w, h] of [[cx + 0.6, D + 11, 8, 4], [cx + 0.6, D + 17.4, 8, 3], [cx - 1.4, D + 4.3, 3.4, 2.6]]) { const m = new THREE.Mesh(bodyGeometry(new THREE.BoxGeometry(w + 0.1, h + 0.1, 0.08).translate(0, -(h + 0.1) / 2, 0), 0xc4452f, 0.6), bodyMaterial); m.position.set(x, y + (h + 0.1) / 2, side + 0.27); this.shutters.push(m); this.group.add(m); }
    this.floodIn();
    this.ready = Promise.all([this.loadBoats(), this.loadPeople()]);
    toScene(this.group); this.group.traverse((o) => { o.raycast = () => {}; });
  }
  /** One in two wears blue, and has a yellow helmet. */
  private async loadPeople() {
    const poses: Pose[] = ['stand', 'stepA', 'stepB']; for (const [i, suit] of SUITS.entries()) for (const jacket of [0, 1]) for (const pose of poses) this.people.set(`${i}${jacket}${pose}`, new Figures(await seafarer(pose, suit, HELMETS[i], SKINS[i], jacket ? 'lifejacket' : undefined), CREW, this.group));
    this.fighters = new Figures(await seafarer('hose', 0x232a3d, 0xf4d03f, 0xb97f5c, 'air'), 2, this.group);
  }
  private async loadBoats() {
    const [boat, davit, raft] = await Promise.all(['lifeboat_only', 'davit_only', 'liferaft'].map(loadBody)), solid = (g: THREE.BufferGeometry, to: THREE.Object3D) => { const m = new THREE.Mesh(g, bodyMaterial); m.castShadow = m.receiveShadow = true; m.raycast = () => {}; to.add(m); return m; };
    // What stands above the cradle rolls out and tips over; the rails, the cradle and the winch stay
    const [low, high] = split(davit, (y0, y1) => y1 > 1.5 || y0 > 1.5), { x, y, z } = BOAT_DECK;
    const port = new THREE.Group(), star = new THREE.Group(); port.rotation.y = Math.PI; port.position.set(x, y, -z); star.position.set(x, y, z); this.boats.add(port, star);
    solid(boat, port); solid(davit, port); solid(low, star); solid(high.translate(0, 0, -FOOT), this.arms); solid(boat, this.boat); star.add(this.arms, this.boat);
    const wire = new THREE.CylinderGeometry(0.03, 0.03, 1, 6).translate(0, 0.5, 0); for (const [group, moving] of [[star, true], [port, false]] as const) for (const end of [-1, 1]) for (const k of [-0.12, 0.12]) { const m = solid(bodyGeometry(wire, 0x3b4248, 0.5), group); m.position.set(end * 3.62 + k, HOOK, 0); m.scale.y = 1; if (moving) this.falls.push(m); }
    for (const d of [-1, 1]) for (const [i, dx] of [-3.6, -1.9].entries()) { const m = solid(raft, this.boats); m.position.set(x + dx, D, d * (z + 0.7)); m.rotation.y = d < 0 ? Math.PI : 0; m.name = `raft${i}`; }
    this.group.add(this.boats); this.boatsReady = true;
  }

  /** The sea inside hold 3, layer by layer as wide as the hold, with a moving surface; and the hole on its starboard side. */
  private floodIn() {
    const { x0, x1, bays: [bay] } = HOLD, wide = (k: number) => bay.pairs[k] * ROW + 0.1, side = { color: 0x15688c, transparent: true, opacity: 0.5, roughness: 0.25, depthWrite: false } as const;
    this.layers = bay.pairs.flatMap((p, k) => { const y0 = tierAt(k) - 0.3, y1 = Math.min(T, tierAt(k + 1) - 0.3); if (!p || y0 >= T) return []; const mesh = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0 - 0.3, 1, wide(k) * 2).translate((x0 + x1) / 2, 0.5, 0), new THREE.MeshStandardMaterial(side)); mesh.renderOrder = 18; mesh.position.y = y0; this.flooded.add(mesh); return [{ mesh, y0, y1, w: wide(k) }]; });
    this.surface = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0 - 0.3, 2, 22, 56).rotateX(-Math.PI / 2).translate((x0 + x1) / 2, 0, 0), new THREE.MeshStandardMaterial({ color: 0x2f8fb2, transparent: true, opacity: 0.68, roughness: 0.12, metalness: 0.1, side: THREE.DoubleSide, depthWrite: false })); this.surface.renderOrder = 19; this.flooded.add(this.surface);
    // This side of the ship is cut open to look in, so a piece of its plating stays, with the torn hole in it
    const { x, y } = HOLE, wall = hull.halfBreadth(x, y), torn = Array.from({ length: 15 }, (_, i) => { const a = i / 15 * Math.PI * 2, r = 1 + 0.3 * Math.sin(i * 2.4) + 0.14 * Math.sin(i * 5.1); return new THREE.Vector2(Math.cos(a) * r * 2.4, Math.sin(a) * r * 1.05); });
    const plate = new THREE.Shape([[-4.4, -2.3], [4.4, -2.3], [4.4, 2], [-4.4, 2]].map(([u, v]) => new THREE.Vector2(u, v))); plate.holes.push(new THREE.Path(torn));
    const edge = new THREE.Shape(torn.map((q) => q.clone().multiplyScalar(1.16))); edge.holes.push(new THREE.Path(torn));
    for (const [form, thick, at, color] of [[plate, 0.12, wall - 0.12, 0x7a2f2c], [edge, 0.1, wall + 0.01, 0xc3cacd]] as const) { this.hole.add(new THREE.Mesh(new THREE.ExtrudeGeometry(form, { depth: thick, bevelEnabled: false }).translate(x, y, at), new THREE.MeshStandardMaterial({ color, roughness: 0.75, side: THREE.DoubleSide }))); }
    this.jet = new Puffs(320, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.55, depthWrite: false, toneMapped: false }), this.hole, 23); this.group.add(this.flooded, this.hole); this.flooded.visible = this.hole.visible = false;
  }
  private flow(t: number) {
    const f = drill.flood, y = LOW + (T - LOW) * f; this.flooded.visible = f > 0.002; this.hole.visible = drill.leak;
    if (f > 0.002) {
      let w = 1; for (const l of this.layers) { const h = Math.min(y, l.y1) - l.y0; l.mesh.visible = h > 0.01; l.mesh.scale.y = Math.max(0.01, h); if (h > 0.01) w = l.w; }
      this.surface.position.y = y; const p = this.surface.geometry.attributes.position, rough = f < 1 ? 0.2 : 0.08; for (let i = 0; i < p.count; i++) { const x = p.getX(i), v = Math.floor(i / 23) / 56 * 2 - 1; p.setZ(i, v * w); p.setY(i, rough * (Math.sin(x * 0.9 + t * 1.7) + Math.sin(v * w * 0.55 - t * 1.3) + 0.6 * Math.sin(x * 0.6 + v * w * 0.9 + t * 2.3))); } p.needsUpdate = true; this.surface.geometry.computeVertexNormals();
    }
    // The jet falls to the bottom or onto the water, and dies away as the level comes up to the hole and the sea outside
    this.jet.draw(drill.leak && f < 1, ([a, b, c, e], _i, color) => { color.setHSL(0.54, 0.5, 0.72 + 0.26 * e); const fall = Math.max(0.2, HOLE.y - y), last = Math.sqrt(2 * fall / 9.8) + 0.25, u = ((t * 1.1 + a * last) % last), out = Math.max(0.3, 1 - f * 0.7) * 11 * u, drop = Math.min(fall, 4.9 * u * u); return [HOLE.x + (b - 0.5) * (2.4 + u * 2), HOLE.y - drop + (c - 0.5) * 0.9, HOLE.z - out - e * 0.6, (0.12 + e * 0.2 + u * 0.24), 1.5]; });
  }
  /** Every lamp costs time on every surface, so this one is there only in the scene with a fire. */
  start() { this.glow.visible = false; }
  tick(dt: number) {
    this.time += dt; const t = this.time, d = drill;
    this.crew(t);
    // Fire and smoke. Water makes white steam, and gas puts the flames out from below
    const [fx, fy, fz] = FIRE, f = d.fire; if (f > 0) this.glow.visible = true; this.glow.intensity = f * 60 * (0.85 + 0.15 * Math.sin(t * 17) * Math.sin(t * 7.3));
    this.flames.draw(f > 0.01, ([a, b, c, e], _i, color) => { const u = (t * (0.7 + e * 0.6) + a) % 1, wide = 0.5 + f * 1.7, up = (1.2 + f * 4.2) * u; color.setHSL(0.13 - 0.11 * u, 1, 0.62 - 0.17 * u); return [fx + (b - 0.5) * wide * 2 * (1 - u * 0.6), fy + 0.4 + up, fz + (c - 0.5) * wide * 1.5 * (1 - u * 0.6), (0.24 + f * 0.36) * Math.sin(Math.PI * Math.min(1, u * 0.85 + 0.15)) * (0.6 + e * 0.6), 1.5]; });
    this.smoke.draw(f > 0.05, ([a, b, c, e], _i, color) => { const u = (t * (0.09 + e * 0.05) + a) % 1, rise = Math.min(1, u * 2.2), spread = Math.max(0, u - 0.4) * 1.7; color.setHex(d.hose ? 0x9aa3a8 : 0x33373b); return [fx + (b - 0.5) * (1.4 + spread * 26 * f), fy + 3 + rise * (6 + 9 * f), fz + (c * 0.9) * (1 + spread * 26 * f), (0.5 + u * 2.4) * (0.4 + f * 0.6) * (1 - u ** 4)]; });
    this.gas.draw(d.gas > 0.01, ([a, b, c, e], _i, color) => { color.setHex(0xf4fbff); const k = clamp(d.gas * 1.5 - a * 0.5); return [86 + b * 38 + Math.sin(t * 0.3 + a * 9) * 0.8, TANK + 0.6 + e * 13 * d.gas, -21 + c * 42 + Math.cos(t * 0.25 + b * 9) * 0.8, k * (2 + e * 2.2), 0.6]; });
    // The hose, and its water in a low arc
    this.hose.visible = d.hose; this.fighters?.clear();
    if (d.hose) for (const [x, z, turn] of [[108.6, -16.72, 0.55], [107.5, -16.2, 0.45]]) this.fighters?.add(new THREE.Matrix4().makeRotationAxis(UP, turn).setPosition(x, TANK, z)); this.fighters?.flush();
    this.water.draw(d.hose, ([a, b, c, e], _i, color) => { color.setHex(0xffffff); const u = (t * 1.6 + a) % 1, wide = u * u * 0.9; return [NOZZLE[0] + (fx - NOZZLE[0]) * u + (b - 0.5) * wide, NOZZLE[1] + (fy + 1 - NOZZLE[1]) * u + Math.sin(Math.PI * u) * 0.7 + (c - 0.5) * wide, NOZZLE[2] + (fz - NOZZLE[2]) * u + (e - 0.5) * wide, 0.035 + u * 0.09]; });
    for (const m of this.shutters) { m.visible = d.shut > 0; m.scale.y = Math.max(0.01, smooth(d.shut)); }
    this.launch(t); this.flow(t);
  }
  private launch(t: number) {
    const d = drill, a = smooth(clamp(d.out * 2.2)), tip = smooth(clamp(d.out * 1.6 - 0.6)) * TILT, cos = Math.cos(tip), sin = Math.sin(tip);
    this.arms.position.set(0, 0, FOOT + a * ROLL); this.arms.rotation.x = tip;
    const z = FOOT + a * ROLL + (HEAD[1] + 0.12) * cos + HEAD[0] * sin, top = HEAD[0] * cos - (HEAD[1] + 0.12) * sin; // the boat stays on short wires while the arms move
    const start = top - HEAD[0], y = THREE.MathUtils.lerp(start, AFLOAT, smooth(d.down)), go = d.away, sail = go * go * 46, turn = Math.min(0.75, go * 1.4);
    this.boat.position.set(sail * Math.cos(turn * 0.6), y + (d.down === 1 ? 0.08 * Math.sin(t * 1.7) : 0), z + sail * Math.sin(turn * 0.6)); this.boat.rotation.set(d.down === 1 ? 0.03 * Math.sin(t * 1.3) : 0, -turn, 0);
    for (const m of this.falls) { m.position.y = go > 0.02 ? top - 2 : y + HOOK; m.position.z = z; m.scale.y = Math.max(0.05, go > 0.02 ? 2 : top - (y + HOOK)); }
    const base = BOAT_DECK, bx = base.x + this.boat.position.x, bz = base.z + this.boat.position.z;
    this.wake.draw(d.down > 0.97, ([p, q, r, e], _i, color) => { color.setHex(0xffffff); const u = (t * 0.5 + p) % 1, moving = go > 0.01, back = moving ? 4.6 + u * 9 : (q - 0.5) * 9, out = moving ? (r - 0.5) * (1 + u * 4) : (r - 0.5) * 4.6; return [bx - back * Math.cos(turn) - out * Math.sin(turn), T + 0.05, bz - back * Math.sin(turn) + out * Math.cos(turn), (0.12 + e * 0.28) * (1 - u), 0.3]; });
  }
  /** Everyone's place at this moment. They walk to it, and stand still once they are there. */
  private crew(t: number) {
    if (!this.fighters) return; // still loading
    for (const f of this.people.values()) f.clear();
    const { crew, crewTime: s, jackets } = drill, put = (i: number, x: number, y: number, z: number, turn: number, walking: boolean) => {
      const pose = walking ? (Math.floor(t * 3.4 + i * 0.37) % 2 ? 'stepA' : 'stepB') : 'stand'; this.people.get(`${i % 2}${jackets ? 1 : 0}${pose}`)!.add(new THREE.Matrix4().makeRotationAxis(UP, turn).setPosition(x, y + (walking ? 0.03 * Math.abs(Math.sin((t * 3.4 + i * 0.37) * Math.PI)) : 0), z));
    };
    if (crew === 'leaving') { // along the corridor of deck 5 to the door of the stairs, one after the other
      const y = floorOf('5') + 0.03, middle = (X.corridorAft + X.corridorFore) / 2, door = 1.75;
      for (let i = 0; i < CREW; i++) { const side = i % 3 ? 1 : -1, begin = side > 0 ? CORE.lift + 0.6 + i * 0.85 : -2 - i * 0.95, from = Math.max(-SIDE + 1, Math.min(SIDE - 0.6, begin)), gone = Math.max(0, s - 0.6) * 1.35, left = Math.abs(from - door) - gone; if (left > 0) put(i, middle + (i % 2 ? 0.3 : -0.3), y, door + side * left, side * Math.PI / 2, s > 0.6); }
    } else if (crew === 'muster') { // four rows on deck ahead of the house, and one officer before them
      for (let i = 0; i < CREW; i++) { const officer = i === 0, k = i - 1, row = k % 3, x = officer ? 290.6 : 286.3 + row * 1.1, z = officer ? 18.5 : 14.8 + Math.floor(k / 3) * 1.15, way = Math.max(0, 7 + i * 0.18 - s * 1.5); put(i, x, D, z - way, officer && !way ? Math.PI : way ? -Math.PI / 2 : 0, way > 0); }
    } else if (crew === 'queue') { // one line between the house and the boat, seen from aft; the first climbs in at the door
      const hatch = BOAT_DECK.x - 0.56, y = BOAT_DECK.y + 0.02, z = BOAT_DECK.z - 2.6, gone = Math.max(0, s - 1.2) * 2.2;
      for (let i = 0; i < CREW; i++) { const n = i - gone; if (n < 0) continue; const x = hatch - 0.15 - n * 0.62; if (x > BOAT_DECK.x - 5.4) put(i, x, y, z, n < 0.5 ? -Math.PI / 2 : 0, s > 1.2 && n >= 0.5); }
    }
    for (const f of this.people.values()) f.flush();
  }
}
/** Triangles whose lowest and highest point pass the test, apart from the others. */
function split(g: THREE.BufferGeometry, high: (y0: number, y1: number) => boolean): [THREE.BufferGeometry, THREE.BufferGeometry] {
  const index = g.index!, p = g.attributes.position, parent = Array.from({ length: p.count }, (_, i) => i), find = (i: number): number => { while (parent[i] !== i) i = parent[i] = parent[parent[i]]; return i; };
  // Pieces hang together by their points: a post is one piece from its foot to its head
  const at = new Map<string, number>(); for (let i = 0; i < p.count; i++) { const k = `${p.getX(i).toFixed(3)},${p.getY(i).toFixed(3)},${p.getZ(i).toFixed(3)}`, o = at.get(k); if (o === undefined) at.set(k, i); else parent[find(i)] = find(o); }
  for (let i = 0; i < index.count; i += 3) { const a = find(index.getX(i)); parent[find(index.getX(i + 1))] = a; parent[find(index.getX(i + 2))] = a; }
  const lo = new Map<number, number>(), hi = new Map<number, number>(); for (let i = 0; i < p.count; i++) { const r = find(i), y = p.getY(i); lo.set(r, Math.min(lo.get(r) ?? 1e9, y)); hi.set(r, Math.max(hi.get(r) ?? -1e9, y)); }
  const sets: [number[], number[]] = [[], []]; for (let i = 0; i < index.count; i += 3) { const r = find(index.getX(i)); sets[high(lo.get(r)!, hi.get(r)!) ? 1 : 0].push(index.getX(i), index.getX(i + 1), index.getX(i + 2)); }
  return sets.map((set) => { const o = g.clone(); o.setIndex(set); return o; }) as [THREE.BufferGeometry, THREE.BufferGeometry];
}
