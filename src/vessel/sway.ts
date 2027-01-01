// How the ship moves in the swell: it rolls from side to side, pitches bow up and bow down, and heaves up and down. The waves below the whole
// length and breadth of the ship push it; being long and heavy it answers slowly, each way in its own time, and hardly feels short waves.
// The ship keeps its place in the scene, so that walking, clicking and measuring stay exact: the sea and the sky move the other way instead,
// and with them an eye that is far off. Somebody on board sees the horizon move. Metres, seconds, radians.
import * as THREE from 'three';
import { BEAM, DRAUGHT, LENGTH } from './twin-island/frame';
import { level, still } from './open-sea';
import { toScene } from './twin-island/ship';

/** Each motion: seconds of its own swing, and how soon that dies out (1: at once). */
const HEAVE = [10.5, 0.45], PITCH = [9.5, 0.45], ROLL = [17, 0.14];
/** Places below the ship where the waves are measured: along it, and from side to side. */
const ALONG = Array.from({ length: 15 }, (_, i) => ((i + 0.5) / 15 - 0.5) * LENGTH * 0.94), ACROSS = [-0.4, -0.13, 0.13, 0.4].map((k) => k * BEAM);
const square = (a: number[]) => a.reduce((s, v) => s + v * v, 0) / a.length;

export class Sway {
  /** Metres up; bow up; starboard side up. */
  heave = 0; pitch = 0; roll = 0;
  private speed = [0, 0, 0];
  private strength = 1;
  private readonly rest = toScene(new THREE.Object3D()); private readonly rested: THREE.Matrix4;
  /** From the calm world to the scene, in which the ship stands still. */
  readonly world = new THREE.Matrix4();
  constructor() { this.rest.updateMatrix(); this.rested = this.rest.matrix.clone().invert(); }
  /** `wave`: height of the open sea at a place in ship metres. `strength`: 1 at sea; 0 stops the ship at once. */
  tick(dt: number, wave: (x: number, z: number) => number, strength: number) {
    if (still || !strength) { this.heave = this.pitch = this.roll = 0; this.speed = [0, 0, 0]; this.strength = strength; this.place(); return; }
    this.strength += (strength - this.strength) * Math.min(1, dt); let up = 0, bow = 0, side = 0;
    for (const x of ALONG) for (const z of ACROSS) { const h = wave(LENGTH / 2 + x, z); up += h; bow += h * x; side += h * z; }
    const n = ALONG.length * ACROSS.length, push = [up / n, bow / n / square(ALONG), side / n / square(ACROSS)].map((v) => v * this.strength), now = [this.heave, this.pitch, this.roll];
    for (let left = dt; left > 1e-6; left -= 0.05) { const t = Math.min(left, 0.05); for (const [i, [period, damp]] of [HEAVE, PITCH, ROLL].entries()) { const w = Math.PI * 2 / period; this.speed[i] += ((push[i] - now[i]) * w * w - 2 * damp * w * this.speed[i]) * t; now[i] += this.speed[i] * t; } }
    [this.heave, this.pitch, this.roll] = now; this.place();
  }
  private static turn = new THREE.Matrix4(); private static part = new THREE.Matrix4();
  /** The ship turns about the middle of its waterline. */
  private place() {
    const { turn, part } = Sway; turn.makeTranslation(LENGTH / 2, DRAUGHT + this.heave, 0).multiply(part.makeRotationZ(this.pitch)).multiply(part.makeRotationX(-this.roll)).multiply(part.makeTranslation(-LENGTH / 2, -DRAUGHT, 0));
    level.value.copy(this.rest.matrix).multiply(turn).multiply(this.rested); this.world.copy(level.value).invert();
  }
  private static all = new THREE.Matrix4(); private static at = new THREE.Vector3(); private static q = new THREE.Quaternion(); private static size = new THREE.Vector3();
  /** Where an eye is that stays `share` of the way with the calm world and for the rest with the ship. */
  seen(eye: THREE.Matrix4, share: number) {
    if (share <= 0) return eye; const { all, at, q, size } = Sway; this.world.decompose(at, q, size);
    return eye.premultiply(all.compose(at.multiplyScalar(share), q.slerp(new THREE.Quaternion(), 1 - share), size.set(1, 1, 1)));
  }
}
