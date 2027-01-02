"""Build the detailed equipment models: blender -b --factory-startup -P scripts/blender/equipment/build.py -- [names...]

Each model is written twice: public/models/equipment holds every part, for the equipment viewer; public/models/ship holds a
light version of what can be seen from outside, for the vessel view (--view or --ship builds only one of the two). Deck gear (deck.py) is only drawn for the vessel."""
import sys, os, traceback
here = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, here); sys.dont_write_bytecode = True
import kit, propulsion, electrical, auxiliary, instruments, automation, safety, bridge, radio, accommodation, deck, walkkit, deckkit, enginekit, firesafety, furniture, workkit, cabinkit, bridgekit, port, ship, brackets
out = os.path.normpath(os.path.join(here, '../../../public/models/equipment')); os.makedirs(out, exist_ok=True)
light = os.path.normpath(os.path.join(out, '../ship')); os.makedirs(light, exist_ok=True); only_ship = '--ship' in sys.argv; only_view = '--view' in sys.argv
names = [a for a in sys.argv[sys.argv.index('--') + 1:] if not a.startswith('--')] if '--' in sys.argv else []; bad = 0
for n in names or [*kit.MODELS, *deck.FITTINGS]:
    try:
        if n in deck.FITTINGS: fn, ship.MODELS[n] = deck.FITTINGS[n]; ship.build(n, fn, light); os.remove(os.path.join(light, n + '.json')); continue
        fn, title, group = kit.MODELS[n]
        if not only_ship: kit.begin(); fn(); brackets.fit(n); kit.finish(n, title, group, out)
        if n in ship.MODELS and not only_view: ship.build(n, fn, light)
    except Exception: bad = 1; print('FAILED', n); traceback.print_exc()
# The page's list of models, in the order they are declared.
import json
cards = [json.load(open(p, encoding='utf8')) for p in (os.path.join(out, n + '.json') for n in kit.MODELS) if os.path.exists(p)]
with open(os.path.join(out, 'index.json'), 'w', encoding='utf8') as f: json.dump(cards, f, indent=1)
# Sizes of the ship versions, which the vessel view needs before the models have loaded.
boxes = {n: json.load(open(p, encoding='utf8')) for n in ship.MODELS if n in kit.MODELS for p in [os.path.join(light, n + '.json')] if os.path.exists(p)}
with open(os.path.join(here, '../../../src/vessel/ship-models.json'), 'w', encoding='utf8') as f: f.write('{\n' + ',\n'.join(f' {json.dumps(n)}: {json.dumps(b)}' for n, b in boxes.items()) + '\n}\n')
sys.exit(bad)
