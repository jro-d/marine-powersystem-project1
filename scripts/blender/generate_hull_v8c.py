"""
V8-C  "Modern Feeder (high detail)"  ->  public/models/blender-hull-V8C.glb

A contemporary feeder container ship: deep-blue topsides with weathering (rust weeps under plate seams, grime),
black boot-top, raised forecastle with bulwark + cap rail and breakwater, bigger bulb, more flare and stem rake,
fire main along the deck, vents / air pipes / manholes, framed windows, tripod mast with radomes and antennas,
SCR casings on the funnel, free-fall lifeboat on a stern ramp, rescue-boat davit, life-raft canisters,
sea chests and everything from V8-A underneath.

Run:  blender --background --python scripts/blender/generate_hull_v8c.py      (or: npm run build:hull:v8c)
"""
import os, sys, importlib
_here = os.path.dirname(os.path.abspath(__file__)) if "__file__" in globals() and os.path.exists(os.path.abspath(__file__)) else os.path.join(os.getcwd(), "scripts", "blender")
sys.path.insert(0, _here)
import hull_lib  # noqa: E402
importlib.reload(hull_lib)

CONFIG = dict(
    name="Sietas Type 168a Geared Feeder",
    export="blender-hull-V8C.glb",
    ship_name="ASCEND MARINER",
    seed=168,
    form=dict(stretch=6.0, beam_scale=1.15, keel_drop=0.5, bulb=1.16, flare=1.18, stem_rake=1.95,
              fc_rise=0.28, fc_step=1.0, fc_step_x=18.0, bulwark=0.48),
    palette=dict(
        # Linear RGB calibrated to the Sietas Type 168a reference renders (slate-navy topsides,
        # oxide-red antifouling, crisp white boot-top stripe, weathered marine grey decks & cranes)
        topsides=(0.032, 0.068, 0.115), bottom=(0.24, 0.044, 0.034), boot=(0.86, 0.88, 0.90), boot_band=(-1.31, -1.17),
        deck=(0.17, 0.20, 0.22), hatch=(0.24, 0.26, 0.28), house=(0.86, 0.88, 0.90), house_deck=(0.21, 0.23, 0.25),
        window=(0.008, 0.022, 0.040), funnel=(0.86, 0.88, 0.90), funnel_band=(0.055, 0.072, 0.090), hardware=(0.07, 0.08, 0.095),
        crane=(0.35, 0.38, 0.42), accent=(0.30, 0.33, 0.37), rail=(0.74, 0.77, 0.79), pad=(0.03, 0.30, 0.42),
        internal=(0.10, 0.22, 0.28), grating=(0.16, 0.19, 0.22)),
    textures=dict(rust=0.10, grime=0.09, deck_wear=0.10, frame_lines=0.04),
    features=["bilge_keels", "anodes", "sea_chests", "markings", "deck_fittings", "fire_main", "window_frames",
              "modern_mast", "freefall", "funnel_detail", "bulwark_cap", "sietas_168a", "tanks"],
)

if __name__ == "__main__":
    hull_lib.build(CONFIG)
