// The ship's tanks: what is in them, and how the machinery fills and empties them.
// Runs beside the electrical simulation. Transfers can run faster than real time, because tanks change over hours and days.
import { SHAFT_LINES, type SimState } from './network';
import type { MarinePowerSimEngine } from './sim-engine';

export type Contents = 'ballast' | 'fuel' | 'diesel' | 'lube' | 'water' | 'waste' | 'sewage';
/** Colours follow the pipe marking standard ISO 14726: green sea water, blue fresh water, brown fuel, orange oil, black waste. */
export const CONTENTS: Record<Contents, { label: string; color: string; density: number }> = {
  ballast: { label: 'Sea water ballast', color: '#2f9479', density: 1.025 },
  fuel: { label: 'Low-sulphur fuel oil', color: '#6b3f22', density: 0.94 },
  diesel: { label: 'Marine diesel', color: '#b98142', density: 0.86 },
  lube: { label: 'Lubricating oil', color: '#e08a1e', density: 0.9 },
  water: { label: 'Fresh water', color: '#3d8fd6', density: 1 },
  waste: { label: 'Bilge water and sludge', color: '#3a4046', density: 1 },
  sewage: { label: 'Sewage and used water', color: '#776f4e', density: 1 }
};
export interface TankInfo { id: string; name: string; short: string; contents: Contents; start: number; low?: number; high?: number; serves: string[]; about: string }

const t = (id: string, name: string, short: string, contents: Contents, start: number, serves: string[], about: string, limits: { low?: number; high?: number } = {}): TankInfo => ({ id, name, short, contents, start, serves, about, ...limits });
const pair = (id: string, name: string, short: string, contents: Contents, start: number, serves: string[], about: string) =>
  [t(`${id}P`, `${name}, port`, `${short} P`, contents, start, serves, about), t(`${id}S`, `${name}, starboard`, `${short} S`, contents, start, serves, about)];
const WRAP = 'Lies under the cargo holds and turns up the ship’s side. Filled when the ship carries few containers, so that it floats deep and steady enough.';
const BUNKER = 'Main fuel store, under the forward island and behind a double hull. Heated by steam, because the fuel is too thick to pump when cold. No fuel tank may hold more than 2,500 m³, so that little is lost if one leaks.';
const SIDE = 'Side tank beside the hold, no wider than the double hull, so that containers fit between the tanks. The propeller shafts run below the hold.';

export const TANKS: TankInfo[] = [
  ...[86, 84, 76, 72].flatMap((start, i) => pair(`fo${i + 1}`, `Fuel storage tank ${i + 1}`, `FUEL ${i + 1}`, 'fuel', start, ['purifier', 'boiler'], BUNKER)),
  ...[78, 84].map((start, i) => t(`foSettling${i ? 2 : ''}`, `Fuel settling tank ${i + 1}`, `FUEL SETTLING ${i + 1}`, 'fuel', start, ['purifier'], 'Fuel rests here warm, so that water and dirt sink to the bottom before it goes to the purifier. There are two: one can rest while the other is used.', { low: 25 })),
  ...[92, 90].map((start, i) => t(`foService${i ? 2 : ''}`, `Fuel service tank ${i + 1}`, `FUEL SERVICE ${i + 1}`, 'fuel', start, ['fuelPump', 'mainEngine', 'mainEngine2', 'dg1', 'boiler'], `Clean fuel, ready for use. ${i ? 'The engines change over to this tank when the first one is empty.' : 'The engines, generators and boiler drink from this tank first.'}`, { low: 30 })),
  t('foOverflow', 'Fuel overflow tank', 'FUEL OVERFLOW', 'fuel', 4, ['purifier'], 'Catches the fuel when another tank is filled too far, so that none runs into the sea. It is kept almost empty.', { high: 50 }),
  t('doStorage', 'Diesel storage tank', 'DIESEL STORE', 'diesel', 88, ['purifier'], 'Low-sulphur diesel for coasts and ports with stricter exhaust rules.', { low: 15 }),
  ...[94, 90].map((start, i) => t(`doService${i ? 2 : ''}`, `Diesel service tank ${i + 1}`, `DIESEL SERVICE ${i + 1}`, 'diesel', start, ['fuelPump', 'mainEngine', 'mainEngine2', 'dg1'], `Clean diesel. ${i ? 'It is used when the first service tank is empty.' : 'The engines take fuel from here after a changeover.'}`, { low: 30 })),
  t('egTank', 'Emergency generator fuel tank', 'EM. DIESEL', 'diesel', 95, ['eg'], 'Stands beside the emergency generator, above the main deck. It holds enough for the 18 hours that SOLAS requires.', { low: 40 }),
  t('forePeak', 'Fore peak ballast tank', 'FORE PEAK', 'ballast', 0, ['ballast'], 'Ahead of the collision bulkhead. Water here pushes the bow down.'),
  ...pair('bowBallast', 'Bow ballast tank', 'BOW BALLAST', 'ballast', 20, ['ballast'], 'Beside and above the bow thruster room, behind the collision bulkhead. Water here brings the bow down until the thrusters are deep enough to push well.'),
  // Numbered like the cargo holds above them, from the bow
  ...([[1, 30], [2, 34], ['H', 12], [3, 46], [4, 50], [5, 58], [6, 52], [7, 28], [8, 40], [9, 44]] as const).flatMap(([n, start]) => n === 'H' ? pair('wbtH', 'Ballast tank below the house', 'BALLAST HOUSE', 'ballast', start, ['ballast'], 'Lies under the fuel tanks and turns up the ship’s side, so that sea water and two walls lie between the fuel and the sea.') : pair(`wbt${n}`, `Ballast tank ${n}`, `BALLAST ${n}`, 'ballast', start, ['ballast'], n > 7 ? SIDE : WRAP)),
  ...pair('heel', 'Heeling tank', 'HEELING', 'ballast', 50, ['ballast'], 'Keeps the ship upright while a crane loads one side. A pump moves the same water from one side of the ship to the other, so none comes in from the sea.'),
  t('aftPeak', 'Aft peak ballast tank', 'AFT PEAK', 'ballast', 55, ['ballast'], 'Under the steering gear. Water here keeps the propellers and rudders deep.'),
  t('loSumpP', 'Lube oil sump, port engine', 'LUBE SUMP P', 'lube', 72, ['lubePump1', 'mainEngine'], 'Oil drains from the port main engine into this tank and is pumped back through its bearings. The level drops when the pump runs, because oil is then in the engine.', { low: 40 }),
  t('loSumpS', 'Lube oil sump, starboard engine', 'LUBE SUMP S', 'lube', 72, ['lubePump2', 'mainEngine2'], 'Oil drains from the starboard main engine into this tank and is pumped back through its bearings. The level drops when the pump runs, because oil is then in the engine.', { low: 40 }),
  t('loStorage', 'Lube oil storage tank', 'LUBE STORE', 'lube', 80, ['lubePump1', 'lubePump2'], 'Fresh system oil for topping up the sumps.'),
  t('cylOil', 'Cylinder oil tank', 'CYLINDER OIL', 'lube', 68, ['mainEngine', 'mainEngine2'], 'Oil sprayed on the cylinder walls of the main engines. It burns with the fuel, so it is used up.', { low: 15 }),
  t('loDrain', 'Used oil drain tank', 'OIL DRAIN', 'lube', 12, ['purifier'], 'Lies below the floor, so that old oil runs down into it from the machines.', { high: 85 }),
  t('usedOil', 'Used oil store', 'USED OIL', 'lube', 22, ['purifier'], 'Old oil waits here until it goes ashore in port.', { high: 85 }),
  ...pair('steerOil', 'Steering oil tank', 'STEERING OIL', 'lube', 88, ['steer1', 'eSteer'], 'Enough hydraulic oil to fill one steering gear again after a leak. SOLAS asks for such a tank, with fixed pipes to the gears.'),
  t('cwExpansion', 'Cooling water expansion tank', 'COOLING WATER', 'water', 62, ['fwPump1', 'fwPump2', 'mainEngine', 'mainEngine2'], 'Water grows when it gets hot. This high tank gives it room, and its weight keeps air out of the cooling pipes.', { low: 25 }),
  t('cwDrain', 'Cooling water drain tank', 'COOLING DRAIN', 'water', 10, ['mainEngine', 'mainEngine2'], 'Holds the cooling water of an engine while people repair it, because the water contains chemicals against rust.'),
  t('feedWater', 'Boiler feed water tank', 'FEED WATER', 'water', 82, ['boiler'], 'Very clean water for the boilers, from the fresh water maker. Salt or chalk would harden inside the boiler tubes.', { low: 25 }),
  t('hotWell', 'Boiler hot well', 'HOT WELL', 'water', 64, ['boiler'], 'Steam that has done its work comes back here as hot water and goes to the boiler again.', { low: 20 }),
  ...pair('fw', 'Fresh water tank', 'FRESH WATER', 'water', 76, ['galley440'], 'Drinking and washing water. A fresh water maker refills it with waste heat from the main engines.'),
  t('bilgeWell', 'Engine room bilge well', 'BILGE WELL', 'waste', 35, ['bilge'], 'Lowest point of the engine room, where leaks and wash water collect.', { high: 75 }),
  t('bilgeHolding', 'Bilge holding tank', 'BILGE HOLDING', 'waste', 30, ['bilge'], 'Keeps oily water until the separator has cleaned it. Only water with less than 15 parts of oil per million may go overboard.', { high: 85 }),
  t('sludge', 'Sludge tank', 'SLUDGE', 'waste', 38, ['purifier', 'bilge'], 'Oil and dirt from the purifiers and the separator. It is pumped ashore in port.', { high: 85 }),
  t('sewage', 'Sewage tank', 'SEWAGE', 'sewage', 34, ['galley440'], 'Water from the toilets waits here until the sewage plant cleans it. In port the ship can keep it on board or pump it ashore.', { high: 85 }),
  t('grey', 'Used water tank', 'USED WATER', 'sewage', 42, ['galley440'], 'Water from showers, laundry and galley. Many ports do not allow it to go into the harbour, so it waits here.', { high: 85 })
];
export const tankById: Record<string, TankInfo> = Object.fromEntries(TANKS.map((x) => [x.id, x]));

export type BallastOrder = 'fill' | 'empty';
export const TANK_SPEEDS = [{ value: 1, label: 'Real time' }, { value: 60, label: '1 min per second' }, { value: 3600, label: '1 h per second' }];
const BALLAST_RATE = 3000, STORAGE = [1, 2, 3, 4].flatMap((n) => [`fo${n}P`, `fo${n}S`]), AFT = /^(aftPeak|wbt[89])/, HEEL = /^heel/, HEEL_RATE = 1000, otherSide = (id: string) => id.slice(0, -1) + (id.endsWith('P') ? 'S' : 'P');

export class TankSystem {
  volume: Record<string, number> = {};
  /** m³/h into (+) or out of (-) each tank. */
  net: Record<string, number> = {};
  /** m³/h through each pipe, in the direction its points run. */
  flow: Record<string, number> = {};
  orders: Record<string, BallastOrder> = {};
  fuelInUse: 'fuel' | 'diesel' = 'fuel';
  speed = 60;
  /** m³/h the engines, generators and boiler take from the service tank. */
  burn = 0;
  private filling: Record<string, boolean> = {};
  private inEngine: Record<string, number> = {};
  private warned = new Set<string>();
  private starved = false;

  constructor(readonly capacity: Record<string, number>, private sim: MarinePowerSimEngine) { this.reset(); }

  reset() {
    this.refill(); this.fuelInUse = 'fuel'; this.speed = 60; this.starved = false; this.inEngine = {};
  }
  /** Back to the levels at departure. */
  refill() {
    for (const x of TANKS) this.volume[x.id] = this.capacity[x.id] * x.start / 100;
    this.orders = {}; this.warned.clear(); this.filling = {};
  }
  /** What the sounding shows: oil that is circulating in an engine is not in its sump. */
  shown(id: string) { return Math.max(0, this.volume[id] - (this.inEngine[id] ?? 0) * this.capacity[id]); }
  percent(id: string) { return this.shown(id) / this.capacity[id] * 100; }
  total(ids: string[]) { return ids.reduce((sum, id) => sum + this.volume[id], 0); }
  /** Days until all fuel of the kind in use is burnt; null when nothing burns. */
  get enduranceDays(): number | null {
    return this.burn > 0.01 ? this.total(TANKS.filter((x) => x.contents === this.fuelInUse && x.id !== 'egTank').map((x) => x.id)) / this.burn / 24 : null;
  }
  setBallast(id: string, order: BallastOrder | null, live: Set<string>): string {
    const name = tankById[id].name;
    if (!order) { delete this.orders[id]; return `${name}: valve closed.`; }
    if (HEEL.test(id)) delete this.orders[otherSide(id)];
    this.orders[id] = order;
    return live.has('ballast') ? `${order === 'fill' ? 'Filling' : 'Emptying'} ${name.toLowerCase()}.` : `${name}: valve open, but the ballast pump has no power. Close its breaker to start.`;
  }
  setFuel(kind: 'fuel' | 'diesel'): string { this.fuelInUse = kind; return `Engines, generators and boiler changed over to ${CONTENTS[kind].label.toLowerCase()}.`; }

  step(dt: number, state: SimState, live: Set<string>, onStateMutated?: (msg: string) => void) {
    const hours = Math.min(dt, 0.15) * this.speed / 3600, cap = this.capacity, v = this.volume;
    const before = { ...v }; this.flow = {};
    /** Move up to `rate` m³/h; returns what really moved, in m³/h. */
    const move = (from: string | null, to: string | null, rate: number, line = '', stopAt = 0.97) => {
      if (rate <= 0 || hours <= 0) return 0;
      let q = rate * hours; if (from) q = Math.min(q, v[from]); if (to) q = Math.min(q, Math.max(0, cap[to] * stopAt - v[to])); if (q <= 1e-9) return 0;
      if (from) v[from] -= q; if (to) v[to] += q; if (line) this.flow[line] = (this.flow[line] ?? 0) + q / hours; return q / hours;
    };
    const level = (id: string) => v[id] / cap[id], { mainEngines: me, generators: gen } = this.sim, treatment = live.has('purifier');

    // Fuel burnt: grams per kWh, then m³/h
    const density = CONTENTS[this.fuelInUse].density * 1000, own = this.fuelInUse === 'fuel' ? ['foService', 'foService2'] : ['doService', 'doService2'], service = own.find((id) => v[id] > 0.05) ?? own[0], second = service.endsWith('2') ? '2' : '';
    const users: [string, number][] = [
      ['toEngineP', state.running.mainEngine ? me.port.powerKw * 0.168 : 0], ['toEngineS', state.running.mainEngine2 ? me.stbd.powerKw * 0.168 : 0],
      ...['dg1', 'dg2', 'dg3', 'dg4'].map((id): [string, number] => [`to_${id}`, state.running[id] ? 25 + Math.max(0, gen[id].kw) * 0.195 : 0]),
      ['toBoiler', live.has('boiler') ? 220 : 0]
    ];
    this.burn = 0;
    // When the tank in use runs dry in the middle of a step, the other one gives the rest
    for (const [line, kg] of users) { const want = kg / density, got = move(service, null, want, line); this.burn += got; if (want - got > 1e-9) this.burn += move(own.find((id) => id !== service)!, null, want - got, line); }
    this.flow[(this.fuelInUse === 'fuel' ? 'foOut' : 'doOut') + second] = this.burn; this.flow.service = this.burn;
    this.flow.toDg = ['dg1', 'dg2', 'dg3', 'dg4'].reduce((sum, id) => sum + (this.flow[`to_${id}`] ?? 0), 0);
    this.flow.booster = this.burn - (this.flow.toBoiler ?? 0);
    if (state.running.eg) move('egTank', null, (8 + Math.max(0, gen.eg?.kw ?? 0) * 0.21) / 860);

    // No fuel in either service tank: everything that burns it stops
    const engines = [...SHAFT_LINES.map((l) => l.engine as string), 'dg1', 'dg2', 'dg3', 'dg4'].filter((id) => state.running[id]);
    const dry = own.every((id) => v[id] < 0.05);
    if (dry && engines.length) {
      for (const id of engines) { state.running[id] = false; if (id.startsWith('dg')) { state.closed[`gb${id.slice(2)}`] = false; this.sim.cancelAutoSync(id); } }
      if (!this.starved) { const msg = `Both ${this.fuelInUse === 'fuel' ? 'fuel' : 'diesel'} service tanks are empty: engines and generators stopped. Change over to the other fuel, then restart them.`; this.sim.pushAlarm('CRITICAL', 'FUEL-EMPTY', msg); onStateMutated?.(msg); }
      this.starved = true;
    } else if (!dry) this.starved = false;
    if (v.egTank < 0.01 && state.running.eg) { state.running.eg = false; const msg = 'Emergency generator stopped: its fuel tank is empty.'; this.sim.pushAlarm('CRITICAL', 'EDG-FUEL', msg); onStateMutated?.(msg); }

    // Fuel treatment, run by the purifier module
    for (const [id, low, high] of [['foSettling', 0.6, 0.89], ['foSettling2', 0.6, 0.89], ['doService', 0.8, 0.94], ['doService2', 0.8, 0.89]] as const) if (level(id) < low) this.filling[id] = true; else if (level(id) > high) this.filling[id] = false;
    if (treatment) {
      for (const [id, line] of [['foSettling', 'transfer'], ['foSettling2', 'transfer2']]) if (this.filling[id]) { const from = STORAGE.reduce((a, b) => level(b) > level(a) + 0.002 ? b : a), q = move(from, id, 60, line); this.flow[from] = (this.flow[from] ?? 0) + q; if (id.endsWith('2')) this.flow.transfer = (this.flow.transfer ?? 0) + q; }
      // One settling tank is used while the other rests, and the emptier service tank is filled
      const from = level('foSettling') >= 0.3 ? 'foSettling' : 'foSettling2', to = level('foService') <= level('foService2') + 0.02 && level('foService') < 0.94 ? 'foService' : 'foService2', cleaned = move(from, to, 15, from === 'foSettling' ? 'toPurifier' : 'toPurifier2', 0.95); this.flow[to === 'foService' ? 'purified' : 'purified2'] = cleaned; move(null, 'sludge', cleaned * 0.004, 'sludgeOut');
      for (const [id, line] of [['doService', 'doTransfer'], ['doService2', 'doTransfer2']]) if (this.filling[id]) { const q = move('doStorage', id, 15, line); if (id.endsWith('2')) this.flow.doTransfer = (this.flow.doTransfer ?? 0) + q; }
    }

    // Lubricating oil
    for (const [i, line] of SHAFT_LINES.entries()) {
      const side = i ? 'S' : 'P', sump = `loSump${side}`, pump = `lubePump${i + 1}`, on = live.has(pump);
      this.inEngine[sump] = (this.inEngine[sump] ?? (on ? 0.14 : 0)) + ((on ? 0.14 : 0) - (this.inEngine[sump] ?? (on ? 0.14 : 0))) * Math.min(1, dt * 0.4);
      if (on) this.flow[`lo_${pump}`] = this.flow[`loUp_${pump}`] = 400;
      if (state.running[line.engine]) { move('cylOil', null, me[line.key].powerKw * 0.0007 / 900, 'cylOil'); move(sump, null, me[line.key].powerKw * 0.00006 / 900); }
      if (level(sump) < 0.65) move('loStorage', sump, 3, i ? 'loFill' : '', 0.72);
    }
    for (const id of ['cooling1', 'cooling2']) if (live.has(id)) this.flow[`sea_${id}`] = 900;

    // Ballast: the pump shares its capacity between the open tanks
    const open = Object.keys(this.orders).filter((id) => !HEEL.test(id)), rate = BALLAST_RATE / Math.max(1, open.length);
    if (live.has('ballast')) for (const id of open) {
      const fill = this.orders[id] === 'fill', q = fill ? move(null, id, rate, '', 0.98) : move(id, null, rate), signed = fill ? q : -q;
      if (level(id) >= 0.9799 || level(id) <= 0.0001) { delete this.orders[id]; onStateMutated?.(`${tankById[id].name} is ${fill ? 'full' : 'empty'}: valve closed.`); }
      const main = AFT.test(id) ? 'mainAft' : id === 'forePeak' || id.endsWith('P') ? 'mainP' : 'mainS';
      for (const l of new Set([id, main, 'main', 'sea'])) this.flow[l] = (this.flow[l] ?? 0) + signed; this.flow.treat = (this.flow.treat ?? 0) + q;
    }

    // Heeling tanks: the same water goes from side to side
    if (live.has('ballast') && hours > 0) for (const id of Object.keys(this.orders).filter((k) => HEEL.test(k))) {
      const [from, to] = this.orders[id] === 'fill' ? [otherSide(id), id] : [id, otherSide(id)], q = move(from, to, HEEL_RATE, '', 0.98);
      if (q) { this.flow.heelCross = to === 'heelS' ? q : -q; } else { delete this.orders[id]; onStateMutated?.(`${tankById[to].name} has all the water: pump stopped.`); }
    }

    // Bilge water collects all the time. The pump sends it to the holding tank and on through the separator
    move(null, 'bilgeWell', 0.4, '', 1);
    if (live.has('bilge')) {
      if (level('bilgeWell') > 0.05) move('bilgeWell', 'bilgeHolding', 10, 'bilgeSuction'); this.flow.bilgeOut = this.flow.bilgeSuction ?? 0;
      if (level('bilgeHolding') > 0.15) { const q = move('bilgeHolding', null, 5, 'overboard'); move(null, 'sludge', q * 0.012); }
    }

    // Fresh water: used by the crew, made with heat from the engines
    const maker = SHAFT_LINES.some((l) => state.running[l.engine] && me[l.key].speed > 0.3) && (live.has('fwPump1') || live.has('fwPump2'));
    for (const id of ['fwP', 'fwS']) { move(id, null, 0.65); if (maker) move(null, id, 0.85); }
    if (v.fwP + v.fwS > 1) { this.flow.fwSupply = 1.3; this.flow.fwCross = 0.65; }

    // The same water comes back from the toilets, showers and the galley. The plant and the pump empty the tanks when they are half full
    if (v.fwP + v.fwS > 1) { move(null, 'sewage', 0.3, 'sewageIn'); move(null, 'grey', 0.9, 'greyIn'); }
    for (const [id, rate, line] of [['sewage', 3, 'sewageOut'], ['grey', 8, 'greyOut']] as const) { if (level(id) > 0.5) this.filling[id] = true; else if (level(id) < 0.15) this.filling[id] = false; if (this.filling[id] && live.has('galley440')) { const q = move(id, null, rate, line); if (id === 'sewage') this.flow.sewageOver = q; } }

    // Boiler water goes round: feed tank, hot well, boiler, and back as steam that has cooled down. A little is lost on the way
    if (live.has('boiler')) { this.flow.feed = 2; this.flow.feedSupply = move('hotWell', null, 0.08) && move('feedWater', 'hotWell', 0.3, '', 0.64); }
    if (maker) move(null, 'feedWater', 0.12, '', 0.85);
    // The purifiers and leaks give a little used oil
    if (SHAFT_LINES.some((l) => state.running[l.engine])) move(null, 'loDrain', 0.01, '', 0.4); if (level('loDrain') > 0.39) this.flow.usedOil = move('loDrain', 'usedOil', 5);

    for (const x of TANKS) {
      this.net[x.id] = hours > 0 ? (v[x.id] - before[x.id]) / hours : 0;
      const p = this.percent(x.id), low = x.low !== undefined && p < x.low, high = x.high !== undefined && p > x.high;
      if ((low || high) && !this.warned.has(x.id)) { this.warned.add(x.id); this.sim.pushAlarm('WARNING', low ? 'TANK-LOW' : 'TANK-HIGH', `${x.name} ${low ? 'low' : 'high'}: ${Math.round(p)} %.`); }
      else if (this.warned.has(x.id) && (x.low === undefined || p > x.low + 5) && (x.high === undefined || p < x.high - 5)) this.warned.delete(x.id);
    }
  }
  /** Low, high or neither. */
  alarm(id: string): 'low' | 'high' | null { const x = tankById[id], p = this.percent(id); return x.low !== undefined && p < x.low ? 'low' : x.high !== undefined && p > x.high ? 'high' : null; }
}
