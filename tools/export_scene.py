"""Export the single editable campus, its packed images and timeline cameras."""

import hashlib
import json
import re
from collections import defaultdict
from pathlib import Path, PurePosixPath
import numpy as np
import bpy
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[1]
CACHE = ROOT / ".build/scene"
CACHE.mkdir(exist_ok=True, parents=True)


def info(*args):
    print(*args, flush=True)


def stop(ok, msg):
    if not ok:
        raise RuntimeError(msg)


source = ROOT / "Campus.blend"
stop(bpy.app.version[:2] == (4, 5), "Use Blender 4.5 LTS")
bpy.ops.wm.open_mainfile(filepath=str(source), load_ui=False, use_scripts=False)
sc = bpy.context.scene
bpy.context.view_layer.update()
deps = bpy.context.evaluated_depsgraph_get()
stop(len(bpy.data.scenes) == 1, "Campus.blend should contain one campus scene")
stop(not bpy.data.libraries, "Make linked data local before saving Campus.blend")
for t in ["objects", "materials", "meshes", "collections", "images"]:
    stop(not any(x.is_missing for x in getattr(bpy.data, t)), "Missing " + t)
stop(
    not (bpy.data.sounds or bpy.data.movieclips or bpy.data.texts),
    "Remove videos, audio and embedded scripts",
)


def load_table(name):
    return json.loads((ROOT / "tour" / name).read_text("utf8"))


spec = load_table("materials.json")
base = {m["name"]: n for n, m in enumerate(spec)}
index = {}
place_ids = {row["id"] for row in load_table("zones.json")}


def unpack_surfaces():
    """Use only packed image payloads. Never resolve a stored path on the host."""
    folder = CACHE / "textures"
    folder.mkdir(exist_ok=True)
    needed = {m["tex"] for m in spec if m["tex"]} | {"sky"}
    seen = set()
    for im in bpy.data.images:
        if im.source != "FILE":
            stop(im.source in {"GENERATED", "VIEWER"}, "Unsupported image " + im.name)
            continue
        stop(len(im.packed_files) == 1 and im.packed_file.size, "Pack image " + im.name)
        # Blender's // prefix denotes a relative path even on Windows.
        key = PurePosixPath(im.filepath_raw.replace("\\", "/")).stem
        if key not in needed:
            continue
        stop(re.fullmatch("[a-z0-9_]+", key) and key not in seen, "Invalid or duplicate texture " + key)
        seen.add(key)
        # Decode by image signature, independent of the original file extension.
        target = folder / ("sky.hdr" if key == "sky" else key + ".img")
        stop(target.resolve() == target, "Invalid texture cache path")
        target.write_bytes(im.packed_file.data)
    stop(seen == needed, "Missing packed textures " + str(sorted(needed - seen)))
    return len(seen)


def camera_index():
    """Use stable study keys with the actual Blender lens and optical centre."""
    rows = load_table("cameras.json")
    markers = [m for m in sc.timeline_markers if m.camera]
    cameras = {m.frame: m.camera for m in markers}
    stop(
        len(rows) == len(markers) and set(cameras) == {c["frame"] for c in rows},
        "Match the camera markers to the frame numbers in tour/cameras.json",
    )
    for row in rows:
        ob = cameras[row["frame"]]
        camera = ob.data
        stop(camera.type in {"PERSP", "ORTHO"}, "Unsupported camera: " + ob.name)
        # Keep plan view 113 orthographic in Blender. The interactive
        # viewer uses its saved perspective lens for the top-down view.
        # The web camera keeps a level horizon and a 36 mm horizontal sensor.
        size = camera.sensor_width
        axis = Vector((camera.shift_x * size, camera.shift_y * size, -camera.lens))
        matrix = ob.matrix_world
        start = matrix.translation
        aim = start + 12 * (matrix.to_quaternion() @ axis.normalized())
        lens = 36 * camera.lens / size
        row["pose"] = [round(x, 7) for x in (*start, *aim, lens)] + [row.pop("hour", 0)]
    return rows


with source.open("rb") as file:
    model = {
        "sha256": hashlib.file_digest(file, "sha256").hexdigest(),
        "textures": unpack_surfaces(),
        "cameras": camera_index(),
    }
(CACHE / "model.json").write_text(
    json.dumps(model, ensure_ascii=False, allow_nan=False), encoding="utf8"
)
info("Campus.blend", model["sha256"], model["textures"], "textures", len(model["cameras"]), "cameras")


def srgb(c):
    return min(
        1,
        max(
            0,
            float(
                12.92 * c if c <= 0.0031308 else 1.055 * max(0, c) ** (1 / 2.4) - 0.055
            ),
        ),
    )


def matid(m):
    if m is None:
        return base["暖白 · 抹灰"]
    key = m.as_pointer()
    if key in index:
        return index[key]
    if m.name in base:
        i = base[m.name]
        # Water-streaked granite and transmission glass have separate measured display tints.
        if m.name not in {"喷泉 · 旋纹红花岗石", "图书馆 · 透光玻璃"}:
            spec[i]["rgb"] = [srgb(c) for c in m.diffuse_color[:3]]
        spec[i]["rough"] = m.roughness
        spec[i]["metal"] = m.metallic
    else:
        i = len(spec)
        stop(
            i < 256,
            "WebGL supports 256 materials. Reuse the existing Campus.blend materials.",
        )
        rgb = m.diffuse_color[:3]
        rough = m.roughness
        metal = m.metallic
        if m.use_nodes:
            bs = next(
                (n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED"), None
            )
            if bs:
                if not bs.inputs["Base Color"].is_linked:
                    rgb = bs.inputs["Base Color"].default_value[:3]
                rough = bs.inputs["Roughness"].default_value
                metal = bs.inputs["Metallic"].default_value
        spec.append(
            dict(
                name="User surface " + str(i),
                rgb=[srgb(c) for c in rgb],
                tex="",
                size=1,
                kind=2 if metal > 0.3 else 0,
                rough=max(0.026, rough),
                metal=metal,
                power=1,
            )
        )
    index[key] = i
    return i


def bake_geometry():
    bpy.context.view_layer.update()
    linked = defaultdict(list)
    static = []

    def shoot_layer(obj):
        return any(
            m.type == "NODES" and m.node_group and m.node_group.get("campus_shoots")
            for m in obj.modifiers
        )

    def add(ob, transform=None):
        if ob.hide_render or ob.type not in {
            "MESH",
            "FONT",
            "CURVE",
            "SURFACE",
            "META",
        }:
            return
        org = ob.original
        # A display hint for G / Shift-click and early detail loading. New
        # geometry can be placed anywhere, including the scene root.
        place = org.get("漫游地点", 15 if org.get("species") else 12)
        if not isinstance(place, int) or place not in place_ids:
            place = 12
        M = transform if transform is not None else ob.matrix_world.copy()
        if not np.isfinite(np.array(M)).all():
            raise ValueError("Invalid object transform")
        # The viewer instantiates the same twigs around its own moving camera.
        # Never flatten the camera's Blender instances into the public mesh.
        source_tree = ob.type == "MESH" and shoot_layer(org)
        me = (org.data if source_tree else ob.data) if ob.type == "MESH" else ob.to_mesh()
        if not me or not len(me.polygons):
            return
        if org.get("species") and ob.type == "MESH" and (not org.modifiers or source_tree):
            x, y, z = M.to_scale()
            if (
                abs(x - y) < 0.0002
                and max(abs(M[2][0]), abs(M[2][1]), abs(M[0][2]), abs(M[1][2])) < 0.0002
                and M.to_3x3().determinant() > 0
            ):
                linked[me].append((org.get("species"), M))
                return
        static.append((me, M, ob, place))

    for inst in deps.object_instances:
        if inst.is_instance:
            if inst.parent and shoot_layer(inst.parent.original):
                continue
            add(inst.object, inst.matrix_world.copy())
        elif inst.show_self:
            add(inst.object)
    stop(
        len(linked) > 0 and len(static) > 0,
        "Empty main geometry or missing tree assets",
    )
    info(
        "One campus scene",
        len(static),
        "static meshes",
        sum(len(a) for a in linked.values()),
        "instances",
    )
    parts = {"mats": spec, "instance": []}

    def unpack(me, matrix=None, ob=None):
        me.calc_loop_triangles()
        n = len(me.loops)
        nv = len(me.vertices)
        nf = len(me.polygons)
        idx = np.empty(n, "i")
        me.loops.foreach_get("vertex_index", idx)
        coords = np.empty((nv, 3), "f")
        me.vertices.foreach_get("co", coords.ravel())
        normals = np.empty((n, 3), "f")
        me.corner_normals.foreach_get("vector", normals.ravel())
        if matrix is not None:
            a = np.array(matrix, dtype="f")
            coords = coords @ a[:3, :3].T + a[:3, 3]
            normals = normals @ np.linalg.inv(a[:3, :3])
            normals /= np.maximum(1.0e-7, np.linalg.norm(normals, axis=1))[:, None]
        uv = np.zeros((n, 2), "f")
        if me.uv_layers.active:
            me.uv_layers.active.data.foreach_get("uv", uv.ravel())
        count = np.empty(nf, "i")
        me.polygons.foreach_get("loop_total", count)
        # Reserve UV bands outside the atlas to mark whole, centre-folded and
        # vertically split shoots. Each corner keeps its own original UV.
        marks = me.attributes.get("shoot_panel")
        if marks is not None:
            tag = np.empty(nf, "i")
            marks.data.foreach_get("value", tag)
            uv[:, 0] += np.repeat(tag * 4, count)
        mi = np.empty(nf, "i")
        me.polygons.foreach_get("material_index", mi)
        slots = (
            [slot.material for slot in ob.material_slots]
            if ob is not None
            else list(me.materials)
        )
        mapped = np.array([matid(m) for m in slots] or [1], dtype="f")
        if len(mapped) <= mi.max(initial=0):
            raise ValueError("Invalid material slot")
        colidx = np.repeat(mapped[mi], count)
        out = np.column_stack((coords[idx], normals, uv, colidx)).astype("f")
        idx = np.empty((len(me.loop_triangles), 3), "i")
        me.loop_triangles.foreach_get("loops", idx.ravel())
        if matrix is not None and matrix.to_3x3().determinant() < 0:
            idx = idx[:, ::-1]
        if not np.isfinite(out).all() or np.max(np.abs(out[:, :3]), initial=0) > 15000:
            raise ValueError("Non-finite data or geometry outside campus scale")
        return out, idx

    def group(indices, Vmain):
        # geometric tiles, independently frustum-culled with bounds from all triangle corners
        a = Vmain[indices[:, 0], :3]
        b = Vmain[indices[:, 1], :3]
        c = Vmain[indices[:, 2], :3]
        lower = np.minimum(np.minimum(a, b), c)
        upper = np.maximum(np.maximum(a, b), c)
        mid = (lower + upper) * 0.5
        step = np.where((abs(mid[:, 0]) < 290) & (abs(mid[:, 1]) < 280), 34, 250)
        i = np.floor(mid[:, 0] / step).astype("i")
        j = np.floor(mid[:, 1] / step).astype("i")
        t = i + 500 * j + (step == 250) * 600000
        rank = np.argsort(t, kind="stable")
        bounds = np.r_[0, np.flatnonzero(np.diff(t[rank])) + 1]
        ends = np.r_[bounds[1:], len(t)]
        lo = np.minimum.reduceat(lower[rank], bounds, axis=0)
        hi = np.maximum.reduceat(upper[rank], bounds, axis=0)
        parts["grid"] = np.column_stack(
            (bounds * 3, (ends - bounds) * 3, lo, hi)
        ).tolist()
        return indices[rank]

    vlist = []
    ilist = []
    n = 0
    # Store only location hints and cumulative vertex ranges, never object labels.
    parts["sourceRanges"] = []
    for me, M, ob, zone in static:
        v, i = unpack(me, M, ob)
        vlist.append(v)
        ilist.append(i + n)
        n += len(v)
        spans = parts["sourceRanges"]
        if spans and spans[-1][1] == zone:
            spans[-1][0] = n
        else:
            spans.append([n, zone])
    vert = np.concatenate(vlist)
    ind = np.concatenate(ilist)
    del vlist, ilist
    info("Main vertex/triangle count", vert.shape, ind.shape)
    ind = group(ind, vert)
    with (
        open(CACHE / "position.f32", "wb") as vf,
        open(CACHE / "index.u32", "wb") as ix,
    ):
        vert.tofile(vf)
        ind.tofile(ix)
        offset = int(ind.size)
        del vert, ind
        for mesh, obs in linked.items():
            v, i = unpack(mesh)
            v.tofile(vf)
            (i + n).tofile(ix)
            ins = []
            for style, mx in obs:
                ins.append([*mx.translation, mx[0][0], mx[1][0], mx[2][2]])
            parts["instance"].append(
                {
                    "style": obs[0][0],
                    "name": mesh.name,
                    "firstLoop": n,
                    # Use the entire crown for both baked light and runtime culling.
                    "bound": [
                        float(np.linalg.norm(v[:, :2], axis=1).max()),
                        float(v[:, 2].min()),
                        float(v[:, 2].max()),
                    ],
                    "base": offset,
                    "count": int(i.size),
                    "instances": ins,
                }
            )
            offset += int(i.size)
            n += len(v)
    parts["vertices"] = n
    parts["indices"] = offset
    (CACHE / "scene.json").write_text(
        json.dumps(parts, ensure_ascii=False), encoding="utf-8"
    )
    info(
        "导出 Blender 几何与实例",
        len(parts["grid"]),
        "空间分组",
        len(parts["instance"]),
        "植物分组",
        len(parts["mats"]),
        "材质",
    )


bake_geometry()
