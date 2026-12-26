// What lies around the ship: moving water at the waterline, and a container port with other ships in the distance.
// Kept light: the water is one mesh moved by its shader, the harbour is a few instanced draws in pale colours. Metres.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { PILOT_X } from './twin-island/deck-life';
import { BEAM, DRAUGHT, LENGTH } from './twin-island/frame';
import { hull, toScene } from './twin-island/ship';

/** Face of the quay on the port side, where the ship lies in port. */
export const QUAY_EDGE = -BEAM / 2 - 2.2;

const T = DRAUGHT, MID = LENGTH / 2, RADIUS = 1150;
const still = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Half-breadth of the waterline every 5 m abaft the stem, for the bow wave. */
const STEM = hull.xEnd(T), BOW_LINE = Array.from({ length: 32 }, (_, i) => Math.max(0, hull.halfBreadth(STEM - i * 5, T)));

/** Rings from the ship's waterline out to a circle, so that no water is drawn inside the hull. */
function waterGeometry() {
  const a = hull.xStart(T), b = hull.xEnd(T), side: [number, number][] = [], n = 100, rows = 34;
  for (let i = 0; i <= n; i++) { const x = a + (b - a) * (0.5 - 0.5 * Math.cos(Math.PI * i / n)); side.push([x, Math.max(0, hull.halfBreadth(x, T) - 0.3)]); }
  const stern = side[0][1], edge: [number, number][] = [...side, ...side.slice(0, -1).reverse().map(([x, z]): [number, number] => [x, -z])];
  if (stern > 0.5) for (let i = 1; i < 8; i++) edge.push([a, -stern + 2 * stern * i / 8]);
  const pos: number[] = [], gap: number[] = [], idx: number[] = [], m = edge.length;
  for (let j = 0; j <= rows; j++) {
    const s = (j / rows) ** 2.5;
    for (const [x, z] of edge) { const t = Math.atan2(z / 31, (x - MID) / MID); const dx = (MID + RADIUS * Math.cos(t) - x) * s, dz = (RADIUS * Math.sin(t) - z) * s; pos.push(x + dx, T, z + dz); gap.push(Math.hypot(dx, dz)); }
  }
  for (let j = 0; j < rows; j++) for (let i = 0; i < m; i++) { const p = j * m + i, q = j * m + (i + 1) % m; idx.push(p, p + m, q, q, p + m, q + m); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('gap', new THREE.Float32BufferAttribute(gap, 1)); g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(pos.length).map((_, i) => i % 3 === 1 ? 1 : 0), 3)); g.setIndex(idx); return g;
}

/** Shared by the water, the crest and the spray. `front`: how far the breaking edge stands off the hull, `a` metres abaft the stem. */
const COMMON = `uniform float time, body, drift, way, bowLine[32];
float hash(vec2 p) { p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f *= f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + vec2(1.)), f.x), f.y); }
float halfBreadth(float s) { float k = clamp(s / 5., 0., 30.99); int i = int(k); return mix(bowLine[i], bowLine[i + 1], fract(k)); }
float front(float a) { return 7.5 + a * .19; }
/** Height of the bow wave at a point of the sea, in metres: heaped against the stem, then a crest that rolls away and sinks. */
float lift(vec2 p) {
  float s = ${STEM.toFixed(2)} - p.x, a = max(s, 0.), off = s > 0. ? abs(p.y) - halfBreadth(s) : length(vec2(s, p.y));
  vec2 q = vec2(p.x + drift, p.y); float in_ = front(a) + (noise(q * .2) - .5) * (3. + a * .06) + (noise(q * .75 + vec2(0., time * .7)) - .5) * 2.2 - off; if (in_ < 0.) return 0.;
  float w = 4.2 + a * .05, roll = smoothstep(0., w, in_) * exp(-max(in_ - w, 0.) / w), heap = smoothstep(0., 8., in_);
  return way * 3.6 * exp(-a / 50.) * smoothstep(175., 130., a) * mix(roll, heap, exp(-a / 16.)) * (.62 + .5 * noise(q * .33 + time * .25) + .26 * noise(q * 1.1 - time * .5));
}`;

/** Fine strip of sea round the bow, from the hull to beyond the breaking edge, that the crest is raised from. */
function crestGeometry() {
  const cols: { x: number; z: number; dx: number; dz: number; reach: number }[] = [], n = 120, fan = 26, rows = 24;
  const half = (s: number) => { const k = Math.min(30.99, s / 5), i = Math.floor(k); return BOW_LINE[i] + (BOW_LINE[i + 1] - BOW_LINE[i]) * (k - i); };
  const side = (k: number) => Array.from({ length: n }, (_, i) => { const s = 0.05 + 150 * ((i + 1) / n) ** 1.6; return { x: STEM - s, z: k * half(s), dx: 0, dz: k, reach: 12 + s * 0.25 }; });
  cols.push(...side(1).reverse()); for (let i = 0; i <= fan; i++) { const t = Math.PI * (0.5 - i / fan); cols.push({ x: STEM, z: 0, dx: Math.cos(t), dz: Math.sin(t), reach: 12 }); } cols.push(...side(-1));
  const pos: number[] = [], gap: number[] = [], idx: number[] = [], m = cols.length;
  for (let j = 0; j <= rows; j++) for (const c of cols) { const off = c.reach * j / rows; pos.push(c.x + c.dx * off, T, c.z + c.dz * off); gap.push(off); }
  for (let j = 0; j < rows; j++) for (let i = 0; i < m - 1; i++) { const p = j * m + i, q = p + m; idx.push(p, p + 1, q, p + 1, q + 1, q); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('gap', new THREE.Float32BufferAttribute(gap, 1)); g.setIndex(idx); return g;
}

/** Spray thrown off the crest: each drop is a point with its own random numbers, moved wholly by the graphics card. */
function createSpray(uniforms: Record<string, THREE.IUniform>) {
  const count = 2600, rand = random(77), seed = new Float32Array(count * 4), g = new THREE.BufferGeometry(); for (let i = 0; i < seed.length; i++) seed[i] = rand();
  g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(count * 3), 3)); g.setAttribute('seed', new THREE.BufferAttribute(seed, 4));
  const pixels = { value: 1 }, spray = new THREE.Points(g, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { ...uniforms, pixels },
    vertexShader: `${COMMON}
      uniform float pixels; attribute vec4 seed; varying float vA;
      void main() {
        float rate = .45 + .4 * seed.y, turn = time * rate + seed.x * 17., t = fract(turn), age = t / rate, k = floor(turn), side = seed.w < .5 ? -1. : 1.;
        float r1 = hash(vec2(k, seed.x * 91.)), r2 = hash(vec2(seed.y * 57., k)), r3 = hash(vec2(k * 1.7, seed.z * 33.)), mist = step(.8, seed.z);
        float s = -3. + 62. * r1 * r1, a = max(s, 0.), burst = smoothstep(.3, .75, noise(vec2(s * .12 + side * 9., time * .8))), power = way * exp(-a / 38.) * (.35 + .65 * burst);
        vec2 p = vec2(${STEM.toFixed(2)} - s, side * (halfBreadth(a) + (s < 0. ? 1. + 3. * r2 : front(a) * (.25 + .6 * r2)))); float h = lift(p);
        float up = (4. + 8. * r3) * power * mix(1., .7, mist), out_ = (1. + 4. * r2) * power, y = h + up * age - mix(4.9, 2.2, mist) * age * age;
        vec3 at = vec3(p.x - 3.5 * age * way + (s < 6. ? 2.5 * power * age : 0.), ${T.toFixed(1)} + y, p.y + side * out_ * age);
        vA = power * smoothstep(0., .06, t) * smoothstep(1., .45, t) * smoothstep(-.4, .3, y) * mix(.9, .1, mist);
        vec4 e = modelViewMatrix * vec4(at, 1.); gl_Position = projectionMatrix * e;
        float size = mix(.1 + .32 * r2 * r2, 2. + 3.5 * t, mist); gl_PointSize = clamp(size * .25 * pixels * projectionMatrix[1][1] / gl_Position.w, 1., 160.); if (vA < .01) gl_Position = vec4(2., 2., 2., 1.);
      }`,
    fragmentShader: `varying float vA; void main() { float d = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(.97, .99, 1., vA * pow(max(1. - d, 0.), 1.4) * 1.5); }`
  }));
  spray.onBeforeRender = (renderer) => { pixels.value = renderer.getDrawingBufferSize(new THREE.Vector2()).y / 2; };
  spray.name = 'BowSpray'; spray.renderOrder = -80; spray.frustumCulled = false; spray.raycast = () => {}; spray.visible = !still; return spray;
}

export class Water {
  readonly group = new THREE.Group();
  /** Catches the ship's shadow in the solid look. */
  readonly shadow: THREE.Mesh;
  private time = { value: 0 };
  private body = { value: 0 };
  /** How far the foam has drifted aft, in metres, and how much of it there is (0 stopped, 1 sea speed). */
  private drift = { value: 0 };
  private way = { value: 0 };
  /** No water is drawn beyond this line on the port side. */
  private edge = { value: -1e5 };
  private crest: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  constructor() {
    const geometry = waterGeometry(), uniforms = { time: this.time, body: this.body, drift: this.drift, way: this.way, edge: this.edge, bowLine: { value: BOW_LINE } };
    /** `raised`: the crest, lifted out of the flat sea and fading into it at its edges. */
    const sea = (raised: boolean) => new THREE.ShaderMaterial({
      defines: raised ? { RAISED: 1 } : {},
      transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms,
      vertexShader: `${COMMON}
        attribute float gap; varying vec3 vRise; varying float vGap; varying vec3 vP; varying vec3 vW;
        void main() { vGap = gap; vec3 p = position; float near = smoothstep(260., 40., length(vec2(max(abs(p.x - ${MID.toFixed(1)}) - 180., 0.), p.z)));
          p.y += near * (.16 * sin(p.x * .11 + p.z * .07 + time * .9) + .1 * sin(p.x * -.19 + p.z * .23 + time * 1.3));
          vRise = vec3(0.);
          #ifdef RAISED
            float h = lift(p.xz); vRise = vec3((lift(p.xz + vec2(.7, 0.)) - h) / .7, h, (lift(p.xz + vec2(0., .7)) - h) / .7); p.y += h;
          #endif
          vP = p; vec4 w = modelMatrix * vec4(p, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      // The slope of five crossing wave trains, worked out per pixel; trains too fine for the distance fade out, so nothing shimmers
      fragmentShader: `${COMMON}
        uniform float edge; float churn = 1.; varying vec3 vRise; varying float vGap; varying vec3 vP; varying vec3 vW;
        vec2 slope = vec2(0.); float crest = 0.;
        void train(vec2 d, float len, float amp, float speed, float px) { float k = 6.2832 / len, a = dot(d, vP.xz) * k + time * speed + .6 * sin(dot(vec2(-d.y, d.x), vP.xz) * k * .7 + time * .31), w = amp * smoothstep(len * .5, len * .14, px); slope += d * cos(a) * w; crest += sin(a) * w; }
        /** Round bubbles, one to a cell, that grow and burst. */
        float bubbles(vec2 p, float px) { vec2 i = floor(p), f = fract(p) - .5; float h = hash(i), life = fract(h * 7. + time * .35), r = (.12 + .26 * h) * life; vec2 o = (vec2(hash(i + 7.1), hash(i + 3.7)) - .5) * .4; float d = length(f - o); return (smoothstep(r + px, r, d) - .55 * smoothstep(r * .78 + px, r * .78, d)) * (1. - life * life) * step(.35, h); }
        /** The bow wave: a breaking crest that wraps round the stem and peels away from the hull on both sides, ragged in front, with torn foam and darker water behind it. */
        float bowWave(float px) {
          float s = ${STEM.toFixed(2)} - vP.x, a = max(s, 0.), z = abs(vP.z); if (s < -14. || s > 260.) return 0.;
          float off = s > 0. ? z - halfBreadth(s) : length(vec2(s, z)); if (off > 60.) return 0.;
          vec2 q = vec2(vP.x + drift, vP.z); float fine = smoothstep(1.4, .3, px);
          float edge = (noise(q * .2) - .5) * (3. + a * .06) + (noise(q * .75 + vec2(0., time * .7)) - .5) * 2.2 + (noise(q * 2.3 - time * .9) - .5) * fine;
          edge += (noise(q * 6. + time) - .5) * 1.1 * fine;
          float in_ = front(a) + edge - off, width = 5. + a * .05; if (in_ < 0.) return 0.;
          float body_ = smoothstep(0., 1.6, in_) * exp(-max(in_ - width, 0.) / width) * exp(-a / 110.);
          // Two layers of ridged noise make the threads and holes of torn foam
          vec2 r = q + vec2(noise(q * .5 + time * .3), noise(q * .5 + 7. - time * .3)) * 1.6;
          float threads = 1. - abs(2. * noise(r * .62) - 1.), small = 1. - abs(2. * noise(r * 1.7 + 3.) - 1.), froth = noise(r * 5.5 - time * .8) * .6 + noise(r * 12. + time) * .4, t = mix(threads, threads * .42 + small * .33 + froth * .25, fine);
          churn = mix(.92, .25 + .55 * froth + .35 * small + .4 * body_, fine);
          return smoothstep(.98 - body_ * .95, 1.22 - body_ * .72, t) * min(1., body_ * 2.2);
        }
        /** White water: along the sides, off the bow, and churned up behind the propellers. */
        float wake(float px) {
          float z = abs(vP.z), aft = clamp((392. - vP.x) / 392., 0., 1.), f = 0.;
          if (vP.x > 2.) f = exp(-vGap / mix(1.6, 5.5, aft)) * .7 * smoothstep(4., 70., ${STEM.toFixed(2)} - vP.x);
          float s = 6. - vP.x; if (s > 0.) { float w = 21. + s * .07; f = max(f, (.35 + .65 * exp(-pow((z - 10.4) / (5. + s * .03), 2.))) * smoothstep(w, w * .7, z) * exp(-s / 230.) * smoothstep(0., 6., s)); f = max(f, .5 * exp(-pow((z - 27. - s * .2) / (3. + s * .02), 2.)) * exp(-s / 170.)); }
          // The pilot boat's own wash
          vec2 b = vec2(${(PILOT_X - 1.4).toFixed(1)} - vP.x, vP.z + ${(BEAM / 2 + 3.05).toFixed(2)}); f = max(f, .8 * exp(-pow(b.y / (2.6 + max(b.x, 0.) * .05), 2.)) * smoothstep(-9., -5., b.x) * exp(-max(b.x, 0.) / 26.));
          if (f < .02) return 0.;
          vec2 q = vec2(vP.x + drift, vP.z); float n = .55 * noise(q * vec2(.16, .3)) + .3 * noise(q * vec2(.5, .8) + 5.) + .15 * noise(q * 1.9);
          float lace = smoothstep(.62 - f * .5, .86 - f * .3, n + f * .16);
          return clamp(lace * min(f * 1.6, 1.) + .9 * f * (bubbles(q * .9, px * .9) + bubbles(q * 2.1 + 9., px * 2.1) * .8) * smoothstep(1.2, .2, px), 0., 1.) * way;
        }
        void main() {
          float px = length(fwidth(vP.xz)); if (vP.z < edge) discard;
          train(vec2(.92, .39), 46., .055, .7, px); train(vec2(-.36, .93), 27., .06, 1., px); train(vec2(.6, -.8), 15., .07, 1.35, px); train(vec2(-.95, -.31), 8.3, .07, 1.8, px); train(vec2(.2, .98), 4.4, .06, 2.4, px); train(vec2(.77, -.64), 2.1, .05, 3.3, px); train(vec2(-.7, -.71), 1.2, .035, 4.2, px);
          // The smooth waves that run out from the bow at a narrow angle, beyond the foam
          { float s = ${STEM.toFixed(2)} - vP.x, d = abs(vP.z) - halfBreadth(max(s, 0.)) - 7. - s * .2; if (s > 0. && s < 900.) { float w = .13 * way * smoothstep(0., 40., s) * exp(-s / 330.) * exp(-pow(d / (9. + s * .05), 2.)) * smoothstep(6., 2., px), k = d * .55; slope += normalize(vec2(.2, sign(vP.z))) * cos(k) * w; crest += sin(k) * w; } }
          #ifdef RAISED
            if (vRise.y < .02) discard; slope += vRise.xz;
          #endif
          vec3 n = normalize(vec3(-slope.x, 1., -slope.y)), v = normalize(cameraPosition - vW); float up = sign(v.y); v.y = abs(v.y);
          float f = pow(1. - max(dot(n, v), 0.), 4.);
          vec3 sun = normalize(vec3(35., 62., -40.)), h = normalize(sun + v);
          vec3 c = mix(vec3(.02, .13, .30), vec3(.10, .34, .56), clamp(.45 + crest * 2.4, 0., 1.));
          c = mix(c, vec3(.62, .77, .90), f * .8) + (up > 0. ? .55 * pow(max(dot(n, h), 0.), 220.) : 0.);
          float r = length(vP.xz - vec2(${MID.toFixed(1)}, 0.)), fade = smoothstep(${RADIUS.toFixed(1)}, 620., r);
          c = mix(vec3(.93, .96, .98), c, .35 + .65 * fade);
          float foam = wake(px), bow = bowWave(px) * way; c = mix(c, vec3(.95, .98, 1.), foam); c = mix(c, mix(vec3(.50, .74, .82), vec3(.98, 1., 1.), clamp(churn, 0., 1.)), bow); foam = max(foam, bow);
          #ifdef RAISED
            c *= mix(vec3(1.), mix(vec3(.74, .86, .93), vec3(1.06), clamp(dot(normalize(vec3(-vRise.x, 1., -vRise.z)), sun) * 1.25, 0., 1.)), foam); // light and shade on the heaped foam
          #endif
          float a = mix(.4, .95, body) + crest * .5 + f * .4 + foam * .7;
          #ifdef RAISED
            fade *= smoothstep(.02, .4, vRise.y);
          #endif
          gl_FragColor = vec4(c, clamp(a, .12, .98) * fade);
        }`
    });
    const surface = new THREE.Mesh(geometry, sea(false));
    this.crest = new THREE.Mesh(crestGeometry(), sea(true)); this.crest.name = 'BowWave'; this.crest.renderOrder = -85; this.crest.frustumCulled = false; this.crest.raycast = () => {};
    surface.name = 'Water'; surface.renderOrder = -100; surface.frustumCulled = false; surface.raycast = () => {};
    this.shadow = new THREE.Mesh(geometry, new THREE.ShadowMaterial({ color: 0x12303f, opacity: 0.2, depthWrite: false }));
    this.shadow.receiveShadow = true; this.shadow.visible = false; this.shadow.renderOrder = -90; this.shadow.raycast = () => {};
    this.group.add(surface, this.shadow, this.crest, createSpray(uniforms)); toScene(this.group);
  }
  private solid = false;
  private alongside = false;
  /** Alongside the quay, on the port side, or in open water. */
  setAlongside(on: boolean) { this.alongside = on; this.edge.value = on ? QUAY_EDGE : -1e5; this.shadow.visible = this.solid && !on; }
  /** Fuller water round the painted ship; thinner round the translucent one, where machinery lies below the waterline. */
  setSolid(solid: boolean) { this.solid = solid; this.body.value = solid ? 1 : 0; this.shadow.visible = solid && !this.alongside; this.crest.material.depthWrite = solid; }
  /** `speed`: 0 stopped, 1 sea speed. The wake builds up and dies away with it. */
  tick(dt: number, speed: number) {
    this.way.value += (Math.min(1, speed * 1.4) - this.way.value) * Math.min(1, dt * 0.5);
    if (!still) { this.time.value = (this.time.value + dt) % 10000; this.drift.value = (this.drift.value + dt * speed * 9) % 4096; }
  }
}

const HAZE = new THREE.Color(0xeef4f8);
/** Colour seen through the haze: the further off, the paler. */
const pale = (hex: number, haze = 0.42) => new THREE.Color(hex).lerp(HAZE, haze);
const random = (seed: number) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const BOXES = [0x1d4e7a, 0xb7352c, 0x2f6f73, 0xe08b2c, 0xd9dcd8, 0x8d3b2d, 0x5b7f95];

export function createHarbour(): THREE.Group {
  const group = new THREE.Group(); group.name = 'Harbour';
  const batch = { box: [] as [THREE.Matrix4, THREE.Color][], cyl: [] as [THREE.Matrix4, THREE.Color][] }, hulls: THREE.BufferGeometry[] = [], rand = random(77);
  let frame = new THREE.Matrix4(), haze = 0.42;
  const ONE = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0);
  const box = (c: number, x: number, y: number, z: number, sx: number, sy: number, sz: number) => batch.box.push([new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), ONE, new THREE.Vector3(sx, sy, sz)).premultiply(frame), pale(c, haze)]);
  /** Square beam, or a round one, between two points. */
  const bar = (c: number, a: [number, number, number], b: [number, number, number], t: number, round = false) => {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), l = d.length();
    batch[round ? 'cyl' : 'box'].push([new THREE.Matrix4().compose(A.add(B).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(UP, d.normalize()), new THREE.Vector3(t, l, t)).premultiply(frame), pale(c, haze)]);
  };
  const at = (x: number, z: number, heading: number, fn: () => void, h = haze) => { const keep = frame, was = haze; frame = new THREE.Matrix4().makeRotationY(heading).setPosition(x, 0, z); haze = h; fn(); frame = keep; haze = was; };

  /** Plan of a hull, extruded: a square stern and a rounded bow at +x. */
  const hullOf = (L: number, B: number, y0: number, y1: number, color: number, flare = 1) => {
    const p = new THREE.Shape(), x = L / 2, b = B / 2 * flare, e = Math.min(L * 0.2, B * 1.3);
    p.moveTo(-x, -b * 0.86); p.lineTo(-x + B * 0.35, -b); p.lineTo(x - e, -b); p.quadraticCurveTo(x - e * 0.25, -b * 0.8, x, 0); p.quadraticCurveTo(x - e * 0.25, b * 0.8, x - e, b); p.lineTo(-x + B * 0.35, b); p.lineTo(-x, b * 0.86); p.closePath();
    const g = new THREE.ExtrudeGeometry(p, { depth: y1 - y0, bevelEnabled: false, curveSegments: 8 }).rotateX(-Math.PI / 2).translate(0, y0, 0).applyMatrix4(frame), n = g.attributes.position.count, c = pale(color, haze), a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) c.toArray(a, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); hulls.push(g);
  };
  const house = (x: number, y: number, B: number, decks: number, len = 13) => {
    for (let i = 0; i < decks; i++) { box(0xf2f4f3, x, y + i * 3 + 1.4, 0, len, 2.8, B * 0.72); box(0x2c3c48, x, y + i * 3 + 1.7, 0, len + 0.2, 0.9, B * 0.66); }
    const top = y + decks * 3; box(0xf2f4f3, x + 1, top + 1.5, 0, len * 0.7, 3, B * 0.98); box(0x22313c, x + 1.1, top + 2, 0, len * 0.72, 1.2, B * 0.96); bar(0xf2f4f3, [x, top + 3, 0], [x, top + 15, 0], 0.5); bar(0xf2f4f3, [x, top + 11, -3], [x, top + 11, 3], 0.35);
  };
  const containerShip = (L: number, B: number, color: number, tiers: number) => {
    const deck = T + 13; hullOf(L, B, T - 9, T + 1.2, 0x8a3a33, 0.97); hullOf(L, B, T + 1.2, deck, color);
    const hx = -L * 0.22; house(hx, deck, B, 9); box(color, hx - 17, deck + 12, 0, 9, 24, B * 0.3); bar(0x2b3236, [hx - 17, deck + 24, 0], [hx - 18, deck + 29, 0], 2, true);
    for (let x = -L / 2 + 14; x < L / 2 - 26; x += 14.2) if (Math.abs(x - hx + 5) > 19) for (let z = -B / 2 + 2.6; z < B / 2 - 1; z += 5.1) for (let k = 0, n = tiers - Math.floor(rand() * 2.4); k < n; k += 2) box(BOXES[Math.floor(rand() * BOXES.length)], x, deck + 1.6 + k * 2.6 + 2.6, z, 12.4, 5.1, 4.9);
    bar(0xf2f4f3, [L / 2 - 14, deck, 0], [L / 2 - 14, deck + 14, 0], 0.6);
  };
  const bulker = (L: number, B: number, color: number, cranes: boolean) => {
    const deck = T + 9; hullOf(L, B, T - 9, T + 2.4, 0x8a3a33, 0.98); hullOf(L, B, T + 2.4, deck, color); house(-L / 2 + 20, deck, B, 6, 11); box(color, -L / 2 + 8, deck + 8, 0, 6, 16, 7); box(0x7b4a40, 8, deck + 0.3, 0, L * 0.78, 0.6, B * 0.9);
    for (let i = 0; i < 6; i++) { const x = -L / 2 + 48 + i * (L - 78) / 6; if (cranes) { box(0x96564a, x, deck + 1.6, 0, (L - 78) / 6 - 8, 2.2, B * 0.6); if (i) { bar(0xe9c46a, [x - 14, deck, 0], [x - 14, deck + 15, 0], 2.4, true); bar(0xe9c46a, [x - 14, deck + 14, 0], [x + 10, deck + 20, 0], 1.2); } } }
    if (!cranes) { for (const z of [-2, 0, 2]) bar(0xb6644f, [-L / 2 + 34, deck + 2, z], [L / 2 - 26, deck + 2, z], 0.9, true); bar(0xb6644f, [4, deck + 2.5, -B * 0.4], [4, deck + 2.5, B * 0.4], 1, true); for (const z of [-7, 7]) bar(0xf2f4f3, [4, deck, z], [4, deck + 13, z], 1); }
  };
  const tug = (color: number) => { hullOf(30, 11, T - 4, T + 0.6, 0x8a3a33); hullOf(30, 11, T + 0.6, T + 3.4, color); box(0x23292d, 0, T + 3, 0, 27, 0.7, 11.4); box(0xf2f4f3, 2, T + 5, 0, 11, 3.4, 7); box(0xf2f4f3, 3, T + 8, 0, 6, 2.8, 5.4); box(0x22313c, 3, T + 8.4, 0, 6.2, 1.2, 5.6); bar(0xe4572e, [-3, T + 6, 2], [-3, T + 11, 2], 0.8, true); bar(0xe4572e, [-3, T + 6, -2], [-3, T + 11, -2], 0.8, true); bar(0xf2f4f3, [3, T + 9, 0], [3, T + 17, 0], 0.35); };

  /** Ship-to-shore gantry crane. z runs from the water (-) to the yard (+); its boom is down, or raised when idle. */
  const gantry = (x: number, z: number, color: number, raised: boolean) => at(x, z, 0, () => {
    const y = quay, h = 47, w = 9;
    for (const k of [-1, 1]) {
      for (const d of [-15, 15]) { bar(color, [k * w, y, d], [k * w, y + h, d], 2); box(0x3a444b, k * w, y + 0.9, d, 6, 1.8, 2.2); }
      bar(color, [k * w, y + 15, -15], [k * w, y + 15, 15], 1.7); bar(color, [k * w, y + 15, -15], [k * w, y + h, 15], 0.9); bar(color, [k * w, y + h, -15], [k * w * 0.35, y + 73, -11], 1.5); bar(color, [k * w * 0.35, y + 73, -11], [k * w, y + h, 15], 0.8);
      bar(color, [k * 3, y + h, -15], [k * 3, y + h, 34], 2);
      const tip: [number, number, number] = raised ? [k * 3, y + h + 52, -32] : [k * 3, y + h, -69]; bar(color, [k * 3, y + h, -15], tip, 1.8); bar(color, [k * 2.6, y + 73, -11], [k * 3, (y + h + tip[1]) / 2, (-15 + tip[2]) / 2], 0.5); bar(color, [k * 2.6, y + 73, -11], tip, 0.5); bar(color, [k * 2.6, y + 73, -11], [k * 3, y + h, 32], 0.5);
    }
    for (const d of [-15, 15]) { bar(color, [-w, y + h, d], [w, y + h, d], 1.9); bar(color, [-w, y + 15, d], [w, y + 15, d], 1.7); } bar(color, [-3, y + 73, -11], [3, y + 73, -11], 1.4);
    box(0xe8ecee, 0, y + h + 4, 20, 8, 6, 14); // machinery house
    if (!raised) { const t = -28 - rand() * 26; box(0x3a444b, 0, y + h - 1.6, t, 6.4, 1.8, 5); box(0xe8ecee, 2.6, y + h - 4, t + 4.5, 2.4, 2.8, 3); for (const k of [-1, 1]) bar(0x3a444b, [k * 2.6, y + h - 2, t], [k * 2.6, y + 27, t], 0.22); box(BOXES[Math.floor(rand() * 4)], 0, y + 25.5, t, 12.2, 2.6, 2.5); }
  });

  const shapes = { box: new THREE.BoxGeometry(1, 1, 1), cyl: new THREE.CylinderGeometry(0.5, 0.5, 1, 8) };
  /** Turn what was placed so far into a few draws. */
  const flush = (name = 'Terminal') => {
    const part = new THREE.Group(); part.name = name;
    for (const kind of ['box', 'cyl'] as const) {
      const m = new THREE.InstancedMesh(shapes[kind], new THREE.MeshStandardMaterial({ roughness: 0.9 }), batch[kind].length);
      batch[kind].forEach(([matrix, color], i) => { m.setMatrixAt(i, matrix); m.setColorAt(i, color); }); part.add(m); batch[kind] = [];
    }
    part.add(new THREE.Mesh(mergeGeometries(hulls)!, new THREE.MeshStandardMaterial({ roughness: 0.9, vertexColors: true }))); hulls.length = 0;
    for (const o of part.children) o.raycast = () => {};
    group.add(part);
  };

  // Container terminal on the starboard side, a good ship's length and more away
  const quay = T + 4, edge = 345, x0 = -230, x1 = 760;
  box(0xb9bfc0, (x0 + x1) / 2, (quay + T - 8) / 2, edge + 155, x1 - x0, quay - T + 8, 310); box(0x7e878b, (x0 + x1) / 2, quay - 1.4, edge - 0.5, x1 - x0, 1.6, 1); box(0xd9c46a, (x0 + x1) / 2, quay + 0.06, edge + 3, x1 - x0, 0.1, 0.6);
  for (let x = x0 + 10; x < x1; x += 22) box(0x23292d, x, T + 1.6, edge - 0.9, 2.2, 3.4, 1.8); // fenders
  for (const z of [edge + 5, edge + 35]) box(0x6f787c, (x0 + x1) / 2, quay + 0.08, z, x1 - x0, 0.14, 0.5); // crane rails
  [[-120, 1], [40, 0], [118, 0], [215, 0], [372, 1], [480, 0], [560, 0], [690, 1]].forEach(([x, up], i) => gantry(x, edge + 20, i % 3 === 2 ? 0xd8702f : 0x2f6fa3, !!up));
  for (let row = 0; row < 4; row++) for (let x = x0 + 40; x < x1 - 40; x += 13.4) { if (Math.floor((x - x0) / 13.4) % 9 === 0) continue; for (let l = 0; l < 3; l++) { const n = Math.floor(rand() * 5); if (n) box(BOXES[Math.floor(rand() * BOXES.length)], x, quay + n * 1.3, edge + 72 + row * 42 + l * 6.6, 12.2, n * 2.6, 6.2); } }
  for (const [x, row] of [[-60, 0], [150, 1], [330, 0], [430, 2], [610, 1]]) { const z = edge + 78 + row * 42; for (const k of [-6, 6]) { for (const d of [-13, 13]) bar(0xe0a53a, [x + k, quay, z + d], [x + k, quay + 21, z + d], 1.1); bar(0xe0a53a, [x + k, quay + 21, z - 13], [x + k, quay + 21, z + 13], 1.5); } box(0xe8ecee, x, quay + 19.5, z + 4, 9, 2, 4); }
  for (const [x, l] of [[-110, 120], [90, 150], [330, 110], [540, 160]]) { box(0xdfe5e7, x, quay + 7, edge + 276, l, 14, 44); box(0x7f929d, x, quay + 14.4, edge + 276, l + 2, 1, 46); for (let d = -l / 2 + 12; d < l / 2; d += 16) box(0x5d707b, x + d, quay + 3.6, edge + 253.8, 8, 7, 0.4); }
  for (let x = x0 + 60; x < x1; x += 125) for (const z of [edge + 58, edge + 238]) { bar(0xaab3b7, [x, quay, z], [x, quay + 36, z], 0.8, true); box(0xf5f3e4, x, quay + 36, z, 5, 1, 5); }

  at(125, edge - 27, 0, () => containerShip(300, 46, 0x2c5c4e, 7));
  at(545, edge - 21, 0, () => containerShip(190, 32, 0x7a2d2d, 5));
  // A tug on its way, and a ship at anchor
  at(-420, 210, 1.2, () => containerShip(210, 32, 0xb06a33, 5), 0.48);
  at(500, 150, 2.75, () => tug(0x1f5a7a)); at(-130, 165, 0.4, () => tug(0x9c3b2c));
  flush();

  // At anchor further out on the port side, where the quay is when the ship is in port
  at(860, -190, 2.5, () => bulker(230, 34, 0x2f3d46, true), 0.5); at(-330, -520, -0.35, () => bulker(260, 44, 0x24506e, false), 0.5); at(330, -700, 0.2, () => containerShip(280, 42, 0x35506b, 6), 0.52);
  flush('Roads');
  return toScene(group) as THREE.Group;
}
