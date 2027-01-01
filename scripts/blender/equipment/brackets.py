"""Feet and brackets for pieces that would otherwise hang in the air beside the thing that carries them. Metres.

TIES: model: [(label of the part that gets the bracket, one end, other end, half its thickness, material)]
FEET: model: [(label, [(x, y), ...], floor, underside of the piece, half the width, material)]
Each bracket belongs to its part and moves with it when the model comes apart."""
from mathutils import Vector as V
from kit import S

def rows(label, xs, a, b, h, mat='galv'): return [(label, (x + a[0], *a[1:]), (x + b[0], *b[1:]), h, mat) for x in xs]
TIES = {
    'air_compressor': [('Air intake filter', (.415, -.42, 1.075), (.415, -.35, 1.045), .022, 'steel')],
    'air_handling_unit': [('Filters', (-1.45, y, 1.34), (-1.45, y, 1.385), .012, 'galv') for y in (-.42, -.32, -.22, .16, .26, .36)],
    'ballast_pump': [('Volute casing', (0, .12, .215), (0, .12, .26), .02, 'castblue')],
    'boiler': [('Smoke hood', (.465, -.465, 4.21), (.448, -.448, 4.18), .008, 'brass')],
    'chiller': [('Filter drier', (.6, 0, .215), (.6, 0, .185), .015, 'steel'), ('Liquid line and expansion valve', (-.26, .18, .251), (-.222, .18, .251), .008, 'copper')],
    'co2_release_cabinet': [('Key box', (.425, .06, .4), (.355, .06, .4), .01, 'steel'), ('Key box', (.49, .12, .473), (.49, .088, .473), .005, 'steel')] + rows('Pressure gauges', (-.09, .09), (0, .038, .419), (0, -.004, .419), .006, 'brass'),
    'cold_store_cooler': [('Temperature sensor', (-.856, -.15, .3), (-.798, -.15, .3), .006, 'steel')],
    'emergency_generator': [('Belts and pulleys', (.782, .156, .959), (.765, .09, .959), .012, 'steel')] + [('Terminal and control box', (-1.76, y, 1.25), (-1.84, y, 1.23), .02, 'steel') for y in (-.12, .12)],
    'emergency_switchboard': [('Mounting plates', (.155, -.27, z), (.155, -.297, z), .008, 'galv') for z in (.4, 1.76)] + [('Transfer controller', (-.745, -.192, 1.995), (-.78, -.192, 2.06), .008, 'galv'), ('Undervoltage relays', (-1.445, -.192, 1.995), (-1.48, -.192, 2.06), .008, 'galv')],
    'frequency_converter': [('Grid-side power modules', (-1.71, -.375, .39), (-1.69, -.325, .39), .01, 'copper')] + [('Machine-side power modules', (.69, -.375, .39), (.71, -.325, .39), .01, 'copper')],
    'galley_dishwasher': [('Basket with plates', (.216, y, .824), (.189, y, .824), .004, 'stainless') for y in (-.06, .06)],
    'galley_refrigerator': [('Fan', (-.11, .16, 1.806), (-.11, .16, 1.762), .012, 'galv'), ('Cabinet', (-.03, -.29, .24), (-.03, -.29, 1.68), .006, 'stainless'), ('Cabinet', (.03, -.29, .24), (.03, -.29, 1.68), .006, 'stainless')],
    'hv_switchboard': [('Protection relays and terminals', (-1.425, -.391, 1.665), (-1.425, -.39, 1.61), .012, 'galv'), ('Voltage transformers', (-1.44, -.5, .152), (-1.482, -.5, .14), .015, 'galv')],
    'immersion_suit': [('Buddy line', (.11, -.193, .994), (.128, -.192, 1.021), .004, 'cyellow'), ('Zip', (-.006, .045, 1.349), (-.006, .08, 1.352), .005, 'dark')],
    'insulation_tester': [('Box cover', (.362, -.306, .555), (.306, -.3, .604), .006, 'dark')],
    'lifeboat_davit': [('Emergency store', (3.01, -.3, 1.87), (2.89, -.3, 1.87), .02, 'white')],
    'navigation_console': rows('Power supplies and terminals', (0,), (-1.735, .285, .35), (-1.793, .3, .35), .01) + [('Alarm panel', (-.545, .335, 1.389), (-.515, .302, 1.389), .012, 'dark')],
    'radio_console': [('Fuse board', (.795, .1, .26), (.893, .1, .26), .01, 'galv')],
    'reefer_board': [('Mounting plates', (-.35, -.192, z), (-.35, -.135, z), .01, 'galv') for z in (.4,)] + [('Heaters', (-1.37, .15, .185), (-1.37, .15, .1), .01, 'galv'), ('Monitoring unit', (-1.09, -.3, .709), (-1.09, -.417, .709), .01, 'galv')],
    'reefer_container': [('Defrost heaters', (x, y, 1.523), (x, y, 1.555), .008, 'steel') for x in (-5.384, -5.504) for y in (-.878, .878)],
    'satellite_receiver': [('Receiver case', (.585, .04, .518), (.585, .04, .486), .005, 'steel')],
    'shaft_generator': [(f'End cover, {e}', (s * 1.255, y, z), (s * 1.205, y, z), .014, 'steel') for e, s, y in (('aft', -1, .75), ('forward', 1, -.75)) for z in (2.15,)],
    'signal_cabinet': [('Signal cables', (-.422, .104, .698), (-.391, .123, .698), .005, 'black')],
    'transformer': [('Yoke clamps, upper', (x, .22, 1.911), (x, .185, 1.911), .015, 'steel') for x in (-.868, .868)],
    'tumble_dryer': [('Heat guards', (-.06, .36, .905), (-.06, .36, .855), .008, 'galv'), ('Heater', (-.24, .275, .62), (-.24, .245, .62), .008, 'galv')],
    'variable_speed_drive': [('Terminals', (x, -.09, .087), (x, -.09, .114), .004, 'dark') for x in (-.13, .152)],
    'voyage_recorder': [('Label', (x, -.166, .23), (x, -.13, .23), .004, 'steel') for x in (-.08, .08)] + [('Locating beacon', (-.042, -.16, .386), (-.042, -.159, .421), .006, 'steel')],
    'washing_machine': [('Springs and dampers', (s * .246, 0, .936), (s * .217, 0, .908), .006, 'steel') for s in (-1, 1)] + [('Water valves', (x, .33, 1.16), (x, .33, 1.196), .006, 'galv') for x in (-.167, -.267)],
}
FEET = {
    'battery_container': [('Liquid cooling unit', [(2.24, -.24), (2.24, .2)], .16, .21, .04, 'dark'), ('Fire suppression', [(2.62, -.62)], .16, .21, .05, 'dark')],
    'frequency_converter': [('Line reactors', [(-1.55, .2), (-1.55, .3)], .2, .29, .03, 'galv')],
    'radio_console': [('Charger', [(-.74, -.04), (-.56, -.04)], .085, .125, .012, 'galv')],
    'tumble_dryer': [('Exhaust duct', [(-.2, .41)], .055, .14, .02, 'galv'), ('Fan', [(-.2, -.04)], .055, .1, .015, 'galv')],
}
# Rails, shelves and floor plates: model: [(label, (x0, x1, y0, y1, z0, z1), material)]
RAILS = {
    'air_handling_unit': [('Drop catcher', (-.6, -.44, -.53, .55, .245, .28), 'galv'), ('Filters', (-1.47, -1.43, -.95, .95, 1.34, 1.385), 'galv')] + [('Fan housing', (x - .02, x + .02, -.27, -.23, .3, .47), 'galv') for x in (1.25, 1.65)],
    'battery_24v': [('Charger cabinet', (.21, .79, -.108, -.092, .36, .376), 'galv')],
    'frequency_converter': [('Framework', (-2.4, 2.4, -.54, .54, .13, .202), 'galv'), ('Framework', (-1.78, -.62, .12, .36, .985, 1.002), 'galv')],
    'hv_switchboard': [('Framework', (-1.46, 1.46, .33, .39, .14, .195), 'galv')],
    'sync_panel': [('Automatic synchronizer', (-.27, .42, .095, .11, 1.48, 1.82), 'galv')],
}
def fit(name):
    """Add the brackets of a model that has just been drawn, in the scale it was drawn at."""
    def box(label, lo, hi, mat):
        p = next((p for p in S.parts if p.label == label), None); assert p, f'{name}: no part {label}'
        b = len(p.v); k = p.inst[0] # a part with several copies gets the bracket on each of them
        p.v += [S.M @ V((x, y, z)) - k for x in (lo[0], hi[0]) for y in (lo[1], hi[1]) for z in (lo[2], hi[2])]
        p.f += [[b + i for i in f] for f in ((0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3))]; p.m += [mat] * 6; p.solid += [b] * 6
    for label, a, b, h, mat in TIES.get(name, []): box(label, [min(p, q) - h for p, q in zip(a, b)], [max(p, q) + h for p, q in zip(a, b)], mat)
    for label, (x0, x1, y0, y1, z0, z1), mat in RAILS.get(name, []): box(label, (x0, y0, z0), (x1, y1, z1), mat)
    for label, at, z0, z1, h, mat in FEET.get(name, []): [box(label, (x - h, y - h, z0), (x + h, y + h, z1), mat) for x, y in at]
