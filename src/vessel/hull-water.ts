// The water round the ship, worked out as water: a sheet of small cells, thirty times a second, by the graphics card.
// Each cell is pulled level by its neighbours, so waves run over the sheet, bounce off the ship's side and pass through each other.
// The hull sets it going: the bow pushes it aside, the sides heave against the swell, and the propellers tear it up.
// The cells stay with the water while the ship sails over them, so foam stays where it was made. Metres and seconds.
import * as THREE from 'three';

/** Size of a cell, steps in a second, and how fast waves of this size run. */
const CELL = 1.25, DT = 1 / 30, RUN = 5;
/** Water behind the stern, before the stem and on both sides that is worked out. */
const ASTERN = 240, AHEAD = 40, WIDE = 200;
/** Foam is gone after about this time. */
const LASTS = 10;
/** Places along each side at which the swell is felt. */
const N = 128;

export class HullWater {
  private nx: number; private nz: number; private x0: number;
  private now: THREE.WebGLRenderTarget | null = null; private was: THREE.WebGLRenderTarget | null = null; private spare: THREE.WebGLRenderTarget | null = null;
  private scene = new THREE.Scene(); private camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); private solver: THREE.ShaderMaterial;
  private sea = new Float32Array(N * 2).fill(NaN); private heave = new Float32Array(N * 4); private felt: THREE.DataTexture; private since = 0;
  private half: Float32Array;
  private sailed = 0; private base = 0; private baseWas = 0; private due = 0; private speed = 0;
  /** For the shaders that draw the sea. `poolAt`: from a place on the ship to the sheet now and one step ago, the share of the newer one, and whether there is any. */
  readonly uniforms = { pool: { value: null as THREE.Texture | null }, poolWas: { value: null as THREE.Texture | null }, poolAt: { value: new THREE.Vector4(0, 0, 1, 0) } };
  /** GLSL: `poolOf(p)` gives height, rise and foam at a place on the ship. */
  readonly glsl: string;
  /** `from` and `to`: where the waterline starts and ends. `half`: its half-breadth. `at`: height of the sea at a place on it, as the ship feels it. `hullGlsl`: gives halfBreadth(s), front(a) and noise(p, scale). */
  constructor(private from: number, private to: number, half: (x: number) => number, private at: (x: number, z: number) => number, hullGlsl: string, shared: Record<string, THREE.IUniform>) {
    this.nx = Math.ceil((to - from + ASTERN + AHEAD) / CELL); this.nz = WIDE / CELL; this.x0 = from - ASTERN;
    const long = (this.nx * CELL).toFixed(2), x0 = this.x0.toFixed(2), stern = from.toFixed(2), stem = to.toFixed(2);
    this.half = new Float32Array(N).map((_, i) => half(from + i * (to - from) / (N - 1)));
    this.felt = new THREE.DataTexture(this.heave, N, 1, THREE.RGBAFormat, THREE.FloatType); this.felt.magFilter = this.felt.minFilter = THREE.NearestFilter;
    this.glsl = `uniform sampler2D pool, poolWas; uniform vec4 poolAt;
vec3 poolOf(vec2 p) {
  if (poolAt.w < .5) return vec3(0.); vec2 a = vec2((p.x - ${x0}) / ${long}, p.y / ${WIDE.toFixed(1)} + .5), e = min(a, 1. - a); if (e.x <= 0. || e.y <= 0.) return vec3(0.);
  return mix(textureLod(poolWas, vec2(a.x + poolAt.y, a.y), 0.).xyz, textureLod(pool, vec2(a.x + poolAt.x, a.y), 0.).xyz, poolAt.z) * smoothstep(0., .1, e.x) * smoothstep(0., .14, e.y);
}`;
    this.solver = new THREE.ShaderMaterial({
      depthTest: false, depthWrite: false, uniforms: { ...shared, old: { value: null }, felt: { value: this.felt }, moved: { value: 0 }, off0: { value: 0 }, knots: { value: 0 } },
      vertexShader: 'void main() { gl_Position = vec4(position.xy, 0., 1.); }',
      fragmentShader: `${hullGlsl}
uniform sampler2D old, felt; uniform int moved; uniform float off0, knots;
/** Long swellings fall back, so that the bow is followed by a row of waves: for this pull they are as long as those of a real ship, 2 pi v^2 / g. */
#define PULL (96.2 / max(knots * knots, 30.))
const ivec2 SIZE = ivec2(${this.nx}, ${this.nz});
vec2 placeOf(ivec2 i) { return vec2(${x0} + (float(i.x) + .5) * ${CELL} + off0, (float(i.y) + .5) * ${CELL} - ${(WIDE / 2).toFixed(1)}); }
/** Metres from the ship's side; less than none inside it. */
float offOf(vec2 p) {
  float s = ${stem} - p.x, z = abs(p.y); if (s < 0.) return length(vec2(s, z)); if (p.x < ${stern}) return length(vec2(${stern} - p.x, max(z - halfBreadth(s), 0.))); return z - halfBreadth(s);
}
vec4 cellOf(ivec2 i) { return texelFetch(old, clamp(i + ivec2(moved, 0), ivec2(0), SIZE - 1), 0); }
void main() {
  ivec2 i = ivec2(gl_FragCoord.xy), dx = ivec2(1, 0), dz = ivec2(0, 1); vec2 p = placeOf(i); float off = offOf(p), s = ${stem} - p.x, aft = ${stern} - p.x;
  vec4 c = cellOf(i), a = cellOf(i + dx), b = cellOf(i - dx), d = cellOf(i + dz), e = cellOf(i - dz); if (i.x + moved >= SIZE.x) c = vec4(0.);
  if (off < 0.) { gl_FragColor = vec4((a + b + d + e).xyz * .25, 1.); return; } // below the ship: only so that the edge is drawn smoothly
  // The side of the ship is a wall: water there is not pulled from that direction
  if (off < 3.) { if (offOf(placeOf(i + dx)) < 0.) a = c; if (offOf(placeOf(i - dx)) < 0.) b = c; if (offOf(placeOf(i + dz)) < 0.) d = c; if (offOf(placeOf(i - dz)) < 0.) e = c; }
  vec4 round_ = a + b + d + e - 4. * c; float h = c.x, v = c.y, f = c.z;
  v += ${DT.toFixed(6)} * (${(RUN * RUN / CELL / CELL).toFixed(3)} * round_.x - PULL * c.x - .12 * v) + .03 * round_.y;
  float by = exp(-off * off / 9.), gain = 0.;
  if (s > 0. && aft < 0.) {
    vec4 t = texelFetch(felt, ivec2(clamp((p.x - ${stern}) / ${(to - from).toFixed(2)} * ${(N - 1).toFixed(1)} + .5, 0., ${(N - 1).toFixed(1)}), 0), 0); float swell = p.y < 0. ? t.y : t.x;
    gain += 1.6 * swell * by * smoothstep(0., 30., s);
    gain += .34 * knots * (halfBreadth(s + 4.) - halfBreadth(s - 4.)) / 8. * by; // pushed aside by the bow, and drawn in again under the stern
  }
  vec2 q = vec2(p.x + drift, p.y); float wash = way * smoothstep(-2., 6., aft) * smoothstep(45., 20., aft) * smoothstep(26., 14., abs(p.y));
  if (wash > 0.) gain += wash * 3.6 * (noise(q * .3 + vec2(0., time * 1.3), .3) + noise(q * .16 - vec2(0., time * .9), .16) - 1.);
  h = clamp(h + ${DT.toFixed(6)} * (v + gain), -3., 3.); float climbs = (h - c.x) / ${DT.toFixed(6)};
  // Foam: where the water slams up the side or a wave is too steep, off the corners of the stern, and where the bow wave breaks
  float steep = length(vec2(a.x - b.x, d.x - e.x)) / ${(2 * CELL).toFixed(2)}, made = .9 * max(0., climbs - .55) * by + 1.2 * smoothstep(.2, .45, steep) + .05 * way * by;
  made += way * 1.5 * exp(-pow((abs(p.y) - halfBreadth(${(to - from).toFixed(2)})) / 2.5, 2.)) * smoothstep(0., 2., aft) * smoothstep(16., 6., aft);
  if (s > 0. && s < 170.) { float o = (off - front(s) * .8) / 3.5; made += way * 1.1 * exp(-s / 60.) * exp(-o * o) * smoothstep(.3, .7, noise(q * .12, .12)); }
  f = min(1.1, (f + .012 * round_.z) * ${Math.exp(-DT / LASTS).toFixed(6)} + ${DT.toFixed(6)} * made);
  // Waves that reach the rim of the sheet die out there instead of coming back
  vec2 rim = vec2(min(i, SIZE - 1 - i)); float calm = 1. - .12 * (1. - smoothstep(0., 16., min(rim.x, rim.y))); gl_FragColor = vec4(h * calm, v * calm, f, 1.);
}`
    });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); const sheet = new THREE.Mesh(g, this.solver); sheet.frustumCulled = false; this.scene.add(sheet);
  }
  /** Flat water without foam, as in port. */
  rest() { this.uniforms.poolAt.value.w = 0; this.due = 0; this.sea.fill(NaN); }
  /** Time goes on. The water itself is worked out by `solve`. Speed in m/s. */
  tick(dt: number, speed: number) { this.due = Math.min(this.due + dt / DT, 5); this.since += dt; this.speed = speed; }
  /** Works out the steps that are due. */
  solve(renderer: THREE.WebGLRenderer) {
    const { poolAt } = this.uniforms, u = this.solver.uniforms;
    if (this.due >= 1) {
      if (!this.now) { const type = renderer.extensions.has('OES_texture_float_linear') ? THREE.FloatType : THREE.HalfFloatType, sheet = () => new THREE.WebGLRenderTarget(this.nx, this.nz, { type, depthBuffer: false, magFilter: THREE.LinearFilter, minFilter: THREE.LinearFilter }); this.now = sheet(); this.was = sheet(); this.spare = sheet(); }
      const before = renderer.getRenderTarget(); if (!poolAt.value.w) { const ink = renderer.getClearColor(new THREE.Color()), alpha = renderer.getClearAlpha(); renderer.setClearColor(0, 0); for (const t of [this.now, this.was!, this.spare!]) { renderer.setRenderTarget(t); renderer.clear(); } renderer.setClearColor(ink, alpha); }
      this.feel();
      while (this.due >= 1) {
        this.due--; this.sailed += this.speed * DT; this.baseWas = this.base; this.base = Math.floor(this.sailed / CELL);
        u.old.value = this.now!.texture; u.moved.value = this.base - this.baseWas; u.off0.value = this.base * CELL - this.sailed; u.knots.value = this.speed;
        const into = this.spare!; renderer.setRenderTarget(into); renderer.render(this.scene, this.camera); this.spare = this.was; this.was = this.now; this.now = into;
      }
      renderer.setRenderTarget(before); this.uniforms.pool.value = this.now!.texture; this.uniforms.poolWas.value = this.was!.texture; poolAt.value.w = 1;
    }
    // Drawn between the last two steps, so that it glides at any number of pictures a second
    const at = this.sailed - (1 - this.due) * this.speed * DT, long = this.nx * CELL; poolAt.value.x = (at - this.base * CELL) / long; poolAt.value.y = (at - this.baseWas * CELL) / long; poolAt.value.z = this.due;
  }
  /** How fast the sea rises against the ship's side, place by place. */
  private feel() {
    const dt = Math.max(this.since, 1e-3); this.since = 0;
    for (let s = 0; s < 2; s++) for (let i = 0; i < N; i++) { const p = s * N + i, h = this.at(this.from + i * (this.to - this.from) / (N - 1), s ? -this.half[i] : this.half[i]); this.heave[i * 4 + s] = Number.isNaN(this.sea[p]) ? 0 : Math.max(-3, Math.min(3, (h - this.sea[p]) / dt)); this.sea[p] = h; }
    this.felt.needsUpdate = true;
  }
  /** For tests: height, rise and foam of every cell. */
  read(renderer: THREE.WebGLRenderer) { const out = new Float32Array(this.nx * this.nz * 4); if (this.now) renderer.readRenderTargetPixels(this.now, 0, 0, this.nx, this.nz, out); return { nx: this.nx, nz: this.nz, x0: this.x0, cell: CELL, out }; }
}
