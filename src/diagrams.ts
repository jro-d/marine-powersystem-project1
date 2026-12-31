// Piping diagrams: the same pipes and machines as on the ship, drawn flat. Every symbol leads to the real thing. A pipe moves
// while one of the machines in its `data-flow` runs. Styles are in style.css under "Piping diagrams".
import { go } from './drawing-kit';
import { nameOf } from './core/groups';
import { tankById } from './core/tanks';
import { deviceById } from './core/instruments';

export type FluidId = 'lube' | 'water' | 'fuel' | 'bilge';
interface Diagram { id: FluidId; name: string; about: string; members: string[]; svg: () => string }

const label = (id: string) => tankById[id]?.name ?? deviceById[id]?.name ?? nameOf(id);
const text = (x: number, y: number, t: string, anchor = 'middle') => t.split('/').map((l, i) => `<text x="${x}" y="${y + i * 11}" text-anchor="${anchor}">${l}</text>`).join('');
const pipe = (flow: string, d: string) => `<path class="pipe" d="${d}"/><path class="stream" data-flow="${flow}" d="${d}"/>`;
const sym = (id: string, body: string) => go(id, label(id), body);
const tank = (id: string, x: number, y: number, w: number, h: number, t: string) => sym(id, `<rect class="vessel" x="${x}" y="${y}" width="${w}" height="${h}" rx="3"/>${text(x + w / 2, y + h / 2 + 4 - (t.split('/').length - 1) * 5.5, t)}`);
const machine = (id: string, x: number, y: number, w: number, h: number, t: string) => sym(id, `<rect class="machine" x="${x}" y="${y}" width="${w}" height="${h}"/>${text(x + w / 2, y + h / 2 + 4 - (t.split('/').length - 1) * 5.5, t)}`);
/** A circle with a triangle that points the way of the flow. */
const pump = (id: string, x: number, y: number, t: string, below = 24) => sym(id, `<circle class="pump" data-run="${id}" cx="${x}" cy="${y}" r="12"/><path class="blade" d="M${x - 6} ${y - 8}L${x + 9} ${y}L${x - 6} ${y + 8}Z"/>${text(x, y + below, t)}`);
const meter = (id: string, x: number, y: number, stem: string) => `<path class="stem" d="${stem}"/>${sym(id, `<circle class="meter" cx="${x}" cy="${y}" r="12"/><text class="tag" x="${x}" y="${y + 3}" text-anchor="middle">${id.split('-')[0]}</text>`)}`;
const valve = (id: string, x: number, y: number) => sym(id, `<path class="valve" d="M${x - 10} ${y - 7}V${y + 7}L${x + 10} ${y - 7}V${y + 7}Z"/><path class="stem" d="M${x} ${y}V${y - 13}M${x - 6} ${y - 13}H${x + 6}"/>`);
const still = (x: number, y: number, w: number, h: number, t: string) => `<rect class="other" x="${x}" y="${y}" width="${w}" height="${h}"/>${text(x + w / 2, y + h / 2 + 4 - (t.split('/').length - 1) * 5.5, t)}`;

export const DIAGRAMS: Diagram[] = [
  { id: 'lube', name: 'Lubricating oil', about: 'The oil runs in a circle: out of the sump, through a pump to the bearings, and back down.', members: ['lubePump1', 'lubePump2', 'mainEngine', 'mainEngine2', 'loSumpP', 'loSumpS', 'loStorage', 'purifier', 'PI-101', 'PT-101', 'PT-102'], svg: () =>
    pipe('lubePump1,lubePump2', 'M74 62H92V88M74 146H92V120M92 88V120M92 88H128M92 120H128') + pipe('lubePump1', 'M128 88H176') + pipe('lubePump2', 'M128 120H176') + pipe('lubePump1,lubePump2', 'M176 88V120M176 88V56H262M176 120V152H262') + pipe('mainEngine', 'M294 36V18H44V46') + pipe('mainEngine2', 'M294 172V190H44V162') + pipe('', 'M12 104H56V78M56 104V130')
    + tank('loSumpP', 14, 46, 60, 32, 'Sump/port') + tank('loSumpS', 14, 130, 60, 32, 'Sump/starboard') + tank('loStorage', 2, 90, 46, 28, 'Storage') + pump('lubePump1', 134, 88, 'Pump 1', -18) + pump('lubePump2', 134, 120, 'Pump 2') + meter('PT-101', 214, 32, 'M214 56V44') + meter('PT-102', 214, 176, 'M214 152V164') + machine('mainEngine', 262, 36, 64, 40, 'Main engine/port') + machine('mainEngine2', 262, 132, 64, 40, 'Main engine/starboard') },
  { id: 'water', name: 'Cooling water', about: 'Fresh water cools the engines. Sea water cools the fresh water, and never enters the engines.', members: ['cooling1', 'cooling2', 'fwPump1', 'fwPump2', 'FT-411', 'PT-121', 'TT-201', 'TT-202', 'TCV-231', 'mainEngine', 'mainEngine2'], svg: () =>
    pipe('cooling1', 'M46 153H100V134H144') + pipe('cooling2', 'M46 153H100V172H144') + pipe('cooling1,cooling2', 'M144 134H190V153M144 172H190V153M190 153H234V112') + pipe('cooling1,cooling2', 'M250 112V153H300')
    + pipe('fwPump1,fwPump2', 'M234 92V70H200M200 70V48H156M200 70V86H156') + pipe('fwPump1', 'M156 48H112V70') + pipe('fwPump2', 'M156 86H112V70') + pipe('fwPump1,fwPump2', 'M112 70H78') + pipe('mainEngine,mainEngine2', 'M44 50V20H258V92') + pipe('mainEngine,mainEngine2', 'M214 20V70')
    + still(2, 141, 44, 24, 'Sea inlet') + still(300, 141, 28, 24, 'Out') + still(222, 92, 60, 20, 'Cooler') + pump('cooling1', 144, 134, 'Sea pump 1', 22) + pump('cooling2', 144, 172, 'Sea pump 2') + pump('fwPump1', 156, 48, 'Fresh pump 1', -16).replace('class="blade" d="M150 40L165 48L150 56Z"', 'class="blade" d="M162 40L147 48L162 56Z"') + pump('fwPump2', 156, 86, 'Fresh pump 2').replace('class="blade" d="M150 78L165 86L150 94Z"', 'class="blade" d="M162 78L147 86L162 94Z"')
    + machine('mainEngine', 8, 50, 70, 20, 'Engine, port') + machine('mainEngine2', 8, 70, 70, 20, 'Engine, starb.') + meter('FT-411', 74, 126, 'M74 153V138') + meter('PT-121', 95, 100, 'M95 70V88') + meter('TT-201', 90, 42, 'M90 20V30') + valve('TCV-231', 214, 20) },
  { id: 'fuel', name: 'Fuel oil', about: 'Fuel rests in the settling tank, is cleaned by the purifiers, and waits in the service tank until it is burnt.', members: ['foSettling', 'foService', 'doService', 'fo1P', 'fo1S', 'fo2P', 'fo2S', 'fo3P', 'fo3S', 'fo4P', 'fo4S', 'purifier', 'fuelPump', 'mainEngine', 'mainEngine2', 'boiler', 'LT-301', 'LT-302', 'LT-303', 'FT-401', 'PDT-111'], svg: () =>
    pipe('purifier', 'M58 60H78M138 60H170M194 60H226') + pipe('fuelPump', 'M256 84V130H222') + pipe('', 'M298 84V130H256') + pipe('fuelPump', 'M222 130H186M162 130H82M126 130V166H82')
    + tank('fo1P', 2, 42, 56, 40, 'Storage/tanks') + tank('foSettling', 78, 42, 60, 40, 'Settling/tank') + sym('purifier', `<circle class="pump" data-run="purifier" cx="182" cy="60" r="12"/><path class="blade" d="M174 56H190L182 70Z"/>${text(182, 86, 'Purifiers')}`) + tank('foService', 226, 42, 54, 42, 'Service/tank') + tank('doService', 284, 42, 44, 42, 'Diesel/tank')
    + meter('LT-302', 108, 18, 'M108 42V30') + meter('LT-301', 250, 18, 'M250 42V30') + meter('LT-303', 306, 18, 'M306 42V30') + meter('FT-401', 222, 130, 'M222 130V130') + pump('fuelPump', 174, 130, 'Fuel pump').replace('class="blade" d="M168 122L183 130L168 138Z"', 'class="blade" d="M180 122L165 130L180 138Z"') + meter('PDT-111', 142, 108, 'M142 130V120') + machine('mainEngine', 8, 116, 74, 28, 'Main engines') + machine('boiler', 8, 154, 74, 24, 'Boiler') },
  { id: 'bilge', name: 'Bilge and ballast', about: 'The bilge pump collects dirty water for cleaning. The ballast pump moves clean sea water to keep the ship level. The two must never mix.', members: ['bilge', 'ballast', 'bilgeWell', 'bilgeHolding', 'wbt7P', 'wbt7S', 'LS-321', 'LT-311', 'LT-312', 'ST-6', 'ST-7'], svg: () =>
    pipe('bilge', 'M72 52H132M156 52H214') + pipe('', 'M284 52H300V76') + pipe('ballast', 'M50 144H132M156 144H214V122H248M214 144V166H248')
    + tank('bilgeWell', 8, 36, 64, 32, 'Bilge/well') + pump('bilge', 144, 52, 'Bilge pump') + tank('bilgeHolding', 214, 36, 70, 32, 'Holding/tank') + still(268, 76, 60, 20, 'Cleaner') + meter('LS-321', 40, 16, 'M40 36V28') + still(6, 132, 44, 24, 'Sea inlet') + pump('ballast', 144, 144, 'Ballast pump') + tank('wbt7P', 248, 108, 80, 28, 'Ballast 7, port') + tank('wbt7S', 248, 152, 80, 28, 'Ballast 7, starb.') + meter('LT-311', 230, 98, 'M242 100L252 108') }
];
export const diagramsOf = (id: string) => DIAGRAMS.filter((d) => d.members.includes(id));
/** The drawing with its heading. `here` is marked. */
export function diagramHtml(d: Diagram, here = '') {
  const svg = d.svg(); return `<figure class="device-figure"><svg class="pipe-diagram" data-fluid="${d.id}" viewBox="0 0 330 198" role="group" aria-label="Piping diagram: ${d.name.toLowerCase()}">${here ? svg.replaceAll(`class="tap" data-go="${here}"`, `class="tap here" data-go="${here}"`) : svg}</svg><figcaption>${d.about} Click a symbol to see it on the ship.</figcaption></figure>`;
}
export function updateDiagrams(root: ParentNode, live: Set<string>) {
  root.querySelectorAll<SVGElement>('.pipe-diagram [data-flow]').forEach((p) => p.classList.toggle('moves', p.dataset.flow!.split(',').some((id) => live.has(id))));
  root.querySelectorAll<SVGElement>('.pipe-diagram [data-run]').forEach((p) => p.classList.toggle('runs', live.has(p.dataset.run!)));
}
