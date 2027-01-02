import { breathe, nearFirst, nextPicture, pace } from './lean';
import { Sharpness } from './sharpness';
import type { Ship } from './twin-island/kit';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  BatchedRenderer,
  ParticleSystem,
  ConstantValue,
  IntervalValue,
  ConstantColor,
  ColorRange,
  SphereEmitter,
  ConeEmitter,
  RenderMode,
  SizeOverLife,
  PiecewiseBezier,
  Bezier,
  Vector4 as QuarksVector4
} from 'three.quarks';
import { byId, connections, equipment, flowsBackwards, shaftLineOf, type ShaftKey, type SimState, type Connection, connectionState } from '../core/network';
import { createVessel, vesselTanks, setThrusterCutaway, setVesselHullLook, setVesselHullVisible, setWireDuctLook, setBridgeRoof, setHouse, setStores, setWalkDecks, openHold, ROOF_RISE } from './vessel';
import { animateEquipment, createRadars, fadeEquipment, rudderAngle, createVesselEquipment } from './equipment';
import { CONTENTS, TANKS, tankById } from '../core/tanks';
import { GROUPS, nameOf, type Group, type GroupId } from '../core/groups';
import { RADARS, FUNNEL_TOPS } from './twin-island/islands';
import { HOLDS, RUDDERS, shell } from './twin-island/ship';
import { ux, uy } from './twin-island/frame';
import { Water } from './surroundings';
import { OpenSea, dim, still } from './open-sea';
import { Sway } from './sway';
import type { PortView } from './port';
import type { LongBeach } from './long-beach';
import { PORT_ITEMS, portById, type PortId } from '../core/port';
import type { InstrumentView } from './instruments';
import type { HvView } from './hv';
import type { BridgeView } from './bridge';
import type { RoomsView } from './rooms';
import type { DrillView } from './drills';
import type { Ask, WalkView } from './walk';
import type { TraceLine, TraceNode, TraceView } from './trace';
import { SERVICES, type Piece, type Service } from './pipe-work';
import { focusedCircuit, hasPower } from '../core/trace';
import { AUX, CASING, DECK, HOLD, STEERING, THRUSTERS as THRUSTER_ROOM } from '../core/walk-ship';
import type { Steps } from '../core/walk';
import { HOUSE_MACHINES, ROOMS, roomById, type OpenLevel } from '../core/rooms';
import { SAFETY, safetyById } from '../core/safety';
import { BRIDGE, bridge, bridgeById, type BridgeData } from '../core/bridge';
import { LOOKS } from '../core/radio';
import { EXHIBITS, EXHIBIT_SIDE, exhibitById } from '../core/hv';
import type { Load } from '../hv-drawings';
import type { WorkView } from '../core/port-work';
import type { ControlSystem } from '../core/control';
import { DEVICES, OPEN_SIDE, deviceById, instrumentById, type InstrumentSystem } from '../core/instruments';
import { CABLE_COLOR, CableNetwork, LANE, LANES, TIER_STYLE, connectionTier, isMechanical, type CableEnd, type ConnectionTier } from './cables';
import { vesselLayout, GENERAL_ARRANGEMENT as GA, SHIP } from './vessel-layout';

export type FlowFilterMode = 'all' | 'focus' | 'hv' | 'lv' | 'consumer' | 'emergency';

const C = { dead: CABLE_COLOR.dead, selected: 0x0b2a3b };
const BACKGROUND = 0xf8fafc;
const UP_AXIS = new THREE.Vector3(0, 1, 0);
/** Refrigerated containers drawn as models, which stand on hatch covers. */
const ON_HATCH = ['A', 'B', 'C', 'D'].map((k) => `reeferUnit${k}`);

/** The voltage tier an equipment item is coloured and filtered by: the one it is supplied at, or feeds. */
const EQUIPMENT_TIER = new Map<string, ConnectionTier>(equipment.map((e) => {
  if (e.kind === 'propeller' || e.kind === 'engine') return [e.id, 'mechanical'];
  if (e.id === 'eBus' || e.id === 'eg') return [e.id, 'emergency'];
  const feed = connections.find((c) => c.to === e.id && !isMechanical(c)) ?? connections.find((c) => c.from === e.id);
  const tier = connectionTier(feed!), out = connections.find((c) => c.from === e.id);
  return [e.id, e.kind === 'bus' && out ? connectionTier(out) : tier];
}));
export const getEquipmentTier = (id: string): ConnectionTier => EQUIPMENT_TIER.get(id) ?? 'lv';

function renderer(host: HTMLElement): THREE.WebGLRenderer {
  const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, stencil: true });
  r.setPixelRatio(Math.min(devicePixelRatio, 2));
  r.setSize(Math.max(1, host.clientWidth), Math.max(1, host.clientHeight));
  r.outputColorSpace = THREE.SRGBColorSpace;
  r.toneMapping = THREE.ACESFilmicToneMapping;
  r.toneMappingExposure = 1.04;
  r.shadowMap.enabled = true;
  r.debug.checkShaderErrors = import.meta.env.DEV; // asking for errors makes the program wait for the graphics card
  r.shadowMap.type = THREE.PCFSoftShadowMap;
  r.shadowMap.autoUpdate = false;
  host.appendChild(r.domElement);
  return r;
}
function lights(scene: THREE.Scene): { key: THREE.DirectionalLight; hemi: THREE.HemisphereLight; rim: THREE.DirectionalLight } {
  // Visualize Engine A 3-point CAD studio rig + soft solid-mode shadow key (balanced with RoomEnvironment PMREM IBL)
  const hemi = new THREE.HemisphereLight(0xf6faff, 0x8a9aa8, 1.35);
  scene.add(hemi);
  const key = new THREE.DirectionalLight(0xfffaf0, 1.9);
  key.position.set(35, 62, -40);
  key.castShadow = false;
  key.shadow.mapSize.set(4096, 4096);
  key.shadow.camera.near = 6;
  key.shadow.camera.far = 170;
  key.shadow.camera.left = -58;
  key.shadow.camera.right = 58;
  key.shadow.camera.top = 40;
  key.shadow.camera.bottom = -40;
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.05;
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xd2e4f6, 0.9);
  rim.position.set(-18, 14, 18);
  scene.add(rim);
  return { key, hemi, rim };
}
/** The only machines in the tank view: what moves and cleans the liquids in the tanks. */
const TANK_PUMPS = new Set(['ballast', 'bilge', 'purifier', 'fuelPump', 'lubePump1', 'lubePump2', 'cooling1', 'cooling2', 'fwPump1', 'fwPump2']);
/** Metres a second in a knot. */
const KNOT = 0.5144;
/** Machines that stand on the bridge. */
const ON_BRIDGE = new Set(['nav', 'eRadio']);
const IN_HOUSE = new Set(Object.values(HOUSE_MACHINES).flat());
const THRUSTERS = new Set(['bow', 'bow2']);
/** Drawn as lamps in the ceilings for somebody who walks through the house. */
const LAMPS = new Set(['lightsA', 'eLights']);
/** Machines that somebody sees who walks through the engine room: between its two bulkheads. */
const ENGINE_ROOM = new Set(Object.entries(vesselLayout).filter(([, p]) => ['hull', 'casing'].includes(p.space) && p.position[0] > -33 && p.position[0] < -17).map(([id]) => id));
const STEERING_GEAR = new Set(['steer1', 'eSteer']);
/** Those that stand between the fuel tanks. */
const FORWARD = new Set(Object.entries(vesselLayout).filter(([, p]) => p.space === 'hull' && p.position[0] > 15.5 && p.position[0] < 22.5).map(([id]) => id));
const NOTHING = new Set<string>(), OF_HOUSE = new Map<number, Set<string>>(), ofHouse = (n: number) => { if (!HOUSE_MACHINES[n]) return NOTHING; if (!OF_HOUSE.has(n)) OF_HOUSE.set(n, new Set(HOUSE_MACHINES[n])); return OF_HOUSE.get(n)!; };
const machinesOn = (n: number): ReadonlySet<string> => n === 9 ? ON_BRIDGE : n === CASING ? ENGINE_ROOM : n === STEERING ? STEERING_GEAR : n === THRUSTER_ROOM ? THRUSTERS : n === AUX ? FORWARD : ofHouse(n);
/** Below deck, where the cables lie in the light of the rooms. */
const BELOW = [CASING, STEERING, THRUSTER_ROOM, HOLD, AUX];
/** Closer than this (36 m), machines show their names. */
const NEAR = 9;
export class VesselView {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(43, 1, .1, 7500);
  private controls: OrbitControls;
  private hull = createVessel(() => this.applyShadows());
  private objects = new Map<string, THREE.Group>();
  private get tanks() { return vesselTanks(this.hull); }
  private tankLabels = new Map<string, HTMLDivElement>();
  tanksShown = false;
  /** Laid the first time the cables are shown. */
  private cables?: CableNetwork;
  private cablesShown = false;
  /** Machines inside the hull, which solid plating hides. */
  private interior = new Set<string>();
  /** Machines of the open mode; none while only the ship itself is shown. */
  private shown: Set<string> | null = null;
  private openGroup: Group | null = null;
  private groupLabels = new Map<GroupId, HTMLButtonElement>();
  private boxes = new Map<string, THREE.Box3>();
  private hovered = '';
  private flight: { from: [THREE.Vector3, THREE.Vector3]; to: [THREE.Vector3, THREE.Vector3]; t: number; fov?: [number, number] } | null = null;
  /** What the camera frames until someone moves it: some machines, or the whole ship. A change of size frames it again. */
  private framed: string[] | 'ship' | null = 'ship';
  private solid = false;
  private hullShown = true;
  private labels = new Map<string, HTMLDivElement>();
  private ray = new THREE.Raycaster();
  private pointer = new THREE.Vector2();
  private pointerDown = new THREE.Vector2();
  private live = new Set<string>();
  private state!: SimState;
  private selection = '';
  private labelsWanted = true;
  private flowFilter: FlowFilterMode = 'all';
  private focusedEdges = new Set<string>();
  private focusedNodes = new Set<string>();
  private phase = 0;
  private water = new Water();
  private openSea = new OpenSea();
  readonly sway = new Sway();
  private calm = new THREE.Group();
  /** From far off one sees the ship move on the sea; close to it or on board, the sea and the horizon. */
  private get ashore() { return this.walking || this.inPort ? 0 : THREE.MathUtils.smoothstep(this.camera.position.distanceTo(this.controls.target), 22, 75); }
  /** The port by daylight; loaded the first time the ship is in port. */
  private harbour?: LongBeach;
  /** The dimmed port with its see-through quay, instead of daylight. */
  private xray = false;
  /** The see-through berth; loaded the first time the ship is in port. */
  private port?: PortView;
  private inPort = false;
  private portLabels = new Map<PortId, HTMLDivElement>();
  /** Measuring instruments and their cables; loaded the first time they are shown. */
  private instruments?: InstrumentView;
  instrumentsShown = false;
  /** The high-voltage exhibits; loaded the first time they are shown. */
  private hv?: HvView;
  hvShown = false;
  /** The devices of the bridge; loaded the first time they are shown. */
  private bridgeView?: BridgeView;
  bridgeShown = false;
  /** The autopilot moves the rudder, also in views where the bridge itself is closed. */
  autopilot = false;
  /** The rooms and the safety equipment; loaded the first time they are shown. */
  private roomsView?: RoomsView;
  roomsShown = false;
  /** The level whose rooms are open. */
  openLevel: OpenLevel | null = null;
  /** First deck that is lifted off, and how far it has gone, 0 to 1. 9 is the bridge. */
  private lifted = 99;
  private liftAt = 0;
  /** How far the roof of the wheelhouse is off, 0 to 1. */
  private roof = 0;
  /** The sea and the sky's edge turn around the ship as it changes course. */
  private around = new THREE.Group();
  private evening = 0;
  private orderedSpeed = 0;
  /** Things that can be clicked in place of the machines around them. */
  private get overlay() { return this.instrumentsShown ? this.instruments : this.hvShown ? this.hv : this.bridgeShown ? this.bridgePick : this.roomsShown ? this.roomsView : undefined; }
  private bridgePick = { boxes: new Map<string, THREE.Box3>(), pick: (ray: THREE.Ray) => this.bridgeView?.pick(ray, this.roof) ?? null };
  private deviceLabels = new Map<string, HTMLDivElement>();
  private radars = createRadars(RADARS);
  private keyLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private rimLight: THREE.DirectionalLight;
  private lastTime = 0;
  private vfxBatch = new BatchedRenderer();
  private exhaustSystems: ParticleSystem[] = [];
  private activeBursts: { system: ParticleSystem; ttl: number }[] = [];
  private sparkTexture: THREE.Texture | null = null;
  private smokeTexture: THREE.Texture | null = null;
  onSelect: (id: string) => void = () => {};
  onOpenGroup: (id: GroupId) => void = () => {};

  constructor(private host: HTMLElement) {
    this.renderer = renderer(host);
    this.scene.background = new THREE.Color(BACKGROUND);
    // Studio softbox IBL (Visualize Engine A pattern) so PBR roughness/normal/metallic maps read crisply
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.85;
    pmrem.dispose();
    const rig = lights(this.scene);
    this.keyLight = rig.key;
    this.hemiLight = rig.hemi;
    this.rimLight = rig.rim;
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.set(0, 3, 0);
    this.controls.enableDamping = true;
    this.controls.minDistance = .6;
    this.controls.maxDistance = 260;
    this.controls.maxPolarAngle = Math.PI * .62;
    this.scene.add(this.hull);
    this.openSea.swell = (x, z) => this.water.heightAt(x, z); this.around.add(this.openSea.group); this.calm.add(this.around, this.water.group); this.calm.matrixAutoUpdate = false; this.water.sway = this.calm.matrix; this.scene.add(this.openSea.sky, this.calm);
    const own = this.camera.updateMatrixWorld; this.camera.updateMatrixWorld = (force) => { own.call(this.camera, force); this.sway.seen(this.camera.matrixWorld, this.ashore); this.camera.matrixWorldInverse.copy(this.camera.matrixWorld).invert(); };
    this.scene.add(this.vfxBatch);
    this.initQuarksVfx();
    for (const e of equipment) {
      const group = createVesselEquipment(e, () => { this.applyShadows(); this.fadeOthers(true); });
      const placement = vesselLayout[e.id];
      const { size } = placement, inContainer = placement.space === 'cargo';
      const radius = inContainer ? .22 : Math.max(.12, Math.max(size[0], size[2]) / 2 + .04);
      const halo = new THREE.Mesh(new THREE.RingGeometry(radius, radius + .025, 48), new THREE.MeshBasicMaterial({ color: C.dead, transparent: true, opacity: .45, side: THREE.DoubleSide, depthWrite: false }));
      halo.rotation.x = -Math.PI / 2; halo.position.y = .012; halo.userData.halo = true;
      // A container's ring sits just outside its refrigeration end, which faces -x when the container is rotated half a turn.
      if (inContainer) halo.position.x = (placement.rotation === Math.PI ? -1 : 1) * (size[0] / 2 + .15);
      group.add(halo);
      // The thrusters show through their tunnels. Everything else inside the hull waits until a mode asks for it.
      if (['hull', 'house', 'casing'].includes(placement.space) && !THRUSTERS.has(e.id)) this.interior.add(e.id); else group.userData.load();
      this.objects.set(e.id, group); this.scene.add(group);
      const label = document.createElement('div'); label.className = 'vessel-label'; label.textContent = nameOf(e.id);
      label.dataset.tier = getEquipmentTier(e.id);
      label.style.pointerEvents = 'auto';
      label.style.cursor = 'pointer';
      label.addEventListener('click', (ev) => {
        ev.stopPropagation();
        this.onSelect(e.id);
      });
      this.host.appendChild(label); this.labels.set(e.id, label);
    }
    for (const t of TANKS) {
      const label = document.createElement('div'), level = document.createElement('span'); label.className = 'vessel-label tank-label'; label.dataset.contents = t.contents; label.append(`${t.short} `, level);
      label.addEventListener('click', (ev) => { ev.stopPropagation(); this.onSelect(t.id); }); this.host.appendChild(label); this.tankLabels.set(t.id, label);
    }
    for (const g of GROUPS) {
      const label = document.createElement('button'); label.type = 'button'; label.className = 'vessel-label group-label'; label.textContent = g.name; label.dataset.group = g.id;
      label.addEventListener('click', (ev) => { ev.stopPropagation(); this.onOpenGroup(g.id); }); this.host.appendChild(label); this.groupLabels.set(g.id, label);
    }
    for (const p of PORT_ITEMS) {
      const label = document.createElement('div'); label.className = 'vessel-label port-label'; label.textContent = p.name;
      label.addEventListener('click', (ev) => { ev.stopPropagation(); this.onSelect(p.id); }); this.host.appendChild(label); this.portLabels.set(p.id, label);
    }
    for (const d of [...DEVICES, ...EXHIBITS.filter((e) => e.kind), ...BRIDGE, ...ROOMS.map((r) => ({ id: r.id, short: r.name })), ...SAFETY]) {
      const label = document.createElement('div'), value = document.createElement('span'); label.className = 'vessel-label device-label'; label.append(`${d.short} `, value);
      label.addEventListener('click', (ev) => { ev.stopPropagation(); this.onSelect(d.id); }); this.host.appendChild(label); this.deviceLabels.set(d.id, label);
    }
    this.scene.add(this.radars);
    this.setHullSolid(false);
    this.renderer.domElement.addEventListener('pointerdown', e => this.pointerDown.set(e.clientX, e.clientY));
    this.renderer.domElement.addEventListener('click', e => this.click(e));
    this.renderer.domElement.addEventListener('pointermove', e => this.hover(e));
    this.renderer.domElement.addEventListener('pointerleave', () => { this.hovered = ''; });
    this.controls.addEventListener('start', () => { this.flight = this.framed = null; });
    new ResizeObserver(() => this.resize()).observe(host);
    this.resize(); this.resetCamera(); this.animate(0);
  }
  /** Where a connection meets an equipment item, and the height of the enclosure's top, where its cable gland sits. */
  private endpoint(id: string, c: Connection): CableEnd {
    const object = this.objects.get(id)!, { size, rotation } = vesselLayout[id], e = byId[id], height = object.userData.height as number;
    const point = object.position.clone(), top = point.y + height;
    if (id.startsWith('reeferUnit')) {
      // The supply plugs into the inlet on the refrigeration end of the container.
      const direction = rotation === Math.PI ? -1 : 1;
      return { point: point.add(new THREE.Vector3(direction * (size[0] / 2 + .05), .28, 0)), top: Infinity };
    }
    if (e.kind === 'propeller') return { point, top };
    // Steering gear: one of its two pump units, beside the rudder stock.
    if (id === 'steer1' || id === 'eSteer') return { point: point.add(new THREE.Vector3(id === 'steer1' ? -.33 : .33, .2, -.375)), top: object.position.y + .28 };
    // The shaft line meets the main engine at its aft flange.
    if (e.kind === 'engine') return { point: new THREE.Vector3(point.x - size[0] / 2, GA.propulsion.shaftY, point.z), top };
    if (['bus', 'emergency-bus', 'reefer'].includes(e.kind)) {
      // Every circuit has its own cubicle along the board, and keeps its lane above it.
      const circuits = connections.filter(k => k.from === id || k.to === id);
      point.x += size[0] * .86 * ((circuits.indexOf(c) + .5) / circuits.length - .5);
      point.z += THREE.MathUtils.clamp((LANES[c.id] ?? 0) * LANE, -size[2] * .25, size[2] * .25);
    }
    point.y = e.kind === 'motor' ? GA.propulsion.shaftY : point.y + height * .5;
    return { point, top };
  }
  private covered = { x: 0, y: 0 };
  private caption = 0;
  /** Height of the caption over the bottom of the stage, which the ship keeps clear of. */
  setCaption(height: number) { if (height !== this.caption) { this.caption = height; this.resize(); } }
  private resize() {
    const w = this.host.clientWidth, h = this.host.clientHeight; if (!w || !h) return;
    this.camera.aspect = w / h;
    // The list of tanks or instruments covers the left of a wide stage and the bottom of a narrow one: centre the ship in what is left.
    this.covered = !this.tanksShown && !((this.instrumentsShown || this.hvShown || this.bridgeShown || this.roomsShown || this.hold || this.tracing) && !this.caption) ? { x: 0, y: Math.min(this.caption, h * .45) } : w > 620 ? { x: 262, y: 0 } : { x: 0, y: h * .42 };
    this.centre(); this.camera.updateProjectionMatrix(); this.renderer.setSize(w, h);
    if (this.framed && this.boxes) {
      const to = this.framedView();
      if (this.flight) this.flight.to = to; else { this.camera.position.copy(to[0]); this.controls.target.copy(to[1]); this.controls.update(); }
    }
    // Resizing clears the canvas after this frame was drawn; draw again so it never shows blank.
    this.renderer.render(this.scene, this.camera);
  }
  /** Width of the details card on the right. The ship makes room for it only when the camera flies somewhere, so that nothing moves away under a click. */
  private aside = { wide: 0, to: 0, now: 0 };
  setAside(width: number) { this.aside.wide = this.host.clientWidth > 900 ? width : 0; if (!width) this.aside.to = 0; }
  private centre() {
    const w = this.host.clientWidth, h = this.host.clientHeight, x = this.covered.x - this.aside.now;
    if (x || this.covered.y) this.camera.setViewOffset(w, h, -x / 2, this.covered.y / 2, w, h); else this.camera.clearViewOffset();
  }
  private click(event: MouseEvent) {
    if (this.walking || this.pointerDown.distanceTo(new THREE.Vector2(event.clientX, event.clientY)) > 5) return;
    this.aim(event);
    const wires = this.realWires && this.cablesShown ? [...this.cables!.wires.values()].filter(w => w.visible) : [];
    const hit = this.ray.intersectObjects([...[...this.objects.values()].filter(o => o.visible), ...wires], true).find(h => h.object.userData.eqId || h.object.userData.edgeId);
    const tank = this.tanksShown ? this.tanks.pick(this.ray) : null;
    if (tank && (!hit || tank.distance < hit.distance)) return this.onSelect(tank.id);
    const device = this.overlay?.pick(this.ray.ray) ?? null;
    if (device && (!hit || device.distance < hit.distance + .1)) return this.onSelect(device.id);
    // Things on the quay are picked by their boxes, unless a machine is in front
    const quay = this.port && this.inPort ? this.port.pick(this.ray.ray) : null;
    if (quay && (!hit || quay.distance < hit.distance)) return this.onSelect(quay.id);
    this.onSelect(hit ? (hit.object.userData.eqId ?? hit.object.userData.edgeId) as string : ''); // the sea, the sky or the hull: nothing is picked
  }
  private aim(event: MouseEvent) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.set((event.clientX - rect.left) / rect.width * 2 - 1, -(event.clientY - rect.top) / rect.height * 2 + 1);
    this.ray.setFromCamera(this.pointer, this.camera);
  }
  /** Names the machine under the mouse. Its box is enough for that. */
  private hover(event: PointerEvent) {
    if (this.walking || event.buttons || event.pointerType !== 'mouse') return;
    this.aim(event); let nearest = Infinity, id = ''; const at = new THREE.Vector3();
    for (const [key, object] of this.objects) {
      if (!object.visible || !this.ray.ray.intersectBox(this.box(key), at)) continue;
      const d = at.distanceTo(this.camera.position); if (d < nearest) { nearest = d; id = key; }
    }
    if (this.port && this.inPort) { const quay = this.port.pick(this.ray.ray); if (quay && quay.distance < nearest) id = quay.id; }
    if (this.overlay) { const device = this.overlay.pick(this.ray.ray); if (device && device.distance < nearest + .1) id = device.id; }
    this.hovered = id; this.renderer.domElement.style.cursor = id ? 'pointer' : '';
  }
  /** Space taken by a machine, in the scene. */
  private box(id: string): THREE.Box3 {
    const hold = id.startsWith('hold-') && HOLDS.find((h) => id === `hold-${h.no}`); if (hold) return new THREE.Box3(new THREE.Vector3(ux(hold.x0), uy(0), -shell.halfBeam), new THREE.Vector3(ux(hold.x1), uy(36), shell.halfBeam));
    const quay = this.port?.boxes.get(id as PortId); if (quay) return quay;
    const device = this.instruments?.boxes.get(id) ?? this.hv?.boxes.get(id) ?? this.bridgeView?.boxes.get(id) ?? this.roomsView?.boxes.get(id); if (device) return device;
    if (tankById[id]) return this.tanks.box(id);
    if (!this.boxes.has(id)) {
      const { size, rotation } = vesselLayout[id], object = this.objects.get(id)!, turned = Math.abs(Math.sin(rotation ?? 0)) > .7, x = turned ? size[2] : size[0], z = turned ? size[0] : size[2];
      this.boxes.set(id, new THREE.Box3().setFromCenterAndSize(object.position.clone().setY(object.position.y + object.userData.height / 2), new THREE.Vector3(x, object.userData.height, z)));
    }
    return this.boxes.get(id)!;
  }
  /** Whether a machine is part of what is shown now. */
  private inView(id: string) {
    if (this.roomsShown && this.openLevel && IN_HOUSE.has(id)) return this.openLevel === 'all' || !!HOUSE_MACHINES[this.openLevel]?.includes(id);
    if (this.tracing) return !this.interior.has(id) || this.tracing.keep.has(id);
    if (this.walking) return true; if (this.roomsShown && this.openLevel === 'below') return vesselLayout[id].space === 'hull' || !this.interior.has(id);
    return !this.interior.has(id) || this.bridgeShown && ON_BRIDGE.has(id) || !!this.shown?.has(id) || id === this.selectedEquipment();
  }
  /** Show the machines of a mode, fetching the ones that are new. Without a mode, only what stands outside the hull. */
  setMachines(ids: Set<string> | null): Promise<unknown> {
    this.shown = ids; if (this.state) this.update(this.state, this.live, this.selection);
    return Promise.all([...(ids ?? [])].map((id) => this.objects.get(id)!.userData.load()));
  }
  /** Alongside in port, or in open water. */
  async setInPort(on: boolean) {
    this.inPort = on; this.water.setAlongside(on);
    this.openSea.group.visible = !on; this.controls.maxDistance = on ? 1050 : 260;
    if (on && !this.port) {
      const [{ PortView }, { LongBeach }] = await Promise.all([import('./port'), import('./long-beach')]);
      if (!this.port) { this.port = new PortView(); this.harbour = new LongBeach(this.hull.userData.twinIsland); this.harbour.rate = this.portRate; this.harbour.onCargo = () => { this.renderer.shadowMap.needsUpdate = true; }; this.scene.add(this.port.group, this.port.helper, this.harbour.group); this.harbour.ready.catch((e) => console.warn('The map of the port did not load.', e)); }
    }
    if (this.port) { this.port.group.visible = this.inPort; this.harbour!.setShown(this.inPort); this.tellPort(true); }
    this.setXray(this.xray, true);
  }
  /** How many times faster than real the cranes and trucks work. */
  setPortRate(rate: number) { this.portRate = rate; if (this.harbour) this.harbour.rate = rate; }
  private portRate = 1;
  /** Dim the port and open the quay, or bring back the daylight. */
  setXray(on: boolean, atOnce = false) {
    this.xray = on; const cut = on && this.inPort; this.water.setCut(cut); this.harbour?.setCut(cut); this.port?.setXray(cut); if (atOnce || still) dim.value = Number(cut);
  }
  private tellPort(atOnce = false) { if (this.state) this.port?.update(!!this.state.running.shore, this.live.has('shore') && !!this.state.closed.shoreBreaker, this.selection, atOnce); }
  /** Instruments, their cables and the pipes and tanks they measure. `path` is the signal that is being followed. */
  async setInstruments(on: boolean, readings: InstrumentSystem, control: ControlSystem) {
    this.instrumentsShown = on; this.tanks.group.visible = on || this.tanksShown; this.resize();
    if (on && !this.instruments) { const { InstrumentView } = await import('./instruments'); if (!this.instruments) { this.instruments = new InstrumentView(readings, control); this.scene.add(this.instruments.group, this.instruments.helper); } }
    if (this.instruments) { this.instruments.group.visible = this.instrumentsShown; this.instruments.helper.visible = false; }
    if (this.state) this.update(this.state, this.live, this.selection);
    await this.instruments?.ready;
  }
  /** Light up one part of a device. */
  showBit(id: string, name: string) { this.instruments?.showBit(id, name); }
  /** The high-voltage exhibits. They borrow the shapes of the power cables. */
  async setHv(on: boolean) {
    this.hvShown = on; this.resize();
    if (on && !this.cables) { const shown = this.cablesShown; this.setCables(true); this.setCables(shown); }
    if (on && !this.hv) { const { HvView } = await import('./hv'); if (!this.hv) { this.hv = new HvView(this.cables!, (id) => this.box(id)); this.scene.add(this.hv.group, this.hv.helper); } }
    if (this.hv) { this.hv.group.visible = this.hvShown; this.hv.helper.visible = false; }
    await this.hv?.ready;
  }
  /** The devices of the bridge, with its roof off. */
  async setBridge(on: boolean) {
    this.bridgeShown = on; this.resize();
    if (on) { const machines = Promise.all([...ON_BRIDGE].map((id) => this.objects.get(id)!.userData.load())); if (!this.bridgeView) { const { BridgeView } = await import('./bridge'); if (!this.bridgeView) { this.bridgeView = new BridgeView(); this.bridgePick.boxes = this.bridgeView.boxes; this.scene.add(this.bridgeView.group, this.bridgeView.helper); } } await machines; await this.bridgeView.ready; }
    if (this.bridgeView) { this.bridgeView.group.visible = this.bridgeShown; if (!this.bridgeShown) this.bridgeView.helper.visible = false; }
    this.liftRoof(0, true);
  }
  /** Open a level to look at its rooms, and close it again with `on` false. `show`: what has names and can be clicked. */
  async setRooms(on: boolean, level: OpenLevel | null = null, show: 'rooms' | 'safety' = 'rooms', quiet = false) {
    this.roomsShown = on; this.openLevel = on ? level : null; this.resize();
    const machines = !on || !level ? [] : level === 'all' ? [...IN_HOUSE] : level === 'below' ? [...this.interior].filter((id) => vesselLayout[id].space === 'hull') : HOUSE_MACHINES[level] ?? [];
    if (on && !this.roomsView) { const { RoomsView } = await import('./rooms'); if (!this.roomsView) { this.roomsView = new RoomsView(); this.scene.add(this.roomsView.group, this.roomsView.helper); } }
    const view = this.roomsView; if (!view) return;
    view.show = show; view.quiet = quiet; view.group.visible = this.roomsShown; const ready = view.setOpen(this.openLevel); if (!this.roomsShown) view.helper.visible = false;
    setStores(this.hull, this.openLevel === 'stores'); this.liftHouse(0, true); this.renderer.shadowMap.needsUpdate = true;
    if (this.state) this.update(this.state, this.live, this.selection);
    await Promise.all([ready, ...machines.map((id) => this.objects.get(id)!.userData.load())]); this.renderer.shadowMap.needsUpdate = true;
  }
  private hold: (typeof HOLDS)[number] | null = null; private holdLift = 0; private holdSide: -1 | 1 = 1;
  /** Look into cargo hold `no` with its hatch covers off and the ship's side cut away; 0 closes it. */
  setHold(no: number) {
    this.hold = HOLDS.find((h) => h.no === no) ?? null; this.holdLift = still ? 1 : 0; this.holdSide = this.camera.position.z < 0 ? -1 : 1; openHold(this.hull, this.hold, this.holdSide, this.hold && !still ? 0 : null);
    this.water.setSolid(this.solid && this.hullShown && !this.hold); this.resize(); if (this.state) this.update(this.state, this.live, this.selection); this.renderer.shadowMap.needsUpdate = true;
  }
  /** The covers rise and are gone; the open side turns with the camera. */
  private tendHold(dt: number) {
    if (!this.hold) return; const side = this.camera.position.z < 0 ? -1 : 1, lift = Math.min(1, this.holdLift + dt / 1.1); if (side === this.holdSide && lift === this.holdLift) return;
    this.holdSide = side; this.holdLift = lift; openHold(this.hull, this.hold, side, lift < 1 ? lift ** 2 * ROOF_RISE : null); if (lift === 1) this.renderer.shadowMap.needsUpdate = true;
  }
  private drills?: DrillView;
  private drillShown = false;
  /** Pictures of an emergency scene: people, fire, the lifeboat on its way down. */
  async setDrill(on: boolean) {
    this.drillShown = on; if (on && !this.drills) { const { DrillView } = await import('./drills'); if (!this.drills) { this.drills = new DrillView(); this.scene.add(this.drills.group); } }
    if (!this.drills) return; this.drills.start(); this.drills.group.visible = this.drillShown; await this.drills.ready; this.lookAtBoats(); this.renderer.shadowMap.needsUpdate = true;
  }
  /** The scene draws its own boats, because one of them moves. */
  private lookAtBoats() { const own = this.hull.getObjectByName('Lifeboats'); if (own) own.visible = !(this.drillShown && this.drills?.boatsReady); }
  /** The house as somebody sees it who walks through it; loaded for the first walk. */
  walk?: WalkView;
  walking = false;
  /** Where the feet are told to go. */
  steps: Steps = { ahead: 0, right: 0 };
  /** After each step, for what is written on the screen. */
  onWalk: () => void = () => {};
  private walkDecks: number[] = []; private walkDrawn = '';
  private arcDuct?: THREE.Object3D;
  private fittings?: THREE.Group | null;
  /** The coolers, tanks, pipes and ducts round the engines. Made when they are first seen. */
  private showFittings(on: boolean) {
    if (this.arcDuct ??= this.hull.getObjectByName('ArcPressureReliefDuct')) this.arcDuct.visible = !this.walking && !this.cableView && !this.tanksShown; // the walk has its own, with lamp light on it
    if (this.fittings) this.fittings.visible = on; if (!on || this.fittings !== undefined) return; this.fittings = null;
    void Promise.all([import('./ship-fit'), import('./rooms'), import('./equipment'), import('./walk-parts').then((m) => m.loadWalkParts())]).then(([{ allFittings }, { inScene }, { bodyMaterial }]) => { const m = new THREE.Group(); for (const g of allFittings()) { const part = new THREE.Mesh(g, bodyMaterial); part.raycast = () => {}; m.add(part); } m.name = 'Engine room fittings'; m.applyMatrix4(inScene); this.fittings = m; this.scene.add(m); this.fadeOthers(true); });
  }
  /** The cables lie on their trays while somebody walks below. `wires`: whether they did before the walk. */
  private wires = false; private shaftTurn = [0, 0];
  private before: { eye: THREE.Vector3; target: THREE.Vector3; fov: number; framed: string[] | 'ship' | null } | null = null;
  /** Start to walk where the last walk ended, or stop and look from outside again. Answers false when it was stopped while the first rooms loaded. */
  async setWalking(on: boolean): Promise<boolean> {
    if (on === this.walking) return on; this.walking = on; this.fadeOthers();
    if (!on) {
      this.renderer.setOpaqueSort(null!); this.walkDecks = []; this.walkDrawn = ''; if (this.walk) { this.walk.group.visible = false; for (const n of [...this.dressed]) this.dressDeck(n, false); this.dressCables(0); if (!this.wires) this.setRealWires(false); this.setCables(false); }
      if (this.bridgeView) this.bridgeView.group.visible = this.bridgeShown; setWalkDecks(this.hull, null); this.radars.visible = true; this.liftRoof(0, true); this.liftHouse(0, true);
      this.viewBefore(); this.controls.enabled = true; this.camera.updateProjectionMatrix(); this.resize(); this.controls.update(); this.renderer.shadowMap.needsUpdate = true; if (this.state) this.update(this.state, this.live, this.selection); return false;
    }
    this.watchWork(null); this.flight = null; this.controls.enabled = false; this.hovered = ''; this.renderer.domElement.style.cursor = ''; this.steps = { ahead: 0, right: 0 };
    if (!this.before) this.before = { eye: this.camera.position.clone(), target: this.controls.target.clone(), fov: this.camera.fov, framed: this.framed }; this.framed = null;
    const [{ WalkView }, { BridgeView }] = await Promise.all([import('./walk'), import('./bridge')]);
    if (!this.bridgeView) { this.bridgeView = new BridgeView(); this.bridgePick.boxes = this.bridgeView.boxes; this.bridgeView.group.visible = false; this.scene.add(this.bridgeView.group, this.bridgeView.helper); } await this.bridgeView.ready;
    if (!this.walk) {
      const named = (id: string) => ({ id, name: nameOf(id), object: this.objects.get(id)! }), hull = this.hull.userData;
      this.walk = new WalkView((n) => [...machinesOn(n)].filter((id) => !LAMPS.has(id)).map(named),
        () => ({ group: this.bridgeView!.inside, things: BRIDGE.filter((d) => d.id !== 'b-windows' && this.bridgeView!.boxes.has(d.id) && d.place !== 'outside' && d.place !== 'keel' && d.place !== 'inside').map((d) => ({ id: d.id, name: d.short, box: this.bridgeView!.boxes.get(d.id)! })) }),
        () => ({ ship: hull.twinIsland, onDeck: ['bess', 'shore'].map(named), vent: hull.arcDuct, trays: hull.wireDucts.children }), () => this.metreBoxes());
      this.walk.group.visible = false; this.scene.add(this.walk.group);
      this.walk.warmShip = async (ship) => {
        const near = ship.children.filter((o) => o.userData.layer === 'near'), kinds = new Map(near.filter((o) => o instanceof THREE.Mesh).map((o) => [`${[(o as THREE.Mesh).material].flat()[0].uuid}${o instanceof THREE.InstancedMesh}`, o]));
        await this.prepareLooks(kinds.values()); await this.handOver(near);
      };
      this.walk.warm = async ({ n, group, light }) => {
        const own: THREE.Object3D[] = [...machinesOn(n)].map((id) => this.objects.get(id)!); if (n === 9) own.push(this.bridgeView!.inside); if (BELOW.includes(n) && !this.cablesAt) own.push(this.cables!.group, this.hull.userData.wireDucts, this.hull.userData.arcDuct);
        const kinds = new Map<string, THREE.Object3D>(), shapes: THREE.Object3D[] = [], note = (o: THREE.Object3D) => o.traverse((m) => { if (m instanceof THREE.Mesh) kinds.set(`${[m.material].flat().map((q) => q.uuid)}${m instanceof THREE.InstancedMesh}`, m); });
        group.traverse((o) => { if (o instanceof THREE.Mesh) shapes.push(o); }); note(group);
        await this.prepareLooks(kinds.values());
        for (const o of own) { await breathe(); light.dress(o, true); const mine = new Map<string, THREE.Object3D>(); o.traverse((m) => { if (m instanceof THREE.Mesh) mine.set([m.material].flat()[0].uuid, m); }); const done = [...mine.values()].map((m) => this.renderer.compileAsync(m, this.camera, this.scene)); light.dress(o, false); await Promise.all(done); }
        await this.handOver(shapes);
      };
    }
    void this.tanks; this.wires = this.realWires; this.setRealWires(true); pace.gentle = false; await this.walk.prepareNear(); pace.gentle = true; if (!this.walking) return false;
    this.walk.group.visible = true; this.renderer.setOpaqueSort(nearFirst(this.camera)); this.camera.fov = 62; this.camera.near = 0.028; this.camera.updateProjectionMatrix(); this.resize(); this.lightWalk(0); if (this.state) this.update(this.state, this.live, this.selection); await this.firstLook(); if (!this.walking) return false; void this.walk.prepareAll(); return true;
  }
  /** Gets the programs ready that draw these shapes, and waits until the card has them. While somebody walks, each picture starts one new program at most; the card makes several side by side. */
  private async prepareLooks(list: Iterable<THREE.Object3D>) {
    const done: Promise<unknown>[] = [], count = () => this.renderer.info.programs?.length ?? 0;
    for (const o of list) { const before = count(); done.push(this.renderer.compileAsync(o, this.camera, this.scene)); if (pace.gentle) await (count() > before ? nextPicture() : breathe()); }
    await Promise.all(done);
  }
  /** While this is on, everything moves but nothing is drawn: the picture stays as it is until what comes next is ready. */
  private holding = false;
  /** Gets ready what somebody sees first, before the walk begins. */
  private async firstLook() {
    this.holding = true; try {
      const picture = () => new Promise<void>((r) => { const late = setTimeout(r, 200); requestAnimationFrame(() => { clearTimeout(late); setTimeout(r); }); }); await picture(); await picture();
      const kinds = new Map<string, THREE.Object3D>(); this.scene.traverseVisible((o) => { if (o instanceof THREE.Mesh) kinds.set(`${[o.material].flat().map((m) => m.uuid)}${o instanceof THREE.InstancedMesh}${o.receiveShadow}`, o); });
      await Promise.race([Promise.all([...kinds.values()].map((o) => this.renderer.compileAsync(o, this.camera, this.scene))), new Promise((r) => setTimeout(r, 8000))]);
      // Draw a few pictures and let the card finish each of them: the first ones are the slowest
      const gl = this.renderer.getContext() as WebGL2RenderingContext; for (let i = 0; i < 4 && this.walking; i++) {
        this.renderer.render(this.scene, this.camera); const mark = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0), end = performance.now() + 1000; gl.flush();
        do await picture(); while (mark && performance.now() < end && gl.clientWaitSync(mark, 0, 0) === gl.TIMEOUT_EXPIRED); if (mark) gl.deleteSync(mark);
      }
    } finally { this.holding = false; }
  }
  /** Give shapes and pictures to the graphics card before somebody looks at them, a few at a time. They are drawn on a picture of one dot for that. */
  private readonly dot = new THREE.WebGLRenderTarget(1, 1); private readonly plain = new THREE.MeshBasicMaterial(); // kept: a new one would be compiled again for every deck
  private async handOver(shapes: THREE.Object3D[]) {
    const { dot, plain } = this, room = new THREE.Scene(), done = new Set<THREE.Texture>(); room.matrixWorldAutoUpdate = false; room.overrideMaterial = plain;
    const bytes = (o: THREE.Object3D) => { const g = (o as THREE.Mesh).geometry; return Object.values(g?.attributes ?? {}).reduce((n, a) => n + (a as THREE.BufferAttribute).array.byteLength, g?.index?.array.byteLength ?? 0); };
    for (let i = 0; i < shapes.length;) {
      const some = [shapes[i++]]; for (let much = bytes(some[0]); i < shapes.length && some.length < 16 && (much += bytes(shapes[i])) < 1.2e6;) some.push(shapes[i++]);
      const was = some.map((o) => [o.visible, o.frustumCulled, o.children] as const); for (const o of some) { o.visible = true; o.frustumCulled = false; o.children = []; } room.children = some;
      const to = this.renderer.getRenderTarget(); this.renderer.setRenderTarget(dot); this.renderer.render(room, this.camera); this.renderer.setRenderTarget(to); some.forEach((o, k) => { [o.visible, o.frustumCulled, o.children] = [was[k][0], was[k][1], was[k][2]]; });
      for (const o of some) for (const m of [(o as THREE.Mesh).material].flat() as THREE.MeshStandardMaterial[]) if (m.map?.image && !done.has(m.map)) { done.add(m.map); this.renderer.initTexture(m.map); await nextPicture(); } await nextPicture();
    }
    room.children = [];
  }
  /** Back to the view from outside that there was before the walk. */
  private viewBefore() { const b = this.before; if (!b) return; this.camera.fov = b.fov; this.camera.near = 0.1; this.camera.position.copy(b.eye); this.controls.target.copy(b.target); this.framed = b.framed; this.before = null; }
  // -------------------------------------------------------------------------------------------------------------------
  // What a thing is connected to: its cables or its pipes on the see-through ship, in the middle of a walk
  // -------------------------------------------------------------------------------------------------------------------
  private tracing: { ask: Ask; side: 'power' | 'pipes'; keep: Set<string>; before: VesselView['before']; filter: FlowFilterMode; cable: THREE.Vector3[] | null; pieces: Piece[]; drawn: string | null } | null = null;
  private traceView?: TraceView; private traceLabels: HTMLDivElement[] = []; private pipeFlow: Record<string, number> = {};
  private metreBoxes() { const back = new THREE.Matrix4().copy(this.walk!.group.matrixWorld).invert(); return [...equipment.filter((e) => !LAMPS.has(e.id) && vesselLayout[e.id].space !== 'cargo').map((e) => e.id), ...TANKS.map((t) => t.id)].map((id) => ({ id, box: this.box(id).clone().applyMatrix4(back) })); }
  /** What can be shown of a thing. */
  sidesOf(ask: Ask): ('power' | 'pipes')[] { if (!this.walk) return []; const sides: ('power' | 'pipes')[] = []; if (ask.id && hasPower(ask.id)) sides.push('power'); if (ask.pipes?.length || ask.id && !ask.lamp && this.walk.pipes.of(ask.id).length) sides.push('pipes'); return sides; }
  /** Leave the rooms, but not the walk, and look at the connections of a thing from outside. */
  async startTrace(ask: Ask, side: 'power' | 'pipes'): Promise<{ services: Service[]; nodes: TraceNode[]; flows: boolean }> {
    const walk = this.walk!, { TraceView, lampCable } = await import('./trace'), first = !this.tracing, place = walk.group.matrixWorld;
    if (!this.traceView) { this.traceView = new TraceView(); this.scene.add(this.traceView.group); }
    if (first) {
      const eye = this.camera.position.clone(), look = this.camera.getWorldDirection(new THREE.Vector3()).multiplyScalar(2).add(eye), before = this.before, fov = this.camera.fov;
      this.before = null; this.tracing = { ask, side, keep: new Set(), before, filter: this.flowFilter, cable: null, pieces: [], drawn: null }; if (this.walking) void this.setWalking(false); this.framed = null;
      this.camera.fov = fov; this.camera.position.copy(eye); this.controls.target.copy(look); this.camera.updateProjectionMatrix();
    }
    const t = this.tracing!; t.ask = ask; t.side = side; t.drawn = null; t.cable = null; t.pieces = []; const nodes: TraceNode[] = [];
    const named = (id: string): TraceNode => { const tank = tankById[id]; return { id, name: tank?.name ?? nameOf(id), box: this.box(id), chosen: id === ask.id, ...(tank ? { mark: CONTENTS[tank.contents].color } : {}) }; };
    if (side === 'power') {
      if (ask.lamp) { const c = this.box(ask.id!), end = c.getCenter(new THREE.Vector3()); end.y = c.max.y; t.cable = lampCable(end.applyMatrix4(place.clone().invert()), ask.lamp).map((p) => p.applyMatrix4(place)); nodes.push({ name: ask.name, box: ask.lamp.clone().applyMatrix4(place).expandByScalar(0.02), mark: 0xffb300, chosen: true }); }
      const { nodes: ids } = focusedCircuit(ask.id!, this.state, this.live); t.keep = new Set(ids); nodes.push(...[...ids].map(named).map((n) => !ask.lamp ? n : { ...n, chosen: false, ...(n.id === ask.id ? { name: ask.id === 'eLights' ? 'Emergency lighting panel' : 'Lighting panel' } : {}) }));
    } else {
      const found = walk.pipes.follow(ask.pipes ?? walk.pipes.of(ask.id!)); t.pieces = found.pieces; const ids = new Set(found.ids); if (ask.id) ids.add(ask.id); t.keep = new Set([...ids].filter((id) => this.objects.has(id)));
      nodes.push(...[...ids].map(named), ...found.fixtures.map((f) => ({ name: f.name, box: f.box.clone().applyMatrix4(place), mark: 0x3b5566, chosen: !!ask.box?.equals(f.box) })));
      if (ask.box && !nodes.some((n) => n.chosen)) nodes.push({ name: ask.name, box: ask.box.clone().applyMatrix4(place), mark: 0x3b5566, chosen: true });
    }
    nodes.sort((a, b) => Number(!!b.chosen) - Number(!!a.chosen)); this.traceView.nodes = nodes; this.traceView.group.visible = true;
    for (const l of this.traceLabels) l.remove(); this.traceLabels = nodes.map((n) => { const l = document.createElement('div'); l.className = 'vessel-label trace-label'; l.textContent = n.name; this.host.appendChild(l); return l; });
    for (const id of t.keep) void this.objects.get(id)!.userData.load();
    this.flowFilter = 'focus'; this.setCables(true); this.drawTrace(); const fov = this.camera.fov; this.camera.fov = 43; const to = this.viewOf(this.traceView.bounds.clone().expandByScalar(.25)); this.camera.fov = fov;
    this.flight = { from: [this.camera.position.clone(), this.controls.target.clone()], to, t: still ? 1 : 0, fov: [fov, 43] };
    return { services: [...new Set(t.pieces.map((s) => s.service))], nodes, flows: t.pieces.some((s) => !!s.line) };
  }
  /** Stop showing connections. The walk goes on with `setWalking(true)`; without it, the view from before the walk comes back. */
  endTrace(walkOn: boolean) {
    const t = this.tracing; if (!t) return; this.tracing = null; this.flight = null; this.traceView!.clear(); this.traceView!.group.visible = false; for (const l of this.traceLabels) l.remove(); this.traceLabels = [];
    this.flowFilter = t.filter; this.setCables(false); this.before = t.before; if (!walkOn) { this.viewBefore(); this.camera.updateProjectionMatrix(); this.resize(); this.controls.update(); } if (this.state) this.update(this.state, this.live, this.selection);
  }
  /** Fly to one of the things that the traced one is connected to, or back to all of it. */
  lookAtNode(k: number | null) { const v = this.traceView, n = k === null ? null : v?.nodes[k]; if (!v || !this.tracing) return; this.flight = { from: [this.camera.position.clone(), this.controls.target.clone()], to: this.viewOf((n?.box ?? v.bounds).clone().expandByScalar(n ? .9 : .25)), t: still ? 1 : 0 }; }
  /** m³/h through each pipe between the tanks. */
  setPipeFlow(flow: Record<string, number>) { this.pipeFlow = flow; if (this.tracing?.side === 'pipes') this.drawTrace(); }
  /** Draw the lines again when something was switched on or off. */
  private drawTrace() {
    const t = this.tracing; if (!t || !this.cables) return; const lines: TraceLine[] = [], dead = CABLE_COLOR.dead;
    if (t.side === 'power') {
      for (const id of focusedCircuit(t.ask.id!, this.state, this.live).edges) { const run = this.cables.runs.get(id); if (!run) continue; const on = connectionState(run.connection, this.state, this.live) === 'live', points = run.curve.curves.flatMap((c, i) => { const l = c as THREE.LineCurve3; return i ? [l.v2] : [l.v1, l.v2]; }); lines.push({ points, color: on ? TIER_STYLE[run.tier].live : dead, flow: !on ? 0 : flowsBackwards(run.connection, this.state) ? -1 : 1 }); }
      if (t.cable) { const on = this.live.has(t.ask.id!); lines.push({ points: t.cable, color: on ? TIER_STYLE[t.ask.id === 'eLights' ? 'emergency' : 'consumer'].live : dead, flow: on ? 1 : 0 }); }
    } else for (const s of t.pieces) lines.push({ points: [s.a, s.b].map((p) => new THREE.Vector3(...p).applyMatrix4(this.walk!.group.matrixWorld)), color: SERVICES[s.service].color, flow: s.line ? Math.sign(Math.round(this.pipeFlow[s.line] ?? 0)) as -1 | 0 | 1 : 0, from: (s.from ?? 0) / GA.hull.metresPerUnit });
    const now = lines.map((l) => `${l.color}${l.flow}`).join(); if (now === t.drawn) return; t.drawn = now; this.traceView!.draw(lines, this.traceView!.nodes);
  }
  private dressed = new Set<number>();
  /** The machines and devices of a deck stand in the light of its rooms. */
  private dressDeck(n: number, on: boolean) {
    if (on === this.dressed.has(n) || on && !this.walk!.has(n)) return; if (on) this.dressed.add(n); else this.dressed.delete(n);
    for (const id of machinesOn(n)) this.walk!.dress(n, this.objects.get(id)!, on); if (n === 9 && this.bridgeView) this.walk!.dress(9, this.bridgeView.inside, on);
  }
  private cablesAt = 0;
  /** The cables run through all places below deck, and take the light of the one where somebody is. */
  private dressCables(n: number) { if (n === this.cablesAt || n && !this.walk!.has(n)) return; for (const [at, on] of [[this.cablesAt, false], [n, true]] as const) if (at) for (const o of [this.cables!.group, this.hull.userData.wireDucts, this.hull.userData.arcDuct]) this.walk!.dress(at, o, on); this.cablesAt = n; }
  /** Lamps burn while their boards are live. The emergency lamps have batteries for the time until the emergency generator runs. */
  private lightWalk(dt: number) { this.walk!.setLight(this.live.has('lightsA') ? 1 : 0, this.live.has('eLights') ? 1 : .4, 1, dt); }
  private walkOn(dt: number) {
    const walk = this.walk; if (!walk?.group.visible) return; walk.walker.step(dt, this.steps); this.lightWalk(dt);
    const near = walk.near, bridge = near.includes(9), outside = near.includes(DECK), drawn = `${walk.built}|${bridge}|${outside}`; this.walkDecks = near;
    if (drawn !== this.walkDrawn) { this.walkDrawn = drawn; setWalkDecks(this.hull, { real: walk.built, bridge, outside }); this.bridgeView!.group.visible = bridge; this.radars.visible = outside; if (outside) this.renderer.shadowMap.needsUpdate = true; }
    this.shaftTurn = [this.shaftRpm.port, this.shaftRpm.stbd].map((rpm, i) => (this.shaftTurn[i] + dt * rpm * Math.PI / 30) % (Math.PI * 2)); walk.turnShafts(this.shaftTurn); (this.hull.userData.twinIsland as Ship).lookFrom(walk.walker.x);
    for (const n of near) this.dressDeck(n, true); this.dressCables(near.find((n) => BELOW.includes(n)) ?? this.cablesAt); walk.tick(); if (bridge) this.bridgeView!.tick(dt, 1e-4, 0);
    // In the open nothing is close to the lens, which keeps far surfaces apart that lie nearly in one plane
    const { yaw, pitch } = walk.walker, c = Math.cos(pitch), lens = Math.max(.028, Math.min(.06, (walk.walker.clearance - .1) * .12)); if (Math.abs(lens - this.camera.near) > .003) { this.camera.near = lens; this.camera.updateProjectionMatrix(); } walk.eye(this.camera.position); this.camera.lookAt(this.camera.position.x + Math.cos(yaw) * c, this.camera.position.y + Math.sin(pitch), this.camera.position.z + Math.sin(yaw) * c); this.onWalk();
  }
  /** Every level that has been built so far. */
  get roomLevels() { return this.roomsView?.built ?? []; }
  /** The decks above the open one rise and are gone; they come back when it closes. */
  private liftHouse(dt: number, again = false) {
    const n = Number(this.openLevel), whole = this.openLevel === 'all', to = n ? 1 : 0;
    if (whole) { if (again) { this.lifted = 99; this.liftAt = 0; setHouse(this.hull, 1, 9, 0); this.liftRadars(0); } return; }
    if (n && this.lifted !== n) { this.liftAt = this.lifted > 9 ? 0 : 1; this.lifted = n; again = true; }
    const before = this.liftAt; this.liftAt = still ? to : this.liftAt + Math.max(-dt / 1.1, Math.min(dt / 1.1, to - this.liftAt)); if (this.liftAt === before && !again) return;
    if (!to && !this.liftAt) this.lifted = 99;
    const up = this.liftAt ** 2 * ROOF_RISE; setHouse(this.hull, this.lifted, this.lifted, this.liftAt < 1 ? up : null); this.liftRadars(this.liftAt);
    if (this.liftAt === to) this.renderer.shadowMap.needsUpdate = true;
  }
  private liftRadars(t: number) { this.radars.position.y = t ** 2 * ROOF_RISE / GA.hull.metresPerUnit; this.radars.visible = t < 1; }
  /** Which of the areas on the bridge card is open. */
  set bridgeArea(area: number) { if (this.bridgeView) this.bridgeView.area = area; }
  updateBridge(data: BridgeData, order: number) { this.orderedSpeed = order; if (this.bridgeShown || this.walking) this.bridgeView?.update(this.selection, data, order); if (this.walking && this.bridgeView) this.bridgeView.helper.visible = false; }
  get contacts() { return this.openSea.contacts(); }
  /** The roof is off while something inside is looked at, and back on for what stands on it. */
  private liftRoof(dt: number, again = false) {
    const place = bridgeById[this.selection]?.place, to = this.bridgeShown && !!this.bridgeView && (!place || place === 'room') ? 1 : 0, before = this.roof;
    this.roof = still ? to : this.roof + Math.max(-dt / 1.1, Math.min(dt / 1.1, to - this.roof)); if (this.roof === before && !again) return;
    setBridgeRoof(this.hull, this.roof, this.bridgeShown && !!this.bridgeView); this.radars.position.y = this.roof ** 2 * ROOF_RISE / GA.hull.metresPerUnit; this.radars.visible = this.roof < 1;
    if (this.roof === to || again) this.renderer.shadowMap.needsUpdate = true;
  }
  updateHv(loads: Load[]) { if (this.hvShown && this.state) this.hv?.update(this.selection, this.state, loads); }
  updateInstruments(text: (id: string) => string, path: string[]) {
    if (!this.instrumentsShown) return;
    this.instruments?.update(this.selection, path);
    for (const [id, label] of this.deviceLabels) { if (exhibitById[id]) continue; const t = text(id), el = label.lastElementChild!; if (el.textContent !== t) el.textContent = t; }
  }
  setOpenGroup(id: GroupId | null) { this.openGroup = GROUPS.find((g) => g.id === id) ?? null; }
  setGroupTone(id: GroupId, tone: string) { this.groupLabels.get(id)!.dataset.tone = tone; }
  /** Show the power cables on their ladders. */
  setCables(on: boolean) {
    this.cablesShown = on;
    if (on && !this.cables) { this.cables = new CableNetwork((id, c) => this.endpoint(id, c)); this.scene.add(this.cables.group); }
    if (this.state) this.update(this.state, this.live, this.selection);
  }
  private isConnectionHighlighted(c: Connection): boolean {
    const tier = connectionTier(c);
    if (!this.inView(c.from) || !this.inView(c.to)) return false;
    if (this.flowFilter === 'focus') return this.focusedEdges.has(c.id);
    if (this.flowFilter === 'hv') return tier === 'hv' || tier === 'mechanical';
    if (this.flowFilter === 'lv') return tier === 'lv';
    if (this.flowFilter === 'consumer') return tier === 'consumer';
    if (this.flowFilter === 'emergency') return tier === 'emergency';
    return true;
  }
  private isEquipmentInFilter(id: string): boolean {
    if (id === this.selection) return true;
    const tier = getEquipmentTier(id);
    if (this.flowFilter === 'focus') return this.focusedNodes.has(id);
    if (this.flowFilter === 'hv') return tier === 'hv' || tier === 'mechanical';
    if (this.flowFilter === 'lv') return tier === 'lv';
    if (this.flowFilter === 'consumer') return tier === 'consumer';
    if (this.flowFilter === 'emergency') return tier === 'emergency';
    return true;
  }
  private makeRadialParticleTexture(inner: string, outer: string): THREE.CanvasTexture | null {
    if (typeof document === 'undefined') return null;
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 64;
    const ctx = c.getContext('2d');
    if (!ctx) return null;
    const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
    g.addColorStop(0, inner);
    g.addColorStop(0.45, outer);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
    const tex = new THREE.CanvasTexture(c);
    tex.needsUpdate = true;
    return tex;
  }

  private initQuarksVfx() {
    this.sparkTexture = this.makeRadialParticleTexture('rgba(255,252,220,1)', 'rgba(255,140,25,0.65)');
    this.smokeTexture = this.makeRadialParticleTexture('rgba(160,174,192,0.38)', 'rgba(148,163,184,0.12)');
    if (!this.smokeTexture) return;
    // Diesel exhaust above each funnel, active while the main generators run
    this.exhaustSystems = FUNNEL_TOPS.map((top) => {
      const exhaust = new ParticleSystem({
        duration: 4,
        looping: true,
        startLife: new IntervalValue(2.2, 3.8),
        startSpeed: new IntervalValue(0.9, 1.7),
        startSize: new IntervalValue(0.6, 1.2),
        startColor: new ConstantColor(new QuarksVector4(0.68, 0.73, 0.78, 0.24)),
        emissionOverTime: new ConstantValue(8),
        shape: new ConeEmitter({ radius: 0.22, angle: 0.35 }),
        material: new THREE.MeshBasicMaterial({
          map: this.smokeTexture,
          transparent: true,
          depthWrite: false,
          blending: THREE.NormalBlending
        }),
        renderMode: RenderMode.BillBoard,
        behaviors: [new SizeOverLife(new PiecewiseBezier([[new Bezier(0.4, 1.0, 1.8, 2.5), 0]]))]
      });
      // Upward and slightly aft
      exhaust.emitter.position.copy(top);
      exhaust.emitter.rotation.x = -Math.PI / 2;
      exhaust.emitter.rotation.z = 0.25;
      this.scene.add(exhaust.emitter);
      this.vfxBatch.addSystem(exhaust);
      return exhaust;
    });
  }

  /** Trigger a dramatic batched three.quarks arc-flash spark burst at a faulted 3D equipment unit. */
  triggerFaultBurst(eqId: string) {
    if (!this.sparkTexture) return;
    const target = this.objects.get(eqId);
    const origin = target ? target.position.clone().add(new THREE.Vector3(0, (target.userData.height || 0.6) * 0.5, 0)) : new THREE.Vector3(...vesselLayout.busA.position);
    const burst = new ParticleSystem({
      duration: 0.85,
      looping: false,
      startLife: new IntervalValue(0.35, 0.95),
      startSpeed: new IntervalValue(2.2, 6.2),
      startSize: new IntervalValue(0.14, 0.36),
      startColor: new ColorRange(new QuarksVector4(1.0, 0.96, 0.75, 1.0), new QuarksVector4(1.0, 0.42, 0.08, 0.95)),
      emissionOverTime: new ConstantValue(0),
      emissionBursts: [{ time: 0, count: new ConstantValue(42), cycle: 1, interval: 0.01, probability: 1 }],
      shape: new SphereEmitter({ radius: 0.28 }),
      material: new THREE.MeshBasicMaterial({
        map: this.sparkTexture,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending
      }),
      renderMode: RenderMode.BillBoard,
      behaviors: [new SizeOverLife(new PiecewiseBezier([[new Bezier(1.0, 0.9, 0.35, 0.0), 0]]))]
    });
    burst.emitter.position.copy(origin);
    this.scene.add(burst.emitter);
    this.vfxBatch.addSystem(burst);
    this.activeBursts.push({ system: burst, ttl: 1.4 });
  }

  setBessVisualState(mode: string) {
    const bessGroup = this.objects.get('bess');
    if (!bessGroup) return;
    const hex =
      mode === 'PEAK_SHAVING' || mode === 'SPINNING_RESERVE' ? 0x06b6d4 :
      mode === 'CHARGING' ? 0x22c55e :
      mode === 'STANDBY' ? 0x14b8a6 :
      0x475569;
    bessGroup.traverse(o => {
      if (!o.userData.bessStatusLed) return;
      const mat = (o as THREE.Mesh).material as THREE.MeshStandardMaterial;
      mat.color.setHex(hex);
      mat.emissive.setHex(mode === 'OFFLINE' ? 0x000000 : hex);
      mat.emissiveIntensity = mode === 'PEAK_SHAVING' || mode === 'SPINNING_RESERVE' ? 0.85 : 0.35;
    });
  }

  /** The radars need more than the battery. */
  radarsOn = true;
  /** Speed of each main engine, which turns its propeller, shaft generator and flywheel. */
  shaftRpm: Record<ShaftKey, number> = { port: 0, stbd: 0 };
  /** Speed that the engines give the ship, which moves the sea past it. Not known until the power system has started. */
  shipSpeedKn?: number;
  private feederLoadRatios: Record<string, number> = {};
  setFeederLoadRatios(ratios: Record<string, number>) {
    this.feederLoadRatios = ratios;
  }
  private fadedFor = ''; private sawPumps = false;
  /** The view of the cables alone: the way of the power, without pipes, coolers and ducts. */
  private get cableView() { return this.cablesShown && !this.tanksShown && !this.instrumentsShown && !this.hvShown; }
  private sawCables = false;
  /** On the see-through ship, the picked machine stays as it is and the others fade. With nothing picked, or among the cables, all are fully seen. */
  private fadeOthers(again = false) {
    const run = connections.find((c) => c.id === this.selection), keep = this.tracing ? [...this.tracing.keep] : run ? [run.from, run.to] : this.objects.has(this.selection) ? [this.selection] : [];
    const on = (keep.length > 0 || !!this.tracing) && !this.walking && !this.roomsShown && (!this.solid || !this.hullShown) && (!!this.tracing || !this.cableView), key = on ? `:${keep.join()}` : ''; if (key === this.fadedFor && !again) return;
    this.fadedFor = key; for (const [id, machine] of this.objects) fadeEquipment(machine, on && !keep.includes(id));
    if (this.fittings) fadeEquipment(this.fittings, on); const quiet = on && !!this.tracing; for (const o of [this.hull.userData.wireDucts, this.hull.userData.arcDuct]) if (o && quiet !== !!o.userData.quiet) { o.userData.quiet = quiet; fadeEquipment(o, quiet); }
  }
  update(state: SimState, live: Set<string>, selection: string) {
    if (this.tracing) selection = this.tracing.side === 'power' ? this.tracing.ask.id! : '';
    this.state = state; this.live = live; this.selection = selection; this.roomsView?.update(selection);
    this.tellPort(); this.objects.get(this.selectedEquipment() ?? '')?.userData.load(); // it may belong to a mode that was never opened
    const focused = focusedCircuit(portById[selection] ? 'shore' : selection, state, live);
    this.focusedEdges = focused.edges;
    this.focusedNodes = focused.nodes;

    this.fadeOthers(); this.drawTrace();
    for (const [id, group] of this.objects) {
      const halo = group.children.find(o => o.userData.halo) as THREE.Mesh;
      halo.visible = !this.roomsShown && !this.walking && !this.tracing;
      const eqTier = getEquipmentTier(id);
      const tierColor = TIER_STYLE[eqTier].live;
      const inFocus = this.focusedNodes.has(id);
      const inFilter = this.isEquipmentInFilter(id);
      (halo.material as THREE.MeshBasicMaterial).color.setHex(
        id === selection ? C.selected : live.has(id) ? tierColor : C.dead
      );
      (halo.material as THREE.MeshBasicMaterial).opacity =
        id === selection ? .95 : !inFilter ? .08 : inFocus ? .55 : .28;
    }
    for (const e of equipment) if (e.kind === 'reefer-container') {
      const on = live.has(e.id);
      this.objects.get(e.id)!.traverse(o => {
        if (!o.userData.statusLight) return;
        const material = (o as THREE.Mesh).material as THREE.MeshStandardMaterial;
        material.color.setHex(on ? 0x41ff9a : 0x7a2a2a); material.emissive.setHex(on ? 0x1fb868 : 0x000000);
      });
    }
    if (!this.cables) return;
    const overview = !selection || selection === 'busA' || selection === 'busB';
    this.cables.flowing.clear();
    for (const [id, { connection, tier, mesh, gap }] of this.cables.runs) {
      const status = connectionState(connection, state, live), live_ = status === 'live', shaft = tier === 'mechanical';
      const inFocus = this.focusedEdges.has(id), inFilter = this.isConnectionHighlighted(connection), load = this.feederLoadRatios[id] ?? 0;
      const wire = this.cables.wires.get(id);
      if (wire) {
        // Real sheath colours; the selected circuit is lit, filtered circuits are hidden, and an overloaded cable glows.
        wire.visible = inFilter;
        const lit = inFocus && !overview;
        wire.material.emissive.setHex(load > 1.05 ? 0xff2a00 : lit ? TIER_STYLE[tier].pulse : 0);
        wire.material.emissiveIntensity = load > 1.05 ? .7 : lit ? .32 : 0;
      }
      mesh.visible = this.inView(connection.from) && this.inView(connection.to) && !(shaft && this.walking); // the shafts themselves turn there
      const quiet = this.flowFilter === 'all' && !inFocus;
      gap.visible = status === 'open' && inFilter;
      if (live_ && !shaft && inFilter) this.cables.flowing.set(id, { backwards: flowsBackwards(connection, state), scale: quiet ? (overview ? .88 : .7) : 1.08 });
      mesh.material.color.setHex(shaft ? TIER_STYLE.mechanical.live : status === 'open' ? CABLE_COLOR.open : !live_ ? CABLE_COLOR.dead :
        load > 1.05 ? 0xff2a00 : load > .85 ? 0xf59e0b : TIER_STYLE[tier].live);
      mesh.material.opacity = !inFilter ? (live_ ? .07 : .03) : shaft ? (inFocus ? .95 : .55) :
        live_ ? Math.max(load > .85 ? .96 : 0, quiet ? (overview ? .85 : .5) : .98) : status === 'open' ? (inFocus ? .3 : .12) : (inFocus ? .34 : .14);
    }
  }
  setShell(visible: boolean) { this.hullShown = visible; this.fadeOthers(); setVesselHullVisible(this.hull, visible); this.water.setSolid(this.solid && visible); this.applyShadows(); }
  /** The tank view: tanks, pipes, valves and their pumps, and nothing else of what is inside or on top of the ship. */
  setTanks(visible: boolean) { this.tanksShown = visible; if (visible) for (const id of TANK_PUMPS) void this.objects.get(id)!.userData.load(); this.tanks.group.visible = visible || this.instrumentsShown; this.resize(); if (this.state) this.update(this.state, this.live, this.selection); }
  /** `shown` gives a tank's volume in m³, `flow` the m³/h through each pipe. */
  updateTanks(shown: (id: string) => number, percent: (id: string) => number, flow: Record<string, number>) {
    if (!this.tanksShown && !this.instrumentsShown) return;
    this.tanks.update(shown, flow, this.selection);
    for (const [id, label] of this.tankLabels) { const text = `${Math.round(percent(id))} %`, el = label.lastElementChild!; if (el.textContent !== text) el.textContent = text; }
  }
  /** Solid: the painted hull with soft grounded shadows & crisp sunlit PBR contrast; otherwise translucent glass look. */
  setHullSolid(solid: boolean) {
    this.solid = solid; this.fadeOthers();
    setVesselHullLook(this.hull, solid ? 'solid' : 'glass');
    this.water.setSolid(solid && this.hullShown && !this.hold);
    this.keyLight.castShadow = solid;
    // Rebalance solid-mode ambient toward RoomEnvironment IBL so baked Cycles contact AO carves crisp crevices.
    this.keyLight.intensity = solid ? 2.10 : 1.9;
    this.hemiLight.intensity = solid ? 0.38 : 1.35;
    this.rimLight.intensity = solid ? 0.48 : 0.9;
    this.scene.environmentIntensity = solid ? 1.48 : 0.85;
    this.applyShadows();
  }
  /** Less light on the ship while its lamps are looked at. */
  private toEvening(to: number, dt: number) {
    if (this.evening === to && !to) return; this.evening = still ? to : this.evening + Math.max(-dt * 2, Math.min(dt * 2, to - this.evening)); const k = 1 - .84 * this.evening, solid = this.solid;
    this.keyLight.intensity = (solid ? 2.10 : 1.9) * k; this.hemiLight.intensity = (solid ? 0.38 : 1.35) * k; this.rimLight.intensity = (solid ? 0.48 : 0.9) * k; this.scene.environmentIntensity = (solid ? 1.48 : 0.85) * k;
  }
  /** Deck gear casts shadows in the solid look. The ship does not move, so shadows are drawn once per change, not per frame. */
  private applyShadows() {
    for (const [id, group] of this.objects) if (['deck', 'cargo'].includes(vesselLayout[id].space)) group.traverse(o => {
      if (o instanceof THREE.Mesh && !o.userData.halo) o.castShadow = o.receiveShadow = this.solid;
    });
    this.renderer.shadowMap.needsUpdate = true;
  }
  get realWires() { return !!this.cables?.realWires; }
  /** Show the physical cables on their ladders instead of the power flow. */
  setRealWires(on: boolean) {
    if (on) this.setCables(true);
    this.cables?.setRealWires(on);
    setWireDuctLook(this.hull, on);
    if (this.state) this.update(this.state, this.live, this.selection);
  }
  setLabels(visible: boolean) { this.labelsWanted = visible; }
  /** Names are left out where the ship is only a small part of the port. */
  private get labelsVisible() { return this.labelsWanted && !this.walking && !this.watching && this.camera.position.distanceTo(this.controls.target) < 300; }
  setFlowFilter(mode: FlowFilterMode) {
    this.flowFilter = mode;
    if (this.state) this.update(this.state, this.live, this.selection);
  }
  getFlowFilter(): FlowFilterMode { return this.flowFilter; }
  /** The selected machine, or the one the selected connection feeds. */
  private selectedEquipment() { return this.objects.has(this.selection) ? this.selection : connections.find(c => c.id === this.selection)?.to; }
  focusSelection() {
    if (this.walking) return;
    this.flight = this.framed = null;
    const quay = !!portById[this.selection] || !!deviceById[this.selection] || !!this.hv?.boxes.has(this.selection) || !!this.bridgeView?.boxes.has(this.selection) || !!this.roomsView?.boxes.has(this.selection), tank = !!tankById[this.selection], id = tank || quay ? this.selection : this.selectedEquipment();
    if (!id) return;
    this.watchWork(null);
    const bounds = tank ? this.tanks.box(id) : quay ? this.box(id) : new THREE.Box3().setFromObject(this.objects.get(id)!);
    const target = bounds.getCenter(new THREE.Vector3());
    const distance = Math.max(deviceById[id] || exhibitById[id] || bridgeById[id] || safetyById[id] ? .4 : 1.4, bounds.getSize(new THREE.Vector3()).length() * 2.2);
    const direction = this.camera.position.clone().sub(this.controls.target).normalize();
    // Behind solid plating a bow thruster is only seen from abeam, through its cutaway.
    if (this.solid && THRUSTERS.has(id)) direction.set(.3, .28, direction.z < 0 ? -1 : 1).normalize();
    this.controls.target.copy(target); this.camera.position.copy(target).addScaledVector(direction, this.solid && THRUSTERS.has(id) ? distance + 3 : distance); this.controls.update();
  }
  /** Camera and target of the closest view that keeps a box in frame, from the port quarter, where the machinery is. */
  private viewOf(box: THREE.Box3, target = box.getCenter(new THREE.Vector3()), from: [number, number, number] = [-.45, .5, -1]): [THREE.Vector3, THREE.Vector3] {
    const direction = new THREE.Vector3(...from).normalize(), right = new THREE.Vector3().crossVectors(UP_AXIS, direction).normalize(), up = new THREE.Vector3().crossVectors(direction, right);
    const half = Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2)) * .93, tanV = half * (1 - this.covered.y / this.host.clientHeight), tanH = half * this.camera.aspect * (1 - (this.covered.x + this.aside.to) / this.host.clientWidth);
    let distance = 0;
    for (const x of [box.min.x, box.max.x]) for (const y of [box.min.y, box.max.y]) for (const z of [box.min.z, box.max.z]) {
      const p = new THREE.Vector3(x, y, z).sub(target);
      distance = Math.max(distance, p.dot(direction) + Math.max(Math.abs(p.dot(right)) / tanH, Math.abs(p.dot(up)) / tanV));
    }
    return [target.clone().addScaledVector(direction, Math.min(distance, this.controls.maxDistance)), target];
  }
  private wholeShip() { return this.viewOf(new THREE.Box3(new THREE.Vector3(shell.xMin, SHIP.keel, this.inPort ? -19 : -shell.halfBeam), new THREE.Vector3(shell.xMax, FUNNEL_TOPS[0].y, shell.halfBeam)), new THREE.Vector3(-6, 3, 0)); }
  resetCamera() {
    if (this.walking) return;
    this.watchWork(null);
    this.flight = null; this.framed = 'ship';
    const [position, target] = this.wholeShip(); this.camera.position.copy(position); this.controls.target.copy(target); this.controls.update();
  }
  private framedView() { return this.framed instanceof Array ? this.viewOf(this.framed.reduce((all, id) => all.union(this.bridgeView?.frames.get(id) ?? this.roomsView?.frames.get(id) ?? this.drills?.frames.get(id) ?? this.box(id)), new THREE.Box3()).expandByScalar(this.framed.every((id) => bridgeById[id] || safetyById[id]) ? .12 : this.framed.every((id) => roomById[id] || id.startsWith('level-') || id.startsWith('drill-')) ? .2 : this.framed.every((id) => deviceById[id] || exhibitById[id]) ? .3 : 1.6), undefined, this.framed[0].startsWith('hold-') ? [-.1, .44, this.camera.position.z < 0 ? -1 : 1] : OPEN_SIDE[this.framed[0]] ?? (this.framed[0] === 'anchor-chain' ? [.35, .12, 1] : LOOKS[this.framed[0]]?.from ?? bridgeById[this.framed[0]]?.from) ?? this.roomSide(this.framed[0]) ?? this.exhibitSide(this.framed[0])) : this.wholeShip(); }
  /** Rooms are seen from outside the ship over their low wall, and equipment from its front. */
  private roomSide(id: string): [number, number, number] | undefined { return this.drills?.sides.get(id) ?? this.roomsView?.sideOf(id, this.openLevel); }
  /** From the front of an exhibit, a little to its side. */
  private exhibitSide(id: string): [number, number, number] | undefined { const e = exhibitById[id]; return EXHIBIT_SIDE[id] ?? (e?.at && (e.turn ? [-.35, .4, -1] : [.35, .4, 1])); }
  /** Move to a view of some machines, or of the whole ship. */
  /** Follow the container of the scene, or stop. The view can still be turned while it moves along. */
  watchWork(view: WorkView | null) { if (view === this.watching) return; this.watching = view; this.watched = null; if (view) this.framed = null; }
  private watching: WorkView | null = null; private watched: THREE.Vector3 | null = null;
  private watch() {
    const at = this.watching && this.harbour?.view(this.watching); if (!at) return; const [eye, target] = at.map((p) => this.harbour!.group.localToWorld(p));
    if (!this.watched) this.flight = { from: [this.camera.position.clone(), this.controls.target.clone()], to: [eye, target], t: still ? 1 : 0 };
    else if (this.flight) this.flight.to = [eye, target];
    else { const way = target.clone().sub(this.watched); this.camera.position.add(way); this.controls.target.add(way); }
    this.watched = target;
  }
  flyTo(ids?: string[]) {
    if (this.walking) return;
    this.watchWork(null);
    ids = ids?.filter((id) => this.objects.has(id) || this.port?.boxes.has(id as PortId) || this.instruments?.boxes.has(id) || this.hv?.boxes.has(id) || this.bridgeView?.boxes.has(id) || this.bridgeView?.frames.has(id) || this.roomsView?.frames.has(id) || this.roomsView?.boxes.has(id) || this.drills?.frames.has(id) || tankById[id] || id.startsWith('hold-')); // the quay may still be loading
    this.framed = ids?.length ? ids : 'ship'; this.aside.to = this.aside.wide;
    this.flight = { from: [this.camera.position.clone(), this.controls.target.clone()], to: this.framedView(), t: matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : 0 };
  }
  private updateLabels() {
    const shown = this.labelsVisible && !this.hold && !this.tracing;
    const occupied: { x: number; y: number; halfW: number; gap: number }[] = [];
    const entries = [...this.labels.entries()].sort(([a], [b]) =>
      (Number(b === this.selection) * 4 + Number(this.focusedNodes.has(b)) * 2 + Number(this.live.has(b))) -
      (Number(a === this.selection) * 4 + Number(this.focusedNodes.has(a)) * 2 + Number(this.live.has(a)))
    );
    const place = (label: HTMLElement, point: THREE.Vector3, chosen: boolean, tall = false) => {
      point.project(this.camera);
      const x = (point.x + 1) * this.host.clientWidth / 2; let y = (-point.y + 1) * this.host.clientHeight / 2;
      const halfW = (label.textContent?.length || 8) * (tall ? 3.5 : 2.65) + (tall ? 18 : 7), gap = tall ? 27 : 17;
      const taken = () => occupied.some(p => Math.abs(p.x - x) < (p.halfW + halfW + 4) && Math.abs(p.y - y) < Math.max(gap, p.gap));
      // A group must stay on screen, so it moves to the nearest free height instead
      for (let i = 1, y0 = y; i < 14 && tall && taken(); i++) y = y0 + (i % 2 ? -1 : 1) * Math.ceil(i / 2) * 14;
      const occluded = !chosen && taken();
      const visible = point.z < 1 && x > halfW && x < this.host.clientWidth - halfW && y > 38 && y < this.host.clientHeight - 12 && !occluded;
      label.style.display = visible ? '' : 'none';
      if (visible) occupied.push({ x, y, halfW, gap });
      label.style.left = `${x}px`; label.style.top = `${y}px`;
      label.classList.toggle('is-selected', chosen);
    };
    if (this.tracing) this.traceView!.nodes.forEach((n, i) => { const p = n.box.getCenter(new THREE.Vector3()); p.y = n.box.max.y + .12; place(this.traceLabels[i], p, !!n.chosen); });
    // Tanks first: in the tank view they matter more than the machines
    const eye = this.camera.position;
    for (const [id, label] of [...this.tankLabels].sort(([a], [b]) => Number(b === this.selection) - Number(a === this.selection))) {
      if (!shown || !this.tanksShown) { label.style.display = 'none'; continue; }
      const box = this.tanks.box(id), point = box.getCenter(new THREE.Vector3()), size = box.getSize(new THREE.Vector3());
      point.y = box.max.y; if (size.z < 9 && size.y > 4) point.z = eye.z * point.z > 0 ? (point.z > 0 ? box.max.z : box.min.z) : point.z; // on the side that faces the camera
      place(label, point, id === this.selection);
    }
    const name = (id: string, label: HTMLElement) => {
      const object = this.objects.get(id)!, point = object.position.clone(); point.y += object.userData.height + .22; place(label, point, id === this.selection || id === this.hovered);
      label.classList.toggle('is-selected', id === this.selection); label.classList.toggle('is-live', this.live.has(id));
    };
    for (const [id, label] of this.portLabels) {
      const box = this.inPort && this.port?.shows(id) && this.port.boxes.get(id); if (!box || !shown || this.tanksShown) { label.style.display = 'none'; continue; }
      const point = box.getCenter(new THREE.Vector3()); point.y = id === 'shoreCables' ? point.y : box.max.y + .4; place(label, point, id === this.selection || id === this.hovered); label.classList.toggle('is-selected', id === this.selection);
    }
    for (const [id, label] of [...this.deviceLabels].sort(([a], [b]) => Number(b === this.selection) - Number(a === this.selection))) {
      const box = this.hvShown && !this.hv?.modelsShown ? undefined : this.bridgeShown && bridgeById[id] && !this.bridgeView?.open(id, this.roof) ? undefined : this.roomsShown && !this.roomsView?.shows(id) ? undefined : this.overlay?.boxes.get(id); if (!box || !shown) { label.style.display = 'none'; continue; }
      const point = box.getCenter(new THREE.Vector3()); point.y = box.max.y + .12; place(label, point, id === this.selection || id === this.hovered); label.classList.toggle('is-selected', id === this.selection);
    }
    // The chosen machine, then the groups, then the names of the machines nearby or in the open group
    const first = this.labels.get(this.selection); if (first && shown) name(this.selection, first);
    for (const [id, label] of this.groupLabels) {
      const group = GROUPS.find((g) => g.id === id)!, ids = group.anchor.filter((m) => !this.shown || this.shown.has(m));
      if (!shown || this.tanksShown || this.overlay || group === this.openGroup || !ids.length) { label.style.display = 'none'; continue; }
      const box = ids.reduce((all, m) => all.union(this.box(m)), new THREE.Box3()), point = box.getCenter(new THREE.Vector3()); point.y = box.max.y + .4; place(label, point, false, true);
    }
    for (const [id, label] of entries) {
      if (id === this.selection && shown) continue;
      const near = this.hovered === id || !this.overlay && this.openGroup?.members.includes(id) || (this.overlay ? false : this.tanksShown ? TANK_PUMPS.has(id) : eye.distanceTo(this.objects.get(id)!.position) < NEAR);
      if (shown && near && this.objects.get(id)!.visible && (id === this.hovered || this.isEquipmentInFilter(id))) name(id, label); else label.style.display = 'none';
    }
  }
  private fly(dt: number) {
    const f = this.flight!; f.t = Math.min(1, f.t + dt / .9); const k = f.t * f.t * (3 - 2 * f.t);
    this.camera.position.lerpVectors(f.from[0], f.to[0], k); this.controls.target.lerpVectors(f.from[1], f.to[1], k);
    if (f.fov) { this.camera.fov = f.fov[0] + (f.fov[1] - f.fov[0]) * k; this.camera.updateProjectionMatrix(); }
    if (f.t === 1) this.flight = null;
  }
  /** A weak graphics card draws the picture a little coarser rather than fall below 60 a second. */
  private sharpness!: Sharpness;
  private keepPace(dt: number) { (this.sharpness ??= new Sharpness(this.renderer)).judge(dt); }
  private animate = (time: number) => {
    requestAnimationFrame(this.animate);
    if (!document.hasFocus() && time - this.lastTime < 60) return; // another window is in use: 15 pictures a second leave the computer free for it
    const sea = Math.min(.5, (time - this.lastTime) / 1000), dt = Math.min(.05, sea);
    this.keepPace((time - this.lastTime) / 1000);
    if (this.flight) this.fly(dt);
    if (this.aside.now !== this.aside.to) { const way = this.aside.to - this.aside.now; this.aside.now = still || Math.abs(way) < 1 ? this.aside.to : this.aside.now + way * (1 - Math.exp(-dt * 7)); if (!this.walking) { this.centre(); this.camera.updateProjectionMatrix(); } }
    this.phase += dt; this.lastTime = time;
    if (!this.host.clientWidth || !this.host.clientHeight) return;
    // Behind solid plating the machinery cannot be seen, so it is neither moved nor drawn (unless the camera is inside).
    const eye = this.camera.position;
    const showInterior = !this.solid || !this.hullShown || (Math.abs(eye.z) < shell.halfBreadth(eye.x, eye.y) && eye.y < SHIP.house.roof);
    const showCables = this.cablesShown && showInterior && !this.tanksShown && (!this.instrumentsShown && !this.hvShown || this.realWires);
    if (this.cableView !== this.sawCables) { this.sawCables = this.cableView; this.fadeOthers(); }
    const wired = this.walking ? this.walkDecks.some((n) => BELOW.includes(n)) : showCables; if (this.cables) this.cables.group.visible = wired;
    this.hull.userData.wireDucts.visible = wired && (this.walking || this.realWires); // the ducts belong to the real wires
    if (this.walking) this.walkOn(Math.min(.1, sea)); else { this.liftHouse(dt); this.liftRoof(dt); } if (this.bridgeShown && this.bridgeView) this.bridgeView.distance = this.camera.position.distanceTo(this.controls.target) * GA.hull.metresPerUnit; if (this.bridgeShown) this.bridgeView?.tick(dt, this.roof, ROOF_RISE);
    this.showFittings(!this.walking && showInterior && (!this.roomsShown || this.openLevel === 'below') && !this.tanksShown && !this.cableView);
    for (const id of this.interior) this.objects.get(id)!.visible = this.walking ? !LAMPS.has(id) && this.walkDecks.some((n) => machinesOn(n).has(id)) && this.walk!.sees(id) : (showInterior || this.roof > 0 && ON_BRIDGE.has(id) || this.roomsShown && !!this.openLevel && IN_HOUSE.has(id)) && this.inView(id);
    const onlyPumps = this.tanksShown && !this.walking;
    if (onlyPumps) { const picked = this.selectedEquipment(); for (const [id, machine] of this.objects) machine.visible = id === picked || showInterior && TANK_PUMPS.has(id); }
    else if (this.sawPumps) for (const [id, machine] of this.objects) if (!this.interior.has(id)) machine.visible = true;
    this.sawPumps = onlyPumps;
    this.tendHold(dt); if (!onlyPumps) for (const id of ON_HATCH) { const x = vesselLayout[id].position[0]; this.objects.get(id)!.visible = !this.hold || x < ux(this.hold.x0) || x > ux(this.hold.x1); }
    if (this.tanksShown || this.instrumentsShown) this.tanks.tick(dt);
    if (this.drillShown && this.drills) { this.drills.tick(dt); this.lookAtBoats(); }
    if (this.instruments) { this.instruments.group.visible = this.instrumentsShown && showInterior; if (this.instrumentsShown) this.instruments.tick(dt); }
    if (this.hv) { this.hv.group.visible = this.hvShown && showInterior; if (this.hvShown) this.hv.tick(dt); }
    // A selected bow thruster is shown through a cutaway on the side the camera is on.
    setThrusterCutaway(this.hull, this.solid && THRUSTERS.has(this.selectedEquipment() ?? '') ? (eye.z < 0 ? -1 : 1) : 0);
    animateEquipment(dt, this.live, this.shaftRpm, this.radarsOn, this.bridgeShown || this.autopilot ? bridge.rudder * Math.PI / 180 : undefined);
    this.around.rotation.y = this.inPort ? 0 : bridge.yaw;
    for (const r of RUDDERS) r.rotation.y = rudderAngle;
    // True time, also when frames are slow, so that the ship keeps its true speed
    if (this.shipSpeedKn !== undefined) { this.water.tick(sea, this.shipSpeedKn * KNOT); this.water.solve(this.renderer); } if (!this.inPort) this.openSea.tick(sea, this.water.speed); this.hull.userData.waveFlag?.(this.phase);
    this.sway.tick(sea, (x, z) => this.water.heightAt(x, z, false), this.inPort ? 0 : this.drillShown ? .3 : 1); this.calm.matrix.copy(this.sway.world); this.calm.matrixWorldNeedsUpdate = true; this.water.stern.visible = this.solid && this.hullShown && !this.hold && !this.walking && !this.inPort;
    if (this.inPort) { this.port?.tick(dt); this.harbour?.tick(sea); if (this.harbour) this.port?.follow(this.harbour.works); this.watch(); } const evening = Number(this.bridgeShown && !!this.bridgeView?.dusk), dimTo = this.xray && this.inPort ? 1 : evening * .82; this.toEvening(evening, dt); dim.value += Math.max(-dt * 2, Math.min(dt * 2, dimTo - dim.value));
    // Seen from far off, nothing is close to the lens: starting further out keeps surfaces apart that lie nearly in one plane
    const near = this.walking ? this.camera.near : THREE.MathUtils.clamp(this.camera.position.distanceTo(this.controls.target) * .004, this.roomsShown ? .03 : .1, 3); if (Math.abs(near - this.camera.near) > near * .1) { this.camera.near = near; this.camera.updateProjectionMatrix(); }
    if (!this.walking) this.controls.update(); this.camera.updateMatrixWorld(); this.updateLabels();
    if (showCables && !this.walking && !this.tracing) this.cables!.animate(this.phase); if (this.tracing) this.traceView?.tick(dt);
    // Update batched three.quarks VFX (funnel exhaust when main DGs are running + transient arc-flash bursts)
    if (this.state) {
      const anyDgRunning = ['mainEngine', 'mainEngine2', 'dg1', 'dg2', 'dg3', 'dg4'].some(id => !!this.state.running[id]);
      for (const system of this.exhaustSystems) system.emissionOverTime = new ConstantValue(anyDgRunning ? 8 : 0);
    }
    for (let i = this.activeBursts.length - 1; i >= 0; i--) {
      this.activeBursts[i].ttl -= dt;
      if (this.activeBursts[i].ttl <= 0) {
        const b = this.activeBursts.splice(i, 1)[0];
        this.vfxBatch.deleteSystem(b.system);
        this.scene.remove(b.system.emitter);
        b.system.dispose();
      }
    }
    this.vfxBatch.update(dt);
    const open = !this.walking || !this.walk?.group.visible || this.walkDecks.includes(DECK); this.calm.visible = this.openSea.sky.visible = this.water.seen = open; if (this.port) this.port.group.visible = this.harbour!.group.visible = this.inPort && open; if (this.walking && this.walk?.group.visible) { this.walk.group.updateWorldMatrix(true, false); this.walk.look3d(this.camera); }
    if (open) { this.calm.updateMatrixWorld(); this.water.lookFrom(this.camera); }
    if (this.holding) return;
    this.sharpness?.begin(); this.renderer.render(this.scene, this.camera); this.sharpness?.end();
  };
}
