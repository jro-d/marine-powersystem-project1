// The port of Long Beach round the ship by daylight: aerial photos on the ground, blocks for the larger buildings, and our own terminal with its
// cranes, trucks and containers. Loaded the first time the ship is in port. Metres, in the ship's frame: the quay of Pier T runs along the port side.
import * as THREE from 'three';
import { dim, HAZE, still } from './open-sea';
import { bodyMaterial } from './equipment';
import { ROPES, craneShadow, lampPost, lockBin, quayCrane, rope, spreader, tractor, trailer, trolley, twistLock, yardCrane, yardTrolley } from './port-machines';
import { BOX_HIGH, PortWork, Road, TRAILER, portShow, type Lift, type Place, type WorkView } from '../core/port-work';
import { BOOM, CRANES, PORTAL, craneBars, type Bar } from './quay-crane';
import { QUAY_EDGE as E } from './surroundings';
import { DRAUGHT as T } from './twin-island/frame';
import { seafarer, type Pose } from './twin-island/deck-life';
import type { Slot } from './twin-island/kit';
import { toScene } from './twin-island/ship';

/** What the map is made of: coast and buildings as outlines. Sources are in the README. */
interface PortMap { land: { outer: number[]; holes: number[][] }[]; buildings: number[][] }
/** What each photo covers: x and z of one corner, then its size. */
const NEAR = [-700, -1330, 2048, 1536], FAR = [-4600, -4300, 9600, 8000];
const Q = T + 4, UP = new THREE.Vector3(0, 1, 0), SUN = new THREE.Vector3(35, 62, -40).normalize();
/** Yard that the cranes, lanes and stacks stand in, and the lanes that cross it. */
const YARD = { x0: -690, x1: 1080, z0: -588, z1: E }, CROSS = [-363, 20, 365, 785];
/** One box: 40 ft long, with the gaps that lifting gear needs. */
export const BOX = { long: 12.2, wide: 2.44, high: 2.6, pitchX: 12.9, pitchZ: 2.85 };
/** A stack of containers. `tiers` can change, so that a crane can later take from it and add to it. */
export interface Stack { x: number; z: number; tiers: number; seed: number }
const random = (seed: number) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
/** The published site gives its address without a closing slash. */
const asset = (name: string) => `${import.meta.env.BASE_URL.replace(/\/?$/, '/')}port/${name}`;
const glsl = (v: number[]) => `vec${v.length}(${v.map((n) => n.toFixed(1)).join(', ')})`;

const LIT = `vec3 sunlit(vec3 c, vec3 n) { return c * (.62 + .5 * max(0., dot(n, ${`vec3(${SUN.toArray().map((n) => n.toFixed(4)).join(', ')})`}))); }`;
/** Haze by distance and towards the edge of the map, then the dimming of the X-ray look. */
const FINISH = `${HAZE} ${LIT} vec3 finish(vec3 c, vec3 world, vec2 metres) { return dimmed(mix(c, HAZE, portHaze(length(world - cameraPosition) * 4., metres))); }`;

/** Where the X-ray look opens the ground: more than 0 inside, in metres from its edge. The see-through quay fills the hole. */
const CUT = `float opening(vec2 p) { return min(${(E + 1).toFixed(1)} - p.y, 150. - length(vec2((p.x - 190.) / 1.9, p.y - ${E.toFixed(1)}))); }`;

/** The same in numbers. */
export const opened = (x: number, z: number) => Math.min(E + 1 - z, 150 - Math.hypot((x - 190) / 1.9, z - E));
/** The ship's own containers, as far as the port has to know them. */
export interface Cargo { readonly slots: Slot[]; showSlot(slot: Slot, on: boolean): void }
/** One quay crane with its bays of the ship, its row of blocks in the yard and its road. The roads lie inside one another, so that no truck crosses the road of another team.
 * `start`: for how many seconds the team has been at work when the ship is first seen in port. */
interface Team { bays: number[]; row: number; road: Road; start: number }
const rowAt = (r: number) => E - 86 - r * 48, laneAt = (r: number) => rowAt(r) - 10.2;
/** In the order of the first three cranes. */
const TEAMS: Team[] = [
  { bays: [207.6, 222.2], row: 0, road: new Road(22, 361, E - 28.4, laneAt(0), 10), start: 400 },
  { bays: [328.2], row: 1, road: new Road(18, 365, E - 24.2, laneAt(1), 14), start: 655 },
  { bays: [149.2, 134.6], row: 2, road: new Road(14, 369, E - 20, laneAt(2), 18), start: 930 }
];
/** Rows and tiers taken from each bay, and trucks in each team. */
const TAKE = { rows: 4, tiers: 3 }, TRUCKS = 3, SHADES = 48;
const SUITS = [0xe8641b, 0xc9d62e], SKINS = [0xb97f5c, 0x8d5a3c];

export class LongBeach {
  readonly group = new THREE.Group();
  /** Where things stand. What is at work moves by `works`; the others stand still. The first cranes and yard cranes are those at work. */
  readonly stacks: Stack[] = [];
  readonly yardCranes: { x: number; z: number }[] = [];
  readonly trucks: { x: number; z: number; heading: number; loaded: boolean }[] = [];
  readonly cranes = CRANES;
  /** Resolves when the map and its photos have arrived. */
  readonly ready: Promise<void>;
  private boxes!: THREE.InstancedMesh;
  /** The containers on their way between ship and yard, and what moves them. */
  readonly works: PortWork[] = [];
  private readonly taken: Slot[][] = [];
  /** Called when the ship's cargo has changed, so that its shadows can be drawn again. */
  onCargo: () => void = () => {};
  private moving?: Record<'quayCranes' | 'craneShades' | 'trolleys' | 'yardTrolleys' | 'spreaders' | 'ropes' | 'tractors' | 'trailers' | 'travelling' | 'locks' | 'bins' | 'shades', THREE.InstancedMesh>;
  private workers: Partial<Record<Pose, THREE.InstancedMesh>> = {};
  /** 1 while the ground at the berth is cut away. */
  private cut = { value: 0 };

  constructor(private readonly cargo: Cargo) {
    this.group.name = 'LongBeach'; this.layout();
    TEAMS.forEach((team, i) => { const [taken, work] = this.plan(team, i); this.taken.push(taken); this.works.push(work); work.onShip = (k, aboard) => { cargo.showSlot(taken[k], aboard); this.onCargo(); }; work.step(team.start); }); toScene(this.group);
    const photo = (name: string) => new THREE.TextureLoader().loadAsync(asset(name)).then((t) => { t.flipY = false; t.colorSpace = THREE.NoColorSpace; t.anisotropy = 8; return t; });
    this.ready = Promise.all([fetch(asset('port-map.json')).then((r) => { if (!r.ok) throw new Error(`port map: ${r.status}`); return r.json() as Promise<PortMap>; }), photo('near.webp'), photo('far.webp')]).then(([map, near, far]) => {
      this.group.add(this.ground(map, near, far)); this.furnish(); this.draw(); this.group.traverse((o) => { o.raycast = () => {}; o.frustumCulled = false; });
    });
  }
  /** Shows or hides what stands in the hole that the X-ray look cuts in the quay. */
  setCut(on: boolean) { this.cut.value = on ? 1 : 0; for (const o of [this.moving?.shades, this.moving?.craneShades, ...Object.values(this.workers)]) if (o) o.visible = !on; }

  /** Where everything stands. Always the same, so that nobody sees a different port the next time. */
  private layout() {
    const rand = random(4711), edges = [YARD.x0, ...CROSS, YARD.x1], rows = 10;
    for (let r = 0; r < rows; r++) {
      const z = E - 86 - r * 48; // middle of the block
      for (let i = 0; i + 1 < edges.length; i++) {
        const a = edges[i] + 18, b = edges[i + 1] - 18, slots = Math.floor((b - a) / BOX.pitchX), full = r < 3 ? 0.95 : 0.55 + rand() * 0.4, height = r < 3 ? 4.6 : 2.4 + rand() * 2.2;
        let run = 0, tall = 0;
        for (let s = 0; s < slots; s++) {
          if (run-- <= 0) { run = 3 + Math.floor(rand() * 9); tall = rand() < full ? height * (0.6 + rand() * 0.45) : rand() * 1.4; }
          for (let row = 0; row < 6; row++) { const tiers = Math.min(5, Math.max(0, Math.round(tall + (rand() - 0.5) * 2.2))); if (tiers) this.stacks.push({ x: a + (s + 0.5) * BOX.pitchX, z: z + 8.2 - row * BOX.pitchZ, tiers, seed: Math.floor(rand() * 1000) }); }
        }
        for (let k = 0, n = 1 + Math.floor(rand() * 2); k < n; k++) this.yardCranes.push({ x: a + (Math.floor((k + 0.2 + rand() * 0.6) / n * slots) + 0.5) * BOX.pitchX, z: z - 1.5 });
        if (rand() < 0.75) this.trucks.push({ x: a + rand() * (b - a), z: z - 10.2, heading: Math.PI, loaded: rand() < 0.7 });
        if (rand() < 0.5) this.trucks.push({ x: a + rand() * (b - a), z: z - 22, heading: 0, loaded: rand() < 0.6 });
      }
    }
    // The roads of the trucks at work are kept clear
    for (let i = this.trucks.length; i--;) { const t = this.trucks[i]; if (TEAMS.some(({ road }) => t.z === road.yard && t.x > road.x0 && t.x < road.x1)) this.trucks.splice(i, 1); }
  }

  /** Which containers leave the ship, where they go in the yard, and the road between. */
  private plan({ bays, row, road }: Team, i: number): [Slot[], PortWork] {
    const taken: Slot[] = [], stay: { x: number; z: number; top: number }[] = [], middle = rowAt(row);
    for (const at of bays) {
      const bay = this.cargo.slots.filter((s) => Math.abs(s.x - at) < 1), rows = Math.min(...bay.map((s) => s.row)) + TAKE.rows, high = Math.max(...bay.map((s) => s.tier)) + 1, goes = (s: Slot) => s.row < rows && s.tier >= high - TAKE.tiers;
      // From the top down, and in each tier from the quay outwards
      taken.push(...bay.filter(goes).sort((a, b) => b.tier - a.tier || a.row - b.row)); for (const s of bay) if (!goes(s)) stay.push({ x: s.x, z: s.z, top: s.y + BOX_HIGH / 2 - Q });
    }
    // The emptiest place in the middle block of the row is cleared, so that the new stack grows from the ground
    const columns = new Map<number, Stack[]>(); for (const s of this.stacks) if (Math.abs(s.z - middle) < 10 && s.x > 120 && s.x < 300) columns.set(s.x, [...columns.get(s.x) ?? [], s]);
    const boxes = (l: Stack[]) => l.reduce((n, s) => n + s.tiers, 0), [x, column] = [...columns].sort((a, b) => boxes(a[1]) - boxes(b[1]))[0], places: Place[] = []; for (const s of column) this.stacks.splice(this.stacks.indexOf(s), 1);
    for (let level = 0; level < 5; level++) for (let row = 0; row < 6; row++) { const z = middle + 8.2 - row * BOX.pitchZ; places.push({ x, z, h: level * BOX_HIGH }); }
    const n = Math.min(taken.length, places.length); taken.length = n;
    // One of the block's cranes stands there, and the others keep away from it
    const near = this.yardCranes.filter((c) => c.z === middle - 1.5 && c.x > road.x0 && c.x < road.x1).sort((a, b) => Math.abs(a.x - x) - Math.abs(b.x - x)); near[0].x = x; for (const c of near.slice(1)) if (Math.abs(c.x - x) < 30) c.x = x + 40; this.yardCranes.splice(this.yardCranes.indexOf(near[0]), 1); this.yardCranes.splice(i, 0, near[0]);
    const mid = E - 20, top = (x: number, from: number, to: number) => stay.reduce((h, s) => Math.abs(s.x - x) < 12 && s.z + BOX.wide / 2 > from && s.z - BOX.wide / 2 < to ? Math.max(h, s.top) : h, 0);
    return [taken, new PortWork({
      ship: taken.map((s) => ({ x: s.x, z: s.z, h: s.y - BOX_HIGH / 2 - Q })), yard: places.slice(0, n),
      quay: { mid, ceiling: 49.5, beam: [mid + 14, mid + 16, PORTAL + 1], lanes: TEAMS.filter((o) => o.road !== road).map((o) => o.road.quay) }, block: { x, mid: middle - 1.5, ceiling: 19.4 },
      shipTop: (x, a, b) => Math.max(b > E + 1 ? 17 : 0, top(x, a, b)), road, trucks: TRUCKS
    })];
  }

  /** Shadows of stacks and cranes, drawn once on a picture of the yard. */
  private shadows() {
    const w = YARD.x1 - YARD.x0 + 60, d = YARD.z1 - YARD.z0 + 40, canvas = document.createElement('canvas'), k = 1; canvas.width = 1840; canvas.height = 596;
    const g = canvas.getContext('2d', { willReadFrequently: true })!; // drawn by the processor: thousands of small shapes would hold up the graphics card
    g.fillStyle = '#000'; g.fillRect(0, 0, canvas.width, canvas.height); g.fillStyle = g.strokeStyle = '#fff'; g.scale(canvas.width / w * k, canvas.height / d * k); g.translate(-(YARD.x0 - 30), -(YARD.z0 - 20));
    const sx = -SUN.x / SUN.y, sz = -SUN.z / SUN.y;
    for (const s of this.stacks) { const h = s.tiers * BOX.high, x = s.x - BOX.long / 2, z = s.z - BOX.wide / 2, X = x + BOX.long, Z = z + BOX.wide, a = h * sx, b = h * sz; g.beginPath(); g.moveTo(X, z); g.lineTo(x, z); g.lineTo(x + a, z + b); g.lineTo(x + a, Z + b); g.lineTo(X + a, Z + b); g.lineTo(X, Z); g.fill(); }
    const line = (x: number, z: number, [a, b, t]: Bar) => { g.lineWidth = t; g.beginPath(); g.moveTo(x + a[0] + a[1] * sx, z + a[2] + a[1] * sz); g.lineTo(x + b[0] + b[1] * sx, z + b[2] + b[1] * sz); g.stroke(); };
    g.globalAlpha = 0.8; for (const c of CRANES.slice(TEAMS.length)) for (const b of craneBars(c.down)) line(c.x, E - 20, b);
    for (const c of this.yardCranes) for (const s of [-3, 3]) { line(c.x, c.z, [[s, 21, -13], [s, 21, 13], 1.5]); for (const e of [-12.4, 12.4]) line(c.x, c.z, [[s, 0, e], [s, 21, e], 1]); }
    for (const t of this.trucks) g.fillRect(t.x - 9 , t.z - 1, 17, 3.6);
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 0.35; for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) g.drawImage(canvas, x, y); // softer edges
    const map = new THREE.CanvasTexture(canvas); map.flipY = false; map.anisotropy = 4; return { map, area: [YARD.x0 - 30, YARD.z0 - 20, w, d] };
  }

  /** Ground, quay walls and buildings in one draw. The photo is laid on from above, so each roof shows its own picture. */
  private ground(map: PortMap, near: THREE.Texture, far: THREE.Texture) {
    const pos: number[] = [], norm: number[] = [], tall: number[] = [];
    const points = (l: number[]) => Array.from({ length: l.length / 2 }, (_, i) => new THREE.Vector2(l[i * 2], l[i * 2 + 1]));
    const flat = (outer: THREE.Vector2[], holes: THREE.Vector2[][], y: number, h: number) => {
      const all = [outer, ...holes].flat();
      for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(outer, holes)) {
        const up = (all[b].y - all[a].y) * (all[c].x - all[a].x) - (all[b].x - all[a].x) * (all[c].y - all[a].y) > 0;
        for (const i of up ? [a, b, c] : [a, c, b]) { pos.push(all[i].x, y, all[i].y); norm.push(0, 1, 0); tall.push(h); }
      }
    };
    /** Walls round an outline, facing away from its inside. */
    const walls = (p: THREE.Vector2[], y0: number, y1: number, h: number, inward = false) => {
      const turn = (THREE.ShapeUtils.area(p) > 0) === inward ? -1 : 1;
      p.forEach((a, i) => { const b = p[(i + 1) % p.length], l = a.distanceTo(b) || 1, nx = (b.y - a.y) / l * turn, nz = (a.x - b.x) / l * turn, q = [[a, y0], [b, y0], [b, y1], [a, y1]] as [THREE.Vector2, number][]; for (const k of turn > 0 ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3]) { pos.push(q[k][0].x, q[k][1], q[k][0].y); norm.push(nx, 0, nz); tall.push(h); } });
    };
    for (const { outer, holes } of map.land) { const o = points(outer), h = holes.map(points); flat(o, h, Q, 0); walls(o, T - 6, Q, -1); for (const p of h) walls(p, T - 6, Q, -1, true); }
    map.buildings.forEach(([known, ...outline], i) => { const p = points(outline), h = known > 3 ? known : 7 + (i * 37 % 11) * 0.6; flat(p, [], Q + h, h); walls(p, Q, Q + h, h); });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(norm, 3)); g.setAttribute('tall', new THREE.Float32BufferAttribute(tall, 1));
    const shade = this.shadows();
    const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: { nearMap: { value: near }, farMap: { value: far }, shade: { value: shade.map }, cut: this.cut, dim }, side: THREE.DoubleSide,
      vertexShader: `attribute float tall; varying vec3 vP, vN, vW; varying float vT; void main() { vP = position; vN = normal; vT = tall; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      // Everything is looked up first and mixed afterwards: Direct3D takes very long over look-ups inside branches
      fragmentShader: `${FINISH} ${CUT} uniform sampler2D nearMap, farMap, shade; uniform float cut; varying vec3 vP, vN, vW; varying float vT;
        float hash(vec2 p) { p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
        void main() {
          vec2 a = (vP.xz - ${glsl(NEAR.slice(0, 2))}) / ${glsl(NEAR.slice(2))}, b = (vP.xz - ${glsl(FAR.slice(0, 2))}) / ${glsl(FAR.slice(2))}, s = (vP.xz - ${glsl(shade.area.slice(0, 2))}) / ${glsl(shade.area.slice(2))}, e = min(a, 1. - a) * ${glsl(NEAR.slice(2))}, f = min(s, 1. - s);
          vec3 photo = mix(texture2D(farMap, b).rgb, texture2D(nearMap, a).rgb, smoothstep(0., 60., min(e.x, e.y)));
          float shadow = texture2D(shade, s).r * step(0., min(f.x, f.y)), away = length(vW - cameraPosition), q = ${E.toFixed(1)} - vP.z, w = max(.16, fwidth(q)), floors = (vP.y - ${Q.toFixed(1)}) / 3.6, fw = fwidth(floors);
          // Ground: shadows, and close up the grain of the paving that the photo is too coarse to show. A yellow line and the crane rails run along the quay.
          float onGround = 1. - step(.01, abs(vT)), berth = onGround * step(abs(vP.x - 40.), 760.) * min(1., .5 / w);
          vec3 top = photo * (1. - .52 * shadow * onGround) * (1. + (hash(floor(vP.xz * 3.)) - .5) * .07 * smoothstep(60., 12., away) * onGround);
          top = mix(top, vec3(.80, .66, .28), .8 * berth * (1. - smoothstep(w * .5, w * 1.5, abs(q - 1.8))));
          top = mix(top, vec3(.36, .40, .43), .75 * berth * (1. - smoothstep(w, w * 2., min(abs(q - 5.), abs(q - 35.)))));
          // Walls: windows on the taller buildings, and a tide mark on the quays
          float house = step(.01, vT), windows = .38 * step(12., vT) * (1. - smoothstep(.3, .36, abs(fract(floors) - .5))) * (1. - smoothstep(.2, .6, fw));
          vec3 wall = mix(photo, vec3(.80, .81, .79), .35 + .2 * house) * mix(mix(.42, .92, smoothstep(${(T + 0.4).toFixed(1)}, ${(T + 1.8).toFixed(1)}, vP.y)), 1. - windows, house);
          vec3 c = mix(sunlit(wall, vN) * .98, top, step(.5, vN.y));
          if (cut > .5 && opening(vP.xz) > 0.) discard;
          gl_FragColor = vec4(finish(c, vW, vP.xz), 1.);
        }`
    }));
    mesh.name = 'PortGround'; return mesh;
  }

  private furnish() {
    const { group } = this;
    /** Many copies of one painted shape. */
    const copies = (name: string, shape: THREE.BufferGeometry, at: { x: number; z: number; turn?: number }[]) => {
      const mesh = new THREE.InstancedMesh(shape, this.paint, at.length), m = new THREE.Matrix4(); mesh.name = name;
      at.forEach((p, i) => mesh.setMatrixAt(i, m.makeRotationY(p.turn ?? 0).setPosition(p.x, Q, p.z))); group.add(mesh); return mesh;
    };
    copies('QuayCranesUp', quayCrane(false), CRANES.filter((c) => !c.down).map((c) => ({ x: c.x, z: E - 20 })));
    copies('YardCranes', yardCrane(), this.yardCranes);
    copies('LampPosts', lampPost(), [YARD.x0 + 8, ...CROSS, YARD.x1 - 8].flatMap((x) => [0, 1, 2, 3, 4].map((r) => ({ x: x - 11, z: E - 62 - r * 112 }))));

    const loads = this.trucks.filter((t) => t.loaded);
    this.boxes = new THREE.InstancedMesh(new THREE.BoxGeometry(BOX.long, BOX.high, BOX.wide).translate(0, BOX.high / 2, 0), this.steel, this.stacks.length + loads.length); this.boxes.name = 'Containers';
    this.boxes.geometry.setAttribute('seed', new THREE.InstancedBufferAttribute(new Float32Array([...this.stacks.map((s) => s.seed), ...loads.map((_, i) => 1000 + i * 7)]), 1));
    this.stacks.forEach((_, i) => this.placeStack(i)); const m = new THREE.Matrix4(); loads.forEach((t, i) => this.boxes.setMatrixAt(this.stacks.length + i, m.makeTranslation(t.x, Q + TRAILER, t.z))); group.add(this.boxes);

    // What moves: each kind is one draw, with the ones that stand still at the end of its list
    const many = (name: string, shape: THREE.BufferGeometry, n: number, material: THREE.Material = this.paint) => { const mesh = new THREE.InstancedMesh(shape, material, n); mesh.name = name; mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); group.add(mesh); return mesh; };
    const { works } = this, teams = works.length, lifts = CRANES.length + this.yardCranes.length, wheels = teams * TRUCKS + this.trucks.length, crate = new THREE.BoxGeometry(BOX.long, BOX_HIGH, BOX.wide).translate(0, BOX_HIGH / 2, 0), taken = this.taken.flat(), n = taken.length, tint = new Float32Array(n * 3), c = new THREE.Color();
    // The ship's paint in daylight is a little lighter than its plain colour
    taken.forEach((s, i) => c.setHex(s.color, THREE.LinearSRGBColorSpace).multiplyScalar(1.22).addScalar(0.045).toArray(tint, i * 3)); crate.setAttribute('seed', new THREE.InstancedBufferAttribute(new Float32Array(n).fill(3), 1)); crate.setAttribute('tint', new THREE.InstancedBufferAttribute(tint, 3));
    /** `rolled`: how far each one has rolled, which turns its wheels. */
    const rolls = (g: THREE.BufferGeometry, count: number) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(count), 1); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute('rolled', a); return g; };
    this.moving = { quayCranes: many('QuayCranesDown', rolls(quayCrane(true), teams), teams), craneShades: many('CraneShades', craneShadow(), teams, this.shade), trolleys: many('Trolleys', trolley(), CRANES.length), yardTrolleys: many('YardTrolleys', yardTrolley(), this.yardCranes.length), spreaders: many('Spreaders', spreader(), lifts), ropes: many('Ropes', rope(), lifts * 4), tractors: many('Tractors', rolls(tractor(), wheels), wheels), trailers: many('Trailers', rolls(trailer(), wheels), wheels), travelling: many('Travelling', crate, n, this.steel), locks: many('TwistLocks', twistLock(), teams * 4), bins: many('LockBins', lockBin(), teams * 2), shades: many('Shades', new THREE.BoxGeometry(1, 1, 1), SHADES, this.shade) };
    for (const o of [this.moving.shades, this.moving.craneShades]) { o.renderOrder = 1; o.visible = !this.cut.value; }
    CRANES.forEach((c, i) => { if (i >= teams) this.hang(i, this.moving!.trolleys, i, c.x, E - 24, BOOM, 48); }); this.yardCranes.forEach((c, i) => { if (i >= teams) this.hang(CRANES.length + i, this.moving!.yardTrolleys, i, c.x, c.z - 3.4, 22.35, 18); });
    this.trucks.forEach((t, i) => { const k = teams * TRUCKS + i, way = Math.cos(t.heading); this.put(this.moving!.trailers, k, t.x, 0, t.z, t.heading); this.put(this.moving!.tractors, k, t.x + way * 6.5, 0, t.z, t.heading); });
    Promise.all((['stand', 'stepA', 'stepB'] as Pose[]).map(async (pose) => { const mesh = this.workers[pose] = many(`DockWorkers-${pose}`, await seafarer(pose, SUITS[0], 0xf3f5f4, SKINS[0]), teams * 2, bodyMaterial); mesh.count = 0; mesh.frustumCulled = false; mesh.raycast = () => {}; mesh.visible = !this.cut.value; })).then(() => this.draw()).catch((e) => console.warn('The dock workers did not load.', e));
  }
  private m = new THREE.Matrix4(); private q = new THREE.Quaternion(); private p = new THREE.Vector3(); private s = new THREE.Vector3();
  /** Place one of the many: position with its height above the quay, direction and size. */
  private put(mesh: THREE.InstancedMesh, i: number, x: number, h: number, z: number, turn = 0, sx = 1, sy = 1, sz = 1) { mesh.setMatrixAt(i, this.m.compose(this.p.set(x, Q + h, z), this.q.setFromAxisAngle(UP, turn), this.s.set(sx, sy, sz))); mesh.instanceMatrix.needsUpdate = true; }
  /** A trolley with its ropes and spreader. */
  private hang(i: number, trolleys: THREE.InstancedMesh, k: number, x: number, z: number, high: number, low: number) {
    const { spreaders, ropes } = this.moving!; this.put(trolleys, k, x, high, z); this.put(spreaders, i, x, low, z);
    ROPES.forEach(([rx, rz], r) => this.put(ropes, i * 4 + r, x + rx, high - (high === BOOM ? 1.1 : -0.8), z + rz, 0, 1, high - (high === BOOM ? 1.1 : -0.8) - low - 1.65, 1));
  }
  /** Draw the work as it is now. */
  private draw() {
    const g = this.moving; if (!g) return; let shade = 0, first = 0; const now = new Map<Pose, number>();
    const dark = (x: number, h: number, z: number, turn: number, sx: number, sy: number, sz: number) => { if (shade < SHADES) this.put(g.shades, shade++, x, h + sy / 2, z, turn, sx, sy, sz); }, lift = (l: Lift, i: number, t: THREE.InstancedMesh, k: number, high: number) => { this.hang(i, t, k, l.roll.at, l.trolley.at, high, l.hoist.at); dark(l.roll.at, l.hoist.at + 0.2, l.trolley.at, 0, 12, 0.6, 1.6); };
    const rolled = (mesh: THREE.InstancedMesh, i: number, way: number) => { const a = mesh.geometry.attributes.rolled as THREE.InstancedBufferAttribute; a.setX(i, way); a.needsUpdate = true; };
    this.works.forEach((work, team) => {
      const { quay, yard, hands, locksAt } = work, x = quay.roll.at;
      this.put(g.quayCranes, team, x, 0, work.site.quay.mid); this.put(g.craneShades, team, x, 0, work.site.quay.mid); rolled(g.quayCranes, team, x);
      lift(quay, team, g.trolleys, team, BOOM); lift(yard, CRANES.length + team, g.yardTrolleys, team, 22.35);
      work.trucks.forEach((t, k) => { const i = team * TRUCKS + k, a = t.trailer, b = t.tractor, way = t.drive.at % 1000; this.put(g.trailers, i, a.x, 0, a.z, a.turn); this.put(g.tractors, i, b.x, 0, b.z, b.turn); rolled(g.trailers, i, way); rolled(g.tractors, i, way); dark(a.x, 0.3, a.z, a.turn, 12.4, 1.1, 2.4); dark(b.x, 0.3, b.z, b.turn, 4.8, 2.5, 2.3); });
      work.loads.forEach((l, k) => { this.put(g.travelling, first + k, l.x, l.h, l.z, l.turn, ...(l.holder === 'ship' ? [0, 0, 0] as const : [1, 1, 1] as const)); if (l.holder !== 'ship' && l.holder !== 'yard') dark(l.x, l.h, l.z, l.turn, 12.2, BOX_HIGH, BOX.wide); }); first += work.loads.length;
      const held = quay.load; for (let i = 0; i < 4; i++) { const s = held && hands.fitted[i >> 1] ? 1 : 0; this.put(g.locks, team * 4 + i, (held?.x ?? 0) + (i % 2 ? 6 : -6), held?.h ?? 0, (held?.z ?? 0) + (i >> 1 ? -1.12 : 1.12), 0, s, s, s); }
      // Two dock workers: from the side to the near corner, along the container, and back. When the crane rolls on, they walk beside it.
      const posts: [number, number][] = [[8.4, 3.6], [6.75, 1.25], [6.75, -1.25]], from = Math.min(1, Math.floor(hands.at)), part = hands.at - from, rolls = Math.abs(quay.roll.v) > 0.05, walks = rolls || (part > 0.001 && part < 0.999), was = this.hands[team] ??= { at: 0, back: false };
      if (hands.at !== was.at) was.back = hands.at < was.at; was.at = hands.at;
      for (const k of [-1, 1]) {
        this.put(g.bins, team * 2 + (k + 1) / 2, x + k * 8.6, 0, locksAt + 4.6);
        const [ax, az] = posts[from], [bx, bz] = posts[from + 1], pose: Pose = !walks ? 'stand' : Math.floor(work.time / 0.32 + (k > 0 ? 1 : 0)) % 2 ? 'stepA' : 'stepB', mesh = this.workers[pose]; if (!mesh) continue;
        const n = now.get(pose) ?? 0, dx = rolls ? Math.sign(quay.roll.v) : (bx - ax) * k * (was.back ? -1 : 1), dz = rolls ? 0 : (bz - az) * (was.back ? -1 : 1); now.set(pose, n + 1);
        this.put(mesh, n, x + k * (ax + (bx - ax) * part), 0, locksAt + az + (bz - az) * part, walks ? Math.atan2(-dz, dx) : k > 0 ? Math.PI : 0);
      }
    });
    while (shade < SHADES) dark(0, 0, 0, 0, 0, 0, 0);
    for (const [pose, mesh] of Object.entries(this.workers)) mesh.count = now.get(pose as Pose) ?? 0;
  }
  private hands: { at: number; back: boolean }[] = [];
  /** The ship is only short of containers while it lies here: at sea its cargo is complete. */
  setShown(on: boolean) { this.group.visible = on; this.works.forEach((w, i) => w.loads.forEach((l, k) => { if (l.holder !== 'ship') this.cargo.showSlot(this.taken[i][k], !on); })); this.onCargo(); }
  /** How many times faster than real the work goes. */
  rate = 1;
  /** Let the work go on. A person who asked for less motion sees it stand still, unless they started the scene about it. */
  tick(dt: number) {
    if (portShow.wanted) portShow.begin(this.works[0]); if (!this.moving || portShow.paused || (still && !portShow.load)) return;
    for (const w of this.works) w.step(dt * Math.max(this.rate, portShow.rate)); portShow.step(this.works[0]); this.draw();
  }
  /** Where the camera stands and what it looks at, to follow the container of the scene. Metres in the ship's frame. */
  view(view: WorkView): [THREE.Vector3, THREE.Vector3] | null {
    const load = portShow.load, work = this.works[0]; if (!load) return null;
    const { quay, yard } = work; const truck = portShow.truck?.trailer ?? { x: load.x, z: load.z };
    const [x, h, z, dx, dh, dz] = view === 'crane' ? [quay.roll.at + 2, BOOM - 7, quay.trolley.at + 4, 21, 1.5, 17] : view === 'container' ? [load.x, load.h + 1, load.z, 34, 17, 34]  : view === 'down' ? [load.x, load.h + 1, load.z, 38, 7, -15] : view === 'locks' ? [quay.roll.at + 4.2, 1.7, work.locksAt - 0.4, 8.5, 1.5, -8.5]
      : view === 'yard' ? [yard.roll.at, 7, yard.trolley.at, 30, 17, -17] : [truck.x, 2, truck.z, view === 'back' ? -27 : 27, 9, -4.5];
    return [new THREE.Vector3(x + dx, Q + h + dh, z + dz), new THREE.Vector3(x, Q + h, z)];
  }
  /** Draw a stack as its list says it is now. */
  placeStack(i: number) { const s = this.stacks[i]; this.boxes.setMatrixAt(i, new THREE.Matrix4().makeScale(1, s.tiers, 1).setPosition(s.x, Q, s.z)); this.boxes.instanceMatrix.needsUpdate = true; }

  /** Shadows of what moves: each box is laid flat on the quay, away from the sun. The stencil lets each spot get dark only once, so that two shadows do not add up. */
  private shade = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, stencilWrite: true, stencilRef: 1, stencilFunc: THREE.NotEqualStencilFunc, stencilZPass: THREE.ReplaceStencilOp, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, uniforms: { dim },
    vertexShader: `varying float vZ, vH; void main() { vec4 p = instanceMatrix * vec4(position, 1.); vH = p.y - ${Q.toFixed(1)}; p.xz -= vH * vec2(${(SUN.x / SUN.y).toFixed(4)}, ${(SUN.z / SUN.y).toFixed(4)}); p.y = ${(Q + 0.06).toFixed(2)}; vZ = p.z; gl_Position = projectionMatrix * modelViewMatrix * p; }`,
    fragmentShader: `uniform float dim; varying float vZ, vH; void main() { if (vZ > ${E.toFixed(1)}) discard; gl_FragColor = vec4(.03, .05, .08, .46 * (1. - dim) * mix(1., .45, smoothstep(4., 40., vH))); }`
  });
  private paint = new THREE.ShaderMaterial({
    uniforms: { cut: this.cut, dim },
    // Lit at the corners: every face is flat, so nothing is lost
    vertexShader: `${LIT} ${CUT} uniform float cut; attribute vec3 paint, axle; attribute float rolled; varying float vL; varying vec3 vC, vW, vP; void main() { vC = paint; vec3 at = position, n = normal; if (axle.z > 0.) { float a = -rolled / axle.z; mat2 turn = mat2(cos(a), sin(a), -sin(a), cos(a)); at.xy = axle.xy + turn * (at.xy - axle.xy); n.xy = turn * n.xy; } vL = sunlit(vec3(1.), normalize(mat3(instanceMatrix) * n)).x; vec4 p = instanceMatrix * vec4(at, 1.); vP = p.xyz; vec4 w = modelMatrix * p; vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; if (cut > .5 && opening(vec2(instanceMatrix[3].x, min(instanceMatrix[3].z, ${(E - 10).toFixed(1)}))) > -9.) gl_Position = vec4(0.); }`,
    fragmentShader: `${FINISH} varying float vL; varying vec3 vC, vW, vP; void main() { gl_FragColor = vec4(finish(vC * vL, vW, vP.xz), 1.); }`
  });
  /** One box stands for a whole stack: the shader gives each tier its own colour, seams, ribs and doors. */
  private steel = new THREE.ShaderMaterial({
    uniforms: { cut: this.cut, dim },
    // `tint` is only given to containers that came from the ship: they keep the colour they had there, also in the X-ray look
    vertexShader: `${CUT} uniform float cut; attribute float seed; attribute vec3 tint; varying vec3 vN, vR, vW, vP, vL; flat varying float vS; flat varying vec3 vT; void main() { vN = normal; vR = mat3(instanceMatrix) * (normal * vec3(1., 0., 1.)) + vec3(0., normal.y, 0.); vS = seed; vT = tint; vL = vec3(position.x, position.y * instanceMatrix[1][1], position.z); vec4 p = instanceMatrix * vec4(position, 1.); vP = p.xyz; vec4 w = modelMatrix * p; vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; if (cut > .5 && tint.r + tint.g + tint.b == 0. && opening(vec2(instanceMatrix[3].x, min(instanceMatrix[3].z, ${(E - 10).toFixed(1)}))) > -7.) gl_Position = vec4(0.); }`,
    fragmentShader: `${FINISH} uniform float cut; varying vec3 vN, vR, vW, vP, vL; flat varying float vS; flat varying vec3 vT;
      float hash(float n) { return fract(sin(n * 12.9898) * 43758.5453); }
      vec3 color(float k) { return k < .17 ? vec3(.72, .20, .17) : k < .33 ? vec3(.13, .33, .52) : k < .47 ? vec3(.86, .58, .17) : k < .6 ? vec3(.80, .82, .80) : k < .7 ? vec3(.18, .46, .46) : k < .8 ? vec3(.55, .24, .18) : k < .88 ? vec3(.87, .42, .22) : k < .95 ? vec3(.36, .50, .58) : vec3(.24, .40, .27); }
      void main() {
        float h = vL.y / ${BOX.high.toFixed(1)}, tier = floor(h - .001), y = (h - tier) * ${BOX.high.toFixed(1)}, px = length(fwidth(vL)); vec3 c = vT.r + vT.g + vT.b > 0. ? vT : mix(color(hash(vS + tier * 3.7)), vec3(.9, .88, .84), .13) * (.92 + .16 * hash(vS * 1.7 + tier));
        float fine = smoothstep(.16, .04, px), along = vN.z != 0. ? vL.x : vN.y != 0. ? vL.x : vL.z;
        c *= 1. + fine * .11 * sin(along * ${(Math.PI * 2 / 0.28).toFixed(2)}) * step(abs(vN.x), .5);
        float side = min(y, ${BOX.high.toFixed(1)} - y), end = vN.x != 0. ? ${(BOX.wide / 2).toFixed(2)} - abs(vL.z) : ${(BOX.long / 2).toFixed(2)} - abs(vL.x), seam = vN.y != 0. ? min(end, ${(BOX.wide / 2).toFixed(2)} - abs(vL.z)) : min(side, end);
        c *= mix(1., .72, smoothstep(.16, .05, seam) * smoothstep(.5, .08, px));
        if (vN.x > .5) c *= 1. - .45 * fine * smoothstep(.05, .02, min(abs(vL.z), abs(abs(vL.z) - .6)));
        if (vN.y == 0.) c *= mix(.72, 1., smoothstep(0., 5., vP.y - ${Q.toFixed(1)}));
        c = sunlit(c, vR); gl_FragColor = vec4(vT.r + vT.g + vT.b > 0. && cut > .5 ? c : finish(c, vW, vP.xz), 1.);
      }`
  });
}
