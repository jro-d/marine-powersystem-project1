// The tanks as steel boxes shaped by the hull, with liquid that stands at its real level, and the pipes between them.
// Everything is merged: one draw each for steel, frames, liquid and pipes. Levels and flows reach the shaders as short arrays.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CONTENTS, TANKS } from '../../core/tanks';
import { hull, toScene } from './ship';
import { PIPES, SOUNDINGS, TANK_SHAPES, VENTS, tankFloor, tankWalls, type TankShape } from './tank-plan';

type P3 = [number, number, number];
const N = TANKS.length, index = Object.fromEntries(TANKS.map((t, i) => [t.id, i]));

/** Outline of a tank across the ship at x, as (y, z), always with the same number of points; `corners` are the welded edges. */
function outline(t: TankShape, x: number): { points: [number, number][]; corners: number[] } {
  const y0 = tankFloor(t, x), y1 = t.y[1], s = t.side || 1, points: [number, number][] = [], corners: number[] = [];
  const put = (y: number, z: number, corner = false) => { if (corner) corners.push(points.length); points.push([y, z * s]); };
  const lowest = t.step !== undefined && t.step <= t.y[0] ? y0 : y0 + 1e-6;
  if (!t.side) for (let i = 0; i <= 12; i++) { const y = y0 + (y1 - y0) * (i / 12) ** 1.6; put(y, -tankWalls(t, x, y)[1], i === 0 || i === 12); }
  else {
    put(y0, tankWalls(t, x, lowest)[0], true);
    if (t.step !== undefined && t.step > t.y[0]) { put(t.step, t.z[0], true); for (let i = 0; i <= 6; i++) { const y = t.step + (y1 - t.step) * i / 6; put(y, tankWalls(t, x, y)[0], i === 0 || i === 6); } }
    else for (let i = 1; i <= 6; i++) { const y = y0 + (y1 - y0) * i / 6; put(y, tankWalls(t, x, y)[0], i === 6); }
  }
  for (let i = 14; i >= 0; i--) { const y = y0 + (y1 - y0) * (i / 14) ** 1.6; put(y, tankWalls(t, x, y)[1], i === 0 || i === 14); }
  return { points, corners };
}

export function buildTank(id: string) {
  const t = TANK_SHAPES[id], n = Math.max(2, Math.ceil((t.x[1] - t.x[0]) / 3.6)), xs = Array.from({ length: n + 1 }, (_, i) => t.x[0] + (t.x[1] - t.x[0]) * i / n);
  const rings = xs.map((x) => outline(t, x)), m = rings[0].points.length, at = (i: number, k: number): P3 => [xs[i], ...rings[i].points[k % m]];
  const area = rings[0].points.reduce((sum, [y, z], k) => { const [b, c] = rings[0].points[(k + 1) % m]; return sum + y * c - b * z; }, 0);
  const pos: number[] = [], tri = (a: P3, b: P3, c: P3, flip: boolean) => pos.push(...a, ...(flip ? c : b), ...(flip ? b : c));
  for (let i = 0; i < n; i++) for (let k = 0; k < m; k++) { const a = at(i, k), b = at(i + 1, k), c = at(i + 1, k + 1), d = at(i, k + 1); tri(a, b, c, area > 0); tri(a, c, d, area > 0); }
  for (const i of [0, n]) for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(rings[i].points.map(([y, z]) => new THREE.Vector2(y, z)), [])) {
    const A = at(i, a), B = at(i, b), C = at(i, c), nx = (B[1] - A[1]) * (C[2] - A[2]) - (B[2] - A[2]) * (C[1] - A[1]); tri(A, B, C, nx > 0 !== i > 0);
  }
  const solid = new THREE.BufferGeometry(); solid.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); solid.computeVertexNormals();
  // Welded edges, and the web frames between them (fainter)
  const lines: number[] = [], alpha: number[] = [], line = (a: P3, b: P3, o: number) => { lines.push(...a, ...b); alpha.push(o, o); };
  rings.forEach((_, i) => { for (let k = 0; k < m; k++) line(at(i, k), at(i, k + 1), i === 0 || i === n ? 0.95 : 0.22); });
  for (const k of rings[0].corners) for (let i = 0; i < n; i++) line(at(i, k), at(i + 1, k), 0.95);
  return { solid, lines, alpha };
}

const tag = (g: THREE.BufferGeometry, name: string, value: number) => g.setAttribute(name, new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count).fill(value), 1));
const tint = (g: THREE.BufferGeometry, c: THREE.Color) => { const n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.toArray(a, i * 3); return g.setAttribute('color', new THREE.BufferAttribute(a, 3)); };

/** A run of pipe with elbows and flanges. `aRun` is the distance along it, for the moving bands. */
function buildPipe(path: P3[], r: number, line: number, color: THREE.Color) {
  const parts: THREE.BufferGeometry[] = []; let run = 0;
  const add = (g: THREE.BufferGeometry, place: THREE.Matrix4, from: number, len: number) => {
    const flat = g.index ? g.toNonIndexed() : g, p = flat.attributes.position, d = new Float32Array(p.count); for (let i = 0; i < p.count; i++) d[i] = from + (len ? p.getY(i) + len / 2 : 0);
    flat.setAttribute('aRun', new THREE.BufferAttribute(d, 1)); flat.deleteAttribute('uv'); flat.applyMatrix4(place); parts.push(flat);
  };
  path.forEach((p, i) => {
    const a = new THREE.Vector3(...p); if (i && i < path.length - 1) add(new THREE.SphereGeometry(r * 1.12, 10, 7), new THREE.Matrix4().setPosition(a), run + a.distanceTo(new THREE.Vector3(...path[i - 1])), 0);
    if (i === path.length - 1) return;
    const b = new THREE.Vector3(...path[i + 1]), len = a.distanceTo(b), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()), one = new THREE.Vector3(1, 1, 1);
    // One length per 12 m: the bands need no more, and long pipes stay light
    add(new THREE.CylinderGeometry(r, r, len, 10, 1, true), new THREE.Matrix4().compose(a.clone().lerp(b, 0.5), q, one), run, len);
    const flanges = Math.max(1, Math.round(len / 12)); for (let f = 0; f < flanges; f++) { const at = (f + 0.5) / flanges; if (len > r * 6) add(new THREE.CylinderGeometry(r * 1.45, r * 1.45, r * 0.7, 10), new THREE.Matrix4().compose(a.clone().lerp(b, at), q, one), run + at * len, 0); }
    run += len;
  });
  const g = mergeGeometries(parts)!; tint(g, color); tag(g, 'aLine', line); return g;
}

/** A valve on a pipe: body, stem and hand wheel. Its wheel is green while something flows, and red while it is shut. `aRun` marks the wheel. */
function buildValve(at: THREE.Vector3, way: THREE.Vector3, r: number, line: number) {
  const up = Math.abs(way.y) > 0.7 ? new THREE.Vector3(Math.abs(way.x) > 0.5 ? 0 : 1, 0, Math.abs(way.x) > 0.5 ? 1 : 0) : new THREE.Vector3(0, 1, 0), R = Math.max(0.26, r * 2.1), top = r * 1.9 + R * 1.1;
  const along = way.clone().normalize(), stem = up.clone().addScaledVector(along, -up.dot(along)).normalize(), place = new THREE.Matrix4().makeBasis(along, stem, along.clone().cross(stem)).setPosition(at);
  const parts: [THREE.BufferGeometry, boolean][] = [
    [new THREE.SphereGeometry(r * 1.75, 12, 8), false], [new THREE.CylinderGeometry(r * 1.9, r * 1.9, r * 0.6, 12).rotateZ(Math.PI / 2).translate(-r * 1.9, 0, 0), false], [new THREE.CylinderGeometry(r * 1.9, r * 1.9, r * 0.6, 12).rotateZ(Math.PI / 2).translate(r * 1.9, 0, 0), false],
    [new THREE.CylinderGeometry(r * 0.35, r * 0.6, top, 8).translate(0, top / 2, 0), false], [new THREE.TorusGeometry(R, R * 0.14, 6, 20).rotateX(Math.PI / 2).translate(0, top, 0), true], ...[0, 1].map((k): [THREE.BufferGeometry, boolean] => [new THREE.BoxGeometry(R * 2, R * 0.13, R * 0.16).rotateY(k * Math.PI / 2).translate(0, top, 0), true])];
  return parts.map(([g, wheel]) => { const flat = g.toNonIndexed(); flat.deleteAttribute('uv'); flat.applyMatrix4(place); tint(flat, new THREE.Color(wheel ? 0xc8332b : 0x8d979d)); tag(flat, 'aRun', wheel ? -1000 : 0); tag(flat, 'aLine', wheel ? line : -1); return flat; });
}
/** Where the valves of a pipe stand: near both ends of a long one, and one on a short one, always on a straight piece. */
export function valvesOn(path: P3[], r: number): { at: THREE.Vector3; way: THREE.Vector3 }[] {
  const p = path.map((q) => new THREE.Vector3(...q)), room = r * 7 + 0.3, long = p.slice(1).reduce((sum, q, i) => sum + q.distanceTo(p[i]), 0);
  const first = (pts: THREE.Vector3[]) => { for (let i = 1; i < pts.length; i++) { const way = pts[i].clone().sub(pts[i - 1]), len = way.length(); if (len >= room) return { at: pts[i - 1].clone().addScaledVector(way.normalize(), Math.min(len / 2, room)), way }; } return null; };
  const ends = [first(p), long > 12 ? first([...p].reverse()) : null].filter((v) => v !== null); return ends.length === 2 && ends[0].at.distanceTo(ends[1].at) < 2 ? [ends[0]] : ends;
}

export class TankView {
  group = new THREE.Group();
  private steel: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
  private level = { value: new Float32Array(N) };
  private picked = { value: -1 };
  private flows = { value: new Float32Array(PIPES.length) };
  private time = { value: 0 };
  private bounds: THREE.Box3[] = [];

  constructor() {
    this.group.name = 'VesselTanks'; this.group.visible = false;
    const solids: THREE.BufferGeometry[] = [], lines: number[] = [], colors: number[] = [], owner: number[] = [];
    TANKS.forEach((t, i) => {
      const { solid, lines: l, alpha } = buildTank(t.id), c = new THREE.Color(CONTENTS[t.contents].color); tint(solid, c); tag(solid, 'aTank', i); solids.push(solid);
      const dark = c.clone().multiplyScalar(0.62); lines.push(...l); for (const a of alpha) { colors.push(dark.r, dark.g, dark.b, a); owner.push(i); }
      solid.computeBoundingBox(); this.bounds.push(solid.boundingBox!.clone());
    });
    const body = mergeGeometries(solids)!, u = { uLevel: this.level, uPicked: this.picked, uTime: this.time };

    // Liquid. Looking down past the empty part of a tank, the camera sees the inside of its far walls. Those pixels are painted
    // as the point where the view meets the liquid's surface, so no surface mesh is needed.
    const liquid = new THREE.Mesh(body, new THREE.ShaderMaterial({
      uniforms: u, side: THREE.DoubleSide, vertexColors: true,
      vertexShader: `attribute float aTank; uniform float uLevel[${N}]; uniform float uPicked; varying vec3 vC, vN, vW; varying float vL, vP;
        void main(){ vC = color; vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; int i = int(aTank + .5); vL = uLevel[i]; vP = abs(aTank - uPicked) < .5 ? 1. : 0.; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: `uniform float uTime; varying vec3 vC, vN, vW; varying float vL, vP;
        void main(){
          if (vW.y > vL) discard; vec3 c = vC;
          if (gl_FrontFacing) c *= .74 + .26 * dot(normalize(vN), normalize(vec3(-.3, .8, -.5)));
          else {
            vec3 d = vW - cameraPosition; float t = (vL - cameraPosition.y) / d.y; if (t < 0. || t > 1.) discard;
            vec3 s = cameraPosition + d * t;
            float wave = sin(s.x * 5. + uTime * .9) * sin(s.z * 7. - uTime * .7) + .6 * sin(s.x * 11. - s.z * 9. + uTime * 1.3);
            c = mix(c, vec3(1.), .26 + .035 * wave);
          }
          c *= 1. + vP * .22; gl_FragColor = vec4(c, 1.);
          #include <colorspace_fragment>
        }`
    }));
    liquid.name = 'TankLiquid';

    this.steel = new THREE.Mesh(body, new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, opacity: 0.08, roughness: 0.6, metalness: 0.1, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }));
    this.steel.name = 'TankSteel'; this.steel.renderOrder = 3;

    const edges = new THREE.BufferGeometry(); edges.setAttribute('position', new THREE.Float32BufferAttribute(lines, 3)); edges.setAttribute('color', new THREE.Float32BufferAttribute(colors, 4)); edges.setAttribute('aTank', new THREE.Float32BufferAttribute(owner, 1));
    const ink = new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false });
    ink.onBeforeCompile = (s) => {
      s.uniforms.uPicked = this.picked;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aTank; uniform float uPicked;')
        .replace('#include <project_vertex>', '#include <project_vertex>\nif (abs(aTank - uPicked) < .5) vColor = vec4(.05, .07, .1, max(vColor.a, .6)); gl_Position.z -= .0004 * gl_Position.w;');
    };
    const frames = new THREE.LineSegments(edges, ink); frames.name = 'TankFrames'; frames.renderOrder = 4;

    const vent = new THREE.Color(0xe9edef), runs = PIPES.map((p, i) => buildPipe(p.path, p.r, i, new THREE.Color(CONTENTS[p.service].color)));
    for (const v of VENTS) {
      const [x, y, z] = v.path[v.path.length - 1], head = new THREE.CylinderGeometry(0.3, 0.24, 0.42, 12).toNonIndexed().translate(x, y, z); head.deleteAttribute('uv'); tag(head, 'aRun', 0); tag(head, 'aLine', -1); tint(head, vent);
      runs.push(buildPipe(v.path, 0.09, -1, vent), head);
    }
    PIPES.forEach((p, i) => { for (const v of valvesOn(p.path, p.r)) runs.push(...buildValve(v.at, v.way, p.r, i)); });
    // Sea chests: the grated boxes in the shell that the pumps draw from
    for (const p of PIPES) if (p.id.startsWith('sea')) { const [x, y, z] = p.path[0], s = Math.sign(z), g = new THREE.BoxGeometry(1.7, 1.5, 1).toNonIndexed().translate(x, y, s * (hull.halfBreadth(x, y) - 0.75)); g.deleteAttribute('uv'); tag(g, 'aRun', 0); tag(g, 'aLine', -1); tint(g, new THREE.Color(CONTENTS.ballast.color)); runs.push(g); }
    const metal = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.15 });
    metal.onBeforeCompile = (s) => {
      s.uniforms.uFlow = this.flows; s.uniforms.uTime = this.time;
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute float aLine, aRun; uniform float uFlow[${PIPES.length}]; varying float vRun, vFlow;`).replace('#include <begin_vertex>', '#include <begin_vertex>\nvRun = aRun; vFlow = aLine < -.5 ? 0. : uFlow[int(aLine + .5)];');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vRun, vFlow; uniform float uTime;')
        .replace('#include <color_fragment>', '#include <color_fragment>\nif (vRun < -500.) { if (abs(vFlow) > .5) diffuseColor.rgb = vec3(.07, .47, .2); } else if (abs(vFlow) > .5) { float b = fract(vRun / 3.2 - uTime * .7 * sign(vFlow)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.), .72 * smoothstep(.0, .12, b) * smoothstep(.5, .34, b)); }');
    };
    const pipework = new THREE.Mesh(mergeGeometries(runs)!, metal); pipework.name = 'TankPipes';
    this.group.add(liquid, pipework, this.steel, frames);
    toScene(this.group);
    for (const b of this.bounds) b.applyMatrix4(this.group.matrixWorld);
  }

  /** `height` in metres above the keel, `flow` in m³/h along each pipe. */
  update(shown: (id: string) => number, flow: Record<string, number>, selected: string) {
    TANKS.forEach((t, i) => { const v = shown(t.id); this.level.value[i] = v <= 0 ? -99 : (SOUNDINGS[t.id].height(v) - hull.T) / 4; });
    PIPES.forEach((p, i) => { this.flows.value[i] = Math.sign(flow[p.id] ?? 0); });
    this.picked.value = index[selected] ?? -1;
  }
  tick(dt: number) { this.time.value = (this.time.value + dt) % 1000; }
  has(id: string) { return id in index; }
  box(id: string) { return this.bounds[index[id]]; }
  /** The nearest tank under the ray. */
  pick(ray: THREE.Raycaster): { id: string; distance: number } | null {
    const hit = ray.intersectObject(this.steel, false)[0];
    return hit ? { id: TANKS[Math.round(this.steel.geometry.attributes.aTank.getX(hit.face!.a))].id, distance: hit.distance } : null;
  }
}
