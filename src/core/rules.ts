// The rule behind a machine, in plain words, with its code second. Shortened for training: the full text always counts.
export interface Rule { text: string; code: string }
const r = (text: string, code: string): Rule => ({ text, code });
const GENSETS = r('A ship has at least two main generators. If one stops, the others must still run everything that the ship needs for sailing and safety.', 'SOLAS II-1, regulation 41');
const LUBE = r('The main engine stops by itself when its oil supply fails, before the damage becomes serious.', 'SOLAS II-1, regulation 27');
const SPARE = r('If one important pump fails, the ship must still be able to sail. That is why there are two of them.', 'SOLAS II-1, regulation 26');
const EARTH = r('Metal parts that people can touch are joined to the hull, so that a damaged wire cannot make them dangerous.', 'SOLAS II-1, regulation 45');
const SPLIT = r('When the main generators make more than 3 MW in all, the main busbars are split into at least two parts. A fault in one part leaves the other alive.', 'SOLAS II-1, regulation 41');
const WATCH = r('A system that is not joined to the hull needs a device that watches its insulation all the time.', 'SOLAS II-1, regulation 45');
const TRAINED = r('Electrical officers are trained and certified to work with more than 1000 volts.', 'STCW Code, table A-III/6');
const EMERGENCY = r('The emergency generator starts by itself and takes its load within 45 seconds. On a cargo ship, it has fuel for 18 hours.', 'SOLAS II-1, regulation 43');
const STEERING = r('The rudder turns from 35° on one side to 30° on the other in no more than 28 seconds, at full speed.', 'SOLAS II-1, regulation 29');
const FIRE = r('A cargo ship of 1000 gross tonnage or more has at least two fire pumps, each with its own drive.', 'SOLAS II-2, regulation 10');
const EFIRE = r('If one fire could put all main fire pumps out of action, there is another pump in a different place, with its own supply.', 'SOLAS II-2, regulation 10');
const STOP = r('Fans and fuel pumps can be stopped from outside the engine room, so that a fire gets no more air or fuel.', 'SOLAS II-2, regulation 5');
const FLASH = r('Fuel for the engines must not give off vapour that can catch fire below 60 °C.', 'SOLAS II-2, regulation 4');
const FOOD = r('Seafarers have the right to good food, prepared in a clean galley.', 'Maritime Labour Convention, regulation 3.2');

export const RULES: Record<string, Rule[]> = {
  mainEngine: [LUBE], mainEngine2: [LUBE], dg1: [GENSETS], dg2: [GENSETS], dg3: [GENSETS], dg4: [GENSETS], eg: [EMERGENCY],
  busA: [SPLIT, TRAINED], busB: [SPLIT, TRAINED], lvBusA: [WATCH], lvBusB: [WATCH], eBus: [r('The emergency switchboard stands as near as possible to the emergency generator, away from the engine room.', 'SOLAS II-1, regulation 43')],
  txA: [TRAINED, EARTH], txB: [TRAINED, EARTH], drive: [TRAINED], drive2: [TRAINED], bow: [TRAINED], bow2: [TRAINED], motor: [EARTH], motor2: [EARTH],
  shore: [r('Shore plugs for high voltage have safety contacts. If a plug is pulled, the power is cut before the main contacts part.', 'IEC/IEEE 80005-1')], bess: [EARTH],
  lubePump1: [SPARE], lubePump2: [SPARE], fwPump1: [SPARE], fwPump2: [SPARE], cooling1: [SPARE], cooling2: [SPARE], fuelPump: [SPARE, STOP], purifier: [STOP, FLASH],
  steer1: [STEERING], eSteer: [STEERING], fire1: [FIRE], fire2: [FIRE], eFire: [EFIRE],
  bilge: [r('A cargo ship has at least two power pumps joined to the main bilge system.', 'SOLAS II-1, regulation 35-1'), r('Water from the engine room goes overboard only when it holds no more than 15 parts of oil in a million.', 'MARPOL Annex I')],
  ballast: [r('Ballast water is treated before it goes overboard, so that it carries no foreign plants and animals to another sea.', 'Ballast Water Convention, regulation D-2')],
  boiler: [r('An oil-fired boiler has at least two safety valves.', 'SOLAS II-1, regulation 32')], airCompressor: [r('Air systems have means to keep the pressure from rising too high.', 'SOLAS II-1, regulation 34')], ventFan: [STOP],
  hvac: [r('Cabins and messrooms have air conditioning, except on ships that always sail in mild weather.', 'Maritime Labour Convention, standard A3.1')], galley440: [FOOD], galleySmall: [FOOD],
  nav: [r('Ships carry navigation equipment such as a radar, a compass, and satellite positioning. What is needed depends on the size of the ship.', 'SOLAS V, regulation 19')],
  eRadio: [r('The radio has a reserve battery, so that the crew can still call for help when all other power is gone.', 'SOLAS IV, regulation 13')],
  eLights: [r('Emergency lights show the way at every muster station, in corridors, stairs and exits, for 18 hours on a cargo ship.', 'SOLAS II-1, regulation 43')]
};
export const rulesFor = (id: string): Rule[] => RULES[id] ?? [EARTH];
