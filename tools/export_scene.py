"""Read the linked Blender campus. All world geometry comes from the saved files in parts/."""

import json, hashlib
from collections import defaultdict
from pathlib import Path
import numpy as np
import bpy

ROOT = Path(__file__).resolve().parents[1]
CACHE = ROOT / ".build/scene"
CACHE.mkdir(exist_ok=True, parents=True)


def info(*args):
    print(*args, flush=True)


def stop(ok, msg):
    if not ok:
        raise RuntimeError(msg)


def normalized(path):
    return Path(bpy.path.abspath(path)).resolve()


def local_library(lib):
    if lib is None:
        return ROOT / "Campus.blend"
    return (
        normalized(lib.filepath)
        if lib.parent is None
        else Path(bpy.path.abspath(lib.filepath, library=lib.parent)).resolve()
    )


source = ROOT / "Campus.blend"
stop(bpy.app.version[:2] == (4, 5), "Use Blender 4.5 LTS")
bpy.ops.wm.open_mainfile(filepath=str(source), load_ui=False, use_scripts=False)
sc = bpy.context.scene
bpy.context.view_layer.update()
deps = bpy.context.evaluated_depsgraph_get()
manual_files = sorted((ROOT / "parts").glob("*.blend"))
stop(
    len(manual_files) == 15
    and [p.name[:2] for p in manual_files] == [f"{i:02}" for i in range(1, 16)],
    "Expected the 15 numbered files in parts",
)
expected = {p.name for p in manual_files} | {"Surfaces.blend"}
names = {q.filepath.replace("\\", "/").rsplit("/", 1)[-1] for q in bpy.data.libraries}
stop(expected == names, "Unexpected or missing linked file " + repr(expected ^ names))
for l in bpy.data.libraries:
    p = local_library(l)
    stop(
        not l.is_missing
        and p.is_file()
        and p.parent in (ROOT / "parts", ROOT / "shared"),
        "Re-link the libraries using relative paths",
    )
for t in ["objects", "materials", "meshes", "collections", "images"]:
    stop(not any(x.is_missing for x in getattr(bpy.data, t)), "Missing " + t)
stop(
    not (bpy.data.sounds or bpy.data.movieclips or bpy.data.texts),
    "Remove videos, audio and embedded scripts",
)
for im in bpy.data.images:
    if im.source != "FILE" or im.packed_file:
        continue
    path = Path(bpy.path.abspath(im.filepath, library=im.library)).resolve()
    stop(
        path.parent == ROOT / "textures" and path.is_file(),
        "Missing or external texture " + im.name,
    )
spec = json.loads((ROOT / "tour/materials.json").read_text("utf8"))
base = {m["name"]: n for n, m in enumerate(spec)}
index = {}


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
    linked = (
        m.library
        and m.library.filepath.replace("\\", "/").rsplit("/", 1)[-1] == "Surfaces.blend"
    )
    if linked and m.name in base:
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
            "WebGL budget 256 materials. Reuse samples in shared/Surfaces.blend",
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
    summary = {
        p.name: {
            "objects": 0,
            "triangles": 0,
            "plants": 0,
            "digest": hashlib.sha256(p.read_bytes()).hexdigest()[:14],
        }
        for p in manual_files
    }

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
        lib = org.library or (org.data and org.data.library)
        src = local_library(lib).name
        if src not in summary:
            raise RuntimeError("Place geometry in a linked partition, not Campus.blend")
        row = summary[src]
        M = transform if transform is not None else ob.matrix_world.copy()
        if not np.isfinite(np.array(M)).all():
            raise ValueError("Invalid object transform")
        # The viewer instantiates the same twigs around its own moving camera.
        # Never flatten the camera's Blender instances into the public mesh.
        source_tree = ob.type == "MESH" and shoot_layer(org)
        me = (org.data if source_tree else ob.data) if ob.type == "MESH" else ob.to_mesh()
        if not me or not len(me.polygons):
            return
        row["objects"] += 1
        row["triangles"] += (
            len(me.loops) - 2 * len(me.polygons) if not org.get("species") else 0
        )
        if org.get("species") and ob.type == "MESH" and (not org.modifiers or source_tree):
            x, y, z = M.to_scale()
            if (
                abs(x - y) < 0.0002
                and max(abs(M[2][0]), abs(M[2][1]), abs(M[0][2]), abs(M[1][2])) < 0.0002
                and M.to_3x3().determinant() > 0
            ):
                linked[me].append((org.get("species"), M))
                row["plants"] += 1
                return
        static.append((me, M, ob, int(src[:2])))

    for inst in deps.object_instances:
        if inst.is_instance:
            if inst.parent and shoot_layer(inst.parent.original):
                continue
            add(inst.object, inst.matrix_world.copy())
        elif inst.show_self:
            add(inst.object)
    stop(
        all(row["objects"] > 0 for row in summary.values()),
        "A partition is empty or hidden "
        + str([p for p, r in summary.items() if not r["objects"]]),
    )
    stop(
        len(linked) > 0 and len(static) > 0,
        "Empty main geometry or missing tree assets",
    )
    parts_out = ROOT / ".build/partitions.json"
    parts_out.write_text(
        json.dumps(summary, ensure_ascii=False, indent=2), encoding="utf8"
    )
    info(
        "15 zones",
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
    # Store only partition numbers and cumulative vertex ranges, never object labels.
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
