// The port of Long Beach round the ship by daylight: aerial photos on the ground, blocks for the larger buildings, and our own terminal with its
// cranes, trucks and containers. Loaded the first time the ship is in port. Metres, in the ship's frame: the quay of Pier T runs along the port side.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { dim, HAZE } from './open-sea';
import { CRANES, craneBars, type Bar } from './quay-crane';
import { QUAY_EDGE as E } from './surroundings';
import { DRAUGHT as T } from './twin-island/frame';
import { toScene } from './twin-island/ship';

/** What the map is made of: coast and buildings as outlines. Sources are in the README. */
interface PortMap { land: { outer: number[]; holes: number[][] }[]; buildings: number[][] }
/** What each photo covers: x and z of one corner, then its size. */
const NEAR = [-700, -1330, 2048, 1536], FAR = [-4600, -4300, 9600, 8000];
const Q = T + 4, UP = new THREE.Vector3(0, 1, 0), SUN = new THREE.Vector3(35, 62, -40).normalize();
/** Yard that the cranes, lanes and stacks stand in, and the lanes that cross it. */
const YARD = { x0: -690, x1: 1080, z0: -588, z1: E }, CROSS = [-363, 20, 365, 785];
/** One box: 40 ft long, with the gaps that lifting gear needs. */
export const BOX = { long: 12.2, wide: 2.44, high: 2.6, pitchX: 12.9, pitchZ: 2.85 };
/** A stack of containers. `tiers` can change, so that a crane can later take from it and add to it. */
export interface Stack { x: number; z: number; tiers: number; seed: number }
const random = (seed: number) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
/** The published site gives its address without a closing slash. */
const asset = (name: string) => `${import.meta.env.BASE_URL.replace(/\/?$/, '/')}port/${name}`;
const glsl = (v: number[]) => `vec${v.length}(${v.map((n) => n.toFixed(1)).join(', ')})`;

const LIT = `vec3 sunlit(vec3 c, vec3 n) { return c * (.62 + .5 * max(0., dot(n, ${`vec3(${SUN.toArray().map((n) => n.toFixed(4)).join(', ')})`}))); }`;
/** Haze by distance and towards the edge of the map, then the dimming of the X-ray look. */
const FINISH = `${HAZE} ${LIT} vec3 finish(vec3 c, vec3 world, vec2 metres) { return dimmed(mix(c, HAZE, portHaze(length(world - cameraPosition) * 4., metres))); }`;

/** Where the X-ray look opens the ground: more than 0 inside, in metres from its edge. The see-through quay fills the hole. */
const CUT = `float opening(vec2 p) { return min(${(E + 1).toFixed(1)} - p.y, 150. - length(vec2((p.x - 190.) / 1.9, p.y - ${E.toFixed(1)}))); }`;

/** Geometry with a colour for each point and flat faces, for cranes and trucks. */
function painted(parts: [THREE.BufferGeometry, number][]) {
  return mergeGeometries(parts.map(([g, hex]) => {
    const flat = g.index ? g.toNonIndexed() : g, n = flat.attributes.position.count, a = new Float32Array(n * 3), c = new THREE.Color().setHex(hex, THREE.LinearSRGBColorSpace);
    for (let i = 0; i < n; i++) c.toArray(a, i * 3); flat.deleteAttribute('uv'); flat.computeVertexNormals(); flat.setAttribute('paint', new THREE.BufferAttribute(a, 3)); return flat;
  }))!;
}
const box = (x: number, y: number, z: number, sx: number, sy: number, sz: number) => new THREE.BoxGeometry(sx, sy, sz).translate(x, y, z);
const beam = ([a, b, t]: Bar) => { const A = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(A), l = d.length(); return new THREE.BoxGeometry(t, l, t).translate(0, l / 2, 0).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, d.normalize())).translate(...a); };

const craneShape = (down: boolean) => painted([
  ...craneBars(down).map((b): [THREE.BufferGeometry, number] => [beam(b), 0x2f6fa3]), [box(0, 51, -21, 8, 6, 14), 0xeef1f1], [box(0, 54.3, -21, 8.4, 0.6, 14.4), 0xb9c3c8],
  ...[-9, 9].flatMap((x) => [-15, 15].map((z): [THREE.BufferGeometry, number] => [box(x, 0.95, z, 6.4, 1.7, 1.7), 0x3a444b])),
  [box(0, 45.4, down ? 34 : 2, 6.4, 1.8, 5), 0x3a444b], [box(2.7, 43, down ? 38.5 : 6.5, 2.4, 2.8, 3), 0xeef1f1],
  ...(down ? ([[box(0, 36.2, 34, 12.4, 0.8, 2.6), 0xf0a63a], [box(0, 41, 33, 0.25, 9, 0.25), 0x3a444b], [box(0, 41, 35, 0.25, 9, 0.25), 0x3a444b]] as [THREE.BufferGeometry, number][]) : [])
]);
/** Yard crane on rubber tyres, over six rows of boxes and a truck lane. Its middle is at the origin. */
const yardCrane = () => painted([
  ...[-1, 1].flatMap((k): [THREE.BufferGeometry, number][] => [
    ...[-1, 1].map((s): [THREE.BufferGeometry, number] => [beam([[k * 3.6, 1.6, s * 12.4], [k * 3, 21, s * 12.4], 0.95]), 0xf3f5f3]), [beam([[k * 3, 21.4, -13.2], [k * 3, 21.4, 13.2], 1.5]), 0xf3f5f3], [box(0, 1.7, k * 12.4, 9.4, 1.1, 1.1), 0xf3f5f3],
    ...[-1, 1].map((s): [THREE.BufferGeometry, number] => [box(s * 3.7, 0.75, k * 12.4, 2.6, 1.5, 1.2), 0xe9b52c])]),
  [beam([[-3, 12, -12.4], [3, 12, -12.4], 0.6]), 0xf3f5f3], [box(0, 22.6, -3.4, 7.2, 1.4, 4), 0xd9dfe0], [box(1.4, 19.4, -6.4, 2.2, 2.6, 2.4), 0xeef3f5], [box(0, 13.2, -3.4, 12.2, 0.6, 2.4), 0xe9b52c], [box(-1.8, 17.2, -3.4, 0.16, 8, 0.16), 0x3a444b], [box(1.8, 17.2, -3.4, 0.16, 8, 0.16), 0x3a444b], [box(0, 3.6, 13.6, 4.4, 2.6, 1.6), 0xc9d1d4]
]);
/** Terminal tractor and trailer, 17 m long, front to +x. The box it carries is drawn with the stacks. */
const truck = () => painted([[box(6.4, 2, 0, 2.2, 2.4, 2.3), 0xf1f3f1], [box(6.9, 2.5, 0, 1.3, 1, 2.34), 0x2a3942], [box(5.6, 0.95, 0, 4.6, 0.7, 1.6), 0x353c40], [box(-2.4, 1.25, 0, 13.4, 0.35, 2.3), 0x4b555b], ...[7, 4.4, -6, -7.4].map((x): [THREE.BufferGeometry, number] => [box(x, 0.5, 0, 1, 1, 2.4), 0x1d2123])]);
const lamp = () => painted([[new THREE.CylinderGeometry(0.22, 0.4, 32, 6).translate(0, 16, 0), 0xb9c3c8], [box(0, 32, 0, 5, 0.6, 1.4), 0xeef1f1]]);

export class LongBeach {
  readonly group = new THREE.Group();
  /** Everything that can move later keeps its place in a list: `cranes`, `yardCranes`, `trucks` and `stacks`. */
  readonly stacks: Stack[] = [];
  readonly yardCranes: { x: number; z: number }[] = [];
  readonly trucks: { x: number; z: number; heading: number; loaded: boolean }[] = [];
  readonly cranes = CRANES;
  /** Resolves when the map and its photos have arrived. */
  readonly ready: Promise<void>;
  private boxes!: THREE.InstancedMesh;
  /** 1 while the ground at the berth is cut away. */
  private cut = { value: 0 };

  constructor() {
    this.group.name = 'LongBeach'; this.layout(); toScene(this.group);
    const photo = (name: string) => new THREE.TextureLoader().loadAsync(asset(name)).then((t) => { t.flipY = false; t.colorSpace = THREE.NoColorSpace; t.anisotropy = 8; return t; });
    this.ready = Promise.all([fetch(asset('port-map.json')).then((r) => { if (!r.ok) throw new Error(`port map: ${r.status}`); return r.json() as Promise<PortMap>; }), photo('near.webp'), photo('far.webp')]).then(([map, near, far]) => {
      this.group.add(this.ground(map, near, far)); this.furnish(); this.group.traverse((o) => { o.raycast = () => {}; o.frustumCulled = false; });
    });
  }
  /** Shows or hides what stands in the hole that the X-ray look cuts in the quay. */
  setCut(on: boolean) { this.cut.value = on ? 1 : 0; }

  /** Where everything stands. Always the same, so that nobody sees a different port the next time. */
  private layout() {
    const rand = random(4711), edges = [YARD.x0, ...CROSS, YARD.x1], rows = 10;
    for (let r = 0; r < rows; r++) {
      const z = E - 86 - r * 48; // middle of the block
      for (let i = 0; i + 1 < edges.length; i++) {
        const a = edges[i] + 18, b = edges[i + 1] - 18, slots = Math.floor((b - a) / BOX.pitchX), full = r < 3 ? 0.95 : 0.55 + rand() * 0.4, height = r < 3 ? 4.6 : 2.4 + rand() * 2.2;
        let run = 0, tall = 0;
        for (let s = 0; s < slots; s++) {
          if (run-- <= 0) { run = 3 + Math.floor(rand() * 9); tall = rand() < full ? height * (0.6 + rand() * 0.45) : rand() * 1.4; }
          for (let row = 0; row < 6; row++) { const tiers = Math.min(5, Math.max(0, Math.round(tall + (rand() - 0.5) * 2.2))); if (tiers) this.stacks.push({ x: a + (s + 0.5) * BOX.pitchX, z: z + 8.2 - row * BOX.pitchZ, tiers, seed: Math.floor(rand() * 1000) }); }
        }
        for (let k = 0, n = 1 + Math.floor(rand() * 2); k < n; k++) this.yardCranes.push({ x: a + (Math.floor((k + 0.2 + rand() * 0.6) / n * slots) + 0.5) * BOX.pitchX, z: z - 1.5 });
        if (rand() < 0.75) this.trucks.push({ x: a + rand() * (b - a), z: z - 10.2, heading: Math.PI, loaded: rand() < 0.7 });
        if (rand() < 0.5) this.trucks.push({ x: a + rand() * (b - a), z: z - 22, heading: 0, loaded: rand() < 0.6 });
      }
    }
    for (const c of CRANES) if (c.down) for (const k of [0, 1, 2]) this.trucks.push({ x: c.x - k * 24, z: E - 20 + (k % 2) * 4.5, heading: 0, loaded: k > 0 });
  }

  /** Shadows of stacks and cranes, drawn once on a picture of the yard. */
  private shadows() {
    const w = YARD.x1 - YARD.x0 + 60, d = YARD.z1 - YARD.z0 + 40, canvas = document.createElement('canvas'), k = 1; canvas.width = 1840; canvas.height = 596;
    const g = canvas.getContext('2d', { willReadFrequently: true })!; // drawn by the processor: thousands of small shapes would hold up the graphics card
    g.fillStyle = '#000'; g.fillRect(0, 0, canvas.width, canvas.height); g.fillStyle = g.strokeStyle = '#fff'; g.scale(canvas.width / w * k, canvas.height / d * k); g.translate(-(YARD.x0 - 30), -(YARD.z0 - 20));
    const sx = -SUN.x / SUN.y, sz = -SUN.z / SUN.y;
    for (const s of this.stacks) { const h = s.tiers * BOX.high, x = s.x - BOX.long / 2, z = s.z - BOX.wide / 2, X = x + BOX.long, Z = z + BOX.wide, a = h * sx, b = h * sz; g.beginPath(); g.moveTo(X, z); g.lineTo(x, z); g.lineTo(x + a, z + b); g.lineTo(x + a, Z + b); g.lineTo(X + a, Z + b); g.lineTo(X, Z); g.fill(); }
    const line = (x: number, z: number, [a, b, t]: Bar) => { g.lineWidth = t; g.beginPath(); g.moveTo(x + a[0] + a[1] * sx, z + a[2] + a[1] * sz); g.lineTo(x + b[0] + b[1] * sx, z + b[2] + b[1] * sz); g.stroke(); };
    g.globalAlpha = 0.8; for (const c of CRANES) for (const b of craneBars(c.down)) line(c.x, E - 20, b);
    for (const c of this.yardCranes) for (const s of [-3, 3]) { line(c.x, c.z, [[s, 21, -13], [s, 21, 13], 1.5]); for (const e of [-12.4, 12.4]) line(c.x, c.z, [[s, 0, e], [s, 21, e], 1]); }
    for (const t of this.trucks) g.fillRect(t.x - 9 , t.z - 1, 17, 3.6);
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 0.35; for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) g.drawImage(canvas, x, y); // softer edges
    const map = new THREE.CanvasTexture(canvas); map.flipY = false; map.anisotropy = 4; return { map, area: [YARD.x0 - 30, YARD.z0 - 20, w, d] };
  }

  /** Ground, quay walls and buildings in one draw. The photo is laid on from above, so each roof shows its own picture. */
  private ground(map: PortMap, near: THREE.Texture, far: THREE.Texture) {
    const pos: number[] = [], norm: number[] = [], tall: number[] = [];
    const points = (l: number[]) => Array.from({ length: l.length / 2 }, (_, i) => new THREE.Vector2(l[i * 2], l[i * 2 + 1]));
    const flat = (outer: THREE.Vector2[], holes: THREE.Vector2[][], y: number, h: number) => {
      const all = [outer, ...holes].flat();
      for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(outer, holes)) {
        const up = (all[b].y - all[a].y) * (all[c].x - all[a].x) - (all[b].x - all[a].x) * (all[c].y - all[a].y) > 0;
        for (const i of up ? [a, b, c] : [a, c, b]) { pos.push(all[i].x, y, all[i].y); norm.push(0, 1, 0); tall.push(h); }
      }
    };
    /** Walls round an outline, facing away from its inside. */
    const walls = (p: THREE.Vector2[], y0: number, y1: number, h: number, inward = false) => {
      const turn = (THREE.ShapeUtils.area(p) > 0) === inward ? -1 : 1;
      p.forEach((a, i) => { const b = p[(i + 1) % p.length], l = a.distanceTo(b) || 1, nx = (b.y - a.y) / l * turn, nz = (a.x - b.x) / l * turn, q = [[a, y0], [b, y0], [b, y1], [a, y1]] as [THREE.Vector2, number][]; for (const k of turn > 0 ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3]) { pos.push(q[k][0].x, q[k][1], q[k][0].y); norm.push(nx, 0, nz); tall.push(h); } });
    };
    for (const { outer, holes } of map.land) { const o = points(outer), h = holes.map(points); flat(o, h, Q, 0); walls(o, T - 6, Q, -1); for (const p of h) walls(p, T - 6, Q, -1, true); }
    map.buildings.forEach(([known, ...outline], i) => { const p = points(outline), h = known > 3 ? known : 7 + (i * 37 % 11) * 0.6; flat(p, [], Q + h, h); walls(p, Q, Q + h, h); });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(norm, 3)); g.setAttribute('tall', new THREE.Float32BufferAttribute(tall, 1));
    const shade = this.shadows();
    const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: { nearMap: { value: near }, farMap: { value: far }, shade: { value: shade.map }, cut: this.cut, dim }, side: THREE.DoubleSide,
      vertexShader: `attribute float tall; varying vec3 vP, vN, vW; varying float vT; void main() { vP = position; vN = normal; vT = tall; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      // Everything is looked up first and mixed afterwards: Direct3D takes very long over look-ups inside branches
      fragmentShader: `${FINISH} ${CUT} uniform sampler2D nearMap, farMap, shade; uniform float cut; varying vec3 vP, vN, vW; varying float vT;
        float hash(vec2 p) { p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
        void main() {
          vec2 a = (vP.xz - ${glsl(NEAR.slice(0, 2))}) / ${glsl(NEAR.slice(2))}, b = (vP.xz - ${glsl(FAR.slice(0, 2))}) / ${glsl(FAR.slice(2))}, s = (vP.xz - ${glsl(shade.area.slice(0, 2))}) / ${glsl(shade.area.slice(2))}, e = min(a, 1. - a) * ${glsl(NEAR.slice(2))}, f = min(s, 1. - s);
          vec3 photo = mix(texture2D(farMap, b).rgb, texture2D(nearMap, a).rgb, smoothstep(0., 60., min(e.x, e.y)));
          float shadow = texture2D(shade, s).r * step(0., min(f.x, f.y)), away = length(vW - cameraPosition), q = ${E.toFixed(1)} - vP.z, w = max(.16, fwidth(q)), floors = (vP.y - ${Q.toFixed(1)}) / 3.6, fw = fwidth(floors);
          // Ground: shadows, and close up the grain of the paving that the photo is too coarse to show. A yellow line and the crane rails run along the quay.
          float onGround = 1. - step(.01, abs(vT)), berth = onGround * step(abs(vP.x - 40.), 760.) * min(1., .5 / w);
          vec3 top = photo * (1. - .52 * shadow * onGround) * (1. + (hash(floor(vP.xz * 3.)) - .5) * .07 * smoothstep(60., 12., away) * onGround);
          top = mix(top, vec3(.80, .66, .28), .8 * berth * (1. - smoothstep(w * .5, w * 1.5, abs(q - 1.8))));
          top = mix(top, vec3(.36, .40, .43), .75 * berth * (1. - smoothstep(w, w * 2., min(abs(q - 5.), abs(q - 35.)))));
          // Walls: windows on the taller buildings, and a tide mark on the quays
          float house = step(.01, vT), windows = .38 * step(12., vT) * (1. - smoothstep(.3, .36, abs(fract(floors) - .5))) * (1. - smoothstep(.2, .6, fw));
          vec3 wall = mix(photo, vec3(.80, .81, .79), .35 + .2 * house) * mix(mix(.42, .92, smoothstep(${(T + 0.4).toFixed(1)}, ${(T + 1.8).toFixed(1)}, vP.y)), 1. - windows, house);
          vec3 c = mix(sunlit(wall, vN) * .98, top, step(.5, vN.y));
          if (cut > .5 && opening(vP.xz) > 0.) discard;
          gl_FragColor = vec4(finish(c, vW, vP.xz), 1.);
        }`
    }));
    mesh.name = 'PortGround'; return mesh;
  }

  private furnish() {
    const { group } = this;
    /** Many copies of one painted shape. */
    const copies = (name: string, shape: THREE.BufferGeometry, at: { x: number; z: number; turn?: number }[]) => {
      const mesh = new THREE.InstancedMesh(shape, this.paint, at.length), m = new THREE.Matrix4(); mesh.name = name;
      at.forEach((p, i) => mesh.setMatrixAt(i, m.makeRotationY(p.turn ?? 0).setPosition(p.x, Q, p.z))); group.add(mesh); return mesh;
    };
    copies('QuayCranesDown', craneShape(true), CRANES.filter((c) => c.down).map((c) => ({ x: c.x, z: E - 20 }))); copies('QuayCranesUp', craneShape(false), CRANES.filter((c) => !c.down).map((c) => ({ x: c.x, z: E - 20 })));
    copies('YardCranes', yardCrane(), this.yardCranes); copies('Trucks', truck(), this.trucks.map((t) => ({ ...t, turn: t.heading })));
    copies('LampPosts', lamp(), [YARD.x0 + 8, ...CROSS, YARD.x1 - 8].flatMap((x) => [0, 1, 2, 3, 4].map((r) => ({ x: x - 11, z: E - 62 - r * 112 }))));

    const loads = this.trucks.filter((t) => t.loaded);
    this.boxes = new THREE.InstancedMesh(new THREE.BoxGeometry(BOX.long, BOX.high, BOX.wide).translate(0, BOX.high / 2, 0), this.steel, this.stacks.length + loads.length); this.boxes.name = 'Containers';
    this.boxes.geometry.setAttribute('seed', new THREE.InstancedBufferAttribute(new Float32Array([...this.stacks.map((s) => s.seed), ...loads.map((_, i) => 1000 + i * 7)]), 1));
    this.stacks.forEach((_, i) => this.placeStack(i)); const m = new THREE.Matrix4(); loads.forEach((t, i) => this.boxes.setMatrixAt(this.stacks.length + i, m.makeTranslation(t.x + (t.heading ? 2.4 : -2.4), Q + 1.45, t.z))); group.add(this.boxes);
  }
  /** Draw a stack as its list says it is now. */
  placeStack(i: number) { const s = this.stacks[i]; this.boxes.setMatrixAt(i, new THREE.Matrix4().makeScale(1, s.tiers, 1).setPosition(s.x, Q, s.z)); this.boxes.instanceMatrix.needsUpdate = true; }

  private paint = new THREE.ShaderMaterial({
    uniforms: { cut: this.cut, dim },
    // Lit at the corners: every face is flat, so nothing is lost
    vertexShader: `${LIT} ${CUT} uniform float cut; attribute vec3 paint; varying float vL; varying vec3 vC, vW, vP; void main() { vC = paint; vL = sunlit(vec3(1.), normalize(mat3(instanceMatrix) * normal)).x; vec4 p = instanceMatrix * vec4(position, 1.); vP = p.xyz; vec4 w = modelMatrix * p; vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; if (cut > .5 && opening(instanceMatrix[3].xz) > -9.) gl_Position = vec4(0.); }`,
    fragmentShader: `${FINISH} varying float vL; varying vec3 vC, vW, vP; void main() { gl_FragColor = vec4(finish(vC * vL, vW, vP.xz), 1.); }`
  });
  /** One box stands for a whole stack: the shader gives each tier its own colour, seams, ribs and doors. */
  private steel = new THREE.ShaderMaterial({
    uniforms: { cut: this.cut, dim },
    vertexShader: `${CUT} uniform float cut; attribute float seed; varying vec3 vN, vW, vP, vL; flat varying float vS; void main() { vN = normal; vS = seed; vL = vec3(position.x, position.y * instanceMatrix[1][1], position.z); vec4 p = instanceMatrix * vec4(position, 1.); vP = p.xyz; vec4 w = modelMatrix * p; vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; if (cut > .5 && opening(instanceMatrix[3].xz) > -7.) gl_Position = vec4(0.); }`,
    fragmentShader: `${FINISH} varying vec3 vN, vW, vP, vL; flat varying float vS;
      float hash(float n) { return fract(sin(n * 12.9898) * 43758.5453); }
      vec3 color(float k) { return k < .17 ? vec3(.72, .20, .17) : k < .33 ? vec3(.13, .33, .52) : k < .47 ? vec3(.86, .58, .17) : k < .6 ? vec3(.80, .82, .80) : k < .7 ? vec3(.18, .46, .46) : k < .8 ? vec3(.55, .24, .18) : k < .88 ? vec3(.87, .42, .22) : k < .95 ? vec3(.36, .50, .58) : vec3(.24, .40, .27); }
      void main() {
        float h = vL.y / ${BOX.high.toFixed(1)}, tier = floor(h - .001), y = (h - tier) * ${BOX.high.toFixed(1)}, px = length(fwidth(vL)); vec3 c = mix(color(hash(vS + tier * 3.7)), vec3(.9, .88, .84), .13) * (.92 + .16 * hash(vS * 1.7 + tier));
        float fine = smoothstep(.16, .04, px), along = vN.z != 0. ? vL.x : vN.y != 0. ? vL.x : vL.z;
        c *= 1. + fine * .11 * sin(along * ${(Math.PI * 2 / 0.28).toFixed(2)}) * step(abs(vN.x), .5);
        float side = min(y, ${BOX.high.toFixed(1)} - y), end = vN.x != 0. ? ${(BOX.wide / 2).toFixed(2)} - abs(vL.z) : ${(BOX.long / 2).toFixed(2)} - abs(vL.x), seam = vN.y != 0. ? min(end, ${(BOX.wide / 2).toFixed(2)} - abs(vL.z)) : min(side, end);
        c *= mix(1., .72, smoothstep(.16, .05, seam) * smoothstep(.5, .08, px));
        if (vN.x > .5) c *= 1. - .45 * fine * smoothstep(.05, .02, min(abs(vL.z), abs(abs(vL.z) - .6)));
        if (vN.y == 0.) c *= mix(.72, 1., smoothstep(0., 5., vL.y));
        gl_FragColor = vec4(finish(sunlit(c, vN), vW, vP.xz), 1.);
      }`
  });
}
