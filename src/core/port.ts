// What stands on the quay when the ship is in port, in the words the details panel uses.
// The port is Long Beach, California: a 60 Hz network, with 12 kV brought to the container terminal and 6.6 kV at the ship.
export type PortId = 'portGrid' | 'portSub' | 'quaySocket' | 'shoreCables' | 'craneSupply' | 'quayDrain';
export interface PortItem { id: PortId; name: string; where: string; purpose: string; how: string; type: string }

export const PORT_ITEMS: PortItem[] = [
  { id: 'portGrid', name: 'Port grid cable', where: 'Under the terminal', type: '12 kV, 60 Hz', purpose: 'Brings power from the city network to the port.', how: 'The cable lies in the ground, where trucks and cranes cannot damage it. A high voltage keeps the current, and so the cable, small.' },
  { id: 'portSub', name: 'Port substation', where: 'Behind the quay', type: '12 kV to 6.6 kV, 60 Hz', purpose: 'Takes the port supply in and lowers its voltage to the 6.6 kV of the ship.', how: 'Breakers in the front row protect the port network. The transformer behind them lowers the voltage, and also keeps the ship’s earthing separate from the port’s. Long Beach runs at 60 Hz, the same as the ship. A port with a 50 Hz network also needs a frequency converter here.' },
  { id: 'quaySocket', name: 'Quay socket', where: 'In a pit at the quay edge', type: '6.6 kV, two sockets', purpose: 'The point where the ship plugs in.', how: 'The sockets stay dead until both plugs are locked in. Small pilot wires in each plug prove this, and cut the power at once if a plug comes loose.' },
  { id: 'shoreCables', name: 'Shore cables', where: 'From the quay to the port deck', type: '6.6 kV, two flexible cables', purpose: 'Carry the shore supply up the ship’s side to its connection box.', how: 'The ship brings its own cables on a reel. The crew leaves some slack, because the ship rises and falls with the tide and with its cargo.' },
  { id: 'craneSupply', name: 'Crane power', where: 'In a duct along the crane rail', type: '6.6 kV', purpose: 'Feeds the quay cranes from the port substation.', how: 'A crane has a cable reel of its own, which winds the cable in and out as the crane rolls along the quay.' },
  { id: 'quayDrain', name: 'Drainage', where: 'Under the quay', type: 'Storm water', purpose: 'Takes rain off the quay and lets it out through the quay wall.', how: 'Water falls through gratings into the main pipe. The pipe slopes gently to the outlets, so it needs no pump.' }
];
export const portById = Object.fromEntries(PORT_ITEMS.map((p) => [p.id, p])) as Record<string, PortItem | undefined>;
/** The shore supply from its start to the ship's main board. The last two are machines on the ship. */
export const SHORE_PATH = ['portGrid', 'portSub', 'quaySocket', 'shoreCables', 'shore', 'busA'];
