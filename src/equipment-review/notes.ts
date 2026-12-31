// What is drawn over the model: the names of its main parts on thin lines to the left and right, and its dimensions.
import * as THREE from 'three';

const NS = 'http://www.w3.org/2000/svg';
const make = <K extends keyof SVGElementTagNameMap>(tag: K, parent: Element, cls = '') => { const e = document.createElementNS(NS, tag); if (cls) e.setAttribute('class', cls); parent.append(e); return e; };
/** Something that fits on a table is measured in centimetres. */
const near = (metres: number, whole: THREE.Vector3) => metres < 1 && Math.max(whole.x, whole.y, whole.z) < .6;
/** How far the dimensions stand off the machine. */
export const aside = (s: THREE.Vector3) => Math.max(s.x, s.y, s.z) * .035 + Math.min(.03, Math.max(s.x, s.y, s.z) * .05);
const set = (e: Element, a: Record<string, number | string>) => { for (const k in a) e.setAttribute(k, typeof a[k] === 'number' ? (a[k] as number).toFixed(1) : a[k] as string); };

/** Free part of the stage, in pixels. `names` is the width kept free for names on the left and right, `card` the lower left corner of the panel at the top right; with `rows` the names go above and below the machine. */
export interface Room { left: number; right: number; top: number; bottom: number; names: [number, number]; rows?: boolean; card?: { left: number; bottom: number } }
/** A name to show, and the point of the part it belongs to. */
export interface Tag { part: number; at: THREE.Vector3 }
interface Lead { group: SVGGElement; line: SVGLineElement; dot: SVGCircleElement; name: HTMLButtonElement; width: number }
interface Size { group: SVGGElement; path: SVGPathElement; text: SVGTextElement }

export class Notes {
  private leads: Lead[] = [];
  private sizes: Size[] = [];
  /** Where the dimensions stand on the screen. */
  private sizeBox = new THREE.Box2();
  private leadLayer: SVGGElement; private sizeLayer: SVGGElement;
  constructor(private svg: SVGSVGElement, private tags: HTMLElement, private pick: (i: number) => void, private hover: (i: number) => void) { this.sizeLayer = make('g', svg, 'size'); this.leadLayer = make('g', svg); }

  /** New model: one name per part. */
  reset(names: string[]) {
    this.leadLayer.replaceChildren(); this.sizeLayer.replaceChildren(); this.tags.replaceChildren();
    this.leads = names.map((text, i) => {
      const group = make('g', this.leadLayer, 'lead'), line = make('line', group), dot = make('circle', group), name = document.createElement('button');
      name.type = 'button'; name.tabIndex = -1; name.textContent = text; name.onclick = () => this.pick(i); name.onpointerenter = () => this.hover(i); name.onpointerleave = () => this.hover(-1); set(dot, { r: 3 }); this.tags.append(name);
      group.style.display = name.style.display = 'none'; return { group, line, dot, name, width: 0 };
    });
    this.sizes = [0, 1, 2].map(() => { const group = make('g', this.sizeLayer); return { group, path: make('path', group), text: make('text', group) }; });
  }

  private project(p: THREE.Vector3, camera: THREE.Camera) { const v = p.clone().project(camera), w = this.svg.clientWidth, h = this.svg.clientHeight; return new THREE.Vector2((v.x + 1) * w / 2, (1 - v.y) * h / 2); }

  private put(l: Lead, picked: boolean, x: number, y: number) { l.name.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`; l.name.classList.toggle('on', picked); l.group.classList.toggle('on', picked); }

  /** Names in one column on each side of the machine, in the order of their parts from top to bottom, so that lines and names never cross. `box` is the machine on the screen. */
  drawNames(list: Tag[], on: number, camera: THREE.Camera, room: Room, box: THREE.Box2) {
    const shown = new Set(list.map((t) => t.part)); this.leads.forEach((l, i) => { if (!shown.has(i)) l.group.style.display = l.name.style.display = 'none'; }); if (!list.length) return;
    for (const { part } of list) { const l = this.leads[part]; l.group.style.display = l.name.style.display = ''; if (!l.width) l.width = l.name.offsetWidth; }
    box.union(this.sizeBox); const high = 26, gap = this.svg.clientWidth < 820 ? 27 : 32, at = list.map((t) => ({ part: t.part, p: this.project(t.at, camera) })), middle = (box.min.x + box.max.x) / 2;
    if (room.rows) { // phones: one row of names above the machine and one below it
      at.sort((a, b) => a.p.y - b.p.y); const upper = at.length > 1 ? Math.ceil(at.length / 2) : at[0].p.y < (box.min.y + box.max.y) / 2 ? 1 : 0;
      [at.slice(0, upper), at.slice(upper)].forEach((row, below) => {
        row.sort((a, b) => a.p.x - b.p.x); const total = row.reduce((n, a) => n + this.leads[a.part].width, 0), space = Math.min(26, (room.right - room.left - total) / Math.max(1, row.length - 1)); const y = below ? Math.min(box.max.y + 40, room.bottom - 14) : Math.max(box.min.y - 26, room.top + 14); let x = (room.left + room.right - total - space * (row.length - 1)) / 2;
        if (row.length === 1) x = Math.min(Math.max(row[0].p.x - total / 2, room.left), room.right - total);
        for (const a of row) { const l = this.leads[a.part]; this.put(l, a.part === on, x, y - 11); set(l.line, { x1: x + l.width / 2, y1: below ? y - 11 : y + 11, x2: a.p.x, y2: a.p.y }); set(l.dot, { cx: a.p.x, cy: a.p.y }); x += l.width + space; }
      });
      return;
    }
    const sides = [at.filter((a) => a.p.x < middle), at.filter((a) => a.p.x >= middle)]; // both sides about as full: the ones nearest the middle change over
    for (const s of [0, 1]) while (sides[s].length > sides[1 - s].length + 1 && sides[s].length > 1) { sides[s].sort((a, b) => Math.abs(b.p.x - middle) - Math.abs(a.p.x - middle)); sides[1 - s].push(sides[s].pop()!); }
    sides.forEach((side, s) => {
      side.sort((a, b) => a.p.y - b.p.y); const widest = Math.max(0, ...side.map((a) => this.leads[a.part].width)), half = (room.left + room.right) / 2, edge = s ? Math.max(Math.min(box.max.x + 18, room.right - widest), half) : Math.min(Math.max(box.min.x - 18, room.left + widest), half);
      const top = s && room.card && edge + widest > room.card.left - 8 ? room.card.bottom + 12 : room.top, y = side.map((a) => a.p.y), step = Math.min(gap, (room.bottom - top) / Math.max(1, side.length));
      y.forEach((_, k) => { y[k] = Math.max(y[k], k ? y[k - 1] + step : top + high / 2); });
      for (let k = y.length - 1; k >= 0; k--) y[k] = Math.min(y[k], k === y.length - 1 ? room.bottom - high / 2 : y[k + 1] - step);
      side.forEach((a, k) => {
        const l = this.leads[a.part]; this.put(l, a.part === on, s ? edge : edge - l.width, y[k] - high / 2);
        set(l.line, { x1: edge, y1: y[k], x2: a.p.x, y2: a.p.y }); set(l.dot, { cx: a.p.x, cy: a.p.y });
      });
    });
  }

  /** Length, height and width along the edges of the machine that face the camera. */
  drawSizes(box: THREE.Box3 | null, camera: THREE.Camera) {
    this.sizeBox.makeEmpty(); this.sizeLayer.style.display = box ? '' : 'none'; if (!box) return;
    const { min, max } = box, s = max.clone().sub(min), off = aside(s), e = camera.position, c = box.getCenter(new THREE.Vector3());
    const x = e.x > c.x ? max.x + off : min.x - off, z = e.z > c.z ? max.z + off : min.z - off, v = (a: number, b: number, d: number) => new THREE.Vector3(a, b, d);
    // The height goes on the end of the front edge that lies outermost on the screen
    const xFar = e.x > c.x ? min.x - off : max.x + off, zFar = e.z > c.z ? min.z - off : max.z + off;
    const corners = [v(xFar, min.y, z), v(x, min.y, zFar)].sort((a, b) => this.project(b, camera).x - this.project(a, camera).x), h = corners[0];
    const spans: [THREE.Vector3, THREE.Vector3, number][] = [[v(min.x, min.y, z), v(max.x, min.y, z), s.x], [h, h.clone().setY(max.y), s.y], [v(x, min.y, min.z), v(x, min.y, max.z), s.z]];
    spans.forEach(([a, b, metres], i) => {
      const p = this.project(a, camera), q = this.project(b, camera), d = q.clone().sub(p), l = d.length(), { group, path, text } = this.sizes[i]; group.style.display = l < 34 ? 'none' : ''; if (l < 34) return; this.sizeBox.expandByPoint(p).expandByPoint(q); if (i === 1) this.sizeBox.expandByPoint(p.clone().lerp(q, .5).setX(Math.max(p.x, q.x) + 40)); // its figure stands to the right
      const n = new THREE.Vector2(-d.y, d.x).divideScalar(l).multiplyScalar(6), f = (u: THREE.Vector2) => `${u.x.toFixed(1)} ${u.y.toFixed(1)}`, m = p.clone().lerp(q, .5);
      path.setAttribute('d', `M${f(p)}L${f(q)}M${f(p.clone().add(n))}L${f(p.clone().sub(n))}M${f(q.clone().add(n))}L${f(q.clone().sub(n))}`);
      text.textContent = near(metres, s) ? `${Math.round(metres * 100)} cm` : `${metres.toFixed(metres < 1 ? 2 : 1)} m`; set(text, { x: i === 1 && m.x + 48 > this.svg.clientWidth ? m.x - 26 : m.x + (i === 1 ? 26 : 0), y: m.y + (i === 1 ? 0 : 15) });
    });
  }
}
