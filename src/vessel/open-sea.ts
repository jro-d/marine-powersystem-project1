// What is seen from the ship at sea: a clear sky that pales at the horizon, islands far away and a few small fishing boats. Metres, with the ship standing still and the sea moving aft.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Contact } from '../core/bridge';
import { DRAUGHT, LENGTH, uy } from './twin-island/frame';
import { toScene } from './twin-island/ship';

export const still = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
/** The sea reaches this far, and has gone into the haze by then. */
export const HORIZON = 26000;
/** Shared by the sky, the sea and all that stands on it, so that they meet without an edge. `away` is in metres. */
export const HAZE = `const vec3 HAZE = vec3(.875, .92, .948);
/** Clear air: only the last kilometres before the horizon go pale, a thin band in which the edge of the sea is lost. */
float hazeAt(float away) { return 1. - exp(-pow(away / 11500., 2.3)); }
vec3 skyAt(vec3 d) { return mix(HAZE, vec3(.50, .71, .90), 1. - exp(-max(d.y, 0.) * 4.5)); }
/** In port the air is clearer, and the haze closes towards the edge of the map. */
float portHaze(float away, vec2 metres) { return max(1. - exp(-pow(away / 9500., 1.5)), smoothstep(.5, .97, length((metres - vec2(200., -300.)) / vec2(4700., 3950.)))); }
uniform float dim;
vec3 dimmed(vec3 c) { return mix(c, vec3(.035, .085, .14) + dot(c, vec3(.3, .5, .2)) * vec3(.12, .20, .27), dim * .94); }`;
/** From the scene, in which the ship stands still while the sea moves, to the calm world, in which up is up (see sway.ts). `calmEye` is the eye there. */
export const level = { value: new THREE.Matrix4() };
export const LEVEL = `uniform mat4 level;
vec3 calmEye() { return (level * vec4(cameraPosition, 1.)).xyz; }`;
/** How far the surroundings are dimmed, for the X-ray look of the port: 0 to 1. */
export const dim = { value: 0 };

const random = (seed: number) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const between = (r: number, a: number, b: number) => a + (b - a) * r;

export interface Boat { x: number; z: number; heading: number; course: number; speed: number; age: number; id: number }
/** The rules of the fishing boats: 1.5 to 3 km from the ship, 1 km from each other, never across its bow. Positions are measured from the middle of the ship, bow to +x. */
export class FishingFleet {
  static readonly NEAR = 1500; static readonly FAR = 3000; static readonly APART = 1000; static readonly MOST = 5;
  /** They keep to lanes on either side, a little further off than the limit so that there is room to turn. */
  private static readonly LANE = 1720;
  readonly boats: Boat[] = [];
  private wanted = 4;
  constructor(private rand: () => number = Math.random) {
    for (let i = 0; i < 400 && this.boats.length < this.wanted; i++) this.add(between(rand(), -2400, 2400), this.lane(), rand() * Math.PI * 2);
  }
  private lane() { return (this.rand() < 0.5 ? -1 : 1) * between(this.rand(), FishingFleet.LANE + 30, 2650); }
  private add(x: number, z: number, course: number) {
    if (Math.hypot(x, z) > FishingFleet.FAR || this.boats.some((b) => Math.hypot(b.x - x, b.z - z) < FishingFleet.APART + 400)) return;
    let id = 0; while (this.boats.some((b) => b.id === id)) id++;
    this.boats.push({ x, z, heading: course, course, speed: between(this.rand(), 1, 2.2), age: 0, id });
  }
  /** `way`: speed of the ship through the water, m/s. */
  step(dt: number, way: number) {
    for (; dt > 0; dt -= 0.5) this.move(Math.min(dt, 0.5), way);
  }
  private move(dt: number, way: number) {
    const { LANE, APART, FAR } = FishingFleet, list = this.boats;
    for (const a of list) for (const b of list) if (a.x > b.x && a.z * b.z > 0 && Math.hypot(a.x - b.x, a.z - b.z) < APART + 250) { a.course = 0; b.course = Math.PI; }
    // Away from the ship's track, whatever else they are doing
    for (const b of list) if (Math.abs(b.z) < LANE && Math.sin(b.course) * Math.sign(b.z) < 0.4) b.course = Math.atan2(Math.sign(b.z) * 0.5, Math.cos(b.course) || 1);
    for (let i = list.length - 1; i >= 0; i--) {
      const b = list[i], turn = Math.atan2(Math.sin(b.course - b.heading), Math.cos(b.course - b.heading));
      b.heading += THREE.MathUtils.clamp(turn, -0.03 * dt, 0.03 * dt); b.x += (Math.cos(b.heading) * b.speed - way) * dt; b.z += Math.sin(b.heading) * b.speed * dt; b.age += dt;
      if (Math.hypot(b.x, b.z) > FAR) { list.splice(i, 1); this.wanted = this.rand() < 0.5 ? 4 : FishingFleet.MOST; }
    }
    if (list.length < this.wanted) {
      // In from the haze: from ahead while the ship sails, from anywhere while it lies still
      const z = this.lane(), x = Math.sqrt(FAR * FAR - z * z) * (way > 3 || this.rand() < 0.5 ? 0.997 : -0.997);
      this.add(x, z, way > 3 ? this.rand() * Math.PI * 2 : Math.atan2(-z * 0.25, -x) + (this.rand() - 0.5) * 0.5);
    }
  }
  /** How much of a boat shows through the haze. */
  static shows(b: Boat) { return THREE.MathUtils.smoothstep(FishingFleet.FAR - Math.hypot(b.x, b.z), 20, 380) * Math.min(1, b.age / 6); }
}

/** An island as a small height field: a few worn peaks that run down to the sea. Unit length. */
function islandGeometry(seed: number) {
  const rand = random(seed), nx = 72, nz = 20, pos: number[] = [], idx: number[] = [], peaks = Array.from({ length: 3 + Math.floor(rand() * 3) }, () => [between(rand(), -0.36, 0.36), between(rand(), -0.07, 0.07), between(rand(), 0.3, 1), between(rand(), 0.06, 0.17)]);
  const waves = Array.from({ length: 7 }, (_, i) => [between(rand(), 7, 13) * (1 + i * 0.8), between(rand(), 5, 14) * (1 + i * 0.6), rand() * 6.28, 0.2 / (1 + i * 0.75)]);
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
    const x = i / nx - 0.5, z = (j / nz - 0.5) * 0.44; let h = 0;
    for (const [px, pz, top, w] of peaks) h = Math.max(h, top * Math.exp(-(((x - px) / w) ** 2) * 0.55 - ((z - pz) / (w * 0.75)) ** 2)) + h * 0.12;
    let rough = 1; for (const [a, b, c, k] of waves) rough += k * Math.sin(x * a + z * b + c);
    pos.push(x, Math.max(-0.01, h * rough * 0.13 - 0.007 - 0.1 * Math.max(0, Math.hypot(x / 0.5, z / 0.22) - 0.8)), z);
  }
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const p = j * (nx + 1) + i, q = p + nx + 1; idx.push(p, q, p + 1, p + 1, q, q + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}

/** Small wooden trawler, 14 m long, with its wash. Bow to +x, origin on the waterline. */
function trawlerGeometry() {
  const parts: THREE.BufferGeometry[] = [];
  const add = (g: THREE.BufferGeometry, color: number, alpha = 1, paint = 0) => {
    const flat = g.index ? g.toNonIndexed() : g, n = flat.attributes.position.count, c = new THREE.Color().setHex(color, THREE.LinearSRGBColorSpace), tint = new Float32Array(n * 4), hull = new Float32Array(n).fill(paint);
    for (let i = 0; i < n; i++) tint.set([c.r, c.g, c.b, alpha], i * 4);
    flat.deleteAttribute('uv'); flat.computeVertexNormals(); flat.setAttribute('tint', new THREE.BufferAttribute(tint, 4)); flat.setAttribute('paint', new THREE.BufferAttribute(hull, 1)); parts.push(flat); return flat;
  };
  const skin = (low: number, high: number, wide: number, color: number, paint: number) => {
    const pos: number[] = [], idx: number[] = [], n = 12;
    for (let i = 0; i <= n; i++) { const t = i / n, half = 2.1 * wide * Math.sqrt(Math.max(0.001, 1 - Math.max(0, (t - 0.4) / 0.6) ** 2)) * (0.8 + 0.2 * Math.min(1, t * 4)), rise = Math.max(0, t - 0.5) ** 2 * 4.4, x = -7 + 14 * t; pos.push(x, low, -half * 0.8, x, high + rise, -half, x, high + rise, half, x, low, half * 0.8); }
    for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) { const p = i * 4 + j; idx.push(p, p + 1, p + 4, p + 1, p + 5, p + 4); } idx.push(0, 2, 1, 0, 3, 2);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); add(g, color, 1, paint);
  };
  const box = (x: number, y: number, z: number, a: number, b: number, c: number, color: number) => add(new THREE.BoxGeometry(a, b, c).translate(x, y, z), color);
  const rod = (a: number[], b: number[], r: number, color: number) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A); add(new THREE.CylinderGeometry(r, r, d.length(), 5).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize())).translate(...A.add(B).multiplyScalar(0.5).toArray()), color); };
  skin(-0.8, 0.35, 0.92, 0x7d3a30, 0); skin(0.35, 1.5, 1, 0xffffff, 1); box(-1, 1.35, 0, 11, 0.12, 3.5, 0x9b8462);
  box(1.6, 2.6, 0, 3.2, 2.4, 2.5, 0xeceae2); box(1.7, 3.2, 0, 3.24, 0.7, 2.54, 0x2c3a44); box(1.5, 3.9, 0, 3.7, 0.16, 2.9, 0xd6d2c4);
  rod([0.4, 3.9, 0], [0.4, 8.4, 0], 0.09, 0x5b5f60); rod([-0.2, 4.4, 0], [-6.2, 6.6, 0], 0.07, 0x5b5f60); rod([0.4, 8.2, 0], [-6.2, 6.6, 0], 0.03, 0x5b5f60); rod([0.4, 8.2, 0], [6.8, 2.7, 0], 0.03, 0x5b5f60);
  for (const k of [-1.4, 1.4]) rod([-6.4, 1.4, k], [-6.4, 4, k], 0.08, 0x5b5f60); rod([-6.4, 4, -1.4], [-6.4, 4, 1.4], 0.08, 0x5b5f60); box(-3.6, 1.8, 0.4, 2, 0.8, 1.6, 0x3f7f78);
  const wash = new THREE.PlaneGeometry(34, 7, 10, 2).rotateX(-Math.PI / 2).translate(-21, 0.12, 0), g = add(wash, 0xf4f9fb), p = g.attributes.position, tint = g.attributes.tint;
  for (let i = 0; i < p.count; i++) tint.setW(i, 0.62 * Math.max(0, 1 + (p.getX(i) + 4) / 34) * (Math.abs(p.getZ(i)) > 3 ? 0 : 1));
  return mergeGeometries(parts)!;
}

/** Sky, islands and fishing boats. */
export class OpenSea {
  /** Shown at sea and in port. */
  readonly sky: THREE.Mesh;
  /** Islands and boats, only at sea. */
  readonly group = new THREE.Group();
  readonly fleet = new FishingFleet();
  readonly islands: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>[] = [];
  private boats: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>[] = [];
  private rand = random(Math.floor(Math.random() * 1e6) + 1);
  private time = 0;
  /** Height of the water, so that the boats ride on the waves. */
  swell = (_x: number, _z: number) => 0;
  /** Islands are gone in the haze at this distance, and that is where they are exchanged. */
  static readonly GONE = 24000;
  constructor() {
    this.group.name = 'OpenSea';
    const sky = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
      depthTest: false, depthWrite: false, uniforms: { dim, level },
      vertexShader: `uniform mat4 level; varying vec3 vDir; void main() { vec4 p = inverse(projectionMatrix) * vec4(position.xy, 1., 1.); vDir = mat3(level) * transpose(mat3(viewMatrix)) * (p.xyz / p.w); gl_Position = vec4(position.xy, 1., 1.); }`,
      fragmentShader: `${HAZE} varying vec3 vDir; void main() { gl_FragColor = vec4(dimmed(skyAt(normalize(vDir))), 1.); }`
    }));
    sky.name = 'Sky'; sky.renderOrder = -300; sky.frustumCulled = false; sky.raycast = () => {}; this.sky = sky;

    const shapes = [3, 17, 29, 41, 58, 73].map(islandGeometry);
    const land = new THREE.ShaderMaterial({
      uniforms: { shows: { value: 1 }, dim, level },
      vertexShader: `uniform mat4 level; varying vec3 vW, vN; varying float vH; void main() { vec4 w = modelMatrix * vec4(position, 1.); vH = position.y; vW = (level * w).xyz; vN = normalize(mat3(level) * mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: `${HAZE} ${LEVEL} uniform float shows; varying vec3 vW, vN; varying float vH;
        void main() { if (vH < 0.) discard; vec3 to = vW - calmEye(); float light = .5 + .5 * dot(normalize(vN), normalize(vec3(35., 62., -40.)));
          vec3 c = mix(vec3(.20, .34, .46), vec3(.46, .60, .64), light); float clear = exp(-pow(length(to) * 4. / 19000., 2.)) * shows * mix(.45, 1., smoothstep(0., .035, vH));
          gl_FragColor = vec4(mix(skyAt(normalize(to)), c, clear), 1.); }`
    });
    for (let i = 0; i < 9; i++) {
      const island = new THREE.Mesh(shapes[i % shapes.length], land.clone()); island.name = 'Island'; island.renderOrder = -200; island.userData.shapes = shapes;
      this.settle(island, i % 2 ? 1 : -1); island.position.x = between((i + this.rand()) / 9, -1, 1) * 21000; this.islands.push(island); this.group.add(island);
    }

    const trawler = trawlerGeometry(), paints = [0x2f6d8c, 0xb5473a, 0x3f7d5c, 0xd9a441, 0x41618f];
    const wood = new THREE.ShaderMaterial({
      transparent: true, uniforms: { shows: { value: 1 }, line: { value: 0 }, dim, level, hull: { value: new THREE.Color() } }, side: THREE.DoubleSide,
      vertexShader: `uniform mat4 level; attribute vec4 tint; attribute float paint; uniform vec3 hull; varying vec4 vC; varying vec3 vW, vN; void main() { vC = vec4(mix(tint.rgb, hull, paint), tint.a); vec4 w = modelMatrix * vec4(position, 1.); vW = (level * w).xyz; vN = normalize(mat3(level) * mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: `${HAZE} ${LEVEL} uniform float shows, line; varying vec4 vC; varying vec3 vW, vN;
        void main() { if (vW.y < line) discard; float light = .62 + .42 * max(0., dot(normalize(vN), normalize(vec3(35., 62., -40.)))); gl_FragColor = vec4(mix(vC.rgb * light, HAZE, hazeAt(length(vW - calmEye()) * 4.) * .8), vC.a * shows); }`
    });
    for (let i = 0; i < FishingFleet.MOST; i++) {
      const boat = new THREE.Mesh(trawler, wood.clone()); boat.name = 'FishingBoat'; boat.renderOrder = -94; boat.scale.setScalar([0.78, 1, 0.9, 1.05, 0.84][i]); boat.material.uniforms.hull.value.setHex(paints[i], THREE.LinearSRGBColorSpace);
      this.boats.push(boat); this.group.add(boat);
    }
    this.group.traverse((o) => { o.raycast = () => {}; }); toScene(this.group); this.place();
    this.group.updateMatrixWorld(true);
  }
  /** Another island, on one side of the track and at the far end of its run. */
  private settle(island: THREE.Mesh, side: number) {
    const { rand } = this, z = side * between(rand() ** 1.3, 9500, 19500), size = between(rand(), 3200, 7000);
    island.geometry = (island.userData.shapes as THREE.BufferGeometry[])[Math.floor(rand() * 6)]; island.scale.set(size, size * between(rand(), 0.75, 1.15), size); island.rotation.y = (rand() - 0.5) * 1.2;
    island.position.set(Math.sqrt(OpenSea.GONE ** 2 - z * z), DRAUGHT, z);
  }
  /** What the radar can see: the fishing boats and the islands, in metres ahead and to starboard of the middle of the ship. */
  contacts(): Contact[] {
    return [...this.fleet.boats.map((b): Contact => ({ kind: 'boat', x: b.x, z: b.z, size: 20, id: b.id })), ...this.islands.map((i, id): Contact => ({ kind: 'land', x: i.position.x - LENGTH / 2, z: i.position.z, size: i.scale.x, id: id + 10 }))];
  }
  /** `way`: speed of the ship through the water, m/s. */
  tick(dt: number, way: number) {
    if (still) return;
    this.time += dt; this.fleet.step(dt, way);
    for (const i of this.islands) { i.position.x -= way * dt; if (i.position.x < 0 && Math.hypot(i.position.x, i.position.z) > OpenSea.GONE) this.settle(i, this.rand() < 0.5 ? -1 : 1); }
    this.place();
  }
  private place() {
    for (const i of this.islands) i.material.uniforms.shows.value = THREE.MathUtils.smoothstep(OpenSea.GONE - Math.hypot(i.position.x, i.position.z), 0, 8000);
    for (const mesh of this.boats) mesh.visible = false;
    for (const b of this.fleet.boats) {
      const mesh = this.boats[b.id], t = this.time + b.id * 5; mesh.visible = true; mesh.material.uniforms.shows.value = still ? 1 : FishingFleet.shows(b);
      const sea = DRAUGHT + this.swell(b.x + LENGTH / 2, b.z); mesh.material.uniforms.line.value = uy(sea); // no boat is seen below the water it floats on
      // They lean with the wave below them, and roll a little of their own accord
      const c = Math.cos(b.heading), s = Math.sin(b.heading), at = (ahead: number, right: number) => this.swell(b.x + LENGTH / 2 + ahead * c - right * s, b.z + ahead * s + right * c);
      mesh.position.set(b.x + LENGTH / 2, sea, b.z); mesh.rotation.set(-Math.atan((at(0, 5) - at(0, -5)) / 10) + 0.05 * Math.sin(t * 1.2), -b.heading, Math.atan((at(7, 0) - at(-7, 0)) / 14), 'YXZ');
    }
  }
}
