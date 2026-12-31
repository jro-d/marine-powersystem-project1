// The navigation bridge: its devices, what each one has to do by the rules, and how the ship is steered and sees its surroundings.
// Rules were checked against the published texts of SOLAS chapter V, the collision regulations and the IMO performance standards.
import type { P3 } from './instruments';
import type { SimState } from './network';
import { RADIO } from './radio';
import type { Rule } from './rules';

/** Live pictures that are drawn for a device. */
export type ScreenId = 'radar' | 'radarS' | 'chart' | 'conning' | 'pilot' | 'echo' | 'ais' | 'doors';
export type BridgeModel = 'navigation_console' | 'steering_stand' | 'engine_telegraph' | 'pilot_chair' | 'radar_scanner' | 'chart_table' | 'ais_unit' | 'satellite_receiver' | 'gyro_compass' | 'magnetic_compass' | 'compass_repeater' | 'speed_log' | 'echo_sounder' | 'watch_alarm' | 'voyage_recorder' | 'navigation_light' | 'searchlight' | 'ship_horn' | 'wind_sensor' | 'battery_24v' | 'network_cabinet'
  | 'radio_console' | 'vhf_radio' | 'mfhf_radio' | 'satellite_terminal' | 'navtex_receiver' | 'radio_aerials' | 'emergency_beacon' | 'radar_transponder' | 'survival_radio' | 'ship_telephone' | 'telephone_exchange' | 'sound_powered_phone' | 'talkback_station' | 'uhf_radio' | 'general_alarm_panel' | 'announcement_rack' | 'loudspeaker' | 'alarm_bell' | 'light_column';
/** What keeps a device alive: the bridge battery, only the main or emergency supply, only the main supply, or nothing at all. */
export type Power = 'battery' | 'emergency' | 'main' | 'none';
export interface BridgeDevice {
  id: string; name: string; short: string; where: string; part: 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7;
  purpose: string; how: string; rule: Rule; power: Power;
  /** What the drawing or the live screen shows. */
  seen: string; screen?: ScreenId;
  /** Its model in the equipment viewer. */
  model?: BridgeModel;
  /** Its place in metres from stern, keel and centre line, with quarter turns (0 faces starboard) and size. Without it, `box` marks something that is on board already. */
  at?: P3; turn?: number; scale?: number; box?: [P3, P3];
  /** In the room under the roof, outside on the ship, at the bottom of the hull, or inside the hull and the deckhouse. */
  place: 'room' | 'outside' | 'keel' | 'inside';
  /** What the camera shows when it is more than the device itself. */
  frame?: [P3, P3];
  /** Direction of the camera. */
  from?: P3;
  machines?: string[]; scenes?: string[];
}
export const BRIDGE_PARTS = ['Steering and control', 'Finding the way', 'Watch, lights and signals', 'Power and data', 'Radio sets', 'Aerials and emergency radios', 'Speaking on board', 'Alarms and announcements'];
/** The card shows one of these areas at a time. */
export const BRIDGE_AREAS = [
  { name: 'Navigation', parts: [0, 1, 2, 3], about: 'The roof is off. Click a device to see what it does. The sea, the other ship and the screens are live.' },
  { name: 'Radio', parts: [4, 5], about: 'How the ship speaks with the world, and calls for help. Click a device to see what it does.' },
  { name: 'On board', parts: [6, 7], about: 'How people on board speak with each other, and how an alarm reaches everyone.' }
];
export const areaOf = (d: BridgeDevice) => BRIDGE_AREAS.findIndex((a) => a.parts.includes(d.part));

const y = 65.3, TOP = 69.2, AFT = 3, AHEAD = 1;
const CONSOLE = 'In the main console', TOPDECK = 'On the deck above the bridge';
const rule = (text: string, code: string): Rule => ({ text, code });
/** The space of screen `i` of the main console, 0 to 4 from port. */
const screenBox = (i: number): [P3, P3] => { const z = (i - 2) * 0.72; return [[280.5, y + 1.08, z - 0.33], [280.86, y + 1.52, z + 0.33]]; };
const ABOVE: P3 = [-1, 0.62, -0.12], CLOSE: P3 = [-1, 0.5, 0];

type Extra = Omit<BridgeDevice, 'id' | 'name' | 'short' | 'part' | 'where' | 'place' | 'power'> & { place?: BridgeDevice['place']; power?: Power };
const D = (part: BridgeDevice['part'], id: string, name: string, short: string, where: string, e: Extra): BridgeDevice => ({ id: `b-${id}`, name, short, part, where, place: 'room', power: 'battery', ...e });

export const BRIDGE: BridgeDevice[] = [
  D(0, 'console', 'Main console', 'Main console', 'In the middle of the bridge', { model: 'navigation_console', box: [[280.25, y, -1.9], [281.3, y + 1.95, 1.9]], from: ABOVE, machines: ['nav'], scenes: ['blackout'], screen: 'conning', seen: 'The middle screen: heading, speed, rudder, engines, depth and wind.',
    purpose: 'Brings everything that the officer needs within reach of one chair.', how: 'From left to right: radar, electronic chart, ship data, second chart, second radar. If one screen fails, the one beside it can show the same picture.',
    rule: rule('When several systems are joined in one console, the failure of one must not stop the others, and the officer must notice it at once.', 'SOLAS V, regulation 19') }),
  D(0, 'steering', 'Steering stand', 'Steering stand', 'To the right of the main console', { model: 'steering_stand', at: [280.9, y, 3.1], turn: AFT, from: ABOVE, machines: ['steer1', 'eSteer'], seen: 'The wheel only sends an order. Oil pumps at the stern move the rudder.',
    purpose: 'Steers the ship by hand.', how: 'A sensor on the wheel tells the steering gear, 270 metres further aft, how far to turn. A switch gives the rudder to the helmsman or to the autopilot.', power: 'emergency',
    rule: rule('Hand steering is tested after long use of the autopilot, and before the ship enters waters that need special care.', 'SOLAS V, regulation 24') }),
  D(0, 'autopilot', 'Autopilot', 'Autopilot', 'On the steering stand', { model: 'steering_stand', box: [[280.5, y + 1.18, 2.66], [280.95, y + 1.42, 3.07]], from: CLOSE, machines: ['steer1', 'eSteer'], scenes: ['holdCourse'], screen: 'pilot', seen: 'Top: heading. Middle: course that was set. Bottom: rudder, which really moves at the stern.', power: 'emergency',
    purpose: 'Keeps the ship on its course without a hand on the wheel.', how: 'It compares the heading from the gyro compass with the course. If they differ, it moves the rudder. As the ship starts to turn, it eases the rudder again, so that the ship does not swing too far.',
    rule: rule('In heavy traffic, in fog and in other dangerous places, it must be possible to go over to hand steering at once.', 'SOLAS V, regulation 24') }),
  D(0, 'rudder', 'Rudder indicator', 'Rudder indicator', 'On the steering stand', { model: 'steering_stand', box: [[280.68, y + 1.26, 2.93], [280.82, y + 1.6, 3.27]], from: CLOSE, machines: ['steer1'], seen: 'The needle follows the rudder itself, not the order.', power: 'emergency',
    purpose: 'Shows where the rudder really is.', how: 'A sensor sits on the rudder. If the wheel says 10° and this needle stays at 0°, the officer knows at once that the steering has failed.',
    rule: rule('The angle of the rudder and the speed of the propellers can be read from the place where the officer stands.', 'SOLAS V, regulation 19') }),
  D(0, 'telegraph', 'Engine telegraph', 'Engine telegraph', 'Beside the steering stand', { model: 'engine_telegraph', at: [280.9, y, 4.45], turn: AFT, from: ABOVE, machines: ['mainEngine', 'mainEngine2'], scenes: ['anchoring'], seen: 'Lever forward: ahead. Upright: stop. Lever back: astern.',
    purpose: 'Orders the speed of the two main engines.', how: 'The lever sends its place to the control system in the engine room, and the engine follows. The name comes from old ships, where a bell passed the order to the people below.',
    rule: rule('The bridge also has an emergency stop for the main engines, which works without the normal levers.', 'SOLAS II-1, regulation 31') }),
  D(0, 'doors', 'Watertight door panel', 'Watertight doors', 'On the wall behind the telegraph', { box: [[281.12, y + 0.94, 10.76], [281.32, y + 1.92, 11.98]], from: CLOSE, screen: 'doors', seen: 'Green: closed. Red: open. Amber: on its way. The stern is on the left.',
    purpose: 'Shows which of the 14 watertight doors are open, and closes them all from the bridge.', how: 'Oil pressure slides the doors. Each one has a store of pressure for a blackout, and handles on both sides. The bridge can close a door but never open one, because only the people beside it can see whether water stands behind it.',
    rule: rule('Watertight doors that are used at sea can be closed from the bridge and from both sides of the bulkhead. The bridge sees which are open, and an alarm sounds while a door closes.', 'SOLAS II-1, regulation 13-1') }),
  D(0, 'chair', 'Bridge chairs', 'Chairs', 'Behind the main console', { model: 'pilot_chair', at: [279.0, y, -0.95], turn: 0, from: [-1, 0.6, -0.9], power: 'none', seen: 'Eyes at the same height as when standing, so the view over the bow stays the same.',
    purpose: 'Let the officers see all screens and the sea without getting up.', how: 'They slide back on rails to make room for standing, and lock when the ship rolls.',
    rule: rule('Consoles and seats are placed so that the officer stays alert, reads the screens easily and is not distracted.', 'SOLAS V, regulation 15') }),
  D(0, 'windows', 'Bridge windows', 'Windows', 'Across the whole width of the ship', { box: [[286.4, y + 1.25, -20.4], [286.6, y + 3.05, 20.4]], from: [-1, 0.5, -0.25], power: 'none', seen: 'The hidden water ahead of the bow must be shorter than 500 metres.',
    purpose: 'Give the best view of all: the one of the human eye.', how: 'They lean out a little on many ships, so that lamps inside do not mirror in them. Wipers, washers and heating keep them clear.',
    rule: rule('From the officer’s place, the sea is hidden for no more than two ship lengths or 500 metres ahead of the bow, whichever is less.', 'SOLAS V, regulation 22') }),

  D(1, 'radar', 'Radar screens', 'Radar', CONSOLE, { model: 'navigation_console', box: screenBox(4), from: CLOSE, machines: ['nav'], scenes: ['otherShip'], screen: 'radar', seen: 'North is up. Yellow: echoes. Green triangle: a ship that sends its name.', power: 'emergency',
    purpose: 'Shows ships and land in the dark, in fog and beyond what the eye can see.', how: 'The time between a pulse and its echo gives the distance. The direction of the scanner gives the bearing. By following an echo, the radar works out how close it will pass.',
    rule: rule('Ships of 3000 gross tonnage or more carry two radars that do not depend on each other. From 10,000, a radar follows at least 20 targets by itself.', 'SOLAS V, regulation 19') }),
  D(1, 'scanners', 'Radar scanners', 'Radar scanners', 'On the mast above the bridge', { model: 'radar_scanner', box: [[277.0, TOP + 6.2, -2.2], [280.6, TOP + 11.2, 2.2]], place: 'outside', from: [-0.4, 0.25, -1], scenes: ['otherShip'], power: 'emergency', seen: 'One pulse goes out. The echo comes back a few millionths of a second later.',
    purpose: 'Send the pulses of the two radars, and catch the echoes.', how: 'They turn about 24 times a minute. One uses waves of 3 cm, for a sharp picture. The other uses 10 cm, which passes better through rain.',
    rule: rule('One radar works at 9 GHz, which is 3 cm. The second works at 3 GHz, which is 10 cm, or also at 9 GHz.', 'SOLAS V, regulation 19') }),
  D(1, 'ecdis', 'Electronic chart (ECDIS)', 'Electronic chart', CONSOLE, { model: 'navigation_console', box: screenBox(1), from: CLOSE, machines: ['nav'], scenes: ['otherShip'], screen: 'chart', seen: 'Red: the planned route. Circles: this ship. Triangle: the ship that the radar sees too.',
    purpose: 'Shows where the ship is on the chart, all the time.', how: 'It puts together the chart, the position from the satellites, the heading and the ships nearby. It warns before the ship leaves its route or enters shallow water. A second one stands beside it as the backup.',
    rule: rule('New cargo ships of 3000 gross tonnage or more on international voyages carry an electronic chart system.', 'SOLAS V, regulation 19') }),
  D(1, 'table', 'Chart table', 'Chart table', 'Behind the main console, on the left', { model: 'chart_table', at: [275.6, y, -4.4], turn: AFT, from: [-1, 0.8, -0.3], power: 'none', seen: 'The ruler carries the direction of a line over to the compass rose.',
    purpose: 'The voyage is planned here, from quay to quay.', how: 'The officer draws the route, marks dangers and checks each leg on the second screen. Paper charts lie in the drawers.',
    rule: rule('Before leaving, the whole voyage is planned with up-to-date charts and books.', 'SOLAS V, regulation 34') }),
  D(1, 'ais', 'Ship identification system (AIS)', 'AIS', 'On the desk left of the main console', { model: 'ais_unit', at: [280.95, y + 0.94, -5.3], turn: AFT, scale: 1.3, from: [-1, 0.5, -0.2], scenes: ['otherShip'], screen: 'ais', seen: 'Every ship nearby that sends its data. Small fishing boats often send nothing.',
    purpose: 'Tells other ships who this ship is, and hears who they are.', how: 'Each ship sends its name, position, course and speed by radio, up to every 2 seconds. The radar only shows that something is there. AIS says what it is.',
    rule: rule('Ships of 300 gross tonnage or more on international voyages carry an AIS.', 'SOLAS V, regulation 19') }),
  D(1, 'gps', 'Satellite receiver', 'Satellite receiver', TOPDECK, { model: 'satellite_receiver', at: [284.6, TOP, -5.5], turn: AFT, scale: 1.4, place: 'outside', from: [-0.8, 0.35, -0.7], seen: 'The distance to one satellite puts the ship on a circle. Several circles meet at one point.',
    purpose: 'Gives the position of the ship, to within a few metres.', how: 'Each satellite sends the exact time. The later the signal arrives, the further away the satellite is. With four satellites, the receiver finds the position and corrects its own clock.',
    rule: rule('Every ship carries a receiver for satellite positioning, or another means to find its position at any time.', 'SOLAS V, regulation 19') }),
  D(1, 'gyro', 'Gyro compass', 'Gyro compass', 'Behind the main console, on the right', { model: 'gyro_compass', at: [276.2, y, 3.6], turn: AFT, scale: 1.5, from: [-1, 0.6, -0.35], scenes: ['holdCourse'], seen: 'The wheel keeps its direction while the ship turns around it.',
    purpose: 'Shows true north. The radar, the chart and the autopilot all use its heading.', how: 'Two wheels spin very fast inside a floating sphere. The turning of the earth pulls their axis to true north. Steel does not disturb it. The purple lines on the floor carry the heading to each screen.',
    rule: rule('Ships of 500 gross tonnage or more have a gyro compass, or another way to find true north without magnetism.', 'SOLAS V, regulation 19') }),
  D(1, 'magnetic', 'Magnetic compass', 'Magnetic compass', TOPDECK, { model: 'magnetic_compass', at: [284.2, TOP, 0], turn: AFT, scale: 1.3, place: 'outside', power: 'none', from: [-1, 0.16, -0.9], seen: 'The needles follow the magnetism of the earth, not true north.',
    purpose: 'Shows the heading even when every wire on board is dead.', how: 'Magnets under the card line up with the earth. The steel of the ship pulls at them, so small magnets and iron balls around the bowl cancel that pull. The helmsman reads it through a tube in the roof.',
    rule: rule('Every ship has a magnetic compass that needs no power. From 150 gross tonnage, there is a spare.', 'SOLAS V, regulation 19') }),
  D(1, 'repeater', 'Compass repeater', 'Compass repeater', 'On both open wings of the bridge', { model: 'compass_repeater', at: [285.75, y, 29.8], turn: AFT, scale: 1.2, from: [-1, 0.55, -0.8], seen: 'If the direction to a ship stays the same while it comes closer, the two will meet.',
    purpose: 'Shows the heading of the gyro compass outside, where the view is free all round.', how: 'The officer looks at a ship through the sights and reads its direction on the ring. This is called taking a bearing.',
    rule: rule('If the bearing of a ship that comes closer does not clearly change, there is a risk of collision.', 'Collision regulations, rule 7') }),
  D(1, 'echo', 'Echo sounder', 'Echo sounder', 'In the bottom of the ship, near the bow', { model: 'echo_sounder', at: [330, 0.12, 0], turn: 0, scale: 5, place: 'keel', frame: [[318, -31, -6], [342, 4, 6]], from: [-0.3, 0.1, 1], power: 'emergency', scenes: ['depth'], screen: 'echo', seen: 'The seabed as the ship passes over it, with the newest echo on the right.',
    purpose: 'Measures the depth of the water under the ship.', how: 'A crystal sends a short sound down. The seabed sends it back. Sound travels 1500 metres a second in sea water, so half of the time gives the depth. The rings are slowed down here, and the device is shown larger than life.',
    rule: rule('Ships of 300 gross tonnage or more have an echo sounder, or another electronic way to measure the depth.', 'SOLAS V, regulation 19') }),
  D(1, 'log', 'Speed log', 'Speed log', 'In the bottom of the ship, behind the echo sounder', { model: 'speed_log', at: [322, 0.12, 0], turn: 0, scale: 3, place: 'keel', frame: [[314, -8, -3], [330, 4, 3]], from: [-0.3, 0.1, 1], power: 'emergency', scenes: ['depth'], seen: 'The echo from ahead is higher in tone, and the one from behind is lower.',
    purpose: 'Measures how fast the ship moves through the water.', how: 'Two beams of sound go forwards and backwards. The water sends them back with a changed tone, like the siren of a car that passes. The difference gives the speed. It is shown larger than life.',
    rule: rule('Ships of 300 gross tonnage or more measure speed through the water. From 50,000, they also measure speed over the ground, ahead and sideways.', 'SOLAS V, regulation 19') }),

  D(2, 'watch', 'Watch alarm', 'Watch alarm', 'On the desk left of the main console', { model: 'watch_alarm', at: [280.95, y + 0.94, -6.6], turn: AFT, scale: 1.4, from: [-1, 0.5, -0.2], seen: 'Light, then a sound on the bridge, then in the cabins. One touch starts the time again.',
    purpose: 'Makes sure that the officer on watch is awake and well.', how: 'It wants a sign of life every 3 to 12 minutes. If nobody answers the light, it sounds on the bridge after 15 seconds. After 15 more, it wakes another officer. Later it calls the rest of the crew.',
    rule: rule('The watch alarm is switched on whenever the ship is under way at sea.', 'SOLAS V, regulation 19') }),
  D(2, 'vdr', 'Voyage recorder', 'Voyage recorder', TOPDECK, { model: 'voyage_recorder', at: [274.2, TOP, -8.5], turn: AFT, scale: 1.8, place: 'outside', from: [-1, 0.5, -0.5], seen: 'The same data is kept in three places. One of them floats free if the ship sinks.',
    purpose: 'Keeps the last hours of the voyage, to find out why an accident happened.', how: 'It records the voices on the bridge, the radio, the radar picture, position, speed, rudder and alarms. Without ship power, it still records the voices for 2 hours from its own battery.',
    rule: rule('Cargo ships of 3000 gross tonnage or more carry a voyage recorder. The capsules keep at least the last 48 hours.', 'SOLAS V, regulation 20 and resolution MSC.333(90)') }),
  D(2, 'lights', 'Navigation lights', 'Navigation lights', 'On both masts, the bridge wings and the stern', { model: 'navigation_light', at: [277.75, TOP + 13.7, 0], turn: AHEAD, scale: 1.6, place: 'outside', frame: [[0, 20, -75], [440, 84, 75]], from: [-0.75, 0.8, -0.7], power: 'emergency', scenes: ['anchoring'], seen: 'Seen from above. The colours tell others which side they are looking at.',
    purpose: 'Show other ships at night where this ship is and which way it is going.', how: 'Red shines to port and green to starboard. Two white lights stand one behind the other: the forward one is lower. From the stern, only one white light is seen. At anchor, all of these go out and white lights that shine all round take over.',
    rule: rule('The lights are on from sunset to sunrise, and in fog. On ships of 50 metres or more, the mast lights are seen from 6 miles away.', 'Collision regulations, rules 20 and 22') }),
  D(2, 'search', 'Searchlight', 'Searchlight', 'On both open wings of the bridge', { model: 'searchlight', at: [282.4, y, 29.7], turn: AHEAD, scale: 1.2, from: [-0.8, 0.45, -0.7], power: 'main', seen: 'The mirror turns the light of a small lamp into one straight beam.',
    purpose: 'Finds a buoy, a boat or a person in the water at night.', how: 'Motors turn and tilt it from inside. It is not used near other ships, because it would blind the people there.',
    rule: rule('To warn another ship, a searchlight may be pointed at the danger, but not in a way that disturbs others.', 'Collision regulations, rule 36') }),
  D(2, 'horn', 'Whistle (horn)', 'Whistle', 'On the mast above the bridge', { model: 'ship_horn', at: [277.75, TOP + 7.2, 1], turn: AHEAD, scale: 1.4, place: 'outside', from: [0.8, 0.25, 1], power: 'emergency', seen: 'Short blasts say what the ship is doing. In fog, one long blast every 2 minutes says: I am here.',
    purpose: 'Warns other ships and says what this ship is going to do.', how: 'Compressed air makes a steel plate swing. The longer the ship, the deeper its voice: this one sounds between 70 and 200 Hz. The rings show the sound, which is switched off here.',
    rule: rule('One short blast: I turn to starboard. Two: to port. Three: my engines run astern. A ship of 200 metres or more is heard 2 miles away.', 'Collision regulations, rules 33 and 34') }),
  D(2, 'wind', 'Wind sensor', 'Wind sensor', 'At the top of the mast', { model: 'wind_sensor', at: [277.3, TOP + 15, 0], turn: 0, scale: 2.2, place: 'outside', from: [0.6, 0.3, 1], power: 'emergency', seen: 'The sensor feels the true wind and the wind of sailing together. The computer takes them apart.',
    purpose: 'Measures how strong the wind is, and where it comes from.', how: 'The cups turn faster in stronger wind, and the vane points into it. The high wall of containers catches the wind like a sail, so the officer must know it before coming alongside.',
    rule: rule('Wind speed and direction are among the data that the voyage recorder keeps, if the ship has a sensor.', 'Resolution MSC.333(90)') }),

  D(3, 'battery', 'Battery supply', 'Battery supply', 'Behind the main console, on the right', { model: 'battery_24v', box: [[276.2, y, 7.0], [277.4, y + 1.6, 9.0]], from: [-1, 0.6, -0.3], machines: ['eRadio', 'eBus'], scenes: ['blackout'], seen: 'Green: works now. Grey: dark. Start the blackout scene to see it change.',
    purpose: 'Keeps the most important screens alive in a blackout, without a gap.', how: 'The chart, the compass, the position, AIS and the watch alarm run on it. The radars, the lights and the whistle need more power. They come back with the emergency generator, within 45 seconds.',
    rule: rule('The emergency supply feeds the navigation equipment, the lights and the whistle for 18 hours on a cargo ship.', 'SOLAS II-1, regulation 43') }),
  D(3, 'network', 'Network cabinet', 'Network cabinet', 'Behind the main console, on the right', { model: 'network_cabinet', at: [275.8, y, 11.4], turn: AFT, from: [-1, 0.55, -0.4], machines: ['NET-1'], seen: 'Two separate networks. If one cable breaks, the other still carries everything.',
    purpose: 'Passes the data of every sensor on to every screen.', how: 'Position, heading, speed and depth come in on one side and go out to all screens on the other. Firewalls keep it apart from the internet of the crew.',
    rule: rule('Safety management on board also covers attacks on computers.', 'Resolution MSC.428(98)') }),
  ...RADIO
];
export const bridgeById: Record<string, BridgeDevice | undefined> = Object.fromEntries(BRIDGE.map((d) => [d.id, d]));
export const bridgeOf = (machine: string) => BRIDGE.filter((d) => d.machines?.includes(machine));

/** Which devices work: some run on the battery, some wait for the emergency generator. */
export function bridgePower(state: SimState, live: Set<string>) {
  const main = live.has('consumerB') && !!state.closed.navFeed, ac = main || live.has('txEm') && !!state.closed.navEmFeed, battery = live.has('nav');
  const has = (p: Power) => p === 'none' || (p === 'battery' ? battery : p === 'emergency' ? ac : main);
  return { battery, ac, main, works: (id: string) => has(bridgeById[id]!.power) };
}

const RAD = Math.PI / 180, MILE = 1852, KNOT = 0.5144;
export const turnTo = (a: number) => ((a + 180) % 360 + 360) % 360 - 180;
export const round360 = (a: number) => (a % 360 + 360) % 360;
/** Something the radar sees, in metres ahead and to starboard of the ship when it holds its first course. */
export interface Contact { kind: 'boat' | 'land' | 'ship'; x: number; z: number; size: number; id: number }
const COURSE = 275, HARD_OVER = 35, OTHER = { name: 'CORAL STAR', kn: 14 };

/** The ship as the bridge sees it. Steps with the rest of the simulation. */
export class BridgeSystem {
  /** True course that the ship starts on; the sea around it is drawn for this one. */
  readonly base = COURSE;
  heading = COURSE; course = COURSE; rate = 0; rudder = 0;
  lights: 'sail' | 'anchor' = 'sail';
  /** How much of the anchor chain is out, 0 to 1, and whether it is on its way down. */
  chain = 0; anchor = false;
  /** Shows the lights at dusk, whatever is open. */
  dusk = false;
  time = 0; kn = 0; port = false;
  /** Depth of the water in metres. */
  depth = 42;
  readonly trueWind = { from: 320, kn: 14 };
  /** The other ship: too far away to be seen through the haze, but not for the radar. */
  readonly other = { ...OTHER, x: 0, z: 0 };
  constructor() { this.reset(); }
  reset() { this.course = COURSE; this.lights = 'sail'; this.chain = 0; this.anchor = this.dusk = false; this.meet(); }
  /** Put the other ship ahead, on the opposite course and well to port. */
  meet() { this.other.x = 5 * MILE; this.other.z = -3 * MILE; }

  step(dt: number, kn: number, steering: boolean, port: boolean) {
    this.time += dt; this.kn = kn; this.port = port; const t = this.time;
    this.depth = port ? 23 : 42 + 5 * Math.sin(t * 0.045) + 1.6 * Math.sin(t * 0.17);
    this.chain = Math.max(0, Math.min(1, this.chain + (this.anchor ? dt / 9 : -dt / 3)));
    const away = turnTo(this.heading - this.course), wanted = port || kn < 1 ? 0 : Math.max(-HARD_OVER, Math.min(HARD_OVER, -(3 * away + 11 * this.rate)));
    if (steering) this.rudder += Math.max(-2.3 * dt, Math.min(2.3 * dt, wanted - this.rudder)); // from side to side in 28 seconds
    const push = port ? 0 : 0.035 * Math.sin(t * 0.5) + 0.03 * Math.sin(t * 0.21 + 1), way = Math.min(1.2, kn / 18);
    this.rate += ((0.06 * this.rudder * way - this.rate) / 4 + push * way * 0.35) * dt; if (port) { this.rate = 0; this.heading = this.course; }
    this.heading = round360(this.heading + this.rate * dt);
    // Closing at the speed of both ships; when it is gone, another one comes
    this.other.x -= (kn + this.other.kn) * KNOT * dt; if (this.other.x < -5.4 * MILE) this.meet();
  }
  /** Angle in radians from the first course to the heading, clockwise from above. */
  get yaw() { return turnTo(this.heading - this.base) * RAD; }
  /** The wind as it is felt on board: angle from the bow in degrees, and knots. */
  get wind() {
    const a = (this.trueWind.from - this.heading) * RAD, x = this.trueWind.kn * Math.cos(a) + this.kn, z = this.trueWind.kn * Math.sin(a);
    return { angle: Math.atan2(z, x) / RAD, kn: Math.hypot(x, z) };
  }
  get underKeel() { return this.depth - 15.5; }
  /** Distance, true bearing, and the closest that a target will come (all in miles and minutes). */
  seen(c: { x: number; z: number }, vx = 0, vz = 0) {
    const range = Math.hypot(c.x, c.z) / MILE, bearing = round360(Math.atan2(c.z, c.x) / RAD + this.base), v = vx * vx + vz * vz, t = v > 0.01 ? Math.max(0, -(c.x * vx + c.z * vz) / v) : 0;
    return { range, bearing, cpa: Math.hypot(c.x + vx * t, c.z + vz * t) / MILE, minutes: t / 60 };
  }
  get otherSeen() { return this.seen(this.other, -(this.kn + this.other.kn) * KNOT); }
}
export const bridge = new BridgeSystem();
/** Everything the screens draw. */
export interface BridgeData { contacts: Contact[]; land: { outer: number[]; holes: number[][] }[] | null; rpm: [number, number]; works: (id: string) => boolean }
