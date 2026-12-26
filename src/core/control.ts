// The control side of the ship: motor starters, the PLC program that starts the standby oil pump, and the cooling water valve.
// The PLC program is the only thing here that acts on the ship; the rest shows what the simulation is doing.
import { nameOf } from './groups';
import { edgeById, powered, type SimState } from './network';
import { LOAD_SPECS, type MarinePowerSimEngine } from './sim-engine';
import { STARTERS, starterById, type InstrumentSystem, type StarterKind } from './instruments';

/** Seconds from standstill to full speed. The change from star to delta comes at 70 % of it. */
export const START_TIME: Record<StarterKind, number> = { direct_starter: 3, star_delta_starter: 9, soft_starter: 9, variable_speed_drive: 9 };
export const STAR_PART = 0.7;
/** Current during a start, as a multiple of the normal current; u runs from 0 to 1. */
export function startCurrent(kind: StarterKind, u: number, peak: number): number {
  if (u >= 1) return 1;
  const settle = (a: number, from: number) => 1 + (a - 1) * Math.max(0, 1 - (u - from) / (1 - from)) ** 2;
  if (kind === 'direct_starter') return u < 0.6 ? peak : settle(peak, 0.6);
  if (kind === 'star_delta_starter') return u < STAR_PART ? 1.7 - 0.6 * (u / STAR_PART) ** 3 : settle(peak, STAR_PART);
  if (kind === 'soft_starter') return u < 0.3 ? 0.6 + (peak - 0.6) * u / 0.3 : u < 0.75 ? peak : settle(peak, 0.75);
  return u;
}
export type Phase = 'off' | 'star' | 'delta' | 'ramp' | 'run';
const LOW_BAR = 3, WAIT = 6;
export const PLC = { lowBar: LOW_BAR, wait: WAIT };

export class ControlSystem {
  /** Seconds that each motor has been running; below zero while it stands still. */
  private ran: Record<string, number> = {};
  /** How far the cooling water valve is open, and how far the PLC wants it: 0 to 1. */
  valve = 0.5; order = 0.5;
  /** Seconds that the oil pressure has been too low while a pump runs. */
  low = 0;
  constructor(private sim: MarinePowerSimEngine, private readings: InstrumentSystem) {}

  /** Back to a ship whose machines have been running for a while. */
  reset() { this.ran = {}; this.low = 0; }
  step(dt: number, s: SimState, live: Set<string>, onChange: (msg: string) => void) {
    const first = !Object.keys(this.ran).length;
    for (const { id, motor } of STARTERS) this.ran[id] = !live.has(motor) ? -1 : first ? 99 : this.ran[id] < 0 ? 0 : this.ran[id] + dt;
    this.order = Math.min(1, Math.max(0, (this.readings.value['TT-201'] - 70) / 20)); if (first) this.valve = this.order;
    if (this.readings.powered) this.valve += Math.max(-dt / 8, Math.min(dt / 8, this.order - this.valve));

    // The PLC: a pump runs, but the oil pressure is too low. (When a pump stops altogether, the simulation starts the other one itself.)
    const pumps = STARTERS.filter((x) => x.pair), on = pumps.filter((x) => this.ran[x.id] > 4), standby = pumps.find((x) => !live.has(x.motor));
    const wasLow = this.low > 0; this.low = on.length && this.readings.powered && this.readings.value['PT-101'] < LOW_BAR ? this.low + dt : 0;
    if (this.low && !wasLow) { this.sim.pushAlarm('WARNING', 'LO-PRESS', `Lube oil pressure is low: below ${LOW_BAR} bar.`); onChange('Lube oil pressure is low.'); }
    if (this.low >= WAIT && standby && this.sim.pmsAutoStandby && !s.closed[standby.feeder] && live.has(edgeById[standby.feeder].from)) {
      s.closed[standby.feeder] = true; this.sim.notifyBreakerChanged(standby.feeder, true, powered(s), s);
      const msg = `${nameOf(standby.motor)} started automatically: the oil pressure was low.`; this.sim.pushAlarm('WARNING', 'STBY-PUMP', msg); onChange(msg);
    }
  }
  /** Part of the start that is done: 0 to 1. */
  progress(id: string) { const x = starterById[id]!; return Math.min(1, Math.max(0, this.ran[id] ?? 0) / START_TIME[x.kind]); }
  phase(id: string): Phase {
    const x = starterById[id]!, u = this.progress(id); if ((this.ran[id] ?? -1) < 0) return 'off';
    if (u >= 1) return 'run'; return x.kind === 'star_delta_starter' ? u < STAR_PART ? 'star' : 'delta' : 'ramp';
  }
  /** Which contactors are closed, in the order of the model. */
  closed(id: string): boolean[] {
    const p = this.phase(id), on = p !== 'off';
    switch (starterById[id]!.kind) { case 'star_delta_starter': return [on, p === 'delta' || p === 'run', p === 'star']; case 'soft_starter': return [p === 'run']; default: return [on]; }
  }
  times(id: string) { const x = starterById[id]!; return this.phase(id) === 'off' ? 0 : startCurrent(x.kind, this.progress(id), LOAD_SPECS[x.motor].inrushMultiplier); }
  amps(id: string) { const l = LOAD_SPECS[starterById[id]!.motor]; return this.times(id) * l.ratedKw * 1000 / (Math.sqrt(3) * 440 * l.powerFactor); }
  text(id: string) {
    const x = starterById[id]!; switch (this.phase(id)) { case 'off': return 'Stopped'; case 'star': return 'Starting in star'; case 'delta': return 'Changing to delta'; case 'ramp': return 'Starting'; default: return x.kind === 'variable_speed_drive' ? 'Running at 60 Hz' : 'Running'; }
  }
  /** An alarm that nobody has acknowledged yet. */
  get alarm() { return this.sim.alarms.some((a) => a.severity !== 'INFO' && !a.acknowledged); }
}
