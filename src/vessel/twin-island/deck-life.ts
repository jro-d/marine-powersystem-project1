// People and access on deck: seafarers at true size, the accommodation ladder with a pilot boarding, and the flags above the bridge. Metres.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { bodyGeometry, bodyMaterial } from '../equipment';
import { BOAT_BLUE, COLOR, RUST_RED, css } from './brand';
import { BEAM, DEPTH as D, DRAUGHT as T } from './frame';
import { BOW, hull } from './ship';
import { stair } from './islands';
import { canvasTexture, type Ship } from './kit';

type P3 = [number, number, number];
const v3 = (p: P3) => new THREE.Vector3(...p);

/** Tube of changing thickness through the points: arms, legs, fingers. */
function limb(points: P3[], radii: number[], sides = 12): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(points.map(v3), false, 'centripetal'), n = (points.length - 1) * 6, g = new THREE.TubeGeometry(curve, n, 1, sides), p = g.attributes.position, c = new THREE.Vector3(), q = new THREE.Vector3();
  for (let i = 0; i <= n; i++) {
    const u = curve.getUtoTmapping(i / n, 0) * (radii.length - 1), k = Math.min(radii.length - 2, Math.floor(u)), r = THREE.MathUtils.lerp(radii[k], radii[k + 1], u - k); curve.getPointAt(i / n, c);
    for (let j = 0; j <= sides; j++) { const a = i * (sides + 1) + j; q.fromBufferAttribute(p, a).sub(c).multiplyScalar(r).add(c); p.setXYZ(a, q.x, q.y, q.z); }
  }
  g.computeVertexNormals(); return g;
}
/** Body lofted through level ellipses: [height, x centre, half depth, half width]. */
function loft(rings: [number, number, number, number][], sides = 22): THREE.BufferGeometry {
  const n = rings.length * 4, pos: number[] = [], uv: number[] = [], idx: number[] = [];
  for (let i = 0; i <= n; i++) {
    const u = i / n * (rings.length - 1), k = Math.min(rings.length - 2, Math.floor(u)), t = u - k, e = t * t * (3 - 2 * t), at = (j: number) => THREE.MathUtils.lerp(rings[k][j], rings[k + 1][j], j ? e : t);
    for (let j = 0; j <= sides; j++) { const a = j / sides * Math.PI * 2; pos.push(at(1) + Math.cos(a) * at(2), at(0), Math.sin(a) * at(3)); uv.push(j / sides, i / n); if (i < n && j < sides) { const v = i * (sides + 1) + j; idx.push(v, v + sides + 1, v + 1, v + 1, v + sides + 1, v + sides + 2); } }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
const ball = (x: number, y: number, z: number, rx: number, ry = rx, rz = rx) => new THREE.SphereGeometry(1, 16, 12).scale(rx, ry, rz).translate(x, y, z);

/** A deckhand 1.80 m tall in boiler suit, helmet, life vest, gloves and boots, facing +x. */
function seafarer(pose: 'radio' | 'wave' | 'lookout' | 'climb', suit: number, helmet: number, skin: number): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [], add = (g: THREE.BufferGeometry, c: number, r = 0.8) => parts.push(bodyGeometry(g, c, r)), BOOT = 0x1d1f22, TAPE = 0xe9efd2, VEST = 0xf2c21a, GLOVE = 0x3b4046;
  for (const k of [-1, 1]) {
    const z = k * 0.105, foot = k * 0.135, fwd = pose === 'radio' ? k * 0.07 : k * -0.04;
    if (pose === 'climb') { // one foot a step higher than the other
      const up = k > 0 ? 0.33 : 0, knee: P3 = [0.16 + up * 0.35, 0.6 + up * 0.72, z * 1.2], ankle: P3 = [0.03, 0.14 + up, foot];
      add(limb([[0, 0.94, z], knee, [ankle[0], ankle[1] + 0.02, ankle[2]]], [0.105, 0.082, 0.068]), suit); add(limb([[knee[0] * 0.5, (knee[1] + ankle[1]) / 2 - 0.04, foot], ankle, [0.03, 0.06 + up, foot]], [0.076, 0.064, 0.06]), BOOT, 0.55); add(ball(0.09, 0.055 + up, foot, 0.14, 0.055, 0.054), BOOT, 0.55);
    } else {
    add(limb([[0, 0.94, z], [0.015 + fwd * 0.4, 0.7, z * 1.08], [0.03 + fwd * 0.7, 0.5, foot * 0.95], [fwd, 0.28, foot], [fwd - 0.01, 0.15, foot]], [0.105, 0.098, 0.077, 0.074, 0.07]), suit);
    add(limb([[fwd - 0.01, 0.27, foot], [fwd - 0.012, 0.14, foot], [fwd - 0.01, 0.06, foot]], [0.07, 0.062, 0.06]), BOOT, 0.55); add(ball(fwd + 0.06, 0.055, foot, 0.145, 0.055, 0.054), BOOT, 0.55); add(new THREE.BoxGeometry(0.29, 0.025, 0.1).translate(fwd + 0.05, 0.0125, foot), 0x0d0e10);
    add(limb([[fwd * 0.9 + 0.005, 0.4, foot], [fwd * 0.95, 0.35, foot]], [0.081, 0.081]), TAPE, 0.35);
    }
    // Shoulder, elbow, wrist
    const arm: P3[] = pose === 'climb' ? [[0, 1.42, k * 0.19], [0.17, 1.3 + (k > 0 ? 0 : 0.14), k * 0.27], [0.24, 1.46 + (k > 0 ? 0 : 0.22), k * 0.25], [0.27, 1.6 + (k > 0 ? 0 : 0.3), k * 0.23]] : pose === 'lookout' ? [[0, 1.42, k * 0.19], [0.13, 1.25, k * 0.31], [0.2, 1.44, k * 0.22], [0.17, 1.6, k * 0.1]] : pose === 'radio' && k > 0 ? [[0, 1.42, 0.19], [0.03, 1.17, 0.29], [0.2, 1.24, 0.25], [0.19, 1.47, 0.12]] : pose === 'wave' && k > 0 ? [[0, 1.42, 0.19], [0.02, 1.5, 0.42], [0.05, 1.74, 0.5], [0.06, 1.88, 0.47]] : [[0, 1.42, k * 0.19], [-0.02, 1.17, k * 0.265], [0.05, 0.98, k * 0.28], [0.1, 0.87, k * 0.265]];
    add(limb([arm[0], arm[1], arm[2], arm[3]], [0.073, 0.057, 0.05, 0.043]), suit); add(ball(arm[0][0], arm[0][1] - 0.005, arm[0][2] - k * 0.01, 0.078), suit);
    const wrist = v3(arm[3]), dir = wrist.clone().sub(v3(arm[2])).normalize(), hand = wrist.clone().addScaledVector(dir, 0.055), tip = wrist.clone().addScaledVector(dir, 0.16);
    add(limb([arm[3], hand.toArray() as P3, tip.toArray() as P3], [0.044, 0.05, 0.02], 10), GLOVE); add(limb([hand.toArray() as P3, hand.clone().add(new THREE.Vector3(0.055, 0.04, -k * 0.02)).toArray() as P3], [0.02, 0.013], 8), GLOVE);
    const cuff = v3(arm[2]).lerp(wrist, 0.35); add(limb([cuff.toArray() as P3, cuff.clone().addScaledVector(dir, 0.05).toArray() as P3], [0.055, 0.053]), TAPE, 0.35);
    add(ball(0.0, 1.655, k * 0.079, 0.02, 0.032, 0.012), skin, 0.65);
  }
  add(loft([[0.86, 0, 0.1, 0.15], [0.95, 0, 0.125, 0.182], [1.06, 0.005, 0.112, 0.162], [1.2, 0.005, 0.118, 0.172], [1.36, 0, 0.12, 0.196], [1.45, -0.005, 0.095, 0.17], [1.505, -0.005, 0.06, 0.075]]), suit);
  add(loft([[1.045, 0.005, 0.12, 0.17], [1.085, 0.005, 0.12, 0.17]]), BOOT, 0.5); // belt
  add(loft([[1.1, 0.01, 0.135, 0.18], [1.2, 0.012, 0.15, 0.188], [1.36, 0.008, 0.15, 0.2], [1.455, 0, 0.115, 0.145]]), VEST, 0.75); add(loft([[1.2, 0.012, 0.155, 0.193], [1.245, 0.012, 0.156, 0.195]]), TAPE, 0.35);
  add(limb([[-0.005, 1.48, 0], [0.004, 1.58, 0]], [0.06, 0.055]), skin, 0.65);
  add(ball(0.005, 1.665, 0, 0.097, 0.118, 0.078), skin, 0.65); add(ball(0.035, 1.605, 0, 0.066, 0.055, 0.056), skin, 0.65); add(ball(0.104, 1.65, 0, 0.018, 0.026, 0.014), skin, 0.65);
  for (const k of [-1, 1]) add(ball(0.09, 1.675, k * 0.032, 0.01, 0.009, 0.014), 0x1a1512, 0.3);
  add(new THREE.SphereGeometry(1, 22, 10, 0, Math.PI * 2, 0, Math.PI / 2).scale(0.13, 0.115, 0.112).translate(-0.002, 1.695, 0), helmet, 0.35); add(new THREE.CylinderGeometry(1, 1, 0.012, 24).scale(0.152, 1, 0.122).translate(0.014, 1.697, 0), helmet, 0.35); add(limb([[-0.11, 1.795, 0], [0, 1.815, 0], [0.1, 1.79, 0]], [0.01, 0.014, 0.01], 8), helmet, 0.35);
  if (pose === 'lookout') for (const k of [-1, 1]) add(new THREE.CylinderGeometry(0.034, 0.024, 0.15, 12).rotateZ(-Math.PI / 2).translate(0.2, 1.675, k * 0.036), 0x15171a, 0.4);
  if (pose === 'radio') { add(new THREE.BoxGeometry(0.04, 0.13, 0.06).translate(0.215, 1.585, 0.1), 0x15171a, 0.5); add(limb([[0.215, 1.65, 0.12], [0.215, 1.78, 0.12]], [0.007, 0.005], 6), 0x15171a, 0.5); }
  return mergeGeometries(parts)!;
}
/** Where they stand, and which way they face (radians from the bow, towards port). */
export const crewPlaces = (): { at: P3; turn: number }[] => [{ at: [397.2, BOW.deck, -1.2], turn: 0.25 }, { at: [2.3, D, -1.4], turn: Math.PI }, { at: [285.75, 65.24, -25.6], turn: 0.55 }, { at: [PILOT_X, T + 4.15, -BEAM / 2 - 0.36], turn: -Math.PI / 2 }];
function addCrew(s: Ship) {
  const people = [seafarer('radio', 0xe0561c, 0xf3f5f4, 0xb97f5c), seafarer('wave', 0x1f3f66, 0xf0b91e, 0x8d5a3c), seafarer('lookout', 0x1f3f66, 0xf3f5f4, 0xc68f6a), seafarer('climb', 0x26313c, 0xf3f5f4, 0xb97f5c)];
  const places = crewPlaces(), g = mergeGeometries(people.map((p, i) => p.rotateY(places[i].turn).translate(...places[i].at)))!;
  s.mesh([bodyMaterial, bodyMaterial], g).name = 'Seafarers';
}

/** Accommodation ladder abaft the forward island, stowed to starboard. To port it is lowered halfway, clear of the sea, and a pilot ladder hangs beside its foot for the climb from the boat. */
export const LADDER = { x: 265.2, foot: [247.2, T + 9] as [number, number] };
/** Where the pilot ladder hangs, just abaft the lower platform. */
export const PILOT_X = LADDER.foot[0] - 2.35;
export function accommodationLadder(s: Ship) {
  for (const side of [-1, 1]) {
    const wall = hull.halfBreadth(LADDER.x, D), z = side * (wall + 0.85), down = side < 0, [fx, fy] = LADDER.foot, bottom = down ? fy : D - 1.15, top = D - 0.05;
    // Turntable platform at deck level, with its brackets on the shell
    s.box('gear', LADDER.x + 0.9, top - 0.06, z, 2, 0.12, 1.5); for (const x of [LADDER.x + 0.1, LADDER.x + 1.7]) s.beam('gear', [x, top - 1.3, side * wall], [x, top - 0.15, side * (wall + 1.5)], 0.14, 0.1);
    s.rail([[LADDER.x + 0.1, top, z + side * 0.7], [LADDER.x + 1.85, top, z + side * 0.7], [LADDER.x + 1.85, top, side * wall]], 1.05, 0.9, 'gear');
    if (down) {
      stair(s, [fx, bottom, z], [LADDER.x - 0.1, top, z], 0.95, 'gear');
      // Lower platform, open at its after end, where the pilot steps across
      s.box('gear', fx - 0.85, bottom - 0.04, z, 1.7, 0.1, 1.4); s.rail([[fx, bottom, z + side * 0.65], [fx - 1.65, bottom, z + side * 0.65]], 1.05, 0.8, 'gear'); s.tube('dark', [fx - 1.7, bottom - 0.12, z - 0.6], [fx - 1.7, bottom - 0.12, z + 0.6], 0.14);
      for (const t of [0.12, 0.5]) { const x = fx + (LADDER.x - fx) * t, y = bottom + (top - bottom) * t; s.box('gear', x, y - 0.22, side * (wall + 0.25), 0.3, 0.2, 0.5); } // rubbing pads on the shell
    } else {
      s.beam('gear', [fx, top - 0.5, z - 0.05], [LADDER.x - 0.1, top - 0.5, z - 0.05], 0.95, 0.1); for (const h of [-0.95, -0.05]) s.beam('gear', [fx, top + h, z], [LADDER.x - 0.1, top + h, z], 0.12, 0.26);
      for (let x = fx + 0.4; x < LADDER.x; x += 0.55) s.box('gear', x, top - 0.5, z + side * 0.08, 0.06, 0.8, 0.2);
    }
    // Davits, falls, winch and lifebuoy light at the rail
    for (const [x, reach] of [[fx + 1.2, 1.1], [fx + 10, 1.1]]) {
      s.tube('gear', [x, D, side * (wall - 0.9)], [x, D + 2.5, side * (wall - 0.9)], 0.11); s.beam('gear', [x, D + 2.45, side * (wall - 0.95)], [x, D + 2.7, side * (wall + reach)], 0.2, 0.14); s.beam('gear', [x, D + 1.5, side * (wall - 0.9)], [x, D + 2.55, side * (wall + 0.1)], 0.12, 0.1);
      const t = (x - fx) / (LADDER.x - fx), y = down ? bottom + (top - bottom) * t : top; for (const k of [-0.45, 0.45]) s.tube('dark', [x, D + 2.68, z + k * 0.3], [x, y + 0.05, z + k], 0.022);
    }
    s.box('gear', fx + 5.6, D + 0.55, side * (wall - 1.6), 1.2, 0.9, 0.9); s.tube('dark', [fx + 4.6, D + 0.6, side * (wall - 1.6)], [fx + 6.5, D + 0.6, side * (wall - 1.6)], 0.3);
    s.tube('gear', [LADDER.x + 2.3, D, side * (wall - 0.5)], [LADDER.x + 2.3, D + 2.4, side * (wall - 0.5)], 0.05); s.box('lamp', LADDER.x + 2.3, D + 2.4, side * (wall - 0.3), 0.3, 0.14, 0.4);
  }
}

// Marks of the three AI tools this simulator was built with, as 24 x 24 outlines
const GEMINI = 'M11.04 19.32Q12 21.51 12 24q0-2.49.93-4.68.96-2.19 2.58-3.81t3.81-2.55Q21.51 12 24 12q-2.49 0-4.68-.93a12.3 12.3 0 0 1-3.81-2.58 12.3 12.3 0 0 1-2.58-3.81Q12 2.49 12 0q0 2.49-.96 4.68-.93 2.19-2.55 3.81a12.3 12.3 0 0 1-3.81 2.58Q2.49 12 0 12q2.49 0 4.68.96 2.19.93 3.81 2.55t2.55 3.81';
const CLAUDE = 'm4.7144 15.9555 4.7174-2.6471.079-.2307-.079-.1275h-.2307l-.7893-.0486-2.6956-.0729-2.3375-.0971-2.2646-.1214-.5707-.1215-.5343-.7042.0546-.3522.4797-.3218.686.0608 1.5179.1032 2.2767.1578 1.6514.0972 2.4468.255h.3886l.0546-.1579-.1336-.0971-.1032-.0972L6.973 9.8356l-2.55-1.6879-1.3356-.9714-.7225-.4918-.3643-.4614-.1578-1.0078.6557-.7225.8803.0607.2246.0607.8925.686 1.9064 1.4754 2.4893 1.8336.3643.3035.1457-.1032.0182-.0728-.164-.2733-1.3539-2.4467-1.445-2.4893-.6435-1.032-.17-.6194c-.0607-.255-.1032-.4674-.1032-.7285L6.287.1335 6.6997 0l.9957.1336.419.3642.6192 1.4147 1.0018 2.2282 1.5543 3.0296.4553.8985.2429.8318.091.255h.1579v-.1457l.1275-1.706.2368-2.0947.2307-2.6957.0789-.7589.3764-.9107.7468-.4918.5828.2793.4797.686-.0668.4433-.2853 1.8517-.5586 2.9021-.3643 1.9429h.2125l.2429-.2429.9835-1.3053 1.6514-2.0643.7286-.8196.85-.9046.5464-.4311h1.0321l.759 1.1293-.34 1.1657-1.0625 1.3478-.8804 1.1414-1.2628 1.7-.7893 1.36.0729.1093.1882-.0183 2.8535-.607 1.5421-.2794 1.8396-.3157.8318.3886.091.3946-.3278.8075-1.967.4857-2.3072.4614-3.4364.8136-.0425.0304.0486.0607 1.5482.1457.6618.0364h1.621l3.0175.2247.7892.522.4736.6376-.079.4857-1.2142.6193-1.6393-.3886-3.825-.9107-1.3113-.3279h-.1822v.1093l1.0929 1.0686 2.0035 1.8092 2.5075 2.3314.1275.5768-.3218.4554-.34-.0486-2.2039-1.6575-.85-.7468-1.9246-1.621h-.1275v.17l.4432.6496 2.3436 3.5214.1214 1.0807-.17.3521-.6071.2125-.6679-.1214-1.3721-1.9246L14.38 17.959l-1.1414-1.9428-.1397.079-.674 7.2552-.3156.3703-.7286.2793-.6071-.4614-.3218-.7468.3218-1.4753.3886-1.9246.3157-1.53.2853-1.9004.17-.6314-.0121-.0425-.1397.0182-1.4328 1.9672-2.1796 2.9446-1.7243 1.8456-.4128.164-.7164-.3704.0667-.6618.4008-.5889 2.386-3.0357 1.4389-1.882.929-1.0868-.0062-.1579h-.0546l-6.3385 4.1164-1.1293.1457-.4857-.4554.0608-.7467.2307-.2429 1.9064-1.3114Z';
const OPENAI = 'M22.2819 9.8211a5.9847 5.9847 0 0 0-.5157-4.9108 6.0462 6.0462 0 0 0-6.5098-2.9A6.0651 6.0651 0 0 0 4.9807 4.1818a5.9847 5.9847 0 0 0-3.9977 2.9 6.0462 6.0462 0 0 0 .7427 7.0966 5.98 5.98 0 0 0 .511 4.9107 6.051 6.051 0 0 0 6.5146 2.9001A5.9847 5.9847 0 0 0 13.2599 24a6.0557 6.0557 0 0 0 5.7718-4.2058 5.9894 5.9894 0 0 0 3.9977-2.9001 6.0557 6.0557 0 0 0-.7475-7.0729zm-9.022 12.6081a4.4755 4.4755 0 0 1-2.8764-1.0408l.1419-.0804 4.7783-2.7582a.7948.7948 0 0 0 .3927-.6813v-6.7369l2.02 1.1686a.071.071 0 0 1 .038.052v5.5826a4.504 4.504 0 0 1-4.4945 4.4944zm-9.6607-4.1254a4.4708 4.4708 0 0 1-.5346-3.0137l.142.0852 4.783 2.7582a.7712.7712 0 0 0 .7806 0l5.8428-3.3685v2.3324a.0804.0804 0 0 1-.0332.0615L9.74 19.9502a4.4992 4.4992 0 0 1-6.1408-1.6464zM2.3408 7.8956a4.485 4.485 0 0 1 2.3655-1.9728V11.6a.7664.7664 0 0 0 .3879.6765l5.8144 3.3543-2.0201 1.1685a.0757.0757 0 0 1-.071 0l-4.8303-2.7865A4.504 4.504 0 0 1 2.3408 7.872zm16.5963 3.8558L13.1038 8.364 15.1192 7.2a.0757.0757 0 0 1 .071 0l4.8303 2.7913a4.4944 4.4944 0 0 1-.6765 8.1042v-5.6772a.79.79 0 0 0-.407-.667zm2.0107-3.0231l-.142-.0852-4.7735-2.7818a.7759.7759 0 0 0-.7854 0L9.409 9.2297V6.8974a.0662.0662 0 0 1 .0284-.0615l4.8303-2.7866a4.4992 4.4992 0 0 1 6.6802 4.66zM8.3065 12.863l-2.02-1.1638a.0804.0804 0 0 1-.038-.0567V6.0742a4.4992 4.4992 0 0 1 7.3757-3.4537l-.142.0805L8.704 5.459a.7948.7948 0 0 0-.3927.6813zm1.0976-2.3654l2.602-1.4998 2.6069 1.4998v2.9994l-2.5974 1.4997-2.6067-1.4997Z';
/** One staff and flag for each, side by side across the bridge top, so that they read G, C, C from ahead. The wind of the ship's own speed carries them aft, at an angle that still shows them from the front. They fly below the radars. */
const FLAGS = { w: 4.7, h: 3.1, x: 285, z: [10.2, 1.5, -7.2], foot: 69.2, staff: 5.9, turn: 140 * Math.PI / 180 };
/** Three flags in one draw. Only their vertices move, in the shader. */
function addFlags(s: Ship): (time: number) => void {
  const W = 480, H = Math.round(W * FLAGS.h / FLAGS.w), size = 236;
  const map = canvasTexture(W * 3, H, (g) => {
    const star = g.createLinearGradient(0, 24, 24, 0); star.addColorStop(0, css(COLOR.cyan)); star.addColorStop(0.45, css(COLOR.blue)); star.addColorStop(0.8, css(COLOR.violet)); star.addColorStop(1, css(COLOR.magenta));
    ([[GEMINI, star, '#f0f4ff'], [OPENAI, '#ffffff', css(COLOR.green)], [CLAUDE, css(COLOR.terracotta), css(COLOR.cream)]] as const).forEach(([d, fill, field], i) => {
      g.fillStyle = field; g.fillRect(i * W, 0, W, H);
      g.save(); g.translate(W * (i + 0.5) - size / 2, (H - size) / 2); g.scale(size / 24, size / 24); g.fillStyle = fill; g.fill(new Path2D(d)); g.restore();
    });
  });
  const time = { value: 0 }, mat = new THREE.ShaderMaterial({
    side: THREE.DoubleSide, uniforms: { map: { value: map }, time },
    vertexShader: `uniform float time; attribute float cell; varying vec2 vUv; varying float vSlope, vCell;
      void main() { vUv = uv; vCell = cell; float u = uv.x, a = u * 5.4 - time * 5. + uv.y * .8 + cell * 1.9, b = u * 11. - time * 7.3 + cell; vec3 p = position;
        p.xz += vec2(${Math.sin(FLAGS.turn).toFixed(3)}, ${Math.cos(FLAGS.turn).toFixed(3)}) * u * (.42 * sin(a) + .12 * sin(b)); p.y -= u * u * .3 - u * .08 * sin(a); vSlope = u * (.75 * cos(a) + .3 * cos(b));
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }`,
    // Both faces read the right way round
    fragmentShader: `uniform sampler2D map; varying vec2 vUv; varying float vSlope, vCell;
      void main() { float u = clamp(gl_FrontFacing ? vUv.x : 1. - vUv.x, .004, .996); gl_FragColor = vec4(texture2D(map, vec2((floor(vCell + .5) + u) / 3., vUv.y)).rgb * (.88 + .2 * vSlope), 1.);
        #include <colorspace_fragment>
      }`
  });
  const flags = FLAGS.z.map((z, i) => { const g = new THREE.PlaneGeometry(FLAGS.w, FLAGS.h, 22, 6).translate(0.08 + FLAGS.w / 2, 0, 0).rotateY(FLAGS.turn).translate(FLAGS.x, FLAGS.foot + FLAGS.staff - FLAGS.h / 2 - 0.25, z); g.setAttribute('cell', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count).fill(i), 1)); return g; });
  s.mesh([mat, mat], mergeGeometries(flags)!, { shadow: false, receive: false }).name = 'Flags';
  return (t) => { time.value = t; };
}
/** The staffs are part of the ship's batches, so they are added before those are built. */
export function flagstaffs(s: Ship) {
  const { x, foot, staff } = FLAGS;
  for (const z of FLAGS.z) { s.tube('gear', [x, foot, z], [x, foot + staff, z], 0.075); s.ball('shaft', x, foot + staff + 0.1, z, 0.15); s.tube('gear', [x, foot, z], [x, foot + 0.45, z], 0.2); s.tube('dark', [x - 0.13, foot + 1, z], [x - 0.1, foot + staff - 0.2, z], 0.015); }
}

/** Pilot ladder: wooden steps on manila ropes, with a long spreader every ninth step to stop it twisting. */
export function pilotLadder(s: Ship) {
  const z = -BEAM / 2 - 0.12, foot = T + 1.6, n = Math.floor((D - foot) / 0.33);
  for (let i = 0; i <= n; i++) s.box(i < 4 ? 'dark' : 'wood', PILOT_X, foot + i * 0.33, z, i > 4 && i % 9 === 0 ? 1.85 : 0.5, 0.045, 0.14);
  for (const k of [-0.2, 0.2]) { s.tube('rope', [PILOT_X + k, foot, z], [PILOT_X + k, D + 0.05, z], 0.018); s.tube('rope', [PILOT_X + k, D + 0.05, z], [PILOT_X + k, D + 0.05, z + 1.5], 0.018); }
  s.box('gear', PILOT_X, D + 0.06, z + 0.5, 0.9, 0.1, 0.5);
}

/** Pilot boat, 15 m long, keeping pace alongside under the ladder. Origin at the waterline amidships, bow to +x. */
function pilotBoat(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [], add = (g: THREE.BufferGeometry, c: number, r = 0.6) => parts.push(bodyGeometry(g, c, r)), box = (x: number, y: number, z: number, a: number, b: number, c: number) => new THREE.BoxGeometry(a, b, c).translate(x, y, z);
  /** Side of the hull between two heights, 0 = keel, 1 = deck edge, as one closed skin. */
  const hullPart = (rows: [number, number][]) => {
    const pos: number[] = [], uv: number[] = [], idx: number[] = [], n = 28, m = rows.length * 2;
    for (let i = 0; i <= n; i++) { const t = i / n, fine = Math.sqrt(Math.max(0, 1 - Math.max(0, (t - 0.45) / 0.55) ** 2.4)), rise = Math.max(0, t - 0.55) ** 2 * 3; const ring = rows.map(([w, h]): [number, number] => [2.3 * w * Math.max(0.02, w < 0.95 ? fine ** 1.5 : fine), h + rise * (h > 0.6 ? 0.9 : h > 0 ? 0.75 : 2.2)]); for (const [z, y] of [...ring, ...ring.slice().reverse().map(([z, y]) => [-z, y])]) { pos.push(-7.2 + 14.9 * t, y, z); uv.push(t, 0); } }
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = i * m + j, b = i * m + (j + 1) % m; idx.push(a, a + m, b, b, a + m, b + m); }
    for (let j = 1; j < m - 1; j++) idx.push(0, j, j + 1);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); const flat = g.toNonIndexed(); flat.computeVertexNormals(); flat.setIndex([...Array(flat.attributes.position.count).keys()]); return flat;
  };
  add(hullPart([[0.05, -0.9], [0.78, -0.2], [0.86, 0.25]]), RUST_RED); add(hullPart([[0.86, 0.25], [1, 1.45]]), BOAT_BLUE, 0.4);
  // Heavy fender round the deck edge
  const edge = (k: number) => Array.from({ length: 16 }, (_, i): P3 => { const t = i / 15, fine = Math.sqrt(Math.max(0, 1 - Math.max(0, (t - 0.45) / 0.55) ** 2.4)); return [-7.2 + 14.9 * t, 1.36 + Math.max(0, t - 0.55) ** 2 * 2.7, k * 2.34 * Math.max(0.02, fine)]; });
  for (const k of [-1, 1]) add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(edge(k).map(v3)), 40, 0.16, 8), COLOR.charcoal, 0.9);
  add(box(-7.25, 1.3, 0, 0.3, 0.32, 4.5), COLOR.charcoal, 0.9); add(box(-3.6, 1.44, 0, 7, 0.06, 4.3), 0x8b949a);
  // Wheelhouse with raked windows, mast, rails and the orange top that marks a pilot boat
  add(box(-0.6, 2.2, 0, 5.4, 1.5, 3), COLOR.white); add(box(-0.7, 3.3, 0, 4.4, 1, 2.8), COLOR.space, 0.15); for (const x of [-2.9, -1.5, -0.1, 1.5]) for (const k of [-1, 1]) add(box(x, 3.3, k * 1.41, 0.14, 1, 0.06), COLOR.white); for (const z of [-1.4, -0.47, 0.47, 1.4]) add(box(1.52, 3.3, z, 0.06, 1, 0.12), COLOR.white);
  add(box(-0.7, 3.9, 0, 5, 0.22, 3.1), COLOR.rust); add(box(-1.4, 4.15, 0, 1.4, 0.3, 1.1), COLOR.white);
  const rod = (a: P3, b: P3, r = 0.03, c = 0xd5dadc) => add(new THREE.TubeGeometry(new THREE.LineCurve3(v3(a), v3(b)), 1, r, 6), c, 0.4);
  rod([-1.6, 4, 0], [-1.6, 6, 0], 0.05); rod([-1.6, 5.2, -0.7], [-1.6, 5.2, 0.7], 0.03); add(box(-1.6, 4.9, 0, 0.16, 0.12, 1.3), COLOR.white); add(ball(-1.6, 5.85, 0, 0.1), 0xffffff); add(ball(-1.6, 5.55, 0, 0.1), 0xe01b1b); // white over red: pilot on duty
  for (const k of [-1, 1]) { rod([-2.6, 4.95, k * 1.2], [1.2, 4.95, k * 1.2]); for (const x of [-2.6, -0.7, 1.2]) rod([x, 4, k * 1.2], [x, 4.95, k * 1.2]); }
  for (const h of [0.55, 1.05]) { rod([2.4, 1.6 + h, 0], [6.2, 2.05 + h, 0], 0.03); } for (const x of [2.4, 4.3, 6.2]) rod([x, 1.5 + (x - 2.4) * 0.12, 0], [x, 2.65 + (x - 2.4) * 0.12, 0]);
  add(box(3.8, 1.62, 0, 4.4, 0.1, 2.6), 0x8b949a);
  const hand = seafarer('wave', COLOR.rust, 0xf3f5f4, 0x8d5a3c); hand.rotateY(-0.9).translate(3.2, 1.67, 0.75); parts.push(hand);
  return mergeGeometries(parts)!;
}
function addPilotBoat(s: Ship): (time: number) => void {
  const at = new THREE.Vector3(PILOT_X - 1.4, T, -BEAM / 2 - 3.05), boat = s.mesh([bodyMaterial, bodyMaterial], pilotBoat()); boat.name = 'PilotBoat'; boat.position.copy(at);
  const map = canvasTexture(512, 96, (g, w, h) => { g.fillStyle = css(COLOR.cream); g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `900 ${h * 0.95}px Arial, sans-serif`; g.fillText('PILOT', w / 2, h * 0.55, w); }), mat = new THREE.MeshStandardMaterial({ map, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  const sign = new THREE.Mesh(mergeGeometries([1, -1].map((k) => new THREE.PlaneGeometry(3, 0.56).rotateX(k * 0.24).rotateY(k > 0 ? 0 : Math.PI).translate(-3.2, 0.74, k * 2.2)))!, mat); boat.add(sign);
  return (t) => { boat.position.y = at.y + 0.13 * Math.sin(t * 1.3) + 0.05 * Math.sin(t * 2.1); boat.rotation.set(0.03 * Math.sin(t * 1.1), 0, 0.022 * Math.sin(t * 1.3 + 1)); };
}
/** Crew, flags and pilot boat. Returns their animation. */
export function addDeckLife(s: Ship) { addCrew(s); const moves = [addFlags(s), addPilotBoat(s)]; s.refresh(); return (t: number) => { for (const m of moves) m(t); }; }
