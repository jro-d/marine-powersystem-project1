// Fire safety and lifesaving equipment: what it does, where it is on board, and the rule behind it. Metres from the stern, the keel and
// the centre line. Rules were checked against the published texts of SOLAS chapters II-2 and III, the FSS Code and the LSA Code.
import type { P3 } from './instruments';
import { CORE, corridorFrom, floorOf, ROOMS, SIDE, X, type LevelId, type OpenLevel } from './rooms';
import type { Rule } from './rules';

export type SafetyModel = 'smoke_detector' | 'heat_detector' | 'flame_detector' | 'manual_call_point' | 'fire_alarm_panel' | 'co2_bank' | 'co2_release_cabinet' | 'fire_door' | 'fire_extinguisher' | 'fire_hydrant'
  | 'breathing_apparatus' | 'firefighter_outfit' | 'escape_breathing_set' | 'escape_route_light' | 'lifeboat_davit' | 'liferaft' | 'lifejacket' | 'immersion_suit' | 'lifebuoy';
/** Where one stands. Quarter turns: 0 faces starboard, 1 the bow, 2 port, 3 the stern. `out`: on deck, seen whatever is open. */
export interface Spot { level: LevelId | 'out'; at: P3; turn: number }
export interface SafetyItem {
  id: string; model: SafetyModel; name: string; short: string; part: 0 | 1 | 2 | 3; where: string; purpose: string; how: string; rule: Rule; scenes?: string[];
  /** The first one is shown when it is chosen. */
  spots: Spot[];
}
export const SAFETY_PARTS = ['Finding a fire', 'Fighting a fire', 'Breathing and getting out', 'Leaving the ship'];
const rule = (text: string, code: string): Rule => ({ text, code });

const DECKS: LevelId[] = ['1', '2', '3', '4', '5', '6', '7', '8'], C = (X.corridorAft + X.corridorFore) / 2;
/** Height of the beams across the corridors, which carry lights and detectors. */
export const BEAM = 2.3;
/** Doors along one wall of a corridor, by their distance from the centre line. */
export const corridorDoors = (level: LevelId, side: 'a' | 'f'): number[] => ROOMS.filter((r) => r.level === level && (side === 'f' ? r.box[0] === X.corridorFore : r.box[1] === X.corridorAft)).flatMap((r) => r.cabins ? cabinDoors(r) : (r.doors ?? []).filter(([wall]) => wall === (side === 'f' ? 'a' : 'f')).map(([, z]) => r.box[2] + z));
export const cabinDoors = (r: (typeof ROOMS)[number]) => { const n = r.cabins!, w = (r.box[3] - r.box[2]) / n, off = /officer|pilot|spare|eto/.test(r.id) ? 1.35 : 1, d = r.box[0] === X.corridorFore ? -off : off; return Array.from({ length: n }, (_, i) => r.box[2] + w * (i + 0.5) + d); };
/** The nearest place along a corridor wall that no door takes. */
function free(level: LevelId, side: 'a' | 'f', z: number, half: number): number {
  const taken = corridorDoors(level, side).map((d) => [d - 0.5, d + 0.5]); if (side === 'a') taken.push([CORE.from, CORE.lift]);
  for (let i = 0; i < 80; i++) { const at = z + (i % 2 ? -1 : 1) * Math.ceil(i / 2) * 0.1; if (at - half > corridorFrom(level) && taken.every(([a, b]) => at + half < a || at - half > b)) return at; }
  return z;
}
const each = (fn: (level: LevelId, y: number) => Spot[]) => DECKS.flatMap((l) => fn(l, floorOf(l)));
const on = (level: LevelId | 'out', at: P3, turn: number): Spot => ({ level, at, turn });
/** On the corridor walls: `f` is the forward one. */
const wall = (level: LevelId, side: 'a' | 'f', z: number, up: number, half: number, deep: number): Spot => on(level, [side === 'f' ? X.corridorFore - deep : X.corridorAft + deep, floorOf(level) + up, free(level, side, z, half)], side === 'f' ? 3 : 1);
/** Where beams cross the corridor. */
export const beamsOf = (level: LevelId) => [-21.4, -17.8, -14.2, -10.6, -7, -3.4, 0.2, 6.4, 10, 13.6, 17.2, 20.8].filter((z) => z > corridorFrom(level) + 0.6);
const out = (at: P3, turn: number) => on('out', at, turn), MAIN = 33.2, FLAT = 22.1, TANK = 2.3;

export const SAFETY: SafetyItem[] = [
  { id: 's-smoke', model: 'smoke_detector', name: 'Smoke detector', short: 'Smoke detector', part: 0, where: 'Under the beams of every corridor and above the stairs', scenes: ['engineFire'],
    purpose: 'Finds a fire early, often before anyone sees a flame.', how: 'A small lamp shines into a dark chamber. Clean air lets the light pass. Smoke scatters it onto a sensor, and the detector calls the fire alarm panel.',
    rule: rule('Corridors, stairways and escape routes in the living quarters of a cargo ship have smoke detectors.', 'SOLAS II-2, regulation 7'),
    spots: [...each((l, y) => [...beamsOf(l).filter((_, i) => i % 2 === 0).map((z) => on(l, [C - 0.35, y + BEAM - 0.05, z], 0)), on(l, [X.corridorAft - 0.75, y + BEAM - 0.05, 1.55], 0)]), on('below', [99, FLAT + 2.45, 24], 0), on('below', [99, FLAT + 2.45, -24], 0)] },
  { id: 's-heat', model: 'heat_detector', name: 'Heat detector', short: 'Heat detector', part: 0, where: 'In the galley and the laundry', purpose: 'Watches rooms where steam or smoke is normal.', how: 'A sensor feels the air. It gives the alarm when the air becomes too hot.',
    rule: rule('Heat detectors answer at a temperature between 54 and 78 °C.', 'FSS Code, chapter 9'), spots: [on('2', [280.6, 37.2 + BEAM - 0.05, -2.6], 0), on('2', [280.6, 37.2 + BEAM - 0.05, 4], 0), on('4', [273.4, 45.2 + BEAM - 0.05, 11], 0)] },
  { id: 's-flame', model: 'flame_detector', name: 'Flame detector', short: 'Flame detector', part: 0, where: 'Beside the main engines and the fuel purifier', scenes: ['engineFire'], purpose: 'Sees a flame as soon as it starts to burn, even in a windy engine room.', how: 'Its sensors look for the light that only a flame gives off, which people cannot see.',
    rule: rule('Flame detectors are only used in addition to smoke or heat detectors.', 'SOLAS II-2, regulation 7'), spots: [on('below', [111, TANK + 3.2, -17.4], 2), on('below', [103.4, TANK + 3.2, 0], 3)] },
  { id: 's-call', model: 'manual_call_point', name: 'Manual call point', short: 'Call point', part: 0, where: 'At every way out, and beside the stairs', purpose: 'Lets anyone who sees a fire raise the alarm.', how: 'Press the glass until it gives way. A switch behind it calls the fire alarm panel.',
    rule: rule('There is a call point at each exit. No part of a corridor is more than 20 metres from one.', 'SOLAS II-2, regulation 7'),
    spots: [...each((l, y) => [on(l, [X.corridorAft + 0.05, y + 1.4, 3.2], 1), on(l, [X.corridorFore - 0.05, y + 1.4, SIDE - 0.35], 3), ...(l === '1' ? [] : [on(l, [X.corridorFore - 0.05, y + 1.4, -SIDE + 0.35], 3)])]), on('below', [95.8, FLAT + 1.05, 20.53], 2), on('below', [95.8, FLAT + 1.05, -20.53], 0)] },
  { id: 's-panel', model: 'fire_alarm_panel', name: 'Fire alarm panel', short: 'Alarm panel', part: 0, where: 'In the fire control station, deck 1', scenes: ['engineFire'], purpose: 'Shows where a detector has found a fire.', how: 'Every detector and call point has its own address on a cable loop. A red light and a sound tell the crew which one has answered.',
    rule: rule('If nobody answers the panel within two minutes, an alarm sounds in the crew’s rooms, the control stations and the engine room.', 'FSS Code, chapter 9'), spots: [on('1', [282.3, MAIN + 1.2, -6.24], 2)] },

  { id: 's-hydrant', model: 'fire_hydrant', name: 'Fire hydrant with hose', short: 'Hydrant and hose', part: 1, where: 'In corridors, in the engine room and along the deck', scenes: ['engineFire'], purpose: 'Gives sea water from the fire pumps, anywhere on board.', how: 'Couple the hose, open the valve and hold the nozzle with two people. A jet reaches far; a wide spray protects from heat.',
    rule: rule('Two jets of water reach any part of the ship, from two different hydrants. One of them needs only a single length of hose.', 'SOLAS II-2, regulation 10'),
    spots: [on('below', [107.6, FLAT - 0.1, -19.9], 0), on('below', [90.6, FLAT - 0.1, 19.9], 2), on('below', [104.2, TANK - 0.1, -16], 3), ...each((l) => [wall(l, 'a', -8.6, 0, 0.8, 0.32), wall(l, 'a', 9.4, 0, 0.8, 0.32)]), out([262.6, MAIN - 0.1, 27.4], 2), out([262.6, MAIN - 0.1, -27.4], 0), out([112.4, MAIN - 0.1, 27.4], 2), out([112.4, MAIN - 0.1, -27.4], 0), out([78.6, MAIN - 0.1, 27.4], 2), out([78.6, MAIN - 0.1, -27.4], 0)] },
  { id: 's-extinguisher', model: 'fire_extinguisher', name: 'Fire extinguisher', short: 'Extinguisher', part: 1, where: 'In every corridor, by the galley and in the engine room', scenes: ['engineFire'], purpose: 'Puts out a small fire in its first minute.', how: 'Pull the pin, aim at the foot of the flames and press the handle. The powder or foam is gone in seconds, so the alarm comes first.',
    rule: rule('A ship of 1000 gross tonnage or more has at least five in its living quarters. None of them holds carbon dioxide there.', 'SOLAS II-2, regulation 10'),
    spots: [wall('2', 'f', -5.4, 0.55, 0.2, 0.1), ...each((l) => [wall(l, 'f', 11.6, 0.55, 0.2, 0.1), ...(l === '1' ? [] : [wall(l, 'f', -12.4, 0.55, 0.2, 0.1)])]), on('below', [94.4, FLAT + 0.4, 20.5], 2), on('below', [94.9, FLAT + 0.4, -20.5], 0), on('below', [109.3, FLAT + 0.4, 1.2], 3), on('stores', [107.8, MAIN + 0.55, 22], 0), on('stores', [104.4, MAIN + 0.55, 22], 0)] },
  { id: 's-co2', model: 'co2_bank', name: 'CO₂ cylinder bank', short: 'CO₂ cylinders', part: 1, where: 'In the CO₂ room on the open deck, beside the engine casing', scenes: ['engineFire'], purpose: 'Fills a closed engine room with carbon dioxide, so that a fire has no more air.', how: 'The gas is stored as a liquid under pressure. When the valves open, it rushes through a pipe into the engine room. It would also kill people there, so everyone must be out first.',
    rule: rule('The gas fills at least 40 % of the engine room below its casing, or 35 % with the casing, whichever is more. 85 % of it arrives within two minutes.', 'FSS Code, chapter 5'), spots: [on('stores', [104, MAIN + 0.05, -17.7], 2), on('stores', [107.4, MAIN + 0.05, -17.7], 2)] },
  { id: 's-release', model: 'co2_release_cabinet', name: 'CO₂ release cabinet', short: 'CO₂ release', part: 1, where: 'In the fire control station and in the CO₂ room', scenes: ['engineFire'], purpose: 'Releases the gas, but only when somebody really means it.', how: 'The key hangs behind glass beside it. Opening the door starts the alarm in the engine room. The first handle opens the valve to the space, and the second one opens the cylinders.',
    rule: rule('Two separate controls stand in a box that is marked for the space it protects. The key is in a break-glass box beside it.', 'FSS Code, chapter 5'), spots: [on('1', [280.6, MAIN + 0.7, -6.3], 2), on('stores', [101.95, MAIN + 0.5, -18.9], 1)] },
  { id: 's-door', model: 'fire_door', name: 'Fire door', short: 'Fire door', part: 1, where: 'At the stairs on every deck', scenes: ['engineFire'], purpose: 'Keeps smoke and heat out of the stairs, which are the way out.', how: 'It closes by itself. A magnet may hold it open, and lets go when the alarm sounds.',
    rule: rule('Stairs and lifts that pass through more than one deck stand behind steel walls, with doors that close by themselves on every level. Hooks to hold them open are not allowed.', 'SOLAS II-2, regulation 9'), spots: each((l, y) => [on(l, [X.corridorAft, y, 1.55], 1)]) },
  { id: 's-outfit', model: 'firefighter_outfit', name: 'Firefighter’s outfit', short: 'Firefighter’s outfit', part: 1, where: 'In the fire equipment room, and in the engine room workshop', scenes: ['engineFire'], purpose: 'Protects a person who goes into a burning room.', how: 'The suit keeps heat and steam away. With it come a helmet, boots, gloves, a lamp, an axe, a breathing set and a lifeline that does not burn.',
    rule: rule('A cargo ship carries at least two, ready for use and stored far apart.', 'SOLAS II-2, regulation 10'), spots: [on('1', [271, MAIN, -9.2], 1), on('1', [271, MAIN, -8], 1), on('below', [105.3, FLAT, 22], 3)] },

  { id: 's-breathing', model: 'breathing_apparatus', name: 'Breathing apparatus', short: 'Breathing apparatus', part: 2, where: 'With the firefighters’ outfits', purpose: 'Gives clean air to a firefighter in smoke.', how: 'Air from a steel or carbon cylinder flows through a valve to the mask. A whistle warns when little is left.',
    rule: rule('The cylinder holds at least 1200 litres of air, or lasts for at least 30 minutes.', 'FSS Code, chapter 3'), spots: [on('1', [270.5, MAIN, -7], 1), on('1', [270.5, MAIN, -6.5], 1), on('below', [105.5, FLAT, 23], 3)] },
  { id: 's-escape', model: 'escape_breathing_set', name: 'Escape breathing set', short: 'Escape set', part: 2, where: 'By the stairs on decks 1 and 5, in the engine room and in the control room', purpose: 'Gives air for the way out of a room full of smoke. It is not for fighting a fire.', how: 'Pull the hood over the head. Opening the bag starts the air.',
    rule: rule('At least two are kept in the living quarters, and more in the engine room, where everyone can see them.', 'SOLAS II-2, regulation 13'), spots: [wall('1', 'f', 4.4, 1.1, 0.25, 0.13), wall('5', 'f', 1.6, 1.1, 0.25, 0.13), on('below', [96.6, FLAT + 0.6, 20.47], 2), on('below', [109.27, FLAT + 0.5, 0.4], 3), on('below', [96.8, FLAT + 0.6, -20.47], 0)] },
  { id: 's-light', model: 'escape_route_light', name: 'Escape route light', short: 'Escape route light', part: 2, where: 'Above the corridors, pointing to the stairs and the doors', scenes: ['abandonShip'], purpose: 'Shows the way out when the lights fail.', how: 'It has its own battery. In a blackout it shines on, and the emergency generator takes over soon after.',
    rule: rule('Corridors, stairs and exits have emergency lighting, and signs lead the way to the muster station.', 'SOLAS II-1, regulation 43 and SOLAS III, regulation 11'),
    spots: each((l, y) => [on(l, [C + 0.35, y + BEAM - 0.258, 6.4], 0), on(l, [C + 0.35, y + BEAM - 0.258, -3.4], 2), on(l, [C + 0.35, y + BEAM - 0.258, 20.8], 2), ...(l === '1' ? [] : [on(l, [C + 0.35, y + BEAM - 0.258, -21.4], 0)])]) },

  { id: 's-boat', model: 'lifeboat_davit', name: 'Lifeboat with its launching gear', short: 'Lifeboat', part: 3, where: 'On both sides of the house, one deck above the main deck', scenes: ['abandonShip'], purpose: 'Takes everyone off the ship, protected from sea and wind.', how: 'The davit swings the boat out and lowers it by its own weight, with a brake. Nobody needs ship power for it. The boat is closed all round, has an engine and turns upright by itself.',
    rule: rule('The boats on each side alone have room for everyone on board. All of them are in the water within 10 minutes of the signal to abandon ship.', 'SOLAS III, regulation 31'), spots: [out([277.5, 37.2, 27.5], 0), out([277.5, 37.2, -27.5], 2)] },
  { id: 's-raft', model: 'liferaft', name: 'Liferaft', short: 'Liferaft', part: 3, where: 'Below the lifeboats on both sides, and far forward', scenes: ['abandonShip'], purpose: 'A second way off the ship, if a lifeboat cannot be used.', how: 'The canister goes over the side on a line. A pull on the line fills the raft with gas. If the ship sinks first, the raft comes free by itself.',
    rule: rule('Liferafts can float free of a sinking ship. If the bow or the stern is more than 100 metres from the nearest boat or raft, there is an extra one.', 'SOLAS III, regulations 13 and 31'), spots: [out([273.9, MAIN, 28.2], 0), out([275.6, MAIN, 28.2], 0), out([273.9, MAIN, -28.2], 2), out([275.6, MAIN, -28.2], 2)] },
  { id: 's-jacket', model: 'lifejacket', name: 'Lifejacket', short: 'Lifejacket', part: 3, where: 'In every cabin, with more for the watch on the bridge and in the engine room', scenes: ['abandonShip'], purpose: 'Keeps a person afloat with the face out of the water.', how: 'Foam holds the wearer up, even someone who has fainted. A light and a whistle help others to find them.',
    rule: rule('There is one for every person on board, and more for the people on watch.', 'SOLAS III, regulation 7'), spots: [on('1', [275.8, MAIN, 23.3], 2), on('1', [275.2, MAIN, 23.3], 2), on('below', [110.2, FLAT, 3.8], 2)] },
  { id: 's-suit', model: 'immersion_suit', name: 'Immersion suit', short: 'Immersion suit', part: 3, where: 'In every cabin; more in the deck store', purpose: 'Keeps a person warm and dry in cold water.', how: 'It covers everything but the face. It goes on over warm clothes.',
    rule: rule('Every person on a cargo ship has one. Ships that always sail in warm waters may be excused.', 'SOLAS III, regulation 32'), spots: [on('1', [270.45, MAIN, 23.2], 1), on('below', [111, FLAT, 3.8], 2)] },
  { id: 's-buoy', model: 'lifebuoy', name: 'Lifebuoy', short: 'Lifebuoy', part: 3, where: 'Along both sides, at the stern and on the bridge wings', purpose: 'The first thing to throw when somebody falls into the water.', how: 'Its light starts by itself in the water. Some have a line, and two on the bridge wings also make orange smoke.',
    rule: rule('A ship of 200 metres or more has at least 14, spread over both sides, with at least one near the stern. Half of them have a light.', 'SOLAS III, regulations 7 and 32'), spots: [out([268.2, MAIN + 0.3, 30.35], 2), out([268.2, MAIN + 0.3, -30.35], 0), out([90, MAIN + 0.3, 30.35], 2), out([90, MAIN + 0.3, -30.35], 0), out([-1.82, MAIN + 0.3, 3], 1)] }
];
export const safetyById: Record<string, SafetyItem | undefined> = Object.fromEntries(SAFETY.map((s) => [s.id, s]));
/** What has to be open to see an item. */
export const levelOf = (s: SafetyItem): OpenLevel | null => s.spots[0].level === 'out' ? null : s.spots[0].level;
