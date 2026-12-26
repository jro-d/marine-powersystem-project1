// The instruments on the ship and the cables that carry their signals. Loaded the first time they are shown.
// The devices use the models of the equipment viewer, drawn larger than life so that they can be found on a 400 m ship.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ACTORS, BRIDGE_CABLE, CARRIERS, DEVICES, INSTRUMENTS, STARTERS, deviceById, instrumentById, type DeviceKind, type InstrumentSystem, type P3 } from '../core/instruments';
import type { ControlSystem } from '../core/control';
import { consoleScreens } from '../control-screens';
import { bodyGeometry, bodyMaterial, loadModel } from './equipment';
import SIZES from './ship-models.json';
import { ux, uy } from './twin-island/frame';
import { toScene } from './twin-island/ship';

/** The light models are ten times life size, except the cabinets and the console. Here they become about one and a half metres. */
const SCALE: Record<DeviceKind, number> = { pressure_gauge: 0.72, pressure_transducer: 0.56, pressure_transmitter: 0.5, dp_transmitter: 0.45, rtd_sensor: 0.46, thermocouple: 0.46, radar_level: 0.52, float_switch: 0.5, sight_glass: 0.5, fuel_flow_meter: 0.45, mag_flow_meter: 0.45, junction_box: 0.5, safety_barrier: 0.6, communicator: 0.55, signal_cabinet: 1.15, direct_starter: 0.32, star_delta_starter: 0.3, soft_starter: 0.3, variable_speed_drive: 0.3, plc_rack: 0.42, network_cabinet: 1.1, control_valve: 0.4, alarm_light: 0.36, control_console: 1.12, bridge_panel: 1.12 };
/** Where the cable leaves each model, in the units of the model (x across, y up, z to the front). */
const CABLE_END: Partial<Record<DeviceKind, P3>> = { pressure_transducer: [0.36, 2.72, 0], pressure_transmitter: [1.5, 2.05, 0], dp_transmitter: [1.5, 2.5, 0], rtd_sensor: [1.4, 3.15, 0], thermocouple: [1.4, 3.25, 0], radar_level: [1.5, 2.85, 0], float_switch: [1.1, 0.1, 0], fuel_flow_meter: [1.5, 3.05, 0], mag_flow_meter: [1.5, 3.4, 0] };
const SIGNAL = 0xb0268f, PULSE = 0xffd3f3, FAINT = 0x9d8fa0, DEAD = 0x87929a, MAX = 420;
const v3 = (p: P3) => new THREE.Vector3(...p), UP = new THREE.Vector3(0, 1, 0);
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Small lamps on the models, in the units of the model: the contactors of a starter, and the cards of the PLC. */
const LAMPS: Partial<Record<DeviceKind, P3[]>> = { direct_starter: [[-0.8, 2.95, 0.25]], star_delta_starter: [[-1.75, 3.8, 0.25], [0, 3.8, 0.25], [1.75, 3.8, 0.25]], soft_starter: [[1.55, 3.3, 0.11]], variable_speed_drive: [[-0.36, 4.65, 1.5]] };
const LAMP_ON = new THREE.MeshBasicMaterial({ color: 0x35c46f }), LAMP_OFF = new THREE.MeshBasicMaterial({ color: 0x59656c }), lampBox = new THREE.BoxGeometry(0.42, 0.42, 0.06), ledBox = new THREE.BoxGeometry(0.1, 0.1, 0.04);
const cardLed = (card: number, n: number): P3 => [-0.35 + 0.68 * card - 0.205 + 0.13 * (n % 4), 1.0 - 0.13 * Math.floor(n / 4), 0.39];
/** Parts that the drawings point at: middle and half size, in the units of the model. */
const contactorAt = (x: number, y: number): [P3, P3] => [[x, y, -0.3], [0.62, 0.68, 0.66]], relayAt = (x: number, y: number): [P3, P3] => [[x, y, -0.3], [0.6, 0.45, 0.6]];
const BITS: Partial<Record<DeviceKind, Record<string, [P3, P3]>>> = {
  direct_starter: { k1: contactorAt(-0.8, 2.95), overload: relayAt(-0.8, 1.85) }, star_delta_starter: { k1: contactorAt(-1.75, 3.8), k2: contactorAt(0, 3.8), k3: contactorAt(1.75, 3.8), overload: relayAt(-1.75, 2.6) },
  soft_starter: { k1: contactorAt(1.55, 3.3), thyristors: [[-0.6, 3, 0.1], [1.2, 1.4, 0.6]] }, variable_speed_drive: { rectifier: [[-0.7, 3.35, 0.4], [0.62, 0.6, 1.1]], transistors: [[0.7, 3.35, 0.4], [0.62, 0.6, 1.1]] }
};
/** The engine control room: between the main switchboards, open at the top. */
const ROOM = { x0: 109.6, x1: 120.6, z: 4.7, floor: 22.04, height: 2.6 };

interface Cable { from: string; to: string; curve: THREE.CurvePath<THREE.Vector3>; length: number; mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>; phase: number }

export class InstrumentView {
  readonly group = new THREE.Group();
  /** Space taken by each device, in scene units, for clicks, labels and the camera. */
  readonly boxes = new Map<string, THREE.Box3>();
  readonly helper = new THREE.Box3Helper(new THREE.Box3(), SIGNAL);
  /** Settles when all models are in place. */
  readonly ready: Promise<unknown>;
  private cables: Cable[] = [];
  private needle?: THREE.Object3D;
  private pulses: THREE.InstancedMesh;
  private screen = this.makeScreen();
  private path: string[] = [];
  private onScreen = '';
  private screens: THREE.CanvasTexture[] = [];
  private screensDrawn = -1;
  private lamps = new Map<string, THREE.Mesh[]>();
  private pointer?: THREE.Object3D;
  private flash = new THREE.MeshBasicMaterial({ color: 0xffb52e, transparent: true });
  private time = 0;
  /** A frame around one part of a device, which its drawing points at. */
  private bit = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2), new THREE.MeshBasicMaterial({ color: 0xffb52e, transparent: true, opacity: 0.32, depthTest: false }));
  private bitOf = '';

  constructor(private readings: InstrumentSystem, private control: ControlSystem) {
    const g = this.group; g.name = 'Instruments';
    const stands: THREE.BufferGeometry[] = [], post = (x: number, z: number, y0: number, y1: number) => stands.push(bodyGeometry(new THREE.CylinderGeometry(0.06, 0.06, y1 - y0, 8).translate(x, (y0 + y1) / 2, z), 0x66737c, 0.6));
    for (const d of DEVICES) {
      const s = SCALE[d.kind], size = SIZES[d.kind], place = this.place(d.id);
      this.boxes.set(d.id, new THREE.Box3(new THREE.Vector3(...size.min as P3), new THREE.Vector3(...size.max as P3)).applyMatrix4(place).applyMatrix4(new THREE.Matrix4().makeScale(1 / 4, 1 / 4, 1 / 4)).translate(new THREE.Vector3(ux(0), uy(0), 0)));
      if (d.id === 'JB-1' || d.id === 'JB-2') for (const k of [-0.6, 0.6]) post(d.at[0] - 0.12, d.at[2] + k, 2.35, d.at[1] + 2.3 * s);
      if (d.id.startsWith('ST-') || d.id === 'PLC-1') for (const k of [-0.55, 0.55]) d.id === 'PLC-1' ? post(d.at[0] + 0.2, d.at[2] + k, 22, d.at[1] + 0.4) : post(d.at[0] + k, d.at[2] + 0.42, 22, d.at[1] + 1.9);
      if (d.id === 'HL-1') post(d.at[0], d.at[2], 2.35, d.at[1]);
      if (d.id === 'TCV-231') post(d.at[0], d.at[2], 2.35, d.at[1] + 0.2);
      if (d.id === 'HC-1') { post(d.at[0] - 0.2, d.at[2], 2.35, d.at[1] + 0.6); stands.push(bodyGeometry(new THREE.BoxGeometry(0.6, 0.06, 1.2).translate(d.at[0], d.at[1] + 0.05, d.at[2]), 0x66737c, 0.6)); }
    }
    g.add(new THREE.Mesh(mergeGeometries(stands)!, bodyMaterial), this.room());
    this.ready = Promise.all(DEVICES.map(async (d) => {
      const { content, nodes } = await loadModel(d.kind, d.id); content.applyMatrix4(this.place(d.id)); g.add(content);
      if (d.kind === 'pressure_gauge') this.needle = nodes.get('pointer');
      if (d.kind === 'control_valve') this.pointer = nodes.get('pointer');
      if (d.kind === 'alarm_light') { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.43, 0.43, 0.58, 24).translate(0, 3.28, 0), this.flash); m.raycast = () => {}; content.add(m); }
      if (d.kind === 'control_console') consoleScreens.console.forEach((canvas, i) => {
        const map = new THREE.CanvasTexture(canvas); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4; this.screens.push(map);
        const tilt = new THREE.Group(), m = new THREE.Mesh(new THREE.PlaneGeometry(1.14, 0.66), new THREE.MeshBasicMaterial({ map })); m.position.set(0, 0.36, 0.03); m.raycast = () => {};
        tilt.position.set((i - 1) * 1.3, 1.12, -0.2); tilt.rotation.x = -10 * Math.PI / 180; tilt.add(m); content.add(tilt); // 0.2 behind the middle and leaning back, as in the model
      });
      if (d.kind === 'bridge_panel') consoleScreens.bridge.forEach((canvas, i) => {
        const map = new THREE.CanvasTexture(canvas); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4; this.screens.push(map);
        const m = new THREE.Mesh(new THREE.PlaneGeometry(0.64, 0.4), new THREE.MeshBasicMaterial({ map })); m.position.set(i * 0.74 - 0.37, 1.31, -0.136); m.raycast = () => {}; content.add(m);
      });
      const spots = d.kind === 'plc_rack' ? Array.from({ length: 32 }, (_, n) => cardLed(n >> 3, n & 7)) : LAMPS[d.kind];
      if (spots) this.lamps.set(d.id, spots.map((p) => { const m = new THREE.Mesh(d.kind === 'plc_rack' ? ledBox : lampBox, LAMP_OFF); m.position.set(...p); m.raycast = () => {}; content.add(m); return m; }));
      if (d.kind === 'signal_cabinet') { this.screen.mesh.position.set(0, 1.46, 0.356); content.add(this.screen.mesh); }
    }));

    // Every instrument to its box, along the ship first, then down and across; then one cable from each box
    const slot = new Map<string, number>();
    for (const i of INSTRUMENTS) if (i.box) {
      const box = CARRIERS.find((c) => c.id === i.box)!, n = slot.get(i.box) ?? 0, off = (n - 3.5) * 0.15; slot.set(i.box, n + 1);
      const start = v3(CABLE_END[i.kind]!).applyMatrix4(this.place(i.id)).toArray() as P3, low = box.at[1] - 0.95, y = box.at[1] - 0.35;
      const last = i.via?.at(-1) ?? start, points: P3[] = [start, ...(i.via ?? [])];
      if (box.turn === 0) points.push([last[0], last[1], box.at[2]], [last[0], low, box.at[2]], [box.at[0] + off, low, box.at[2]], [box.at[0] + off, y, box.at[2]]);
      else { const z = box.at[2] + off; points.push([box.at[0], last[1], last[2]], [box.at[0], low - n * 0.06, last[2]], [box.at[0], low - n * 0.06, z], [box.at[0], y, z]); }
      this.cable(i.id, i.box, points, 0.045);
    }
    for (const c of CARRIERS) if (c.next) {
      const top = SIZES[c.kind].max[1] * SCALE[c.kind], start: P3 = [c.at[0], c.at[1] + (c.kind === 'junction_box' ? top : 0.1), c.at[2]], to = deviceById[c.next]!;
      const end: P3 = c.next === 'SB-1' ? [to.at[0], to.at[1] + 0.15, to.at[2]] : [to.at[0], to.at[1] + 0.1, to.at[2] + Math.sign(c.at[2]) * 0.3], via = c.via ?? [[c.at[0], c.at[1] + 0.1, end[2]] as P3];
      this.cable(c.id, c.next, [start, ...via, ...(c.via ? [[c.via.at(-1)![0], end[1], c.via.at(-1)![2]] as P3] : []), end], 0.09);
    }
    { const n = deviceById['NET-1']!.at; this.cable('NET-1', 'BR-1', [[n[0], n[1] + 2.2, n[2]], ...BRIDGE_CABLE], 0.09); }
    for (const a of [...ACTORS, ...STARTERS]) this.cable('PLC-1', a.id, a.order, 0.06);
    for (const s of STARTERS) this.cable(s.id, s.motor, s.power, 0.09);
    this.pulses = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), new THREE.MeshBasicMaterial({ color: PULSE }), MAX); this.pulses.frustumCulled = false; this.pulses.renderOrder = 5; this.pulses.raycast = () => {}; g.add(this.pulses);
    this.bit.visible = false; this.bit.renderOrder = 6; this.bit.raycast = () => {}; this.bit.add(new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(2, 2, 2)), new THREE.LineBasicMaterial({ color: 0xffb52e, depthTest: false }))); this.bit.children[0].renderOrder = 7; this.bit.children[0].raycast = () => {}; g.add(this.bit);
    this.helper.visible = false; this.helper.raycast = () => {};
    toScene(g);
  }

  private place(id: string) { const d = deviceById[id]!, s = SCALE[d.kind]; return new THREE.Matrix4().compose(v3(d.at), new THREE.Quaternion().setFromAxisAngle(UP, d.turn * Math.PI / 2), new THREE.Vector3(s, s, s)); }
  /** Floor, glass walls and corner posts of the control room, so that it reads as a room without hiding what is in it. */
  private room() {
    const { x0, x1, z, floor, height } = ROOM, g = new THREE.Group(), cx = (x0 + x1) / 2, w = x1 - x0, frame: THREE.BufferGeometry[] = [], bar = (a: P3, size: P3) => frame.push(bodyGeometry(new THREE.BoxGeometry(...size).translate(...a), 0x4d5a62, 0.6));
    const deck = new THREE.Mesh(new THREE.BoxGeometry(w, 0.05, z * 2).translate(cx, floor, 0), new THREE.MeshStandardMaterial({ color: 0xd3dade, roughness: 0.9 })); deck.receiveShadow = true;
    for (const x of [x0, cx, x1]) for (const s of [-1, 1]) bar([x, floor + height / 2, s * z], [0.09, height, 0.09]);
    for (const y of [floor + 0.05, floor + 1, floor + height]) { for (const s of [-1, 1]) bar([cx, y, s * z], [w, 0.07, 0.07]); for (const x of [x0, x1]) bar([x, y, 0], [0.07, 0.07, z * 2]); }
    const glass = new THREE.MeshBasicMaterial({ color: 0xbfd6e2, transparent: true, opacity: 0.12, depthWrite: false, side: THREE.DoubleSide });
    for (const s of [-1, 1]) g.add(new THREE.Mesh(new THREE.PlaneGeometry(w, height).translate(cx, floor + height / 2, s * z), glass));
    g.add(new THREE.Mesh(new THREE.PlaneGeometry(z * 2, height).rotateY(Math.PI / 2).translate(x1, floor + height / 2, 0), glass), deck, new THREE.Mesh(mergeGeometries(frame)!, bodyMaterial)); g.traverse((o) => { o.raycast = () => {}; }); return g;
  }
  private cable(from: string, to: string, raw: P3[], r: number) {
    const points = raw.map(v3).filter((p, i, all) => !i || p.distanceTo(all[i - 1]) > 0.02), curve = new THREE.CurvePath<THREE.Vector3>(), parts: THREE.BufferGeometry[] = [];
    points.forEach((p, i) => {
      if (i < points.length - 1) parts.push(new THREE.SphereGeometry(r, 8, 6).translate(p.x, p.y, p.z)); if (!i) return;
      const a = points[i - 1], d = p.clone().sub(a), l = d.length(); curve.add(new THREE.LineCurve3(a, p));
      parts.push(new THREE.CylinderGeometry(r, r, l, 8, 1, true).translate(0, l / 2, 0).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, d.normalize())).translate(a.x, a.y, a.z));
    });
    const mesh = new THREE.Mesh(mergeGeometries(parts)!, new THREE.MeshBasicMaterial({ color: SIGNAL, transparent: true, depthWrite: false })); mesh.raycast = () => {}; this.group.add(mesh);
    this.cables.push({ from, to, curve, length: curve.getLength(), mesh, phase: 0 });
  }
  /** The screen in the cabinet door, with the live values. */
  private makeScreen() {
    const canvas = document.createElement('canvas'); canvas.width = 640; canvas.height = 460;
    const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace; texture.anisotropy = 4;
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.44, 0.316), new THREE.MeshBasicMaterial({ map: texture })); mesh.raycast = () => {};
    return { canvas, texture, mesh };
  }
  private drawScreen() {
    const r = this.readings, rows = INSTRUMENTS.filter((i) => i.box), text = rows.map((i) => r.shown(i.id)), chosen = this.path[0], key = text.join() + chosen; if (key === this.onScreen) return; this.onScreen = key;
    const { canvas, texture } = this.screen, c = canvas.getContext('2d')!; c.fillStyle = '#f4f6f7'; c.fillRect(0, 0, 640, 460); c.textBaseline = 'middle';
    rows.forEach((i, n) => {
      const x = n % 2 * 320, y = Math.floor(n / 2) * 57; if (i.id === chosen) { c.fillStyle = '#f0d3ea'; c.fillRect(x, y, 320, 57); }
      c.fillStyle = '#46545d'; c.font = '500 25px "IBM Plex Sans", sans-serif'; c.textAlign = 'left'; c.fillText(i.id, x + 14, y + 29);
      c.fillStyle = r.odd(i.id) ? '#b42323' : '#16242b'; c.font = '600 27px "IBM Plex Sans", sans-serif'; c.textAlign = 'right'; c.fillText(text[n], x + 306, y + 29);
      c.fillStyle = '#d5dce0'; c.fillRect(x, y + 56, 320, 1);
    });
    c.fillRect(319, 0, 2, 460); texture.needsUpdate = true;
  }

  /** Light up one part of a device. */
  showBit(id: string, name: string) {
    const found = BITS[deviceById[id]!.kind]?.[name]; this.bitOf = found ? id : ''; this.bit.visible = !!found; if (!found) return;
    this.bit.matrixAutoUpdate = false; this.bit.matrix.copy(this.place(id)).multiply(new THREE.Matrix4().compose(v3(found[0]), new THREE.Quaternion(), v3(found[1]))); this.bit.matrixWorldNeedsUpdate = true;
  }
  /** `path`: the signal that is being followed, from the instrument to the cabinet. */
  update(selected: string, path: string[]) {
    if (this.bitOf && this.bitOf !== selected) { this.bitOf = ''; this.bit.visible = false; }
    this.path = path; const box = this.boxes.get(selected); this.helper.visible = !!box && this.group.visible; if (box) this.helper.box.copy(box).expandByScalar(0.03);
    for (const c of this.cables) { const lit = this.isLit(c); c.mesh.material.color.setHex(!this.readings.powered ? DEAD : lit ? SIGNAL : FAINT); c.mesh.material.opacity = lit ? 1 : 0.2; }
    this.drawScreen();
    const light = (id: string, on: (n: number) => boolean) => this.lamps.get(id)?.forEach((m, n) => { m.material = on(n) ? LAMP_ON : LAMP_OFF; }), inputs = INSTRUMENTS.filter((i) => i.box && i.kind !== 'float_switch');
    for (const s of STARTERS) { const closed = this.control.closed(s.id); light(s.id, (n) => closed[n]); }
    // PLC lamps: two cards of instruments, one of contacts, one of outputs
    light('PLC-1', (n) => n < 16 ? this.readings.powered && !!inputs[n] : n < 24 ? n === 16 ? this.readings.value['LS-321'] > 0.5 : this.running(n - 17) : n === 24 ? this.control.alarm : this.running(n - 25));
    if (this.screensDrawn !== consoleScreens.version && this.screens.length) { this.screensDrawn = consoleScreens.version; for (const t of this.screens) t.needsUpdate = true; }
  }
  private running(n: number) { return !!STARTERS[n] && this.control.phase(STARTERS[n].id) !== 'off'; }
  /** On the way that is being followed. With nothing chosen, all measuring cables are lit and the orders are faint. */
  private isLit(c: Cable) { return this.path.length ? this.path.some((id, i) => id === c.from && this.path[i + 1] === c.to) : !(deviceById[c.from]?.topic === 'starters' || deviceById[c.to]?.topic === 'starters' || ACTORS.some((a) => a.id === c.to)); }
  /** Pulses run faster when a reading is higher. */
  tick(dt: number) {
    this.time += dt; this.flash.opacity = !this.control.alarm ? 0 : still || this.time % 1 < 0.55 ? 1 : 0.15;
    if (this.pointer) this.pointer.position.y = 3.3 + this.control.valve * 0.6;
    if (this.needle) this.needle.rotation.z = -(this.readings.fraction('PI-101') - 0.5) * Math.PI * 1.5;
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), size = new THREE.Vector3(); let n = 0;
    if (this.readings.powered) for (const c of this.cables) {
      const lit = this.path.length > 0 && this.isLit(c); if (!this.isLit(c)) continue; const starter = STARTERS.find((s) => s.id === c.from || s.id === c.to); if (starter && this.control.phase(starter.id) === 'off' || c.to === 'HL-1' && !this.control.alarm) continue;
      const source = instrumentById[c.from] ? c.from : this.path[0], mA = instrumentById[source] ? this.readings.mA(source) : 12, gap = lit ? 2.2 : 4, r = lit ? 0.15 : 0.1;
      if (!still) c.phase = (c.phase + dt * (1 + mA * 0.35)) % gap;
      for (let at = c.phase; at < c.length && n < MAX; at += gap, n++) this.pulses.setMatrixAt(n, m.compose(c.curve.getPointAt(at / c.length), q, size.setScalar(r)));
    }
    this.pulses.count = n; this.pulses.instanceMatrix.needsUpdate = true;
  }
  /** The device under the pointer, and how far away it is. */
  pick(ray: THREE.Ray): { id: string; distance: number } | null {
    let best: { id: string; distance: number } | null = null; const at = new THREE.Vector3();
    for (const [id, b] of this.boxes) { if (!ray.intersectBox(b, at)) continue; const distance = at.distanceTo(ray.origin); if (!best || distance < best.distance) best = { id, distance }; }
    return best;
  }
}
