// Search that forgives: it reads past typing mistakes, and knows that the same thing has other names in other countries and trades.

/** What can be found. `name` counts most, then its other names, then the words of `about`. */
export interface Findable { id: string; name: string; about?: string; also?: string }

/** Names for the same thing. Something that carries one of a row is found by all of them. */
const SAME: string[][] = [
  ['diesel generator', 'generator', 'genset', 'gen set', 'alternator', 'dynamo', 'auxiliary engine', 'aux engine', 'dg'], ['emergency generator', 'edg', 'emergency genset', 'standby generator', 'backup generator', 'harbour generator', 'harbor generator'],
  ['shaft generator', 'pto', 'power take off', 'shaft alternator', 'shaft motor'], ['main engine', 'propulsion engine', 'ship engine', 'two-stroke engine', 'slow speed diesel', 'me'], ['propeller', 'screw', 'prop'], ['propeller shaft', 'tail shaft', 'drive shaft'],
  ['bow thruster', 'side thruster', 'tunnel thruster', 'manoeuvring thruster', 'maneuvering thruster'], ['steering gear', 'rudder machine', 'rudder actuator', 'helm gear', 'steering engine'], ['steering stand', 'steering wheel', 'helm', 'wheel'],
  ['switchboard', 'switchgear', 'main board', 'power board', 'msb', 'electrical panel', 'bus bar', 'busbar'], ['distribution board', 'fuse box', 'breaker panel', 'consumer unit', 'panel board', 'db', 'sub board'], ['emergency switchboard', 'emergency board', 'esb'], ['6.6 kv', 'high voltage', 'hv', 'medium voltage', 'mv'], ['440 v', 'low voltage', 'lv'], ['220 v', 'lighting voltage', 'small power'],
  ['breaker', 'circuit breaker', 'cb', 'acb', 'vcb', 'mccb', 'interrupter', 'switch'], ['vacuum breaker', 'vcb'], ['transformer', 'trafo', 'xfmr', 'step-down'], ['motor control centre', 'motor control center', 'mcc', 'starter panel', 'group starter panel', 'gsp'], ['starter', 'motor starter', 'dol', 'contactor'],
  ['frequency converter', 'converter', 'vfd', 'vsd', 'inverter', 'variable speed drive', 'variable frequency drive', 'drive', 'power electronics'], ['battery', 'accumulator', 'ups', 'uninterruptible power supply', 'bess', 'energy storage'], ['shore connection', 'shore power', 'cold ironing', 'amp', 'alternative maritime power', 'onshore power supply', 'ops', 'plug in port'],
  ['earth', 'earthing', 'ground', 'grounding'], ['insulation tester', 'megger', 'megohmmeter', 'insulation resistance meter', 'ir tester'], ['multimeter', 'tester', 'avometer', 'dmm'], ['arc suit', 'arc flash suit', 'ppe', 'protective clothing'], ['permit', 'permit to work', 'ptw', 'work permit'], ['key safe', 'loto', 'lockout tagout', 'lock out tag out', 'padlock', 'isolation'],
  ['reefer', 'refrigerated container', 'refrigerated', 'cold container', 'fridge container', 'freezer container', 'cool box'], ['container', 'box', 'teu'], ['cooling pump', 'sea water pump', 'seawater pump', 'sw pump', 'raw water pump', 'salt water pump', 'cooling'], ['fresh water pump', 'fw pump', 'drinking water pump', 'hydrophore', 'domestic water pump', 'jacket water pump'],
  ['fresh water generator', 'evaporator', 'distiller', 'water maker', 'watermaker', 'desalinator', 'fwg'], ['fire pump', 'fire fighting pump', 'firefighting pump', 'hydrant pump'], ['ballast', 'trim water', 'stability water'], ['ballast water treatment', 'bwts', 'bwms'], ['bilge', 'bilge water', 'dirty water', 'bottom water'],
  ['oily water separator', 'bilge water separator', 'bilge separator', 'ows', '15 ppm'], ['purifier', 'separator', 'centrifuge', 'oil cleaner', 'clarifier'], ['lube oil', 'lubricating oil', 'lubrication', 'lub oil', 'engine oil', 'lo', 'grease'], ['fuel oil', 'fuel', 'bunker', 'heavy fuel', 'hfo', 'vlsfo', 'fo'], ['diesel', 'marine diesel oil', 'gas oil', 'mdo', 'mgo', 'do'],
  ['fuel pump', 'fuel oil supply', 'booster pump', 'booster unit', 'supply pump', 'feed pump', 'circulating pump'], ['boiler', 'steam generator', 'steam boiler', 'water heater'], ['cooler', 'heat exchanger', 'plate cooler', 'plate heat exchanger', 'radiator'], ['air compressor', 'starting air', 'compressor', 'air pump'], ['air conditioning', 'hvac', 'ac', 'a/c', 'aircon', 'chiller', 'ventilation', 'climate'],
  ['fan', 'blower', 'ventilator', 'exhaust fan', 'supply fan'], ['turbocharger', 'turbo', 'supercharger', 'blower'], ['incinerator', 'waste burner', 'garbage burner', 'furnace'], ['sewage', 'black water', 'blackwater', 'toilet water', 'sanitary', 'stp'], ['grey water', 'greywater', 'shower water', 'used water', 'washing water'], ['sludge', 'waste oil', 'used oil', 'dirty oil', 'slop'],
  ['storage tank', 'bunker tank', 'reserve tank'], ['service tank', 'day tank', 'daily tank'], ['peak', 'trim tank'], ['heeling', 'anti-heeling', 'list tank'], ['expansion tank', 'header tank'], ['hot well', 'cascade tank', 'feed water tank', 'condensate tank'],
  ['pressure gauge', 'gauge', 'gage', 'manometer', 'pressure meter'], ['transmitter', 'transducer', 'sensor', 'sender', 'probe'], ['thermocouple', 'temperature sensor', 'thermometer', 'rtd', 'pt100'], ['level', 'sounding', 'ullage', 'float', 'level gauge'], ['flow meter', 'flowmeter'], ['plc', 'controller', 'programmable logic controller', 'control system', 'automation'], ['control room', 'ecr', 'engine control room', 'control station'], ['valve', 'cock', 'tap', 'shut-off'],
  ['radar', 'arpa', 'scanner'], ['ecdis', 'electronic chart', 'chart plotter', 'plotter', 'sea map'], ['gyro compass', 'gyrocompass', 'gyro'], ['magnetic compass', 'binnacle', 'standard compass'], ['ais', 'transponder', 'automatic identification system'], ['satellite receiver', 'gps', 'gnss', 'sat nav', 'satnav', 'positioning'], ['echo sounder', 'depth finder', 'depth sounder', 'fathometer', 'sonar'], ['speed log', 'doppler log', 'speedometer'],
  ['engine telegraph', 'telegraph', 'throttle', 'engine order', 'bridge control lever'], ['autopilot', 'auto pilot', 'heading control'], ['voyage recorder', 'voyage data recorder', 'vdr', 'black box'], ['epirb', 'distress beacon', 'emergency beacon'], ['sart', 'radar transponder', 'search and rescue transponder'], ['radio', 'vhf', 'gmdss', 'walkie talkie', 'wireless', 'transceiver'], ['whistle', 'horn', 'foghorn', 'siren'], ['navigation light', 'running light', 'mast light', 'sidelight'], ['bridge window', 'window wiper', 'windscreen', 'wiper', 'clear view screen'],
  ['light', 'lamp', 'luminaire', 'lighting', 'bulb', 'fixture'], ['lift', 'elevator', 'hoist'], ['galley', 'kitchen', 'cookhouse'], ['oven', 'stove', 'range', 'cooker', 'hob'], ['refrigerator', 'fridge', 'freezer', 'icebox', 'cold room', 'provision room'], ['washing machine', 'washer', 'laundry'], ['mess', 'dining room', 'canteen', 'cafeteria', 'eating'], ['cabin', 'bedroom', 'quarters', 'berth', 'stateroom', 'accommodation', 'bunk'], ['toilet', 'wc', 'head', 'restroom', 'bathroom', 'lavatory'], ['hospital', 'sick bay', 'medical', 'clinic', 'infirmary'], ['gym', 'fitness', 'exercise'], ['bridge', 'wheelhouse', 'pilot house', 'pilothouse'], ['stairs', 'stairway', 'staircase', 'steps'],
  ['smoke detector', 'smoke alarm', 'smoke sensor', 'fire detector'], ['manual call point', 'break glass', 'fire button', 'alarm button', 'pull station'], ['fire extinguisher', 'extinguisher', 'foam bottle', 'powder'], ['fire hydrant', 'hydrant', 'fire hose', 'hose', 'fire valve'], ['co2', 'carbon dioxide', 'gas flooding', 'fixed fire extinguishing'], ['sprinkler', 'water mist', 'deluge'], ['fireman outfit', 'firefighter', 'fire suit'], ['breathing apparatus', 'scba', 'ba set', 'air mask', 'eebd', 'escape set'],
  ['life jacket', 'lifejacket', 'life vest', 'pfd', 'flotation'], ['lifebuoy', 'life ring', 'life buoy', 'ring buoy'], ['lifeboat', 'life boat', 'survival craft', 'rescue boat', 'tender'], ['liferaft', 'life raft', 'inflatable raft', 'raft'], ['davit', 'boat crane', 'crane'], ['immersion suit', 'survival suit'], ['muster station', 'assembly station', 'meeting point'], ['windlass', 'anchor winch', 'capstan'], ['mooring winch', 'winch', 'rope drum'], ['anchor', 'hook'], ['bollard', 'bitts', 'cleat'], ['gangway', 'accommodation ladder', 'boarding ladder'], ['hatch', 'hatch cover', 'pontoon'],
  ['pump', 'impeller'], ['motor', 'electric motor', 'induction motor'], ['door', 'watertight door', 'wtd'], ['workshop', 'tool', 'lathe', 'machine shop'], ['funnel', 'stack', 'chimney', 'exhaust'], ['scrubber', 'exhaust gas cleaning', 'egcs']
];
const SKIP = new Set(['the', 'a', 'an', 'of', 'for', 'and', 'to', 'in', 'on', 'my', 'show', 'me', 'find', 'where', 'is']);
/** British and American spelling, and plurals, come down to one. */
const plain = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/colour/g, 'color').replace(/centre/g, 'center').replace(/grey/g, 'gray').replace(/['\u2019]/g, '').replace(/(\d)\.(\d)/g, '$1_$2').replace(/[^a-z0-9_]+/g, ' ').trim();
const single = (w: string) => w.length > 3 && w.endsWith('s') && !w.endsWith('ss') ? w.replace(/(ch|sh|x)es$/, '$1').replace(/ies$/, 'y').replace(/s$/, '') : w;
const wordsOf = (s: string) => plain(s).split(' ').filter(Boolean).map(single);

/** Letters that have to be changed, added, left out or swapped to get from one word to the other, as far as `most`. */
export function slips(a: string, b: string, most: number): number {
  if (Math.abs(a.length - b.length) > most) return most + 1;
  let before: number[] = [], last = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const row = [i]; for (let j = 1; j <= b.length; j++) { row[j] = Math.min(last[j] + 1, row[j - 1] + 1, last[j - 1] + Number(a[i - 1] !== b[j - 1])); if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) row[j] = Math.min(row[j], before[j - 2] + 1); }
    if (Math.min(...row) > most) return most + 1; before = last; last = row;
  }
  return last[b.length];
}
/** How well a typed word fits a word of the ship: 1 the same, less for its beginning or with slips (below SLIPPED), 0 not at all. */
const SLIPPED = 0.69;
function fits(typed: string, word: string): number {
  if (typed === word) return 1; if (typed.length >= 2 && word.startsWith(typed)) return 0.9; if (typed.length >= 4 && word.includes(typed)) return 0.7;
  if (typed.length < 4 || /\d/.test(typed)) return 0; const most = typed.length < 7 ? 1 : 2; const whole = slips(typed, word, most); if (whole <= most) return 0.8 - 0.14 * whole;
  // The beginning of a longer word, with a slip
  return typed.length >= 5 && word.length > typed.length && slips(typed, word.slice(0, typed.length), 1) <= 1 ? 0.55 : 0;
}

interface Entry<T> { item: T; name: string[]; whole: string; also: string[][]; about: string[] }
const spaced = (words: string[]) => ` ${words.join(' ')} `;
const ROWS = SAME.map((row) => row.map(wordsOf));

/** Make a list ready to be searched. */
export function finder<T extends Findable>(list: readonly T[]): (typed: string) => T[] {
  const entries: Entry<T>[] = list.map((item) => {
    const name = wordsOf(item.name), own = wordsOf(item.also ?? ''), text = spaced(name), model = spaced(own);
    return { item, name, whole: name.join(' '), about: wordsOf(item.about ?? ''), also: [...(own.length ? [own] : []), ...ROWS.filter((row) => row.some((t) => text.includes(spaced(t)) || model.includes(spaced(t)))).flat()] };
  });
  const known = new Set(entries.flatMap((e) => [...e.name, ...e.about, ...e.also.flat()]));
  return (typed) => {
    const all = wordsOf(typed), some = all.filter((w) => !SKIP.has(w)), words = some.length ? some : all; if (!words.length) return [...list];
    // A word that is known as it stands has no slips in it ("fridge" is not "bridge"); otherwise only the nearest words count
    const near = words.map((word) => { const fit = new Map<string, number>(); let most = 0; for (const w of known) { const f = fits(word, w); if (f) { fit.set(w, f); most = Math.max(most, f); } } for (const [w, f] of fit) if (most === 1 && word.length < 4 ? f < 1 : most > SLIPPED ? f <= SLIPPED : f < most - 0.01) fit.delete(w); return fit; });
    const phrase = words.join(' '), best = (k: number, among: string[]) => among.reduce((m, w) => Math.max(m, near[k].get(w) ?? 0), 0);
    const found = entries.map((e) => {
      let sum = 0, missed = 0;
      for (let k = 0; k < words.length; k++) { const score = Math.max(best(k, e.name), 0.45 * best(k, e.about), ...e.also.map((a) => 0.75 * best(k, a))); if (score < 0.25) missed++; sum += score; }
      // Another name that was typed in full, or nearly, says more than its words one by one
      const other = e.also.some((a) => a.join(' ') === phrase) ? 0.8 : phrase.length > 5 && e.also.some((a) => slips(a.join(' '), phrase, 2) <= 2) ? 0.6 : 0;
      const score = sum / words.length + other + (e.whole === phrase ? 1 : e.whole.startsWith(phrase) ? 0.5 : 0) - 0.004 * e.name.length;
      return { item: e.item, score, missed };
    }).filter((f) => !f.missed).sort((a, b) => b.score - a.score);
    // A far weaker match only gets in the way of a good one
    const top = found[0]?.score ?? 0; return found.filter((f) => f.score > top * 0.3).map((f) => f.item);
  };
}
