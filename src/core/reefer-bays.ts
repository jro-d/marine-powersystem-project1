// The refrigerated containers on deck and the four lashing bridges beside them: where the floors, the sockets and the ladders are, and which
// containers are connected. Metres from the stern, the keel and the centre line. The ladders and floors (twin-island/reefer-bridge.ts) and the
// power connections (twin-island/reefer-power.ts) both start from here.

/** Middle of each bridge, and the bay just ahead of it whose machinery looks at the bridge. The bays and the bridges are all alike. */
export const REEFER_BRIDGES = [{ x: 229.5, bay: 12 }, { x: 244.1, bay: 13 }, { x: 291.7, bay: 14 }, { x: 306.3, bay: 15 }] as const;
/** Heights of the floors (upper side). Containers of tier 0, 1 and 2 stand at the height of the first three; the fourth is for lashing only. */
export const REEFER_FLOORS = [35.5, 38.1, 40.7, 43.3] as const;
/** Across the ship, from the middle; and along it, from the middle of a bridge. Somebody walks between `way[0]` and `way[1]`. Posts and the after rail
 * stand abaft that, the sockets ahead of it. Ladders and their openings lie in the after half of the way. */
export const REEFER_BRIDGE = { half: 30.24, floor: [-0.95, 0.95], way: [-0.7, 0.6], posts: -0.82, sockets: 0.72, rail: 0.92, post: 5.04 } as const;
/** The after end of the containers, ahead of the middle of their bridge. */
export const REEFER_END = 1.135;
export const REEFER_ROWS = 24, REEFER_TIERS = 3;
/** Middle of a row, numbered from port. */
export const reeferRow = (row: number) => (row - 11.5) * 2.52;
export interface ReeferSlot { bridge: number; bay: number; row: number; tier: number }
/** Each container has a socket of its own: on the forward side of the bridge, where somebody on the floor of that tier can reach it. */
export const socketAt = ({ bridge, row, tier }: ReeferSlot): [x: number, y: number, z: number] => [REEFER_BRIDGES[bridge].x + REEFER_BRIDGE.sockets, REEFER_FLOORS[tier] + 1.2, reeferRow(row) + 0.55];
/** The four containers that are machines of the simulator: always connected. */
export const isReeferMachine = ({ bay, row, tier }: ReeferSlot) => tier === 0 && (bay === 13 || bay === 14) && (row === 0 || row === 23);
/** About two of three are connected; the others stand with the plug stowed and the switch off. */
export const plugged = (slot: ReeferSlot) => isReeferMachine(slot) || ((slot.row * 7 + slot.tier * 5 + slot.bay * 3 + (slot.row * slot.tier) % 4) % 9) < 6;
export const REEFER_SLOTS: ReeferSlot[] = REEFER_BRIDGES.flatMap(({ bay }, bridge) => Array.from({ length: REEFER_TIERS * REEFER_ROWS }, (_, i) => ({ bridge, bay, row: i % REEFER_ROWS, tier: Math.floor(i / REEFER_ROWS) })));
