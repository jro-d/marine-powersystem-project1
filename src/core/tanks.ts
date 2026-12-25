// The ship's tanks: what is in them, and how the machinery fills and empties them.
// Runs beside the electrical simulation. Transfers can run faster than real time, because tanks change over hours and days.
import { SHAFT_LINES, type SimState } from './network';
import type { MarinePowerSimEngine } from './sim-engine';

export type Contents = 'ballast' | 'fuel' | 'diesel' | 'lube' | 'water' | 'waste';
/** Colours follow the pipe marking standard ISO 14726: green sea water, blue fresh water, brown fuel, orange oil, black waste. */
export const CONTENTS: Record<Contents, { label: string; color: string; density: number }> = {
  ballast: { label: 'Sea water ballast', color: '#2f9479', density: 1.025 },
  fuel: { label: 'Low-sulphur fuel oil', color: '#6b3f22', density: 0.94 },
  diesel: { label: 'Marine diesel', color: '#b98142', density: 0.86 },
  lube: { label: 'Lubricating oil', color: '#e08a1e', density: 0.9 },
  water: { label: 'Fresh water', color: '#3d8fd6', density: 1 },
  waste: { label: 'Bilge water and sludge', color: '#3a4046', density: 1 }
};
export interface TankInfo { id: string; name: string; short: string; contents: Contents; start: number; low?: number; high?: number; serves: string[]; about: string }

const t = (id: string, name: string, short: string, contents: Contents, start: number, serves: string[], about: string, limits: { low?: number; high?: number } = {}): TankInfo => ({ id, name, short, contents, start, serves, about, ...limits });
const pair = (id: string, name: string, short: string, contents: Contents, start: number, serves: string[], about: string) =>
  [t(`${id}P`, `${name}, port`, `${short} P`, contents, start, serves, about), t(`${id}S`, `${name}, starboard`, `${short} S`, contents, start, serves, about)];
const WRAP = 'Lies under the cargo holds and turns up the ship’s side. Filled when the ship carries few containers, so that it floats deep and steady enough.';
const BUNKER = 'Main fuel store, under the forward island and behind a double hull. Heated by steam, because the fuel is too thick to pump when cold.';

export const TANKS: TankInfo[] = [
  ...pair('fo1', 'Fuel storage tank 1', 'FUEL 1', 'fuel', 86, ['purifier', 'boiler'], BUNKER), ...pair('fo2', 'Fuel storage tank 2', 'FUEL 2', 'fuel', 74, ['purifier', 'boiler'], BUNKER),
  t('foSettling', 'Fuel settling tank', 'FUEL SETTLING', 'fuel', 78, ['purifier'], 'Fuel rests here warm, so that water and dirt sink to the bottom before it goes to the purifier.', { low: 25 }),
  t('foService', 'Fuel service tank', 'FUEL SERVICE', 'fuel', 92, ['fuelPump', 'mainEngine', 'mainEngine2', 'dg1', 'boiler'], 'Clean fuel, ready for use. The engines, generators and boiler drink from this tank.', { low: 30 }),
  t('doStorage', 'Diesel storage tank', 'DIESEL STORE', 'diesel', 88, ['purifier'], 'Low-sulphur diesel for coasts and ports with stricter exhaust rules.', { low: 15 }),
  t('doService', 'Diesel service tank', 'DIESEL SERVICE', 'diesel', 94, ['fuelPump', 'mainEngine', 'mainEngine2', 'dg1'], 'Clean diesel. The engines take fuel from here after a changeover.', { low: 30 }),
  t('egTank', 'Emergency generator fuel tank', 'EM. DIESEL', 'diesel', 95, ['eg'], 'Stands beside the emergency generator, above the main deck. It holds enough for the 18 hours that SOLAS requires.', { low: 40 }),
  t('forePeak', 'Fore peak ballast tank', 'FORE PEAK', 'ballast', 0, ['ballast'], 'Ahead of the collision bulkhead. Water here pushes the bow down.'),
  ...pair('wbt1', 'Ballast tank 1', 'BALLAST 1', 'ballast', 34, ['ballast'], WRAP), ...pair('wbt2', 'Ballast tank 2', 'BALLAST 2', 'ballast', 12, ['ballast'], WRAP),
  ...pair('wbt3', 'Ballast tank 3', 'BALLAST 3', 'ballast', 46, ['ballast'], WRAP), ...pair('wbt4', 'Ballast tank 4', 'BALLAST 4', 'ballast', 58, ['ballast'], WRAP),
  ...pair('wbt5', 'Ballast tank 5', 'BALLAST 5', 'ballast', 28, ['ballast'], WRAP),
  ...pair('wbt6', 'Ballast tank 6', 'BALLAST 6', 'ballast', 40, ['ballast'], 'Side tank beside the aft holds. Used to keep the ship upright while cargo is loaded.'),
  t('aftPeak', 'Aft peak ballast tank', 'AFT PEAK', 'ballast', 55, ['ballast'], 'Under the steering gear. Water here keeps the propellers and rudders deep.'),
  t('loSumpP', 'Lube oil sump, port engine', 'LUBE SUMP P', 'lube', 72, ['lubePump1', 'mainEngine'], 'Oil drains from the port main engine into this tank and is pumped back through its bearings. The level drops when the pump runs, because oil is then in the engine.', { low: 40 }),
  t('loSumpS', 'Lube oil sump, starboard engine', 'LUBE SUMP S', 'lube', 72, ['lubePump2', 'mainEngine2'], 'Oil drains from the starboard main engine into this tank and is pumped back through its bearings. The level drops when the pump runs, because oil is then in the engine.', { low: 40 }),
  t('loStorage', 'Lube oil storage tank', 'LUBE STORE', 'lube', 80, ['lubePump1', 'lubePump2'], 'Fresh system oil for topping up the sumps.'),
  t('cylOil', 'Cylinder oil tank', 'CYLINDER OIL', 'lube', 68, ['mainEngine', 'mainEngine2'], 'Oil sprayed on the cylinder walls of the main engines. It burns with the fuel, so it is used up.', { low: 15 }),
  ...pair('fw', 'Fresh water tank', 'FRESH WATER', 'water', 76, ['galley440'], 'Drinking and washing water. A fresh water maker refills it with waste heat from the main engines.'),
  t('bilgeWell', 'Engine room bilge well', 'BILGE WELL', 'waste', 35, ['bilge'], 'Lowest point of the engine room, where leaks and wash water collect.', { high: 75 }),
  t('bilgeHolding', 'Bilge holding tank', 'BILGE HOLDING', 'waste', 30, ['bilge'], 'Keeps oily water until the separator has cleaned it. Only water with less than 15 parts of oil per million may go overboard.', { high: 85 }),
  t('sludge', 'Sludge tank', 'SLUDGE', 'waste', 38, ['purifier', 'bilge'], 'Oil and dirt from the purifiers and the separator. It is pumped ashore in port.', { high: 85 })
];
export const tankById: Record<string, TankInfo> = Object.fromEntries(TANKS.map((x) => [x.id, x]));

export type BallastOrder = 'fill' | 'empty';
export const TANK_SPEEDS = [{ value: 1, label: 'Real time' }, { value: 60, label: '1 min per second' }, { value: 3600, label: '1 h per second' }];
const BALLAST_RATE = 3000, STORAGE = ['fo1P', 'fo1S', 'fo2P', 'fo2S'];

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
  private filling = { settling: false, diesel: false };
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
    this.orders = {}; this.warned.clear(); this.filling = { settling: false, diesel: false };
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
    const density = CONTENTS[this.fuelInUse].density * 1000, service = this.fuelInUse === 'fuel' ? 'foService' : 'doService';
    const users: [string, number][] = [
      ['toEngineP', state.running.mainEngine ? me.port.powerKw * 0.168 : 0], ['toEngineS', state.running.mainEngine2 ? me.stbd.powerKw * 0.168 : 0],
      ...['dg1', 'dg2', 'dg3', 'dg4'].map((id): [string, number] => [`to_${id}`, state.running[id] ? 25 + Math.max(0, gen[id].kw) * 0.195 : 0]),
      ['toBoiler', live.has('boiler') ? 220 : 0]
    ];
    this.burn = 0;
    for (const [line, kg] of users) this.burn += move(service, null, kg / density, line);
    this.flow[this.fuelInUse === 'fuel' ? 'foOut' : 'doOut'] = this.burn; this.flow.service = this.burn;
    this.flow.toDg = ['dg1', 'dg2', 'dg3', 'dg4'].reduce((sum, id) => sum + (this.flow[`to_${id}`] ?? 0), 0);
    this.flow.booster = this.burn - (this.flow.toBoiler ?? 0);
    if (state.running.eg) move('egTank', null, (8 + Math.max(0, gen.eg?.kw ?? 0) * 0.21) / 860);

    // No fuel in the tank that is in use: everything that burns it stops
    const engines = [...SHAFT_LINES.map((l) => l.engine as string), 'dg1', 'dg2', 'dg3', 'dg4'].filter((id) => state.running[id]);
    if (v[service] < 0.05 && engines.length) {
      for (const id of engines) { state.running[id] = false; if (id.startsWith('dg')) { state.closed[`gb${id.slice(2)}`] = false; this.sim.cancelAutoSync(id); } }
      if (!this.starved) { const msg = `${tankById[service].name} is empty: engines and generators stopped. Change over to the other fuel, then restart them.`; this.sim.pushAlarm('CRITICAL', 'FUEL-EMPTY', msg); onStateMutated?.(msg); }
      this.starved = true;
    } else if (v[service] > 0.05) this.starved = false;
    if (v.egTank < 0.01 && state.running.eg) { state.running.eg = false; const msg = 'Emergency generator stopped: its fuel tank is empty.'; this.sim.pushAlarm('CRITICAL', 'EDG-FUEL', msg); onStateMutated?.(msg); }

    // Fuel treatment, run by the purifier module
    if (level('foSettling') < 0.6) this.filling.settling = true; else if (level('foSettling') > 0.89) this.filling.settling = false;
    if (level('doService') < 0.8) this.filling.diesel = true; else if (level('doService') > 0.94) this.filling.diesel = false;
    if (treatment) {
      if (this.filling.settling) {
        const from = STORAGE.reduce((a, b) => level(b) > level(a) + 0.002 ? b : a), q = move(from, 'foSettling', 60, 'transfer'); this.flow[from] = q;
      }
      const cleaned = move('foSettling', 'foService', 15, 'toPurifier', 0.95); this.flow.purified = cleaned; move(null, 'sludge', cleaned * 0.004, 'sludgeOut');
      if (this.filling.diesel) move('doStorage', 'doService', 15, 'doTransfer');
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
    const open = Object.keys(this.orders), rate = BALLAST_RATE / Math.max(1, open.length);
    if (live.has('ballast')) for (const id of open) {
      const fill = this.orders[id] === 'fill', q = fill ? move(null, id, rate, '', 0.98) : move(id, null, rate), signed = fill ? q : -q;
      if (level(id) >= 0.9799 || level(id) <= 0.0001) { delete this.orders[id]; onStateMutated?.(`${tankById[id].name} is ${fill ? 'full' : 'empty'}: valve closed.`); }
      const main = id === 'aftPeak' || id.startsWith('wbt6') ? 'mainAft' : id === 'forePeak' || id.endsWith('P') ? 'mainP' : 'mainS';
      for (const l of new Set([id, main, 'main', 'sea'])) this.flow[l] = (this.flow[l] ?? 0) + signed;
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
