// Shipbuilding kit: batches thousands of parts into a few instanced meshes, and gives every
// material a solid look and a translucent look so one toggle switches the whole ship consistently.
import * as THREE from 'three';
import type { PartName } from '../walk-parts';
import { reeferLead } from './reefer-power';
import { COLOR, HULL_ORANGE, RUST_RED } from './brand';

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
export interface Openings { holes: [number, number, number, number][]; tunnels: [number, number, number][]; window: [number, number, number, number];
  /** Hatches in the deck, below their covers: [x0, x1, half width]. */ hatches: [number, number, number][] }
/**
 * Paint that has been to sea, worked out per pixel from the place on the hull, so it needs no texture: plates of slightly different tone
 * with weld seams between them, sun-faded patches, runs below the deck edge, grime at the waterline, specks of rust and a matte grain.
 */
const WORN = {
  head: `float hullHash(vec2 p) { p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
    float hullNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f *= f * (3. - 2. * f); return mix(mix(hullHash(i), hullHash(i + vec2(1., 0.)), f.x), mix(hullHash(i + vec2(0., 1.)), hullHash(i + 1.), f.x), f.y); }
    float hullCloud(vec2 p) { return .5 * hullNoise(p) + .3 * hullNoise(p * 2.3 + 17.) + .2 * hullNoise(p * 5.1 + 41.); }
    float hullWear, hullSeam;
  `,
  color: `
    { vec2 h = vec2(vHull.x + vHull.z + 200., vHull.y); float px = max(fwidth(h.x), fwidth(h.y)), near = smoothstep(.5, .08, px), mid = smoothstep(2.5, .5, px);
      float row = floor(h.y / 3.6), across = h.x / 17. + hullHash(vec2(row, 5.)); vec2 plate = vec2(floor(across), row);
      vec2 d = vec2(min(fract(across), 1. - fract(across)) * 17., min(fract(h.y / 3.6), 1. - fract(h.y / 3.6)) * 3.6);
      hullSeam = max(smoothstep(.03 + px * .7, .008, d.y), .6 * smoothstep(.03 + px * .7, .008, d.x)) * smoothstep(.9, .1, px) * (.45 + .55 * hullNoise(h * .4));
      float cloud = hullCloud(h * vec2(.045, .12)), patchy = hullCloud(h * vec2(.35, .6) + 9.), grain = mix(.5, hullNoise(h * 9.) * .5 + hullNoise(h * 23.) * .5, near);
      float runs = smoothstep(.52, .86, hullNoise(vec2(h.x * 1.15, h.y * .07)) * .65 + hullNoise(vec2(h.x * 3.7, h.y * .13 + 5.)) * .35) * mix(.35, 1., smoothstep(20., 33., h.y)) * mid;
      float grime = smoothstep(4.5, 0., abs(h.y - 16.) - .4) * (.4 + .6 * patchy), rust = smoothstep(.70, .82, hullCloud(h * vec2(1.7, 1.1) + 60.)) * smoothstep(.45, .7, hullNoise(h * 5.3)) * mid;
      vec3 c = diffuseColor.rgb; float grey = dot(c, vec3(.3, .55, .15));
      c *= .85 + .32 * cloud + .16 * (patchy - .5) + .16 * (grain - .5) + .09 * (hullHash(plate + 3.) - .5);
      c = mix(c, vec3(grey) * 1.25 + c * .25, .26 * smoothstep(.45, .75, cloud));
      c = mix(c, c * vec3(.58, .50, .47), .42 * runs); c = mix(c, c * vec3(.62, .58, .56), .5 * grime); c = mix(c, vec3(.17, .055, .025), .5 * rust); c *= 1. - .2 * hullSeam;
      diffuseColor.rgb = c; hullWear = clamp(.5 * grain + .5 * patchy + .3 * rust, 0., 1.); }
  `,
  rough: `
    roughnessFactor = clamp(.74 + .24 * (hullWear - .4) + .1 * hullSeam, .6, 1.);
  `,
  // Plates are never quite flat between their frames
  normal: `
    { vec2 h = vec2(vHull.x + vHull.z + 200., vHull.y); float e = .35, a = hullNoise(h * vec2(.5, .7)); vec2 g = vec2(hullNoise((h + vec2(e, 0.)) * vec2(.5, .7)) - a, hullNoise((h + vec2(0., e)) * vec2(.5, .7)) - a) / e;
      normal = normalize(normal - mat3(viewMatrix) * vec3(g.x, g.y, 0.) * .05); }
  `
};
/** The hold that is open to one side: [x0, x1, side, 1], or four zeros. */
type HoldCut = { value: THREE.Vector4 };
/** Drops the ship's side beside the open hold, down to the double bottom. */
const HOLD_TEST = (at: string) => `if (holdCut.w > .5 && ${at}.x > holdCut.x && ${at}.x < holdCut.y && ${at}.z * holdCut.z > 0. && ${at}.y > 2.) discard;`;
function besideHold(m: THREE.Material, hold: HoldCut) {
  m.onBeforeCompile = (s) => {
    s.uniforms.holdCut = hold; s.vertexShader = `varying vec3 vBeside;\n${s.vertexShader}`.replace('void main() {', 'void main() { vBeside = position;');
    s.fragmentShader = `varying vec3 vBeside; uniform vec4 holdCut;\n${s.fragmentShader}`.replace('void main() {', `void main() { ${HOLD_TEST('vBeside')}`);
  };
  m.customProgramCacheKey = () => 'beside-hold'; return m;
}
/** Cut the openings out of a hull material: the plating is dropped where a hole is, so edges are exact whatever the mesh. */
function pierce(m: THREE.Material, o: Openings, side: { value: number }, hold: HoldCut, what: 'topsides' | 'under' | 'tunnel') {
  const n = (v: number) => v.toFixed(3), [wx, wy, hw, hh] = o.window;
  const holes = [...o.holes.map(([x, y, z, r]) => `distance(vec3(vHull.xy, abs(vHull.z)), vec3(${n(x)}, ${n(y)}, ${n(z)})) < ${n(r)}`), ...o.tunnels.map(([x, y, r]) => `distance(vHull.xy, vec2(${n(x)}, ${n(y)})) < ${n(r)}`)].join(' || ');
  const edge = `length(max(abs(vHull.xy - vec2(${n(wx)}, ${n(wy)})) - vec2(${n(hw - 1.5)}, ${n(hh - 1.5)}), 0.)) - 1.5`;
  const test = what === 'tunnel' ? `if (cutSide != 0. && vHull.y > ${n(o.tunnels[0][1])}) discard;`
    : `if (${holes}) discard; float cutEdge = cutSide * vHull.z > 0. ? ${edge} : 1.; if (cutEdge < 0.) discard; ${HOLD_TEST('vHull')}`;
  const patch = (s: { vertexShader: string; fragmentShader: string; uniforms: Record<string, THREE.IUniform> }) => {
    s.uniforms.cutSide = side; s.uniforms.holdCut = hold;
    s.vertexShader = `varying vec3 vHull;\n${s.vertexShader}`.replace('void main() {', 'void main() { vHull = position;');
    s.fragmentShader = `varying vec3 vHull; uniform float cutSide; uniform vec4 holdCut;\n${s.fragmentShader}`.replace('void main() {', `void main() { ${test}`);
    if (what !== 'tunnel' && !(m instanceof THREE.ShaderMaterial)) s.fragmentShader = s.fragmentShader.replace('void main() {', `${WORN.head}void main() {`).replace('#include <color_fragment>', `#include <color_fragment>${WORN.color}`).replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>${WORN.rough}`).replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>${WORN.normal}`);
    // Painted edge round the cutaway, and pale primer inside the shell
    if (what === 'under') s.fragmentShader = s.fragmentShader.replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nif (!gl_FrontFacing) diffuseColor.rgb = vec3(.12, .14, .15); if (cutEdge < .16) diffuseColor.rgb = vec3(.9, .24, .06);');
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
export function canvasTexture(w: number, h: number, draw: Draw, srgb = true) {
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

/** Machinery end of a refrigerated container: condenser fan, grille, controller and its cable. */
const refrigerationUnit = () => canvasTexture(256, 272, (g) => {
  const w = 128, h = 136; g.translate(2 * w, 0); g.scale(-2, 2); // the fan to starboard, as on the four detailed containers
  g.fillStyle = '#eef0f1'; g.fillRect(0, 0, w, h); g.strokeStyle = '#8a9299'; g.lineWidth = 5; g.strokeRect(2, 2, w - 4, h - 4);
  g.fillStyle = '#c9ced2'; g.fillRect(12, 8, w - 24, 34); g.fillStyle = '#6e7880'; for (let i = 0; i < 2; i++) g.fillRect(20 + i * 48, 14, 40, 22); // evaporator covers
  g.fillStyle = '#30383e'; g.fillRect(12, 48, 70, 62); g.fillStyle = '#11161a'; g.beginPath(); g.arc(47, 79, 27, 0, 7); g.fill();
  g.strokeStyle = '#8f9aa1'; g.lineWidth = 2; for (const r of [9, 17, 25]) { g.beginPath(); g.arc(47, 79, r, 0, 7); g.stroke(); } g.lineWidth = 5; for (let i = 0; i < 5; i++) { const a = i * 1.257; g.beginPath(); g.moveTo(47, 79); g.lineTo(47 + Math.cos(a) * 21, 79 + Math.sin(a) * 21); g.stroke(); }
  g.fillStyle = '#dfe3e5'; g.fillRect(88, 48, 30, 40); g.fillStyle = '#1b6ef3'; g.fillRect(92, 53, 22, 10); g.fillStyle = '#10a37f'; g.fillRect(93, 69, 7, 7);
  g.fillStyle = '#565f66'; g.fillRect(12, 115, w - 24, 12);
});

type Look = [solid: THREE.Material | null, glass: THREE.Material | null];
/** Claude orange topsides, rust red underbody, forest green decks, cream houses (see brand.ts). Each entry is [solid look, translucent look]. */
function makeMaterials() {
  // The see-through ship is light grey all over, so that only the machines inside have colour
  const line = 0x9aa5ab, glass = 0xd3d9dc;
  return {
    topsides: [paint(HULL_ORANGE, 0.42, 0.05, { side: THREE.DoubleSide }), xray(glass, 0.07, 0.3)],
    under: [paint(RUST_RED, 0.62, 0.05, { side: THREE.DoubleSide }), xray(glass, 0.07, 0.3)],
    stripe: [paint(COLOR.cream, 0.5), xray(glass, 0.12, 0.3)],
    deck: [paint(0x07503d, 0.85), xray(glass, 0.02, 0.06)],
    platform: [null, xray(line, 0.1, 0.06)],
    house: [paint(COLOR.white, 0.5), xray(glass, 0.03, 0.09)],
    accent: [paint(COLOR.blue, 0.5), xray(glass, 0.16, 0.2)],
    green: [paint(COLOR.green, 0.5), xray(glass, 0.16, 0.2)],
    clay: [paint(COLOR.terracotta, 0.5), xray(glass, 0.16, 0.2)],
    window: [paint(0x14222c, 0.12, 0.4), xray(line, 0.08, 0.08)],
    steel: [paint(0x8e979c, 0.6, 0.2), xray(line, 0.04, 0.12)],
    dark: [paint(COLOR.charcoal, 0.65, 0.2), xray(line, 0.16, 0.25)],
    rail: [paint(0xe4e8e8, 0.6), xray(line, 0.07, 0)],
    hatch: [paint(COLOR.slate, 0.75), xray(glass, 0.015, 0.04)],
    boat: [paint(COLOR.rust, 0.45), xray(glass, 0.2, 0.4)],
    shaft: [paint(0xc79a4b, 0.28, 0.85), paint(0xc79a4b, 0.28, 0.85)],
    box: [paint(0xffffff, 0.7, 0.05, { map: corrugation() }), null],
    reeferEnd: [paint(0xffffff, 0.6, 0.05, { map: refrigerationUnit() }), null],
    socket: [paint(0xb8281f, 0.46), null],
    lead: [paint(0xd8bc58, 0.58, 0), null],
    reeferGhost: [null, xray(glass, 0.04, 0.12)],
    boxGhost: [null, xray(glass, 0.02, 0.1)],
    holdGhost: [null, xray(glass, 0.012, 0.05)],
    // Inside a cargo hold. Its sides are seen from inside only
    holdSide: [paint(0xa9b3b0, 0.8), null],
    holdWall: [paint(0x98a4a2, 0.8, 0, { side: THREE.DoubleSide }), null],
    holdRib: [paint(0x87938f, 0.8), null],
    guide: [paint(0xd9a441, 0.6, 0.1), null],
    bulkhead: [null, xray(line, 0.12, 0.08)],
    inner: [null, xray(line, 0.03, 0.08)],
    watertight: [null, xray(glass, 0.2, 0.4)],
    tunnel: [paint(0x7c8a90, 0.6, 0.1, { side: THREE.DoubleSide }), xray(line, 0.05, 0.2)],
    // Same in both looks: small things worth seeing in either
    gear: [paint(0xd5dadc, 0.45, 0.3), paint(0xd5dadc, 0.45, 0.3)],
    zinc: [paint(0xb9c0c2, 0.5, 0.4), xray(line, 0.12, 0.2)],
    door: [paint(0xc9d0d2, 0.5), xray(line, 0.05, 0.05)],
    teak: [paint(0x9a6b41, 0.7), xray(glass, 0.06, 0.08)],
    wood: [paint(0xb07a45, 0.8), paint(0xb07a45, 0.8)],
    rope: [paint(0xd8cba2, 0.9), paint(0xd8cba2, 0.9)],
    screen: [paint(0xbfdbe6, 0.08, 0, { transparent: true, opacity: 0.3, depthWrite: false }), xray(line, 0.05, 0.05)],
    bore: [paint(0x07090a, 1), xray(line, 0.2, 0.1)],
    lamp: [paint(0xfff6dd, 0.4, 0, { emissive: 0xfff0c8, emissiveIntensity: 0.5 }), xray(glass, 0.14, 0.2)],
    redLight: [paint(0xe01b1b, 0.3, 0, { emissive: 0xe01b1b, emissiveIntensity: 0.9 }), paint(0xe01b1b, 0.3, 0, { emissive: 0xe01b1b, emissiveIntensity: 0.9 })],
    greenLight: [paint(0x0fae5a, 0.3, 0, { emissive: 0x0fae5a, emissiveIntensity: 0.9 }), paint(0x0fae5a, 0.3, 0, { emissive: 0x0fae5a, emissiveIntensity: 0.9 })],
    room: [paint(0x566268, 0.85, 0, { side: THREE.DoubleSide }), null]
  } satisfies Record<string, Look>;
}
export type Paint = keyof ReturnType<typeof makeMaterials>;
const lineMat = (color: number, opacity: number) => new THREE.LineBasicMaterial({ color, transparent: true, opacity, depthWrite: false });

const UNIT = {
  box: new THREE.BoxGeometry(1, 1, 1),
  cyl: new THREE.CylinderGeometry(1, 1, 1, 14),
  /** For rails, rungs and wires: too thin for more sides or end caps to show. */
  rod: new THREE.CylinderGeometry(1, 1, 1, 6, 1, true),
  ball: new THREE.SphereGeometry(1, 20, 14),
  /** Lifebuoy of 0.75 m, in metres. */
  ring: new THREE.TorusGeometry(0.3, 0.075, 7, 20),
  /** Cable from a reefer socket to its container, in metres from the socket. */
  lead: reeferLead()
};
const EDGES = new THREE.EdgesGeometry(UNIT.box).attributes.position;
const UP = new THREE.Vector3(0, 1, 0);

/** Things of one kind in sets along the ship, so that those behind the eye need not be drawn. Few or simple ones stay together. */
function alongShip<T extends { m: THREE.Matrix4 }>(items: T[], triangles: number, always: boolean): T[][] {
  if (!always && items.length * triangles < 4000) return [items]; const sets = new Map<string, T[]>(), size = always ? 20 : 40;
  for (const it of items) { const e = it.m.elements, half = (Math.abs(e[0]) + Math.abs(e[4]) + Math.abs(e[8])) * (triangles === 12 ? 0.5 : 1), key = half > size / 2 ? 'long' : String(Math.floor(e[12] / size)); if (!sets.has(key)) sets.set(key, []); sets.get(key)!.push(it); }
  return [...sets.values()];
}
type Kind = keyof typeof UNIT;
type V3 = [number, number, number];
interface BoxOptions { edge?: boolean; color?: number; tiltZ?: number; rotY?: number }
interface PartLook { solid: THREE.Material | null; glass: THREE.Material | null; shadow: boolean; order: number; receive?: boolean; cutaway?: boolean }

/** Parts of the ship that come off together: the roof of the wheelhouse with all that stands on it, simple shapes that make way for
 * detailed models when the bridge is shown, and what is only seen once the roof is off. While somebody walks through the ship, the doors to
 * the bridge wings, part of its floor, the walls and slabs of the house and the closed engine casing make way for doors that open and for
 * rooms, and the two `walk-` layers take their place. A cargo hold has three layers: what is in it, its hatch covers, and the containers on top. */
/** `plain`: shapes that make way for detailed ones, `near`, while somebody walks. */
export type Layer = '' | 'plain' | 'near' | 'bridge-top' | 'bridge-walls' | 'bridge-simple' | 'bridge-room' | 'stores' | 'wing-doors' | 'bridge-floor' | 'house-walls' | 'house-slab' | 'casing-walls' | 'walk-slab' | 'walk-casing' | `hold-${number}` | `on-hold-${number}` | `hatch-${number}`;
/** Where the deck is open below the engine casing and the covered stairs: to the passages, the steering gear, the escape trunk, the bow thrusters and cargo hold 3. As [x0, x1, z0, z1]. */
const DECK_HOLES = [[82.04, 108.96, -16.96, 16.96], [262.75, 268.15, 24.4, 26], [262.75, 268.15, -26, -24.4], [7.6, 13.3, -1.01, 1.01], [75.6, 81.3, 21.3, 23.3], [365.45, 367.05, -0.65, 4.75], [258.3, 262.25, 6.55, 8.57], [262.67, 268.37, -1.01, 1.01], [380.45, 386.15, -1.01, 1.01]];
/** Seen from close by, painted steel has welds, a grain and faint stains. `on` is 1 while somebody walks there. The deck also opens over the engine room. */
export function plated(m: THREE.Material, on: { value: number }, kind: 'wall' | 'deck', hatches: Openings['hatches'] = []) {
  const cut = hatches.map(([a, b, z]) => `(vPlate.x > ${a.toFixed(2)} && vPlate.x < ${b.toFixed(2)} && abs(vPlate.z) < ${z.toFixed(2)})`).join(' || ');
  const test = DECK_HOLES.map(([a, b, c, d]) => `(vPlate.x > ${a.toFixed(2)} && vPlate.x < ${b.toFixed(2)} && vPlate.z > ${c.toFixed(2)} && vPlate.z < ${d.toFixed(2)})`).join(' || ');
  m.onBeforeCompile = (s) => {
    s.uniforms.walkOn = on; s.vertexShader = `varying vec3 vPlate;\n${s.vertexShader}`.replace('#include <begin_vertex>', `#include <begin_vertex>
      vPlate = transformed;
      #ifdef USE_INSTANCING
        vPlate = (instanceMatrix * vec4(transformed, 1.)).xyz;
      #endif`);
    s.fragmentShader = `varying vec3 vPlate; uniform float walkOn;
      float weld(float v, float every, float w) { float d = abs(fract(v / every + .5) - .5) * every, f = fwidth(v) + 1e-5; return (1. - smoothstep(w, w + f, d)) * min(1., 2. * w / f); }
      float spot(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      float cloud(vec2 p) { vec2 i = floor(p), f = fract(p); f *= f * (3. - 2. * f); return mix(mix(spot(i), spot(i + vec2(1., 0.)), f.x), mix(spot(i + vec2(0., 1.)), spot(i + vec2(1.)), f.x), f.y); }
      ${s.fragmentShader}`.replace('#include <color_fragment>', `#include <color_fragment>
      ${cut ? `if (${cut}) discard;` : ''}
      if (walkOn > .5) { ${kind === 'deck' ? `if (${test}) discard;` : ''}
        vec3 pn = abs(normalize(cross(dFdx(vPlate), dFdy(vPlate)))); vec2 at = pn.y > .7 ? vPlate.xz : pn.x > pn.z ? vPlate.zy : vPlate.xy; float near = 1. - smoothstep(.002, .012, fwidth(at.x) + fwidth(at.y));
        ${kind === 'deck' ? `float mark = max(weld(at.x, 6., .012), weld(at.y, 2.6, .012)); diffuseColor.rgb *= 1. + .22 * (cloud(at * .35) - .5) + .16 * (cloud(at * 2.3) - .5) + .5 * near * (spot(floor(at * 160.)) - .5) - .3 * mark;`
          : `float mark = pn.y > .7 ? max(weld(at.x, 3.2, .008), weld(at.y, 2.4, .008)) : max(weld(at.x + 1.1, 3.2, .008), weld(at.y - .7, 2., .008)); diffuseColor.rgb *= .64 * (1. + .07 * (cloud(at * vec2(.6, .3)) - .5) + .05 * (cloud(at * vec2(5., .4)) - .5) + .03 * near * (spot(floor(at * 260.)) - .5) - .3 * mark);`} }`);
  };
  m.customProgramCacheKey = () => `plated-${kind}`;
}

/** A container on deck, in metres from the stern, keel and centreline; `y` is its middle. */
export interface Slot { x: number; y: number; z: number; bay: number; row: number; tier: number; color: number }

export class Ship {
  readonly group = new THREE.Group();
  /** Every ordinary container on deck. A crane can take one off and put it back. */
  readonly slots: Slot[] = [];
  private aboard = new Map<Slot, { mesh?: THREE.InstancedMesh; index: number; item: { m: THREE.Matrix4 } }>();
  /** A container that `showSlot` can take away. */
  stow(slot: Slot, sx: number, sy: number, sz: number) { this.box('box', slot.x, slot.y, slot.z, sx, sy, sz, { color: slot.color }); this.slots.push(slot); this.aboard.set(slot, { index: 0, item: this.batches.get(`${this.layer}|box:box`)!.items.at(-1)! }); }
  showSlot(slot: Slot, on: boolean) { const { mesh, index, item } = this.aboard.get(slot)!; mesh!.setMatrixAt(index, on ? item.m : new THREE.Matrix4().makeScale(0, 0, 0)); mesh!.instanceMatrix.needsUpdate = true; for (const o of this.group.children) if (o.userData.lifted) (o as THREE.InstancedMesh).instanceMatrix.needsUpdate = true; }
  private mats = makeMaterials();
  private cutSide = { value: 0 };
  private holdCut: HoldCut = { value: new THREE.Vector4() };
  private walkOn = { value: 0 };
  private look: 'solid' | 'glass' = 'solid';
  constructor(openings?: Openings) {
    plated(this.mats.deck[0]!, this.walkOn, 'deck', openings?.hatches); besideHold(this.mats.stripe[0], this.holdCut); plated(this.mats.house[0]!, this.walkOn, 'wall'); if (openings) { for (const key of ['topsides', 'under'] as const) for (const m of this.mats[key]) pierce(m, openings, this.cutSide, this.holdCut, key); for (const m of this.mats.tunnel) pierce(m, openings, this.cutSide, this.holdCut, 'tunnel'); }
  }
  private batches = new Map<string, { kind: Kind; key: Paint; layer: Layer; items: { m: THREE.Matrix4; color?: number; deck: number }[] }>();
  private edgePts = new Map<string, { layer: Layer; deck: number; pts: number[] }>();
  private layer: Layer = '';
  private hidden = new Set<Layer>(['near', 'bridge-room', 'walk-slab', 'walk-casing', ...Array.from({ length: 9 }, (_, i): Layer => `hold-${i + 1}`)]);
  /** Deck of the forward house that parts made now belong to: 1 to 8, 9 for the bridge, 0 for the rest of the ship. */
  deck = 0;
  private house = { below: 99, from: 99, lift: 0, shown: false };
  /** Parts made in `fn` can be hidden or lifted together. */
  in(layer: Layer, fn: () => void) { const keep = [this.layer, this.deck] as const; this.layer = layer; if (layer.startsWith('bridge') || layer === 'wing-doors') this.deck = 9; fn(); [this.layer, this.deck] = keep; }
  /** What is drawn in detail for somebody who walks there (see walk-near.ts). */
  readonly fine = { rails: [] as [V3, V3, number][], stairs: [] as { a: V3; b: V3; width: number; color: number }[], parts: [] as { name: PartName; color: number; at: V3; x: V3; scale?: V3 }[], boxes: [] as { color: number; at: V3; size: V3 }[], grates: [] as { x0: number; x1: number; z0: number; z1: number; y: number; holes: number[][] }[] };
  private colorOf(key: Paint) { return (this.mats[key][0] as THREE.MeshStandardMaterial).color.getHex(); }
  private inFrame([x, y, z]: V3): V3 { return new THREE.Vector3(x, y, z).applyMatrix4(this.frame).toArray(); }
  /** Parts made in `fn` are replaced while somebody walks. False if they belong to another layer and stay. */
  plain(fn: () => void): boolean { const own = this.layer === ''; if (own) this.in('plain', fn); else fn(); return own || this.layer === 'plain'; }
  detail(name: PartName, key: Paint, at: V3, x: V3, scale?: V3) { this.fine.parts.push({ name, color: this.colorOf(key), at: this.inFrame(at), x, scale }); }
  /** A bar that is only there from close by. */
  trim(key: Paint, at: V3, size: V3) { this.fine.boxes.push({ color: this.colorOf(key), at: this.inFrame(at), size }); }
  stairs(key: Paint, a: V3, b: V3, width: number, draw: () => void) { if (this.plain(draw)) this.fine.stairs.push({ a: this.inFrame(a), b: this.inFrame(b), width, color: this.colorOf(key) }); }
  addNear(meshes: THREE.Mesh[]) { this.in('near', () => { for (const m of meshes) { m.raycast = () => {}; m.userData = { look: { solid: m.material as THREE.Material, glass: this.mats.rail[1], shadow: !m.userData.reach, order: 0 } satisfies PartLook, layer: this.layer, deck: 0, reach: m.userData.reach }; this.group.add(m); } }); this.nearby = true; this.swap(); this.refresh(); }
  private nearby = false;
  /** Rails, stairs and small parts are drawn in detail only round `x`, where somebody walks, and plainly further off. `null`: nobody walks. */
  lookFrom(x: number | null) {
    for (const o of this.group.children) {
      if (x === null) delete o.userData.off; else if (o instanceof THREE.Mesh) { const g = o.geometry as THREE.BufferGeometry, b = o instanceof THREE.InstancedMesh ? o.boundingBox : g.boundingBox; o.userData.off = b ? Math.max(b.min.x - x, x - b.max.x, 0) : 50; }
      const layer = o.userData.layer; if (layer !== 'near' && layer !== 'plain') continue; if (!o.userData.span) { const m = o as THREE.InstancedMesh, b = m.isInstancedMesh ? (m.boundingBox ?? (m.computeBoundingBox(), m.boundingBox!)) : (m.geometry.boundingBox ?? (m.geometry.computeBoundingBox(), m.geometry.boundingBox!)); o.userData.span = [b.min.x, b.max.x]; }
      const span = o.userData.span as [number, number], off = x === null ? 0 : Math.max(span[0] - x, x - span[1], 0); o.layers.mask = Number(x === null || !this.nearby || (layer === 'near' ? off < (o.userData.reach ?? 42) /* metres from which a part is drawn */ : off > 24));
    }
  }
  private swap() { this.setLayer('near', this.nearby && this.walkOn.value > 0); }
  /** Show or hide a layer, or lift it by some metres. */
  setLayer(layer: Layer, shown: boolean, lift = 0) {
    for (const o of this.group.children) if (o.userData.layer === layer) o.position.y = lift;
    if (shown === !this.hidden.has(layer)) return;
    if (shown) this.hidden.delete(layer); else this.hidden.add(layer); this.refresh();
  }
  /** Show the closed house only below deck `below`. What lies above `from` hangs `lift` metres higher, or is gone when `lift` is null. */
  setHouse(below: number, from: number, lift: number | null) {
    const moved = from !== this.house.from; this.house = { below, from, lift: lift ?? 0, shown: lift !== null };
    if (moved) for (const o of this.group.children.filter((c) => c.userData.lifted)) { this.group.remove(o); if (o instanceof THREE.InstancedMesh) o.dispose(); }
    for (const o of [...this.group.children]) {
      const cuts = o.userData.cuts as number[] | undefined; if (!cuts || o.userData.lifted) { if (o.userData.lifted) o.position.y = this.house.lift; else if (moved && from > 9 && o.userData.deck) o.position.y = 0; continue; }
      const im = o as THREE.InstancedMesh; im.count = cuts[Math.min(below, 10)];
      if (!moved || from > 9 || cuts[from] === cuts[10]) continue;
      // The upper decks as a second set, on the same numbers
      const up = new THREE.InstancedMesh(im.geometry, im.material, 0); up.instanceMatrix = new THREE.InstancedBufferAttribute((im.instanceMatrix.array as Float32Array).subarray(cuts[from] * 16), 16); up.count = cuts[10] - cuts[from];
      if (im.instanceColor) up.instanceColor = new THREE.InstancedBufferAttribute((im.instanceColor.array as Float32Array).subarray(cuts[from] * 3), 3);
      up.frustumCulled = false; up.raycast = () => {}; up.userData = { look: im.userData.look, layer: im.userData.layer, lifted: true }; up.position.y = this.house.lift; this.group.add(up);
    }
    this.refresh();
  }
  private inHouse(o: THREE.Object3D) { const { below, from, shown, lift } = this.house; if (o.userData.lifted) return shown; const deck = o.userData.deck as number; if (!deck) return true; if (from > 9) return deck < below; const up = deck >= from; o.position.y = up ? lift : 0; return up ? shown : deck < below; }
  private opened = '';
  /** Decks of the house whose painted walls make way for real ones, with windows and doors; and whether the deck is open over the engine room. */
  openDecks(list: number[], deck: boolean) {
    this.walkOn.value = Number(deck); this.swap(); if (list.join() === this.opened) return; this.opened = list.join(); const none = new THREE.Matrix4().makeScale(0, 0, 0), m = new THREE.Matrix4();
    for (const o of this.group.children) {
      const cuts = o.userData.cuts as number[] | undefined; if (o.userData.layer !== 'house-walls' || !cuts || !(o instanceof THREE.InstancedMesh)) continue; const whole = (o.userData.whole ??= (o.instanceMatrix.array as Float32Array).slice()) as Float32Array;
      for (let d = 1; d <= 9; d++) for (let i = cuts[d]; i < (cuts[d + 1] ?? o.instanceMatrix.count); i++) o.setMatrixAt(i, list.includes(d) ? none : m.fromArray(whole, i * 16)); o.instanceMatrix.needsUpdate = true;
    }
  }
  /** Current local frame, for parts built around their own origin. */
  private frame = new THREE.Matrix4();
  within(matrix: THREE.Matrix4, fn: () => void) { const keep = this.frame.clone(); this.frame.multiply(matrix); fn(); this.frame.copy(keep); }
  private put(kind: Kind, key: Paint, p: THREE.Vector3, q: THREE.Quaternion, s: THREE.Vector3, color?: number) {
    const id = `${this.layer}|${kind}:${key}`;
    let batch = this.batches.get(id);
    if (!batch) this.batches.set(id, batch = { kind, key, layer: this.layer, items: [] });
    const m = new THREE.Matrix4().compose(p, q, s).premultiply(this.frame);
    batch.items.push({ m, color, deck: this.deck });
    return m;
  }
  // Box by centre and size. edge: draw its outline in the translucent view.
  box(key: Paint, x: number, y: number, z: number, sx: number, sy: number, sz: number, { edge = false, color, tiltZ = 0, rotY = 0 }: BoxOptions = {}) {
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rotY, tiltZ));
    const m = this.put('box', key, new THREE.Vector3(x, y, z), q, new THREE.Vector3(sx, sy, sz), color);
    if (edge) { const v = new THREE.Vector3(), key = `${this.layer}|${this.deck}`; if (!this.edgePts.has(key)) this.edgePts.set(key, { layer: this.layer, deck: this.deck, pts: [] }); const { pts } = this.edgePts.get(key)!; for (let i = 0; i < EDGES.count; i++) { v.fromBufferAttribute(EDGES, i).applyMatrix4(m); pts.push(v.x, v.y, v.z); } }
  }
  // Box by its extents, standing on y0.
  block(key: Paint, x0: number, x1: number, y0: number, y1: number, w: number, opt?: BoxOptions) { this.box(key, (x0 + x1) / 2, (y0 + y1) / 2, 0, x1 - x0, y1 - y0, w, opt); }
  tube(key: Paint, a: V3, b: V3, r: number) {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), l = d.length();
    this.put(r < 0.07 ? 'rod' : 'cyl', key, A.add(B).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(UP, d.normalize()), new THREE.Vector3(r, l, r));
  }
  /** Flat bar from a to b, `h` high and `t` thick. */
  beam(key: Paint, a: V3, b: V3, h: number, t: number) {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), X = B.clone().sub(A), l = X.length(); X.normalize();
    const Z = X.clone().cross(UP).normalize(), Y = Z.clone().cross(X);
    this.put('box', key, A.add(B).multiplyScalar(0.5), new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, Z)), new THREE.Vector3(l, h, t));
  }
  ball(key: Paint, x: number, y: number, z: number, rx: number, ry = rx, rz = rx) { this.put('ball', key, new THREE.Vector3(x, y, z), new THREE.Quaternion(), new THREE.Vector3(rx, ry, rz)); }
  /** Lifebuoy, facing along z or turned about the vertical. */
  ring(key: Paint, x: number, y: number, z: number, turn: number) { this.put('ring', key, new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(UP, turn), new THREE.Vector3(1, 1, 1)); }
  lead(x: number, y: number, z: number) { this.put('lead', 'lead', new THREE.Vector3(x, y, z), new THREE.Quaternion(), new THREE.Vector3(1, 1, 1)); }
  mesh(paintOrLook: Paint | Look, geometry: THREE.BufferGeometry, { shadow = true, order = 0, receive = true, cutaway = false } = {}) {
    const [solid, glass]: Look = typeof paintOrLook === 'string' ? this.mats[paintOrLook] as Look : paintOrLook;
    const m = new THREE.Mesh(geometry, (solid ?? glass)!);
    m.userData.look = { solid, glass, shadow, order, receive, cutaway } satisfies PartLook; m.userData.layer = this.layer; m.userData.deck = this.deck;
    this.group.add(m); return m;
  }
  /** Line work shown only in the translucent view. */
  lines(geometry: THREE.BufferGeometry, opacity: number, color = 0x87939a) {
    const l = new THREE.LineSegments(geometry, lineMat(color, opacity));
    l.userData.look = 'glass'; l.renderOrder = 6; l.raycast = () => {}; this.group.add(l); return l;
  }
  /** Three-bar rail along a path of [x, y, z] points. `far`: nobody comes near it. */
  rail(pts: V3[], h = 1.15, step = 2.4, key: Paint = 'rail', far = false) {
    if (!far && this.plain(() => this.rail(pts, h, step, key, true))) { for (let i = 1; i < pts.length; i++) if (Math.hypot(...pts[i].map((v, c) => v - pts[i - 1][c])) >= 0.05) this.fine.rails.push([this.inFrame(pts[i - 1]), this.inFrame(pts[i]), this.colorOf(key)]); return; } else if (!far) return;
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i], len = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
      if (len < 0.05) continue;
      for (const k of [0.36, 0.68, 1]) this.tube(key, [a[0], a[1] + h * k, a[2]], [b[0], b[1] + h * k, b[2]], k === 1 ? 0.055 : 0.035);
      const n = Math.max(1, Math.round(len / step));
      for (let j = 0; j < n; j++) { const t = j / n, p = a.map((v, c) => v + (b[c] - v) * t) as V3; this.tube(key, p, [p[0], p[1] + h, p[2]], 0.045); }
    }
  }
  railRect(x0: number, x1: number, y: number, w: number) { const h = w / 2; this.rail([[x0, y, -h], [x1, y, -h], [x1, y, h], [x0, y, h], [x0, y, -h]]); }
  finish() {
    const c = new THREE.Color();
    for (const { kind, key, layer, items: every } of this.batches.values()) for (const items of alongShip(every, UNIT[kind].index!.count / 3, layer === 'plain')) {
      const [solid, glass] = this.mats[key] as Look;
      const im = new THREE.InstancedMesh(UNIT[kind], (solid ?? glass)!, items.length);
      items.sort((a, b) => a.deck - b.deck);
      if (items.at(-1)!.deck) im.userData.cuts = Array.from({ length: 11 }, (_, d) => items.filter((it) => it.deck < d).length);
      items.forEach((it, i) => { im.setMatrixAt(i, it.m); if (it.color !== undefined) im.setColorAt(i, c.set(it.color)); });
      if (key === 'box') { const at = new Map(items.map((it, i) => [it as { m: THREE.Matrix4 }, i])); for (const s of this.aboard.values()) if (at.has(s.item)) { s.mesh = im; s.index = at.get(s.item)!; } }
      im.computeBoundingBox(); im.computeBoundingSphere(); // now, while every container is aboard
      im.userData.look = { solid, glass, shadow: key !== 'rail', order: 0 } satisfies PartLook; im.userData.layer = layer;
      this.group.add(im);
    }
    for (const { layer, deck, pts } of this.edgePts.values()) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); Object.assign(this.lines(g, 0.24).userData, { layer, deck }); }
    return this;
  }
  /** Open the shell over the thruster room on one side (-1 port, 1 starboard); 0 closes it. */
  setCutaway(side: -1 | 0 | 1) {
    if (this.cutSide.value === side) return;
    this.cutSide.value = side; for (const o of this.group.children) if ((o.userData.look as PartLook).cutaway) o.visible = side !== 0 && this.look === 'solid';
  }
  /** Paint that is dropped with the ship's side beside an open hold. */
  beside(m: THREE.Material) { return besideHold(m, this.holdCut); }
  private hold = 0;
  /** Open cargo hold `no`: its hatch covers rise by `lift` metres, or are gone when `lift` is null, and the ship's side is cut away on the side of the camera (-1 port, 1 starboard). 0 closes it. */
  openHold(no: number, x0 = 0, x1 = 0, side: -1 | 1 = 1, lift: number | null = 0) {
    const was = this.hold; this.hold = no; this.holdCut.value.set(x0, x1, side, Number(!!no));
    if (was && was !== no) { this.setLayer(`hold-${was}`, false); this.setLayer(`on-hold-${was}`, true); this.setLayer(`hatch-${was}`, true); }
    if (no) { this.setLayer(`hold-${no}`, true); this.setLayer(`on-hold-${no}`, false); this.setLayer(`hatch-${no}`, lift !== null, lift ?? 0); } if (was !== no) this.refresh();
  }
  /** Give parts added later the look the ship has now. */
  refresh() { this.setLook(this.look); }
  setLook(look: 'solid' | 'glass') {
    this.look = look;
    for (const o of this.group.children) {
      const l = o.userData.look as PartLook | 'glass', here = !this.hidden.has(o.userData.layer ?? '') && this.inHouse(o);
      if (l === 'glass') { o.visible = here && look === 'glass'; continue; }
      const mat = l[look];
      o.visible = here && !!mat && (!l.cutaway || this.cutSide.value !== 0);
      if (mat) (o as THREE.Mesh).material = mat;
      // Daylight falls into an open hold
      o.castShadow = look === 'solid' && l.shadow && !(this.hold && [this.mats.topsides, this.mats.under, this.mats.stripe, this.mats.deck].some((own) => own[0] === mat)); o.receiveShadow = look === 'solid' && l.receive !== false;
      o.renderOrder = look === 'glass' ? 2 + l.order : Math.min(0, l.order);
    }
  }
}

/** Lettering or marks painted on the plating. */
export function paintDecal(ship: Ship, geometry: THREE.BufferGeometry, w: number, h: number, draw: Draw, glassOpacity = 0.75, order = 3) {
  const map = canvasTexture(w, h, draw);
  const solid = new THREE.MeshStandardMaterial({ map, transparent: true, roughness: 0.55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  const glass = new THREE.MeshBasicMaterial({ map, transparent: true, opacity: glassOpacity, depthWrite: false });
  ship.beside(solid); ship.mesh([solid, glass], geometry, { shadow: false, order });
}
