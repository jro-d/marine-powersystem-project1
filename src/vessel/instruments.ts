// The instruments on the ship and the cables that carry their signals. Loaded the first time they are shown.
// The devices use the models of the equipment viewer, drawn larger than life so that they can be found on a 400 m ship.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CARRIERS, DEVICES, INSTRUMENTS, deviceById, type DeviceKind, type InstrumentSystem, type P3 } from '../core/instruments';
import { bodyGeometry, bodyMaterial, loadModel } from './equipment';
import SIZES from './ship-models.json';
import { ux, uy } from './twin-island/frame';
import { toScene } from './twin-island/ship';

/** The light models are ten times life size, except the cabinet. Here they become about one and a half metres. */
const SCALE: Record<DeviceKind, number> = { pressure_gauge: 0.72, pressure_transducer: 0.56, pressure_transmitter: 0.5, dp_transmitter: 0.45, rtd_sensor: 0.46, thermocouple: 0.46, radar_level: 0.52, float_switch: 0.5, sight_glass: 0.5, fuel_flow_meter: 0.45, mag_flow_meter: 0.45, junction_box: 0.5, safety_barrier: 0.6, communicator: 0.55, signal_cabinet: 1.15 };
/** Where the cable leaves each model, in the units of the model (x across, y up, z to the front). */
const CABLE_END: Partial<Record<DeviceKind, P3>> = { pressure_transducer: [0.36, 2.72, 0], pressure_transmitter: [1.5, 2.05, 0], dp_transmitter: [1.5, 2.5, 0], rtd_sensor: [1.4, 3.15, 0], thermocouple: [1.4, 3.25, 0], radar_level: [1.5, 2.85, 0], float_switch: [1.1, 0.1, 0], fuel_flow_meter: [1.5, 3.05, 0], mag_flow_meter: [1.5, 3.4, 0] };
const SIGNAL = 0xb0268f, PULSE = 0xffd3f3, FAINT = 0x9d8fa0, DEAD = 0x87929a, MAX = 420;
const v3 = (p: P3) => new THREE.Vector3(...p), UP = new THREE.Vector3(0, 1, 0);
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

interface Cable { from: string; curve: THREE.CurvePath<THREE.Vector3>; length: number; mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>; phase: number }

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

  constructor(private readings: InstrumentSystem) {
    const g = this.group; g.name = 'Instruments';
    const stands: THREE.BufferGeometry[] = [], post = (x: number, z: number, y0: number, y1: number) => stands.push(bodyGeometry(new THREE.CylinderGeometry(0.06, 0.06, y1 - y0, 8).translate(x, (y0 + y1) / 2, z), 0x66737c, 0.6));
    for (const d of DEVICES) {
      const s = SCALE[d.kind], size = SIZES[d.kind], place = this.place(d.id);
      this.boxes.set(d.id, new THREE.Box3(new THREE.Vector3(...size.min as P3), new THREE.Vector3(...size.max as P3)).applyMatrix4(place).applyMatrix4(new THREE.Matrix4().makeScale(1 / 4, 1 / 4, 1 / 4)).translate(new THREE.Vector3(ux(0), uy(0), 0)));
      if (d.id === 'JB-1' || d.id === 'JB-2') for (const k of [-0.6, 0.6]) post(d.at[0] - 0.12, d.at[2] + k, 2.35, d.at[1] + 2.3 * s);
      if (d.id === 'HC-1') { post(d.at[0] - 0.2, d.at[2], 2.35, d.at[1] + 0.6); stands.push(bodyGeometry(new THREE.BoxGeometry(0.6, 0.06, 1.2).translate(d.at[0], d.at[1] + 0.05, d.at[2]), 0x66737c, 0.6)); }
    }
    g.add(new THREE.Mesh(mergeGeometries(stands)!, bodyMaterial));
    this.ready = Promise.all(DEVICES.map(async (d) => {
      const { content, nodes } = await loadModel(d.kind, d.id); content.applyMatrix4(this.place(d.id)); g.add(content);
      if (d.kind === 'pressure_gauge') this.needle = nodes.get('pointer');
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
      this.cable(i.id, points, 0.045);
    }
    for (const c of CARRIERS) if (c.next) {
      const top = SIZES[c.kind].max[1] * SCALE[c.kind], start: P3 = [c.at[0], c.at[1] + (c.kind === 'junction_box' ? top : 0.1), c.at[2]], to = deviceById[c.next]!;
      const end: P3 = c.next === 'SB-1' ? [to.at[0], to.at[1] + 0.15, to.at[2]] : [to.at[0], to.at[1] + 0.1, to.at[2] + Math.sign(c.at[2]) * 0.3], via = c.via ?? [[c.at[0], c.at[1] + 0.1, end[2]] as P3];
      this.cable(c.id, [start, ...via, ...(c.via ? [[c.via.at(-1)![0], end[1], c.via.at(-1)![2]] as P3] : []), end], 0.09);
    }
    this.pulses = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), new THREE.MeshBasicMaterial({ color: PULSE }), MAX); this.pulses.frustumCulled = false; this.pulses.renderOrder = 5; this.pulses.raycast = () => {}; g.add(this.pulses);
    this.helper.visible = false; this.helper.raycast = () => {};
    toScene(g);
  }

  private place(id: string) { const d = deviceById[id]!, s = SCALE[d.kind]; return new THREE.Matrix4().compose(v3(d.at), new THREE.Quaternion().setFromAxisAngle(UP, d.turn * Math.PI / 2), new THREE.Vector3(s, s, s)); }
  private cable(from: string, raw: P3[], r: number) {
    const points = raw.map(v3).filter((p, i, all) => !i || p.distanceTo(all[i - 1]) > 0.02), curve = new THREE.CurvePath<THREE.Vector3>(), parts: THREE.BufferGeometry[] = [];
    points.forEach((p, i) => {
      if (i < points.length - 1) parts.push(new THREE.SphereGeometry(r, 8, 6).translate(p.x, p.y, p.z)); if (!i) return;
      const a = points[i - 1], d = p.clone().sub(a), l = d.length(); curve.add(new THREE.LineCurve3(a, p));
      parts.push(new THREE.CylinderGeometry(r, r, l, 8, 1, true).translate(0, l / 2, 0).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, d.normalize())).translate(a.x, a.y, a.z));
    });
    const mesh = new THREE.Mesh(mergeGeometries(parts)!, new THREE.MeshBasicMaterial({ color: SIGNAL, transparent: true, depthWrite: false })); mesh.raycast = () => {}; this.group.add(mesh);
    this.cables.push({ from, curve, length: curve.getLength(), mesh, phase: 0 });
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

  /** `path`: the signal that is being followed, from the instrument to the cabinet. */
  update(selected: string, path: string[]) {
    this.path = path; const box = this.boxes.get(selected); this.helper.visible = !!box && this.group.visible; if (box) this.helper.box.copy(box).expandByScalar(0.03);
    for (const c of this.cables) { const lit = !path.length || path.includes(c.from); c.mesh.material.color.setHex(!this.readings.powered ? DEAD : lit ? SIGNAL : FAINT); c.mesh.material.opacity = lit ? 1 : 0.2; }
    this.drawScreen();
  }
  /** Pulses run faster when a reading is higher. */
  tick(dt: number) {
    if (this.needle) this.needle.rotation.z = -(this.readings.fraction('PI-101') - 0.5) * Math.PI * 1.5;
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), size = new THREE.Vector3(); let n = 0;
    if (this.readings.powered) for (const c of this.cables) {
      const lit = this.path.includes(c.from); if (this.path.length && !lit) continue;
      const source = c.from in this.readings.value ? c.from : this.path[0], mA = source ? this.readings.mA(source) : 12, gap = lit ? 2.2 : 4, r = lit ? 0.15 : 0.1;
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
