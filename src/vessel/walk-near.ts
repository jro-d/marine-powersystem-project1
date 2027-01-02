// The ship's outside as somebody on the walk sees it from an arm's length: rails with bent ends, rounded corners and posts on foot plates,
// stairs with real treads, and the small parts of the open deck modelled in Blender (scripts/blender/equipment/walkkit.py and deckkit.py).
// The ship notes what belongs where while it is built (Ship.fine); its plain shapes make way for this while somebody walks. Metres.
import * as THREE from 'three';
import { breathe, join, steps } from './lean';
import { bodyGeometry, bodyMaterial } from './equipment';
import type { Ship } from './twin-island/kit';
import { REEFER_REACH, reeferLabels } from './twin-island/reefer-power';
import { grateSurface, sheetWith } from './walk-kit';
import { loadBridgeParts, loadDeckParts, loadWalkParts, partMatrix, railParts, walkPart, type PartName } from './walk-parts';

type V3 = THREE.Vector3Tuple;
/** Metres of ship drawn together, so that what lies behind the eye costs nothing. */
const LENGTH = 20;
/** Parts that stand there a hundred times are drawn as copies of one. */
const COPIES = new Set<PartName>(['post', 'tread', 'stay', 'cleat', 'shoe', 'ring', 'socket', 'reeferon', 'reeferoff', 'reeferfed', 'reeferstowed']);

export async function buildNear(ship: Ship) {
  await breathe(); await Promise.all([loadWalkParts(), loadDeckParts(), loadBridgeParts()]); const { rails, stairs, parts, boxes, grates } = ship.fine;
  await breathe(); const merged = new Map<number, THREE.BufferGeometry[]>(), copies = new Map<string, { at: number; name: PartName; color: number; list: THREE.Matrix4[] }>(), place = (x: number) => Math.floor(x / LENGTH);
  await breathe(); const add = (x: number, g: THREE.BufferGeometry) => { const k = place(x); const l = merged.get(k); if (l) l.push(g); else merged.set(k, [g]); };
  await breathe(); const put = (name: PartName, color: number, at: V3, x: V3, y: V3 = [0, 1, 0], scale: V3 = [1, 1, 1]) => {
    if (!COPIES.has(name)) { add(at[0], walkPart(name, color, at, x, y, scale)); return; }
    const k = place(at[0]), key = `${k}|${name}|${color}`; if (!copies.has(key)) copies.set(key, { at: k, name, color, list: [] }); copies.get(key)!.list.push(partMatrix(at, x, y, scale));
  };
  await breathe(); const rod = (color: number, a: V3, b: V3, r: number) => { const A = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(A), l = d.length(); if (l < 0.01) return; add((a[0] + b[0]) / 2, bodyGeometry(new THREE.CylinderGeometry(r, r, l, 14, 1, true).translate(0, l / 2, 0).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())).translate(...a), color, 0.46)); };
  await breathe(); for (const g of await steps(railParts(rails, rod, put))) { g.computeBoundingBox(); add((g.boundingBox!.min.x + g.boundingBox!.max.x) / 2, g); }
  await breathe();
  await breathe(); for (const { a, b, width, color } of stairs) {
    await breathe(); const run = new THREE.Vector3(b[0] - a[0], 0, b[2] - a[2]), l = run.length(), rise = b[1] - a[1]; run.divideScalar(l); const up = Math.sign(rise) || 1, n = Math.round(Math.abs(rise) / 0.2), deep = Math.max(1, (l / n + 0.02) / 0.26) /* no gap between the treads of a stair that is not steep */, down: V3 = [-run.x * up, 0, -run.z * up];
    await breathe(); const on = (t: number, side: number, h: number): V3 => [a[0] + run.x * l * t - run.z * side, a[1] + rise * t + h, a[2] + run.z * l * t + run.x * side];
    await breathe(); for (let i = 1; i < n; i++) put('tread', color, on(i / n, 0, 0), down, [0, 1, 0], [deep, 1, width - 0.06]);
    await breathe(); const slope = Math.atan2(rise, l), long = Math.hypot(l, rise), turn = new THREE.Matrix4().makeBasis(run.clone(), new THREE.Vector3(0, 1, 0), run.clone().cross(new THREE.Vector3(0, 1, 0)));
    await breathe(); for (const s of [-1, 1]) {
      await breathe(); const side = s * width / 2, mid = on(0.5, side, -0.02); for (const [h, t, y] of [[0.24, 0.012, 0], [0.012, 0.06, 0.12], [0.012, 0.06, -0.12]] as const) add(mid[0], bodyGeometry(new THREE.BoxGeometry(long, h, t).translate(0, y, 0).rotateZ(slope).applyMatrix4(turn).translate(...mid), color, 0.5));
      await breathe(); for (const h of [0.4, 0.75, 1.1]) rod(color, on(0, side, h), on(1, side, h), 0.0242); const posts = Math.max(1, Math.round(l / 1.4)); for (let i = 0; i <= posts; i++) put('post', color, on(i / posts, side, 0), run.toArray());
    }
  }
  await breathe(); for (const p of parts) put(p.name, p.color, p.at, p.x, undefined, p.scale);
  await breathe(); for (const { color, at, size } of boxes) add(at[0], bodyGeometry(new THREE.BoxGeometry(...size).translate(...at), color, 0.6));
  await breathe();
  await breathe(); const meshes: THREE.Mesh[] = []; for (const list of merged.values()) { const g = join(list); g.computeBoundingSphere(); meshes.push(new THREE.Mesh(g, bodyMaterial)); }
  await breathe(); for (const { name, color, list } of copies.values()) { const m = new THREE.InstancedMesh(walkPart(name, color, [0, 0, 0]), bodyMaterial, list.length); list.forEach((q, i) => m.setMatrixAt(i, q)); m.computeBoundingSphere(); if (name.startsWith('reefer')) m.userData.reach = REEFER_REACH; meshes.push(m); }
  // Floors of steel grating
  await breathe(); const floors = new Map<number, THREE.BufferGeometry[]>(); for (const { x0, x1, z0, z1, y, holes } of grates) { const k = place(x0); floors.set(k, [...floors.get(k) ?? [], sheetWith(holes, x0, x1, z0, z1, y)]); } for (const list of floors.values()) meshes.push(new THREE.Mesh(join(list), grateSurface()));
  await breathe(); meshes.push(...reeferLabels()); ship.addNear(meshes);
}
