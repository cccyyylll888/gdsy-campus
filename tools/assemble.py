"""Package only renderable data and named web source. No .blend, working paths, originals or Git history."""

from pathlib import Path
import os, sys, time, json, gzip, re, hashlib, zlib
import numpy as np
from glsl import getgl
from shoots import make_shoot

root = Path(__file__).resolve().parents[1]
src = root / "tour"
data = root / ".build/data"
site = root / ".build/site"
assets = site / "assets"
assets.mkdir(parents=True, exist_ok=True)


def textfile(name):
    return (src / name).read_text(encoding="utf-8-sig")


def load(p):
    return json.loads(p.read_text(encoding="utf-8"))


def as_json(x):
    return json.dumps(x, ensure_ascii=False, allow_nan=False, separators=(",", ":"))


def digest(b):
    return hashlib.sha256(b).hexdigest()


def write(p, b):
    temporary = p.with_suffix(p.suffix + ".pending")
    temporary.write_bytes(b)
    os.replace(temporary, p)


def asset(b, suffix):
    if isinstance(b, str):
        b = b.encode("utf-8")
    name = digest(b)[:22] + "." + suffix
    file = assets / name
    if not file.exists() or digest(file.read_bytes()) != digest(b):
        write(file, b)
    return ["assets/" + name, len(b)]


def gzip_bytes(b):
    z = zlib.compressobj(level=6, wbits=31)
    return z.compress(b) + z.flush()


db = load(data / "scene.json")
db["path"] = load(data / "path.json")
db["probes"] = load(data / "probes.json")
model = load(root / ".build/scene/model.json")
zones = load(src / "zones.json")
cameras = model["cameras"]
place_ids = {z["id"] for z in zones}
assert len(place_ids) == len(zones) and {12, 15} <= place_ids
assert [c["frame"] for c in cameras] == list(range(1, len(cameras) + 1))
# Shared study links and the current-view title both look up cameras by key.
assert len({c["key"] for c in cameras}) == len(cameras), "Duplicate camera key"
# The grid pass runs against the actual locations array in nav.js.
spot_count = db["path"].pop("spotCount")
assert type(spot_count) is int and spot_count > 0
for z in zones:
    assert all(
        type(n) is int and 1 <= n <= spot_count for n in (z["spot"], *z["spots"])
    ), f"Unknown destination for {z['title']}"
for c in cameras:
    assert c["zones"] and all(i in place_ids for i in c["zones"]) and len(c["pose"]) == 8
assert db["sourceRanges"] and db["colliders"] > 0


# Keep all route surfaces, instanced vegetation and the architectural envelope in the first
# transfer. Stable vertex remapping preserves the original triangle order and picking mask.
def stream_geometry():
    raw = np.frombuffer(
        gzip.decompress((data / "vtx.gz").read_bytes()), dtype="u1"
    ).reshape(-1, 20)
    assert len(raw) == db["vertices"]
    tri = np.cumsum(
        np.frombuffer(gzip.decompress((data / "tri.gz").read_bytes()), dtype="<i4"),
        dtype="i4",
    ).reshape(-1, 3)
    assert tri.min() >= 0 and tri.max() < len(raw)
    count = db["main"]
    first = np.unpackbits(
        np.frombuffer(gzip.decompress((data / "mask.gz").read_bytes()), dtype="u1"),
        bitorder="little",
    )[:count].astype(bool)
    assert int(first.sum()) == db["colliders"]
    # The first three visibility levels include facade edges, window panes, signs and the curved track.
    for tile in db["tiles"]:
        start = tile[0] // 3
        first[start : start + tile[3] // 3] = True
    active = np.zeros(len(raw), bool)
    active[tri[:count][first].reshape(-1)] = True
    active[tri[count:].reshape(-1)] = True
    # Keep all corners of a folded leaf carrier together in the first block.
    # The instancer can then recover its local axes before detail streaming.
    mat = np.array(db["table"]).reshape(3, -1, 4)[2, :, 0]
    foliage = (mat >= 74) & (mat <= 94)
    u, v = raw[:, 16:].view("<f2").T
    active |= foliage[raw[:, 15]] & (u >= 4) & (u <= 17) & (v >= 0) & (v <= 1)
    ranges = db["sourceRanges"]
    begin = 0
    for end, zone in ranges:
        # Give priority to the entry, auditorium, sports grounds and the dining stair when seen up close.
        if zone in (1, 8):
            active[begin:end] = True
        elif zone == 2:
            xyz = raw[begin:end, :12].copy().view("<f4")
            active[begin:end] |= (
                (np.abs(xyz[:, 0]) < 15)
                & (xyz[:, 1] > 79)
                & (xyz[:, 1] < 96)
                & (xyz[:, 2] < 4.25)
            )
        elif zone == 3:
            x, y, z = raw[begin:end, :12].copy().view("<f4").T
            active[begin:end] |= ((x > 79) & (y > 33) & (y < 43)) | (
                (np.abs(np.abs(x) - 29.4) < 3) & (y > 30) & (y < 80) & (z < 6)
            )
        elif zone == 7:
            x, y, z = raw[begin:end, :12].copy().view("<f4").T
            active[begin:end] |= (
                (np.abs(x + 28.92) < 4.6) & (y > 12) & (y < 31) & (z < 9)
            )
        elif zone == 9:
            xyz = raw[begin:end, :12].copy().view("<f4")
            active[begin:end] |= (
                (xyz[:, 0] < -128) & (xyz[:, 1] > -130) & (xyz[:, 1] < -110)
            )
        begin = end
    active[begin:] = True
    split = int(active.sum())
    assert 0 < split < len(raw)
    # Keep the original vertex order within each batch. The remap never leaves the local build cache.
    order = np.empty(len(raw), dtype="<i4")
    order[:split] = np.flatnonzero(active)
    order[split:] = np.flatnonzero(~active)
    order.tofile(root / ".build/vertex-order.bin")
    inverse = np.empty_like(order)
    inverse[order] = np.arange(len(order), dtype="i4")
    remap = inverse[tri].reshape(-1)
    assert (remap[count * 3 :] < split).all()
    for indices, offset in [(order[:split], 0), (order[split:], split)]:
        assert np.all(indices[1:] > indices[:-1])
    db["first"] = split
    db["sourceRanges"] = [
        [int(np.searchsorted(order[:split], a)), k] for a, k in ranges
    ]
    delta = np.empty_like(remap)
    delta[0] = remap[0]
    np.subtract(remap[1:], remap[:-1], out=delta[1:])
    result = {"tri": asset(gzip_bytes(delta.tobytes()), "bin")}
    del remap, inverse, tri, delta
    for key, start, stop in [("vtx", 0, split), ("detail", split, len(raw))]:
        result[key] = []
        for i in range(start, stop, 400000):
            v = raw[order[i : min(stop, i + 400000)]]
            d = np.diff(v, axis=0, prepend=np.zeros((1, 20), dtype="uint8"))
            result[key].append(asset(gzip_bytes(d.T.tobytes()), "bin") + [i, len(d)])
    return result


files = stream_geometry()


def shoots():
    # Twelve indexed meshes serve every visible shoot. The full campus
    # never needs a buffer with a vertex per individual leaf.
    payload = []
    for level in range(3):
        for seed in range(4):
            vertices, faces, leaves = make_shoot(seed, level)
            v = np.asarray(vertices, "<f4")
            ix = np.asarray(faces, "<i4")
            assert v.shape[1] == 9 and np.isfinite(v).all()
            assert ix.shape[1] == 3 and ix.min() >= 0 and ix.max() < len(v) < 65536
            payload.extend([
                np.array([len(v), ix.size, leaves], "<u4").tobytes(),
                v.tobytes(), ix.astype("<u2").tobytes(), bytes(-ix.size * 2 % 4),
            ])
    return asset(gzip_bytes(b"".join(payload)), "bin")


files["shoots"] = shoots()
# Primer maps are for the first frame only. The native light volume and material textures below
# are kept byte-for-byte, with the same shader inputs and color handling.
from PIL import Image


def primer():
    maps = []
    for i in range(len(db["names"])):
        with Image.open(data / ("tex%02d.webp" % i)) as im:
            small = im.convert("RGB").resize((192, 192), Image.Resampling.BOX)
            maps.append(np.asarray(small, dtype=np.uint8)[:, :, :2].tobytes())
    files["surface"] = asset(gzip_bytes(b"".join(maps)), "bin")
    volume = np.frombuffer(gzip.decompress((data / "ao.gz").read_bytes()), dtype="u1")
    low = volume.reshape(13, 3, 198, 3, 121, 4).mean(axis=(1, 3, 5), dtype="f4")
    files["ambient"] = asset(gzip_bytes(np.rint(low).astype("u1").tobytes()), "bin")


primer()
for key, file in [
    ("path", "path.gz"),
    ("mask", "mask.gz"),
    ("ao", "ao.gz"),
    ("sun", "sun.webp"),
    ("pano", "probes.webp"),
] + [("t" + str(i), "tex%02d.webp" % i) for i in range(len(db["names"]))]:
    files[key] = asset(
        (data / file).read_bytes(), "webp" if file.endswith("webp") else "bin"
    )


def bytes_of(key):
    return sum(b[1] for b in files[key]) if key in ("vtx", "detail") else files[key][1]


size = sum(bytes_of(k) for k in files)
initial = sum(
    bytes_of(k)
    for k in ("vtx", "tri", "mask", "path", "sun", "pano", "surface", "ambient", "shoots")
)
print(
    "First frame",
    initial,
    "bytes of",
    size,
    "vertices",
    db["first"],
    "of",
    db["vertices"],
    flush=True,
)
map_file = asset((data / "campus.webp").read_bytes(), "webp")[0]
cover = asset((src / "cover.webp").read_bytes(), "webp")[0]
icon = asset(textfile("icon.svg"), "svg")[0]
css = textfile("campus.css") + "\n" + textfile("collab.css")
style = asset(css.replace("@@COVER@@", Path(cover).name), "css")[0]
js = ["engine", "leaves", "walk", "nav", "path", "menu", "road", "links", "collab", "viewer"]
code = "\n;\n".join(textfile(n + ".js") for n in js)
globals_js = "const db=" + as_json(db) + ";\nconst shaders=" + as_json(getgl()) + ";\n"
version = (
    os.environ.get("GITHUB_SHA", "")
    if os.environ.get("GITHUB_ACTIONS") == "true"
    else ""
)
local = not re.fullmatch(r"[a-f0-9]{40}", version)
if local:
    version = digest(
        (
            globals_js
            + code
            + textfile("index.html")
            + style
            + cover
            + map_file
            + as_json(files)
            + as_json(zones)
            + as_json(cameras)
        ).encode()
    )[:16]
release = dict(
    version=version,
    published=int(time.time()),
    model=model["sha256"],
)
manifest = dict(
    files=files,
    bytes=size,
    initial=initial,
    model=release["model"],
    zones=zones,
    cameras=cameras,
    local=local,
    version=version,
    published=release["published"],
)
bundle = (
    "'use strict';\n" + globals_js + "const web=" + as_json(manifest) + ";\n" + code
)
program = asset(bundle, "js")[0]
page = textfile("index.html")
for key, value in {
    "CAMERAS": str(len(cameras)),
    "PLACES": str(len(zones)),
    "MAP": map_file,
    "COVER": cover,
    "FAVICON": icon,
    "STYLE": style,
    "CODE": program,
}.items():
    page = page.replace("@@" + key + "@@", value)
assert "@@" not in page and "@@" not in css.replace("@@COVER@@", "")
assert not any(
    x in page + bundle for x in ("file:///", "bin-vtx", "github_pat_", chr(0))
)
write(site / "index.html", page.encode())
write(site / "version.json", as_json(release).encode())
print("Ready", version, "camera views", len(cameras), "places", len(zones), flush=True)
