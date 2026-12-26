// The nine groups the 68 machines are shown in, and the three modes that each show some of the groups.
import { byId, connections, mainGenIds, SHAFT_LINES, BUS_TIES, type SimState } from './network';
import { simEngine as sim } from './sim-engine';

export type ModeId = 'power' | 'automation' | 'bridge';
export type GroupId = 'generation' | 'propulsion' | 'boards' | 'reefers' | 'services' | 'pumps' | 'accommodation' | 'navigation' | 'emergency';
/** ok: as it should be; warn: something is switched off or on its reserve; alarm: tripped or without power. */
export type Tone = 'ok' | 'warn' | 'alarm';
export interface Status { text: string; tone: Tone }
export interface Group {
  id: GroupId; name: string; members: string[];
  /** Machines the label floats over, and the camera frames. The rest of the group may stand elsewhere on the ship. */
  anchor: string[];
  /** The mode a click on the group opens when none is open yet. */
  mode: ModeId;
  status: (state: SimState, live: Set<string>) => Status;
}

/** Short names in sentence case, for the panel and the ship. */
export const NAMES: Record<string, string> = {
  dg1: 'Diesel generator 1', dg2: 'Diesel generator 2', dg3: 'Diesel generator 3', dg4: 'Diesel generator 4', shore: 'Shore power', bess: 'Battery',
  mainEngine: 'Port main engine', mainEngine2: 'Starboard main engine', drive: 'Shaft generator 1 converter', drive2: 'Shaft generator 2 converter',
  motor: 'Shaft generator 1', motor2: 'Shaft generator 2', prop: 'Port propeller', prop2: 'Starboard propeller', bow: 'Bow thruster 1', bow2: 'Bow thruster 2',
  busA: '6.6 kV board A', busB: '6.6 kV board B', txA: 'Transformer A', txB: 'Transformer B', lvBusA: '440 V board A', lvBusB: '440 V board B',
  ...Object.fromEntries(['A', 'B', 'C', 'D'].flatMap((k) => [[`txReefer${k}`, `Reefer transformer ${k}`], [`reefer${k}`, `Reefer board ${k}`], [`reeferUnit${k}`, `Reefers ${k}`]])),
  mcc1: 'Motor control centre 1', mcc2: 'Motor control centre 2', cooling1: 'Sea water pump 1', cooling2: 'Sea water pump 2', lubePump1: 'Lube oil pump 1', lubePump2: 'Lube oil pump 2',
  fwPump1: 'Fresh water pump 1', fwPump2: 'Fresh water pump 2', purifier: 'Purifiers', airCompressor: 'Starting air compressor', hvac: 'Air conditioning', fuelPump: 'Fuel oil supply',
  boiler: 'Boiler', ventFan: 'Engine room fan', fire1: 'Fire pump 1', fire2: 'Fire pump 2', ballast: 'Ballast pump', bilge: 'Bilge pump', steer1: 'Steering gear 1',
  galley440: 'Galley ovens and fryers', txConA: '220 V transformer A', txConB: '220 V transformer B', consumerA: '220 V board A', consumerB: '220 V board B', lightsA: 'Cabin lights and sockets', galleySmall: 'Small galley appliances',
  nav: 'Navigation bridge', eBus: 'Emergency board', eg: 'Emergency generator', eSteer: 'Steering gear 2', eFire: 'Emergency fire pump', txEm: 'Emergency transformer', eLights: 'Emergency lights', eRadio: 'Radio battery'
};
export const nameOf = (id: string) => NAMES[id] ?? byId[id]?.name ?? id;

/** The breaker that feeds a machine, or that connects a source to its board. */
const FEEDER = new Map<string, string>();
for (const c of connections) if (c.breaker && !BUS_TIES.has(c.id) && !FEEDER.has(c.to) && !['busA', 'busB', 'lvBusA', 'lvBusB', 'eBus'].includes(c.to)) FEEDER.set(c.to, c.id);
export const feederOf = (id: string) => FEEDER.get(id);
const source = (id: string) => connections.find((c) => c.id === FEEDER.get(id))?.from;
const TWINS: Record<string, string> = {};
for (const [a, b] of [['lubePump1', 'lubePump2'], ['fwPump1', 'fwPump2'], ['cooling1', 'cooling2']]) { TWINS[a] = b; TWINS[b] = a; }
/** Boards and transformers are live, lights and heaters are on, and everything else runs. */
const PASSIVE = /^(tx|mcc|consumer|lvBus|bus|eBus|reefer)/, SWITCHED = new Set(['lightsA', 'galleySmall', 'galley440', 'nav', 'eLights', 'eRadio']);

/** What one machine is doing, in one or two words. */
export function machineStatus(id: string, state: SimState, live: Set<string>): Status {
  const line = SHAFT_LINES.find((l) => [l.engine, l.gen, l.prop].includes(id));
  if (line) return state.running[line.engine] ? { text: 'Running', tone: 'ok' } : { text: 'Stopped', tone: sim.moored ? 'ok' : 'warn' };
  if (sim.generators[id]) return state.running[id] ? { text: 'Running', tone: 'ok' } : sim.generators[id].relays.lastTripCode ? { text: 'Tripped', tone: 'alarm' } : { text: id === 'eg' ? 'Ready' : 'Stopped', tone: 'ok' };
  if (id === 'shore') return { text: state.closed.shoreBreaker ? 'Supplies the ship' : state.running.shore ? 'Plugged in' : 'Not plugged in', tone: 'ok' };
  if (id === 'bess') return state.running.bess ? { text: 'Ready', tone: 'ok' } : { text: 'Off', tone: 'warn' };
  if (live.has(id)) return { text: PASSIVE.test(id) ? 'Live' : SWITCHED.has(id) ? 'On' : 'Running', tone: 'ok' };
  const feeder = FEEDER.get(id), normallyOn = connections.find((c) => c.id === feeder)?.normalClosed;
  if (!feeder) return { text: 'No power', tone: 'alarm' };
  if (sim.heavyRequests.has(feeder)) return { text: 'Waiting for power', tone: 'warn' };
  if (sim.feederRelays[feeder]?.lastTripReason) return { text: 'Tripped', tone: 'alarm' };
  if (state.closed[feeder] || !live.has(source(id)!)) return { text: 'No power', tone: 'alarm' };
  return !normallyOn || (TWINS[id] && live.has(TWINS[id])) ? { text: 'Standby', tone: 'ok' } : { text: 'Off', tone: 'warn' };
}

const worst = (tones: Tone[]): Tone => tones.includes('alarm') ? 'alarm' : tones.includes('warn') ? 'warn' : 'ok';
/** "9 running, 3 on standby, 1 without power" */
function count(ids: string[], state: SimState, live: Set<string>): Status {
  const all = ids.map((id) => machineStatus(id, state, live)), n = (...texts: string[]) => all.filter((s) => texts.includes(s.text)).length;
  const parts = [[n('Running', 'Live', 'On'), 'running'], [n('Standby'), 'on standby'], [n('Off'), 'off'], [n('Tripped'), 'tripped'], [n('No power'), 'without power']] as const;
  return { text: parts.filter(([k], i) => k || !i).map(([k, word]) => `${k} ${word}`).join(', '), tone: worst(all.map((s) => s.tone)) };
}
export const kw = (v: number) => `${Math.round(v).toLocaleString('en-US')}\u00a0kW`;

/** Everything the ship uses, with the emergency board added while it is fed by its own generator. */
export function totalLoad(): { kw: number; kvar: number } {
  const { busA, busB, eBus } = sim.buses, own = sim.generators.eg.running && sim.generators.eg.breakerClosed ? 1 : 0;
  return { kw: busA.kw + busB.kw + eBus.kw * own, kvar: busA.kvar + busB.kvar + eBus.kvar * own };
}
export const dieselsOnline = (state: SimState) => mainGenIds.filter((id) => state.running[id] && state.closed[`gb${id.slice(2)}`]).length;

const reeferIds = (k: string) => ['A', 'B', 'C', 'D'].map((x) => k + x);
const SERVICES = ['cooling1', 'cooling2', 'lubePump1', 'lubePump2', 'fwPump1', 'fwPump2', 'purifier', 'fuelPump', 'airCompressor', 'boiler', 'hvac', 'ventFan'];

export const GROUPS: Group[] = [
  { id: 'generation', name: 'Generation', mode: 'power', members: [...mainGenIds, 'bess', 'shore'], anchor: [...mainGenIds],
    status: (s, live) => {
      if (!live.has('busA') && !live.has('busB')) return { text: 'Blackout: no generator on the board', tone: 'alarm' };
      return { text: s.closed.shoreBreaker && s.running.shore ? `Shore power, ${kw(totalLoad().kw)}` : `${dieselsOnline(s)} of 4 diesels in use, ship needs ${kw(totalLoad().kw)}`, tone: 'ok' };
    } },
  { id: 'propulsion', name: 'Propulsion and thrusters', mode: 'power', members: [...SHAFT_LINES.flatMap((l) => [l.engine, l.converter, l.gen, l.prop]), 'bow', 'bow2'], anchor: SHAFT_LINES.flatMap((l) => [l.engine, l.gen, l.prop]),
    status: (s) => {
      if (sim.moored) return { text: 'Moored, engines stopped', tone: 'ok' };
      const on = SHAFT_LINES.filter((l) => s.running[l.engine]).length;
      return { text: `${sim.shipSpeedKn.toFixed(1)} knots, ${on === 2 ? 'both engines running' : on ? 'one engine running' : 'engines stopped'}`, tone: on === 2 ? 'ok' : on ? 'warn' : 'alarm' };
    } },
  { id: 'boards', name: 'Main switchboards', mode: 'power', members: ['busA', 'busB', 'txA', 'txB', 'lvBusA', 'lvBusB'], anchor: ['busA', 'busB', 'lvBusA', 'lvBusB'],
    status: (s, live) => {
      const bus = sim.buses.busA.live ? sim.buses.busA : sim.buses.busB;
      if (!bus.live) return { text: 'No voltage', tone: 'alarm' };
      if (sim.earthFaultHv || sim.earthFaultLv) return { text: `Earth fault on ${sim.earthFaultHv ? '6.6 kV' : '440 V'}`, tone: 'alarm' };
      return { text: `${(bus.voltageV / 1000).toFixed(2)} kV, ${bus.frequencyHz.toFixed(1)} Hz, bus tie ${s.closed.tie ? 'closed' : 'open'}`, tone: ['txA', 'txB', 'busA', 'busB', 'lvBusA', 'lvBusB'].every((id) => live.has(id)) ? 'ok' : 'warn' };
    } },
  { id: 'reefers', name: 'Reefer supply', mode: 'power', members: [...reeferIds('txReefer'), ...reeferIds('reefer'), ...reeferIds('reeferUnit')], anchor: [...reeferIds('txReefer'), ...reeferIds('reeferUnit')],
    status: (s, live) => {
      const on = reeferIds('reeferUnit').filter((id) => live.has(id)).length, load = reeferIds('reeferUnit').reduce((sum, id) => sum + (live.has(id) ? sim.demandKw(id, s) : 0), 0);
      return on ? { text: `${sim.reeferPlugs} containers plugged in, ${kw(load)}`, tone: on === 4 ? 'ok' : 'warn' } : { text: 'Containers without power', tone: 'alarm' };
    } },
  { id: 'services', name: 'Engine room services', mode: 'automation', members: ['mcc1', 'mcc2', ...SERVICES], anchor: ['cooling1', 'cooling2', 'purifier', 'fuelPump', 'mcc1', 'mcc2', 'boiler'], status: (s, live) => count(SERVICES, s, live) },
  { id: 'pumps', name: 'Safety and deck pumps', mode: 'automation', members: ['fire1', 'fire2', 'ballast', 'bilge', 'steer1'], anchor: ['fire1', 'fire2', 'ballast', 'bilge'], status: (s, live) => count(['fire1', 'fire2', 'ballast', 'bilge', 'steer1'], s, live) },
  { id: 'accommodation', name: 'Accommodation and galley', mode: 'power', members: ['txConA', 'txConB', 'consumerA', 'consumerB', 'lightsA', 'galley440', 'galleySmall'], anchor: ['consumerA', 'consumerB', 'lightsA', 'galley440'],
    status: (_, live) => { const on = ['lightsA', 'galley440', 'galleySmall'].filter((id) => live.has(id)).length; return on === 3 ? { text: 'On', tone: 'ok' } : on ? { text: 'Partly off', tone: 'warn' } : { text: 'Off', tone: 'alarm' }; } },
  { id: 'navigation', name: 'Navigation bridge', mode: 'bridge', members: ['nav'], anchor: ['nav'],
    status: (_, live) => !live.has('nav') ? { text: 'No power', tone: 'alarm' } : sim.navAbtState === 'UPS_BATTERY' ? { text: 'On battery', tone: 'warn' } : sim.navAbtState === 'EMERGENCY_ESB' ? { text: 'On emergency supply', tone: 'warn' } : { text: 'Supply healthy', tone: 'ok' } },
  { id: 'emergency', name: 'Emergency power', mode: 'bridge', members: ['eBus', 'eg', 'eSteer', 'eFire', 'txEm', 'eLights', 'eRadio'], anchor: ['eBus', 'eg'],
    status: (s, live) => !live.has('eBus') ? { text: 'Emergency board has no power', tone: 'alarm' } : s.closed.egBreaker && s.running.eg ? { text: 'Emergency generator running', tone: 'warn' } : { text: 'Ready', tone: 'ok' } }
];
export const groupById = Object.fromEntries(GROUPS.map((g) => [g.id, g])) as Record<GroupId, Group>;
export const groupOf = (id: string) => GROUPS.find((g) => g.members.includes(id));

export interface Mode { id: ModeId; name: string; about: string; groups: GroupId[]; /** Machines the camera frames; the whole ship without it. */ focus?: string[] }
export const MODES: Mode[] = [
  { id: 'power', name: 'Power', about: 'Generators, switchboards and cables, from 6.6 kV down to the cabin lights', groups: GROUPS.map((g) => g.id) },
  { id: 'automation', name: 'Automation', about: 'Engines, pumps and tanks that start, stop and change over by themselves', groups: ['propulsion', 'services', 'pumps', 'generation'], focus: ['mainEngine', 'mainEngine2', 'prop', 'cooling1', 'cooling2', 'boiler', 'hvac', 'ventFan'] },
  { id: 'bridge', name: 'Bridge and safety', about: 'Navigation bridge, emergency power, fire pumps and accommodation', groups: ['navigation', 'emergency', 'pumps', 'accommodation'], focus: ['nav', 'consumerA', 'consumerB', 'eBus', 'eg', 'galley440'] }
];
export const modeById = Object.fromEntries(MODES.map((m) => [m.id, m])) as Record<ModeId, Mode>;
export const modeMachines = (id: ModeId) => new Set(modeById[id].groups.flatMap((g) => groupById[g].members));
