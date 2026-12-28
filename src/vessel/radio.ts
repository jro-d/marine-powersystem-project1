// What the radio, the telephones and the alarms send, drawn on and around the ship: the way of a distress alert, of a call, and the general alarm.
import * as THREE from 'three';
import type { P3 } from '../core/instruments';
import { bridge, bridgeById } from '../core/bridge';
import { radio, SATELLITE, STATION, WAYS, type Call } from '../core/radio';

const v3 = (p: P3) => new THREE.Vector3(...p), CALL = 0x2fb5d8, HELP = 0xf0642d, GOOD = 0x2fc46e;
/** Where the general alarm sounds: every deck of both deckhouses, the walkways, the bow, the stern and the machinery spaces. */
const ALARM_AT: P3[] = [
  ...[33.3, 37.3, 41.3, 45.3, 49.3, 53.3, 57.3, 61.3, 65.3].flatMap((h) => [-12, 12].map((z): P3 => [280, h + 2, z])), ...[34.5, 40, 46].map((h): P3 => [96, h, 0]),
  ...[40, 150, 215, 330].flatMap((x) => [-27, 27].map((z): P3 => [x, 35.5, z])), [374, 36, 0], [6, 34, 0], [12, 21, 0], [80, 6, 0], [104.6, 5, 0], [120, 6, 0], [90, 24.5, 0], [114, 24.5, 0], [140, 6, 0], [341, 12, 0]
];
/** Devices that show their own waves while they are open, with the size of the rings in metres. */
const OWN: Record<string, [number, number]> = { 'b-aerials': [14, 0xf08a4b], 'b-sart': [1.6, HELP], 'b-survival': [1.6, 0xf08a4b], 'b-uhf': [1.6, CALL], 'b-vhf': [1.4, 0xf08a4b], 'b-mfhf': [1.4, 0xf08a4b] };

class Path {
  readonly line = new THREE.CurvePath<THREE.Vector3>();
  readonly length: number;
  constructor(points: P3[]) { for (let i = 1; i < points.length; i++) this.line.add(new THREE.LineCurve3(v3(points[i - 1]), v3(points[i]))); this.length = this.line.getLength(); }
}
const plain = (color: number, over = false) => new THREE.MeshBasicMaterial({ color, fog: false, depthTest: !over, transparent: over, toneMapped: false });

export class RadioSignals {
  readonly group = new THREE.Group();
  private calls = {} as Record<Exclude<Call, ''>, { path: Path; line: THREE.Group; ends: P3[] }>;
  private sky = new THREE.Group();
  private land = new THREE.Group();
  private up = new Path([[280.5, 72, 11.9], SATELLITE]); private beacon = new Path([[275.2, 71, 8.2], SATELLITE]); private down = new Path([SATELLITE, [STATION[0] + 4, STATION[1] + 20, STATION[2]]]);
  private dots = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 12, 8), plain(0xffffff, true), 260);
  private rings: THREE.Sprite[] = [];
  private alarm: THREE.Sprite[] = [];
  private lamps: Record<'red' | 'blue', THREE.Mesh>;

  constructor() {
    for (const [id, points] of Object.entries(WAYS) as [Exclude<Call, ''>, P3[]][]) {
      const line = new THREE.Group(), m = plain(0x155f78, true);
      for (let i = 1; i < points.length; i++) { const a = v3(points[i - 1]), b = v3(points[i]), tube = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, a.distanceTo(b) + 0.2, 8), m); tube.position.copy(a).add(b).multiplyScalar(0.5); tube.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()); tube.renderOrder = 20; line.add(tube); }
      this.calls[id] = { path: new Path(points), line, ends: [points[0], points[points.length - 1]] }; line.visible = false; this.group.add(line);
    }
    this.dots.count = 0; this.dots.frustumCulled = false; this.dots.renderOrder = 21; this.dots.setColorAt(0, new THREE.Color(1, 1, 1));
    const ring = Object.assign(document.createElement('canvas'), { width: 128, height: 128 }), g = ring.getContext('2d')!; g.strokeStyle = '#fff'; g.lineWidth = 9; g.beginPath(); g.arc(64, 64, 56, 0, 7); g.stroke();
    const disc = Object.assign(document.createElement('canvas'), { width: 64, height: 64 }), l = disc.getContext('2d')!; l.fillStyle = 'rgba(255,255,255,.55)'; l.strokeStyle = '#fff'; l.lineWidth = 8; l.beginPath(); l.arc(32, 32, 26, 0, 7); l.fill(); l.stroke();
    const map = new THREE.CanvasTexture(ring), full = new THREE.CanvasTexture(disc), sprite = (color: number, map: THREE.Texture) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, color, transparent: true, depthTest: false, fog: false, toneMapped: false })); s.visible = false; s.renderOrder = 22; this.group.add(s); return s; };
    for (let i = 0; i < 6; i++) this.rings.push(sprite(0xffffff, map)); for (const at of ALARM_AT) { const s = sprite(0xff3b2a, full); s.position.set(...at); this.alarm.push(s); }
    this.group.add(this.dots, this.sky); this.sky.add(this.land); this.space(); this.sky.visible = false;
    // The lamps of the light column, brighter than the model
    const c = bridgeById['b-column']!, lamp = (up: number, color: number) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.069 * c.scale!, 0.069 * c.scale!, 0.082 * c.scale!, 32), plain(color)); m.position.set(c.at![0], c.at![1] + up * c.scale!, c.at![2]); m.visible = false; this.group.add(m); return m; };
    this.lamps = { blue: lamp(0.165, 0x4ab4ff), red: lamp(0.42, 0xff4a33) };
  }
  /** A satellite, and a rescue centre on a small island. */
  private space() {
    const lit = (color: number, metalness = 0.1) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, metalness, fog: false }), add = (to: THREE.Group, g: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); to.add(o); return o; };
    const sat = new THREE.Group(), gold = lit(0xd9a441, 0.5), blue = lit(0x27518f, 0.3), white = lit(0xf0f2f1); sat.position.set(...SATELLITE); sat.rotation.set(0.3, 0.4, 0.15); this.sky.add(sat);
    add(sat, new THREE.BoxGeometry(11, 13, 11), gold, 0, 0, 0); for (const d of [-1, 1]) { add(sat, new THREE.BoxGeometry(30, 0.6, 11), blue, d * 24, 0, 0); add(sat, new THREE.BoxGeometry(5, 0.8, 0.8), white, d * 7.5, 0, 0); for (let i = 0; i < 4; i++) add(sat, new THREE.BoxGeometry(0.4, 0.8, 11), white, d * (13 + i * 7.4), 0, 0); }
    add(sat, new THREE.SphereGeometry(7, 32, 12, 0, 7, 0, 1.05).rotateX(Math.PI), white, 0, -4, 0);
    const [x, y, z] = STATION, sand = lit(0xcdb98a), green = lit(0x6f8f58), red = lit(0xb8402f); this.land.position.set(x, y, z);
    add(this.land, new THREE.CylinderGeometry(42, 52, 4, 40), sand, 0, 0, 0); add(this.land, new THREE.CylinderGeometry(33, 40, 4, 40), green, -3, 3, -2);
    add(this.land, new THREE.BoxGeometry(24, 11, 13), white, -14, 10, 0); add(this.land, new THREE.BoxGeometry(26, 1.6, 15), red, -14, 16, 0); for (let i = 0; i < 5; i++) add(this.land, new THREE.BoxGeometry(2.6, 3, 0.4), blue, -23 + i * 4.6, 11, 6.7);
    add(this.land, new THREE.CylinderGeometry(1.3, 2, 11, 16), white, 7, 10, 0); const dish = add(this.land, new THREE.SphereGeometry(10, 36, 12, 0, 7, 0, 0.95), new THREE.MeshStandardMaterial({ color: 0xf0f2f1, roughness: 0.6, side: THREE.DoubleSide, fog: false }), 0, 0, 0);
    const aim = v3(SATELLITE).sub(v3(STATION)).normalize(); dish.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), aim); dish.position.set(7, 17, 0).addScaledVector(aim, 10);
    add(this.land, new THREE.CylinderGeometry(0.4, 1, 34, 10), red, 23, 20, 4);
  }
  tick(t: number, selected: string, works: (id: string) => boolean, far: number) {
    radio.time = t; // Lines, dots and rings keep about the same size on the screen, close by and from far away
    const near = far < 45, dot = Math.max(0.012, far * 0.005), now = radio.now(selected), m = new THREE.Matrix4(), color = new THREE.Color(); let n = 0;
    /** Dots that move along a way; the other way when `sign` is negative. */
    const run = (p: Path, sign: number, tint: number, size = dot) => { const gap = Math.max(far * 0.032, p.length / 125); color.set(tint); for (let s = ((t * 2.4 * sign) % 1 + 1) % 1 * gap; s < p.length && n < 260; s += gap, n++) { const at = p.line.getPointAt(s / p.length); this.dots.setMatrixAt(n, m.makeScale(size, size, size).setPosition(at)); this.dots.setColorAt(n, color); } };
    const rings = (at: P3, size: number, tint: number, from: number, count = 3, pace = 0.6) => { for (let i = 0; i < count; i++) { const r = this.rings[from + i], u = (t * pace + i / count) % 1; r.visible = true; r.position.set(...at); r.scale.setScalar(size * (0.15 + u)); r.material.color.set(tint); r.material.opacity = (1 - u) * (near ? 0.6 : 1); } };
    for (const r of this.rings) r.visible = false;
    const sky = !!now.distress && works(now.distress === 'beacon' ? 'b-epirb' : 'b-satcom'); this.sky.visible = sky; this.land.visible = !bridge.port;
    if (sky) {
      const back = now.distress === 'answer', tint = back ? GOOD : HELP, first = now.distress === 'beacon' ? this.beacon : this.up, sign = back ? -1 : 1;
      run(first, sign, tint); rings(back ? [280.5, 72, 11.9] : SATELLITE, 60, tint, 0); if (!bridge.port) { run(this.down, sign, tint); rings(back ? SATELLITE : [STATION[0] + 7, STATION[1] + 22, STATION[2]], 60, tint, 3); }
    }
    const call = now.call, dead = call === 'phone' ? !works('b-exchange') : call === 'talk' && !works('b-talkback');
    for (const [id, c] of Object.entries(this.calls)) { c.line.visible = id === call; if (c.line.visible) for (const o of c.line.children) o.scale.set(dot * 2.4, 1, dot * 2.4); }
    if (call && !dead) { const c = this.calls[call], sign = call === 'talk' && t % 8 > 4 ? -1 : 1; run(c.path, sign, 0xa8ecff, dot * 1.1); const end = c.ends[sign > 0 ? 1 : 0]; rings(end, near ? 1.8 : far * 0.07, CALL, 0, 3, 1); }
    const own = OWN[selected], d = bridgeById[selected]; if (own && !radio.staged && works(selected)) rings([d!.at![0], d!.at![1] + (selected === 'b-aerials' ? 3 : 0.3), d!.at![2]], own[0], own[1], 0);
    const blast = now.alarm && works('b-alarm') ? radio.blast : 0;
    this.alarm.forEach((s, i) => { s.visible = !!blast && !near; const beat = blast === 8 ? 0.75 + 0.25 * Math.sin(t * 14) : 0.85; s.scale.setScalar(far * (i < 18 ? 0.012 : 0.022) * beat); s.material.opacity = 0.95; });
    if (blast && near && d?.at && (selected === 'b-speaker' || selected === 'b-bell')) rings([d.at[0] - 0.1, d.at[1] + 0.25, d.at[2] + (selected === 'b-speaker' ? -0.27 : 0)], 1.8, HELP, 0, 3, 2);
    this.lamps.red.visible = !!blast && works('b-column'); this.lamps.blue.visible = call === 'phone' && !dead && works('b-column') && t % 0.7 < 0.4;
    this.dots.count = n; if (n) { this.dots.instanceMatrix.needsUpdate = true; this.dots.instanceColor!.needsUpdate = true; }
  }
}
