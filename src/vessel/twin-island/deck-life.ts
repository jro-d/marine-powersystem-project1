// People and access on deck: seafarers at real size, the accommodation ladder and the flags above the bridge. Metres.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { resolvePublicAsset } from '../assets';
import { bodyGeometry, bodyMaterial } from '../equipment';
import { createModelLoader } from '../gltf-loader';
import { COLOR, css } from './brand';
import { BEAM, DEPTH as D, DRAUGHT as T } from './frame';
import { BOW, hull } from './ship';
import { stair } from './islands';
import { canvasTexture, type Ship } from './kit';

type P3 = [number, number, number];
const v3 = (p: P3) => new THREE.Vector3(...p);

export type Pose = 'radio' | 'wave' | 'lookout' | 'stand' | 'stepA' | 'stepB' | 'hose';
/** What the figure in people/crew.glb and lookout.glb is made of: a colour and a roughness for each part. The suit, helmet and skin differ from person to person. */
const WORN: Record<string, [number, number]> = { reflect: [0xe9efd2, 0.35], hair: [0x1a1512, 0.7], glove: [0x3b4046, 0.8], shoe: [0x1d1f22, 0.55], sole: [0x0d0e10, 0.8], radio: [0x15171a, 0.45], lens: [0x20384a, 0.1], strapblack: [0x1b1d20, 0.8], jacket: [0xff6a13, 0.8], jacketband: [0xe9efd2, 0.35], jacketstrap: [0x1d1f22, 0.7], air: [0xf0c419, 0.4], airstrap: [0x1d1f22, 0.7], mask: [0x15171a, 0.25] };
let people: Promise<Map<string, THREE.BufferGeometry>> | null = null;
const loadPeople = () => people ??= Promise.all(['crew', 'lookout'].map((f) => createModelLoader().loadAsync(resolvePublicAsset(`models/people/${f}.glb`)))).then((files) => {
  const parts = new Map<string, THREE.BufferGeometry>(); for (const file of files) { file.scene.updateMatrixWorld(true); file.scene.traverse((o) => { if (o instanceof THREE.Mesh) parts.set(o.name, o.geometry.applyMatrix4(o.matrixWorld)); }); } return parts;
});
/** A seafarer 1.78 m tall in boiler suit, helmet, gloves and safety shoes, facing +x. `gear`: with a lifejacket, or an air cylinder on the back and a mask. */
export async function seafarer(pose: Pose, suit: number, helmet: number, skin: number, gear?: 'lifejacket' | 'air'): Promise<THREE.BufferGeometry> {
  const parts = await loadPeople(), look: typeof WORN = { ...WORN, suit: [suit, 0.85], helmet: [helmet, 0.35], skin: [skin, 0.6] }, leave = gear === 'lifejacket' ? /^(air|mask)/ : gear ? /^jacket/ : /^(air|mask|jacket)/;
  return mergeGeometries([...parts].flatMap(([name, g]) => { const [of, part] = name.split('-'); return of === pose && !leave.test(part) ? [bodyGeometry(g, ...look[part])] : []; }))!;
}
/** Where they stand, and which way they face (radians from the bow, towards port). */
export const crewPlaces = (): { at: P3; turn: number }[] => [{ at: [397.2, BOW.deck, -1.2], turn: 0.25 }, { at: [2.3, D, -1.4], turn: Math.PI }, { at: [285.75, 65.24, -25.6], turn: 0.55 }];
/** They come aboard when their model has loaded. */
function addCrew(s: Ship, onLoad?: () => void) {
  const group = (name: string, who: [Pose, number, number, number, number][]) => {
    const m = s.mesh([bodyMaterial, bodyMaterial], new THREE.BufferGeometry()); m.name = name; m.visible = false; m.geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3));
    return Promise.all(who.map(async ([pose, suit, helmet, skin, i]) => { const { turn, at } = crewPlaces()[i]; return (await seafarer(pose, suit, helmet, skin)).rotateY(turn).translate(...at); })).then((g) => { m.geometry.dispose(); m.geometry = mergeGeometries(g)!; m.visible = true; });
  };
  const deck = group('Seafarers', [['radio', 0xe0561c, 0xf3f5f4, 0xb97f5c, 0], ['wave', 0x1f3f66, 0xf0b91e, 0x8d5a3c, 1]]);
  s.deck = 9; const wing = group('Lookout', [['lookout', 0x1f3f66, 0xf3f5f4, 0xc68f6a, 2]]); s.deck = 0; // on the bridge wing
  Promise.all([deck, wing]).then(() => onLoad?.()).catch((e) => console.warn('The people on deck did not load.', e));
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
    s.detail('ladderwinch', 'gear', [fx + 5.6, D, side * (wall - 1.6)], [1, 0, 0], [1, 1, side]);
    s.plain(() => { s.box('dark', fx + 5.6, D + 0.06, side * (wall - 1.6), 1, 0.12, 0.7); s.box('gear', fx + 5.6, D + 0.55, side * (wall - 1.6), 1.2, 0.9, 0.9); s.tube('dark', [fx + 4.6, D + 0.6, side * (wall - 1.6)], [fx + 6.5, D + 0.6, side * (wall - 1.6)], 0.3); });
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
  for (const z of FLAGS.z) s.in('bridge-top', () => { s.tube('gear', [x, foot, z], [x, foot + staff, z], 0.075); s.ball('shaft', x, foot + staff + 0.1, z, 0.15); s.tube('gear', [x, foot, z], [x, foot + 0.45, z], 0.2); s.tube('dark', [x - 0.13, foot + 1, z], [x - 0.1, foot + staff - 0.2, z], 0.015); });
}

/** Pilot ladder: wooden steps on manila ropes, with a long spreader every ninth step to stop it twisting. */
export function pilotLadder(s: Ship) {
  const z = -BEAM / 2 - 0.12, foot = T + 1.6, n = Math.floor((D - foot) / 0.33);
  for (let i = 0; i <= n; i++) s.box(i < 4 ? 'dark' : 'wood', PILOT_X, foot + i * 0.33, z, i > 4 && i % 9 === 0 ? 1.85 : 0.5, 0.045, 0.14);
  for (const k of [-0.2, 0.2]) { s.tube('rope', [PILOT_X + k, foot, z], [PILOT_X + k, D + 0.05, z], 0.018); s.tube('rope', [PILOT_X + k, D + 0.05, z], [PILOT_X + k, D + 0.05, z + 1.5], 0.018); }
  s.box('gear', PILOT_X, D + 0.06, z + 0.5, 0.9, 0.1, 0.5);
}

/** Crew and flags. Returns their animation. */
export function addDeckLife(s: Ship, onLoad?: () => void) { addCrew(s, onLoad); let wave = (_: number) => {}; s.in('bridge-top', () => { wave = addFlags(s); }); s.refresh(); return wave; }
