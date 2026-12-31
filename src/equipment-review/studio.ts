// The room the machine stands in: pale backdrop, big soft lamps, and the map that tells which part is seen where.
import * as THREE from 'three';

/** Pale harbour light: a little brighter behind the machine, so that white panels and dark castings both stand out. */
export function backdrop() {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d')!, l = g.createRadialGradient(128, 116, 8, 128, 128, 188);
  l.addColorStop(0, '#f6f8fa'); l.addColorStop(.5, '#ebf0f4'); l.addColorStop(1, '#dae3e9'); g.fillStyle = l; g.fillRect(0, 0, 256, 256); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
/** What shiny metal reflects: a light room with one large lamp overhead, a tall one on each side and a darker floor line, which draws the edges. */
export function studioLight(renderer: THREE.WebGLRenderer) {
  const room = new THREE.Scene(), pmrem = new THREE.PMREMGenerator(renderer);
  room.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: 'varying vec3 d; void main(){ d = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'varying vec3 d; void main(){ float h = normalize(d).y; vec3 c = mix(vec3(.5, .55, .6), vec3(.86, .92, .98), smoothstep(-.1, .75, h)); c = mix(c, vec3(.30, .33, .36), smoothstep(.02, -.22, h)); c = mix(c, vec3(.5, .52, .54), smoothstep(-.3, -.9, h)); gl_FragColor = vec4(c, 1.); }' })));
  const lamp = (w: number, h: number, x: number, y: number, z: number, power: number) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(power, power, power * 1.01), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); room.add(m); };
  lamp(8, 6, -1, 8, 2, 4.2); lamp(3, 7, -7.5, 3, 3.5, 3.4); lamp(2.2, 7, 8, 2.5, 1, 2.6); lamp(6, 1.6, 1, 3.4, -8, 2.2);
  const t = pmrem.fromScene(room, .015).texture; pmrem.dispose(); return t;
}

export interface Seen { part: number; pixels: number; x: number; y: number }
/** Small hidden picture in which every part has its own colour: which parts can be seen, how much of each, and where. */
export class PartMap {
  private target = new THREE.WebGLRenderTarget(1, 1); private paint: THREE.MeshBasicMaterial[] = []; private data = new Uint8Array(4); private w = 1; private h = 1;
  constructor(private renderer: THREE.WebGLRenderer) { this.target.texture.generateMipmaps = false; this.target.texture.minFilter = this.target.texture.magFilter = THREE.NearestFilter; }
  draw(root: THREE.Object3D, camera: THREE.Camera, aspect: number, skip: (part: number) => boolean) {
    this.w = 360; this.h = Math.max(1, Math.round(360 / aspect)); this.target.setSize(this.w, this.h); if (this.data.length !== this.w * this.h * 4) this.data = new Uint8Array(this.w * this.h * 4);
    const kept: [THREE.Mesh, THREE.Material | THREE.Material[], boolean][] = [];
    root.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return; const i = o.userData.index as number; kept.push([o, o.material, o.visible]);
      o.material = this.paint[i] ??= new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB((i + 1) / 255, 0, 0, THREE.LinearSRGBColorSpace), toneMapped: false, side: THREE.DoubleSide }); if (skip(i) || (o.userData.surface as THREE.Material).name === 'glass') o.visible = false;
    });
    const r = this.renderer, was = r.getRenderTarget(), clear = r.getClearColor(new THREE.Color()), alpha = r.getClearAlpha(); r.setRenderTarget(this.target); r.setClearColor(0, 0); r.clear(); r.render(root, camera); r.readRenderTargetPixels(this.target, 0, 0, this.w, this.h, this.data); r.setRenderTarget(was); r.setClearColor(clear, alpha);
    for (const [m, material, visible] of kept) { m.material = material; m.visible = visible; }
  }
  /** Part at a point of the stage, 0..1 from the top left. */
  at(x: number, y: number) { const i = Math.min(this.w - 1, Math.floor(x * this.w)), j = Math.min(this.h - 1, Math.floor((1 - y) * this.h)); return this.data[(j * this.w + i) * 4] - 1; }
  /** Every part in the picture, with a point on it close to the middle of what is seen, in screen units from -1 to 1. */
  seen(): Seen[] {
    const sum = new Map<number, [n: number, x: number, y: number]>(), { w, h, data } = this;
    for (let j = 0, k = 0; j < h; j++) for (let i = 0; i < w; i++, k += 4) { const p = data[k]; if (!p) continue; const s = sum.get(p); if (s) { s[0]++; s[1] += i; s[2] += j; } else sum.set(p, [1, i, j]); }
    const best = new Map<number, [d: number, x: number, y: number]>();
    for (let j = 1, k; j < h - 1; j++) for (let i = 1; i < w - 1; i++) { k = (j * w + i) * 4; const p = data[k]; if (!p) continue; const s = sum.get(p)!; let d = (i - s[1] / s[0]) ** 2 + (j - s[2] / s[0]) ** 2; if (data[k - 4] !== p || data[k + 4] !== p || data[k - w * 4] !== p || data[k + w * 4] !== p) d += 400; const b = best.get(p); if (!b || d < b[0]) best.set(p, [d, i, j]); }
    return [...best].map(([p, [, x, y]]) => ({ part: p - 1, pixels: sum.get(p)![0], x: (x + .5) / w * 2 - 1, y: (y + .5) / h * 2 - 1 }));
  }
}
