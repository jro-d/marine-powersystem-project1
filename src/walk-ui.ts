// Keyboard, mouse and the few words on the screen while somebody walks through the ship.
import type { VesselView } from './vessel/scene';
import type { Ask, Seen } from './vessel/walk';
import { TOUR } from './core/walk-guide';
import { drawnAs } from './core/walk-ship';
import { WalkPlan } from './walk-plan';

const KEYS: Record<string, [ahead: number, right: number]> = { KeyW: [1, 0], ArrowUp: [1, 0], KeyS: [-1, 0], ArrowDown: [-1, 0], KeyA: [0, -1], ArrowLeft: [0, -1], KeyD: [0, 1], ArrowRight: [0, 1] };
/** Radians for each pixel that the mouse moves. */
const TURN = 0.0023;
const still = matchMedia('(prefers-reduced-motion: reduce)'), turned = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

export class WalkUi {
  private hud = document.createElement('div');
  private dot: HTMLElement; private place: HTMLElement; private seen: HTMLElement; private note: HTMLElement; private hint: HTMLElement; private decks: HTMLElement;
  private keys = new Set<string>(); private canvas: HTMLCanvasElement;
  private on = false; private now: Seen | null = null; private noteFor = 0;
  /** The mouse was given back so that something else on the page can be used. */
  private free = false; private pressed: { x: number; y: number; moved: number } | null = null;
  /** The deck plan, and the stop of the guided tour where somebody is, or -1. */
  private plan: WalkPlan; private card: HTMLElement; private fade: HTMLElement; private stopAt = -1; private asked = 0;
  /** The tour walks for them: the points that are left, what they turn to at the end, and when it gives up. */
  drive: { way: [number, number][]; look: [number, number, number]; at: number; until: number; moved: number } | null = null;
  /** Something with details was clicked. */
  onThing: (id: string) => void = () => {};
  /** Something with cables or pipes was clicked. `place`: where it is. */
  onAsk: (ask: Ask, place: string) => void = () => {};
  /** They want to walk on. */
  onBack: () => void = () => {};
  onEnd: () => void = () => {};
  /** The card of what is traced, while the walk waits. */
  readonly trace = document.createElement('section'); private waits = false;

  constructor(private vessel: VesselView, stage: HTMLElement) {
    this.hud.className = 'walk-hud hidden'; this.hud.id = 'walkHud';
    this.hud.innerHTML = `<i class="walk-dot"></i><p class="walk-place" role="status"></p><div class="walk-seen hidden"><strong></strong><span></span></div><div class="walk-decks hidden" aria-label="Decks">${[1, 2, 3, 4, 5, 6, 7, 8].map((n) => `<button type="button" data-deck="${n}">${n}</button>`).join('')}</div><p class="walk-note hidden" role="status"></p>
      <p class="walk-hint"></p><div class="walk-tools"><button type="button" class="button walk-open-plan">Deck plan</button><button type="button" class="button walk-open-tour">Guided tour</button><button type="button" class="button walk-end">End walk</button></div>
      <section class="walk-card hidden" aria-live="polite"><h2></h2><p></p><footer><span></span><button type="button" class="button" data-tour="back">Back <kbd>B</kbd></button><button type="button" class="button button-primary" data-tour="next">Next <kbd>N</kbd></button><button type="button" class="button" data-tour="end">End tour <kbd>T</kbd></button></footer></section><div class="walk-fade"></div>`;
    stage.append(this.hud); const q = (s: string) => this.hud.querySelector<HTMLElement>(s)!;
    this.dot = q('.walk-dot'); this.place = q('.walk-place'); this.seen = q('.walk-seen'); this.note = q('.walk-note'); this.hint = q('.walk-hint'); this.decks = q('.walk-decks');
    q('.walk-end').addEventListener('click', () => this.onEnd()); this.decks.addEventListener('click', (e) => { const n = (e.target as HTMLElement).dataset.deck; if (n) this.ride(Number(n)); });
    this.card = q('.walk-card'); this.fade = q('.walk-fade'); q('.walk-open-plan').addEventListener('click', () => this.setPlan(true)); q('.walk-open-tour').addEventListener('click', () => { this.tour(0); void this.take(); }); this.card.addEventListener('click', (e) => { const way = (e.target as HTMLElement).closest<HTMLElement>('[data-tour]')?.dataset.tour; if (way) this.tour(way === 'end' ? -1 : this.stopAt + (way === 'next' ? 1 : -1)); });
    this.plan = new WalkPlan(() => vessel.walk?.walker); this.hud.append(this.plan.small, this.plan.large); this.plan.onOpen = () => this.setPlan(true); this.plan.onClose = () => { this.setPlan(false); void this.take(); }; this.plan.onGo = (n, x, z, yaw, pitch) => { this.tour(-1); this.setPlan(false); this.stand(n, x, z, yaw, pitch); void this.take(); };
    this.trace.className = 'trace-card'; this.trace.id = 'traceCard'; this.trace.setAttribute('aria-label', 'Connections'); this.hud.append(this.trace);
    this.canvas = stage.querySelector('canvas')!;
    this.canvas.addEventListener('pointerdown', (e) => { if (this.on && e.button === 0) this.pressed = { x: e.clientX, y: e.clientY, moved: 0 }; });
    addEventListener('pointerup', () => { const p = this.pressed; this.pressed = null; if (!this.on || !p || p.moved > 6) return; if (this.locked) this.use(); else this.take().then((taken) => { if (!taken) this.use(); }); });
    addEventListener('pointermove', (e) => {
      if (!this.on || !this.locked && !this.pressed) return; if (this.pressed) this.pressed.moved += Math.hypot(e.movementX, e.movementY);
      const w = this.vessel.walk?.walker; if (!w) return; if (this.drive && (this.drive.moved += Math.hypot(e.movementX, e.movementY)) > 24) this.halt(); if (this.drive) return; const way = this.locked ? 1 : -1; w.yaw += e.movementX * TURN * way; w.pitch = Math.max(-1.45, Math.min(1.45, w.pitch - e.movementY * TURN * way));
    });
    document.addEventListener('pointerlockchange', () => { if (!this.on) return; if (this.locked) this.free = false; else if (!this.free && document.hasFocus()) this.onEnd(); this.tell(); });
    addEventListener('keydown', (e) => this.key(e, true)); addEventListener('keyup', (e) => this.key(e, false)); addEventListener('blur', () => { this.keys.clear(); this.go(); });
    vessel.onWalk = () => this.show();
  }
  private get locked() { return document.pointerLockElement === this.canvas; }
  /** Take the mouse for looking around. Not every browser gives it; then the view is turned by dragging. */
  private async take() { try { await this.canvas.requestPointerLock(); return true; } catch { return false; } }
  start() {
    this.on = true; this.free = false; this.keys.clear(); this.hud.classList.remove('hidden'); this.noteFor = 0; this.note.classList.add('hidden'); this.tell(); (document.activeElement as HTMLElement | null)?.blur(); void this.take();
    this.vessel.walk!.walker.onShut = () => this.say('This door stays shut');
  }
  /** The walk waits while the ship is looked at from outside, and goes on at the same spot. */
  pause() { if (this.waits) return; this.waits = true; this.on = false; this.halt(); this.keys.clear(); this.pressed = null; this.vessel.steps = { ahead: 0, right: 0 }; this.hud.classList.add('traces'); if (this.locked) document.exitPointerLock(); }
  resume() { if (!this.waits) return; this.waits = false; this.hud.classList.remove('traces'); this.trace.innerHTML = ''; this.on = true; this.free = false; this.keys.clear(); this.tell(); (document.activeElement as HTMLElement | null)?.blur(); void this.take(); }
  stop() { this.waits = false; this.hud.classList.remove('traces'); this.trace.innerHTML = ''; this.on = false; this.tour(-1); if (this.plan.open) this.plan.toggle(false); this.keys.clear(); this.pressed = null; this.hud.classList.add('hidden'); if (this.locked) document.exitPointerLock(); }
  private tell() { this.hint.innerHTML = this.locked ? '<kbd>W</kbd> <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd> walk <kbd>Shift</kbd> faster <kbd>M</kbd> deck plan <kbd>T</kbd> guided tour <kbd>Esc</kbd> end' : 'Click the picture to look around with the mouse, or drag it. <kbd>Esc</kbd> ends the walk'; this.hud.classList.toggle('looks', this.locked); }
  private say(text: string) { this.note.textContent = text; this.note.classList.remove('hidden'); this.noteFor = performance.now() + 2600; }
  private key(e: KeyboardEvent, down: boolean) {
    if (this.waits && down && e.key === 'Escape' && document.querySelector('#assemblyModal')!.classList.contains('hidden')) { this.onBack(); return; }
    if (!this.on || !document.querySelector('#assemblyModal')!.classList.contains('hidden')) return; if (['INPUT', 'TEXTAREA', 'SELECT'].includes((e.target as HTMLElement).tagName)) return;
    if (down && e.key === 'Escape') { if (this.plan.open) this.setPlan(false); else this.onEnd(); return; } if (this.plan.open && e.code !== 'KeyM') return;
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight' || KEYS[e.code]) { if (e.ctrlKey || e.metaKey || e.altKey) return; if (KEYS[e.code]) e.preventDefault(); if (down) this.keys.add(e.code); else this.keys.delete(e.code); this.go(); return; }
    if (!down || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return; if (e.code === 'KeyM') { const open = !this.plan.open; this.setPlan(open); if (!open) void this.take(); } else if (e.code === 'KeyT') this.tour(this.stopAt < 0 ? 0 : -1); else if (this.stopAt >= 0 && e.code === 'KeyN') this.tour(this.stopAt + 1); else if (this.stopAt > 0 && e.code === 'KeyB') this.tour(this.stopAt - 1); else if (e.code === 'KeyE') this.use(); else if (/^[1-8]$/.test(e.key)) this.ride(Number(e.key));
  }
  private go() { if (this.drive && ![...this.keys].some((k) => KEYS[k])) return; this.drive = null; let ahead = 0, right = 0; for (const k of this.keys) { ahead += KEYS[k]?.[0] ?? 0; right += KEYS[k]?.[1] ?? 0; } this.vessel.steps = { ahead: Math.sign(ahead), right: Math.sign(right), fast: this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') }; }
  // -------------------------------------------------------------------------------------------------------------------
  // Deck plan and guided tour
  // -------------------------------------------------------------------------------------------------------------------
  private setPlan(on: boolean) { if (on === this.plan.open) return; this.halt(); this.keys.clear(); this.go(); if (on) { this.free = true; if (this.locked) document.exitPointerLock(); } this.plan.toggle(on); this.hud.classList.toggle('plans', on); this.tell(); }
  /** Stand somewhere else. The picture comes up out of the dark, so that nobody mistakes it for a step. */
  private stand(n: number, x: number, z: number, yaw: number, pitch = 0) { this.vessel.walk!.walker.place(n, x, z, yaw, pitch); if (still.matches) return; this.fade.classList.remove('up'); void this.fade.offsetWidth; this.fade.classList.add('up'); }
  /** The tour stops walking for them. */
  private halt() { if (!this.drive) return; this.drive = null; this.vessel.steps = { ahead: 0, right: 0 }; }
  /** Go to a stop of the tour; any other number ends it. */
  private tour(k: number) {
    this.halt(); const s = TOUR[k], asked = ++this.asked, walk = this.vessel.walk; this.stopAt = s ? k : -1; this.card.classList.toggle('hidden', !s); this.hud.classList.toggle('tours', !!s); if (!s || !walk) return;
    const put = (q: string, text: string) => { this.card.querySelector(q)!.textContent = text; }; put('h2', s.name); put('p', s.text); put('footer span', `${k + 1} of ${TOUR.length}`); this.card.querySelector<HTMLButtonElement>('[data-tour="back"]')!.disabled = !k; this.card.querySelector('[data-tour="next"]')!.classList.toggle('hidden', k === TOUR.length - 1);
    const begin = () => {
      if (asked !== this.asked || !this.on) return; const [from, ...way] = s.way, end = way[way.length - 1] ?? from, face = (a: [number, number], b: readonly number[], c = b[1]) => Math.atan2(c - a[1], b[0] - a[0]);
      if (still.matches || !way.length) { const w = walk.walker; this.stand(s.level, ...end, face(end, s.look, s.look[2])); w.pitch = Math.atan2(s.look[1] - w.y - 1.64, Math.hypot(s.look[0] - w.x, s.look[2] - w.z)); return; }
      this.stand(s.level, ...from, face(from, way[0])); const now = performance.now(); this.drive = { way, look: s.look, at: now, until: now + 15_000, moved: 0 };
    };
    if (walk.has(drawnAs(s.level))) begin(); else void walk.prepare(s.level).then(begin);
  }
  /** One step of the tour: walk to the next point, then turn to what there is to see. */
  private lead() {
    const d = this.drive, w = this.vessel.walk?.walker; if (!d || !w) return; const now = performance.now(), dt = Math.min(0.1, (now - d.at) / 1000); d.at = now;
    const turn = (yaw: number, pitch: number, most: number) => { const a = turned(yaw - w.yaw), b = pitch - w.pitch, k = 1 - Math.exp(-dt * 3.2); w.yaw += Math.sign(a) * Math.min(Math.abs(a) * k, most * dt); w.pitch += Math.sign(b) * Math.min(Math.abs(b) * k, most * dt); return Math.abs(a) + Math.abs(b); };
    const [to] = d.way, late = now > d.until; if (to && !late) { const dx = to[0] - w.x, dz = to[1] - w.z; if (Math.hypot(dx, dz) < 0.18) { d.way.shift(); return; } const off = turn(Math.atan2(dz, dx), 0, 2.4); this.vessel.steps = { ahead: off < 0.5 ? 1 : 0, right: 0 }; return; }
    this.vessel.steps = { ahead: 0, right: 0 }; const [x, y, z] = d.look; if (turn(Math.atan2(z - w.z, x - w.x), Math.atan2(y - w.y - 1.64, Math.hypot(x - w.x, z - w.z)), 1.5) < 0.015 || now > d.until + 6000) this.drive = null;
  }
  private ride(n: number) { const w = this.vessel.walk?.walker; if (w?.riding) w.lift.call(n, true); }
  /** Open the door, or the details of what is in the middle of the view. */
  private use() {
    const s = this.now, w = this.vessel.walk?.walker; if (!s || !w) return; if (s.door) { if (s.door.kind === 'sliding' && s.door.open > 0.4 && s.door.want) w.pull(s.door); else w.push(s.door); return; }
    if (s.ask) { this.onAsk(s.ask, this.place.textContent ?? ''); return; }
    if (s.id) { this.free = true; if (this.locked) document.exitPointerLock(); this.onThing(s.id); }
  }
  private show() {
    const walk = this.vessel.walk; if (!this.on || !walk) return; this.lead(); this.plan.tick(); const { deck, room } = walk.place, where = room === deck ? deck : `${deck}, ${room.replace(/^[A-Z](?=[a-z])/, (c) => c.toLowerCase())}`, put = (el: HTMLElement, text: string) => { if (el.textContent !== text) el.textContent = text; };
    put(this.place, where); this.now = walk.look(); const { now } = this; this.seen.classList.toggle('hidden', !now); this.dot.classList.toggle('on', !!(now?.id || now?.door)); if (now) { put(this.seen.firstElementChild as HTMLElement, now.name); put(this.seen.lastElementChild as HTMLElement, now.note); }
    const { riding, lift } = walk.walker; this.decks.classList.toggle('hidden', !riding); if (riding) for (const b of Array.from(this.decks.children) as HTMLElement[]) b.classList.toggle('active', Number(b.dataset.deck) === (lift.moving ? lift.to : lift.level));
    if (this.noteFor && performance.now() > this.noteFor) { this.noteFor = 0; this.note.classList.add('hidden'); }
  }
}
