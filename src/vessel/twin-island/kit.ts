// Shipbuilding kit: batches thousands of parts into a few instanced meshes, and gives every
// material a solid look and a translucent look so one toggle switches the whole ship consistently.
import * as THREE from 'three';

const FRESNEL = {
  vertexShader: `
    varying vec3 vN; varying vec3 vV;
    void main() {
      vec4 p = vec4(position, 1.0); vec3 n = normal;
      #ifdef USE_INSTANCING
        p = instanceMatrix * p; mat3 im = mat3(instanceMatrix);
        n = im * (n / vec3(dot(im[0], im[0]), dot(im[1], im[1]), dot(im[2], im[2])));
      #endif
      vec4 mv = modelViewMatrix * p; vN = normalize(normalMatrix * n); vV = -mv.xyz;
      gl_Position = projectionMatrix * mv;
    }`,
  fragmentShader: `
    uniform vec3 color; uniform float base; uniform float rim; uniform float power;
    varying vec3 vN; varying vec3 vV;
    void main() {
      float f = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), power);
      gl_FragColor = vec4(color, clamp(base + rim * f, 0.0, 1.0));
      #include <colorspace_fragment>
    }`
};
/** Holes through the plating, in metres: spheres [x, y, |z|, radius], athwartship tunnels [x, y, radius], and the window [x, y, half length, half height] opened for the cutaway. */
export interface Openings { holes: [number, number, number, number][]; tunnels: [number, number, number][]; window: [number, number, number, number] }
/** Cut the openings out of a hull material: the plating is dropped where a hole is, so edges are exact whatever the mesh. */
function pierce(m: THREE.Material, o: Openings, side: { value: number }, what: 'topsides' | 'under' | 'tunnel') {
  const n = (v: number) => v.toFixed(3), [wx, wy, hw, hh] = o.window;
  const holes = [...o.holes.map(([x, y, z, r]) => `distance(vec3(vHull.xy, abs(vHull.z)), vec3(${n(x)}, ${n(y)}, ${n(z)})) < ${n(r)}`), ...o.tunnels.map(([x, y, r]) => `distance(vHull.xy, vec2(${n(x)}, ${n(y)})) < ${n(r)}`)].join(' || ');
  const edge = `length(max(abs(vHull.xy - vec2(${n(wx)}, ${n(wy)})) - vec2(${n(hw - 1.5)}, ${n(hh - 1.5)}), 0.)) - 1.5`;
  const test = what === 'tunnel' ? `if (cutSide != 0. && vHull.y > ${n(o.tunnels[0][1])}) discard;`
    : `if (${holes}) discard; float cutEdge = cutSide * vHull.z > 0. ? ${edge} : 1.; if (cutEdge < 0.) discard;`;
  const patch = (s: { vertexShader: string; fragmentShader: string; uniforms: Record<string, THREE.IUniform> }) => {
    s.uniforms.cutSide = side;
    s.vertexShader = `varying vec3 vHull;\n${s.vertexShader}`.replace('void main() {', 'void main() { vHull = position;');
    s.fragmentShader = `varying vec3 vHull; uniform float cutSide;\n${s.fragmentShader}`.replace('void main() {', `void main() { ${test}`);
    // Painted edge round the cutaway, and pale primer inside the shell
    if (what === 'under') s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\nif (!gl_FrontFacing) diffuseColor.rgb = vec3(.12, .14, .15); if (cutEdge < .16) diffuseColor.rgb = vec3(.9, .24, .06);');
  };
  if (m instanceof THREE.ShaderMaterial) patch(m); else { m.onBeforeCompile = patch; m.customProgramCacheKey = () => `pierce-${what}`; }
  return m;
}
const xray = (color: number, base: number, rim: number, power = 2.4) => new THREE.ShaderMaterial({
  ...FRESNEL, uniforms: { color: { value: new THREE.Color(color) }, base: { value: base }, rim: { value: rim }, power: { value: power } },
  transparent: true, depthWrite: false, side: THREE.DoubleSide
});
const paint = (color: number, roughness = 0.55, metalness = 0.05, extra: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });

type Draw = (g: CanvasRenderingContext2D, w: number, h: number) => void;
function canvasTexture(w: number, h: number, draw: Draw, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d')!, w, h);
  const t = new THREE.CanvasTexture(c); t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const corrugation = () => canvasTexture(1024, 128, (g, w, h) => {
  g.fillStyle = '#fff'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 44; i++) { const x = 14 + i * 22.7; const l = g.createLinearGradient(x, 0, x + 22.7, 0); l.addColorStop(0, '#fff'); l.addColorStop(0.35, '#c9c9c9'); l.addColorStop(0.5, '#a9a9a9'); l.addColorStop(0.7, '#dedede'); l.addColorStop(1, '#fff'); g.fillStyle = l; g.fillRect(x, 7, 22.7, h - 14); }
  g.strokeStyle = '#8b8b8b'; g.lineWidth = 7; g.strokeRect(2, 2, w - 4, h - 4);
});

type Look = [solid: THREE.Material | null, glass: THREE.Material | null];
/** Navy topsides, oxide-red underbody, orange accents. Each entry is [solid look, translucent look]. */
function makeMaterials() {
  const line = 0x12304a, glass = 0x1f5f88, orange = 0xe4572e;
  return {
    topsides: [paint(0x12304a, 0.42, 0.05, { side: THREE.DoubleSide }), xray(glass, 0.05, 0.55)],
    under: [paint(0x8a2a24, 0.62, 0.05, { side: THREE.DoubleSide }), xray(0x8a2a24, 0.05, 0.5)],
    stripe: [paint(0xe9eded, 0.5), xray(glass, 0.3, 0.5)],
    deck: [paint(0x7b3a31, 0.85), xray(glass, 0.02, 0.06)],
    platform: [null, xray(line, 0.1, 0.06)],
    house: [paint(0xf1f3f2, 0.5), xray(0x33566d, 0.03, 0.09)],
    accent: [paint(orange, 0.5), xray(orange, 0.25, 0.35)],
    window: [paint(0x14222c, 0.12, 0.4), xray(line, 0.08, 0.08)],
    steel: [paint(0x8e979c, 0.6, 0.2), xray(line, 0.04, 0.12)],
    dark: [paint(0x2a3136, 0.65, 0.2), xray(line, 0.16, 0.25)],
    rail: [paint(0xe4e8e8, 0.6), xray(line, 0.07, 0)],
    hatch: [paint(0x7b3a31, 0.75), xray(glass, 0.015, 0.04)],
    boat: [paint(0xe8641b, 0.45), xray(0xe8641b, 0.35, 0.5)],
    shaft: [paint(0xc79a4b, 0.28, 0.85), paint(0xc79a4b, 0.28, 0.85)],
    box: [paint(0xffffff, 0.7, 0.05, { map: corrugation() }), null],
    boxGhost: [null, xray(glass, 0.02, 0.1)],
    bulkhead: [null, xray(line, 0.07, 0.08)],
    inner: [null, xray(line, 0.03, 0.08)],
    tunnel: [paint(0x7c8a90, 0.6, 0.1, { side: THREE.DoubleSide }), xray(line, 0.05, 0.2)],
    room: [paint(0x566268, 0.85, 0, { side: THREE.DoubleSide }), null]
  } satisfies Record<string, Look>;
}
export type Paint = keyof ReturnType<typeof makeMaterials>;
const lineMat = (color: number, opacity: number) => new THREE.LineBasicMaterial({ color, transparent: true, opacity, depthWrite: false });

const UNIT = {
  box: new THREE.BoxGeometry(1, 1, 1),
  cyl: new THREE.CylinderGeometry(1, 1, 1, 14),
  ball: new THREE.SphereGeometry(1, 20, 14)
};
const EDGES = new THREE.EdgesGeometry(UNIT.box).attributes.position;
const UP = new THREE.Vector3(0, 1, 0);

type Kind = keyof typeof UNIT;
type V3 = [number, number, number];
interface BoxOptions { edge?: boolean; color?: number; tiltZ?: number; rotY?: number }
interface PartLook { solid: THREE.Material | null; glass: THREE.Material | null; shadow: boolean; order: number; receive?: boolean; cutaway?: boolean }

export class Ship {
  readonly group = new THREE.Group();
  private mats = makeMaterials();
  private cutSide = { value: 0 };
  private look: 'solid' | 'glass' = 'solid';
  constructor(openings?: Openings) {
    if (openings) { for (const key of ['topsides', 'under'] as const) for (const m of this.mats[key]) pierce(m, openings, this.cutSide, key); for (const m of this.mats.tunnel) pierce(m, openings, this.cutSide, 'tunnel'); }
  }
  private batches = new Map<string, { kind: Kind; key: Paint; items: { m: THREE.Matrix4; color?: number }[] }>();
  private edgePts: number[] = [];
  /** Current local frame, for parts built around their own origin. */
  private frame = new THREE.Matrix4();
  within(matrix: THREE.Matrix4, fn: () => void) { const keep = this.frame.clone(); this.frame.multiply(matrix); fn(); this.frame.copy(keep); }
  private put(kind: Kind, key: Paint, p: THREE.Vector3, q: THREE.Quaternion, s: THREE.Vector3, color?: number) {
    const id = kind + ':' + key;
    let batch = this.batches.get(id);
    if (!batch) this.batches.set(id, batch = { kind, key, items: [] });
    const m = new THREE.Matrix4().compose(p, q, s).premultiply(this.frame);
    batch.items.push({ m, color });
    return m;
  }
  // Box by centre and size. edge: draw its outline in the translucent view.
  box(key: Paint, x: number, y: number, z: number, sx: number, sy: number, sz: number, { edge = false, color, tiltZ = 0, rotY = 0 }: BoxOptions = {}) {
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rotY, tiltZ));
    const m = this.put('box', key, new THREE.Vector3(x, y, z), q, new THREE.Vector3(sx, sy, sz), color);
    if (edge) { const v = new THREE.Vector3(); for (let i = 0; i < EDGES.count; i++) { v.fromBufferAttribute(EDGES, i).applyMatrix4(m); this.edgePts.push(v.x, v.y, v.z); } }
  }
  // Box by its extents, standing on y0.
  block(key: Paint, x0: number, x1: number, y0: number, y1: number, w: number, opt?: BoxOptions) { this.box(key, (x0 + x1) / 2, (y0 + y1) / 2, 0, x1 - x0, y1 - y0, w, opt); }
  tube(key: Paint, a: V3, b: V3, r: number) {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), l = d.length();
    this.put('cyl', key, A.add(B).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(UP, d.normalize()), new THREE.Vector3(r, l, r));
  }
  ball(key: Paint, x: number, y: number, z: number, rx: number, ry = rx, rz = rx) { this.put('ball', key, new THREE.Vector3(x, y, z), new THREE.Quaternion(), new THREE.Vector3(rx, ry, rz)); }
  mesh(paintOrLook: Paint | Look, geometry: THREE.BufferGeometry, { shadow = true, order = 0, receive = true, cutaway = false } = {}) {
    const [solid, glass]: Look = typeof paintOrLook === 'string' ? this.mats[paintOrLook] as Look : paintOrLook;
    const m = new THREE.Mesh(geometry, (solid ?? glass)!);
    m.userData.look = { solid, glass, shadow, order, receive, cutaway } satisfies PartLook;
    this.group.add(m); return m;
  }
  /** Line work shown only in the translucent view. */
  lines(geometry: THREE.BufferGeometry, opacity: number, color = 0x12304a) {
    const l = new THREE.LineSegments(geometry, lineMat(color, opacity));
    l.userData.look = 'glass'; l.renderOrder = 6; l.raycast = () => {}; this.group.add(l); return l;
  }
  // Three-bar rail along a path of [x, y, z] points.
  rail(pts: V3[], h = 1.15, step = 2.4) {
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i], len = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
      if (len < 0.05) continue;
      for (const k of [0.36, 0.68, 1]) this.tube('rail', [a[0], a[1] + h * k, a[2]], [b[0], b[1] + h * k, b[2]], k === 1 ? 0.055 : 0.035);
      const n = Math.max(1, Math.round(len / step));
      for (let j = 0; j < n; j++) { const t = j / n, p = a.map((v, c) => v + (b[c] - v) * t) as V3; this.tube('rail', p, [p[0], p[1] + h, p[2]], 0.045); }
    }
  }
  railRect(x0: number, x1: number, y: number, w: number) { const h = w / 2; this.rail([[x0, y, -h], [x1, y, -h], [x1, y, h], [x0, y, h], [x0, y, -h]]); }
  finish() {
    const c = new THREE.Color();
    for (const { kind, key, items } of this.batches.values()) {
      const [solid, glass] = this.mats[key] as Look;
      const im = new THREE.InstancedMesh(UNIT[kind], (solid ?? glass)!, items.length);
      items.forEach((it, i) => { im.setMatrixAt(i, it.m); if (it.color !== undefined) im.setColorAt(i, c.set(it.color)); });
      im.frustumCulled = false;
      im.userData.look = { solid, glass, shadow: key !== 'rail', order: 0 } satisfies PartLook;
      this.group.add(im);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.edgePts, 3));
    this.lines(g, 0.24);
    return this;
  }
  /** Open the shell over the thruster room on one side (-1 port, 1 starboard); 0 closes it. */
  setCutaway(side: -1 | 0 | 1) {
    if (this.cutSide.value === side) return;
    this.cutSide.value = side; for (const o of this.group.children) if ((o.userData.look as PartLook).cutaway) o.visible = side !== 0 && this.look === 'solid';
  }
  /** Give parts added later the look the ship has now. */
  refresh() { this.setLook(this.look); }
  setLook(look: 'solid' | 'glass') {
    this.look = look;
    for (const o of this.group.children) {
      const l = o.userData.look as PartLook | 'glass';
      if (l === 'glass') { o.visible = look === 'glass'; continue; }
      const mat = l[look];
      o.visible = !!mat && (!l.cutaway || this.cutSide.value !== 0);
      if (mat) (o as THREE.Mesh).material = mat;
      o.castShadow = look === 'solid' && l.shadow; o.receiveShadow = look === 'solid' && l.receive !== false;
      o.renderOrder = look === 'glass' ? 2 + l.order : 0;
    }
  }
}

/** Lettering or marks painted on the plating. */
export function paintDecal(ship: Ship, geometry: THREE.BufferGeometry, w: number, h: number, draw: Draw, glassOpacity = 0.75) {
  const map = canvasTexture(w, h, draw);
  const solid = new THREE.MeshStandardMaterial({ map, transparent: true, roughness: 0.55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  const glass = new THREE.MeshBasicMaterial({ map, transparent: true, opacity: glassOpacity, depthWrite: false });
  ship.mesh([solid, glass], geometry, { shadow: false, order: 3 });
}
