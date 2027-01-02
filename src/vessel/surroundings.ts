// The water round the ship, which moves past it at true speed. What is further off is in open-sea.ts, and the port in long-beach.ts.
// Kept light: one mesh, moved by its shader. Metres.
import * as THREE from 'three';
import { dim, HAZE as HAZE_GLSL, HORIZON, still, LEVEL, level } from './open-sea';
import { BEAM, DRAUGHT, LENGTH } from './twin-island/frame';
import { hull, toScene } from './twin-island/ship';

/** Face of the quay on the port side, where the ship lies in port. */
export const QUAY_EDGE = -BEAM / 2 - 2.2;

const T = DRAUGHT, MID = LENGTH / 2;
const random = (seed: number) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
/** Way of the ship at full sea speed, m/s, which the size of its waves is measured by. */
const FULL = 9.5;
/** The water repeats after this many metres, so the count of metres sailed can start again without a jump. Every pattern below fits a whole number of times. */
const LAP = 8000;
/** Seconds in which most of a change of speed has reached the ship: it is heavy, and glides on. */
const GLIDE = 14;
/** The swell, which really lifts the water: direction it comes from, length and height in metres (from the middle), and how it bends sideways. */
const SWELLS: [x: number, z: number, length: number, height: number, bend: number][] = [[0.5, -0.87, 330, 2.9, 0.5], [0.94, -0.34, 142, 2.5, 0.9], [0.8, 0.6, 87, 1.7, 1], [0.99, 0.12, 53, 1.1, 1.1], [0.55, -0.84, 33, 0.64, 1.2], [0.72, 0.69, 20, 0.33, 1.3]];
/** Ripples on top of it, only painted: direction, length, slope, and their own speed in radians a second. */
const TRAINS: [number, number, number, number, number][] = [[-0.36, 0.93, 27, 0.045, 1], [0.6, -0.8, 15, 0.065, 1.35], [-0.95, -0.31, 8.3, 0.07, 1.8], [0.2, 0.98, 4.4, 0.06, 2.4], [0.77, -0.64, 2.1, 0.05, 3.3], [-0.7, -0.71, 1.2, 0.035, 4.2]];
/** Rings of the water from the ship to the horizon. They lie closer together near the ship. */
const ROWS = 240, POWER = 3;
/** Distance between two rings, `gap` metres from the hull. A swell that is too short for them is only painted there. */
const cellAt = (gap: number) => POWER * Math.max(gap, 1) ** (1 - 1 / POWER) * HORIZON ** (1 / POWER) / ROWS;
/** Share of the swell beside the hull, which shelters the water, and in port. */
const LEE = 0.5, HARBOUR = 0.05;
const smooth = (a: number, b: number, v: number) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Half-breadth of the waterline every 5 m abaft the stem, for the bow wave. */
const STEM = hull.xEnd(T), BOW_LINE = Array.from({ length: 32 }, (_, i) => Math.max(0, hull.halfBreadth(STEM - i * 5, T)));

/** A slice of the sea, from the ship's side to the horizon: its triangles, and points round it. */
interface Slice { from: number; count: number; rim: THREE.Vector3[] }
const SLICES = 32;
/** Rings from the ship's waterline out to a circle, so that no water is drawn inside the hull. */
function waterGeometry(radius: number, rows: number, power: number) {
  const a = hull.xStart(T), b = hull.xEnd(T), side: [number, number][] = [], n = 150;
  for (let i = 0; i <= n; i++) { const x = a + (b - a) * (0.5 - 0.5 * Math.cos(Math.PI * i / n)); side.push([x, Math.max(0, hull.halfBreadth(x, T) - 0.3)]); }
  const stern = side[0][1], edge: [number, number][] = [...side, ...side.slice(0, -1).reverse().map(([x, z]): [number, number] => [x, -z])];
  if (stern > 0.5) for (let i = 1; i < 8; i++) edge.push([a, -stern + 2 * stern * i / 8]);
  const pos: number[] = [], gap: number[] = [], idx: number[] = [], m = edge.length;
  for (let j = 0; j <= rows; j++) {
    const s = (j / rows) ** power;
    for (const [x, z] of edge) { const t = Math.atan2(z / 31, (x - MID) / MID); const dx = (MID + radius * Math.cos(t) - x) * s, dz = (radius * Math.sin(t) - z) * s; pos.push(x + dx, T, z + dz); gap.push(Math.hypot(dx, dz)); }
  }
  // Slice by slice round the ship, and twice round, so that any run of neighbouring slices can be drawn in one go
  const slices: Slice[] = [], wide = Math.ceil(m / SLICES); for (let k = 0; k < m; k += wide) { const from = idx.length, ring = [...new Set([0, 1, 2, 3, 4].map((s) => Math.min(k + Math.round(wide * s / 4), k + wide, m)))].map((i) => i % m); for (let j = 0; j < rows; j++) for (let i = k; i < Math.min(m, k + wide); i++) { const p = j * m + i, q = j * m + (i + 1) % m; idx.push(p, p + m, q, q, p + m, q + m); } slices.push({ from, count: idx.length - from, rim: ring.flatMap((i) => [0, rows * m].flatMap((r) => [-14, 14].map((h) => new THREE.Vector3(pos[(r + i) * 3], T + h, pos[(r + i) * 3 + 2])))) }); }
  const once = idx.length; for (let i = 0; i < once; i++) idx.push(idx[i]);
  const g = new THREE.BufferGeometry(); g.userData = { slices, once }; g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('gap', new THREE.Float32BufferAttribute(gap, 1)); g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(pos.length).map((_, i) => i % 3 === 1 ? 1 : 0), 3)); g.setIndex(idx); return g;
}

/** Water below the counter of the stern, which is out of the water when the stern goes up. It lies inside the ship's sides the rest of the time. */
function sternGeometry() {
  const a = hull.xStart(T), pos: number[] = [], idx: number[] = [], n = 20;
  for (let i = 0; i <= n; i++) { const x = a + 0.3 + 50 * i / n, h = Math.max(0, hull.halfBreadth(x, T) - 0.2); for (let j = 0; j <= 8; j++) pos.push(x, T, h * (j / 4 - 1)); }
  for (let i = 0; i < n; i++) for (let j = 0; j < 8; j++) { const p = i * 9 + j; idx.push(p, p + 1, p + 9, p + 1, p + 10, p + 9); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('gap', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3), 1)); g.setIndex(idx); return g;
}

/** The swell, for everything that floats: its height in metres, and its slope in x and z. `cell`: what is too fine for it is left out. */
const SWELL = `uniform vec2 roll[${SWELLS.length}]; uniform float port;
vec3 swellAt(vec2 p, float gap, float cell) {
  vec3 sum = vec3(0.);
  ${SWELLS.map(([x, z, len, high, bend], i) => `{ float k = ${(Math.PI * 2 / len).toFixed(6)}, w = ${(high * 1.58).toFixed(4)} * smoothstep(${(len * 0.45).toFixed(2)}, ${(len * 0.2).toFixed(2)}, cell); vec2 d = vec2(${x.toFixed(2)}, ${z.toFixed(2)}), e = vec2(-d.y, d.x);
    float side = dot(e, p) * k * .4 + roll[${i}].y, a = dot(d, p) * k + roll[${i}].x + ${bend.toFixed(2)} * sin(side), h = exp(sin(a) - 1.); sum += w * vec3(h - .466, h * cos(a) * k * (d + e * ${(bend * 0.4).toFixed(3)} * cos(side))); }`).join('\n  ')}
  return sum * mix(mix(${LEE.toFixed(2)}, 1., smoothstep(0., 90., gap)), ${HARBOUR.toFixed(2)}, port);
}
float cellAt(float gap) { return ${(POWER * HORIZON ** (1 / POWER) / ROWS).toFixed(5)} * pow(max(gap, 1.), ${(1 - 1 / POWER).toFixed(5)}); }`;

/** Shared by the water, the crest and the spray. `front`: how far the breaking edge stands off the hull, `a` metres abaft the stem. */
const COMMON = `uniform float time, body, drift, way, bowLine[32];
float hash(vec2 p) { p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
/** Smooth noise that repeats along the ship, scale times the lap. */
float noise(vec2 p, float scale) { vec2 i = floor(p), f = fract(p); f *= f * (3. - 2. * f); float n = floor(scale * ${LAP}. + .5), a = mod(i.x, n), b = mod(i.x + 1., n); return mix(mix(hash(vec2(a, i.y)), hash(vec2(b, i.y)), f.x), mix(hash(vec2(a, i.y + 1.)), hash(vec2(b, i.y + 1.)), f.x), f.y); }
float halfBreadth(float s) { float k = clamp(s / 5., 0., 30.99); int i = int(k); return mix(bowLine[i], bowLine[i + 1], fract(k)); }
float front(float a) { return 7.5 + a * .19; }
/** Height of the bow wave at a point of the sea, in metres: heaped against the stem, then a crest that rolls away and sinks. */
float lift(vec2 p) {
  float s = ${STEM.toFixed(2)} - p.x, a = max(s, 0.), off = s > 0. ? abs(p.y) - halfBreadth(s) : length(vec2(s, p.y));
  vec2 q = vec2(p.x + drift, p.y); float in_ = front(a) + (noise(q * .2, .2) - .5) * (3. + a * .06) + (noise(q * .75 + vec2(0., time * .7), .75) - .5) * 2.2 - off; if (in_ < 0.) return 0.;
  float w = 4.2 + a * .05, roll = smoothstep(0., w, in_) * exp(-max(in_ - w, 0.) / w), heap = smoothstep(0., 8., in_);
  return way * 3.6 * exp(-a / 50.) * smoothstep(175., 130., a) * mix(roll, heap, exp(-a / 16.)) * (.62 + .5 * noise(q * .33 + time * .25, .33) + .26 * noise(q * 1.1 - time * .5, 1.1));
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
      ${SWELL}
      uniform float pixels; attribute vec4 seed; varying float vA;
      void main() {
        float rate = .45 + .4 * seed.y, turn = time * rate + seed.x * 17., t = fract(turn), age = t / rate, k = floor(turn), side = seed.w < .5 ? -1. : 1.;
        float r1 = hash(vec2(k, seed.x * 91.)), r2 = hash(vec2(seed.y * 57., k)), r3 = hash(vec2(k * 1.7, seed.z * 33.)), mist = step(.8, seed.z);
        float s = -3. + 62. * r1 * r1, a = max(s, 0.), burst = smoothstep(.3, .75, noise(vec2(s * .12 + side * 9., time * .8), 1.)), power = way * exp(-a / 38.) * (.35 + .65 * burst);
        vec2 p = vec2(${STEM.toFixed(2)} - s, side * (halfBreadth(a) + (s < 0. ? 1. + 3. * r2 : front(a) * (.25 + .6 * r2)))); float h = lift(p);
        float up = (4. + 8. * r3) * power * mix(1., .7, mist), out_ = (1. + 4. * r2) * power, y = h + up * age - mix(4.9, 2.2, mist) * age * age;
        vec3 at = vec3(p.x - 3.5 * age * way + (s < 6. ? 2.5 * power * age : 0.), ${T.toFixed(1)} + y + swellAt(p, 4., 0.).x, p.y + side * out_ * age);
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
  /** How far the ship has sailed, in metres, and how much foam there is (0 stopped, 1 sea speed). */
  private drift = { value: 0 };
  private way = { value: 0 };
  /** 1 in port, where the haze is that of the map. */
  private port = { value: 0 };
  /** Where each ripple and each swell is. */
  private phase = { value: TRAINS.map(() => new THREE.Vector2()) };
  private roll = { value: SWELLS.map(() => new THREE.Vector2()) };
  /** Speed of the ship through the water, m/s. It follows the engines slowly. */
  speed = 0;
  /** Metres sailed since the ship put to sea. */
  sailed = 0;
  private settled = false;
  /** No water is drawn beyond this line on the port side. */
  private edge = { value: -1e5 };
  private crest: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private surface: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  constructor() {
    const geometry = waterGeometry(HORIZON, ROWS, POWER), uniforms = { port: this.port, dim, level, phase: this.phase, roll: this.roll, time: this.time, body: this.body, drift: this.drift, way: this.way, edge: this.edge, bowLine: { value: BOW_LINE } };
    /** `raised`: the crest, lifted out of the flat sea and fading into it at its edges. */
    const sea = (raised: boolean) => new THREE.ShaderMaterial({
      defines: raised ? { RAISED: 1 } : {},
      transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms,
      vertexShader: `${COMMON}
        ${SWELL}
        uniform mat4 level; attribute float gap; varying vec3 vRise; varying float vGap; varying vec3 vP; varying vec3 vW;
        void main() { vGap = gap; vec3 p = position; p.y += swellAt(p.xz, gap, cellAt(gap)).x;
          vRise = vec3(0.);
          #ifdef RAISED
            float h = lift(p.xz); vRise = vec3((lift(p.xz + vec2(.7, 0.)) - h) / .7, h, (lift(p.xz + vec2(0., .7)) - h) / .7); p.y += h;
          #endif
          vP = p; vec4 w = modelMatrix * vec4(p, 1.); vW = (level * w).xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      // The slope of the crossing wave trains, worked out per pixel; trains too fine for the distance fade out, so nothing shimmers
      fragmentShader: `${COMMON}
        ${SWELL}
        ${HAZE_GLSL}
        ${LEVEL}
        uniform float edge; uniform vec2 phase[${TRAINS.length}]; float churn = 1.; varying vec3 vRise; varying float vGap; varying vec3 vP; varying vec3 vW;
        vec2 slope = vec2(0.); float crest = 0., bend = 0.;
        void train(vec2 d, float len, float amp, vec2 at, float px) { float w = amp * smoothstep(len * .5, len * .14, px); if (w <= 0.) return; float k = 6.2831853 / len, a = dot(d, vP.xz) * k + at.x + bend * (.5 + 1.9 * fract(len * .618)) + .6 * sin(dot(vec2(-d.y, d.x), vP.xz) * k * .7 + at.y); slope += d * cos(a) * w; crest += sin(a) * w; }
        /** Round bubbles, one to a cell, that grow and burst. */
        float bubbles(vec2 p, float px, float scale) { vec2 i = floor(p), f = fract(p) - .5; i.x = mod(i.x, floor(scale * ${LAP}. + .5)); float h = hash(i), life = fract(h * 7. + time * .35), r = (.12 + .26 * h) * life; vec2 o = (vec2(hash(i + 7.1), hash(i + 3.7)) - .5) * .4; float d = length(f - o); return (smoothstep(r + px, r, d) - .55 * smoothstep(r * .78 + px, r * .78, d)) * (1. - life * life) * step(.35, h); }
        /** The bow wave: a breaking crest that wraps round the stem and peels away from the hull on both sides, ragged in front, with torn foam and darker water behind it. */
        float bowWave(float px) {
          float s = ${STEM.toFixed(2)} - vP.x, a = max(s, 0.), z = abs(vP.z); if (s < -14. || s > 260.) return 0.;
          float off = s > 0. ? z - halfBreadth(s) : length(vec2(s, z)); if (off > 60.) return 0.;
          vec2 q = vec2(vP.x + drift, vP.z); float fine = smoothstep(1.4, .3, px);
          float edge = (noise(q * .2, .2) - .5) * (3. + a * .06) + (noise(q * .75 + vec2(0., time * .7), .75) - .5) * 2.2 + (noise(q * 2.3 - time * .9, 2.3) - .5) * fine;
          edge += (noise(q * 6. + time, 6.) - .5) * 1.1 * fine;
          float in_ = front(a) + edge - off, width = 5. + a * .05; if (in_ < 0.) return 0.;
          float body_ = smoothstep(0., 1.6, in_) * exp(-max(in_ - width, 0.) / width) * exp(-a / 110.);
          // Two layers of ridged noise make the threads and holes of torn foam
          vec2 r = q + vec2(noise(q * .5 + time * .3, .5), noise(q * .5 + 7. - time * .3, .5)) * 1.6;
          float threads = 1. - abs(2. * noise(r * .62, .62) - 1.), small = 1. - abs(2. * noise(r * 1.7 + 3., 1.7) - 1.), froth = noise(r * 5.5 - time * .8, 5.5) * .6 + noise(r * 12. + time, 12.) * .4, t = mix(threads, threads * .42 + small * .33 + froth * .25, fine);
          churn = mix(.92, .25 + .55 * froth + .35 * small + .4 * body_, fine);
          return smoothstep(.98 - body_ * .95, 1.22 - body_ * .72, t) * min(1., body_ * 2.2);
        }
        /** White water: along the sides, off the bow, and churned up behind the propellers. */
        float wake(float px) {
          float z = abs(vP.z), aft = clamp((392. - vP.x) / 392., 0., 1.), f = 0.;
          if (vP.x > 2.) f = exp(-vGap / mix(1.6, 5.5, aft)) * .7 * smoothstep(4., 70., ${STEM.toFixed(2)} - vP.x);
          float s = 6. - vP.x; if (s > 0.) { float w = 21. + s * .07; f = max(f, (.35 + .65 * exp(-pow((z - 10.4) / (5. + s * .03), 2.))) * smoothstep(w, w * .7, z) * exp(-s / 420.) * smoothstep(0., 6., s)); f = max(f, .5 * exp(-pow((z - 27. - s * .2) / (3. + s * .02), 2.)) * exp(-s / 300.)); }
          if (f < .02) return 0.;
          vec2 q = vec2(vP.x + drift, vP.z); float n = .55 * noise(q * vec2(.16, .3), .16) + .3 * noise(q * vec2(.5, .8) + 5., .5) + .15 * noise(q * 1.9, 1.9);
          float lace = smoothstep(.62 - f * .5, .86 - f * .3, n + f * .16);
          return clamp(lace * min(f * 1.6, 1.) + .9 * f * (bubbles(q * .9, px * .9, .9) + bubbles(q * 2.1 + 9., px * 2.1, 2.1) * .8) * smoothstep(1.2, .2, px), 0., 1.) * way;
        }
        void main() {
          float px = length(fwidth(vP.xz)); if (vP.z < edge && abs(vP.x - 190.) < 420.) discard;
          float gust = noise(vec2(vP.x + drift, vP.z) * .0045, .0045), slick = 0.; bend = 9. * noise(vec2(vP.x + drift, vP.z) * .012, .012) + 3.5 * noise(vec2(vP.x + drift, vP.z) * .045 + 5., .045); // so that the crests are not ruler-straight
          ${TRAINS.map(([x, z, len, amp], i) => `train(vec2(${x.toFixed(2)}, ${z.toFixed(2)}), ${len.toFixed(1)}, ${amp.toFixed(3)}, phase[${i}], px);`).join(' ')}
          slope *= .65 + .7 * gust;
          vec3 wave = swellAt(vP.xz, vGap, px * 1.6); slope += wave.yz;
          // White horses: where a steep crest tips over, in patches that come and go with the gusts
          float horses = 0.; { vec2 q = vec2(vP.x + drift, vP.z); float steep = smoothstep(2.35, 4.1, wave.x + gust * .9 + 2.6 * (noise(q * .09 + vec2(0., time * .1), .09) - .5)); if (steep > 0. && port < .5) {
            vec2 r = q + vec2(noise(q * .5 + time * .2, .5), noise(q * .5 + 7., .5)) * 2.2; float threads = 1. - abs(2. * noise(r * .4, .4) - 1.), small = 1. - abs(2. * noise(r * 1.5 + 3., 1.5) - 1.);
            horses = steep * mix(.3, smoothstep(1.02 - .5 * steep, 1.16 - .36 * steep, mix(threads, small, .4)), smoothstep(4., .8, px)) * .8; } }
          // The smoothed track that a big ship leaves for kilometres
          { float s = 4. - vP.x; if (s > 0. && s < 9000.) { slick = way * smoothstep(0., 60., s) * exp(-s / 2100.) * smoothstep(34. + s * .035, 16. + s * .02, abs(vP.z)); slope *= 1. - .6 * slick; } }
          // The smooth waves that run out from the bow at a narrow angle, beyond the foam
          { float s = ${STEM.toFixed(2)} - vP.x, d = abs(vP.z) - halfBreadth(max(s, 0.)) - 7. - s * .2; if (s > 0. && s < 900.) { float w = .13 * way * smoothstep(0., 40., s) * exp(-s / 330.) * exp(-pow(d / (9. + s * .05), 2.)) * smoothstep(6., 2., px), k = d * .55; slope += normalize(vec2(.2, sign(vP.z))) * cos(k) * w; crest += sin(k) * w; } }
          #ifdef RAISED
            if (vRise.y < .02) discard; slope += vRise.xz;
          #endif
          vec3 n = normalize(vec3(-slope.x, 1., -slope.y)), v = normalize(calmEye() - vW); float up = sign(v.y); v.y = abs(v.y);
          float f = pow(1. - max(dot(n, v), 0.), 4.);
          vec3 sun = normalize(vec3(35., 62., -40.)), h = normalize(sun + v);
          vec3 c = mix(vec3(.02, .13, .30), vec3(.10, .34, .56), clamp(.28 + crest * 1.7 + gust * .2 + wave.x * .13 - dot(wave.yz, vec2(.49, -.56)) * 1.5, 0., 1.)); c += vec3(.01, .07, .075) * smoothstep(.9, 3.6, wave.x); // light shines through the crests
          c = mix(c, vec3(.27, .50, .68), slick * .5);
          c = mix(c, vec3(.62, .77, .90), f * .8) + (up > 0. ? .42 * (.35 + .65 * noise(vec2(vP.x + drift, vP.z) * .11 + time * .15, .11)) * pow(max(dot(n, h), 0.), 260.) : 0.);
          float fade = 1.;
          
          float foam = wake(px), bow = bowWave(px) * way; c = mix(c, vec3(.95, .98, 1.), foam); c = mix(c, mix(vec3(.50, .74, .82), vec3(.98, 1., 1.), clamp(churn, 0., 1.)), bow); foam = max(foam, bow); c = mix(c, vec3(.93, .97, .99), horses); foam = max(foam, horses);
          #ifdef RAISED
            c *= mix(vec3(1.), mix(vec3(.74, .86, .93), vec3(1.06), clamp(dot(normalize(vec3(-vRise.x, 1., -vRise.z)), sun) * 1.25, 0., 1.)), foam); // light and shade on the heaped foam
          #endif
          float off_ = length(calmEye() - vW) * 4., mist = port > .5 ? portHaze(off_, vP.xz) : hazeAt(off_); c = dimmed(mix(c, HAZE, mist));
          float a = mix(.4, .95, body) + crest * .5 + f * .4 + foam * .7;
          #ifdef RAISED
            fade *= smoothstep(.02, .4, vRise.y);
          #endif
          gl_FragColor = vec4(c, mix(clamp(a, .12, .98), 1., mist) * fade);
        }`
    });
    const surface = this.surface = new THREE.Mesh(geometry, sea(false));
    this.crest = new THREE.Mesh(crestGeometry(), sea(true)); this.crest.name = 'BowWave'; this.crest.renderOrder = -85; this.crest.frustumCulled = false; this.crest.raycast = () => {};
    surface.name = 'Water'; surface.renderOrder = -100; surface.frustumCulled = false; surface.raycast = () => {};
    // It lies on the same waves, a little nearer to the eye
    const shade = new THREE.ShadowMaterial({ color: 0x12303f, opacity: 0.2, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -40 });
    shade.onBeforeCompile = (q) => { Object.assign(q.uniforms, { roll: this.roll, port: this.port }); q.vertexShader = q.vertexShader.replace('#include <common>', `#include <common>\n${SWELL}\nattribute float gap;`).replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed.y += swellAt(position.xz, gap, cellAt(gap)).x;'); };
    this.shadow = new THREE.Mesh(geometry, shade);
    this.shadow.receiveShadow = true; this.shadow.visible = false; this.shadow.renderOrder = -90; this.shadow.raycast = () => {}; this.shadow.frustumCulled = false;
    this.stern = new THREE.Mesh(sternGeometry(), surface.material); this.stern.name = 'SternWater'; this.stern.renderOrder = -100; this.stern.frustumCulled = false; this.stern.visible = false; this.stern.raycast = () => {};
    this.group.add(surface, this.stern, this.shadow, this.crest, createSpray(uniforms)); toScene(this.group);
  }
  private clip = new THREE.Matrix4();
  /** Draw only the slices of the sea in front of the camera. */
  lookFrom(camera: THREE.Camera) {
    const g = this.surface.geometry, { slices, once } = g.userData as { slices: Slice[]; once: number }, e = this.clip.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).multiply(this.surface.matrixWorld).elements, n = slices.length;
    // A slice is out of view when all of it lies beyond one side of the picture, or behind the eye
    const seen = slices.map(({ rim }) => { let out = 31; for (const { x, y, z } of rim) { const w = e[3] * x + e[7] * y + e[11] * z + e[15], u = e[0] * x + e[4] * y + e[8] * z + e[12], v = e[1] * x + e[5] * y + e[9] * z + e[13]; out &= Number(u < -w) | Number(u > w) << 1 | Number(v < -w) << 2 | Number(v > w) << 3 | Number(w < 0) << 4; if (!out) return true; } return false; });
    let gap = 0, after = 0; for (let i = 0; i < n; i++) { let k = 0; while (k < n && !seen[(i + k) % n]) k++; if (k > gap) { gap = k; after = (i + k) % n; } }
    if (!gap) { g.setDrawRange(0, once); return; } if (gap === n) { g.setDrawRange(0, 0); return; } const to = after + n - gap - 1, last = slices[to % n]; g.setDrawRange(slices[after].from, last.from + last.count + (to >= n ? once : 0) - slices[after].from);
  }
  /** Only for somebody who looks at the painted ship from outside. */
  readonly stern: THREE.Mesh;
  private solid = false;
  private cut = false;
  /** Alongside the quay, on the port side, or in open water. */
  setAlongside(on: boolean) { this.port.value = on ? 1 : 0; this.settled = false; this.solidify(); }
  /** Near waves hide the ones behind them, except where one should see through the water. */
  private solidify() { this.surface.material.depthWrite = this.solid && !this.cut && !this.port.value; }
  /** Height of the swell in metres at a place in ship metres, as the water is drawn there. */
  heightAt(x: number, z: number, lee = true) {
    const gap = Math.hypot(Math.max(0, Math.abs(x - MID) - MID), Math.max(0, Math.abs(z) - BEAM / 2)), cell = cellAt(gap); let h = 0;
    SWELLS.forEach(([dx, dz, len, high, bend], i) => { const k = Math.PI * 2 / len, { x: a, y: b } = this.roll.value[i]; h += high * 1.58 * smooth(len * 0.45, len * 0.2, cell) * (Math.exp(Math.sin((dx * x + dz * z) * k + a + bend * Math.sin((dx * z - dz * x) * k * 0.4 + b)) - 1) - 0.466); });
    const open = lee ? LEE + (1 - LEE) * smooth(0, 90, gap) : 1; return h * (open + (HARBOUR - open) * this.port.value);
  }
  /** The X-ray look: no water is drawn behind the quay, so that one can see under it. */
  setCut(on: boolean) { this.edge.value = on ? QUAY_EDGE : -1e5; this.cut = on; this.shadow.visible = this.solid && !on; this.solidify(); }
  /** Fuller water round the painted ship; thinner round the translucent one, where machinery lies below the waterline. */
  setSolid(solid: boolean) { this.solid = solid; this.body.value = solid ? 1 : 0; this.shadow.visible = solid && !this.cut; this.crest.material.depthWrite = solid; this.solidify(); }
  /** `target`: speed that the engines give the ship, m/s. One metre sailed moves the water one metre aft. */
  tick(dt: number, target: number) {
    this.speed = this.settled && !still ? this.speed + (target - this.speed) * (1 - Math.exp(-dt / GLIDE)) : target; if (this.speed < 0.02) this.speed = 0;
    const way = Math.min(1, this.speed / FULL * 1.4); this.way.value = this.settled ? this.way.value + (way - this.way.value) * Math.min(1, dt * 0.5) : way; this.settled = true;
    if (still) return;
    const t = this.time.value += dt; this.sailed += this.speed * dt; this.drift.value = this.sailed % LAP;
    // The phases are worked out here, in double precision, and only what is left over from whole waves is sent on
    const turn = (a: number) => a % (Math.PI * 2);
    TRAINS.forEach(([x, z, len, , own], i) => { const k = Math.PI * 2 / len; this.phase.value[i].set(turn(x * k * this.sailed + t * own), turn(-z * k * 0.7 * this.sailed + t * 0.31)); });
// Long waves run faster than short ones, as they do on deep water
    SWELLS.forEach(([x, z, len], i) => { const k = Math.PI * 2 / len; this.roll.value[i].set(turn(x * k * this.sailed + t * Math.sqrt(9.81 * k)), turn(-z * k * 0.4 * this.sailed + t * 0.05 * (i + 1))); });
  }
}
