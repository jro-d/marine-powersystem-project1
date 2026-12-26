// The measuring instruments of the ship: where they are, what they read, and the way each signal takes to the control room.
// The readings follow the simulation; nothing here changes how the ship runs.
import type { SimState } from './network';
import type { MarinePowerSimEngine } from './sim-engine';
import type { TankSystem } from './tanks';

export type P3 = [number, number, number];
export type DeviceKind = 'pressure_gauge' | 'pressure_transducer' | 'pressure_transmitter' | 'dp_transmitter' | 'rtd_sensor' | 'thermocouple' | 'radar_level' | 'float_switch' | 'sight_glass' | 'fuel_flow_meter' | 'mag_flow_meter' | 'junction_box' | 'safety_barrier' | 'communicator' | 'signal_cabinet' | StarterKind | 'plc_rack' | 'network_cabinet' | 'control_valve' | 'alarm_light' | 'control_console' | 'bridge_panel';
export type StarterKind = 'direct_starter' | 'star_delta_starter' | 'soft_starter' | 'variable_speed_drive';
export type Topic = 'pressure' | 'temperature' | 'level' | 'flow' | 'signals' | 'control' | 'starters';
export const TOPICS: [Topic, string][] = [['pressure', 'Pressure'], ['temperature', 'Temperature'], ['level', 'Level'], ['flow', 'Flow'], ['signals', 'Signal path'], ['control', 'PLC and control room'], ['starters', 'Motor starters']];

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
  { id: 'SC-1', kind: 'signal_cabinet', topic: 'signals', name: 'Signal cabinet', short: 'Signal cabinet', where: 'On the switchboard deck', at: [104.6, 22.1, 0], turn: AFT, next: 'PLC-1', via: [[106.2, 22.2, 0.3], [106.2, 22.2, 3]] },
  { id: 'PLC-1', kind: 'plc_rack', topic: 'control', name: 'Programmable controller (PLC)', short: 'PLC', where: 'On the switchboard deck, beside the signal cabinet', at: [107.6, 23, 3], turn: AFT, next: 'NET-1', via: [[108.8, 22.2, 3], [108.8, 22.2, -3.6]] },
  { id: 'NET-1', kind: 'network_cabinet', topic: 'control', name: 'Network cabinet', short: 'Network cabinet', where: 'In the engine control room', at: [111, 22.1, -3.6], turn: STBD, next: 'ECR-1', via: [[118.4, 22.2, -3.6], [118.4, 22.2, 0]] },
  { id: 'ECR-1', kind: 'control_console', topic: 'control', name: 'Control room console', short: 'Control room', where: 'In the engine control room, on the switchboard deck', at: [116.4, 22.1, 0], turn: AFT },
  { id: 'BR-1', kind: 'bridge_panel', topic: 'control', name: 'Bridge alarm panel', short: 'Bridge alarms', where: 'On the navigation bridge, beside the navigation console', at: [280.8, 65.3, -3.6], turn: AFT },
  { id: 'HC-1', kind: 'communicator', topic: 'signals', name: 'Handheld communicator', short: 'Communicator', where: 'Carried by the crew, shown at the port junction box', at: [104.6, 4.3, -8.4], turn: FORE }
];
/** The cable from the network cabinet to the bridge: up to the passage under the main deck, forward along the ship, and up through the house. */
export const BRIDGE_CABLE: P3[] = [[111, 24.6, -3.6], [111, 28.4, -3.6], [111, 28.4, -27.4], [272.4, 28.4, -27.4], [272.4, 28.4, -8], [272.4, 65.4, -8], [280.8, 65.4, -8], [280.8, 65.4, -4.4]];
/** What the PLC controls. `order` is the way of its cable from the PLC, in metres. */
export interface Starter extends Device { kind: StarterKind; motor: string; feeder: string; /** One of the two lube oil pumps, which stand in for each other. */ pair?: boolean; order: P3[]; power: P3[] }
const S = (id: string, kind: StarterKind, name: string, short: string, motor: string, feeder: string, x: number, z: number, n: number, power: P3[], pair = false): Starter =>
  ({ id, kind, topic: 'starters', name, short, motor, feeder, pair, where: `On the switchboard deck, beside motor control centre ${z < 0 ? 1 : 2}`, at: [x, 23.2, z], turn: PORT,
    order: [[107.6 + n * 0.15, 22.6, 3], [107.6 + n * 0.15, 21.5, 3], [107.6 + n * 0.15, 21.5, z], [x - 0.4, 21.5, z], [x - 0.4, 22.9, z]], power: [[x, 22.9, z], [x, 21.1, z], ...power] });
export const STARTERS: Starter[] = [
  S('ST-1', 'star_delta_starter', 'Starter of lube oil pump 1', 'Lube oil pump 1', 'lubePump1', 'lubePump1Feed', 115, -12.2, 0, [[103.4, 21.1, -12.2], [103.4, 21.1, -2.4], [103.4, 6.6, -2.4], [99.2, 6.6, -2.4], [99.2, 3.5, -2.4]], true),
  S('ST-2', 'star_delta_starter', 'Starter of lube oil pump 2', 'Lube oil pump 2', 'lubePump2', 'lubePump2Feed', 115, 12.2, 1, [[103.4, 21.1, 12.2], [103.4, 21.1, 2.4], [103.4, 6.6, 2.4], [99.2, 6.6, 2.4], [99.2, 3.5, 2.4]], true),
  S('ST-3', 'direct_starter', 'Starter of sea water pump 1', 'Sea water pump 1', 'cooling1', 'cooling1Feed', 118.4, -12.2, -1, [[118.4, 21.1, -19.6], [108, 21.1, -19.6], [108, 3.7, -19.6]]),
  S('ST-4', 'soft_starter', 'Starter of the air conditioning', 'Air conditioning', 'hvac', 'hvacFeed', 121.8, -12.2, -2, [[121.8, 21.1, -14.4], [91.2, 21.1, -14.4], [91.2, 21.1, -17.2], [91.2, 22.4, -17.2]]),
  S('ST-5', 'variable_speed_drive', 'Drive of the purifiers', 'Purifiers', 'purifier', 'purifierFeed', 124.8, -12.2, -3, [[124.8, 21.1, -20.4], [113.6, 21.1, -20.4], [113.6, 4.6, -20.4]]),
  S('ST-6', 'direct_starter', 'Starter of the bilge pump', 'Bilge pump', 'bilge', 'bilgeFeed', 118.4, 12.2, 2, [[118.4, 21.1, 19.6], [117.2, 21.1, 19.6], [117.2, 3, 19.6]]),
  S('ST-7', 'star_delta_starter', 'Starter of the ballast pump', 'Ballast pump', 'ballast', 'ballastFeed', 121.8, 12.2, 3, [[121.8, 21.1, 20.4], [112.8, 21.1, 20.4], [112.8, 5, 20.4]])
];
export const starterById: Record<string, Starter | undefined> = Object.fromEntries(STARTERS.map((s) => [s.id, s]));
export const ACTORS: (Device & { order: P3[] })[] = [
  { id: 'TCV-231', kind: 'control_valve', topic: 'control', name: 'Cooling water control valve', short: 'Cooling valve', where: 'Between the main engines, in the cooling water pipe', at: [95.4, 5.2, 0], turn: STBD, order: [[107.3, 22.6, 3], [107.3, 21.3, 3], [107.3, 21.3, 0], [102.6, 21.3, 0], [102.6, 7, 0], [94.4, 7, 0]] },
  { id: 'HL-1', kind: 'alarm_light', topic: 'control', name: 'Alarm light and horn', short: 'Alarm light', where: 'In the engine room, on a post between the junction boxes', at: [106, 5, 0], turn: FORE, order: [[107.9, 22.6, 3], [107.9, 21.2, 3], [107.9, 21.2, 0], [107.9, 5.4, 0], [106.4, 5.4, 0]] }
];
/** Where the camera stands, seen from the device, when the usual side is blocked by an engine or a tank. */
const FROM_FORWARD: P3 = [1, 0.5, -0.45];
export const OPEN_SIDE: Record<string, P3 | undefined> = { 'PI-101': [0.6, 0.55, 1], 'PT-101': [0.6, 0.55, 1], 'PT-121': [0.5, 0.8, 1], 'JB-1': FROM_FORWARD, 'JB-2': FROM_FORWARD, 'HC-1': FROM_FORWARD, 'JB-3': [-0.5, 0.45, 1], 'SC-1': [-1, 0.35, -0.5], 'SB-1': [-1, 0.35, -0.5], 'PLC-1': [-1, 0.5, -0.3], 'NET-1': [-0.5, 0.5, 1], 'ECR-1': [-1, 0.42, -0.16], 'TCV-231': [0.8, 0.7, 0.5], 'HL-1': FROM_FORWARD, 'BR-1': [-1, 0.42, -0.2] };
export const DEVICES: Device[] = [...INSTRUMENTS, ...CARRIERS, ...ACTORS, ...STARTERS];
export const deviceById: Record<string, Device | undefined> = Object.fromEntries(DEVICES.map((d) => [d.id, d]));

/** The way of a signal from the instrument to the screen, or of an order from the PLC to the machine. */
export function signalPath(id: string): string[] {
  if (starterById[id]) return ['PLC-1', id, starterById[id]!.motor];
  if (id === 'BR-1') return ['PLC-1', 'NET-1', id];
  if (id === 'HL-1') return ['PLC-1', id];
  if (id === 'TCV-231') return ['TT-201', 'JB-1', 'SC-1', 'PLC-1', id];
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
  signal_cabinet: { purpose: 'Receives all signals and shows them on a screen, in bar, degrees, per cent and m³/h.', how: 'Two 24 V supplies feed the loops. Input cards measure the current of each loop and turn it back into the value of the instrument.', seen: 'Each current becomes a value on the screen.' },
  direct_starter: { purpose: 'Starts and stops a pump with one switch. It is simple, cheap and reliable.', how: 'The contactor joins the motor straight to 440 V. The motor then draws about five times its normal current until it is up to speed.', seen: 'The contactor closes, and the current jumps before it settles.' },
  star_delta_starter: { purpose: 'Starts a large pump with less current, so that the lights do not dim.', how: 'The windings of the motor are first joined as a star, where each gets 58 % of the voltage. A few seconds later a timer changes them to a delta, with the full voltage.', seen: 'First the star contactor is closed, then the delta contactor.' },
  soft_starter: { purpose: 'Starts the large compressor of the air conditioning without a jolt.', how: 'Thyristors let through a little of each wave at first, and then more and more. When the motor is up to speed, a contactor takes over.', seen: 'The current rises slowly to its limit. The bypass closes at full speed.' },
  variable_speed_drive: { purpose: 'Starts the purifiers and can run them at any speed.', how: 'It turns the supply into direct current, and then back into alternating current of any frequency. The motor follows the frequency.', seen: 'The current never rises above normal.' },
  plc_rack: { purpose: 'Watches the instruments and starts, stops and adjusts machines by itself.', how: 'It reads all inputs, runs its program and sets its outputs, many times a second. The program is drawn as a ladder: when every contact on a rung is closed, the coil at its end switches on.', seen: 'Lit contacts are true right now. The start order stays on until someone stops the pump.' },
  network_cabinet: { purpose: 'Carries the values from the PLC to every screen, and keeps the list of alarms.', how: 'Everything important is there twice: two switches, two servers and two cables. If one fails, the other carries on.', seen: 'The values travel along two paths at the same time.' },
  control_valve: { purpose: 'Keeps the cooling water of the engine at a steady temperature.', how: 'The PLC compares the temperature with the wanted value and sends an order of 4 to 20 mA. The positioner turns it into air pressure, which lifts the valve against a spring.', seen: 'Hotter water opens the valve further, so more of it goes to the cooler.' },
  alarm_light: { purpose: 'Calls the crew when nobody is in the control room. Shouting would not be heard next to the engines.', how: 'An output of the PLC switches it on. It stops when someone acknowledges the alarm.', seen: 'Yellow flashes while a machinery alarm waits for an answer.' },
  control_console: { purpose: 'From here the crew watches and controls the whole engine room.', how: 'The left screen shows every instrument, the middle one the oil system, and the right one the alarms. The dials and the telephone work without any computer.', seen: 'These are the three screens of the console, live.' },
  bridge_panel: { purpose: 'Tells the officer on the bridge that something is wrong in the engine room, and calls the engineer on duty at night.', how: 'It gets its alarms from the same two servers as the control room, over the network cables. The bridge can silence the sound, but only the engine room can acknowledge the alarm.', seen: 'These are the two screens of the panel, live. The left one shows each group of machines, and the right one the alarms.' }
};

/** The current of a loop: 4 mA at the bottom of the range, 20 mA at the top. */
export const fractionOf = (i: Instrument, value: number) => Math.min(1, Math.max(0, (value - i.min) / (i.max - i.min)));

export class InstrumentSystem {
  value: Record<string, number> = {};
  private wear = 0;
  /** The loops have their 24 V supply. */
  powered = true;
  constructor(private sim: MarinePowerSimEngine, private tanks: TankSystem) {}

  private target(id: string, s: SimState, live: Set<string>): number {
    const pumps = (a: string, b: string) => Number(live.has(a)) + Number(live.has(b)), { mainEngines: me } = this.sim, side = id.endsWith('1') ? 'port' : 'stbd', runs = s.running[side === 'port' ? 'mainEngine' : 'mainEngine2'], load = me[side].loadPercent;
    switch (id) {
      case 'PI-101': case 'PT-101': case 'PT-102': { const a = live.has('lubePump1') ? 4.2 * (1 - this.wear) : 0, b = live.has('lubePump2') ? 4.2 : 0; return a && b ? Math.max(a, b) + 0.4 * Math.min(a, b) / 4.2 : a + b; }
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
    this.powered = live.has('eRadio'); const worn = this.sim.lubePumpWear; this.wear = worn ? Math.min(worn, this.wear + dt * 0.05) : 0; // slowly, so that it can be watched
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
