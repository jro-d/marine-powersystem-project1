// The measuring instruments of the ship: where they are, what they read, and the way each signal takes to the control room.
// The readings follow the simulation; nothing here changes how the ship runs.
import type { SimState } from './network';
import type { MarinePowerSimEngine } from './sim-engine';
import type { TankSystem } from './tanks';

export type P3 = [number, number, number];
export type DeviceKind = 'pressure_gauge' | 'pressure_transducer' | 'pressure_transmitter' | 'dp_transmitter' | 'rtd_sensor' | 'thermocouple' | 'radar_level' | 'float_switch' | 'sight_glass' | 'fuel_flow_meter' | 'mag_flow_meter' | 'junction_box' | 'safety_barrier' | 'communicator' | 'signal_cabinet';
export type Topic = 'pressure' | 'temperature' | 'level' | 'flow' | 'signals';
export const TOPICS: [Topic, string][] = [['pressure', 'Pressure'], ['temperature', 'Temperature'], ['level', 'Level'], ['flow', 'Flow'], ['signals', 'Signal path']];

export interface Device {
  /** Its tag, as it stands on the drawings and on the control room screen. */
  id: string;
  name: string; short: string; kind: DeviceKind; topic: Topic; where: string;
  /** Metres from the stern, the keel and the centre line. */
  at: P3;
  /** Quarter turns about the vertical. At 0 it faces starboard. */
  turn: number;
}
export interface Instrument extends Device {
  /** What it measures, as the start of the signal path. */
  subject: string;
  unit: string; min: number; max: number; digits: number;
  normal: [number, number];
  /** Junction box; none when the instrument is only read on the spot. */
  box?: string;
  /** Corners of its cable before it reaches the box. */
  via?: P3[];
  /** The tanks and machines whose details name it; the first is where the signal starts. */
  serves: string[];
}

const PORT = 2, FORE = 1, AFT = 3, STBD = 0;
const I = (id: string, kind: DeviceKind, topic: Topic, name: string, short: string, where: string, subject: string, [min, max, unit, digits]: [number, number, string, number], normal: [number, number], at: P3, turn: number, serves: string[], box?: string, via?: P3[]): Instrument =>
  ({ id, kind, topic, name, short, where, subject, min, max, unit, digits, normal, at, turn, serves, box, via });

export const INSTRUMENTS: Instrument[] = [
  I('PI-101', 'pressure_gauge', 'pressure', 'Lube oil gauge, port engine', 'Oil gauge', 'On the oil pipe to the port main engine', 'Lubricating oil', [0, 10, 'bar', 1], [3, 6], [99.8, 5.1, -3.6], STBD, ['mainEngine', 'lubePump1', 'lubePump2']),
  I('PT-101', 'pressure_transmitter', 'pressure', 'Lube oil pressure, port engine', 'Oil pressure, port', 'On the oil pipe to the port main engine', 'Lubricating oil', [0, 10, 'bar', 1], [3, 6], [99.8, 5.2, -5.6], STBD, ['mainEngine', 'lubePump1', 'lubePump2'], 'JB-1'),
  I('PT-102', 'pressure_transmitter', 'pressure', 'Lube oil pressure, starboard engine', 'Oil pressure, starboard', 'On the oil pipe to the starboard main engine', 'Lubricating oil', [0, 10, 'bar', 1], [3, 6], [99.8, 5.2, 5.6], PORT, ['mainEngine2', 'lubePump1', 'lubePump2'], 'JB-2'),
  I('PDT-111', 'dp_transmitter', 'pressure', 'Pressure drop over the fuel filter', 'Fuel filter', 'On the fuel supply pipe', 'Fuel oil', [0, 1, 'bar', 2], [0, 0.6], [102.4, 6.9, -9], AFT, ['fuelPump'], 'JB-1'),
  I('PT-121', 'pressure_transducer', 'pressure', 'Cooling fresh water pressure', 'Cooling water', 'On fresh water cooling pump 1', 'Cooling water', [0, 6, 'bar', 1], [2, 4.5], [93.6, 3.4, -2.4], AFT, ['fwPump1', 'fwPump2'], 'JB-1', [[93.6, 5.2, -2.4], [93.6, 5.2, -4.4]]),
  I('TT-201', 'rtd_sensor', 'temperature', 'Cooling water leaving the port engine', 'Water, port', 'On top of the port main engine', 'Cooling water', [0, 120, '°C', 0], [60, 95], [98.6, 14.7, -8.6], AFT, ['mainEngine', 'fwPump1'], 'JB-1'),
  I('TT-202', 'rtd_sensor', 'temperature', 'Cooling water leaving the starboard engine', 'Water, starboard', 'On top of the starboard main engine', 'Cooling water', [0, 120, '°C', 0], [60, 95], [98.6, 14.7, 8.6], AFT, ['mainEngine2', 'fwPump2'], 'JB-2'),
  I('TE-211', 'thermocouple', 'temperature', 'Exhaust gas, port engine', 'Exhaust, port', 'On the exhaust pipe of the port main engine', 'Exhaust gas', [0, 600, '°C', 0], [150, 450], [92.6, 14.4, -10.4], AFT, ['mainEngine'], 'JB-1'),
  I('TE-212', 'thermocouple', 'temperature', 'Exhaust gas, starboard engine', 'Exhaust, starboard', 'On the exhaust pipe of the starboard main engine', 'Exhaust gas', [0, 600, '°C', 0], [150, 450], [92.6, 14.4, 10.4], AFT, ['mainEngine2'], 'JB-2'),
  I('LT-301', 'radar_level', 'level', 'Level in the fuel service tank', 'Fuel service tank', 'On top of the tank', 'Fuel oil', [0, 100, '%', 0], [40, 97], [113, 19.4, -24.4], PORT, ['foService'], 'JB-3'),
  I('LT-302', 'radar_level', 'level', 'Level in the fuel settling tank', 'Fuel settling tank', 'On top of the tank', 'Fuel oil', [0, 100, '%', 0], [30, 97], [106, 19.4, -24.4], PORT, ['foSettling'], 'JB-3'),
  I('LT-303', 'radar_level', 'level', 'Level in the diesel service tank', 'Diesel service tank', 'On top of the tank', 'Diesel', [0, 100, '%', 0], [40, 97], [119.5, 19.4, -24.4], PORT, ['doService'], 'JB-3'),
  I('LT-311', 'radar_level', 'level', 'Level in ballast tank 5, port', 'Ballast 5, port', 'On top of the tank, under the main deck', 'Sea water', [0, 100, '%', 0], [0, 99], [136, 26.4, -28.6], PORT, ['wbt5P'], 'JB-1', [[136, 28.2, -28.6], [104.6, 28.2, -28.6], [104.6, 21.2, -28.6], [104.6, 21.2, -16]]),
  I('LT-312', 'radar_level', 'level', 'Level in ballast tank 5, starboard', 'Ballast 5, starboard', 'On top of the tank, under the main deck', 'Sea water', [0, 100, '%', 0], [0, 99], [136, 26.4, 28.6], PORT, ['wbt5S'], 'JB-2', [[136, 28.2, 28.6], [104.6, 28.2, 28.6], [104.6, 21.2, 28.6], [104.6, 21.2, 16]]),
  I('LS-321', 'float_switch', 'level', 'High water in the bilge well', 'Bilge well', 'In the side of the bilge well', 'Bilge water', [0, 1, '', 0], [0, 0], [87, 0.8, 5.2], STBD, ['bilgeWell', 'bilge'], 'JB-2'),
  I('LG-331', 'sight_glass', 'level', 'Level in the lube oil storage tank', 'Oil storage tank', 'On the side of the tank', 'Lubricating oil', [0, 100, '%', 0], [20, 97], [100.5, 12.6, 21.5], PORT, ['loStorage']),
  I('FT-401', 'fuel_flow_meter', 'flow', 'Fuel to the engines and the boiler', 'Fuel flow', 'In the fuel supply pipe', 'Fuel oil', [0, 12, 'm³/h', 1], [0, 11], [102.4, 6.02, -14.5], AFT, ['fuelPump', 'foService'], 'JB-1'),
  I('FT-411', 'mag_flow_meter', 'flow', 'Sea water for cooling', 'Sea water flow', 'Between the sea inlet and cooling pump 1', 'Sea water', [0, 1200, 'm³/h', 0], [600, 1100], [108, 2.43, -25], AFT, ['cooling1'], 'JB-1')
];
export const instrumentById: Record<string, Instrument | undefined> = Object.fromEntries(INSTRUMENTS.map((i) => [i.id, i]));

/** What carries the signals. `next` is where the cable goes from here. */
export const CARRIERS: (Device & { next?: string; via?: P3[] })[] = [
  { id: 'JB-1', kind: 'junction_box', topic: 'signals', name: 'Junction box, port side', short: 'Junction box, port', where: 'In the engine room, in front of the port main engine', at: [104.6, 4.1, -6], turn: FORE, next: 'SC-1', via: [[104.6, 10.6, -6], [104.6, 10.6, -0.8], [104.6, 21.8, -0.8]] },
  { id: 'JB-2', kind: 'junction_box', topic: 'signals', name: 'Junction box, starboard side', short: 'Junction box, starboard', where: 'In the engine room, in front of the starboard main engine', at: [104.6, 4.1, 6], turn: FORE, next: 'SC-1', via: [[104.6, 10.6, 6], [104.6, 10.6, 0.8], [104.6, 21.8, 0.8]] },
  { id: 'JB-3', kind: 'junction_box', topic: 'signals', name: 'Junction box, fuel tanks', short: 'Junction box, tanks', where: 'On the inner wall of the fuel tanks', at: [109.5, 13.4, -21.7], turn: STBD, next: 'SB-1', via: [[109.5, 17.6, -21.6], [109.5, 17.6, -2.4], [107.2, 17.6, -2.4]] },
  { id: 'SB-1', kind: 'safety_barrier', topic: 'signals', name: 'Safety barrier', short: 'Safety barrier', where: 'In the signal cabinet, shown beside it', at: [107.2, 22.1, -2.4], turn: AFT, next: 'SC-1' },
  { id: 'SC-1', kind: 'signal_cabinet', topic: 'signals', name: 'Signal cabinet', short: 'Signal cabinet', where: 'On the switchboard deck', at: [104.6, 22.1, 0], turn: AFT },
  { id: 'HC-1', kind: 'communicator', topic: 'signals', name: 'Handheld communicator', short: 'Communicator', where: 'Carried by the crew, shown at the port junction box', at: [104.6, 4.3, -8.4], turn: FORE }
];
/** Where the camera stands, seen from the device, when the usual side is blocked by an engine or a tank. */
const FROM_FORWARD: P3 = [1, 0.5, -0.45];
export const OPEN_SIDE: Record<string, P3 | undefined> = { 'PI-101': [0.6, 0.55, 1], 'PT-101': [0.6, 0.55, 1], 'PT-121': [0.5, 0.8, 1], 'JB-1': FROM_FORWARD, 'JB-2': FROM_FORWARD, 'HC-1': FROM_FORWARD, 'JB-3': [-0.5, 0.45, 1], 'SC-1': [-1, 0.35, -0.5], 'SB-1': [-1, 0.35, -0.5] };
export const DEVICES: Device[] = [...INSTRUMENTS, ...CARRIERS];
export const deviceById: Record<string, Device | undefined> = Object.fromEntries(DEVICES.map((d) => [d.id, d]));

/** The way of a signal from the instrument to the screen. */
export function signalPath(id: string): string[] {
  const out = [id]; let next = instrumentById[id]?.box;
  while (next) { out.push(next); next = CARRIERS.find((c) => c.id === next)?.next; }
  return out;
}

/** Purpose, how it works, and what the live drawing shows. */
export const DEVICE_TEXT: Record<DeviceKind, { purpose: string; how: string; seen: string }> = {
  pressure_gauge: { purpose: 'Shows the pressure to anyone who stands beside it. It needs no power.', how: 'The pressure enters a curved, flattened tube, which tries to straighten. Small gears turn that movement into a wide sweep of the pointer.', seen: 'The tube opens as the pressure rises, and turns the pointer.' },
  pressure_transducer: { purpose: 'Measures pressure in a small space and sends it as an electric signal.', how: 'A thin steel diaphragm passes the pressure through oil to a silicon chip. Tiny resistors on the chip change as it bends. It has no display and hardly any settings.', seen: 'The diaphragm bends towards the chip as the pressure rises.' },
  pressure_transmitter: { purpose: 'Measures pressure, shows it on the spot, and sends it to the control room.', how: 'A diaphragm bends under the pressure and changes the electrical value of a cell. The electronics turn that into a current between 4 and 20 mA. The range can be changed with a handheld communicator.', seen: 'The diaphragm bends, and the current in the wires grows with it.' },
  dp_transmitter: { purpose: 'Compares the pressure before and after the fuel filter. A growing difference means that the filter is getting dirty.', how: 'Each side of a middle plate feels one pressure. The plate moves towards the lower one, and its position is the measurement.', seen: 'The plate moves towards the side after the filter, where the pressure is lower.' },
  rtd_sensor: { purpose: 'Measures the temperature of the water that leaves the engine.', how: 'The resistance of platinum rises evenly with temperature: 100 ohm at 0 °C and 138.5 ohm at 100 °C. The sensor sits in a closed pocket, so it can be changed while the engine runs.', seen: 'Heat moves from the water through the pocket into the sensor.' },
  thermocouple: { purpose: 'Measures exhaust gas, which is too hot for a resistance thermometer to last.', how: 'Two wires of different metals are joined at the tip. Heat at the joint makes a voltage of about 4 mV for each 100 °C.', seen: 'The tip changes colour with the heat of the gas.' },
  radar_level: { purpose: 'Measures how full the tank is, without touching the liquid.', how: 'It sends short radio pulses down and times the echo. The sooner the echo returns, the higher the liquid stands.', seen: 'The pulses bounce off the surface. The level is the live level of this tank.' },
  float_switch: { purpose: 'Warns when water in the bilge well gets too high.', how: 'A hollow ball rises with the water. At 75 % a magnet on its arm flips a switch on the dry side of the wall. It only says "high" or "not high".', seen: 'The ball follows the water, and the switch closes at the red line.' },
  sight_glass: { purpose: 'Shows the oil level directly. It works without power.', how: 'The glass is joined to the tank at the top and the bottom, so the oil stands at the same height in both.', seen: 'Tank and glass always show the same height.' },
  fuel_flow_meter: { purpose: 'Measures how much fuel the ship burns.', how: 'Two oval gears fill the chamber. Fuel can only pass by turning them, and each turn carries the same small amount. A sensor counts the turns.', seen: 'The gears turn faster when more fuel flows.' },
  mag_flow_meter: { purpose: 'Measures the sea water for cooling. Nothing stands in its way, so shells and mud can pass.', how: 'Coils make a magnetic field across the pipe. Salt water that moves through it makes a small voltage between two studs. More speed gives more voltage.', seen: 'The water moves through the field between the two coils.' },
  junction_box: { purpose: 'Collects the short cables of nearby instruments into one long cable.', how: 'Every wire ends on a numbered terminal. That makes it easy to find a signal, and saves pulling a separate cable for each instrument through the ship.', seen: 'Many small cables come in, and one large cable leaves.' },
  safety_barrier: { purpose: 'Makes sure that a fault in the cabinet can never cause a spark in a fuel tank.', how: 'A fuse, a resistor and voltage limiters let the small signal pass. Anything stronger is held back or led to earth.', seen: 'The signal passes. A dangerous voltage would go to earth.' },
  communicator: { purpose: 'Lets the crew read an instrument and change its settings from any point on its cable.', how: 'It sends its messages as faint tones on top of the 4 to 20 mA current. The tones cancel out over time, so the measured value stays the same.', seen: 'The faint tones ride on the steady current.' },
  signal_cabinet: { purpose: 'Receives all signals and shows them on a screen, in bar, degrees, per cent and m³/h.', how: 'Two 24 V supplies feed the loops. Input cards measure the current of each loop and turn it back into the value of the instrument.', seen: 'Each current becomes a value on the screen.' }
};

/** The current of a loop: 4 mA at the bottom of the range, 20 mA at the top. */
export const fractionOf = (i: Instrument, value: number) => Math.min(1, Math.max(0, (value - i.min) / (i.max - i.min)));

export class InstrumentSystem {
  value: Record<string, number> = {};
  /** The loops have their 24 V supply. */
  powered = true;
  constructor(private sim: MarinePowerSimEngine, private tanks: TankSystem) {}

  private target(id: string, s: SimState, live: Set<string>): number {
    const pumps = (a: string, b: string) => Number(live.has(a)) + Number(live.has(b)), { mainEngines: me } = this.sim, side = id.endsWith('1') ? 'port' : 'stbd', runs = s.running[side === 'port' ? 'mainEngine' : 'mainEngine2'], load = me[side].loadPercent;
    switch (id) {
      case 'PI-101': case 'PT-101': case 'PT-102': return [0, 4.2, 4.6][pumps('lubePump1', 'lubePump2')];
      case 'PDT-111': return 0.42 * ((this.tanks.flow.service ?? 0) / 8) ** 1.5;
      case 'PT-121': return [0, 3.1, 3.4][pumps('fwPump1', 'fwPump2')];
      case 'TT-201': case 'TT-202': return runs ? 77 + load * 0.09 : 62; // kept warm while stopped
      case 'TE-211': case 'TE-212': return runs ? 225 + load * 1.5 : 45;
      case 'LS-321': return Number(this.tanks.percent('bilgeWell') > 75);
      case 'FT-401': return this.tanks.flow.service ?? 0;
      case 'FT-411': return this.tanks.flow.sea_cooling1 ?? 0;
      default: return this.tanks.percent(instrumentById[id]!.serves[0]);
    }
  }
  /** Seconds a reading takes to follow: a pocket full of metal is slow, a level or a switch is not. */
  private lag(i: Instrument) { return i.topic === 'temperature' ? 8 : i.topic === 'level' ? 0 : i.topic === 'flow' ? 0.8 : 1.6; }
  step(dt: number, s: SimState, live: Set<string>) {
    this.powered = live.has('eRadio');
    for (const i of INSTRUMENTS) {
      const to = this.target(i.id, s, live), now = this.value[i.id], lag = this.lag(i);
      this.value[i.id] = now === undefined || !lag ? to : now + (to - now) * (1 - Math.exp(-dt / lag));
    }
  }
  fraction(id: string) { return fractionOf(instrumentById[id]!, this.value[id] ?? 0); }
  mA(id: string) { return this.powered ? 4 + 16 * this.fraction(id) : 0; }
  /** The real value with its unit. */
  text(id: string) { const i = instrumentById[id]!, v = this.value[id] ?? 0; return i.kind === 'float_switch' ? v > 0.5 ? 'High' : 'Not high' : `${(Math.abs(v) < 0.05 ? 0 : v).toLocaleString('en-US', { minimumFractionDigits: i.digits, maximumFractionDigits: i.digits })} ${i.unit}`; }
  /** What reaches a reader: nothing without the 24 V supply, unless it is read on the spot. */
  shown(id: string) { return instrumentById[id]!.box && !this.powered ? 'No signal' : this.text(id); }
  /** Outside its normal range. */
  odd(id: string) { const i = instrumentById[id]!, v = this.value[id] ?? 0; return (!!i.box && !this.powered) || v < i.normal[0] || v > i.normal[1]; }
}
