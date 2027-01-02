// Power cables in the ship view. Each circuit follows its route in cable-trays.json; circuits that share a ladder get their
// own lane on it, as clipped cables do. Two views of the same routes: the power flow (one glowing line per circuit with
// moving pulses), and the real wires (sheathed cables at true diameter, in parallel, with bends, glands and cleats).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { connections, SHAFT_LINES, voltageTier, type Connection } from '../core/network';
import CABLE_TRAYS from './cable-trays.json';
import GA from './general-arrangement.json';
import { M, mx, ux, uy } from './twin-island/frame';
import { reeferWay } from './twin-island/reefer-power';

export type ConnectionTier = 'hv' | 'lv' | 'consumer' | 'emergency' | 'mechanical';
export const CABLE_COLOR = { dead: 0x6b7f8f, open: 0xdf8a1c };
export const TIER_STYLE: Record<ConnectionTier, { live: number; pulse: number; radius: number }> = {
  hv:         { live: 0xdc2626, pulse: 0xfacc15, radius: .019 },
  lv:         { live: 0x2563eb, pulse: 0x7dd3fc, radius: .016 },
  consumer:   { live: 0x16a34a, pulse: 0x86efac, radius: .012 },
  emergency:  { live: 0xea580c, pulse: 0xfde68a, radius: .016 },
  mechanical: { live: 0x5f7a8b, pulse: 0x5f7a8b, radius: .11 }
};
export const isMechanical = (c: Connection) => SHAFT_LINES.some((l) => l.engineLink === c.id || l.propLink === c.id);
export const connectionTier = (c: Connection): ConnectionTier => isMechanical(c) ? 'mechanical' : voltageTier(c);

type Route = { tier: string; ratedAmps: number; waypoints: number[][] };
const ROUTES = CABLE_TRAYS.routes as Record<string, Route>;
export const LANE = .05;
/** Outside diameter in metres of one cable, how many amps it carries, and its sheath colour. */
const WIRE: Record<Exclude<ConnectionTier, 'mechanical'>, { diameter: number; amps: number; sheath: number }> = {
  hv: { diameter: .078, amps: 340, sheath: 0xb02a22 },
  lv: { diameter: .048, amps: 240, sheath: 0x23282c },
  consumer: { diameter: .032, amps: 110, sheath: 0x8b949a },
  emergency: { diameter: .036, amps: 140, sheath: 0xe0661a }
};
const METRES = GA.hull.metresPerUnit;

/** Do two axis-aligned segments run along the same line and overlap? */
function shareLadder(a: number[], b: number[], c: number[], d: number[]): boolean {
  const axis = [0, 1, 2].find((i) => Math.abs(a[i] - b[i]) > .01);
  if (axis === undefined || Math.abs(c[axis] - d[axis]) < .01) return false;
  for (const i of [0, 1, 2]) if (i !== axis && Math.abs(a[i] - c[i]) > .06) return false;
  return Math.min(Math.max(a[axis], b[axis]), Math.max(c[axis], d[axis])) - Math.max(Math.min(a[axis], b[axis]), Math.min(c[axis], d[axis])) > .05;
}
/** Give each route the free lane nearest the middle of its ladders: 0, +1, -1, +2, … */
function assignLanes(): Record<string, number> {
  const lanes: Record<string, number> = {};
  for (const [id, r] of Object.entries(ROUTES)) {
    const taken = new Set<number>();
    for (const [other, lane] of Object.entries(lanes)) {
      const o = ROUTES[other].waypoints;
      if (r.waypoints.some((b, i) => i && o.some((d, j) => j && shareLadder(r.waypoints[i - 1], b, o[j - 1], d)))) taken.add(lane);
    }
    let lane = 0; for (let k = 1; taken.has(lane); k++) lane = k % 2 ? (k + 1) / 2 : -k / 2;
    lanes[id] = lane;
  }
  return lanes;
}
export const LANES = assignLanes();
/** Width a ladder needs between `a` and `b` for the lanes that use it. */
export function ladderWidth(a: number[], b: number[]): number {
  let most = 0;
  for (const [id, r] of Object.entries(ROUTES)) if (r.waypoints.some((w, i) => i && shareLadder(a, b, r.waypoints[i - 1], w))) most = Math.max(most, Math.abs(LANES[id]));
  return (2 * most + 1) * LANE + .05;
}
/** Rungs carry the cables a little below the route line. */
export const RUNG_TOP = -.045;

/** Up from one unit, along its trays, and down to the other. Connections without a tray route run directly. */
function cablePath(c: Connection, a: THREE.Vector3, b: THREE.Vector3): THREE.Vector3[] {
  const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  let points = [a, b];
  if (ROUTES[c.id]) {
    // The same shift along x and z keeps every bend square and puts the cable in its lane on each stretch.
    const o = LANES[c.id] * LANE, way = ROUTES[c.id].waypoints.map(([x, y, z]) => V(x + o, y, z + o)), first = way[0], last = way[way.length - 1];
    points = [a, V(a.x, first.y, a.z), V(first.x, first.y, a.z), ...way, V(last.x, last.y, b.z), V(b.x, last.y, b.z), b];
  } else if (c.id.startsWith('reeferPlug')) { // along the passage, up to the socket on the lashing bridge, and from its plug to the container
    const z = Math.sign(b.z) * 7.05, bridge = mx(b.x) < 270 ? 1 : 2, lead = reeferWay({ bridge, bay: bridge + 12, row: b.z < 0 ? 0 : 23, tier: 0 }).map(([x, y, w]) => V(ux(x), uy(y), w / M)), [s] = lead, x = s.x - .03;
    points = [a, V(a.x, 3.55, a.z), V(a.x, 3.55, z), V(x, 3.55, z), V(x, s.y - .05, z), V(x, s.y - .05, s.z), ...lead];
  }
  return points.filter((p, i) => !i || p.distanceTo(points[i - 1]) > .012);
}

export interface CableRun { connection: Connection; tier: ConnectionTier; mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>; gap: THREE.Mesh; curve: THREE.CurvePath<THREE.Vector3>; }
interface Pulse { run: CableRun; curve: THREE.CurvePath<THREE.Vector3>; offset: number; rate: number; scale: THREE.Vector3; }

/** Replace each corner of a path by an arc, as a cable is bent, and return the points along it. */
function bend(points: THREE.Vector3[], radius: number): THREE.Vector3[] {
  const out = [points[0]];
  for (let i = 1; i < points.length - 1; i++) {
    const p = points[i], a = points[i - 1].clone().sub(p), b = points[i + 1].clone().sub(p), r = Math.min(radius, a.length() * .48, b.length() * .48);
    const from = p.clone().addScaledVector(a.normalize(), r), to = p.clone().addScaledVector(b.normalize(), r);
    if (a.dot(b) < -.999) continue;
    for (let k = 0; k <= 5; k++) { const t = k / 5; out.push(from.clone().multiplyScalar((1 - t) ** 2).addScaledVector(p, 2 * t * (1 - t)).addScaledVector(to, t * t)); }
  }
  out.push(points[points.length - 1]);
  return out.filter((p, i) => !i || p.distanceTo(out[i - 1]) > 1e-4);
}
/** A round cable swept along the points. */
function sweep(points: THREE.Vector3[], radius: number, sides = 8): THREE.BufferGeometry {
  const pos: number[] = [], nor: number[] = [], idx: number[] = [], normal = new THREE.Vector3(), q = new THREE.Quaternion();
  let last: THREE.Vector3 | null = null;
  points.forEach((p, i) => {
    const t = points[Math.min(points.length - 1, i + 1)].clone().sub(points[Math.max(0, i - 1)]).normalize();
    if (last) normal.applyQuaternion(q.setFromUnitVectors(last, t)); else normal.set(Math.abs(t.x) < .9 ? 1 : 0, 0, Math.abs(t.x) < .9 ? 0 : 1).cross(t).normalize();
    last = t;
    const side = new THREE.Vector3().crossVectors(t, normal);
    for (let k = 0; k < sides; k++) {
      const a = k / sides * Math.PI * 2, n = normal.clone().multiplyScalar(Math.cos(a)).addScaledVector(side, Math.sin(a));
      nor.push(n.x, n.y, n.z); pos.push(p.x + n.x * radius, p.y + n.y * radius, p.z + n.z * radius);
      if (i) { const c = i * sides + k, d = i * sides + (k + 1) % sides; idx.push(c - sides, c, d, c - sides, d, d - sides); }
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx);
  return g;
}

export interface CableEnd { point: THREE.Vector3; top: number; }
export type WireMesh = THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
const UP = new THREE.Vector3(0, 1, 0);
const gapGeometry = new THREE.TorusGeometry(.09, .02, 6, 16);
/** A line of the power flow grows with the distance, so that it never gets thinner than about two points on the screen. */
const seenFromAfar = (s: { vertexShader: string }) => { s.vertexShader = s.vertexShader.replace('#include <project_vertex>', 'transformed += normal * .0011 * length((modelViewMatrix * vec4(transformed, 1.)).xyz);\n#include <project_vertex>'); };
const gapMaterial = new THREE.MeshBasicMaterial({ color: CABLE_COLOR.open, transparent: true, opacity: .85, side: THREE.DoubleSide });

export class CableNetwork {
  readonly group = new THREE.Group();
  readonly runs = new Map<string, CableRun>();
  /** The real cables of each circuit; built the first time they are shown. */
  readonly wires = new Map<string, WireMesh>();
  private wireGroup = new THREE.Group();
  private flowGroup = new THREE.Group();
  realWires = false;
  private pulses: Pulse[] = [];
  private cores: THREE.InstancedMesh;
  private halos: THREE.InstancedMesh;
  /** Circuits whose power flow is shown, with its direction and size. */
  readonly flowing = new Map<string, { backwards: boolean; scale: number }>();

  constructor(private endpoint: (id: string, c: Connection) => CableEnd) {
    this.group.add(this.flowGroup, this.wireGroup);
    for (const connection of connections) {
      const tier = connectionTier(connection), style = TIER_STYLE[tier], rated = ROUTES[connection.id]?.ratedAmps ?? 200;
      const points = cablePath(connection, endpoint(connection.from, connection).point, endpoint(connection.to, connection).point);
      const radius = tier === 'mechanical' ? style.radius : style.radius * THREE.MathUtils.clamp(Math.sqrt(rated / 250), .7, 1.5);
      const curve = new THREE.CurvePath<THREE.Vector3>(), pieces: THREE.BufferGeometry[] = [];
      for (let i = 1; i < points.length; i++) {
        const d = points[i].clone().sub(points[i - 1]), len = d.length();
        curve.add(new THREE.LineCurve3(points[i - 1], points[i]));
        pieces.push(new THREE.CylinderGeometry(radius, radius, len + (tier === 'mechanical' ? 0 : radius), tier === 'mechanical' ? 20 : 6, 1, tier !== 'mechanical')
          .applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, d.normalize())).translate(...points[i].clone().add(points[i - 1]).multiplyScalar(.5).toArray()));
      }
      const mesh = new THREE.Mesh(mergeGeometries(pieces), new THREE.MeshBasicMaterial({ color: CABLE_COLOR.dead, transparent: true, opacity: .5, depthWrite: false })); mesh.material.onBeforeCompile = seenFromAfar;
      const gap = new THREE.Mesh(gapGeometry, gapMaterial); gap.position.copy(curve.getPoint(.45)); gap.visible = false;
      const run: CableRun = { connection, tier, mesh, gap, curve };
      this.runs.set(connection.id, run);
      if (tier === 'mechanical') { this.group.add(mesh); continue; }
      this.flowGroup.add(mesh, gap);
      const length = curve.getLength(), count = THREE.MathUtils.clamp(Math.round(length / 3), 1, 12);
      const scale = new THREE.Vector3(radius * 1.6, THREE.MathUtils.clamp(length * .14, .16, .42), radius * 1.6);
      for (let i = 0; i < count; i++) this.pulses.push({ run, curve, offset: i / count, rate: Math.min(.38, 3 / length), scale });
    }
    // Tapered pulses that point along the flow, with a soft halo
    const layer = (geometry: THREE.BufferGeometry, material: THREE.MeshBasicMaterial) => {
      const mesh = new THREE.InstancedMesh(geometry, material, this.pulses.length);
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); mesh.frustumCulled = false; mesh.count = 0; mesh.renderOrder = 5;
      this.flowGroup.add(mesh); return mesh;
    };
    this.cores = layer(new THREE.CylinderGeometry(.4, 1, 1, 8), new THREE.MeshBasicMaterial({ transparent: true, opacity: .96 }));
    this.halos = layer(new THREE.CylinderGeometry(1.1, 1.8, 1.12, 8), new THREE.MeshBasicMaterial({ transparent: true, opacity: .34, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.halos.instanceMatrix = this.cores.instanceMatrix;
  }

  setRealWires(on: boolean) {
    this.realWires = on;
    if (on && !this.wires.size) this.buildWires();
    this.flowGroup.visible = !on; this.wireGroup.visible = on;
  }
  /** Lay the actual cables: enough of them in parallel for the circuit's rating, side by side in its lane. */
  private buildWires() {
    const glands: THREE.Matrix4[] = [], cleats: THREE.Matrix4[] = [], m = new THREE.Matrix4(), q = new THREE.Quaternion();
    for (const [id, { connection, tier }] of this.runs) {
      if (tier === 'mechanical') continue;
      const spec = WIRE[tier], d = spec.diameter / METRES, perLane = Math.max(1, Math.floor(LANE / (d * 1.05)));
      // The short transformer-to-board links have a ladder of their own, so they may be wider than a lane.
      const count = Math.min(Math.ceil((ROUTES[id]?.ratedAmps ?? 100) / spec.amps), /^txReefer/.test(id) ? 8 : perLane);
      const from = this.endpoint(connection.from, connection), to = this.endpoint(connection.to, connection);
      const path = cablePath(connection, from.point, to.point), last = path.length - 1;
      const pieces: THREE.BufferGeometry[] = [];
      for (let k = 0; k < count; k++) {
        const o = (k - (count - 1) / 2) * d * 1.05;
        const points = path.map((p, i) => new THREE.Vector3(p.x + o, p.y + (i && i < last && ROUTES[id] ? RUNG_TOP + d / 2 : 0), p.z + o));
        pieces.push(sweep(bend(points, d * 6), d / 2));
        // Brass gland where the cable enters the top of an enclosure
        for (const [end, next, top] of [[points[0], points[1], from.top], [points[last], points[last - 1], to.top]] as const) {
          if (next.y > top && Math.abs(next.x - end.x) + Math.abs(next.z - end.z) < .01) glands.push(new THREE.Matrix4().compose(new THREE.Vector3(end.x, top + d * .5, end.z), q.identity(), new THREE.Vector3(d * .85, d * 1.4, d * .85)));
        }
      }
      // Steel cleats clamp the group to the ladder every 3 m
      if (ROUTES[id]) for (let i = 1; i <= last; i++) {
        const a = path[i - 1], dir = path[i].clone().sub(a), len = dir.length(); dir.normalize();
        const vertical = Math.abs(dir.y) > .5, width = count * d * 1.05 + d * .5;
        for (let s = .4; s < len - .2; s += .75) {
          const at = a.clone().addScaledVector(dir, s); if (!vertical) at.y += RUNG_TOP + d / 2;
          q.setFromUnitVectors(UP, dir); if (vertical) q.setFromAxisAngle(UP, -Math.PI / 4);
          // Across the group: along z for a run in x, along x for a run in z, and diagonal on a riser
          const size = vertical ? new THREE.Vector3(width * 1.42, .01, d * 1.25) : Math.abs(dir.x) > .5 ? new THREE.Vector3(d * 1.25, .01, width) : new THREE.Vector3(width, .01, d * 1.25);
          cleats.push(m.compose(at, q, size).clone());
        }
      }
      const mesh: WireMesh = new THREE.Mesh(mergeGeometries(pieces), new THREE.MeshStandardMaterial({ color: spec.sheath, roughness: .62, metalness: .02 }));
      mesh.userData.edgeId = id;
      this.wires.set(id, mesh); this.wireGroup.add(mesh);
    }
    const instances = (geometry: THREE.BufferGeometry, material: THREE.Material, at: THREE.Matrix4[]) => {
      const mesh = new THREE.InstancedMesh(geometry, material, at.length); at.forEach((x, i) => mesh.setMatrixAt(i, x)); mesh.frustumCulled = false; this.wireGroup.add(mesh);
    };
    instances(new THREE.CylinderGeometry(1, 1.15, 1, 6), new THREE.MeshStandardMaterial({ color: 0xc79a3a, roughness: .35, metalness: .75 }), glands);
    instances(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: 0xc3cace, roughness: .4, metalness: .6 }), cleats);
  }

  /** Move the pulses. Only the circuits in `flowing` are drawn. */
  animate(phase: number) {
    if (this.realWires) return;
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), color = new THREE.Color(), size = new THREE.Vector3();
    let n = 0;
    for (const p of this.pulses) {
      const flow = this.flowing.get(p.run.connection.id);
      if (!flow) continue;
      let t = (phase * p.rate + p.offset) % 1; if (flow.backwards) t = 1 - t;
      q.setFromUnitVectors(UP, p.curve.getTangent(t).multiplyScalar(flow.backwards ? -1 : 1));
      this.cores.setMatrixAt(n, m.compose(p.curve.getPoint(t), q, size.copy(p.scale).multiplyScalar(flow.scale)));
      color.setHex(TIER_STYLE[p.run.tier].pulse);
      this.cores.setColorAt(n, color); this.halos.setColorAt(n, color); n++;
    }
    this.cores.count = this.halos.count = n;
    this.cores.instanceMatrix.needsUpdate = true;
    if (this.cores.instanceColor) this.cores.instanceColor.needsUpdate = true;
    if (this.halos.instanceColor) this.halos.instanceColor.needsUpdate = true;
  }
}
