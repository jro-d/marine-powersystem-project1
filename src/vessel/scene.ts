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
import { connections, equipment, type SimState, type ModelType, type Connection, connectionState } from '../core/network';
import { createModel, type ModelInstance } from '../assemblies/models';
import {
  createVessel,
  setVesselHullLook,
  setVesselHullVisible,
  setVesselTanksVisible,
  createVesselEquipment,
  propellerAssembly,
  transformerAssembly,
  driveAssembly,
  motorAssembly,
  steeringAssembly,
  reeferAssembly,
  pumpAssembly,
  esbCubicleAssembly,
  batterySystemAssembly,
  airCompressorAssembly,
  ventFanAssembly,
  ballastOwsAssembly,
  galleyBoardAssembly,
  shorePowerAssembly,
  bridgeNavComAssembly
} from './vessel';
import { equipmentScale, vesselLayout, SHIP } from './vessel-layout';
import { FUNNEL_TOPS, shell } from './twin-island/ship';
import CABLE_TRAYS from './cable-trays.json';

export type ConnectionTier = 'hv' | 'lv' | 'consumer' | 'emergency' | 'mechanical';
export type FlowFilterMode = 'all' | 'focus' | 'hv' | 'lv' | 'consumer' | 'emergency';

const C = { live: 0xdc2626, dead: 0x6b7f8f, open: 0xdf8a1c, selected: 0x0b2a3b };
const BG = { vessel: 0xf8fafc, exploded: 0xeceef0 };
const UP_AXIS = new THREE.Vector3(0, 1, 0);

const TIER_STYLE: Record<ConnectionTier, { live: number; aura: number; pulse: number; pulseHalo: number; radius: number }> = {
  hv:         { live: 0xdc2626, aura: 0xef4444, pulse: 0xfef08a, pulseHalo: 0xfacc15, radius: 0.034 },
  lv:         { live: 0x2563eb, aura: 0x3b82f6, pulse: 0xe0f2fe, pulseHalo: 0x38bdf8, radius: 0.026 },
  consumer:   { live: 0x16a34a, aura: 0x22c55e, pulse: 0xdcfce7, pulseHalo: 0x4ade80, radius: 0.022 },
  emergency:  { live: 0xea580c, aura: 0xf97316, pulse: 0xfef3c7, pulseHalo: 0xfbbf24, radius: 0.028 },
  mechanical: { live: 0x5f7a8b, aura: 0x5f7a8b, pulse: 0x5f7a8b, pulseHalo: 0x5f7a8b, radius: 0.13 }
};

const HV_CONN_IDS = new Set([
  'gb1', 'gb2', 'shoreBreaker', 'gb3', 'gb4', 'bessBreaker', 'tie',
  'propFeed', 'driveMotor', 'reeferAFeed', 'txAFeed', 'txBFeed', 'reeferBFeed', 'bowFeed'
]);
const CONSUMER_CONN_IDS = new Set([
  'txConAOut', 'txConBOut', 'consumerTie', 'lightAFeed', 'galleySmallFeed', 'navFeed'
]);
const EMERGENCY_CONN_IDS = new Set([
  'esbTieFeed', 'egBreaker', 'eSteerFeed', 'eFireFeed', 'eLightFeed', 'eRadioFeed', 'navEmFeed'
]);

export function getConnectionTier(c: Connection): ConnectionTier {
  if (c.id === 'shaft') return 'mechanical';
  if (EMERGENCY_CONN_IDS.has(c.id)) return 'emergency';
  if (CONSUMER_CONN_IDS.has(c.id)) return 'consumer';
  if (HV_CONN_IDS.has(c.id)) return 'hv';
  return 'lv';
}

export function getEquipmentTier(id: string): ConnectionTier {
  if (id === 'prop') return 'mechanical';
  if (['eg', 'eBus', 'eSteer', 'eFire', 'eLights', 'eRadio'].includes(id)) return 'emergency';
  if (['txConA', 'txConB', 'consumerA', 'consumerB', 'lightsA', 'galleySmall', 'nav'].includes(id)) return 'consumer';
  if (['dg1', 'dg2', 'dg3', 'dg4', 'bess', 'shore', 'busA', 'busB', 'drive', 'motor', 'bow', 'txA', 'txB', 'txReeferA', 'txReeferB'].includes(id)) return 'hv';
  return 'lv';
}

/**
 * Cable route between two pieces of equipment: up from one, along its trays in cable-trays.json, and down to the other.
 * Connections without a tray route (the shaft, the emergency generator breaker, the reefer plugs) run directly.
 */
function buildCableWaypoints(c: Connection, a: THREE.Vector3, b: THREE.Vector3): THREE.Vector3[] {
  const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  const route = (CABLE_TRAYS.routes as Record<string, { waypoints: number[][] }>)[c.id]?.waypoints;
  if (route?.length) {
    const offset = (p: THREE.Vector3, wp: number[]) => Math.abs(p.x - wp[0]) > .04 || Math.abs(p.z - wp[2]) > .04;
    const first = route[0], last = route[route.length - 1];
    return [
      a, ...(offset(a, first) ? [V(a.x, first[1], a.z)] : []),
      ...route.map(wp => V(wp[0], wp[1], wp[2])),
      ...(offset(b, last) ? [V(b.x, last[1], b.z)] : []), b
    ];
  }
  // Flexible plug lead to a reefer container
  if (c.id.startsWith('reeferPlug')) return [a, V(b.x, a.y, a.z), V(b.x, a.y, b.z), b];
  return [a, b];
}

/**
 * Traces the active upstream supply chain and downstream branches for a selected equipment or connection.
 */
function computeFocusedCircuit(selection: string, state: SimState, live: Set<string>): { edges: Set<string>; nodes: Set<string> } {
  const edges = new Set<string>();
  const nodes = new Set<string>();
  if (!selection) return { edges, nodes };

  const TIE_IDS = new Set(['tie', 'lvTie', 'consumerTie']);
  const BUS_IDS = new Set(['busA', 'busB', 'lvBusA', 'lvBusB', 'consumerA', 'consumerB', 'eBus', 'reeferA', 'reeferB']);

  const selConn = connections.find(c => c.id === selection);
  const startNodes = selConn ? [selConn.from, selConn.to] : [selection];
  if (selConn) edges.add(selConn.id);
  for (const n of startNodes) nodes.add(n);

  // 1. Upstream BFS (trace back toward power sources)
  const upQueue = [...startNodes];
  const upVisited = new Set<string>(startNodes);
  while (upQueue.length > 0) {
    const curr = upQueue.shift()!;
    const incoming = connections.filter(c => c.to === curr && !TIE_IDS.has(c.id));
    const liveIncoming = incoming.filter(c => connectionState(c, state, live) === 'live');
    const chosenIncoming = liveIncoming.length > 0 ? liveIncoming : incoming;

    let fedDirectly = false;
    for (const c of chosenIncoming) {
      if (connectionState(c, state, live) === 'live' || !live.has(curr)) {
        edges.add(c.id);
        nodes.add(c.from);
        if (connectionState(c, state, live) === 'live') fedDirectly = true;
        if (!upVisited.has(c.from)) {
          upVisited.add(c.from);
          upQueue.push(c.from);
        }
      }
    }

    // Cross bus-tie only if this bus is not already directly fed on its own side
    if (!fedDirectly) {
      const ties = connections.filter(c => TIE_IDS.has(c.id) && (c.from === curr || c.to === curr));
      for (const t of ties) {
        if (connectionState(t, state, live) === 'live') {
          const other = t.from === curr ? t.to : t.from;
          edges.add(t.id);
          nodes.add(other);
          if (!upVisited.has(other)) {
            upVisited.add(other);
            upQueue.push(other);
          }
        }
      }
    }
  }

  // 2. Downstream trace
  if (BUS_IDS.has(selection)) {
    // For a switchboard busbar, highlight its direct outgoing feeders and bus-tie
    for (const c of connections) {
      if (c.from === selection || (TIE_IDS.has(c.id) && c.to === selection)) {
        edges.add(c.id);
        nodes.add(c.from);
        nodes.add(c.to);
      }
    }
  } else {
    // For generators, transformers, drives, and loads, trace downstream chain
    const downQueue = selConn ? [selConn.to] : [selection];
    const downVisited = new Set<string>(downQueue);
    while (downQueue.length > 0) {
      const curr = downQueue.shift()!;
      for (const c of connections) {
        if (c.from === curr && !TIE_IDS.has(c.id)) {
          edges.add(c.id);
          nodes.add(c.to);
          if (!BUS_IDS.has(c.to) && !downVisited.has(c.to)) {
            downVisited.add(c.to);
            downQueue.push(c.to);
          }
        }
      }
    }
  }

  return { edges, nodes };
}

function renderer(host: HTMLElement): THREE.WebGLRenderer {
  const r = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  r.setPixelRatio(Math.min(devicePixelRatio, 2));
  r.setSize(Math.max(1, host.clientWidth), Math.max(1, host.clientHeight));
  r.outputColorSpace = THREE.SRGBColorSpace;
  r.toneMapping = THREE.ACESFilmicToneMapping;
  r.toneMappingExposure = 1.04;
  r.shadowMap.enabled = true;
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
function lineBetween(a: THREE.Vector3, b: THREE.Vector3, radius = .012, auraColor = 0xff3b3b): THREE.Mesh {
  const diff = b.clone().sub(a);
  const len = Math.max(.001, diff.length());
  const mesh = new THREE.Mesh(
    new THREE.CylinderGeometry(radius, radius, len, 8),
    new THREE.MeshBasicMaterial({ color: C.dead, transparent: true, opacity: .5, depthWrite: false })
  );
  // Outer voltage-tinted glow aura mesh (visible when energized)
  const glow = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 1.85, radius * 1.85, len, 8),
    new THREE.MeshBasicMaterial({
      color: auraColor,
      transparent: true,
      opacity: 0.26,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    })
  );
  glow.userData.glowAura = true;
  glow.visible = false;
  mesh.add(glow);
  mesh.position.copy(a).add(b).multiplyScalar(.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), diff.normalize());
  mesh.userData.path = true;
  return mesh;
}

/**
 * Clean white ocean floor with a subtle engineering grid texture and soft radial falloff.
 * Provides a bright, unobstructed backdrop so the ship hull, interior equipment, and
 * animated electrical power flows read cleanly without dark color cast.
 */
function createNetFloor(): THREE.Mesh {
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: `
      varying vec3 vWorld;
      void main() {
        vec4 world = modelMatrix * vec4(position, 1.0);
        vWorld = world.xyz;
        gl_Position = projectionMatrix * viewMatrix * world;
      }
    `,
    fragmentShader: `
      varying vec3 vWorld;
      void main() {
        vec2 p = vWorld.xz;

        // Net grid lines every unit (4 m) and every five units (20 m)
        vec2 gridFine = abs(fract(p - 0.5) - 0.5) / fwidth(p);
        float lineFine = 1.0 - min(min(gridFine.x, gridFine.y), 1.0);

        vec2 gridMajor = abs(fract(p / 5.0 - 0.5) - 0.5) / fwidth(p / 5.0);
        float lineMajor = 1.0 - min(min(gridMajor.x, gridMajor.y), 1.0);

        // Subtle intersection accents
        vec2 knotDelta = abs(fract(p - 0.5) - 0.5);
        float knots = smoothstep(0.10, 0.0, length(knotDelta)) * 0.25;

        // Combined subtle grid line intensity
        float net = clamp(max(lineFine * 0.30, lineMajor * 0.65) + knots, 0.0, 1.0);

        // Soft radial fade so the floor blends seamlessly into the light horizon
        float dist = length(p);
        float fade = smoothstep(190.0, 60.0, dist);

        // Pure white ocean floor base transitioning gently toward studio horizon
        vec3 coreWhite = vec3(1.0, 1.0, 1.0);       // #ffffff
        vec3 outerWhite = vec3(0.973, 0.980, 0.988); // #f8fafc
        vec3 floorBase = mix(coreWhite, outerWhite, smoothstep(20.0, 130.0, dist));

        // Crisp, subtle architectural slate grid lines on white
        vec3 netFineColor = vec3(0.886, 0.910, 0.941);  // #e2e8f0
        vec3 netMajorColor = vec3(0.796, 0.835, 0.882); // #cbd5e1
        vec3 knotColor = vec3(0.720, 0.780, 0.845);

        vec3 netCol = mix(netFineColor, netMajorColor, lineMajor);
        netCol = mix(netCol, knotColor, clamp(knots * 2.0, 0.0, 1.0));

        vec3 col = mix(floorBase, netCol, net);

        // Solid crisp white floor fading smoothly at far perimeter
        float alpha = fade * 0.98;
        gl_FragColor = vec4(col, alpha);
      }
    `
  });

  const geometry = new THREE.PlaneGeometry(400, 400);
  geometry.rotateX(-Math.PI / 2);
  const floor = new THREE.Mesh(geometry, material);
  floor.position.y = SHIP.keel - 0.05;
  floor.renderOrder = -100;
  floor.frustumCulled = false;
  return floor;
}

export class VesselView {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(43, 1, .2, 500);
  private controls: OrbitControls;
  private hull = createVessel();
  private objects = new Map<string, THREE.Group>();
  private paths = new Map<string, THREE.Group>();
  private labels = new Map<string, HTMLDivElement>();
  private ray = new THREE.Raycaster();
  private pointer = new THREE.Vector2();
  private pointerDown = new THREE.Vector2();
  private live = new Set<string>();
  private state!: SimState;
  private selection = 'busA';
  private labelsVisible = true;
  private flowFilter: FlowFilterMode = 'all';
  private focusedEdges = new Set<string>();
  private focusedNodes = new Set<string>();
  private phase = 0;
  private floor = createNetFloor();
  private shadowPlane: THREE.Mesh;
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

  constructor(private host: HTMLElement) {
    this.renderer = renderer(host);
    this.scene.background = new THREE.Color(BG.vessel);
    // Studio softbox IBL (Visualize Engine A pattern) so PBR roughness/normal/metallic maps read crisply
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.85;
    pmrem.dispose();
    const rig = lights(this.scene);
    this.keyLight = rig.key;
    this.hemiLight = rig.hemi;
    this.rimLight = rig.rim;
    // Soft grounded shadow-catcher plane shown only in Solid view
    const shadowGeo = new THREE.PlaneGeometry(200, 120);
    shadowGeo.rotateX(-Math.PI / 2);
    this.shadowPlane = new THREE.Mesh(
      shadowGeo,
      new THREE.ShadowMaterial({ color: 0x1e293b, opacity: 0.16, depthWrite: false })
    );
    this.shadowPlane.position.y = SHIP.keel - 0.042;
    this.shadowPlane.receiveShadow = true;
    this.shadowPlane.visible = false;
    this.shadowPlane.renderOrder = -90;
    this.scene.add(this.shadowPlane);
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.set(0, 3, 0);
    this.controls.enableDamping = true;
    this.controls.minDistance = 3;
    this.controls.maxDistance = 260;
    this.controls.maxPolarAngle = Math.PI * .62;
    this.scene.add(this.hull);
    this.scene.add(this.floor);
    this.scene.add(this.vfxBatch);
    this.initQuarksVfx();
    for (const e of equipment) {
      const group = createVesselEquipment(e);
      const placement = vesselLayout[e.id];
      const size = placement.size.map(v => v * equipmentScale(e.id)), inContainer = placement.space === 'cargo';
      const radius = e.id === 'crane' ? .58 : inContainer ? .22 : Math.max(.12, Math.max(size[0], size[2]) / 2 + .04);
      const halo = new THREE.Mesh(new THREE.RingGeometry(radius, radius + .04, 48), new THREE.MeshBasicMaterial({ color: C.dead, transparent: true, opacity: .45, side: THREE.DoubleSide, depthWrite: false }));
      halo.rotation.x = -Math.PI / 2; halo.position.y = .012; halo.userData.halo = true;
      // A container's ring sits just outside its refrigeration end, which faces -x when the container is rotated half a turn.
      if (inContainer) halo.position.x = (placement.rotation === Math.PI ? -1 : 1) * (size[0] / 2 + .15);
      group.add(halo);
      this.objects.set(e.id, group); this.scene.add(group);
      const label = document.createElement('div'); label.className = 'vessel-label'; label.textContent = e.short;
      label.dataset.defaultVisible = String(!!e.label3d);
      label.dataset.tier = getEquipmentTier(e.id);
      label.style.pointerEvents = 'auto';
      label.style.cursor = 'pointer';
      label.addEventListener('click', (ev) => {
        ev.stopPropagation();
        this.onSelect(e.id);
      });
      this.host.appendChild(label); this.labels.set(e.id, label);
    }
    this.setHullSolid(false);
    for (const c of connections) {
      const a = this.endpoint(c.from), b = this.endpoint(c.to);
      const tier = getConnectionTier(c);
      const style = TIER_STYLE[tier];
      const group = new THREE.Group();
      const points = buildCableWaypoints(c, a, b);
      const route = new THREE.CurvePath<THREE.Vector3>();
      for (let i = 1; i < points.length; i++) {
        if (points[i - 1].distanceTo(points[i]) < .015) continue;
        route.add(new THREE.LineCurve3(points[i - 1], points[i]));
        group.add(lineBetween(points[i - 1], points[i], style.radius, style.aura));
      }
      const routeLen = route.getLength();
      const pulseCount = THREE.MathUtils.clamp(Math.round(routeLen / 3), 1, 12);
      const pulseOffsets = Array.from({ length: pulseCount }, (_, i) => i / pulseCount);
      const pulseLen = Math.min(0.42, Math.max(0.16, routeLen * 0.14));
      const pulseRad = style.radius * 1.18;
      for (const offset of pulseOffsets) {
        // Tapered directional pulse capsule oriented along the cable tangent
        const pulse = new THREE.Mesh(
          new THREE.CylinderGeometry(pulseRad * 0.45, pulseRad * 1.15, pulseLen, 8),
          new THREE.MeshBasicMaterial({ color: style.pulse, transparent: true, opacity: 0.96 })
        );
        const pulseHalo = new THREE.Mesh(
          new THREE.CylinderGeometry(pulseRad * 1.1, pulseRad * 1.65, pulseLen * 1.12, 8),
          new THREE.MeshBasicMaterial({
            color: style.pulseHalo,
            transparent: true,
            opacity: 0.36,
            blending: THREE.AdditiveBlending,
            depthWrite: false
          })
        );
        pulse.add(pulseHalo);
        pulse.userData.pulse = true;
        pulse.userData.route = route;
        pulse.userData.offset = offset;
        pulse.userData.rate = Math.min(.38, 3 / routeLen);
        group.add(pulse);
      }
      const gap = new THREE.Mesh(new THREE.TorusGeometry(.09, .02, 6, 16), new THREE.MeshBasicMaterial({ color: C.open, transparent: true, opacity: 0.85, side: THREE.DoubleSide }));
      if (route.curves.length > 0) gap.position.copy(route.getPoint(.45));
      gap.userData.gap = true; group.add(gap);
      this.paths.set(c.id, group); this.scene.add(group);
    }
    this.renderer.domElement.addEventListener('pointerdown', e => this.pointerDown.set(e.clientX, e.clientY));
    this.renderer.domElement.addEventListener('click', e => this.click(e));
    new ResizeObserver(() => this.resize()).observe(host);
    this.resize(); this.resetCamera(); this.animate(0);
  }
  private endpoint(id: string) {
    const object = this.objects.get(id)!;
    if (id === 'reeferUnit' || id === 'reeferUnitA' || id === 'reeferUnitB') {
      // The supply plugs into the inlet on the refrigeration end of the container.
      const placement = vesselLayout[id], direction = placement.rotation === Math.PI ? -1 : 1;
      return object.position.clone().add(new THREE.Vector3(direction * (placement.size[0] / 2 + .05), .28, 0));
    }
    if (id === 'prop') {
      return object.position.clone();
    }
    if (id === 'crane') {
      // Anchor cable at the crane deck pedestal base rather than mid-air on the boom
      return object.position.clone().add(new THREE.Vector3(0, 0.22, 0));
    }
    const point = object.position.clone(); point.y += object.userData.height * (id === 'motor' ? .4464 : .5); return point;
  }
  private resize() {
    const w = this.host.clientWidth, h = this.host.clientHeight; if (!w || !h) return;
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); this.renderer.setSize(w, h);
  }
  private click(event: MouseEvent) {
    if (this.pointerDown.distanceTo(new THREE.Vector2(event.clientX, event.clientY)) > 5) return;
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.set((event.clientX - rect.left) / rect.width * 2 - 1, -(event.clientY - rect.top) / rect.height * 2 + 1);
    this.ray.setFromCamera(this.pointer, this.camera);
    const hit = this.ray.intersectObjects([...this.objects.values()], true).find(h => h.object.userData.eqId);
    if (hit) this.onSelect(hit.object.userData.eqId as string);
  }
  private isConnectionHighlighted(c: Connection): boolean {
    const tier = getConnectionTier(c);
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

  private feederLoadRatios: Record<string, number> = {};
  setFeederLoadRatios(ratios: Record<string, number>) {
    this.feederLoadRatios = ratios;
  }
  update(state: SimState, live: Set<string>, selection: string) {
    this.state = state; this.live = live; this.selection = selection;
    const focused = computeFocusedCircuit(selection, state, live);
    this.focusedEdges = focused.edges;
    this.focusedNodes = focused.nodes;

    for (const [id, group] of this.objects) {
      const halo = group.children.find(o => o.userData.halo) as THREE.Mesh;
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
    for (const rId of ['reeferUnit', 'reeferUnitA', 'reeferUnitB']) {
      const reeferOn = live.has(rId);
      this.objects.get(rId)?.traverse(o => {
        if (!o.userData.statusLight) return;
        const material = (o as THREE.Mesh).material as THREE.MeshStandardMaterial;
        material.color.setHex(reeferOn ? 0x41ff9a : 0x7a2a2a); material.emissive.setHex(reeferOn ? 0x1fb868 : 0x000000);
      });
    }
    for (const c of connections) {
      const status = connectionState(c, state, live);
      const tier = getConnectionTier(c);
      const style = TIER_STYLE[tier];
      const inFocus = this.focusedEdges.has(c.id);
      const inFilter = this.isConnectionHighlighted(c);
      const isLiveCable = status === 'live' && c.id !== 'shaft';
      const isOverviewBus = selection === 'busA' || selection === 'busB';

      for (const child of this.paths.get(c.id)!.children) {
        if (child.userData.pulse) {
          child.visible = isLiveCable && inFilter;
          const pulseScale = (this.flowFilter === 'all' && !inFocus) ? (isOverviewBus ? 0.88 : 0.65) : 1.08;
          child.scale.setScalar(pulseScale);
          continue;
        }
        if (child.userData.gap) {
          child.visible = status === 'open' && inFilter;
          continue;
        }
        const mat = (child as THREE.Mesh).material as THREE.MeshBasicMaterial;
        const loadRatio = this.feederLoadRatios[c.id] ?? 0;
        const thermalColor =
          loadRatio > 1.05 ? 0xff2a00 :
          loadRatio > 0.85 ? 0xf59e0b :
          style.live;
        mat.color.setHex(
          c.id === 'shaft' ? style.live : status === 'live' ? thermalColor : status === 'open' ? C.open : C.dead
        );
        if (!inFilter) {
          mat.opacity = status === 'live' ? .07 : .03;
        } else if (c.id === 'shaft') {
          mat.opacity = inFocus ? .95 : .55;
        } else if (status === 'live') {
          const heavyGlow = loadRatio > 0.85 ? 0.96 : 0;
          mat.opacity = Math.max(heavyGlow, (this.flowFilter === 'all' && !inFocus) ? (isOverviewBus ? .78 : .34) : .98);
        } else if (status === 'open') {
          mat.opacity = inFocus ? .30 : .10;
        } else {
          mat.opacity = inFocus ? .34 : .12;
        }
        const aura = child.children.find(ch => ch.userData.glowAura) as THREE.Mesh | undefined;
        if (aura) {
          const thermalAlert = isLiveCable && loadRatio > 0.85;
          aura.visible = isLiveCable && inFilter && (thermalAlert || inFocus || isOverviewBus || this.flowFilter !== 'all');
          if (aura.material instanceof THREE.MeshBasicMaterial) {
            aura.material.color.setHex(thermalAlert ? thermalColor : style.aura);
            aura.material.opacity = loadRatio > 1.05 ? 0.52 : loadRatio > 0.85 ? 0.36 : inFocus ? 0.32 : 0.14;
          }
        }
      }
    }
  }
  setShell(visible: boolean) { setVesselHullVisible(this.hull, visible); }
  setTanks(visible: boolean) { setVesselTanksVisible(this.hull, visible); }
  /** Solid: the painted hull with soft grounded shadows & crisp sunlit PBR contrast; otherwise translucent glass look. */
  setHullSolid(solid: boolean) {
    setVesselHullLook(this.hull, solid ? 'solid' : 'glass');
    this.shadowPlane.visible = solid;
    this.keyLight.castShadow = solid;
    // Rebalance solid-mode ambient toward RoomEnvironment IBL so baked Cycles contact AO carves crisp crevices.
    this.keyLight.intensity = solid ? 2.10 : 1.9;
    this.hemiLight.intensity = solid ? 0.38 : 1.35;
    this.rimLight.intensity = solid ? 0.48 : 0.9;
    this.scene.environmentIntensity = solid ? 1.48 : 0.85;
    // The deck crane follows the hull's look
    const crane = this.objects.get('crane');
    if (crane) {
      crane.traverse((o) => {
        if (!(o instanceof THREE.Mesh) || o.userData.halo) return;
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        for (const m of mats) {
          if (!m.userData.craneLooks) {
            m.userData.craneLooks = {
              solid: { transparent: m.transparent, opacity: m.opacity, depthWrite: m.depthWrite, side: m.side },
              glass: { transparent: true, opacity: 0.20, depthWrite: false, side: THREE.FrontSide }
            };
          }
          Object.assign(m, m.userData.craneLooks[solid ? 'solid' : 'glass']);
          m.needsUpdate = true;
        }
        o.castShadow = solid;
        o.receiveShadow = solid;
        o.renderOrder = solid ? 0 : 4;
      });
    }
    // Cast crisp shadows from deck gear in solid mode only
    for (const id of ['bess', 'reeferUnitA', 'reeferUnitB']) {
      this.objects.get(id)?.traverse((o) => {
        if (o instanceof THREE.Mesh) {
          o.castShadow = solid;
          o.receiveShadow = solid;
        }
      });
    }
    // The ship does not move, so its shadows are drawn once per change of look instead of every frame.
    this.renderer.shadowMap.needsUpdate = true;
  }
  setLabels(visible: boolean) { this.labelsVisible = visible; }
  setFlowFilter(mode: FlowFilterMode) {
    this.flowFilter = mode;
    if (this.state) this.update(this.state, this.live, this.selection);
  }
  getFlowFilter(): FlowFilterMode { return this.flowFilter; }
  focusSelection() {
    const id = this.objects.has(this.selection) ? this.selection : connections.find(c => c.id === this.selection)?.to;
    if (!id) return;
    const bounds = new THREE.Box3().setFromObject(this.objects.get(id)!);
    const target = bounds.getCenter(new THREE.Vector3());
    const distance = Math.max(4.2, bounds.getSize(new THREE.Vector3()).length() * 2.5);
    const direction = this.camera.position.clone().sub(this.controls.target).normalize();
    this.controls.target.copy(target); this.camera.position.copy(target).addScaledVector(direction, distance); this.controls.update();
  }
  resetCamera() {
    // From the port quarter, where the machinery is: the closest view that keeps the whole ship in frame.
    const direction = new THREE.Vector3(-.45, .5, -1).normalize(), target = new THREE.Vector3(-6, 3, 0);
    const right = new THREE.Vector3().crossVectors(UP_AXIS, direction).normalize(), up = new THREE.Vector3().crossVectors(direction, right);
    const tanV = Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2)) * .93, tanH = tanV * this.camera.aspect;
    let distance = 0;
    for (const x of [shell.xMin, shell.xMax]) for (const y of [SHIP.keel, FUNNEL_TOPS[0].y]) for (const z of [-shell.halfBeam, shell.halfBeam]) {
      const p = new THREE.Vector3(x, y, z).sub(target);
      distance = Math.max(distance, p.dot(direction) + Math.max(Math.abs(p.dot(right)) / tanH, Math.abs(p.dot(up)) / tanV));
    }
    this.controls.target.copy(target);
    this.camera.position.copy(target).addScaledVector(direction, Math.min(distance, this.controls.maxDistance));
    this.controls.update();
  }
  private updateLabels() {
    const occupied: { x: number; y: number; halfW: number }[] = [];
    const entries = [...this.labels.entries()].sort(([a], [b]) =>
      (Number(b === this.selection) * 4 + Number(this.focusedNodes.has(b)) * 2 + Number(this.live.has(b))) -
      (Number(a === this.selection) * 4 + Number(this.focusedNodes.has(a)) * 2 + Number(this.live.has(a)))
    );
    for (const [id, label] of entries) {
      const inFilter = this.isEquipmentInFilter(id);
      if (!this.labelsVisible || !inFilter || (label.dataset.defaultVisible !== 'true' && id !== this.selection)) {
        label.style.display = 'none';
        continue;
      }
      const object = this.objects.get(id)!;
      const point = object.position.clone(); point.y += object.userData.height + .22; point.project(this.camera);
      const x = (point.x + 1) * this.host.clientWidth / 2, y = (-point.y + 1) * this.host.clientHeight / 2;
      const halfW = (label.textContent?.length || 8) * 2.65 + 7;
      const occluded = id !== this.selection && occupied.some(p => Math.abs(p.x - x) < (p.halfW + halfW + 4) && Math.abs(p.y - y) < 16);
      const visible = point.z < 1 && x > halfW && x < this.host.clientWidth - halfW && y > 38 && y < this.host.clientHeight - 12 && !occluded;
      label.style.display = visible ? '' : 'none';
      if (visible) occupied.push({ x, y, halfW });
      label.style.left = `${x}px`; label.style.top = `${y}px`;
      label.classList.toggle('is-live', this.live.has(id));
      label.classList.toggle('is-selected', id === this.selection);
    }
  }
  private animate = (time: number) => {
    requestAnimationFrame(this.animate);
    const dt = Math.min(.05, (time - this.lastTime) / 1000);
    this.phase += dt; this.lastTime = time;
    if (!this.host.clientWidth || !this.host.clientHeight) return;
    // The reefer's condenser fan turns only while the container is supplied.
    for (const rId of ['reeferUnit', 'reeferUnitA', 'reeferUnitB']) {
      if (this.live.has(rId)) {
        this.objects.get(rId)?.traverse(o => { if (o.userData.spin) o.rotation.x += dt * 9; });
      }
    }
    // Main propulsion propeller spins when propulsion is energized, or continuously in inspect mode
    const isPropulsionActive = this.live.has('prop') || this.live.has('motor');
    const isInspectingPropeller = this.selection === 'prop';
    if (isPropulsionActive || isInspectingPropeller) {
      propellerAssembly.updateRotation(dt, isPropulsionActive ? 45 : 18);
    }
    // Update explosion lerp interpolation smoothly every frame
    propellerAssembly.updateExplosion(dt);
    // Update transformer cooling fans when energized, or during inspection
    const isTxActive = ['txA', 'txB', 'txReeferA', 'txReeferB', 'txConA', 'txConB'].some(id => this.live.has(id));
    const isInspectingTx = ['txA', 'txB', 'txReeferA', 'txReeferB', 'txConA', 'txConB'].includes(this.selection);
    if (isTxActive || isInspectingTx) {
      transformerAssembly.updateRotation(dt, isTxActive ? 1200 : 600);
    }
    // Update transformer explosion lerp interpolation smoothly every frame
    transformerAssembly.updateExplosion(dt);
    // Update drive cooling pump when energized, or during inspection
    const isDriveActive = this.live.has('drive');
    const isInspectingDrive = this.selection === 'drive';
    if (isDriveActive || isInspectingDrive) {
      driveAssembly.updateRotation(dt, isDriveActive ? 1800 : 900);
    }
    // Update drive explosion lerp interpolation smoothly every frame
    driveAssembly.updateExplosion(dt);
    // Update electric propulsion motor rotor and cooling fan when energized, or during inspection
    const isMotorActive = this.live.has('motor') || this.live.has('prop');
    const isInspectingMotor = this.selection === 'motor';
    if (isMotorActive || isInspectingMotor) {
      motorAssembly.updateRotation(dt, isMotorActive ? 250 : 80);
    }
    // Update motor explosion lerp interpolation smoothly every frame
    motorAssembly.updateExplosion(dt);
    // Update steering gear kinematics (rudder oscillation and hydraulic ram pistons)
    const isSteeringActive = this.live.has('steering') || this.live.has('eSteer');
    const isInspectingSteering = this.selection === 'steering' || this.selection === 'eSteer';
    if (isSteeringActive || isInspectingSteering) {
      steeringAssembly.updateKinematics(dt, isSteeringActive ? 1.0 : 0.4);
    }
    // Update steering gear explosion lerp interpolation smoothly every frame
    steeringAssembly.updateExplosion(dt);
    // Update reefer distribution panel explosion lerp smoothly every frame
    reeferAssembly.updateExplosion(dt);
    // Update pumps rotation and explosion
    pumpAssembly.updateRotation(dt, this.live);
    pumpAssembly.updateExplosion(dt);
    // Kinematic updates for 8 consumer assemblies
    esbCubicleAssembly.updateKinematics(dt, 0, this.live.has('eBus'));
    batterySystemAssembly.updateKinematics(dt, 0, this.live.has('eRadio'));
    airCompressorAssembly.updateKinematics(dt, 1200, this.live.has('airCompressor'));
    ventFanAssembly.updateKinematics(dt, 1750, this.live.has('ventFan'));
    ballastOwsAssembly.updateKinematics(dt, 1800, this.live.has('ballast'));
    galleyBoardAssembly.updateKinematics(dt, 0, this.live.has('galley440'));
    shorePowerAssembly.updateKinematics(dt, 8, this.live.has('shore'));
    bridgeNavComAssembly.updateKinematics(dt, 24, this.live.has('nav'));

    // Explosion updates for 8 consumer assemblies
    esbCubicleAssembly.updateExplosion(dt);
    batterySystemAssembly.updateExplosion(dt);
    airCompressorAssembly.updateExplosion(dt);
    ventFanAssembly.updateExplosion(dt);
    ballastOwsAssembly.updateExplosion(dt);
    galleyBoardAssembly.updateExplosion(dt);
    shorePowerAssembly.updateExplosion(dt);
    bridgeNavComAssembly.updateExplosion(dt);

    // Bow thruster spins when energized
    if (this.live.has('bow')) {
      this.objects.get('bow')?.traverse(o => { if (o.userData.spinImpeller) o.rotation.x += dt * 18; });
    }
    this.controls.update(); this.updateLabels();
    if (this.state) for (const c of connections) {
      if (connectionState(c, this.state, this.live) !== 'live') continue;
      for (const child of this.paths.get(c.id)!.children) if (child.userData.pulse && child.visible) {
        const route = child.userData.route as THREE.CurvePath<THREE.Vector3>;
        const offset = child.userData.offset || 0;
        const t = (this.phase * child.userData.rate + offset) % 1;
        child.position.copy(route.getPoint(t));
        const tangent = route.getTangent(t);
        if (tangent && tangent.lengthSq() > 0.0001) {
          child.quaternion.setFromUnitVectors(UP_AXIS, tangent);
        }
      }
    }
    // Update batched three.quarks VFX (funnel exhaust when main DGs are running + transient arc-flash bursts)
    if (this.state) {
      const anyDgRunning = ['dg1', 'dg2', 'dg3', 'dg4'].some(id => !!this.state.running[id]);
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
    this.renderer.render(this.scene, this.camera);
  };
}

export class ExplodedView {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(43, 1, .1, 100);
  private controls: OrbitControls;
  private ray = new THREE.Raycaster();
  private pointer = new THREE.Vector2();
  private instance?: ModelInstance;
  private exploded = false;
  private selectedPart?: string;
  private focused = false;
  private partLabel = document.createElement('div');
  private pointerStart = new THREE.Vector2();
  onPart: (id: string) => void = () => {};

  constructor(private host: HTMLElement) {
    this.renderer = renderer(host); this.scene.background = new THREE.Color(BG.exploded); lights(this.scene);
    this.camera.position.set(5.6, 3.5, 7.8);
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true; this.controls.minDistance = .5; this.controls.maxDistance = 90;
    this.partLabel.className='equipment-part-label';this.partLabel.hidden=true;host.appendChild(this.partLabel);
    this.renderer.domElement.addEventListener('pointerdown',e=>this.pointerStart.set(e.clientX,e.clientY));
    this.renderer.domElement.addEventListener('click', e => this.click(e));
    new ResizeObserver(() => this.resize()).observe(host); this.resize(); this.animate();
  }
  element() { return this.host; }
  private resize() {
    const w = this.host.clientWidth, h = this.host.clientHeight; if (!w || !h) return;
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); this.renderer.setSize(w, h);
    if(this.focused)this.focusPart();else this.fitModelView();
  }
  setModel(type?: ModelType) {
    if (this.instance) {
      this.scene.remove(this.instance.group);
      this.instance.group.traverse(o => {
        if (o instanceof THREE.Mesh || o instanceof THREE.Line) {
          o.geometry.dispose(); const materials = Array.isArray(o.material) ? o.material : [o.material]; materials.forEach(m => m.dispose());
        }
      });
    }
    this.instance = type ? createModel(type) : undefined; this.exploded = false; this.selectedPart = undefined;
    this.partLabel.hidden=true;
    if (this.instance) this.scene.add(this.instance.group);
    this.fitModelView();
  }
  private fitModelView() {
    if (!this.instance) return;
    this.focused=false;
    const bounds = new THREE.Box3();
    const boxes:THREE.Box3[]=[];
    for (const part of this.instance.parts) {
      part.group.visible=true;
      const box = new THREE.Box3().setFromObject(part.group);
      const target = this.exploded ? part.exploded : part.base;
      box.translate(target.clone().sub(part.group.position)); bounds.union(box);boxes.push(box);
    }
    this.frameBounds(bounds,boxes);
  }
  private frameBounds(bounds: THREE.Box3,boxes:THREE.Box3[]=[bounds]) {
    const center = bounds.getCenter(new THREE.Vector3());
    const direction = new THREE.Vector3(1,.6,1.6).normalize();
    const right = new THREE.Vector3().crossVectors(new THREE.Vector3(0,1,0),direction).normalize();
    const up = new THREE.Vector3().crossVectors(direction,right);
    const tan = Math.tan(THREE.MathUtils.degToRad(this.camera.fov/2));
    let distance = 1;
    for(const box of boxes)for(const x of [box.min.x,box.max.x])for(const y of [box.min.y,box.max.y])for(const z of [box.min.z,box.max.z]){
      const corner=new THREE.Vector3(x,y,z).sub(center),depth=corner.dot(direction);
      distance=Math.max(distance,depth+Math.abs(corner.dot(right))/(tan*this.camera.aspect),depth+Math.abs(corner.dot(up))/tan);
    }
    distance*=1.1;
    this.controls.target.copy(center);
    this.camera.position.copy(center).addScaledVector(direction,distance);
    this.controls.update();
  }
  resetView() { this.fitModelView(); }
  focusPart() {
    const part=this.instance?.parts.find(p=>p.spec.id===this.selectedPart);
    if(!part)return;
    this.focused=true;
    // Snap to the chosen assembly state before fitting a small component.
    for(const p of this.instance!.parts){p.group.position.copy(this.exploded?p.exploded:p.base);p.group.visible=p===part;}
    this.frameBounds(new THREE.Box3().setFromObject(part.group));
  }
  setExploded(value: boolean) { this.exploded = value; this.fitModelView(); }
  isExploded() { return this.exploded; }
  setPart(id?: string) {
    this.selectedPart = id;
    const index=this.instance?.parts.findIndex(p=>p.spec.id===id)??-1;
    this.partLabel.hidden=index<0;
    if(index>=0)this.partLabel.textContent=`${String(index+1).padStart(2,'0')} · ${this.instance!.parts[index].spec.name}`;
    if(this.focused&&index>=0)this.focusPart();
  }
  private click(event: MouseEvent) {
    if (!this.instance) return;
    if(this.pointerStart.distanceTo(new THREE.Vector2(event.clientX,event.clientY))>5)return;
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.set((event.clientX - rect.left) / rect.width * 2 - 1, -(event.clientY - rect.top) / rect.height * 2 + 1);
    this.ray.setFromCamera(this.pointer, this.camera);
    const hit = this.ray.intersectObject(this.instance.group, true).find(h => h.object.userData.partId && (!this.focused || h.object.userData.partId===this.selectedPart));
    const id = hit?.object.userData.partId as string | undefined;
    if (id) { this.setPart(id); this.onPart(id); }
  }
  private animate = () => {
    requestAnimationFrame(this.animate);
    if (!this.host.isConnected || !this.host.clientWidth || !this.host.clientHeight) return;
    this.controls.update();
    if (this.instance) for (const part of this.instance.parts) {
      part.group.position.lerp(this.exploded ? part.exploded : part.base, .13);
      part.group.traverse(o => { if (o instanceof THREE.Mesh) (o.material as THREE.MeshStandardMaterial).emissive.setHex(part.spec.id === this.selectedPart ? 0x365443 : 0x000000); });
    }
    this.renderer.render(this.scene, this.camera);
  };
}
