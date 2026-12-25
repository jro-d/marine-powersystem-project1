// Which detailed model stands for each piece of equipment. The vessel view uses the light version (public/models/ship),
// the equipment viewer the full one (public/models/equipment). Both are built by scripts/blender/equipment/build.py.
import { byId, edgeById } from '../core/network';
import { connectionTier } from './cables';
import SHIP_MODELS from './ship-models.json';

export type ModelId = keyof typeof SHIP_MODELS;

const BY_ID: Record<string, ModelId> = {
  eg: 'emergency_generator', shore: 'shore_connection', bess: 'battery_container', busA: 'hv_switchboard', busB: 'hv_switchboard',
  lvBusA: 'lv_switchboard', lvBusB: 'lv_switchboard', mcc1: 'motor_control_centre', mcc2: 'motor_control_centre', eBus: 'emergency_switchboard',
  consumerA: 'distribution_board', consumerB: 'distribution_board', galley440: 'distribution_board',
  fire1: 'fire_pump', fire2: 'fire_pump', eFire: 'fire_pump', steer1: 'steering_gear', eSteer: 'steering_gear', ballast: 'ballast_pump', bilge: 'bilge_pump',
  cooling1: 'cooling_pump', cooling2: 'cooling_pump', fwPump1: 'cooling_pump', fwPump2: 'cooling_pump', lubePump1: 'lube_oil_pump', lubePump2: 'lube_oil_pump',
  fuelPump: 'fuel_pump', purifier: 'purifier', airCompressor: 'air_compressor', hvac: 'chiller', boiler: 'boiler', ventFan: 'engine_room_fan',
  nav: 'navigation_console', lightsA: 'led_light', eLights: 'led_light', eRadio: 'battery_24v'
};
const BY_KIND: Record<string, ModelId> = {
  engine: 'main_engine', generator: 'diesel_generator', motor: 'shaft_generator', propeller: 'propeller', thruster: 'bow_thruster', transformer: 'transformer',
  drive: 'frequency_converter', reefer: 'reefer_board', 'reefer-container': 'reefer_container'
};

/** The model of a piece of equipment. The small galley appliances have none. */
export const modelOf = (id: string): ModelId | undefined => BY_ID[id] ?? BY_KIND[byId[id]?.kind ?? ''];

/** The model to open for a selection. A 6.6 kV breaker opens its switchboard; other connections open what they feed. */
export function modelForSelection(id: string): ModelId | undefined {
  const edge = edgeById[id];
  if (!edge) return modelOf(id);
  return edge.breaker && connectionTier(edge) === 'hv' ? 'hv_switchboard' : modelOf(edge.to);
}
