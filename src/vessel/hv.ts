// The high-voltage exhibits on the ship. Loaded the first time they are shown. Same outside as InstrumentView.
import * as THREE from 'three';
import { EXHIBITS, exhibitById, hvShow, syncAt, type ExhibitKind } from '../core/hv';
import { byId, connections, initialState, type SimState } from '../core/network';
import type { P3 } from '../core/instruments';
import type { Load } from '../hv-drawings';
import type { CableNetwork } from './cables';
import { loadModel } from './equipment';
import SIZES from './ship-models.json';
import { M, ux, uy } from './twin-island/frame';
import { toScene } from './twin-island/ship';

const SCALE = 1.15, UP = new THREE.Vector3(0, 1, 0), RED = 0xe0402f, GLOW = 0xff7a2e, GREEN = 0x2fa45a, GREY = 0x8b959b;
const AT_SEA = initialState();
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const isHv = (id: string) => byId[id]?.voltage.startsWith('6.6 kV') ?? false;
const HV_MACHINES = Object.keys(byId).filter((id) => isHv(id) && id !== 'shore'), HV_CABLES = connections.filter((c) => isHv(c.from) && isHv(c.to));
/** Where the current of the short circuit comes from, and whether it runs against the direction of the drawing. */
const FAULT_WAY: [string, boolean][] = [['gb1', false], ['tie', true], ['propFeed', false]];

export class HvView {
  readonly group = new THREE.Group();
  readonly boxes = new Map<string, THREE.Box3>();
  readonly helper = new THREE.Box3Helper(new THREE.Box3(), RED);
  readonly ready: Promise<unknown>;
  private models = new THREE.Group();
  private zones = new THREE.Group();
  private fault = new THREE.Group();
  private marks = new THREE.Group();
  private markOf = new Map<string, THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>>();
  private pulses: THREE.InstancedMesh;
  private glow = new THREE.MeshBasicMaterial({ color: GLOW, transparent: true, opacity: 0.8, depthWrite: false, depthTest: false });
  private nodes = new Map<string, Map<string, THREE.Object3D>>();
  private lamps: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>[] = [];
  private arc = new THREE.Group();
  private time = 0;
  private at = { truck: 0, blades: 0 };
  private canvas = document.createElement('canvas');
  private screen = new THREE.CanvasTexture(this.canvas);
  private drawn = '';

  /** `machine` gives the space of a machine in the scene. */
  constructor(private cables: CableNetwork, machine: (id: string) => THREE.Box3) {
    this.canvas.width = 1140; this.canvas.height = 430; this.screen.colorSpace = THREE.SRGBColorSpace; this.screen.anisotropy = 4;
    const inScene = new THREE.Matrix4().makeScale(1 / M, 1 / M, 1 / M).setPosition(ux(0), uy(0), 0);
    for (const e of EXHIBITS) if (e.kind) { const size = SIZES[e.kind]; this.boxes.set(e.id, new THREE.Box3(new THREE.Vector3(...size.min as P3), new THREE.Vector3(...size.max as P3)).applyMatrix4(this.place(e.id)).applyMatrix4(inScene)); }
    this.ready = Promise.all(EXHIBITS.filter((e) => e.kind).map(async (e) => {
      const { content, nodes } = await loadModel(e.kind as ExhibitKind, e.id); content.applyMatrix4(this.place(e.id)); this.models.add(content); this.nodes.set(e.id, nodes);
      if (e.kind === 'sync_panel') {
        const m = new THREE.Mesh(new THREE.PlaneGeometry(1.14, 0.43), new THREE.MeshBasicMaterial({ map: this.screen })); m.position.set(0, 0.93, 0.41); content.add(m);
        for (const x of [-0.12, 0, 0.12]) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.042, 16, 10), new THREE.MeshBasicMaterial()); l.position.set(x, 1.58, 0.4); content.add(l); this.lamps.push(l); }
      }
    }));
    toScene(this.models);
    // Red boxes around everything at 6.6 kV
    const face = new THREE.MeshBasicMaterial({ color: RED, transparent: true, opacity: 0.3, depthWrite: false, depthTest: false }), edge = new THREE.LineBasicMaterial({ color: RED, depthTest: false }), line = new THREE.MeshBasicMaterial({ color: RED, transparent: true, opacity: 0.9, depthTest: false });
    for (const id of HV_MACHINES) { const b = machine(id), size = b.getSize(new THREE.Vector3()).addScalar(0.12), g = new THREE.BoxGeometry(size.x, size.y, size.z), m = new THREE.Mesh(g, face); b.getCenter(m.position); m.add(new THREE.LineSegments(new THREE.EdgesGeometry(g), edge)); this.zones.add(m); }
    for (const c of HV_CABLES) { const run = cables.runs.get(c.id); if (run) this.zones.add(new THREE.Mesh(run.mesh.geometry, line)); }
    for (const [id] of FAULT_WAY) this.fault.add(new THREE.Mesh(new THREE.TubeGeometry(cables.runs.get(id)!.curve, 240, 0.075, 8), this.glow));
    this.pulses = new THREE.InstancedMesh(new THREE.SphereGeometry(0.12, 12, 8), new THREE.MeshBasicMaterial({ color: 0xffe9c4, depthTest: false }), 160); this.pulses.frustumCulled = false; this.pulses.renderOrder = 6; this.fault.add(this.pulses);
    this.zones.traverse((o) => { o.renderOrder = 5; });
    const bang = new THREE.Mesh(new THREE.IcosahedronGeometry(0.42, 1), new THREE.MeshBasicMaterial({ color: 0xffd45a, transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false })); bang.position.copy(cables.runs.get('propFeed')!.curve.getPointAt(1)); bang.name = 'bang'; this.fault.add(bang);
    // A mark on each breaker of the two main boards, beside the panel where its cable leaves. The cable has the same colour.
    for (const c of connections) if (c.breaker && c.id !== 'tie' && (c.from === 'busA' || c.from === 'busB' || c.to === 'busA' || c.to === 'busB')) {
      const run = cables.runs.get(c.id); if (!run) continue; const from = c.from === 'busA' || c.from === 'busB', m = new THREE.Mesh(new THREE.SphereGeometry(0.1, 16, 12), new THREE.MeshBasicMaterial({ color: GREEN }));
      m.position.copy(run.curve.getPointAt(Math.min(0.5, 0.3 / Math.max(0.6, run.curve.getLength())) * (from ? 1 : -1) + (from ? 0 : 1))); this.marks.add(m, new THREE.Mesh(run.mesh.geometry, m.material)); this.markOf.set(c.id, m);
    }
    // The arc in the open panel: a white core in an orange ball
    for (const [r, color, o] of [[0.16, 0xffffff, 1], [0.42, 0xffc24a, 0.6], [0.75, 0xff7a1e, 0.25]] as const) this.arc.add(new THREE.Mesh(new THREE.IcosahedronGeometry(r, 2), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false })));
    this.arc.position.set(0, 1.2, 0.75).applyMatrix4(this.place('x-panel')).applyMatrix4(inScene); this.arc.scale.setScalar(1 / M * 1.3); this.arc.visible = false;
    this.group.name = 'High voltage'; this.group.add(this.models, this.zones, this.fault, this.marks, this.arc); this.group.traverse((o) => { o.raycast = () => {}; });
    this.zones.visible = this.fault.visible = this.marks.visible = this.helper.visible = false; this.helper.raycast = () => {};
  }
  private place(id: string) { const e = exhibitById[id]!; return new THREE.Matrix4().compose(new THREE.Vector3(...e.at!), new THREE.Quaternion().setFromAxisAngle(UP, e.turn! * Math.PI / 2), new THREE.Vector3(SCALE, SCALE, SCALE)); }

  update(selected: string, state: SimState, loads: Load[]) {
    const box = this.boxes.get(selected); this.helper.visible = !!box && this.group.visible; if (box) this.helper.box.copy(box).expandByScalar(0.03);
    this.zones.visible = selected === 'x-zones'; this.fault.visible = selected === 'x-fault'; this.marks.visible = selected === 'x-trip';
    this.models.visible = !this.zones.visible && !this.fault.visible && !this.marks.visible; // they would stand in front of it
    if (this.marks.visible) for (const [id, m] of this.markOf) { const on = !!state.closed[id], tripped = !on && !!AT_SEA.closed[id]; m.material.color.setHex(on ? GREEN : tripped ? RED : GREY); m.scale.setScalar(tripped ? 1.8 : 1); }
    this.drawLoads(loads);
  }
  private drawLoads(loads: Load[]) {
    const key = loads.map((l) => Math.round(l.percent) + String(l.on)).join(); if (key === this.drawn) return; this.drawn = key; const c = this.canvas.getContext('2d')!;
    c.fillStyle = '#f7f9fa'; c.fillRect(0, 0, 1140, 430); c.textAlign = 'center'; c.textBaseline = 'middle';
    loads.forEach((l, i) => { const x = 30 + i * 184, h = Math.min(1, Math.max(0, l.percent / 100)) * 280; c.fillStyle = '#e1e7ea'; c.fillRect(x, 24, 150, 280); c.fillStyle = l.percent > 85 ? '#a86400' : '#2f8f4e'; c.fillRect(x, 304 - h, 150, h); c.fillStyle = '#16242b'; c.font = '600 40px "IBM Plex Sans", sans-serif'; c.fillText(l.name, x + 75, 340); c.font = '500 36px "IBM Plex Sans", sans-serif'; c.fillText(l.on ? `${Math.round(l.percent)} %` : 'Off', x + 75, 392); });
    c.fillStyle = '#b42323'; c.fillRect(14, 64, 1112, 4); this.screen.needsUpdate = true;
  }
  tick(dt: number) {
    this.time += dt; const follow = (now: number, to: number, speed: number) => now + Math.max(-dt * speed, Math.min(dt * speed, to - now));
    // The open panel follows the steps
    const panel = this.nodes.get('x-panel'); this.at.truck = follow(this.at.truck, hvShow.stage >= 2 ? 1 : 0, 0.5); this.at.blades = follow(this.at.blades, hvShow.stage >= 5 ? 1 : 0, 1.4);
    const truck = panel?.get('truck'), lock = panel?.get('lock'), blades = panel?.get('blades');
    if (truck) truck.position.z = this.at.truck * 0.62; if (lock) { lock.visible = hvShow.stage >= 3; lock.position.z = 0.62; } if (blades) blades.rotation.x = (1 - this.at.blades) * 1.15;
    // The two breakers and the earth switch open and close again and again
    const t = still ? 0 : this.time % 6, open = t < 2 ? 0 : t < 2.25 ? (t - 2) / 0.25 : t < 5 ? 1 : t < 5.3 ? 1 - (t - 5) / 0.3 : 0;
    for (const id of ['x-vacuum', 'x-sf6']) { const n = this.nodes.get(id), moving = n?.get('moving'), arc = n?.get('arc'); if (moving) moving.position.y = (id === 'x-sf6' ? -0.07 : -0.034) * open + (id === 'x-sf6' ? 0.07 : 0.034); if (arc) { arc.visible = t > 2.05 && t < 2.6; arc.scale.x = arc.scale.z = 0.8 + 0.4 * Math.random(); } }
    const sw = this.nodes.get('x-earth')?.get('blades'); if (sw) sw.rotation.x = (still ? 0 : THREE.MathUtils.smoothstep(Math.cos(this.time * 0.7), -0.2, 0.1)) * 1.1;
    const sync = syncAt(still ? 14 : performance.now() / 1000), needle = this.nodes.get('x-sync')?.get('needle'); if (needle) needle.rotation.z = -sync.angle;
    for (const l of this.lamps) l.material.color.setHex(0x4a5257).lerp(new THREE.Color(0xfff3c4), Math.abs(Math.sin(sync.angle / 2)));
    this.arc.visible = hvShow.arc && this.group.visible; if (this.arc.visible) this.arc.children.forEach((m, i) => { m.scale.setScalar(still ? 1 : 0.8 + 0.5 * Math.random()); m.rotation.set(this.time * 9, this.time * 7 + i, 0); });
    if (this.fault.visible) {
      this.glow.opacity = still ? 0.85 : 0.65 + 0.3 * Math.sin(this.time * 9); const m = new THREE.Matrix4(); let n = 0;
      for (const [id, back] of FAULT_WAY) { const curve = this.cables.runs.get(id)!.curve, length = curve.getLength(); for (let d = still ? 0.3 : this.time * 5 % 0.9; d < length && n < 160; d += 0.9, n++) { const p = curve.getPointAt(back ? 1 - d / length : d / length); this.pulses.setMatrixAt(n, m.makeTranslation(p.x, p.y, p.z)); } }
      this.pulses.count = n; this.pulses.instanceMatrix.needsUpdate = true; this.fault.getObjectByName('bang')!.scale.setScalar(still ? 1 : 0.8 + 0.4 * Math.random());
    }
  }
  /** The exhibits step aside for what is all over the ship. */
  get modelsShown() { return this.models.visible; }
  pick(ray: THREE.Ray): { id: string; distance: number } | null {
    if (!this.models.visible) return null;
    let best: { id: string; distance: number } | null = null; const at = new THREE.Vector3();
    for (const [id, b] of this.boxes) { if (!ray.intersectBox(b, at)) continue; const distance = at.distanceTo(ray.origin); if (!best || distance < best.distance) best = { id, distance }; }
    return best;
  }
}
