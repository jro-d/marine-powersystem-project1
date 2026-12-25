"""
hull_lib.py - generator for the V8 vessel hull GLB.

The variant script (generate_hull_v8c.py) only holds a config dict and calls build(config).
Everything else lives here: the hull form, procedural textures, internal structure, outfitting and export.

Axes (Blender):  X = stern -> bow,  Y = +port / -starboard,  Z = up.
Exported with export_yup=True, so in Three.js:  x = X,  y = Z,  z = -Y.
That matches src/vessel/vessel-layout.ts (x stern->bow, y up, z port(-) / starboard(+)).

Every position shared with the app (decks, waterline, keel, bulkheads, house, cargo bays, shaft line, rudder stock,
bow thruster tunnel, equipment slots and their display scale) comes from src/vessel/general-arrangement.json, the same
file the app reads. Change the ship there, not here. That file uses three.js axes; the constants below convert them.
Object / material names carry the keywords src/vessel/hull-style.ts uses to pick the translucency.
"""
import bpy  # type: ignore
import bmesh  # type: ignore
import json
import math
import os
import sys
import time
import numpy as np
from mathutils import Vector, Matrix  # type: ignore
from mathutils.bvhtree import BVHTree  # type: ignore

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
PROJECT_ROOT = os.path.abspath(os.path.join(SCRIPT_DIR, "..", ".."))
MODELS_DIR = os.path.join(PROJECT_ROOT, "public", "models")
GA_JSON = os.path.join(SCRIPT_DIR, "v8c-general-arrangement.json")  # frozen spec of the retired V8-C hull
with open(GA_JSON, encoding="utf-8") as _f:
    GA = json.load(_f)

# three.js heights (y) are Blender Z; three.js x is Blender X.
DECK_Z = GA["hull"]["mainDeck"]
WL_Z = GA["hull"]["waterline"]
KEEL_Z = GA["hull"]["keel"]
TANKTOP_Z = GA["hull"]["tankTop"]
BULKHEADS = [b["x"] for b in GA["bulkheads"]]
_H = GA["house"]
_H_DECKS = _H["decks"]
HOUSE = dict(
    x0=_H["minX"], x1=_H["maxX"], hw=_H["halfWidth"],
    decks=_H_DECKS,
    d1=_H_DECKS[0], d2=_H_DECKS[1], d3=_H_DECKS[2],
    d_bridge=_H_DECKS[-1],
    roof=_H["wheelhouseRoof"],
)
BAYS = GA["cargo"]["bays"]
BAY_LEN, BAY_HW = GA["cargo"]["hatchLength"], GA["cargo"]["hatchHalfWidth"]
CARGO_ROWS, CARGO_ROW_PITCH = GA["cargo"]["rows"], GA["cargo"]["rowPitch"]
PROP_X, SHAFT_Z = GA["propulsion"]["propellerX"], GA["propulsion"]["shaftY"]
RUDDER_STOCK_X = GA["propulsion"]["rudderStockX"]
# Steering gear room aft of the aft-peak bulkhead: flat over the aft peak tank, ladder + deck scuttle at accessX.
STEER_FLAT_Z = GA["steeringGear"]["flatY"]
STEER_ACCESS_X = GA["steeringGear"]["accessX"]
# Bow thruster: forward of the collision bulkhead where the bow is still nearly wall-sided, ~1 D below the waterline.
# The app's 'bow' slot puts its impeller hub on this axis.
BT_X, BT_Z, BT_R = GA["bowThruster"]["x"], GA["bowThruster"]["y"], GA["bowThruster"]["diameter"] / 2


def clamp01(t):
    return max(0.0, min(1.0, t))


def smoothstep(e0, e1, x):
    t = clamp01((x - e0) / (e1 - e0))
    return t * t * (3.0 - 2.0 * t)


def mix(a, b, t):
    return a + (b - a) * t


def V(x, y=0.0, z=0.0):
    return Vector((float(x), float(y), float(z)))


# ==================================================================================================
# 1. SCENE + LAYOUT
# ==================================================================================================
def reset_scene():
    for coll in (bpy.data.objects, bpy.data.meshes, bpy.data.materials, bpy.data.images, bpy.data.curves,
                 bpy.data.lights, bpy.data.cameras):
        for item in list(coll):
            coll.remove(item)


def equipment_scale(eid):
    return GA["equipmentScale"]["overrides"].get(eid, GA["equipmentScale"]["default"])


def load_layout():
    """Equipment slots from general-arrangement.json -> list of display boxes in BLENDER coordinates."""
    items = []
    for eid, e in GA["equipment"].items():
        p, s = e["position"], e["size"]
        r = math.radians(e.get("rotationDeg", 0.0))
        k = equipment_scale(eid)
        sx, sy, sz = s[0] * k, s[1] * k, s[2] * k
        if abs(math.sin(r)) > 0.5:
            sx, sz = sz, sx
        # Three (x, y, z) -> Blender (x, -z, y)
        items.append(dict(id=eid, space=e["space"], rot=r,
                          x0=p[0] - sx / 2, x1=p[0] + sx / 2,
                          y0=-(p[2] + sz / 2), y1=-(p[2] - sz / 2),
                          z0=p[1], z1=p[1] + sy, cx=p[0], cy=-p[2]))
    return items


# ==================================================================================================
# 2. PROCEDURAL TEXTURES (numpy -> packed images, exported inside the GLB)
# ==================================================================================================
def _vnoise(h, w, cy, cx, rng):
    g = rng.random((cy, cx)).astype(np.float32)
    ys = (np.arange(h) + 0.5) * cy / h
    xs = (np.arange(w) + 0.5) * cx / w
    y0 = np.floor(ys).astype(int)
    x0 = np.floor(xs).astype(int)
    fy = ys - y0
    fx = xs - x0
    fy = fy * fy * (3 - 2 * fy)
    fx = fx * fx * (3 - 2 * fx)
    y0m, y1m, x0m, x1m = y0 % cy, (y0 + 1) % cy, x0 % cx, (x0 + 1) % cx
    a = g[y0m][:, x0m]
    b = g[y0m][:, x1m]
    c = g[y1m][:, x0m]
    d = g[y1m][:, x1m]
    top = a + (b - a) * fx[None, :]
    bot = c + (d - c) * fx[None, :]
    return top + (bot - top) * fy[:, None]


def fbm(h, w, cy, cx, octaves, rng, gain=0.5):
    total = np.zeros((h, w), np.float32)
    amp, norm = 1.0, 0.0
    for o in range(octaves):
        total += amp * _vnoise(h, w, cy * 2 ** o, cx * 2 ** o, rng)
        norm += amp
        amp *= gain
    return total / norm


def _normal_from_height(hgt, strength):
    dx = (np.roll(hgt, -1, 1) - np.roll(hgt, 1, 1)) * 0.5
    dy = (np.roll(hgt, -1, 0) - np.roll(hgt, 1, 0)) * 0.5
    n = np.dstack([-dx * strength, -dy * strength, np.ones_like(hgt)])
    n /= np.linalg.norm(n, axis=2, keepdims=True)
    return n * 0.5 + 0.5


def make_image(name, rgb, non_color=False):
    h, w = rgb.shape[:2]
    img = bpy.data.images.new(name, width=w, height=h, alpha=False)
    rgba = np.dstack([np.clip(rgb, 0, 1), np.ones((h, w), np.float32)]).astype(np.float32)
    img.pixels.foreach_set(rgba.ravel())
    img.pack()
    if non_color:
        img.colorspace_settings.name = "Non-Color"
    return img


def _lin(c):
    """Palette colours are linear (like Principled Base Color); textures are stored sRGB, so encode them."""
    return np.array([x ** (1 / 2.2) if x > 0 else 0 for x in c[:3]], np.float32)


def _pack_orm(rough, metal, seam_ao=None):
    """Pack glTF ORM map (Non-Color): R = seam/crevice AO, G = roughness, B = metallic."""
    h, w = rough.shape[:2]
    r = np.ones((h, w), np.float32) if seam_ao is None else np.clip(seam_ao, 0.0, 1.0).astype(np.float32)
    g = np.clip(rough, 0.0, 1.0).astype(np.float32)
    b = np.full((h, w), float(metal), np.float32) if np.isscalar(metal) else np.clip(metal, 0.0, 1.0).astype(np.float32)
    return np.dstack([r, g, b])


def tex_plating(name, color, seed, tile_u=8.0, tile_v=4.0, width=1024, height=512, plate_len=4.0, strake=2.0,
                frame_sp=0.5, frame_lines=0.0, rust=0.0, grime=0.0, mottle=0.05, bead=1.0,
                base_rough=0.50, base_metal=0.10):
    """Welded shell plating (power-of-two): albedo, normal, packed ORM (R=seam AO, G=roughness, B=metallic)."""
    rng = np.random.default_rng(seed)
    W, H = int(width), int(height)
    x = (np.arange(W) + 0.5) * (tile_u / W)
    v = (np.arange(H) + 0.5) * (tile_v / H)
    X, Vv = np.meshgrid(x, v)
    s_idx = np.floor(Vv / strake)
    dv = np.minimum(Vv % strake, strake - Vv % strake)
    off = (s_idx % 2) * plate_len * 0.5
    du = (X - off) % plate_len
    du = np.minimum(du, plate_len - du)
    sw = 0.0085
    seam = np.maximum(np.exp(-(dv / sw) ** 2), np.exp(-(du / sw) ** 2))
    # Crevice AO band right alongside welded plate overlaps
    ao_seam = np.maximum(np.exp(-(dv / 0.036) ** 2), np.exp(-(du / 0.036) ** 2))
    dish = 0.5 * (1 - np.cos(2 * np.pi * X / frame_sp))
    n1 = fbm(H, W, int(tile_v * 2), int(tile_u * 2), 5, rng)
    n2 = fbm(H, W, int(tile_v * 14), int(tile_u * 14), 3, rng)
    hgt = bead * seam * 1.05 - dish * 0.72 * (1 - seam) + (n2 - 0.5) * 0.14
    base = _lin(color)
    shade = (1.0 - mottle) + mottle * 2 * n1 + 0.022 * (n2 - 0.5)
    shade = shade * (1 - 0.10 * seam - 0.025 * ao_seam)
    if frame_lines > 0:
        fl = np.exp(-(((X + frame_sp / 2) % frame_sp - frame_sp / 2) / 0.010) ** 2)
        shade = shade * (1 - frame_lines * fl)
        hgt -= frame_lines * 0.20 * fl
    albedo = base[None, None, :] * shade[:, :, None]
    rough_map = np.full((H, W), base_rough, np.float32)
    rough_map += (n1 - 0.5) * 0.12 + seam * 0.20 + (n2 - 0.5) * 0.05
    metal_map = np.full((H, W), base_metal, np.float32)
    seam_ao_map = np.clip(1.0 - 0.18 * seam - 0.10 * ao_seam, 0.72, 1.0)
    if rust > 0 or grime > 0:
        streak = np.zeros((H, W), np.float32)
        n_streaks = max(4, int(10 * tile_u / 8))
        for _ in range(n_streaks):
            x0 = rng.uniform(0, tile_u)
            si = rng.integers(1, int(tile_v / strake) + 1)
            v0 = si * strake - 0.02
            L = rng.uniform(0.30, 1.05)
            wid = rng.uniform(0.015, 0.048)
            ddx = ((X - x0 + tile_u / 2) % tile_u) - tile_u / 2
            t = (v0 - Vv) / L
            m = (t > 0) & (t < 1)
            streak += np.where(m, np.exp(-(ddx / wid) ** 2) * (1 - np.clip(t, 0, 1)) ** 1.8, 0) * rng.uniform(0.45, 0.85)
        streak = np.clip(streak * (0.6 + 0.7 * n2), 0, 1)
        rust_c = _lin((0.42, 0.19, 0.07))
        r_mask = np.clip(rust * streak, 0, 1)
        a = r_mask[:, :, None]
        albedo = albedo * (1 - a) + rust_c[None, None, :] * a
        g_mask = np.clip(grime * (n1 - 0.42), 0, 1)
        albedo = albedo * (1 - 0.40 * g_mask[:, :, None])
        rs_mask = np.clip(rust * 0.35 * seam * (n2 > 0.60), 0, 1)
        albedo = albedo * (1 - rs_mask[:, :, None]) + rust_c[None, None, :] * rs_mask[:, :, None]
        rough_map = np.clip(rough_map + r_mask * 0.34 + g_mask * 0.18 + rs_mask * 0.25, 0.24, 0.94)
        # Rust and grime are dielectric (suppress painted-metal specular response locally)
        metal_map = np.clip(metal_map * (1.0 - 0.85 * np.maximum(r_mask, rs_mask)) * (1.0 - 0.35 * g_mask), 0.0, 1.0)
    else:
        rough_map = np.clip(rough_map, 0.26, 0.90)
    orm_rgb = _pack_orm(rough_map, metal_map, seam_ao_map)
    return (make_image(name + "_albedo", albedo),
            make_image(name + "_normal", _normal_from_height(hgt, 0.70), non_color=True),
            make_image(name + "_orm", orm_rgb, non_color=True))


def tex_deck(name, color, seed, tile=4.0, size=1024, plate=2.0, stiff=0.0, wear=0.12, walkway=None,
             base_rough=0.74, base_metal=0.05):
    """Non-skid painted deck (power-of-two): albedo, normal, packed ORM (R=seam AO, G=roughness, B=metallic)."""
    rng = np.random.default_rng(seed)
    W = H = int(size)
    x = (np.arange(W) + 0.5) * (tile / W)
    X, Y = np.meshgrid(x, x)
    du = np.minimum(X % plate, plate - X % plate)
    off = (np.floor(X / plate) % 2) * plate * 0.5
    dv = (Y - off) % plate
    dv = np.minimum(dv, plate - dv)
    seam = np.maximum(np.exp(-(du / 0.008) ** 2), np.exp(-(dv / 0.008) ** 2))
    ao = np.maximum(np.exp(-(du / 0.028) ** 2), np.exp(-(dv / 0.028) ** 2))
    grit = rng.random((H, W)).astype(np.float32)
    grit = (grit + np.roll(grit, 1, 0) + np.roll(grit, 1, 1)) / 3
    n1 = fbm(H, W, int(tile * 2), int(tile * 2), 5, rng)
    hgt = seam * 0.85 + (grit - 0.5) * 0.42
    seam_ao_map = np.clip(1.0 - 0.22 * seam - 0.12 * ao, 0.68, 1.0)
    if stiff > 0:
        rib = np.exp(-((((X + stiff / 2) % stiff) - stiff / 2) / 0.026) ** 2)
        rib_ao = np.exp(-((((X + stiff / 2) % stiff) - stiff / 2) / 0.055) ** 2)
        hgt += rib * 3.4
        shade_rib = 1.0 + 0.06 * rib - 0.10 * rib_ao
        seam_ao_map = np.clip(seam_ao_map * (1.0 - 0.14 * (rib_ao - rib * 0.8).clip(0, 1)), 0.62, 1.0)
    else:
        shade_rib = 1.0
    shade = (0.93 + 0.12 * (n1 - 0.5) + 0.06 * (grit - 0.5)) * shade_rib
    shade *= 1 - 0.22 * seam - 0.06 * ao
    scuff = np.clip((fbm(H, W, int(tile * 6), int(tile * 6), 3, rng) - 0.66) * 4, 0, 1) * wear
    base = _lin(color)
    steel = _lin((0.40, 0.39, 0.38))
    albedo = base[None, None, :] * shade[:, :, None]
    albedo = albedo * (1 - scuff[:, :, None]) + steel[None, None, :] * scuff[:, :, None]
    if walkway:
        band = np.exp(-(((Y % tile) - tile * 0.5) / 0.03) ** 2)
        stripe = _lin(walkway)
        albedo = albedo * (1 - 0.22 * band[:, :, None]) + stripe[None, None, :] * (0.22 * band[:, :, None])
    rough_map = np.clip(base_rough + (grit - 0.5) * 0.16 - scuff * 0.28 + seam * 0.14, 0.34, 0.94)
    # Scuffed traffic lanes slightly expose bare painted-through steel sheen
    metal_map = np.clip(base_metal + scuff * 0.32, 0.0, 0.65)
    orm_rgb = _pack_orm(rough_map, metal_map, seam_ao_map)
    return (make_image(name + "_albedo", albedo),
            make_image(name + "_normal", _normal_from_height(hgt, 1.35), non_color=True),
            make_image(name + "_orm", orm_rgb, non_color=True))


def tex_paint(name, color, seed, tile=2.0, size=512, panel=0.0, grime=0.0, mottle=0.04,
              base_rough=0.44, base_metal=0.05):
    """Generic painted steel (power-of-two): albedo, normal, packed ORM (R=seam AO, G=roughness, B=metallic)."""
    rng = np.random.default_rng(seed)
    W = H = int(size)
    x = (np.arange(W) + 0.5) * (tile / W)
    X, Y = np.meshgrid(x, x)
    n1 = fbm(H, W, max(2, int(tile * 2)), max(2, int(tile * 2)), 5, rng)
    n2 = fbm(H, W, max(8, int(tile * 8)), max(8, int(tile * 8)), 2, rng)
    hgt = (n2 - 0.5) * 0.36
    shade = (1 - mottle) + mottle * 2 * n1
    seam_ao_map = np.ones((H, W), np.float32)
    if panel > 0:
        pl = np.exp(-((((X + panel / 2) % panel) - panel / 2) / 0.005) ** 2)
        pl_h = np.exp(-((((Y + panel * 1.5) % (panel * 3.0)) - panel * 1.5) / 0.005) ** 2)
        seam = np.maximum(pl, pl_h * 0.65)
        hgt += seam * 1.05
        shade *= 1 - 0.11 * seam
        seam_ao_map = np.clip(1.0 - 0.18 * seam, 0.78, 1.0)
    g_mask = np.zeros((H, W), np.float32)
    if grime > 0:
        streak = fbm(H, W, max(2, int(tile * 2)), max(4, int(tile * 6)), 4, rng)
        g_mask = np.clip(streak - 0.48, 0, 1) * grime
        shade *= 1 - 0.45 * g_mask
    albedo = _lin(color)[None, None, :] * shade[:, :, None]
    rough_map = np.clip(base_rough + (n1 - 0.5) * 0.10 + g_mask * 0.22, 0.26, 0.88)
    metal_map = np.clip(base_metal * (1.0 - 0.45 * g_mask), 0.0, 1.0)
    orm_rgb = _pack_orm(rough_map, metal_map, seam_ao_map)
    return (make_image(name + "_albedo", albedo),
            make_image(name + "_normal", _normal_from_height(hgt, 0.65), non_color=True),
            make_image(name + "_orm", orm_rgb, non_color=True))


def tex_louver(name, color=(0.08, 0.09, 0.11), seed=77, size=256, slats=12, base_rough=0.52, base_metal=0.35):
    """Horizontal marine HVAC/intake louver grille (power-of-two): albedo, normal, packed ORM."""
    W = H = int(size)
    v = (np.arange(H) + 0.5) / H
    phase = (v * slats) % 1.0
    hgt = phase * 2.0 - 1.0
    slat_shadow = (0.22 + 0.78 * np.clip((phase - 0.12) / 0.72, 0, 1))[:, None].repeat(W, axis=1)
    rng = np.random.default_rng(seed)
    n = fbm(H, W, 6, 6, 3, rng)
    albedo = _lin(color)[None, None, :] * (slat_shadow * (0.94 + 0.12 * n))[:, :, None]
    rough_map = np.clip(base_rough + (1 - slat_shadow) * 0.30, 0.32, 0.90)
    metal_map = np.full((H, W), base_metal, np.float32) * (0.45 + 0.55 * slat_shadow)
    orm_rgb = _pack_orm(rough_map, metal_map, np.clip(0.35 + 0.65 * slat_shadow, 0.35, 1.0))
    return (make_image(name + "_albedo", albedo),
            make_image(name + "_normal", _normal_from_height(hgt.reshape(-1, 1).repeat(W, axis=1), 3.0), non_color=True),
            make_image(name + "_orm", orm_rgb, non_color=True))


def tex_rope(name, color=(0.66, 0.58, 0.44), seed=91, size=256, base_rough=0.86):
    """Braided marine hawser rope wrap (power-of-two): albedo, normal, packed ORM."""
    W = H = int(size)
    u = np.arange(W) / W
    v = np.arange(H) / H
    U, Vv = np.meshgrid(u, v)
    coil = 0.5 + 0.5 * np.sin(2 * np.pi * U * 20.0)
    strand = 0.5 + 0.5 * np.sin(2 * np.pi * (U * 20.0 * 1.5 + Vv * 14.0))
    hgt = coil * 0.75 + strand * 0.25
    shade = 0.55 + 0.45 * hgt
    albedo = _lin(color)[None, None, :] * shade[:, :, None]
    rough_map = np.clip(base_rough - 0.10 * hgt, 0.65, 0.96)
    orm_rgb = _pack_orm(rough_map, 0.0, np.clip(0.50 + 0.50 * hgt, 0.50, 1.0))
    return (make_image(name + "_albedo", albedo),
            make_image(name + "_normal", _normal_from_height(hgt, 2.2), non_color=True),
            make_image(name + "_orm", orm_rgb, non_color=True))


def tex_grating(name, color, seed, size=256, tile=1.0, base_rough=0.50, base_metal=0.50):
    """Open-grid floor grating (power-of-two): albedo, normal, packed ORM."""
    rng = np.random.default_rng(seed)
    W = H = int(size)
    x = (np.arange(W) + 0.5) * (tile / W)
    X, Y = np.meshgrid(x, x)
    bar = np.exp(-((((X + 0.015) % 0.03) - 0.015) / 0.004) ** 2)
    cross = np.exp(-((((Y + 0.05) % 0.10) - 0.05) / 0.005) ** 2)
    g = np.maximum(bar, cross)
    n = fbm(H, W, 4, 4, 3, rng)
    shade = 0.35 + 0.65 * g
    shade *= 0.9 + 0.2 * n
    albedo = _lin(color)[None, None, :] * shade[:, :, None]
    rough_map = np.clip(base_rough + (1.0 - g) * 0.30 + (n - 0.5) * 0.10, 0.28, 0.92)
    metal_map = base_metal * (0.35 + 0.65 * g)
    orm_rgb = _pack_orm(rough_map, metal_map, np.clip(0.32 + 0.68 * g, 0.32, 1.0))
    return (make_image(name + "_albedo", albedo),
            make_image(name + "_normal", _normal_from_height(g * 2.0, 1.0), non_color=True),
            make_image(name + "_orm", orm_rgb, non_color=True))


# ==================================================================================================
# 3. MATERIALS
# ==================================================================================================
def _get_gltf_output_group():
    ng = bpy.data.node_groups.get("glTF Material Output")
    if ng is None:
        ng = bpy.data.node_groups.new("glTF Material Output", "ShaderNodeTree")
        ng.interface.new_socket(name="Occlusion", in_out="INPUT", socket_type="NodeSocketFloat")
    return ng


def make_mat(name, color, rough=0.55, metal=0.1, tex=None, normal_strength=0.6, emit=0.0, alpha=1.0):
    m = bpy.data.materials.new(name)
    m.use_backface_culling = False
    rgba = (color[0], color[1], color[2], alpha)
    m.diffuse_color = rgba
    nt = m.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = rgba
    bsdf.inputs["Roughness"].default_value = rough
    bsdf.inputs["Metallic"].default_value = metal
    if alpha < 0.999:
        bsdf.inputs["Alpha"].default_value = alpha
        if hasattr(m, "surface_render_method"):
            m.surface_render_method = "BLENDED"
        if hasattr(m, "blend_method"):
            try:
                m.blend_method = "BLEND"
            except Exception:
                pass
    if emit > 0:
        if "Emission Color" in bsdf.inputs:
            bsdf.inputs["Emission Color"].default_value = rgba
            bsdf.inputs["Emission Strength"].default_value = emit
    if tex:
        albedo = tex[0]
        normal = tex[1] if len(tex) > 1 else None
        orm = tex[2] if len(tex) > 2 else None
        uv0 = nt.nodes.new("ShaderNodeUVMap")
        uv0.uv_map = "UVMap"
        uv0.location = (-900, 120)
        t = nt.nodes.new("ShaderNodeTexImage")
        t.image = albedo
        t.location = (-600, 300)
        nt.links.new(uv0.outputs["UV"], t.inputs["Vector"])
        nt.links.new(t.outputs["Color"], bsdf.inputs["Base Color"])
        if orm is not None:
            tr = nt.nodes.new("ShaderNodeTexImage")
            tr.image = orm
            tr.location = (-600, 60)
            nt.links.new(uv0.outputs["UV"], tr.inputs["Vector"])
            sep = nt.nodes.new("ShaderNodeSeparateColor")
            sep.location = (-320, 60)
            nt.links.new(tr.outputs["Color"], sep.inputs["Color"])
            # Packed glTF ORM: R=seam AO, G=roughness, B=metallic
            nt.links.new(sep.outputs["Green"], bsdf.inputs["Roughness"])
            nt.links.new(sep.outputs["Blue"], bsdf.inputs["Metallic"])
            grp = nt.nodes.new("ShaderNodeGroup")
            grp.node_tree = _get_gltf_output_group()
            grp.location = (180, -180)
            nt.links.new(sep.outputs["Red"], grp.inputs["Occlusion"])
        if normal is not None:
            tn = nt.nodes.new("ShaderNodeTexImage")
            tn.image = normal
            tn.location = (-600, -180)
            nt.links.new(uv0.outputs["UV"], tn.inputs["Vector"])
            nm = nt.nodes.new("ShaderNodeNormalMap")
            nm.inputs["Strength"].default_value = normal_strength
            nm.location = (-300, -180)
            nt.links.new(tn.outputs["Color"], nm.inputs["Color"])
            nt.links.new(nm.outputs["Normal"], bsdf.inputs["Normal"])
    return m


# ==================================================================================================
# 4. MESH BUILDER  (bmesh accumulator: many primitives -> one object per functional group)
# ==================================================================================================
_BOX_CORNERS = [(-1, -1, -1), (1, -1, -1), (1, 1, -1), (-1, 1, -1), (-1, -1, 1), (1, -1, 1), (1, 1, 1), (-1, 1, 1)]
_BOX_FACES = [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]


def _basis(d):
    d = d.normalized()
    helper = V(0, 0, 1) if abs(d.z) < 0.9 else V(1, 0, 0)
    a = helper.cross(d).normalized()
    b = d.cross(a)
    return a, b, d


def rot_z(a):
    return Matrix.Rotation(a, 3, "Z")


def rot_y(a):
    return Matrix.Rotation(a, 3, "Y")


def rot_x(a):
    return Matrix.Rotation(a, 3, "X")


class Builder:
    ALL = []

    def __init__(self, name, uv_scale=0.5, sharp_deg=38.0, recalc=True, bevel=0.0):
        self.name = name
        self.bm = bmesh.new()
        self.uv = self.bm.loops.layers.uv.new("UVMap")
        self.flag = self.bm.faces.layers.int.new("has_uv")
        self.mats = []
        self.uv_scale = uv_scale
        self.sharp = math.radians(sharp_deg)
        self.recalc = recalc
        self.bevel = bevel
        Builder.ALL.append(self)

    def slot(self, mat):
        if mat not in self.mats:
            self.mats.append(mat)
        return self.mats.index(mat)

    def vert(self, p):
        return self.bm.verts.new(p)

    def face(self, verts, mat, uvs=None):
        try:
            f = self.bm.faces.new(verts)
        except ValueError:
            return None
        f.material_index = self.slot(mat)
        if uvs:
            for lp, uv in zip(f.loops, uvs):
                lp[self.uv].uv = uv
            f[self.flag] = 1
        return f

    def poly(self, pts, mat, uvs=None):
        return self.face([self.vert(p) for p in pts], mat, uvs)

    # ---- primitives --------------------------------------------------------------------------
    def box(self, c, size, mat, R=None):
        c = Vector(c)
        hs = Vector(size) * 0.5
        vs = []
        for sx, sy, sz in _BOX_CORNERS:
            p = Vector((sx * hs.x, sy * hs.y, sz * hs.z))
            vs.append(self.vert(c + (R @ p if R else p)))
        for f in _BOX_FACES:
            self.face([vs[i] for i in f], mat)

    def box_between(self, x0, x1, y0, y1, z0, z1, mat):
        self.box(((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), (abs(x1 - x0), abs(y1 - y0), abs(z1 - z0)), mat)

    def cyl(self, p0, p1, r0, mat, r1=None, n=16, caps=True):
        p0, p1 = Vector(p0), Vector(p1)
        r1 = r0 if r1 is None else r1
        d = p1 - p0
        if d.length < 1e-6:
            return
        a, b, dn = _basis(d)
        ring0, ring1 = [], []
        for k in range(n):
            t = 2 * math.pi * k / n
            off = a * math.cos(t) + b * math.sin(t)
            ring0.append(self.vert(p0 + off * r0))
            ring1.append(self.vert(p1 + off * r1))
        L = d.length
        circ = 2 * math.pi * max(r0, r1)
        for k in range(n):
            k2 = (k + 1) % n
            u0, u1 = k / n * circ, (k + 1) / n * circ
            self.face([ring0[k], ring0[k2], ring1[k2], ring1[k]], mat,
                      [(u0 * self.uv_scale, 0), (u1 * self.uv_scale, 0), (u1 * self.uv_scale, L * self.uv_scale), (u0 * self.uv_scale, L * self.uv_scale)])
        if caps:
            if r1 > 1e-5:
                self.face(ring1, mat)
            if r0 > 1e-5:
                self.face(list(reversed(ring0)), mat)

    def tube(self, pts, r, mat, n=8, caps=True, closed=False):
        pts = [Vector(p) for p in pts]
        if len(pts) < 2:
            return
        rings = []
        prev_a = None
        for i, p in enumerate(pts):
            if closed:
                t = (pts[(i + 1) % len(pts)] - pts[i - 1])
            else:
                t = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)])
            t.normalize()
            if prev_a is None:
                a, b, _ = _basis(t)
            else:
                a = (prev_a - t * prev_a.dot(t)).normalized()
                b = t.cross(a)
            prev_a = a
            rings.append([self.vert(p + (a * math.cos(2 * math.pi * k / n) + b * math.sin(2 * math.pi * k / n)) * r) for k in range(n)])
        segs = len(pts) if closed else len(pts) - 1
        for i in range(segs):
            r0, r1 = rings[i], rings[(i + 1) % len(pts)]
            for k in range(n):
                k2 = (k + 1) % n
                self.face([r0[k], r0[k2], r1[k2], r1[k]], mat)
        if caps and not closed:
            self.face(rings[-1], mat)
            self.face(list(reversed(rings[0])), mat)

    def torus(self, c, axis, R, r, mat, n1=24, n2=8, arc=2 * math.pi):
        c = Vector(c)
        a, b, d = _basis(Vector(axis))
        full = arc >= 2 * math.pi - 1e-6
        cnt = n1 if full else n1 + 1
        rings = []
        for i in range(cnt):
            t = arc * i / n1
            radial = a * math.cos(t) + b * math.sin(t)
            centre = c + radial * R
            rings.append([self.vert(centre + (radial * math.cos(2 * math.pi * k / n2) + d * math.sin(2 * math.pi * k / n2)) * r) for k in range(n2)])
        segs = n1 if full else n1
        for i in range(segs):
            r0, r1 = rings[i], rings[(i + 1) % cnt]
            for k in range(n2):
                k2 = (k + 1) % n2
                self.face([r0[k], r1[k], r1[k2], r0[k2]], mat)

    def ellipsoid(self, c, radii, mat, R=None, nu=20, nv=10):
        c = Vector(c)
        rows = []
        for j in range(1, nv):
            phi = math.pi * j / nv - math.pi / 2
            row = []
            for i in range(nu):
                th = 2 * math.pi * i / nu
                p = Vector((math.cos(phi) * math.cos(th) * radii[0], math.cos(phi) * math.sin(th) * radii[1], math.sin(phi) * radii[2]))
                row.append(self.vert(c + (R @ p if R else p)))
            rows.append(row)
        bot = self.vert(c + ((R @ V(0, 0, -radii[2])) if R else V(0, 0, -radii[2])))
        top = self.vert(c + ((R @ V(0, 0, radii[2])) if R else V(0, 0, radii[2])))
        for i in range(nu):
            i2 = (i + 1) % nu
            self.face([bot, rows[0][i2], rows[0][i]], mat)
            self.face([top, rows[-1][i], rows[-1][i2]], mat)
            for j in range(len(rows) - 1):
                self.face([rows[j][i], rows[j][i2], rows[j + 1][i2], rows[j + 1][i]], mat)

    def loft(self, rings, mat, cap0=True, cap1=True, closed=True):
        vr = [[self.vert(Vector(p)) for p in ring] for ring in rings]
        n = len(vr[0])
        segs = n if closed else n - 1
        for i in range(len(vr) - 1):
            for k in range(segs):
                k2 = (k + 1) % n
                self.face([vr[i][k], vr[i][k2], vr[i + 1][k2], vr[i + 1][k]], mat)
        if cap0 and closed:
            self.face(list(reversed(vr[0])), mat)
        if cap1 and closed:
            self.face(vr[-1], mat)
        return vr

    def prism(self, pts, offset, mat):
        """Extrude a planar polygon loop by offset (sides + caps)."""
        off = Vector(offset)
        return self.loft([[Vector(p) for p in pts], [Vector(p) + off for p in pts]], mat)

    def strip(self, a_pts, b_pts, mat):
        """Quad strip between two polylines of equal length (open plate)."""
        va = [self.vert(Vector(p)) for p in a_pts]
        vb = [self.vert(Vector(p)) for p in b_pts]
        for i in range(len(va) - 1):
            self.face([va[i], va[i + 1], vb[i + 1], vb[i]], mat)

    def add_mesh(self, verts, faces, mat):
        vs = [self.vert(Vector(p)) for p in verts]
        for f in faces:
            self.face([vs[i] for i in f], mat)

    # ---- finish ------------------------------------------------------------------------------
    def finish(self):
        bm = self.bm
        if len(bm.faces) == 0:
            bm.free()
            return None
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
        bmesh.ops.dissolve_degenerate(bm, dist=1e-6, edges=bm.edges)
        if self.recalc:
            bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        bm.normal_update()
        s = self.uv_scale
        for f in bm.faces:
            f.smooth = True
            if not f[self.flag]:
                n = f.normal
                ax = max(range(3), key=lambda i: abs(n[i]))
                for lp in f.loops:
                    co = lp.vert.co
                    if ax == 0:
                        lp[self.uv].uv = (co.y * s, co.z * s)
                    elif ax == 1:
                        lp[self.uv].uv = (co.x * s, co.z * s)
                    else:
                        lp[self.uv].uv = (co.x * s, co.y * s)
        for e in bm.edges:
            if len(e.link_faces) == 2:
                try:
                    e.smooth = e.calc_face_angle(math.pi) < self.sharp
                except ValueError:
                    e.smooth = False
        bm.faces.layers.int.remove(self.flag)
        me = bpy.data.meshes.new(self.name)
        bm.to_mesh(me)
        bm.free()
        obj = bpy.data.objects.new(self.name, me)
        bpy.context.scene.collection.objects.link(obj)
        for m in self.mats:
            me.materials.append(m)
        if self.bevel > 0:
            md = obj.modifiers.new("Bevel", "BEVEL")
            md.width = self.bevel
            md.segments = 1
            md.limit_method = "ANGLE"
            md.angle_limit = math.radians(32.0)
            md.harden_normals = False
            wn = obj.modifiers.new("WeightedNormal", "WEIGHTED_NORMAL")
            wn.keep_sharp = True
        return obj


# ==================================================================================================
# 5. HULL FORM
# ==================================================================================================
class HullForm:
    """V7-derived lines (same envelope, so every equipment slot still fits) with:
       a true flat-of-bottom + round bilge midships, a lower stern counter that tucks the rudder under the hull,
       tunable bulb / flare / stem rake / forecastle, and even, girth-based row sampling (no staircase artefacts)."""

    def __init__(self, cfg):
        self.S = cfg.get("stretch", 6.0)
        self.BS = cfg.get("beam_scale", 1.15)
        self.KD = cfg.get("keel_drop", 0.5)
        self.bulb = cfg.get("bulb", 1.0)
        self.flare = cfg.get("flare", 1.0)
        self.rake = cfg.get("stem_rake", 1.62)
        self.fc_rise = cfg.get("fc_rise", 0.68)
        self.fc_step = cfg.get("fc_step", 0.0)
        self.fc_step_x = cfg.get("fc_step_x", 18.0)
        self.bulwark = cfg.get("bulwark", 0.36)
        self.counter = cfg.get("counter", (-1.55, -0.35))
        self.flat = cfg.get("flat_half", 2.50)
        self.stern_rise = cfg.get("stern_rise", 0.14)
        # the forecastle step happens at a fixed X; convert to the bow loft parameter
        t = clamp01((self.fc_step_x - 11.2 - self.S) / 7.7)
        self.step_u = 0.70 + 0.30 * (math.asin(t) / (math.pi / 2))

    # ---- profiles (all in the V7 pre-warp frame: keel -2.65, y before beam scale, x before stretch) ----
    def deepen(self, z):
        t = clamp01((-1.0 - z) / (-1.0 + 2.65))
        return z - self.KD * t * t * (3 - 2 * t)

    def stem_x(self, z):
        bulb_bell = math.exp(-((z + 1.92) / 0.52) ** 2)
        neck = math.exp(-((z + 1.12) / 0.48) ** 2)
        upper = smoothstep(-1.25, 1.58, z) ** 1.15
        x_base = 17.35 + 1.52 * self.bulb * bulb_bell - 0.32 * neck + self.rake * upper
        return mix(16.25, x_base, smoothstep(-2.65, -2.18, z))

    def stern_x(self, z):
        over = smoothstep(self.counter[0], self.counter[1], z) ** 1.15
        foot = 1.0 - smoothstep(-2.65, -1.65, z)
        return -16.55 - 3.15 * over - 0.55 * foot

    def z_keel(self, u):
        return -2.65 + 0.48 * ((1 - smoothstep(0, 0.12, u)) ** 1.6) + 0.68 * (smoothstep(0.92, 1.0, u) ** 2) * self.bulb

    def z_sheer(self, u):
        z = DECK_Z + self.fc_rise * (smoothstep(0.73, 0.98, u) ** 1.25) + self.stern_rise * ((1 - smoothstep(0, 0.14, u)) ** 1.5)
        if self.fc_step > 0:
            z += self.fc_step * smoothstep(self.step_u - 0.0045, self.step_u + 0.0045, u)
        return z

    def x_at(self, u, z):
        if u <= 0.70:
            return mix(self.stern_x(z), 11.2, u / 0.70)
        th = (u - 0.70) / 0.30 * (math.pi / 2)
        return mix(11.2, self.stem_x(z), math.sin(th))

    def flat_at(self, u):
        # Hold the parallel midbody straight until u=0.68, then round out smoothly across 0.68..0.86
        return self.flat * smoothstep(0.05, 0.26, u) * (1 - smoothstep(0.68, 0.86, u))

    def mid_half(self, u, z):
        fl = self.flat_at(u)
        R = 3.35 - fl
        dz = z + 2.65
        if dz >= R:
            return 3.35
        return fl + math.sqrt(max(0.0, R * R - (R - max(0.0, dz)) ** 2))

    def bow_w(self, z):
        bulb_v = clamp01(1 - ((z + 1.92) / (0.74 * math.sqrt(self.bulb))) ** 2)
        w_bulb = 0.78 * self.bulb * math.sqrt(bulb_v)
        ft = smoothstep(-1.45, 1.58, z)
        w_flare = 0.40 + 2.50 * (ft ** (0.85 / self.flare))
        return mix(w_bulb, w_flare, smoothstep(-1.66, -0.78, z))

    def stern_w(self, z):
        skeg = 0.22 + 0.16 * math.exp(-((z + 2.22) / 0.28) ** 2)
        upper = 2.68 * (smoothstep(-1.65, 0.25, z) ** 0.68)
        return mix(skeg, max(skeg, upper), smoothstep(-2.35, -1.10, z))

    def y_side(self, u, z):
        if u >= 1 - 1e-6:
            return 0.0
        w_mid = self.mid_half(u, z)
        if u < 0.24:
            t = u / 0.24
            th = (1 - t) * math.pi / 2
            y = mix(self.stern_w(z), w_mid, smoothstep(0, 1, t))
            keep = smoothstep(-0.85, 0.15, z)
            end = mix(math.cos(th) ** 0.85, 1.0, keep)
            if u < 0.04:
                y *= mix(end, 1.0, u / 0.04)
        elif u <= 0.70:
            y = w_mid
        else:
            tb = (u - 0.70) / 0.30
            th = tb * math.pi / 2
            # Smooth monotonic blend across the full bow entrance (no pinched waist, no sudden barge widening)
            wc = mix(w_mid, self.bow_w(z), tb * tb * (3 - 2 * tb))
            p = mix(0.84, 0.96, math.exp(-((z + 1.05) / 0.65) ** 2))
            y = wc * (math.cos(th) ** p)
        return max(0.0, y)

    def P(self, u, shift, z):
        return V(self.x_at(u, z) + shift, self.y_side(u, z) * self.BS, self.deepen(z))

    def deck_z(self, u):
        zs = self.z_sheer(u)
        if self.fc_step > 0:
            return DECK_Z if u < self.step_u + 0.0046 else max(DECK_Z, zs - self.bulwark)
        return max(DECK_Z, zs - self.bulwark)

    # ---- sampling ------------------------------------------------------------------------------
    def rows(self, ds=0.24):
        S = self.S
        cand = [(0.70 * k / 1600, 0.0) for k in range(1600)]
        if S > 0:
            n2 = int(S / 0.02)
            cand += [(0.70, S * k / n2) for k in range(n2 + 1)]
        else:
            cand += [(0.70, 0.0)]
        cand += [(0.70 + 0.30 * k / 1600, S) for k in range(1, 1601)]
        if self.fc_step > 0:
            cand += [(self.step_u - 0.0045 + 0.009 * k / 40, S) for k in range(41)]
            cand.sort(key=lambda c: (c[0], c[1]))
        probes = []
        for u, s in cand:
            zk, zs = self.z_keel(u), self.z_sheer(u)
            pts = [self.P(u, s, min(zs, max(zk + 0.01, zz))) for zz in (zs, 0.0, -1.0, -1.92, zk + 0.01)]
            probes.append(pts)
        cum = [0.0]
        for i in range(1, len(probes)):
            d = max((probes[i][k] - probes[i - 1][k]).length for k in range(5))
            cum.append(cum[-1] + d)
        total = cum[-1]
        n = max(2, int(math.ceil(total / ds)))
        out, j = [], 0
        for i in range(n + 1):
            t = total * i / n
            while j < len(cum) - 1 and cum[j + 1] < t:
                j += 1
            k = j if j + 1 >= len(cum) or (t - cum[j]) < (cum[j + 1] - t) else j + 1
            if not out or out[-1] != cand[k]:
                out.append(cand[k])
        if out[-1] != cand[-1]:
            out.append(cand[-1])
        return out

    def section(self, u, shift, nv):
        zk, zs = self.z_keel(u), self.z_sheer(u)
        raw = []
        yb = self.y_side(u, zk)
        for k in range(12):
            raw.append(V(self.x_at(u, zk) + shift, yb * self.BS * k / 12, self.deepen(zk)))
        for k in range(301):
            z = zk + (zs - zk) * k / 300
            raw.append(self.P(u, shift, z))
        g = [0.0]
        for i in range(1, len(raw)):
            g.append(g[-1] + (raw[i] - raw[i - 1]).length)
        total = g[-1]
        out, j = [], 0
        for i in range(nv + 1):
            t = total * i / nv
            while j < len(g) - 2 and g[j + 1] < t:
                j += 1
            seg = max(1e-9, g[j + 1] - g[j])
            f = clamp01((t - g[j]) / seg)
            out.append((raw[j].lerp(raw[j + 1], f), t))
        return out


# ==================================================================================================
# 6. BUILD CONTEXT
# ==================================================================================================
class Ctx:
    def __init__(self, cfg):
        self.cfg = cfg
        self.feat = set(cfg.get("features", []))
        self.form = HullForm(cfg.get("form", {}))
        self.pal = cfg["palette"]
        self.layout = load_layout()
        self.mats = {}
        self.bvh = None
        self.deck_rows = []   # (x, deck_z, half_width)

    def has(self, f):
        return f in self.feat

    # ---- hull queries (BVH on the finished shell) -------------------------------------------
    def hw(self, x, z):
        """Inner half-width of the shell at (x, z); 0 when the point is outside the hull."""
        hit = self.bvh.ray_cast(V(x, 0.0, z), V(0, 1, 0), 30.0)
        return hit[3] if hit[0] is not None else 0.0

    def keel_at(self, x, y=0.0):
        hit = self.bvh.ray_cast(V(x, y, 0.3), V(0, 0, -1), 10.0)
        return hit[0].z if hit[0] is not None else None

    def deck_at(self, x):
        r = self.deck_rows
        if x <= r[0][0]:
            return r[0][1], r[0][2]
        for i in range(1, len(r)):
            if x <= r[i][0]:
                t = (x - r[i - 1][0]) / max(1e-9, r[i][0] - r[i - 1][0])
                return mix(r[i - 1][1], r[i][1], t), mix(r[i - 1][2], r[i][2], t)
        return r[-1][1], r[-1][2]


# ==================================================================================================
# 7. SHELL + DECKS
# ==================================================================================================
def build_shell(ctx):
    F = ctx.form
    nv = ctx.cfg.get("girth_segments", 60)
    rows = F.rows(ctx.cfg.get("row_spacing", 0.22))
    TU, TV = 8.0, 4.0
    bm = bmesh.new()
    uvl = bm.loops.layers.uv.new("UVMap")
    grids = {1: [], -1: []}
    sections = []
    for (u, s) in rows:
        sec = F.section(u, s, nv)
        sections.append(sec)
        for side in (1, -1):
            grids[side].append([bm.verts.new(V(p.x, side * p.y, p.z)) for p, _ in sec])
    for side in (1, -1):
        g = grids[side]
        for i in range(len(rows) - 1):
            for j in range(nv):
                quad = [g[i][j], g[i + 1][j], g[i + 1][j + 1], g[i][j + 1]]
                if side < 0:
                    quad.reverse()
                try:
                    f = bm.faces.new(quad)
                except ValueError:
                    continue
                for lp in f.loops:
                    pass
                uv_src = [(i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1)]
                if side < 0:
                    uv_src.reverse()
                for lp, (ii, jj) in zip(f.loops, uv_src):
                    p, gth = sections[ii][jj]
                    lp[uvl].uv = (p.x / TU, gth / TV)
    # transom: strips across row 0
    s0 = sections[0]
    for j in range(nv):
        a, b = s0[j][0], s0[j + 1][0]
        if a.y < 2e-3 and b.y < 2e-3:
            continue
        quad = [grids[-1][0][j], grids[-1][0][j + 1], grids[1][0][j + 1], grids[1][0][j]]
        try:
            f = bm.faces.new(quad)
        except ValueError:
            continue
        for lp in f.loops:
            lp[uvl].uv = (lp.vert.co.y / TU, lp.vert.co.z / TV)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4)
    bmesh.ops.dissolve_degenerate(bm, edges=bm.edges, dist=1e-5)
    # gentle fairing (keeps open sheer edge exact)
    for _ in range(2):
        inner = [v for v in bm.verts if not v.is_boundary and abs(v.co.y) > 1e-4]
        centre = [v for v in bm.verts if not v.is_boundary and abs(v.co.y) <= 1e-4]
        bmesh.ops.smooth_vert(bm, verts=inner, factor=0.4, use_axis_x=True, use_axis_y=True, use_axis_z=True)
        bmesh.ops.smooth_vert(bm, verts=centre, factor=0.4, use_axis_x=True, use_axis_y=False, use_axis_z=True)
    # clean boot-top band: cut the shell exactly at the band edges, then colour by height
    lo, hi = ctx.pal["boot_band"]
    for zc in (lo, hi):
        geom = list(bm.verts) + list(bm.edges) + list(bm.faces)
        bmesh.ops.bisect_plane(bm, geom=geom, dist=1e-6, plane_co=(0, 0, zc), plane_no=(0, 0, 1))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.normal_update()
    # make sure the side shell faces outward
    probe = [f for f in bm.faces if abs(f.calc_center_median().x) < 2 and abs(f.calc_center_median().z) < 0.3]
    if probe:
        c = probe[0].calc_center_median()
        if probe[0].normal.y * c.y < 0:
            for f in bm.faces:
                f.normal_flip()
    m_top, m_under, m_boot = ctx.mats["hull_top"], ctx.mats["hull_under"], ctx.mats["hull_boot"]
    for f in bm.faces:
        zc = f.calc_center_median().z
        f.material_index = 1 if zc < lo else (2 if zc < hi else 0)
        f.smooth = True
    for e in bm.edges:
        if len(e.link_faces) == 2:
            try:
                e.smooth = e.calc_face_angle(math.pi) < math.radians(50)
            except ValueError:
                pass
    ctx.bvh = BVHTree.FromBMesh(bm)
    me = bpy.data.meshes.new("ShipHull")
    bm.to_mesh(me)
    bm.free()
    obj = bpy.data.objects.new("ShipHull", me)
    bpy.context.scene.collection.objects.link(obj)
    for m in (m_top, m_under, m_boot):
        me.materials.append(m)
    ctx.shell_obj = obj
    # deck rows (x, z, half width) from the exact form, used by every deck fitting
    ctx.deck_rows = []
    for (u, s) in rows:
        dz = F.deck_z(u)
        p = F.P(u, s, dz)
        ctx.deck_rows.append((p.x, dz, p.y, u, s))
    ctx.rows = rows
    return obj


def build_decks(ctx):
    F = ctx.form
    deck = Builder("Main_Deck", uv_scale=0.25)
    md = ctx.mats["deck"]
    ncross = 10
    prev = None
    walls = []
    for (x, dz, hw, u, s) in ctx.deck_rows:
        hw = max(0.0, hw - 0.01)
        row = [V(x, -hw + 2 * hw * k / ncross, dz) for k in range(ncross + 1)]
        if prev is not None:
            if abs(prev[0].z - row[0].z) > 0.12:
                walls.append((prev, row))
            else:
                deck.strip(prev, row, md)
        prev = row
    for prev, row in walls:
        # forecastle front bulkhead (the deck steps up here)
        x = row[0].x
        hw = max(abs(prev[0].y), abs(row[0].y))
        deck.poly([V(x, -hw, prev[0].z), V(x, hw, prev[0].z), V(x, hw, row[0].z), V(x, -hw, row[0].z)], ctx.mats["house"])
        ctx.fc_front = (x, prev[0].z, row[0].z, hw)
    return deck.finish()


# ==================================================================================================
# 8. INTERNAL STRUCTURE
# ==================================================================================================


def section_outline(ctx, x, z_top, n=36, inset=0.0):
    zk = ctx.keel_at(x)
    if zk is None:
        return []
    pts = []
    for k in range(n + 1):
        z = mix(zk + 0.004, z_top, (k / n) ** 1.3)
        w = ctx.hw(x, z)
        if w > 0:
            pts.append((max(0.0, w - inset), z))
    return pts


def build_internal(ctx):
    mi = ctx.mats["internal"]
    # --- tank top (double bottom) with a recessed well for the propulsion motor -------------------------------
    motor = next((e for e in ctx.layout if e["id"] == "motor"), None)
    well = (motor["x0"] - 0.18, motor["x1"] + 0.18, max(abs(motor["y0"]), abs(motor["y1"])) + 0.22) if motor else None
    tt = Builder("EngineRoom_Conforming_TankTop", uv_scale=0.5)
    xs = np.arange(BULKHEADS[0] + 0.02, BULKHEADS[-1] - 0.02, 0.25).tolist() + [BULKHEADS[-1] - 0.02]
    for a, b in zip(xs[:-1], xs[1:]):
        wa, wb = ctx.hw(a, TANKTOP_Z) - 0.01, ctx.hw(b, TANKTOP_Z) - 0.01
        if wa <= 0 or wb <= 0:
            continue
        if well and a >= well[0] - 1e-6 and b <= well[1] + 1e-6:
            for sgn in (1, -1):
                tt.poly([V(a, sgn * well[2], TANKTOP_Z), V(b, sgn * well[2], TANKTOP_Z), V(b, sgn * wb, TANKTOP_Z), V(a, sgn * wa, TANKTOP_Z)], mi)
        else:
            tt.poly([V(a, -wa, TANKTOP_Z), V(b, -wb, TANKTOP_Z), V(b, wb, TANKTOP_Z), V(a, wa, TANKTOP_Z)], mi)
    if well:
        wz = motor["z0"] - 0.025
        x0, x1, hy = well[0], well[1], well[2]
        x0 = xs[min(range(len(xs)), key=lambda i: abs(xs[i] - x0))]
        x1 = xs[min(range(len(xs)), key=lambda i: abs(xs[i] - x1))]
        tt.poly([V(x0, -hy, wz), V(x1, -hy, wz), V(x1, hy, wz), V(x0, hy, wz)], mi)
        for (p0, p1) in [((x0, -hy), (x1, -hy)), ((x1, -hy), (x1, hy)), ((x1, hy), (x0, hy)), ((x0, hy), (x0, -hy))]:
            tt.poly([V(p0[0], p0[1], wz), V(p1[0], p1[1], wz), V(p1[0], p1[1], TANKTOP_Z), V(p0[0], p0[1], TANKTOP_Z)], mi)
    tt.finish()

    # --- watertight bulkheads, following the shell exactly -----------------------------------------------------
    for k, bx in enumerate(BULKHEADS):
        b = Builder(f"Watertight_Bulkhead_{k + 1}", uv_scale=0.5)
        top = ctx.deck_at(bx)[0] - 0.01
        pts = section_outline(ctx, bx, top, n=40, inset=0.005)
        for (y0, z0), (y1, z1) in zip(pts[:-1], pts[1:]):
            b.poly([V(bx, -y0, z0), V(bx, y0, z0), V(bx, y1, z1), V(bx, -y1, z1)], mi)
        if ctx.has("structure"):
            ms = ctx.mats["frame"]
            ymax = max(p[0] for p in pts) if pts else 0
            for yy in np.arange(-ymax + 0.5, ymax - 0.3, 0.6):
                zb = next((z for (w, z) in pts if w >= abs(yy)), None)
                if zb is None:
                    continue
                b.box(((bx + 0.05) if bx < 0 else (bx - 0.05), yy, (zb + top) / 2), (0.10, 0.025, top - zb), ms)
        b.finish()

    # --- equipment foundation seats + machinery platforms derived from vessel-layout.ts -------------------------
    pads = Builder("Pad_Foundations", uv_scale=1.0)
    mp = ctx.mats["pad"]
    platform_items = []
    for e in ctx.layout:
        if e["space"] != "hull" or e["id"] in ("bow",):
            continue
        top = e["z0"] - 0.033
        if e["id"] == "motor":
            top = e["z0"] - 0.02
        pads.box_between(e["x0"] - 0.06, e["x1"] + 0.06, e["y0"] - 0.05, e["y1"] + 0.05, top - 0.05, top, mp)
        # holding-down bolts
        for xx in (e["x0"] + 0.02, e["x1"] - 0.02):
            for yy in (e["y0"] - 0.02, e["y1"] + 0.02):
                pads.cyl((xx, yy, top), (xx, yy, top + 0.025), 0.012, ctx.mats["hardware"], n=6)
        # mezzanine items stand on platforms; the steering gear (aft of the aft-peak bulkhead) stands on its flat
        if e["z0"] > TANKTOP_Z + 0.4 and _compartment(e["cx"]) >= 0:
            platform_items.append(e)
    pads.finish()
    build_platforms(ctx, platform_items)
    build_steering_flat(ctx)

    if ctx.has("structure"):
        build_structure(ctx)
    build_solas_rooms(ctx)
    if ctx.has("tanks"):
        build_tanks(ctx)


def _compartment(x):
    for i in range(len(BULKHEADS) - 1):
        if BULKHEADS[i] <= x <= BULKHEADS[i + 1]:
            return i
    return -1


def build_steering_flat(ctx):
    """Steering gear room aft of the aft-peak bulkhead: a flat over the aft peak tank that carries the gear on the
    rudder stock, and a vertical ladder on the bulkhead up to a deck scuttle."""
    mi, rail = ctx.mats["internal"], ctx.mats["rail"]
    fl = Builder("Internal_Steering_Gear_Flat", uv_scale=0.5)
    zt = STEER_FLAT_Z
    xs = np.arange(BULKHEADS[0] - 0.02, GA["hull"]["transomX"] + 0.02, -0.25).tolist()
    for a, b in zip(xs[:-1], xs[1:]):
        wa, wb = ctx.hw(a, zt - 0.005) - 0.01, ctx.hw(b, zt - 0.005) - 0.01
        if wa <= 0.05 or wb <= 0.05:
            continue
        fl.poly([V(b, -wb, zt), V(a, -wa, zt), V(a, wa, zt), V(b, wb, zt)], mi)
    # access: vertical ladder just aft of the bulkhead, braced to it, from the flat to the deck underside
    lx = STEER_ACCESS_X + 0.12
    top = ctx.deck_at(lx)[0] - 0.005
    for yy in (-0.20, 0.20):
        fl.cyl((lx, yy, zt), (lx, yy, top), 0.016, rail, n=6)
        for zz in (zt + 0.35, top - 0.25):
            fl.cyl((lx, yy, zz), (BULKHEADS[0] - 0.005, yy, zz), 0.012, rail, n=5)
    for z in np.arange(zt + 0.25, top - 0.05, 0.25):
        fl.cyl((lx, -0.20, float(z)), (lx, 0.20, float(z)), 0.010, rail, n=5)
    fl.finish()
    # watertight scuttle on the main deck above the ladder
    sc = Builder("Deck_Steering_Scuttle", uv_scale=1.0)
    hwm = ctx.mats["hardware"]
    dz = ctx.deck_at(STEER_ACCESS_X)[0]
    cx, h, k = STEER_ACCESS_X, 0.15, 0.25
    for (x0, x1, y0, y1) in ((cx - k, cx + k, -k, -k + 0.03), (cx - k, cx + k, k - 0.03, k),
                             (cx - k, cx - k + 0.03, -k, k), (cx + k - 0.03, cx + k, -k, k)):
        sc.box_between(x0, x1, y0, y1, dz, dz + h, hwm)
    sc.box_between(cx - k - 0.02, cx + k + 0.02, -k - 0.02, k + 0.02, dz + h, dz + h + 0.03, ctx.mats["accent"])
    for yy in (-0.14, 0.14):                                                     # hinges on the forward edge
        sc.cyl((cx + k + 0.02, yy - 0.04, dz + h + 0.015), (cx + k + 0.02, yy + 0.04, dz + h + 0.015), 0.018, hwm, n=8)
    sc.cyl((cx, 0, dz + h + 0.03), (cx, 0, dz + h + 0.07), 0.012, hwm, n=6)      # handwheel spindle
    sc.cyl((cx, 0, dz + h + 0.07), (cx, 0, dz + h + 0.085), 0.08, hwm, n=16)
    sc.finish()


def build_platforms(ctx, items):
    mi = ctx.mats["grating"]
    rail = ctx.mats["rail"]
    items = sorted(items, key=lambda e: e["x0"])
    clusters = []
    for e in items:
        if clusters:
            c = clusters[-1]
            if abs(c[0]["z0"] - e["z0"]) < 0.08 and e["x0"] - max(i["x1"] for i in c) < 2.25 and _compartment(e["cx"]) == _compartment(c[0]["cx"]):
                c.append(e)
                continue
        clusters.append([e])
    floor_items = [e for e in ctx.layout if e["space"] == "hull" and e["z0"] <= TANKTOP_Z + 0.4]
    plat = Builder("Machinery_Mezzanine_Platforms", uv_scale=1.0)
    steel = Builder("Mezzanine_Pillars_Rails", uv_scale=1.0)
    for ci, c in enumerate(clusters):
        lvl = c[0]["z0"] - 0.033
        comp = _compartment(c[0]["cx"])
        x0 = min(e["x0"] for e in c) - 0.45
        x1 = max(e["x1"] for e in c) + 0.45
        if comp >= 0:
            x0 = max(x0, BULKHEADS[comp] + 0.08)
            x1 = min(x1, BULKHEADS[comp + 1] - 0.08)
        y0 = min(e["y0"] for e in c) - 0.45
        y1 = max(e["y1"] for e in c) + 0.45
        wmax = min(ctx.hw(x0, lvl - 0.05), ctx.hw(x1, lvl - 0.05)) - 0.08
        y0, y1 = max(y0, -wmax), min(y1, wmax)
        plat.box_between(x0, x1, y0, y1, lvl - 0.04, lvl, mi)
        # toe plates
        for (a, b) in [((x0, y0), (x1, y0)), ((x0, y1), (x1, y1)), ((x0, y0), (x0, y1)), ((x1, y0), (x1, y1))]:
            steel.box_between(min(a[0], b[0]) - 0.01, max(a[0], b[0]) + 0.01, min(a[1], b[1]) - 0.01, max(a[1], b[1]) + 0.01, lvl, lvl + 0.06, rail)
        # handrails (posts + two courses) on the long edges and the end away from the ladder
        rh = 0.42
        for yy in (y0 + 0.02, y1 - 0.02):
            n = max(2, int((x1 - x0) / 0.8) + 1)
            for k in range(n):
                px = mix(x0 + 0.02, x1 - 0.02, k / (n - 1))
                steel.cyl((px, yy, lvl), (px, yy, lvl + rh), 0.012, rail, n=6)
            for hgt in (rh * 0.5, rh):
                steel.cyl((x0 + 0.02, yy, lvl + hgt), (x1 - 0.02, yy, lvl + hgt), 0.011, rail, n=6)
        for hgt in (rh * 0.5, rh):
            steel.cyl((x1 - 0.02, y0 + 0.02, lvl + hgt), (x1 - 0.02, y1 - 0.02, lvl + hgt), 0.011, rail, n=6)
        # pillars to the tank top where there is no equipment underneath
        cands = []
        for k in range(int((x1 - x0) / 1.1) + 1):
            px = mix(x0 + 0.12, x1 - 0.12, k / max(1, int((x1 - x0) / 1.1)))
            for py in (y0 + 0.12, y1 - 0.12):
                cands.append((px, py))
        for (px, py) in cands:
            clear = all(not (e["x0"] - 0.1 < px < e["x1"] + 0.1 and e["y0"] - 0.1 < py < e["y1"] + 0.1) for e in floor_items)
            if clear:
                steel.cyl((px, py, TANKTOP_Z), (px, py, lvl - 0.04), 0.035, ctx.mats["hardware"], n=10)
        # inclined ladder at the aft end, down to the tank top if the space is free
        lx = x0 - 0.05
        ly = (y0 + y1) / 2
        span = lvl - TANKTOP_Z
        foot = lx - span * 0.55
        clear = all(not (e["x0"] - 0.2 < (foot + lx) / 2 < e["x1"] + 0.2 and e["y0"] - 0.2 < ly < e["y1"] + 0.2) for e in floor_items)
        if clear and comp >= 0 and foot > BULKHEADS[comp] + 0.1:
            for sy in (-0.22, 0.22):
                steel.cyl((foot, ly + sy, TANKTOP_Z), (lx, ly + sy, lvl), 0.018, rail, n=6)
            nst = int(span / 0.18)
            for k in range(1, nst):
                t = k / nst
                steel.box((mix(foot, lx, t), ly, mix(TANKTOP_Z, lvl, t)), (0.09, 0.42, 0.015), mi)
    plat.finish()
    steel.finish()


def build_structure(ctx):
    """Engineering variant: transverse frames, web frames, floors, girders, stringers, deck beams."""
    mf = ctx.mats["frame"]
    fr = Builder("Internal_Frames_Transverse", uv_scale=1.0, recalc=False)
    flo = Builder("Internal_DoubleBottom_Floors", uv_scale=1.0, recalc=False)
    lon = Builder("Internal_Longitudinal_Girders", uv_scale=1.0, recalc=False)
    x = BULKHEADS[0] + 0.5
    xs = []
    while x < BULKHEADS[-1] - 0.2:
        if all(abs(x - b) > 0.2 for b in BULKHEADS):
            xs.append(round(x, 3))
        x += 0.5
    for x in xs:
        web = abs((x / 2.0) - round(x / 2.0)) < 1e-6
        depth = 0.32 if web else 0.10
        top = ctx.deck_at(x)[0] - 0.015
        pts = section_outline(ctx, x, top, n=26)
        side = [(w, z) for (w, z) in pts if z >= TANKTOP_Z]
        if len(side) >= 2:
            for sgn in (1, -1):
                outer, inner = [], []
                for i, (w, z) in enumerate(side):
                    a = side[max(0, i - 1)]
                    b = side[min(len(side) - 1, i + 1)]
                    ty, tz = b[0] - a[0], b[1] - a[1]
                    L = math.hypot(ty, tz) or 1
                    ny, nz = -tz / L, ty / L        # inward normal (towards centreline)
                    if ny > 0:
                        ny, nz = -ny, -nz
                    outer.append(V(x, sgn * (w - 0.004), z))
                    inner.append(V(x, sgn * (w - 0.004 + ny * depth), z + nz * depth))
                fr.strip(outer, inner, mf)
            # deck beam from the side to the hatch girder
            w_top = side[-1][0]
            for sgn in (1, -1):
                fr.poly([V(x, sgn * (w_top - 0.01), top), V(x, sgn * 2.75, top), V(x, sgn * 2.75, top - (0.24 if web else 0.10)), V(x, sgn * (w_top - 0.01), top - (0.24 if web else 0.10))], mf)
        # double-bottom plate floor every metre
        if abs(x - round(x)) < 1e-6:
            bot = [(w, z) for (w, z) in pts if z <= TANKTOP_Z]
            if len(bot) >= 2:
                bot.append((ctx.hw(x, TANKTOP_Z - 0.002), TANKTOP_Z - 0.002))
                for (y0, z0), (y1, z1) in zip(bot[:-1], bot[1:]):
                    flo.poly([V(x, -y0 + 0.004, z0), V(x, y0 - 0.004, z0), V(x, y1 - 0.004, z1), V(x, -y1 + 0.004, z1)], mf)
    # centre + side girders (double bottom), side stringers, hatch side girders
    gx = np.arange(BULKHEADS[0] + 0.05, BULKHEADS[-1] - 0.05, 0.4).tolist()
    for gy in (0.0, 1.6, -1.6):
        top_pts, bot_pts = [], []
        for x in gx:
            zb = ctx.keel_at(x, gy)
            if zb is None or zb > TANKTOP_Z - 0.05:
                if top_pts:
                    lon.strip(bot_pts, top_pts, mf)
                top_pts, bot_pts = [], []
                continue
            top_pts.append(V(x, gy, TANKTOP_Z - 0.003))
            bot_pts.append(V(x, gy, zb + 0.003))
        if len(top_pts) > 1:
            lon.strip(bot_pts, top_pts, mf)
    for zs in (-0.85, 0.05):
        for sgn in (1, -1):
            a, b = [], []
            for x in gx:
                w = ctx.hw(x, zs)
                if w <= 0.2:
                    continue
                a.append(V(x, sgn * (w - 0.004), zs))
                b.append(V(x, sgn * (w - 0.26), zs))
            if len(a) > 1:
                lon.strip(a, b, mf)
    hx = np.arange(-6.1, 11.6, 0.4).tolist()
    for sgn in (1, -1):
        lon.strip([V(x, sgn * 2.75, DECK_Z - 0.012) for x in hx], [V(x, sgn * 2.75, DECK_Z - 0.34) for x in hx], mf)
        lon.strip([V(x, sgn * 2.75, DECK_Z - 0.34) for x in hx], [V(x, sgn * 2.62, DECK_Z - 0.34) for x in hx], mf)
    # hold pillars under the hatch girders
    for x in (-2.0, 1.6, 5.5, 8.4):
        for sgn in (1, -1):
            lon.cyl((x, sgn * 2.75, TANKTOP_Z), (x, sgn * 2.75, DECK_Z - 0.34), 0.05, mf, n=10)
    fr.finish()
    flo.finish()
    lon.finish()


def build_solas_rooms(ctx):
    """Real feeder ship internal enclosures:
    - Engine Control Room (ECR) & switchboard acoustic room on ER Tween Deck
    - Dedicated SOLAS II-1 A-60 Emergency Generator (EDG) Room on House Deck 2
    - Dedicated SOLAS II-2 Emergency Fire Pump Room forward of cargo hold (x=11.06..12.65)
    - Twin starting air receiver bottles beside airCompressor on ER Tween Deck"""
    mi = ctx.mats["internal"]
    hwm = ctx.mats["hardware"]
    rail = ctx.mats["rail"]
    lvl = -0.333  # ER Tween Deck top surface

    # 1. ECR & Switchboard acoustic enclosure framing busA/busB/lvBusA/lvBusB
    ecr = Builder("Internal_ECR_Enclosure", uv_scale=0.5)
    ex0, ex1, ey0, ey1, ez1 = -9.60, -3.55, -1.62, 1.62, DECK_Z - 0.04
    for (x, y) in ((ex0, ey0), (ex0, ey1), (ex1, ey0), (ex1, ey1), (-6.6, ey0), (-6.6, ey1)):
        ecr.box((x, y, (lvl + ez1) * 0.5), (0.06, 0.06, ez1 - lvl), hwm)
    for z_rail in (lvl + 0.04, ez1 - 0.04):
        ecr.box_between(ex0, ex1, ey0 - 0.025, ey0 + 0.025, z_rail - 0.025, z_rail + 0.025, hwm)
        ecr.box_between(ex0, ex1, ey1 - 0.025, ey1 + 0.025, z_rail - 0.025, z_rail + 0.025, hwm)
        ecr.box_between(ex0 - 0.025, ex0 + 0.025, ey0, ey1, z_rail - 0.025, z_rail + 0.025, hwm)
        ecr.box_between(ex1 - 0.025, ex1 + 0.025, ey0, ey1, z_rail - 0.025, z_rail + 0.025, hwm)
    # Translucent acoustic glazed upper walls
    ecr.box_between(ex0, ex1, ey0 - 0.008, ey0 + 0.008, lvl + 0.04, ez1 - 0.04, mi)
    ecr.box_between(ex0, ex1, ey1 - 0.008, ey1 + 0.008, lvl + 0.04, ez1 - 0.04, mi)
    # Twin vertical compressed starting air receiver bottles beside airCompressor (x=1.85, three.z=-1.75 -> Blender y=+1.75)
    for by in (1.42, 1.98):
        ecr.cyl((2.46, by, lvl), (2.46, by, lvl + 0.05), 0.14, hwm, n=14)
        ecr.cyl((2.46, by, lvl + 0.04), (2.46, by, lvl + 0.72), 0.115, ctx.mats["accent"], n=16)
        ecr.ellipsoid((2.46, by, lvl + 0.72), (0.115, 0.115, 0.085), ctx.mats["accent"], nu=14, nv=6)
    ecr.finish()

    # 2. SOLAS II-1 A-60 Emergency Generator (EDG) Room on House Deck 2 (around eg + eBus)
    edg = Builder("Internal_EDG_Room", uv_scale=0.5)
    d2, d3 = HOUSE["decks"][1], HOUSE["decks"][2]
    gx0, gx1, gy0, gy1 = -16.25, -12.85, 0.58, 2.20
    edg.box_between(gx0, gx1, gy0 - 0.02, gy0 + 0.02, d2, d3 - 0.05, mi)
    edg.box_between(gx0, gx1, gy1 - 0.02, gy1 + 0.02, d2, d3 - 0.05, mi)
    edg.box_between(gx0 - 0.02, gx0 + 0.02, gy0, gy1, d2, d3 - 0.05, mi)
    edg.box_between(gx1 - 0.02, gx1 + 0.02, gy0, gy1, d2, d3 - 0.05, mi)
    for (x, y) in ((gx0, gy0), (gx0, gy1), (gx1, gy0), (gx1, gy1)):
        edg.box((x, y, (d2 + d3 - 0.05) * 0.5), (0.055, 0.055, d3 - 0.05 - d2), hwm)
    edg.finish()

    # 3. SOLAS II-2 Emergency Fire Pump Room forward of cargo hold (enclosing eFire, outside ER)
    ef = Builder("Internal_EFire_Room", uv_scale=0.5)
    fx0, fx1, fy0, fy1 = 11.06, 12.62, -1.62, -0.26
    ef.box_between(fx0, fx1, fy0 - 0.02, fy0 + 0.02, TANKTOP_Z, DECK_Z - 0.02, mi)
    ef.box_between(fx0, fx1, fy1 - 0.02, fy1 + 0.02, TANKTOP_Z, DECK_Z - 0.02, mi)
    ef.box_between(fx1 - 0.02, fx1 + 0.02, fy0, fy1, TANKTOP_Z, DECK_Z - 0.02, mi)
    for (x, y) in ((fx1, fy0), (fx1, fy1), (fx0, fy0), (fx0, fy1)):
        ef.box((x, y, (TANKTOP_Z + DECK_Z - 0.02) * 0.5), (0.055, 0.055, DECK_Z - 0.02 - TANKTOP_Z), hwm)
    # Vertical escape trunk ladder to Main Deck
    for dy_l in (-0.14, 0.14):
        ef.cyl((12.48, -0.94 + dy_l, TANKTOP_Z), (12.48, -0.94 + dy_l, DECK_Z - 0.02), 0.014, rail, n=6)
    for zr in np.arange(TANKTOP_Z + 0.24, DECK_Z - 0.08, 0.26):
        ef.cyl((12.48, -1.08, float(zr)), (12.48, -0.80, float(zr)), 0.010, rail, n=5)
    ef.finish()


def _loft_tank_slice(ctx, name, x0, x1, top, mat_key, y_min=None, y_max=None):
    b = Builder(f"Internal_Deck_Bulkhead_Tank_{name}", uv_scale=1.0)
    rings = []
    for x in np.linspace(x0, x1, max(3, int((x1 - x0) / 0.5) + 1)):
        pts = section_outline(ctx, float(x), top, n=14, inset=0.045)
        if len(pts) < 3:
            continue
        full = [V(x, -w, z) for (w, z) in pts] + [V(x, w, z) for (w, z) in reversed(pts)]
        if y_min is not None or y_max is not None:
            lo = y_min if y_min is not None else -10.0
            hi = y_max if y_max is not None else 10.0
            clipped = [V(p.x, max(lo, min(hi, p.y)), p.z) for p in full]
            # Collapse check: skip slices with negligible Y width
            ys = [p.y for p in clipped]
            if max(ys) - min(ys) < 0.08:
                continue
            rings.append(clipped)
        else:
            rings.append(full)
    if len(rings) >= 2:
        b.loft(rings, ctx.mats[mat_key])
    b.finish()


def build_tanks(ctx):
    """Real Sietas Type 168a tank plan (approx. 4,000 t Ballast, 850 t VLSFO, 105 t MGO, 125 t FW, LO/Sludge)."""
    # Water Ballast: Aft Peak + Port/Stbd Double-Bottom Hold Tanks + Fore Peak (aft of bow thruster tunnel)
    _loft_tank_slice(ctx, "Ballast_AftPeak", -19.0, -15.26, STEER_FLAT_Z - 0.06, "tank_ballast")
    _loft_tank_slice(ctx, "Ballast_DB_Hold_Port", 3.26, 10.94, TANKTOP_Z - 0.025, "tank_ballast", y_min=0.06)
    _loft_tank_slice(ctx, "Ballast_DB_Hold_Stbd", 3.26, 10.94, TANKTOP_Z - 0.025, "tank_ballast", y_max=-0.06)
    _loft_tank_slice(ctx, "Ballast_ForePeak", 19.66, 20.82, TANKTOP_Z - 0.025, "tank_ballast")

    # Heavy Fuel / VLSFO Bunker Tanks flanking the ER LO drain sump + MGO storage tank
    _loft_tank_slice(ctx, "Fuel_VLSFO_ER_Port", -11.4, -4.85, TANKTOP_Z - 0.025, "tank_fuel", y_min=0.68)
    _loft_tank_slice(ctx, "Fuel_VLSFO_ER_Stbd", -11.4, -4.85, TANKTOP_Z - 0.025, "tank_fuel", y_max=-0.68)
    _loft_tank_slice(ctx, "Fuel_MGO_ER", -4.75, -3.05, TANKTOP_Z - 0.025, "tank_fuel")

    # Lube Oil Drain Sump directly under DG 1-4 + Sludge / Bilge Holding Tank under ER pumps
    _loft_tank_slice(ctx, "LubeOil_Sump_DG", -10.5, -5.0, TANKTOP_Z - 0.025, "tank_lube", y_min=-0.62, y_max=0.62)
    _loft_tank_slice(ctx, "Sludge_Bilge_ER", -2.95, 3.14, TANKTOP_Z - 0.025, "tank_lube")

    # Fresh / Potable Water double-bottom tank under Emergency Fire Pump room / forward compartment
    _loft_tank_slice(ctx, "FreshWater_DB_Aux", 11.06, 19.54, TANKTOP_Z - 0.025, "tank_water")

    # Dedicated EDG MGO Day Tank inside A-60 Emergency Generator Room (House Deck 2)
    dt = Builder("Internal_Deck_Bulkhead_Tank_Fuel_MGO_Day_EDG", uv_scale=1.0)
    d2 = HOUSE["decks"][1]
    dt.box_between(-16.12, -15.72, 1.82, 2.12, d2 + 0.02, d2 + 0.56, ctx.mats["tank_fuel"])
    dt.finish()


# ==================================================================================================
# 9. HULL APPENDAGES (rudder, shaft, bow thruster, bilge keels, anodes, sea chests)
# ==================================================================================================
def naca_ring(chord, t, x_le, y_c, z, n=24):
    pts = []
    for k in range(n):
        th = 2 * math.pi * k / n
        xc = 0.5 * (1 - math.cos(th))   # 0..1..0
        yt = 5 * t * (0.2969 * math.sqrt(xc) - 0.1260 * xc - 0.3516 * xc ** 2 + 0.2843 * xc ** 3 - 0.1036 * xc ** 4)
        sgn = 1 if th < math.pi else -1
        pts.append(V(x_le - xc * chord, y_c + sgn * yt * chord, z))
    return pts


def build_bow_thruster(ctx, n=48):
    """Transverse tunnel that follows the real hull: a clean circular hole is cut through the shell, and each end
    ring of the tunnel is projected onto the (uncut) shell surface, so the mouth matches the hull shape exactly."""
    # 1. end rings on the hull surface (both sides)
    ends = {}
    for sgn in (1, -1):
        ring = []
        for k in range(n):
            a = 2 * math.pi * k / n
            x, z = BT_X + BT_R * math.cos(a), BT_Z + BT_R * math.sin(a)
            ring.append(V(x, sgn * ctx.hw(x, z), z))
        ends[sgn] = ring
    ctx.bt_ends = ends
    # 2. tunnel tube (straight generators between the two projected ends), antifouling inside like the hull
    tb = Builder("BowThruster_Tunnel", uv_scale=1.0, recalc=False)
    rings = [[ends[-1][k].lerp(ends[1][k], t) for k in range(n)] for t in np.linspace(0, 1, 9)]
    tb.loft(rings, ctx.mats["hull_under"], cap0=False, cap1=False)
    tb.finish()
    # 3. faired bolted lip around each mouth + streamlined horizontal guard bars recessed inside the opening
    gr = Builder("BowThruster_Grids", uv_scale=1.0)
    for sgn in (1, -1):
        lip = [p + V(0, sgn * 0.014, 0) for p in ends[sgn]]
        gr.tube(lip, 0.028, ctx.mats["hardware"], n=10, closed=True)
        # Outer chamfered ring & subtle rim bolt heads around thruster mouth
        outer_lip = [V(BT_X + (BT_R + 0.055) * math.cos(2 * math.pi * k / n),
                       sgn * (ctx.hw(BT_X + (BT_R + 0.055) * math.cos(2 * math.pi * k / n), BT_Z + (BT_R + 0.055) * math.sin(2 * math.pi * k / n)) + 0.010),
                       BT_Z + (BT_R + 0.055) * math.sin(2 * math.pi * k / n)) for k in range(n)]
        gr.tube(outer_lip, 0.013, ctx.mats["accent"], n=6, closed=True)
        for k in range(0, n, 4):
            a = 2 * math.pi * k / n
            bx, bz = BT_X + (BT_R + 0.048) * math.cos(a), BT_Z + (BT_R + 0.048) * math.sin(a)
            by = sgn * (ctx.hw(bx, bz) + 0.016)
            gr.cyl((bx, by - sgn * 0.015, bz), (bx, by + sgn * 0.012, bz), 0.011, ctx.mats["chrome"], n=6)
        for dz in (-0.34, -0.22, -0.11, 0.0, 0.11, 0.22, 0.34):
            hz = math.sqrt(max(0.0, BT_R ** 2 - dz ** 2)) - 0.015
            z = BT_Z + dz
            gr.tube([V(x, sgn * (ctx.hw(x, z) - 0.045), z) for x in (BT_X - hz, BT_X, BT_X + hz)], 0.014, ctx.mats["hardware"], n=6)
        # Single vertical stiffening tie bar inside the mouth
        hz_v = BT_R - 0.02
        gr.tube([V(BT_X, sgn * (ctx.hw(BT_X, BT_Z + dz) - 0.052), BT_Z + dz) for dz in (-hz_v, 0.0, hz_v)], 0.013, ctx.mats["hardware"], n=6)
    gr.finish()
    # 4. cut the openings in the shell (exact boolean, applied so nothing extra is exported)
    shell = ctx.shell_obj
    bpy.ops.mesh.primitive_cylinder_add(vertices=n, radius=BT_R, depth=12.0, location=(BT_X, 0, BT_Z), rotation=(math.pi / 2, 0, 0))
    cutter = bpy.context.active_object
    mod = shell.modifiers.new("BowThrusterCut", "BOOLEAN")
    mod.operation = "DIFFERENCE"
    mod.solver = "EXACT"
    mod.object = cutter
    if hasattr(mod, "use_hole_tolerant"):
        mod.use_hole_tolerant = True
    dg = bpy.context.evaluated_depsgraph_get()
    cut = bpy.data.meshes.new_from_object(shell.evaluated_get(dg))
    shell.modifiers.clear()
    old = shell.data
    shell.data = cut
    bpy.data.meshes.remove(old)
    cut.name = "ShipHull"
    cutter_mesh = cutter.data
    bpy.data.objects.remove(cutter)
    bpy.data.meshes.remove(cutter_mesh)


def build_appendages(ctx):
    mu = ctx.mats["hull_under"]
    hw = ctx.mats["hardware"]
    # --- shaft line: bossing, stern tube, rope guard --------------------------------------------------------
    sb = Builder("Propeller_Shaft_Bossing", uv_scale=1.0)
    exit_x = None
    for k in range(80):
        x = -15.0 - k * 0.03
        if ctx.hw(x, SHAFT_Z) < 0.16:
            exit_x = x
            break
    exit_x = exit_x or -16.6
    rings = []
    for k in range(9):
        x = mix(-15.2, exit_x - 0.10, k / 8)
        r = mix(0.30, 0.20, (k / 8) ** 1.5)
        rings.append([V(x, math.cos(2 * math.pi * i / 20) * r, SHAFT_Z + math.sin(2 * math.pi * i / 20) * r) for i in range(20)])
    sb.loft(rings, mu, cap0=False)
    sb.finish()
    st = Builder("Stern_Tube_Seal", uv_scale=1.0)
    st.cyl((exit_x - 0.10, 0, SHAFT_Z), (exit_x - 0.22, 0, SHAFT_Z), 0.21, hw, n=24)
    st.cyl((exit_x - 0.22, 0, SHAFT_Z), (PROP_X + 0.30, 0, SHAFT_Z), 0.11, hw, r1=0.10, n=20)
    st.finish()

    # --- semi-balanced rudder (NACA 0018) hung under the counter -----------------------------------------
    stock_x = RUDDER_STOCK_X
    le = stock_x + 0.22
    counter_z = None
    for k in range(120):
        z = -1.6 + k * 0.02
        hit = ctx.bvh.ray_cast(V(stock_x, 0.0, z - 0.01), V(0, 0, 1), 3.0)
        if hit[0] is not None:
            counter_z = hit[0].z
            break
    counter_z = counter_z if counter_z is not None else -0.9
    rb = Builder("SemiBalanced_Rudder", uv_scale=1.0)
    rings = []
    z_bot, z_top = -2.92, min(-1.0, counter_z - 0.10)
    for k in range(9):
        z = mix(z_bot, z_top, k / 8)
        chord = mix(0.66, 0.80, k / 8)
        rings.append(naca_ring(chord, 0.18, le - 0.04 * (1 - k / 8), 0.0, z, n=28))
    rb.loft(rings, mu)
    rb.finish()
    rs = Builder("Rudder_Stock_Assembly", uv_scale=1.0)
    # stock up through the rudder trunk and the steering flat into the steering gear (the app's eSteer slot)
    rs.cyl((stock_x, 0, z_top - 0.05), (stock_x, 0, STEER_FLAT_Z + 0.10), 0.055, hw, n=16)
    rs.cyl((stock_x, 0, counter_z - 0.02), (stock_x, 0, counter_z + 0.02), 0.13, hw, n=20)
    rs.cyl((stock_x, 0, counter_z + 0.02), (stock_x, 0, STEER_FLAT_Z - 0.005), 0.085, hw, n=18)     # rudder trunk
    rs.cyl((stock_x, 0, STEER_FLAT_Z), (stock_x, 0, STEER_FLAT_Z + 0.03), 0.12, hw, n=20)            # carrier bearing
    rs.cyl((stock_x, 0, z_top), (stock_x, 0, z_top + 0.05), 0.10, hw, n=20)
    for sgn in (1, -1):
        rs.box((stock_x - 0.25, sgn * 0.075, -2.45), (0.18, 0.03, 0.10), ctx.mats["anode"])
        rs.box((stock_x - 0.25, sgn * 0.075, -1.55), (0.18, 0.03, 0.10), ctx.mats["anode"])
    rs.finish()

    build_bow_thruster(ctx)

    if ctx.has("bilge_keels"):
        bk = Builder("Bilge_Keels", uv_scale=1.0, recalc=False)
        for sgn in (1, -1):
            outer, inner = [], []
            for x in np.arange(-6.0, 13.01, 0.5):
                d = V(0, sgn * 0.70710678, -0.70710678)
                o = V(float(x), sgn * 2.55, -2.3)
                hit = ctx.bvh.ray_cast(o, d, 4.0)
                if hit[0] is None:
                    continue
                taper = smoothstep(-6.0, -4.5, x) * (1 - smoothstep(11.5, 13.0, x))
                inner.append(hit[0])
                outer.append(hit[0] + d * (0.04 + 0.24 * taper))
            if len(inner) > 1:
                bk.strip(inner, outer, ctx.mats["hull_under"])
                # Stiffener flange bead along outer edge & welded brackets
                bk.tube(outer, 0.018, ctx.mats["hull_under"], n=6)
                for k in range(2, len(inner) - 2, 4):
                    bk.cyl(inner[k], outer[k], 0.014, ctx.mats["hull_under"], n=6)
        bk.finish()

    # Crisp steel fender / rubbing strake belting along topsides (signature European feeder side detail)
    fs = Builder("Hull_Fender_Strake", uv_scale=1.0)
    for sgn in (1, -1):
        for z_belt, rad in ((0.68, 0.028), (-1.16, 0.020)):
            seg = []
            for x in np.arange(-19.2, 16.5, 0.65):
                w = ctx.hw(float(x), z_belt)
                if w > 0.65:
                    seg.append(V(float(x), sgn * (w + 0.018), z_belt))
                elif len(seg) > 1:
                    fs.tube(seg, rad, ctx.mats["hardware"], n=6)
                    seg = []
                else:
                    seg = []
            if len(seg) > 1:
                fs.tube(seg, rad, ctx.mats["hardware"], n=6)
    fs.finish()

    if ctx.has("anodes"):
        an = Builder("Hull_Anodes", uv_scale=1.0)
        for x in (-15.6, -14.2, -11.0, -6.0, 0.0, 6.0, 12.0):
            for sgn in (1, -1):
                z = -2.25 if x > -14 else -1.9
                w = ctx.hw(x, z)
                if w > 0.1:
                    hit = ctx.bvh.find_nearest(V(x, sgn * w, z))
                    nrm = hit[1] if hit[1].y * sgn > 0 else -hit[1]
                    t = (V(1, 0, 0) - nrm * nrm.x).normalized()
                    R = Matrix((t, nrm, t.cross(nrm))).transposed()
                    an.box(hit[0] + nrm * 0.020, (0.30, 0.042, 0.12), ctx.mats["anode"], R=R)
                    # Steel mounting straps at both ends of sacrificial zinc bar
                    for dx in (-0.17, 0.17):
                        an.box(hit[0] + t * dx + nrm * 0.010, (0.04, 0.020, 0.055), ctx.mats["hardware"], R=R)
        an.finish()

    if ctx.has("sea_chests"):
        # grating bars follow the bilge: each bar runs through three points projected onto the shell
        sc = Builder("SeaChest_Gratings", uv_scale=1.0)

        def on_shell(x, z, sgn, off):
            return V(x, sgn * (ctx.hw(x, z) + off), z)

        for (x, sgn) in ((-10.6, 1), (-6.4, -1), (12.6, 1)):
            z = -2.55
            for k in range(9):
                xb = x - 0.4 + k * 0.1
                sc.tube([on_shell(xb, z + dz, sgn, 0.014) for dz in (-0.18, 0.0, 0.18)], 0.011, ctx.mats["hardware"], n=6)
            for dz in (-0.19, 0.19):
                sc.tube([on_shell(x + dx, z + dz, sgn, 0.016) for dx in (-0.43, 0.0, 0.43)], 0.015, ctx.mats["hardware"], n=6)
        sc.finish()


# ==================================================================================================
# 10. DECK OUTFIT (hatches, rails, mooring, anchors, fittings)
# ==================================================================================================
def plate_between(b, p0, p1, height, thick, mat):
    """Vertical plate standing on the deck between two plan points."""
    p0, p1 = Vector(p0), Vector(p1)
    d = p1 - p0
    c = (p0 + p1) * 0.5
    b.box((c.x, c.y, c.z + height / 2), (d.length, thick, height), mat, R=rot_z(math.atan2(d.y, d.x)))


def bollard(b, x, y, z, mat, s=1.0, trim_mat=None):
    b.box((x, y, z + 0.016 * s), (0.40 * s, 0.20 * s, 0.032 * s), mat)
    # Corner anchor bolts on bollard bedplate
    bolt_m = trim_mat or mat
    for bx in (-0.16 * s, 0.16 * s):
        for by in (-0.07 * s, 0.07 * s):
            b.cyl((x + bx, y + by, z + 0.028 * s), (x + bx, y + by, z + 0.044 * s), 0.011 * s, bolt_m, n=6)
    for dx in (-0.10 * s, 0.10 * s):
        b.cyl((x + dx, y, z + 0.030 * s), (x + dx, y, z + 0.21 * s), 0.048 * s, mat, n=16)
        b.cyl((x + dx, y, z + 0.21 * s), (x + dx, y, z + 0.235 * s), 0.064 * s, mat, n=16)
        # Cross-horned keeper bar through post crown
        b.cyl((x + dx - 0.075 * s, y, z + 0.175 * s), (x + dx + 0.075 * s, y, z + 0.175 * s), 0.014 * s, bolt_m, n=8)


def panama_chock(b, x, y, z, mat, sgn=1.0):
    """Hollow oval steel mooring fairlead (Panama chock) with twin guide rollers."""
    b.box((x, y, z + 0.02), (0.40, 0.14, 0.04), mat)
    for dx in (-0.15, 0.15):
        b.cyl((x + dx, y, z + 0.035), (x + dx, y, z + 0.22), 0.034, mat, n=10)
    b.box((x, y, z + 0.22), (0.36, 0.11, 0.045), mat)
    b.torus((x, y, z + 0.13), (0, 1, 0), 0.085, 0.024, mat, n1=16, n2=6)


def chain_links(b, p0, p1, mat, link=0.10, r=0.014):
    """Stud-link marine anchor chain with alternating perpendicular links and center studs."""
    p0, p1 = Vector(p0), Vector(p1)
    d = p1 - p0
    n = max(2, int(d.length / (link * 0.72)))
    a, bb, dn = _basis(d)
    for k in range(n):
        c = p0 + d * ((k + 0.5) / n)
        side = a if k % 2 == 0 else bb
        perp = bb if k % 2 == 0 else a
        b.torus(c, side, link * 0.36, r, mat, n1=10, n2=5)
        # Center stud crossbar across link
        b.cyl(c - perp * (link * 0.32), c + perp * (link * 0.32), r * 0.55, mat, n=5)


def stockless_anchor(b, ctx, pocket, aw, anchor_x, az, sgn, hwm, chrome_mat):
    """Realistic cast-steel stockless Hall anchor stowed snugly into a curved, flush hawse bolster:
    contoured oval hawse bezel + recessed dark throat, forged swivel/D-shackle, tapered chamfered shank,
    rounded hinged crown with tripping palms, and swept curved-blade flukes with central spine ribs."""
    hit_p = ctx.bvh.find_nearest(pocket)
    nrm_p = hit_p[1] if hit_p[1].y * sgn > 0 else -hit_p[1]
    t_x = (V(1, 0, 0) - nrm_p * nrm_p.x).normalized()
    t_z = t_x.cross(nrm_p)

    # Flush contoured oval hawse-pipe bolster & recessed dark throat (each ring vertex projected onto real shell!)
    def proj(pt, off):
        h = ctx.bvh.find_nearest(pt)
        n = h[1] if h[1].y * sgn > 0 else -h[1]
        return h[0] + n * off

    n_seg = 24
    throat_in, throat_out, lip_in, lip_out, flange_out = [], [], [], [], []
    for k in range(n_seg):
        a = 2 * math.pi * k / n_seg
        ca, sa = math.cos(a), math.sin(a)
        base = hit_p[0] + t_x * (ca * 0.17) + t_z * (sa * 0.21)
        throat_in.append(proj(base - t_x * (ca * 0.03) - t_z * (sa * 0.035), -0.025))
        throat_out.append(proj(base, 0.032))
        lip_in.append(proj(base + t_x * (ca * 0.025) + t_z * (sa * 0.030), 0.042))
        lip_out.append(proj(base + t_x * (ca * 0.065) + t_z * (sa * 0.075), 0.022))
        flange_out.append(proj(base + t_x * (ca * 0.095) + t_z * (sa * 0.110), 0.004))
    b.loft([throat_in, throat_out, lip_in, lip_out, flange_out], hwm, cap0=True, cap1=False)

    # Recessed dark bolster bolts following curved shell contour
    for k in range(0, n_seg, 3):
        a = 2 * math.pi * k / n_seg
        bp = proj(hit_p[0] + t_x * (0.245 * math.cos(a)) + t_z * (0.295 * math.sin(a)), 0.008)
        b.cyl(bp - nrm_p * 0.012, bp + nrm_p * 0.014, 0.010, chrome_mat, n=6)

    # Forged D-shackle & swivel pin exiting the hawse throat
    swivel_c = proj(hit_p[0] + V(0, 0, -0.04), 0.068)
    b.torus(swivel_c, t_x, 0.052, 0.018, hwm, n1=14, n2=6)
    b.cyl(swivel_c - t_z * 0.04, swivel_c - t_z * 0.09, 0.024, chrome_mat, n=10)

    # Smooth tapered chamfered shank leaning naturally along the hull flare
    az_crown = az - 0.66
    crown_raw = V(anchor_x - 0.06, sgn * max(0.2, ctx.hw(anchor_x - 0.06, az_crown)), az_crown)
    hit_c = ctx.bvh.find_nearest(crown_raw)
    nc = hit_c[1] if hit_c[1].y * sgn > 0 else -hit_c[1]
    tc = (V(1, 0, 0) - nc * nc.x).normalized()
    tzc = tc.cross(nc)
    Rc = Matrix((tc, nc, tzc)).transposed()

    shank_top = swivel_c - t_z * 0.075
    shank_bot = hit_c[0] + nc * 0.072
    shank_rings = []
    for i, (u, hw_s, hd_s) in enumerate(((0.0, 0.036, 0.030), (0.35, 0.046, 0.036), (0.75, 0.058, 0.044), (1.0, 0.072, 0.052))):
        c_u = shank_top.lerp(shank_bot, u)
        # Keep slight outward curve clearance from plating
        c_u = proj(c_u, mix(0.068, 0.072, u))
        shank_d = (shank_bot - shank_top).normalized()
        sa, sb, _ = _basis(shank_d)
        pts8 = []
        for (px, py) in ((-hw_s, -hd_s * 0.7), (-hw_s * 0.7, -hd_s), (hw_s * 0.7, -hd_s), (hw_s, -hd_s * 0.7),
                        (hw_s, hd_s * 0.7), (hw_s * 0.7, hd_s), (-hw_s * 0.7, hd_s), (-hw_s, hd_s * 0.7)):
            pts8.append(c_u + sa * px + sb * py)
        shank_rings.append(pts8)
    b.loft(shank_rings, hwm, cap0=True, cap1=True)

    # Rounded hinged crown block (ellipsoid + shoulder cheeks + trunnion hinge pin)
    b.ellipsoid(shank_bot - tzc * 0.02, (0.22, 0.075, 0.088), hwm, R=Rc, nu=16, nv=8)
    b.cyl(shank_bot - tc * 0.25, shank_bot + tc * 0.25, 0.030, chrome_mat, n=12)
    # Curved tripping palms at crown heel
    for sx in (-0.14, 0.14):
        p_palm = proj(shank_bot + tc * sx - tzc * 0.055, 0.048)
        b.ellipsoid(p_palm, (0.068, 0.062, 0.048), hwm, R=Rc, nu=12, nv=6)

    # Twin swept spade-shaped Hall flukes with central raised spine rib & sharp chamfered bills
    for sx in (-1.0, 1.0):
        f_root = shank_bot + tc * (sx * 0.17) + tzc * 0.02
        f_rings = []
        for t, w_f, th_f in ((0.0, 0.072, 0.038), (0.35, 0.095, 0.042), (0.70, 0.068, 0.030), (0.94, 0.026, 0.018)):
            fc = proj(f_root + tzc * (t * 0.40) + tc * (sx * t * 0.03), 0.056 + t * 0.012)
            # Diamond/hex cross-section creates a crisp central spine ridge like a real cast Hall fluke
            f_rings.append([
                fc - tc * w_f,
                fc + nc * th_f,
                fc + tc * w_f,
                fc - nc * (th_f * 0.85),
            ])
        b.loft(f_rings, hwm, cap0=True, cap1=True)
        # Fluke tip bill point
        f_tip = proj(f_root + tzc * 0.44 + tc * (sx * 0.035), 0.070)
        b.ellipsoid(f_tip, (0.022, 0.024, 0.038), hwm, R=Rc, nu=8, nv=5)


def build_deck_outfit(ctx):
    F = ctx.form
    S = F.S
    hwm = ctx.mats["hardware"]
    rail = ctx.mats["rail"]
    acc = ctx.mats["accent"]
    chr_m = ctx.mats["chrome"]
    brass = ctx.mats["brass"]
    rub = ctx.mats["rubber"]
    rope = ctx.mats["rope"]
    fire_r = ctx.mats["pipe_red"]

    # --- hatch coamings + covers (top stays below container bottoms at 1.025) --------------------------
    hc = Builder("CargoBay_Pad_HatchCovers", uv_scale=1.0, bevel=0.012)
    co = Builder("Hatch_Coamings_Cleats", uv_scale=0.5, bevel=0.0)
    for bx in BAYS:
        x0, x1 = bx - BAY_LEN / 2, bx + BAY_LEN / 2
        co.box_between(x0 - 0.06, x1 + 0.06, -BAY_HW - 0.06, BAY_HW + 0.06, DECK_Z, DECK_Z + 0.055, acc)
        # 3 folding panels with rubber packing seals and folding hinge arms
        np_ = 3
        for k in range(np_):
            px0 = mix(x0, x1, k / np_) + 0.008
            px1 = mix(x0, x1, (k + 1) / np_) - 0.008
            hc.box_between(px0, px1, -BAY_HW, BAY_HW, DECK_Z + 0.055, 0.998, ctx.mats["hatch"])
        for k in range(1, np_):
            jx = mix(x0, x1, k / np_)
            co.box_between(jx - 0.012, jx + 0.012, -BAY_HW, BAY_HW, 0.988, 1.005, rub)
            # Twin steel hinge knuckles at port/stbd panel joints
            for sgn in (1, -1):
                co.cyl((jx - 0.05, sgn * (BAY_HW + 0.03), 0.995), (jx + 0.05, sgn * (BAY_HW + 0.03), 0.995), 0.016, hwm, n=8)
        # Side quick-acting cleat dogs, triangular coaming stiffener brackets & lifting lugs
        for xx in np.linspace(x0 + 0.25, x1 - 0.25, 5):
            for sgn in (1, -1):
                y_coam = sgn * (BAY_HW + 0.06)
                # Triangular coaming gusset bracket
                co.prism([V(xx - 0.012, y_coam, DECK_Z), V(xx - 0.012, y_coam + sgn * 0.09, DECK_Z),
                          V(xx - 0.012, y_coam, DECK_Z + 0.07)], (0.024, 0, 0), hwm)
                # Cleat dog stem + cross toggle bar
                co.cyl((xx, y_coam + sgn * 0.025, DECK_Z + 0.03), (xx, y_coam + sgn * 0.025, DECK_Z + 0.10), 0.013, hwm, n=6)
                co.cyl((xx - 0.045, y_coam + sgn * 0.025, DECK_Z + 0.09), (xx + 0.045, y_coam + sgn * 0.025, DECK_Z + 0.09), 0.010, chr_m, n=6)
        # Container stacking twist-lock sockets with recessed rim at every 40' corner position
        for row in range(CARGO_ROWS):
            zc = -((row - (CARGO_ROWS - 1) / 2) * CARGO_ROW_PITCH)
            for xx in (bx - 1.49, bx + 1.49):
                co.box((xx, zc, 1.008), (0.085, 0.115, 0.022), hwm)
                co.box((xx, zc, 1.019), (0.046, 0.060, 0.008), rub)
    hc.finish()
    co.finish()

    # --- side rails along open deck AND continuous past the accommodation (no gap along Deck 1!) ------
    rl = Builder("Deck_Safety_Rails", uv_scale=1.0)
    fc_x = ctx.fc_front[0] if hasattr(ctx, "fc_front") else None
    xa = HOUSE["x0"]
    xb = (fc_x - 0.1) if fc_x else 23.0
    for sgn in (1, -1):
        pts_top, pts_mid, pts_low, pts_toe = [], [], [], []
        x = xa
        while x <= xb:
            dz, w = ctx.deck_at(x)
            if fc_x is None and dz > DECK_Z + 0.25:
                break
            y = sgn * (w - 0.10)
            # Base flange plate + stanchion post
            rl.box((x, y, dz + 0.010), (0.075, 0.075, 0.020), hwm)
            rl.cyl((x, y, dz), (x, y, dz + 0.36), 0.014, rail, n=6)
            pts_top.append(V(x, y, dz + 0.36))
            pts_mid.append(V(x, y, dz + 0.24))
            pts_low.append(V(x, y, dz + 0.13))
            pts_toe.append(V(x, y, dz + 0.04))
            x += 0.78
        rl.tube(pts_top, 0.018, rail, n=8)
        rl.tube(pts_mid, 0.011, rail, n=6)
        rl.tube(pts_low, 0.011, rail, n=6)
        # Continuous flat steel toe-board kickplate along main deck edge
        for k in range(len(pts_toe) - 1):
            plate_between(rl, pts_toe[k] - V(0, 0, 0.04), pts_toe[k + 1] - V(0, 0, 0.04), 0.055, 0.012, acc)
    # stern rails around the poop (up to the aft corners of the accommodation)
    pts = []
    for x in np.arange(-19.55, HOUSE["x0"] + 0.01, 0.52):
        dz, w = ctx.deck_at(float(x))
        pts.append((float(x), w - 0.12, dz))
    if pts[-1][0] < HOUSE["x0"] - 0.05:
        dz, w = ctx.deck_at(HOUSE["x0"])
        pts.append((HOUSE["x0"], w - 0.12, dz))
    for sgn in (1, -1):
        top = [V(x, sgn * w, dz + 0.48) for (x, w, dz) in pts]
        mid = [V(x, sgn * w, dz + 0.34) for (x, w, dz) in pts]
        low = [V(x, sgn * w, dz + 0.21) for (x, w, dz) in pts]
        for (x, w, dz) in pts:
            rl.box((x, sgn * w, dz + 0.14), (0.065, 0.065, 0.018), hwm)
            rl.cyl((x, sgn * w, dz + 0.14), (x, sgn * w, dz + 0.48), 0.014, rail, n=6)
        rl.tube(top, 0.018, rail, n=8)
        rl.tube(mid, 0.011, rail, n=6)
        rl.tube(low, 0.011, rail, n=6)
    x, w, dz = pts[0]
    rl.tube([V(x, -w, dz + 0.48), V(x, w, dz + 0.48)], 0.018, rail, n=8)
    rl.tube([V(x, -w, dz + 0.34), V(x, w, dz + 0.34)], 0.011, rail, n=6)
    rl.tube([V(x, -w, dz + 0.21), V(x, w, dz + 0.21)], 0.011, rail, n=6)
    if ctx.has("bulwark_cap"):
        # Cap rail + internal triangular bulwark stiffener ribs + scupper freeing-port frames
        for sgn in (1, -1):
            seg = []
            last_rib_x = -999.0
            for (rx, rdz, rw, u, s) in ctx.deck_rows:
                zs = F.z_sheer(u)
                bh = zs - rdz
                if bh > 0.20:
                    ys = F.P(u, s, zs).y
                    seg.append(V(rx, sgn * (ys - 0.02), zs))
                    # Internal triangular bulwark bracket frame every ~0.95 m
                    if rx - last_rib_x >= 0.92 and rw > 0.45:
                        last_rib_x = rx
                        y_in = sgn * (rw - 0.24)
                        y_out = sgn * (ys - 0.03)
                        rl.prism([V(rx - 0.018, y_out, rdz), V(rx - 0.018, y_in, rdz), V(rx - 0.018, y_out, zs - 0.02)], (0.036, 0, 0), acc)
                        # Scupper / freeing-port recess frame strictly inboard of the bulwark (never pokes through stem/flare)
                        if bh > 0.32 and rx < 24.4:
                            dz_s, rw_s = ctx.deck_at(rx + 0.44)
                            if rw_s > 1.05:
                                rl.box((rx + 0.44, sgn * (rw_s - 0.115), dz_s + 0.065), (0.30, 0.028, 0.15), hwm)
                elif len(seg) > 1:
                    rl.tube(seg, 0.036, acc, n=8)
                    seg = []
                else:
                    seg = []
            if len(seg) > 1:
                rl.tube(seg, 0.036, acc, n=8)
    rl.finish()

    # --- forecastle: detailed windlasses, stud-link chain, stoppers, hawse pipes, Hall anchors --------
    mo = Builder("Deck_Mooring_Machinery", uv_scale=1.0, bevel=0.0)
    ch = Builder("Anchor_Chain_Cable", uv_scale=1.0)
    wx = 15.6 + S
    anchor_x = 16.85 + S
    for sgn in (1, -1):
        dz, w = ctx.deck_at(wx)
        wy = sgn * 0.92
        # Heavy bolted bedplate
        mo.box((wx, wy, dz + 0.04), (1.16, 0.80, 0.08), hwm)
        for bx_o in (-0.52, 0.0, 0.52):
            for by_o in (-0.34, 0.34):
                mo.cyl((wx + bx_o, wy + by_o, dz + 0.075), (wx + bx_o, wy + by_o, dz + 0.096), 0.014, chr_m, n=6)
        # Gearbox + finned hydraulic motor + flange collar
        mo.box((wx - 0.30, wy, dz + 0.28), (0.48, 0.42, 0.40), hwm)
        mo.cyl((wx - 0.30, wy - sgn * 0.20, dz + 0.30), (wx - 0.30, wy - sgn * 0.54, dz + 0.30), 0.135, acc, n=20)
        for fi in range(5):
            fy = wy - sgn * (0.26 + fi * 0.055)
            mo.cyl((wx - 0.30, fy - 0.01, dz + 0.30), (wx - 0.30, fy + 0.01, dz + 0.30), 0.155, hwm, n=20)
        # Wildcat chain wheel + brake rims + spindle band-brake handwheel
        mo.cyl((wx + 0.18, wy - 0.26, dz + 0.32), (wx + 0.18, wy + 0.26, dz + 0.32), 0.20, hwm, n=24)
        for dy in (-0.27, 0.27):
            mo.cyl((wx + 0.18, wy + dy - 0.02, dz + 0.32), (wx + 0.18, wy + dy + 0.02, dz + 0.32), 0.28, acc, n=24)
        # Vertical band-brake screw spindle + spoked handwheel
        sp_x, sp_y = wx + 0.18, wy - sgn * 0.27
        mo.cyl((sp_x, sp_y, dz + 0.56), (sp_x, sp_y, dz + 0.80), 0.018, chr_m, n=8)
        mo.torus((sp_x, sp_y, dz + 0.80), (0, 0, 1), 0.095, 0.014, fire_r, n1=16, n2=6)
        mo.cyl((sp_x - 0.09, sp_y, dz + 0.80), (sp_x + 0.09, sp_y, dz + 0.80), 0.010, fire_r, n=6)
        # Warping head drum with hawser rope coil
        mo.cyl((wx + 0.18, wy + sgn * 0.30, dz + 0.32), (wx + 0.18, wy + sgn * 0.62, dz + 0.32), 0.12, hwm, r1=0.15, n=20)
        mo.cyl((wx + 0.18, wy + sgn * 0.33, dz + 0.32), (wx + 0.18, wy + sgn * 0.52, dz + 0.32), 0.142, rope, n=18)
        # Side frame cheek plates
        for dx in (-0.42, 0.46):
            mo.box((wx + dx, wy, dz + 0.20), (0.065, 0.72, 0.32), hwm)
        # Hydraulic control pedestal with twin lever handles (welded solidly into deck)
        cpx, cpy = wx - 0.72, wy + sgn * 0.36
        cp_dz = ctx.deck_at(cpx)[0]
        mo.box((cpx, cpy, cp_dz + 0.26), (0.16, 0.18, 0.56), acc)
        mo.box((cpx, cpy, cp_dz + 0.56), (0.20, 0.22, 0.06), hwm)
        for lx_o in (-0.04, 0.04):
            mo.cyl((cpx + lx_o, cpy, cp_dz + 0.58), (cpx + lx_o + 0.04, cpy, cp_dz + 0.72), 0.011, chr_m, n=6)
            mo.ellipsoid((cpx + lx_o + 0.04, cpy, cp_dz + 0.73), (0.022, 0.022, 0.022), fire_r, nu=8, nv=6)
        # Guillotine chain stopper + bolted hawse deck lip
        aw = ctx.hw(anchor_x, 0.45)
        hx, hy = anchor_x - 0.55, sgn * min(aw - 0.35, 1.45)
        hdz = ctx.deck_at(hx)[0]
        csx, csy = (wx + hx) / 2 + 0.2, (wy + hy) / 2
        mo.box((csx, csy, hdz + 0.08), (0.42, 0.24, 0.16), hwm)
        mo.box((csx, csy, hdz + 0.19), (0.08, 0.30, 0.06), fire_r)  # locking bar
        mo.cyl((csx, csy + sgn * 0.16, hdz + 0.12), (csx, csy + sgn * 0.16, hdz + 0.24), 0.018, chr_m, n=6)
        mo.cyl((hx, hy, hdz), (hx, hy, hdz + 0.09), 0.18, hwm, n=24)
        mo.torus((hx, hy, hdz + 0.09), (0, 0, 1), 0.165, 0.032, hwm, n1=20, n2=8)
        chain_links(ch, (wx + 0.18, wy, dz + 0.52), (csx, csy, hdz + 0.16), hwm)
        chain_links(ch, (csx, csy, hdz + 0.16), (hx, hy, hdz + 0.08), hwm)
        # Hawse pipe down to the bow bolster pocket (in Anchor_Chain_Cable, inside bow)
        az = 0.45
        pocket = V(anchor_x, sgn * aw, az)
        ch.cyl((hx, hy, hdz), (pocket.x - 0.08, pocket.y - sgn * 0.12, pocket.z + 0.06), 0.115, hwm, n=16)
        ch.cyl((pocket.x - 0.04, pocket.y - sgn * 0.02, pocket.z), (pocket.x + 0.03, pocket.y + sgn * 0.04, pocket.z), 0.19, rub, n=24)
        # Sculpted stockless Hall anchor + flush bolted bolster bezel
        stockless_anchor(mo, ctx, pocket, aw, anchor_x, az, sgn, hwm, chr_m)
        # Bollards + hollow Panama chock fairleads near bow & amidships
        for bx in (14.5 + S, 16.4 + S, 10.6, 2.2, -10.5):
            bdz, bw = ctx.deck_at(bx)
            bollard(mo, bx, sgn * (bw - 0.42), bdz, hwm, trim_mat=chr_m)
            panama_chock(mo, bx + 0.48, sgn * (bw - 0.14), bdz, hwm, sgn=sgn)
    # Forecastle breakwater with C-channel top cap rail & braced back-stays
    bwx = (ctx.fc_front[0] + 0.6) if hasattr(ctx, "fc_front") else 13.48 + S
    bdz, bw = ctx.deck_at(bwx)
    apex = V(bwx + 0.95, 0, bdz)
    for sgn in (1, -1):
        end = V(bwx, sgn * min(2.65, bw - 0.35), bdz)
        plate_between(mo, apex, end, 0.58, 0.05, acc)
        mo.tube([apex + V(0, 0, 0.58), end + V(0, 0, 0.58)], 0.038, hwm, n=8)
        mo.tube([apex + V(0, 0, 0.02), end + V(0, 0, 0.02)], 0.032, hwm, n=6)
        for k in range(1, 5):
            p = apex.lerp(end, k / 5)
            mo.prism([p, p + V(-0.36, 0, 0), p + V(0, 0, 0.46)], (0, 0.028, 0), hwm)
    # Foremast with masthead light, stays, horn & jackstaff
    fx = 17.85 + S
    fdz = ctx.deck_at(fx)[0]
    for sgn in (1, -1):
        mo.cyl((fx, sgn * 0.30, fdz), (fx, sgn * 0.30, fdz + 0.04), 0.08, hwm, n=10)
        mo.cyl((fx, sgn * 0.30, fdz), (fx + 0.12, sgn * 0.08, fdz + 1.55), 0.038, ctx.mats["house"], n=12)
    mo.box((fx + 0.12, 0, fdz + 1.30), (0.06, 0.70, 0.05), ctx.mats["house"])
    mo.box((fx + 0.12, 0, fdz + 1.62), (0.11, 0.11, 0.12), hwm)
    mo.box((fx + 0.15, 0, fdz + 1.62), (0.07, 0.08, 0.09), ctx.mats["light_white"])
    mo.cyl((fx + 0.12, 0, fdz + 1.55), (fx + 0.12, 0, fdz + 1.85), 0.018, rail, n=6, r1=0.009)
    # Foremast stay cable down to foredeck padeye
    mo.cyl((fx + 0.12, 0, fdz + 1.30), (fx + 0.78, 0, fdz + 0.02), 0.008, chr_m, n=5)
    # Small ship's bow bell & jackstaff
    jx = 18.70 + S
    jdz = ctx.deck_at(jx)[0]
    mo.cyl((jx, 0, jdz), (jx, 0, jdz + 0.04), 0.055, hwm, n=10)
    mo.cyl((jx, 0, jdz), (jx + 0.06, 0, jdz + 0.96), 0.018, rail, n=8, r1=0.010)
    mo.cyl((jx - 0.16, 0, jdz + 0.16), (jx - 0.16, 0, jdz + 0.25), 0.042, brass, r1=0.024, n=12)
    mo.cyl((jx - 0.16, 0, jdz), (jx - 0.16, 0, jdz + 0.26), 0.012, hwm, n=6)
    # --- aft mooring winch, coiled hawser, bollards, Panama chocks ---
    awx = -18.75
    adz, aw = ctx.deck_at(awx)
    for sgn in (1, -1):
        yc = sgn * min(1.92, aw - 0.78)
        inner, outer = yc - sgn * 0.34, yc + sgn * 0.34
        mo.box((awx, yc, adz + 0.03), (0.86, 0.86, 0.06), hwm)
        mo.box((awx, inner, adz + 0.21), (0.38, 0.24, 0.30), hwm)
        mo.cyl((awx + 0.18, inner, adz + 0.19), (awx + 0.44, inner, adz + 0.19), 0.105, acc, n=18)
        mo.cyl((awx, inner + sgn * 0.12, adz + 0.21), (awx, yc + sgn * 0.22, adz + 0.21), 0.13, hwm, n=20)
        # Coiled braided synthetic mooring hawser wrapped onto aft winch drum
        mo.cyl((awx, inner + sgn * 0.14, adz + 0.21), (awx, yc + sgn * 0.20, adz + 0.21), 0.165, rope, n=20)
        for yy in (inner + sgn * 0.13, yc + sgn * 0.22):
            mo.cyl((awx, yy - 0.016, adz + 0.21), (awx, yy + 0.016, adz + 0.21), 0.20, acc, n=20)
        # Aft winch brake handwheel (spindle + cross-spokes anchored cleanly onto winch bedplate)
        mo.cyl((awx - 0.14, yc + sgn * 0.22, adz + 0.04), (awx - 0.14, yc + sgn * 0.22, adz + 0.59), 0.016, chr_m, n=6)
        mo.torus((awx - 0.14, yc + sgn * 0.22, adz + 0.58), (0, 0, 1), 0.075, 0.012, fire_r, n1=14, n2=6)
        mo.cyl((awx - 0.21, yc + sgn * 0.22, adz + 0.58), (awx - 0.07, yc + sgn * 0.22, adz + 0.58), 0.009, fire_r, n=6)
        mo.cyl((awx - 0.14, yc + sgn * 0.22 - 0.07, adz + 0.58), (awx - 0.14, yc + sgn * 0.22 + 0.07, adz + 0.58), 0.009, fire_r, n=6)
        mo.cyl((awx, yc + sgn * 0.24, adz + 0.21), (awx, outer, adz + 0.21), 0.08, hwm, r1=0.105, n=18)
        for bx in (-17.55, -19.25):
            bdz, bw = ctx.deck_at(bx)
            bollard(mo, bx, sgn * (bw - 0.36), bdz, hwm, trim_mat=chr_m)
        bdz, bw = ctx.deck_at(-18.45)
        panama_chock(mo, -18.45, sgn * (bw - 0.10), bdz, hwm, sgn=sgn)
    mo.finish()
    ch.finish()

    # --- small deck fittings: flanged vents, dogged manholes, flanged fire main & hose cabinets ------
    if ctx.has("deck_fittings"):
        fit = Builder("Deck_Fittings_Vents", uv_scale=1.0)
        slots = [x for x in np.arange(-10.4, 16.4, 1.8) if not (-3.2 < x < -1.2) and not (5.8 < x < 9.8)]
        for i, x in enumerate(slots):
            for sgn in (1, -1):
                dz, w = ctx.deck_at(float(x))
                y = sgn * (w - 0.52)
                if i % 3 == 0:
                    # Flanged mushroom vent with bolted deck ring & domed weather cap
                    fit.cyl((x, y, dz), (x, y, dz + 0.024), 0.095, hwm, n=14)
                    fit.cyl((x, y, dz + 0.02), (x, y, dz + 0.25), 0.052, hwm, n=12)
                    fit.cyl((x, y, dz + 0.24), (x, y, dz + 0.265), 0.088, acc, n=14)
                    fit.cyl((x, y, dz + 0.265), (x, y, dz + 0.34), 0.115, hwm, r1=0.036, n=16)
                elif i % 3 == 1:
                    # Flanged gooseneck air pipe with reinforcing gusset & mesh bell mouth
                    fit.cyl((x, y, dz), (x, y, dz + 0.024), 0.072, hwm, n=12)
                    fit.cyl((x, y, dz + 0.02), (x, y, dz + 0.32), 0.036, hwm, n=10)
                    fit.torus((x + 0.06, y, dz + 0.32), (0, 1, 0), 0.06, 0.035, hwm, n1=12, n2=8, arc=math.pi)
                    fit.cyl((x + 0.12, y, dz + 0.31), (x + 0.12, y, dz + 0.26), 0.044, acc, n=10)
                else:
                    # Raised dogged watertight manhole cover with bolt ring & turnbuckle T-wheel
                    fit.cyl((x, y, dz), (x, y, dz + 0.028), 0.17, hwm, n=18)
                    fit.cyl((x, y, dz + 0.026), (x, y, dz + 0.042), 0.145, acc, n=18)
                    fit.cyl((x, y, dz + 0.040), (x, y, dz + 0.072), 0.018, chr_m, n=6)
                    fit.torus((x, y, dz + 0.072), (0, 0, 1), 0.048, 0.010, fire_r, n1=12, n2=5)
                    for k in range(8):
                        a = 2 * math.pi * k / 8
                        fit.cyl((x + 0.135 * math.cos(a), y + 0.135 * math.sin(a), dz + 0.026),
                                (x + 0.135 * math.cos(a), y + 0.135 * math.sin(a), dz + 0.042), 0.011, chr_m, n=6)
        if ctx.has("fire_main"):
            for sgn in (1, -1):
                pts = []
                for x in np.arange(-11.2, 17.0, 0.5):
                    dz, w = ctx.deck_at(float(x))
                    pts.append(V(float(x), sgn * (w - 0.24), dz + 0.12))
                fit.tube(pts, 0.036, fire_r, n=10)
                # Bolted pipe flange collars & saddle brackets every ~2.5 m
                for x in np.arange(-10.5, 17.0, 2.5):
                    dz, w = ctx.deck_at(float(x))
                    y = sgn * (w - 0.24)
                    fit.cyl((float(x) - 0.018, y, dz + 0.12), (float(x) + 0.018, y, dz + 0.12), 0.056, hwm, n=12)
                    fit.box((float(x), y, dz + 0.055), (0.055, 0.11, 0.11), hwm)
                # Hydrant risers with brass wheel-valve handwheels & coupling + red hose boxes
                for x in np.arange(-10.0, 16.5, 6.0):
                    dz, w = ctx.deck_at(float(x))
                    y = sgn * (w - 0.24)
                    fit.cyl((float(x), y, dz + 0.12), (float(x), y, dz + 0.39), 0.032, fire_r, n=10)
                    fit.cyl((float(x), y - sgn * 0.03, dz + 0.33), (float(x), y - sgn * 0.11, dz + 0.33), 0.024, brass, n=10)
                    fit.cyl((float(x), y, dz + 0.39), (float(x), y, dz + 0.44), 0.012, chr_m, n=6)
                    fit.torus((float(x), y, dz + 0.44), (0, 0, 1), 0.048, 0.010, brass, n1=12, n2=5)
                # Compact red fire-hose reel cabinets on bolted deck stands along port/stbd weather deck walkways
                for x in (-9.6, 1.0, 10.2):
                    dz, w = ctx.deck_at(x)
                    hy = sgn * (w - 0.38)
                    fit.box((x, hy, dz + 0.06), (0.16, 0.12, 0.14), hwm)
                    fit.box((x, hy, dz + 0.28), (0.28, 0.16, 0.34), fire_r)
                    fit.box((x, hy - sgn * 0.082, dz + 0.29), (0.22, 0.014, 0.26), ctx.mats["marking"])
                    fit.box((x + 0.08, hy - sgn * 0.092, dz + 0.29), (0.025, 0.020, 0.05), chr_m)
        fit.finish()


# ==================================================================================================
# 10B. SIETAS TYPE 168A OPEN-TOP CELLULAR HOLDS & PORT PEDESTAL CRANE
# ==================================================================================================
def build_sietas_cargo_and_crane(ctx):
    """Add Sietas Type 168a open-top cellular container guide towers (Bays 1-4), closed forward
    Hold 1 pontoon hatch, and the tall aft 45t port-side electro-hydraulic box-boom pedestal crane."""
    steel = ctx.mats["crane"]
    hwm = ctx.mats["hardware"]
    rail = ctx.mats["rail"]
    glass = ctx.mats["window"]
    hook_acc = ctx.mats["hook_yellow"]

    # --- 1. Partly open-top cellular container guide stanchion bents (framing Bays 1-4) -----------
    cg = Builder("Sietas_OpenTop_CellGuides", uv_scale=0.6, bevel=0.010)
    bent_xs = (-10.25, -6.80, -3.20, -1.35, 2.20, 5.75)
    post_ys = (-2.76, -1.38, 0.0, 1.38, 2.76)
    z_top = 3.02
    for bx in bent_xs:
        for py in post_ys:
            # Heavy H-beam cellular stanchion welded into main deck / coaming
            cg.box_between(bx - 0.055, bx + 0.055, py - 0.065, py + 0.065, DECK_Z - 0.02, z_top, steel)
            # Base gusset foot
            cg.box_between(bx - 0.09, bx + 0.09, py - 0.10, py + 0.10, DECK_Z - 0.02, DECK_Z + 0.14, hwm)
            # Top flared container lead-in guide cone
            cg.box_between(bx - 0.075, bx + 0.075, py - 0.085, py + 0.085, z_top - 0.08, z_top + 0.06, hwm)
        # Transverse tie beams at lashing-bridge height (1.72) and top (2.90)
        for z_beam in (1.72, 2.90):
            cg.box_between(bx - 0.04, bx + 0.04, -2.80, 2.80, z_beam - 0.05, z_beam + 0.05, hwm)
        # Diagonal cross-bracing in outer cell bays
        for sgn in (1, -1):
            cg.cyl((bx, sgn * 1.38, DECK_Z + 0.10), (bx, sgn * 2.76, 1.70), 0.024, hwm, n=8)
            cg.cyl((bx, sgn * 2.76, DECK_Z + 0.10), (bx, sgn * 1.38, 1.70), 0.024, hwm, n=8)
            cg.cyl((bx, sgn * 1.38, 1.74), (bx, sgn * 2.76, 2.88), 0.022, hwm, n=8)
    # Tall aft cell-guide rack directly ahead of the accommodation forward bulkhead
    aft_rack_x = -11.20
    for py in post_ys:
        cg.box_between(aft_rack_x - 0.05, aft_rack_x + 0.05, py - 0.06, py + 0.06, DECK_Z - 0.02, z_top + 0.15, steel)
        cg.box_between(aft_rack_x, bent_xs[0], py - 0.04, py + 0.04, 1.68, 1.76, hwm)
        cg.box_between(aft_rack_x, bent_xs[0], py - 0.04, py + 0.04, 2.86, 2.94, hwm)
    for z_beam in (1.72, 2.90):
        cg.box_between(aft_rack_x - 0.04, aft_rack_x + 0.04, -2.80, 2.80, z_beam - 0.05, z_beam + 0.05, hwm)
    # Longitudinal lashing-bridge side walkways with toe-boards, 3-bar rails & end access ladders
    spans_by_side = {
        -1: [(-11.20, 5.75)],
        1: [(-11.20, -3.20), (-1.35, 5.75)],
    }
    for sgn, spans in spans_by_side.items():
        yw = sgn * 2.80
        for (xa, xb) in spans:
            cg.box_between(xa, xb, yw - 0.14, yw + 0.14, 1.68, 1.74, ctx.mats["grating"])
            # Toe-board kickplate along outer edge
            cg.box_between(xa, xb, yw + sgn * 0.115, yw + sgn * 0.132, 1.73, 1.795, hwm)
            # 3-tier safety rails
            for z_r, rr in ((2.08, 0.015), (1.94, 0.011), (1.83, 0.010)):
                cg.tube([V(xa, yw + sgn * 0.12, z_r), V(xb, yw + sgn * 0.12, z_r)], rr, rail, n=6)
            nposts = max(3, int((xb - xa) / 1.1) + 1)
            for xst in np.linspace(xa, xb, nposts):
                cg.cyl((float(xst), yw + sgn * 0.12, 1.72), (float(xst), yw + sgn * 0.12, 2.09), 0.013, rail, n=6)
            # Access ladder at forward end of each walkway down to Main_Deck
            xl = xb - 0.16
            yl = yw + sgn * 0.15
            for dx_l in (-0.11, 0.11):
                cg.cyl((xl + dx_l, yl, DECK_Z), (xl + dx_l, yl, 1.76), 0.012, rail, n=5)
            for zr in np.arange(DECK_Z + 0.18, 1.70, 0.18):
                cg.cyl((xl - 0.11, yl, float(zr)), (xl + 0.11, yl, float(zr)), 0.009, rail, n=5)
    # Turnbuckle center sleeves on cross-bay diagonal rods
    for bx in bent_xs:
        for sgn in (1, -1):
            cg.cyl((bx, sgn * 1.98, 1.24), (bx, sgn * 2.16, 1.38), 0.036, ctx.mats["chrome"], n=8)
    cg.finish()

    # --- 1b. Forward Hold 1 closed pontoon hatch cover (coaming brackets, rubber seals, ribs & cleats) --
    h1 = Builder("Sietas_Hold1_PontoonHatch", uv_scale=0.8, bevel=0.012)
    h1_x0, h1_x1 = 10.25, 16.85
    _, w_fwd = ctx.deck_at(h1_x1)
    h1_hw = min(BAY_HW - 0.12, w_fwd - 0.65)
    # Coaming wall welded to Main_Deck
    h1.box_between(h1_x0 - 0.06, h1_x1 + 0.06, -h1_hw - 0.06, h1_hw + 0.06, DECK_Z - 0.02, DECK_Z + 0.26, hwm)
    # 4 heavy weathered pontoon panels with rubber joint seals, transverse ribs & twist-lock corner sockets
    for k in range(4):
        px0 = mix(h1_x0, h1_x1, k / 4) + 0.014
        px1 = mix(h1_x0, h1_x1, (k + 1) / 4) - 0.014
        h1.box_between(px0, px1, -h1_hw, h1_hw, DECK_Z + 0.24, DECK_Z + 0.36, ctx.mats["hatch"])
        # Twin longitudinal raised top stiffener girders per pontoon panel
        for sy in (-1.55, -0.52, 0.52, 1.55):
            if abs(sy) < h1_hw - 0.15:
                h1.box_between(px0 + 0.06, px1 - 0.06, sy - 0.035, sy + 0.035, DECK_Z + 0.355, DECK_Z + 0.39, ctx.mats["accent"])
        if k > 0:
            jx = mix(h1_x0, h1_x1, k / 4)
            h1.box_between(jx - 0.016, jx + 0.016, -h1_hw, h1_hw, DECK_Z + 0.28, DECK_Z + 0.365, ctx.mats["rubber"])
    for xx in np.linspace(h1_x0 + 0.45, h1_x1 - 0.45, 8):
        for sgn in (1, -1):
            yc = sgn * (h1_hw + 0.06)
            h1.prism([V(float(xx) - 0.015, yc, DECK_Z), V(float(xx) - 0.015, yc + sgn * 0.12, DECK_Z),
                      V(float(xx) - 0.015, yc, DECK_Z + 0.22)], (0.030, 0, 0), hwm)
            h1.cyl((float(xx), yc + sgn * 0.035, DECK_Z + 0.22), (float(xx), yc + sgn * 0.035, DECK_Z + 0.32), 0.014, ctx.mats["chrome"], n=6)
    h1.finish()

    # --- 2. Aft 45t Sietas NMF/Liebherr port-side pedestal crane (+Y = port in Blender) -----------
    # Detailed marine pedestal crane: bolted base flange, access door, slew ring platform & ladder,
    # louver vents, cab mullions/wiper/catwalk/AC, flanged root pin, boom cable tray, multi-sheave hook.
    chr_m = ctx.mats["chrome"]
    louver_m = ctx.mats["louver"]
    cr = Builder("Sietas_Port_Crane_Aft", uv_scale=0.6, bevel=0.012)
    cx = -2.30
    _, deck_hw = ctx.deck_at(cx)
    cy = min(2.98, deck_hw - 0.42)
    # Bolted base mounting flange + 16 hex anchor bolts + gusset fins
    cr.cyl((cx, cy, DECK_Z - 0.02), (cx, cy, DECK_Z + 0.14), 0.48, hwm, n=24)
    cr.cyl((cx, cy, DECK_Z + 0.12), (cx, cy, DECK_Z + 0.24), 0.41, steel, n=24)
    for k in range(16):
        a = 2 * math.pi * k / 16
        bx_b, by_b = cx + 0.44 * math.cos(a), cy + 0.44 * math.sin(a)
        cr.cyl((bx_b, by_b, DECK_Z + 0.13), (bx_b, by_b, DECK_Z + 0.175), 0.016, chr_m, n=6)
    for k in range(8):
        a = 2 * math.pi * k / 8
        ga = rot_z(a)
        cr.box((cx + 0.39 * math.cos(a), cy + 0.39 * math.sin(a), DECK_Z + 0.26), (0.12, 0.026, 0.24), hwm, R=ga)
    # Tapered pedestal column + weld collar rings + watertight steel base access door
    cr.cyl((cx, cy, DECK_Z + 0.22), (cx, cy, 4.35), 0.35, steel, r1=0.31, n=28)
    for z_ring in (2.10, 3.25, 3.92):
        cr.cyl((cx, cy, z_ring - 0.025), (cx, cy, z_ring + 0.025), 0.345, hwm, n=24)
    # Pedestal watertight access door (port outboard side, facing deck walkway)
    cr.box((cx - 0.32, cy, DECK_Z + 0.68), (0.04, 0.32, 0.72), hwm)
    cr.box((cx - 0.34, cy, DECK_Z + 0.68), (0.025, 0.26, 0.66), ctx.mats["accent"])
    cr.cyl((cx - 0.355, cy + 0.09, DECK_Z + 0.68), (cx - 0.365, cy + 0.09, DECK_Z + 0.68), 0.018, chr_m, n=6)
    # Pedestal service inspection platform + safety rails right beneath slew bearing
    cr.cyl((cx, cy, 4.02), (cx, cy, 4.07), 0.56, ctx.mats["grating"], n=24)
    plat_r = [V(cx + 0.55 * math.cos(2 * math.pi * k / 20), cy + 0.55 * math.sin(2 * math.pi * k / 20), 4.36) for k in range(20)]
    cr.tube(plat_r, 0.012, rail, n=6, closed=True)
    for k in range(0, 20, 4):
        a = 2 * math.pi * k / 20
        px_r, py_r = cx + 0.55 * math.cos(a), cy + 0.55 * math.sin(a)
        cr.cyl((px_r, py_r, 4.06), (px_r, py_r, 4.37), 0.011, rail, n=5)
    # Caged vertical ladder climbing up aft face of pedestal to inspection platform
    lad_x = cx - 0.39
    for dy_l in (-0.11, 0.11):
        cr.cyl((lad_x, cy + dy_l, DECK_Z + 0.14), (lad_x, cy + dy_l, 4.18), 0.012, rail, n=6)
    for zr in np.arange(DECK_Z + 0.36, 4.05, 0.20):
        cr.cyl((lad_x, cy - 0.11, float(zr)), (lad_x, cy + 0.11, float(zr)), 0.009, rail, n=5)
    for zr in (2.35, 3.05, 3.75):
        cr.torus((lad_x - 0.13, cy, zr), (0, 0, 1), 0.16, 0.009, rail, n1=12, n2=5)
    # Stepped slewing bearing ring & grease seal collar
    cr.cyl((cx, cy, 4.33), (cx, cy, 4.52), 0.40, hwm, n=28)
    cr.cyl((cx, cy, 4.41), (cx, cy, 4.45), 0.43, chr_m, n=28)
    # Tall slim NMF crane machinery tower with cooling louvers, winch housing bulge, exhaust stub & crown rails
    cr.box_between(cx - 0.48, cx + 0.42, cy - 0.37, cy + 0.37, 4.50, 7.00, steel)
    cr.box_between(cx - 0.54, cx - 0.46, cy - 0.28, cy + 0.28, 5.20, 6.20, hwm)  # hoist winch drum bay bulge
    for sy_l in (-0.375, 0.375):
        cr.box((cx - 0.06, cy + sy_l, 5.35), (0.52, 0.025, 0.62), louver_m)
        cr.box((cx - 0.06, cy + sy_l, 6.32), (0.48, 0.025, 0.34), louver_m)
    # Short exhaust stub atop machinery housing aft shoulder
    cr.cyl((cx - 0.30, cy - 0.18, 6.98), (cx - 0.34, cy - 0.18, 7.22), 0.042, hwm, n=10)
    # Crown sheave housing + dual grooved head pulleys + roof guard rail
    cr.box_between(cx - 0.36, cx + 0.36, cy - 0.30, cy + 0.30, 6.98, 7.42, steel)
    for dy_s in (-0.16, 0.16):
        cr.cyl((cx + 0.28, cy + dy_s - 0.035, 7.34), (cx + 0.28, cy + dy_s + 0.035, 7.34), 0.12, hwm, n=18)
    # Crown service safety rail
    cr.tube([V(cx - 0.34, cy - 0.28, 7.64), V(cx + 0.34, cy - 0.28, 7.64),
             V(cx + 0.34, cy + 0.28, 7.64), V(cx - 0.34, cy + 0.28, 7.64)], 0.011, rail, n=5, closed=True)
    for px_c in (cx - 0.34, cx + 0.34):
        for py_c in (cy - 0.28, cy + 0.28):
            cr.cyl((px_c, py_c, 7.41), (px_c, py_c, 7.65), 0.010, rail, n=5)
    # Aviation / deck floodlights on crane tower front shoulder
    for dy_f in (-0.28, 0.28):
        cr.box((cx + 0.44, cy + dy_f, 6.84), (0.08, 0.11, 0.08), hwm)
        cr.box((cx + 0.485, cy + dy_f, 6.84), (0.02, 0.08, 0.05), ctx.mats["light_white"])
    # Outboard port-side operator cabin with sloped glazing, mullions, wiper, AC box & entry catwalk
    cr.box_between(cx - 0.14, cx + 0.48, cy + 0.35, cy + 0.68, 5.06, 5.90, steel)
    cr.box_between(cx + 0.46, cx + 0.51, cy + 0.39, cy + 0.64, 5.24, 5.76, glass)
    cr.box_between(cx + 0.495, cx + 0.518, cy + 0.51, cy + 0.525, 5.22, 5.78, hwm)  # center mullion
    cr.box_between(cx + 0.46, cx + 0.56, cy + 0.37, cy + 0.66, 5.78, 5.84, hwm)     # brow visor
    cr.cyl((cx + 0.515, cy + 0.515, 5.76), (cx + 0.515, cy + 0.43, 5.44), 0.009, hwm, n=5)  # wiper
    # Cab roof HVAC unit & mini aft entry platform
    cr.box_between(cx - 0.04, cx + 0.28, cy + 0.41, cy + 0.62, 5.90, 6.02, hwm)
    cr.box_between(cx - 0.42, cx - 0.14, cy + 0.37, cy + 0.66, 5.04, 5.09, ctx.mats["grating"])
    cr.tube([V(cx - 0.42, cy + 0.65, 5.40), V(cx - 0.14, cy + 0.65, 5.40)], 0.011, rail, n=5)
    cr.cyl((cx - 0.42, cy + 0.65, 5.08), (cx - 0.42, cy + 0.65, 5.41), 0.010, rail, n=5)
    # Boom root hinge clevis + chrome pivot pin
    bx0, bz0 = cx + 0.34, 4.94
    bx1, bz1 = 6.25, 5.42
    cr.cyl((bx0 - 0.04, cy - 0.29, bz0), (bx0 - 0.04, cy + 0.29, bz0), 0.055, chr_m, n=14)
    for dy_h in (-0.25, 0.25):
        cr.box((bx0 - 0.08, cy + dy_h, bz0), (0.28, 0.06, 0.30), hwm)
    # Sleek tapered box jib boom with weld stiffener bands & hydraulic pipe run
    boom_pitch = math.atan2(bz1 - bz0, bx1 - bx0)
    rings = []
    for t in (0.0, 0.35, 0.75, 1.0):
        px = mix(bx0, bx1, t)
        pz = mix(bz0, bz1, t)
        hw = mix(0.22, 0.11, t)
        hh = mix(0.24, 0.13, t)
        rings.append([
            V(px, cy - hw, pz - hh),
            V(px, cy + hw, pz - hh),
            V(px, cy + hw, pz + hh),
            V(px, cy - hw, pz + hh),
        ])
    cr.loft(rings, steel, cap0=True, cap1=True)
    for t in (0.22, 0.46, 0.70, 0.90):
        px, pz = mix(bx0, bx1, t), mix(bz0, bz1, t)
        hw, hh = mix(0.22, 0.11, t) + 0.012, mix(0.24, 0.13, t) + 0.012
        cr.box((px, cy, pz), (0.05, 2 * hw, 2 * hh), hwm, R=rot_y(-boom_pitch))
    # Hydraulic pipe / cable tray run along starboard side of boom
    cr.cyl((bx0 + 0.1, cy - 0.24, bz0), (bx1 - 0.1, cy - 0.13, bz1), 0.018, hwm, n=6)
    # Boom head sheave box + cheek plates + twin pulleys
    cr.box((bx1 + 0.08, cy, bz1), (0.42, 0.30, 0.34), steel, R=rot_y(-boom_pitch))
    for dy_s in (-0.09, 0.09):
        cr.cyl((bx1 + 0.14, cy + dy_s - 0.025, bz1 + 0.03), (bx1 + 0.14, cy + dy_s + 0.025, bz1 + 0.03), 0.11, chr_m, n=16)
    # Tall gusseted A-frame boom rest crutch seated solidly on Main_Deck at x = 5.75
    crutch_x = 5.75
    crutch_z = mix(bz0, bz1, (crutch_x - bx0) / (bx1 - bx0)) - 0.13
    for dy_c in (-1, 1):
        cr.cyl((crutch_x - 0.30, cy + dy_c * 0.17, DECK_Z - 0.02), (crutch_x, cy + dy_c * 0.09, crutch_z), 0.062, hwm, n=12)
        cr.cyl((crutch_x + 0.30, cy + dy_c * 0.17, DECK_Z - 0.02), (crutch_x, cy + dy_c * 0.09, crutch_z), 0.062, hwm, n=12)
        cr.box((crutch_x + dy_c * 0.30, cy, DECK_Z + 0.02), (0.14, 0.44, 0.04), hwm)
    for z_br in (2.2, 3.6):
        u_b = (z_br - DECK_Z) / max(0.2, crutch_z - DECK_Z)
        dx_b = 0.30 * (1 - u_b)
        cr.cyl((crutch_x - dx_b, cy - 0.14, z_br), (crutch_x + dx_b, cy - 0.14, z_br), 0.032, hwm, n=8)
        cr.cyl((crutch_x - dx_b, cy + 0.14, z_br), (crutch_x + dx_b, cy + 0.14, z_br), 0.032, hwm, n=8)
    cr.box((crutch_x, cy, crutch_z), (0.30, 0.46, 0.14), hwm)
    cr.box((crutch_x, cy, crutch_z + 0.075), (0.26, 0.38, 0.04), ctx.mats["rubber"])  # cushioned boom saddle
    # Multi-part luffing wire falls from crown sheaves to boom head
    for dy in (-0.16, 0.16):
        cr.cyl((cx + 0.26, cy + dy, 7.36), (bx1 + 0.04, cy + dy * 0.65, bz1 + 0.15), 0.015, hwm, n=6)
        cr.cyl((cx + 0.26, cy + dy * 0.72, 7.28), (bx1 + 0.04, cy + dy * 0.42, bz1 + 0.11), 0.012, hwm, n=6)
    # Multi-part hoist wire & weighted yellow/dark sheave block + forged C-hook + safety latch
    hook_drop = 1.05
    hz_blk = bz1 - hook_drop - 0.16
    for dx_w in (-0.045, 0.045):
        cr.cyl((bx1 + 0.12 + dx_w, cy, bz1 - 0.04), (bx1 + 0.12 + dx_w, cy, hz_blk + 0.14), 0.014, hwm, n=6)
    cr.box((bx1 + 0.12, cy, hz_blk), (0.26, 0.18, 0.32), hook_acc)
    cr.box((bx1 + 0.12, cy, hz_blk + 0.09), (0.28, 0.19, 0.05), hwm)
    cr.box((bx1 + 0.12, cy, hz_blk - 0.09), (0.28, 0.19, 0.05), hwm)
    cr.cyl((bx1 + 0.12, cy, hz_blk - 0.16), (bx1 + 0.12, cy, hz_blk - 0.24), 0.042, hwm, n=12)  # swivel collar
    cr.torus((bx1 + 0.12, cy, hz_blk - 0.34), (0, 1, 0), 0.088, 0.025, hwm, n1=16, n2=8, arc=math.pi * 1.45)
    cr.finish()


# ==================================================================================================
# 11. SUPERSTRUCTURE
# ==================================================================================================
def lifeboat(b, c, L, W, H, hull_mat, canopy_mat, yaw=0.0, pitch=0.0):
    R = rot_z(yaw) @ rot_y(pitch)
    c = Vector(c)
    rings = []
    n = 14
    for k in range(n + 1):
        t = k / n
        xl = (t - 0.5) * L
        f = math.sqrt(max(0.0, 1 - (2 * t - 1) ** 6)) if 0 < t < 1 else 0.02
        f = max(0.03, f)
        ring = []
        for i in range(16):
            a = 2 * math.pi * i / 16
            ca, sa = math.cos(a), math.sin(a)
            zz = sa * (H * 0.45 if sa < 0 else H * 0.15)
            ring.append(c + R @ V(xl, ca * W / 2 * f, zz * f))
        rings.append(ring)
    b.loft(rings, hull_mat)
    b.ellipsoid(c + R @ V(0, 0, H * 0.18), (L * 0.40, W * 0.44, H * 0.42), canopy_mat, R=R, nu=18, nv=8)
    b.box(c + R @ V(L * 0.16, 0, H * 0.55), (L * 0.14, W * 0.32, H * 0.12), canopy_mat, R=R)


def build_superstructure(ctx):
    mh = ctx.mats["house"]
    mw = ctx.mats["window"]
    md = ctx.mats["deck_house"]
    hwm = ctx.mats["hardware"]
    rail = ctx.mats["rail"]
    X0, X1, HW = HOUSE["x0"], HOUSE["x1"], HOUSE["hw"]
    decks = HOUSE["decks"]
    d_bridge = HOUSE["d_bridge"]
    roof = HOUSE["roof"]
    t = 0.06

    hb = Builder("Accommodation_Block", uv_scale=0.25, bevel=0.016)
    # Tall 5-tier Sietas 168a white accommodation tower (hollow so internal decks & equipment show in glass mode)
    hb.box_between(X0, X1, HW - t, HW, DECK_Z - 0.02, d_bridge, mh)
    hb.box_between(X0, X1, -HW, -HW + t, DECK_Z - 0.02, d_bridge, mh)
    hb.box_between(X1 - t, X1, -HW + t, HW - t, DECK_Z - 0.02, d_bridge, mh)
    hb.box_between(X0, X0 + t, -HW + t, HW - t, DECK_Z - 0.02, d_bridge, mh)
    # Top 6th-tier Navigation Bridge (slightly overhanging forward with crisp raked bridge front)
    wx0, wx1 = X0 + 1.55, X1 + 0.16
    rake = 0.26
    for sgn in (1, -1):
        y = sgn * (HW - t / 2)
        pts = [V(wx0, y - t / 2, d_bridge - 0.02), V(wx1, y - t / 2, d_bridge - 0.02),
               V(wx1 + rake, y - t / 2, roof), V(wx0, y - t / 2, roof)]
        hb.prism(pts, (0, t, 0), mh)
    hb.box_between(wx0, wx0 + t, -HW, HW, d_bridge - 0.02, roof, mh)
    front = [V(wx1 - t, -HW, d_bridge - 0.02), V(wx1 - t, HW, d_bridge - 0.02),
             V(wx1 + rake - t, HW, roof), V(wx1 + rake - t, -HW, roof)]
    hb.prism(front, (t, 0, 0), mh)
    hb.finish()

    dk = Builder("House_Deck_Levels", uv_scale=0.5, bevel=0.012)
    for d in decks[:-1]:
        dk.box_between(X0 + t, X1 - t, -HW + t, HW - t, d - 0.05, d, md)
    # Bridge deck slab (extends forward under overhanging wheelhouse)
    dk.box_between(X0 - 0.12, wx1 + 0.10, -HW - 0.12, HW + 0.12, d_bridge - 0.07, d_bridge, md)
    # Compass roof + crisp forward sun visor brow
    dk.box_between(wx0 - 0.10, wx1 + rake + 0.34, -HW - 0.14, HW + 0.14, roof - 0.02, roof + 0.06, md)
    # Wide cantilevered bridge wings (matching the Sietas 168a full-beam wings in the reference)
    wing_w = 4.02
    wing_x0, wing_x1 = wx0 + 0.55, wx1 + 0.12
    for sgn in (1, -1):
        dk.box_between(wing_x0, wing_x1, sgn * HW, sgn * wing_w, d_bridge - 0.07, d_bridge, md)
    dk.finish()

    # --- glazing: 4-sided framed cabin windows with sills/eyebrows, watertight doors, louvers & wipers ---
    gl = Builder("Bridge_Window_Glazing", uv_scale=1.0)
    frames = ctx.has("window_frames")
    chr_m = ctx.mats["chrome"]
    brass = ctx.mats["brass"]
    fire_r = ctx.mats["pipe_red"]
    louver_m = ctx.mats["louver"]
    tier_zs = [(decks[i] + decks[i + 1]) / 2 + 0.06 for i in range(len(decks) - 1)]
    for sgn in (1, -1):
        for ti, zc in enumerate(tier_zs):
            for x in np.arange(X0 + 0.70, X1 - 0.45, 0.96):
                if ti == 0 and (X0 + 0.5 < x < X0 + 1.5 or abs(x - (X0 + 2.35)) < 0.62 or abs(x - (X0 + 3.65)) < 0.62):
                    continue
                wy = sgn * (HW + 0.006)
                gl.box((x, wy, zc), (0.34, 0.016, 0.28), mw)
                if frames:
                    fy = sgn * (HW + 0.014)
                    # Full 4-sided perimeter aluminum frame + angled drip eyebrow + lower sill
                    gl.box((x, fy, zc + 0.155), (0.40, 0.024, 0.026), hwm)
                    gl.box((x, sgn * (HW + 0.032), zc + 0.172), (0.44, 0.056, 0.016), mh)  # drip eyebrow
                    gl.box((x, fy, zc - 0.155), (0.40, 0.030, 0.026), hwm)                # rain sill
                    gl.box((x - 0.185, fy, zc), (0.026, 0.024, 0.31), hwm)
                    gl.box((x + 0.185, fy, zc), (0.026, 0.024, 0.31), hwm)
        # Bridge side wrap-around windows with mullions & rain brow
        for x in np.arange(wx0 + 0.45, wx1 - 0.15, 0.58):
            gl.box((x, sgn * (HW + 0.006), d_bridge + 0.64), (0.48, 0.016, 0.46), mw)
            if frames:
                gl.box((x + 0.255, sgn * (HW + 0.014), d_bridge + 0.64), (0.028, 0.024, 0.50), hwm)
                gl.box((x, sgn * (HW + 0.018), d_bridge + 0.405), (0.52, 0.030, 0.026), hwm)
        # Lower engine-room ventilation / HVAC louver banks on port & starboard walls (fully framed, zero gap)
        for lx in (X0 + 2.35, X0 + 3.65):
            gl.box((lx, sgn * (HW + 0.014), decks[0] + 0.62), (0.72, 0.028, 0.48), louver_m)
            gl.box((lx, sgn * (HW + 0.026), decks[0] + 0.865), (0.79, 0.048, 0.036), hwm)
            gl.box((lx, sgn * (HW + 0.026), decks[0] + 0.375), (0.79, 0.048, 0.036), hwm)
            gl.box((lx - 0.375, sgn * (HW + 0.026), decks[0] + 0.62), (0.038, 0.048, 0.52), hwm)
            gl.box((lx + 0.375, sgn * (HW + 0.026), decks[0] + 0.62), (0.038, 0.048, 0.52), hwm)
        # Red Deck 1 exterior fire-hose cabinet & vertical cable conduit pipe
        gl.box((X1 - 0.48, sgn * (HW + 0.055), decks[0] + 0.42), (0.28, 0.11, 0.36), fire_r)
        gl.box((X1 - 0.48, sgn * (HW + 0.114), decks[0] + 0.42), (0.22, 0.012, 0.28), ctx.mats["marking"])
        gl.cyl((X1 - 0.16, sgn * (HW + 0.025), decks[0]), (X1 - 0.16, sgn * (HW + 0.025), d_bridge - 0.08), 0.024, hwm, n=8)
    # Forward accommodation face: crisp 4-row paired cabin windows with full frames, eyebrows & sills
    for zc in tier_zs:
        for y in (-2.05, -1.55, -0.55, 0.55, 1.55, 2.05):
            gl.box((X1 + 0.006, y, zc), (0.016, 0.28, 0.28), mw)
            if frames:
                gl.box((X1 + 0.014, y, zc + 0.155), (0.024, 0.34, 0.026), hwm)
                gl.box((X1 + 0.032, y, zc + 0.172), (0.054, 0.38, 0.016), mh)
                gl.box((X1 + 0.018, y, zc - 0.155), (0.030, 0.34, 0.026), hwm)
                gl.box((X1 + 0.014, y - 0.155, zc), (0.024, 0.026, 0.31), hwm)
                gl.box((X1 + 0.014, y + 0.155, zc), (0.024, 0.026, 0.31), hwm)
    # Raked navigation bridge front wrap-around windows, mullions, wiper motors & blades
    ang = math.atan2(rake, roof - d_bridge)
    R = rot_y(ang)
    for i_y, y in enumerate(np.arange(-HW + 0.30, HW - 0.18, 0.48)):
        zc = d_bridge + 0.66
        xc = wx1 + rake * (zc - d_bridge) / (roof - d_bridge) + 0.008
        gl.box((xc, y, zc), (0.016, 0.43, 0.52), mw, R=R)
        if frames:
            gl.box((xc + 0.008, y + 0.23, zc), (0.024, 0.034, 0.56), hwm, R=R)
            # Overhead windshield wiper motor + blade on alternating main front panes
            if i_y % 2 == 0:
                wt_x = wx1 + rake * (zc + 0.27 - d_bridge) / (roof - d_bridge) + 0.028
                gl.box((wt_x, y, zc + 0.28), (0.04, 0.06, 0.04), hwm, R=R)
                gl.cyl((wt_x + 0.005, y, zc + 0.24), (xc + 0.020, y + 0.05, zc - 0.12), 0.008, hwm, n=5)
    # Exterior watertight doors: frame, raised coaming threshold, porthole, dog handle & overhead light
    for sgn in (1, -1):
        for dx, dz_base, dh in ((X0 + 1.05, decks[0], 0.78), (wx0 + 0.90, d_bridge, 0.74)):
            dy = sgn * (HW + 0.010)
            gl.box((dx, dy, dz_base + dh * 0.5 + 0.04), (0.42, 0.022, dh + 0.06), hwm)
            gl.box((dx, sgn * (HW + 0.022), dz_base + dh * 0.5 + 0.04), (0.35, 0.020, dh), ctx.mats["accent"])
            gl.box((dx, sgn * (HW + 0.038), dz_base + 0.04), (0.46, 0.060, 0.07), hwm)  # raised threshold
            gl.cyl((dx, sgn * (HW + 0.026), dz_base + dh * 0.72), (dx, sgn * (HW + 0.038), dz_base + dh * 0.72), 0.065, brass, n=12)
            gl.cyl((dx, sgn * (HW + 0.032), dz_base + dh * 0.72), (dx, sgn * (HW + 0.042), dz_base + dh * 0.72), 0.048, mw, n=12)
            gl.cyl((dx + 0.11, sgn * (HW + 0.044), dz_base + dh * 0.45), (dx + 0.11, sgn * (HW + 0.044), dz_base + dh * 0.55), 0.012, chr_m, n=6)
            # Overhead waterproof deck bulkhead light fixture
            gl.box((dx, sgn * (HW + 0.040), dz_base + dh + 0.16), (0.14, 0.06, 0.06), hwm)
            gl.box((dx, sgn * (HW + 0.055), dz_base + dh + 0.14), (0.10, 0.035, 0.04), ctx.mats["light_white"])
    for d in decks[:-1]:
        gl.box((X0 - 0.010, 0.0, d + 0.42), (0.022, 0.42, 0.80), hwm)
        gl.box((X0 - 0.022, 0.0, d + 0.42), (0.020, 0.35, 0.74), ctx.mats["accent"])
        gl.cyl((X0 - 0.026, 0.0, d + 0.58), (X0 - 0.038, 0.0, d + 0.58), 0.058, brass, n=12)
        gl.cyl((X0 - 0.032, 0.0, d + 0.58), (X0 - 0.042, 0.0, d + 0.58), 0.042, mw, n=12)
        gl.box((X0 - 0.042, 0.0, d + 0.89), (0.06, 0.12, 0.05), hwm)
        gl.box((X0 - 0.055, 0.0, d + 0.87), (0.035, 0.08, 0.035), ctx.mats["light_white"])
    gl.finish()

    # --- Bridge wings, gyro repeaters, knee brackets, 3-bar rails & aft zig-zag staircases -------------
    ou = Builder("House_Outfit_Rails_Ladders", uv_scale=1.0)
    for sgn in (1, -1):
        # Solid white bridge-wing bulwarks with top cap rail, dark console & gyro bearing repeater
        ou.box_between(wing_x0, wing_x1, sgn * (wing_w - 0.06), sgn * wing_w, d_bridge, d_bridge + 0.46, mh)
        ou.box_between(wing_x1 - 0.06, wing_x1, sgn * HW, sgn * wing_w, d_bridge, d_bridge + 0.46, mh)
        ou.box_between(wing_x0, wing_x0 + 0.06, sgn * HW, sgn * wing_w, d_bridge, d_bridge + 0.46, mh)
        ou.box_between(wing_x0 - 0.02, wing_x1 + 0.02, sgn * (wing_w - 0.08), sgn * (wing_w + 0.02), d_bridge + 0.45, d_bridge + 0.49, hwm)
        ou.box((wing_x1 - 0.42, sgn * (wing_w - 0.34), d_bridge + 0.30), (0.40, 0.30, 0.58), hwm)
        ou.box((wing_x1 - 0.44, sgn * (wing_w - 0.34), d_bridge + 0.62), (0.30, 0.22, 0.08), mw, R=rot_y(math.radians(-18)))
        # Bridge wing gyro bearing repeater pedestal
        ou.cyl((wing_x1 - 0.38, sgn * (wing_w - 0.85), d_bridge), (wing_x1 - 0.38, sgn * (wing_w - 0.85), d_bridge + 0.48), 0.048, mh, n=12)
        ou.cyl((wing_x1 - 0.38, sgn * (wing_w - 0.85), d_bridge + 0.47), (wing_x1 - 0.38, sgn * (wing_w - 0.85), d_bridge + 0.56), 0.085, hwm, n=12)
        # Hooded port/starboard sidelight navigation boxes
        light = ctx.mats["light_port"] if sgn > 0 else ctx.mats["light_stbd"]
        ou.box((wing_x1 - 0.95, sgn * (wing_w + 0.04), d_bridge + 0.28), (0.20, 0.07, 0.16), light)
        ou.box((wing_x1 - 0.95, sgn * (wing_w + 0.06), d_bridge + 0.375), (0.26, 0.12, 0.03), hwm)
        ou.box((wing_x1 - 0.95, sgn * (wing_w + 0.06), d_bridge + 0.185), (0.26, 0.12, 0.03), hwm)
        # Wing deck angled structural knee brackets (clean painted white steel edges)
        for x in (wing_x0 + 0.25, (wing_x0 + wing_x1) / 2, wing_x1 - 0.25):
            ou.prism([
                V(x - 0.04, sgn * (HW - 0.02), d_bridge - 0.07),
                V(x - 0.04, sgn * (wing_w - 0.08), d_bridge - 0.07),
                V(x - 0.04, sgn * (HW - 0.02), d_bridge - 0.98),
            ], (0.08, 0, 0), mh)
            ou.cyl((x, sgn * (HW + 0.02), d_bridge - 0.90), (x, sgn * (wing_w - 0.14), d_bridge - 0.11), 0.022, mh, n=6)
        # Bridge-deck side 3-bar rails aft of wheelhouse
        for z_r, rr in ((d_bridge + 0.36, 0.015), (d_bridge + 0.23, 0.011), (d_bridge + 0.12, 0.010)):
            ou.tube([V(X0 - 0.08, sgn * (HW + 0.06), z_r), V(wx0 - 0.05, sgn * (HW + 0.06), z_r)], rr, rail, n=6)
        for x in np.arange(X0 - 0.08, wx0, 0.50):
            ou.cyl((float(x), sgn * (HW + 0.06), d_bridge), (float(x), sgn * (HW + 0.06), d_bridge + 0.37), 0.012, rail, n=6)
        # Compass deck side 3-bar rails + toe-board
        for z_r, rr in ((roof + 0.40, 0.015), (roof + 0.27, 0.011), (roof + 0.15, 0.010)):
            ou.tube([V(wx0 - 0.02, sgn * (HW + 0.08), z_r), V(wx1 + rake + 0.28, sgn * (HW + 0.08), z_r)], rr, rail, n=6)
        ou.box_between(wx0 - 0.02, wx1 + rake + 0.28, sgn * (HW + 0.072), sgn * (HW + 0.092), roof + 0.04, roof + 0.095, hwm)
        for x in np.arange(wx0, wx1 + rake + 0.30, 0.50):
            ou.cyl((float(x), sgn * (HW + 0.08), roof + 0.04), (float(x), sgn * (HW + 0.08), roof + 0.41), 0.012, rail, n=6)
        # Forward floodlights & glare visor under bridge brow
        ou.box((X1 + 0.08, sgn * 2.15, d_bridge - 0.18), (0.14, 0.18, 0.12), hwm)
        ou.box((X1 + 0.15, sgn * 2.15, d_bridge - 0.18), (0.025, 0.14, 0.08), ctx.mats["light_white"])
        # Aft exterior zig-zag staircases climbing right up the back of the accommodation (X0 - 0.85 .. X0)
        sx = X0 - 0.42
        stair_runs = [
            (DECK_Z, decks[1], sgn * 2.15, sgn * 1.15),
            (decks[1], decks[2], sgn * 1.15, sgn * 2.15),
            (decks[2], decks[3], sgn * 2.15, sgn * 1.15),
            (decks[3], decks[4], sgn * 1.15, sgn * 2.15),
        ]
        for (za, zb, ya, yb) in stair_runs:
            stairs(ou, V(sx, ya, za), V(sx, yb, zb), 0.38, md, rail, hwm=hwm)
    # Compass-deck aft 3-bar rail + caged vertical access ladder from Deck 5 to compass roof
    ou.tube([V(wx0 - 0.02, -HW - 0.08, roof + 0.40), V(wx0 - 0.02, HW + 0.08, roof + 0.40)], 0.015, rail, n=6)
    ou.tube([V(wx0 - 0.02, -HW - 0.08, roof + 0.25), V(wx0 - 0.02, HW + 0.08, roof + 0.25)], 0.011, rail, n=6)
    for y_r in np.linspace(-HW, HW, 7):
        ou.cyl((wx0 - 0.02, float(y_r), roof + 0.04), (wx0 - 0.02, float(y_r), roof + 0.41), 0.012, rail, n=6)
    lad_y = -1.78
    for dy_l in (-0.11, 0.11):
        ou.cyl((wx0 - 0.14, lad_y + dy_l, d_bridge), (wx0 - 0.14, lad_y + dy_l, roof + 0.42), 0.013, rail, n=6)
    for zr in np.arange(d_bridge + 0.20, roof + 0.02, 0.19):
        ou.cyl((wx0 - 0.14, lad_y - 0.11, float(zr)), (wx0 - 0.14, lad_y + 0.11, float(zr)), 0.009, rail, n=5)
    for zr in (d_bridge + 0.65, roof - 0.05):
        ou.torus((wx0 - 0.28, lad_y, zr), (0, 0, 1), 0.16, 0.009, rail, n1=12, n2=5)
    # Aft cantilevered landing balconies at Decks 2, 3, 4 & 5 with toe-boards & 3-bar safety rails
    aft_w = 0.82
    for d in decks[1:]:
        ou.box_between(X0 - aft_w, X0 + 0.02, -HW, HW, d - 0.05, d, md)
        for y in (-2.2, -1.1, 0.0, 1.1, 2.2):
            ou.prism([
                V(X0 + 0.02, y - 0.018, d - 0.05),
                V(X0 - aft_w + 0.04, y - 0.018, d - 0.05),
                V(X0 + 0.02, y - 0.018, d - 0.45),
            ], (0, 0.036, 0), hwm)
        rail_segs = [(-HW, -0.82), (0.82, HW)] if abs(d - decks[2]) < 0.05 else [(-HW, HW)]
        for (ya, yb) in rail_segs:
            ou.box_between(X0 - aft_w + 0.02, X0 - aft_w + 0.04, ya, yb, d, d + 0.055, hwm)  # toe-board
            for z_r, rr in ((d + 0.37, 0.015), (d + 0.24, 0.011), (d + 0.13, 0.010)):
                ou.tube([V(X0 - aft_w + 0.03, ya, z_r), V(X0 - aft_w + 0.03, yb, z_r)], rr, rail, n=6)
            for y in np.linspace(ya, yb, max(2, int(abs(yb - ya) / 0.55) + 1)):
                ou.cyl((X0 - aft_w + 0.03, float(y), d), (X0 - aft_w + 0.03, float(y), d + 0.38), 0.012, rail, n=6)
        for sgn in (1, -1):
            for z_r, rr in ((d + 0.37, 0.015), (d + 0.24, 0.011), (d + 0.13, 0.010)):
                ou.tube([V(X0 - aft_w + 0.03, sgn * HW, z_r), V(X0, sgn * HW, z_r)], rr, rail, n=6)
    ou.finish()

    build_funnel(ctx)
    build_mast(ctx, wx0, wx1, roof)
    build_lifesaving(ctx)


def stairs(b, p0, p1, width, tread_mat, rail_mat, hwm=None):
    """Detailed ship's exterior stair: twin flat-bar stringer channels, grated treads with nosing,
    mid-height stanchions, knee rail, and top handrail."""
    p0, p1 = Vector(p0), Vector(p1)
    run = V(p1.x - p0.x, p1.y - p0.y, 0)
    side = V(-run.y, run.x, 0).normalized() * (width / 2)
    rise = p1.z - p0.z
    ang = math.atan2(run.y, run.x)
    # Stringer pitch angle for flat-bar channel
    span_len = math.hypot(run.length, rise)
    pitch = math.atan2(rise, run.length)
    Rs = rot_z(ang) @ rot_y(-pitch)
    sm = hwm if hwm is not None else rail_mat
    mid = (p0 + p1) * 0.5
    for s_ in (side, -side):
        b.box(mid + s_, (span_len, 0.018, 0.068), sm, R=Rs)
        b.cyl(p0 + s_ + V(0, 0, 0.45), p1 + s_ + V(0, 0, 0.45), 0.014, rail_mat, n=6)
        b.cyl(p0 + s_ + V(0, 0, 0.24), p1 + s_ + V(0, 0, 0.24), 0.010, rail_mat, n=5)
        for u in (0.0, 0.5, 1.0):
            base = p0.lerp(p1, u) + s_
            b.cyl(base, base + V(0, 0, 0.46), 0.012, rail_mat, n=6)
    nst = max(2, int(rise / 0.145))
    for k in range(1, nst):
        c = p0.lerp(p1, k / nst)
        b.box(c, (0.125, width - 0.01, 0.016), tread_mat, R=rot_z(ang))
        b.box(c + run.normalized() * 0.056 + V(0, 0, 0.008), (0.016, width - 0.01, 0.008), sm, R=rot_z(ang))


def build_funnel(ctx):
    mf = ctx.mats["funnel"]
    mb = ctx.mats["funnel_band"]
    hwm = ctx.mats["hardware"]
    rail = ctx.mats["rail"]
    louver_m = ctx.mats["louver"]
    X0 = HOUSE["x0"]
    fz0 = HOUSE["decks"][-2] - 0.04      # rises cleanly from Deck 4 through Bridge Deck 5
    fz1 = HOUSE["roof"] + 1.10           # stands prominently above the bridge roof (8.15), matching reference
    fx = X0 + 0.92                       # tucked right into the aft half of the upper house
    rake = math.radians(7.0)
    L0, W0 = 1.65, 1.32
    fb = Builder("Funnel_Casing", uv_scale=0.5)
    rings = []
    levels = np.linspace(fz0, fz1, 10)
    for z in levels:
        t = (z - fz0) / (fz1 - fz0)
        L = L0 * (1 - 0.12 * t)
        W = W0 * (1 - 0.08 * t)
        cx = fx - (z - fz0) * math.tan(rake)
        ring = []
        for i in range(28):
            a = 2 * math.pi * i / 28
            ca, sa = math.cos(a), math.sin(a)
            px = math.copysign(abs(ca) ** 0.45, ca) * L / 2
            py = math.copysign(abs(sa) ** 0.45, sa) * W / 2
            ring.append(V(cx + px, py, z))
        rings.append(ring)
    fb.loft(rings, mf, cap0=False, cap1=False)
    fb.finish()
    # Charcoal top rim band (matching white funnel + dark charcoal crown in reference)
    band = Builder("Funnel_Livery_Band", uv_scale=0.5)
    zb0, zb1 = fz1 - 0.44, fz1
    rr = []
    for z in (zb0, zb1):
        t = (z - fz0) / (fz1 - fz0)
        L = L0 * (1 - 0.12 * t) + 0.02
        W = W0 * (1 - 0.08 * t) + 0.02
        cx = fx - (z - fz0) * math.tan(rake)
        rr.append([V(cx + math.copysign(abs(math.cos(2 * math.pi * i / 28)) ** 0.45, math.cos(2 * math.pi * i / 28)) * L / 2,
                     math.copysign(abs(math.sin(2 * math.pi * i / 28)) ** 0.45, math.sin(2 * math.pi * i / 28)) * W / 2, z) for i in range(28)])
    band.loft(rr, mb, cap0=False, cap1=False)
    band.finish()
    top = Builder("Funnel_Top_Uptakes", uv_scale=1.0)
    cx = fx - (fz1 - fz0) * math.tan(rake)
    L_top = L0 * 0.88
    W_top = W0 * 0.92
    # Recessed rounded superellipse soot deck + inner lip (clean contour, zero corner overhang or Z-fighting)
    ring_outer_top = [
        V(cx + math.copysign(abs(math.cos(2 * math.pi * i / 28)) ** 0.45, math.cos(2 * math.pi * i / 28)) * (L_top + 0.02) / 2,
          math.copysign(abs(math.sin(2 * math.pi * i / 28)) ** 0.45, math.sin(2 * math.pi * i / 28)) * (W_top + 0.02) / 2,
          fz1)
        for i in range(28)
    ]
    ring_inner_rim = [
        V(cx + math.copysign(abs(math.cos(2 * math.pi * i / 28)) ** 0.45, math.cos(2 * math.pi * i / 28)) * (L_top * 0.90) / 2,
          math.copysign(abs(math.sin(2 * math.pi * i / 28)) ** 0.45, math.sin(2 * math.pi * i / 28)) * (W_top * 0.90) / 2,
          fz1)
        for i in range(28)
    ]
    ring_inner_floor = [
        V(cx + math.copysign(abs(math.cos(2 * math.pi * i / 28)) ** 0.45, math.cos(2 * math.pi * i / 28)) * (L_top * 0.90) / 2,
          math.copysign(abs(math.sin(2 * math.pi * i / 28)) ** 0.45, math.sin(2 * math.pi * i / 28)) * (W_top * 0.90) / 2,
          fz1 - 0.08)
        for i in range(28)
    ]
    top.loft([ring_outer_top, ring_inner_rim], mb, cap0=False, cap1=False)
    top.loft([ring_inner_rim, ring_inner_floor], ctx.mats["soot"], cap0=False, cap1=True)
    # Recessed intake louvers on port & starboard casing flanks + aft maintenance ladder
    z_lv = fz0 + 1.55
    t_lv = (z_lv - fz0) / (fz1 - fz0)
    cx_lv = fx - (z_lv - fz0) * math.tan(rake)
    w_lv = W0 * (1 - 0.08 * t_lv) / 2
    for sgn in (1, -1):
        top.box((cx_lv, sgn * (w_lv + 0.012), z_lv), (0.68, 0.028, 0.46), louver_m, R=rot_y(-rake))
        top.box((cx_lv, sgn * (w_lv + 0.022), z_lv + 0.24), (0.72, 0.036, 0.028), hwm, R=rot_y(-rake))
    # Aft casing ladder up to crown rim
    for dy_l in (-0.11, 0.11):
        top.cyl((fx - L0 * 0.50 - 0.06, dy_l, HOUSE["roof"] + 0.04),
                (cx - L_top * 0.50 - 0.06, dy_l, fz1 - 0.18), 0.012, rail, n=6)
    for k in range(6):
        u_l = (k + 0.5) / 6
        zl = mix(HOUSE["roof"] + 0.06, fz1 - 0.20, u_l)
        xl = mix(fx - L0 * 0.50 - 0.06, cx - L_top * 0.50 - 0.06, u_l)
        top.cyl((xl, -0.11, zl), (xl, 0.11, zl), 0.009, rail, n=5)
    # Twin prominent raked main exhaust uptakes + auxiliary pipes + bracing struts & dark hollow caps
    pipe_centers = []
    for (dx, dy, r, h_ext) in [(-0.22, -0.26, 0.12, 0.56), (-0.22, 0.26, 0.12, 0.56), (0.24, -0.20, 0.08, 0.40), (0.24, 0.20, 0.08, 0.40)]:
        p0 = V(cx + dx, dy, fz1 - 0.55)
        p1 = V(cx + dx - 0.10, dy, fz1 + h_ext)
        top.cyl(p0, p1, r, ctx.mats["soot"], n=20)
        # Flanged heat-shield collar halfway up & thickened crown rim lip
        pm = p0.lerp(p1, 0.72)
        top.cyl(pm - V(0, 0, 0.025), pm + V(0, 0, 0.025), r + 0.024, hwm, n=18)
        top.cyl((cx + dx - 0.09, dy, fz1 + h_ext - 0.05), (cx + dx - 0.105, dy, fz1 + h_ext + 0.025), r + 0.024, hwm, n=20)
        top.cyl((cx + dx - 0.102, dy, fz1 + h_ext + 0.01), (cx + dx - 0.106, dy, fz1 + h_ext + 0.029), r * 0.78, ctx.mats["soot"], n=16)
        pipe_centers.append(p0.lerp(p1, 0.72))
    # Spider clamp struts tying the 4 exhaust uptakes together
    top.cyl(pipe_centers[0], pipe_centers[1], 0.016, hwm, n=6)
    top.cyl(pipe_centers[2], pipe_centers[3], 0.014, hwm, n=6)
    top.cyl(pipe_centers[0], pipe_centers[2], 0.014, hwm, n=6)
    top.cyl(pipe_centers[1], pipe_centers[3], 0.014, hwm, n=6)
    # Forward steam/air tyfon horn fairing stub mounted on funnel face
    t_h = (fz1 - 0.65 - fz0) / (fz1 - fz0)
    hx_f = fx - (fz1 - 0.65 - fz0) * math.tan(rake) + L0 * (1 - 0.12 * t_h) / 2
    top.cyl((hx_f - 0.02, 0.0, fz1 - 0.65), (hx_f + 0.24, 0.0, fz1 - 0.65), 0.036, hwm, r1=0.085, n=14)
    top.finish()


def build_mast(ctx, wx0, wx1, roof):
    HW = HOUSE["hw"]
    hwm = ctx.mats["hardware"]
    rail = ctx.mats["rail"]
    mh = ctx.mats["house"]
    chr_m = ctx.mats["chrome"]
    brass = ctx.mats["brass"]
    tape = ctx.mats["tape_white"]
    mm = Builder("Radar_Mast_Antennas", uv_scale=1.0)
    mx = (wx0 + wx1) / 2 + 0.20
    if ctx.has("modern_mast"):
        top = roof + 2.48
        # Tripod lattice mast legs with heavy bolted deck baseplates
        legs = ((0.50, 0.0), (-0.44, 0.50), (-0.44, -0.50))
        leg_top = lambda dx, dy: V(mx + dx * 0.20, dy * 0.20, top)
        leg_bot = lambda dx, dy: V(mx + dx, dy, roof + 0.04)
        for (dx, dy) in legs:
            mm.cyl((mx + dx, dy, roof + 0.02), (mx + dx, dy, roof + 0.08), 0.11, hwm, n=12)
            mm.cyl(leg_bot(dx, dy), leg_top(dx, dy), 0.048, mh, r1=0.036, n=12)
        # Diagonal lattice cross-bracing connecting all 3 tripod legs at 3 tiers
        for u0, u1 in ((0.06, 0.40), (0.40, 0.72), (0.72, 0.96)):
            pts0 = [leg_bot(dx, dy).lerp(leg_top(dx, dy), u0) for (dx, dy) in legs]
            pts1 = [leg_bot(dx, dy).lerp(leg_top(dx, dy), u1) for (dx, dy) in legs]
            for i in range(3):
                j = (i + 1) % 3
                mm.cyl(pts0[i], pts0[j], 0.018, mh, n=6)
                mm.cyl(pts0[i], pts1[j], 0.014, mh, n=6)
        # Service grating platforms with toe-boards, 3-bar safety rails & coaxial conduit runs
        for z in (roof + 1.05, roof + 1.85):
            mm.box((mx, 0, z), (0.78, 1.72, 0.045), ctx.mats["grating"])
            mm.box((mx - 0.38, 0, z + 0.04), (0.02, 1.72, 0.05), hwm)
            mm.box((mx + 0.38, 0, z + 0.04), (0.02, 1.72, 0.05), hwm)
            for zr_o, rr in ((z + 0.28, 0.011), (z + 0.16, 0.008)):
                mm.tube([V(mx - 0.38, -0.85, zr_o), V(mx + 0.38, -0.85, zr_o),
                         V(mx + 0.38, 0.85, zr_o), V(mx - 0.38, 0.85, zr_o)], rr, rail, n=5, closed=True)
            for (px, py) in ((-0.38, -0.85), (0.38, -0.85), (0.38, 0.85), (-0.38, 0.85), (-0.38, 0.0), (0.38, 0.0)):
                mm.cyl((mx + px, py, z + 0.02), (mx + px, py, z + 0.29), 0.009, rail, n=5)
        # Vertical caged climbing ladder up aft face of tripod mast
        for dy_l in (-0.09, 0.09):
            mm.cyl((mx - 0.26, dy_l, roof + 0.04), (mx - 0.18, dy_l, roof + 1.92), 0.011, rail, n=5)
        for zr in np.arange(roof + 0.24, roof + 1.85, 0.20):
            u_l = (float(zr) - (roof + 0.04)) / 1.88
            xl = mix(mx - 0.26, mx - 0.18, u_l)
            mm.cyl((xl, -0.09, float(zr)), (xl, 0.09, float(zr)), 0.008, rail, n=5)
        # S-band (upper) & X-band (lower) open-array radar scanners with pedestals & waveguide runs
        mm.cyl((mx + 0.08, 0, roof + 1.86), (mx + 0.08, 0, roof + 1.90), 0.14, hwm, n=14)
        mm.box((mx + 0.08, 0, roof + 1.98), (0.18, 0.24, 0.18), hwm)
        mm.box((mx + 0.08, 0, roof + 2.11), (0.14, 1.62, 0.09), mh)
        mm.box((mx + 0.14, 0, roof + 2.11), (0.04, 1.56, 0.06), ctx.mats["accent"])  # waveguide face
        mm.cyl((mx + 0.62, 0, roof + 0.03), (mx + 0.62, 0, roof + 0.08), 0.14, hwm, n=14)
        mm.cyl((mx + 0.62, 0, roof + 0.06), (mx + 0.62, 0, roof + 0.56), 0.095, hwm, r1=0.08, n=14)
        mm.box((mx + 0.62, 0, roof + 0.61), (0.15, 0.21, 0.11), hwm)
        mm.box((mx + 0.62, 0, roof + 0.69), (0.11, 1.24, 0.075), mh)
        mm.box((mx + 0.68, 0, roof + 0.69), (0.03, 1.18, 0.05), ctx.mats["accent"])
        # Twin white spherical VSAT satcom radomes with flanged skirt pedestals & cable boots
        for (y, r) in ((1.45, 0.29), (-1.45, 0.29)):
            rx = mx - 0.35
            mm.cyl((rx, y, roof + 0.03), (rx, y, roof + 0.08), 0.20, hwm, n=16)
            mm.cyl((rx, y, roof + 0.06), (rx, y, roof + 0.46), 0.10, mh, r1=0.14, n=16)
            mm.cyl((rx, y, roof + 0.45), (rx, y, roof + 0.50), 0.23, hwm, n=18)  # radome flange ring
            mm.ellipsoid((rx, y, roof + 0.50 + r * 0.76), (r, r, r * 1.04), ctx.mats["radome"], nu=24, nv=12)
        # Centerline magnetic compass binnacle pedestal on forward bridge roof (iconic vessel detail!)
        bx_c = mx + 1.06
        mm.cyl((bx_c, 0, roof + 0.03), (bx_c, 0, roof + 0.08), 0.16, hwm, n=14)
        mm.cyl((bx_c, 0, roof + 0.06), (bx_c, 0, roof + 0.46), 0.10, mh, r1=0.085, n=14)
        mm.ellipsoid((bx_c, 0, roof + 0.50), (0.12, 0.12, 0.14), brass, nu=14, nv=8)
        for sgn in (1, -1):
            mm.ellipsoid((bx_c, sgn * 0.18, roof + 0.44), (0.055, 0.055, 0.055), hwm, nu=10, nv=6)
            mm.cyl((bx_c, sgn * 0.08, roof + 0.44), (bx_c, sgn * 0.18, roof + 0.44), 0.018, hwm, n=6)
        # Front roof searchlight drum & mounting yoke
        sl_x = wx1 + 0.18
        mm.cyl((sl_x, -0.92, roof + 0.04), (sl_x, -0.92, roof + 0.24), 0.035, hwm, n=8)
        mm.cyl((sl_x - 0.08, -0.92, roof + 0.28), (sl_x + 0.12, -0.92, roof + 0.28), 0.085, hwm, n=14)
        mm.cyl((sl_x + 0.11, -0.92, roof + 0.28), (sl_x + 0.13, -0.92, roof + 0.28), 0.072, ctx.mats["light_white"], n=14)
        # GPS / AIS mushroom domes
        for (dx, y) in ((0.60, 1.15), (0.60, -1.15), (0.25, 1.95), (0.25, -1.95)):
            mm.cyl((mx + dx, y, roof + 0.03), (mx + dx, y, roof + 0.24), 0.022, hwm, n=8)
            mm.ellipsoid((mx + dx, y, roof + 0.26), (0.072, 0.072, 0.045), ctx.mats["radome"], nu=12, nv=6)
        # Tall tapered VHF / MF-HF whip antennas with coil spring bases
        for (dx, y, h) in ((-0.95, 0.65, 1.65), (-0.95, -0.65, 1.65), (0.75, 2.25, 1.35), (0.75, -2.25, 1.35)):
            mm.cyl((mx + dx, y, roof + 0.03), (mx + dx, y, roof + 0.16), 0.034, hwm, n=8)
            mm.cyl((mx + dx, y, roof + 0.14), (mx + dx, y, roof + 0.22), 0.024, chr_m, n=8)  # spring coil
            mm.cyl((mx + dx, y, roof + 0.20), (mx + dx, y, roof + h), 0.011, rail, n=6, r1=0.004)
        # Orange EPIRB / VDR capsule beacon on starboard roof mount
        mm.cyl((mx - 0.85, -1.95, roof + 0.03), (mx - 0.85, -1.95, roof + 0.28), 0.028, hwm, n=8)
        mm.cyl((mx - 0.85, -1.95, roof + 0.26), (mx - 0.85, -1.95, roof + 0.44), 0.095, ctx.mats["lifeboat"], n=14)
        mm.cyl((mx - 0.85, -1.95, roof + 0.34), (mx - 0.85, -1.95, roof + 0.37), 0.098, tape, n=14)
        # Masthead pole + boxed navigation / NUC / anchor light housings + anemometer cross-arm
        mm.cyl((mx, 0, top), (mx, 0, top + 0.82), 0.032, rail, r1=0.018, n=10)
        for zl, lm in ((top + 0.06, ctx.mats["light_white"]), (top + 0.36, ctx.mats["light_port"]), (top + 0.60, ctx.mats["light_white"])):
            mm.box((mx + 0.032, 0, zl), (0.075, 0.075, 0.085), hwm)
            mm.box((mx + 0.055, 0, zl), (0.045, 0.052, 0.060), lm)
        # Wind vane / anemometer arm near top
        mm.cyl((mx - 0.22, -0.22, top + 0.72), (mx + 0.22, 0.22, top + 0.72), 0.009, chr_m, n=5)
        for (ax_o, ay_o) in ((-0.22, -0.22), (0.22, 0.22)):
            mm.cyl((mx + ax_o, ay_o, top + 0.72), (mx + ax_o, ay_o, top + 0.79), 0.008, chr_m, n=5)
            mm.ellipsoid((mx + ax_o, ay_o, top + 0.80), (0.035, 0.035, 0.02), hwm, nu=8, nv=5)
        # Forward signal yardarm + signal halyards rigged down to compass-deck rail + tyfon whistle horn
        yard_t = (1.42 - 0.04) / (top - roof - 0.04)
        yard_x = mx + 0.50 + (0.50 * 0.20 - 0.50) * yard_t
        mm.box((yard_x, 0, roof + 1.42), (0.065, 1.48, 0.055), mh)
        for sgn in (1, -1):
            # Signal halyard line from yardarm tip down to compass-deck railing
            mm.cyl((yard_x, sgn * 0.70, roof + 1.42), (mx - 0.10, sgn * (HW + 0.06), roof + 0.40), 0.005, ctx.mats["rope"], n=4)
        mm.cyl((mx + 0.30, 0.30, roof + 1.12), (mx + 0.56, 0.30, roof + 1.12), 0.068, ctx.mats["accent"], r1=0.13, n=14)
    else:
        top = roof + 1.9
        mm.cyl((mx, 0, roof + 0.04), (mx, 0, top), 0.06, mh, r1=0.035, n=14)
        mm.box((mx, 0, roof + 1.2), (0.08, 1.50, 0.06), mh)
    mm.finish()


# Free-fall launch arrangement attached directly to the aft accommodation embarkation deck (Deck 3).
FF_ANGLE = math.radians(36.0)
FF_LOW = V(-19.80, 0.0, 1.55)          # lower (launch) end of the rails, overhanging the transom
FF_LEN = 3.22                          # reaches directly up to x = -17.20, z = 3.44 (Deck 3 aft landing!)
FF_RAIL_Y = 0.40


def ff_point(u):
    """Point on the rail top line, u metres up the ramp from the launch end."""
    return FF_LOW + V(math.cos(FF_ANGLE), 0, math.sin(FF_ANGLE)) * u


def freefall_boat(b, stern_keel, L, W, H, hull_mat, trim_mat, dark_mat, tape_mat=None, hwm_mat=None, light_mat=None):
    """High-detail enclosed SOLAS free-fall lifeboat: smooth hull, keel skids, rub rails,
    recessed framed windows, SOLAS reflective tape, grab lines, stern prop guard, cupola beacon & hook."""
    d = V(-math.cos(FF_ANGLE), 0, -math.sin(FF_ANGLE))    # forward (bow) direction
    n = V(-math.sin(FF_ANGLE), 0, math.cos(FF_ANGLE))     # boat 'up'
    lat = V(0, 1, 0)
    Rb = rot_y(-FF_ANGLE) @ rot_z(math.pi)                # boat-local axes -> world (x = bow)
    tm = tape_mat or trim_mat
    hm = hwm_mat or dark_mat

    def P(s_, y, h):
        return stern_keel + d * s_ + lat * y + n * h

    def keel(t):
        return 0.22 * H * smoothstep(0.62, 1.0, t) ** 1.4 + 0.04 * H * (1 - smoothstep(0.0, 0.12, t))

    def top(t):
        return keel(t) + (H - keel(t)) * (1 - 0.38 * t ** 1.6)

    def half(t):
        return W / 2 * (0.80 + 0.20 * smoothstep(0.0, 0.3, t)) * math.sqrt(max(0.0, 1 - t ** 3.2))

    rings = []
    for i in range(25):
        t = i / 24
        k, tp, w = keel(t), top(t), max(0.012, half(t))
        mid, hh = (k + tp) / 2, (tp - k) / 2
        ring = []
        for j in range(24):
            a_ = 2 * math.pi * j / 24
            ca, sa = math.cos(a_), math.sin(a_)
            e = 0.60 if sa < 0 else 0.74
            ring.append(P(t * L, w * math.copysign(abs(ca) ** e, ca), mid + hh * math.copysign(abs(sa) ** e, sa)))
        rings.append(ring)
    b.loft(rings, hull_mat, cap0=True, cap1=False)
    # Twin bottom skid runners resting cleanly along launch rails
    for sgn in (1, -1):
        skid = [P(t * L, sgn * 0.24, keel(t) + 0.01) for t in np.linspace(0.06, 0.78, 8)]
        b.tube(skid, 0.024, hm, n=6)
    # Heavy rubber rub rail, SOLAS reflective tape dashes, grab-rail lifeline & framed cabin windows
    for sgn in (1, -1):
        rr = [P((i / 18) * L, sgn * (half(i / 18) + 0.014), keel(i / 18) + 0.42 * (top(i / 18) - keel(i / 18))) for i in range(2, 17)]
        b.tube(rr, 0.024, hm, n=6)
        # SOLAS retro-reflective white tape segments along flanks
        for t in (0.16, 0.36, 0.56, 0.76):
            p_t = P(t * L, sgn * (half(t) + 0.016), keel(t) + 0.52 * (top(t) - keel(t)))
            b.box(p_t, (0.16, 0.016, 0.042), tm, R=Rb)
        # Grab rail / lifeline along gunwale shoulder
        gr_pts = [P(t * L, sgn * (half(t) * 0.90 + 0.018), keel(t) + 0.62 * (top(t) - keel(t))) for t in (0.20, 0.45, 0.70)]
        b.tube(gr_pts, 0.008, trim_mat, n=5)
        # Framed side cabin porthole windows
        for t in (0.34, 0.47, 0.60, 0.73):
            wp = P(t * L, sgn * half(t) * 0.92, keel(t) + 0.72 * (top(t) - keel(t)))
            b.box(wp, (0.18, 0.065, 0.095), hm, R=Rb)
            b.box(wp + lat * (sgn * 0.01), (0.15, 0.06, 0.072), dark_mat, R=Rb)
    # Helm cupola with dark wrap-around glazing & top strobe beacon
    cup = P(0.17 * L, 0, top(0.17) + 0.02)
    b.ellipsoid(cup, (0.25, 0.21, 0.14), hull_mat, R=Rb, nu=18, nv=8)
    b.ellipsoid(cup + n * 0.03, (0.26, 0.215, 0.072), dark_mat, R=Rb, nu=18, nv=6)
    b.cyl(cup + n * 0.11, cup + n * 0.18, 0.026, light_mat or tm, n=10)
    # Top circular forward boarding hatch + SOLAS roof stripes
    b.cyl(P(0.64 * L, 0, top(0.64) - 0.01), P(0.64 * L, 0, top(0.64) + 0.045), 0.16, trim_mat, n=14)
    for dx_s in (0.38, 0.50):
        b.box(P(dx_s * L, 0, top(dx_s) + 0.012), (0.14, 0.28, 0.018), tm, R=Rb)
    # Aft watertight boarding door + forged release hook + stern prop nozzle guard
    b.box(P(0.0, 0, keel(0) + 0.46 * H), (0.04, 0.34, 0.44), hm, R=Rb)
    b.box(P(-0.012, 0, keel(0) + 0.46 * H), (0.03, 0.28, 0.38), dark_mat, R=Rb)
    b.box(P(0.06 * L, 0, top(0.06) + 0.04), (0.14, 0.10, 0.08), hm, R=Rb)
    b.torus(P(0.03 * L, 0, top(0.06) + 0.06), lat, 0.045, 0.014, hm, n1=10, n2=5)
    # Protective propeller duct & rudder at stern base
    b.torus(P(-0.03, 0, keel(0) + 0.12), d, 0.095, 0.018, hm, n1=14, n2=6)


def rib_boat(b, c, L, W, tube_mat, hull_mat, rub_mat=None, tape_mat=None, white_mat=None, light_mat=None):
    """High-detail SOLAS rescue RIB: inflatable collar with rubber rubbing strake & grab lines,
    white fiberglass deep-V hull, jockey console with windshield, A-frame arch, outboard & prop guard."""
    rm = rub_mat or hull_mat
    wm = white_mat or hull_mat
    tm = tape_mat or wm
    path = []
    for k in range(32):
        a_ = 2 * math.pi * k / 32
        path.append(c + V(L / 2 * math.copysign(abs(math.cos(a_)) ** 0.55, math.cos(a_)) - (0.06 if math.cos(a_) > 0 else 0),
                          W / 2 * math.sin(a_), 0))
    b.tube(path, 0.078, tube_mat, n=10, closed=True)
    # Outer dark rubber rubbing strake hugging inflatable collar
    strake = [c + (p - c).normalized() * ((p - c).length + 0.072) for p in path]
    b.tube(strake, 0.018, rm, n=6, closed=True)
    # SOLAS reflective tape bands around collar quarters
    for ang_t in (0.45, -0.45, 2.55, -2.55):
        tx = c.x + L * 0.44 * math.cos(ang_t)
        ty = c.y + W * 0.46 * math.sin(ang_t)
        b.box((tx, ty, c.z + 0.066), (0.08, 0.05, 0.018), tm, R=rot_z(ang_t))
    # Deep-V white fiberglass inner hull sole + bow storage locker
    b.ellipsoid(c + V(0, 0, -0.075), (L * 0.47, W * 0.40, 0.11), wm, nu=18, nv=8)
    b.box(c + V(L * 0.25, 0, 0.005), (0.24, 0.22, 0.09), wm)
    # Jockey steering console + angled windshield + grab bar
    b.box(c + V(0.05, 0, 0.03), (0.24, 0.20, 0.18), wm)
    b.box(c + V(0.11, 0, 0.145), (0.025, 0.18, 0.09), hull_mat, R=rot_y(math.radians(-22)))
    b.tube([c + V(0.08, -0.09, 0.12), c + V(0.08, -0.09, 0.21), c + V(0.08, 0.09, 0.21), c + V(0.08, 0.09, 0.12)], 0.008, wm, n=5)
    # Stern stainless A-frame light arch with strobe beacon
    for sgn in (1, -1):
        b.cyl(c + V(-L * 0.24, sgn * 0.19, 0.02), c + V(-L * 0.26, sgn * 0.13, 0.30), 0.013, wm, n=6)
    b.cyl(c + V(-L * 0.26, -0.14, 0.30), c + V(-L * 0.26, 0.14, 0.30), 0.013, wm, n=6)
    b.cyl(c + V(-L * 0.26, 0, 0.30), c + V(-L * 0.26, 0, 0.36), 0.022, light_mat or tm, n=8)
    # Outboard engine cowling, lower shaft leg & circular prop guard
    b.box(c + V(-L * 0.34, 0, 0.07), (0.16, 0.14, 0.18), hull_mat)
    b.cyl(c + V(-L * 0.36, 0, -0.01), c + V(-L * 0.36, 0, -0.14), 0.028, hull_mat, n=8)
    b.torus(c + V(-L * 0.38, 0, -0.14), (1, 0, 0), 0.052, 0.010, wm, n1=10, n2=5)


def build_lifesaving(ctx):
    lb = Builder("LifeSaving_Appliances", uv_scale=1.0)
    st = Builder("LifeSaving_Davits_Structure", uv_scale=1.0)
    orange = ctx.mats["lifeboat"]
    white = ctx.mats["house"]
    hwm = ctx.mats["hardware"]
    rail = ctx.mats["rail"]
    dark = ctx.mats["window"]
    chr_m = ctx.mats["chrome"]
    rub = ctx.mats["rubber"]
    tape = ctx.mats["tape_white"]
    light_w = ctx.mats["light_white"]
    X0, HW = HOUSE["x0"], HOUSE["hw"]
    decks = HOUSE["decks"]
    d2, d3, d4 = decks[1], decks[2], decks[3]

    # --- 1. Free-fall lifeboat ramp (I-beam rails, X-bracing, gussets & embarkation bridge) ----------
    top_pt = ff_point(FF_LEN)
    for sgn in (1, -1):
        y = sgn * FF_RAIL_Y
        p0, p1 = ff_point(0) + V(0, y, -0.06), top_pt + V(0, y, -0.06)
        # I-beam inclined side girder (web + top & bottom flanges)
        st.box((p0 + p1) * 0.5, (FF_LEN, 0.04, 0.13), hwm, R=rot_y(-FF_ANGLE))
        for off_n in (-0.065, 0.065):
            st.box((p0 + p1) * 0.5 + V(-math.sin(FF_ANGLE) * off_n, 0, math.cos(FF_ANGLE) * off_n),
                   (FF_LEN, 0.10, 0.022), hwm, R=rot_y(-FF_ANGLE))
        for u in (0.45, 1.65, FF_LEN - 0.08):
            q = ff_point(u) + V(0, y, -0.12)
            dz = ctx.deck_at(q.x)[0]
            st.box((q.x, y, (q.z + dz) / 2), (0.11, 0.11, q.z - dz + 0.04), hwm)
            st.box((q.x, y, dz + 0.02), (0.20, 0.20, 0.04), hwm)  # base gusset plate
        q0, q1 = ff_point(0.45) + V(0, y, -0.12), ff_point(FF_LEN - 0.08) + V(0, y, -0.12)
        st.cyl(V(q0.x, y, ctx.deck_at(q0.x)[0] + 0.10), V(q1.x, y, q1.z - 0.10), 0.032, hwm, n=8)
        st.box_between(q1.x, X0 + 0.04, y - 0.05, y + 0.05, d3 - 0.16, d3 - 0.06, hwm)
        st.box_between(q1.x, X0 + 0.04, y - 0.05, y + 0.05, d2 - 0.12, d2 - 0.04, hwm)
    # Cross-beams & X-bracing diagonals between port and starboard support columns
    for u in (0.45, 1.65, FF_LEN - 0.08):
        q = ff_point(u) + V(0, 0, -0.16)
        st.box(q, (0.11, 2 * FF_RAIL_Y + 0.12, 0.09), hwm)
        dz_u = ctx.deck_at(q.x)[0] + 0.16
        st.cyl((q.x, -FF_RAIL_Y, dz_u), (q.x, FF_RAIL_Y, q.z - 0.06), 0.020, hwm, n=6)
        st.cyl((q.x, FF_RAIL_Y, dz_u), (q.x, -FF_RAIL_Y, q.z - 0.06), 0.020, hwm, n=6)

    # Free-fall lifeboat seated cleanly in the rails
    BL, BW, BH = 2.65, 0.88, 0.84
    n_up = V(-math.sin(FF_ANGLE), 0, math.cos(FF_ANGLE))
    stern_keel = ff_point(0.22 + BL) - n_up * 0.095
    freefall_boat(lb, stern_keel, BL, BW, BH, orange, white, dark, tape_mat=tape, hwm_mat=hwm, light_mat=light_w)

    # Integrated embarkation bridge platform with toe-boards & double rails
    px0, px1 = top_pt.x - 0.18, X0 + 0.02
    pz = d3
    st.box_between(px0, px1, -0.82, 0.82, pz - 0.06, pz, ctx.mats["grating"])
    for sgn in (1, -1):
        st.box_between(px0, X0 - 0.78, sgn * 0.78, sgn * 0.82, pz, pz + 0.055, hwm)
        for zr, rr in ((pz + 0.36, 0.015), (pz + 0.21, 0.011)):
            st.tube([V(px0, sgn * 0.80, zr), V(X0 - 0.78, sgn * 0.80, zr)], rr, rail, n=6)
        st.cyl((px0, sgn * 0.80, pz), (px0, sgn * 0.80, pz + 0.37), 0.012, rail, n=6)

    # Recovery davit arms cantilevered from Deck 4 with winch drum, sheaves & hydraulic actuator
    dv_x0, dv_x1, dv_z = X0 + 0.02, -18.55, d4 - 0.10
    for sgn in (1, -1):
        st.cyl((dv_x0, sgn * 0.68, dv_z), (dv_x1, sgn * 0.68, dv_z - 0.45), 0.058, hwm, n=12)
        st.cyl((X0 + 0.02, sgn * 0.68, d3), (dv_x1 + 0.25, sgn * 0.68, dv_z - 0.35), 0.045, hwm, n=10)
        # Hydraulic recovery ram cylinder
        st.cyl((X0 + 0.02, sgn * 0.68, d3 + 0.45), (dv_x1 + 0.72, sgn * 0.68, dv_z - 0.22), 0.026, chr_m, n=8)
    st.box((dv_x1, 0, dv_z - 0.45), (0.15, 1.50, 0.15), hwm)
    st.cyl((dv_x1, -0.22, dv_z - 0.50), (dv_x1, 0.22, dv_z - 0.50), 0.068, hwm, n=14)  # winch drum
    st.cyl((dv_x1, 0, dv_z - 0.50), (dv_x1, 0, stern_keel.z + 0.25), 0.012, hwm, n=6)

    # --- 2. High-detail rescue RIB & slewing hydraulic davit on port side deck -----------------------
    rb_x = -13.65
    rb_dz = ctx.deck_at(rb_x)[0]
    rb = V(rb_x, 3.10, rb_dz + 0.42)
    for dx in (-0.38, 0.38):
        st.box_between(rb.x + dx - 0.05, rb.x + dx + 0.05, rb.y - 0.22, rb.y + 0.22, rb_dz - 0.02, rb.z - 0.08, hwm)
        st.box_between(rb.x + dx - 0.06, rb.x + dx + 0.06, rb.y - 0.24, rb.y + 0.24, rb.z - 0.10, rb.z - 0.06, rub)
        # Securing lashing webbing strap over collar into cradle
        st.box((rb.x + dx, rb.y + 0.24, rb.z - 0.01), (0.04, 0.025, 0.18), ctx.mats["safety_yellow"])
        st.box((rb.x + dx, rb.y - 0.24, rb.z - 0.01), (0.04, 0.025, 0.18), ctx.mats["safety_yellow"])
    rib_boat(lb, rb, 1.38, 0.52, orange, hwm, rub_mat=rub, tape_mat=tape, white_mat=white, light_mat=light_w)
    # Slewing rescue-boat davit with base flange, hydraulic slewing actuator & winch drum
    dvx, dvy = rb_x - 0.98, 2.98
    dv_dz = ctx.deck_at(dvx)[0]
    st.cyl((dvx, dvy, dv_dz - 0.02), (dvx, dvy, dv_dz + 0.05), 0.14, hwm, n=14)
    st.cyl((dvx, dvy, dv_dz + 0.02), (dvx, dvy, dv_dz + 1.25), 0.068, hwm, n=14)
    st.cyl((dvx, dvy, dv_dz + 1.22), (rb.x, rb.y, dv_dz + 1.22), 0.050, hwm, n=12)
    st.cyl((dvx, dvy, dv_dz + 0.85), (dvx + 0.45, dvy + 0.04, dv_dz + 1.20), 0.024, chr_m, n=8)  # luffing ram
    # Hoist winch drum + sheave tip + wire fall
    st.cyl((dvx + 0.11, dvy - 0.10, dv_dz + 0.56), (dvx + 0.11, dvy + 0.10, dv_dz + 0.56), 0.062, hwm, n=12)
    st.box((rb.x, rb.y, dv_dz + 1.20), (0.08, 0.08, 0.08), hwm)
    st.cyl((rb.x, rb.y, dv_dz + 1.18), (rb.x, rb.y, rb.z + 0.10), 0.009, hwm, n=5)

    # --- 3. Ribbed fiberglass life-raft canisters with twin HRU bands & orange safety band ------------
    for sgn in (1, -1):
        lx, ly = X0 - 0.42, sgn * 1.95
        st.box((lx, ly, d2 + 0.03), (0.50, 0.30, 0.05), hwm)
        for dx in (-0.16, 0.16):
            st.box((lx + dx, ly, d2 + 0.09), (0.048, 0.30, 0.10), hwm)
        lb.ellipsoid((lx, ly, d2 + 0.22), (0.29, 0.145, 0.145), white, nu=18, nv=10)
        for dx in (-0.11, 0.11):
            lb.torus((lx + dx, ly, d2 + 0.22), (1, 0, 0), 0.140, 0.012, rub, n1=16, n2=6)
        lb.torus((lx, ly, d2 + 0.22), (1, 0, 0), 0.146, 0.010, orange, n1=16, n2=6)
        lb.box((lx - 0.28, ly, d2 + 0.18), (0.045, 0.065, 0.085), ctx.mats["accent"])

    # --- 4. Lifebuoys with 4 SOLAS white reflective tape bands & quick-release brackets --------------
    for sgn in (1, -1):
        x = -19.05
        dz, w = ctx.deck_at(x)
        y = sgn * (w - 0.12 - 0.07)
        for c_buoy, y_br in ((V(x, y, dz + 0.31), sgn * (w - 0.12 - 0.02)),
                             (V(X0 + 0.45, sgn * (HW + 0.05), 1.75), sgn * (HW + 0.01))):
            lb.torus(c_buoy, (0, 1, 0), 0.17, 0.042, orange, n1=20, n2=8)
            for a_t in (0, math.pi * 0.5, math.pi, math.pi * 1.5):
                tp = c_buoy + V(0.17 * math.cos(a_t), 0, 0.17 * math.sin(a_t))
                lb.torus(tp, (-math.sin(a_t), 0, math.cos(a_t)), 0.043, 0.008, tape, n1=10, n2=4)
            st.box((c_buoy.x, y_br, c_buoy.z + 0.15), (0.065, 0.065, 0.05), hwm)
    lb.finish()
    st.finish()


# ==================================================================================================
# 12. MARKINGS  (name, draft marks, load line, bow-thruster sign) projected onto the real shell
# ==================================================================================================
def text_geometry(text, size=0.3, extrude=0.006):
    cu = bpy.data.curves.new("tmp_txt", type="FONT")
    cu.body = text
    cu.size = size
    cu.extrude = extrude
    cu.align_x = "CENTER"
    cu.align_y = "CENTER"
    ob = bpy.data.objects.new("tmp_txt", cu)
    bpy.context.scene.collection.objects.link(ob)
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(ob.evaluated_get(dg))
    verts = [tuple(v.co) for v in me.vertices]
    faces = [tuple(p.vertices) for p in me.polygons]
    bpy.data.objects.remove(ob)
    bpy.data.curves.remove(cu)
    bpy.data.meshes.remove(me)
    return verts, faces


def rect2d(a0, a1, b0, b1, d=0.006):
    verts = [(a0, b0, 0), (a1, b0, 0), (a1, b1, 0), (a0, b1, 0), (a0, b0, d), (a1, b0, d), (a1, b1, d), (a0, b1, d)]
    faces = [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]
    return verts, faces


def ring2d(r0, r1, n=32, d=0.006):
    verts, faces = [], []
    for k in range(n):
        a = 2 * math.pi * k / n
        for (r, z) in ((r0, 0), (r1, 0), (r1, d), (r0, d)):
            verts.append((r * math.cos(a), r * math.sin(a), z))
    for k in range(n):
        k2 = (k + 1) % n
        for s in range(4):
            s2 = (s + 1) % 4
            faces.append((k * 4 + s, k * 4 + s2, k2 * 4 + s2, k2 * 4 + s))
    return verts, faces


def project_side(ctx, b, geo, x0, z0, side, mat, offset=0.012, scale=1.0, extrude_from=None):
    """Map 2D marking geometry (a = along reading direction, b = up, c = depth) onto the hull side."""
    verts, faces = geo
    cmin = min(v[2] for v in verts) if extrude_from is None else extrude_from
    out = []
    for (a, bb, c) in verts:
        x = x0 + (a * scale) * (-1 if side > 0 else 1)
        z = z0 + bb * scale
        w = ctx.hw(x, z)
        if w <= 0:
            w = ctx.hw(x - 0.05 * (1 if x > 0 else -1), z)
        out.append(V(x, side * (w + offset + (c - cmin)), z))
    b.add_mesh(out, faces, mat)


def project_transom(ctx, b, geo, y0, z0, mat, offset=0.012, scale=1.0):
    verts, faces = geo
    cmin = min(v[2] for v in verts)
    out = []
    for (a, bb, c) in verts:
        y = y0 - a * scale          # viewed from astern, screen-right is -Y
        z = z0 + bb * scale
        hit = ctx.bvh.ray_cast(V(-15.0, y, z), V(-1, 0, 0), 8.0)
        x = hit[0].x if hit[0] is not None else GA["hull"]["transomX"]
        out.append(V(x - offset - (c - cmin), y, z))
    b.add_mesh(out, faces, mat)


def build_markings(ctx):
    mk = Builder("Hull_Markings", uv_scale=1.0)
    white = ctx.mats["marking"]
    name = ctx.cfg.get("ship_name", "ASCEND MARINER")
    port = ctx.cfg.get("home_port", "")
    S = ctx.form.S
    for side in (1, -1):
        project_side(ctx, mk, text_geometry(name, 0.34), 14.4 + S - 1.2, 0.36, side, white)
        # draft marks (Roman numerals, classic style) fore, aft and amidships
        for xm in (22.2, -15.8, 2.6):
            for k, num in enumerate(["II", "IV", "VI", "VIII", "X", "XII", "XIV"]):
                z = KEEL_Z + 0.30 * (k + 1)
                if z > -0.6:
                    continue
                if min(ctx.hw(xm + dx, z + dz) for dx in (-0.12, 0.12) for dz in (0.0, 0.13)) < 0.3:
                    continue                                        # no plating there (stern run / forefoot)
                project_side(ctx, mk, text_geometry(num, 0.13), xm, z, side, white)
        # load line: deck line, Plimsoll disc, ladder
        lx = 3.6
        project_side(ctx, mk, rect2d(-0.32, 0.32, -0.012, 0.012), lx, 0.70, side, white)
        project_side(ctx, mk, ring2d(0.15, 0.175), lx, WL_Z, side, white)
        project_side(ctx, mk, rect2d(-0.26, 0.26, -0.011, 0.011), lx, WL_Z, side, white)
        for i, (lbl, dz) in enumerate((("TF", 0.13), ("F", 0.09), ("T", 0.04), ("S", 0.0), ("W", -0.04))):
            a = -0.42 if side > 0 else 0.42
            project_side(ctx, mk, rect2d(-0.07, 0.07, -0.007, 0.007), lx + (-0.50 if side < 0 else 0.50) * 1, WL_Z + dz, side, white)
            project_side(ctx, mk, text_geometry(lbl, 0.05), lx + (-0.62 if side < 0 else 0.62), WL_Z + dz, side, white)
        project_side(ctx, mk, rect2d(-0.006, 0.006, -0.07, 0.15), lx + (-0.43 if side < 0 else 0.43), WL_Z, side, white)
        project_side(ctx, mk, text_geometry("A", 0.10), lx + (-0.22 if side < 0 else 0.22), WL_Z + 0.24, side, white)
        project_side(ctx, mk, text_geometry("C", 0.10), lx + (0.22 if side < 0 else -0.22), WL_Z + 0.24, side, white)
        # bow thruster sign directly above the forward tunnel, just above the white boot-top stripe
        project_side(ctx, mk, ring2d(0.17, 0.205), BT_X, -0.78, side, white)
        for ang in (45, -45):
            g = rect2d(-0.16, 0.16, -0.016, 0.016)
            ca, sa = math.cos(math.radians(ang)), math.sin(math.radians(ang))
            gv = [(a * ca - bb * sa, a * sa + bb * ca, c) for (a, bb, c) in g[0]]
            project_side(ctx, mk, (gv, g[1]), BT_X, -0.78, side, white)
    project_transom(ctx, mk, text_geometry(name, 0.30), 0.0, 0.42, white)
    if port:
        project_transom(ctx, mk, text_geometry(port, 0.17), 0.0, 0.05, white)
    mk.finish()


# ==================================================================================================
# 13. QA: real-hull sections + geometry checks
# ==================================================================================================
# Thresholds (metres = scene units). Clearances follow the usual single-screw rules of thumb.
QA_TIP_CLEARANCE_D = 0.25      # propeller tip to hull >= 0.25 D
QA_RUDDER_CLEARANCE_D = 0.25   # propeller (aft face of the blades) to rudder >= 0.25 D
QA_BT_AXIS_IMMERSION_D = 1.0   # bow thruster: tunnel axis >= 1 D below the waterline
QA_BT_TOP_IMMERSION_D = 0.5    # ... and tunnel top >= 0.5 D below it
QA_TOUCH = 0.03                # parts closer than this count as touching
SECTION_DX, SECTION_DZ = 0.25, 0.10

# Objects that belong inside the hull (or pass through its shell by design); everything else must stay outboard
# of the shell or above the deck.
INBOARD_OBJECTS = ("ShipHull", "Main_Deck", "EngineRoom_Conforming_TankTop", "Pad_Foundations", "Machinery_Mezzanine",
                   "Mezzanine_Pillars", "Internal_", "BowThruster_", "Propeller_Shaft_Bossing", "Stern_Tube_Seal",
                   "Rudder_Stock_Assembly", "Hatch_Coamings", "Anchor_Chain_Cable", "Deck_Fittings_Vents",
                   "CableTray_", "Bulkhead_MCT_")


def _world_verts(obj):
    me = obj.data
    co = np.empty(len(me.vertices) * 3)
    me.vertices.foreach_get("co", co)
    co = co.reshape(-1, 3)
    mw = np.array(obj.matrix_world)
    return co @ mw[:3, :3].T + mw[:3, 3]


def _bvh(obj):
    v = _world_verts(obj)
    return BVHTree.FromPolygons([tuple(p) for p in v], [tuple(p.vertices) for p in obj.data.polygons])


def _mesh_objects():
    return [o for o in bpy.context.scene.objects if o.type == "MESH" and len(o.data.polygons)]


def _inside_half_breadth(ctx, x, z):
    """Half-breadth of the moulded (uncut) shell at (x, z), 0 when the centreline point is outside the hull."""
    hit = ctx.bvh.ray_cast(V(x, 0.0, z), V(0, 1, 0), 30.0)
    if hit[0] is None or hit[1].y <= 0:        # no hull, or we hit the shell from outside
        return 0.0
    return hit[3]


def _keel_line_at(ctx, x):
    """Lowest hull point on the centreline at x (the counter bottom over the propeller aperture), or None."""
    hit = ctx.bvh.ray_cast(V(x, 0.0, KEEL_Z - 5.0), V(0, 0, 1), 20.0)
    return hit[0].z if hit[0] is not None else None


def hull_sections(ctx):
    """Half-breadth table of the real shell, in three.js axes (x stern->bow, y up, |z| = half-breadth)."""
    v = _world_verts(ctx.shell_obj)
    x_min, x_max = float(v[:, 0].min()), float(v[:, 0].max())
    z_min, z_max = float(v[:, 2].min()), float(v[:, 2].max())
    xs = [x_min + 1e-3] + [float(x) for x in np.arange(math.ceil(x_min / SECTION_DX) * SECTION_DX, x_max, SECTION_DX)
                           if x_min + 1e-3 < x < x_max - 1e-3] + [x_max - 1e-3]
    zs = [z_min + 5e-3] + [float(z) for z in np.arange(math.ceil(z_min / SECTION_DZ) * SECTION_DZ, z_max, SECTION_DZ)
                           if z_min + 5e-3 < z < z_max - 1e-3] + [z_max - 1e-3]
    hb = [[round(_inside_half_breadth(ctx, x, z), 3) for z in zs] for x in xs]
    keel = [_keel_line_at(ctx, x) for x in xs]
    deck = [ctx.deck_at(x) for x in xs]
    return dict(
        about="Real-hull half-breadths written by scripts/blender/hull_lib.py; read by scripts/qa/check-layout.mjs. "
              "three.js axes: x stern->bow, y up, z athwartships. halfBreadth[i][j] is the inner half-width of the "
              "shell at x[i], y[j] (0 = outside the hull). keel = lowest hull point on the centreline, deck = main "
              "deck height and half-width at the side.",
        variant=ctx.cfg["name"], glb=ctx.cfg["export"],
        extent=dict(xMin=round(x_min, 3), xMax=round(x_max, 3), yMin=round(z_min, 3), yMax=round(z_max, 3)),
        x=[round(x, 3) for x in xs], y=[round(z, 3) for z in zs], halfBreadth=hb,
        keel=[None if k is None else round(k, 3) for k in keel],
        deck=[round(d[0], 3) for d in deck], deckHalfWidth=[round(d[1], 3) for d in deck])


def export_sections(ctx):
    path = os.path.join(MODELS_DIR, ctx.cfg["export"].replace(".glb", ".sections.json"))
    data = hull_sections(ctx)
    with open(path, "w", encoding="utf-8", newline="\n") as f:
        json.dump(data, f, separators=(",", ":"))
        f.write("\n")
    print(f"[hull_lib] sections  {path}  ({len(data['x'])} frames x {len(data['y'])} waterlines)")
    return path


def _check_slots(ctx):
    """Equipment boxes from the GA spec against the real shell (the app check does the same on the exported sections)."""
    problems = []
    for e in ctx.layout:
        if e["space"] != "hull":
            continue
        for x in (e["x0"], e["x1"]):
            for z in (e["z0"] + 0.02, min(e["z1"], DECK_Z - 0.02)):
                need = max(abs(e["y0"]), abs(e["y1"]))
                have = ctx.hw(x, z)
                if have + 0.015 < need:
                    problems.append(f"slot {e['id']}: pokes through the shell at x={x:.2f} z={z:.2f} (needs {need:.2f}, hull {have:.2f})")
        for bx in BULKHEADS:
            if e["x0"] < bx < e["x1"] and e["id"] != "bow":
                problems.append(f"slot {e['id']}: crosses bulkhead at x={bx}")
    # steering gear: on the rudder stock, on its flat, aft of the aft-peak bulkhead
    steer = next((e for e in ctx.layout if e["id"] == "eSteer"), None)
    if steer:
        if abs(steer["cx"] - RUDDER_STOCK_X) > 0.01 or abs(steer["cy"]) > 0.01:
            problems.append(f"slot eSteer: not on the rudder stock (x={steer['cx']:.2f}, stock {RUDDER_STOCK_X:.2f})")
        if abs(steer["z0"] - (STEER_FLAT_Z + 0.033)) > 0.005:
            problems.append(f"slot eSteer: not standing on the steering flat (z0={steer['z0']:.3f}, flat {STEER_FLAT_Z:.3f})")
        if steer["x1"] > BULKHEADS[0] - 0.10:
            problems.append("slot eSteer: not aft of the aft-peak bulkhead")
    for e in ctx.layout:
        if e["space"] == "house" and not (HOUSE["x0"] <= e["x0"] and e["x1"] <= HOUSE["x1"]):
            problems.append(f"slot {e['id']}: outside accommodation length")
    return problems


def _check_protrusion(ctx, objs):
    """Hull-owned parts against the moulded shell."""
    problems = []
    by_name = {o.name: o for o in objs}
    hw = ctx.hw

    def excess(o, limit, what):
        v = _world_verts(o)
        worst, at = -1e9, None
        for p in v[:: max(1, len(v) // 1500)]:
            d = abs(p[1]) - hw(p[0], p[2])
            if d > worst:
                worst, at = d, p
        if worst > limit:
            problems.append(f"{o.name}: {what} {worst:.3f} outside the shell at x={at[0]:.2f} z={at[2]:.2f}")

    if "BowThruster_Tunnel" in by_name:
        excess(by_name["BowThruster_Tunnel"], 0.01, "tunnel sticks out")
    # outboard appendages: must sit on the shell, no deeper than their own depth
    for name, depth in (("BowThruster_Grids", 0.10), ("Bilge_Keels", 0.30), ("Hull_Fender_Strake", 0.08), ("Hull_Anodes", 0.06),
                        ("SeaChest_Gratings", 0.04), ("Hull_Markings", 0.03)):
        o = by_name.get(name)
        if not o:
            continue
        v = _world_verts(o)
        d = np.array([ctx.bvh.find_nearest(Vector(p))[3] for p in v[:: max(1, len(v) // 3000)]])
        if d.max() > depth + 0.01:
            problems.append(f"{name}: stands {d.max():.3f} off the shell (allowed {depth:.2f})")
    # rudder: hung under the counter, not through it
    rud = by_name.get("SemiBalanced_Rudder")
    if rud:
        rb = _bvh(rud)
        if rb.overlap(ctx.bvh):
            problems.append("SemiBalanced_Rudder: intersects the hull shell")
        top = float(_world_verts(rud)[:, 2].max())
        counter = _keel_line_at(ctx, RUDDER_STOCK_X)
        if counter is None or not (0.02 <= counter - top <= 0.20):
            problems.append(f"SemiBalanced_Rudder: gap to the counter is {(counter or 0) - top:.3f} (want 0.02-0.20)")
    # everything else stays outboard of the shell or above the deck
    xr = np.array([r[0] for r in ctx.deck_rows])
    zr = np.array([r[1] for r in ctx.deck_rows])
    x_lo, x_hi = float(xr.min()), float(xr.max())
    for o in objs:
        if o.name.startswith(INBOARD_OBJECTS):
            continue
        v = _world_verts(o)
        low = v[(v[:, 0] > x_lo + 0.05) & (v[:, 0] < x_hi - 0.05) & (v[:, 2] < np.interp(v[:, 0], xr, zr) - 0.06)]
        bad = [p for p in low if abs(p[1]) < hw(p[0], p[2]) - 0.06]
        if bad:
            p = bad[0]
            problems.append(f"{o.name}: {len(bad)} vertices inside the hull below the deck (e.g. x={p[0]:.2f} y={p[1]:.2f} z={p[2]:.2f})")
    return problems


def _check_clearances(ctx, objs):
    problems = []
    P = GA["propulsion"]
    D, L = P["propellerDiameter"], P["propellerLength"]
    R = D / 2
    shell = _bvh(ctx.shell_obj)
    # propeller tip circle (over the blade length) to the hull
    tip = min(shell.find_nearest(V(x, R * math.cos(a), SHAFT_Z + R * math.sin(a)))[3]
              for x in (PROP_X - L / 2, PROP_X, PROP_X + L / 2) for a in np.linspace(0, 2 * math.pi, 72, endpoint=False))
    # aft face of the blades to the rudder
    rud = next((o for o in objs if o.name == "SemiBalanced_Rudder"), None)
    rgap = None
    if rud:
        rb = _bvh(rud)
        rgap = min(rb.find_nearest(V(PROP_X - L / 2, r * math.cos(a), SHAFT_Z + r * math.sin(a)))[3]
                   for r in np.linspace(0.25 * R, R, 4) for a in np.linspace(0, 2 * math.pi, 48, endpoint=False))
    bt_d = 2 * BT_R
    axis, top = WL_Z - BT_Z, WL_Z - (BT_Z + BT_R)
    keel = _keel_line_at(ctx, BT_X)
    collision = max(BULKHEADS)
    rows = [("propeller tip to hull", tip, QA_TIP_CLEARANCE_D * D, D),
            ("propeller to rudder", rgap, QA_RUDDER_CLEARANCE_D * D, D),
            ("bow thruster axis below WL", axis, QA_BT_AXIS_IMMERSION_D * bt_d, bt_d),
            ("bow thruster top below WL", top, QA_BT_TOP_IMMERSION_D * bt_d, bt_d),
            ("bow thruster tunnel above keel", (BT_Z - BT_R) - (keel if keel is not None else KEEL_Z), 0.10, bt_d),
            ("bow thruster forward of collision bhd", (BT_X - BT_R) - collision, 0.20, bt_d)]
    print("[hull_lib] clearances:")
    for name, have, need, ref in rows:
        if have is None:
            continue
        ok = have + 1e-6 >= need
        print(f"   {'ok' if ok else '!!'} {name:38s} {have:6.3f}  (min {need:.3f}, {have / ref:.2f} D)")
        if not ok:
            problems.append(f"clearance: {name} is {have:.3f}, needs {need:.3f}")
    return problems


def _islands(obj):
    """Connected pieces of one object: list of (vertex array, triangle index array)."""
    me = obj.data
    v = _world_verts(obj)
    n = len(v)
    ev = np.empty(len(me.edges) * 2, dtype=np.int64)
    me.edges.foreach_get("vertices", ev)
    ev = ev.reshape(-1, 2)
    lab = np.arange(n)
    while True:
        m = np.minimum(lab[ev[:, 0]], lab[ev[:, 1]])
        new = lab.copy()
        np.minimum.at(new, ev[:, 0], m)
        np.minimum.at(new, ev[:, 1], m)
        new = new[new]
        if np.array_equal(new, lab):
            break
        lab = new
    me.calc_loop_triangles()
    tri = np.empty(len(me.loop_triangles) * 3, dtype=np.int64)
    me.loop_triangles.foreach_get("vertices", tri)
    tri = tri.reshape(-1, 3)
    out = []
    tri_lab = lab[tri[:, 0]]
    for l in np.unique(lab):
        vid = np.nonzero(lab == l)[0]
        t = tri[tri_lab == l]
        if len(t) == 0:
            continue
        remap = np.full(n, -1, dtype=np.int64)
        remap[vid] = np.arange(len(vid))
        out.append((v[vid], remap[t]))
    return out


def _check_floating(ctx, objs):
    """Every connected piece must touch the ship: pieces are linked when they intersect or come within QA_TOUCH,
    and every group of linked pieces must reach the hull shell."""
    pieces = []          # (object name, verts, tris)
    for o in objs:
        for vv, tt in _islands(o):
            pieces.append((o.name, vv, tt))
    n = len(pieces)
    lo = np.array([p[1].min(0) for p in pieces]) - QA_TOUCH
    hi = np.array([p[1].max(0) for p in pieces]) + QA_TOUCH
    parent = list(range(n))

    def find(i):
        while parent[i] != i:
            parent[i] = parent[parent[i]]
            i = parent[i]
        return i

    trees = {}

    def tree(i):
        if i not in trees:
            vv, tt = pieces[i][1], pieces[i][2]
            trees[i] = BVHTree.FromPolygons([tuple(p) for p in vv], [tuple(t) for t in tt])
        return trees[i]

    def near(a, b):
        """Some vertex of piece a lies on, or just inside, the surface of piece b."""
        tb, vv = tree(b), pieces[a][1]
        box_lo, box_hi = lo[b], hi[b]
        vv = vv[np.all((vv >= box_lo) & (vv <= box_hi), axis=1)]
        for p in vv[:: max(1, len(vv) // 96)]:
            hit = tb.find_nearest(Vector(p), 0.12)
            if hit[0] is not None and (hit[3] <= QA_TOUCH or (Vector(p) - hit[0]).dot(hit[1]) < 0):
                return True
        return False

    def touch(a, b):
        return bool(tree(a).overlap(tree(b))) or near(a, b) or near(b, a)

    order = np.argsort(-np.array([len(p[1]) for p in pieces]))   # big pieces first: they link most things
    for i in order:
        cand = np.nonzero(np.all(lo <= hi[i], axis=1) & np.all(hi >= lo[i], axis=1))[0]
        for j in cand:
            if j == i or find(i) == find(j):
                continue
            if touch(i, j):
                parent[find(i)] = find(j)
    roots = {find(i) for i, p in enumerate(pieces) if p[0] == "ShipHull"}
    groups = {}
    for i in range(n):
        r = find(i)
        if r not in roots:
            groups.setdefault(r, []).append(i)
    problems = []
    for idx in groups.values():
        v = np.concatenate([pieces[i][1] for i in idx])
        c, s = (v.min(0) + v.max(0)) / 2, v.max(0) - v.min(0)
        names = sorted({pieces[i][0] for i in idx})
        problems.append(f"floating: {len(idx)} piece(s) of {', '.join(names)} at x={c[0]:.2f} y={c[1]:.2f} z={c[2]:.2f} "
                        f"(size {s[0]:.2f} x {s[1]:.2f} x {s[2]:.2f})")
    print(f"[hull_lib] floating-part check: {n} pieces, {len(groups)} not connected to the hull")
    return problems


def validate(ctx):
    objs = _mesh_objects()
    problems = _check_slots(ctx) + _check_protrusion(ctx, objs) + _check_clearances(ctx, objs) + _check_floating(ctx, objs)
    # Blender Asset QA checks (EL4CTEO/blender-skills): verify UVs, materials, and finite coordinates
    total_verts = 0
    total_tris = 0
    for o in objs:
        me = o.data
        total_verts += len(me.vertices)
        me.calc_loop_triangles()
        total_tris += len(me.loop_triangles)
        if not me.materials:
            problems.append(f"asset-qa: {o.name} has no assigned material")
        if any(not (math.isfinite(v.co.x) and math.isfinite(v.co.y) and math.isfinite(v.co.z)) for v in me.vertices):
            problems.append(f"asset-qa: {o.name} contains non-finite vertex coordinates")
    print(f"[hull_lib] asset-qa: {len(objs)} meshes, {total_verts:,} verts, {total_tris:,} tris")
    print("\n[hull_lib] QA:", "OK - slots fit, nothing protrudes or floats, clearances met" if not problems else f"{len(problems)} problem(s)")
    for p in problems:
        print("   !!", p)
    return problems


# ==================================================================================================
# 13b. PHASE 2 — CYCLES OPTIX BAKED CONTACT AMBIENT OCCLUSION (UVMap_AO / TEXCOORD_1)
# ==================================================================================================
AO_RECEIVER_NAMES = (
    "ShipHull",
    "Main_Deck",
    "Accommodation_Block",
    "House_Deck_Levels",
    "Funnel_Casing",
    "Funnel_Livery_Band",
    "CargoBay_Pad_HatchCovers",
    "Sietas_Hold1_PontoonHatch",
    "Sietas_Port_Crane_Aft",
    "Bilge_Keels",
    "SemiBalanced_Rudder",
    "Propeller_Shaft_Bossing",
    "BowThruster_Tunnel",
    "Hull_Fender_Strake",
)

# Non-solid / interior / decal objects must not darken exterior hull/deck crevices during AO baking.
AO_HIDDEN_PREFIXES = (
    "Internal_Deck_Bulkhead_Tank_",
    "Internal_ECR_Enclosure",
    "Internal_EDG_Room",
    "Internal_EFire_Room",
    "Internal_Steering_Gear_Flat",
    "CableTray_",
    "Bulkhead_MCT_Transits",
    "Watertight_Bulkhead_",
    "EngineRoom_Conforming_TankTop",
    "Machinery_Mezzanine_Platforms",
    "Mezzanine_Pillars_Rails",
    "Pad_Foundations",
)
AO_HIDDEN_EXACT = {"Bridge_Window_Glazing", "Hull_Markings"}


def _configure_cycles_ao_device(scene):
    scene.render.engine = "CYCLES"
    scene.cycles.use_denoising = False
    scene.cycles.use_adaptive_sampling = False
    scene.cycles.device = "CPU"
    try:
        cprefs = bpy.context.preferences.addons["cycles"].preferences
        for backend in ("OPTIX", "CUDA"):
            try:
                cprefs.compute_device_type = backend
                cprefs.get_devices()
                gpus = [d for d in cprefs.devices if d.type == backend]
                if gpus:
                    for d in cprefs.devices:
                        d.use = (d.type == backend)
                    scene.cycles.device = "GPU"
                    return backend
            except Exception:
                continue
    except Exception:
        pass
    return "CPU"


def _attach_macro_ao_to_material(mat, ao_img):
    """Attach the baked exterior contact AO atlas (UVMap_AO / TEXCOORD_1) without overwriting ORM on TEXCOORD_0."""
    nt = mat.node_tree
    ng = _get_gltf_output_group()
    for n in list(nt.nodes):
        if n.type == "GROUP" and n.node_tree == ng:
            nt.nodes.remove(n)
    uv1 = nt.nodes.new("ShaderNodeUVMap")
    uv1.uv_map = "UVMap_AO"
    uv1.location = (-360, -440)
    t_ao = nt.nodes.new("ShaderNodeTexImage")
    t_ao.image = ao_img
    t_ao.name = "Exterior_Contact_AO"
    t_ao.location = (-120, -440)
    sep = nt.nodes.new("ShaderNodeSeparateColor")
    sep.location = (130, -440)
    grp = nt.nodes.new("ShaderNodeGroup")
    grp.node_tree = ng
    grp.location = (340, -440)
    nt.links.new(uv1.outputs["UV"], t_ao.inputs["Vector"])
    nt.links.new(t_ao.outputs["Color"], sep.inputs["Color"])
    nt.links.new(sep.outputs["Red"], grp.inputs["Occlusion"])


def bake_exterior_contact_ao(ctx, res=2048, samples=4, ao_node_samples=8, distance=3.0, margin=4, floor=0.26):
    """Pack hero exterior meshes onto a non-overlapping UVMap_AO atlas and bake localized Cycles contact AO."""
    if os.environ.get("HULL_BAKE_AO", "1") == "0":
        print("[hull_lib] AO bake skipped (HULL_BAKE_AO=0)", flush=True)
        return None
    t_ao0 = time.time()
    all_meshes = _mesh_objects()
    receivers = [o for o in all_meshes if o.name in AO_RECEIVER_NAMES and len(o.data.polygons) > 0]
    if not receivers:
        return None
    receiver_set = {o.name for o in receivers}
    print(f"[hull_lib] AO bake: unwrapping {len(receivers)} hero exterior meshes -> {res}x{res} UVMap_AO ...", flush=True)

    # Ensure primary UVMap stays index 0 and create a fresh non-overlapping UVMap_AO as index 1.
    for o in receivers:
        me = o.data
        if len(me.uv_layers) == 0:
            me.uv_layers.new(name="UVMap")
        if "UVMap_AO" in me.uv_layers:
            me.uv_layers.remove(me.uv_layers["UVMap_AO"])
        uv_ao = me.uv_layers.new(name="UVMap_AO")
        me.uv_layers[0].active_render = True
        me.uv_layers.active = uv_ao

    # Multi-object unwrap + pack.
    # Split long full-length hull meshes into 3 longitudinal zones (aft/mid/fwd) on UVMap_AO only
    # so pack_islands fits tight square coverage (~85% vs ~58%) with ~2x higher contact-AO texel density.
    long_split_names = {"ShipHull", "Hull_Fender_Strake", "Bilge_Keels"}
    short_receivers = [o for o in receivers if o.name not in long_split_names]
    long_receivers = [o for o in receivers if o.name in long_split_names]

    if short_receivers:
        bpy.ops.object.select_all(action="DESELECT")
        for o in short_receivers:
            o.select_set(True)
        bpy.context.view_layer.objects.active = short_receivers[0]
        bpy.ops.object.mode_set(mode="EDIT")
        bpy.ops.mesh.select_all(action="SELECT")
        bpy.ops.uv.smart_project(
            angle_limit=math.radians(66.0),
            island_margin=0.001,
            scale_to_bounds=False,
            correct_aspect=True,
        )
        bpy.ops.object.mode_set(mode="OBJECT")

    for o in long_receivers:
        bpy.ops.object.select_all(action="DESELECT")
        o.select_set(True)
        bpy.context.view_layer.objects.active = o
        me = o.data
        for x_lo, x_hi in ((-1e9, -4.0), (-4.0, 10.0), (10.0, 1e9)):
            bpy.ops.object.mode_set(mode="OBJECT")
            any_sel = False
            for poly in me.polygons:
                cx = poly.center.x
                sel = (x_lo <= cx < x_hi)
                poly.select = sel
                if sel:
                    any_sel = True
            if not any_sel:
                continue
            bpy.ops.object.mode_set(mode="EDIT")
            bpy.ops.mesh.select_mode(type="FACE")
            bpy.ops.uv.smart_project(
                angle_limit=math.radians(66.0),
                island_margin=0.001,
                scale_to_bounds=False,
                correct_aspect=True,
            )
            bpy.ops.object.mode_set(mode="OBJECT")

    # Pack all 14 receivers together into one tight non-overlapping 2048x2048 atlas.
    bpy.ops.object.select_all(action="DESELECT")
    for o in receivers:
        o.select_set(True)
    bpy.context.view_layer.objects.active = receivers[0]
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.pack_islands(rotate=True, margin=margin / float(res))
    bpy.ops.object.mode_set(mode="OBJECT")
    print(f"[hull_lib] AO bake: UV pack done in {time.time() - t_ao0:.1f}s; configuring Cycles ...", flush=True)

    scene = bpy.context.scene
    prev_engine = scene.render.engine
    prev_samples = scene.cycles.samples
    prev_device = scene.cycles.device
    prev_clear = scene.render.bake.use_clear
    prev_margin = scene.render.bake.margin
    prev_s2a = scene.render.bake.use_selected_to_active
    backend = _configure_cycles_ao_device(scene)
    scene.cycles.samples = int(samples)
    scene.render.bake.use_clear = False
    scene.render.bake.margin = int(margin)
    scene.render.bake.use_selected_to_active = False
    print(f"[hull_lib] AO bake: running {backend} bake ({samples}x{ao_node_samples} AO rays/px, dist={distance}m) ...", flush=True)

    ao_img = bpy.data.images.new("T_Vessel_Exterior_AO", width=res, height=res, alpha=False, float_buffer=False)
    ao_img.colorspace_settings.name = "Non-Color"
    ao_img.pixels.foreach_set(np.ones(res * res * 4, dtype=np.float32))

    # Dedicated clean AO-emit material (never mutates original shader node graphs).
    ao_mat = bpy.data.materials.new("_TMP_AO_BAKE_MAT")
    ant = ao_mat.node_tree
    ant.nodes.clear()
    out_n = ant.nodes.new("ShaderNodeOutputMaterial")
    emit_n = ant.nodes.new("ShaderNodeEmission")
    ao_n = ant.nodes.new("ShaderNodeAmbientOcclusion")
    ao_n.samples = int(ao_node_samples)
    ao_n.inputs["Distance"].default_value = float(distance)
    tex_target = ant.nodes.new("ShaderNodeTexImage")
    tex_target.image = ao_img
    ant.nodes.active = tex_target
    ant.links.new(ao_n.outputs["AO"], emit_n.inputs["Color"])
    ant.links.new(emit_n.outputs["Emission"], out_n.inputs["Surface"])

    saved_hide = {}
    saved_slots = {}
    try:
        for o in all_meshes:
            saved_hide[o.name] = o.hide_render
            if o.name in AO_HIDDEN_EXACT or o.name.startswith(AO_HIDDEN_PREFIXES):
                o.hide_render = True
        for o in receivers:
            saved_slots[o.name] = [s.material for s in o.material_slots]
            if len(o.material_slots) == 0:
                o.data.materials.append(ao_mat)
            else:
                for s in o.material_slots:
                    s.material = ao_mat

        bpy.ops.object.select_all(action="DESELECT")
        for o in receivers:
            o.select_set(True)
        bpy.context.view_layer.objects.active = receivers[0]
        bpy.ops.object.bake(type="EMIT", margin=int(margin), use_clear=False)
        print(f"[hull_lib] AO bake: Cycles bake finished at +{time.time() - t_ao0:.1f}s", flush=True)
    finally:
        for o in receivers:
            mats = saved_slots.get(o.name)
            if mats is not None:
                for idx, orig in enumerate(mats):
                    if idx < len(o.material_slots):
                        o.material_slots[idx].material = orig
            o.data.uv_layers[0].active = True
            o.data.uv_layers[0].active_render = True
        for o in all_meshes:
            if o.name in saved_hide:
                o.hide_render = saved_hide[o.name]
        bpy.data.materials.remove(ao_mat)
        scene.render.engine = prev_engine
        scene.cycles.samples = prev_samples
        scene.cycles.device = prev_device
        scene.render.bake.use_clear = prev_clear
        scene.render.bake.margin = prev_margin
        scene.render.bake.use_selected_to_active = prev_s2a

    # Lift deep cavity shadows gently so shaded crevices read as clean painted steel rather than pure black.
    px = np.empty(res * res * 4, dtype=np.float32)
    ao_img.pixels.foreach_get(px)
    px = px.reshape((res, res, 4))
    ao_val = np.clip(px[:, :, 0], 0.0, 1.0)
    lifted = np.clip(floor + (1.0 - floor) * (ao_val ** 0.85), floor, 1.0)
    px[:, :, 0] = lifted
    px[:, :, 1] = lifted
    px[:, :, 2] = lifted
    px[:, :, 3] = 1.0
    ao_img.pixels.foreach_set(px.ravel())
    ao_img.pack()

    # Keep unbaked meshes clean: if a baked mesh shares a material with any unbaked mesh, clone once into *_AO.
    unbaked_mats = {
        s.material.name
        for o in all_meshes
        if o.name not in receiver_set
        for s in o.material_slots
        if s.material is not None
    }
    ao_mat_cache = {}
    attached = set()
    for o in receivers:
        for s in o.material_slots:
            mat = s.material
            if mat is None:
                continue
            if mat.name in unbaked_mats:
                if mat.name not in ao_mat_cache:
                    clone = mat.copy()
                    clone.name = f"{mat.name}_AO"
                    _attach_macro_ao_to_material(clone, ao_img)
                    ao_mat_cache[mat.name] = clone
                s.material = ao_mat_cache[mat.name]
            elif mat.name not in attached:
                _attach_macro_ao_to_material(mat, ao_img)
                attached.add(mat.name)

    mean_ao = float(lifted.mean())
    min_ao = float(lifted.min())
    print(f"[hull_lib] baked exterior contact AO ({backend}, {res}x{res}, {len(receivers)} meshes, "
          f"mean={mean_ao:.3f}, min={min_ao:.3f}, cloned={len(ao_mat_cache)}) in {time.time() - t_ao0:.1f}s")
    return ao_img


# ==================================================================================================
# 14. EXPORT
# ==================================================================================================
def export(ctx):
    path = os.path.join(MODELS_DIR, ctx.cfg["export"])
    os.makedirs(MODELS_DIR, exist_ok=True)
    bpy.ops.object.select_all(action="DESELECT")
    objs = [o for o in bpy.context.scene.objects if o.type == "MESH"]
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.export_scene.gltf(filepath=path, export_format="GLB", use_selection=True, export_apply=True,
                              export_yup=True, export_image_format="JPEG", export_jpeg_quality=86, export_extras=True,
                              # Draco mesh compression: geometry is ~90 % of the file. Positions keep 14 bits
                              # (~3 mm over the 45 m hull); the app decodes with public/draco (see gltf-loader.ts).
                              export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=7,
                              export_draco_position_quantization=14, export_draco_normal_quantization=10,
                              export_draco_texcoord_quantization=12)
    tris = sum(len(o.data.loop_triangles) if o.data.loop_triangles else 0 for o in objs)
    size = os.path.getsize(path) / 1e6
    print(f"[hull_lib] exported {path}  ({len(objs)} objects, {size:.2f} MB)")
    return path


# ==================================================================================================
# 15. ENTRY POINT
# ==================================================================================================
def build(cfg):
    t0 = time.time()
    reset_scene()
    Builder.ALL.clear()
    ctx = Ctx(cfg)
    P = cfg["palette"]
    T = cfg.get("textures", {})
    seed = cfg.get("seed", 7)
    rust, grime = T.get("rust", 0.0), T.get("grime", 0.0)
    fl = T.get("frame_lines", 0.0)
    m = ctx.mats
    m["hull_top"] = make_mat("Hull_Topsides_Plating", P["topsides"], 0.42, 0.15,
                             tex_plating("tx_topsides", P["topsides"], seed, width=2048, height=1024,
                                         frame_lines=fl, rust=rust, grime=grime, base_rough=0.42, base_metal=0.15), 0.55)
    m["hull_under"] = make_mat("Hull_Under_AntiFouling", P["bottom"], 0.62, 0.05,
                               tex_plating("tx_bottom", P["bottom"], seed + 1, width=1024, height=512,
                                           frame_lines=fl * 0.6, mottle=0.10, grime=grime * 0.5, base_rough=0.62, base_metal=0.05), 0.45)
    m["hull_boot"] = make_mat("Hull_Waterline_BootTop", P["boot"], 0.45, 0.05,
                              tex_plating("tx_boot", P["boot"], seed + 2, width=512, height=256,
                                          mottle=0.08, base_rough=0.45, base_metal=0.05), 0.45)
    m["deck"] = make_mat("Deck_Marine_Slate_NonSkid", P["deck"], 0.75, 0.05,
                         tex_deck("tx_deck", P["deck"], seed + 3, size=1024, wear=T.get("deck_wear", 0.15), base_rough=0.75, base_metal=0.05), 0.5)
    m["hatch"] = make_mat("Deck_Marine_Slate_HatchCover", P["hatch"], 0.6, 0.1,
                          tex_deck("tx_hatch", P["hatch"], seed + 4, size=1024, plate=1.05, stiff=0.6, wear=0.08, base_rough=0.60, base_metal=0.10), 0.6)
    m["deck_house"] = make_mat("Deck_Marine_Slate_HouseDeck", P.get("house_deck", P["deck"]), 0.7, 0.05)
    m["crane"] = make_mat("Deck_Crane_MarineGrey", P.get("crane", (0.36, 0.39, 0.42)), 0.40, 0.38,
                          tex_paint("tx_crane", P.get("crane", (0.36, 0.39, 0.42)), seed + 11, tile=2.0, size=512, panel=0.9, grime=grime * 0.4, base_rough=0.40, base_metal=0.38), 0.42)
    m["hook_yellow"] = make_mat("Deck_Crane_HookYellow", (0.80, 0.56, 0.06), 0.38, 0.28)
    m["house"] = make_mat("Superstructure_Paint", P["house"], 0.44, 0.05,
                          tex_paint("tx_house", P["house"], seed + 5, tile=4.0, size=1024, panel=0.8, grime=grime * 0.7, base_rough=0.44, base_metal=0.05), 0.42)
    m["window"] = make_mat("Bridge_Window_Tint", P["window"], 0.05, 0.32, alpha=0.80)
    m["funnel"] = make_mat("Funnel_Livery_Paint", P["funnel"], 0.44, 0.05,
                           tex_paint("tx_funnel", P["funnel"], seed + 6, size=512, grime=grime * 0.8, base_rough=0.44, base_metal=0.05), 0.42)
    m["funnel_band"] = make_mat("Funnel_Livery_Band", P["funnel_band"], 0.38, 0.08)
    m["soot"] = make_mat("Funnel_Soot_Black", (0.04, 0.042, 0.046), 0.86, 0.18)
    m["hardware"] = make_mat("Deck_Hardware_DarkSteel", P["hardware"], 0.48, 0.50,
                             tex_paint("tx_hw", P["hardware"], seed + 7, tile=1.0, size=256, mottle=0.08, base_rough=0.48, base_metal=0.50), 0.5)
    m["accent"] = make_mat("Deck_Hardware_Accent", P["accent"], 0.48, 0.16)
    m["rail"] = make_mat("Safety_Rail_Steel", P["rail"], 0.30, 0.62)
    m["chrome"] = make_mat("Deck_Hardware_Chrome", (0.82, 0.85, 0.88), 0.18, 0.92)
    m["brass"] = make_mat("Deck_Hardware_Brass", (0.76, 0.57, 0.20), 0.28, 0.88)
    m["rubber"] = make_mat("Deck_Hardware_Rubber", (0.045, 0.048, 0.052), 0.82, 0.02)
    m["rope"] = make_mat("Deck_Hardware_Rope", (0.66, 0.58, 0.44), 0.88, 0.0, tex_rope("tx_rope", seed=seed + 13, size=256), 0.75)
    m["louver"] = make_mat("Superstructure_Louver", (0.14, 0.16, 0.19), 0.52, 0.35, tex_louver("tx_louver", (0.16, 0.18, 0.21), seed=seed + 14, size=256), 0.85)
    m["tape_white"] = make_mat("SOLAS_Reflective_Tape", (0.96, 0.97, 0.98), 0.22, 0.18, emit=0.12)
    m["pad"] = make_mat("Equipment_Foundation_Pad", P["pad"], 0.4, 0.3)
    m["internal"] = make_mat("Internal_Deck_Bulkhead", P["internal"], 0.55, 0.15,
                             tex_paint("tx_internal", P["internal"], seed + 8, tile=2.0, size=256, panel=0.6, base_rough=0.55, base_metal=0.15), 0.4)
    m["grating"] = make_mat("Internal_Deck_Bulkhead_Grating", P["grating"], 0.5, 0.5, tex_grating("tx_grating", P["grating"], seed + 9, size=256), 0.8)
    m["frame"] = make_mat("Internal_Deck_Bulkhead_Frames", P.get("frame", P["internal"]), 0.5, 0.2)
    m["tank_ballast"] = make_mat("Internal_Deck_Bulkhead_Tank_Ballast", (0.12, 0.54, 0.78), 0.35, 0.0, alpha=0.45)
    m["tank_fuel"] = make_mat("Internal_Deck_Bulkhead_Tank_Fuel", (0.76, 0.42, 0.06), 0.35, 0.0, alpha=0.45)
    m["tank_lube"] = make_mat("Internal_Deck_Bulkhead_Tank_LubeOil", (0.72, 0.60, 0.14), 0.35, 0.0, alpha=0.45)
    m["tank_water"] = make_mat("Internal_Deck_Bulkhead_Tank_FreshWater", (0.16, 0.74, 0.88), 0.35, 0.0, alpha=0.45)
    m["anode"] = make_mat("Hull_Anode_Zinc", (0.62, 0.64, 0.66), 0.55, 0.72)
    m["marking"] = make_mat("Hull_Marking_White", (0.95, 0.95, 0.93), 0.48, 0.0)
    m["lifeboat"] = make_mat("LifeSaving_Orange", (0.76, 0.14, 0.018), 0.30, 0.04)
    m["radome"] = make_mat("Radome_White", (0.94, 0.95, 0.96), 0.26, 0.02)
    m["pipe_red"] = make_mat("Deck_Hardware_FireMain_Red", (0.72, 0.09, 0.07), 0.38, 0.18)
    m["safety_yellow"] = make_mat("Deck_Hardware_SafetyYellow", (0.88, 0.68, 0.04), 0.42, 0.12)
    m["light_white"] = make_mat("NavLight_White", (1.0, 0.97, 0.85), 0.2, 0.0, emit=3.0)
    m["light_port"] = make_mat("NavLight_Port_Red", (0.95, 0.08, 0.06), 0.2, 0.0, emit=3.0)
    m["light_stbd"] = make_mat("NavLight_Stbd_Green", (0.08, 0.85, 0.25), 0.2, 0.0, emit=3.0)

    print("[hull_lib] shell ...")
    build_shell(ctx)
    build_decks(ctx)
    print("[hull_lib] internal structure ...")
    build_internal(ctx)
    import importlib
    import wire_ducts  # type: ignore
    importlib.reload(wire_ducts)
    wire_ducts.build_wire_ducts(ctx, make_mat)
    print("[hull_lib] appendages + outfit ...")
    build_appendages(ctx)
    build_deck_outfit(ctx)
    if ctx.has("sietas_168a"):
        build_sietas_cargo_and_crane(ctx)
    build_superstructure(ctx)
    if ctx.has("markings"):
        build_markings(ctx)
    for b in list(Builder.ALL):
        if b.bm.is_valid:
            b.finish()
    problems = validate(ctx)
    if cfg.get("export"):
        bake_exterior_contact_ao(ctx)
    path = None
    if cfg.get("export"):
        path = export(ctx)
        export_sections(ctx)
    print(f"[hull_lib] {cfg['name']} done in {time.time() - t0:.1f}s")
    if problems and os.environ.get("HULL_QA", "strict") != "warn":
        raise RuntimeError(f"hull QA failed with {len(problems)} problem(s), listed above (set HULL_QA=warn to export anyway)")
    return ctx, path
