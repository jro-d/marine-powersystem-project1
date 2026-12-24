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
const xray = (color, base, rim, power = 2.4) => new THREE.ShaderMaterial({
  ...FRESNEL, uniforms: { color: { value: new THREE.Color(color) }, base: { value: base }, rim: { value: rim }, power: { value: power } },
  transparent: true, depthWrite: false, side: THREE.DoubleSide
});
const paint = (color, roughness = 0.55, metalness = 0.05, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });

function canvasTexture(w, h, draw, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const corrugation = () => canvasTexture(1024, 128, (g, w, h) => {
  g.fillStyle = '#fff'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 44; i++) { const x = 14 + i * 22.7; const l = g.createLinearGradient(x, 0, x + 22.7, 0); l.addColorStop(0, '#fff'); l.addColorStop(0.35, '#c9c9c9'); l.addColorStop(0.5, '#a9a9a9'); l.addColorStop(0.7, '#dedede'); l.addColorStop(1, '#fff'); g.fillStyle = l; g.fillRect(x, 7, 22.7, h - 14); }
  g.strokeStyle = '#8b8b8b'; g.lineWidth = 7; g.strokeRect(2, 2, w - 4, h - 4);
});

export function makeMaterials(s) {
  const corr = corrugation();
  const line = s.line;
  const m = {
    topsides: [paint(s.topsides, 0.42), xray(s.glassHull, 0.07, 0.62)],
    under: [paint(s.under, 0.62), xray(s.under, 0.07, 0.6)],
    stripe: [paint(s.stripe, 0.5), xray(s.stripeGlass ?? s.glassHull, 0.3, 0.5)],
    deck: [paint(s.deck, 0.85), xray(s.glassHull, 0.035, 0.1)],
    house: [paint(s.house ?? 0xf1f3f2, 0.5), xray(s.glassHouse ?? s.glassHull, 0.035, 0.1)],
    accent: [paint(s.accent, 0.5), xray(s.accent, 0.3, 0.4)],
    window: [paint(0x14222c, 0.12, 0.4), xray(line, 0.1, 0.1)],
    steel: [paint(s.steel ?? 0x8e979c, 0.6, 0.2), xray(line, 0.05, 0.13)],
    dark: [paint(0x2a3136, 0.65, 0.2), xray(line, 0.2, 0.3)],
    rail: [paint(0xe4e8e8, 0.6), xray(line, 0.09, 0)],
    hatch: [paint(s.hatch ?? s.deck, 0.75), xray(s.glassHull, 0.025, 0.05)],
    crane: [paint(s.crane ?? 0xe9e4d2, 0.5), xray(s.craneGlass ?? line, 0.2, 0.45)],
    sail: [paint(0xf7f8f6, 0.4), xray(s.glassHull, 0.1, 0.55)],
    boat: [paint(0xe8641b, 0.45), xray(0xe8641b, 0.35, 0.5)],
    bronze: [paint(0xc79a4b, 0.28, 0.85), paint(0xc79a4b, 0.28, 0.85)],
    box: [paint(0xffffff, 0.7, 0.05, { map: corr }), null],
    boxGhost: [null, xray(s.glassHull, 0.04, 0.16)],
    bulkhead: [null, xray(line, 0.09, 0.1)],
    inner: [null, xray(line, 0.05, 0.12)],
    decal: [null, null]
  };
  return m;
}
export const lineMat = (color, opacity) => new THREE.LineBasicMaterial({ color, transparent: true, opacity, depthWrite: false });

const UNIT = {
  box: new THREE.BoxGeometry(1, 1, 1),
  cyl: new THREE.CylinderGeometry(1, 1, 1, 14),
  ball: new THREE.SphereGeometry(1, 20, 14)
};
const EDGES = new THREE.EdgesGeometry(UNIT.box).attributes.position;
const UP = new THREE.Vector3(0, 1, 0);

export class Ship {
  constructor(scheme) {
    this.group = new THREE.Group();
    this.scheme = scheme;
    this.mats = makeMaterials(scheme);
    this.batches = new Map();
    this.edgePts = [];
    this.frame = new THREE.Matrix4();       // current local frame, for slewed cranes and set sails
    this.rooms = [];
  }
  within(matrix, fn) { const keep = this.frame.clone(); this.frame.multiply(matrix); fn(); this.frame.copy(keep); }
  #put(kind, key, p, q, s, color) {
    const id = kind + ':' + key;
    if (!this.batches.has(id)) this.batches.set(id, { kind, key, items: [] });
    const m = new THREE.Matrix4().compose(p, q, s).premultiply(this.frame);
    this.batches.get(id).items.push({ m, color });
    return m;
  }
  // Box by centre and size. edge: draw its outline in the translucent view.
  box(key, x, y, z, sx, sy, sz, { edge = false, color, tiltZ = 0, rotY = 0 } = {}) {
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rotY, tiltZ));
    const m = this.#put('box', key, new THREE.Vector3(x, y, z), q, new THREE.Vector3(sx, sy, sz), color);
    if (edge) { const v = new THREE.Vector3(); for (let i = 0; i < EDGES.count; i++) { v.fromBufferAttribute(EDGES, i).applyMatrix4(m); this.edgePts.push(v.x, v.y, v.z); } }
  }
  // Box by its extents, standing on y0.
  block(key, x0, x1, y0, y1, w, opt) { this.box(key, (x0 + x1) / 2, (y0 + y1) / 2, 0, x1 - x0, y1 - y0, w, opt); }
  tube(key, a, b, r) {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), l = d.length();
    this.#put('cyl', key, A.add(B).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(UP, d.normalize()), new THREE.Vector3(r, l, r));
  }
  ball(key, x, y, z, rx, ry = rx, rz = rx) { this.#put('ball', key, new THREE.Vector3(x, y, z), new THREE.Quaternion(), new THREE.Vector3(rx, ry, rz)); }
  mesh(key, geometry, { shadow = true, order = 0, mats } = {}) {
    const [solid, glass] = mats ?? this.mats[key];
    const m = new THREE.Mesh(geometry, solid ?? glass);
    m.userData.look = { solid, glass, shadow, order };
    this.group.add(m); return m;
  }
  lines(geometry, opacity, color = this.scheme.line) {
    const l = new THREE.LineSegments(geometry, lineMat(color, opacity));
    l.userData.look = { glassOnly: true }; l.renderOrder = 6; this.group.add(l); return l;
  }
  // Three-bar rail along a path of [x, y, z] points.
  rail(pts, h = 1.15, step = 2.4) {
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i], len = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
      if (len < 0.05) continue;
      for (const k of [0.36, 0.68, 1]) this.tube('rail', [a[0], a[1] + h * k, a[2]], [b[0], b[1] + h * k, b[2]], k === 1 ? 0.055 : 0.035);
      const n = Math.max(1, Math.round(len / step));
      for (let j = 0; j < n; j++) { const t = j / n, p = a.map((v, c) => v + (b[c] - v) * t); this.tube('rail', p, [p[0], p[1] + h, p[2]], 0.045); }
    }
  }
  railRect(x0, x1, y, w) { const h = w / 2; this.rail([[x0, y, -h], [x1, y, -h], [x1, y, h], [x0, y, h], [x0, y, -h]]); }
  finish() {
    const c = new THREE.Color();
    for (const { kind, key, items } of this.batches.values()) {
      const [solid, glass] = this.mats[key];
      const im = new THREE.InstancedMesh(UNIT[kind], solid ?? glass, items.length);
      items.forEach((it, i) => { im.setMatrixAt(i, it.m); if (it.color !== undefined) im.setColorAt(i, c.set(it.color)); });
      im.frustumCulled = false;
      im.userData.look = { solid, glass, shadow: key !== 'rail', order: 0 };
      this.group.add(im);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.edgePts, 3));
    this.lines(g, 0.34);
    this.setLook('solid');
    return this;
  }
  setLook(look) {
    if (this.look === look) return;
    this.look = look;
    for (const o of this.group.children) {
      const l = o.userData.look;
      if (l.glassOnly) { o.visible = look === 'glass'; continue; }
      const mat = l[look];
      o.visible = !!mat;
      if (mat) o.material = mat;
      o.castShadow = look === 'solid' && l.shadow; o.receiveShadow = look === 'solid';
      o.renderOrder = look === 'glass' ? 2 + l.order : 0;
    }
  }
}

// Lettering or marks painted on the plating.
export function paintDecal(ship, geometry, w, h, draw, glassOpacity = 0.75) {
  const map = canvasTexture(w, h, draw);
  const solid = new THREE.MeshStandardMaterial({ map, transparent: true, roughness: 0.55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  const glass = new THREE.MeshBasicMaterial({ map, transparent: true, opacity: glassOpacity, depthWrite: false });
  ship.mesh('decal', geometry, { mats: [solid, glass], shadow: false, order: 3 }).userData.decal = true;
}
export { canvasTexture };
