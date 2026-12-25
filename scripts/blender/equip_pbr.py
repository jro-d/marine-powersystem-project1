"""
equip_pbr.py - Shared Blender 5.3 PBR material, Cycles OPTIX contact AO, and Draco GLB
export helper for all vessel equipment teardown assemblies.

Guarantees:
- Never alters object origins, hierarchy, or custom properties (extras) used by Three.js teardowns.
- Keeps tiling micro-ORM/normal maps at 256x256 (TEXCOORD_0) and baked contact AO at 512x512 (TEXCOORD_1)
  so Blender's glTF exporter never merges mismatched UV channels.
- Hides rotating parts during AO baking so moving shafts/impellers/blades never stamp ghost shadows.
- Reuses 4 procedural 256x256 normal maps across materials to keep GLBs small and crisp.
"""
import math
import os
import time
import bpy  # type: ignore
import bmesh  # type: ignore
import numpy as np
from mathutils import Vector  # type: ignore

ROTATING_KEYWORDS = (
    "impeller",
    "rotor",
    "propeller_blade",
    "blade_",
    "shaft_coupling",
    "pump_shaft",
    "v_belt",
    "cable_reel_drum",
    "hv_flexible_cable",
    "ammeter_gauge",
    "cooling_fan_wheel",
)

SKIP_MAT_KEYWORDS = ("glass", "window", "screen", "display", "led", "lamp", "light", "lens", "indicator", "glow")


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
    a = g[y0 % cy][:, x0 % cx]
    b = g[y0 % cy][:, (x0 + 1) % cx]
    c = g[(y0 + 1) % cy][:, x0 % cx]
    d = g[(y0 + 1) % cy][:, (x0 + 1) % cx]
    return (a + (b - a) * fx[None, :]) + ((c + (d - c) * fx[None, :]) - (a + (b - a) * fx[None, :])) * fy[:, None]


def _fbm(h, w, cy, cx, octaves, rng, gain=0.5):
    total = np.zeros((h, w), np.float32)
    amp, norm = 1.0, 0.0
    for o in range(octaves):
        total += amp * _vnoise(h, w, cy * (2 ** o), cx * (2 ** o), rng)
        norm += amp
        amp *= gain
    return total / norm


def _normal_from_height(hgt, strength):
    dx = (np.roll(hgt, -1, 1) - np.roll(hgt, 1, 1)) * 0.5
    dy = (np.roll(hgt, -1, 0) - np.roll(hgt, 1, 0)) * 0.5
    n = np.dstack([-dx * strength, -dy * strength, np.ones_like(hgt)])
    n /= np.linalg.norm(n, axis=2, keepdims=True)
    return n * 0.5 + 0.5


def _make_img(name, rgb, non_color=True):
    h, w = rgb.shape[:2]
    img = bpy.data.images.new(name, width=w, height=h, alpha=False)
    rgba = np.dstack([np.clip(rgb, 0.0, 1.0), np.ones((h, w), np.float32)]).astype(np.float32)
    img.pixels.foreach_set(rgba.ravel())
    img.pack()
    if non_color:
        img.colorspace_settings.name = "Non-Color"
    return img


def _get_gltf_output_group():
    ng = bpy.data.node_groups.get("glTF Material Output")
    if ng is None:
        ng = bpy.data.node_groups.new("glTF Material Output", "ShaderNodeTree")
        ng.interface.new_socket(name="Occlusion", in_out="INPUT", socket_type="NodeSocketFloat")
    return ng


def _build_archetype_maps(size=256):
    """Build 4 shared 256x256 procedural micro-normal maps + matching roughness variation fields."""
    rng = np.random.default_rng(1680)
    # 1. Brushed steel / copper / brass (anisotropic lathe/mill streaks)
    brushed = _fbm(size, size, 64, 4, 3, rng) * 0.72 + _fbm(size, size, 128, 8, 2, rng) * 0.28
    # 2. Industrial powder-coat enamel (subtle orange-peel pebble)
    powder = _fbm(size, size, 24, 24, 3, rng) * 0.65 + _fbm(size, size, 64, 64, 2, rng) * 0.35
    # 3. Sand-cast iron / machinery baseplate
    cast = _fbm(size, size, 32, 32, 4, rng)
    # 4. Elastomer / rubber / matte insulation
    rubber = _fbm(size, size, 16, 16, 3, rng)

    normals = {
        "brushed": _make_img("eq_nrm_brushed", _normal_from_height(brushed, 0.55), True),
        "powder": _make_img("eq_nrm_powder", _normal_from_height(powder, 0.42), True),
        "cast": _make_img("eq_nrm_cast", _normal_from_height(cast, 0.90), True),
        "rubber": _make_img("eq_nrm_rubber", _normal_from_height(rubber, 0.60), True),
    }
    fields = {
        "brushed": brushed - 0.5,
        "powder": powder - 0.5,
        "cast": cast - 0.5,
        "rubber": rubber - 0.5,
    }
    return normals, fields


def _classify_material(mat, bsdf):
    name = (mat.name or "").lower()
    if any(k in name for k in SKIP_MAT_KEYWORDS):
        return None, 0.0
    metal = float(bsdf.inputs["Metallic"].default_value) if "Metallic" in bsdf.inputs else 0.0
    rough = float(bsdf.inputs["Roughness"].default_value) if "Roughness" in bsdf.inputs else 0.45
    alpha = float(bsdf.inputs["Alpha"].default_value) if "Alpha" in bsdf.inputs else 1.0
    if alpha < 0.99:
        return None, 0.0
    if "Emission Strength" in bsdf.inputs and float(bsdf.inputs["Emission Strength"].default_value) > 0.05:
        return None, 0.0
    if "porcelain" in name or "ceramic" in name:
        return "powder", 0.14  # Keep glossy ceramic crisp
    if any(k in name for k in ("rubber", "seal", "gasket", "insul", "dielectric", "cable", "hose", "belt")):
        return "rubber", 0.45
    if any(k in name for k in ("cast", "skid", "bedplate", "base", "mount", "dark", "black", "fan_cast")):
        return "cast", 0.62
    if any(k in name for k in ("copper", "coil", "winding", "brass", "bronze", "shaft", "prop", "bus")):
        return "brushed", 0.42
    if metal >= 0.58 or any(k in name for k in ("steel", "chrome", "stainless", "alum", "iron", "core", "flange", "bolt", "rotor")):
        return "brushed", 0.36
    if rough <= 0.16:
        return "powder", 0.16
    return "powder", 0.28


def _is_rotating_obj(obj):
    if obj.get("rotating"):
        return True
    name = obj.name.lower()
    return any(k in name for k in ROTATING_KEYWORDS)


def _scene_bbox_diag(objs):
    mins = Vector((1e9, 1e9, 1e9))
    maxs = Vector((-1e9, -1e9, -1e9))
    for o in objs:
        for corner in o.bound_box:
            wc = o.matrix_world @ Vector(corner)
            mins.x = min(mins.x, wc.x)
            mins.y = min(mins.y, wc.y)
            mins.z = min(mins.z, wc.z)
            maxs.x = max(maxs.x, wc.x)
            maxs.y = max(maxs.y, wc.y)
            maxs.z = max(maxs.z, wc.z)
    if mins.x > maxs.x:
        return 1.0
    return max(0.3, (maxs - mins).length)


def _ensure_box_uv0(objs, uv_scale):
    """Ensure every mesh has a clean physical-scale box-projected UVMap at index 0."""
    for o in objs:
        me = o.data
        if len(me.polygons) == 0:
            continue
        if len(me.uv_layers) == 0:
            me.uv_layers.new(name="UVMap")
        uv_layer = me.uv_layers[0]
        uv_layer.name = "UVMap"
        mw = o.matrix_world
        bm = bmesh.new()
        bm.from_mesh(me)
        bm.normal_update()
        uv_b = bm.loops.layers.uv.get("UVMap") or bm.loops.layers.uv.new("UVMap")
        for f in bm.faces:
            n = (mw.to_3x3() @ f.normal)
            ax = max(range(3), key=lambda i: abs(n[i]))
            for lp in f.loops:
                wc = mw @ lp.vert.co
                if ax == 0:
                    lp[uv_b].uv = (wc.y * uv_scale, wc.z * uv_scale)
                elif ax == 1:
                    lp[uv_b].uv = (wc.x * uv_scale, wc.z * uv_scale)
                else:
                    lp[uv_b].uv = (wc.x * uv_scale, wc.y * uv_scale)
        bm.to_mesh(me)
        bm.free()
        me.uv_layers[0].active = True
        me.uv_layers[0].active_render = True


def upgrade_equipment_materials(objs, tex_size=256):
    """Add crisp procedural 256x256 micro-normals + packed ORM (R=1, G=rough, B=metal) to flat equipment materials."""
    normals, fields = _build_archetype_maps(size=tex_size)
    orm_cache = {}
    upgraded = 0
    seen_mats = set()
    for o in objs:
        for slot in o.material_slots:
            mat = slot.material
            if mat is None or mat.name in seen_mats or not mat.node_tree:
                continue
            seen_mats.add(mat.name)
            bsdf = mat.node_tree.nodes.get("Principled BSDF")
            if bsdf is None:
                continue
            # Do not overwrite already textured PBR materials
            if bsdf.inputs["Roughness"].is_linked or bsdf.inputs["Normal"].is_linked:
                continue
            arch, n_strength = _classify_material(mat, bsdf)
            if arch is None:
                continue
            base_rough = float(bsdf.inputs["Roughness"].default_value)
            base_metal = float(bsdf.inputs["Metallic"].default_value)
            nt = mat.node_tree
            uv0 = nt.nodes.new("ShaderNodeUVMap")
            uv0.uv_map = "UVMap"
            uv0.location = (-780, 0)

            var = fields[arch]
            r_amp = 0.14 if arch in ("cast", "rubber") else 0.08
            rough_arr = np.clip(base_rough + var * r_amp, 0.06, 0.96).astype(np.float32)
            # Subtle brushed sheen variation on metals
            m_arr = np.clip(base_metal + (var * 0.08 if base_metal > 0.4 else 0.0), 0.0, 1.0).astype(np.float32)
            if np.isscalar(m_arr):
                m_arr = np.full_like(rough_arr, float(m_arr))
            key = (arch, round(base_rough, 2), round(base_metal, 2))
            if key not in orm_cache:
                orm_rgb = np.dstack([np.ones_like(rough_arr), rough_arr, m_arr])
                orm_cache[key] = _make_img(f"eq_orm_{arch}_{int(key[1]*100)}_{int(key[2]*100)}", orm_rgb, True)
            orm_img = orm_cache[key]

            t_orm = nt.nodes.new("ShaderNodeTexImage")
            t_orm.image = orm_img
            t_orm.location = (-520, 120)
            sep = nt.nodes.new("ShaderNodeSeparateColor")
            sep.location = (-260, 120)
            nt.links.new(uv0.outputs["UV"], t_orm.inputs["Vector"])
            nt.links.new(t_orm.outputs["Color"], sep.inputs["Color"])
            nt.links.new(sep.outputs["Green"], bsdf.inputs["Roughness"])
            nt.links.new(sep.outputs["Blue"], bsdf.inputs["Metallic"])

            t_nrm = nt.nodes.new("ShaderNodeTexImage")
            t_nrm.image = normals[arch]
            t_nrm.location = (-520, -140)
            nm = nt.nodes.new("ShaderNodeNormalMap")
            nm.inputs["Strength"].default_value = n_strength
            nm.location = (-260, -140)
            nt.links.new(uv0.outputs["UV"], t_nrm.inputs["Vector"])
            nt.links.new(t_nrm.outputs["Color"], nm.inputs["Color"])
            nt.links.new(nm.outputs["Normal"], bsdf.inputs["Normal"])
            upgraded += 1
    return upgraded


def _configure_cycles_device(scene):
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
                if any(d.type == backend for d in cprefs.devices):
                    for d in cprefs.devices:
                        d.use = (d.type == backend)
                    scene.cycles.device = "GPU"
                    return backend
            except Exception:
                continue
    except Exception:
        pass
    return "CPU"


def _attach_ao_map(mat, ao_img):
    nt = mat.node_tree
    ng = _get_gltf_output_group()
    for n in list(nt.nodes):
        if n.type == "GROUP" and n.node_tree == ng:
            nt.nodes.remove(n)
    uv1 = nt.nodes.new("ShaderNodeUVMap")
    uv1.uv_map = "UVMap_AO"
    uv1.location = (-360, -400)
    t_ao = nt.nodes.new("ShaderNodeTexImage")
    t_ao.image = ao_img
    t_ao.name = "Equip_Contact_AO"
    t_ao.location = (-120, -400)
    sep = nt.nodes.new("ShaderNodeSeparateColor")
    sep.location = (120, -400)
    grp = nt.nodes.new("ShaderNodeGroup")
    grp.node_tree = ng
    grp.location = (320, -400)
    nt.links.new(uv1.outputs["UV"], t_ao.inputs["Vector"])
    nt.links.new(t_ao.outputs["Color"], sep.inputs["Color"])
    nt.links.new(sep.outputs["Red"], grp.inputs["Occlusion"])


def bake_equipment_ao(objs, res=512, samples=4, ao_node_samples=6, floor=0.38):
    """Bake localized OPTIX contact AO (512x512, TEXCOORD_1) on stationary opaque equipment meshes."""
    receivers = []
    for o in objs:
        if len(o.data.polygons) == 0 or _is_rotating_obj(o):
            continue
        # Skip translucent meshes so glass doors never darken internal busbars/coils
        has_alpha = False
        for s in o.material_slots:
            mat = s.material
            if mat and mat.node_tree:
                bsdf = mat.node_tree.nodes.get("Principled BSDF")
                if bsdf and "Alpha" in bsdf.inputs and float(bsdf.inputs["Alpha"].default_value) < 0.99:
                    has_alpha = True
        if not has_alpha:
            receivers.append(o)
    if not receivers:
        return None
    receiver_set = {o.name for o in receivers}

    diag = _scene_bbox_diag(objs)
    distance = max(0.18, min(1.8, diag * 0.24))

    for o in receivers:
        me = o.data
        if len(me.uv_layers) == 0:
            me.uv_layers.new(name="UVMap")
        if "UVMap_AO" in me.uv_layers:
            me.uv_layers.remove(me.uv_layers["UVMap_AO"])
        uv_ao = me.uv_layers.new(name="UVMap_AO")
        me.uv_layers[0].active_render = True
        me.uv_layers.active = uv_ao

    bpy.ops.object.select_all(action="DESELECT")
    for o in receivers:
        o.select_set(True)
    bpy.context.view_layer.objects.active = receivers[0]
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(
        angle_limit=math.radians(66.0),
        island_margin=0.004,
        scale_to_bounds=False,
        correct_aspect=True,
    )
    bpy.ops.uv.pack_islands(rotate=True, margin=4.0 / float(res))
    bpy.ops.object.mode_set(mode="OBJECT")

    scene = bpy.context.scene
    backend = _configure_cycles_device(scene)
    scene.cycles.samples = int(samples)
    scene.render.bake.use_clear = False
    scene.render.bake.margin = 4
    scene.render.bake.use_selected_to_active = False

    ao_img = bpy.data.images.new("T_Equip_Contact_AO", width=res, height=res, alpha=False)
    ao_img.colorspace_settings.name = "Non-Color"
    ao_img.pixels.foreach_set(np.ones(res * res * 4, dtype=np.float32))

    ao_mat = bpy.data.materials.new("_TMP_EQUIP_AO_MAT")
    ant = ao_mat.node_tree
    ant.nodes.clear()
    out_n = ant.nodes.new("ShaderNodeOutputMaterial")
    emit_n = ant.nodes.new("ShaderNodeEmission")
    ao_n = ant.nodes.new("ShaderNodeAmbientOcclusion")
    ao_n.samples = int(ao_node_samples)
    ao_n.inputs["Distance"].default_value = float(distance)
    t_dst = ant.nodes.new("ShaderNodeTexImage")
    t_dst.image = ao_img
    ant.nodes.active = t_dst
    ant.links.new(ao_n.outputs["AO"], emit_n.inputs["Color"])
    ant.links.new(emit_n.outputs["Emission"], out_n.inputs["Surface"])

    saved_hide = {}
    saved_slots = {}
    try:
        for o in objs:
            saved_hide[o.name] = o.hide_render
            if o.name not in receiver_set:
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
        bpy.ops.object.bake(type="EMIT", margin=4, use_clear=False)
    finally:
        for o in receivers:
            mats = saved_slots.get(o.name)
            if mats is not None:
                for idx, orig in enumerate(mats):
                    if idx < len(o.material_slots):
                        o.material_slots[idx].material = orig
            o.data.uv_layers[0].active = True
            o.data.uv_layers[0].active_render = True
        for o in objs:
            if o.name in saved_hide:
                o.hide_render = saved_hide[o.name]
        bpy.data.materials.remove(ao_mat)

    px = np.empty(res * res * 4, dtype=np.float32)
    ao_img.pixels.foreach_get(px)
    px = px.reshape((res, res, 4))
    lifted = np.clip(floor + (1.0 - floor) * (np.clip(px[:, :, 0], 0.0, 1.0) ** 0.85), floor, 1.0)
    px[:, :, 0] = lifted
    px[:, :, 1] = lifted
    px[:, :, 2] = lifted
    px[:, :, 3] = 1.0
    ao_img.pixels.foreach_set(px.ravel())
    ao_img.pack()

    unbaked_mats = {
        s.material.name
        for o in objs
        if o.name not in receiver_set
        for s in o.material_slots
        if s.material is not None
    }
    ao_cache = {}
    attached = set()
    for o in receivers:
        for s in o.material_slots:
            mat = s.material
            if mat is None or not mat.node_tree:
                continue
            if mat.name in unbaked_mats:
                if mat.name not in ao_cache:
                    clone = mat.copy()
                    clone.name = f"{mat.name}_AO"
                    _attach_ao_map(clone, ao_img)
                    ao_cache[mat.name] = clone
                s.material = ao_cache[mat.name]
            elif mat.name not in attached:
                _attach_ao_map(mat, ao_img)
                attached.add(mat.name)

    return backend, len(receivers), float(lifted.mean())


def polish_and_export_glb(filepath, bake_ao=True, ao_res=512):
    """Apply box UV0, procedural 256x256 PBR+ORM, optional 512x512 OPTIX contact AO, and Draco GLB export."""
    t0 = time.time()
    objs = [o for o in bpy.context.scene.objects if o.type == "MESH"]
    if not objs:
        return {}
    diag = _scene_bbox_diag(objs)
    uv_scale = max(0.4, min(3.0, 2.0 / diag))
    _ensure_box_uv0(objs, uv_scale)
    upgraded = upgrade_equipment_materials(objs, tex_size=256)
    ao_info = bake_equipment_ao(objs, res=ao_res) if bake_ao else None

    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    os.makedirs(os.path.dirname(os.path.abspath(filepath)), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=filepath,
        export_format="GLB",
        use_selection=True,
        export_apply=True,
        export_yup=True,
        export_extras=True,
        export_image_format="JPEG",
        export_jpeg_quality=88,
        export_draco_mesh_compression_enable=True,
        export_draco_mesh_compression_level=7,
        export_draco_position_quantization=14,
        export_draco_normal_quantization=10,
        export_draco_texcoord_quantization=12,
    )
    out_kb = os.path.getsize(filepath) / 1024.0
    return {
        "meshes": len(objs),
        "upgraded_mats": upgraded,
        "ao": ao_info,
        "kb": round(out_kb, 1),
        "secs": round(time.time() - t0, 1),
    }
