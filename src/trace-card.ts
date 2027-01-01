// The card beside a traced thing: the way its power takes, from the generators to it, or what its pipes lead to.
import { focusedCircuit } from './core/trace';
import { connections, connectionState, type SimState } from './core/network';
import { nameOf } from './core/groups';
import { getEquipmentTier } from './vessel/scene';
import { SERVICES, type Service } from './vessel/pipe-work';
import { TIER_STYLE } from './vessel/cables';
import type { Ask } from './vessel/walk';
import type { TraceNode } from './vessel/trace';

export interface Traced { ask: Ask; place: string; side: 'power' | 'pipes'; sides: ('power' | 'pipes')[]; services: Service[]; nodes: TraceNode[]; /** Some of these pipes show their flow. */ flows: boolean }
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`), hex = (n: number) => `#${n.toString(16).padStart(6, '0')}`;

export function traceCard(t: Traced, state: SimState, live: Set<string>): string {
  const node = (id: string) => t.nodes.findIndex((n) => n.id === id), { ask } = t;
  const row = (k: number, name: string, color: string, note: string, here = false) => `<li${here ? ' class="here" aria-current="true"' : ''}><i style="background:${color}"></i><button type="button" data-trace-node="${k}">${esc(name)}</button>${note ? `<span>${note}</span>` : ''}</li>`;
  let body = '';
  if (t.side === 'power') {
    const id = ask.id!, { steps, feeds } = focusedCircuit(id, state, live);
    const machine = (m: string) => { const open = !live.has(m) && connections.some((c) => c.to === m && connectionState(c, state, live) === 'open'); return row(node(m), t.nodes[node(m)]?.name ?? nameOf(m), live.has(m) ? hex(TIER_STYLE[getEquipmentTier(m)].live) : '#8a979f', live.has(m) ? '' : open ? 'Breaker open' : 'No power', m === id && !ask.lamp); };
    const way = [...steps, [id]].flat().map(machine).join('') + (ask.lamp ? row(t.nodes.findIndex((n) => n.chosen), 'This lamp', live.has(id) ? '#ffb300' : '#8a979f', live.has(id) ? '' : id === 'eLights' ? 'On its battery' : 'Dark', true) : '');
    body = `<h3>${steps.length ? 'Power comes from' : 'The power starts here'}</h3><ol>${way}</ol>${feeds.length ? `<h3>Feeds</h3><ul>${feeds.map(machine).join('')}</ul>` : ''}`;
  } else {
    const all = t.nodes.map((n, k) => ({ n, k })).filter(({ n }) => !n.chosen), ends = all.filter(({ n }, i) => all.findIndex((e) => e.n.name === n.name) === i), same = (name: string) => { const c = all.filter((e) => e.n.name === name).length; return c > 1 ? `${c} of them` : ''; };
    body = `<h3>Carries</h3><ul class="kinds">${t.services.map((s) => `<li><i style="background:${SERVICES[s].color}"></i>${SERVICES[s].name}</li>`).join('')}</ul>${ends.length ? `<h3>Leads to</h3><ul>${ends.map(({ n, k }) => row(k, n.name, typeof n.mark === 'string' ? n.mark : '#8a979f', same(n.name))).join('')}</ul>` : ''}${t.flows ? '<p>White dashes move where something is flowing now.</p>' : ''}`;
  }
  return `<header><h2>${esc(ask.name)}</h2><p>${esc(t.place)}</p>${t.sides.length > 1 ? `<div role="group" aria-label="What to show">${t.sides.map((s) => `<button type="button" data-trace-side="${s}" aria-pressed="${s === t.side}">${s === 'power' ? 'Power' : 'Pipes'}</button>`).join('')}</div>` : ''}</header>
    <div class="trace-way">${body}</div>
    <footer>${ask.id ? '<button type="button" class="button" data-trace-details>Details</button>' : ''}<button type="button" class="button" data-trace-node="all">See all of it</button><button type="button" class="button button-primary" data-trace-back>Back to the walk <kbd>Esc</kbd></button></footer>`;
}
