// Everything on the ship that the search finds, besides the models that can be taken apart.
import type { Findable } from './find';
import { equipment } from './network';
import { nameOf } from './groups';
import { CONTENTS, TANKS } from './tanks';
import { DEVICES } from './instruments';
import { BRIDGE } from './bridge';
import { SAFETY } from './safety';
import { EXHIBITS } from './hv';
import { LEVELS, ROOMS } from './rooms';

/** `place` says where it is, in a few words. */
export interface ShipThing extends Findable { place: string }
const levels = Object.fromEntries(LEVELS.map((l) => [l.id, l.name]));
export const SHIP_THINGS: ShipThing[] = [
  ...equipment.map((e) => ({ id: e.id, name: nameOf(e.id), also: `${e.name} ${e.model ?? ''}`, place: e.zone })),
  ...TANKS.map((t) => ({ id: t.id, name: t.name, also: `${CONTENTS[t.contents].label} tank`, place: `Tank, ${CONTENTS[t.contents].label.toLowerCase()}` })),
  ...DEVICES.map((d) => ({ id: d.id, name: d.name, also: `${d.id} ${d.kind.replace(/_/g, ' ')}`, place: `${d.id}, ${d.where.charAt(0).toLowerCase()}${d.where.slice(1)}` })),
  ...BRIDGE.map((d) => ({ id: d.id, name: d.name, also: d.short, place: d.where })),
  ...SAFETY.map((s) => ({ id: s.id, name: s.name, also: s.short, place: s.where })),
  ...EXHIBITS.map((x) => ({ id: x.id, name: x.name, also: x.short, place: x.where })),
  ...ROOMS.map((r) => ({ id: r.id, name: r.name, about: r.about, place: `Room, ${(levels[r.level] ?? 'on board').toLowerCase()}` })),
  ...Array.from({ length: 9 }, (_, i) => ({ id: `hold-${i + 1}`, name: `Cargo hold ${i + 1}`, also: 'container hatch cover', place: 'Cargo holds' }))
];
