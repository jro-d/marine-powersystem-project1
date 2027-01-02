// Soft shadows under, behind and between the things inside the ship. A baked plan (scripts/bake/soft-shadows.mjs) says for every small cube of
// the rooms inside the ship how much of it is filled by something solid. The light indoors (see indoor.ts) looks from each surface outwards
// into that plan: where things stand close by, less light comes in. Doors and the lift move, so they are not in it.
import * as THREE from 'three';

export interface Region { file: string; /** Sides in metres: aft, forward, below, above, port and starboard. */ box: [number, number, number, number, number, number]; cell: number; level?: number }
/** `level`: where the walk has to be for the bake to see all of it at once; the house is baked deck by deck. */
// Windows allows no file with the name "aux", hence aux-rooms
export const REGIONS: Record<'engine' | 'house' | 'steering' | 'thrusters' | 'hold' | 'aux' | 'ropes' | 'stores', Region> = {
  engine: { file: 'engine', box: [74.6, 128.3, 1.8, 33.3, -28.5, 28.5], cell: 0.15, level: 14 },
  house: { file: 'house', box: [269.6, 287.1, 32.9, 68.9, -24.5, 24.5], cell: 0.125 },
  steering: { file: 'steering', box: [0.6, 22.5, 17.7, 35.7, -16.95, 16.95], cell: 0.15, level: 19 },
  thrusters: { file: 'thrusters', box: [335.6, 367.6, 2.1, 35.7, -18, 18], cell: 0.2, level: 20 },
  hold: { file: 'hold', box: [243.8, 262.6, 1.9, 35.7, -25.8, 25.8], cell: 0.2, level: 56 },
  aux: { file: 'aux-rooms', box: [261.9, 290.1, 1.9, 35.7, -12.4, 12.4], cell: 0.2, level: 72 },
  ropes: { file: 'ropes', box: [372.7, 387.7, 22.2, 39.6, -18.6, 18.6], cell: 0.15, level: 82 },
  stores: { file: 'stores', box: [96, 108.75, 33, 36.5, -22.25, 22.25], cell: 0.125, level: 10 }
};
export const cellsOf = ({ box, cell }: Region) => [0, 2, 4].map((k) => Math.round((box[k + 1] - box[k]) / cell)) as [number, number, number];

/** A plan has four steps, in two bits for each cube. */
const STEP = 85, nothing = () => { const t = new THREE.Data3DTexture(new Uint8Array(1), 1, 1, 1); t.format = THREE.RedFormat; t.unpackAlignment = 1; t.needsUpdate = true; return t; };
/** What each byte stands for: four cubes, written at once. */
const FOUR = Uint32Array.from({ length: 256 }, (_, b) => new Uint32Array(Uint8Array.from([0, 2, 4, 6], (s) => (b >> s & 3) * STEP).buffer)[0]);
export const unpack = (packed: Uint8Array, count: number) => { const four = new Uint32Array(Math.ceil(count / 4)); for (let i = 0; i < four.length; i++) four[i] = FOUR[packed[i]]; return new Uint8Array(four.buffer, 0, count); };

const asked = new Map<Region, { uniforms: Record<string, THREE.IUniform>; ready: Promise<void> }>();
/** What the shader needs for a region. There are no soft shadows until its plan is there. */
export function softShade(region: Region) {
  let known = asked.get(region); if (known) return known; const { box, cell, file } = region, n = cellsOf(region), uniforms: Record<string, THREE.IUniform> = {
    uSolid: { value: nothing() }, uSolidFrom: { value: new THREE.Vector3(box[0], box[2], box[4]) }, uSolidSize: { value: new THREE.Vector3(...n).multiplyScalar(cell) }, uSolidOn: { value: 0 } };
  const ready = (async () => {
    const answer = await fetch(`${import.meta.env.BASE_URL.replace(/\/?$/, '/')}models/shade/${file}.bin`); if (!answer.ok || !answer.body) throw new Error(`${file}.bin: ${answer.status}`);
    const packed = new Uint8Array(await new Response(answer.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()), count = n[0] * n[1] * n[2]; if (packed.length !== Math.ceil(count / 4)) throw new Error(`${file}.bin has ${packed.length} bytes`);
    const t = new THREE.Data3DTexture(unpack(packed, count) as Uint8Array<ArrayBuffer>, ...n); t.format = THREE.RedFormat; t.unpackAlignment = 1; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.onUpdate = () => { t.image.data = null as never; t.onUpdate = null; }; t.needsUpdate = true;
    uniforms.uSolid.value = t; uniforms.uSolidOn.value = 1;
  })().catch((e) => { console.warn('No soft shadows', e); });
  asked.set(region, known = { uniforms, ready }); return known;
}

/** `soft(p, n)`: share of the light that reaches a surface at `p`, in metres, that looks to `n`. Four looks outwards, each farther away and wider. */
export const softHead = (cell: number) => /* glsl */`
uniform highp sampler3D uSolid; uniform vec3 uSolidFrom, uSolidSize; uniform float uSolidOn;
float soft(vec3 p, vec3 n) {
  if (uSolidOn < .5) return 1.;
  vec3 edge = min(p - uSolidFrom, uSolidFrom + uSolidSize - p); float inside = smoothstep(0., .5, min(edge.x, min(edge.y, edge.z))); if (inside <= 0.) return 1.;
  // A look at a distance reads cubes of .6 times that distance, so that it never sees the surface it starts from. What a cube holds is an area: seen from one side, it covers a
  float shade = 0.; const vec4 FAR = vec4(.27, .5, .9, 1.4), HOW = vec4(.3, .3, .24, .12);
  for (int i = 0; i < 4; i++) { float d = FAR[i], wide = d * .6 / ${cell.toFixed(3)}, a = textureLod(uSolid, (p + n * d - uSolidFrom) / uSolidSize, log2(max(wide, 1.))).r * max(wide, 1.); shade += HOW[i] * min(a, 1.4); }
  float open = exp(-shade);
  return mix(1., open, inside);
}`;
