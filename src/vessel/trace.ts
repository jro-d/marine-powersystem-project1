// What lights up when somebody on a walk asks where a thing is connected: the cables or pipes as bright lines of even width,
// drawn over the see-through ship, and boxes round what they lead to.
import * as THREE from 'three';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js';
import { hull } from './twin-island/ship';
import { allFittings } from './ship-fit';
import { PipeWork } from './pipe-work';

/** `flow`: 1 along the points, -1 against them, 0 when nothing moves. `from`: where on a longer line it starts. Scene units. */
export interface TraceLine { points: THREE.Vector3[]; color: THREE.ColorRepresentation; flow: -1 | 0 | 1; from?: number }
export interface TraceNode { id?: string; name: string; box: THREE.Box3; /** Draw a box round it, because it has no model of its own here. */ mark?: THREE.ColorRepresentation; chosen?: boolean }

export class TraceView {
  readonly group = new THREE.Group();
  readonly bounds = new THREE.Box3();
  nodes: TraceNode[] = [];
  private moving: LineMaterial[] = [];
  constructor() { this.group.name = 'Connections'; }

  clear() { for (const o of [...this.group.children] as THREE.Mesh[]) { this.group.remove(o); o.geometry.dispose(); (o.material as THREE.Material).dispose(); } this.moving = []; }
  draw(lines: TraceLine[], nodes: TraceNode[]) {
    this.clear(); this.nodes = nodes; this.bounds.makeEmpty(); for (const l of lines) for (const p of l.points) this.bounds.expandByPoint(p); for (const n of nodes) this.bounds.union(n.box);
    const colors = new Map<string, TraceLine[]>(); for (const l of lines) { const c = `#${new THREE.Color(l.color).getHexString()}`; colors.set(c, [...(colors.get(c) ?? []), l]); }
    const band = Math.min(1.1, Math.max(0.05, this.bounds.getSize(new THREE.Vector3()).length() / 45));
    for (const [color, own] of colors) {
      const all = this.strip(own); this.line(all, { color, linewidth: 11, opacity: 0.2, depthWrite: false, depthTest: false }, 6); this.line(all.clone(), { color, linewidth: 4, opacity: 1, depthTest: false }, 7);
      const flowing = own.filter((l) => l.flow); if (flowing.length) this.moving.push(this.line(this.strip(flowing), { color: new THREE.Color(color).lerp(new THREE.Color('#ffffff'), 0.78), linewidth: 2.4, opacity: 1, dashed: true, dashSize: band * 0.35, gapSize: band * 0.65, depthWrite: false, depthTest: false }, 8));
    }
    for (const n of nodes) if (n.mark !== undefined) {
      const size = n.box.getSize(new THREE.Vector3()).addScalar(0.012), at = n.box.getCenter(new THREE.Vector3()), g = new THREE.BoxGeometry(...size.toArray()).translate(...at.toArray());
      const fill = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: n.mark, transparent: true, opacity: n.chosen ? 0.5 : 0.2, depthWrite: false })); fill.renderOrder = 5; this.group.add(fill);
      const edges = new THREE.EdgesGeometry(g), lined = new LineSegmentsGeometry().setPositions(edges.attributes.position.array as Float32Array); edges.dispose(); this.line(lined, { color: n.mark, linewidth: n.chosen ? 3 : 1.5, opacity: n.chosen ? 1 : 0.75 }, 7);
    }
  }
  private strip(lines: TraceLine[]) {
    const pos: number[] = [], start: number[] = [], end: number[] = [];
    for (const l of lines) { let run = l.from ?? 0; const way = l.flow < 0 ? -1 : 1; for (let i = 1; i < l.points.length; i++) { const a = l.points[i - 1], b = l.points[i], d = a.distanceTo(b); if (d < 1e-5) continue; pos.push(...a.toArray(), ...b.toArray()); start.push(run * way + 1e3); run += d; end.push(run * way + 1e3); } }
    const g = new LineSegmentsGeometry().setPositions(pos); g.setAttribute('instanceDistanceStart', new THREE.InstancedBufferAttribute(new Float32Array(start), 1)); g.setAttribute('instanceDistanceEnd', new THREE.InstancedBufferAttribute(new Float32Array(end), 1)); return g;
  }
  private line(g: LineSegmentsGeometry, look: ConstructorParameters<typeof LineMaterial>[0], order: number) { const m = new LineMaterial({ transparent: true, ...look }), o = new LineSegments2(g, m); o.renderOrder = order; o.frustumCulled = false; o.raycast = () => {}; this.group.add(o); return m; }
  tick(dt: number) { for (const m of this.moving) { const band = m.dashSize + m.gapSize; m.dashOffset = (m.dashOffset - dt * band * 0.9) % (band * 1000); } }
}

/** All pipes that are known so far. */
export function pipeWork(machines: { id: string; box: THREE.Box3 }[]) { allFittings(); return new PipeWork(machines); }

/** From a lighting panel to one of its lamps. Metres. In the house the cable goes up or down beside the panel and lies over the ceiling of the corridor;
    to the other parts of the ship it runs through the passage below the open deck. */
export function lampCable(panel: THREE.Vector3, lamp: THREE.Box3): THREE.Vector3[] {
  const to = lamp.getCenter(new THREE.Vector3()), over = lamp.max.y + 0.12, V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z), house = to.x > 262 && to.x < 290, points = [panel.clone()];
  if (house) points.push(V(panel.x, over, panel.z), V(panel.x, over, to.z), V(to.x, over, to.z));
  else {
    const y = 31.9, side = Math.abs(to.z) > 0.5 ? Math.sign(to.z) : Math.sign(panel.z); let wide = 27.2; for (let k = 0; k <= 12; k++) wide = Math.min(wide, hull.halfBreadth(panel.x + (to.x - panel.x) * k / 12, Math.min(y, over)) - 1.6);
    const z = side * Math.max(1, wide); points.push(V(panel.x, y, panel.z), V(panel.x, y, z), V(to.x, y, z), V(to.x, over, z), V(to.x, over, to.z));
  }
  points.push(V(to.x, lamp.max.y, to.z)); return points.filter((p, i) => !i || p.distanceTo(points[i - 1]) > 0.01);
}
