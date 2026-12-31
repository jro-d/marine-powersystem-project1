// What the three emergency scenes show: a fire in the engine room, the crew leaving the ship, and a cargo hold that fills with water. The scenes set it, and vessel/drills.ts draws it.
import { moveDoor } from './walk';
import { closeWatertight, WATERTIGHT } from './walk-ship';
/** Everyone on board. */
export const CREW = 22;
export type CrewAt = '' | 'leaving' | 'muster' | 'queue' | 'aboard';
export type DrillPlace = 'drill-fire' | 'drill-room' | 'drill-vents' | 'drill-corridor' | 'drill-muster' | 'drill-platform' | 'drill-boat' | 'drill-water' | 'drill-side' | 'drill-hold' | 'drill-parts';
class Drill {
  on = false;
  /** Size of the fire, 0 to 1, and what it is on its way to. */
  fire = 0; fireTo = 0;
  /** How full the engine room is with gas, and how far the flaps over the air openings are shut. */
  gas = 0; gasTo = 0; shut = 0; shutTo = 0;
  /** How high the water stands in cargo hold 3: 0 is dry, 1 is as high as the sea outside. `leak`: the hole in the ship's side. */
  flood = 0; floodTo = 0; leak = false;
  /** The scene opens and closes the watertight doors. */
  doors = false;
  /** Firefighters with a hose, at the fire. */
  hose = false;
  crew: CrewAt = ''; jackets = false;
  /** Seconds since the crew was last sent somewhere. */
  crewTime = 0;
  /** The lifeboat: swung out, lowered, and on its way. */
  out = 0; down = 0; away = 0; private boatTo: '' | 'out' | 'down' | 'away' = '';
  reset(on = false) { if (this.doors) closeWatertight(); Object.assign(this, new Drill()); this.on = on; }
  send(crew: CrewAt) { this.crew = crew; this.crewTime = 0; }
  openDoors() { this.doors = true; for (const d of WATERTIGHT) { d.want = true; d.open = 1; } }
  closeDoors() { closeWatertight(); }
  get doorsShut() { return WATERTIGHT.every((d) => d.open === 0); }
  boat(to: 'out' | 'down' | 'away') { this.boatTo = to; }
  step(dt: number) {
    if (!this.on) return; this.crewTime += dt;
    const go = (now: number, to: number, seconds: number) => now + Math.max(-dt / seconds, Math.min(dt / seconds, to - now));
    this.fire = go(this.fire, this.fireTo, 5); this.gas = go(this.gas, this.gasTo, 9); this.shut = go(this.shut, this.shutTo, 3); this.flood = go(this.flood, this.floodTo, 34); if (this.doors) for (const d of WATERTIGHT) moveDoor(d, dt);
    if (this.boatTo) this.out = go(this.out, 1, 6); if (this.boatTo === 'down' || this.boatTo === 'away') this.down = go(this.down, 1, 10); if (this.boatTo === 'away' && this.down === 1) this.away = Math.min(1, this.away + dt / 24);
  }
}
export const drill = new Drill();
