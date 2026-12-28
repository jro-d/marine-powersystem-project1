// Radio to the outside world, and telephones, loudspeakers and alarms inside the ship. They are part of the bridge view (see bridge.ts).
// Rules were checked against published texts of SOLAS chapters II-1, II-2 and III, the LSA Code, and the American rules that carry SOLAS chapter IV.
import type { BridgeDevice } from './bridge';
import type { P3 } from './instruments';

const y = 65.3, TOP = 69.2, AFT = 3;
type Extra = Omit<BridgeDevice, 'id' | 'name' | 'short' | 'part' | 'where' | 'place' | 'power' | 'rule'> & { place?: BridgeDevice['place']; power?: BridgeDevice['power']; rule: [string, string] };
const D = (part: BridgeDevice['part'], id: string, name: string, short: string, where: string, { rule: [text, code], ...e }: Extra): BridgeDevice => ({ id: `b-${id}`, name, short, part, where, place: 'room', power: 'battery', ...e, rule: { text, code } });
const DESK: P3 = [-1, 0.7, -0.15], WALL: P3 = [-1, 0.35, -0.35], AT_STATION = 'On the radio station', LEFT = 'On the bridge, left of the radio station', RIGHT = 'On the bridge, right of the engine telegraph';
/** The floor of the engine room and of the steering gear room, and the deck at the bow. */
export const ENGINE_FLOOR = 2.3, STEERING_FLOOR = 18.1;
const ENGINE = 'In the engine room, between the two main engines', board = 104.6;

export const RADIO: BridgeDevice[] = [
  D(4, 'radio', 'Radio station', 'Radio station', 'On the bridge, left of the main console', { model: 'radio_console', at: [280.9, y, -10], turn: AFT, scale: 1.35, from: DESK, machines: ['eRadio'], scenes: ['distress'], seen: 'When the ship loses power, the battery takes over without a gap.',
    purpose: 'The desk from which the ship speaks to the world, and calls for help.', how: 'The main supply feeds the radios and charges the battery. If the main supply fails, the emergency generator takes over. If that fails too, the battery still feeds them.',
    rule: ['Someone with a radio operator’s certificate is chosen before the voyage to be in charge of the radio in an emergency.', 'SOLAS IV, regulation 16'] }),
  D(4, 'vhf', 'VHF radio', 'VHF radio', `${AT_STATION}, and a second one on the right of the bridge`, { model: 'vhf_radio', at: [280.83, y + 1.12, -10.93], turn: AFT, scale: 1.15, from: DESK, seen: 'These waves go straight on, so they end a little beyond the horizon.',
    purpose: 'Speaks with ships, ports and pilots nearby, up to about 30 miles away.', how: 'Channel 16 is for calling and for distress. Channel 13 is for ships that meet. A receiver listens to channel 70 all the time and rings when a digital distress call arrives.',
    rule: ['Every ship can send and hear digital calls on channel 70, and speak on channels 6, 13 and 16.', 'SOLAS IV, regulation 7'] }),
  D(4, 'mfhf', 'MF/HF radio', 'MF/HF radio', AT_STATION, { model: 'mfhf_radio', at: [280.83, y + 1.12, -10.4], turn: AFT, scale: 1.15, from: DESK, seen: 'A layer high in the air sends the waves back down, far beyond the horizon.',
    purpose: 'Reaches coasts and ships thousands of miles away without a satellite.', how: 'Its waves are long. Some follow the curve of the sea, others bounce off the upper air. The best frequency changes between day and night.',
    rule: ['At sea, a ship with this radio listens for distress calls on 2187.5 kHz all the time.', 'SOLAS IV, regulation 12'] }),
  D(4, 'satcom', 'Satellite terminal', 'Satellite terminal', AT_STATION, { model: 'satellite_terminal', at: [280.83, y + 1.12, -9.55], turn: AFT, scale: 1.15, from: DESK, scenes: ['distress'], seen: 'Up to the satellite, down to a station on land, and on to the rescue centre.',
    purpose: 'Sends messages, calls and distress alerts from almost anywhere at sea.', how: 'The satellite stands 36,000 km above the equator and turns with the earth, so it always stays at the same place in the sky. One held button sends the name, position and time of the ship.',
    rule: ['Far from land, in the area that satellites cover but coast stations do not, a ship carries a satellite station. This is called sea area A3.', 'SOLAS IV, regulation 10'] }),
  D(4, 'navtex', 'NAVTEX receiver', 'NAVTEX receiver', AT_STATION, { model: 'navtex_receiver', at: [280.83, y + 1.12, -9.07], turn: AFT, scale: 1.15, from: DESK, seen: 'Each coast station has its own time to send, so they do not disturb each other.',
    purpose: 'Brings storm, ice and safety warnings to the ship as text.', how: 'It listens on 518 kHz without anyone touching it. It hears stations up to a few hundred miles away. Further out, the satellite terminal brings the same kind of warnings.',
    rule: ['Every ship can receive safety messages for the whole of its voyage.', 'SOLAS IV, regulation 7'] }),
  D(5, 'aerials', 'Radio aerials', 'Aerials', 'On the deck above the bridge', { model: 'radio_aerials', at: [281.5, TOP, 11], turn: AFT, scale: 1.5, place: 'outside', from: [-1, 0.25, -0.5], scenes: ['distress'], seen: 'The longer the wave, the longer the aerial.',
    purpose: 'Send and catch the waves of all the radios.', how: 'The long whip serves MF and HF. The short rod serves VHF. Inside the white dome, a small dish follows the satellite while the ship rolls. The dome is cut open here.',
    rule: ['A ship can send a distress alert to the shore in at least two separate ways that do not depend on each other.', 'SOLAS IV, regulation 4'] }),
  D(5, 'epirb', 'Emergency beacon (EPIRB)', 'Emergency beacon', 'On the deck above the bridge', { model: 'emergency_beacon', at: [275.2, TOP + 0.9, 8.2], turn: AFT, scale: 2, place: 'outside', power: 'none', from: [-1, 0.35, -0.7], scenes: ['distress'], seen: 'The water frees the beacon. It rises, and starts to send by itself.',
    purpose: 'Calls for help even when the ship has already sunk.', how: 'At a depth of about 4 metres, the pressure of the water opens the box. The beacon floats up, and sea water switches it on. It sends to satellites for 48 hours. A second signal leads helicopters and ships to the place.',
    rule: ['The beacon floats free when the ship sinks, and starts by itself. One person can also carry it into a lifeboat.', 'SOLAS IV, regulation 7'] }),
  D(5, 'sart', 'Radar transponder (SART)', 'Radar transponder', `${LEFT}. A second one is on the other side`, { model: 'radar_transponder', at: [281.14, y + 1.25, -13.0], turn: AFT, scale: 1.6, power: 'none', from: WALL, seen: 'Twelve dots in a line. The nearest one shows where the lifeboat is.',
    purpose: 'Shows a lifeboat on the radar of a ship that is searching.', how: 'It is taken into the lifeboat and switched on. When the radar of a ship touches it, it answers with 12 quick pulses. Close by, the dots grow into circles.',
    rule: ['A cargo ship of 500 gross tonnage or more has one on each side, ready to be taken into a lifeboat.', 'SOLAS IV, rules since 2024'] }),
  D(5, 'survival', 'Survival craft radios', 'Lifeboat radios', LEFT, { model: 'survival_radio', at: [281.12, y + 1.3, -13.9], turn: AFT, scale: 1.5, power: 'none', from: WALL, seen: 'From boat to boat, and from boat to ship.',
    purpose: 'Let the people in the lifeboats speak with each other and with their rescuers.', how: 'They are waterproof and float or carry a line. A sealed battery is kept only for an emergency. Channel 16 joins them to every ship and helicopter.',
    rule: ['A cargo ship of 500 gross tonnage or more carries at least three of them.', 'SOLAS IV, rules since 2024'] }),

  D(6, 'phone', 'Ship telephone', 'Telephone', ENGINE, { model: 'ship_telephone', at: [board - 0.14, ENGINE_FLOOR + 1.25, 0.1], turn: AFT, scale: 1.5, place: 'inside', from: WALL, scenes: ['calls'], seen: 'The exchange joins the two telephones, and leaves all the others free.',
    purpose: 'Joins every room on board: bridge, engine room, cabins and offices.', how: 'The number goes to the exchange, which rings the right telephone. In the engine room, a flashing lamp shows the call, because nobody hears a bell beside a running engine.',
    rule: ['Orders can pass from the bridge to the engine control in at least two separate ways. One of them is the engine telegraph.', 'SOLAS II-1, regulation 37'] }),
  D(6, 'exchange', 'Telephone exchange', 'Telephone exchange', 'One deck below the bridge', { model: 'telephone_exchange', at: [275.9, 61.3 + 0.75, -4.4], turn: AFT, scale: 1.25, place: 'inside', from: WALL, scenes: ['calls'], seen: 'One pair of wires for each telephone. The exchange joins the pairs.',
    purpose: 'Joins the telephones to each other, to the loudspeakers and to the satellite.', how: 'Every telephone has its own pair of wires, which ends here. When someone dials, the exchange joins two pairs. Its own batteries carry it through a blackout.',
    rule: ['The emergency supply feeds the telephones and alarms that are needed in an emergency for 18 hours on a cargo ship.', 'SOLAS II-1, regulation 43'] }),
  D(6, 'voice', 'Sound-powered telephone', 'Sound-powered phone', 'In the steering gear room. A second one is on the bridge', { model: 'sound_powered_phone', at: [15.86, STEERING_FLOOR + 1.25, 0], turn: AFT, scale: 1.5, place: 'inside', power: 'none', from: WALL, machines: ['steer1', 'eSteer'], scenes: ['calls'], seen: 'The voice moves a plate and a coil. At the other end, the same current moves a plate again.',
    purpose: 'Carries a voice when every wire with power on board is dead.', how: 'The voice itself makes a very small current, and two wires carry it straight to the other end. A crank rings the bell. If the steering fails on the bridge, the officer gives rudder orders through this telephone.',
    rule: ['The bridge and the steering gear room can speak with each other.', 'SOLAS II-1, regulation 29'] }),
  D(6, 'talkback', 'Talkback station', 'Talkback', 'At the bow, beside the winches. A second one is on the bridge', { model: 'talkback_station', at: [371.5, 37.1 + 0.55, 5], turn: AFT, scale: 1.7, place: 'outside', power: 'emergency', from: [-1, 0.3, -0.6], scenes: ['calls'], seen: 'The horn speaks, and then it listens.',
    purpose: 'Lets the bridge speak with the crew at the ropes and the anchor.', how: 'The bridge presses a button to speak. When it lets go, the horn at the bow becomes a microphone. The crew answers from where they stand, with both hands free.',
    rule: ['In an emergency, the control stations, the meeting places and the lifeboat places can speak with each other in both directions.', 'SOLAS III, regulation 6'] }),
  D(6, 'uhf', 'UHF handheld radios', 'Handheld radios', RIGHT, { model: 'uhf_radio', at: [281.0, y + 1.32, 8.55], turn: AFT, scale: 1.5, from: WALL, seen: 'Short waves find their way through doors and stairs, and bounce off steel.',
    purpose: 'The crew carries them at work, on watch and in a fire.', how: 'Everyone on the same channel hears the same words, so people say who they are and who they call. Repeaters below deck pass the waves on where steel stops them.',
    rule: ['Each fire party has at least two handheld radios that cannot light gas.', 'SOLAS II-2, regulation 10'] }),
  D(7, 'alarm', 'General alarm panel', 'General alarm', RIGHT, { model: 'general_alarm_panel', at: [281.18, y + 1.3, 6.7], turn: AFT, scale: 1.4, from: WALL, scenes: ['alarm'], seen: 'Seven short blasts and one long. Everyone goes to their meeting place.',
    purpose: 'Wakes and gathers everyone on board with one button.', how: 'The panel starts the bells, the loudspeakers, the light columns and the whistle together. The alarm goes on until someone stops it by hand, or while a message is spoken.',
    rule: ['The general alarm is seven or more short blasts and then one long blast. It is started from the bridge, and from other important places.', 'LSA Code, section 7.2'] }),
  D(7, 'rack', 'Announcement and alarm rack', 'Announcement rack', 'One deck below the bridge', { model: 'announcement_rack', at: [276, 61.3, -2.6], turn: AFT, scale: 1.1, place: 'inside', from: WALL, machines: ['eBus'], scenes: ['alarm'], seen: 'Every second loudspeaker hangs on the other line. If one line burns, each room still has sound.',
    purpose: 'Makes a voice or an alarm tone strong enough for every deck.', how: 'It has two of everything: tone makers, amplifiers and lines. A spoken message stops the alarm for a moment, and both come before music.',
    rule: ['The alarm runs from the main supply and from the emergency supply.', 'LSA Code, section 7.2'] }),
  D(7, 'speaker', 'Loudspeakers', 'Loudspeakers', ENGINE, { model: 'loudspeaker', at: [board - 0.22, ENGINE_FLOOR + 1.9, -1.0], turn: AFT, scale: 1.1, place: 'inside', from: WALL, scenes: ['alarm'], seen: 'The current moves the coil. The coil moves the plate, and the plate moves the air.',
    purpose: 'Bring messages and alarms to every place where people work or rest.', how: 'Horns serve the decks and the engine room. Small boxes serve cabins and corridors. Turning down the volume in a cabin does not turn down an alarm.',
    rule: ['Messages reach all places where the crew normally is, and the meeting places. Inside, they have at least 75 decibels, and outside 80.', 'LSA Code, section 7.2'] }),
  D(7, 'bell', 'Alarm bells', 'Alarm bells', ENGINE, { model: 'alarm_bell', at: [board - 0.15, ENGINE_FLOOR + 1.35, 0.95], turn: AFT, scale: 1.5, place: 'inside', from: WALL, scenes: ['alarm'], seen: 'Each stroke opens the contact, and the spring closes it again.',
    purpose: 'Ring the alarm in corridors, workshops and cabins.', how: 'A magnet pulls the hammer against the gong. That opens a contact, the magnet lets go, and a spring brings the hammer back. This happens many times a second.',
    rule: ['The alarm has at least 80 decibels, and 10 more than the noise around it. At the pillow in a cabin, it has at least 75.', 'LSA Code, section 7.2'] }),
  D(7, 'column', 'Light column', 'Light column', ENGINE, { model: 'light_column', at: [board - 0.2, ENGINE_FLOOR + 2.35, 0.1], turn: AFT, scale: 1.6, place: 'inside', power: 'emergency', from: WALL, scenes: ['alarm', 'calls'], seen: 'Red: general alarm or fire. Yellow: engine alarm. Green: all is well. Blue: telephone.',
    purpose: 'Shows an alarm to people who wear ear protection.', how: 'Each colour has its own meaning and its own way of flashing. The crew sees it from every side of the engine, and reads the rest in the control room.',
    rule: ['An alarm must be 10 decibels louder than the noise around it. Beside a running engine this is hard, so light helps.', 'LSA Code, section 7.2'] })
];

/** The ways along which calls travel, in metres. */
const EXCHANGE: P3 = [276, 62.4, -4.4], PASSAGE = 31;
export const WAYS: Record<'phone' | 'voice' | 'talk', P3[]> = {
  phone: [[281.2, 66.6, 7.7], [281.2, 62.4, 7.7], [276, 62.4, 7.7], EXCHANGE, [276, PASSAGE, -4.4], [board, PASSAGE, -4.4], [board, PASSAGE, 0.1], [board, ENGINE_FLOOR + 1.6, 0.1]],
  voice: [[281.2, 66.6, 9.6], [274, 66.6, 9.6], [274, PASSAGE - 1.5, 9.6], [15.9, PASSAGE - 1.5, 9.6], [15.9, PASSAGE - 1.5, 0], [15.9, STEERING_FLOOR + 1.6, 0]],
  talk: [[281.2, 66.6, 7.2], [284.5, 66.6, 7.2], [284.5, 34.6, 7.2], [371.5, 34.6, 7.2], [371.5, 34.6, 5], [371.5, 38.4, 5]]
};
/** The satellite and the station on land: far too close and far too large, so that they fit in one picture. */
export const SATELLITE: P3 = [215, 300, -150], STATION: P3 = [90, 15.5, -270];
/** Pictures of a scene that are larger than one device: what they hold, and where the camera looks from. */
export const LOOKS: Record<string, { box: [P3, P3]; from: P3 }> = {
  'distress-way': { box: [[40, 10, -270], [390, 300, 30]], from: [0.35, 0.22, 1] },
  'call-way': { box: [[90, 0, -14], [292, 72, 14]], from: [-0.3, 0.3, 1] },
  'voice-way': { box: [[5, 10, -14], [292, 72, 14]], from: [-0.3, 0.3, 1] },
  'talk-way': { box: [[270, 28, -12], [384, 74, 14]], from: [0.45, 0.35, 1] },
  'whole-alarm': { box: [[5, 0, -24], [395, 80, 24]], from: [-0.35, 0.35, 1] }
};

export type Distress = '' | 'satellite' | 'beacon' | 'answer';
export type Call = '' | keyof typeof WAYS;
const CALLS: Record<string, Call> = { 'b-phone': 'phone', 'b-exchange': 'phone', 'b-voice': 'voice', 'b-talkback': 'talk' }, ALARMS = new Set(['b-alarm', 'b-rack', 'b-speaker', 'b-bell', 'b-column']);
/** One round of the general alarm: seven short blasts, one long one and a pause, in seconds. */
const SHORT = 0.6, ROUND = 14 * SHORT + 3.4 + 1.8;
/** What is being sent on board and from the ship. A scene sets it; otherwise it follows the device that is open. */
export class RadioSystem {
  distress: Distress = ''; call: Call = ''; alarm = false;
  /** A scene decides by itself, also that nothing is sent. */
  staged = false;
  /** Clock of the ship, and the moment the alarm started, in seconds. */
  time = 0; private began = 0;
  reset() { this.distress = this.call = ''; this.alarm = this.staged = false; }
  stage(what: { distress?: Distress; call?: Call; alarm?: boolean } = {}) { this.staged = true; if (what.alarm && !this.alarm) this.began = this.time; this.distress = what.distress ?? ''; this.call = what.call ?? ''; this.alarm = what.alarm ?? false; }
  /** The hull has to be seen through for something inside it. */
  get inside() { return this.staged && (!!this.call && this.call !== 'talk' || this.alarm); }
  now(selected: string): { distress: Distress; call: Call; alarm: boolean } {
    if (this.staged) return this;
    return { distress: selected === 'b-epirb' ? 'beacon' : selected === 'b-satcom' ? 'satellite' : '', call: CALLS[selected] ?? '', alarm: ALARMS.has(selected) };
  }
  /** Which blast sounds now: 1 to 7 short, 8 long, 0 none. */
  get blast() { const u = (this.time - this.began) % ROUND, n = Math.floor(u / (2 * SHORT)); return n < 7 ? (u % (2 * SHORT) < SHORT ? n + 1 : 0) : u < 14 * SHORT + 3.4 ? 8 : 0; }
}
export const radio = new RadioSystem();
