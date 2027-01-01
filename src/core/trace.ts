// Where the power of a machine comes from and where it goes: the way through the boards, cable by cable.
import { byId, connections, connectionState, equipment, flowsBackwards, type Connection, type SimState } from './network';

const TIE_IDS = new Set(['tie', 'lvTie', 'consumerTie']);
const BUS_IDS = new Set(equipment.filter((e) => ['bus', 'emergency-bus', 'reefer'].includes(e.kind)).map((e) => e.id));

/** The supply of a machine or cable, up to the generators that feed it now, and what it feeds itself. */
export function focusedCircuit(selection: string, state: SimState, live: Set<string>): { edges: Set<string>; nodes: Set<string>; steps: string[][]; feeds: string[] } {
  const edges = new Set<string>(), nodes = new Set<string>(), steps: string[][] = [], feeds: string[] = [];
  if (!selection) return { edges, nodes, steps, feeds };
  // A shaft generator sends its power back through the cables that turn it as a motor
  const back = (c: Connection) => flowsBackwards(c, state), source = (c: Connection) => back(c) ? c.to : c.from, user = (c: Connection) => back(c) ? c.from : c.to;
  const selConn = connections.find((c) => c.id === selection), startNodes = selConn ? [selConn.from, selConn.to] : [selection];
  if (selConn) edges.add(selConn.id);
  for (const n of startNodes) nodes.add(n);

  // Back towards the sources. Each step holds what lies equally far from the machine.
  const visited = new Set<string>(startNodes); let level = [...startNodes];
  while (level.length) {
    const next: string[] = [], reach = (id: string) => { nodes.add(id); if (!visited.has(id)) { visited.add(id); next.push(id); } };
    for (const curr of level) {
      const incoming = connections.filter((c) => user(c) === curr && !TIE_IDS.has(c.id)), liveIncoming = incoming.filter((c) => connectionState(c, state, live) === 'live');
      let fedDirectly = false;
      for (const c of liveIncoming.length ? liveIncoming : incoming) {
        const on = connectionState(c, state, live) === 'live'; if (!on && live.has(curr)) continue;
        edges.add(c.id); reach(source(c)); if (on) fedDirectly = true;
      }
      // Cross a bus-tie only if this bus is not already fed on its own side
      if (!fedDirectly) for (const t of connections) if (TIE_IDS.has(t.id) && (t.from === curr || t.to === curr) && connectionState(t, state, live) === 'live') { edges.add(t.id); reach(t.from === curr ? t.to : t.from); }
    }
    // Of what lies equally far away, first what is fed by something else, so that it follows its own source in the list
    const fed = (id: string) => connections.some((c) => user(c) === id && !TIE_IDS.has(c.id) && connectionState(c, state, live) === 'live');
    if (next.length) steps.unshift([...next].sort((a, b) => Number(fed(b)) - Number(fed(a)))); level = next;
  }

  if (BUS_IDS.has(selection)) {
    // For a switchboard: its outgoing cables and its bus-tie
    for (const c of connections) if (c.from === selection || (TIE_IDS.has(c.id) && c.to === selection)) { edges.add(c.id); nodes.add(c.from); nodes.add(c.to); if (source(c) === selection && !TIE_IDS.has(c.id)) feeds.push(c.to); }
  } else {
    const queue = selConn ? [selConn.to] : [selection], seen = new Set<string>(queue);
    while (queue.length) {
      const curr = queue.shift()!;
      for (const c of connections) if (source(c) === curr && !TIE_IDS.has(c.id)) { const to = user(c); edges.add(c.id); nodes.add(to); if (!feeds.includes(to)) feeds.push(to); if (!BUS_IDS.has(to) && !seen.has(to)) { seen.add(to); queue.push(to); } }
    }
  }
  return { edges, nodes, steps, feeds };
}
/** Whether a machine has cables at all. */
export const hasPower = (id: string) => !!byId[id] && connections.some((c) => c.from === id || c.to === id);
