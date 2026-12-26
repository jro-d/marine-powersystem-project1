// The single-line diagram drawn as the nine groups, with the power lines between them.
import { connectionState, edgeById, voltageTier, type SimState } from './core/network';
import { GROUPS, type GroupId, type ModeId, modeById } from './core/groups';

const W = 380, H = 138;
const AT: Record<GroupId, [x: number, y: number, w?: number]> = {
  generation: [650, 190], propulsion: [1390, 190], boards: [1020, 470, 1200],
  reefers: [202, 750], services: [611, 750], pumps: [1020, 750], accommodation: [1429, 750], emergency: [1838, 750], navigation: [1634, 990]
};
/** From, to, the circuits it stands for, and where it runs. Straight down unless points are given. */
const LINKS: [GroupId, GroupId, string[], [number, number][]?][] = [
  ['generation', 'boards', ['gb1', 'gb2', 'gb3', 'gb4', 'bessBreaker', 'shoreBreaker'], [[650, 259], [650, 401]]],
  ['boards', 'propulsion', ['propFeed', 'prop2Feed', 'bowFeed', 'bow2Feed'], [[1390, 401], [1390, 259]]],
  ['boards', 'reefers', ['reeferAFeed', 'reeferBFeed', 'reeferCFeed', 'reeferDFeed'], [[470, 539], [470, 610], [202, 610], [202, 681]]],
  ['boards', 'services', ['mcc1Feed', 'mcc2Feed'], [[611, 539], [611, 681]]],
  ['boards', 'pumps', ['fire1Feed', 'fire2Feed', 'steer1Feed', 'ballastFeed', 'bilgeFeed'], [[1020, 539], [1020, 681]]],
  ['boards', 'accommodation', ['conAAcb', 'conBAcb', 'galley440Feed'], [[1429, 539], [1429, 681]]],
  ['boards', 'emergency', ['esbTieFeed'], [[1570, 539], [1570, 610], [1838, 610], [1838, 681]]],
  ['accommodation', 'navigation', ['navFeed'], [[1500, 819], [1500, 870], [1560, 870], [1560, 921]]],
  ['emergency', 'navigation', ['navEmFeed'], [[1764, 819], [1764, 870], [1704, 870], [1704, 921]]]
];

/** `intoBoards`: the shaft generators are feeding the switchboards, so that line flows the other way. */
export function overviewSvg(state: SimState, live: Set<string>, mode: ModeId | null, intoBoards: boolean): string {
  const links = LINKS.map(([, to, circuits, points]) => {
    const on = circuits.some((id) => connectionState(edgeById[id], state, live) === 'live'), tier = to === 'emergency' ? 'lv' : voltageTier(edgeById[circuits[0]]);
    const d = 'M ' + (to === 'propulsion' && intoBoards ? [...points!].reverse() : points!).map((p) => p.join(' ')).join(' L ');
    return `<g class="diagram-path ${tier} ${on ? 'live' : 'dead'}"><path class="power-line-base" d="${d}" />${on ? `<path class="power-flow-anim" d="${d}" />` : ''}</g>`;
  }).join('');
  const boxes = GROUPS.map((g) => {
    const [x, y, w = W] = AT[g.id], { text, tone } = g.status(state, live), quiet = mode && !modeById[mode].groups.includes(g.id);
    return `<g class="overview-group ${quiet ? 'quiet' : ''}" data-open-group="${g.id}" data-tone="${tone}" tabindex="0" role="button" aria-label="Open the diagram of ${g.name}. ${text}">
      <rect x="${x - w / 2}" y="${y - H / 2}" width="${w}" height="${H}" rx="6" /><rect class="overview-tone" x="${x - w / 2 + 20}" y="${y - 42}" width="17" height="17" rx="2" />
      <text class="overview-name" x="${x - w / 2 + 48}" y="${y - 25}">${g.name}</text>
      <foreignObject x="${x - w / 2 + 18}" y="${y - 6}" width="${w - 30}" height="62"><div xmlns="http://www.w3.org/1999/xhtml" class="overview-status" data-live="group:${g.id}">${text}</div></foreignObject>
    </g>`;
  }).join('');
  return links + boxes;
}
