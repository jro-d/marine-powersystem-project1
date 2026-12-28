// What the two emergency scenes show: a fire in the engine room, and the crew leaving the ship. The scenes set it, and vessel/drills.ts draws it.
/** Everyone on board. */
export const CREW = 22;
export type CrewAt = '' | 'leaving' | 'muster' | 'queue' | 'aboard';
export type DrillPlace = 'drill-fire' | 'drill-room' | 'drill-vents' | 'drill-corridor' | 'drill-muster' | 'drill-platform' | 'drill-boat' | 'drill-water' | 'drill-side';
class Drill {
  on = false;
  /** Size of the fire, 0 to 1, and what it is on its way to. */
  fire = 0; fireTo = 0;
  /** How full the engine room is with gas, and how far the flaps over the air openings are shut. */
  gas = 0; gasTo = 0; shut = 0; shutTo = 0;
  /** Firefighters with a hose, at the fire. */
  hose = false;
  crew: CrewAt = ''; jackets = false;
  /** Seconds since the crew was last sent somewhere. */
  crewTime = 0;
  /** The lifeboat: swung out, lowered, and on its way. */
  out = 0; down = 0; away = 0; private boatTo: '' | 'out' | 'down' | 'away' = '';
  reset(on = false) { Object.assign(this, new Drill()); this.on = on; }
  send(crew: CrewAt) { this.crew = crew; this.crewTime = 0; }
  boat(to: 'out' | 'down' | 'away') { this.boatTo = to; }
  step(dt: number) {
    if (!this.on) return; this.crewTime += dt;
    const go = (now: number, to: number, seconds: number) => now + Math.max(-dt / seconds, Math.min(dt / seconds, to - now));
    this.fire = go(this.fire, this.fireTo, 5); this.gas = go(this.gas, this.gasTo, 9); this.shut = go(this.shut, this.shutTo, 3);
    if (this.boatTo) this.out = go(this.out, 1, 6); if (this.boatTo === 'down' || this.boatTo === 'away') this.down = go(this.down, 1, 10); if (this.boatTo === 'away' && this.down === 1) this.away = Math.min(1, this.away + dt / 24);
  }
}
export const drill = new Drill();
