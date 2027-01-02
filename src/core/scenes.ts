// Short events that play by themselves, with a caption for each step. The simulation runs as usual underneath: a caption
// waits until what it describes has happened.
import type { SimState } from './network';
import { simEngine as sim } from './sim-engine';
import type { GroupId, ModeId } from './groups';
import { hvShow } from './hv';
import { bridge, turnTo } from './bridge';
import { radio } from './radio';
import { CREW, drill } from './drill';
import { portShow, type WorkView } from './port-work';
import type { OpenLevel } from './rooms';

interface Step {
  text: string | ((s: SimState) => string);
  /** What happens as the caption appears. */
  run?: (s: SimState) => void;
  /** Shortest time on screen, in seconds; long enough to read by default. */
  hold?: number;
  /** The next caption waits for this. */
  until?: (s: SimState) => boolean;
  /** The group of machines the camera shows. */
  show?: GroupId | 'ship';
  /** Machines, or things on the quay, that the camera shows instead. */
  look?: string[];
  /** The container on its way through the port, which the camera follows. */
  watch?: WorkView;
  /** An instrument, a stop on its cable, or a high-voltage exhibit that is opened. Empty closes it. */
  signal?: string;
  /** The cargo hold that is opened. 0 closes it. */
  cargo?: number;
  /** The deck that is lifted open. 'out': the ship as it is, from outside. Empty closes it. */
  level?: OpenLevel | 'out' | '';
}
export interface Scene { id: string; name: string; about: string; /** Null: the whole ship from outside. */ mode: ModeId | null; berth?: 'port'; steps: Step[] }

const stage = (n: number) => () => sim.waterfall.currentStageIndex >= n || sim.waterfall.completed;
const kw = (v: number) => Math.round(v).toLocaleString('en-US');

export const SCENES: Scene[] = [
  { id: 'shorePower', name: 'Connecting shore power', about: 'In port, the ship plugs in and its engines stop.', mode: 'power', berth: 'port', steps: [
    { text: 'The ship lies alongside. Two of its diesel generators still run to supply it.', show: 'ship' },
    { text: 'The port’s own supply arrives underground at 12 kV. The substation lowers it to 6.6 kV.', look: ['portSub'] },
    { text: 'Long Beach runs at 60 Hz, the same as the ship. In a 50 Hz port, a frequency converter would come next.', look: ['portSub', 'portGrid'] },
    { text: 'From there, the supply runs in a trench under the quay to a socket at the edge.', look: ['portSub', 'quaySocket'] },
    { text: 'The crew lowers two cables from the ship and plugs them in.', run: (s) => { s.running.shore = true; }, look: ['shoreCables', 'quaySocket', 'shore'] },
    { text: 'The ship matches its voltage and frequency to the shore, and then its shore breaker closes.', run: (s) => { sim.requestHandover('shore', s); }, until: (s) => !!s.closed.shoreBreaker, look: ['shore', 'busA'] },
    { text: () => `The diesel generators have stopped. The shore now supplies ${kw(sim.buses.busA.kw + sim.buses.busB.kw)} kW to the main boards.`, show: 'boards' },
    { text: 'No engine is running, so there is no smoke or noise in the port. Sailors call this cold ironing.', show: 'ship' }
  ] },
  { id: 'container', name: 'Unloading a container', about: 'Follow one container from the ship to its stack in the yard.', mode: null, berth: 'port', steps: [
    { text: 'Three cranes unload the ship. Each has its own trucks, its own road and its own stack in the yard.', run: () => { portShow.reset(); }, show: 'ship' },
    { text: 'The driver sits in the cabin under the boom, about 50 metres up, and looks straight down through a glass floor.', run: () => { portShow.wanted = true; }, until: () => !!portShow.load, watch: 'crane' },
    { text: 'The yellow frame is the spreader. It grips the container by its four top corners and lifts it off.', until: () => portShow.load!.holder !== 'ship' && portShow.load!.h > portShow.load!.ship.h + 2, watch: 'container' },
    { text: 'The trolley carries it over the side at up to 4 metres a second, and the ropes let it down to the quay.', until: () => portShow.load!.z < -30 && portShow.load!.h < 9, watch: 'down' },
    { text: 'It stops just above the ground. Two dock workers take out the twist locks that held it to the container below.', until: () => portShow.load!.holder === 'truck' || portShow.load!.z < -51, watch: 'locks' },
    { text: 'A truck is waiting in its lane. The crane sets the container down on the trailer.', until: () => portShow.load!.holder === 'truck' && (portShow.truck?.drive.v ?? 0) > 2, watch: 'truck' },
    { text: 'The truck drives to the yard, here four times faster than real. The trucks behind it keep their distance.', run: () => { portShow.rate = 4; }, until: () => portShow.load!.holder !== 'truck' || portShow.truck?.stands === 'yard', watch: 'truck' },
    { text: 'A yard crane on rubber wheels lifts the container off and sets it on the stack, here twice as fast as real.', run: () => { portShow.rate = 2; }, until: () => portShow.load!.holder === 'yard', watch: 'yard' },
    { text: 'The empty truck drives back, here twice as fast as real, and joins the line at the ship. One crane moves about 30 containers an hour.', run: () => { portShow.rate = 2; }, hold: 14, watch: 'back' },
    { text: 'When the bays are empty, the work turns round, and the same containers are loaded again.', run: () => { portShow.rate = 1; }, show: 'ship' }
  ] },
  { id: 'blackout', name: 'Blackout and recovery', about: 'Every generator stops. Watch the ship bring its power back in stages.', mode: 'power', steps: [
    { text: 'The ship is at sea. Two shaft generators and one diesel generator share the load.', show: 'ship' },
    { text: 'This is the navigation bridge. The radars, the chart, the compass and the autopilot all have power.', signal: 'b-console', look: ['b-console', 'b-steering'] },
    { text: 'All generators trip. Both radars and the autopilot go dark. A battery keeps the chart, the compass and the position alive.', run: (s) => { sim.triggerBlackout(s); sim.setWaterfallTimeScale(1.4); }, until: (s) => !!s.closed.egBreaker },
    { text: 'The emergency generator started by itself. The radars and the autopilot are back.', look: ['b-console', 'b-steering'], until: (s) => !!s.closed.navEmFeed || !!s.closed.navFeed },
    { text: 'It also feeds steering, emergency lights and radios.', signal: '', show: 'emergency' },
    { text: 'The main engines have lost their oil, water and fuel pumps, so they shut down.', until: (s) => !s.running.mainEngine, show: 'propulsion' },
    { text: 'Recovery begins. The power management system first makes sure the emergency board is healthy.', run: (s) => { sim.startPmsRecovery(s, 0); }, until: stage(1), show: 'emergency' },
    { text: 'Diesel generators 1 and 2 are back on the main board. The oil, water and fuel pumps restart.', until: stage(2), show: 'generation' },
    { text: 'The 220 V boards return, with the normal bridge supply and the cabin lights.', until: stage(3), show: 'accommodation' },
    { text: 'The engine room fan, purifiers and boiler restart. Then both main engines turn again.', until: stage(4), show: 'propulsion' },
    { text: 'The refrigerated containers, air conditioning and galley come last because they are large and can wait.', until: () => sim.waterfall.completed, show: 'reefers' },
    { text: 'Power is restored. Loads returned in stages, so the generators were never overloaded.', show: 'ship' }
  ] },
  { id: 'shortCircuit', name: 'Short circuit', about: 'A fault on one 6.6 kV cable. Only the nearest breaker opens.', mode: 'power', steps: [
    { text: 'Shaft generator 1 feeds board A through its own breaker.', show: 'boards' },
    { text: 'Its cable fails. Current rushes into the fault from every source, at many times its normal value.', run: (s) => { sim.injectAnsi50ShortCircuit('propFeed', s); }, signal: 'x-fault', look: ['busA', 'busB', 'drive'], hold: 7 },
    { text: 'The nearest breaker opened in less than a tenth of a second. It now has a red mark. The green ones stayed closed.', signal: 'x-trip', look: ['busA', 'busB'] },
    { text: () => `Shaft generator 2 now supplies ${kw(sim.shaftGens.stbd.kw)} kW, and both boards still have power.`, signal: '', show: 'propulsion' },
    { text: 'This is why each cable has its own breaker: one fault does not black out the ship.', show: 'ship' }
  ] },
  { id: 'arcFlash', name: 'Arc flash', about: 'Electricity jumps through the air inside a panel.', mode: 'power', steps: [
    { text: 'This panel is open, and its busbars are still live. Nobody should work here now.', run: () => { hvShow.reset(); }, signal: 'x-panel', look: ['x-panel'] },
    { text: 'A tool falls between two bars. The current jumps through the air: an arc flash.', run: () => { hvShow.arc = true; }, look: ['x-panel'], hold: 6 },
    { text: 'The arc can be hotter than the surface of the sun. Copper turns to vapour, and the pressure can throw doors open.', look: ['x-panel'] },
    { text: 'A light sensor sees the flash, and the protection cuts the power in less than a tenth of a second. The shorter the arc, the smaller the damage.', run: () => { hvShow.arc = false; }, look: ['x-panel'] },
    { text: 'The suit holds the heat back for that short time. The hood and the visor protect the face.', signal: 'x-suit', look: ['x-suit'] },
    { text: 'If someone is hurt, the rescue point is a few steps away. Switch off the power before you touch anyone.', signal: 'x-rescue', look: ['x-rescue'] },
    { text: 'The best protection is not to work on a live panel at all. The scene “Making a panel safe” shows how.', signal: 'x-panel', look: ['x-panel'] }
  ] },
  { id: 'makeSafe', name: 'Making a panel safe', about: 'Switched off, rolled out, locked, proved dead and earthed.', mode: 'power', steps: [
    { text: 'A cable panel needs maintenance. First, a permit names the place, the danger and the people.', run: () => { hvShow.reset(); }, signal: 'x-permit', look: ['x-permit'] },
    { text: 'Step 1. The breaker is switched off. That alone is not enough, because it could be switched on again.', run: () => { hvShow.stage = 1; }, signal: 'x-isolate', look: ['x-panel'] },
    { text: 'Step 2. The breaker rolls out on its truck. Now there is a gap that everyone can see.', run: () => { hvShow.stage = 2; }, signal: 'x-isolate', look: ['x-panel'] },
    { text: 'Step 3. A padlock and a tag keep it there. The key goes into the safe.', run: () => { hvShow.stage = 3; }, signal: 'x-isolate', look: ['x-panel'] },
    { text: 'Each worker hangs a personal padlock on the safe. Nobody can take the key before everyone has finished.', signal: 'x-lock', look: ['x-lock'] },
    { text: 'Step 4. A tester on a long pole proves that the cable is dead. It is tried on a live part before and after.', run: () => { hvShow.stage = 4; }, signal: 'x-isolate', look: ['x-panel'] },
    { text: 'Step 5. The earth switch joins the cable to the hull. Whatever happens now, it cannot become live.', run: () => { hvShow.stage = 5; }, signal: 'x-isolate', look: ['x-panel'] },
    { text: 'Where there is no earth switch, portable earths do the same work.', signal: 'x-portable', look: ['x-portable', 'x-earth'] },
    { text: 'The permit is signed, and work can start. The busbars at the top are still live, so their cover stays shut.', signal: 'x-permit', look: ['x-permit'] },
    { text: 'After the work, the steps go backwards: earth off, locks off, breaker in. Only then is it switched on.', run: () => { hvShow.stage = 0; }, signal: 'x-isolate', look: ['x-panel'] }
  ] },
  { id: 'overload', name: 'Overloaded cable', about: 'Too much current for too long. The breaker waits, then opens.', mode: 'power', steps: [
    { text: 'The air conditioning plant runs from motor control centre 1.', show: 'services' },
    { text: 'It is about to draw more than twice its normal current, which would overheat its cable.' },
    { text: 'The overload lasted about two seconds, and then the breaker opened. The higher the current, the sooner it opens.', run: () => { sim.toggleFeederOvercurrent('hvacFeed'); }, until: (s) => !s.closed.hvacFeed },
    { text: 'Only the air conditioning stopped. The other engine room machines are still running.' }
  ] },
  { id: 'reversePower', name: 'Generator driven backwards', about: 'A generator loses its fuel and becomes a motor.', mode: 'power', steps: [
    { text: () => `Diesel generator 1 supplies ${kw(sim.generators.dg1.kw)} kW to board A.`, show: 'generation' },
    { text: 'Its fuel supply is about to fail. The other generators will then drive it like a motor, which can damage the engine.' },
    { text: 'The fuel has stopped, and power flows into it.', run: () => { sim.toggleGovernorFault('dg1'); }, hold: 3, until: (s) => !s.closed.gb1 },
    { text: 'After three seconds of reverse power, its breaker opened and disconnected it.' },
    { text: () => `The shaft generators carry the ship: ${kw(sim.shaftGens.port.kw + sim.shaftGens.stbd.kw)} kW between them.`, show: 'propulsion' }
  ] },
  { id: 'fieldLoss', name: 'Generator loses its magnetic field', about: 'Without its field, a generator pulls the voltage down.', mode: 'power', steps: [
    { text: 'A generator needs a magnetic field in its rotor to make voltage.', show: 'generation' },
    { text: 'The field of diesel generator 1 is about to fail. It will then lean on the other generators and pull their voltage down.' },
    { text: 'The field failed, and the voltage dropped. The protection opened its breaker after one and a half seconds.', run: () => { sim.toggleFieldLossFault('dg1'); }, until: (s) => !s.closed.gb1 },
    { text: 'The shaft generators hold the voltage steady, and the ship keeps its power.', show: 'boards' }
  ] },
  { id: 'transformer', name: 'Transformer fault', about: 'A fault inside one transformer. The other one takes over.', mode: 'power', steps: [
    { text: 'Transformers A and B turn 6.6 kV into 440 V. A breaker called the bus tie joins the two 440 V boards.', show: 'boards' },
    { text: 'A winding fails inside transformer A. More current goes in than comes out.', run: (s) => { sim.injectAnsi87Differential('txA', s); }, hold: 4 },
    { text: 'That difference opened the breaker of transformer A at once.' },
    { text: 'Transformer B now feeds both 440 V boards through the bus tie. No pump has stopped.' }
  ] },
  { id: 'earthHv', name: 'Earth fault on 6.6 kV', about: 'One wire touches the hull. The current is kept small.', mode: 'power', steps: [
    { text: 'The 6.6 kV system is connected to the hull through a large resistor.', show: 'boards' },
    { text: 'One phase touches the hull.', run: () => { sim.toggleEarthFault('hv'); }, hold: 4 },
    { text: () => `The resistor limits the fault current to ${sim.hvEarthing.groundFaultCurrentAmps.toFixed(0)} A, so there is an alarm but no blackout.` },
    { text: 'The ship keeps running while the crew looks for the damaged cable.', show: 'ship' }
  ] },
  { id: 'earthLv', name: 'Earth fault on 440 V', about: 'The first fault only gives an alarm. The second would be dangerous.', mode: 'power', steps: [
    { text: 'The 440 V system has no connection to the hull at all.', show: 'boards' },
    { text: 'The insulation of one 440 V cable fails and it touches the hull.', run: () => { sim.toggleEarthFault('lv'); }, hold: 4 },
    { text: 'No large current can flow, so nothing trips. The insulation monitor raises an alarm.' },
    { text: 'The crew must still find it soon. A second fault on another phase would be a short circuit.', show: 'ship' }
  ] },
  { id: 'standbyPump', name: 'Standby oil pump', about: 'The oil pressure falls, and the ship starts a second pump by itself.', mode: 'automation', steps: [
    { text: 'Lubricating oil keeps the bearings of the main engines from touching metal. Pump 1 is running, and pump 2 stands by.', signal: 'PT-101', look: ['lubePump1', 'lubePump2', 'PT-101'] },
    { text: 'Pump 1 is wearing out. The transmitter reports a pressure that falls slowly from 4.2 bar.', run: () => { sim.lubePumpWear = 0.48; }, signal: 'PT-101', look: ['PT-101'], until: () => sim.alarms.some((a) => a.code === 'LO-PRESS') },
    { text: 'Below 3 bar, the PLC raises an alarm. It waits six seconds to be sure, and then orders pump 2 to start.', signal: 'PLC-1', look: ['PLC-1'], until: (s) => !!s.closed.lubePump2Feed },
    { text: 'The starter of pump 2 joins the motor in star first, so that it draws less current.', signal: 'ST-2', look: ['ST-2'], hold: 6 },
    { text: 'Now the motor is nearly up to speed. The star contactor opens, the delta contactor closes, and the motor gets its full voltage.', signal: 'ST-2', look: ['ST-2'] },
    { text: 'Pump 2 is running, and the pressure is back to normal. The engines never noticed.', signal: 'PT-101', look: ['lubePump1', 'lubePump2', 'PT-101'] },
    { text: 'In the engine room, a yellow light and a horn call the crew.', signal: 'HL-1', look: ['HL-1'] },
    { text: 'The alarm is also on the right screen in the control room. The middle one shows both pumps running.', signal: 'ECR-1', look: ['ECR-1'] },
    { text: 'The crew stops the worn pump, so that it can be repaired. Pump 2 carries on alone.', run: (s) => { s.closed.lubePump1Feed = false; }, signal: 'ST-1', look: ['ST-1'] },
    { text: 'From sensor to PLC to pump, nobody had to press a button.', signal: '', look: ['ECR-1', 'ST-2', 'PT-101', 'HL-1'] }
  ] },
  { id: 'signal', name: 'Follow a signal', about: 'How a pressure in the engine room becomes a number on a screen.', mode: 'automation', steps: [
    { text: 'Pumps push lubricating oil through this pipe to the port main engine. Without it, the engine must stop.', signal: 'PI-101', look: ['PI-101', 'PT-101'] },
    { text: 'The gauge shows the pressure to anyone who stands here. The control room is on a deck far above, so it needs more than a gauge.', signal: 'PI-101', look: ['PI-101'] },
    { text: 'This transmitter measures the same oil. It turns 0 to 10 bar into a current from 4 to 20 mA.', signal: 'PT-101', look: ['PT-101'] },
    { text: 'A current stays the same along the whole cable, however long it is. That is why it is used instead of a voltage.', signal: 'PT-101', look: ['PT-101', 'JB-1'] },
    { text: 'In the junction box, the signal joins those of its neighbours in one long cable.', signal: 'JB-1', look: ['JB-1'] },
    { text: 'The long cable climbs to the switchboard deck.', signal: 'JB-1', look: ['PDT-111', 'SC-1'] },
    { text: 'The cabinet measures the current and turns it back into bar. The same number goes on to the control room.', signal: 'SC-1', look: ['SC-1'] },
    { text: 'The lowest value is 4 mA, not zero. So if the current falls to zero, the screen knows that a wire is broken.', signal: 'SC-1', look: ['SC-1'] },
    { text: 'Fuel tanks need one more step. A safety barrier keeps any dangerous energy out of the tank.', signal: 'LT-301', look: ['LT-301', 'JB-3', 'SB-1'] },
    { text: 'All instruments on the ship work this way. Click any of them to follow its signal.', signal: '', look: ['LT-301', 'PT-101', 'SC-1', 'FT-411'] }
  ] },
  { id: 'otherShip', name: 'Finding another ship', about: 'Radar, AIS and the chart find a ship that nobody can see yet.', mode: 'bridge', steps: [
    { text: 'The ship is at sea. Another ship is almost six miles away, still too small to notice by eye.', run: () => { bridge.meet(); }, signal: '', show: 'ship' },
    { text: 'High on the mast, two scanners turn. They send short pulses of radio waves in every direction.', signal: 'b-scanners', look: ['b-scanners'] },
    { text: 'What the pulses hit sends back an echo. The time it takes gives the distance.', signal: 'b-radar', look: ['b-radar'] },
    { text: 'The dots close to the middle are small fishing boats. Far away on the left of our course there is one more echo.', look: ['b-radar'], hold: 8 },
    { text: () => `AIS gives this echo a name: ${bridge.other.name}. It sends its position, course and speed by radio.`, signal: 'b-ais', look: ['b-ais'] },
    { text: 'The electronic chart shows the same ship at the same place, together with the land, the depths and our route.', signal: 'b-ecdis', look: ['b-ecdis'] },
    { text: () => `The radar works out how close it will come: ${bridge.otherSeen.cpa.toFixed(1)} miles, on our port side. There is no danger.`, signal: 'b-radar', look: ['b-radar'] },
    { text: 'No screen replaces the eyes. The rules ask for a good look-out by sight and hearing at all times.', signal: 'b-windows', look: ['b-console', 'b-windows'] }
  ] },
  { id: 'holdCourse', name: 'Autopilot holds the course', about: 'The course changes by 15 degrees. Watch the real rudder answer.', mode: 'bridge', steps: [
    { text: () => `The autopilot holds a course of ${bridge.course}°. It makes small movements of the rudder against the waves.`, run: () => { bridge.reset(); }, signal: 'b-autopilot', look: ['b-autopilot'] },
    { text: 'The heading comes from the gyro compass. Purple dots carry it to every screen that needs it.', signal: 'b-gyro', look: ['b-gyro', 'b-steering'] },
    { text: 'The officer sets a new course, 15° to starboard. The ship does not point there yet.', run: () => { bridge.course = bridge.base + 15; }, signal: 'b-autopilot', look: ['b-autopilot'], hold: 5 },
    { text: 'At the stern, 280 metres away, the steering gear turns both rudders to starboard.', signal: '', look: ['prop', 'prop2'], hold: 6 },
    { text: 'As the ship comes near the new course, the autopilot turns the rudder back, so that it does not swing too far.', signal: 'b-autopilot', look: ['b-autopilot'], until: () => Math.abs(turnTo(bridge.heading - bridge.course)) < 1 },
    { text: () => `The ship is on its new course of ${bridge.course}°. The rudder is almost in the middle again.`, look: ['b-autopilot'] },
    { text: 'Near other ships, or in a narrow channel, a helmsman takes over and steers by hand.', signal: 'b-steering', look: ['b-steering'] }
  ] },
  { id: 'depth', name: 'Measuring the depth', about: 'A pulse of sound goes down to the seabed and comes back.', mode: 'bridge', steps: [
    { text: 'Much of this ship is under water. How much water is left below it? Nobody can see that.', signal: '', show: 'ship' },
    { text: 'In the bottom of the ship, near the bow, a crystal sends a short sound straight down.', signal: 'b-echo', look: ['b-echo'], hold: 8 },
    { text: 'The seabed sends the sound back. The rings are slowed down here: the real echo takes only a small part of a second.', look: ['b-echo'], hold: 9 },
    { text: () => `Sound travels 1500 metres a second in sea water. This echo took ${(bridge.underKeel * 2 / 1500).toFixed(3)} seconds, so there are ${bridge.underKeel.toFixed(0)} metres under the keel.`, look: ['b-echo'], hold: 9 },
    { text: 'The speed log beside it also uses sound. One beam looks ahead and one looks back.', signal: 'b-log', look: ['b-log'], hold: 8 },
    { text: 'On the bridge, depth and speed stand side by side on the middle screen.', signal: 'b-console', look: ['b-console'] },
    { text: 'The officer compares the depth with the chart. If they do not agree, something is wrong with one of them.', signal: 'b-ecdis', look: ['b-ecdis'] }
  ] },
  { id: 'anchoring', name: 'From sailing to anchored', about: 'The ship stops, drops its anchor and changes its lights.', mode: 'bridge', steps: [
    { text: 'It is getting dark. A sailing ship shows red to port, green to starboard and white ahead and astern.', run: () => { bridge.reset(); bridge.dusk = true; }, signal: 'b-lights', look: ['b-lights'], hold: 8 },
    { text: 'The officer pulls the levers of the engine telegraph back to stop.', run: () => { bridge.dusk = false; sim.propulsionThrottle = 0; }, signal: 'b-telegraph', look: ['b-telegraph'] },
    { text: 'The ship loses speed. In real life, a ship this size needs several miles to stop.', signal: 'b-console', look: ['b-console'], until: () => sim.shipSpeedKn < 1 },
    { text: 'The echo sounder shows that the water is shallow enough for the chain.', signal: 'b-echo', look: ['b-echo'] },
    { text: 'The anchor goes down. Most of the chain lies on the seabed, and its weight helps to hold the ship.', run: () => { bridge.anchor = true; }, look: ['anchor-chain'], until: () => bridge.chain >= 1, hold: 11 },
    { text: 'Now the lights change. The coloured lights go out. White lights that shine all round come on at the bow and the stern.', run: () => { bridge.lights = 'anchor'; bridge.dusk = true; }, signal: 'b-lights', look: ['b-lights'], hold: 9 },
    { text: 'A ship of 100 metres or more also lights up its decks. By day, one black ball at the bow says the same.', hold: 7 },
    { text: 'Other ships now know that this one lies still. The officer on watch checks that the anchor holds.', signal: 'b-ecdis', run: () => { bridge.dusk = false; }, look: ['b-ecdis'] }
  ] },
  { id: 'distress', name: 'Calling for help', about: 'A distress alert goes to a satellite, to the coast, and an answer comes back.', mode: 'bridge', steps: [
    { text: 'Far from land, water is coming into the ship faster than the pumps can remove it. The captain decides to call for help.', run: () => { radio.stage(); }, signal: '', show: 'ship' },
    { text: 'At the radio station, an officer lifts the red cover of the satellite terminal and holds the distress button down.', signal: 'b-satcom', look: ['b-satcom'] },
    { text: 'The alert goes up to a satellite, and down to a station on land. It carries the name, the position and the time. In real life, the satellite is 36,000 km away.', run: () => { radio.stage({ distress: 'satellite' }); }, look: ['distress-way'], hold: 10 },
    { text: 'The rescue centre answers, usually within minutes. Now the crew knows that help is being organised.', run: () => { radio.stage({ distress: 'answer' }); }, look: ['distress-way'], hold: 8 },
    { text: 'The same alert goes out on channel 70. Every ship within about 30 miles rings. Then the officer speaks on channel 16: “Mayday, mayday, mayday.”', run: () => { radio.stage(); }, signal: 'b-vhf', look: ['b-vhf'] },
    { text: 'If the crew has to leave the ship, they take the radar transponder and the lifeboat radios with them.', signal: 'b-sart', look: ['b-sart', 'b-survival'] },
    { text: 'If the ship sinks, the emergency beacon floats free and calls the satellites by itself.', run: () => { radio.stage({ distress: 'beacon' }); }, signal: 'b-epirb', look: ['b-epirb'], hold: 7 },
    { text: 'So there are several ways to call for help, and none of them depends on another.', look: ['distress-way'], hold: 8 }
  ] },
  { id: 'calls', name: 'Speaking on board', about: 'Three calls from the bridge, and the way that each one takes.', mode: 'bridge', steps: [
    { text: 'The officer on the bridge wants to speak with an engineer in the engine room, 180 metres further aft.', run: () => { radio.stage(); }, signal: 'b-uhf', look: ['b-alarm', 'b-uhf'] },
    { text: 'The call runs down to the telephone exchange, along a passage under the main deck, and down to the engine room.', run: () => { radio.stage({ call: 'phone' }); }, signal: 'b-phone', look: ['call-way'], hold: 10 },
    { text: 'Nobody can hear a bell beside a running engine. The blue lamp on the light column shows the call.', signal: 'b-column', look: ['b-phone', 'b-column'], hold: 7 },
    { text: 'To speak with the crew at the anchor, the officer uses the talkback. The horn at the bow speaks, and then it listens.', run: () => { radio.stage({ call: 'talk' }); }, signal: 'b-talkback', look: ['talk-way'], hold: 10 },
    { text: 'The crew answers with both hands free.', look: ['b-talkback'] },
    { text: 'What if every power supply fails? The sound-powered telephone still works. The voice itself makes the current.', run: () => { radio.stage({ call: 'voice' }); }, signal: 'b-voice', look: ['voice-way'], hold: 10 },
    { text: 'It joins the bridge with the steering gear room. If the wheel on the bridge fails, the crew steers from here and hears each order through this telephone.', look: ['b-voice'] }
  ] },
  { id: 'alarm', name: 'General alarm', about: 'One button. Seven short blasts and one long, on every deck.', mode: 'bridge', steps: [
    { text: 'Something serious has happened, and everyone must gather. The officer lifts the cover and pushes the button.', run: () => { radio.stage(); }, signal: 'b-alarm', look: ['b-alarm'] },
    { text: 'The rack one deck below makes the signal: seven short blasts and one long. Two amplifiers share the work, in case one fails.', run: () => { radio.stage({ alarm: true }); }, signal: 'b-rack', look: ['b-rack'], hold: 7 },
    { text: 'It sounds on every deck at the same moment: in the cabins, in the engine room, at the bow and at the stern.', look: ['whole-alarm'], hold: 12 },
    { text: 'In the engine room, the red light flashes as well, for people who wear ear protection.', signal: 'b-column', look: ['b-column', 'b-bell', 'b-speaker'], hold: 9 },
    { text: 'Everyone takes a lifejacket and goes to their meeting place, where they are counted.', look: ['whole-alarm'], hold: 8 },
    { text: 'Then the alarm stops, and the captain says through the loudspeakers what has happened and what to do.', run: () => { radio.stage(); }, signal: 'b-speaker', look: ['b-speaker'] }
  ] },
  { id: 'engineFire', name: 'Fire in the engine room', about: 'Fight it, leave, count everyone, close the room, then let in the gas.', mode: 'bridge', steps: [
    { text: 'A machine that cleans fuel begins to leak. The oil touches a hot surface and catches fire.', run: () => { drill.reset(true); drill.fireTo = .45; radio.stage(); }, signal: '', level: 'below', look: ['drill-fire'], hold: 8 },
    { text: 'A flame detector sees the light of the fire. The smoke detectors answer too.', signal: 's-flame', look: ['drill-fire'] },
    { text: 'The fire alarm panel shows where the fire is. The people on watch now know which room to go to.', signal: 's-panel', level: '1', look: ['s-panel'] },
    { text: 'On the bridge, an officer sounds the general alarm: seven short blasts and one long, on every deck.', run: () => { radio.stage({ alarm: true }); drill.send('leaving'); }, signal: 'b-alarm', level: '', look: ['b-alarm'], hold: 7 },
    { text: 'The first answer is water. The emergency fire pump starts, far forward and away from the fire. It fills the fire pipes with sea water.', run: (s) => { s.closed.eFireFeed = true; }, signal: '', level: 'below', look: ['eFire'], hold: 8 },
    { text: 'Two people in firefighter’s outfits, with their own air to breathe, attack the fire with a hose.', run: () => { drill.hose = true; drill.fireTo = .35; }, look: ['drill-fire'], hold: 9 },
    { text: 'But the oil keeps burning, and the fire grows. The captain calls everyone out of the engine room.', run: () => { drill.hose = false; drill.fireTo = 1; }, look: ['drill-room'], hold: 7 },
    { text: `At the meeting place on deck, everyone is counted: ${CREW} of ${CREW}. This matters, because the gas that comes next would also kill people.`, run: () => { radio.stage(); drill.send('muster'); }, signal: '', level: 'out', look: ['drill-muster'], hold: 11 },
    { text: 'The fuel and the fans are stopped from outside the engine room. The engines stop, and the emergency generator starts by itself.', run: (s) => { sim.triggerBlackout(s); s.closed.eFireFeed = true; }, until: (s) => !!s.closed.egBreaker, level: '1', look: ['eg'], hold: 8 },
    { text: 'The fire doors are closed. They hold back flames and smoke, so the stairs stay safe.', signal: 's-door', look: ['s-door'] },
    { text: 'Flaps close every opening for air. The engine room is now sealed.', run: () => { drill.shutTo = 1; }, signal: '', level: 'out', look: ['drill-vents'], hold: 7, until: () => drill.shut === 1 },
    { text: 'Everyone is out and every opening is closed. Only now does the captain give the order to open the release box.', signal: 's-release', level: '1', look: ['s-release'] },
    { text: 'The carbon dioxide leaves its cylinders. An alarm warns the engine room before the gas arrives.', signal: 's-co2', level: 'stores', look: ['s-co2'] },
    { text: 'The gas takes the place of the air, and a fire cannot burn without air. In real life, most of the gas arrives within two minutes.', run: () => { drill.gasTo = 1; drill.fireTo = 0; }, signal: '', level: 'below', look: ['drill-room'], hold: 11, until: () => drill.gas === 1 && drill.fire === 0 },
    { text: 'The fire is out. The room stays closed while it cools, and it is filled with fresh air before anyone goes back in.', hold: 8 }
  ] },
  { id: 'abandonShip', name: 'Leaving the ship', about: 'Alarm, escape route, meeting place, lifejackets, and the lifeboat down to the water.', mode: 'bridge', steps: [
    { text: 'Water is coming into the ship, and the pumps cannot keep up. The captain stops the ship and decides that everyone must leave.', run: () => { drill.reset(true); radio.stage(); sim.propulsionThrottle = 0; }, signal: '', level: 'out', show: 'ship' },
    { text: 'The general alarm sounds on every deck: seven short blasts and one long.', run: () => { radio.stage({ alarm: true }); }, signal: 'b-alarm', level: '', look: ['b-alarm'] },
    { text: 'People leave their cabins. Lights with an arrow show the way out, also when the normal power is gone.', run: () => { radio.stage(); drill.send('leaving'); }, signal: 's-light', level: '5', look: ['drill-corridor'], hold: 11 },
    { text: `Everyone gathers at the meeting place on deck, near the boats. An officer counts them: ${CREW} of ${CREW}.`, run: () => { drill.send('muster'); }, signal: '', level: 'out', look: ['drill-muster'], hold: 11 },
    { text: 'Each person puts on a lifejacket. In cold water, an immersion suit also keeps them warm.', run: () => { drill.jackets = true; }, look: ['drill-muster'], hold: 7 },
    { text: 'They stand beside the lifeboat and climb in through the door in its side. Inside, everyone puts on a seat belt.', run: () => { drill.send('queue'); }, look: ['drill-platform'], hold: 12, until: () => drill.crewTime > 11 },
    { text: 'The arms swing the boat out over the side. This needs no electric power, because the weight of the boat does the work.', run: () => { drill.send('aboard'); drill.boat('out'); }, look: ['drill-boat'], hold: 8, until: () => drill.out === 1 },
    { text: 'Two steel wires lower the boat to the water. A brake keeps the speed safe.', run: () => { drill.boat('down'); }, look: ['drill-side'], hold: 10, until: () => drill.down === 1 },
    { text: 'The hooks open, and the boat drives away from the ship. Its engine makes at least 6 knots, and it has fuel for 24 hours.', run: () => { drill.boat('away'); }, look: ['drill-water'], hold: 11 },
    { text: 'All boats must be in the water within 10 minutes of the captain’s order. That is why crews practise this every month.', look: ['drill-side'], hold: 8 }
  ] },
  { id: 'flooding', name: 'Water in a cargo hold', about: 'A hole in the side, watertight doors that close, and a ship that stays afloat.', mode: 'bridge', steps: [
    { text: 'Thick steel walls, called bulkheads, divide the ship into closed parts from side to side. Doors let the crew through.', run: () => { drill.reset(true); radio.stage(); drill.openDoors(); }, signal: '', level: '', show: 'ship' },
    { text: 'Below the water, something hard tears a hole in the side of the ship. The sea pours into cargo hold 3.', run: () => { drill.leak = true; drill.floodTo = .3; }, cargo: 3, look: ['drill-hold'], hold: 9 },
    { text: 'The officer on watch closes all 14 watertight doors at once, from one panel on the bridge.', run: () => { drill.closeDoors(); }, signal: 'b-doors', level: '', look: ['b-doors'], hold: 7, until: () => drill.doorsShut },
    { text: 'The general alarm calls the crew: seven short blasts and one long. Nobody may stay near the hold.', run: () => { radio.stage({ alarm: true }); }, signal: 'b-alarm', look: ['b-alarm'], hold: 7 },
    { text: 'The captain stops the ship. A moving ship would push more water through the hole.', run: () => { radio.stage(); sim.propulsionThrottle = 0; drill.floodTo = 1; }, signal: '', cargo: 3, look: ['drill-hold'], hold: 8 },
    { text: 'The water rises, here much faster than in real life. It stops when it stands as high as the sea outside.', until: () => drill.flood === 1, look: ['drill-hold'] },
    { text: 'The bulkheads hold the water back. The engine room and the spaces on both sides of this hold stay dry.', level: '', cargo: 0, look: ['drill-parts'], hold: 9 },
    { text: 'The ship lies about half a metre deeper, but it floats. Without bulkheads, the water would spread from end to end and sink it.', show: 'ship', hold: 9 }
  ] }
];
export const sceneById = Object.fromEntries(SCENES.map((s) => [s.id, s]));

const seconds = (text: string) => Math.max(4.5, text.split(' ').length * .36);

export class ScenePlayer {
  scene: Scene | null = null;
  index = 0;
  paused = false;
  /** The last caption has been read; the ship stays as the scene left it. */
  done = false;
  text = '';
  private time = 0;
  private hold = 0;
  constructor(private onStep: (step: Step) => void) {}
  start(id: string, state: SimState) { this.scene = sceneById[id]; this.paused = this.done = false; this.enter(0, state); }
  stop() { this.scene = null; this.paused = this.done = false; }
  private enter(i: number, state: SimState) {
    const step = this.scene!.steps[i]; this.index = i; this.time = 0; step.run?.(state);
    this.text = typeof step.text === 'string' ? step.text : step.text(state); this.hold = step.hold ?? seconds(this.text); this.onStep(step);
  }
  /** Runs with the simulation, so a pause stops both. */
  tick(dt: number, state: SimState) {
    if (!this.scene || this.done || this.paused) return;
    this.time += dt; const step = this.scene.steps[this.index];
    if (this.time < this.hold || (step.until && !step.until(state))) return;
    if (this.index + 1 < this.scene.steps.length) this.enter(this.index + 1, state); else { this.done = true; this.onStep({ text: this.text }); }
  }
}
