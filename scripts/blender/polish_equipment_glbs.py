"""
polish_equipment_glbs.py - Batch Phase 4 upgrade for all equipment teardown GLBs in public/models/.

Deduplicates byte-identical alias GLBs (copies the polished unique GLB to its aliases so every
endpoint stays identical), adds 256x256 procedural PBR + packed ORM maps, bakes 512x512 Cycles
OPTIX contact AO on stationary parts, and re-exports with Draco compression (level 7).

Run:  node scripts/blender/run-blender.mjs polish_equipment_glbs.py
"""
import hashlib
import os
import shutil
import sys
import bpy  # type: ignore

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
if SCRIPT_DIR not in sys.path:
    sys.path.insert(0, SCRIPT_DIR)
import equip_pbr  # noqa: E402

PROJECT_ROOT = os.path.abspath(os.path.join(SCRIPT_DIR, "..", ".."))
MODELS_DIR = os.path.join(PROJECT_ROOT, "public", "models")
SKIP_FILES = {"blender-hull-V8C.glb"}


def _sha256(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def main():
    glbs = sorted(f for f in os.listdir(MODELS_DIR) if f.endswith(".glb") and f not in SKIP_FILES)
    by_hash = {}
    for fname in glbs:
        full = os.path.join(MODELS_DIR, fname)
        by_hash.setdefault(_sha256(full), []).append(fname)

    total_before = 0.0
    total_after = 0.0
    print(f"[polish_equipment] found {len(glbs)} equipment GLBs ({len(by_hash)} unique)", flush=True)

    for digest, names in by_hash.items():
        primary = names[0]
        aliases = names[1:]
        path = os.path.join(MODELS_DIR, primary)
        before_kb = os.path.getsize(path) / 1024.0
        total_before += before_kb * len(names)

        bpy.ops.wm.read_factory_settings(use_empty=True)
        bpy.ops.import_scene.gltf(filepath=path)
        stats = equip_pbr.polish_and_export_glb(path, bake_ao=True, ao_res=512)
        after_kb = stats.get("kb", os.path.getsize(path) / 1024.0)
        total_after += after_kb * len(names)

        for alias in aliases:
            shutil.copyfile(path, os.path.join(MODELS_DIR, alias))

        ao_str = f"{stats['ao'][0]} mean={stats['ao'][2]:.3f}" if stats.get("ao") else "skipped"
        alias_str = f" (+{len(aliases)} alias: {', '.join(aliases)})" if aliases else ""
        print(
            f"  [ok] {primary:38s} {before_kb:6.1f} -> {after_kb:5.1f} KB "
            f"({stats.get('upgraded_mats', 0)} mats, AO {ao_str}, {stats.get('secs', 0)}s){alias_str}",
            flush=True,
        )

    saved_pct = (1.0 - total_after / max(total_before, 1e-6)) * 100.0
    print(
        f"[polish_equipment] DONE: {total_before / 1024:.2f} MB -> {total_after / 1024:.2f} MB "
        f"({saved_pct:+.1f}% change across {len(glbs)} files)",
        flush=True,
    )


if __name__ == "__main__":
    main()
