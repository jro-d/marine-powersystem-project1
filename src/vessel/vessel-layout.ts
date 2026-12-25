import GA from './general-arrangement.json';

/** Where everything stands on the ship, in scene units of four metres.
 * Coordinates: X = stern to bow (0 amidships), Y = height (0 at the waterline), Z = port to starboard.
 *
 * Positions, decks, bulkheads, cargo bays and equipment slots come from general-arrangement.json, which the hull
 * builder (twin-island/ship.ts) reads as well. Equipment sizes there are real metres. Edit that file, not the constants here.
 */
export interface VesselPlacement {
  position: [number, number, number]; // Centre in plan, bottom of equipment in height.
  size: [number, number, number]; // Length, height and width of the real machine, before rotation.
  sections: number; // The model is repeated this many times along its length.
  rotation?: number;
  // 'house' is the forward island, 'casing' the aft one; 'cargo' equipment is a container inside a bay's stack.
  space: 'hull' | 'house' | 'casing' | 'deck' | 'external' | 'cargo';
}

/** The general-arrangement spec shared with the hull builder. */
export const GENERAL_ARRANGEMENT = GA;

/** Reference heights and the accommodation envelope. The shell itself is `shell` in twin-island/ship.ts. */
export const SHIP = {
  mainDeck: GA.hull.mainDeck,
  keel: GA.hull.keel,
  waterline: GA.hull.waterline,
  house: { minX: GA.house.minX, maxX: GA.house.maxX, halfWidth: GA.house.halfWidth, roof: GA.house.roofLimit }
};

export const CARGO = GA.cargo;

type SpecEquipment = { position: number[]; sizeM: number[]; sections?: number; rotationDeg?: number; space: string };

export const vesselLayout: Record<string, VesselPlacement> = Object.fromEntries(
  Object.entries(GA.equipment as Record<string, SpecEquipment>).map(([id, e]) => {
    const placement: VesselPlacement = {
      position: [e.position[0], e.position[1], e.position[2]],
      size: e.sizeM.map((m) => m / GA.hull.metresPerUnit) as [number, number, number],
      sections: e.sections ?? 1,
      space: e.space as VesselPlacement['space']
    };
    if (e.rotationDeg !== undefined) placement.rotation = e.rotationDeg * Math.PI / 180;
    return [id, placement];
  })
);

// ============================================================================
// PHASE 3: SOLAS BLACKOUT RECOVERY 5-STAGE SEQUENTIAL WATERFALL
// ============================================================================
export interface SolasWaterfallStage {
  stageNumber: 1 | 2 | 3 | 4 | 5;
  id: string;
  timeWindowLabel: string;
  startSec: number;
  endSec: number;
  shortTitle: string;
  description: string;
  sourcesToStart: string[];
  breakersToClose: string[];
}

export interface SolasWaterfallStatus {
  active: boolean;
  completed: boolean;
  elapsedSec: number;
  totalDurationSec: number;
  progressPercent: number;
  currentStageIndex: number; // 0..4 (-1 when inactive)
  currentStage: SolasWaterfallStage | null;
  timeScale: number; // Default 2.5x so users can observe the 50s SOLAS sequence smoothly, or toggle 1x/5x
}

/**
 * All main 6.6 kV and 440 V load feeder breakers that must open upon blackout
 * so loads NEVER energize simultaneously upon main breaker closure.
 */
export const MAIN_BLACKOUT_SHED_BREAKERS: string[] = [
  'propFeed', 'prop2Feed', 'bowFeed', 'bow2Feed',
  'reeferAFeed', 'reeferBFeed', 'reeferCFeed', 'reeferDFeed',
  'txAFeed', 'txAOut', 'txBFeed', 'txBOut',
  'mcc1Feed', 'cooling1Feed', 'lubePump1Feed', 'fwPump1Feed', 'purifierFeed', 'airCompFeed', 'hvacFeed',
  'mcc2Feed', 'cooling2Feed', 'lubePump2Feed', 'fwPump2Feed', 'fuelPumpFeed', 'boilerFeed', 'ventFanFeed',
  'steer1Feed', 'fire1Feed', 'fire2Feed', 'ballastFeed', 'bilgeFeed', 'galley440Feed',
  'conAAcb', 'conBAcb', 'navFeed', 'lightAFeed', 'galleySmallFeed'
];

export const SOLAS_WATERFALL_STAGES: SolasWaterfallStage[] = [
  {
    stageNumber: 1,
    id: 'stage-1-esb',
    timeWindowLabel: 'T = 0s – 10s',
    startSec: 0,
    endSec: 10,
    shortTitle: 'ESB & Emergency DG',
    description: 'The 24 V battery holds the bridge and radios without a break. The emergency generator starts and feeds the ESB: steering unit 2, emergency lighting, bridge and radios.',
    sourcesToStart: ['eg'],
    breakersToClose: ['egBreaker', 'txEmFeed', 'navEmFeed', 'eSteerFeed', 'eLightFeed', 'eRadioFeed']
  },
  {
    stageNumber: 2,
    id: 'stage-2-aux1',
    timeWindowLabel: 'T = 10s – 20s',
    startSec: 10,
    endSec: 20,
    shortTitle: 'Main DGs & cooling, oil, fuel',
    description: 'DG 1 and DG 2 feed the 6.6 kV board and both main transformers. MCC 1 and MCC 2 restart seawater, fresh water, lube oil and fuel pumps, and steering unit 1.',
    sourcesToStart: ['dg1', 'dg2'],
    breakersToClose: ['gb1', 'gb2', 'tie', 'txAFeed', 'txAOut', 'txBFeed', 'txBOut', 'mcc1Feed', 'mcc2Feed', 'steer1Feed',
      'lubePump1Feed', 'fwPump1Feed', 'fuelPumpFeed', 'cooling1Feed', 'cooling2Feed']
  },
  {
    stageNumber: 3,
    id: 'stage-3-aux2',
    timeWindowLabel: 'T = 20s – 30s',
    startSec: 20,
    endSec: 30,
    shortTitle: 'Control & Domestic',
    description: 'The control transformers, 220 V boards, bridge supply, lighting and small appliances come back.',
    sourcesToStart: [],
    breakersToClose: ['conAAcb', 'conBAcb', 'consumerTie', 'navFeed', 'lightAFeed', 'galleySmallFeed']
  },
  {
    stageNumber: 4,
    id: 'stage-4-ess',
    timeWindowLabel: 'T = 30s – 45s',
    startSec: 30,
    endSec: 45,
    shortTitle: 'Engine room services',
    description: 'Engine room ventilation, purifiers and boiler restart, then both main engines turn their shafts again.',
    sourcesToStart: ['mainEngine', 'mainEngine2'],
    breakersToClose: ['ventFanFeed', 'purifierFeed', 'boilerFeed']
  },
  {
    stageNumber: 5,
    id: 'stage-5-heavy',
    timeWindowLabel: 'T > 45s',
    startSec: 45,
    endSec: 55,
    shortTitle: 'Reefers, hotel & shaft generators',
    description: 'The reefer substations, air conditioning and galley return. The shaft generators reconnect once the shafts are fast enough. Bow thrusters stay stopped.',
    sourcesToStart: [],
    breakersToClose: ['propFeed', 'prop2Feed', 'reeferAFeed', 'reeferBFeed', 'reeferCFeed', 'reeferDFeed', 'hvacFeed', 'galley440Feed']
  }
];

export function createInitialWaterfallStatus(): SolasWaterfallStatus {
  return {
    active: false,
    completed: false,
    elapsedSec: 0,
    totalDurationSec: 55,
    progressPercent: 0,
    currentStageIndex: -1,
    currentStage: null,
    timeScale: 2.5
  };
}

