"""保留省实路一号 Blender 的顶点、法线、UV、实例与材质表，按分区整理帧前可见性数据。"""

from pathlib import Path
import json, gzip, hashlib, time
import numpy as np
from PIL import Image

root = Path(__file__).resolve().parents[1]
import cv2 as cv
from foliage import CROWN_LUMA, surface_channels

out = root / ".build/data"
out.mkdir(exist_ok=True, parents=True)
geo = root / ".build/scene"
src = root / "tour/gl"
A = root / "textures"
db = json.loads((geo / "scene.json").read_text("utf-8"))


def log(*args):
    print("%6.1f" % (time.perf_counter() - start), *args, flush=True)


start = time.perf_counter()


def gz(name, data):
    p = out / (name + ".gz")
    with (
        p.open("wb") as file,
        gzip.GzipFile(
            filename="", fileobj=file, mode="wb", compresslevel=5, mtime=0
        ) as f,
    ):
        f.write(data)
    log(name, "bytes", len(data), p.stat().st_size)


def materials():
    mats = db["mats"]
    keys = sorted({m["tex"] for m in mats if m["tex"]})
    st = json.loads((src / "palette.json").read_text("utf8"))
    tab = np.zeros((3, len(mats), 4), "f")
    for i, m in enumerate(mats):
        rgb = np.array(m["rgb"])
        rgb = np.where(rgb > 0.04045, ((rgb + 0.055) / 1.055) ** 2.4, rgb / 12.92)
        tab[0, i] = [*rgb, m["kind"]]
        tab[2, i, 0] = st.get(m["name"], 300 + i)
        tex = m["tex"]
        den = {
            **CROWN_LUMA,
            "leafy_grass": 0.5,
            "sparse_grass": 0.24,
            "aerial_grass_rock": 0.38,
            "asphalt_02": 0.35,
            "concrete_wall_008": 0.51,
        }.get(tex, 0.71)
        tab[1, i] = [keys.index(tex) if tex else -1, 1.0 / den, m["rough"], m["metal"]]
    db["table"] = np.round(tab.flatten().astype("d"), 6).tolist()
    db["names"] = keys
    db["sides"] = []
    log("Materials", len(mats), len(keys))
    n = 768
    leaves = {m["tex"] for m in mats if m["kind"] == 3}
    for i, key in enumerate(keys):
        gr, alpha = surface_channels(A, key, n, key in leaves)
        dest = out / ("tex%02d" % i)
        if alpha is not None:
            # WebP chroma subsampling would bleed the mask into the leaf shading.
            data = np.stack((gr, alpha, gr), axis=2)
            Image.fromarray(data[::-1]).save(
                dest.with_suffix(".webp"), lossless=key in leaves, quality=94, method=4
            )
            db["sides"].append(1)
        else:
            Image.fromarray(gr[::-1]).save(
                dest.with_suffix(".webp"), quality=92, method=4
            )
            db["sides"].append(0)
    sky = cv.imdecode(np.fromfile(A / "sky.hdr", dtype=np.uint8), -1)[:, :, ::-1]
    sky = np.clip(sky, 0, 10)
    # High dynamic range sky encoded with a square root shoulder.
    sky = np.rint(255 * np.sqrt(sky / (sky + 1))).astype(np.uint8)
    Image.fromarray(sky).save(out / "sun.webp", quality=95, method=5)
    log(
        "Sky",
        sky.shape,
        "Texture MB",
        sum(p.stat().st_size for p in out.glob("tex*.webp")) / 1e6,
    )


def match_crowns(groups, vertices, indices):
    """Match simplified broadleaf crowns by footprint. Keep pruned silhouettes intact."""
    a = np.arange(16) * (np.pi / 8)
    directions = np.stack((np.cos(a), np.sin(a)))
    shapes = {}
    distant = []
    for j, group in enumerate(groups):
        if group["style"] not in ("far", "fig", "mid"):
            continue
        start = group["base"] // 3
        faces = indices[start : start + group["count"] // 3]
        xy = vertices[np.unique(faces), :2]
        shapes[j] = (xy @ directions).max(axis=0)
        if group["style"] == "far":
            distant.append(j)
    if not distant:
        return
    footprints = np.array([shapes[k] for k in distant])
    sizes = footprints.mean(axis=1)
    for j, extent in shapes.items():
        if j in distant:
            continue
        ratios = extent.mean() / np.maximum(0.001, sizes)
        delta = footprints * ratios[:, None] - extent
        k = int(np.argmin(np.square(delta).mean(axis=1)))
        if delta[k].max() > 0.43 * extent.mean():
            continue
        g, proxy = groups[j], groups[distant[k]]
        height = g["bound"][2] / max(proxy["bound"][2], 0.001)
        g["proxy"] = [distant[k], round(float(ratios[k]), 5), round(height, 5)]


def geometry():
    V = np.memmap(geo / "position.f32", dtype="f", mode="r").reshape(-1, 9)
    I = np.memmap(geo / "index.u32", dtype="I", mode="r").reshape(-1, 3)
    assert len(V) == db["vertices"] and I.size == db["indices"]
    # Packed 20-byte vertices, normals to signed unit bytes, texture coordinates to half.
    B = np.empty((len(V), 20), "B")
    B[:, :12] = V[:, :3].copy().view("B")
    B[:, 12:15] = np.rint(V[:, 3:6] * 127).astype("b").view("B")
    B[:, 15] = V[:, 8].astype("B")
    B[:, 16:] = V[:, 6:8].astype("e").view("B")
    gz("vtx", B.tobytes())
    del B
    lim = db["instance"][0]["base"] // 3
    ix = I[:lim]
    tri = V[ix, :3]
    lo, hi = tri.min(1), tri.max(1)
    sz = hi - lo
    extent = sz.max(1)
    area = np.linalg.norm(
        np.cross(tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0]), axis=1
    )
    del tri
    centroid = (lo + hi) * 0.5
    kinds = np.array([m["kind"] for m in db["mats"]])
    mi = V[ix[:, 0], 8].astype(int)
    kind = kinds[mi]
    # Structural and landscape tests refer to material names, never to a transient index in a .blend.
    names = [m["name"] for m in db["mats"]]

    def named(*keys):
        expected = {k for k in keys}
        assert expected <= set(names), expected - set(names)
        return np.isin(mi, [i for i, k in enumerate(names) if k in expected])

    blades = named(*["草叶 " + str(i) for i in range(8)], "榕树落叶")
    pitch = named(
        *["百慕大草 " + str(i) for i in range(4)],
        "运动场线",
        "塑胶跑道 · 枣红",
        "跑道弯道",
        "绿色塑胶",
        "网球蓝",
        "篮板区",
        "看台蓝",
        "看台红",
        "看台绿",
        "综合楼 · 棕陶板",
        "综合楼 · 竖纹陶棍",
        "穹顶 · 暖白搪瓷",
    )
    print(
        "Plant-blade triangles",
        int(blades.sum()),
        "sports and skyline",
        int(pitch.sum()),
        flush=True,
    )
    # Keep each set of letters and fountains together even for very small details.
    # Remaining threshold values use quad spans and narrow edge widths.
    thin = area / np.maximum(0.00001, extent)
    d = np.minimum(extent * 2.21, np.sqrt(np.maximum(0, thin)) * 1.65)
    level = np.select(
        [d < 0.036, d < 0.125, d < 0.227, d < 0.382, d < 0.608, d < 1.3],
        [6, 5, 4, 3, 2, 1],
        0,
    ).astype(int)
    level[extent > 8.0] = 0
    level[np.isin(mi, [13, 21, 25, 27, 109, 110])] = 4
    level[(mi == 13) & (centroid[:, 2] > 8)] = 3
    level[
        (mi == 21)
        & (centroid[:, 0] > 77)
        & (centroid[:, 1] > 11)
        & (centroid[:, 2] > 2.18)
    ] = 3
    level[(kind == 7)] = 4
    level[np.isin(kind, [4, 8])] = 2
    level[pitch & (extent > 0.4)] = np.minimum(level[pitch & (extent > 0.4)], 1)
    level[named("纪念石台 · 红花岗岩") & (extent > 1.0)] = 1
    # Chunk by plane, use separate coarse groups for distant towers.
    step = np.where(
        (abs(centroid[:, 0] + 60) < 250) & (abs(centroid[:, 1]) < 298), 29, 220
    )
    cell = (
        np.floor(centroid[:, 0] / step).astype("i")
        + 1000 * np.floor(centroid[:, 1] / step).astype("i")
        + 1000000 * (step == 220)
        + 2000000 * (extent > 112)
    )
    order = np.argsort(cell.astype("i8") * 8 + level, kind="stable")
    s = cell[order]
    starts = np.r_[0, np.flatnonzero(np.diff(s)) + 1]
    ends = np.r_[starts[1:], len(s)]
    tiles = []
    for a, b in zip(starts, ends):
        q = order[a:b]
        mn = lo[q].min(0)
        mx = hi[q].max(0)
        sub = np.bincount(level[q], minlength=7).cumsum() * 3
        if np.any((kind[q] == 7)):
            mn -= 0.11
            mx += 0.11
        tiles.append(
            [
                int(3 * a),
                *sub.tolist(),
                *np.round(mn.astype("d") - 0.012, 3).tolist(),
                *np.round(mx.astype("d") + 0.012, 3).tolist(),
            ]
        )
    db["tiles"] = tiles
    del db["grid"]
    # Build plant LOD references with actual canopy envelopes.
    match_crowns(db["instance"], V, I)
    for g in db["instance"]:
        g["instances"] = np.round(np.array(g["instances"], "d"), 5).ravel().tolist()
        g.pop("name")
    t = np.empty_like(I)
    t[:lim] = ix[order]
    t[lim:] = I[lim:]
    gz("tri", np.diff(t.ravel().view("i"), prepend=np.int32(0)).astype("i").tobytes())
    log("Static", lim, "tiles", len(tiles), "LOD", np.bincount(level).cumsum())
    # Keep all structural floor and wall triangles. Collision is computed in model space.
    good = (
        (lo[:, 0] < 124)
        & (hi[:, 0] > -331)
        & (lo[:, 1] < 264)
        & (hi[:, 1] > -290)
        & (
            (hi[:, 2] > -0.26)
            | (
                (hi[:, 2] > -7.111)
                & (lo[:, 0] > -23)
                & (hi[:, 0] < 45)
                & (lo[:, 1] > 160.1)
                & (hi[:, 1] < 209.5)
            )
        )
        & (lo[:, 2] < 59.5)
    )
    good &= (
        (extent > 0.124)
        & (area > 0.0027)
        & (mi != 13)
        & (mi != 21)
        & (mi != 25)
        & (kind != 7)
        & (kind != 8)
        & (kind != 3)
    )
    good &= ~((mi >= 109) & (mi <= 110))
    good &= ~blades
    good &= ~(
        (hi[:, 2] - lo[:, 2] < 0.04) & (extent < 0.4) & (hi[:, 2] > 1.4) & (mi != 58)
    )
    good &= ~((extent < 1.4) & (thin < 0.035) & (lo[:, 2] > 2.5) & (mi != 58))
    # Select triangles by index from the shared GPU source for a smaller offline download.
    mask = np.packbits(good[order], bitorder="little")
    gz("mask", mask.tobytes())
    log("Collision triangles", int(good.sum()))
    db["main"] = int(lim)
    db["colliders"] = int(good.sum())
    db["dists"] = [2500, 520, 288, 184, 102, 51, 32]
    db["geom"] = {
        n: hashlib.sha256((geo / n).read_bytes()).hexdigest()
        for n in ("position.f32", "index.u32", "scene.json")
    }
    db.pop("mats")


if __name__ == "__main__":
    materials()
    geometry()
    site = json.loads((root / "reference.json").read_text(encoding="utf8"))
    db["bound"] = site["bound"]
    db["lake"] = site["landscape_lake"]
    db["routes"] = [
        {k: t[k] for k in ("key", "title", "kind", "width", "p")}
        for t in site["paths"]
        if t["kind"] not in ("highway", "outer", "approach")
    ]
    (out / "scene.json").write_text(
        json.dumps(db, ensure_ascii=False, separators=(",", ":")), "utf-8"
    )
    log("Built")
