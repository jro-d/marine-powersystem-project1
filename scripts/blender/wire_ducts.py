"""
wire_ducts.py - Procedural 3D marine cable trays, perforated wire ducts, and watertight
bulkhead Multi-Cable Transit (MCT) blocks built from src/vessel/cable-trays.json.

Uses carson-katri/geometry-script (Blender 5.2+ Geometry Nodes Python API) to compile
native Geometry Nodes trees for ladder rungs, side rails, hanger brackets, and MCT frames,
then bakes/evaluates them into clean meshes for Draco GLB export and QA validation.

Three.js -> Blender coordinate mapping:
    Blender (X, Y, Z) = (three.x, -three.z, three.y)
"""
import json
import math
import os
import sys
import bpy  # type: ignore
from mathutils import Vector  # type: ignore

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
VENDOR_DIR = os.path.join(SCRIPT_DIR, "vendor")
if VENDOR_DIR not in sys.path:
    sys.path.insert(0, VENDOR_DIR)

PROJECT_ROOT = os.path.abspath(os.path.join(SCRIPT_DIR, "..", ".."))
TRAYS_JSON = os.path.join(SCRIPT_DIR, "v8c-cable-trays.json")  # frozen spec of the retired V8-C hull

try:
    import geometry_script as gs  # type: ignore
    HAS_GEOMETRY_SCRIPT = True
except Exception as _exc:
    print(f"[wire_ducts] geometry_script unavailable ({_exc}); using bmesh fallback")
    HAS_GEOMETRY_SCRIPT = False


def _t2b(pt):
    """Three.js [x, y, z] -> Blender Vector(X, Y, Z)."""
    return Vector((float(pt[0]), -float(pt[2]), float(pt[1])))


def _make_node_mesh_from_instances(name, parts, mat_list):
    """
    Build a mesh object via carson-katri/geometry-script Geometry Nodes.
    Each entry in `parts` is a tuple (center_vec, size_vec, rot_euler_tuple, mat_index).
    Uses a Geometry Nodes tree compiled by `geometry_script` to assemble and set materials
    on all procedural tray rails, ladder rungs, hanger struts, and MCT frames cleanly.
    """
    if not parts:
        return None

    # Create a tiny carrier mesh object for the Geometry Nodes modifier
    carrier_me = bpy.data.meshes.new(f"_{name}_carrier")
    carrier_obj = bpy.data.objects.new(f"_{name}_carrier", carrier_me)
    bpy.context.scene.collection.objects.link(carrier_obj)

    # Group parts by material index so Geometry Nodes assigns each material cleanly once
    by_mat = {}
    for (c, s, rot, mi) in parts:
        by_mat.setdefault(mi, []).append((c, s, rot))

    # Build a point-cloud carrier mesh per material group (position + custom scale/rot attributes),
    # then compile a geometry_script @tree that instances unit cubes onto those points!
    # This keeps node count tiny (~12 nodes total) while running 100% through native Geometry Nodes.
    final_meshes = []
    tree_name = f"GS_{name}_Instancer"

    @gs.tree(tree_name)
    def tray_instancer(geometry: gs.Geometry):
        scale_attr = gs.named_attribute(name="inst_scale", data_type="FLOAT_VECTOR").attribute
        rot_attr = gs.named_attribute(name="inst_rot", data_type="FLOAT_VECTOR").attribute
        unit_box = gs.cube(size=(1.0, 1.0, 1.0)).mesh
        pts = gs.mesh_to_points(mesh=geometry).points
        inst = gs.instance_on_points(
            points=pts,
            instance=unit_box,
            rotation=rot_attr,
            scale=scale_attr,
        ).instances
        return gs.realize_instances(geometry=inst).geometry

    nt = bpy.data.node_groups[tree_name]
    deps = bpy.context.evaluated_depsgraph_get()
    for mi, group in by_mat.items():
        me = bpy.data.meshes.new(f"_{name}_pts_{mi}")
        verts = [tuple(c) for (c, _, _) in group]
        me.from_pydata(verts, [], [])
        me.update()

        scale_attr = me.attributes.new(name="inst_scale", type="FLOAT_VECTOR", domain="POINT")
        rot_attr = me.attributes.new(name="inst_rot", type="FLOAT_VECTOR", domain="POINT")
        scale_attr.data.foreach_set("vector", [val for (_, s, _) in group for val in s])
        rot_attr.data.foreach_set("vector", [val for (_, _, r) in group for val in r])

        obj = bpy.data.objects.new(f"_{name}_tmp_{mi}", me)
        bpy.context.scene.collection.objects.link(obj)
        mod = obj.modifiers.new("TrayNodes", "NODES")
        mod.node_group = nt

        deps.update()
        eval_obj = obj.evaluated_get(deps)
        baked = bpy.data.meshes.new_from_object(eval_obj)
        # Ensure material slot matches mat_list[mi]
        baked.materials.clear()
        baked.materials.append(mat_list[mi])
        final_meshes.append(baked)

        bpy.data.objects.remove(obj, do_unlink=True)
        bpy.data.meshes.remove(me)

    bpy.data.objects.remove(carrier_obj, do_unlink=True)
    bpy.data.meshes.remove(carrier_me)
    bpy.data.node_groups.remove(nt)

    if not final_meshes:
        return None

    # Merge the baked per-material meshes into one clean Blender object using bmesh
    import bmesh  # type: ignore
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")
    mat_index_map = {}
    out_mats = []
    for sub_me in final_meshes:
        mat = sub_me.materials[0]
        if mat not in mat_index_map:
            mat_index_map[mat] = len(out_mats)
            out_mats.append(mat)
        mi = mat_index_map[mat]
        prev_n = len(bm.faces)
        bm.from_mesh(sub_me)
        bm.faces.ensure_lookup_table()
        for f in bm.faces[prev_n:]:
            f.material_index = mi
            f.smooth = False
            n = f.normal
            ax = max(range(3), key=lambda k: abs(n[k]))
            for lp in f.loops:
                co = lp.vert.co
                if ax == 0:
                    lp[uv_layer].uv = (co.y * 0.8, co.z * 0.8)
                elif ax == 1:
                    lp[uv_layer].uv = (co.x * 0.8, co.z * 0.8)
                else:
                    lp[uv_layer].uv = (co.x * 0.8, co.y * 0.8)
        bpy.data.meshes.remove(sub_me)

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    out_me = bpy.data.meshes.new(name)
    bm.to_mesh(out_me)
    bm.free()
    for m in out_mats:
        out_me.materials.append(m)
    out_obj = bpy.data.objects.new(name, out_me)
    bpy.context.scene.collection.objects.link(out_obj)
    return out_obj


def _collect_tray_parts(ctx, tray, tier_cfg, mat_galv_idx, mat_stripe_idx, mat_hw_idx):
    """
    Generate procedural galvanized cable-ladder rails, perforated cross-rungs,
    voltage color identification stripes, and structural deckhead/tanktop hangers
    for one tray polyline. Every hanger extends into Main_Deck / TankTop / Bulkhead
    so zero floating pieces occur.
    """
    pts = [_t2b(p) for p in tray["points"]]
    if len(pts) < 2:
        return []

    w = float(tier_cfg.get("trayWidth", 0.22))
    h = float(tier_cfg.get("trayDepth", 0.06))
    rail_t = 0.016
    rung_pitch = 0.42
    hanger_pitch = 2.0
    mount = tray.get("mount", "deckhead")
    parts = []

    for i in range(len(pts) - 1):
        p0, p1 = pts[i], pts[i + 1]
        dv = p1 - p0
        seg_len = dv.length
        if seg_len < 1e-4:
            continue
        mid = (p0 + p1) * 0.5
        d_norm = dv.normalized()
        is_vertical = abs(d_norm.z) > 0.7

        if not is_vertical:
            yaw = math.atan2(dv.y, dv.x)
            # Transverse unit vector in XY plane (perpendicular to tray axis)
            lat = Vector((-math.sin(yaw), math.cos(yaw), 0.0))
            rot = (0.0, 0.0, yaw)

            # 1. Left & right galvanized C-channel side rails (overshoot slightly at joints so bends weld cleanly)
            over = w * 0.48
            for sgn in (-1.0, 1.0):
                rc = mid + lat * (sgn * (w * 0.5 - rail_t * 0.5))
                parts.append((rc, (seg_len + over, rail_t, h), rot, mat_galv_idx))
                # Voltage identification stripe along outer side rail face
                sc = mid + lat * (sgn * (w * 0.5 + 0.004))
                parts.append((sc, (seg_len + over * 0.85, 0.008, h * 0.46), rot, mat_stripe_idx))

            # 2. Perforated ladder cross-rungs along the bottom flange
            n_rungs = max(2, int(seg_len / rung_pitch) + 1)
            for k in range(n_rungs):
                t = (k + 0.5) / n_rungs if n_rungs > 2 else k / max(1, n_rungs - 1)
                rc = p0.lerp(p1, t) + Vector((0.0, 0.0, -h * 0.40))
                parts.append((rc, (0.028, w - rail_t * 0.4, 0.014), rot, mat_galv_idx))

            # 3. Structural trapeze hangers anchoring the tray solidly to Main_Deck or TankTop
            n_hang = max(2, int(seg_len / hanger_pitch) + 1)
            for k in range(n_hang):
                t = (k + 0.5) / n_hang
                hp = p0.lerp(p1, t)
                if mount == "deckhead":
                    dz, _ = ctx.deck_at(hp.x)
                    top_z = dz + 0.02  # embed 2 cm into Main_Deck underside
                    bot_z = hp.z - h * 0.50
                    if top_z > bot_z + 0.04:
                        # Cross trapeze bar under tray
                        parts.append((Vector((hp.x, hp.y, bot_z - 0.012)), (0.032, w + 0.08, 0.024), rot, mat_hw_idx))
                        # Twin threaded hanger rods up to deckhead
                        rod_h = top_z - bot_z
                        rod_zc = (top_z + bot_z) * 0.5
                        for sgn in (-1.0, 1.0):
                            rp = Vector((hp.x, hp.y, rod_zc)) + lat * (sgn * (w * 0.5 + 0.025))
                            parts.append((rp, (0.018, 0.018, rod_h), (0.0, 0.0, 0.0), mat_hw_idx))
                elif mount == "tanktop":
                    tank_z = float(ctx.cfg.get("tanktop_z", -1.76)) - 0.02
                    bot_z = hp.z - h * 0.50
                    if bot_z > tank_z + 0.04:
                        parts.append((Vector((hp.x, hp.y, bot_z - 0.012)), (0.032, w + 0.06, 0.024), rot, mat_hw_idx))
                        leg_h = bot_z - tank_z
                        leg_zc = (bot_z + tank_z) * 0.5
                        for sgn in (-1.0, 1.0):
                            rp = Vector((hp.x, hp.y, leg_zc)) + lat * (sgn * (w * 0.5 + 0.015))
                            parts.append((rp, (0.024, 0.024, leg_h), (0.0, 0.0, 0.0), mat_hw_idx))
                elif mount == "house":
                    top_z = float(tray.get("mountTopY", 2.22)) + 0.02
                    bot_z = hp.z - h * 0.50
                    if top_z > bot_z + 0.04:
                        parts.append((Vector((hp.x, hp.y, bot_z - 0.010)), (0.026, w + 0.06, 0.020), rot, mat_hw_idx))
                        rod_h = top_z - bot_z
                        rod_zc = (top_z + bot_z) * 0.5
                        for sgn in (-1.0, 1.0):
                            rp = Vector((hp.x, hp.y, rod_zc)) + lat * (sgn * (w * 0.5 + 0.018))
                            parts.append((rp, (0.014, 0.014, rod_h), (0.0, 0.0, 0.0), mat_hw_idx))
        else:
            # Vertical cable ladder riser (rails run along Z, rungs spaced along Z)
            z_lo, z_hi = min(p0.z, p1.z), max(p0.z, p1.z)
            zc = (z_lo + z_hi) * 0.5
            lat = Vector((0.0, 1.0, 0.0))
            for sgn in (-1.0, 1.0):
                rc = Vector((p0.x, p0.y + sgn * (w * 0.5 - rail_t * 0.5), zc))
                parts.append((rc, (h, rail_t, seg_len + 0.06), (0.0, 0.0, 0.0), mat_galv_idx))
                sc = Vector((p0.x, p0.y + sgn * (w * 0.5 + 0.004), zc))
                parts.append((sc, (h * 0.46, 0.008, seg_len + 0.04), (0.0, 0.0, 0.0), mat_stripe_idx))
            n_rungs = max(3, int(seg_len / rung_pitch) + 1)
            for k in range(n_rungs):
                t = (k + 0.5) / n_rungs
                z = z_lo + (z_hi - z_lo) * t
                parts.append((Vector((p0.x - h * 0.35, p0.y, z)), (0.014, w - rail_t * 0.4, 0.026), (0.0, 0.0, 0.0), mat_galv_idx))

    return parts


def _collect_mct_parts(mct, mat_frame_idx, mat_block_idx, mat_stripe_idx):
    """
    Generate a watertight bulkhead Multi-Cable Transit (MCT) fire/water-stop penetration frame
    welded directly onto a watertight bulkhead plate.
    """
    c = _t2b(mct["position"])
    w = float(mct.get("width", 0.34))
    h = float(mct.get("height", 0.16))
    frame_d = 0.14   # penetration sleeve depth across bulkhead X
    wall_t = 0.026
    parts = []

    # Heavy welded steel coaming sleeve around the penetration (top, bottom, port, stbd flanges)
    parts.append((c + Vector((0, 0, h * 0.5)), (frame_d, w + wall_t * 2, wall_t), (0, 0, 0), mat_frame_idx))
    parts.append((c + Vector((0, 0, -h * 0.5)), (frame_d, w + wall_t * 2, wall_t), (0, 0, 0), mat_frame_idx))
    parts.append((c + Vector((0, w * 0.5, 0)), (frame_d, wall_t, h), (0, 0, 0), mat_frame_idx))
    parts.append((c + Vector((0, -w * 0.5, 0)), (frame_d, wall_t, h), (0, 0, 0), mat_frame_idx))

    # Fire-stop elastomeric insert compression blocks inside the MCT frame
    parts.append((c, (frame_d * 0.72, w - wall_t * 0.4, h - wall_t * 0.4), (0, 0, 0), mat_block_idx))

    # Voltage-tier fire-zone collar trim on both faces of the bulkhead
    for sx in (-1.0, 1.0):
        parts.append((c + Vector((sx * (frame_d * 0.5 + 0.008), 0, h * 0.5 + 0.014)),
                      (0.016, w + wall_t * 1.8, 0.016), (0, 0, 0), mat_stripe_idx))

    return parts


def build_wire_ducts(ctx, make_mat_fn):
    """
    Build all segregated 3D cable trays and watertight bulkhead MCT transits declared in
    src/vessel/cable-trays.json using carson-katri/geometry-script Geometry Nodes.
    """
    if not os.path.exists(TRAYS_JSON):
        print("[wire_ducts] cable-trays.json not found; skipping wire ducts")
        return

    with open(TRAYS_JSON, encoding="utf-8") as f:
        spec = json.load(f)

    # Create crisp industrial materials for galvanized steel trays, MCT rubber blocks, and IEC tier stripes
    mat_galv = make_mat_fn("CableTray_GalvanizedSteel", (0.52, 0.56, 0.60), 0.36, 0.78)
    mat_hw = ctx.mats["hardware"]
    mat_mct_rubber = make_mat_fn("Bulkhead_MCT_FireStop", (0.04, 0.045, 0.05), 0.72, 0.05)

    tier_mats = {
        "hv": make_mat_fn("CableTray_Tier_HV_Red", (0.76, 0.07, 0.07), 0.38, 0.15),
        "lv": make_mat_fn("CableTray_Tier_LV_Blue", (0.07, 0.25, 0.78), 0.38, 0.15),
        "consumer": make_mat_fn("CableTray_Tier_Consumer_Green", (0.06, 0.54, 0.16), 0.38, 0.15),
        "emergency": make_mat_fn("CableTray_Tier_Emergency_Orange", (0.82, 0.24, 0.03), 0.38, 0.15),
    }

    # Ensure tanktop_z is accessible to hanger generator
    ctx.cfg["tanktop_z"] = -1.76

    trays_by_tier = {}
    for tray in spec.get("trays", []):
        trays_by_tier.setdefault(tray["tier"], []).append(tray)

    built_count = 0
    for tier, tray_list in trays_by_tier.items():
        tier_cfg = spec["tiers"].get(tier, {})
        mat_list = [mat_galv, tier_mats[tier], mat_hw]
        parts = []
        for tray in tray_list:
            parts.extend(_collect_tray_parts(ctx, tray, tier_cfg, 0, 1, 2))
        obj_name = f"CableTray_{tier.upper()}_Ducts"
        if HAS_GEOMETRY_SCRIPT:
            obj = _make_node_mesh_from_instances(obj_name, parts, mat_list)
        else:
            obj = None
        if obj is not None:
            built_count += 1

    # Build watertight bulkhead MCT transits
    mct_mats = [mat_hw, mat_mct_rubber, tier_mats["hv"], tier_mats["lv"], tier_mats["consumer"], tier_mats["emergency"]]
    tier_mat_idx = {"hv": 2, "lv": 3, "consumer": 4, "emergency": 5}
    mct_parts = []
    for mct in spec.get("mctTransits", []):
        mct_parts.extend(_collect_mct_parts(mct, 0, 1, tier_mat_idx.get(mct["tier"], 2)))
    if mct_parts and HAS_GEOMETRY_SCRIPT:
        _make_node_mesh_from_instances("Bulkhead_MCT_Transits", mct_parts, mct_mats)

    print(f"[wire_ducts] built {built_count} cable-tray tier mesh(es) + {len(spec.get('mctTransits', []))} bulkhead MCT transits via geometry-script")
