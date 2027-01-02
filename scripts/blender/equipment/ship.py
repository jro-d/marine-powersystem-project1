"""Light versions of the equipment models for the vessel view.

The model is drawn again with fewer sides on round parts. Faces that cannot be seen from outside, and pieces too small to
notice from a few metres away, are left out. Parts that move stay separate: each gets a node with its axis as origin.
"""
import bpy, bmesh, json, math, os, re, struct
from mathutils import Matrix, Vector as V
from mathutils.bvhtree import BVHTree
import kit, brackets
from kit import S, bx, ball, part

def reefer_lamp():
    with part('flag:statusLight'): ball((-6.07, .68, 1.5), .06, 'lens_g')
def battery_light():
    with part('flag:bessStatusLed'): [bx(-1.7, 1.7, s * 1.235 - .025, s * 1.235 + .025, 2.36, 2.43, 'lens_g') for s in (-1, 1)]

# move: {node: (part labels, point on the axis)}. hide: parts the ship itself already has. centre: put the model's own origin
# on the slot instead of its middle. turn: degrees about the vertical. tris: the most triangles allowed.
# enlarge: drawn this many times larger than life. slits: show the air slots of its panels.
MODELS = {n: {} for n, (_, _, group) in kit.MODELS.items() if group != 'Port and cranes'} # the port draws its own machines
def tune(name, **k): MODELS[name] = k
tune('main_engine', move={'shaft': ('Turning wheel|Torsional', (0, 0, 3.35))}, hide='Holding-down', centre=True, tris=42000)
tune('shaft_generator', move={'shaft': ('Propeller shaft', (0, 0, 1.6))}, centre=True)
tune('propeller', move={'shaft': ('Propeller hub|Blade|Boss|Cap bolts', (0, 0, 0))}, hide='Stern|Aft stern tube bearing|Forward|Coupling|Intermediate|Shaft bearing|Propeller shaft|Propeller nut', centre=True, tris=16000)
tune('bow_thruster', move={'spin': ('Hub|Blade', (0, 0, 0))}, hide='Tunnel', centre=True)
tune('steering_gear', move={'helm': ('Tiller|Rudder stock', (0, 0, 0)), 'ram_front': ('Rams|Crosshead', (0, -.82, 0)), 'ram_back': ('Rams|Crosshead', (0, .82, 0))}, centre=True)
tune('reefer_container', move={'spin': ('Condenser fan', (-5.65, -.3, .83))}, turn=180, extra=reefer_lamp, tris=9000)
tune('battery_container', extra=battery_light, tris=9000)
tune('engine_room_fan', move={'spin': ('Hub|Blades', (0, 0, .92))})
tune('emergency_generator', move={'spin': ('Cooling fan', (1, 0, 1.05))}, tris=20000)
tune('air_compressor', move={'spin': ('Flywheel', None)})
tune('radar_scanner', move={'spin': ('Antenna bracket|Slotted|Beam|Radome|End caps', (0, 0, .6))}, hide='Mast platform', centre=True, tris=3000)
tune('diesel_generator', tris=22000)
tune('transformer', slits=True, tris=14000)
# Too small to find on a 400 m ship at their real size. The axes are given at the enlarged size.
for n, (_, _, group) in kit.MODELS.items():
    if group.startswith('Instruments') and n != 'signal_cabinet': tune(n, enlarge=10, tris=5000)
for n in ('contactor', 'overload_relay'): del MODELS[n] # parts of the starters, only shown in the viewer
for n in ('direct_starter', 'star_delta_starter', 'soft_starter', 'variable_speed_drive', 'plc_rack', 'control_valve', 'alarm_light'): tune(n, enlarge=10, tris=6000)
for n in ('shock_body', 'arc_suit', 'rescue_point', 'permit_board', 'key_safe', 'warning_barrier', 'portable_earths', 'insulation_tester', 'thermal_camera', 'bridge_panel'): tune(n, tris=9000, detail=.6)
tune('stator_cutaway', tris=20000); tune('sync_panel', tris=9000, move={'needle': ('Synchroscope pointer', (0, 0, 1.85))})
tune('open_panel', tris=16000, move={'truck': ('Breaker body|Breaker poles', (0, 0, 0)), 'lock': ('Padlock', (0, 0, 0)), 'blades': ('Earth blades', (0, .3, .42))})
tune('earth_switch', tris=9000, move={'blades': ('Blades|Shaft', (0, .085, .2))})
for n in ('vacuum_breaker', 'sf6_breaker'): tune(n, tris=12000, detail=.6, move={'moving': ('Moving contact|Gas cylinder', (0, 0, 0)), 'arc': ('Arc$', (0, 0, 0))})
for n, (_, _, group) in kit.MODELS.items():
    if group in ('Bridge and navigation', 'Radio and communication', 'Accommodation and galley', 'Fire safety and lifesaving'): tune(n, tris=7000, detail=.6)
# Small stems and brackets that hold a gauge, a guard or a pipe are kept here
for n, least, tris in (('bilge_pump', .008, 24000), ('control_valve', .005, 9000), ('safety_barrier', .005, 8000), ('pressure_transmitter', .005, 12000), ('pressure_gauge', .005, 6000), ('diesel_generator', .02, 32000), ('boiler', .012, 24000), ('main_engine', .035, 56000)): MODELS[n].update(least=least, tris=max(tris, MODELS[n].get('tris', 11500)))
# The machines of the engine room are seen from an arm's length on the walk: round parts are round, and edges have their small bevel
ENGINE_ROOM = {'main_engine': (1, 150000), 'shaft_generator': (.85, 36000), 'diesel_generator': (.85, 60000), 'boiler': (.85, 45000), **{n: (.85, 26000) for n in (
    'purifier', 'air_compressor', 'cooling_pump', 'ballast_pump', 'fire_pump', 'bilge_pump', 'fuel_pump', 'lube_oil_pump', 'oily_water_separator', 'engine_room_fan')}}
for n, (detail, tris) in ENGINE_ROOM.items(): MODELS[n].update(detail=detail, tris=tris)
# So are the devices of the navigation bridge: keys, screws and the rims of dials are kept
BRIDGE = {'navigation_console': 52000, 'steering_stand': 30000, 'engine_telegraph': 20000, 'pilot_chair': 26000, 'chart_table': 24000, **{n: 15000 for n in (
    'gyro_compass', 'compass_repeater', 'ais_unit', 'watch_alarm', 'searchlight', 'network_cabinet', 'radio_console', 'vhf_radio', 'uhf_radio', 'satellite_terminal', 'navtex_receiver', 'mfhf_radio', 'survival_radio',
    'radar_transponder', 'ship_telephone', 'sound_powered_phone', 'talkback_station', 'general_alarm_panel', 'telephone_exchange', 'announcement_rack')}}
for n, tris in BRIDGE.items():
    if n in MODELS and 'enlarge' not in MODELS[n]: MODELS[n].update(detail=.85, tris=tris, least=.006)
# The live screens lie a millimetre in front of this model, which is placed by its box: screw heads must not move it
MODELS['navigation_console']['box'] = {"min": [-1.84, 0.0, -0.435], "max": [1.84, 1.958, 0.576]}
# So are the machines of the galley and the laundry, and what hangs on the walls of the house
for n, (_, _, group) in kit.MODELS.items():
    if group == 'Accommodation and galley': MODELS[n].update(detail=.9, tris=26000, least=.012)
for n in ('smoke_detector', 'heat_detector', 'manual_call_point', 'fire_extinguisher', 'fire_hydrant', 'escape_breathing_set', 'escape_route_light', 'fire_door', 'fire_alarm_panel'): MODELS[n].update(detail=.9, tris=14000, least=.008)
# Somebody on the walk rides in the lift: nothing of its inside may be left out, although its doors are shut here
MODELS['passenger_lift'].update(whole=True, tris=90000, least=.003, pic=.01)
MODELS['wind_sensor']['move'] = {'cups': ('Hub|First cup|Second cup|Third cup', (-.27, 0, 0)), 'vane': ('Vane$|Counterweight', (.27, 0, 0))}
MODELS['engine_telegraph']['move'] = {'lever': ('Lever$', (0, 0, .92))}
MODELS['gyro_compass']['move'] = {'card': ('Compass card', (0, 0, 0)), 'wheels': ('Gyro wheels', (0, 0, .34))}
MODELS['compass_repeater']['move'] = {'card': ('Card$', (0, 0, 0))}
MODELS['magnetic_compass']['move'] = {'card': ('Compass card', (0, 0, 0))}
MODELS['steering_stand']['move'] = {'wheel': ('Steering wheel', (0, -.4, .93))}
MODELS['control_valve']['move'] = {'pointer': ('Position pointer', (0, 0, 3.52))}
MODELS['pressure_gauge']['move'] = {'pointer': ('Pointer', (0, 0, 1.35))}

def tidy(path):
    """Shorten the description inside a GLB, which is a third of a small file: fewer digits, and no picture positions for plain surfaces."""
    with open(path, 'rb') as f: d = f.read()
    n = struct.unpack('<I', d[12:16])[0]; j = json.loads(d[20:20 + n]); rest = d[20 + n:]; used = []
    digits = lambda x: round(x, 4) if isinstance(x, float) else [digits(i) for i in x] if isinstance(x, list) else {k: digits(v) for k, v in x.items()} if isinstance(x, dict) else x
    j['materials'] = digits(j.get('materials', []))
    for m in j['meshes']:
        for q in m['primitives']:
            if not j['materials'][q['material']]['name'].startswith('decal|'): q['attributes'].pop('TEXCOORD_0', None); q['extensions']['KHR_draco_mesh_compression']['attributes'].pop('TEXCOORD_0', None)
            q.pop('mode', None)
            for k in q['attributes']: used.append(j['accessors'][q['attributes'][k]]); q['attributes'][k] = len(used) - 1
            used.append(j['accessors'][q['indices']]); q['indices'] = len(used) - 1
    for a in used:
        if 'min' in a: a['min'] = [math.floor(v * 1e4) / 1e4 for v in a['min']]; a['max'] = [math.ceil(v * 1e4) / 1e4 for v in a['max']]
    j['accessors'] = used; t = json.dumps(j, separators=(',', ':')).encode(); t += b' ' * (-len(t) % 4)
    with open(path, 'wb') as f: f.write(d[:8] + struct.pack('<I', 20 + len(t) + len(rest)) + struct.pack('<I', len(t)) + d[16:20] + t + rest)

RAYS = [V((math.cos(a) * r, math.sin(a) * r, z)) for i in range(72) for z in [1 - 1.3 * (i + .5) / 72] for r in [math.sqrt(1 - z * z)] for a in [i * 2.39996]]

def build(name, fn, out):
    o = MODELS[name]; kit.begin(); S.M = Matrix.Scale(o.get('enlarge', 1), 4); S.detail = o.get('detail', .42); S.slits = o.get('slits', False); fn(); brackets.fit(name)
    if 'extra' in o: o['extra']()
    S.detail = 1; turn = Matrix.Rotation(math.radians(o.get('turn', 0)), 3, 'Z')
    parts = [p for p in S.parts if not ('hide' in o and re.match(o['hide'], p.label))]
    size = max(max(v[a] for p in parts for v in p.v) - min(v[a] for p in parts for v in p.v) for a in range(3)); least = o.get('least', max(.03, size * .012))
    # One entry per solid and copy: (node, vertices, faces, materials, pictures?)
    solids = []
    for p in parts:
        groups = {}
        for f, m, s in zip(p.f, p.m, p.solid): groups.setdefault(s, []).append((f, m))
        for f, uv, m in zip(p.df, [None] * len(p.df), p.dm): groups.setdefault(('d', len(groups)), []).append((f, m))
        for k, fs in groups.items():
            pic = isinstance(k, tuple); src = p.dv if pic else p.v
            for off in p.inst:
                ids = sorted({i for f, _ in fs for i in (f[0] if pic else f)}); at = {i: j for j, i in enumerate(ids)}; vs = [turn @ (src[i] + off) for i in ids]
                diag = (V([max(v[a] for v in vs) for a in range(3)]) - V([min(v[a] for v in vs) for a in range(3)])).length
                flag = p.label.startswith('flag:'); node = p.label if flag else ''
                if diag < (o.get('pic', max(.06, size * .055)) if pic else least) and not flag: continue # every picture is drawn on its own
                mid = sum(vs, V()) / len(vs)
                for key, (labels, axis) in o.get('move', {}).items():
                    if re.match(labels, p.label) and not (key.startswith('ram') and (mid.y < 0) != key.endswith('front')): node = key; break
                solids.append((node, vs, [([at[i] for i in (f[0] if pic else f)], m, f[1] if pic else None) for f, m in fs]))
    def tree(keep):
        v = []; f = []
        for node, vs, fs in solids:
            if not keep(node): continue
            b = len(v); v += vs; f += [[b + i for i in q] for q, m, uv in fs if uv is None and m != 'glass']
        return BVHTree.FromPolygons(v, f) if f else None
    # What moves cannot hide what stands still.
    still = tree(lambda n: n == ''); own = {n: tree(lambda k, n=n: k == n) for n in {s[0] for s in solids} if n and not n.startswith('flag')}
    def seen(bvh, pts):
        hits = 0
        for q in pts:
            for d in RAYS:
                if bvh.ray_cast(q + d * .0015, d)[0] is None:
                    hits += 1
                    if hits > 2: return True
        return False
    nodes = {}
    for node, vs, fs in solids:
        bvh = own.get(node, still); keep = []
        for q, m, uv in fs:
            pts = [vs[i] for i in q]; c = sum(pts, V()) / len(pts); far = max((p - c).length for p in pts)
            if uv is not None: n = (pts[1] - pts[0]).cross(pts[2] - pts[1]).normalized(); tests = [c + n * .004]
            else: tests = [c] + ([p.lerp(c, k) for p in pts[:: max(1, len(pts) // 8)] for k in (.12, .35, .6, .8)] if far > .06 else []) # a long pipe may show only between its fittings
            if node.startswith('flag') or o.get('whole') or bvh is None or seen(bvh, tests): keep.append((q, m, uv))
        if keep: nodes.setdefault(node, []).append((vs, fs, keep))
    bpy.ops.wm.read_factory_settings(use_empty=True); scene = bpy.context.scene; total = 0; objs = []; radius = {}; lo = V((9e9,) * 3); hi = -lo
    for node, items in nodes.items():
        axis = next((V(a) if a else None for k, (_, a) in o.get('move', {}).items() if k == node), V((0, 0, 0)))
        if axis is None: # the middle of a round part
            vs = [v for i in items for v in i[0]]; axis = V([(min(v[a] for v in vs) + max(v[a] for v in vs)) / 2 for a in range(3)])
        else: axis = turn @ axis
        bm = bmesh.new(); uvl = bm.loops.layers.uv.new('UVMap'); names = []
        for vs, fs, keep in items:
            bv = [bm.verts.new(v - axis) for v in vs]; mine = []; kept = {tuple(q) for q, _, _ in keep}
            for q, m, uv in fs:
                if len(set(q)) < 3: continue
                try: f = bm.faces.new([bv[i] for i in q])
                except ValueError: continue
                if m not in names: names.append(m)
                f.material_index = names.index(m); f.tag = tuple(q) in kept; mine.append(f)
                if uv: 
                    for l, u in zip(f.loops, uv): l[uvl].uv = u
            if fs[0][2] is None: bmesh.ops.recalc_face_normals(bm, faces=mine)
            for f in mine:
                if f.tag:
                    for v in f.verts: lo = V(map(min, lo, v.co + axis)); hi = V(map(max, hi, v.co + axis)); radius[node] = max(radius.get(node, 0), v.co.yz.length)
        bmesh.ops.delete(bm, geom=[f for f in bm.faces if not f.tag], context='FACES')
        bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 3]); me = bpy.data.meshes.new(node or 'body'); bm.to_mesh(me); bm.free()
        for n in names: me.materials.append(kit.material(n))
        ob = bpy.data.objects.new(node or 'body', me); ob.location = axis; scene.collection.objects.link(ob); objs.append(ob); total += len(me.polygons)
    raw = total; limit = o.get('tris', 11500)
    if total > limit:
        big = [b for b in objs if len(b.data.polygons) > 400]
        for ob in big:
            bpy.context.view_layer.objects.active = ob; mod = ob.modifiers.new('d', 'DECIMATE'); mod.ratio = max(.1, 1 - (total - limit) / sum(len(b.data.polygons) for b in big)); mod.use_collapse_triangulate = True
        for ob in big: bpy.context.view_layer.objects.active = ob; bpy.ops.object.modifier_apply(modifier='d')
        total = sum(len(b.data.polygons) for b in objs)
    for ob in objs:
        me = ob.data; me.polygons.foreach_set('use_smooth', [True] * len(me.polygons)); me.set_sharp_from_angle(angle=math.radians(40))
        ob['node'] = ob.name
    path = os.path.join(out, name + '.glb')
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', export_yup=True, export_extras=True, export_animations=False, export_draco_mesh_compression_enable=True,
                              export_draco_mesh_compression_level=7, export_draco_position_quantization=12, export_draco_normal_quantization=7, export_draco_texcoord_quantization=10)
    tidy(path); r = lambda x: round(x, 3); info = {'min': [r(lo.x), r(lo.z), r(-hi.y)], 'max': [r(hi.x), r(hi.z), r(-lo.y)]}
    if 'box' in o: info = o['box']
    if o.get('centre'): info['origin'] = True
    if 'shaft' in radius: info['radius'] = r(radius['shaft'])
    with open(os.path.join(out, name + '.json'), 'w', encoding='utf8') as f: json.dump(info, f)
    print(f'SHIP {name}: {total} of {raw} triangles after hiding, {len(solids)} solids, {os.path.getsize(path) // 1024} kB, {info}')
