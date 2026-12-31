// Deck gear on the hull: anchors, windlasses, winches with their mooring lines, bitts, fairleads and lifeboats.
// The models come from scripts/blender/equipment/deck.py. Each area of the ship is merged into one mesh. Metres.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { bodyGeometry, bodyMaterial, loadBody } from '../equipment';
import { COLOR } from './brand';
import { BOAT_DECK, RESCUE_BOAT } from './islands';
import { BOW, hull } from './ship';
import type { Ship } from './kit';

type P3 = [number, number, number];
type Fitting = 'anchor' | 'windlass' | 'mooring_winch' | 'bitts' | 'chock' | 'roller' | 'rope_coil' | 'lifeboat' | 'liferaft' | 'rescue_boat';
interface Item { model: Fitting; at: P3; turn?: number }
interface Line { points: P3[]; eye?: boolean }
interface Extra { model: Fitting; matrix: THREE.Matrix4 }
/** `single`: only to starboard; everything else is mirrored to port. */
interface Area { items: Item[]; lines: Line[]; single?: boolean }

const ROPE = 0xd8cba2, ROPE_R = 0.055, DRUM_TOP = 1.84, CHOCK_Y = 0.66, ROLLER_Y = 0.88, HALF = Math.PI / 2;
const v3 = (p: P3) => new THREE.Vector3(...p);

/** Fairlead at the ship's side: where it stands, which way it faces, and the way a line leaves through it. */
function sideChock(x: number, deck: number) {
  const y = deck + CHOCK_Y, n = hull.normal(x, y, 1), out = new THREE.Vector2(n.x, n.z).normalize(), z = hull.halfBreadth(x, y);
  return { item: { model: 'chock', at: [x, deck, z], turn: Math.atan2(out.x, out.y) } as Item, through: through([x, y, z], [out.x, out.y]) };
}
/** Inboard side, middle and outboard side of a fairlead, then the end of the line hanging outside with its eye. */
const through = ([x, y, z]: P3, [ox, oz]: [number, number]): P3[] => [[x - ox * 0.45, y - 0.12, z - oz * 0.45], [x, y - 0.2, z], [x + ox * 0.45, y - 0.24, z + oz * 0.45], [x + ox * 0.62, y - 0.7, z + oz * 0.62], [x + ox * 0.64, y - 1.7, z + oz * 0.64]];
/** A line round a pedestal roller lies on the side away from where it is going. */
function round(roller: P3, from: P3, to: P3): P3 {
  const at = v3(roller), bend = v3(to).sub(at).setY(0).normalize().sub(at.clone().sub(v3(from)).setY(0).normalize()).normalize();
  return [roller[0] - bend.x * 0.31, roller[1] + ROLLER_Y, roller[2] - bend.z * 0.31];
}

/** Starboard half of the forecastle. */
function bow(): Area {
  const y = BOW.deck, { windlassX, chainZ } = BOW, winch: P3 = [391, y, 4];
  const chocks = BOW.chocks.map((x) => sideChock(x, y)), roller: P3 = [387.6, y, 11], drum: P3 = [windlassX + 0.2, y + DRUM_TOP, chainZ + 1.65], bitts: P3 = [379, y, 17.6];
  const mouth = BOW.hawse, n = hull.normal(mouth[0], mouth[1] - 1.6, 1);
  hawseTurn.makeBasis(new THREE.Vector3(0, 1, 0).cross(n).normalize(), n.clone().cross(new THREE.Vector3(0, 1, 0).cross(n).normalize()), n);
  return {
    items: [
      { model: 'windlass', at: [windlassX, y, chainZ] }, { model: 'mooring_winch', at: winch }, ...chocks.map((c) => c.item), { model: 'roller', at: roller },
      { model: 'bitts', at: bitts }, { model: 'bitts', at: [385.5, y, 14.6], turn: 0.5 }, { model: 'bitts', at: [395, y, 9.6], turn: 0.7 }, { model: 'rope_coil', at: [376.4, y, 16.4] }, { model: 'rope_coil', at: [382.4, y, 14.2] }
    ],
    lines: [
      { points: [[bitts[0] - 0.75, y + 0.75, bitts[2] + 0.32], [bitts[0] + 0.2, y + 0.72, bitts[2] + 1.2], ...chocks[0].through], eye: true },
      { points: [drum, round(roller, drum, chocks[1].through[0]), ...chocks[1].through], eye: true },
      { points: [[winch[0] + 0.2, y + DRUM_TOP, winch[2] + 1.07], ...chocks[2].through], eye: true },
      { points: [[winch[0] + 0.2, y + DRUM_TOP, winch[2] - 2.42], ...chocks[3].through], eye: true }
    ]
  };
}
const hawseTurn = new THREE.Matrix4();

/** Starboard half of the aft mooring deck. The winches are turned round, so that they pull from aft. */
function stern(): Area {
  const y = hull.D, x = 9.5, aft = hull.xStart(y) + 0.35, inner = 7.5, outer = 20;
  const foot = y - 0.13; // the fairlead's ring rests on the deck
  const transom = (z: number) => ({ item: { model: 'chock', at: [aft, foot, z], turn: -HALF } as Item, through: through([aft, foot + CHOCK_Y, z], [-1, 0]) });
  const straight = [inner - 1.07, inner + 2.42, outer - 1.07].map((z) => ({ z, chock: transom(z) })), side = sideChock(2.5, foot), spring = sideChock(13, foot);
  for (const c of [side, spring]) c.item.at[2] -= 0.4;
  const roller: P3 = [4, y, 23.6], drum: P3 = [x - 0.2, y + DRUM_TOP, outer + 2.42];
  return {
    items: [
      ...[inner, outer].map((z): Item => ({ model: 'mooring_winch', at: [x, y, z], turn: Math.PI })), ...straight.map((s) => s.chock.item), side.item, spring.item, { model: 'roller', at: roller },
      { model: 'bitts', at: [3, y, 14.2], turn: HALF }, { model: 'bitts', at: [12.6, y, 25.2] }, { model: 'rope_coil', at: [4.6, y, 12] }, { model: 'rope_coil', at: [14.8, y, 24.9] }
    ],
    lines: [
      ...straight.map(({ z, chock }): Line => ({ points: [[x - 0.2, y + DRUM_TOP, z], ...chock.through], eye: true })),
      { points: [drum, round(roller, drum, side.through[0]), ...side.through], eye: true },
      { points: [[11.85, y + 0.75, 25.52], [12.4, y + 0.72, 26.4], ...spring.through], eye: true }
    ]
  };
}

function rope({ points, eye }: Line): THREE.BufferGeometry[] {
  const pts: THREE.Vector3[] = [];
  points.map(v3).forEach((p, i, all) => { const a = all[i - 1], l = a?.distanceTo(p) ?? 0; if (l > 3) for (const t of [0.3, 0.7]) pts.push(a.clone().lerp(p, t).setY(a.y + (p.y - a.y) * t - l * 0.012)); pts.push(p); });
  const out: THREE.BufferGeometry[] = [new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'centripetal'), pts.length * 5, ROPE_R, 7)];
  if (eye) { const end = pts.at(-1)!; out.push(new THREE.TorusGeometry(0.3, ROPE_R, 6, 20).scale(0.6, 1, 1).translate(end.x, end.y - 0.3, end.z)); }
  return out;
}

/** The winches' green would vanish on the green deck, so on this ship they are ochre. */
function repaint(model: Fitting, g: THREE.BufferGeometry) {
  const c = g.attributes.tint; if (model === 'lifeboat' || model === 'rescue_boat') return g;
  const o = COLOR.ochre; for (let i = 0; i < c.count; i++) if (c.getY(i) > c.getX(i) * 1.3 && c.getY(i) > c.getZ(i) * 1.1) c.setXYZ(i, (o >> 16) / 255, (o >> 8 & 255) / 255, (o & 255) / 255);
  return g;
}
async function build(area: Area, extra: Extra[] = [], pipe?: THREE.BufferGeometry): Promise<THREE.BufferGeometry> {
  const parts: THREE.BufferGeometry[] = [], UP = new THREE.Vector3(0, 1, 0), ONE = new THREE.Vector3(1, 1, 1);
  const placed = [...area.items.map(({ model, at, turn = 0 }) => ({ model, matrix: new THREE.Matrix4().compose(v3(at), new THREE.Quaternion().setFromAxisAngle(UP, turn), ONE) })), ...extra];
  for (const { model, matrix } of placed) parts.push(repaint(model, (await loadBody(model)).clone()).applyMatrix4(matrix));
  for (const g of area.lines.flatMap(rope)) parts.push(bodyGeometry(g, ROPE, 0.9));
  if (pipe) parts.push(bodyGeometry(pipe, 0x2a3034, 0.7));
  // The port side is the mirror image, with its triangles turned the right way out again
  const half = mergeGeometries(parts); if (area.single) return half; const port = half.clone().applyMatrix4(new THREE.Matrix4().makeScale(1, 1, -1)), index = port.index!;
  for (let i = 0; i < index.count; i += 3) { const a = index.getX(i); index.setX(i, index.getX(i + 1)); index.setX(i + 1, a); }
  return mergeGeometries([half, port]);
}

/** Load the deck gear onto the ship. `onLoad` runs when an area is in place. */
export function addFittings(ship: Ship, onLoad?: () => void) {
  const fore = bow(), anchor = new THREE.Matrix4().makeTranslation(...BOW.hawse).multiply(hawseTurn);
  // The hawse pipe, from the deck down to the anchor
  const pipe = new THREE.TubeGeometry(new THREE.LineCurve3(new THREE.Vector3(BOW.windlassX + 6.35, BOW.deck, BOW.chainZ), new THREE.Vector3(0, 0, -1.4).applyMatrix4(anchor)), 1, 0.88, 24);
  const boats: Area = { items: [{ model: 'lifeboat', at: [BOAT_DECK.x, BOAT_DECK.y, BOAT_DECK.z] }, ...[-3.6, -1.9].map((d) => ({ model: 'liferaft' as const, at: [BOAT_DECK.x + d, hull.D, BOAT_DECK.z + 0.7] as P3 }))], lines: [] };
  const rescue: Area = { items: [{ model: 'rescue_boat', at: [RESCUE_BOAT.x, RESCUE_BOAT.y, RESCUE_BOAT.z] }], lines: [], single: true };
  for (const [name, job] of [['Forecastle', () => build(fore, [{ model: 'anchor', matrix: anchor }], pipe)], ['AftMooringDeck', () => build(stern())], ['Lifeboats', () => build(boats)], ['RescueBoat', () => build(rescue)]] as const)
    job().then((g) => { ship.mesh([bodyMaterial, bodyMaterial], g).name = name; ship.refresh(); onLoad?.(); }).catch((err) => console.warn(`${name}: deck gear did not load`, err));
}
