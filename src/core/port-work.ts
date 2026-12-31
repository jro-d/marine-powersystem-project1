// The work in port: a team of a quay crane, trucks and a yard crane passes containers on, from the ship to a stack in the yard and later back again.
// Only numbers here: vessel/long-beach.ts draws it, and a browser test runs hours of it in a moment. Metres in the ship's frame; heights are above the quay.
/** A place for one container: its middle, and the height of its floor. */
export interface Place { x: number; h: number; z: number }
export type Holder = 'ship' | 'quayCrane' | 'truck' | 'yardCrane' | 'yard';
/** One container on its way. `turn`: which way it points, as the truck takes it round the corners. */
export interface Load extends Place { turn: number; holder: Holder; ship: Place; yard: Place }

export const BOX_HIGH = 2.6, HALF = 1.22;
/** Floor of a container on the trailer, and where the dock workers reach its locks. */
export const TRAILER = 1.45, LOCKS = 1.3;
/** Speeds in metres per second. Quay crane: trolley 240, lifting 75 loaded and 150 empty, rolling 45 metres per minute. */
const SPEED = { quay: { roll: 0.75, trolley: 4, full: 1.25, empty: 2.5 }, yard: { roll: 2.2, trolley: 1.17, full: 0.45, empty: 0.9 }, truck: 7, corner: 3.4 };

/** Something that speeds up and slows down along one line. */
export class Axis {
  v = 0;
  constructor(public at: number, private readonly pull: number) {}
  /** The distance it still needs to stop. */
  get stop() { return this.v * this.v / 2 / this.pull; }
  step(to: number, top: number, dt: number) {
    const d = to - this.at; if (Math.abs(d) < 0.004 && Math.abs(this.v) < this.pull * dt * 1.5) { this.at = to; this.v = 0; return; }
    const want = Math.sign(d) * Math.min(top, Math.sqrt(2 * this.pull * Math.abs(d)) * 0.96), change = this.pull * dt;
    this.v += Math.max(-change * 1.3, Math.min(change, want - this.v)); const next = this.at + this.v * dt;
    if ((to - next) * d <= 0 && Math.abs(this.v) < this.pull * dt * 4) { this.at = to; this.v = 0; } else this.at = next;
  }
}

/** A crane with a trolley and a spreader, the frame that holds a container by its top corners. */
export class Lift {
  readonly roll: Axis; readonly trolley: Axis; readonly hoist: Axis;
  load: Load | null = null;
  /** Where it is told to go: across, and the height of the spreader. */
  private z: number; private h: number;
  /** Place along its rails that it rolls to. */
  x: number;
  /** `top`: height of the highest thing between two points across, at the place where the crane stands. */
  constructor(x: number, z: number, h: number, private readonly speed: { roll: number; trolley: number; full: number; empty: number }, private readonly ceiling: number, private readonly top: (from: number, to: number) => number) {
    this.roll = new Axis(x, 0.25); this.trolley = new Axis(z, 0.55); this.hoist = new Axis(h, 0.55); this.x = x; this.z = z; this.h = h;
  }
  go(z: number, h: number) { this.z = z; this.h = h; }
  get there() { return this.trolley.at === this.z && this.hoist.at === this.h; }
  /** The lowest point that hangs from it. */
  get low() { return this.hoist.at - (this.load ? BOX_HIGH : 0); }
  step(dt: number) {
    const { trolley, hoist, z, h } = this, own = this.load ? BOX_HIGH : 0, side = HALF + 0.35, room = 1, way = Math.sign(z - trolley.at); this.roll.step(this.x, this.speed.roll, dt);
    if (!way) { trolley.step(z, 1, dt); hoist.step(h, this.load ? this.speed.full : this.speed.empty, dt); }
    else {
      // First high enough for everything on the way; it may set off as soon as the next few metres are clear
      const all = this.top(Math.min(trolley.at, z) - side, Math.max(trolley.at, z) + side) + room + own, ahead = trolley.at + way * (trolley.stop + 1.6), next = way > 0 ? Math.min(z, ahead) : Math.max(z, ahead);
      const clear = this.low >= this.top(Math.min(trolley.at, next) - side, Math.max(trolley.at, next) + side) + room - 0.02;
      hoist.step(Math.min(this.ceiling, Math.max(h, all)), this.load ? this.speed.full : this.speed.empty, dt);
      trolley.step(clear ? z : trolley.at + Math.sign(trolley.v) * trolley.stop, this.speed.trolley, dt);
    }
    if (this.load) Object.assign(this.load, { x: this.roll.at, z: trolley.at, h: hoist.at - BOX_HIGH });
  }
}

/** A closed road: a rectangle with round corners, driven along the quay towards the bow and back through the yard. */
export class Road {
  readonly length: number; private readonly wide: number; private readonly deep: number; private readonly arc: number;
  constructor(readonly x0: number, readonly x1: number, readonly quay: number, readonly yard: number, readonly r = 13) { this.wide = x1 - x0 - 2 * r; this.deep = quay - yard - 2 * r; this.arc = Math.PI / 2 * r; this.length = 2 * (this.wide + this.deep) + 4 * this.arc; }
  /** How far along the road the quay lane, or the yard lane, passes x. */
  quayAt(x: number) { return x - this.x0 - this.r; }
  yardAt(x: number) { return this.wide + this.deep + 2 * this.arc + (this.x1 - this.r - x); }
  /** Point at a distance along the road, and the direction there. */
  point(s: number): { x: number; z: number; turn: number } {
    const { x0, x1, quay, yard, r, wide, deep, arc } = this; s = ((s % this.length) + this.length) % this.length;
    const bend = (cx: number, cz: number, from: number, along: number) => { const a = from + along / r; return { x: cx + r * Math.sin(a), z: cz + r * Math.cos(a), turn: a }; };
    if (s < wide) return { x: x0 + r + s, z: quay, turn: 0 }; s -= wide;
    if (s < arc) return bend(x1 - r, quay - r, 0, s); s -= arc;
    if (s < deep) return { x: x1, z: quay - r - s, turn: Math.PI / 2 }; s -= deep;
    if (s < arc) return bend(x1 - r, yard + r, Math.PI / 2, s); s -= arc;
    if (s < wide) return { x: x1 - r - s, z: yard, turn: Math.PI }; s -= wide;
    if (s < arc) return bend(x0 + r, yard + r, Math.PI, s); s -= arc;
    if (s < deep) return { x: x0, z: yard + r + s, turn: Math.PI * 1.5 }; s -= deep;
    return bend(x0 + r, quay - r, Math.PI * 1.5, s);
  }
  /** Two points on the road carry an axle each: the middle between them, and its direction. */
  between(back: number, front: number) { const a = this.point(back), b = this.point(front); return { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2, turn: Math.atan2(a.z - b.z, b.x - a.x) }; }
  /** Metres from s to the next corner; 0 inside one. */
  toCorner(s: number) { const { wide, deep, arc } = this; s = ((s % this.length) + this.length) % this.length; for (const part of [wide, arc, deep, arc, wide, arc, deep, arc]) { if (s < part) return part === arc ? 0 : part - s; s -= part; } return 0; }
}

/** A terminal tractor with its trailer. `s` is the middle of the trailer along the road, counted on and on. */
export class Truck {
  readonly drive: Axis; load: Load | null = null;
  /** The turn it is working on, and where it stands still for a crane. */
  trip = -1; stands: 'quay' | 'yard' | null = null; private to: number;
  constructor(s: number, private readonly road: Road) { this.drive = new Axis(s, 0.8); this.to = s; }
  /** On to the next time the road passes this point: a whole round, if it stands there now, so that those behind it can finish first. */
  goto(s: number) { const { length } = this.road; this.to = s + Math.ceil((this.drive.at + 1 - s) / length) * length; this.stands = null; }
  get there() { return this.drive.at === this.to; }
  get trailer() { return this.road.between(this.drive.at - 4.6, this.drive.at + 4.9); }
  get tractor() { return this.road.between(this.drive.at + 4.9, this.drive.at + 8.1); }
  /** `limit`: how far the truck ahead lets it go. */
  step(dt: number, limit = Infinity) {
    // The tractor slows down before a corner, and the trailer has to be round it before they speed up
    const nose = this.road.toCorner(this.drive.at + 8.1), tail = this.road.toCorner(this.drive.at - 4.6), top = Math.min(SPEED.truck, nose && tail > nose - 14 && tail ? Math.sqrt(SPEED.corner ** 2 + 1.2 * nose) : SPEED.corner);
    this.drive.step(limit < this.to ? Math.max(limit, this.drive.at + this.drive.stop) : this.to, top, dt); if (this.load) { const { x, z, turn } = this.trailer; Object.assign(this.load, { x, z, turn, h: TRAILER }); }
  }
}

/** Dock workers at the two ends of the container that hangs at the locks: 0 waiting at the side, 1 at the first corner, 2 at the second. */
export interface Hands { at: number; busy: boolean; /** Whether the locks are in the corners towards the ship, and in those towards the land. */ fitted: [boolean, boolean] }
type Task = Generator<undefined, void, number>;
export interface Site {
  /** What leaves the ship, top ones first, and the places in the yard they go to, bottom ones first. */
  ship: Place[]; yard: Place[];
  /** Quay crane: middle of its rails, height its spreader can reach, the beam between its legs on the water side, and the lanes of the other teams that pass below. Yard crane: middle of its span and its height. */
  quay: { mid: number; ceiling: number; beam: [number, number, number]; lanes: number[] }; block: { x: number; mid: number; ceiling: number };
  /** Height of what stays on the ship, at a place along it. */
  shipTop: (x: number, from: number, to: number) => number;
  road: Road; trucks: number;
}

export class PortWork {
  readonly loads: Load[]; readonly quay: Lift; readonly yard: Lift; readonly trucks: Truck[] = [];
  readonly hands: Hands = { at: 0, busy: false, fitted: [false, false] };
  /** Containers moved so far. */
  moved = 0;
  time = 0;
  /** What the quay crane is doing now. */
  now: { load: Load; ashore: boolean };
  /** Called when a container leaves the ship or comes back to it. */
  onShip: (index: number, aboard: boolean) => void = () => {};
  private readonly tasks: Task[]; private trips = 0; private rest = 0;
  /** Where the dock workers stand by, seen across the quay. */
  readonly locksAt: number;

  constructor(readonly site: Site) {
    const { quay, block, road } = site; this.locksAt = quay.mid + 6;
    this.loads = site.ship.map((p, i) => ({ ...p, turn: 0, holder: 'ship', ship: p, yard: site.yard[i] })); this.now = { load: this.loads[0], ashore: true };
    const stack = (holder: Holder, x: number, from: number, to: number) => this.loads.reduce((h, l) => l.holder === holder && Math.abs(l.x - x) < 12 && l.z + HALF > from && l.z - HALF < to ? Math.max(h, l.h + BOX_HIGH) : h, 0);
    /** A truck in the lane under a crane; its cab is the highest part that is not under the container. */
    const inLane = (x: number, z: number, from: number, to: number) => from < z + 1.4 && to > z - 1.4 && this.trucks.some((t) => { const p = t.trailer; return Math.abs(p.z - z) < 4 && Math.abs(p.x - x) < 17; }) ? 4.2 : 0;
    const under = (from: number, to: number) => quay.lanes.some((z) => from < z + 1.4 && to > z - 1.4) ? 4.2 : 0;
    this.quay = new Lift(site.ship[0].x, quay.mid + 40, quay.ceiling, SPEED.quay, quay.ceiling, (a, b) => { const x = this.quay.roll.at; return Math.max(site.shipTop(x, a, b), stack('ship', x, a, b), a < quay.beam[1] && b > quay.beam[0] ? quay.beam[2] : 0, under(a, b), inLane(x, road.quay, a, b), a < this.locksAt + 3 && b > this.locksAt - 3 ? 2 : 0); });
    this.yard = new Lift(block.x, block.mid - 3.4, block.ceiling, SPEED.yard, block.ceiling, (a, b) => Math.max(stack('yard', block.x, a, b), inLane(block.x, road.yard, a, b)));
    for (let i = 0; i < site.trucks; i++) this.trucks.push(new Truck(road.quayAt(site.ship[0].x) - 30 - i * 24, road));
    this.tasks = [this.quayTask(), this.yardTask(), ...this.trucks.map((t) => this.truckTask(t))]; for (const t of this.tasks) t.next(0);
  }

  /** The job with number n: all containers go ashore, then all come back, the last one first. */
  private job(n: number) { const all = this.loads.length, k = n % (all * 2); return k < all ? { index: k, ashore: true } : { index: all * 2 - 1 - k, ashore: false }; }
  private *wait(seconds: number): Task { while (seconds > 0) seconds -= yield; }
  private *until(done: () => boolean): Task { while (!done()) yield; }
  private *carry(lift: Lift, z: number, h: number): Task { lift.go(z, h); yield* this.until(() => lift.there); }
  /** The locks at the four corners are taken out, or put in, while the container hangs just above the ground. */
  private *locks(): Task {
    const { hands } = this; hands.busy = true;
    for (const [to, seconds] of [[1, 3.5], [1, 4], [2, 3], [2, 4], [0, 3.5]]) { const from = hands.at; for (let t = 0; t < seconds;) { t += yield; hands.at = from + (to - from) * Math.min(1, t / seconds); } if (to && from === to) hands.fitted[to - 1] = !hands.fitted[to - 1]; }
    hands.busy = false;
  }
  private take(lift: Lift, load: Load, holder: Holder) { if (lift.load) throw new Error('This crane already holds a container'); const from = load.holder; lift.load = load; load.holder = holder; if (lift === this.quay) this.hands.fitted = [from === 'ship', from === 'ship']; if (from === 'ship') this.onShip(this.loads.indexOf(load), false); }
  private give(lift: Lift, holder: Holder, truck?: Truck) { const load = lift.load!; lift.load = null; load.holder = holder; if (truck) truck.load = load; else { Object.assign(load, holder === 'ship' ? load.ship : load.yard); if (holder === 'ship') this.onShip(this.loads.indexOf(load), true); this.moved++; } }
  /** The crane only rolls with an empty spreader, held high over the quay. */
  private *rollTo(x: number): Task { const { quay, site } = this; if (quay.roll.at === x) return; yield* this.carry(quay, site.road.quay, 11); quay.x = x; yield* this.until(() => quay.roll.at === x); }
  private standing(n: number, where: 'quay' | 'yard') { return this.trucks.find((t) => t.trip === n && t.stands === where); }

  private *quayTask(): Task {
    const { quay, site: { road: { quay: lane } } } = this;
    for (let n = 0; ; n++) {
      const { index, ashore } = this.job(n), load = this.loads[index]; let truck: Truck | undefined; this.now = { load, ashore }; yield* this.rollTo(load.ship.x);
      if (ashore) {
        yield* this.carry(quay, load.ship.z, load.ship.h + BOX_HIGH); yield* this.wait(2.5); this.take(quay, load, 'quayCrane');
        yield* this.carry(quay, this.locksAt, LOCKS + BOX_HIGH); yield* this.locks();
        quay.go(this.locksAt, 9 + BOX_HIGH); yield* this.until(() => !!(truck = this.standing(n, 'quay')));
        yield* this.carry(quay, lane, TRAILER + BOX_HIGH); yield* this.wait(2); this.give(quay, 'truck', truck);
        quay.go(lane, 9); yield* this.until(() => quay.hoist.at > 6); truck!.stands = null;
      } else {
        quay.go(lane, 11); yield* this.until(() => !!(truck = this.standing(n, 'quay')));
        yield* this.carry(quay, lane, TRAILER + BOX_HIGH); yield* this.wait(2.5); truck!.load = null; this.take(quay, load, 'quayCrane');
        quay.go(this.locksAt, LOCKS + BOX_HIGH); yield* this.until(() => quay.low > 3); truck!.stands = null; yield* this.until(() => quay.there); yield* this.locks();
        yield* this.carry(quay, load.ship.z, load.ship.h + BOX_HIGH); yield* this.wait(2); this.give(quay, 'ship');
      }
    }
  }
  private *yardTask(): Task {
    const { yard, site: { road } } = this;
    for (let n = 0; ; n++) {
      const { index, ashore } = this.job(n), load = this.loads[index]; let truck: Truck | undefined;
      if (ashore) {
        yard.go(road.yard, 9); yield* this.until(() => !!(truck = this.standing(n, 'yard')));
        yield* this.carry(yard, road.yard, TRAILER + BOX_HIGH); yield* this.wait(2.5); truck!.load = null; this.take(yard, load, 'yardCrane');
        yard.go(load.yard.z, load.yard.h + BOX_HIGH); yield* this.until(() => yard.low > 5); truck!.stands = null;
        yield* this.until(() => yard.there); yield* this.wait(2); this.give(yard, 'yard');
      } else {
        yield* this.carry(yard, load.yard.z, load.yard.h + BOX_HIGH); yield* this.wait(2.5); this.take(yard, load, 'yardCrane');
        yard.go(road.yard, 9 + BOX_HIGH); yield* this.until(() => !!(truck = this.standing(n, 'yard')));
        yield* this.carry(yard, road.yard, TRAILER + BOX_HIGH); yield* this.wait(2); this.give(yard, 'truck', truck);
        yard.go(road.yard, 9); yield* this.until(() => yard.hoist.at > 6.5); truck!.stands = null;
      }
    }
  }
  private *truckTask(truck: Truck): Task {
    const { road, block } = this.site;
    for (;;) {
      truck.trip = this.trips++; const { index, ashore } = this.job(truck.trip);
      for (const where of ashore ? ['quay', 'yard'] as const : ['yard', 'quay'] as const) {
        truck.goto(where === 'quay' ? road.quayAt(this.loads[index].ship.x) : road.yardAt(block.x)); yield* this.until(() => truck.there); truck.stands = where; yield* this.until(() => !truck.stands); yield* this.wait(1);
      }
    }
  }

  /** Always in the same small steps, so that it goes the same way on a slow and a fast computer. */
  step(dt: number) {
    const tick = 0.05; for (this.rest += dt; this.rest >= tick; this.rest -= tick) {
      this.time += tick; for (const t of this.tasks) t.next(tick);
      this.quay.step(tick); this.yard.step(tick);
      this.trucks.forEach((t) => { const { road } = this.site, ahead = this.trucks.filter((o) => o !== t).map((o) => { const gap = (((o.drive.at - t.drive.at) % road.length) + road.length) % road.length; return t.drive.at + gap - 21; }); t.step(tick, Math.min(Infinity, ...ahead)); });
    }
  }
}

/** What the camera follows while the scene about a container plays. */
export type WorkView = 'crane' | 'container' | 'down' | 'locks' | 'truck' | 'yard' | 'back';
/** Links the scene to the port: the scene asks for a container to follow, and the port gives one. */
export const portShow = {
  wanted: false, paused: false,
  /** How many times faster than real, when the scene shows a long way. */
  rate: 1,
  load: null as Load | null, truck: null as Truck | null,
  reset() { this.wanted = this.paused = false; this.rate = 1; this.load = this.truck = null; },
  /** Goes on to the moment when the crane sets off for its next container ashore. */
  begin(work: PortWork) {
    const { quay, site } = work, ready = () => work.now.ashore && !quay.load && work.now.load.holder === 'ship' && quay.trolley.v > 1 && quay.trolley.at > site.quay.mid + 8;
    for (let i = 0; i < 150000 && ready(); i++) work.step(0.05); for (let i = 0; i < 150000 && !ready(); i++) work.step(0.05);
    this.wanted = false; this.load = work.now.load;
  },
  /** Remember the truck that takes the container. */
  step(work: PortWork) { if (this.load?.holder === 'truck') this.truck = work.trucks.find((t) => t.load === this.load) ?? this.truck; }
};
