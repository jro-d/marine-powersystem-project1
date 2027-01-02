// What the walk through the ship is drawn with: surfaces, signs, lamps, doors, and models that stand in the way. Metres.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Door, Flight, FloorMap } from '../core/walk';
import { flightsOf, holeOf, landingOf, landingsOf, type Tower } from '../core/walk-ship';
import { loadParts, forward } from './equipment';
import type { DeckLight } from './indoor';
import { Build, turned } from './rooms';
import { windowFrame } from './walk-bridge';
import { hasBridgeParts } from './walk-parts';

export const WALL = 0xf1efe8, PANEL = 0xe3e1da, OUTSIDE = 0xeeece5, STEEL = 0xb9c2c6, LEAF = 0xb58a5c, DARK = 0x3c464c, SKIRT = 0x6d777c, RAIL = 0xc09a6b, SHAFT = 0xe6e9e7, GREEN = 0x2e6f73;
export const SILL = 1.02, HEAD = 1.98;
export type V3 = THREE.Vector3Tuple;
export type Put = [piece: string, m: THREE.Matrix4];

// ---------------------------------------------------------------------------------------------------------------------
// Surfaces
// ---------------------------------------------------------------------------------------------------------------------
export type Draw = (g: CanvasRenderingContext2D, size: number, rand: () => number) => void;
const surfaces = new Map<string, THREE.MeshStandardMaterial>();
/** In front of what lies in the same plane: a floor on its deck, a sign on its board. */
const lift = (m: THREE.MeshStandardMaterial, k: number) => { m.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <logdepthbuf_vertex>', forward(k.toFixed(2))); }; m.customProgramCacheKey = () => `lift${k}`; return m; };
/** A square picture that repeats every `metres`. */
export function surface(name: string, metres: number, rough: number, draw: Draw, color = 0xffffff) {
  let m = surfaces.get(name); if (m) return m;
  const c = document.createElement('canvas'), size = c.width = c.height = 512, g = c.getContext('2d')!; let seed = 7; g.fillStyle = '#fff'; g.fillRect(0, 0, size, size); draw(g, size, () => (seed = seed * 16807 % 2147483647) / 2147483647);
  const map = new THREE.CanvasTexture(c); map.wrapS = map.wrapT = THREE.RepeatWrapping; map.repeat.setScalar(1 / metres); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  m = new THREE.MeshStandardMaterial({ map, roughness: rough, color: new THREE.Color(color).multiplyScalar(0.72) }); m.userData.kind = ['steel', 'oak', 'tile', 'ceiling'].includes(name) ? name : name.startsWith('vinyl') ? 'vinyl' : ['blue', 'green', 'red', 'sand'].includes(name) ? 'carpet' : ''; surfaces.set(name, lift(m, 0.18)); return m;
}
export const speckle = (g: CanvasRenderingContext2D, n: number, rand: () => number, dark: string, light: string, r = 1.6) => { for (let i = 0; i < n; i++) { g.fillStyle = i % 2 ? dark : light; g.fillRect(rand() * 512, rand() * 512, r, r); } };
export const floorSurface = (kind: string, color: number) => kind === 'oak' ? surface('oak', 1.8, 0.42, (g, s, rand) => {
  for (let i = 0; i < 12; i++) for (let k = 0, x = -rand() * 260; x < s; k++) { const w = 230 + rand() * 120, t = rand(); g.fillStyle = `rgb(${232 - t * 34},${224 - t * 38},${212 - t * 44})`; g.fillRect(x, i * s / 12, w, s / 12); for (let q = 0; q < 14; q++) { g.fillStyle = `rgba(120,80,40,${rand() * 0.1})`; g.fillRect(x, i * s / 12 + rand() * s / 12, w, 1 + rand() * 1.5); } g.fillStyle = 'rgba(70,45,20,.55)'; g.fillRect(x, i * s / 12, 1.5, s / 12); x += w; }
  g.fillStyle = 'rgba(70,45,20,.5)'; for (let i = 0; i < 12; i++) g.fillRect(0, i * s / 12, s, 1.5);
}, color) : kind === 'tile' ? surface('tile', 1.2, 0.3, (g, s, rand) => {
  for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) { const t = 246 + rand() * 9; g.fillStyle = `rgb(${t},${t},${t})`; g.fillRect(i * s / 6, j * s / 6, s / 6, s / 6); } g.fillStyle = '#a9b0af'; for (let i = 0; i < 6; i++) { g.fillRect(i * s / 6, 0, 3, s); g.fillRect(0, i * s / 6, s, 3); }
}, color) : kind === 'steel' ? surface('steel', 0.6, 0.55, (g, s) => {
  g.fillStyle = '#e4e6e6'; g.fillRect(0, 0, s, s); for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { g.save(); g.translate((i + 0.5) * s / 8, (j + 0.5) * s / 8); g.rotate((i + j) % 2 ? 0.79 : -0.79); g.fillStyle = '#fff'; g.fillRect(-19, -4, 38, 8); g.fillStyle = '#9aa1a3'; g.fillRect(-19, 4, 38, 2.5); g.restore(); }
}, color) : ['blue', 'green', 'red', 'sand'].includes(kind) ? surface(kind, 0.9, 0.95, (g, s, rand) => { g.fillStyle = '#f0f0f0'; g.fillRect(0, 0, s, s); speckle(g, 34000, rand, 'rgba(60,60,60,.16)', 'rgba(255,255,255,.35)', 2.2); }, color)
  : surface(`vinyl-${color}`, 1.6, 0.4, (g, s, rand) => { g.fillStyle = '#f4f4f4'; g.fillRect(0, 0, s, s); speckle(g, 5200, rand, 'rgba(50,60,65,.28)', 'rgba(255,255,255,.7)', 2.4); }, color);
/** Steel grating: one looks through the gaps between its bars. */
export function grateSurface() {
  let m = surfaces.get('grate'); if (m) return m; const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d')!; g.fillStyle = 'rgb(214,220,222)'; for (let i = 0; i < 8; i++) g.fillRect(i * 32, 0, 12, 256); for (let i = 0; i < 2; i++) g.fillRect(0, i * 128, 256, 18);
  const map = new THREE.CanvasTexture(c); map.wrapS = map.wrapT = THREE.RepeatWrapping; map.repeat.setScalar(1 / 0.32); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8; m = new THREE.MeshStandardMaterial({ map, roughness: 0.5, color: 0x9aa4a6, alphaTest: 0.38, side: THREE.DoubleSide }); surfaces.set('grate', lift(m, 0.18)); return m;
}
/** A level floor with holes in it. */
export function sheetWith(holes: readonly (readonly number[])[], x0: number, x1: number, z0: number, z1: number, y: number, down = false) {
  const cut = (a: number, b: number, k: number) => [...new Set([a, b, ...holes.flatMap((h) => [h[k], h[k + 1]])])].filter((v) => v >= a && v <= b).sort((p, q) => p - q), xs = cut(x0, x1, 0), zs = cut(z0, z1, 2), list: THREE.BufferGeometry[] = [];
  for (let j = 1; j < zs.length; j++) { const z = (zs[j - 1] + zs[j]) / 2; let from: number | null = null; for (let i = 1; i <= xs.length; i++) { const free = i < xs.length && !holes.some((h) => (xs[i - 1] + xs[i]) / 2 > h[0] && (xs[i - 1] + xs[i]) / 2 < h[1] && z > h[2] && z < h[3]); if (free && from === null) from = xs[i - 1]; if (!free && from !== null) { list.push(sheet(from, xs[i - 1], zs[j - 1], zs[j], y, down)); from = null; } } }
  return mergeGeometries(list);
}
export const ceilingSurface = () => surface('ceiling', 1.2, 0.75, (g, s) => { g.fillStyle = '#c9c9c4'; for (const at of [0, s / 2]) { g.fillRect(at, 0, 3, s); g.fillStyle = '#c9c9c4'; } }, 0xffffff);
/** A level rectangle, seen from above or from below. */
export function sheet(x0: number, x1: number, z0: number, z1: number, y: number, down = false) {
  const g = new THREE.BufferGeometry(), p = [x0, y, z0, x1, y, z0, x1, y, z1, x0, y, z1]; g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 2, 3].flatMap(() => [0, down ? -1 : 1, 0]), 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute([x0, z0, x1, z0, x1, z1, x0, z1], 2)); g.setIndex(down ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]); return g;
}
/** Around a hole. */
export const sheets = (x0: number, x1: number, z0: number, z1: number, y: number, down: boolean, [a, b, c, d]: number[]) => mergeGeometries([sheet(x0, x1, z0, c, y, down), sheet(x0, x1, d, z1, y, down), ...(a > x0 ? [sheet(x0, a, c, d, y, down)] : []), ...(b < x1 ? [sheet(b, x1, c, d, y, down)] : [])]);

/** Small signs, drawn on one picture for each deck. */
export class Signs {
  private g: CanvasRenderingContext2D; private c = document.createElement('canvas'); private n = 0; private parts: THREE.BufferGeometry[] = []; private drawn = new Map<string, [px: number, py: number, wide: number, H: number]>();
  /** `rows`: room for four small signs in each. */
  constructor(private rows = 32) { this.c.width = 1024; this.c.height = rows * 64; this.g = this.c.getContext('2d')!; }
  /** `at`: its middle; `turn` as for models: 0 faces starboard, 1 the bow, 2 port, 3 the stern. `deep`: how far its box reaches back to the wall. */
  put(text: string, at: V3, turn: number, w: number, h: number, { back = '#f7f7f2', ink = '#20282c', size = 0.56, rows = 1, deep = 0 } = {}) {
    // A text that hangs in several places is drawn once
    const key = [text, back, ink, size, rows, rows > 1 ? (w / h).toFixed(2) : ''].join('|'), known = this.drawn.get(key); if (known) { this.hang(known, at, turn, w, h, deep); return; }
    if (this.n + (rows > 1 ? rows * 4 : 1) > this.rows * 4 - 4) return; if (this.n % 4) { if (rows > 1) this.n = Math.ceil(this.n / 4) * 4; } const col = this.n % 4, row = Math.floor(this.n / 4), px = col * 256, py = row * 64, H = 64 * rows, g = this.g, wide = rows > 1 ? Math.min(1024, Math.round(H * w / h)) : 256; this.n += rows > 1 ? rows * 4 : 1;
    g.save(); g.beginPath(); g.rect(px, py, wide, H); g.clip(); g.fillStyle = back; g.fillRect(px, py, wide, H); g.fillStyle = ink; g.textAlign = 'center'; g.textBaseline = 'middle'; const lines = text.split('\n'); let f = H * size / lines.length; g.font = `600 ${f}px "IBM Plex Sans", Arial, sans-serif`; f *= Math.min(1, (wide - 18) / Math.max(...lines.map((l) => g.measureText(l).width))); g.font = `600 ${f}px "IBM Plex Sans", Arial, sans-serif`; lines.forEach((l, i) => g.fillText(l, px + wide / 2, py + H / 2 + (i - (lines.length - 1) / 2) * H * 0.82 / lines.length + 1)); g.restore();
    this.drawn.set(key, [px, py, wide, H]); this.hang([px, py, wide, H], at, turn, w, h, deep);
  }
  private hang([px, py, wide, H]: [number, number, number, number], at: V3, turn: number, w: number, h: number, deep: number) {
    const p = new THREE.PlaneGeometry(w, h), uv = p.attributes.uv; for (let i = 0; i < 4; i++) uv.setXY(i, (px + 1 + uv.getX(i) * (wide - 2)) / 1024, py + 1 + (1 - uv.getY(i)) * (H - 2));
    this.parts.push(p.applyMatrix4(turned(...at, turn)));
    if (deep) { const box = new THREE.BoxGeometry(w, h, deep).translate(0, 0, -deep / 2 - 0.002), c = box.attributes.uv; for (let i = 0; i < c.count; i++) c.setXY(i, (px + 3) / 1024, py + 3); this.parts.push(box.applyMatrix4(turned(...at, turn))); }
  }
  /** Without `light` they stand in the open air. */
  mesh(light?: DeckLight) {
    // Only the rows that are in use go to the graphics card. Until here the texts know their row in dots
    const c = document.createElement('canvas'); c.width = 1024; c.height = Math.max(1, Math.ceil(this.n / 4)) * 64; c.getContext('2d')!.drawImage(this.c, 0, 0); for (const p of this.parts) { const uv = p.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i) / c.height); }
    const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8; const m = lift(new THREE.MeshStandardMaterial({ map, roughness: light ? 0.5 : 0.8, color: light ? 0xc8c8c8 : 0xe8e8e8 }), 1.7); return new THREE.Mesh(mergeGeometries(this.parts), light ? light.of(m) : m);
  }
}

export const lampOn = new THREE.MeshBasicMaterial({ color: 0xfffbf0 }), lampSafe = new THREE.MeshBasicMaterial({ color: 0xfff3d8 }), glass = new THREE.MeshStandardMaterial({ color: 0xcfe6ee, roughness: 0.05, transparent: true, opacity: 0.1, depthWrite: false });
/** The same glass where somebody can stand on both sides of it. */
const paneGlass = glass.clone(); paneGlass.side = THREE.DoubleSide;
/** Two arms that hold a lamp at `at` from a wall across the ship at `x`, or along it at `z`. */
export function lampArms(b: Build, [x, y, z]: V3, size: readonly [number, number], wall: { x: number } | { z: number }) {
  for (const k of [-0.3, 0.3]) if ('x' in wall) b.box(STEEL, Math.min(x, wall.x), Math.max(x, wall.x), y + 0.06, y + 0.1, z + k * size[1] - 0.02, z + k * size[1] + 0.02); else b.box(STEEL, x + k * size[0] - 0.02, x + k * size[0] + 0.02, y + 0.06, y + 0.1, Math.min(z, wall.z), Math.max(z, wall.z));
}
/** The picture on an exit sign shines, also in a blackout. */
const glow = new Map<THREE.Material, THREE.Material>();
export function glowing(material: THREE.Material) { if (!(material instanceof THREE.MeshStandardMaterial) || !material.map) return material; let m = glow.get(material); if (!m) { m = material.clone(); const own = m as THREE.MeshStandardMaterial; own.emissiveMap = material.map; own.emissive.set(0xffffff); own.emissiveIntensity = 0.75; glow.set(material, m); } return m; }
/** Loaded models, as parts with their triangles. */
const partsOf = new Map<string, Promise<{ material: THREE.Material; geometry: THREE.BufferGeometry }[]>>();
export const parts = (model: string) => { if (!partsOf.has(model)) partsOf.set(model, loadParts(model)); return partsOf.get(model)!; };
/** Triangles of a geometry that lie in a box, or those that do not. */
export function split(g: THREE.BufferGeometry, inside: (x: number, y: number, z: number) => boolean): [THREE.BufferGeometry | null, THREE.BufferGeometry | null] {
  const p = g.attributes.position, index = g.index!.array, a: number[] = [], b: number[] = []; for (let i = 0; i < index.length; i += 3) { const t = [index[i], index[i + 1], index[i + 2]]; (t.every((v) => inside(p.getX(v), p.getY(v), p.getZ(v))) ? a : b).push(...t); }
  return [a, b].map((list) => { if (!list.length) return null; const c = g.clone(); c.setIndex(list); return c; }) as [THREE.BufferGeometry | null, THREE.BufferGeometry | null];
}
/** Space that a machine takes, without the ring round its foot. */
export function sizeOf(object: THREE.Object3D) { const b = new THREE.Box3(); object.updateWorldMatrix(true, true); object.traverse((o) => { if (o instanceof THREE.Mesh && !o.userData.halo) { o.geometry.computeBoundingBox(); b.union(o.geometry.boundingBox!.clone().applyMatrix4(o.matrixWorld)); } }); return b; }
/** Put the triangles of a model in the way, from `low` to `high`. */
export function stamp(maps: [FloorMap, number, number][], g: THREE.BufferGeometry, m: THREE.Matrix4) {
  // Only the floors that the whole shape reaches
  if (!g.boundingBox) g.computeBoundingBox(); const own = reach.copy(g.boundingBox!).applyMatrix4(m).expandByScalar(0.001), here = maps.filter(([f, low, high]) => own.max.y >= low && own.min.y <= high && own.max.x >= f.x0 && own.min.x <= f.x0 + f.nx * f.cell && own.max.z >= f.z0 && own.min.z <= f.z0 + f.nz * f.cell); if (!here.length) return;
  const p = g.attributes.position as THREE.BufferAttribute, e = m.elements, all = new Float32Array(p.count * 3), plain = p.array instanceof Float32Array && p.itemSize === 3 && !(p as unknown as THREE.InterleavedBufferAttribute).isInterleavedBufferAttribute, from = p.array;
  for (let i = 0, k = 0; i < p.count; i++, k += 3) { const x = plain ? from[k] : p.getX(i), y = plain ? from[k + 1] : p.getY(i), z = plain ? from[k + 2] : p.getZ(i); all[k] = e[0] * x + e[4] * y + e[8] * z + e[12]; all[k + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; all[k + 2] = e[2] * x + e[6] * y + e[10] * z + e[14]; }
  const index = g.index?.array, n = index ? index.length : p.count, lowest = Math.min(...here.map((h) => h[1])), highest = Math.max(...here.map((h) => h[2]));
  for (let i = 0; i < n; i += 3) {
    const a = (index ? index[i] : i) * 3, b = (index ? index[i + 1] : i + 1) * 3, c = (index ? index[i + 2] : i + 2) * 3, ya = all[a + 1], yb = all[b + 1], yc = all[c + 1], top = Math.max(ya, yb, yc), foot = Math.min(ya, yb, yc); if (top < lowest || foot > highest) continue;
    for (let k = 0; k < here.length; k++) { const h = here[k]; if (top >= h[1] && foot <= h[2]) h[0].triangle(all[a], ya, all[a + 2], all[b], yb, all[b + 2], all[c], yc, all[c + 2], h[1], h[2]); }
  }
}
const reach = new THREE.Box3();

export interface Leaf { door: Door; shown: number; move: (open: number) => void }
/** Without an `id` it has a name and a few words, and no details to open. */
export interface Thing { id: string; name: string; note?: string; box: THREE.Box3; kind: 'item' | 'room' }
export interface Deck { n: number; /** Fills the windows and doors while the rooms are not drawn. */ blind?: THREE.Group; group: THREE.Group; light: DeckLight; leaves: Leaf[]; walls: THREE.Box3[]; things: Thing[]; doors: { door: Door; box: THREE.Box3 }[] }

/** A door that turns on its hinges. */
export function doorLeaf(d: Door, y: number, group: THREE.Object3D, material: THREE.Material, map: FloorMap, fine = false): Leaf {
  const b = new Build(); b.fine = fine; const w = d.width - 0.1, out = d.kind === 'outside', color = out ? GREEN : d.kind === 'wing' ? 0xc9d0d2 : d.kind === 'steel' ? 0x7d98a1 : LEAF, t = out ? 0.03 : 0.021;
  if (d.kind === 'wing') for (const [x0, x1, y0, y1] of [[0, w, 0.012, 1.05], [0, w, 1.9, 2.045], [0, 0.14, 1.05, 1.9], [w - 0.14, w, 1.05, 1.9]]) b.box(color, x0, x1, y0, y1, -t, t, 0.5); else b.box(color, 0, w, 0.012, 2.045, -t, t, 0.5);
  for (const s of [-1, 1]) { if (b.parted) { b.part('lever', DARK, [w - 0.078, 1.07, s * t], [1, 0, 0], [0, 1, 0], [1, 1, s]); if (out) for (const h of [0.3, 0.72, 1.45, 1.86]) b.part('dog', color, [w - 0.05, h, s * t], [1, 0, 0], [0, 1, 0], [1, 1, s]); } else { b.box(DARK, w - 0.1, w - 0.055, 0.98, 1.12, s > 0 ? t : -t - 0.008, s > 0 ? t + 0.008 : -t, 0.4); b.rod(0xd5dadc, [w - 0.078, 1.07, s * t], [w - 0.078, 1.07, s * (t + 0.05)], 0.009); b.rod(0xd5dadc, [w - 0.078, 1.07, s * (t + 0.05)], [w - 0.2, 1.07, s * (t + 0.05)], 0.01); } if (!out && d.kind !== 'wing') { b.box(d.kind === 'steel' ? 0x5f757d : 0xc3cacc, 0.02, w - 0.02, 0.03, 0.2, s > 0 ? t : -t - 0.003, s > 0 ? t + 0.003 : -t, 0.35); if (d.kind === 'room') for (let i = 0; i < 5; i++) b.box(0x8b6843, 0.24, w - 0.24, 0.3 + i * 0.045, 0.32 + i * 0.045, s > 0 ? t : -t - 0.004, s > 0 ? t + 0.004 : -t); } }
  if (out) for (const s of [-1, 1]) { const r = 0.13, at: V3 = [w / 2, 1.1, s * (t + 0.06)]; const n = fine ? 32 : 10; for (let i = 0; i < n; i++) { const [p, q] = [i, i + 1].map((k) => k * Math.PI * 2 / n); b.rod(0xd5dadc, [at[0] + r * Math.cos(p), at[1] + r * Math.sin(p), at[2]], [at[0] + r * Math.cos(q), at[1] + r * Math.sin(q), at[2]], 0.012); } b.rod(0xd5dadc, [at[0], at[1], s * t], at, 0.02); b.rod(0xd5dadc, [at[0] - r, at[1], at[2]], [at[0] + r, at[1], at[2]], 0.01); }
  // From close by: the lock, a spy hole, an arm that shuts the door again, and a seal round its edge
  if (fine && !out && d.kind !== 'wing') { for (const s of [-1, 1]) { if (!b.parted) b.rod(0xd5dadc, [w - 0.078, 1.015, s * t], [w - 0.078, 1.015, s * (t + 0.011)], 0.012); if (!b.parted) b.rod(0xd5dadc, [w - 0.078, 1.07, s * t], [w - 0.078, 1.07, s * (t + 0.011)], 0.024); if (d.kind === 'room') b.rod(0xc8cdcf, [w / 2, 1.52, s * t], [w / 2, 1.52, s * (t + 0.004)], 0.013); } const c = -d.into * d.hinge * (d.along === 'z' ? 1 : -1) > 0 ? 1 : -1; b.box(0xaab2b5, 0.04, 0.28, 1.95, 2.01, c > 0 ? t : -t - 0.045, c > 0 ? t + 0.045 : -t, 0.35); b.rod(0x8d979a, [0.16, 1.98, c * (t + 0.05)], [0.4, 2.005, c * (t + 0.05)], 0.008); b.box(DARK, -0.004, 0.002, 0.02, 2.04, -t + 0.006, t - 0.006); }
  if (fine && d.level === 9 && hasBridgeParts()) { // the doors of the bridge: a frame round the window, hinges, and an arm that shuts the door
    for (const s of [-1, 1]) { if (d.kind === 'wing') windowFrame(b, [w / 2, 1.475, s * t], [0, 0, s], w - 0.28, 0.85, 0xb4bec1, 0.24); for (const h of [0.3, 1.02, 1.78]) b.part('doorhinge', 0xb4bec1, [0.012, h, s * t], [0, 0, s]); }
    if (d.kind === 'wing') b.part('closer', DARK, [0.3, 1.985, -d.into * d.hinge * (d.along === 'z' ? 1 : -1) > 0 ? t : -t], [0, 0, -d.into * d.hinge * (d.along === 'z' ? 1 : -1) > 0 ? 1 : -1]);
  }
  const mesh = new THREE.Mesh(b.geometry(), material); mesh.userData.moves = true; group.add(mesh);
  if (d.kind === 'wing') { const pane = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.28, 0.85).translate(w / 2, 1.475, 0), paneGlass); pane.renderOrder = 4; mesh.add(pane); }
  // The hinges are on the side where the open door is out of the way
  const room = (h: 1 | -1) => { let least = 9; for (let r = 0.25; r < w; r += 0.1) { const along = d.mid + h * (d.width / 2 - 0.05), away = d.at + d.into * (0.1 + r); least = Math.min(least, d.along === 'z' ? map.clear(away, along) : map.clear(along, away)); } return least; };
  if (!out && d.kind !== 'wing') d.hinge = room(1) >= room(-1) ? 1 : -1;
  const jamb = d.mid + d.hinge * (d.width / 2 - 0.05), [dx, dz] = d.along === 'z' ? [0, -d.hinge] : [-d.hinge, 0], shut = Math.atan2(-dz, dx), [ox, oz] = d.along === 'z' ? [d.into, 0] : [0, d.into]; let turn = Math.atan2(-oz, ox) - shut; turn = Math.atan2(Math.sin(turn), Math.cos(turn)) * 0.97;
  mesh.position.set(d.along === 'z' ? d.at : jamb, y, d.along === 'z' ? jamb : d.at); const move = (open: number) => { mesh.rotation.y = shut + turn * open * open * (3 - 2 * open); }; move(0); return { door: d, shown: 0, move };
}
/** What does not move of a watertight door in a bulkhead across the ship: its frame, the rails and the cylinder that move the leaf, a handle on
 * each side, and plates that tell its number and what lies behind it. */
export function slidingFrame(b: Build, signs: Signs, d: Door, y: number) {
  const x = d.at, s = d.into, h = d.hinge, w = d.width / 2, l = d.mid - w, r = d.mid + w, along = (p: number, q: number): [number, number] => [Math.min(p, q), Math.max(p, q)], deep = (p: number, q: number) => along(x + s * p, x + s * q), box = (color: number, dx: [number, number], y0: number, y1: number, dz: [number, number], rough = 0.5) => b.box(color, ...dx, y0, y1, ...dz, rough);
  const rim = deep(-0.13, 0.062); box(STEEL, rim, y, y + 2.08, [l - 0.08, l]); box(STEEL, rim, y, y + 2.08, [r, r + 0.08]); box(STEEL, rim, y + 2.02, y + 2.1, [l - 0.08, r + 0.08]); box(STEEL, rim, y, y + 0.025, [l, r]); for (const dz of [[l - 0.08, l], [r, r + 0.08]] as [number, number][]) box(YELLOW, deep(-0.133, -0.128), y, y + 2.08, dz);
  // The leaf runs between two rails, to the side `h`. A cylinder with oil pushes it
  const from = d.mid - h * (w + 0.1), to = d.mid + h * (w + 1.09); for (const [y0, y1] of [[y, y + 0.03], [y + 2.055, y + 2.1]]) box(DARK, deep(0.05, 0.16), y0, y1, along(from, to)); b.rod(0x5c6a70, [x + s * 0.1, y + 2.15, d.mid + h * (w + 0.1)], [x + s * 0.1, y + 2.15, to], 0.036); b.rod(0xd5dadc, [x + s * 0.1, y + 2.15, d.mid - h * 0.3], [x + s * 0.1, y + 2.15, d.mid + h * (w + 0.1)], 0.016);
  for (const k of [-1, 1]) {
    // Handle, lamps and bell stand beside the opening, on both sides of the bulkhead
    const c = d.mid - h * (w + 0.21), face = k === s ? 0.05 : -0.05, out = (t: number) => face + (k === s ? t : -t), at = (t: number) => x + s * out(t); box(0x8c989d, deep(face, out(0.09)), y + 1.12, y + 1.5, [c - 0.085, c + 0.085]); b.rod(0xc23a2b, [at(0.09), y + 1.3, c], [at(0.17), y + 1.36, c], 0.02); b.rod(0xc23a2b, [at(0.17), y + 1.36, c], [at(0.17), y + 1.16, c], 0.014); b.rod(0x9aa3a5, [at(0.03), y + 1.5, c], [at(0.03), y + 2.1, c], 0.012);
    box(DARK, deep(face, out(0.05)), y + 1.56, y + 1.84, [c - 0.07, c + 0.07]); b.add(0xb8392f, new THREE.SphereGeometry(0.075, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2).rotateZ(-k * Math.PI / 2).translate(at(0.01), y + 1.97, c), 0.3);
    // The plates hang where the open leaf covers them on one side; nobody needs them there while the door is open
    const p = d.mid + h * (w + 0.55), turn = k > 0 ? 1 : 3, o = x + k * 0.06; signs.put(`Watertight door ${d.no}`, [o, y + 1.72, p], turn, 0.74, 0.15, { back: '#1f4f7a', ink: '#ffffff' }); signs.put(k === s ? d.back! : d.name, [o, y + 1.55, p], turn, 0.74, 0.13); signs.put('Can close at any time.\nDo not stop in the doorway', [o, y + 1.32, p], turn, 0.74, 0.24, { back: '#f1c21b', size: 0.72, rows: 2 });
  }
}
/** Lamps of the watertight doors: green when shut, red when not, and a yellow one that flashes while the leaf moves. */
const LAMPS = { green: 0x23d06a, red: 0xff3b2f, amber: 0xffb020 }, lampOff = new THREE.MeshBasicMaterial({ color: 0x20282c }), doorLamp = Object.fromEntries(Object.entries(LAMPS).map(([k, c]) => [k, new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(1.4) })])) as Record<keyof typeof LAMPS, THREE.MeshBasicMaterial>;
/** The leaf of a watertight door, which slides aside, and its lamps. */
export function slidingLeaf(d: Door, y: number, group: THREE.Object3D, material: THREE.Material): Leaf {
  const b = new Build(), s = d.into, h = d.hinge, w = d.width / 2 + 0.07, put = (color: number, p: number, q: number, y0: number, y1: number, z0: number, z1: number) => b.box(color, Math.min(s * p, s * q), Math.max(s * p, s * q), y0, y1, z0, z1, 0.5);
  put(0x8fa6ae, 0.066, 0.1, 0.035, 2.05, -w, w); for (const at of [0.3, 0.75, 1.2, 1.65]) put(0x7f969e, 0.1, 0.135, at, at + 0.07, -w + 0.02, w - 0.02); for (const z of [-w + 0.02, w - 0.08]) put(0x7f969e, 0.1, 0.135, 0.06, 2.03, z, z + 0.06);
  // Black and yellow along the edge that closes
  const edge = -h * (w - 0.035); for (let i = 0; i < 12; i++) for (const [p, q] of [[0.061, 0.066], [0.1351, 0.137]]) put(i % 2 ? 0x24292c : YELLOW, p, q, 0.06 + i * 0.164, 0.06 + (i + 1) * 0.164, edge - 0.03, edge + 0.03);
  const mesh = new THREE.Mesh(b.geometry(), material), lamps = (['green', 'red', 'amber'] as const).map((name, i) => { const c = -h * (d.width / 2 + 0.21), m = new THREE.Mesh(mergeGeometries([-1, 1].map((k) => new THREE.CylinderGeometry(0.028, 0.028, 0.03, 12).rotateZ(Math.PI / 2).translate(k * 0.11, 1.64 + (i === 1 ? 0.12 : i === 2 ? 0.06 : 0), c))), lampOff); m.position.set(d.at, y, d.mid); group.add(m); return { m, name }; }); mesh.userData.moves = true; group.add(mesh);
  const light = (name: keyof typeof LAMPS, on: boolean) => { lamps.find((l) => l.name === name)!.m.material = on ? doorLamp[name] : lampOff; };
  const move = (open: number) => { mesh.position.set(d.at, y, d.mid + h * open * (d.width + 0.1)); light('green', open === 0); light('red', open > 0); light('amber', open > 0 && open < 1 && performance.now() % 500 < 260); }; move(0); return { door: d, shown: 0, move };
}
/** Loaded models at their places. */
export function fill(group: THREE.Group, puts: Put[], models: Map<string, Awaited<ReturnType<typeof parts>>>) {
  const by = new Map<string, THREE.Matrix4[]>(); for (const [p, m] of puts) by.set(p, [...by.get(p) ?? [], m]);
  for (const [piece, list] of by) for (const { geometry, material } of models.get(piece)!) { const m = new THREE.InstancedMesh(geometry, piece === 'escape_route_light' ? glowing(material) : material, list.length); list.forEach((at, i) => m.setMatrixAt(i, at)); m.computeBoundingSphere(); group.add(m); }
}

// ---------------------------------------------------------------------------------------------------------------------
// Below deck: painted steel, stairs, rails and gratings
// ---------------------------------------------------------------------------------------------------------------------
export const PAINT = 0xe6eae2, FRAME = 0xd3dad0, HANDRAIL = 0xe3b23c, GRATE = 0x7c878c, PIPE = 0xc8cdcd, SEA = 0x2f8f5b, BLUE = 0x3f7fb5, RED = 0xb8392f, BROWN = 0x7a5a3c, YELLOW = 0xe9c13b;
export const box3 = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number) => new THREE.Box3(new THREE.Vector3(Math.min(x0, x1), y0, Math.min(z0, z1)), new THREE.Vector3(Math.max(x0, x1), y1, Math.max(z0, z1)));
/** From `a` to `b` on one side of the ship, port when `d` is negative. */
export const span = (d: number, a: number, b: number): [number, number] => d > 0 ? [a, b] : [-b, -a];
/** Steps, sides and hand rails of a stair. */
export function stair(b: Build, f: Flight, rails = HANDRAIL) {
  const n = Math.round((f.y1 - f.y0) / 0.235), way = Math.sign(f.to - f.from), h = f.width / 2, p = (u: number, y: number, v: number): V3 => f.along === 'x' ? [u, y, v] : [v, y, u], put = (u0: number, u1: number, y0: number, y1: number, v0: number, v1: number, c: number) => { const [a, e] = u0 < u1 ? [u0, u1] : [u1, u0]; if (f.along === 'x') b.box(c, a, e, y0, y1, v0, v1, 0.5); else b.box(c, v0, v1, y0, y1, a, e, 0.5); };
  for (let i = 1; i < n; i++) { const u = f.from + (f.to - f.from) * i / n, y = f.y0 + (f.y1 - f.y0) * i / n; if (b.parted) { b.part('tread', GRATE, p(u + way * 0.07, y, f.mid), f.along === 'x' ? [-way, 0, 0] : [0, 0, -way], [0, 1, 0], [1, 1, h * 2 - 0.08]); continue; } put(u - way * 0.06, u + way * 0.2, y - 0.035, y, f.mid - h + 0.04, f.mid + h - 0.04, GRATE); put(u - way * 0.06, u - way * 0.035, y - 0.03, y + 0.002, f.mid - h + 0.04, f.mid + h - 0.04, YELLOW); }
  for (const k of [-1, 1]) {
    const v = f.mid + k * (h - 0.02), low = p(f.from, f.y0, v), high = p(f.to, f.y1, v); b.bar(GRATE, [low[0], low[1] - 0.05, low[2]], [high[0], high[1] - 0.05, high[2]], 0.24, 0.045);
    for (const up of [0.5, 0.95]) b.rod(rails, [low[0], low[1] + up, low[2]], [high[0], high[1] + up, high[2]], up > 0.8 ? 0.024 : 0.016); const posts = Math.max(2, Math.round((f.y1 - f.y0) / 1.3)); for (let i = 0; i <= posts; i++) { const q = low.map((c, j) => c + (high[j] - c) * i / posts) as V3; b.rod(rails, q, [q[0], q[1] + 0.95, q[2]], 0.02); if (b.parted && !i) b.part('foot', rails, q); if (b.parted && i % posts === 0) b.add(rails, new THREE.SphereGeometry(0.0245, 14, 8).translate(q[0], q[1] + 0.95, q[2])); }
  }
}
/** Rails round a floor, given as lines from corner to corner. */
export const rails = (b: Build, y: number, lines: [number, number, number, number][]) => { for (const [xa, za, xb, zb] of lines) if (Math.hypot(xb - xa, zb - za) > 0.08) { b.rail([xa, y, za], [xb, y, zb], HANDRAIL); b.bar(YELLOW, [xa, y + 0.06, za], [xb, y + 0.06, zb], 0.11, 0.012); } };
/** A floor of steel grating with its frame. */
export function grating(b: Build, lay: (m: THREE.Material, g: THREE.BufferGeometry) => void, r: readonly number[], y: number) {
  lay(grateSurface(), sheet(r[0], r[1], r[2], r[3], y)); for (const [p, q, s, t] of [[r[0], r[1], r[2], r[2] + 0.04], [r[0], r[1], r[3] - 0.04, r[3]], [r[0], r[0] + 0.04, r[2], r[3]], [r[1] - 0.04, r[1], r[2], r[3]]]) b.box(GRATE, p, q, y - 0.12, y + 0.003, s, t, 0.5); for (let x = r[0] + 1.2; x < r[1] - 0.6; x += 1.2) b.box(GRATE, x - 0.03, x + 0.03, y - 0.1, y - 0.03, r[2], r[3]);
}
/** Stairs in two lanes with their landings, between four posts. */
export function towerStairs(b: Build, lay: (m: THREE.Material, g: THREE.BufferGeometry) => void, t: Tower) {
  for (const f of flightsOf(t)) stair(b, f); const [x0, x1, z0, z1] = holeOf(t);
  for (const { k, y } of landingsOf(t)) { const r = landingOf(t, k), far = r[0] < Math.min(t.near, t.far) ? r[0] : r[1], near = far === r[0] ? r[1] : r[0]; grating(b, lay, r, y); rails(b, y, [[far, r[2], far, r[3]], [near, r[2], far, r[2]], [near, r[3], far, r[3]]]); }
  for (const x of [x0 + 0.02, x1 - 0.02]) for (const z of [z0 + 0.02, z1 - 0.02]) b.rod(STEEL, [x, t.y0, z], [x, t.y1 - 0.1, z], 0.05);
}
/** The inside of the ship's side between the frames at `xs` and the heights `ys`; `width` tells how far it is from the middle. */
export function platingOf(d: number, xs: number[], ys: number[], width: (x: number, y: number) => number) {
  const pos: number[] = [], idx: number[] = []; for (const y of ys) for (const x of xs) pos.push(x, y, d * width(x, y)); const n = xs.length; for (let j = 1; j < ys.length; j++) for (let i = 1; i < n; i++) { const p = (j - 1) * n + i - 1, q = p + 1, r = p + n, s = r + 1; if (d > 0) idx.push(p, r, q, q, r, s); else idx.push(p, q, r, q, s, r); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); const flat = g.toNonIndexed(); flat.computeVertexNormals(); flat.setIndex([...Array(flat.attributes.position.count).keys()]); return flat;
}
