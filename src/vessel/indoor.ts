// Light inside the ship. Every room has its own lamps and windows, and their light stays in that room. The shader works it out from
// a small plan of the deck, with the soft shadows in corners and under furniture. So no lamp shines through a wall or a deck. The
// engine room has several plans, one above the other.
import * as THREE from 'three';
import { atOnce, steps } from './lean';
import type { FloorMap } from '../core/walk';
import { finishBody, finishHead, grain, kindOf, shine } from './finish';
import { softHead, softShade, type Region } from './soft-shade';

/** What shines: the ordinary lamps, those on the emergency board, or daylight through a window. */
export type LampKind = 'main' | 'emergency' | 'day';
export interface Lamp {
  kind: LampKind;
  /** Middle, with the height above the deck, and half its size. A window has its size along x or z only. */
  at: [number, number, number]; half: [number, number]; power: number;
  /** Way that a window looks into the room. */
  face?: [axis: 'x' | 'z', sign: 1 | -1];
}
export interface Space {
  box: [number, number, number, number]; height: number; lamps: Lamp[]; floor: number; ambient?: number;
  /** Its own floor, where that is not the floor of the deck; the plans it is on; and its walls, where the space is open to another one. */
  y?: number; plans?: [from: number, to: number]; walls?: [number, number, number, number];
}
/** `tops`: where each plan ends and the next one begins. `cell`: size of the squares. `most`: lamps in one space. `dark`: height below which no
 * daylight comes where no space is given.
 * `wear`: surfaces show what they are made of and shine; from 0, as new, to 1, used every day.
 * `region`: where the baked soft shadows of things come from.
 */
export interface Plans { region?: Region; tops?: number[]; cell?: number; most?: number; dark?: number; wear?: number }

const HEAD = 5;
/** So many lamps light one place, the nearest ones. In a room with more, each has a reach at which its light has faded to nothing, and what it gave
 * beyond that is in the light of the whole room. */
const NEAREST = 12, FEW = 16, BLOCK = 2.5;
/** Which lamps reach each block of a room: its size in blocks, the reach, and for each block the numbers of its lamps, from 1. */
function* lampLists(lamps: Lamp[], walls: [number, number, number, number], height: number) {
  const [x0, x1, z0, z1] = walls, nx = Math.max(1, Math.ceil((x1 - x0) / BLOCK)), ny = Math.max(1, Math.ceil(height / BLOCK)), nz = Math.max(1, Math.ceil((z1 - z0) / BLOCK)), lists = new Uint8Array(nx * ny * nz * NEAREST), off = new Float32Array(nx * ny * nz * lamps.length), row = new Float32Array(lamps.length); let reach = 60;
  const gap = (a0: number, a1: number, b0: number, b1: number) => Math.max(b0 - a1, a0 - b1, 0);
  for (let c = 0, j = 0; j < ny; j++) for (let k = 0; k < nz; k++, yield) for (let i = 0; i < nx; i++, c++) {
    lamps.forEach((l, n) => { const tall = l.kind === 'day' ? 0.48 : 0; row[n] = off[c * lamps.length + n] = Math.hypot(gap(x0 + i * BLOCK, x0 + (i + 1) * BLOCK, l.at[0] - l.half[0], l.at[0] + l.half[0]), gap(j * BLOCK, (j + 1) * BLOCK, l.at[1] - tall, l.at[1] + tall), gap(z0 + k * BLOCK, z0 + (k + 1) * BLOCK, l.at[2] - l.half[1], l.at[2] + l.half[1])); });
    reach = Math.min(reach, Math.max(3, row.sort()[NEAREST]));
  }
  const lost = { main: 0, emergency: 0, day: 0, up: 0 /* of the ordinary lamps: on a floor, and on a wall */ }; for (let c = 0, j = 0; j < ny; j++) for (let k = 0; k < nz; k++, yield) for (let i = 0; i < nx; i++, c++) {
    lamps.map((_, n) => n).filter((n) => off[c * lamps.length + n] < reach).sort((a, b) => off[c * lamps.length + a] - off[c * lamps.length + b]).slice(0, NEAREST).forEach((n, q) => { lists[c * NEAREST + q] = n + 1; });
    for (const l of lamps) { const dx = l.at[0] - x0 - (i + 0.5) * BLOCK, dy = l.at[1] - (j + 0.5) * BLOCK, dz = l.at[2] - z0 - (k + 0.5) * BLOCK, dd = dx * dx + dy * dy + dz * dz, from = l.kind !== 'day' ? dy : l.face![0] === 'x' ? -dx * l.face![1] : -dz * l.face![1]; const s = Math.max(from, 0) / Math.sqrt(dd + 1e-5), gone = l.power * 1.25 * s / (dd + 0.5) * (1 - Math.max(0, 1 - dd / reach ** 2) ** 2) / (nx * ny * nz); lost[l.kind] += gone * (l.kind === 'main' ? 0.28 * Math.sqrt(Math.max(0, 1 - s * s)) + 0.1 : 0.3); if (l.kind === 'main') lost.up += gone * (0.88 * s + 0.12); }
  }
  return { nx, ny, nz, reach, lists, lost };
}
/** The lamps' level, the emergency lamps' level and the daylight, for all decks. */
export const levels = { main: 1, emergency: 1, day: 1 };

export class DeckLight {
  private uniforms!: Record<string, THREE.IUniform>;
  private readonly made = new Map<THREE.Material, THREE.Material>();
  private tops: number[] = []; private most = 0; private wear?: number; private region?: Region;
  /** `rect`: the plan's sides, aft, forward, port and starboard. `under`: what stands on the floor, for each plan. */
  constructor(rect: [number, number, number, number], floor: number, spaces: Space[], under: (FloorMap | undefined)[] = [], plans: Plans = {}, later = false) { this.making = this.make(rect, floor, spaces, under, plans); if (!later) atOnce(this.making); }
  private readonly making: Generator<unknown, void>;
  /** The same, a little between every two pictures. */
  static async make(...[rect, floor, spaces, under, plans]: ConstructorParameters<typeof DeckLight>) { const light = new DeckLight(rect, floor, spaces, under, plans, true); await steps(light.making); return light; }
  private *make(rect: [number, number, number, number], floor: number, spaces: Space[], under: (FloorMap | undefined)[], { tops = [], cell: FINE = 0.05, most: MOST = 16, dark = -1e6, wear, region }: Plans): Generator<unknown, void> {
    this.wear = wear; this.region = region; this.tops = tops; this.most = MOST; const WIDE = HEAD + MOST * 2, levels = tops.length + 1;
    const [x0, x1, z0, z1] = rect, nx = Math.ceil((x1 - x0) / FINE), nz = Math.ceil((z1 - z0) / FINE), cells = new Uint8Array(nx * nz * levels), shade = new Uint8Array(nx * nz * levels), rooms = new Float32Array(WIDE * (spaces.length + 1) * 4), lists: Uint8Array[] = []; let blocks = 0;
    for (const [k, s] of spaces.entries()) { yield;
      const [a, b, c, d] = s.box, at = (k + 1) * WIDE * 4, lamps = s.lamps.slice(0, MOST), area = (b - a) * (d - c), flux = (kind: LampKind) => lamps.filter((l) => l.kind === kind).reduce((sum, l) => sum + l.power, 0) / (area + 8) * 2.75 * (s.ambient ?? 1);
      const [from, to] = s.plans ?? [0, levels - 1]; for (let n = from; n <= to; n++) for (let j = Math.max(0, Math.round((c - z0) / FINE)); j < Math.min(nz, Math.round((d - z0) / FINE)); j++) cells.fill(k + 1, (n * nz + j) * nx + Math.max(0, Math.round((a - x0) / FINE)), (n * nz + j) * nx + Math.min(nx, Math.round((b - x0) / FINE)));
      const tint = new THREE.Color(s.floor), near = lamps.length > FEW ? yield* lampLists(lamps, s.walls ?? s.box, s.height) : null; rooms.set([...s.walls ?? s.box, lamps.length, s.height, flux('main'), flux('emergency') + (near?.lost.emergency ?? 0), tint.r, tint.g, tint.b, flux('day') + (near?.lost.day ?? 0), (s.y ?? floor) - floor, near?.nx ?? 0, near?.ny ?? 0, near?.nz ?? 0, blocks, near?.reach ?? 1e4, near?.lost.up ?? 0, near?.lost.main ?? 0], at);
      if (near) { lists.push(near.lists); blocks += near.lists.length / NEAREST; }
      lamps.forEach((l, i) => rooms.set([...l.at, l.power, ...l.half, l.kind === 'main' ? 0 : l.kind === 'emergency' ? 1 : l.face![0] === 'x' ? 2 : 3, l.face?.[1] ?? 0], at + (HEAD + i * 2) * 4));
    }
    for (const [n, map] of under.entries()) { if (map) for (let j = 0; j < nz; j++, j % 8 || (yield)) for (let i = 0; i < nx; i++) { const x = x0 + (i + 0.5) * FINE, z = z0 + (j + 0.5) * FINE, d = map.covers(x, z) ? map.clear(x, z) : 1; shade[(n * nz + j) * nx + i] = 255 * Math.max(0, 1 - d / 0.42) ** 2; } }
    const plan = (data: Uint8Array, smooth: boolean) => { const t = new THREE.DataTexture(data as Uint8Array<ArrayBuffer>, nx, nz * levels, THREE.RedFormat); t.unpackAlignment = 1; t.magFilter = t.minFilter = smooth ? THREE.LinearFilter : THREE.NearestFilter; t.needsUpdate = true; return t; };
    const table = new THREE.DataTexture(rooms, WIDE, spaces.length + 1, THREE.RGBAFormat, THREE.FloatType); table.needsUpdate = true;
    const PER_ROW = 256, known = new Uint8Array(PER_ROW * NEAREST * Math.max(1, Math.ceil(blocks / PER_ROW))); { let to = 0; for (const l of lists) { known.set(l, to); to += l.length; } } const near = new THREE.DataTexture(known, PER_ROW * NEAREST / 4, Math.max(1, Math.ceil(blocks / PER_ROW)), THREE.RGBAFormat); near.needsUpdate = true;
    this.uniforms = { uGrain: { value: grain() }, uNearest: { value: near }, uCells: { value: plan(cells, false) }, uShade: { value: plan(shade, true) }, uRooms: { value: table }, uPlan: { value: new THREE.Vector4(x0, z0, 1 / (nx * FINE), 1 / (nz * FINE)) }, uDeck: { value: floor }, uDark: { value: dark }, uWear: { value: wear ?? 0 }, uLevels: { value: new THREE.Vector3(1, 1, 1) } }; this.uniforms.uTops = { value: tops.length ? tops : [0] }; if (region) Object.assign(this.uniforms, softShade(region).uniforms);
  }
  /** Height of the floor, for the car of the lift. */
  set floor(y: number) { this.uniforms.uDeck.value = y; }
  tick() {
    for (const [from, m] of this.made as Map<THREE.MeshStandardMaterial, THREE.MeshStandardMaterial>) { m.color.copy(from.color); m.emissive.copy(from.emissive); m.emissiveIntensity = from.emissiveIntensity; m.opacity = from.opacity; } // lamps on machines change
    (this.uniforms.uLevels.value as THREE.Vector3).set(levels.main, levels.emergency, levels.day);
  }

  /** The same material in the light of this deck. */
  of(material: THREE.Material): THREE.Material {
    if (!(material instanceof THREE.MeshStandardMaterial) || material.userData.indoor) return material;
    let m = this.made.get(material); if (m) return m;
    m = material.clone(); m.dithering = true; const rich = this.wear !== undefined, kind = kindOf(material), before = material.onBeforeCompile, key = material.customProgramCacheKey();
    m.onBeforeCompile = (s, r) => {
      before.call(material, s, r); Object.assign(s.uniforms, this.uniforms);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vShip, vOwn;').replace('#include <project_vertex>', `#include <project_vertex>
        { vec4 q = vec4(transformed, 1.); vOwn = transformed;
        #ifdef USE_INSTANCING
          q = instanceMatrix * q;
        #endif
        q = modelMatrix * q; vShip = q.xyz * 4. + vec3(200., 15.5, 0.); }`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${this.region ? softHead(this.region.cell) : ''}${lightOf(this.most, this.tops.length, !!this.region, rich ? shine(Math.min(this.most, FEW), HEAD) : '')}${rich ? finishHead(kind) : ''}`).replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>${rich ? finishBody(kind, 0xb58a5c, 0xc09a6b) : ''}`).replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        { ${rich ? 'eyeWay = inverseTransformDirection(geometryViewDir, viewMatrix); glintRough = material.roughness; glintColour = material.specularColorBlended;' : ''} vec3 e = indoor(vShip, inverseTransformDirection(normal, viewMatrix));
          reflectedLight.directDiffuse = reflectedLight.directSpecular = vec3(0.);
          reflectedLight.indirectDiffuse = e * material.diffuseContribution * RECIPROCAL_PI; reflectedLight.indirectSpecular = min(reflectedLight.indirectSpecular * min(.6, dot(e, vec3(.075))), e * .16 * mix(vec3(1.), material.specularColorBlended * 2.5, metalnessFactor));
          ${rich ? 'reflectedLight.indirectSpecular = reflectedLight.indirectSpecular * smoothstep(.3, .7, metalnessFactor) + shine(vShip, inverseTransformDirection(normal, viewMatrix)) * roomShade;' : ''} }`);
    };
    m.customProgramCacheKey = () => `${key}|indoor${this.most}-${this.tops.length}${rich ? `-rich${kind}` : ''}${this.region ? `-soft${this.region.cell}` : ''}`; m.userData.indoor = true; this.made.set(material, m); return m;
  }
  /** Put everything in `group` into this light, or back into that of the open air. */
  dress(group: THREE.Object3D, on: boolean) {
    group.traverse((o) => { if (!(o instanceof THREE.Mesh) || Array.isArray(o.material)) return; if (on) { if (!o.userData.outdoors) { o.userData.outdoors = o.material; o.material = this.of(o.material); } } else if (o.userData.outdoors) { o.material = o.userData.outdoors; delete o.userData.outdoors; } });
  }
}

/** `rich`: the code for what shines, where surfaces shine. */
const lightOf = (MOST: number, tops: number, soft: boolean, rich: string) => /* glsl */`
varying vec3 vShip, vOwn; int roomId, lampCount; float roomBase, roomShade, lampReach; vec2 lampRest; ivec2 lampsAt;
uniform sampler2D uCells, uShade, uRooms, uNearest; uniform vec4 uPlan; uniform float uDeck, uDark; uniform vec3 uLevels; uniform float uTops[${Math.max(1, tops)}];
/** The lamps that reach a place in a room. */
void findLamps(vec3 p, vec4 b, int count) {
  vec4 dims = texelFetch(uRooms, ivec2(3, roomId), 0); lampCount = count; lampReach = 1e4; lampsAt = ivec2(-1); lampRest = vec2(0.); if (dims.y < .5) return;
  vec4 more = texelFetch(uRooms, ivec2(4, roomId), 0); lampRest = more.zw; vec3 c = clamp(floor(vec3(p.x - b.x, p.y - roomBase, p.z - b.z) / ${BLOCK.toFixed(1)}), vec3(0.), dims.yzw - 1.); int at = int(more.x + c.x + (c.z + c.y * dims.w) * dims.y + .5); lampReach = more.y; lampCount = ${NEAREST}; lampsAt = ivec2((at % 256) * ${NEAREST / 4}, at / 256);
}
/** The number of the i-th of them, or -1 after the last one. */
int lampNo(int i) { return lampsAt.x < 0 ? i : int(texelFetch(uNearest, lampsAt + ivec2(i / 4, 0), 0)[i % 4] * 255. + .5) - 1; }
bool glintFar;
float fading(float dd) { float w = max(0., 1. - dd / (lampReach * lampReach)); return w * w; }
/** Height above the floor of its room. */
float above(vec3 p, vec3 n) {
  vec2 q = clamp((p.xz + n.xz * .1 - uPlan.xy) * uPlan.zw, 0., 1.); ${tops ? `float plan = 0.; for (int i = 0; i < ${tops}; i++) plan += step(uTops[i], p.y + n.y * .1); q.y = (plan + q.y) / ${tops + 1}.;` : ''}
  return p.y - uDeck - texelFetch(uRooms, ivec2(3, int(texture2D(uCells, q).r * 255. + .5)), 0).x;
}
${rich}
vec3 indoor(vec3 p, vec3 n) {
  vec2 q = (p.xz + n.xz * .1 - uPlan.xy) * uPlan.zw; bool off = q.x < 0. || q.x > 1. || q.y < 0. || q.y > 1.;
  ${tops ? `float plan = 0.; for (int i = 0; i < ${tops}; i++) plan += step(uTops[i], p.y + n.y * .1); q.y = (plan + clamp(q.y, 0., 1.)) / ${tops + 1}.;` : ''}
  int id = off ? 0 : int(texture2D(uCells, q).r * 255. + .5);
  vec4 b = texelFetch(uRooms, ivec2(0, id), 0), c = texelFetch(uRooms, ivec2(1, id), 0), f = texelFetch(uRooms, ivec2(2, id), 0); float base = uDeck + texelFetch(uRooms, ivec2(3, id), 0).x; roomId = id; roomBase = base; roomShade = 1.;
  if (id == 0) return p.y < uDark ? vec3(.5 * uLevels.x + .05 * uLevels.y) : vec3(1.2) * uLevels.z;
  float h = p.y - base, up = n.y * .5 + .5;
  const vec3 WARM = vec3(1., .955, .89), DIM = vec3(1., .9, .74), SKY = vec3(.93, .98, 1.06);
  // Light that has been round the room: a little of the floor's colour from below
  vec3 e = (c.z * uLevels.x * WARM + c.w * uLevels.y * DIM + f.a * uLevels.z * SKY) * mix(mix(vec3(1.05), f.rgb * 1.6, .28), vec3(1.), up);
  findLamps(p, b, int(c.x)); e += uLevels.x * WARM * mix(lampRest.y, lampRest.x, max(n.y, 0.)) * (1. - .7 * max(-n.y, 0.));
  ${rich ? `bool shines = glintRough < .8; glint = vec3(0.); glintFar = shines && lampsAt.x >= 0 && n.y > .6 && glintRough < .6; shines = shines && !glintFar; vec3 mirror = reflect(-eyeWay, n);` : ''}
  for (int i = 0; i < ${Math.min(MOST, FEW)}; i++) {
    if (i >= lampCount) break; int q = lampNo(i); if (q < 0) break;
    vec4 a = texelFetch(uRooms, ivec2(${HEAD} + 2 * q, id), 0), s = texelFetch(uRooms, ivec2(${HEAD + 1} + 2 * q, id), 0); vec3 at = vec3(a.x, base + a.y, a.z);
    vec3 d = mix(at, vec3(clamp(p.x, at.x - s.x, at.x + s.x), at.y, clamp(p.z, at.z - s.y, at.z + s.y)), .8) - p; float dd = dot(d, d); vec3 l = d * inversesqrt(dd + 1e-5);
    float from = s.z < 1.5 ? max(l.y, 0.) : s.z < 2.5 ? max(-l.x * s.w, 0.) : max(-l.z * s.w, 0.);
    vec3 on = s.z < .5 ? uLevels.x * WARM : s.z < 1.5 ? uLevels.y * DIM : uLevels.z * SKY;
    e += on * (a.w * 1.25 * fading(dd) * max(dot(n, l) * .88 + .12, 0.) * from / (dd + .5));
    ${rich ? 'if (shines) glint += glintOf(a, s, at, on, p, n, mirror) * fading(dd);' : ''}
  }
  // Corners are darker, and so is the floor under and beside furniture
  vec4 w = vec4(p.x - b.x, b.y - p.x, p.z - b.z, b.w - p.z), k = 1. - max(vec4(n.x, -n.x, n.z, -n.z), 0.);
  vec4 o = 1. - .34 * k * exp(-max(w, 0.) / .3); float ao = o.x * o.y * o.z * o.w;
  ao *= 1. - .3 * (1. - max(n.y, 0.)) * exp(-max(h, 0.) / .28); ao *= 1. - .26 * (1. - max(-n.y, 0.)) * exp(-max(c.y - h, 0.) / .3);
  // Only the floor itself: a bathroom floor is 6 cm up, and a sharp limit there would flicker
  float under = texture2D(uShade, q).r; if (h < 1.2) ao *= 1. - under * (n.y > .5 ? (1. - smoothstep(.02, .045, h)) * .62 : .3 * (1. - h / 1.2));
  ${soft ? 'ao *= soft(p, n);' : ''} roomShade = ao; return e * ao;
}`;
