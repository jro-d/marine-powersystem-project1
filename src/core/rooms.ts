// The rooms of the ship: where each one is, what stands in it and what it is for. Metres from the stern, the keel and the centre line.
// Drawn by src/vessel/rooms.ts. Every deck of the forward house has a corridor from side to side, with the stairs and the lift abaft it.
import type { P3 } from './instruments';

/** The eight decks of the house, the stores on the open deck, and the engine room. */
export type LevelId = '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | 'stores' | 'below';
/** What is open: one level, or `all` decks of the house with the forward wall taken off. */
export type OpenLevel = LevelId | 'all';
export type Floor = 'oak' | 'blue' | 'green' | 'grey' | 'tile' | 'red' | 'steel' | 'sand';
/** Wall that a piece stands against (aft, forward, port, starboard), or `c` for free on the floor. */
type Wall = 'a' | 'f' | 'p' | 's' | 'c';
/** Piece, wall, metres along the wall from its aft or port end, and height. For `c`: metres forward, metres to starboard, quarter turns. */
export type Put = [piece: string, wall: Wall, along: number, up?: number, turn?: number];
export interface Room {
  id: string; name: string; level: LevelId;
  /** Aft, forward, port and starboard side. */
  box: [number, number, number, number];
  floor: Floor;
  /** What it is for, in a sentence or two. */
  about: string;
  items: Put[];
  /** Side that the door is in, and metres along it. Rooms on a corridor have it there. */
  doors?: ['a' | 'f' | 'p' | 's', number][];
  /** The same cabin side by side this many times. */
  cabins?: number;
  /** Machines and models that are shown in this room, for the buttons beside its text. */
  models?: string[]; machines?: string[];
  /** Height of the floor, for rooms outside the house. */
  y?: number;
  /** Walls only as a low edge: a part of a larger space. */
  open?: boolean;
}

export const X = { aft: 270.1, corridorAft: 276.7, corridorFore: 278.2, fore: 284.9 } as const;
export const SIDE = 23.9;
/** The stairs, the passage to the deck and the lift, on every deck. */
export const CORE = { from: -1.2, passage: 0, stairs: 3.1, lift: 5.6 } as const;
export const DECK_HEIGHT = 4, floorOf = (level: LevelId) => level === 'stores' ? 33.2 : level === 'below' ? 22.1 : 33.2 + (Number(level) - 1) * DECK_HEIGHT;
/** Where the corridor of a deck begins. The emergency generator has the port end of the first deck to itself. */
export const corridorFrom = (level: LevelId) => level === '1' ? -11.9 : -SIDE;

const rooms: Room[] = [];
type Rest = Partial<Pick<Room, 'doors' | 'cabins' | 'models' | 'machines'>>;
const fore = (level: LevelId, id: string, name: string, z0: number, z1: number, floor: Floor, about: string, items: Put[], rest: Rest = {}) => rooms.push({ id: `r-${id}`, name, level, box: [X.corridorFore, X.fore, z0, z1], floor, about, items, doors: [['a', 1.2]], ...rest });
const aft = (level: LevelId, id: string, name: string, z0: number, z1: number, floor: Floor, about: string, items: Put[], rest: Rest = {}) => rooms.push({ id: `r-${id}`, name, level, box: [X.aft, X.corridorAft, z0, z1], floor, about, items, doors: [['f', 1.2]], ...rest });
const row = (piece: string, wall: Wall, from: number, step: number, n: number): Put[] => Array.from({ length: n }, (_, i) => [piece, wall, from + i * step]);

// Deck 8: the captain and the pilot
fore('8', 'guest', 'Reception room', -SIDE, -8.35, 'blue', 'Here the captain meets port officials, surveyors and other visitors.', [['officers_table', 'c', 3.4, 10.4, 0], ['settee', 'p', 3.4], ['coffee_table', 'c', 3.4, 1.7, 0], ['armchair', 'f', 3.4], ['tea_station', 'a', 8], ['plant', 'f', 14.6], ['plant', 'f', 0.7], ['bookshelf', 's', 4.4]]);
fore('8', 'pilot', 'Pilot’s cabin', -8.35, -4, 'blue', 'A cabin for the pilot, close to the bridge, for a long passage or a wait.', [], { cabins: 1 });
fore('8', 'captain-office', 'Captain’s office', -4, 4, 'oak', 'The captain signs the ship’s papers here and answers the company. The day room is next door.', [['office_desk', 'p', 4.2], ['bookshelf', 'p', 2.2], ['bookshelf', 'p', 0.95], ['meeting_table', 'c', 4.6, 5.3, 0], ['tv_unit', 'a', 5], ['plant', 'f', 0.8], ['plant', 'f', 7.3]], { doors: [['a', 2.6], ['s', 1.2]] });
fore('8', 'captain-day', 'Captain’s day room', 4, 14, 'sand', 'The captain’s own living room, big enough to receive guests.', [['settee', 'f', 5], ['coffee_table', 'c', 4.7, 5, 1], ['armchair', 'c', 2.6, 3.9, 1], ['armchair', 'c', 2.6, 6, 1], ['tv_unit', 'a', 5], ['bookshelf', 's', 3.2], ['bookshelf', 's', 4.5], ['sofa', 'p', 4.8], ['plant', 'f', 9.2], ['plant', 'f', 0.9], ['small_desk', 'f', 7.9]], { doors: [['a', 2.6], ['s', 1.2]] });
fore('8', 'captain-bed', 'Captain’s bedroom', 14, SIDE, 'sand', 'With its own bathroom, a few steps from the bridge at any hour.', [['double_bed', 's', 4.4], ['wet_unit', 'a', 7.9], ['wardrobe', 'a', 4.6], ['small_desk', 'f', 2.6], ['armchair', 'f', 5], ['plant', 'f', 0.8]]);
aft('8', 'spare-8', 'Spare cabins', -SIDE, -6, 'blue', 'For officers in training, or people from the company.', [], { cabins: 4 });
aft('8', 'electronics', 'Electronics room', -6, CORE.from, 'grey', 'Cabinets for the computer network, the announcements and the telephones, under the bridge and cooled day and night.', [['network_cabinet', 'a', 0.9], ['network_cabinet', 'a', 1.9], ['announcement_rack', 'a', 2.9]], { models: ['network_cabinet', 'announcement_rack', 'telephone_exchange'] });
aft('8', 'linen-8', 'Linen store', CORE.lift, 11.5, 'grey', 'Clean bedding and towels for the upper decks.', [['store_rack', 'a', 1.6], ['store_rack', 'a', 4], ['store_rack', 's', 3]]);
aft('8', 'air-8', 'Upper air handling room', 11.5, SIDE, 'steel', 'Cleans, cools or heats the air for the upper decks and sends it through ducts to every cabin.', [['air_handling_unit', 'c', 2.5, 4.4, 1], ['store_rack', 'a', 10]], { models: ['air_handling_unit'], machines: ['hvac'] });

// Deck 7: the chief officers
const suite = (id: string, who: string, port: boolean) => {
  const day: Put[] = [['office_desk', 'f', 6], ['settee', port ? 's' : 'p', 4.4], ['coffee_table', 'c', 4.4, port ? 6.8 : 1.7, 0], ['bookshelf', 'f', 3.9], ['tv_unit', port ? 'p' : 's', 4.3], ['plant', 'f', 0.8]], bed: Put[] = [['double_bed', 'f', 2.6], ['wet_unit', 'a', 6.2], ['wardrobe', 'a', 3.4]];
  const about = `Office and living room of the ${who}, with a bedroom behind it.`, name = `${who[0].toUpperCase()}${who.slice(1)}’s`;
  if (port) { fore('7', `${id}-bed`, `${name} bedroom`, -SIDE, -16.4, 'sand', 'With its own bathroom.', bed); fore('7', id, `${name} suite`, -16.4, -8, 'oak', about, day, { doors: [['a', 7.2], ['p', 1.2]] }); }
  else { fore('7', id, `${name} suite`, 8, 16.4, 'oak', about, day, { doors: [['a', 1.2], ['s', 1.2]] }); fore('7', `${id}-bed`, `${name} bedroom`, 16.4, SIDE, 'sand', 'With its own bathroom.', bed); }
};
suite('chief-officer', 'chief officer', true);
fore('7', 'meeting', 'Meeting room', -8, 8, 'blue', 'The daily meeting of deck, engine and galley takes place here.', [['meeting_table', 'c', 3.6, 6.4, 1], ['meeting_table', 'c', 3.6, 9.45, 1], ['tv_unit', 'p', 3.6], ['tea_station', 'a', 13], ['plant', 'f', 0.9], ['plant', 'f', 15.1], ['bookshelf', 's', 3.2], ['notice_board', 'a', 6]]);
suite('chief-engineer', 'chief engineer', false);
aft('7', 'engineers', 'Engineers’ office', -SIDE, -12, 'blue', 'Drawings, manuals and the maintenance plan for the whole ship.', [...row('office_desk', 'a', 1.8, 2.7, 3), ['bookshelf', 'p', 1.2], ['bookshelf', 'p', 2.5], ['bookshelf', 'p', 3.8], ['tea_station', 's', 2.6], ['notice_board', 'f', 6]]);
aft('7', 'linen-7', 'Linen store', -12, CORE.from, 'grey', 'Bedding and cleaning materials.', [...row('store_rack', 'a', 1.4, 2.4, 4), ['store_rack', 'p', 3]]);
aft('7', 'spare-7', 'Spare cabins', CORE.lift, SIDE, 'blue', 'For service engineers who sail with the ship for a while.', [], { cabins: 4 });

// Deck 6: officers
fore('6', 'eto', 'Electro-technical officer’s cabin', -SIDE, -19.555, 'blue', 'The officer who looks after every machine in this simulator that runs on electricity.', [], { cabins: 1 });
fore('6', 'officers', 'Officers’ cabins', -19.555, SIDE, 'blue', 'One each, with a bathroom, a bed, a sofa and a desk.', [], { cabins: 10 });
aft('6', 'lounge', 'Officers’ lounge', -SIDE, -10, 'sand', 'A quiet place after the watch.', [['settee', 'a', 3], ['settee', 'p', 3.4], ['coffee_table', 'c', 2, 3, 1], ['games_table', 'c', 2.6, 8.6, 1], ['tv_unit', 's', 3], ['bookshelf', 'a', 11.6], ['bookshelf', 'a', 12.9], ['tea_station', 'f', 8.6], ['plant', 'a', 0.8]]);
aft('6', 'linen-6', 'Linen store', -10, CORE.from, 'grey', 'Bedding and cleaning materials.', [...row('store_rack', 'a', 1.4, 2.4, 3), ['store_rack', 'p', 3]]);
aft('6', 'spare-6', 'Spare officers’ cabins', CORE.lift, SIDE, 'blue', 'For officers in training or on their way to another ship.', [], { cabins: 4 });

// Deck 5: crew
fore('5', 'crew', 'Crew cabins', -SIDE, SIDE, 'green', 'Each member of the crew has a cabin of their own, with a bathroom.', [], { cabins: 14 });
aft('5', 'crew-aft', 'Crew cabins, aft', -SIDE, CORE.from, 'green', 'The same cabin again, looking aft.', [], { cabins: 7 });
aft('5', 'luggage', 'Luggage store', CORE.lift, 12, 'grey', 'Suitcases stay here for the months on board.', [['store_rack', 'a', 1.6], ['store_rack', 'a', 4], ['store_rack', 's', 3]]);
aft('5', 'crew-day', 'Crew day room', 12, SIDE, 'sand', 'Close to the cabins, for a film or a call home.', [['settee', 'a', 3], ['coffee_table', 'c', 2, 3, 1], ['settee', 'a', 6.6], ['coffee_table', 'c', 2, 6.6, 1], ['tv_unit', 'f', 4.8], ['games_table', 'c', 3.4, 9.6, 1], ['plant', 'a', 11.2]]);

// Deck 4: crew, cadets and the laundry
fore('4', 'cadets', 'Cadets’ cabins', -SIDE, -10.243, 'green', 'Future officers live here during their months at sea.', [], { cabins: 4 });
fore('4', 'crew-4', 'Crew cabins', -10.243, SIDE, 'green', 'Each member of the crew has a cabin of their own, with a bathroom.', [], { cabins: 10 });
aft('4', 'crew-4-aft', 'Crew cabins, aft', -SIDE, CORE.from, 'green', 'The same cabin again, looking aft.', [], { cabins: 7 });
aft('4', 'laundry', 'Laundry', CORE.lift, 16.5, 'tile', 'Washing machines and dryers that work while the ship rolls. Oily boiler suits have a machine of their own.', [...row('washing_machine', 'a', 1.2, 0.95, 5), ...row('tumble_dryer', 'a', 6.4, 0.95, 4), ['ironing', 'c', 3.4, 4.2, 1], ['ironing', 'c', 3.4, 7, 1], ['laundry_bench', 's', 2.6]], { models: ['washing_machine', 'tumble_dryer'] });
aft('4', 'drying', 'Drying and linen room', 16.5, SIDE, 'grey', 'Warm air dries work clothes. Clean linen lies on the shelves.', [['store_rack', 'a', 1.4], ['store_rack', 'a', 3.7], ['store_rack', 'a', 6], ['lockers', 's', 3.2], ['ironing', 'c', 3, 3, 0]]);

// Deck 3: free time, and the 220 V boards
fore('3', 'officers-rec', 'Officers’ recreation room', -SIDE, -8, 'sand', 'Sofas, books and a table for games.', [['settee', 'p', 3.6], ['coffee_table', 'c', 3.6, 1.7, 0], ['sofa', 'f', 3.8], ['games_table', 'c', 3.7, 7.2, 1], ['games_table', 'c', 3.7, 10.6, 1], ['tv_unit', 's', 3.6], ['bookshelf', 'a', 5], ['bookshelf', 'a', 6.3], ['tea_station', 'a', 9.6], ['plant', 'f', 15.1], ['plant', 'f', 1]]);
fore('3', 'gym', 'Gym', -8, 8, 'red', 'Exercise machines are bolted to the deck, because the ship moves.', [...row('treadmill', 'f', 1.6, 1.4, 3), ...row('exercise_bike', 'f', 6, 1.1, 3), ['weights', 'f', 11.2], ['weights', 'f', 14], ['table_tennis', 'c', 2.6, 6.8, 1], ['bench', 'a', 4.4], ['bench', 'a', 11]]);
fore('3', 'crew-rec', 'Crew recreation room', 8, SIDE, 'sand', 'The largest room for free time: films, music and games.', [['settee', 's', 3.6], ['coffee_table', 'c', 3.6, 14.2, 0], ['settee', 'f', 11.6], ['games_table', 'c', 3.7, 5, 1], ['games_table', 'c', 3.7, 8.4, 1], ['tv_unit', 'p', 3.6], ['tea_station', 'a', 6], ['bookshelf', 'a', 9], ['plant', 'f', 15], ['plant', 'f', 0.9]]);
aft('3', 'library', 'Library', -SIDE, -11.2, 'oak', 'Books, study desks for the cadets and a quiet corner.', [...row('bookshelf', 'a', 1, 1.25, 4), ['small_desk', 'a', 7], ['small_desk', 'a', 9], ['small_desk', 'a', 11], ['armchair', 'c', 2.8, 3.2, 1], ['armchair', 'c', 2.8, 5, 1], ['plant', 'a', 12], ['sofa', 'f', 8]]);
aft('3', 'board-a', '220 V board room A', -11.2, -6, 'grey', 'A transformer lowers 440 V to 220 V, and the board shares it out: cabin lights, sockets and small galley machines.', [], { machines: ['txConA', 'consumerA'] });
aft('3', 'store-3', 'Games and sports store', -6, CORE.from, 'grey', 'Shelves for games and sports gear.', [['store_rack', 'a', 1.3], ['store_rack', 'a', 3.5]]);
aft('3', 'board-b', '220 V board room B', CORE.lift, 11.4, 'grey', 'The twin of board room A. It normally feeds the bridge. If one fails, a cable links the two.', [], { machines: ['txConB', 'consumerB'] });
aft('3', 'cinema', 'Cinema', 11.4, SIDE, 'blue', 'Rows of sofas in front of a screen.', [['tv_unit', 's', 3.2], ['settee', 'c', 2.1, 4, 0], ['settee', 'c', 2.1, 6.4, 0], ['settee', 'c', 2.1, 8.8, 0], ['plant', 'a', 11.7]]);

// Deck 2: food
fore('2', 'officers-mess', 'Officers’ mess', -SIDE, -9, 'oak', 'Officers eat here at laid tables. The food comes from the galley next door.', [['officers_table', 'c', 3.6, 6, 0], ['officers_table', 'c', 3.6, 9, 0], ['settee', 'p', 3.8], ['coffee_table', 'c', 3.8, 1.7, 0], ['armchair', 'f', 1.9], ['buffet', 's', 4.3], ['tea_station', 'a', 6.2], ['plant', 'f', 14.1], ['plant', 'f', 4]], { doors: [['a', 2.8], ['s', 1.2]] });
fore('2', 'galley', 'Galley', -9, 9, 'tile', 'All meals on board are cooked here. Rails on the range hold the pots while the ship rolls, and the fans above can be stopped from outside if something burns.',
  [['galley_range', 'a', 6.6], ['galley_range', 'a', 8.3], ['galley_hood', 'a', 7.45, 1.9], ['galley_oven', 'a', 9.75], ['galley_oven', 'a', 10.8], ['galley_refrigerator', 'a', 4.8], ['galley_refrigerator', 'a', 12.6], ['galley_refrigerator', 'a', 14.1], ['galley_dishwasher', 'f', 16.6], ['galley_bench', 'f', 1.8], ['galley_bench', 'f', 7.2], ['galley_bench', 'f', 9.9], ['galley_bench', 'c', 2.9, 8.95, 1], ['galley_bench', 'c', 2.9, 6.5, 1]],
  { doors: [['a', 2.2], ['a', 16.4]], models: ['galley_range', 'galley_oven', 'galley_refrigerator', 'galley_dishwasher'], machines: ['galley440', 'galleySmall'] });
fore('2', 'crew-mess', 'Crew mess', 9, SIDE, 'green', 'Hot meals from the counter, three times a day and for the night watch.', [...[4.2, 7.2, 10.2].flatMap((z): Put[] => [['mess_table', 'c', 2.5, z, 0], ['mess_table', 'c', 5.3, z, 0]]), ['buffet', 'p', 4.4], ['tea_station', 'a', 9], ['tv_unit', 's', 3.6], ['plant', 'f', 14.1]], { doors: [['a', 13], ['p', 1.2]] });
aft('2', 'day-2', 'Coffee room', -SIDE, -13, 'sand', 'For the break at ten and at three.', [['settee', 'a', 3.4], ['coffee_table', 'c', 2, 3.4, 1], ['settee', 'a', 7.4], ['coffee_table', 'c', 2, 7.4, 1], ['tea_station', 'f', 6], ['plant', 'a', 0.9], ['notice_board', 's', 2.6]]);
aft('2', 'dry', 'Dry food store', -13, CORE.from, 'grey', 'Flour, rice, tins and drinks for weeks at sea. A bar in front of each shelf keeps them in place.', [...row('store_rack', 'a', 1.3, 2.25, 5), ['store_rack', 'c', 2.9, 3.6, 0], ['store_rack', 'c', 2.9, 6.4, 0], ['store_rack', 'c', 2.9, 9.2, 0], ['store_rack', 'p', 3.2]]);
aft('2', 'cold-meat', 'Cold store, meat and fish', CORE.lift, 11.6, 'steel', 'Frozen food at about −20 °C. The door can always be opened from inside.', [['cold_rack', 'p', 1.4], ['cold_rack', 'p', 3.6], ['cold_rack', 's', 1.4], ['cold_rack', 's', 3.6], ['cold_store_cooler', 'f', 4.2, 1.25]], { models: ['cold_store_cooler'] });
aft('2', 'cold-veg', 'Cold store, vegetables and milk', 11.6, 17.6, 'steel', 'A few degrees above freezing.', [['cold_rack', 'p', 1.4], ['cold_rack', 'p', 3.6], ['cold_rack', 's', 1.4], ['cold_rack', 's', 3.6], ['cold_store_cooler', 'f', 4.2, 1.25]], { models: ['cold_store_cooler'] });
aft('2', 'pantry', 'Pantry', 17.6, SIDE, 'tile', 'Plates, pots and the food of the day.', [['galley_bench', 'a', 1.6], ['galley_bench', 'a', 4.4], ['store_rack', 's', 2.6], ['store_rack', 's', 4.8]]);

// Deck 1: work and care
rooms.push({ id: 'r-emergency', name: 'Emergency generator room', level: '1', box: [X.aft, X.fore, -SIDE, -12], floor: 'steel', about: 'High above the water and apart from the engine room, so that a fire or flood there cannot stop it. Its doors open to the deck.', items: [], doors: [['p', 7.35]], machines: ['eg', 'eBus', 'txEm'] });
fore('1', 'fire-control', 'Fire control station', -11.9, -6, 'red', 'A fire is fought from here: the alarm panel, the fire plan of the ship, and the switches that stop fans and fuel.', [['fire_desk', 'f', 2.9]], { doors: [['a', 4.6]], models: ['fire_alarm_panel', 'co2_release_cabinet'] });
fore('1', 'ship-office', 'Ship’s office', -6, 5, 'blue', 'Cargo plans, crew papers and the first stop for everyone who comes on board.', [...row('office_desk', 'f', 1.8, 2.6, 4), ['bookshelf', 'p', 2.4], ['bookshelf', 'p', 3.7], ['tea_station', 'a', 6], ['sofa', 'a', 9], ['plant', 'f', 10.3], ['notice_board', 's', 3]]);
fore('1', 'hospital', 'Hospital', 5, 15, 'tile', 'An officer trained in first aid treats the sick here, with a doctor on the radio.', [['hospital_bed', 'f', 3], ['hospital_bed', 'f', 5.6], ['medical_cabinet', 'p', 4], ['wet_unit', 'a', 8.4], ['small_desk', 'f', 8.4], ['medical_cabinet', 'a', 5]]);
fore('1', 'air-1', 'Air handling room', 15, SIDE, 'steel', 'Cleans, cools or heats the air for the lower decks and sends it through ducts to every room.', [['air_handling_unit', 'c', 3.6, 4.6, 1], ['store_rack', 's', 3]], { models: ['air_handling_unit'], machines: ['hvac'] });
aft('1', 'fire-store', 'Fire equipment room', -11.9, -6, 'red', 'Suits and breathing sets for the fire team, always ready. A second set hangs in another part of the ship.', [['lockers', 'p', 2.4], ['bench', 'c', 2.6, 3.3, 1]], { models: ['firefighter_outfit', 'breathing_apparatus'] });
aft('1', 'toilets', 'Toilets', -6, CORE.from, 'tile', 'For people who come in from the deck.', [['wet_unit', 'a', 1.2], ['wet_unit', 'a', 3.3]]);
aft('1', 'changing', 'Changing room', CORE.lift, 16, 'tile', 'Dirty boots and boiler suits stay here, and do not go up to the cabins.', [...row('lockers', 'a', 1.2, 1.9, 4), ['bench', 'c', 2.2, 2.2, 1], ['bench', 'c', 2.2, 4.4, 1], ['bench', 'c', 2.2, 6.6, 1], ['wet_unit', 'a', 9.2], ['lockers', 's', 4.4]]);
aft('1', 'deck-store', 'Deck store', 16, SIDE, 'steel', 'Ropes, tools and safety gear for work on deck.', [['store_rack', 'a', 1.1], ['store_rack', 'a', 3.1], ['store_rack', 'a', 5.1], ['work_bench', 's', 2.95]]);

// Stores on the open deck, beside the engine casing. Their doors open outwards, to the open air
const onDeck = (id: string, name: string, box: Room['box'], about: string, items: Put[], rest: Rest) => rooms.push({ id: `r-${id}`, name, level: 'stores', box, floor: 'steel', about, items, ...rest });
onDeck('co2', 'CO₂ room', [101.6, 108.4, -21.9, -17.2], 'Steel cylinders with enough carbon dioxide to put out a fire in the engine room. Nothing else is kept here.', [['co2_bank', 'c', 2.4, 4.2, 2], ['co2_bank', 'c', 5.8, 4.2, 2]], { doors: [['p', 1.2]], models: ['co2_bank', 'co2_release_cabinet'] });
onDeck('gas', 'Gas bottle store', [101.6, 104.8, 17.2, 21.9], 'Oxygen and acetylene for welding stand upright and chained, in the open air of the deck and far from the cabins.', [['gas_rack', 'p', 1.6]], { doors: [['s', 1.6]] });
onDeck('paint', 'Paint store', [105.2, 108.4, 17.2, 21.9], 'Paint burns easily, so it has a room of its own with its own fire extinguishing system, worked from outside.', [['paint_rack', 'p', 1.6], ['paint_rack', 'f', 2.3]], { doors: [['s', 1.6]] });

onDeck('garbage', 'Garbage room', [96.4, 101.3, -21.9, -17.2], 'Plastic, glass, paper and food each have a bin of their own. A press makes the plastic small, and all of it goes ashore in port. No plastic may ever go into the sea.', [['garbage_bins', 'c', 3.35, 4.6, 2], ['garbage_press', 'f', 1.5]], { doors: [['p', 1.2]] });

// Engine room
const under = (id: string, name: string, box: Room['box'], y: number, floor: Floor, about: string, items: Put[], rest: Rest & { open?: boolean }) => rooms.push({ id: `r-${id}`, name, level: 'below', box, y, floor, about, items, ...rest });
under('workshop', 'Workshop', [92, 106, 20.6, 27.4], 22.1, 'green', 'Engineers repair and make parts here, with a lathe, a drill and a bench.', [['work_bench', 's', 2.4], ['work_bench', 's', 5.8], ['lathe_machine', 's', 9], ['drill_press', 's', 11.2], ['lockers', 'f', 5.4], ['lathe_machine', 'c', 6.6, 2.6, 0], ['store_rack', 'a', 5.2]], { doors: [['p', 3], ['p', 11]] });
under('spares', 'Spare parts store', [92, 106, -27.4, -20.6], 22.1, 'grey', 'Bearings, valves, filters and fuses. The ship must be able to repair itself far from land.', [...row('store_rack', 'p', 1.5, 2.2, 6), ['store_rack', 'c', 4, 3.3, 1], ['store_rack', 'c', 7, 3.3, 1], ['store_rack', 'c', 10, 3.3, 1]], { doors: [['s', 1.6], ['s', 12.4]] });
under('boards', 'Main switchboard rooms', [87.4, 126.8, -9.4, 9.4], 22.1, 'grey', 'Rubber mats lie in front of every board, so that nobody who works there is earthed through the deck.', [], { open: true, machines: ['busA', 'busB', 'lvBusA', 'lvBusB'] });
under('ecr', 'Engine control room', [109.4, 118.6, -4.3, 4.3], 22.1, 'blue', 'The watch engineer sees every engine, pump and generator on these screens, away from the noise.', [['control_console', 'c', 7, 4.3, 3], ['network_cabinet', 'c', 1.4, 1, 1], ['office_desk', 'p', 4.6], ['bookshelf', 'p', 6.8]], { doors: [['a', 6.6]], models: ['control_console', 'network_cabinet'] });
under('purifiers', 'Purifier room', [109.9, 118.6, -21.9, -16.6], 2.3, 'grey', 'Machines spin the fuel and the oil, so that water and dirt fly out. Hot oil can catch fire, so they have a room of their own with its own fan.', [['work_bench', 'c', 6.9, 4.6, 0]], { doors: [['s', 1.3], ['f', 1.5]], machines: ['purifier'] });
under('heaters', 'Fuel heater room', [106, 118.6, -21.9, -16.9], 9.4, 'grey', 'Steam makes the thick fuel hot and thin here. Then it goes through fine filters and on to the engines.', [['store_rack', 'f', 1.4]], { doors: [['s', 1.6], ['s', 11]] });
under('stores', 'Engine stores', [106, 122, -21.9, -15.9], 15.75, 'grey', 'Gaskets, bolts, tools and pipe parts on racks, each with its number in the computer.', [...row('store_rack', 'p', 1.5, 2.2, 7), ['store_rack', 'c', 5, 3.4, 1], ['store_rack', 'c', 8, 3.4, 1], ['store_rack', 'c', 11, 3.4, 1]], { doors: [['s', 1.6], ['s', 14.2]] });
under('electric', 'Electrical workshop', [106, 114, 15.9, 21.9], 15.75, 'blue', 'The electrician tests and repairs motors, breakers and sensors here.', [['work_bench', 's', 2.2], ['work_bench', 's', 5.4], ['store_rack', 'f', 4.2], ['lockers', 'a', 4.6]], { doors: [['p', 1.6]] });
under('welding', 'Welding shop', [115, 123, 15.9, 21.9], 15.75, 'steel', 'Steel walls keep sparks away from the oil in the engine room. The gas comes by pipe from bottles on the open deck.', [['work_bench', 's', 2.2], ['work_bench', 's', 5.4], ['drill_press', 'f', 4.4], ['lockers', 'a', 4.6]], { doors: [['p', 6.4]] });
under('incinerator', 'Incinerator room', [106.5, 114.5, -23.5, -16.5], 27.1, 'red', 'Burns oily rags, sludge and some of the garbage. Plastic goes ashore, because its smoke is poisonous.', [['store_rack', 'f', 1.6]], { doors: [['s', 1.6]] });
under('change', 'Engine changing room', [92.5, 103.5, -28, -21], 27.1, 'blue', 'The engine crew leave their oily boiler suits here, wash, and go to the cabins clean.', [...row('lockers', 'p', 1.2, 1.7, 6), ['lockers', 'a', 3.4], ['lockers', 'f', 3.4]], { doors: [['s', 2], ['s', 9]] });
under('laboratory', 'Oil and water laboratory', [92.5, 103.5, 21, 28], 27.1, 'grey', 'The engineers test the oil, the fuel, the cooling water and the boiler water here, so that they see trouble before it starts.', [['work_bench', 's', 2.4], ['work_bench', 's', 5.4], ['work_bench', 's', 8.4], ['store_rack', 'f', 3.4], ['lockers', 'a', 3.4]], { doors: [['p', 2], ['p', 9]] });
under('bilge', 'Bilge water plant', [75.6, 81, -4.6, 4.6], 2.3, 'steel', 'The separator takes the oil out of the bilge water. Only water with less than 15 parts of oil per million may go into the sea.', [['oily_water_separator', 'c', 3, 4.4, 1]], { open: true, models: ['oily_water_separator'], machines: ['bilge'] });
under('coolers', 'Coolers', [107, 119.5, 16.6, 21.6], 9.4, 'steel', 'Sea water takes the heat away through thin metal plates. The fresh water that cools the engines goes round and round, so no salt gets into them.', [], { open: true, machines: ['cooling1', 'cooling2', 'fwPump1', 'fwPump2'] });
under('engines', 'Engine room walkways', [84, 104, -17.6, 17.6], 9.4, 'steel', 'Gratings with rails lead along both main engines, half-way up, with lights above them.', [], { open: true, machines: ['mainEngine', 'mainEngine2'] });
under('ahead', 'Emergency fire pump room', [262.3, 289.7, -11.9, 11.9], 2.3, 'steel', 'This pump stands far from the engine room and has its own way to the sea, so that there is water even when the engine room burns. The pumps that move fuel from the large tanks are here as well.', [['store_rack', 'f', 16.4], ['store_rack', 'f', 18.6], ['work_bench', 'f', 21.6], ['lockers', 's', 21.6]], { open: true, machines: ['eFire'] });
under('treatment', 'Ballast water treatment room', [262.3, 289.7, -11.9, 11.9], 8.9, 'steel', 'Ballast water can carry living things from one sea to another. It is filtered and cleaned here before it goes into the tanks. The cooling machines for the cabins and the food stores stand on the other side.', [['work_bench', 'f', 9.6], ['lockers', 'f', 12.6]], { open: true });
under('sewage', 'Sewage treatment room', [262.3, 289.7, -11.9, 11.9], 15.5, 'steel', 'Tiny living things clean the water from the toilets, as in a town. Used water from showers, laundry and galley has a tank of its own.', [['store_rack', 'f', 11.9]], { open: true });
under('reefer', 'Refrigerated container switchboards', [262.3, 289.7, -11.9, 11.9], 22.1, 'grey', 'Four transformers and four boards feed the containers with cold cargo. They stand close to these containers, so the thick cables stay short.', [['store_rack', 'f', 11.9]], { open: true, machines: ['reeferA', 'reeferB', 'reeferC', 'reeferD'] });
under('ropes', 'Rope store', [373.2, 387.2, -12.6, 12.6], 31.6, 'steel', 'Spare mooring ropes, wires and shackles for work on deck. The anchor chains fall through the floor into the chain lockers below.', [['store_rack', 'a', 9.4], ['store_rack', 'a', 7.2], ['store_rack', 'a', 15.8], ['store_rack', 'a', 18], ['rope_coil', 'c', 1.6, 24.2], ['rope_coil', 'c', 3.6, 24.4], ['rope_coil', 'c', 5.6, 24.2], ['rope_coil', 'c', 7.6, 23.8], ['rope_coil', 'c', 1.6, 1], ['rope_coil', 'c', 3.6, 0.8], ['rope_coil', 'c', 5.6, 1], ['rope_coil', 'c', 7.6, 1.4], ['work_bench', 'f', 16.6], ['lockers', 'f', 8.6]], { open: true });

under('thrusters', 'Bow thruster room', [338, 356, -5.2, 5.2], 2.5, 'steel', 'Two motors turn the propellers in the tunnels below. People come down by the stairs from the bow.', [['store_rack', 'c', 1.4, 9.8, 2], ['work_bench', 'c', 16, 1, 0]], { open: true, machines: ['bow', 'bow2'] });

export const ROOMS: readonly Room[] = rooms;
export const roomById: Record<string, Room | undefined> = Object.fromEntries(ROOMS.map((r) => [r.id, r]));
export const LEVELS: readonly { id: LevelId | 'bridge'; button: string; name: string; about: string }[] = [
  { id: 'bridge', button: 'Bridge', name: 'Bridge', about: 'Wheelhouse, chart and radio area, open wings.' },
  { id: '8', button: '8', name: 'Deck 8', about: 'The captain and the pilot.' }, { id: '7', button: '7', name: 'Deck 7', about: 'Chief engineer, chief officer and the meeting room.' },
  { id: '6', button: '6', name: 'Deck 6', about: 'Officers.' }, { id: '5', button: '5', name: 'Deck 5', about: 'Crew.' }, { id: '4', button: '4', name: 'Deck 4', about: 'Crew, cadets and the laundry.' },
  { id: '3', button: '3', name: 'Deck 3', about: 'Free time, and the 220 V boards.' }, { id: '2', button: '2', name: 'Deck 2', about: 'Galley, mess rooms and food stores. The lifeboats are outside the doors.' }, { id: '1', button: '1', name: 'Deck 1', about: 'Ship’s office, hospital and fire control station.' },
  { id: 'stores', button: 'Open deck', name: 'Open deck', about: 'Stores for things that need fresh air around them.' }, { id: 'below', button: 'Engine room', name: 'Engine room', about: 'Five floors with the engines, workshops, stores and switchboards.' }
];
/** Middle of a room, and its floor. */
export const centreOf = (r: Room): P3 => [(r.box[0] + r.box[1]) / 2, r.y ?? floorOf(r.level), (r.box[2] + r.box[3]) / 2];
/** Machines of the ship that stand on a deck of the house. */
export const HOUSE_MACHINES: Record<string, string[]> = { '1': ['eg', 'eBus', 'txEm'], '2': ['galley440', 'galleySmall'], '3': ['txConA', 'consumerA', 'txConB', 'consumerB'], '5': ['lightsA', 'eLights'] };
