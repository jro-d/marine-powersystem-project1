// The deck plan for somebody who walks through the ship: a small one in the corner that turns with them, and a large one of every floor,
// from which they can go to a place. Both are drawn from the free floor of the walk, so they show what can be walked on and nothing else.
import { inSteps } from './vessel/lean';
import { FLOORS, floorOfLevel, freeFloor, placeAt, type Floor, type FreeFloor } from './core/walk-guide';
import { CAR, STAIRS, type Walker } from './core/walk';
import { BULKHEADS, PLACES } from './core/walk-ship';

type Look = { floor: string; line: string; stairs: string };
const LIGHT: Look = { floor: '#ffffff', line: '#5d6972', stairs: '#7d8993' }, DIM: Look = { floor: '#5a6972', line: '#d3dadd', stairs: '#aab5bb' };
const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

/** Squares that the picture of a floor is wider than its map on every side. */
const EDGE = 6;
/** Floors as pictures, made when they are first needed. */
class Sheets {
  private free = new Map<number, FreeFloor>(); private made = new Map<string, HTMLCanvasElement>();
  constructor(private walker: () => Walker | undefined) {}
  floor(n: number): FreeFloor | null { const w = this.walker(), own = this.free.get(n); if (own || !w) return own ?? null; const f = freeFloor(w, PLACES, n); if (f) this.free.set(n, f); return f; }
  private making = new Set<string>();
  /** The picture of a floor, if it is there. Otherwise it is drawn bit by bit, and there a moment later. */
  soon(n: number, look: Look) { const key = `${n}${look.floor}`, old = this.made.get(key); if (!old && !this.making.has(key)) { this.making.add(key); void inSteps(this.drawing(n, look)).finally(() => this.making.delete(key)); } return old ?? null; }
  picture(n: number, look: Look): HTMLCanvasElement | null { const key = `${n}${look.floor}`; if (!this.made.has(key)) for (const _ of this.drawing(n, look)) void _; return this.made.get(key) ?? null; }
  private *drawing(n: number, look: Look): Generator<undefined, void, undefined> {
    const key = `${n}${look.floor}`, w = this.walker(); let f = this.free.get(n); if (!f) { f = w && freeFloor(w, PLACES, n, true) || undefined; if (!f) return; yield* f.filling(); this.free.set(n, f); } yield;
    const { nx, nz, cell, dist } = f.map, thick = Math.round((cell > 0.09 ? 0.3 : nx * cell > 50 ? 0.25 : 0.14) / cell), mx = nx + 2 * EDGE, c = document.createElement('canvas'), g = c.getContext('2d')!, im = g.createImageData(c.width = mx, c.height = nz + 2 * EDGE), px = im.data, a = rgb(look.floor), b = rgb(look.line);
    const paint = (i: number, j: number, [r, s, t]: number[]) => { const k = (j + EDGE) * mx + i + EDGE; px[k * 4] = r; px[k * 4 + 1] = s; px[k * 4 + 2] = t; px[k * 4 + 3] = 255; };
    for (let j = 0, k = 0; j < nz; j++) { for (let i = 0; i < nx; i++, k++) if (f.kind[k]) paint(i, j, a); if (j % 60 === 0) yield; }
    // Whatever stands at the edge of the floor gives the line of a wall or a machine. The edge of the map counts as a wall
    for (let j = 0, k = 0; j < nz; j++) { for (let i = 0; i < nx; i++, k++) if (f.kind[k] === 2) for (let r = 1; r <= thick; r++) for (const [u, v] of [[i + r, j], [i - r, j], [i, j + r], [i, j - r]]) if (u <= 0 || v <= 0 || u >= nx - 1 || v >= nz - 1 || dist[v * nx + u] <= 0) paint(u, v, b); if (j % 30 === 0) yield; }
    g.putImageData(im, 0, 0); this.made.set(key, c);
  }
  /** Stairs, ladders and the lift. The canvas is in metres. */
  signs(g: CanvasRenderingContext2D, n: number, look: Look, dot: number) {
    g.strokeStyle = look.stairs; g.fillStyle = look.floor; g.lineWidth = dot;
    const stair = (x0: number, x1: number, z0: number, z1: number, along: 'x' | 'z', up: number) => {
      g.fillRect(x0, z0, x1 - x0, z1 - z0); g.beginPath(); g.rect(x0, z0, x1 - x0, z1 - z0); const gap = Math.max(0.3, dot * 4), [a, b] = along === 'x' ? [x0, x1] : [z0, z1]; for (let u = a + gap; u < b; u += gap) if (along === 'x') { g.moveTo(u, z0); g.lineTo(u, z1); } else { g.moveTo(x0, u); g.lineTo(x1, u); } g.stroke();
      // The arrow points up the stairs
      const m = along === 'x' ? (z0 + z1) / 2 : (x0 + x1) / 2, [p, q] = up > 0 ? [a + 0.3, b - 0.3] : [b - 0.3, a + 0.3], h = Math.min(0.35, (along === 'x' ? z1 - z0 : x1 - x0) * 0.35), to = (u: number, v: number, first = false) => { const [x, z] = along === 'x' ? [u, v] : [v, u]; if (first) g.moveTo(x, z); else g.lineTo(x, z); }; g.save(); g.strokeStyle = look.line; g.lineWidth = dot * 1.5; g.beginPath(); to(p, m, true); to(q, m); to(q - up * h, m - h, true); to(q, m); to(q - up * h, m + h); g.stroke(); g.restore();
    };
    for (const f of PLACES.flights) if (f.low === n || f.high === n) { const [a, b] = [Math.min(f.from, f.to), Math.max(f.from, f.to)], h = f.width / 2; if (f.along === 'x') stair(a, b, f.mid - h, f.mid + h, 'x', Math.sign(f.to - f.from)); else stair(f.mid - h, f.mid + h, a, b, 'z', Math.sign(f.to - f.from)); }
    if (n < 10) { if (n < 9) stair(STAIRS.landing, STAIRS.x1, STAIRS.middle + 0.05, STAIRS.z1 - 0.1, 'x', -1); if (n > 1) stair(STAIRS.landing, STAIRS.x1, STAIRS.z0 + 0.1, STAIRS.middle - 0.05, 'x', 1); }
    if (n < 9) { const { x, z, half: h } = CAR; g.fillRect(x - h, z - h, h * 2, h * 2); g.beginPath(); g.rect(x - h, z - h, h * 2, h * 2); g.moveTo(x - h, z - h); g.lineTo(x + h, z + h); g.moveTo(x + h, z - h); g.lineTo(x - h, z + h); g.stroke(); }
    for (const l of PLACES.ladders) if (l.low === n || l.high === n) { g.beginPath(); for (let u = -0.3; u <= 0.31; u += 0.2) { g.moveTo(l.x - 0.25, l.z + u); g.lineTo(l.x + 0.25, l.z + u); } g.rect(l.x - 0.25, l.z - 0.3, 0.5, 0.6); g.stroke(); }
  }
  draw(g: CanvasRenderingContext2D, n: number, look: Look, dot: number, later = false) { const p = later ? this.soon(n, look) : this.picture(n, look); if (!p) return false; const m = this.floor(n)!.map; g.imageSmoothingQuality = 'high'; g.drawImage(p, m.x0 - EDGE * m.cell, m.z0 - EDGE * m.cell, p.width * m.cell, p.height * m.cell); this.signs(g, n, look, dot); return true; }
}

const arrow = (g: CanvasRenderingContext2D, s: number, color: string, edge: string) => { g.beginPath(); g.moveTo(s, 0); g.lineTo(-s * 0.72, s * 0.68); g.lineTo(-s * 0.36, 0); g.lineTo(-s * 0.72, -s * 0.68); g.closePath(); g.fillStyle = color; g.strokeStyle = edge; g.lineWidth = s * 0.16; g.lineJoin = 'round'; g.stroke(); g.fill(); };
/** The ship from the side, bow on the right, in metres; y counts down from the top. */
const TOP = 74, HULL = 'M0 41 L2 57 L12 65 L30 74 L392 74 Q401 70 396 60 L404 37 L374 37 L364 41 Z', SHIP = `<path class="hull" d="${HULL}"/><clipPath id="plan-hull"><path d="${HULL}"/></clipPath><path class="bulkheads" clip-path="url(#plan-hull)" d="${BULKHEADS.map((x) => `M${x} 41V74`).join('')}"/><path class="load" d="M18 40 V20 H78 V40 Z M113 40 V16 H258 V40 Z M292 40 V18 H363 V40 Z"/><path class="house" d="M82 41 V19 H86 V8 H101 V19 H109 V41 Z M270 41 V8.700 H271 V4.700 H287 V8.700 H285 V41 Z"/>`;

export class WalkPlan {
  readonly small = document.createElement('button'); readonly large = document.createElement('section');
  private sheets: Sheets; private mini: HTMLCanvasElement; private big: HTMLCanvasElement; private names: HTMLElement; private list: HTMLElement; private note: HTMLElement; private bow: HTMLElement; private title: HTMLElement; private side: SVGSVGElement; private you: SVGElement;
  private shown = FLOORS[0]; private drawn = ''; private scale = 1; private from: [number, number] = [0, 0];
  /** Somebody chose a place. */
  onGo: (level: number, x: number, z: number, yaw: number, pitch?: number) => void = () => {};
  onOpen: () => void = () => {}; onClose: () => void = () => {};

  constructor(private walker: () => Walker | undefined) {
    this.sheets = new Sheets(walker);
    this.small.type = 'button'; this.small.className = 'walk-mini'; this.small.setAttribute('aria-label', 'Open the deck plan'); this.small.innerHTML = '<canvas width="416" height="300"></canvas>'; this.mini = this.small.querySelector('canvas')!; this.small.addEventListener('click', () => this.onOpen());
    const groups = [...new Set(FLOORS.map((f) => f.group))], q = <T extends Element = HTMLElement>(s: string) => this.large.querySelector<T>(s)!;
    this.large.className = 'walk-plan hidden'; this.large.id = 'walkPlan'; this.large.setAttribute('role', 'dialog'); this.large.setAttribute('aria-label', 'Deck plan');
    this.large.innerHTML = `<header><h2>Deck plan</h2><p role="status"></p><button type="button" class="button plan-close">Close</button></header>
      <nav aria-label="Floors">${groups.map((g) => `<h3>${g}</h3>${FLOORS.filter((f) => f.group === g).map((f) => `<button type="button" data-floor="${f.id}">${f.name}</button>`).join('')}`).join('')}</nav>
      <svg viewBox="-4 0 412 76" aria-hidden="true">${SHIP}${FLOORS.map(({ id, name, long: [a, b, y, h] }) => `<rect data-floor="${id}" x="${a}" y="${TOP - y - h}" width="${b - a}" height="${h}"><title>${name}</title></rect>`).join('')}<circle class="you" r="3"/></svg>
      <div class="plan-sheet"><canvas></canvas><div class="plan-names"></div><h3></h3><span class="plan-bow"></span></div>`;
    this.big = q<HTMLCanvasElement>('.plan-sheet canvas'); this.names = q('.plan-names'); this.list = q('nav'); this.note = q('header p'); this.bow = q('.plan-bow'); this.title = q('.plan-sheet h3'); this.side = q<SVGSVGElement>('svg'); this.you = q<SVGElement>('.you');
    q('.plan-close').addEventListener('click', () => this.onClose());
    for (const el of [this.list, this.side]) el.addEventListener('click', (e) => { const n = (e.target as HTMLElement).closest<HTMLElement>('[data-floor]')?.dataset.floor; if (n) this.show(floorOfLevel(Number(n))!); });
    this.names.addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest('button'), w = this.walker(), f = this.sheets.floor(this.shown.id); if (!w || !f) return;
      if (b) { const p = placeAt(w, f, this.shown.id, this.shown.spots[Number(b.dataset.spot)]); if (p) this.onGo(this.shown.id, ...p.at, p.yaw, p.tilt); return; }
      const r = this.names.getBoundingClientRect(), u = (e.clientX - r.left - this.from[0]) / this.scale, v = (e.clientY - r.top - this.from[1]) / this.scale, [x0, x1, z0] = this.shown.part, [x, z] = this.shown.up ? [x1 - v, z0 + u] : [x0 + u, z0 + v], at = f.nearest(x, z, Math.max(1.2, 10 / this.scale));
      if (at) this.onGo(this.shown.id, ...at, w.yaw); else this.say('Nobody can stand there. Choose a white part of the floor');
    });
    new ResizeObserver(() => { if (this.open) { this.drawn = ''; this.tick(); } }).observe(q('.plan-sheet'));
  }
  get open() { return !this.large.classList.contains('hidden'); }
  private say(text: string) { this.note.textContent = text; }
  show(f: Floor) { this.shown = f; this.drawn = ''; this.say('Click a name or a white part of the floor to go there'); this.tick(); }
  toggle(on: boolean) {
    this.large.classList.toggle('hidden', !on); if (!on) return; const w = this.walker(), n = w?.level ?? 1;
    // Somebody on a stair sees the floor that is nearest
    this.show(floorOfLevel(n) ?? [...FLOORS].filter((f) => w && w.x > f.long[0] - 4 && w.x < f.long[1] + 4).sort((a, b) => Math.abs(a.long[2] - w!.y) - Math.abs(b.long[2] - w!.y))[0] ?? FLOORS[0]); this.list.querySelector<HTMLElement>('.active')?.focus({ preventScroll: true }); this.list.querySelector('.active')?.scrollIntoView({ block: 'nearest' });
  }
  /** Is this floor ready? Those that are still being built wait. */
  private ready(n: number) { return !!this.walker()?.maps.has(n); }
  /** Redraw what has changed. */
  tick() { const w = this.walker(); if (!w) return; if (this.open) this.drawLarge(w); else this.drawSmall(w); }

  private last = '';
  private drawSmall(w: Walker) {
    const n = w.level, key = `${n} ${w.x.toFixed(2)} ${w.z.toFixed(2)} ${w.yaw.toFixed(3)}`; if (key === this.last || !n) return; this.last = key; const c = this.mini, g = c.getContext('2d')!, s = (n === 10 ? 4.2 : n === 15 ? 6 : 8.5) * 2;
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, c.width, c.height); g.translate(c.width / 2, c.height * 0.6); g.save(); g.rotate(-Math.PI / 2 - w.yaw); g.scale(s, s); g.translate(-w.x, -w.z); if (!this.sheets.draw(g, n, DIM, 2.4 / s, true)) this.last = ''; g.restore();
    // The bow, at the edge of the picture
    const a = -Math.PI / 2 - w.yaw, r = Math.min((c.width / 2 - 34) / Math.max(1e-6, Math.abs(Math.cos(a))), (Math.sin(a) < 0 ? c.height * 0.6 - 22 : c.height * 0.4 - 22) / Math.max(1e-6, Math.abs(Math.sin(a)))); g.font = '600 22px "IBM Plex Sans", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 6; g.lineJoin = 'round'; g.strokeStyle = '#1b2429'; g.fillStyle = '#ffffff'; g.strokeText('Bow', Math.cos(a) * r, Math.sin(a) * r); g.fillText('Bow', Math.cos(a) * r, Math.sin(a) * r);
    g.rotate(-Math.PI / 2); arrow(g, 15, '#f3d27a', '#1b2429');
  }
  private drawLarge(w: Walker) {
    const f = this.shown, n = f.id, box = this.big.parentElement!, W = box.clientWidth, H = box.clientHeight, here = w.level === n, key = [n, W, H, this.ready(n), FLOORS.filter((q) => this.ready(q.id)).length, w.level, w.x.toFixed(1), w.z.toFixed(1), w.yaw.toFixed(2)].join(); if (key === this.drawn || !W) return; const fresh = this.drawn.split(',').slice(0, 4).join() !== key.split(',').slice(0, 4).join(); this.drawn = key;
    const [x0, x1, z0, z1] = f.part, [wide, high] = f.up ? [z1 - z0, x1 - x0] : [x1 - x0, z1 - z0], s = this.scale = Math.min((W - 36) / wide, (H - 84) / high), left = (W - wide * s) / 2, top = 44 + (H - 84 - high * s) / 2; this.from = [left, top]; const ratio = Math.min(2, devicePixelRatio || 1), c = this.big;
    if (c.width !== Math.round(W * ratio) || c.height !== Math.round(H * ratio)) { c.width = Math.round(W * ratio); c.height = Math.round(H * ratio); } const g = c.getContext('2d')!; g.setTransform(ratio, 0, 0, ratio, 0, 0); g.clearRect(0, 0, W, H); g.save();
    // Metres: x to the bow and z to starboard. With the bow at the top, starboard is on the right
    if (f.up) { g.translate(left, top + high * s); g.scale(s, s); g.rotate(-Math.PI / 2); g.translate(-x0, -z0); } else { g.translate(left, top); g.scale(s, s); g.translate(-x0, -z0); }
    const done = this.sheets.draw(g, n, LIGHT, 1 / s); if (here) { g.translate(w.x, w.z); g.rotate(w.yaw); arrow(g, 11 / s, '#1d5d96', '#ffffff'); } g.restore();
    this.title.textContent = here ? `${f.name}: you are here` : done ? f.name : `${f.name}: still loading`; this.bow.textContent = f.up ? 'Bow at the top' : 'Bow on the right';
    for (const b of Array.from(this.list.querySelectorAll('button'))) { const id = Number(b.dataset.floor); b.classList.toggle('active', id === n); b.setAttribute('aria-pressed', String(id === n)); b.classList.toggle('here', id === w.level); b.disabled = !this.ready(id); } for (const r of Array.from(this.side.querySelectorAll<SVGElement>('rect'))) r.classList.toggle('active', Number(r.dataset.floor) === n);
    this.you.setAttribute('cx', String(w.x)); this.you.setAttribute('cy', String(TOP - w.y - 1.5)); if (!fresh) return;
    this.names.innerHTML = !done ? '' : f.spots.map((p, i) => { const [u, v] = f.up ? [p.z - z0, x1 - p.x] : [p.x - x0, p.z - z0]; return `<button type="button" data-spot="${i}" style="left:${(left + u * s).toFixed(1)}px;top:${(top + v * s).toFixed(1)}px;${p.wide ? `max-width:${Math.max(52, p.wide * s - 8).toFixed(0)}px` : ''}">${p.name}</button>`; }).join(''); this.spread(W, H); if (done) this.point(f, (x, z) => f.up ? [left + (z - z0) * s, top + (x1 - x) * s] : [left + (x - x0) * s, top + (z - z0) * s]);
  }
  /** A thin line leads from a name to its place, if the name had to stand beside it. On the open deck the place is where somebody goes down or in. */
  private point(f: Floor, at: (x: number, z: number) => [number, number]) {
    const lines = Array.from(this.names.querySelectorAll('button')).map((el, i) => {
      const p = f.spots[i], [x, y] = at(...(f.id === 10 && p.stand ? p.stand : [p.x, p.z]) as [number, number]), u = parseFloat(el.style.left), v = parseFloat(el.style.top), w = el.offsetWidth / 2, h = el.offsetHeight / 2;
      const a = Math.min(u + w, Math.max(u - w, x)), b = Math.min(v + h, Math.max(v - h, y)); return Math.hypot(x - a, y - b) < 9 ? '' : `<path d="M${a.toFixed(1)} ${b.toFixed(1)}L${x.toFixed(1)} ${y.toFixed(1)}"/><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="2.6"/>`;
    }).join('');
    if (lines) this.names.insertAdjacentHTML('afterbegin', `<svg class="plan-lines" aria-hidden="true">${lines}</svg>`);
  }
  /** Names that would lie over each other, or over the edge, move apart. They stay as near to their place as they can. */
  private spread(W: number, H: number) {
    const all = Array.from(this.names.querySelectorAll('button')).map((el) => ({ el, x: parseFloat(el.style.left), y: parseFloat(el.style.top), w: el.offsetWidth / 2 + 1.5, h: el.offsetHeight / 2 + 1.5, moved: false }));
    for (let round = 0; round < 60; round++) {
      let apart = true;
      all.forEach((a, i) => { for (const b of all.slice(i + 1)) {
        const dx = b.x - a.x, dy = b.y - a.y, u = a.w + b.w - Math.abs(dx), v = a.h + b.h - Math.abs(dy); if (u <= 0.01 || v <= 0.01) continue; apart = false; a.moved = b.moved = true;
        if (u < v) { const s = (dx < 0 ? -1 : 1) * u / 2; a.x -= s; b.x += s; } else { const s = (dy < 0 ? -1 : 1) * v / 2; a.y -= s; b.y += s; }
      } });
      for (const a of all) { const x = Math.min(W - a.w - 2, Math.max(a.w + 2, a.x)), y = Math.min(H - a.h - 2, Math.max(a.h + 34, a.y)); if (x !== a.x || y !== a.y) { a.x = x; a.y = y; a.moved = true; } }
      if (apart) break;
    }
    for (const { el, x, y, moved } of all) if (moved) { el.style.left = `${x.toFixed(1)}px`; el.style.top = `${y.toFixed(1)}px`; }
  }
}
