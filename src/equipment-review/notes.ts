// What is drawn over the model, as in a parts catalogue: numbered balloons when it is apart, dimensions when it is together.
import * as THREE from 'three';

const NS = 'http://www.w3.org/2000/svg';
const make = <K extends keyof SVGElementTagNameMap>(tag: K, parent: Element, cls = '') => { const e = document.createElementNS(NS, tag); if (cls) e.setAttribute('class', cls); parent.append(e); return e; };
/** Something that fits on a table is measured in centimetres. */
const near = (metres: number, whole: THREE.Vector3) => metres < 1 && Math.max(whole.x, whole.y, whole.z) < .6;
const set = (e: Element, a: Record<string, number | string>) => { for (const k in a) e.setAttribute(k, typeof a[k] === 'number' ? (a[k] as number).toFixed(1) : a[k] as string); };

interface Balloon { group: SVGGElement; line: SVGLineElement; dot: SVGCircleElement; ball: SVGCircleElement; text: SVGTextElement }
interface Size { group: SVGGElement; path: SVGPathElement; text: SVGTextElement }

export class Notes {
  private balloons: Balloon[] = [];
  private sizes: Size[] = [];
  private balloonLayer: SVGGElement; private sizeLayer: SVGGElement;
  constructor(private svg: SVGSVGElement, private pick: (i: number) => void, private hover: (i: number) => void) { this.sizeLayer = make('g', svg, 'size'); this.balloonLayer = make('g', svg); }

  /** New model: one balloon per part. */
  reset(count: number) {
    this.balloonLayer.replaceChildren(); this.sizeLayer.replaceChildren();
    this.balloons = Array.from({ length: count }, (_, i) => {
      const group = make('g', this.balloonLayer, 'part'), line = make('line', group), dot = make('circle', group, 'dot'), ball = make('circle', group, 'ball'), text = make('text', group);
      text.textContent = String(i + 1); set(dot, { r: 2.6 }); group.onclick = () => this.pick(i); group.onpointerenter = () => this.hover(i); group.onpointerleave = () => this.hover(-1);
      return { group, line, dot, ball, text };
    });
    this.sizes = [0, 1, 2].map(() => { const group = make('g', this.sizeLayer); return { group, path: make('path', group), text: make('text', group) }; });
  }
  mark(over: number) { this.balloons.forEach((b, i) => b.group.classList.toggle('over', i === over)); }

  private project(p: THREE.Vector3, camera: THREE.Camera) { const v = p.clone().project(camera), w = this.svg.clientWidth, h = this.svg.clientHeight; return new THREE.Vector2((v.x + 1) * w / 2, (1 - v.y) * h / 2); }

  /** Numbers in two rows (or columns) outside the parts, below the title (`clear` pixels), in the order of the parts, so that the lines do not cross. */
  drawBalloons(centres: THREE.Vector3[] | null, camera: THREE.Camera, clear = 0) {
    this.balloonLayer.style.display = centres ? '' : 'none'; if (!centres) return;
    const w = this.svg.clientWidth, h = this.svg.clientHeight, small = w < 600, r = small ? 10 : 12.5, gap = r * 2 + (small ? 1.5 : 5), at = centres.map((c) => this.project(c, camera));
    const lo = at.reduce((a, p) => a.min(p), new THREE.Vector2(9e9, 9e9)), hi = at.reduce((a, p) => a.max(p), new THREE.Vector2(-9e9, -9e9)), wide = hi.x - lo.x > (hi.y - lo.y) * 1.15;
    const along = wide ? 'x' : 'y', across = wide ? 'y' : 'x', top = clear + r + 8, bottom = h - (small ? 78 : 96);
    const from = wide ? 20 : top, to = wide ? w - 20 : bottom, order = at.map((_, i) => i).sort((a, b) => at[a][along] - at[b][along]);
    // Which side: compare each part with its neighbours along the row, so both rows fill evenly
    const sides: number[][] = [[], []];
    order.forEach((i, k) => { const near = order.slice(Math.max(0, k - 3), k + 4).map((j) => at[j][across]).sort((a, b) => a - b), mid = near[near.length >> 1], s = at[i][across] < mid || (at[i][across] === mid && sides[0].length <= sides[1].length) ? 0 : 1; sides[s].push(i); });
    const room = Math.floor((to - from) / gap); for (const s of [0, 1]) while (sides[s].length > room && sides[1 - s].length < room) sides[1 - s].push(sides[s].pop()!);
    sides.forEach((list, s) => {
      list.sort((a, b) => at[a][along] - at[b][along]);
      const pos = list.map((i) => at[i][along]); pos.forEach((_, k) => { pos[k] = Math.max(pos[k], k ? pos[k - 1] + gap : from); });
      for (let k = pos.length - 1; k >= 0; k--) pos[k] = Math.min(pos[k], k === pos.length - 1 ? to : pos[k + 1] - gap);
      const edge = wide ? (s ? Math.min(bottom, hi.y + 74) : Math.max(top, lo.y - 74)) : (s ? Math.min(w - 22, hi.x + 84) : Math.max(22, lo.x - 84));
      list.forEach((i, k) => {
        const b = this.balloons[i], c = wide ? new THREE.Vector2(pos[k], edge) : new THREE.Vector2(edge, pos[k]), p = at[i], d = p.clone().sub(c), l = Math.max(1, d.length());
        set(b.ball, { cx: c.x, cy: c.y, r }); set(b.text, { x: c.x, y: c.y + .5 }); set(b.dot, { cx: p.x, cy: p.y }); set(b.line, { x1: c.x + d.x / l * r, y1: c.y + d.y / l * r, x2: p.x, y2: p.y });
      });
    });
  }

  /** Length, height and width along the edges of the machine that face the camera. */
  drawSizes(box: THREE.Box3 | null, camera: THREE.Camera) {
    this.sizeLayer.style.display = box ? '' : 'none'; if (!box) return;
    const { min, max } = box, s = max.clone().sub(min), off = Math.max(s.x, s.y, s.z) * .035 + Math.min(.03, Math.max(s.x, s.y, s.z) * .05), e = camera.position, c = box.getCenter(new THREE.Vector3());
    const x = e.x > c.x ? max.x + off : min.x - off, z = e.z > c.z ? max.z + off : min.z - off, v = (a: number, b: number, d: number) => new THREE.Vector3(a, b, d);
    // The height goes on the end of the front edge that lies outermost on the screen
    const xFar = e.x > c.x ? min.x - off : max.x + off, zFar = e.z > c.z ? min.z - off : max.z + off;
    const corners = [v(xFar, min.y, z), v(x, min.y, zFar)].sort((a, b) => this.project(b, camera).x - this.project(a, camera).x), h = corners[0];
    const spans: [THREE.Vector3, THREE.Vector3, number][] = [[v(min.x, min.y, z), v(max.x, min.y, z), s.x], [h, h.clone().setY(max.y), s.y], [v(x, min.y, min.z), v(x, min.y, max.z), s.z]];
    spans.forEach(([a, b, metres], i) => {
      const p = this.project(a, camera), q = this.project(b, camera), d = q.clone().sub(p), l = d.length(), { group, path, text } = this.sizes[i]; group.style.display = l < 34 ? 'none' : ''; if (l < 34) return;
      const n = new THREE.Vector2(-d.y, d.x).divideScalar(l).multiplyScalar(6), f = (u: THREE.Vector2) => `${u.x.toFixed(1)} ${u.y.toFixed(1)}`, m = p.clone().lerp(q, .5);
      path.setAttribute('d', `M${f(p)}L${f(q)}M${f(p.clone().add(n))}L${f(p.clone().sub(n))}M${f(q.clone().add(n))}L${f(q.clone().sub(n))}`);
      text.textContent = near(metres, s) ? `${Math.round(metres * 100)} cm` : `${metres.toFixed(metres < 1 ? 2 : 1)} m`; set(text, { x: i === 1 && m.x + 48 > this.svg.clientWidth ? m.x - 26 : m.x + (i === 1 ? 26 : 0), y: m.y + (i === 1 ? 0 : 15) });
    });
  }
}
