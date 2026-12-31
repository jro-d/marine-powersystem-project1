export type NodeKind = 'generator' | 'emergency-generator' | 'bus' | 'emergency-bus' | 'transformer' | 'drive' | 'motor' | 'propeller' | 'thruster' | 'pump' | 'reefer' | 'reefer-container' | 'load' | 'engine' | 'future';
export type ModelType = 'generator' | 'breaker' | 'hv-board' | 'transformer' | 'lv-board' | 'drive' | 'motor' | 'thruster' | 'reefer' | 'pump' | 'propeller';
export interface Equipment {
  id: string;
  name: string;
  short: string;
  kind: NodeKind;
  voltage: string;
  zone: string;
  purpose: string;
  path: string;
  normal: string;
  lesson: string;
  model?: ModelType;
  sx: number; sy: number;
  label3d?: boolean;
}
export interface Connection {
  id: string;
  from: string;
  to: string;
  name: string;
  breaker?: boolean;
  normalClosed?: boolean;
  model?: ModelType;
  purpose?: string;
  lesson?: string;
}
/** Shaft generator mode: PTO feeds the 6.6 kV board from the main engine, PTI draws from it to boost the propeller. */
export type ShaftGenMode = 'PTO' | 'PTI' | 'OFF';

/** The two independent propulsion lines. Each main engine turns its own shaft generator and propeller. */
export type ShaftKey = 'port' | 'stbd';
export interface ShaftLine { key: ShaftKey; label: string; bus: 'busA' | 'busB'; engine: string; gen: string; converter: string; prop: string; breaker: string; cable: string; engineLink: string; propLink: string }
export const SHAFT_LINES: ShaftLine[] = [
  { key: 'port', label: 'Port', bus: 'busA', engine: 'mainEngine', gen: 'motor', converter: 'drive', prop: 'prop', breaker: 'propFeed', cable: 'driveMotor', engineLink: 'engineShaft', propLink: 'shaft' },
  { key: 'stbd', label: 'Starboard', bus: 'busB', engine: 'mainEngine2', gen: 'motor2', converter: 'drive2', prop: 'prop2', breaker: 'prop2Feed', cable: 'drive2Motor', engineLink: 'engineShaft2', propLink: 'shaft2' }
];
/** The shaft line an equipment item or connection belongs to, if any. */
export const shaftLineOf = (id: string) => SHAFT_LINES.find((l) => [l.engine, l.gen, l.converter, l.prop, l.breaker, l.cable, l.engineLink, l.propLink].includes(id));

export interface SimState {
  running: Record<string, boolean>;
  closed: Record<string, boolean>;
  /** Per shaft line: the shaft generator mode, and whether the shaft turns fast enough to hold rated voltage (set by the simulation). */
  shaft: Record<ShaftKey, { mode: ShaftGenMode; ready: boolean }>;
  upsBatteryLive?: boolean;
  upsBatterySoc?: number;
}

// ============================================================================
// PHASE 1: PROTECTIVE RELAY ENGINE (ANSI 32, ANSI 40, ANSI 51 IDMT)
// ============================================================================
export interface RelayState {
  reversePowerTimer: number;      // ANSI 32: Reverse Power timer (trips at > 3.0s when P < -0.05 * P_rated)
  lossOfFieldTimer: number;       // ANSI 40: Loss of Excitation timer (trips at >= 1.5s when Q < -0.20 * Q_rated & V < 85% V_nom)
  overcurrentTimer: number;       // ANSI 51: IDMT elapsed overcurrent timer (s)
  idmtTripTimeSec: number | null; // ANSI 51: Calculated inverse trip time t = k / ((I / I_s)^alpha - 1)
  idmtProgress: number;           // ANSI 51: Normalized thermal/IDMT trip accumulator (0..1)
  lastTripCode: string | null;    // Last active relay trip code
  lastTripReason: string | null;  // Human-readable trip message
  fieldLossInjected: boolean;     // Simulates AVR / field excitation collapse for ANSI 40 testing
}

export interface FeederRelayState {
  breakerId: string;
  name: string;
  currentAmps: number;
  pickupAmps: number;
  overcurrentTimer: number;
  idmtTripTimeSec: number | null;
  idmtProgress: number;
  overcurrentInjected: boolean;
  lastTripReason: string | null;
}

export interface GeneratorProtectionInput {
  id: string;
  short: string;
  breakerId: string;
  activePowerKW: number;
  ratedPowerKW: number;
  reactivePowerKVAR: number;
  ratedVAR: number;
  busVoltageKV: number;
  nominalVoltageKV: number;
  currentAmps: number;
  pickupCurrentAmps: number;
  isBreakerClosed: boolean;
  relays: RelayState;
}

export function createInitialRelayState(): RelayState {
  return {
    reversePowerTimer: 0,
    lossOfFieldTimer: 0,
    overcurrentTimer: 0,
    idmtTripTimeSec: null,
    idmtProgress: 0,
    lastTripCode: null,
    lastTripReason: null,
    fieldLossInjected: false
  };
}

/**
 * IEC 60255 Standard Inverse IDMT (Inverse Definite Minimum Time) Overcurrent Equation:
 *   t = k / ((I / I_s)^alpha - 1)
 * Standard Inverse constants: k = 0.14, alpha = 0.02, scaled by Time Multiplier Setting (tms).
 */
export function calculateIdmtTripTime(
  currentAmps: number,
  pickupCurrentAmps: number,
  k = 0.14,
  alpha = 0.02,
  tms = 0.25
): number {
  const ratio = currentAmps / Math.max(1, pickupCurrentAmps);
  if (ratio <= 1.0) return Infinity;
  const denominator = Math.pow(ratio, alpha) - 1;
  if (denominator <= 1e-9) return Infinity;
  return (k * tms) / denominator;
}

/**
 * Evaluates ANSI 32 (Reverse Power), ANSI 40 (Loss of Excitation / Field),
 * and ANSI 51 (IDMT Overcurrent) for a marine generator per simulation step.
 */
export function updateProtectiveRelays(
  dg: GeneratorProtectionInput,
  deltaTime: number,
  onTrip?: (dg: GeneratorProtectionInput, alarmMessage: string, ansiCode: string) => void
): void {
  if (!dg.isBreakerClosed) {
    dg.relays.reversePowerTimer = 0;
    dg.relays.lossOfFieldTimer = 0;
    dg.relays.overcurrentTimer = 0;
    dg.relays.idmtTripTimeSec = null;
    dg.relays.idmtProgress = Math.max(0, dg.relays.idmtProgress - deltaTime * 0.25);
    return;
  }

  // 1. ANSI 32: Reverse Power Protection (P < -0.05 * P_rated for > 3.0 seconds)
  if (dg.activePowerKW < -0.05 * dg.ratedPowerKW) {
    dg.relays.reversePowerTimer += deltaTime;
    if (dg.relays.reversePowerTimer > 3.0) {
      dg.relays.reversePowerTimer = 0;
      dg.relays.lastTripCode = 'ANSI-32';
      dg.relays.lastTripReason = 'ANSI 32: Reverse Power Trip';
      onTrip?.(
        dg,
        `Reverse power on ${dg.short}: ${Math.round(dg.activePowerKW)} kW for more than 3 s. Its breaker opened (ANSI 32).`,
        'ANSI-32'
      );
      return;
    }
  } else {
    dg.relays.reversePowerTimer = Math.max(0, dg.relays.reversePowerTimer - deltaTime * 0.5);
  }

  // 2. ANSI 40: Loss of Excitation / Field (Q < -0.20 * Q_rated AND V < 85% nominal [5.61 kV on 6.6 kV bus] for >= 1.5s)
  const voltageLimitKV = 0.85 * dg.nominalVoltageKV; // 5.61 kV for 6.6 kV system
  if (dg.reactivePowerKVAR < -0.20 * dg.ratedVAR && dg.busVoltageKV < voltageLimitKV) {
    dg.relays.lossOfFieldTimer += deltaTime;
    if (dg.relays.lossOfFieldTimer >= 1.5) {
      dg.relays.lossOfFieldTimer = 0;
      dg.relays.lastTripCode = 'ANSI-40';
      dg.relays.lastTripReason = 'ANSI 40: Loss of Field';
      onTrip?.(
        dg,
        `Loss of field on ${dg.short}: ${Math.round(dg.reactivePowerKVAR)} kVAr and ${dg.busVoltageKV.toFixed(2)} kV for 1.5 s. Its breaker opened (ANSI 40).`,
        'ANSI-40'
      );
      return;
    }
  } else {
    dg.relays.lossOfFieldTimer = Math.max(0, dg.relays.lossOfFieldTimer - deltaTime * 0.5);
  }

  // 3. ANSI 51: IDMT Inverse-Time Overcurrent Curve: t = k / ((I / I_s)^alpha - 1)
  if (dg.currentAmps > dg.pickupCurrentAmps) {
    const tripTime = calculateIdmtTripTime(dg.currentAmps, dg.pickupCurrentAmps, 0.14, 0.02, 0.25);
    dg.relays.idmtTripTimeSec = Number.isFinite(tripTime) ? Number(tripTime.toFixed(2)) : null;
    dg.relays.overcurrentTimer += deltaTime;
    if (Number.isFinite(tripTime) && tripTime > 0) {
      dg.relays.idmtProgress += deltaTime / tripTime;
      if (dg.relays.idmtProgress >= 1.0) {
        dg.relays.idmtProgress = 0;
        dg.relays.overcurrentTimer = 0;
        dg.relays.lastTripCode = 'ANSI-51';
        dg.relays.lastTripReason = 'ANSI 51: IDMT Overcurrent Trip';
        onTrip?.(
          dg,
          `Overload on ${dg.short}: ${Math.round(dg.currentAmps)} A, ${(dg.currentAmps / dg.pickupCurrentAmps).toFixed(1)} times its limit. Its breaker opened (ANSI 51).`,
          'ANSI-51'
        );
        return;
      }
    }
  } else {
    dg.relays.idmtTripTimeSec = null;
    dg.relays.overcurrentTimer = 0;
    dg.relays.idmtProgress = Math.max(0, dg.relays.idmtProgress - deltaTime * 0.2);
  }
}

/**
 * Evaluates ANSI 51 IDMT Overcurrent Curve for outgoing feeder breakers.
 */
export function updateFeederIdmtRelay(
  feeder: FeederRelayState,
  isBreakerClosed: boolean,
  deltaTime: number,
  onTrip?: (feeder: FeederRelayState, alarmMessage: string) => void
): void {
  if (!isBreakerClosed) {
    feeder.overcurrentTimer = 0;
    feeder.idmtTripTimeSec = null;
    feeder.idmtProgress = Math.max(0, feeder.idmtProgress - deltaTime * 0.3);
    return;
  }

  if (feeder.currentAmps > feeder.pickupAmps) {
    const tripTime = calculateIdmtTripTime(feeder.currentAmps, feeder.pickupAmps, 0.14, 0.02, 0.18);
    feeder.idmtTripTimeSec = Number.isFinite(tripTime) ? Number(tripTime.toFixed(2)) : null;
    feeder.overcurrentTimer += deltaTime;
    if (Number.isFinite(tripTime) && tripTime > 0) {
      feeder.idmtProgress += deltaTime / tripTime;
      if (feeder.idmtProgress >= 1.0) {
        feeder.idmtProgress = 0;
        feeder.overcurrentTimer = 0;
        feeder.overcurrentInjected = false;
        feeder.lastTripReason = `ANSI 51: Feeder IDMT Trip (${tripTime.toFixed(2)}s)`;
        onTrip?.(
          feeder,
          `Overload on ${feeder.name}: ${Math.round(feeder.currentAmps)} A, ${(feeder.currentAmps / feeder.pickupAmps).toFixed(1)} times its limit. Its breaker opened after ${tripTime.toFixed(1)} s (ANSI 51).`
        );
      }
    }
  } else {
    feeder.idmtTripTimeSec = null;
    feeder.overcurrentTimer = 0;
    feeder.idmtProgress = Math.max(0, feeder.idmtProgress - deltaTime * 0.25);
  }
}

// ============================================================================
// PHASE 2: HIGH-RESISTANCE EARTHING (HRE) & ANSI 67N DIRECTIONAL EARTH FAULT
// ============================================================================
export type EarthingArchitecture = 'IT' | 'HRE';

export interface HvEarthingTelemetry {
  architecture: EarthingArchitecture;
  architectureLabel: string;
  nerResistanceOhms: number | null; // 381 Ω in HRE mode (V_LN / 10 A = 3810 V / 10 A)
  neutralDisplacementV: number;     // V_N = 3810 V during phase-to-earth fault
  groundFaultCurrentAmps: number;   // 10.0 A limited by NER in HRE mode
  ansi67nActive: boolean;           // ANSI 67N Directional Earth Fault Relay pickup
  faultedPhase: string | null;      // e.g., 'Phase A (L1-Earth)'
  transientOvervoltageRisk: string; // 'Damped (<= 1.73x V_ph)' in HRE vs 'High (up to 3.0x V_ph arcing)' in IT
}

/**
 * Computes 6.6 kV bus earthing telemetry for Unearthed IT vs High-Resistance Earthed (HRE) systems.
 * In HRE mode: V_LN = 6600 / sqrt(3) ≈ 3810 V, R_NER = 381 Ω => I_ef = 10.0 A, triggering ANSI 67N.
 */
export function calculateHvEarthingState(
  architecture: EarthingArchitecture,
  earthFaultActive: boolean,
  busLive: boolean
): HvEarthingTelemetry {
  const nominalPhaseVoltageV = Math.round(6600 / Math.sqrt(3)); // 3810 V
  const nerOhms = 381; // 3810 V / 10 A = 381 Ω Neutral Earthing Resistor

  if (!earthFaultActive || !busLive) {
    return {
      architecture,
      architectureLabel:
        architecture === 'HRE'
          ? 'High-Resistance Earthed (HRE) System'
          : 'Unearthed IT System',
      nerResistanceOhms: architecture === 'HRE' ? nerOhms : null,
      neutralDisplacementV: 0,
      groundFaultCurrentAmps: 0,
      ansi67nActive: false,
      faultedPhase: null,
      transientOvervoltageRisk:
        architecture === 'HRE'
          ? 'NER Damped (≤ 1.73× V_ph)'
          : 'Capacitive Arc Risk (up to 3.0× V_ph)'
    };
  }

  if (architecture === 'HRE') {
    const faultCurrentAmps = Number((nominalPhaseVoltageV / nerOhms).toFixed(1)); // 10.0 A
    return {
      architecture: 'HRE',
      architectureLabel: 'High-Resistance Earthed (HRE) System',
      nerResistanceOhms: nerOhms,
      neutralDisplacementV: nominalPhaseVoltageV, // 3810 V
      groundFaultCurrentAmps: faultCurrentAmps,   // 10.0 A
      ansi67nActive: true,
      faultedPhase: 'Phase L1 (Bus A Feeder)',
      transientOvervoltageRisk: 'NER Damped (≤ 1.73× V_ph)'
    };
  }

  return {
    architecture: 'IT',
    architectureLabel: 'Unearthed IT System',
    nerResistanceOhms: null,
    neutralDisplacementV: nominalPhaseVoltageV, // 3810 V neutral shift
    groundFaultCurrentAmps: 0.4,                // Uncontrolled capacitive charging current
    ansi67nActive: false,
    faultedPhase: 'Phase L1 (Non-directional IMD)',
    transientOvervoltageRisk: 'HIGH: Arcing Overvoltage (up to 3.0× V_ph)'
  };
}

// Electrical topology is independent from the drawing coordinates and Three.js geometry.
// Edit labels here when confirmed ship reference material becomes available.
export const VOLTAGES = { hv: '6.6 kV', lv: '440 V', consumer: '220 V' };

const n = (id: string, name: string, short: string, kind: NodeKind, voltage: string, zone: string, purpose: string, path: string, normal: string, lesson: string, sx: number, sy: number, model?: ModelType, label3d = false): Equipment =>
  ({ id, name, short, kind, voltage, zone, purpose, path, normal, lesson, sx, sy, model, label3d });

export const equipment: Equipment[] = [
  // --- 6.6 kV sources (single-line row y = 110) ---
  n('dg1','Diesel-generator 1 (Port)','DG 1','generator',VOLTAGES.hv,'Engine room','6.6 kV / 3.5 MW main diesel generator on Bus A.','DG 1 → breaker gb1 → 6.6 kV Bus A','Running at sea in parallel with the shaft generators','The diesel engine provides mechanical energy; the 6.6 kV alternator turns it into electricity.',130,110,'generator',true),
  n('dg2','Diesel-generator 2 (Port)','DG 2','generator',VOLTAGES.hv,'Engine room','6.6 kV / 3.5 MW main diesel generator on Bus A.','DG 2 → breaker gb2 → 6.6 kV Bus A','First standby; breaker open','The PMS starts it when the online sources pass 82% load or a heavy consumer asks for power.',280,110,'generator',true),
  n('shore','High Voltage Shore Power Connection (6.6 kV)','SHORE POWER','future',VOLTAGES.hv,'Port deck','6.6 kV cold-ironing connection box with phase-sequence and interlock protection.','Shore box → shore breaker → 6.6 kV Bus A','Disconnected at sea; interlocked with the ship generators','In port, shore power feeds the ship once the ship generators are off the bus.',440,110,undefined,true),
  n('bess','Hybrid Battery ESS (1.2 MW / 1.5 MWh LiFePO4)','HYBRID BESS','generator',VOLTAGES.hv,'Starboard deck','Containerized battery storage with a bi-directional 6.6 kV inverter for peak shaving and spinning reserve.','BESS → BESS VCB → 6.6 kV Bus B','Online (peak shaving / spinning reserve)','Covers load steps, such as a thruster start or a tripped generator, while the next diesel generator starts.',1600,110,undefined,true),
  n('dg3','Diesel-generator 3 (Starboard)','DG 3','generator',VOLTAGES.hv,'Engine room','6.6 kV / 3.5 MW main diesel generator on Bus B.','DG 3 → breaker gb3 → 6.6 kV Bus B','Standby; breaker open','Bus B can be supplied independently of Bus A when the bus tie is open.',1760,110,'generator',true),
  n('dg4','Diesel-generator 4 (Starboard)','DG 4','generator',VOLTAGES.hv,'Engine room','6.6 kV / 3.5 MW main diesel generator on Bus B.','DG 4 → breaker gb4 → 6.6 kV Bus B','Standby; breaker open','Needed for manoeuvring with both bow thrusters and a full reefer load.',1910,110,'generator',true),

  // --- 6.6 kV main switchboard ---
  n('busA','6.6 kV Main Switchboard · Bus A (Port)','6.6 kV BUS A (PORT)','bus',VOLTAGES.hv,'Switchboard flat, engine room','Collects DG 1/2, shaft generator 1 and shore supply; distributes 6.6 kV to the port side.','DG 1/2 + shaft generator 1 → Bus A → TX A, reefer substations A and C, bow thruster 1','Energized; joined to Bus B','Splitting the board in two sections means one busbar fault cannot black out the whole ship.',505,180,'hv-board',true),
  n('busB','6.6 kV Main Switchboard · Bus B (Starboard)','6.6 kV BUS B (STARBOARD)','bus',VOLTAGES.hv,'Switchboard flat, engine room','Collects DG 3/4, shaft generator 2 and the battery; distributes 6.6 kV to the starboard side.','DG 3/4 + shaft generator 2 + BESS → Bus B → TX B, reefer substations B and D, bow thruster 2','Joined to Bus A by the 6.6 kV bus tie','Opening the 6.6 kV bus tie separates the plant into two independent islands.',1520,180,'hv-board',true),

  // --- Main propulsion and shaft generator ---
  ...SHAFT_LINES.flatMap(({ key, label, bus, engine, gen, converter, prop }) => {
    const port = key === 'port', no = port ? 1 : 2, board = port ? 'Bus A' : 'Bus B', side = label.toLowerCase();
    const x = (px: number, sx: number) => port ? px : sx;
    return [
      n(engine,`Main Engine ${no} (${label}, two-stroke diesel, 30 MW)`,`MAIN ENGINE ${no}`,'engine','Mechanical',`Engine room, ${side}`,`Slow-speed two-stroke diesel coupled directly to the ${side} propeller shaft. It moves the ship and turns shaft generator ${no}.`,`Main engine ${no} → shaft generator ${no} rotor → ${side} propeller shaft`,'Running at sea; needs lube oil, cooling water and fuel supply','Two engines on two shafts: if one stops, the other still moves and steers the ship. Propeller power rises with the cube of shaft speed, so a small speed cut saves a lot of fuel.',x(345,1685),350,undefined,true),
      n(converter,`Shaft Generator Converter ${no} (6.6 kV, 3 MW)`,`SG ${no} CONVERTER`,'drive',VOLTAGES.hv,'Switchboard flat, engine room',`Two-way frequency converter between shaft generator ${no} and ${board}. It holds 60 Hz on the board while the shaft speed varies.`,`Shaft generator ${no} ⇄ converter ⇄ SG ${no} VCB ⇄ 6.6 kV ${board}`,'VCB closed; power flows to the board (PTO)','The shaft speed changes with the telegraph order, so its raw frequency is useless to the ship. The converter rebuilds a clean 60 Hz supply.',x(220,1810),275,'drive',true),
      n(gen,`Shaft Generator / Motor ${no} (3 MW)`,`SHAFT GEN ${no}`,'motor',VOLTAGES.hv,`Engine room, on the ${side} shaft line`,`Electrical machine on the ${side} propeller shaft. In PTO it generates for the ship; in PTI it works as a motor and boosts the propeller.`,`PTO: main engine ${no} → shaft → generator → converter → ${board} · PTI: ${board} → converter → motor → shaft`,'Generating (PTO) at sea','The main engine burns less fuel per kWh than the diesel generators, so making electricity on the shaft lets them stop.',x(220,1810),350,'motor',true),
      n(prop,`${label} Propeller and Tail Shaft (4 blades, 9.8 m)`,`${port ? 'PORT' : 'STBD'} PROPELLER`,'propeller','Mechanical',`Stern, ${side} skeg`,`Fixed-pitch four-blade bronze propeller turning at the speed of main engine ${no}.`,`Main engine ${no} → shaft → ${side} propeller`,`Turns while main engine ${no} runs`,'With two propellers sharing the thrust, each blade is lightly loaded, so four blades are enough. A single propeller of this power usually has five or six.',x(95,1935),350,'propeller',true)
    ];
  }),

  // --- Bow thrusters ---
  n('bow','Bow Thruster 1 (6.6 kV, 2.5 MW)','BOW THRUSTER 1','thruster',VOLTAGES.hv,'Bow thruster room','Transverse tunnel thruster for berthing, fed from Bus A.','Bus A → thruster 1 VCB → bow thruster 1','Stopped at sea; breaker open','A heavy consumer: the PMS lets it start only when the online generators have 2.5 MW to spare.',480,275,'thruster',true),
  n('bow2','Bow Thruster 2 (6.6 kV, 2.5 MW)','BOW THRUSTER 2','thruster',VOLTAGES.hv,'Bow thruster room','Second transverse tunnel thruster, fed from Bus B.','Bus B → thruster 2 VCB → bow thruster 2','Stopped at sea; breaker open','Feeding the two thrusters from different bus sections keeps one available if a section is lost.',1640,275,'thruster',true),

  // --- Reefer substations on a floor between the fuel tanks below the house (6.6 kV / 440 V, 1.5 MVA each) ---
  ...([
    ['A','busA','Port','aft of',610], ['C','busA','Port','ahead of',745],
    ['B','busB','Starboard','aft of',1300], ['D','busB','Starboard','ahead of',1435]
  ] as const).flatMap(([k, bus, side, where, x]) => {
    const b = bus === 'busA' ? 'Bus A' : 'Bus B', zone = `Below the house, ${side.toLowerCase()} side`;
    return [
      n(`txReefer${k}`,`Reefer Substation ${k} Transformer (6.6 kV / 440 V, 1.5 MVA)`,`TX REEFER ${k}`,'transformer',`${VOLTAGES.hv} / ${VOLTAGES.lv}`,zone,`Steps 6.6 kV down to 440 V for the refrigerated containers ${where} the house, ${side.toLowerCase()} side.`,`${b} → reefer ${k} VCB → under-deck passage cable → TX REEFER ${k}`,'Connected','Running 6.6 kV along the ship and stepping down near the containers keeps the long cable thin: the same power at 440 V would need 15 times the current.',x,260,'transformer',true),
      n(`reefer${k}`,`Reefer Distribution Board ${k}`,`REEFER BOARD ${k}`,'reefer',VOLTAGES.lv,zone,`440 V board with a breaker and socket circuit for each group of reefer plugs ${where} the house.`,`TX REEFER ${k} → board ${k} → container sockets`,`Supplied by TX REEFER ${k}`,'Each socket has its own earth-leakage breaker, so one wet plug does not drop the whole stack.',x,340,'reefer',true),
      n(`reeferUnit${k}`,`Refrigerated Containers · Group ${k}`,`REEFERS ${k}`,'reefer-container',VOLTAGES.lv,`On deck, ${side.toLowerCase()} side`,`The refrigerated containers plugged into board ${k}. One is modelled in detail; the load follows the plugged-in count.`,`Board ${k} → sockets → container refrigeration units`,'Refrigeration running','Compressors cycle, so a large group draws far less on average than the sum of the nameplates.',x,395,undefined,true)
    ];
  }),

  // --- Main 6.6 kV / 440 V transformers ---
  n('txA','TX A (6.6 kV / 440 V Dry-Type Cast Resin, 2.5 MVA)','TX A','transformer',`${VOLTAGES.hv} / ${VOLTAGES.lv}`,'Switchboard flat, engine room','Steps 6.6 kV Bus A down to 440 V Bus A.','Bus A → TX A VCB → TX A → TX A ACB → 440 V Bus A','Connected; 2.5 MVA rated','Either transformer alone can carry the whole 440 V load at sea.',880,260,'transformer',true),
  n('txB','TX B (6.6 kV / 440 V Dry-Type Cast Resin, 2.5 MVA)','TX B','transformer',`${VOLTAGES.hv} / ${VOLTAGES.lv}`,'Switchboard flat, engine room','Steps 6.6 kV Bus B down to 440 V Bus B.','Bus B → TX B VCB → TX B → TX B ACB → 440 V Bus B','Connected; 2.5 MVA rated','Starboard twin of TX A.',1160,260,'transformer',true),

  // --- 440 V main switchboard ---
  n('lvBusA','440 V Main Switchboard · Bus A (Port)','440 V BUS A','bus',VOLTAGES.lv,'Switchboard flat, engine room','Distributes 440 V to MCC 1, steering unit 1, fire pump 1, the galley, TX CON A and the emergency switchboard.','TX A → 440 V Bus A → MCC 1 and port feeders','Live when TX A or the 440 V bus tie is closed','Large motors are fed directly; small ones are grouped on a motor control centre.',505,440,'lv-board',true),
  n('lvBusB','440 V Main Switchboard · Bus B (Starboard)','440 V BUS B','bus',VOLTAGES.lv,'Switchboard flat, engine room','Distributes 440 V to MCC 2, fire pump 2, ballast and bilge pumps and TX CON B.','TX B → 440 V Bus B → MCC 2 and starboard feeders','Live when TX B or the 440 V bus tie is closed','Duty and standby machines sit on opposite bus sections.',1520,440,'lv-board',true),

  // --- 440 V direct feeders ---
  n('galley440','440 V Galley Primary Board (Ovens, Deep Fryers)','GALLEY 440V','load',VOLTAGES.lv,'Accommodation / Service corridor','Cooking loads: electric ovens, fryers, ranges and exhaust ventilation with an outdoor emergency trip.','440 V Bus A → Galley ACB → galley board','Feeder closed; shunt trip armed','SOLAS II-2 Reg 5: the galley fans can be stopped from outside the galley. On this ship, the same button also cuts the power to the cooking appliances.',130,530,undefined,true),
  n('fire1','Fire Pump 1 (Port)','FIRE PUMP 1','pump',VOLTAGES.lv,'Engine room tank top, port','Main fire pump on the port 440 V section.','440 V Bus A → fire pump 1','Feeder open','Supplies deck wash and fire hydrants.',285,530,'pump',true),
  n('steer1','Starboard Steering Gear, Unit 1 (Main Switchboard)','STEERING 1','pump',VOLTAGES.lv,'Steering gear room','Rudder actuator on the starboard rudder stock, fed from the main switchboard.','440 V Bus A → starboard cable route → steering unit 1','Running at sea','The two rudders are linked, so either unit can move both. Two units on two separate supplies and two separate cable routes: one failure never leaves the ship without steering.',385,530,'pump',true),
  n('fire2','Fire Pump 2 (Starboard)','FIRE PUMP 2','pump',VOLTAGES.lv,'Engine room tank top, starboard','Second main fire pump on the starboard 440 V section.','440 V Bus B → fire pump 2','Feeder open','Independent of fire pump 1.',1285,530,'pump',true),
  n('ballast','Ballast Pump','BALLAST PUMP','pump',VOLTAGES.lv,'Engine room tank top, starboard','Moves seawater between ballast tanks to control trim, heel and draft.','440 V Bus B → ballast pump','Feeder open','Used in port and shed early if the plant is overloaded.',1800,530,'pump',true),
  n('bilge','Machinery Bilge Pump','BILGE PUMP','pump',VOLTAGES.lv,'Engine room tank top, starboard','Pumps oily water from the engine room bilge wells to the separator.','440 V Bus B → bilge pump','Feeder open','Runs in batches.',1905,530,'pump',true),

  // --- Motor control centres and engine room auxiliaries ---
  n('mcc1','Motor Control Centre 1 (Port auxiliaries)','440 V MCC 1','bus',VOLTAGES.lv,'Switchboard flat, engine room','Groups the starters of the port engine room auxiliaries on one 440 V feeder.','440 V Bus A → MCC 1 feeder → motor starters','Live from 440 V Bus A','A motor control centre keeps dozens of small starters off the main switchboard.',570,610,'lv-board',true),
  n('mcc2','Motor Control Centre 2 (Starboard auxiliaries)','440 V MCC 2','bus',VOLTAGES.lv,'Switchboard flat, engine room','Groups the starters of the starboard engine room auxiliaries on one 440 V feeder.','440 V Bus B → MCC 2 feeder → motor starters','Live from 440 V Bus B','Standby pumps are on the opposite MCC from their duty pumps.',1475,610,'lv-board',true),
  n('cooling1','Sea Water Cooling Pump 1 (Port)','SW COOL 1','pump',VOLTAGES.lv,'Engine room tank top, port','Pumps seawater through the central coolers.','MCC 1 → SW cooling pump 1','Running','Seawater only touches the central coolers; the machinery itself is cooled by fresh water.',365,690,'pump',true),
  n('lubePump1','Main Lube Oil Pump 1','LUBE OIL 1','pump',VOLTAGES.lv,'Engine room tank top, port','Supplies bearing and piston-cooling oil to the both main engines.','MCC 1 → lube oil pump 1 → main engines','Duty pump, running','If oil pressure is lost the standby pump starts; if neither runs, both main engines shut down.',447,690,'pump',true),
  n('fwPump1','Fresh Water Cooling Pump 1','FW COOL 1','pump',VOLTAGES.lv,'Engine room tank top, port','Circulates treated fresh water through the engines and the central coolers.','MCC 1 → FW cooling pump 1','Duty pump, running','Keeping salt water out of the engines prevents corrosion.',529,690,'pump',true),
  n('purifier','Fuel and Lube Oil Purifiers','PURIFIERS','pump',VOLTAGES.lv,'Engine room tank top, port','Centrifugal separators that remove water and solids from fuel and lube oil.','MCC 1 → purifier module','Running','Heavy fuel oil is heated and spun clean before it reaches the injectors.',611,690,'pump',true),
  n('airCompressor','Main Starting Air Compressor & Receiver Skid','AIR COMPR','pump',VOLTAGES.lv,'Switchboard flat, port','30 bar compressor and bottle skid. Starting air turns the diesel engines over.','MCC 1 → air compressor','Feeder open','The bottles hold enough air for several starts with no electricity.',693,690,undefined,true),
  n('hvac','Air Conditioning Chiller Plant','AIR COND','pump',VOLTAGES.lv,'Switchboard flat, port','Chilled-water plant for the accommodation and the switchboard rooms.','MCC 1 → chiller plant','Running','One of the largest hotel loads. Comfort cooling is shed early if the plant is overloaded.',775,690,'pump',true),
  n('cooling2','Sea Water Cooling Pump 2 (Starboard)','SW COOL 2','pump',VOLTAGES.lv,'Engine room tank top, starboard','Pumps seawater through the central coolers.','MCC 2 → SW cooling pump 2','Running','Twin of SW cooling pump 1 on the other bus section.',1270,690,'pump',true),
  n('lubePump2','Main Lube Oil Pump 2','LUBE OIL 2','pump',VOLTAGES.lv,'Engine room tank top, starboard','Standby lube oil pump for the main engine.','MCC 2 → lube oil pump 2 → main engine','Standby; starts if pump 1 stops','The pressure switch starts it automatically.',1352,690,'pump',true),
  n('fwPump2','Fresh Water Cooling Pump 2','FW COOL 2','pump',VOLTAGES.lv,'Engine room tank top, starboard','Standby fresh water cooling pump.','MCC 2 → FW cooling pump 2','Standby; starts if pump 1 stops','Fed from the opposite section, so a dead MCC 1 does not stop cooling.',1434,690,'pump',true),
  n('fuelPump','Fuel Oil Supply and Booster Unit','FUEL OIL','pump',VOLTAGES.lv,'Engine room tank top, starboard','Pressurizes and heats fuel for the main engines and the generators.','MCC 2 → fuel booster unit → main engines','Running','Loss of this unit stops both main engines once the pressure falls.',1516,690,'pump',true),
  n('boiler','Auxiliary Boiler Feed and Burner Unit','AUX BOILER','pump',VOLTAGES.lv,'Switchboard flat, starboard','Feed pump, fuel pump and burner fan of the auxiliary boiler, which heats the fuel tanks and the accommodation.','MCC 2 → boiler unit','Running','At sea an exhaust-gas economizer makes most of the steam.',1598,690,'pump',true),
  n('ventFan','Engine Room Supply Ventilation Fan','ER FAN','load',VOLTAGES.lv,'Engine casing','Forces combustion and cooling air into the engine room.','MCC 2 → ventilation fan','Running','Stopped remotely in a fire, together with its damper.',1680,690,undefined,true),

  // --- 440 V / 220 V control transformers and sub-boards ---
  n('txConA','TX CON A (440 V / 220 V, 500 kVA)','TX CON A','transformer',`${VOLTAGES.lv} / ${VOLTAGES.consumer}`,'Accommodation (Port)','Steps 440 V Bus A down to the port 220 V sub-board.','440 V Bus A → CON A ACB → TX CON A → 220 V Bus A','Connected; 500 kVA rated','Isolates small domestic circuits from the 440 V system.',925,540,'transformer',true),
  n('txConB','TX CON B (440 V / 220 V, 500 kVA)','TX CON B','transformer',`${VOLTAGES.lv} / ${VOLTAGES.consumer}`,'Accommodation (Starboard)','Steps 440 V Bus B down to the starboard 220 V sub-board.','440 V Bus B → CON B ACB → TX CON B → 220 V Bus B','Connected; 500 kVA rated','Starboard twin of TX CON A.',1115,540,'transformer',true),
  n('consumerA','220 V Sub-Board · Bus A (Port)','220 V BUS A','bus',VOLTAGES.consumer,'Accommodation (Port)','220 V board for accommodation lighting and small appliances.','TX CON A → 220 V Bus A → lighting and small appliances','Live when TX CON A or the 220 V tie is closed','Joined to sub-board B by the 220 V bus tie.',902,650,'lv-board',true),
  n('consumerB','220 V Sub-Board · Bus B (Starboard)','220 V BUS B','bus',VOLTAGES.consumer,'Accommodation (Starboard)','220 V board for the navigation bridge.','TX CON B → 220 V Bus B → navigation bridge','Live when TX CON B or the 220 V tie is closed','Joined to sub-board A by the 220 V bus tie.',1130,650,'lv-board',true),
  n('lightsA','Accommodation Lighting & Outlets','ACCOM LIGHTING','load',VOLTAGES.consumer,'Accommodation (Port)','Cabin, corridor and machinery space lighting circuits.','220 V Bus A → lighting feeder','Feeder closed','Domestic and service lighting branch.',855,720,undefined,true),
  n('galleySmall','Galley Small Appliances','GALLEY SMALL','load',VOLTAGES.consumer,'Accommodation (Port/Galley)','Food processors, microwave ovens and outlets.','220 V Bus A → galley small appliances feeder','Feeder closed','Domestic 220 V branch circuit.',950,720,undefined,true),
  n('nav','Navigation Bridge Electronics','NAVIGATION BRIDGE','load',VOLTAGES.consumer,'Navigation Bridge','Bridge consoles, radars, ECDIS and navigation lights.','Normal: 220 V Bus B · Emergency: ESB via TX EM and ABT · Transitional: 24 V DC UPS','Dual-feed / UPS backed','SOLAS II-1/42 & 43: the battery bridges the gap until the emergency generator is on line.',1130,720,undefined,true),

  // --- 440 V SOLAS emergency switchboard ---
  n('eBus','440 V Emergency Switchboard (ESB)','440 V EMERGENCY SWITCHBOARD (ESB)','emergency-bus',VOLTAGES.lv,'Upper deck emergency compartment','Feeds the services that must survive a blackout. Fed from the main board at sea and from the emergency generator in a blackout.','440 V Bus A → ESB tie → ESB, or EDG → EDG CB → ESB','Live from 440 V Bus A','It stands above the main deck, away from the engine room, so an engine room fire or flood cannot take it out.',505,900,'lv-board',true),
  n('eg','Emergency Diesel Generator (EDG 440 V)','EMERGENCY DG','emergency-generator',VOLTAGES.lv,'Upper deck emergency compartment','440 V / 600 kW diesel generator that starts by itself after a blackout.','EDG → EDG CB → ESB','Standby; breaker open','It has its own fuel tank, cooling and starting system.',180,835,'generator',true),
  n('eSteer','Port Steering Gear, Unit 2 (Emergency Switchboard)','STEERING 2','load',VOLTAGES.lv,'Steering gear room','Rudder actuator on the port rudder stock, fed from the emergency switchboard.','ESB → port emergency cable route → steering unit 2','Running; keeps steering in a blackout','The emergency board supplies this unit within seconds of a blackout.',330,975,undefined,true),
  n('eFire','Emergency Fire Pump','EMCY FIRE PUMP','pump',VOLTAGES.lv,'Forward auxiliary room','Fire pump outside the engine room with its own sea suction.','ESB → emergency fire pump','Feeder open; started when needed','If the engine room is on fire, both main fire pumps may be lost. This one is not.',460,975,'pump',true),
  n('txEm','TX EM (440 V / 220 V Emergency, 100 kVA)','TX EM','transformer',`${VOLTAGES.lv} / ${VOLTAGES.consumer}`,'Upper deck emergency compartment','Steps the emergency switchboard down to 220 V for emergency lighting and the bridge.','ESB → TX EM feeder → TX EM → emergency 220 V circuits','Connected; 100 kVA rated','Emergency lights and bridge equipment run at 220 V, so the emergency board needs its own transformer.',640,960,'transformer',true),
  n('eLights','Emergency Lighting & Exit Signals','EMCY LIGHTING','load',VOLTAGES.consumer,'Escape routes & Bridge','Lights escape trunks, boat decks, lifeboats and control stations.','TX EM → emergency lighting feeder','Feeder closed','Stays lit in a blackout.',640,1060,undefined,true),
  n('eRadio','24V DC Battery UPS (GMDSS / Radio / NavCom)','24 V BATTERY UPS','load',VOLTAGES.lv,'Navigation Bridge','GMDSS satellite communication, VHF distress radios and emergency GPS.','ESB → battery charger → 24 V battery','Feeder closed; floating','Emergency radio communications and distress alerting.',800,975,undefined,true)
];

const edge = (id: string, from: string, to: string, name: string, breaker = false, normalClosed = true, model?: ModelType, purpose?: string, lesson?: string): Connection =>
  ({ id, from, to, name, breaker, normalClosed, model, purpose, lesson });
const cb = (id: string, from: string, to: string, name: string, normalClosed = true, purpose?: string, lesson?: string) => edge(id, from, to, name, true, normalClosed, 'breaker', purpose, lesson);

export const REEFER_KEYS = ['A', 'B', 'C', 'D'] as const;
export const THRUSTER_FEEDS = ['bowFeed', 'bow2Feed'];

export const connections: Connection[] = [
  // --- 6.6 kV sources ---
  cb('gb1','dg1','busA','DG 1 breaker'),
  cb('gb2','dg2','busA','DG 2 breaker',false),
  cb('shoreBreaker','shore','busA','Shore-connection breaker',false,'Connects the 6.6 kV shore supply to Bus A.','Interlocked with the ship generators, so the two are never connected out of phase.'),
  cb('gb3','dg3','busB','DG 3 breaker',false),
  cb('gb4','dg4','busB','DG 4 breaker',false),
  cb('bessBreaker','bess','busB','Hybrid BESS Inverter VCB',true,'Connects the 1.2 MW battery to Bus B.','The battery discharges during load spikes and recharges when load is low.'),
  cb('tie','busA','busB','6.6 kV Bus-Tie vacuum breaker (VCB)',true,'Joins or separates the two 6.6 kV sections.','Closed, one source can feed both sections. Open, a fault on one side cannot reach the other.'),

  // --- Main engine, shaft generator and propeller ---
  ...SHAFT_LINES.flatMap((l, i) => [
    edge(l.engineLink,l.engine,l.gen,`${l.label} intermediate shaft`),
    edge(l.propLink,l.gen,l.prop,`${l.label} propeller shaft`),
    cb(l.breaker,l.bus,l.converter,`SHAFT GENERATOR ${i + 1} VCB`,true,`Connects shaft generator converter ${i + 1} to ${i ? 'Bus B' : 'Bus A'}.`,'Power crosses this breaker either way: to the board in PTO, from the board in PTI.'),
    edge(l.cable,l.converter,l.gen,`Shaft generator ${i + 1} cable`)
  ]),

  // --- Bow thrusters ---
  cb('bowFeed','busA','bow','BOW THRUSTER 1 VCB',false,'Starts bow thruster 1.','The PMS checks for 2.5 MW of spare capacity first and starts generators if it is missing.'),
  cb('bow2Feed','busB','bow2','BOW THRUSTER 2 VCB',false,'Starts bow thruster 2.','The PMS checks for 2.5 MW of spare capacity first and starts generators if it is missing.'),

  // --- Reefer substations ---
  ...REEFER_KEYS.flatMap(k => [
    cb(`reefer${k}Feed`, k === 'A' || k === 'C' ? 'busA' : 'busB', `txReefer${k}`, `REEFER SUBSTATION ${k} VCB`),
    edge(`txReefer${k}Out`, `txReefer${k}`, `reefer${k}`, `TX REEFER ${k} output`),
    edge(`reeferPlug${k}`, `reefer${k}`, `reeferUnit${k}`, `Reefer socket cables ${k}`)
  ]),

  // --- Main transformers and 440 V bus tie ---
  cb('txAFeed','busA','txA','TX A VCB'),
  cb('txAOut','txA','lvBusA','TX A 440 V ACB'),
  cb('txBFeed','busB','txB','TX B VCB'),
  cb('txBOut','txB','lvBusB','TX B 440 V ACB'),
  cb('lvTie','lvBusA','lvBusB','440 V Bus-Tie circuit breaker (ACB)',true,'Joins 440 V Bus A and Bus B.','Lets one main transformer feed both sides if the other trips.'),

  // --- 440 V Bus A ---
  cb('galley440Feed','lvBusA','galley440','440 V Galley Primary ACB (Shunt Trip)',true,'Supplies the cooking appliances; opened by the emergency remote trip.','SOLAS II-2 Reg 5: the galley fans can be stopped from outside the galley. On this ship, the same button also cuts the power to the cooking appliances.'),
  cb('fire1Feed','lvBusA','fire1','Fire Pump 1 feeder',false),
  cb('steer1Feed','lvBusA','steer1','Steering Unit 1 feeder'),
  cb('mcc1Feed','lvBusA','mcc1','MCC 1 feeder'),
  cb('conAAcb','lvBusA','txConA','TX CON A feeder (ACB)'),
  edge('txConAOut','txConA','consumerA','TX CON A 220 V output'),

  // --- MCC 1 ---
  cb('cooling1Feed','mcc1','cooling1','SW Cooling Pump 1 starter'),
  cb('lubePump1Feed','mcc1','lubePump1','Lube Oil Pump 1 starter'),
  cb('fwPump1Feed','mcc1','fwPump1','FW Cooling Pump 1 starter'),
  cb('purifierFeed','mcc1','purifier','Purifier module feeder'),
  cb('airCompFeed','mcc1','airCompressor','Air Compressor starter',false),
  cb('hvacFeed','mcc1','hvac','Air Conditioning Plant feeder'),

  // --- 440 V Bus B ---
  cb('conBAcb','lvBusB','txConB','TX CON B feeder (ACB)'),
  edge('txConBOut','txConB','consumerB','TX CON B 220 V output'),
  cb('fire2Feed','lvBusB','fire2','Fire Pump 2 feeder',false),
  cb('mcc2Feed','lvBusB','mcc2','MCC 2 feeder'),
  cb('ballastFeed','lvBusB','ballast','Ballast Pump feeder',false),
  cb('bilgeFeed','lvBusB','bilge','Bilge Pump feeder',false),

  // --- MCC 2 ---
  cb('cooling2Feed','mcc2','cooling2','SW Cooling Pump 2 starter'),
  cb('lubePump2Feed','mcc2','lubePump2','Lube Oil Pump 2 starter',false),
  cb('fwPump2Feed','mcc2','fwPump2','FW Cooling Pump 2 starter',false),
  cb('fuelPumpFeed','mcc2','fuelPump','Fuel Oil Booster Unit feeder'),
  cb('boilerFeed','mcc2','boiler','Auxiliary Boiler feeder'),
  cb('ventFanFeed','mcc2','ventFan','ER Ventilation Fan starter'),

  // --- 220 V ---
  cb('consumerTie','consumerA','consumerB','220 V Bus-Tie circuit breaker',true,'Joins the two 220 V sub-boards.','Either control transformer can feed both sub-boards.'),
  cb('lightAFeed','consumerA','lightsA','Accommodation Lighting & Outlets feeder (MCB)'),
  cb('galleySmallFeed','consumerA','galleySmall','Galley Small Appliances feeder (MCB)'),
  cb('navFeed','consumerB','nav','Navigation Bridge Electronics feeder (MCB)'),

  // --- 440 V emergency switchboard ---
  cb('esbTieFeed','lvBusA','eBus','ESB Tie Breaker (Interlocked)',true,'Feeds the emergency switchboard from 440 V Bus A in normal service.','Opens on a blackout before the emergency generator connects.'),
  cb('egBreaker','eg','eBus','Emergency DG breaker (EDG CB)',false),
  cb('eSteerFeed','eBus','eSteer','Steering Unit 2 feeder'),
  cb('eFireFeed','eBus','eFire','Emergency Fire Pump feeder',false),
  cb('txEmFeed','eBus','txEm','TX EM feeder'),
  cb('eLightFeed','txEm','eLights','Emergency Lighting feeder (MCB)'),
  cb('eRadioFeed','eBus','eRadio','24V DC Battery UPS feeder (MCB)'),
  cb('navEmFeed','txEm','nav','Bridge Navigation ESB / ABT Feeder',true,'Emergency supply to the navigation bridge through an automatic bus transfer (ABT).','SOLAS II-1/42 & 43: connects the bridge to the emergency switchboard when 220 V Bus B fails.')
];

export const byId = Object.fromEntries(equipment.map(item => [item.id, item])) as Record<string, Equipment>;
export const edgeById = Object.fromEntries(connections.map(item => [item.id, item])) as Record<string, Connection>;
export const mainGenIds = ['dg1','dg2','dg3','dg4'] as const;
export type MainGenId = typeof mainGenIds[number];
export const breakerOfGen = (id: string) => id === 'eg' ? 'egBreaker' : `gb${id.slice(2)}`;
export const allSupplyIds = ['dg1','dg2','dg3','dg4','eg','shore','bess'];
export const BUS_TIES = new Set(['tie', 'lvTie', 'consumerTie']);
/** Links that carry torque (or, for the generator cable, follow the shaft generator mode) instead of bus voltage. */
const SHAFT_LINKS = new Set(SHAFT_LINES.flatMap(l => [l.engineLink, l.propLink, l.cable]));

export function initialState(): SimState {
  return {
    running: { ...Object.fromEntries(allSupplyIds.map(id => [id, id === 'dg1' || id === 'bess'])), mainEngine: true, mainEngine2: true },
    closed: Object.fromEntries(connections.filter(c => c.breaker).map(c => [c.id, !!c.normalClosed])),
    shaft: { port: { mode: 'PTO', ready: true }, stbd: { mode: 'PTO', ready: true } },
    upsBatteryLive: true,
    upsBatterySoc: 100
  };
}

/** This line's shaft generator is feeding, or able to feed, its 6.6 kV bus section. */
export const shaftGenSupplies = (state: SimState, l: ShaftLine) => !!state.running[l.engine] && state.shaft[l.key].mode === 'PTO' && state.shaft[l.key].ready && !!state.closed[l.breaker];

const byFrom = new Map<string, Connection[]>(), tiesTo = new Map<string, Connection[]>();
for (const c of connections) {
  if (SHAFT_LINKS.has(c.id)) continue;
  byFrom.set(c.from, [...(byFrom.get(c.from) || []), c]);
  if (BUS_TIES.has(c.id)) tiesTo.set(c.to, [...(tiesTo.get(c.to) || []), c]);
}

export function powered(state: SimState): Set<string> {
  const live = new Set<string>(allSupplyIds.filter(id => state.running[id]));
  for (const l of SHAFT_LINES) if (shaftGenSupplies(state, l)) { live.add(l.converter); live.add(l.bus); }
  const queue = [...live];
  const visit = (c: Connection, next: string) => {
    if ((c.breaker && !state.closed[c.id]) || live.has(next) || allSupplyIds.includes(next)) return;
    live.add(next);
    queue.push(next);
  };
  // Power flows one way through feeders and transformers, and both ways through bus ties.
  for (let i = 0; i < queue.length; i++) {
    for (const c of byFrom.get(queue[i]) || []) visit(c, c.to);
    for (const c of tiesTo.get(queue[i]) || []) visit(c, c.from);
  }

  // Each shaft line turns with its main engine, whatever the switchboard does.
  for (const l of SHAFT_LINES) if (state.running[l.engine]) for (const id of [l.engine, l.gen, l.prop]) live.add(id);

  // SOLAS II-1/42 & 43: the 24 V battery keeps the bridge and radios alive without a break
  // until the emergency generator takes over.
  const upsDepleted = state.upsBatterySoc !== undefined && state.upsBatterySoc <= 0;
  if (!upsDepleted && state.upsBatteryLive !== false) {
    live.add('eRadio');
    live.add('nav');
  }
  return live;
}

export function connectionState(c: Connection, state: SimState, live: Set<string>): 'open'|'live'|'dead' {
  if (c.breaker && !state.closed[c.id]) return 'open';
  if (SHAFT_LINES.some(l => l.cable === c.id && state.shaft[l.key].mode === 'OFF')) return 'dead';
  return live.has(c.from) && live.has(c.to) ? 'live' : 'dead';
}

/** True when power runs from `to` back to `from`: a shaft generator feeding the board. */
export const flowsBackwards = (c: Connection, state: SimState) => SHAFT_LINES.some(l => (c.id === l.breaker || c.id === l.cable) && shaftGenSupplies(state, l));

export type VoltageTier = 'hv' | 'lv' | 'consumer' | 'emergency';
/** Which distribution system a cable belongs to. */
export function voltageTier(c: Connection): VoltageTier {
  if (c.to === 'eBus' || c.from === 'eBus' || c.from === 'txEm') return 'emergency';
  if (/^(txCon|consumer)/.test(c.from)) return 'consumer';
  if (/^(lvBus|mcc|reefer)/.test(c.from) || (c.from.startsWith('tx') && !c.from.startsWith('txCon'))) return 'lv';
  return 'hv';
}
