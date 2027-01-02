// The devices of the navigation bridge on the ship, with what they send, see and shine. Loaded the first time the bridge is shown.
// Same outside as InstrumentView and HvView.
import * as THREE from 'three';
import { areaOf, BRIDGE, bridge, bridgeById, type BridgeData, type BridgeDevice, type ScreenId } from '../core/bridge';
import type { P3 } from '../core/instruments';
import { drawScreen, drawn, screenOf } from '../bridge-screens';
import { LOOKS, STEERING_FLOOR, ENGINE_FLOOR } from '../core/radio';
import { loadModel } from './equipment';
import { Build } from './rooms';
import { loadBridgeParts } from './walk-parts';
import { RadioSignals } from './radio';
import SIZES from './ship-models.json';
import { still } from './open-sea';
import { DRAUGHT, M, ux, uy } from './twin-island/frame';
import { BOW, toScene } from './twin-island/ship';

const SCALE = 1.1, UP = new THREE.Vector3(0, 1, 0), RAD = Math.PI / 180, DATA = 0xc22fa0;
const FLOOR = 65.36, BRIDGE_TOP = 69.2;
/** The two lights at anchor and the lights under way, in metres. */
const FORE: P3 = [374.6, BOW.deck + 14.4, 0], MAIN: P3 = [277.75, BRIDGE_TOP + 14.1, 0], STERN: P3 = [0.6, 36, 0], WING: [number, number, number] = [282.8, 65.75, 31.1];
const v3 = (p: P3) => new THREE.Vector3(...p);
/** From the gyro compass along the floor to everything that needs the heading. */
const HEADING_WAYS: P3[][] = [
  [[276.2, FLOOR, 3.6], [279.9, FLOOR, 3.6], [279.9, FLOOR, 0], [280.5, FLOOR, 0]], [[276.2, FLOOR, 3.6], [279.9, FLOOR, 3.6], [279.9, FLOOR, 3.1], [280.5, FLOOR, 3.1]],
  [[276.2, FLOOR, 3.6], [279.9, FLOOR, 3.6], [279.9, FLOOR, -5.6], [280.6, FLOOR, -5.6]], [[276.2, FLOOR, 3.6], [276.2, FLOOR, 11.4]], [[276.2, FLOOR, 3.6], [279.9, FLOOR, 3.6], [279.9, FLOOR, 29.8], [285.4, FLOOR, 29.8]]
];
interface Screen { id: ScreenId; texture: THREE.CanvasTexture; seen: number }

export class BridgeView {
  readonly group = new THREE.Group();
  readonly boxes = new Map<string, THREE.Box3>();
  /** What the camera shows for a device. */
  readonly frames = new Map<string, THREE.Box3>();
  readonly helper = new THREE.Box3Helper(new THREE.Box3(), 0xe07a3f);
  readonly ready: Promise<unknown>;
  /** What stands on the roof, and goes with it. */
  private top = new THREE.Group();
  private room = new THREE.Group();
  private low = new THREE.Group();
  private nodes = new Map<string, Map<string, THREE.Object3D>>();
  private screens: Screen[] = [];
  private data = new THREE.Group();
  private dots: THREE.InstancedMesh;
  private ways: THREE.CurvePath<THREE.Vector3>[] = [];
  private sectors = { sail: new THREE.Group(), anchor: new THREE.Group() };
  private rings: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>[] = [];
  private beam!: THREE.Mesh;
  private seabed = new THREE.Group();
  private pulses: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>[] = [];
  private sound = new THREE.Group();
  private streams = new THREE.Group();
  private chain!: THREE.Mesh;
  private signals = new RadioSignals();
  /** Which area the card shows; only its devices have labels and can be clicked. */
  area = 0;
  /** From the camera to what it looks at, in metres. */
  distance = 100;
  private time = 0;
  private lastDraw: Partial<Record<ScreenId, number>> = {};
  private now: BridgeData | null = null;
  private selected = '';
  private order = 0;

  constructor() {
    const inScene = new THREE.Matrix4().makeScale(1 / M, 1 / M, 1 / M).setPosition(ux(0), uy(0), 0);
    for (const d of BRIDGE) {
      const box = d.box ? new THREE.Box3(v3(d.box[0]), v3(d.box[1])) : new THREE.Box3(v3(SIZES[d.model as 'steering_stand'].min as P3), v3(SIZES[d.model as 'steering_stand'].max as P3)).applyMatrix4(this.place(d));
      this.boxes.set(d.id, box.applyMatrix4(inScene)); if (d.frame) this.frames.set(d.id, new THREE.Box3(v3(d.frame[0]), v3(d.frame[1])).applyMatrix4(inScene));
    }
    const hawse = v3(BOW.hawse); this.frames.set('anchor-chain', new THREE.Box3(new THREE.Vector3(hawse.x - 45, DRAUGHT - 44, 0), new THREE.Vector3(hawse.x + 40, hawse.y + 6, 24)).applyMatrix4(inScene));
    for (const [id, l] of Object.entries(LOOKS)) this.frames.set(id, new THREE.Box3(v3(l.box[0]), v3(l.box[1])).applyMatrix4(inScene));
    const again = (of: string, id: string, at: P3): BridgeDevice => ({ ...bridgeById[of]!, id, at });
    const chairs = bridgeById['b-chair']!, second: BridgeDevice = { ...chairs, id: 'chair-2', at: [chairs.at![0], chairs.at![1], -chairs.at![2]] };
    this.ready = Promise.all([...BRIDGE.filter((d) => d.at), second,
      again('b-vhf', 'vhf-2', [281.2, 65.3 + 1.32, 5.75]), again('b-phone', 'phone-2', [281.2, 65.3 + 1.1, 7.7]), again('b-voice', 'voice-2', [281.16, 65.3 + 1.1, 9.6]), again('b-survival', 'survival-2', [281.12, 65.3 + 1.3, -14.2]), again('b-survival', 'survival-3', [281.12, 65.3 + 1.3, -14.5]),
      again('b-uhf', 'uhf-2', [281.0, 65.3 + 1.32, 8.85]), again('b-sart', 'sart-2', [281.14, 65.3 + 1.25, 10.3]), ...['b-repeater', 'b-search'].map((id) => again(id, `${id.slice(2)}-2`, [bridgeById[id]!.at![0], bridgeById[id]!.at![1], -bridgeById[id]!.at![2]]))].map(async (d) => {
      const { content, nodes } = await loadModel(d.model as 'steering_stand', d.id); content.applyMatrix4(this.place(d)); this.groupOf(d).add(content); this.nodes.set(d.id, nodes);
      if (d.id === 'b-steering') {
        const desk = new THREE.Group(), face = new THREE.Group(); desk.position.set(-0.2, 1.06, 0.02); desk.rotation.x = 20.32 * RAD; face.position.set(0, 0.034, -0.02); face.rotation.x = -Math.PI / 2; face.add(this.screen('pilot', 0.3, 0.17)); desk.add(face); content.add(desk);
        const needle = new THREE.Group(), hand = new THREE.Mesh(new THREE.BoxGeometry(0.009, 0.085, 0.003), new THREE.MeshBasicMaterial({ color: 0xc2352b })), plate = new THREE.Mesh(new THREE.CircleGeometry(0.03, 24), new THREE.MeshStandardMaterial({ color: 0xf5f5f0, roughness: 0.5 }));
        plate.scale.setScalar(1); plate.position.set(0, 1.24, -0.114); hand.position.y = -0.04; needle.position.set(0, 1.265, -0.111); needle.add(hand); needle.name = 'rudder-needle'; content.add(plate, needle);
      }
    }));
    this.console(); this.receiverPost(); this.boards(); this.ready = Promise.all([this.ready, loadBridgeParts().then(() => this.furniture())]);
    this.dots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.09, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffb9ee }), 220); this.dots.frustumCulled = false; this.headings(); this.lights(); this.horn(); this.searchlight(); this.underwater(); this.anchorChain();
    this.group.name = 'Bridge'; this.group.add(this.room, this.top, this.low, this.data, this.sectors.sail, this.sectors.anchor, this.seabed, this.chain, this.signals.group); toScene(this.group);
    this.group.traverse((o) => { o.raycast = () => {}; }); this.helper.raycast = () => {}; this.helper.visible = false;
    void this.ready.then(() => this.group.traverse((o) => { o.raycast = () => {}; }));
  }
  private place(d: BridgeDevice) { const s = d.scale ?? SCALE; return new THREE.Matrix4().compose(v3(d.at!), new THREE.Quaternion().setFromAxisAngle(UP, d.turn! * Math.PI / 2), new THREE.Vector3(s, s, s)); }
  private groupOf(d: BridgeDevice) { return d.place === 'keel' ? this.low : d.at![1] >= BRIDGE_TOP ? this.top : this.room; }
  private screen(id: ScreenId, w: number, h: number) {
    let s = this.screens.find((x) => x.id === id); if (!s) { const texture = new THREE.CanvasTexture(screenOf(id)); texture.colorSpace = THREE.SRGBColorSpace; texture.anisotropy = 8; this.screens.push(s = { id, texture, seen: -1 }); }
    return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: s.texture, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  }
  /** The five screens in the main console, which is one of the machines of the ship. */
  private console() {
    const at = new THREE.Group(); at.position.set(280.87, 65.32, 0); at.rotation.y = -Math.PI / 2;
    (['radarS', 'chart', 'conning', 'chart', 'radar'] as ScreenId[]).forEach((id, i) => { const m = this.screen(id, 0.62, 0.413); m.position.set((i - 2) * 0.72, 1.283, -0.141); m.rotation.x = -22 * RAD; at.add(m); });
    this.room.add(at);
  }
  /** The desk for the small devices, and the boards on either side with the radios, telephones and alarms: plates that look aft, on two feet,
   * with an edge all round, and shelves in front of them. */
  private furniture() {
    const b = new Build(), GREY = 0x8b969c, PALE = 0xd5dad9, DARK = 0x3c464c, ALU = 0xb9c2c6, F = 65.3, AFT: [number, number, number] = [-1, 0, 0]; b.fine = true;
    b.part('sidedesk', GREY, [281.0, F, -5.95], AFT);
    b.box(0x6d777c, 275.5, 276.9, F - 0.45, F + 0.05, 2.9, 4.3, 0.5); b.box(ALU, 275.52, 276.88, F + 0.05, F + 0.054, 2.92, 4.28, 0.4); // under the gyro compass
    b.box(GREY, 281.275, 281.325, F + 0.89, F + 1.51, -7.15, -6.05, 0.5); for (const z of [-7.1, -6.1]) b.box(ALU, 281.268, 281.276, F + 0.93, F + 1.47, z - 0.012, z + 0.012, 0.4); // behind the lamp of the watch alarm
    const x = 281.3; for (const [z0, z1, h] of [[-14.9, -12.6, 2], [5.4, 12.15, 2]]) {
      const n = Math.round((z1 - z0) / 1.15), at = (i: number) => z0 + (z1 - z0) * i / n; for (let i = 0; i < n; i++) b.box(PALE, x, x + 0.06, F + 0.5, F + h, at(i) + 0.003, at(i + 1) - 0.003, 0.5);
      b.box(GREY, x - 0.008, x + 0.068, F + h, F + h + 0.018, z0 - 0.012, z1 + 0.012, 0.45); b.box(GREY, x - 0.008, x + 0.068, F + 0.482, F + 0.5, z0 - 0.012, z1 + 0.012, 0.45); for (const z of [z0 - 0.006, z1 + 0.006]) b.box(GREY, x - 0.008, x + 0.068, F + 0.5, F + h, z - 0.006, z + 0.006, 0.45);
      for (let i = 0; i <= n; i++) for (const y of [0.56, 1.3, h - 0.06]) for (const d of i === 0 ? [1] : i === n ? [-1] : [-1, 1]) b.part('winscrew', GREY, [x, F + y, at(i) + d * 0.03], AFT);
      for (const z of [z0 + 0.08, z1 - 0.08]) { b.box(GREY, x + 0.06, x + 0.14, F + 0.012, F + h, z - 0.04, z + 0.04, 0.5); b.part('standfoot', GREY, [x + 0.05, F, z]); }
      // Cables to the devices come up behind and run along the lower edge in a duct
      b.box(DARK, x - 0.05, x, F + 0.52, F + 0.6, z0 + 0.15, z1 - 0.15, 0.5); for (let z = z0 + 0.3; z < z1 - 0.3; z += 0.5) b.box(0x2b3338, x - 0.053, x - 0.049, F + 0.53, F + 0.59, z - 0.002, z + 0.002, 0.5);
    }
    for (const [a, e, y] of [[-14.75, -13.65, 1.2], [5.5, 6.25, 1.27], [8.3, 9.1, 1.22]]) { b.box(GREY, x - 0.4, x, F + y - 0.02, F + y + 0.02, a, e, 0.5); b.box(DARK, x - 0.404, x - 0.398, F + y - 0.014, F + y + 0.014, a + 0.01, e - 0.01, 0.8); for (const z of [a + 0.08, e - 0.08]) { b.box(GREY, x - 0.3, x, F + y - 0.05, F + y - 0.02, z - 0.012, z + 0.012, 0.5); b.box(GREY, x - 0.03, x, F + y - 0.2, F + y - 0.02, z - 0.012, z + 0.012, 0.5); } }
    const m = b.mesh(); m.raycast = () => {}; this.room.add(m);
  }
  /** Plates for devices in other rooms, the panel of the watertight doors, and posts on the roof. */
  private boards() {
    const grey = new THREE.MeshStandardMaterial({ color: 0x8b969c, roughness: 0.6, metalness: 0.2 }), pale = new THREE.MeshStandardMaterial({ color: 0xd5dad9, roughness: 0.7 }), white = new THREE.MeshStandardMaterial({ color: 0xe9ecec, roughness: 0.5 });
    /** A plate that looks aft, on two feet. */
    const plate = (x: number, floor: number, h: number, z0: number, z1: number, to = this.room) => {
      const put = (w: number, up: number, d: number, px: number, py: number, pz: number, m: THREE.Material) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, up, d), m); o.position.set(px, py, pz); to.add(o); };
      put(0.06, h - 0.5, z1 - z0, x + 0.03, floor + 0.5 + (h - 0.5) / 2, (z0 + z1) / 2, pale); for (const z of [z0 + 0.08, z1 - 0.08]) { put(0.1, h, 0.1, x + 0.1, floor + h / 2, z, grey); put(0.7, 0.05, 0.14, x, floor + 0.025, z, grey); }
    };
    const F = 65.3;
    plate(104.6, ENGINE_FLOOR, 2.9, -1.55, 1.4); plate(16, STEERING_FLOOR, 2.0, -0.5, 0.5); plate(276.05, 61.3, 2.0, -5.0, -3.75);
    // The panel of the watertight doors: a screen, and below it a red button under a clear cover, and a switch
    const red = new THREE.MeshStandardMaterial({ color: 0xc2281f, roughness: 0.45 }), dark = new THREE.MeshStandardMaterial({ color: 0x20282c, roughness: 0.5 }), clear = new THREE.MeshStandardMaterial({ color: 0xdfeaf0, roughness: 0.1, transparent: true, opacity: 0.25, depthWrite: false });
    const fit = (g: THREE.BufferGeometry, m: THREE.Material, px: number, py: number, pz: number) => { const o = new THREE.Mesh(g, m); o.position.set(px, F + py, pz); this.room.add(o); }, button = (r: number, deep: number) => new THREE.CylinderGeometry(r, r, deep, 24).rotateZ(Math.PI / 2);
    fit(new THREE.BoxGeometry(0.12, 0.98, 1.22), grey, 281.25, 1.43, 11.37); fit(new THREE.BoxGeometry(0.02, 0.76, 1.12), dark, 281.185, 1.52, 11.37); const face = this.screen('doors', 1.05, 0.7); face.position.set(281.172, F + 1.52, 11.37); face.rotation.y = -Math.PI / 2; this.room.add(face);
    fit(button(0.042, 0.05), red, 281.17, 1.04, 11.1); fit(new THREE.BoxGeometry(0.07, 0.12, 0.12), clear, 281.16, 1.04, 11.1); fit(button(0.036, 0.03), dark, 281.18, 1.04, 11.6); fit(new THREE.BoxGeometry(0.02, 0.06, 0.012), pale, 281.158, 1.04, 11.6);
    const [x, y, z] = bridgeById['b-epirb']!.at!, post = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.95, 0.5), white); post.position.set(x + 0.26, 69.2 + 0.97, z); this.top.add(post);
    const a = bridgeById['b-aerials']!, whip = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.014, 5, 10), white); whip.position.set(a.at![0], a.at![1] + 2.88 * a.scale! + 2.4, a.at![2] - 0.8 * a.scale!); this.top.add(whip); void y;
  }
  /** What the display of the satellite receiver stands on. */
  private receiverPost() {
    const [x, y, z] = bridgeById['b-gps']!.at!, m = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.06, 0.42, 16), new THREE.MeshStandardMaterial({ color: 0xe9ecec, roughness: 0.5 })); m.position.set(x - 0.02, y + 0.21, z + 0.64); this.top.add(m);
  }
  private headings() {
    const line = new THREE.MeshBasicMaterial({ color: DATA });
    for (const points of HEADING_WAYS) {
      const path = new THREE.CurvePath<THREE.Vector3>(); for (let i = 1; i < points.length; i++) path.add(new THREE.LineCurve3(v3(points[i - 1]), v3(points[i]))); this.ways.push(path);
      for (let i = 1; i < points.length; i++) { const a = v3(points[i - 1]), b = v3(points[i]), m = new THREE.Mesh(new THREE.BoxGeometry(a.distanceTo(b) + 0.06, 0.03, 0.06), line); m.position.copy(a).add(b).multiplyScalar(0.5); m.rotation.y = -Math.atan2(b.z - a.z, b.x - a.x); this.data.add(m); }
    }
    this.data.add(this.dots); this.data.visible = false;
  }
  /** Lamps, and the part of the horizon from which each is seen, as a fan of light. */
  private lights() {
    const glow = new THREE.CanvasTexture(Object.assign(document.createElement('canvas'), { width: 64, height: 64 })), g = (glow.image as HTMLCanvasElement).getContext('2d')!, r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, '#fff'); r.addColorStop(0.25, 'rgba(255,255,255,.75)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); glow.needsUpdate = true;
    const lamp = (to: THREE.Group, at: P3, color: number, size: number) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); s.position.set(...at); s.scale.setScalar(size); to.add(s); };
    /** `from` and `to` in degrees clockwise from the bow. */
    const fan = (group: THREE.Group, at: P3, color: number, radius: number, from: number, to: number) => {
      const m = new THREE.Mesh(new THREE.CircleGeometry(radius, 72, -to * RAD, (to - from) * RAD).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { color: { value: new THREE.Color(color) }, radius: { value: radius } },
        vertexShader: 'varying vec3 vP; void main() { vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
        fragmentShader: 'uniform vec3 color; uniform float radius; varying vec3 vP; void main() { float d = length(vP) / radius; gl_FragColor = vec4(color, .62 * (1. - d) + .1); }'
      })); m.position.set(...at); m.renderOrder = 8; group.add(m); lamp(group, at, color, 7);
    };
    const { sail, anchor } = this.sectors, white = 0xffefc4;
    fan(sail, FORE, white, 95, -112.5, 112.5); fan(sail, MAIN, white, 70, -112.5, 112.5); fan(sail, [WING[0], WING[1], -WING[2]], 0xff2a1c, 120, -112.5, 0); fan(sail, WING, 0x16d86a, 120, 0, 112.5); fan(sail, STERN, white, 100, 112.5, 247.5);
    fan(anchor, FORE, white, 80, 0, 360); fan(anchor, STERN, white, 70, 0, 360); for (const [x, h] of [[90, 60], [135, 48], [190, 48], [240, 48], [310, 48], [350, 42]]) for (const d of [-1, 1]) lamp(anchor, [x, h, d * 24], 0xffd38a, 9);
    const ball = new THREE.Mesh(new THREE.SphereGeometry(1.3, 24, 16), new THREE.MeshStandardMaterial({ color: 0x0c0f10, roughness: 0.7 })); ball.position.set(FORE[0] + 2.2, FORE[1] - 5, 0); anchor.add(ball); // the signal for the day
    sail.visible = anchor.visible = false;
  }
  private horn() {
    const [x, y, z] = bridgeById['b-horn']!.at!;
    for (let i = 0; i < 5; i++) { const m = new THREE.Mesh(new THREE.TorusGeometry(1, 0.035, 8, 48).rotateY(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xf08a4b, transparent: true, depthWrite: false })); m.position.set(x + 1, y + 0.5, z); this.rings.push(m); this.top.add(m); }
  }
  private searchlight() {
    const l = 90, g = new THREE.CylinderGeometry(3.6, 0.34, l, 40, 1, true).translate(0, l / 2, 0).rotateZ(-Math.PI / 2);
    this.beam = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: 'varying float vA; void main() { vA = position.x / 90.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying float vA; void main() { gl_FragColor = vec4(1., .95, .78, .38 * pow(1. - vA, 1.4)); }' }));
    const [x, y, z] = bridgeById['b-search']!.at!; this.beam.position.set(x + 0.1, y + 1.14, z); this.beam.rotation.z = -0.1; this.beam.visible = false; this.room.add(this.beam);
  }
  /** A piece of the seabed at its true depth, the pulse of the echo sounder, and the two beams of the speed log. */
  private underwater() {
    const g = new THREE.PlaneGeometry(320, 130, 110, 44).rotateX(-Math.PI / 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); p.setY(i, 0.9 * Math.sin(x * 0.13) * Math.cos(z * 0.17) + 0.5 * Math.sin(x * 0.31 + z * 0.22)); } g.computeVertexNormals();
    const bed = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0xc3a873, roughness: 1, side: THREE.DoubleSide })); this.seabed.add(bed); this.seabed.position.x = bridgeById['b-echo']!.at![0] + 50;
    const e = bridgeById['b-echo']!.at!, l = bridgeById['b-log']!.at!;
    for (let i = 0; i < 6; i++) { const m = new THREE.Mesh(new THREE.TorusGeometry(1, 0.05, 8, 48).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: i < 3 ? 0xf08a4b : 0xc22fa0, transparent: true, depthWrite: false })); m.position.set(e[0], 0, 0); this.pulses.push(m); this.sound.add(m); }
    for (const d of [-1, 1]) for (let i = 0; i < 4; i++) { const m = new THREE.Mesh(new THREE.TorusGeometry(1, 0.05, 8, 32), new THREE.MeshBasicMaterial({ color: d > 0 ? 0xf08a4b : 0x2f8fc4, transparent: true, depthWrite: false })); m.userData = { d, i, x: l[0] }; m.rotation.set(0, Math.PI / 2, 0); m.rotation.x = 0; this.streams.add(m); }
    this.low.add(this.sound, this.streams); this.seabed.visible = this.low.visible = false;
  }
  private anchorChain() {
    const [x, y, z] = BOW.hawse, bed = DRAUGHT - 42, curve = new THREE.CatmullRomCurve3([new THREE.Vector3(x + 0.6, y - 1, z + 0.5), new THREE.Vector3(x + 5, y - 22, z + 2.5), new THREE.Vector3(x + 14, y - 42, z + 5), new THREE.Vector3(x + 34, bed + 0.6, z + 9), new THREE.Vector3(x + 62, bed + 0.4, z + 13)]);
    // Links, in turn upright and flat
    const link = new THREE.TorusGeometry(0.5, 0.15, 6, 12).scale(1.5, 1, 1), n = 105, m = new THREE.InstancedMesh(link, new THREE.MeshStandardMaterial({ color: 0x3b4449, roughness: 0.6, metalness: 0.5 }), n), q = new THREE.Quaternion(), tilt = new THREE.Quaternion(), to = new THREE.Matrix4();
    for (let i = 0; i < n; i++) { const at = curve.getPointAt(i / (n - 1)), t = curve.getTangentAt(i / (n - 1)); q.setFromUnitVectors(new THREE.Vector3(1, 0, 0), t).multiply(tilt.setFromAxisAngle(new THREE.Vector3(1, 0, 0), i % 2 ? Math.PI / 2 : 0)); m.setMatrixAt(i, to.compose(at, q, new THREE.Vector3(1, 1, 1))); }
    m.frustumCulled = false; m.count = 0; this.chain = m;
  }

  /** `order`: speed ordered from the engines, 0 to 1. */
  update(selected: string, data: BridgeData, order: number) {
    this.now = data; this.selected = selected; this.order = order;
    const box = this.boxes.get(selected); this.helper.visible = !!box && this.group.visible; if (box) this.helper.box.copy(box).expandByScalar(0.02);
  }
  /** What stands in the wheelhouse and on its wings. */
  get inside(): THREE.Object3D { return this.room; }
  /** Seen as dusk, so that lights show. */
  get dusk() { return this.group.visible && (this.selected === 'b-lights' || this.selected === 'b-search' || bridge.dusk); }
  tick(dt: number, roof: number, rise: number) {
    this.time += dt; const d = this.now; if (!d) return; const t = still ? 1.4 : this.time, { selected } = this;
    this.top.position.y = roof * roof * rise; this.top.visible = roof < 1;
    const low = selected === 'b-echo' || selected === 'b-log'; this.low.visible = low; this.seabed.visible = low || bridge.chain > 0; this.seabed.position.y = -bridge.underKeel; this.sound.visible = selected === 'b-echo' && d.works('b-echo'); this.streams.visible = selected === 'b-log' && d.works('b-log');
    // Screens: the radar as it sweeps, the others twice a second
    // One for each picture, the one that has waited longest: each is a large picture for the graphics card
    if (roof > 0) {
      const late = (s: Screen) => (this.time - (this.lastDraw[s.id] ?? -99)) / (s.id === 'radar' || s.id === 'radarS' ? 0.12 : s.id === 'pilot' ? 0.2 : 0.5);
      const s = this.screens.reduce<Screen | null>((a, b) => !a || late(b) > late(a) ? b : a, null); if (s && late(s) > 1) { this.lastDraw[s.id] = this.time; drawScreen(s.id, d); }
      const fresh = s && drawn[s.id] !== s.seen ? s : this.screens.find((o) => drawn[o.id] !== o.seen); if (fresh) { fresh.seen = drawn[fresh.id]!; fresh.texture.needsUpdate = true; }
    }
    // Cards of the compasses stand still while the ship turns under them. Their north lies along the length of the model
    const yaw = bridge.heading * RAD, node = (id: string, name: string) => this.nodes.get(id)?.get(name);
    for (const id of ['b-gyro', 'b-magnetic', 'b-repeater']) { const card = node(id, 'card'); if (card && (id === 'b-magnetic' || d.works(id))) card.rotation.y = -bridgeById[id]!.turn! * Math.PI / 2 + yaw; }
    const other = node('repeater-2', 'card'); if (other && d.works('b-repeater')) other.rotation.y = -bridgeById['b-repeater']!.turn! * Math.PI / 2 + yaw;
    const wheels = node('b-gyro', 'wheels'); if (wheels && d.works('b-gyro')) wheels.rotation.x += dt * 26;
    const lever = node('b-telegraph', 'lever'); if (lever) lever.rotation.x += (0.25 - this.order * 0.75 - lever.rotation.x) * Math.min(1, dt * 4);
    const stand = this.room.getObjectByName('rudder-needle'); if (stand) stand.rotation.z = -bridge.rudder * RAD;
    const wind = bridge.wind, cups = node('b-wind', 'cups'), vane = node('b-wind', 'vane'); if (cups) cups.rotation.y += dt * wind.kn * 0.5; if (vane) vane.rotation.y = -Math.PI / 2 - wind.angle * RAD + 0.06 * Math.sin(t * 2.3);
    // Heading data on its way to the screens
    this.data.visible = roof > 0 && d.works('b-gyro') && (selected === 'b-gyro' || selected === 'b-network');
    if (this.data.visible) { const m = new THREE.Matrix4(); let n = 0; for (const w of this.ways) { const l = w.getLength(); for (let s = t * 1.8 % 0.8; s < l && n < 220; s += 0.8, n++) { const p = w.getPointAt(s / l); this.dots.setMatrixAt(n, m.makeTranslation(p.x, p.y + 0.02, p.z)); } } this.dots.count = n; this.dots.instanceMatrix.needsUpdate = true; }
    const lit = this.dusk && selected !== 'b-search' && d.works('b-lights'); this.sectors.sail.visible = lit && bridge.lights === 'sail'; this.sectors.anchor.visible = lit && bridge.lights === 'anchor';
    // One long blast and a pause
    const blast = t % 9; this.rings.forEach((r, i) => { const a = blast - i * 0.8; r.visible = selected === 'b-horn' && d.works('b-horn') && a > 0 && a < 4; r.position.x = bridgeById['b-horn']!.at![0] + 1 + a * 4; r.scale.setScalar(0.5 + a * 1.7); r.material.opacity = 0.9 * (1 - a / 4); });
    this.beam.visible = selected === 'b-search' && d.works('b-search'); this.beam.rotation.y = -0.35 + 0.3 * Math.sin(t * 0.5);
    if (this.sound.visible) { const deep = bridge.underKeel, u = t / 4 % 1; this.pulses.forEach((r, i) => { const down = i < 3, a = u * 2 - (down ? 0 : 1) - (i % 3) * 0.06; r.visible = a > 0 && a < 1; const s = down ? a : 1 - a; r.position.y = -s * deep; r.scale.setScalar(0.5 + (down ? s : 1 - s * 0.6) * 5); r.material.opacity = down ? 1 : 0.8; }); }
    if (this.streams.visible) for (const m of this.streams.children as THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>[]) { const { d: way, i, x } = m.userData as { d: number; i: number; x: number }, a = (t * (way > 0 ? 0.62 : 0.42) + i / 4) % 1; m.position.set(x + way * (0.3 + a * 7), -0.2 - a * 7, 0); m.rotation.set(0, way * Math.PI / 2, 0); m.lookAt(m.parent!.localToWorld(new THREE.Vector3(x + way * 14, -14, 0))); m.scale.setScalar(0.3 + a * 1.5); m.material.opacity = 1 - a; }
    this.signals.tick(t, selected, d.works, this.distance);
    (this.chain as THREE.InstancedMesh).count = Math.ceil(bridge.chain * 105);
  }
  /** Things on the roof cannot be picked while it is off, and those under it not while it is on. */
  open(id: string, roof: number) { const d = bridgeById[id]; if (!d) return false; if (areaOf(d) !== this.area) return false; if (d.place === 'keel') return this.low.visible; if (d.place === 'inside') return true; if (d.place === 'outside') return roof < 1; return roof > 0 || Math.abs((d.at ?? d.box![0])[2]) > 25; }
  /** The smallest thing near the front, so that a screen is picked before the console it sits in. */
  pick(ray: THREE.Ray, roof = 1): { id: string; distance: number } | null {
    const at = new THREE.Vector3(), size = new THREE.Vector3(), hits: { id: string; distance: number; volume: number }[] = [];
    for (const [id, b] of this.boxes) if (id !== 'b-windows' && this.open(id, roof) && ray.intersectBox(b, at)) { b.getSize(size); hits.push({ id, distance: at.distanceTo(ray.origin), volume: size.x * size.y * size.z }); }
    const first = Math.min(...hits.map((h) => h.distance)); return hits.filter((h) => h.distance < first + 0.3).sort((a, b) => a.volume - b.volume)[0] ?? null;
  }
}
