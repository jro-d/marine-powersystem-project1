// The berth on the port side. By daylight it adds the shore supply to the quay; in the X-ray look the ground is clear, so that what lies under it shows.
// Loaded the first time the ship is in port. Metres, in the ship's frame.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { PortId } from '../core/port';
import { TIER_STYLE } from './cables';
import { GENERAL_ARRANGEMENT as GA } from './vessel-layout';
import { DEPTH as D, DRAUGHT as T, mx, my, ux, uy } from './twin-island/frame';
import { hull, toScene } from './twin-island/ship';
import type { PortWork } from '../core/port-work';
import { opened } from './long-beach';
import { BOOM, CRANES as ALL_CRANES, craneBars } from './quay-crane';
import { QUAY_EDGE as E } from './surroundings';

type P3 = [number, number, number];
/** Top of the quay, the depth that is shown under it, and the row where the substation stands. */
const Q = T + 4, FLOOR = Q - 9, BACK = E - 58;
const SHIP_BOX = GA.equipment.shore.position, X = mx(SHIP_BOX[0]);
const RAILS = [E - 5, E - 35], CRANES = ALL_CRANES.slice(0, 2).map((c) => c.x);
const GRID = 0x8b5cf6, HV = TIER_STYLE.hv, INK = 0x9fd0f2, STEEL = 0xb9c7d1, WATER = 0x3f8f92, AMBER = 0xf0a63a;
const v3 = (p: P3) => new THREE.Vector3(...p), UP = new THREE.Vector3(0, 1, 0);
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Distance from the middle of the berth; what is far off fades into the haze. */
const FAR = `float far(vec3 p) { return length(vec2((p.x - 190.) / 1.7, (p.z - ${E.toFixed(1)}) * 1.25)); }`;
const VERTEX = `attribute float dense; varying vec3 vC, vP, vN, vV; varying float vD;
  void main() { vC = color; vD = dense; vP = position; vec4 e = modelViewMatrix * vec4(position, 1.); vV = -e.xyz; vN = normalMatrix * normal; gl_Position = projectionMatrix * e; }`;
const seeThrough = (fragment: string) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexColors: true, vertexShader: VERTEX,
  fragmentShader: `varying vec3 vC, vP, vN, vV; varying float vD; ${FAR} void main() { ${fragment}
    #include <colorspace_fragment>
  }` });

/** Gathers simple shapes and turns each kind into one draw. */
class Kit {
  private faces: THREE.BufferGeometry[] = []; private lines: THREE.BufferGeometry[] = []; private solids: THREE.BufferGeometry[] = [];
  private paint(g: THREE.BufferGeometry, color: number, dense?: number) {
    const n = g.attributes.position.count, c = new THREE.Color(color), a = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.toArray(a, i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(a, 3)); if (dense !== undefined) g.setAttribute('dense', new THREE.BufferAttribute(new Float32Array(n).fill(dense), 1)); g.deleteAttribute('uv'); return g;
  }
  /** A clear body with bright edges. */
  glass(g: THREE.BufferGeometry, color = INK, dense = 0.1, edge = 0.75, angle = 25) {
    if (edge) { const l = new THREE.EdgesGeometry(g, angle); l.setAttribute('normal', l.attributes.position.clone()); this.lines.push(this.paint(l, color, edge)); }
    this.faces.push(this.paint(g.index ? g.toNonIndexed() : g, color, dense));
  }
  solid(g: THREE.BufferGeometry, color: number) { this.solids.push(this.paint(g.index ? g.toNonIndexed() : g, color)); }
  line(points: P3[], color: number, dense: number) { const g = new THREE.BufferGeometry().setFromPoints(points.map(v3)); g.setAttribute('normal', g.attributes.position.clone()); this.lines.push(this.paint(g, color, dense)); }
  /** The solid parts go into `into`, the see-through ones into `clear`. */
  build(into: THREE.Group, clear: THREE.Group) {
    const add = (o: THREE.Object3D, order: number, to = clear) => { o.renderOrder = order; o.frustumCulled = false; o.raycast = () => {}; to.add(o); };
    if (this.solids.length) add(new THREE.Mesh(mergeGeometries(this.solids)!, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.1 })), 0, into);
    if (!this.faces.length) return;
    add(new THREE.Mesh(mergeGeometries(this.faces)!, seeThrough(`float rim = pow(1. - abs(dot(normalize(vN), normalize(vV))), 2.2); gl_FragColor = vec4(vC, vD * (1. + 1.3 * rim) * smoothstep(210., 110., far(vP)));`)), -88);
    add(new THREE.LineSegments(mergeGeometries(this.lines)!, seeThrough(`gl_FragColor = vec4(vC, vD * smoothstep(210., 90., far(vP)));`)), -86);
  }
}
const box = (x: number, y: number, z: number, sx: number, sy: number, sz: number) => new THREE.BoxGeometry(sx, sy, sz).translate(x, y, z);
const rod = (a: P3, b: P3, r: number, sides = 8, r2 = r) => { const A = v3(a), d = v3(b).sub(A), l = d.length(); return new THREE.CylinderGeometry(r2, r, l, sides).translate(0, l / 2, 0).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, d.normalize())).translate(...a); };
/** Square bar between two points. */
const bar = (a: P3, b: P3, t: number) => rod(a, b, t * 0.707, 4);

interface Path { curve: THREE.CurvePath<THREE.Vector3>; length: number; mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>; color: number; pulse: number; live: boolean }

export class PortView {
  readonly group = new THREE.Group();
  /** Space taken by each item, in scene units, for clicks, labels and the camera. */
  readonly boxes = new Map<PortId, THREE.Box3>();
  private paths: Record<'grid' | 'supply' | 'crane' | 'cableA' | 'cableB', Path>;
  private pulses: THREE.InstancedMesh;
  /** Only in the X-ray look, and only by daylight. */
  private clear = new THREE.Group();
  private day = new THREE.Group();
  private hanging = new THREE.Group();
  private mark = new THREE.Box3Helper(new THREE.Box3(), 0x1d5d96);
  /** How far the ship's cables have been lowered: 0 on their reel, 1 plugged in. */
  private lowered = 1;
  private plugged = true;
  private phase = 0;

  constructor() {
    const g = this.group, kit = new Kit(); g.name = 'XrayPort';
    this.ground(kit); this.quayWall(kit); this.substation(kit); this.drains(kit); this.moorings(kit);

    // The supply, from the city to the socket at the quay edge
    const y = Q + 4.6, trench = Q - 1.5, socket: P3 = [X, Q - 0.5, E - 4];
    this.paths = {
      grid: this.path([[-150, Q - 2.6, BACK], [40, Q - 2.6, BACK], [40, Q + 2.4, BACK], [53, Q + 2.4, BACK]], 0.32, GRID, 0xe4d9ff),
      supply: this.path([[59, Q + 2.4, BACK], [59, y, BACK], [64, y, BACK], [64, trench, BACK], [64, trench, BACK + 14], [X, trench, BACK + 14], [X, trench, socket[2]], socket], 0.3, HV.live, HV.pulse),
      crane: this.path([[47, Q + 1, BACK + 3], [47, trench, BACK + 3], [47, trench, RAILS[0] - 3], [CRANES[1], trench, RAILS[0] - 3], [CRANES[1], Q, RAILS[0] - 3]], 0.2, AMBER, 0xffe9b8),
      cableA: this.shipCable(-0.55), cableB: this.shipCable(0.55)
    };
    // The trench the supply lies in, with its cover slabs
    kit.glass(box(X, trench, (BACK + 14 + socket[2]) / 2, 2.6, 1.8, socket[2] - BACK - 14), INK, 0.12, 0.9); kit.glass(box((X + 64) / 2, trench, BACK + 14, X - 64 + 2.6, 1.8, 2.6), INK, 0.12, 0.9);
    for (let z = BACK + 18; z < socket[2] - 2; z += 3) kit.line([[X - 1.3, Q + 0.05, z], [X + 1.3, Q + 0.05, z]], INK, 0.8);
    // Socket pit: a steel box with its lid open, and two plugs
    kit.glass(box(X, Q - 1, socket[2], 4.4, 2, 3), INK, 0.2, 1); kit.solid(box(X, Q - 0.7, socket[2], 3, 0.9, 1.6), 0x46525c); kit.solid(new THREE.BoxGeometry(4.4, 0.12, 2.6).translate(0, 0, -1.3).rotateX(1.15).translate(X, Q, socket[2] - 1.5), 0xe0b23c);
    for (const k of [-0.55, 0.55]) kit.solid(rod([X + k, Q - 0.4, socket[2]], [X + k, Q + 0.5, socket[2]], 0.3, 12), 0xc8362c);

    kit.build(g, this.clear); this.daylight(); g.add(this.clear, this.day, this.hanging); this.clear.add(this.outlines);
    this.pulses = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.4, 1, 1, 8), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.95 }), 90); this.pulses.frustumCulled = false; this.pulses.renderOrder = 5; this.pulses.raycast = () => {}; g.add(this.pulses);

    const item = (id: PortId, a: P3, b: P3) => this.boxes.set(id, new THREE.Box3().setFromPoints([a, b].map(([x, h, z]) => new THREE.Vector3(ux(x), uy(h), z / 4))));
    item('portGrid', [-60, Q - 3.6, BACK - 1.5], [30, Q - 1.6, BACK + 1.5]); item('portSub', [34, Q, BACK - 8], [70, Q + 9, BACK + 8]);
    item('quaySocket', [X - 2.4, Q - 2, E - 5.8], [X + 2.4, Q + 1.4, E - 2.4]); item('shoreCables', [X - 1, Q + 1.5, E - 4], [X + 1, D + 2, -30.2]);
    item('craneSupply', [130, Q - 2.4, RAILS[0] - 4], [CRANES[1], Q - 0.6, RAILS[0] - 2]); item('quayDrain', [130, Q - 6.2, E - 27.2], [330, Q - 3.2, E - 24.6]);
    this.mark.visible = false; this.mark.raycast = () => {};
    toScene(g);
  }

  /** The substation as it looks from outside: a closed building with doors, vents and a sign. */
  private daylight() {
    const kit = new Kit(), w = 36, x = 52; kit.solid(box(x, Q + 4.6, BACK, w, 9.2, 16), 0xdfe4e3); kit.solid(box(x, Q + 9.4, BACK, w + 1, 0.7, 17), 0x8fa0a8); kit.solid(box(x, Q + 0.5, BACK, w + 0.3, 1, 16.3), 0x98a2a6);
    for (let i = 0; i < 4; i++) { kit.solid(box(38 + i * 9, Q + 2.3, BACK + 8.05, 3.4, 4.2, 0.2), 0x47617a); kit.solid(box(42.5 + i * 9, Q + 6.6, BACK + 8.05, 3, 1.4, 0.16), 0x7c8b92); } kit.solid(box(44, Q + 3.4, BACK + 8.2, 0.8, 0.8, 0.06), 0xf0c030);
    for (let i = 0; i < 3; i++) kit.solid(box(42 + i * 10, Q + 10.4, BACK, 3.4, 1.6, 3.4), 0xb8c2c6);
    kit.build(this.day, this.day); this.day.position.y = 0.01;
  }
  /** Whether an item can be seen now: by daylight, only what stands above the ground. */
  shows(id: string) { return this.xray || id === 'portSub' || id === 'quaySocket' || id === 'shoreCables'; }
  private xray = false;
  setXray(on: boolean) { this.xray = on; this.clear.visible = on; this.day.visible = !on; this.pulses.visible = on; if (!on) this.mark.visible = false; }

  /** Dark ground far below a clear surface with a 10 m grid. */
  private ground(kit: Kit) {
    const material = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide,
      vertexShader: 'varying vec3 vP; void main() { vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `varying vec3 vP; ${FAR} void main() { float d = far(vP), out_ = length(vP.xz - vec2(200., 0.)); vec3 c = mix(vec3(.018, .062, .125), vec3(.05, .15, .26), smoothstep(20., 150., d)); c = mix(c, vec3(.06, .13, .20), smoothstep(110., 200., d));
        gl_FragColor = vec4(c, .97 * smoothstep(1100., 420., out_));
        #include <colorspace_fragment>
      }` });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(2400, 1150, 1, 1).rotateX(-Math.PI / 2).translate(200, FLOOR, E - 575), material); floor.renderOrder = -96; floor.frustumCulled = false; floor.raycast = () => {}; this.clear.add(floor);
    const pane = new THREE.PlaneGeometry(720, 170, 1, 1).rotateX(-Math.PI / 2).translate(190, Q, E - 85); kit.glass(pane, 0xd5ebfa, 0.045, 0);
    const near = (x: number, z: number) => Math.hypot((x - 190) / 1.7, (z - E) * 1.25) < 210;
    for (let x = -170; x <= 550; x += 10) for (let z = E; z > E - 170; z -= 10) { if (near(x, z - 5)) kit.line([[x, Q, z], [x, Q, z - 10]], INK, 0.2); if (near(x + 5, z)) kit.line([[x, Q, z], [x + 10, Q, z]], INK, 0.2); }
  }
  /** Quay wall, the piles that carry the apron, fenders and crane rails. */
  private quayWall(kit: Kit) {
    const x0 = -170, x1 = 550, L = x1 - x0, m = (x0 + x1) / 2;
    kit.glass(box(m, (Q + FLOOR) / 2, E - 0.6, L, Q - FLOOR, 1.2), INK, 0.1, 1); kit.glass(box(m, Q - 0.4, E - 20, L, 0.8, 40), INK, 0.03, 0.5);
    for (let x = -80; x <= 460; x += 12) for (const z of [E - 5, E - 20, E - 35]) kit.glass(rod([x, FLOOR, z], [x, Q - 0.8, z], 0.55, 10), INK, 0.12, 0.22, 60);
    for (const z of RAILS) { kit.solid(box(190, Q + 0.12, z, 560, 0.24, 0.3), 0x8d9aa4); kit.glass(box(190, Q - 1.1, z, 560, 1.4, 1.4), INK, 0.05, 0.35); }
    kit.solid(box(190, Q + 0.06, E - 1.6, 560, 0.12, 0.35), 0xe2bf4a);
    for (let x = -60; x <= 440; x += 20) { kit.solid(rod([x, T + 2.2, E + 0.2], [x, T + 2.2, E + 2], 1.3, 16), 0x252c31); kit.solid(rod([x + 7, Q, E - 2.6], [x + 7, Q + 0.7, E - 2.6], 0.3, 12, 0.24), 0x343d44); kit.solid(rod([x + 7, Q + 0.7, E - 2.6], [x + 7, Q + 0.95, E - 2.6], 0.46, 12), 0x343d44); }
    for (const x of [-10, 160, 270, 390]) { kit.solid(rod([x, Q, E - 42], [x, Q + 30, E - 42], 0.34, 10, 0.2), STEEL); kit.solid(box(x, Q + 30, E - 42, 4.6, 0.5, 1.4), 0xe9eef1); }
  }
  /** Substation: clear walls, with the equipment inside. */
  private substation(kit: Kit) {
    const hall = (x0: number, x1: number) => { const w = x1 - x0, x = (x0 + x1) / 2; kit.glass(box(x, Q + 4.5, BACK, w, 9, 16), INK, 0.13, 1); kit.glass(box(x, Q - 0.5, BACK, w + 1.4, 1, 17.4), INK, 0.12, 0.8); kit.glass(box(x, Q + 9.3, BACK, w + 1, 0.6, 17), INK, 0.16, 0.9); };
    hall(34, 70);
    const cabinet = (x: number, z: number, w: number, d: number, h: number, color: number, lamp: number) => { kit.solid(box(x, Q + h / 2, z, w, h, d), color); kit.solid(box(x, Q + h * 0.55, z - d / 2 - 0.03, w * 0.72, h * 0.62, 0.06), 0x55636e); kit.solid(box(x, Q + h * 0.93, z - d / 2 - 0.05, w * 0.2, 0.14, 0.08), lamp); };
    for (let i = 0; i < 5; i++) cabinet(38.5 + i * 1.7, BACK, 1.55, 2.4, 3.2, 0xdce3e7, GRID);
    for (let i = 0; i < 4; i++) cabinet(42 + i * 1.7, BACK + 5, 1.55, 2, 3, 0xdce3e7, AMBER);
    /** Oil transformer: tank, cooling fins, three bushings, expansion tank. */
    const transformer = (x: number) => { kit.solid(box(x, Q + 2, BACK, 5, 3.2, 3), 0x7f9aa8); for (const k of [-1, 1]) for (let i = 0; i < 9; i++) kit.solid(box(x - 2 + i * 0.5, Q + 2, BACK + k * 2.1, 0.14, 2.7, 1), 0x6b8796); for (const i of [-1, 0, 1]) kit.solid(rod([x + i * 1.3, Q + 3.6, BACK - 0.6], [x + i * 1.3, Q + 4.7, BACK - 0.6], 0.2, 10, 0.12), 0x8a4b34); kit.solid(rod([x - 1.6, Q + 4.8, BACK + 0.9], [x + 1.6, Q + 4.8, BACK + 0.9], 0.45, 14), 0x7f9aa8); kit.solid(box(x, Q + 0.2, BACK, 5.6, 0.4, 3.6), 0x4a565f); };
    transformer(56); transformer(65);
  }
  private drains(kit: Kit) {
    const z = E - 26, y = Q - 4.7; kit.solid(rod([-90, y, z], [470, y, z], 0.6, 14), WATER);
    for (const x of [-30, 250, 440]) { kit.solid(rod([x, y - 0.3, z], [x, y - 0.9, E + 0.2], 0.6, 14), WATER); kit.solid(rod([x, y - 0.9, E + 0.1], [x, y - 0.9, E + 0.4], 0.85, 16), 0x5a6770); }
    for (let x = -60; x <= 450; x += 30) { kit.solid(rod([x, y, z], [x, Q - 1, z - 12], 0.24, 10), WATER); kit.solid(rod([x, Q - 1, z - 12], [x, Q, z - 12], 0.24, 10), WATER); kit.solid(box(x, Q + 0.04, z - 12, 1.8, 0.08, 1), 0x3f4c55); }
    for (let x = -45; x <= 440; x += 60) kit.glass(rod([x, y, z], [x, Q, z], 1.5, 18), WATER, 0.16, 0.7, 40);
  }
  /** The machines at work, as outlines that move with them. */
  private outlines = new THREE.Group();
  private bodies: Record<'crane' | 'trolley' | 'spreader' | 'rope' | 'yard' | 'yardTrolley' | 'tractor' | 'trailer', THREE.Group> | null = null;
  private drawn: THREE.Group[] = [];
  private shapes() {
    const make = (fn: (kit: Kit) => void) => { const kit = new Kit(), g = new THREE.Group(); fn(kit); kit.build(g, g); return g; }, BLUE = 0x7fb8e6;
    // Drawn round the middle of the berth, so that they do not fade there, and put in place afterwards
    const at = (x: number, y: number, z: number, sx: number, sy: number, sz: number) => box(190 + x, y, E + z, sx, sy, sz), beam = (kit: Kit, a: P3, b: P3, t: number) => kit.glass(bar([190 + a[0], a[1], E + a[2]], [190 + b[0], b[1], E + b[2]], t), BLUE, 0.16, 0.55, 40);
    return {
      crane: make((kit) => { for (const [a, b, t] of craneBars(true)) beam(kit, a, b, t); for (const k of [-9, 9]) for (const d of [-15, 15]) kit.solid(at(k, 0.95, d, 6, 1.5, 1.6), 0x3a444b); kit.glass(at(0, BOOM + 4.6, -26, 8.6, 6.4, 15), BLUE, 0.18, 0.8); }),
      trolley: make((kit) => { kit.glass(at(0, -1.2, 0, 5.4, 0.8, 6), BLUE, 0.3, 0.9); kit.glass(at(2.2, -3.6, 4.9, 2.2, 2.4, 2.7), BLUE, 0.3, 0.9); }),
      spreader: make((kit) => { kit.glass(at(0, 0.4, 0, 12.2, 0.5, 2.4), 0xf0c04c, 0.35, 1); kit.glass(at(0, 1.2, 0, 3.4, 0.7, 1.1), 0xf0c04c, 0.35, 1); }),
      rope: make((kit) => { for (const x of [-1.45, 1.45]) for (const z of [-0.42, 0.42]) kit.line([[190 + x, 0, E + z], [190 + x, -1, E + z]], BLUE, 0.9); }),
      yard: make((kit) => { for (const k of [-1, 1]) { for (const s of [-1, 1]) beam(kit, [k * 3.6, 1, s * 12.4], [k * 3, 21, s * 12.4], 0.95); beam(kit, [k * 3, 21.4, -13], [k * 3, 21.4, 13], 1.2); beam(kit, [-4.7, 1.6, k * 12.4], [4.7, 1.6, k * 12.4], 1); } }),
      yardTrolley: make((kit) => { kit.glass(at(0, 1, 0, 7, 1.6, 3.6), BLUE, 0.3, 0.9); kit.glass(at(1.3, -2.5, -3.1, 1.9, 2, 1.9), BLUE, 0.3, 0.9); }),
      tractor: make((kit) => { kit.glass(at(0.9, 2.5, -0.35, 1.8, 1.4, 1.6), BLUE, 0.35, 1); kit.glass(at(0.3, 1.2, 0, 4.8, 1.2, 2.3), BLUE, 0.3, 0.9); }),
      trailer: make((kit) => { kit.glass(at(0, 1.1, 0, 12.3, 0.5, 2.4), BLUE, 0.3, 0.9); for (const x of [-5.2, -4]) kit.glass(at(x, 0.5, 0, 0.9, 1, 2.4), BLUE, 0.3, 0.6); })
    };
  }
  /** Move the outlines to where the machines are now. Only those inside the opened ground are drawn: further off, the machines themselves can be seen. */
  follow(works: PortWork[]) {
    if (!this.xray) return; const kinds = this.bodies ??= this.shapes(); let n = 0;
    const place = (kind: keyof typeof kinds, x: number, h: number, z: number, turn = 0, tall = 1) => {
      let g = this.drawn[n]; if (g?.name !== kind) { g?.removeFromParent(); g = this.drawn[n] = kinds[kind].clone(); g.name = kind; g.matrixAutoUpdate = false; this.outlines.add(g); } n++;
      g.visible = opened(x, Math.min(z, E - 10)) > -9; g.matrix.makeTranslation(x, Q + h, z).multiply(new THREE.Matrix4().makeRotationY(turn)).multiply(new THREE.Matrix4().makeScale(1, tall, 1)).multiply(new THREE.Matrix4().makeTranslation(-190, 0, -E)); g.matrixWorldNeedsUpdate = true;
    };
    for (const { quay, yard, trucks, site } of works) {
      place('crane', quay.roll.at, 0, site.quay.mid); place('yard', yard.roll.at, 0, site.block.mid);
      for (const [l, trolley, top, below] of [[quay, 'trolley', BOOM, 1.1], [yard, 'yardTrolley', 22.35, -0.8]] as const) { place(trolley, l.roll.at, top, l.trolley.at); place('spreader', l.roll.at, l.hoist.at, l.trolley.at); place('rope', l.roll.at, top - below, l.trolley.at, 0, top - below - l.hoist.at - 1.65); }
      for (const t of trucks) { const a = t.trailer, b = t.tractor; place('trailer', a.x, 0, a.z, a.turn); place('tractor', b.x, 0, b.z, b.turn); }
    }
  }
  /** Lines from the ship's bow, sides and stern to the bollards, each with a little slack. */
  private moorings(kit: Kit) {
    for (const [ship, shore] of [[388, 427], [384, 407], [372, 327], [20, 67], [8, -13], [4, -33]]) {
      const a = v3([ship, D + 0.5, -hull.halfBreadth(ship, D) - 0.1]), b = v3([shore, Q + 0.75, E - 2.6]), mid = a.clone().add(b).multiplyScalar(0.5); mid.y -= a.distanceTo(b) * 0.05;
      kit.solid(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(a, mid, b), 18, 0.09, 6), 0xd8c9a0);
    }
  }
  private path(points: P3[], radius: number, color: number, pulse: number, into: THREE.Group = this.group): Path {
    const curve = new THREE.CurvePath<THREE.Vector3>(), parts: THREE.BufferGeometry[] = [];
    points.forEach((p, i) => { if (!i) return; curve.add(new THREE.LineCurve3(v3(points[i - 1]), v3(p))); parts.push(rod(points[i - 1], p, radius, 10)); if (i < points.length - 1) parts.push(new THREE.SphereGeometry(radius, 10, 8).translate(...p)); });
    const mesh = new THREE.Mesh(mergeGeometries(parts)!, new THREE.MeshBasicMaterial({ color })); mesh.raycast = () => {}; mesh.frustumCulled = false; into.add(mesh);
    return { curve, length: curve.getLength(), mesh, color, pulse, live: true };
  }
  /** One of the ship's own cables: from its connection box, over the side and down to the socket. */
  private shipCable(k: number): Path {
    const top = my(SHIP_BOX[1]) + 1.4, bend = new THREE.CatmullRomCurve3(([[X + k, top, SHIP_BOX[2] * 4 - 1], [X + k, top + 0.7, -30.6], [X + k, top - 0.6, -32], [X + k, Q + 5, -33.6], [X + k, Q + 1.7, E - 2.6], [X + k, Q + 1.5, E - 3.7], [X + k, Q + 0.4, E - 4]] as P3[]).map(v3), false, 'centripetal');
    return this.path(bend.getPoints(36).map((p): P3 => [p.x, p.y, p.z]), 0.13, HV.live, HV.pulse, this.hanging);
  }

  /** `plugged`: the ship's cables are down. `carrying`: the ship runs on them. */
  update(plugged: boolean, carrying: boolean, selected: string, atOnce = false) {
    this.plugged = plugged; if (atOnce || still) this.lowered = plugged ? 1 : 0;
    const box = this.boxes.get(selected as PortId); this.mark.visible = !!box && this.group.visible && this.xray; if (box) this.mark.box.copy(box);
    const p = this.paths; p.supply.live = p.cableA.live = p.cableB.live = carrying; p.grid.live = true;
  }
  get helper() { return this.mark; }
  tick(dt: number) {
    this.lowered += Math.max(-dt / 2.5, Math.min(dt / 2.5, Number(this.plugged) - this.lowered));
    this.hanging.visible = this.lowered > 0.02;
    // The sockets stay dead until both plugs are in
    this.paths.supply.mesh.material.color.setHex(this.plugged && this.lowered === 1 ? HV.live : 0x8fa1ae);
    // Paid out from the ship's end: only the part that has left the reel is drawn
    for (const c of [this.paths.cableA, this.paths.cableB]) { const index = c.mesh.geometry.index!.count; c.mesh.geometry.setDrawRange(0, Math.floor(index * this.lowered / 3) * 3); c.mesh.material.color.setHex(this.lowered < 1 ? 0x6b7f8f : c.color); }
    if (!still) this.phase += dt;
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), size = new THREE.Vector3(), color = new THREE.Color(); let n = 0;
    for (const p of Object.values(this.paths)) {
      if (!p.live || (p.mesh.parent === this.hanging && this.lowered < 1)) continue;
      const count = Math.max(1, Math.round(p.length / 12)), r = p.mesh.parent === this.hanging ? 0.24 : 0.48;
      for (let i = 0; i < count && n < 90; i++, n++) { const t = (i / count + this.phase * 9 / p.length) % 1; q.setFromUnitVectors(UP, p.curve.getTangentAt(t)); this.pulses.setMatrixAt(n, m.compose(p.curve.getPointAt(t), q, size.set(r, r * 5, r))); this.pulses.setColorAt(n, color.setHex(p.pulse)); }
    }
    this.pulses.count = n; this.pulses.instanceMatrix.needsUpdate = true; if (this.pulses.instanceColor) this.pulses.instanceColor.needsUpdate = true;
  }
  /** The item under the pointer, and how far away it is. */
  pick(ray: THREE.Ray): { id: PortId; distance: number } | null {
    let best: { id: PortId; distance: number } | null = null; const at = new THREE.Vector3();
    for (const [id, b] of this.boxes) { if (!this.shows(id) || !ray.intersectBox(b, at)) continue; const distance = at.distanceTo(ray.origin); if (!best || distance < best.distance) best = { id, distance }; }
    return best;
  }
}
