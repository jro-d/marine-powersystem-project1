import {
  type SimState,
  type RelayState,
  type FeederRelayState,
  type EarthingArchitecture,
  type HvEarthingTelemetry,
  type ShaftGenMode,
  type MainGenId,
  powered,
  shaftGenSupplies,
  SHAFT_LINES,
  type ShaftKey,
  type ShaftLine,
  mainGenIds,
  breakerOfGen,
  REEFER_KEYS,
  THRUSTER_FEEDS,
  edgeById,
  byId,
  createInitialRelayState,
  updateProtectiveRelays,
  updateFeederIdmtRelay,
  calculateHvEarthingState
} from './network';
import {
  SOLAS_WATERFALL_STAGES,
  MAIN_BLACKOUT_SHED_BREAKERS,
  createInitialWaterfallStatus,
  type SolasWaterfallStatus
} from '../vessel/vessel-layout';
import CABLE_TRAYS from '../vessel/cable-trays.json';


export type LoadPriority = 'essential' | 'non-essential' | 'emergency';
export type StartingMethod = 'VFD' | 'Soft-Starter' | 'Star-Delta' | 'DOL' | 'Feeder' | 'Transformer';

/** Every bus the engine solves, with its label and nominal voltage. */
const BUSES = {
  busA: ['6.6 kV Main Bus A (Port)', 6600],
  busB: ['6.6 kV Main Bus B (Starboard)', 6600],
  lvBusA: ['440 V Main Bus A (Port)', 440],
  lvBusB: ['440 V Main Bus B (Starboard)', 440],
  mcc1: ['440 V MCC 1 (Port auxiliaries)', 440],
  mcc2: ['440 V MCC 2 (Starboard auxiliaries)', 440],
  reeferA: ['440 V Reefer Board A', 440],
  reeferB: ['440 V Reefer Board B', 440],
  reeferC: ['440 V Reefer Board C', 440],
  reeferD: ['440 V Reefer Board D', 440],
  consumerA: ['220 V Sub-Board A (Port)', 220],
  consumerB: ['220 V Sub-Board B (Starboard)', 220],
  eBus: ['440 V Emergency Bus (ESB)', 440]
} as const satisfies Record<string, readonly [string, number]>;
export type BusKey = keyof typeof BUSES;
const BUS_KEYS = Object.keys(BUSES) as BusKey[];

/** How a lower bus is fed: from which bus, through which breakers and (if any) transformer. */
interface BusFeed { bus: BusKey; from: BusKey; breakers: string[]; tx?: string; ratedKva?: number; lossKw: number; lossKvar: number; drop: number }
const feed = (bus: BusKey, from: BusKey, breakers: string[], tx?: string, ratedKva?: number, lossKw = 0, lossKvar = 0, drop = 0.004): BusFeed =>
  ({ bus, from, breakers, tx, ratedKva, lossKw, lossKvar, drop });
interface FeedGroup { feeds: BusFeed[]; tie?: string }
/** Listed from the ends of the network up to the main board, so each group's load is complete before it is passed on. */
const FEED_GROUPS: FeedGroup[] = [
  { tie: 'consumerTie', feeds: [
    feed('consumerA', 'lvBusA', ['conAAcb'], 'txConA', 500, 0.018, 0.04, 0.015),
    feed('consumerB', 'lvBusB', ['conBAcb'], 'txConB', 500, 0.018, 0.04, 0.015)
  ] },
  { feeds: [
    feed('mcc1', 'lvBusA', ['mcc1Feed']),
    feed('mcc2', 'lvBusB', ['mcc2Feed']),
    feed('eBus', 'lvBusA', ['esbTieFeed']),
    ...REEFER_KEYS.map((k) => feed(`reefer${k}`, k === 'A' || k === 'C' ? 'busA' : 'busB', [`reefer${k}Feed`], `txReefer${k}`, 1500, 0.015, 0.035, 0.018))
  ] },
  { tie: 'lvTie', feeds: [
    feed('lvBusA', 'busA', ['txAFeed', 'txAOut'], 'txA', 2500, 0.015, 0.04, 0.018),
    feed('lvBusB', 'busB', ['txBFeed', 'txBOut'], 'txB', 2500, 0.015, 0.04, 0.018)
  ] }
];
const TX_RATED_KVA: Record<string, number> = Object.fromEntries(FEED_GROUPS.flatMap((g) => g.feeds).filter((f) => f.tx).map((f) => [f.tx!, f.ratedKva!]));

/** Each of the two main engines: fixed-pitch propeller, so shaft power follows the cube of speed. */
export const MAIN_ENGINE = { mcrKw: 30000, ratedRpm: 73, propellerShare: 0.9, serviceSpeedKn: 22.5 };
/** Shaft generator / motor on each propeller shaft. Below minShaft it cannot hold voltage; below fullShaft it is torque-limited. */
export const SHAFT_GEN = { ratedKw: 3000, ptiKw: 2000, minShaft: 0.5, fullShaft: 0.75, efficiency: 0.95 };
/** Reefer plugs on board, and the average draw of one container (compressors cycle, so this is well under nameplate). */
export const REEFER = { plugs: 800, averageKw: 5 };
export const SHORE_KW = 8000;
/** Pumps the two main engines share and cannot run without; a list with two entries is a duty/standby pair. */
const ENGINE_AUX: { label: string; pumps: string[] }[] = [
  { label: 'lube oil pressure', pumps: ['lubePump1', 'lubePump2'] },
  { label: 'cooling water flow', pumps: ['fwPump1', 'fwPump2'] },
  { label: 'fuel supply', pumps: ['fuelPump'] }
];
const ENGINE_AUX_TRIP_SEC = 8;
/** Feeders the PMS drops first when the plant is overloaded, in order. */
const SHED_ORDER = ['hvacFeed', 'galley440Feed', ...REEFER_KEYS.map((k) => `reefer${k}Feed`), 'ballastFeed', 'galleySmallFeed', ...THRUSTER_FEEDS];
const HV_SHED_ORDER = [...THRUSTER_FEEDS, ...SHED_ORDER.filter((b) => !THRUSTER_FEEDS.includes(b))];

export interface LoadSpec {
  id: string;
  name: string;
  busId: BusKey;
  breakerId?: string;
  nominalVoltageV: number;
  ratedKw: number;
  powerFactor: number;
  priority: LoadPriority;
  startingMethod: StartingMethod;
  inrushMultiplier: number;
  preferentialTripStage?: 1 | 2;
}

const load = (id: string, name: string, busId: BusKey, breakerId: string, ratedKw: number, powerFactor: number, priority: LoadPriority,
  startingMethod: StartingMethod, inrushMultiplier: number, preferentialTripStage?: 1 | 2, nominalVoltageV: number = BUSES[busId][1]): LoadSpec =>
  ({ id, name, busId, breakerId, nominalVoltageV, ratedKw, powerFactor, priority, startingMethod, inrushMultiplier, preferentialTripStage });

export const LOAD_SPECS: Record<string, LoadSpec> = Object.fromEntries([
  // The converter is a load only in PTI; demandKw() handles that.
  ...SHAFT_LINES.map((l, i) => load(l.converter, `Shaft Generator Converter ${i + 1}`, l.bus, l.breaker, SHAFT_GEN.ratedKw, 0.95, 'essential', 'VFD', 1.1)),
  load('bow', 'Bow Thruster 1', 'busA', 'bowFeed', 2500, 0.85, 'non-essential', 'Soft-Starter', 2.4, 2),
  load('bow2', 'Bow Thruster 2', 'busB', 'bow2Feed', 2500, 0.85, 'non-essential', 'Soft-Starter', 2.4, 2),
  ...REEFER_KEYS.map((k) => load(`reeferUnit${k}`, `Refrigerated Containers Group ${k}`, `reefer${k}`, `reefer${k}Feed`,
    REEFER.plugs / REEFER_KEYS.length * REEFER.averageKw, 0.85, 'non-essential', 'Feeder', 1.4, 1)),

  load('fire1', 'Fire Pump 1 (Port)', 'lvBusA', 'fire1Feed', 95, 0.85, 'essential', 'DOL', 5.5),
  load('fire2', 'Fire Pump 2 (Starboard)', 'lvBusB', 'fire2Feed', 95, 0.85, 'essential', 'DOL', 5.5),
  load('steer1', 'Steering Gear Power Unit 1', 'lvBusA', 'steer1Feed', 90, 0.83, 'essential', 'DOL', 4.0),
  load('galley440', '440 V Galley Primary Board', 'lvBusA', 'galley440Feed', 130, 0.95, 'non-essential', 'Feeder', 1.05, 1),
  load('ballast', 'Ballast Pump', 'lvBusB', 'ballastFeed', 110, 0.85, 'non-essential', 'Star-Delta', 2.2, 2),
  load('bilge', 'Machinery Bilge Pump', 'lvBusB', 'bilgeFeed', 45, 0.82, 'essential', 'DOL', 4.5),

  load('cooling1', 'SW Cooling Pump 1', 'mcc1', 'cooling1Feed', 135, 0.86, 'essential', 'DOL', 5.0),
  load('cooling2', 'SW Cooling Pump 2', 'mcc2', 'cooling2Feed', 135, 0.86, 'essential', 'DOL', 5.0),
  load('lubePump1', 'Main Lube Oil Pump 1', 'mcc1', 'lubePump1Feed', 160, 0.87, 'essential', 'Star-Delta', 2.4),
  load('lubePump2', 'Main Lube Oil Pump 2', 'mcc2', 'lubePump2Feed', 160, 0.87, 'essential', 'Star-Delta', 2.4),
  load('fwPump1', 'Fresh Water Cooling Pump 1', 'mcc1', 'fwPump1Feed', 90, 0.86, 'essential', 'DOL', 5.0),
  load('fwPump2', 'Fresh Water Cooling Pump 2', 'mcc2', 'fwPump2Feed', 90, 0.86, 'essential', 'DOL', 5.0),
  load('fuelPump', 'Fuel Oil Supply and Booster Unit', 'mcc2', 'fuelPumpFeed', 45, 0.85, 'essential', 'DOL', 4.0),
  load('purifier', 'Fuel and Lube Oil Purifiers', 'mcc1', 'purifierFeed', 60, 0.85, 'essential', 'VFD', 1.3),
  load('hvac', 'Air Conditioning Chiller Plant', 'mcc1', 'hvacFeed', 240, 0.86, 'non-essential', 'Soft-Starter', 2.6, 1),
  load('boiler', 'Auxiliary Boiler Unit', 'mcc2', 'boilerFeed', 60, 0.85, 'essential', 'DOL', 3.0),
  load('airCompressor', 'Main Starting Air Compressor', 'mcc1', 'airCompFeed', 75, 0.85, 'essential', 'DOL', 4.8),
  load('ventFan', 'Engine Room Ventilation Fan', 'mcc2', 'ventFanFeed', 45, 0.86, 'essential', 'Star-Delta', 3.2),

  load('lightsA', 'Accommodation Lighting & Outlets', 'consumerA', 'lightAFeed', 120, 0.95, 'essential', 'Feeder', 1.2),
  load('galleySmall', 'Galley Small Appliances', 'consumerA', 'galleySmallFeed', 28, 0.92, 'non-essential', 'Feeder', 1.1, 2),
  load('nav', 'Navigation Bridge Electronics', 'consumerB', 'navFeed', 35, 0.94, 'essential', 'Feeder', 1.2),

  load('eSteer', 'Steering Gear Power Unit 2', 'eBus', 'eSteerFeed', 90, 0.83, 'emergency', 'DOL', 4.0),
  load('eFire', 'Emergency Fire Pump', 'eBus', 'eFireFeed', 85, 0.85, 'emergency', 'DOL', 5.0),
  load('eLights', 'Emergency Lighting & Exit Signals', 'eBus', 'eLightFeed', 25, 0.96, 'emergency', 'Feeder', 1.1, undefined, 220),
  load('eRadio', '24V DC Battery UPS (GMDSS / Radio / NavCom)', 'eBus', 'eRadioFeed', 20, 0.95, 'emergency', 'Feeder', 1.1)
].map((spec) => [spec.id, spec]));

const LOAD_OF_BREAKER = Object.fromEntries(Object.values(LOAD_SPECS).map((l) => [l.breakerId, l.id]));

export interface GeneratorTelemetry {
  id: string;
  short: string;
  breakerId: string;
  busId: 'busA' | 'busB' | 'eBus';
  nominalVoltageV: number;
  ratedKw: number;
  ratedKva: number;
  ratedKvar: number;
  ratedCurrentAmps: number;
  pickupCurrentAmps: number;
  running: boolean;
  breakerClosed: boolean;
  runupProgress: number; // 0..1 (1 = ready)
  govSetpointHz: number; // No-load frequency reference (default 60.8 Hz for 4% droop around 60 Hz)
  avrSetpointPu: number; // No-load voltage reference (default 1.015 pu)
  frequencyHz: number;
  voltageV: number;
  kw: number;
  kvar: number;
  kva: number;
  powerFactor: number;
  currentAmps: number;
  loadPercent: number;
  relays: RelayState;
  status: 'STOPPED' | 'STARTING' | 'STANDBY' | 'ONLINE' | 'OVERLOAD' | 'REVERSE_POWER' | 'LOSS_OF_FIELD';
}

export interface BusTelemetry {
  id: BusKey;
  label: string;
  nominalVoltageV: number;
  live: boolean;
  voltageV: number;
  voltageDipPercent: number;
  frequencyHz: number;
  kw: number;
  kvar: number;
  kva: number;
  powerFactor: number;
  currentAmps: number;
  essentialKw: number;
  nonEssentialKw: number;
  thdPercent: number;
  insulationKohm: number;
}

export interface SimAlarm {
  id: string;
  time: string;
  severity: 'CRITICAL' | 'WARNING' | 'INFO';
  code: string;
  message: string;
  acknowledged: boolean;
}

export interface MainEngineTelemetry { speed: number; rpm: number; propellerKw: number; powerKw: number; loadPercent: number }
export interface ShaftGenTelemetry { kw: number; kvar: number; limitKw: number; loadPercent: number; waitingFor: string | null }
const createMainEngineTelemetry = (speed = 0.8): MainEngineTelemetry =>
  ({ speed, rpm: speed * MAIN_ENGINE.ratedRpm, propellerKw: 0, powerKw: 0, loadPercent: 0 });
const perLine = <T>(make: () => T): Record<ShaftKey, T> => ({ port: make(), stbd: make() });
/** kw is positive when generating (PTO) and negative when motoring (PTI). */
const createShaftGenTelemetry = (): ShaftGenTelemetry => ({ kw: 0, kvar: 0, limitKw: SHAFT_GEN.ratedKw, loadPercent: 0, waitingFor: null });

interface Island { buses: ('busA' | 'busB')[]; gens: MainGenId[] }

export class MarinePowerSimEngine {
  /** Telegraph order for both engines: shaft speed as a fraction of rated main engine speed. */
  public propulsionThrottle = 0.8;
  public mainEngines = perLine(createMainEngineTelemetry);
  public shaftGens = perLine(createShaftGenTelemetry);
  public shipSpeedKn = 0;
  /** Engine services lost on both engines, and the seconds left before they shut down. */
  public missingAux: string | null = null;
  public auxTripInSec = ENGINE_AUX_TRIP_SEC;
  /** Refrigerated containers plugged in, spread evenly over the four substations. */
  public reeferPlugs = 400;
  /** Thrusters waiting for the PMS to bring enough generators on line. */
  public heavyRequests = new Set<string>();
  private pendingSgMode: Record<ShaftKey, ShaftGenMode | null> = { port: null, stbd: null };
  private engineAuxTimer = 0;
  private standbyPumpTimer = 0;
  private dutyPump: Record<string, string> = {};
  private countedThrusters = new Set<string>();
  private shedTimer = 0;
  private sgOverloadTimer: Record<ShaftKey, number> = { port: 0, stbd: 0 };
  /** The part of its pressure that lube oil pump 1 is losing: 0 when healthy. */
  public lubePumpWear = 0;
  public pmsAutoStandby = true;
  public pmsAutoLoadShed = true;
  public pmsAutoEmergency = true;
  public pmsIsochronousMode = false; // false = 4% Speed Droop, true = Isochronous 60.00 Hz flat
  public dgGovernorFaults: Record<string, boolean> = { dg1: false, dg2: false, dg3: false, dg4: false };

  // Hybrid Battery Energy Storage System (1.2 MW / 1.5 MWh LiFePO4, Peak Shaving & Spinning Reserve)
  public bessSoc = 84.0;
  public bessRatedKw = 1200;
  public bessKw = 0; // +kW discharging to bus, -kW charging from bus
  public bessPeakShaving = true;
  public bessMode: 'STANDBY' | 'PEAK_SHAVING' | 'CHARGING' | 'SPINNING_RESERVE' | 'OFFLINE' = 'STANDBY';

  // Bus ANSI 27/59 (Under/Over Voltage) & 81U/81O (Under/Over Frequency) protection timers
  private busUvTimer = 0;
  private busUfTimer = 0;

  // Visual 3D arc-flash burst queue consumed by VesselScene (three.quarks VFX)
  public faultBurstQueue: { eqId: string; code: string; label: string }[] = [];

  public recoveryStage: string | null = null;
  public waterfall: SolasWaterfallStatus = createInitialWaterfallStatus();

  public earthFaultHv = false;
  public earthFaultLv = false;
  public earthingArchitecture: EarthingArchitecture = 'HRE';
  public hvEarthing: HvEarthingTelemetry = calculateHvEarthingState('HRE', false, true);

  // 440 V Galley Primary Board Emergency Remote Shunt Trip (SOLAS II-2 Reg 5 / BV NR467)
  public galleyShuntTripped = false;

  // SOLAS II-1/42 & 43: Navigation Bridge ABT & 24 V DC Battery UPS State
  public upsBatterySoc = 100.0;
  public upsBusVoltageV = 27.6;
  public upsMode: 'FLOAT_CHARGE' | 'DISCHARGING_BATTERY' | 'EDG_SUSTAINED' | 'DEPLETED' = 'FLOAT_CHARGE';
  public upsDischargeAmps = 0;
  public upsAutonomyMin = 35.0;
  public navAbtState: 'NORMAL' | 'EMERGENCY_ESB' | 'UPS_BATTERY' | 'DEAD' = 'NORMAL';

  public generators: Record<string, GeneratorTelemetry> = {};
  public feederRelays: Record<string, FeederRelayState> = {};
  public buses: Record<BusKey, BusTelemetry>;
  public alarms: SimAlarm[] = [];

  public transformerLoading: Record<string, { kva: number; ratedKva: number; percent: number }> =
    Object.fromEntries(Object.entries(TX_RATED_KVA).map(([id, ratedKva]) => [id, { kva: 0, ratedKva, percent: 0 }]));

  private inrushTimers: Record<string, { extraKw: number; extraKvar: number; decay: number }> = {};
  private pendingAutoSync = new Set<string>();
  private standbyStartCooldown = 0;
  private blackoutDetected = false;
  private recoveryTimer = 0;
  private recoveryStepIdx = 0;

  constructor() {
    const initGen = (
      id: string,
      short: string,
      breakerId: string,
      busId: 'busA' | 'busB' | 'eBus',
      nominalVoltageV: number,
      ratedKw: number,
      running: boolean
    ): GeneratorTelemetry => {
      const ratedKva = Math.round(ratedKw / 0.8);
      const ratedKvar = Math.round(ratedKva * 0.6); // sin(acos(0.8)) = 0.6
      const ratedCurrentAmps = (ratedKva * 1000) / (Math.sqrt(3) * nominalVoltageV);
      return {
        id,
        short,
        breakerId,
        busId,
        nominalVoltageV,
        ratedKw,
        ratedKva,
        ratedKvar,
        ratedCurrentAmps: Number(ratedCurrentAmps.toFixed(1)),
        pickupCurrentAmps: Number((ratedCurrentAmps * 1.05).toFixed(1)), // 105% I_rated IDMT pickup I_s
        running,
        breakerClosed: running,
        runupProgress: running ? 1 : 0,
        govSetpointHz: 60.8,
        avrSetpointPu: 1.015,
        frequencyHz: running ? 60.0 : 0,
        voltageV: running ? nominalVoltageV : 0,
        kw: 0,
        kvar: 0,
        kva: 0,
        powerFactor: 0.85,
        currentAmps: 0,
        loadPercent: 0,
        relays: createInitialRelayState(),
        status: running ? 'ONLINE' : 'STOPPED'
      };
    };

    // Normal sea configuration: the shaft generator carries most of the load, with DG 1 in parallel.
    this.generators = {
      dg1: initGen('dg1', 'DG 1', 'gb1', 'busA', 6600, 3500, true),
      dg2: initGen('dg2', 'DG 2', 'gb2', 'busA', 6600, 3500, false),
      dg3: initGen('dg3', 'DG 3', 'gb3', 'busB', 6600, 3500, false),
      dg4: initGen('dg4', 'DG 4', 'gb4', 'busB', 6600, 3500, false),
      eg: initGen('eg', 'EM GEN', 'egBreaker', 'eBus', 440, 600, false)
    };

    for (const spec of Object.values(LOAD_SPECS)) {
      if (!spec.breakerId) continue;
      const ratedKva = spec.ratedKw / spec.powerFactor;
      const ratedAmps = (ratedKva * 1000) / (Math.sqrt(3) * spec.nominalVoltageV);
      this.feederRelays[spec.breakerId] = {
        breakerId: spec.breakerId,
        name: spec.name,
        currentAmps: 0,
        pickupAmps: Number((ratedAmps * 1.05).toFixed(1)),
        overcurrentTimer: 0,
        idmtTripTimeSec: null,
        idmtProgress: 0,
        overcurrentInjected: false,
        lastTripReason: null
      };
    }

    const initBus = (
      id: BusKey,
      label: string,
      nominalVoltageV: number
    ): BusTelemetry => ({
      id,
      label,
      nominalVoltageV,
      live: false,
      voltageV: 0,
      voltageDipPercent: 0,
      frequencyHz: 0,
      kw: 0,
      kvar: 0,
      kva: 0,
      powerFactor: 1.0,
      currentAmps: 0,
      essentialKw: 0,
      nonEssentialKw: 0,
      thdPercent: 0,
      insulationKohm: nominalVoltageV >= 6600 ? 15000 : 3200
    });

    this.buses = Object.fromEntries(BUS_KEYS.map((id) => [id, initBus(id, BUSES[id][0], BUSES[id][1])])) as Record<BusKey, BusTelemetry>;

    this.pushAlarm('INFO', 'PMS-INIT', 'Power management system ready. Shaft generator and DG 1 share the 6.6 kV board.');
  }

  public queueAutoSync(genId: string): void {
    this.pendingAutoSync.add(genId);
  }

  public cancelAutoSync(genId: string): void {
    this.pendingAutoSync.delete(genId);
  }

  /** Made fast in port: the main engines stay stopped. */
  public moored = false;
  /** A change between the ship's generators and the shore supply that is under way. */
  public handover: 'shore' | 'ship' | null = null;
  private handoverTimer = 0;
  private egStartedForBlackout = false;

  /** The ship alongside with its main engines stopped, on shore power or on two diesel generators. */
  public moor(state: SimState, onShore: boolean): void {
    this.moored = true; this.propulsionThrottle = 0;
    for (const l of SHAFT_LINES) {
      state.running[l.engine] = false; state.shaft[l.key] = { mode: 'OFF', ready: false };
      this.mainEngines[l.key].speed = 0; this.shaftGens[l.key].kw = 0;
    }
    state.running.shore = state.closed.shoreBreaker = onShore;
    for (const id of ['dg1', 'dg2']) { state.running[id] = state.closed[breakerOfGen(id)] = !onShore; this.generators[id].runupProgress = onShore ? 0 : 1; }
  }
  /** Ask to run on shore power, or on the ship's own generators. The supply is changed over without a break. */
  public requestHandover(to: 'shore' | 'ship', state: SimState): string {
    if (!this.moored) return 'Shore power is only available in port.';
    if (this.handover) return 'The change of supply is already under way.';
    if (to === 'ship' && state.running.shore && !state.closed.shoreBreaker) { state.running.shore = false; return 'Shore cables unplugged.'; }
    if ((to === 'shore') === !!state.closed.shoreBreaker) return to === 'shore' ? 'The ship already runs on shore power.' : 'The ship already runs on its own generators.';
    this.handover = to; this.handoverTimer = 0;
    if (to === 'shore') state.running.shore = true; else for (const id of ['dg1', 'dg2']) { state.running[id] = true; this.pendingAutoSync.delete(id); }
    const msg = to === 'shore' ? 'Shore cables plugged in. The ship is matching its voltage and frequency to the shore.' : 'Diesel generators 1 and 2 are starting to take over from the shore.';
    this.pushAlarm('INFO', 'SHORE-ON', msg); return msg;
  }
  private stepHandover(dt: number, state: SimState, onStateMutated?: (msg: string) => void): void {
    if (this.moored) for (const l of SHAFT_LINES) state.running[l.engine] = false;
    if (!this.handover) return;
    this.handoverTimer += dt; let msg: string;
    if (this.handover === 'shore') {
      if (this.handoverTimer < 3) return;
      for (const id of this.islandOf('busA', state).gens) { state.closed[breakerOfGen(id)] = state.running[id] = false; this.pendingAutoSync.delete(id); }
      state.closed.shoreBreaker = true; msg = 'The shore supply has taken over. The diesel generators have stopped.';
    } else {
      if (['dg1', 'dg2'].some((id) => this.generators[id].runupProgress < 0.95)) return;
      state.closed.shoreBreaker = state.running.shore = false; state.closed.gb1 = state.closed.gb2 = true; msg = 'Diesel generators 1 and 2 have taken over. The shore cables are unplugged.';
    }
    this.handover = null; this.pushAlarm('INFO', 'SHORE-ON', msg); onStateMutated?.(msg);
  }

  public reset(): void {
    this.moored = false; this.handover = null; this.egStartedForBlackout = false;
    this.propulsionThrottle = 0.8;
    this.mainEngines = perLine(createMainEngineTelemetry);
    this.shaftGens = perLine(createShaftGenTelemetry);
    this.missingAux = null;
    this.reeferPlugs = 400;
    this.heavyRequests.clear();
    this.pendingSgMode = { port: null, stbd: null };
    this.engineAuxTimer = 0;
    this.standbyPumpTimer = 0;
    this.dutyPump = {};
    this.countedThrusters.clear();
    this.shedTimer = 0;
    this.sgOverloadTimer = { port: 0, stbd: 0 };
    this.lubePumpWear = 0;
    this.pmsAutoStandby = true;
    this.pmsAutoLoadShed = true;
    this.pmsAutoEmergency = true;
    this.pmsIsochronousMode = false;
    this.dgGovernorFaults = { dg1: false, dg2: false, dg3: false, dg4: false };
    this.bessSoc = 84.0;
    this.bessKw = 0;
    this.bessPeakShaving = true;
    this.bessMode = 'STANDBY';
    this.busUvTimer = 0;
    this.busUfTimer = 0;
    this.faultBurstQueue = [];
    this.earthFaultHv = false;
    this.earthFaultLv = false;
    this.earthingArchitecture = 'HRE';
    this.hvEarthing = calculateHvEarthingState('HRE', false, true);
    this.galleyShuntTripped = false;
    this.upsBatterySoc = 100.0;
    this.upsBusVoltageV = 27.6;
    this.upsMode = 'FLOAT_CHARGE';
    this.upsDischargeAmps = 0;
    this.upsAutonomyMin = 35.0;
    this.navAbtState = 'NORMAL';
    this.blackoutDetected = false;
    this.inrushTimers = {};
    this.pendingAutoSync.clear();
    this.standbyStartCooldown = 0;
    this.recoveryStage = null;
    this.recoveryTimer = 0;
    this.recoveryStepIdx = 0;
    this.waterfall = createInitialWaterfallStatus();
    this.alarms = [];

    for (const g of Object.values(this.generators)) {
      const isDefaultRunning = g.id === 'dg1';
      g.running = isDefaultRunning;
      g.breakerClosed = isDefaultRunning;
      g.runupProgress = isDefaultRunning ? 1 : 0;
      g.avrSetpointPu = 1.015;
      g.govSetpointHz = 60.8;
      g.frequencyHz = isDefaultRunning ? 60.0 : 0;
      g.voltageV = isDefaultRunning ? g.nominalVoltageV : 0;
      g.kw = 0;
      g.kvar = 0;
      g.kva = 0;
      g.currentAmps = 0;
      g.loadPercent = 0;
      g.relays = createInitialRelayState();
      g.status = isDefaultRunning ? 'ONLINE' : 'STOPPED';
    }

    for (const fr of Object.values(this.feederRelays)) {
      fr.currentAmps = 0;
      fr.overcurrentTimer = 0;
      fr.idmtTripTimeSec = null;
      fr.idmtProgress = 0;
      fr.overcurrentInjected = false;
      fr.lastTripReason = null;
    }

    this.pushAlarm('INFO', 'PMS-INIT', 'Power management system ready. Shaft generator and DG 1 share the 6.6 kV board.');
  }

  public pushAlarm(severity: SimAlarm['severity'], code: string, message: string): void {
    // Avoid spamming duplicate unacknowledged code at top of list
    if (this.alarms.length > 0 && this.alarms[0].code === code && this.alarms[0].message === message) {
      return;
    }
    const now = new Date();
    const time = now.toTimeString().slice(0, 8);
    this.alarms.unshift({
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      time,
      severity,
      code,
      message,
      acknowledged: false
    });
    if (this.alarms.length > 25) this.alarms.pop();
  }

  public acknowledgeAllAlarms(): void {
    for (const a of this.alarms) a.acknowledged = true;
  }

  /**
   * Validate breaker operation against ETO safety interlocks (Shore Power, ESB Walking-Beam, Galley Shunt).
   */
  public validateBreakerToggle(
    breakerId: string,
    state: SimState,
    _live: Set<string>
  ): { allowed: boolean; reason?: string } {
    const isCurrentlyClosed = !!state.closed[breakerId];
    // Pressing a waiting thruster again cancels the request.
    if (this.heavyRequests.delete(breakerId)) return { allowed: false, reason: `Start request for ${byId[edgeById[breakerId].to].name} cancelled.` };
    // Opening a breaker is always permitted
    if (isCurrentlyClosed) {
      if (['gb1', 'gb2', 'gb3', 'gb4'].includes(breakerId)) {
        this.pendingAutoSync.delete(`dg${breakerId.slice(2)}`);
      }
      return { allowed: true };
    }

    // 1. Shore connection interlock: cannot close shoreBreaker if any main DG breaker is closed on connected bus
    if (breakerId === 'shoreBreaker') {
      if (!this.moored) return { allowed: false, reason: 'Shore power is only available in port.' };
      const connectedDgs = ['gb1', 'gb2', ...(state.closed.tie ? ['gb3', 'gb4'] : [])];
      if (connectedDgs.some((gb) => state.closed[gb]) || this.shaftSupplies(this.islandOf('busA', state), state).length) {
        this.pushAlarm(
          'WARNING',
          'INTLK-SHORE',
          'Shore breaker blocked: open the generator and shaft generator breakers on this section first (cold-ironing interlock).'
        );
        return {
          allowed: false,
          reason:
            'Interlock: the shore supply cannot run in parallel with ship generators. Open their breakers and the shaft generator breakers on this section first.'
        };
      }
      state.running.shore = true; // closing the breaker plugs the cables in as well
      this.pushAlarm('INFO', 'SHORE-ON', '6.6 kV Shore Connection (Cold Ironing) breaker closed onto Main Bus A.');
      return { allowed: true };
    }

    // 2. Main DG breakers: auto-start & auto-synchronize onto the bus
    if (['gb1', 'gb2', 'gb3', 'gb4'].includes(breakerId)) {
      const shoreOnThisBus =
        state.closed.shoreBreaker && (breakerId === 'gb1' || breakerId === 'gb2' || state.closed.tie);
      if (shoreOnThisBus) {
        this.pushAlarm(
          'WARNING',
          'INTLK-DG-SHORE',
          `${edgeById[breakerId].name} blocked: Shore power is currently feeding the main bus. Open Shore Breaker first.`
        );
        return {
          allowed: false,
          reason: 'INTERLOCK BLOCKED: Disconnect Shore Supply before closing a ship generator breaker.'
        };
      }

      const genId = `dg${breakerId.slice(2)}` as 'dg1' | 'dg2' | 'dg3' | 'dg4';
      const gen = this.generators[genId];
      if (!state.running[genId]) {
        state.running[genId] = true;
        this.pendingAutoSync.add(genId);
        this.pushAlarm(
          'INFO',
          'AUTO-START-SYNC',
          `${gen.short} starting — PMS will auto-synchronize and close breaker automatically.`
        );
        return {
          allowed: false,
          reason: `${gen.short} starting — PMS will auto-synchronize and close breaker automatically.`
        };
      }
      if (gen && gen.runupProgress < 0.95) {
        this.pendingAutoSync.add(genId);
        this.pushAlarm(
          'INFO',
          'GEN-RUNUP',
          `${gen.short} ramping up (${Math.round(gen.runupProgress * 100)}%) — will auto-sync and close at rated V/Hz.`
        );
        return {
          allowed: false,
          reason: `${gen.short} ramping up (${Math.round(gen.runupProgress * 100)}%) — auto-synchronizing shortly.`
        };
      }
      // Automatic synchronization when running at rated speed/voltage
      this.pendingAutoSync.delete(genId);
      return { allowed: true };
    }

    if (breakerId === 'tie' && state.closed.shoreBreaker && (state.closed.gb3 || state.closed.gb4 || shaftGenSupplies(state, SHAFT_LINES[1]))) {
      return { allowed: false, reason: 'Interlock: Bus B is on ship generators and Bus A on shore power. Open the Bus B generator and shaft generator breakers first.' };
    }
    const line = SHAFT_LINES.find((l) => l.breaker === breakerId);
    if (line && state.shaft[line.key].mode === 'PTO' && this.onShore(this.islandOf(line.bus, state), state)) {
      return { allowed: false, reason: 'Interlock: disconnect the shore supply before connecting the shaft generator.' };
    }

    // Two unsynchronized 6.6 kV islands must not be joined through the lower-voltage boards.
    const parallel = this.unsafeParallel({ ...state, closed: { ...state.closed, [breakerId]: true } });
    if (parallel && !this.unsafeParallel(state)) {
      const reason = `Interlock: closing this would join two unsynchronized systems through the ${edgeById[parallel].name}. Close the upstream bus tie first, or open one transformer.`;
      this.pushAlarm('WARNING', 'INTLK-PARALLEL', reason);
      return { allowed: false, reason };
    }

    // Heavy consumers wait until the online generators can carry them.
    if (THRUSTER_FEEDS.includes(breakerId)) {
      const target = byId[edgeById[breakerId].to], needKw = LOAD_SPECS[target.id].ratedKw;
      const island = this.islandOf(target.id === 'bow' ? 'busA' : 'busB', state);
      if (this.spareKw(island, state) >= needKw) return { allowed: true };
      if (this.pmsAutoStandby && this.nextStandby(island, state)) {
        this.heavyRequests.add(breakerId);
        const reason = `${target.name} is waiting: the PMS is starting generators to free ${needKw.toLocaleString()} kW. It will start by itself.`;
        this.pushAlarm('INFO', 'PMS-HEAVY-REQ', reason);
        return { allowed: false, reason };
      }
      const reason = `${target.name} blocked: it needs ${needKw.toLocaleString()} kW and only ${Math.round(Math.max(0, this.spareKw(island, state))).toLocaleString()} kW is spare. Start another generator or cut load.`;
      this.pushAlarm('WARNING', 'PMS-HEAVY-BLOCK', reason);
      return { allowed: false, reason };
    }

    // 3. ESB Walking-Beam Interlock: Normal ESB Tie and Emergency DG Breaker cannot both be closed
    if (breakerId === 'esbTieFeed' && state.closed.egBreaker) {
      this.pushAlarm(
        'WARNING',
        'INTLK-ESB',
        'The emergency board cannot take the main supply while its own generator feeds it.'
      );
      return {
        allowed: false,
        reason: 'Open the emergency generator breaker first: only one supply may feed the emergency board.'
      };
    }
    if (breakerId === 'egBreaker' && state.closed.esbTieFeed) {
      this.pushAlarm(
        'WARNING',
        'INTLK-ESB',
        'The emergency generator cannot feed its board while the main supply does.'
      );
      return {
        allowed: false,
        reason: 'Open the supply from the main board first: only one supply may feed the emergency board.'
      };
    }

    // 4. Shunt Trip Interlock: Prevent closing 440 V Galley ACB if Emergency Shunt Trip is active
    if (breakerId === 'galley440Feed' && this.galleyShuntTripped) {
      this.pushAlarm(
        'WARNING',
        'SHUNT-BLOCKED',
        'The galley breaker cannot close while the emergency stop is pressed.'
      );
      return {
        allowed: false,
        reason: 'Reset the galley emergency stop first.'
      };
    }

    return { allowed: true };
  }

  /** The two 6.6 kV sections, as one island when the bus tie is closed. */
  private islands(state: SimState): Island[] {
    return state.closed.tie
      ? [{ buses: ['busA', 'busB'], gens: [...mainGenIds] }]
      : [{ buses: ['busA'], gens: ['dg1', 'dg2'] }, { buses: ['busB'], gens: ['dg3', 'dg4'] }];
  }
  private islandOf(bus: 'busA' | 'busB', state: SimState): Island {
    return this.islands(state).find((i) => i.buses.includes(bus))!;
  }
  private onlineGens(island: Island): GeneratorTelemetry[] {
    return island.gens.map((id) => this.generators[id]).filter((g) => g.running && g.breakerClosed && g.runupProgress >= 0.9);
  }
  private dieselKw(island: Island): number {
    return this.onlineGens(island).reduce((sum, g) => sum + g.ratedKw, 0);
  }
  private islandLoadKw(island: Island): number {
    return island.buses.reduce((sum, b) => sum + this.buses[b].kw, 0);
  }
  private onShore(island: Island, state: SimState): boolean {
    return island.buses.includes('busA') && !!state.running.shore && !!state.closed.shoreBreaker;
  }
  private capacityKw(island: Island, state: SimState): number {
    if (this.onShore(island, state)) return SHORE_KW;
    return this.dieselKw(island) + this.shaftSupplies(island, state).reduce((sum, l) => sum + this.shaftGens[l.key].limitKw, 0);
  }
  /** The shaft lines whose generators feed this island. */
  private shaftSupplies(island: Island, state: SimState): ShaftLine[] {
    return SHAFT_LINES.filter((l) => island.buses.includes(l.bus) && shaftGenSupplies(state, l));
  }
  private spareKw(island: Island, state: SimState): number {
    // A thruster that has just been switched on does not show in the bus load yet.
    const starting = THRUSTER_FEEDS.filter((b) => state.closed[b] && !this.countedThrusters.has(b) && island.buses.includes(edgeById[b].from as 'busA' | 'busB'));
    return this.capacityKw(island, state) * 0.88 - this.islandLoadKw(island) - starting.reduce((sum, b) => sum + LOAD_SPECS[edgeById[b].to].ratedKw, 0);
  }
  private nextStandby(island: Island, state: SimState): MainGenId | undefined {
    return island.gens.find((id) => !state.closed[breakerOfGen(id)]);
  }
  /** Start the next diesel generator unless one is already on its way. Returns it, or undefined if none was started. */
  private startNext(island: Island, state: SimState): MainGenId | undefined {
    if (this.pendingAutoSync.size > 0 || this.standbyStartCooldown > 0 || this.onShore(island, state)) return undefined;
    const id = this.nextStandby(island, state);
    if (!id) return undefined;
    this.standbyStartCooldown = 3;
    state.running[id] = true;
    this.pendingAutoSync.add(id);
    return id;
  }
  /** The tie breaker that joins two separately supplied boards while the tie above them is open, if any. */
  private unsafeParallel(state: SimState): string | null {
    const on = (ids: string[]) => ids.every((b) => state.closed[b]);
    const live = powered(state);
    const bothFed = (g: FeedGroup) => g.feeds.every((f) => on(f.breakers) && live.has(f.from));
    const [consumer, , lv] = FEED_GROUPS;
    if (!state.closed.tie && state.closed.lvTie && bothFed(lv)) return 'lvTie';
    if (!state.closed.lvTie && state.closed.consumerTie && bothFed(consumer) && !(state.closed.tie && bothFed(lv))) return 'consumerTie';
    return null;
  }

  /** Whether the main engine may start, and what is missing if not. */
  public engineStartBlock(live: Set<string>): string | null {
    if (this.moored) return 'The ship is moored, so its main engines stay stopped.';
    const missing = ENGINE_AUX.filter((a) => !a.pumps.some((p) => live.has(p))).map((a) => a.label);
    return missing.length ? `Main engines start blocked: no ${missing.join(', no ')}. Start the pumps on MCC 1 and MCC 2 first.` : null;
  }

  /** Ask for a shaft generator mode. Leaving PTO waits until the other generators can carry the ship. */
  public requestShaftGenMode(line: ShaftLine, mode: ShaftGenMode, state: SimState): string {
    const current = state.shaft[line.key].mode, name = `${line.label} shaft generator`;
    if (mode === current && !this.pendingSgMode[line.key]) return `${name} is already in ${mode}.`;
    if (mode === 'PTO' && this.onShore(this.islandOf(line.bus, state), state)) return 'Interlock: disconnect the shore supply before connecting a shaft generator.';
    this.pendingSgMode[line.key] = mode === current ? null : mode;
    const names = { PTO: 'PTO: generate for the ship', PTI: 'PTI: boost the propeller', OFF: 'off' };
    const msg = `${name} ordered to ${names[mode]}.${mode !== 'PTO' && shaftGenSupplies(state, line) ? ' The PMS first moves its load to the other generators.' : ''}`;
    this.pushAlarm('INFO', 'SG-MODE', msg);
    return msg;
  }

  /** What a load draws right now when it is connected, before any start-up surge. */
  public demandKw(id: string, state: SimState): number {
    const spec = LOAD_SPECS[id];
    const line = SHAFT_LINES.find((l) => l.converter === id);
    if (line) return state.shaft[line.key].mode === 'PTI' ? Math.max(0, -this.shaftGens[line.key].kw) : 0;
    if (id.startsWith('reeferUnit')) return this.reeferPlugs / REEFER_KEYS.length * REEFER.averageKw;
    return spec.ratedKw;
  }

  /** Shaft speed, engine auxiliaries and shaft generator modes. Runs before the network is solved. */
  private stepPropulsion(dt: number, state: SimState, onStateMutated?: (msg: string) => void): void {
    const live = powered(state);
    const report = (severity: SimAlarm['severity'], code: string, msg: string) => { this.pushAlarm(severity, code, msg); onStateMutated?.(msg); };

    // Standby pumps: the pressure switch starts the other pump of the pair when the duty pump stops.
    const lost = ENGINE_AUX.filter((a) => !a.pumps.some((p) => live.has(p)));
    for (const a of ENGINE_AUX) this.dutyPump[a.label] = a.pumps.find((p) => live.has(p)) ?? this.dutyPump[a.label] ?? a.pumps[0];
    const standby = lost.flatMap((a) => a.pumps.filter((p) => p !== this.dutyPump[a.label])).find((p) => !state.closed[`${p}Feed`] && live.has(edgeById[`${p}Feed`].from));
    this.standbyPumpTimer = this.pmsAutoStandby && standby && !this.waterfall.active ? this.standbyPumpTimer + dt : 0;
    if (standby && this.standbyPumpTimer > 1.5) {
      this.standbyPumpTimer = 0;
      state.closed[`${standby}Feed`] = true;
      this.notifyBreakerChanged(`${standby}Feed`, true, powered(state));
      report('WARNING', 'STBY-PUMP', `${byId[standby].name} started automatically: the duty pump stopped.`);
    }

    // The engines protect themselves: no oil, cooling water or fuel means shutdown.
    const running = SHAFT_LINES.filter((l) => state.running[l.engine]);
    this.missingAux = running.length && lost.length ? lost.map((a) => a.label).join(', ') : null;
    this.engineAuxTimer = this.missingAux ? this.engineAuxTimer + dt : 0;
    this.auxTripInSec = Math.max(0, ENGINE_AUX_TRIP_SEC - this.engineAuxTimer);
    if (this.missingAux && this.auxTripInSec <= 0) {
      for (const l of running) state.running[l.engine] = false;
      this.engineAuxTimer = 0;
      report('CRITICAL', 'ME-SHUTDOWN', `${running.length > 1 ? 'Both main engines' : byId[running[0].engine].short} shut down: lost ${this.missingAux}. Restore the pumps, then restart.`);
      this.missingAux = null;
    }

    // Before a shaft generator drops off, the generators that stay must be able to carry its island.
    const order = (l: ShaftLine) => state.running[l.engine] ? this.propulsionThrottle : 0;
    const slowing = (l: ShaftLine) => order(l) < SHAFT_GEN.minShaft + 0.02;
    const leaves = (l: ShaftLine) => slowing(l) || !!this.missingAux || (this.pendingSgMode[l.key] !== null && this.pendingSgMode[l.key] !== 'PTO');
    for (const line of SHAFT_LINES) {
      const { key, label } = line, sg = this.shaftGens[key], me = this.mainEngines[key], shaft = state.shaft[key];
      const island = this.islandOf(line.bus, state), supplying = shaftGenSupplies(state, line), pending = this.pendingSgMode[key];
      const engineOn = !!state.running[line.engine];
      const staying = this.dieselKw(island) + this.shaftSupplies(island, state).filter((l) => !leaves(l)).reduce((sum, l) => sum + this.shaftGens[l.key].limitKw, 0);
      const shipKw = this.islandLoadKw(island) + (pending === 'PTI' ? 800 : 0);
      const covered = staying * 0.88 >= shipKw || !this.pmsAutoStandby || !this.nextStandby(island, state);
      sg.waitingFor = null;
      if (supplying && leaves(line) && !covered) {
        sg.waitingFor = 'other generators to take the load';
        const started = this.startNext(island, state);
        if (started) report('INFO', 'PMS-SG-HANDOVER', `PMS starting ${byId[started].short}: it takes over from the ${label.toLowerCase()} shaft generator.`);
      }
      if (pending && (!supplying || covered)) {
        shaft.mode = pending;
        this.pendingSgMode[key] = null;
        report('INFO', 'SG-MODE', `${label} shaft generator ${pending === 'PTO' ? `in PTO: feeding ${line.bus === 'busA' ? 'Bus A' : 'Bus B'}` : pending === 'PTI' ? 'in PTI: motoring to boost the propeller' : 'off'}.`);
      }

      // Shaft speed follows the telegraph; the governor holds minimum generator speed until the handover is done.
      const hold = engineOn && supplying && slowing(line) && !covered;
      const target = hold ? Math.max(order(line), SHAFT_GEN.minShaft + 0.01) : order(line);
      const rate = (engineOn ? 0.06 : 0.09) * dt;
      me.speed += Math.max(-rate, Math.min(rate, target - me.speed));
      const ready = me.speed >= SHAFT_GEN.minShaft;
      if (ready !== shaft.ready) {
        shaft.ready = ready;
        if (shaft.mode !== 'OFF') report(ready ? 'INFO' : 'WARNING', 'SG-SPEED', ready ? `${label} shaft speed is high enough: shaft generator available.` : `${label} shaft generator off the board: the shaft is below ${Math.round(SHAFT_GEN.minShaft * MAIN_ENGINE.ratedRpm)} rpm.`);
      }
      sg.limitKw = ready ? SHAFT_GEN.ratedKw * Math.min(1, me.speed / SHAFT_GEN.fullShaft) : 0;

      // PTI power is capped by what the island has spare, shared between the machines that are motoring on it.
      if (shaft.mode === 'PTI') {
        const motoring = SHAFT_LINES.filter((l) => island.buses.includes(l.bus) && state.shaft[l.key].mode === 'PTI');
        const drawn = Math.max(0, -sg.kw), allDrawn = motoring.reduce((sum, l) => sum + Math.max(0, -this.shaftGens[l.key].kw), 0);
        const able = engineOn && ready && live.has(line.converter);
        const wanted = able ? Math.min(SHAFT_GEN.ptiKw, sg.limitKw) : 0;
        const room = (this.capacityKw(island, state) * 0.8 - (this.islandLoadKw(island) - allDrawn)) / motoring.length;
        if (able && room < wanted) {
          sg.waitingFor = 'diesel generator capacity';
          const started = this.pmsAutoStandby ? this.startNext(island, state) : undefined;
          if (started) report('INFO', 'PMS-PTI', `PMS starting ${byId[started].short} to supply the ${label.toLowerCase()} shaft motor.`);
        }
        const goal = Math.max(0, Math.min(wanted, room));
        sg.kw = -(able ? drawn + Math.max(-2500 * dt, Math.min(800 * dt, goal - drawn)) : 0);
        sg.kvar = 0;
      } else if (!shaftGenSupplies(state, line)) {
        sg.kw = 0;
        sg.kvar = 0;
      }
      sg.loadPercent = sg.limitKw > 0 ? Math.round(Math.abs(sg.kw) / sg.limitKw * 100) : 0;

      me.rpm = me.speed * MAIN_ENGINE.ratedRpm;
      me.propellerKw = MAIN_ENGINE.mcrKw * MAIN_ENGINE.propellerShare * me.speed ** 3;
      me.powerKw = engineOn ? Math.max(0, me.propellerKw + (sg.kw > 0 ? sg.kw / SHAFT_GEN.efficiency : sg.kw * SHAFT_GEN.efficiency)) : 0;
      me.loadPercent = Math.round(me.powerKw / MAIN_ENGINE.mcrKw * 100);
    }
    // Hull resistance follows the cube of speed as well, so the ship's speed comes from the power of both propellers.
    this.shipSpeedKn = MAIN_ENGINE.serviceSpeedKn * Math.cbrt(SHAFT_LINES.reduce((sum, l) => sum + this.mainEngines[l.key].speed ** 3, 0) / SHAFT_LINES.length);
  }

  public tripGalleyShunt(state: SimState): string {
    this.galleyShuntTripped = true;
    state.closed.galley440Feed = false;
    this.pushAlarm(
      'CRITICAL',
      'SHUNT-TRIP',
      'The emergency stop at the galley door cut the power to the ovens, fryers and fans (SOLAS II-2 Reg 5).'
    );
    return 'Galley emergency stop pressed: ovens, fryers and fans are off.';
  }

  public resetGalleyShunt(): string {
    this.galleyShuntTripped = false;
    this.pushAlarm(
      'INFO',
      'SHUNT-RESET',
      'Galley Emergency Shunt Trip station reset to ARMED. 440 V Galley ACB can now be re-closed.'
    );
    return 'Galley Shunt Trip reset to ARMED. Breaker can now be closed.';
  }

  private lastState: SimState | null = null;
  public notifyBreakerChanged(breakerId: string, isClosed: boolean, live: Set<string>, state?: SimState): void {
    if (!isClosed) return;
    // If main generator breaker is closed manually after a blackout, prevent simultaneous load energization
    // and initiate SOLAS Sequential Waterfall from Stage 2 (T = 10s).
    if (['gb1', 'gb2', 'gb3', 'gb4'].includes(breakerId) && this.blackoutDetected && state && !this.waterfall.active) {
      this.blackoutDetected = false;
      for (const b of MAIN_BLACKOUT_SHED_BREAKERS) {
        if (b !== 'txAFeed' && b !== 'txBFeed') state.closed[b] = false;
      }
      this.startPmsRecovery(state, 10);
      return;
    }

    // Find any load controlled by this breaker to trigger starting inrush current spike
    for (const spec of Object.values(LOAD_SPECS)) {
      if (spec.breakerId === breakerId && live.has(spec.busId) && !SHAFT_LINES.some((l) => l.converter === spec.id) && spec.inrushMultiplier > 1.2) {
        const baseKw = this.demandKw(spec.id, state ?? this.lastState!);
        const baseKvar = baseKw * Math.tan(Math.acos(spec.powerFactor));
        this.inrushTimers[spec.id] = {
          extraKw: baseKw * Math.min(1.6, (spec.inrushMultiplier - 1) * 0.35),
          extraKvar: baseKvar * (spec.inrushMultiplier - 1) * 0.85,
          decay: 1.0
        };
        this.pushAlarm(
          'INFO',
          'INRUSH-START',
          `${spec.name} started (${spec.startingMethod}, ${spec.inrushMultiplier.toFixed(1)}× inrush transient).`
        );
      }
    }
  }

  public toggleFeederOvercurrent(breakerId: string): string {
    const fr = this.feederRelays[breakerId];
    if (!fr) return '';
    fr.overcurrentInjected = !fr.overcurrentInjected;
    if (fr.overcurrentInjected) {
      this.pushAlarm(
        'WARNING',
        'ANSI-51-PICKUP',
        `${fr.name} draws 2.2 times its limit. Its breaker will open soon (ANSI 51).`
      );
      return `${fr.name} draws 2.2 times its limit. Its breaker will open soon.`;
    } else {
      fr.overcurrentTimer = 0;
      fr.idmtProgress = 0;
      return `Cleared overload injection on ${fr.name}.`;
    }
  }

  public triggerBlackout(state: SimState): string {
    for (const id of ['dg1', 'dg2', 'dg3', 'dg4']) {
      state.running[id] = false;
      state.closed[`gb${id.slice(2)}`] = false;
    }
    // Shed all main HV & LV load feeders via Undervoltage Release (UVR) so loads NEVER re-energize simultaneously
    for (const b of MAIN_BLACKOUT_SHED_BREAKERS) {
      state.closed[b] = false;
    }
    // Open normal ESB tie via UVR before Emergency DG auto-starts
    state.closed.esbTieFeed = false;
    state.running.shore = false;
    state.closed.shoreBreaker = false;
    state.closed.bessBreaker = false;
    this.heavyRequests.clear();
    this.bessKw = 0;
    this.bessMode = 'OFFLINE';
    this.pendingAutoSync.clear();
    this.recoveryStage = null;
    this.waterfall = createInitialWaterfallStatus();
    this.blackoutDetected = true;
    state.upsBatteryLive = true;
    this.navAbtState = 'UPS_BATTERY';
    this.upsMode = 'DISCHARGING_BATTERY';
    this.upsDischargeAmps = 58.3;
    this.pushAlarm(
      'CRITICAL',
      'BLACKOUT',
      'All generators stopped and the main switchboards are dead. The emergency generator is starting.'
    );
    this.pushAlarm(
      'INFO',
      'UPS-0MS-BRIDGE',
      'The 24 V battery feeds the bridge and radios without a break (SOLAS II-1/42 and 43).'
    );
    return 'Blackout. The main switchboards are dead and a battery feeds the bridge.';
  }

  public testUpsSwitchover(state: SimState): string {
    state.closed.navFeed = false;
    state.closed.navEmFeed = false;
    this.navAbtState = 'UPS_BATTERY';
    this.upsMode = 'DISCHARGING_BATTERY';
    this.upsDischargeAmps = 58.3;
    this.pushAlarm(
      'INFO',
      'UPS-TEST',
      'Both supplies of the bridge were opened. The 24 V battery took over without a break (SOLAS II-1/43).'
    );
    return 'The battery now feeds the bridge. Close the navigation bridge breaker to return to the main supply.';
  }

  public startPmsRecovery(state: SimState, startAtSec = 0): string {
    // Ensure all non-restored main feeders are open before starting sequential waterfall
    for (const b of MAIN_BLACKOUT_SHED_BREAKERS) {
      state.closed[b] = false;
    }
    const timeScale = this.waterfall.timeScale || 2.5;
    this.waterfall = {
      active: true,
      completed: false,
      elapsedSec: startAtSec,
      totalDurationSec: 55,
      progressPercent: Math.round((startAtSec / 55) * 100),
      currentStageIndex: -1,
      currentStage: SOLAS_WATERFALL_STAGES[0],
      timeScale
    };
    this.blackoutDetected = false;
    this.recoveryTimer = startAtSec;
    this.recoveryStepIdx = 1;
    // Immediately execute Stage 1 (and Stage 2 if starting at 10s)
    this.advanceWaterfallStages(state);
    this.pushAlarm(
      'INFO',
      'SOLAS-WATERFALL',
      'Recovery after the blackout has started. Loads return in five stages.'
    );
    return this.recoveryStage || 'Recovery has started.';
  }

  public setWaterfallTimeScale(scale: number): void {
    this.waterfall.timeScale = scale;
  }

  private advanceWaterfallStages(state: SimState, onStateMutated?: (msg: string) => void): void {
    const t = this.waterfall.elapsedSec;
    let targetStageIdx = 0;
    for (let i = 0; i < SOLAS_WATERFALL_STAGES.length; i++) {
      if (t >= SOLAS_WATERFALL_STAGES[i].startSec) {
        targetStageIdx = i;
      }
    }

    while (this.waterfall.currentStageIndex < targetStageIdx) {
      const nextIdx = this.waterfall.currentStageIndex + 1;
      const stg = SOLAS_WATERFALL_STAGES[nextIdx];
      this.waterfall.currentStageIndex = nextIdx;
      this.waterfall.currentStage = stg;

      for (const src of stg.sourcesToStart) {
        state.running[src] = true;
        if (this.generators[src]) {
          this.generators[src].running = true;
          this.generators[src].runupProgress = 1.0;
        }
      }
      for (const brk of stg.breakersToClose) {
        state.closed[brk] = true;
        this.notifyBreakerChanged(brk, true, powered(state), state);
      }

      this.recoveryStage = `Stage ${stg.stageNumber}/5 (${stg.timeWindowLabel}): ${stg.description}`;
      this.pushAlarm('INFO', `SOLAS-STG-${stg.stageNumber}`, this.recoveryStage);
      onStateMutated?.(this.recoveryStage);
    }
  }

  public setEarthingArchitecture(arch: EarthingArchitecture): string {
    this.earthingArchitecture = arch;
    const hvLive = this.buses.busA.live || this.buses.busB.live;
    this.hvEarthing = calculateHvEarthingState(this.earthingArchitecture, this.earthFaultHv, hvLive);
    if (arch === 'HRE') {
      if (this.earthFaultHv) {
        this.pushAlarm(
          'CRITICAL',
          'ANSI-67N',
          'One phase of the 6.6 kV system touches the hull. The 381 Ω resistor limits the current to 10 A (ANSI 67N).'
        );
      } else {
        this.pushAlarm(
          'INFO',
          'HRE-MODE',
          '6.6 kV Switchboard Earthing switched to High-Resistance Earthed (HRE) System (381 Ω NER, 10 A ground fault limit).'
        );
      }
      return 'Switched 6.6 kV busbar earthing to High-Resistance Earthed (HRE) System (NER = 381 Ω, I_ef = 10.0 A limit).';
    } else {
      if (this.earthFaultHv) {
        this.pushAlarm(
          'WARNING',
          'IMD-6.6KV',
          '6.6 kV Unearthed IT System Earth Fault! Insulation = 14 kΩ, Neutral V_N = 3810 V (High capacitive arcing overvoltage risk).'
        );
      } else {
        this.pushAlarm(
          'INFO',
          'IT-MODE',
          '6.6 kV Switchboard Earthing switched to Unearthed IT System (Insulated Neutral with IMD monitoring).'
        );
      }
      return 'Switched 6.6 kV busbar earthing to Unearthed IT System.';
    }
  }

  public toggleEarthFault(level: 'hv' | 'lv'): string {
    if (level === 'hv') {
      this.earthFaultHv = !this.earthFaultHv;
      const hvLive = this.buses.busA.live || this.buses.busB.live;
      this.hvEarthing = calculateHvEarthingState(this.earthingArchitecture, this.earthFaultHv, hvLive);
      if (this.earthFaultHv) {
        if (this.earthingArchitecture === 'HRE') {
          this.pushAlarm(
            'CRITICAL',
            'ANSI-67N',
            'One phase of the 6.6 kV system touches the hull. The 381 Ω resistor limits the current to 10 A (ANSI 67N).'
          );
          return 'Earth fault on 6.6 kV: the current is limited to 10 A.';
        } else {
          this.pushAlarm(
            'WARNING',
            'IMD-6.6KV',
            '6.6 kV IT-System Earth Fault detected! Insulation dropped to 14 kΩ, Neutral V_N = 3810 V. Bus remains online (insulated neutral).'
          );
          return 'Injected 6.6 kV Earth Fault (14 kΩ, V_N = 3810 V) in Unearthed IT System.';
        }
      } else {
        this.pushAlarm('INFO', 'IMD-6.6KV-CLR', '6.6 kV Earth Fault cleared. Neutral voltage V_N = 0 V, Insulation restored to 15.0 MΩ.');
        return '6.6 kV Earth Fault cleared (V_N = 0 V, I_ef = 0.0 A).';
      }
    } else {
      this.earthFaultLv = !this.earthFaultLv;
      if (this.earthFaultLv) {
        this.pushAlarm(
          'WARNING',
          'IMD-440V',
          'The insulation of the 440 V system dropped to 8 kΩ. Open one breaker at a time to find the damaged cable.'
        );
        return 'Earth fault on 440 V: the first one gives an alarm and nothing trips.';
      } else {
        this.pushAlarm('INFO', 'IMD-440V-CLR', '440 V Earth Fault cleared. Insulation restored to 3.2 MΩ.');
        return '440 V Earth Fault cleared.';
      }
    }
  }

  /**
   * Main quasi-steady-state simulation step (called every frame or 50-100ms tick).
   * Returns true if any breaker or generator state was automatically mutated by PMS/Protection.
   */
  public step(dt: number, state: SimState, onStateMutated?: (msg: string) => void): void {
    const clampedDt = Math.min(dt, 0.15);
    this.lastState = state;
    this.stepHandover(clampedDt, state, onStateMutated);
    this.stepPropulsion(clampedDt, state, onStateMutated);
    const parallel = this.unsafeParallel(state);
    if (parallel) {
      state.closed[parallel] = false;
      const msg = `${edgeById[parallel].name} opened by interlock: the two sides are no longer synchronized.`;
      this.pushAlarm('WARNING', 'INTLK-PARALLEL', msg);
      onStateMutated?.(msg);
    }
    const live = powered(state);

    // 1. Update generator start-up / run-up ramps
    for (const [id, gen] of Object.entries(this.generators)) {
      gen.running = !!state.running[id];
      gen.breakerClosed = !!state.closed[gen.breakerId];
      if (gen.running) {
        gen.runupProgress = Math.min(1, gen.runupProgress + clampedDt * 0.55);
      } else {
        gen.runupProgress = Math.max(0, gen.runupProgress - clampedDt * 0.8);
        gen.kw = 0;
        gen.kvar = 0;
        gen.kva = 0;
        gen.currentAmps = 0;
        gen.loadPercent = 0;
        gen.frequencyHz = gen.runupProgress * 60.0;
        gen.voltageV = gen.runupProgress * gen.nominalVoltageV;
        gen.status = 'STOPPED';
      }
    }

    // 2. Decay motor-starting inrush transients (smooth ~3.2s realistic AVR recovery)
    let totalInrushKvarHv = 0;
    let totalInrushKvarLv = 0;
    for (const [loadId, timer] of Object.entries(this.inrushTimers)) {
      timer.decay = Math.max(0, timer.decay - clampedDt * 0.36);
      if (timer.decay <= 0.01) {
        delete this.inrushTimers[loadId];
      } else {
        const spec = LOAD_SPECS[loadId];
        if (spec.nominalVoltageV >= 6600) totalInrushKvarHv += timer.extraKvar * timer.decay;
        else totalInrushKvarLv += timer.extraKvar * timer.decay;
      }
    }

    // SOLAS II-1/42 & 43: Navigation Bridge ABT & 24 V DC Battery UPS State Machine
    const navNormalLive = live.has('consumerB') && !!state.closed.navFeed;
    const navEmergencyLive = (live.has('txEm') && !!state.closed.navEmFeed) || (live.has('eBus') && !!state.closed.eRadioFeed);

    if (navNormalLive) {
      this.navAbtState = 'NORMAL';
      this.upsMode = 'FLOAT_CHARGE';
      this.upsDischargeAmps = 0;
      this.upsBatterySoc = Math.min(100, this.upsBatterySoc + clampedDt * 0.85);
      this.upsBusVoltageV = Number((this.upsBatterySoc >= 99.5 ? 27.6 : 26.8 + (this.upsBatterySoc / 100) * 0.6).toFixed(1));
      this.upsAutonomyMin = Math.round((this.upsBatterySoc / 100) * 35.0);
      state.upsBatteryLive = true;
    } else if (navEmergencyLive) {
      this.navAbtState = 'EMERGENCY_ESB';
      this.upsMode = 'EDG_SUSTAINED';
      this.upsDischargeAmps = 0;
      this.upsBatterySoc = Math.min(100, this.upsBatterySoc + clampedDt * 0.65);
      this.upsBusVoltageV = Number((this.upsBatterySoc >= 99.5 ? 27.4 : 26.6 + (this.upsBatterySoc / 100) * 0.6).toFixed(1));
      this.upsAutonomyMin = Math.round((this.upsBatterySoc / 100) * 35.0);
      state.upsBatteryLive = true;
    } else if (this.upsBatterySoc > 0) {
      this.navAbtState = 'UPS_BATTERY';
      this.upsMode = 'DISCHARGING_BATTERY';
      this.upsDischargeAmps = 58.3; // 24 V DC discharge equivalent
      this.upsBatterySoc = Math.max(0, this.upsBatterySoc - clampedDt * 0.45);
      // Realistic lead-acid/LiFePO4 24V DC discharge voltage curve: 25.4 V -> 21.0 V cutoff
      this.upsBusVoltageV = Number((21.0 + (this.upsBatterySoc / 100) * 4.4).toFixed(1));
      this.upsAutonomyMin = Math.max(1, Math.round((this.upsBatterySoc / 100) * 35.0));
      state.upsBatteryLive = true;
    } else {
      this.navAbtState = 'DEAD';
      this.upsMode = 'DEPLETED';
      this.upsDischargeAmps = 0;
      this.upsBusVoltageV = 0.0;
      this.upsAutonomyMin = 0;
      state.upsBatteryLive = false;
    }
    state.upsBatterySoc = this.upsBatterySoc;

    // 3. Calculate active & reactive load on each bus from connected & powered equipment
    const busLoads = Object.fromEntries(BUS_KEYS.map((id) => [id, { kw: 0, kvar: 0, essKw: 0, nonEssKw: 0 }])) as
      Record<BusKey, { kw: number; kvar: number; essKw: number; nonEssKw: number }>;

    for (const spec of Object.values(LOAD_SPECS)) {
      const fr = spec.breakerId ? this.feederRelays[spec.breakerId] : undefined;
      if (!live.has(spec.id)) {
        if (fr) fr.currentAmps = 0;
        continue;
      }
      let kw = this.demandKw(spec.id, state);
      let kvar = kw * Math.tan(Math.acos(spec.powerFactor));
      const inrush = this.inrushTimers[spec.id];
      if (inrush) {
        kw += inrush.extraKw * inrush.decay;
        kvar += inrush.extraKvar * inrush.decay;
      }
      if (fr && fr.overcurrentInjected) {
        kw *= 2.25;
        kvar *= 2.25;
      }
      if (fr) {
        const kva = Math.hypot(kw, kvar);
        fr.currentAmps = (kva * 1000) / (Math.sqrt(3) * spec.nominalVoltageV);
      }
      let targetBus = spec.busId;
      if (spec.id === 'nav') {
        if (this.navAbtState === 'EMERGENCY_ESB') {
          targetBus = 'eBus';
        } else if (this.navAbtState === 'UPS_BATTERY') {
          targetBus = 'eBus';
          kw = 0; // Powered by internal DC battery buffer, no AC bus load
          kvar = 0;
        }
      }
      const bucket = busLoads[targetBus];
      if (bucket) {
        bucket.kw += kw;
        bucket.kvar += kvar;
        if (spec.priority === 'non-essential') bucket.nonEssKw += kw;
        else bucket.essKw += kw;
      }
    }

    this.countedThrusters = new Set(THRUSTER_FEEDS.filter((b) => live.has(edgeById[b].to)));

    // 4. Pass each lower bus's load up to the board that feeds it, adding transformer losses.
    const feeding = (f: BusFeed) => live.has(f.from) && live.has(f.bus) && f.breakers.every((b) => state.closed[b]);
    for (const { feeds, tie } of FEED_GROUPS) {
      const active = feeds.filter(feeding);
      const shared = !!tie && !!state.closed[tie];
      for (const f of feeds) {
        // Joined boards share their combined load between the feeds that are in service.
        const from = !active.includes(f) ? [] : shared ? feeds : [f], split = shared ? Math.max(1, active.length) : 1;
        const sum = (key: 'kw' | 'kvar' | 'essKw' | 'nonEssKw') => from.reduce((acc, c) => acc + busLoads[c.bus][key], 0) / split;
        const kw = sum('kw') * (1 + f.lossKw), kvar = sum('kvar') * (1 + f.lossKvar), up = busLoads[f.from];
        up.kw += kw;
        up.kvar += kvar;
        up.essKw += sum('essKw');
        up.nonEssKw += sum('nonEssKw');
        if (f.tx) {
          const kva = Math.hypot(kw, kvar);
          this.transformerLoading[f.tx] = { kva, ratedKva: f.ratedKva!, percent: Math.round((kva / f.ratedKva!) * 100) };
        }
      }
    }

    // 5. Solve Generator Governor Droop / Isochronous Mode, AVR Voltage, & Hybrid BESS per electrical island
    const bessConnectedGlobally = !!state.running.bess && !!state.closed.bessBreaker && this.bessSoc > 1.0;
    if (!bessConnectedGlobally) {
      this.bessKw = 0;
      this.bessMode = state.running.bess ? 'STANDBY' : 'OFFLINE';
    }

    // Battery dispatch: shave peaks and motor starts, recharge when the plant is lightly loaded.
    const hasActiveInrush = totalInrushKvarHv > 100 || totalInrushKvarLv > 100;
    const dispatchBess = (loadKw: number, capacityKw: number): number => {
      if (this.bessPeakShaving && this.bessSoc > 8 && (loadKw > 0.74 * capacityKw || hasActiveInrush)) {
        this.bessKw = Math.min(this.bessRatedKw, Math.max(0, loadKw - 0.74 * capacityKw) + (hasActiveInrush ? 220 : 0));
        this.bessMode = 'PEAK_SHAVING';
        this.bessSoc = Math.max(5, this.bessSoc - (this.bessKw / 1500) * clampedDt * 0.35);
      } else if (loadKw < 0.58 * capacityKw && this.bessSoc < 95) {
        this.bessKw = -180;
        this.bessMode = 'CHARGING';
        this.bessSoc = Math.min(100, this.bessSoc + clampedDt * 0.22);
      } else {
        this.bessKw = 0;
        this.bessMode = 'STANDBY';
      }
      return this.bessKw;
    };

    const solveHvIsland = (island: Island) => {
      const busIds = island.buses;
      const totalKw = busIds.reduce((acc, b) => acc + busLoads[b].kw, 0);
      const totalKvar = busIds.reduce((acc, b) => acc + busLoads[b].kvar, 0);
      const onlineGens = this.onlineGens(island);
      const sgs = this.shaftSupplies(island, state).map((l) => this.shaftGens[l.key]), sgOn = sgs.length > 0;
      const sgLimitKw = sgs.reduce((sum, g) => sum + g.limitKw, 0);
      const bessOnIsland = busIds.includes('busB') && bessConnectedGlobally;
      const setBuses = (live: boolean, frequencyHz: number, voltageV: number) => {
        for (const b of busIds) {
          Object.assign(this.buses[b], { live, frequencyHz, voltageV, voltageDipPercent: live ? Number(((1 - voltageV / 6600) * 100).toFixed(1)) : 0 });
        }
      };

      if (this.onShore(island, state)) {
        // The port grid is stiff: 60.0 Hz and 6.60 kV whatever the ship draws.
        if (bessOnIsland) dispatchBess(totalKw, SHORE_KW);
        setBuses(true, 60, 6600);
        return;
      }

      const sumRatedKw = onlineGens.reduce((sum, g) => sum + g.ratedKw, 0);
      const sumRatedKva = onlineGens.reduce((sum, g) => sum + g.ratedKva, 0);
      const inrushDip = (kva: number, relief: number) => Math.min(0.145, ((totalInrushKvarHv + totalInrushKvarLv * 0.85) / Math.max(2200, kva)) * 0.14) * relief;

      if (onlineGens.length === 0 && !sgOn) {
        if (bessOnIsland && this.bessSoc > 5.0 && totalKw <= this.bessRatedKw * 1.1) {
          // The battery alone can hold a lightly loaded board for a while.
          this.bessKw = Math.min(this.bessRatedKw, totalKw);
          this.bessMode = 'SPINNING_RESERVE';
          this.bessSoc = Math.max(0, this.bessSoc - (this.bessKw / 1500) * clampedDt * 0.45);
          setBuses(true, 60, 6590);
        } else {
          if (bessOnIsland && totalKw > this.bessRatedKw * 1.1) {
            this.bessKw = 0;
            this.bessMode = 'OFFLINE';
            state.closed.bessBreaker = false;
            this.pushAlarm('CRITICAL', 'BESS-OVERLOAD', `Battery breaker tripped: ${Math.round(totalKw)} kW is more than the ${this.bessRatedKw} kW inverter can carry alone.`);
            onStateMutated?.('Battery breaker tripped on overload.');
          }
          setBuses(false, 0, 0);
        }
        return;
      }

      const bessKw = bessOnIsland ? dispatchBess(totalKw, sumRatedKw + sgLimitKw) : 0;
      const bessDipRelief = bessKw > 0 ? 0.52 : 1; // the inverter also supplies reactive power
      const plantKw = Math.max(0, totalKw - bessKw);

      // With shaft generators in PTO, diesel generators in parallel run at their 30% minimum and the shafts carry the rest.
      // Their converters hold 60 Hz, so a diesel generator that loses its fuel rack is motored by the board (ANSI 32).
      let netGenKw = plantKw, genKvar = totalKvar;
      if (sgOn) {
        const sick = onlineGens.filter((g) => this.dgGovernorFaults[g.id]);
        const motoringKw = sick.reduce((sum, g) => sum + g.ratedKw * 0.09, 0);
        const minDiesel = (sumRatedKw - sick.reduce((sum, g) => sum + g.ratedKw, 0)) * 0.3;
        const shaftKw = minDiesel > 0 ? Math.max(0, Math.min(sgLimitKw * 0.9, plantKw + motoringKw - minDiesel)) : plantKw + motoringKw;
        netGenKw = plantKw - shaftKw;
        const sgKva = sgLimitKw / 0.95, shaftKvar = totalKvar * sgKva / (sgKva + sumRatedKva);
        genKvar = totalKvar - shaftKvar;
        // Machines in parallel share in proportion to what each shaft speed allows.
        for (const sg of sgs) {
          const share = sg.limitKw / Math.max(1, sgLimitKw);
          sg.kw = shaftKw * share;
          sg.kvar = shaftKvar * share;
          sg.loadPercent = Math.round(sg.kw / Math.max(1, sg.limitKw) * 100);
        }
        if (onlineGens.length === 0) {
          setBuses(true, 60, 6600 * Math.max(0.76, 1 - 0.01 * shaftKw / (SHAFT_GEN.ratedKw * sgs.length) - inrushDip(sgKva, bessDipRelief)));
          return;
        }
      }

      // Apply Governor Fault setpoints (drops fuel rack so paralleled DG naturally absorbs reverse power -> ANSI 32!)
      const hasGovFault = onlineGens.some((g) => this.dgGovernorFaults[g.id]);
      const droopR = 0.04;
      const effSetpoint = (g: GeneratorTelemetry) =>
        this.dgGovernorFaults[g.id] ? 58.6 : g.govSetpointHz;
      const weightedNlHz = onlineGens.reduce((s, g) => s + effSetpoint(g) * g.ratedKw, 0);
      const droopFreqHz = Math.max(
        55.0,
        Math.min(62.5, (weightedNlHz - droopR * 60.0 * netGenKw) / sumRatedKw)
      );
      // Isochronous mode holds bus frequency dead-flat at 60.00 Hz (unless an active governor fault disturbs the island)
      const islandFreqHz = sgOn || (this.pmsIsochronousMode && !hasGovFault) ? 60.0 : droopFreqHz;

      // 2.5% AVR voltage droop + realistic dynamic motor-starting voltage dip + Loss of Field (ANSI 40)
      const avrDroop = 0.025;
      const inrushDipPu = inrushDip(sumRatedKva + sgLimitKw, bessDipRelief);
      const hasFieldLoss = onlineGens.some((g) => g.relays.fieldLossInjected);
      const avgAvrPu =
        onlineGens.reduce((s, g) => s + (g.relays.fieldLossInjected ? 0.76 : g.avrSetpointPu), 0) /
        onlineGens.length;
      const rawIslandVoltagePu = avgAvrPu - avrDroop * (genKvar / sumRatedKva) - inrushDipPu;
      const islandVoltagePu = hasFieldLoss
        ? Math.min(0.81, Math.max(0.74, rawIslandVoltagePu)) // Sags below 85% nominal (5.61 kV) during field loss
        : Math.max(0.76, Math.min(1.05, rawIslandVoltagePu));
      const islandVoltageV = islandVoltagePu * 6600;

      // Distribute kW and kVAr across online generators (Isochronous equal sharing vs. 4% Droop curve)
      for (const g of onlineGens) {
        const sick = this.dgGovernorFaults[g.id], healthyKw = sumRatedKw - onlineGens.reduce((sum, o) => sum + (this.dgGovernorFaults[o.id] ? o.ratedKw : 0), 0);
        const rawKw = sgOn
          ? sick ? -0.09 * g.ratedKw : (netGenKw + 0.09 * (sumRatedKw - healthyKw)) * (g.ratedKw / healthyKw)
          : this.pmsIsochronousMode && !hasGovFault
            ? netGenKw * (g.ratedKw / sumRatedKw)
            : ((effSetpoint(g) - islandFreqHz) / (droopR * 60.0)) * g.ratedKw;
        g.kw = rawKw;
        const effectiveAvrPu = g.relays.fieldLossInjected ? 0.76 : g.avrSetpointPu;
        const avrCirculatingKvar = ((effectiveAvrPu - avgAvrPu) / avrDroop) * g.ratedKvar;
        g.kvar = g.relays.fieldLossInjected
          ? -0.32 * g.ratedKvar // Draws negative VARs (< -0.20 * Q_rated) when excitation field collapses
          : genKvar * (g.ratedKva / sumRatedKva) + avrCirculatingKvar;
        g.kva = Math.hypot(g.kw, g.kvar);
        g.powerFactor = g.kva > 1 ? Math.abs(g.kw) / g.kva : 1.0;
        g.frequencyHz = islandFreqHz;
        g.voltageV = islandVoltageV;
        g.currentAmps = (g.kva * 1000) / (Math.sqrt(3) * Math.max(100, g.voltageV));
        g.loadPercent = Math.round((g.kw / g.ratedKw) * 100);

        if (g.kvar < -0.20 * g.ratedKvar && g.voltageV < 0.85 * g.nominalVoltageV) {
          g.status = 'LOSS_OF_FIELD';
        } else if (g.kw < -0.05 * g.ratedKw) {
          g.status = 'REVERSE_POWER';
        } else if (g.loadPercent > 100 || g.currentAmps > g.pickupCurrentAmps) {
          g.status = 'OVERLOAD';
        } else {
          g.status = 'ONLINE';
        }
      }

      setBuses(true, islandFreqHz, islandVoltageV);
    };

    for (const island of this.islands(state)) solveHvIsland(island);
    for (const l of SHAFT_LINES) if (state.shaft[l.key].mode === 'PTO') {
      const relay = this.feederRelays[l.breaker], sg = this.shaftGens[l.key];
      relay.currentAmps = Math.hypot(sg.kw, sg.kvar) * 1000 / (Math.sqrt(3) * 6600) * (relay.overcurrentInjected ? 2.25 : 1);
    }

    // Update Standby running generators (running but breaker open)
    for (const id of mainGenIds) {
      const g = this.generators[id];
      if (g.running && !g.breakerClosed) {
        g.kw = 0;
        g.kvar = 0;
        g.kva = 0;
        g.currentAmps = 0;
        g.loadPercent = 0;
        g.frequencyHz = g.govSetpointHz * g.runupProgress;
        g.voltageV = 6600 * g.avrSetpointPu * g.runupProgress;
        g.status = g.runupProgress < 0.95 ? 'STARTING' : 'STANDBY';
      }
    }

    // Solve Emergency Generator & Emergency Bus (440 V)
    const eg = this.generators.eg;
    if (eg.running && eg.breakerClosed && eg.runupProgress >= 0.9) {
      const eKw = busLoads.eBus.kw;
      const eKvar = busLoads.eBus.kvar;
      eg.kw = eKw;
      eg.kvar = eKvar;
      eg.kva = Math.hypot(eKw, eKvar);
      eg.powerFactor = eg.kva > 1 ? eKw / eg.kva : 1.0;
      eg.frequencyHz = 60.6 - 0.04 * 60.0 * (eKw / eg.ratedKw);
      eg.voltageV = 440 * (1.01 - 0.025 * (eg.kva / eg.ratedKva));
      eg.currentAmps = (eg.kva * 1000) / (Math.sqrt(3) * eg.voltageV);
      eg.loadPercent = Math.round((eKw / eg.ratedKw) * 100);
      eg.status = eg.loadPercent > 100 ? 'OVERLOAD' : 'ONLINE';
      this.buses.eBus.live = true;
      this.buses.eBus.frequencyHz = eg.frequencyHz;
      this.buses.eBus.voltageV = eg.voltageV;
    } else {
      if (eg.running && !eg.breakerClosed) {
        eg.frequencyHz = 60.5 * eg.runupProgress;
        eg.voltageV = 440 * eg.runupProgress;
        eg.status = eg.runupProgress < 0.95 ? 'STARTING' : 'STANDBY';
      }
    }

    // 6. Voltage and frequency of the lower boards, from the main board downwards
    const lvInrushDip = Math.min(0.11, (totalInrushKvarLv / 1200) * 0.09);
    for (const { feeds, tie } of [...FEED_GROUPS].sort((a, b) => (b.tie === 'lvTie' ? 1 : 0) - (a.tie === 'lvTie' ? 1 : 0))) {
      const fed = feeds.filter((f) => feeding(f) && this.buses[f.from].live);
      for (const f of feeds) {
        const own = fed.includes(f);
        // A joined board without its own feed takes the voltage its neighbour's feed provides.
        const via = own ? f : tie && state.closed[tie] ? fed[0] : undefined;
        const bus = this.buses[f.bus];
        if (f.bus === 'eBus' && eg.running && eg.breakerClosed && eg.runupProgress >= 0.9) continue;
        if (!via) { Object.assign(bus, { live: false, frequencyHz: 0, voltageV: 0, voltageDipPercent: 0 }); continue; }
        const up = this.buses[via.from], loading = via.tx ? this.transformerLoading[via.tx].percent / 100 : 0.5;
        bus.live = true;
        bus.frequencyHz = up.frequencyHz;
        bus.voltageV = bus.nominalVoltageV * (up.voltageV / up.nominalVoltageV) * (1 - loading * via.drop - (tie === 'lvTie' ? lvInrushDip : 0));
        bus.voltageDipPercent = Number(((1 - bus.voltageV / bus.nominalVoltageV) * 100).toFixed(1));
      }
    }

    // Finalize bus power & THD
    for (const bId of BUS_KEYS) {
      const b = this.buses[bId];
      const ld = busLoads[bId];
      b.kw = b.live ? Math.round(ld.kw) : 0;
      b.kvar = b.live ? Math.round(ld.kvar) : 0;
      b.kva = b.live ? Math.round(Math.hypot(ld.kw, ld.kvar)) : 0;
      b.powerFactor = b.kva > 1 ? Number((b.kw / b.kva).toFixed(2)) : 1.0;
      b.currentAmps = b.live && b.voltageV > 10 ? Math.round((b.kva * 1000) / (Math.sqrt(3) * b.voltageV)) : 0;
      b.essentialKw = b.live ? Math.round(ld.essKw) : 0;
      b.nonEssentialKw = b.live ? Math.round(ld.nonEssKw) : 0;

      // VFD harmonic THD calculation
      if (!b.live) {
        b.thdPercent = 0;
      } else if (bId === 'busA' || bId === 'busB') {
        const converter = SHAFT_LINES.reduce((sum, l) => sum + (state.closed.tie || l.bus === bId ? Math.abs(this.shaftGens[l.key].kw) : 0), 0) / SHAFT_GEN.ratedKw * 1.3;
        const thrusters = (live.has('bow') ? 1.4 : 0) + (live.has('bow2') ? 1.4 : 0);
        b.thdPercent = Number((1.2 + converter + thrusters).toFixed(1));
      } else {
        b.thdPercent = 1.8;
      }

      // IT-system insulation resistance (kOhm)
      if (bId === 'busA' || bId === 'busB') {
        b.insulationKohm = this.earthFaultHv ? 14 : 15000;
      } else {
        b.insulationKohm = this.earthFaultLv ? 8 : 3200;
      }
    }

    this.hvEarthing = calculateHvEarthingState(
      this.earthingArchitecture,
      this.earthFaultHv,
      this.buses.busA.live || this.buses.busB.live
    );

    // 7. Process Automatic Synchronization (PMS Auto-Sync)
    this.processAutoSync(state, onStateMutated);

    // 8. Run Protection Relays & PMS Automation (Standby Start, Load Shedding, Blackout & Recovery)
    this.runProtectionAndPms(clampedDt, state, live, onStateMutated);
  }

  private processAutoSync(
    state: SimState,
    onStateMutated?: (msg: string) => void
  ): void {
    for (const genId of [...this.pendingAutoSync]) {
      const gen = this.generators[genId];
      if (!gen || !state.running[genId]) {
        this.pendingAutoSync.delete(genId);
        continue;
      }
      if (state.closed[gen.breakerId]) {
        this.pendingAutoSync.delete(genId);
        continue;
      }
      const shoreOnThisBus =
        state.closed.shoreBreaker && (genId === 'dg1' || genId === 'dg2' || state.closed.tie);
      if (shoreOnThisBus) {
        this.pendingAutoSync.delete(genId);
        continue;
      }
      if (gen.runupProgress >= 0.95) {
        gen.govSetpointHz = 60.8;
        gen.avrSetpointPu = 1.015;
        state.closed[gen.breakerId] = true;
        this.pendingAutoSync.delete(genId);
        const targetBus = this.buses[gen.busId];
        this.pushAlarm(
          'INFO',
          'AUTO-SYNC',
          `PMS Auto-Synchronizer closed ${gen.short} breaker onto ${targetBus.label}. Load sharing active.`
        );
        onStateMutated?.(`${gen.short} auto-synchronized and paralleled onto ${targetBus.label}.`);
      }
    }
  }

  private runProtectionAndPms(
    dt: number,
    state: SimState,
    live: Set<string>,
    onStateMutated?: (msg: string) => void
  ): void {
    this.standbyStartCooldown = Math.max(0, this.standbyStartCooldown - dt);

    // 1. Generator Protective Relay Engine: ANSI 32 (Reverse Power), ANSI 40 (Loss of Field), ANSI 51 (IDMT Curve)
    for (const id of ['dg1', 'dg2', 'dg3', 'dg4', 'eg'] as const) {
      const g = this.generators[id];
      updateProtectiveRelays(
        {
          id: g.id,
          short: g.short,
          breakerId: g.breakerId,
          activePowerKW: g.kw,
          ratedPowerKW: g.ratedKw,
          reactivePowerKVAR: g.kvar,
          ratedVAR: g.ratedKvar,
          busVoltageKV: g.voltageV / 1000,
          nominalVoltageKV: g.nominalVoltageV / 1000,
          currentAmps: g.currentAmps,
          pickupCurrentAmps: g.pickupCurrentAmps,
          isBreakerClosed: g.running && g.breakerClosed,
          relays: g.relays
        },
        dt,
        (_dg, alarmMessage, ansiCode) => {
          state.closed[g.breakerId] = false;
          g.breakerClosed = false;
          g.relays.fieldLossInjected = false;
          this.dgGovernorFaults[g.id] = false;
          this.faultBurstQueue.push({ eqId: g.id, code: ansiCode, label: alarmMessage });
          this.pushAlarm('CRITICAL', ansiCode, alarmMessage);
          onStateMutated?.(alarmMessage);
        }
      );
    }

    // 1b. Feeder Breaker ANSI 51 IDMT Overcurrent Relays
    for (const [breakerId, fr] of Object.entries(this.feederRelays)) {
      // A motor protection relay ignores the starting surge.
      if (!fr.overcurrentInjected && this.inrushTimers[LOAD_OF_BREAKER[breakerId]]) continue;
      updateFeederIdmtRelay(fr, !!state.closed[breakerId], dt, (_f, alarmMessage) => {
        state.closed[breakerId] = false;
        const targetEq = edgeById[breakerId]?.to || 'busA';
        this.faultBurstQueue.push({ eqId: targetEq, code: 'ANSI-51', label: alarmMessage });
        this.pushAlarm('CRITICAL', 'ANSI-51-FDR', alarmMessage);
        onStateMutated?.(alarmMessage);
      });
    }

    // 1c. Bus ANSI 27/59 (Under/Over Voltage) & ANSI 81U/81O (Under/Over Frequency) Protection
    const refBus = this.buses.busA.live ? this.buses.busA : this.buses.busB.live ? this.buses.busB : null;
    if (refBus && refBus.live) {
      if (refBus.voltageV < 0.80 * 6600 || refBus.voltageV > 1.15 * 6600) {
        this.busUvTimer += dt;
        if (this.busUvTimer >= 1.8) {
          this.busUvTimer = 0;
          const code = refBus.voltageV < 0.80 * 6600 ? 'ANSI-27' : 'ANSI-59';
          const nonEss = HV_SHED_ORDER.find((b) => state.closed[b]);
          if (nonEss) {
            state.closed[nonEss] = false;
            this.faultBurstQueue.push({ eqId: refBus.id, code, label: `${code} tripped ${nonEss}` });
            this.pushAlarm('CRITICAL', code, `The board voltage is ${(refBus.voltageV / 1000).toFixed(2)} kV. ${edgeById[nonEss]?.name || nonEss} was opened (${code.replace('-', ' ')}).`);
            onStateMutated?.(`Wrong voltage: ${edgeById[nonEss]?.name || nonEss} was opened.`);
          }
        }
      } else {
        this.busUvTimer = Math.max(0, this.busUvTimer - dt * 0.6);
      }
      if (refBus.frequencyHz < 57.0 || refBus.frequencyHz > 63.0) {
        this.busUfTimer += dt;
        if (this.busUfTimer >= 1.5) {
          this.busUfTimer = 0;
          const code = refBus.frequencyHz < 57.0 ? 'ANSI-81U' : 'ANSI-81O';
          const nonEss = HV_SHED_ORDER.find((b) => state.closed[b]);
          if (nonEss) {
            state.closed[nonEss] = false;
            this.faultBurstQueue.push({ eqId: refBus.id, code, label: `${code} tripped ${nonEss}` });
            this.pushAlarm('CRITICAL', code, `The frequency is ${refBus.frequencyHz.toFixed(1)} Hz. ${edgeById[nonEss]?.name || nonEss} was opened (${code.replace('-', ' ')}).`);
            onStateMutated?.(`Wrong frequency: ${edgeById[nonEss]?.name || nonEss} was opened.`);
          }
        }
      } else {
        this.busUfTimer = Math.max(0, this.busUfTimer - dt * 0.6);
      }
    } else {
      this.busUvTimer = 0;
      this.busUfTimer = 0;
    }

    // 2. PMS preferential trip when any online source passes 94% load
    const supplying = SHAFT_LINES.filter((l) => shaftGenSupplies(state, l));
    const maxGenLoad = Math.max(0, ...supplying.map((l) => this.shaftGens[l.key].loadPercent),
      ...mainGenIds.map((id) => this.generators[id]).filter((g) => g.running && g.breakerClosed).map((g) => g.loadPercent));

    // A short delay lets the battery and a starting generator catch a load step first.
    this.shedTimer = this.pmsAutoLoadShed && maxGenLoad >= 94 ? this.shedTimer + dt : 0;
    if (this.shedTimer > 1.5) {
      this.shedTimer = 0.7;
      const toShed = SHED_ORDER.find((b) => state.closed[b] && live.has(edgeById[b].to));
      if (toShed) {
        state.closed[toShed] = false;
        this.pushAlarm('WARNING', 'PMS-LOAD-SHED', `PMS preferential trip opened ${edgeById[toShed].name} (source load reached ${maxGenLoad}%).`);
        onStateMutated?.(`PMS shed ${edgeById[toShed].name} to prevent an overload blackout.`);
      }
    }

    // A converter cannot be overloaded for long: it blocks and the shaft generator breaker opens.
    for (const l of SHAFT_LINES) {
      const percent = this.shaftGens[l.key].loadPercent;
      this.sgOverloadTimer[l.key] = supplying.includes(l) && percent > 115 ? this.sgOverloadTimer[l.key] + dt : 0;
      if (this.sgOverloadTimer[l.key] <= 5) continue;
      this.sgOverloadTimer[l.key] = 0;
      state.closed[l.breaker] = false;
      const msg = `${l.label} shaft generator tripped on overload (${percent}% of what the shaft speed allows).`;
      this.pushAlarm('CRITICAL', 'SG-OVERLOAD', msg);
      onStateMutated?.(msg);
    }

    for (const island of this.islands(state)) {
      const capacity = this.capacityKw(island, state);
      if (this.onShore(island, state)) continue;
      if (capacity <= 0) {
        // One section died while the other is alive (for example, after opening the bus tie): bring in its own generator.
        const started = this.pmsAutoStandby && (live.has('busA') || live.has('busB')) && !this.waterfall.active ? this.startNext(island, state) : undefined;
        if (started) {
          this.pushAlarm('WARNING', 'PMS-DEAD-BUS', `${BUSES[island.buses[0]][0]} has lost its supply: PMS starting ${byId[started].short}.`);
          onStateMutated?.(`PMS starting ${byId[started].short} for the dead bus section.`);
        }
        continue;
      }

      // 3a. Start the next diesel generator when the running sources pass 82%
      if (this.pmsAutoStandby) {
        const percent = Math.round(Math.max(this.islandLoadKw(island) / capacity * 100, ...this.onlineGens(island).map((g) => g.loadPercent)));
        const started = percent >= 82 ? this.startNext(island, state) : undefined;
        if (started) {
          this.pushAlarm('INFO', 'PMS-STBY-START', `PMS load-dependent start: sources at ${percent}%. Starting and synchronizing ${byId[started].short}.`);
          onStateMutated?.(`PMS started ${byId[started].short} (load ${percent}%, limit 82%).`);
        }
      }

      // 3b. Release waiting thrusters once their power is available
      for (const breaker of [...this.heavyRequests]) {
        const target = edgeById[breaker].to;
        if (!island.buses.includes(target === 'bow' ? 'busA' : 'busB')) continue;
        if (this.spareKw(island, state) >= LOAD_SPECS[target].ratedKw) {
          this.heavyRequests.delete(breaker);
          state.closed[breaker] = true;
          this.notifyBreakerChanged(breaker, true, powered(state), state);
          this.pushAlarm('INFO', 'PMS-HEAVY-OK', `${byId[target].name} started: enough generators are on line.`);
          onStateMutated?.(`${byId[target].name} started.`);
          break; // the next one waits until this load shows on the bus
        }
        if (!this.pmsAutoStandby || (!this.nextStandby(island, state) && this.pendingAutoSync.size === 0)) {
          this.heavyRequests.delete(breaker);
          this.pushAlarm('WARNING', 'PMS-HEAVY-BLOCK', `${byId[target].name} start cancelled: every available generator is on line and there is still not enough spare power.`);
          onStateMutated?.(`${byId[target].name} start cancelled: not enough power.`);
          continue;
        }
        const started = this.startNext(island, state);
        if (started) onStateMutated?.(`PMS starting ${byId[started].short} for ${byId[target].name}.`);
      }
    }

    // 4. Blackout Detection & Automatic Emergency Generator Start
    const isMainBlackout = !live.has('busA') && !live.has('busB');
    if (isMainBlackout && this.pmsAutoEmergency) {
      if (state.closed.esbTieFeed) {
        state.closed.esbTieFeed = false;
      }
      if (!state.running.eg) {
        state.running.eg = this.egStartedForBlackout = true;
        this.pushAlarm('WARNING', 'EM-GEN-START', 'The main switchboards are dead, so the emergency generator started by itself.');
        onStateMutated?.('Blackout detected: Emergency Generator starting automatically...');
      } else if (this.generators.eg.runupProgress >= 0.95 && !state.closed.egBreaker) {
        state.closed.egBreaker = true;
        this.pushAlarm(
          'INFO',
          'EM-BUS-LIVE',
          'The emergency generator feeds the emergency board.'
        );
        onStateMutated?.('The emergency generator feeds the emergency board.');
      }
    } else if (this.egStartedForBlackout && !this.waterfall.active) {
      // The main board came back before the emergency generator was ready: it takes the emergency board again.
      if (state.closed.egBreaker || state.closed.esbTieFeed) this.egStartedForBlackout = false;
      else if (live.has('lvBusA')) {
        this.egStartedForBlackout = false; state.closed.esbTieFeed = true; state.running.eg = false;
        const msg = 'Main power is back, so the main board feeds the emergency board again.';
        this.pushAlarm('INFO', 'EM-BUS-LIVE', msg); onStateMutated?.(msg);
      }
    }

    // 5. SOLAS 5-Stage Sequential Blackout Recovery Waterfall State Machine
    if (this.waterfall.active) {
      this.waterfall.elapsedSec = Math.min(
        this.waterfall.totalDurationSec,
        this.waterfall.elapsedSec + dt * this.waterfall.timeScale
      );
      this.waterfall.progressPercent = Math.min(
        100,
        Math.round((this.waterfall.elapsedSec / this.waterfall.totalDurationSec) * 100)
      );
      this.advanceWaterfallStages(state, onStateMutated);

      if (this.waterfall.elapsedSec >= this.waterfall.totalDurationSec) {
        this.waterfall.active = false;
        this.waterfall.completed = true;
        this.waterfall.progressPercent = 100;
        this.recoveryStepIdx = 0;
        this.recoveryStage = 'Recovery is complete. All loads are back.';
        this.pushAlarm(
          'INFO',
          'PMS-REC-DONE',
          'Recovery after the blackout is complete. All loads are back.'
        );
        onStateMutated?.(this.recoveryStage);
      }
    }
  }
  /**
   * Toggle Isochronous (60.00 Hz flat) vs 4% Speed Droop load-sharing mode.
   */
  public toggleIsochronousMode(): string {
    this.pmsIsochronousMode = !this.pmsIsochronousMode;
    const msg = this.pmsIsochronousMode
      ? 'PMS Governor Mode: Isochronous (60.00 Hz flat load sharing active).'
      : 'PMS Governor Mode: 4% Speed Droop (classic proportional frequency sharing).';
    this.pushAlarm('INFO', this.pmsIsochronousMode ? 'PMS-ISOCH' : 'PMS-DROOP', msg);
    return msg;
  }

  /**
   * Toggle a governor/fuel-rack fault on a main generator so it drops setpoint and triggers ANSI 32 Reverse Power.
   */
  public toggleGovernorFault(genId: 'dg1' | 'dg2' | 'dg3' | 'dg4'): string {
    this.dgGovernorFaults[genId] = !this.dgGovernorFaults[genId];
    const active = this.dgGovernorFaults[genId];
    const msg = active
      ? `${byId[genId].short} has lost its fuel supply. The other generators drive it backwards.`
      : `${byId[genId].short} has its fuel supply back.`;
    this.pushAlarm(active ? 'WARNING' : 'INFO', 'GOV-FAULT', msg);
    return msg;
  }

  /**
   * Toggle AVR / field excitation loss on a main generator to trigger ANSI 40 Loss of Field protection.
   */
  public toggleFieldLossFault(genId: 'dg1' | 'dg2' | 'dg3' | 'dg4'): string {
    const gen = this.generators[genId];
    gen.relays.fieldLossInjected = !gen.relays.fieldLossInjected;
    const active = gen.relays.fieldLossInjected;
    const msg = active
      ? `${byId[genId].short} has lost its magnetic field. Its voltage is falling.`
      : `${byId[genId].short} has its magnetic field back.`;
    this.pushAlarm(active ? 'WARNING' : 'INFO', 'FIELD-LOSS', msg);
    return msg;
  }

  /**
   * Instantaneous ANSI 50 Short-Circuit trip on a feeder/busbreaker + 3D arc-flash burst.
   */
  public injectAnsi50ShortCircuit(breakerId: string, state: SimState): string {
    const edge = edgeById[breakerId];
    if (!edge) return '';
    state.closed[breakerId] = false;
    this.faultBurstQueue.push({ eqId: edge.to, code: 'ANSI-50', label: `ANSI 50 Instantaneous Short-Circuit on ${edge.name}` });
    const msg = `Short circuit on ${edge.name}. Its breaker opened in less than 35 ms (ANSI 50).`;
    this.pushAlarm('CRITICAL', 'ANSI-50', msg);
    return msg;
  }

  /**
   * Instantaneous ANSI 87 Differential Protection trip on a transformer or generator + 3D arc-flash burst.
   */
  public injectAnsi87Differential(targetId: 'txA' | 'txB' | 'dg1' | 'dg2', state: SimState): string {
    const breakerMap: Record<string, string[]> = {
      txA: ['txAFeed', 'txAOut'],
      txB: ['txBFeed', 'txBOut'],
      dg1: ['gb1'],
      dg2: ['gb2']
    };
    for (const b of breakerMap[targetId] || []) state.closed[b] = false;
    const code = targetId.startsWith('tx') ? 'ANSI-87T' : 'ANSI-87G';
    this.faultBurstQueue.push({ eqId: targetId, code, label: `${code} Differential Fault on ${byId[targetId]?.short}` });
    const msg = `Fault inside ${byId[targetId]?.name}. Its breakers opened at once (${code.replace('-', ' ')}).`;
    this.pushAlarm('CRITICAL', code, msg);
    return msg;
  }

  /**
   * Live cable ampacity loading ratio (0..2+) per connection ID for 3D wire-duct thermal glow.
   */
  public getFeederLoadRatios(): Record<string, number> {
    const out: Record<string, number> = {};
    const routes = CABLE_TRAYS.routes as Record<string, { ratedAmps?: number }>;
    for (const [brkId, fr] of Object.entries(this.feederRelays)) {
      const rated = routes[brkId]?.ratedAmps || fr.pickupAmps || 200;
      out[brkId] = fr.currentAmps / Math.max(1, rated);
    }
    for (const l of SHAFT_LINES) out[l.cable] = out[l.breaker];
    for (const g of Object.values(this.generators)) {
      out[g.breakerId] = g.currentAmps / Math.max(1, routes[g.breakerId]?.ratedAmps || g.ratedCurrentAmps || 300);
    }
    for (const { feeds } of FEED_GROUPS) {
      for (const f of feeds) {
        const amps = this.buses[f.bus].currentAmps, route = routes[f.breakers[0]];
        for (const b of f.breakers) out[b] = f.tx ? this.transformerLoading[f.tx].percent / 100 : amps / Math.max(1, route?.ratedAmps || 1000);
        if (f.tx) out[`${f.tx}Out`] = this.transformerLoading[f.tx].percent / 100;
      }
    }
    out.bessBreaker = Math.abs(this.bessKw) / Math.max(1, this.bessRatedKw);
    return out;
  }
}

export const simEngine = new MarinePowerSimEngine();
