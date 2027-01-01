// What a surface is like from close by: paint with brush marks and dents, wood with its grain, steel plates with their tread and seams,
// carpets, perforated ceilings, and the dirt that gathers near a floor. And what shines in it: the lamps of the room, and its walls.
// All of it is worked out in the shader, so it needs no pictures. Used by the light inside the ship (see indoor.ts).
import * as THREE from 'three';

/** What a material is made of. `body` is the shared material with a colour at each corner. */
export const KINDS = { plain: 0, body: 1, steel: 2, vinyl: 3, carpet: 4, ceiling: 5, oak: 6, tile: 7 } as const;
export type Kind = keyof typeof KINDS;
export const kindOf = (m: THREE.Material): number => KINDS[(m.userData.kind as Kind) in KINDS ? m.userData.kind as Kind : 'plain'];
/** Colours that are wood wherever they are used: [a door, a hand rail]. */
const rgb = (hex: number) => `vec3(${[hex >> 16, hex >> 8 & 255, hex & 255].map((v) => (v / 255).toFixed(4)).join()})`;

/** Before the light is worked out: `diffuseColor`, `roughnessFactor` and `normal` get their detail. Needs `vShip` and `vOwn`. */
export const finishHead = (kind: number) => /* glsl */`
uniform float uWear;
float hash3(vec3 p) { p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
// Smooth noise from 0 to 1, with its slope
vec4 noised(vec3 x) {
  vec3 i = floor(x), w = x - i, u = w * w * (3. - 2. * w), du = 6. * w * (1. - w);
  float a = hash3(i), b = hash3(i + vec3(1, 0, 0)), c = hash3(i + vec3(0, 1, 0)), d = hash3(i + vec3(1, 1, 0)), e = hash3(i + vec3(0, 0, 1)), f = hash3(i + vec3(1, 0, 1)), g = hash3(i + vec3(0, 1, 1)), h = hash3(i + 1.);
  float k1 = b - a, k2 = c - a, k3 = e - a, k4 = a - b - c + d, k5 = a - c - e + g, k6 = a - b - e + f, k7 = b + c + e + h - a - d - f - g;
  return vec4(a + k1 * u.x + k2 * u.y + k3 * u.z + k4 * u.x * u.y + k5 * u.y * u.z + k6 * u.z * u.x + k7 * u.x * u.y * u.z,
    du * vec3(k1 + k4 * u.y + k6 * u.z + k7 * u.y * u.z, k2 + k5 * u.z + k4 * u.x + k7 * u.z * u.x, k3 + k6 * u.x + k5 * u.y + k7 * u.x * u.y));
}
float noise3(vec3 x) { return noised(x).x; }
/** Nothing finer than a pixel is drawn: it would flicker. */
float seen(float size, float pixel) { return 1. - smoothstep(.25, .8, pixel / size); }
${kind === KINDS.steel ? /* glsl */`
// Raised bars in two directions, as on the plates of an engine room
float tread(vec2 q) { q /= .05; vec2 c = floor(q); q = fract(q) - .5; float s = mod(c.x + c.y, 2.) < .5 ? 1. : -1.; q = vec2(q.x + s * q.y, q.y - s * q.x) * .7071; return 1. - smoothstep(.55, 1., length(q / vec2(.5, .15))); }` : ''}`;

export const finishBody = (kind: number, door: number, rail: number) => /* glsl */`
{ vec3 up = inverseTransformDirection(normal, viewMatrix), slope = vec3(0.); vec3 p = vShip; float pixel = max(length(dFdx(p)), length(dFdy(p))) + 1e-5, high = above(p, up), flat_ = abs(up.y);
  float broad = noise3(p * .9) * .6 + noise3(p * 2.7 + 7.) * .4;
  ${kind === KINDS.body ? /* glsl */`
  if (vMetal.y < .1) {
    bool door = distance(vTint.rgb, ${rgb(door)}) < .01, rail = distance(vTint.rgb, ${rgb(rail)}) < .01;
    if (door || rail) {
      // Wood: long fibres, and wider bands of light and dark. The veneer of each door is another one
      vec3 q = door ? vec3(vOwn.x + vOwn.z * .3, vOwn.y, 0.) : vec3(vOwn.y + vOwn.x, vOwn.z + vOwn.x * .2, 3.); float own = door ? hash3(floor(vShip * .9) * 0. + vec3(floor(vShip.z), 2., 5.)) * 0. : 0.;
      float bend = noise3(vec3(q.x * 3., q.y * .7, 1. + own)) * .5, band = noise3(vec3((q.x + bend * .25) * 16., q.y * .55, 4.)), fibre = noise3(vec3(q.x * 210., q.y * 5., 9.)), pore = smoothstep(.72, .9, noise3(vec3(q.x * 420., q.y * 14., 2.)));
      float fine = seen(.006, pixel);
      diffuseColor.rgb *= mix(vec3(.70, .60, .50), vec3(1.16, 1.12, 1.06), band) * mix(1., .84 + .3 * fibre, fine) * (1. - .28 * pore * fine);
      roughnessFactor = .36 + .14 * fibre * fine; slope += (fibre - .5) * .05 * fine * vec3(up.z, 0., up.x);
    } else {
      float metal = smoothstep(.2, .5, vMetal.x);
      // Paint is never quite flat: small waves as of a roller, and plates that bulge a little between their frames
      vec4 peel = noised(p * 130.), wave = noised(p * 2.1);
      slope += peel.yzw * .035 * seen(.009, pixel) * (1. - metal) + wave.yzw * .010;
      float spots = noise3(p * 38.), run = noise3(vec3(p.x * 11., p.y * .55, p.z * 11.)), low = exp(-max(high, 0.) / .22);
      float dirt = uWear * (.10 + .22 * smoothstep(.45, .85, broad)) + uWear * (1. - flat_) * (.20 * smoothstep(.55, .9, run) + .42 * low * (.45 + .55 * spots)) + uWear * max(up.y, 0.) * .26 * smoothstep(.3, .8, broad);
      // Scratches and chips where things are knocked
      float chip = uWear * (1. - metal) * smoothstep(.80, .84, noise3(p * 21.) * .62 + noise3(p * 61.) * .38) * (.25 + .75 * exp(-max(high, 0.) / .9)) * seen(.02, pixel);
      diffuseColor.rgb *= mix(vec3(1.), vec3(.50, .45, .38), clamp(dirt, 0., .8)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.085, .075, .065), chip * .7);
      roughnessFactor = clamp(roughnessFactor * mix(.72, .9, uWear) + (broad - .5) * .22 + dirt * .35 + (spots - .5) * .06 * seen(.03, pixel), .12, 1.);
    }
  }` : kind === KINDS.steel ? /* glsl */`
  if (up.y > .5) {
    float e = .0025, k = seen(.03, pixel), t = tread(p.xz); slope += vec3(tread(p.xz + vec2(e, 0.)) - t, 0., tread(p.xz + vec2(0., e)) - t) * .42 * k;
    // Plates of three metres by one and a half, welded together
    vec2 s = abs(fract(p.xz / vec2(3., 1.5) + .5) - .5) * vec2(3., 1.5); float seam = (1. - smoothstep(.004, .008 + pixel, min(s.x, s.y))) * min(1., .012 / pixel), sheetNo = hash3(vec3(floor(p.xz / vec2(3., 1.5) + .5), 3.));
    float spots = noise3(p * 9.), worn = smoothstep(.50, .78, broad * .75 + spots * .25) * uWear, oil = smoothstep(.70, .76, noise3(p * .55 + 31.) * .8 + noise3(p * 3.1) * .2) * uWear;
    diffuseColor.rgb *= (.93 + .14 * sheetNo) * (1. - .55 * seam) * (1. - .10 * smoothstep(.4, .8, spots) * uWear);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.27, .28, .28), worn * (.14 + .6 * t * k)); diffuseColor.rgb *= 1. - .48 * oil;
    roughnessFactor = mix(.24 + .14 * spots, .12, oil * .85); slope += noised(p * 1.7).yzw * .012;
  }` : kind === KINDS.vinyl ? /* glsl */`
  { vec2 s = abs(fract(p.xz / 2. + .25) - .5) * 2.; float seam = 1. - smoothstep(.0015, .004 + pixel, s.x), scuff = smoothstep(.66, .8, noise3(vec3(p.x * 30., 0., p.z * 2.3)) * .6 + broad * .4) * uWear;
    diffuseColor.rgb *= (1. - .10 * seam) * (.96 + .08 * broad) * (1. - .2 * scuff); roughnessFactor = .20 + .13 * broad + .2 * scuff; slope += noised(p * 3.3).yzw * .0045 + noised(p * 70.).yzw * .008 * seen(.015, pixel); }` : kind === KINDS.carpet ? /* glsl */`
  { float pile = noise3(p * 330.), k = seen(.004, pixel); diffuseColor.rgb *= mix(1., .66 + .68 * pile, k) * (.93 + .14 * broad); roughnessFactor = 1.; }` : kind === KINDS.ceiling ? /* glsl */`
  { vec2 c = fract(p.xz / .016) - .5, s = abs(fract(p.xz / .6) - .5) * .6; float k = seen(.016, pixel), rim = step(.03, .3 - max(s.x, s.y)); diffuseColor.rgb *= 1. - mix(.12, .62 * (1. - smoothstep(.16, .24, length(c))), k) * rim; roughnessFactor = .55; slope += noised(p * 2.).yzw * .008; }` : kind === KINDS.oak ? /* glsl */`
  roughnessFactor = .26 + .18 * broad; slope += noised(vec3(p.x * 9., 0., p.z * 90.)).yzw * .008 * seen(.011, pixel);` : kind === KINDS.tile ? /* glsl */`
  roughnessFactor = .14 + .1 * broad; slope += noised(p * 5.).yzw * .012;` : ''}
  slope -= up * dot(slope, up); normal = normalize((viewMatrix * vec4(normalize(up - slope), 0.)).xyz);
}`;

/** What shines in the surface: each lamp of its room as a bright area, and the walls, the floor and the ceiling. */
export const shine = (most: number, head: number) => /* glsl */`
vec3 shine(vec3 p, vec3 n, vec3 v, float rough, vec3 f0) {
  if (roomId == 0) return vec3(0.);
  vec4 b = texelFetch(uRooms, ivec2(0, roomId), 0), c = texelFetch(uRooms, ivec2(1, roomId), 0), f = texelFetch(uRooms, ivec2(2, roomId), 0);
  const vec3 WARM = vec3(1., .955, .89), DIM = vec3(1., .9, .74), SKY = vec3(.93, .98, 1.06);
  float nv = clamp(dot(n, v), .02, 1.), a = max(rough * rough, .025), a2 = a * a; vec3 r = reflect(-v, n), sum = vec3(0.);
  for (int i = 0; i < ${most}; i++) {
    if (float(i) >= c.x) break;
    vec4 l = texelFetch(uRooms, ivec2(${head} + 2 * i, roomId), 0), s = texelFetch(uRooms, ivec2(${head + 1} + 2 * i, roomId), 0); vec3 at = vec3(l.x, roomBase + l.y, l.z), size = s.z < 1.5 ? vec3(s.x, 0., s.y) : vec3(s.x, .48, s.y), d = at - p;
    // The point of the lamp that is nearest to the mirrored line of sight
    float t = s.z < 1.5 ? d.y / (abs(r.y) < 1e-3 ? 1e-3 : r.y) : s.z < 2.5 ? d.x / (abs(r.x) < 1e-3 ? 1e-3 : r.x) : d.z / (abs(r.z) < 1e-3 ? 1e-3 : r.z); if (t <= 0.) t = length(d);
    d = clamp(p + r * min(t, 60.), at - size, at + size) - p; float dd = dot(d, d); vec3 L = d * inversesqrt(dd + 1e-5); float nl = dot(n, L); if (nl <= 0.) continue;
    float from = s.z < 1.5 ? max(L.y, 0.) : s.z < 2.5 ? max(-L.x * s.w, 0.) : max(-L.z * s.w, 0.); vec3 H = normalize(L + v), on = s.z < .5 ? uLevels.x * WARM : s.z < 1.5 ? uLevels.y * DIM : uLevels.z * SKY;
    float nh = clamp(dot(n, H), 0., 1.), q = nh * nh * (a2 - 1.) + 1., D = a2 / (3.1416 * q * q), G = .25 / mix(nl * nv * 2., nl + nv, a) * 2., fr = pow(1. - clamp(dot(v, H), 0., 1.), 5.);
    sum += on * (f0 + (max(vec3(1. - rough), f0) - f0) * fr) * min(l.w * .42 * smoothstep(0., .25, from) * nl * D * G / (dd + .5), 3.2);
  }
  // The room itself
  vec3 k = max((vec3(b.x, roomBase, b.z) - p) / r, (vec3(b.y, roomBase + c.y, b.w) - p) / r); float t = max(min(min(k.x, k.y), k.z), 0.); vec3 hit = p + r * t; float h = (hit.y - roomBase) / c.y;
  vec3 wall = k.y <= min(k.x, k.z) ? (r.y > 0. ? vec3(.72) : f.rgb * .7) : vec3(.66, .65, .62) * (.5 + .5 * smoothstep(-.1, .5, h)), all = c.z * uLevels.x * WARM + c.w * uLevels.y * DIM + f.a * uLevels.z * SKY;
  vec3 around = mix(wall, vec3(.45), smoothstep(.1, .7, rough)) * all * .55; vec4 e = rough * vec4(-1., -.0275, -.572, .022) + vec4(1., .0425, 1.04, -.04); float w = min(e.x * e.x, exp2(-9.28 * nv)) * e.x + e.y; vec2 ab = vec2(-1.04, 1.04) * w + e.zw;
  return sum + around * (f0 * ab.x + ab.y);
}`;
