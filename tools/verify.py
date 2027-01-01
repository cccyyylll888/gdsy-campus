"""Validate every site reference and the lossless vertex round trip, without client secrets."""

from pathlib import Path
from html.parser import HTMLParser
import json, subprocess, re, hashlib, gzip, os
import numpy as np

ROOT = Path(__file__).resolve().parents[1]
SITE = ROOT / ".build/site"


def check(ok, label):
    if not ok:
        raise ValueError(label)


def read(p):
    return (SITE / p).read_text(encoding="utf8")


expected = {"index.html", "version.json"}


def use(uri):
    check(
        re.fullmatch(r"assets/[a-f0-9]{22}\.(?:webp|svg|bin|js|css)", uri),
        "unexpected resource",
    )
    path = SITE / uri
    check(path.resolve() == path and path.is_file(), "missing " + uri)
    check(
        hashlib.sha256(path.read_bytes()).hexdigest().startswith(path.stem),
        "digest mismatch",
    )
    expected.add(uri)
    return path


class References(HTMLParser):
    def __init__(self):
        super().__init__()
        self.ids = set()
        self.scripts = []

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if "id" in a:
            check(a["id"] not in self.ids, "duplicate HTML ID " + a["id"])
            self.ids.add(a["id"])
        if tag in ("video", "audio", "iframe", "object", "embed"):
            raise ValueError(tag)
        if tag in ("img", "script", "link"):
            name = a.get("src") or a.get("href")
            if tag == "img" and name is None and a.get("id") == "photo":
                return
            use(name)
            if tag == "script":
                self.scripts.append(name)
            if name.endswith(".css"):
                for uri in re.findall(r"""url\(["']?([^\)'"]+)""", read(name)):
                    use("assets/" + uri)


refs = References()
refs.feed(read("index.html"))
check(len(refs.scripts) == 1, "viewer bundle")
script = refs.scripts[0]
subprocess.run(["node", "--check", str(SITE / script)], check=True)
source = read(script)
manifest = json.loads(
    next(row for row in source.splitlines() if row.startswith("const web="))[
        len("const web=") : -1
    ]
)
release = json.loads(read("version.json"))
check(release["version"] == manifest["version"], "version")
with (ROOT / "Campus.blend").open("rb") as f:
    model_sha = hashlib.file_digest(f, "sha256").hexdigest()
model = json.loads((ROOT / ".build/scene/model.json").read_bytes())
check(
    release["model"] == manifest["model"] == model["sha256"] == model_sha,
    "wrong Campus.blend version",
)
check(
    manifest["zones"] == json.loads((ROOT / "tour/zones.json").read_bytes())
    and not any("file" in z for z in manifest["zones"]),
    "location index",
)
check(
    len(manifest["cameras"]) >= 290 and manifest["cameras"] == model["cameras"],
    "camera index",
)
check(
    all(
        t not in source + read("index.html")
        for t in ("Review.blend", "/parts/", "Surfaces.blend", "认领分区")
    ),
    "obsolete editor link",
)
size = 0
for key, item in manifest["files"].items():
    for chunk in item if key in ("vtx", "detail") else [item]:
        path = use(chunk[0])
        size += path.stat().st_size
        check(path.stat().st_size == chunk[1], "binary size mismatch")
check(size == manifest["bytes"], "payload")
source_data = ROOT / ".build/data"


def restored(key, directory=source_data):
    return gzip.decompress((directory / (key + ".gz")).read_bytes())


# Prove that each uploaded byte buffer describes the same mesh, with unchanged visibility order.
src = np.frombuffer(restored("vtx"), "u1").reshape(-1, 20)
order = np.fromfile(ROOT / ".build/vertex-order.bin", dtype="<i4")
check(
    len(order) == len(src)
    and np.array_equal(np.sort(order), np.arange(len(order), dtype="i4")),
    "invalid permutation",
)
db = json.loads(
    next(row for row in source.splitlines() if row.startswith("const db="))[
        len("const db=") : -1
    ]
)
original = json.loads((source_data / "scene.json").read_bytes())
split = db["first"]
check(split == sum(chunk[3] for chunk in manifest["files"]["vtx"]), "first frame range")
check(
    db["tiles"] == original["tiles"] and db["instance"] == original["instance"],
    "visibility or plant changes",
)
check(
    db["sourceRanges"]
    == [
        [int(np.searchsorted(order[:split], a)), k] for a, k in original["sourceRanges"]
    ],
    "picking ranges",
)


def binary(key):
    return gzip.decompress((SITE / manifest["files"][key][0]).read_bytes())


def check_shoots():
    # The viewer reads the original per-mesh loop ranges from the first frame.
    starts = [m["firstLoop"] for m in db["instance"]]
    if starts:
        check(0 <= starts[0] and starts[-1] < len(src), "plant range")
        check(all(a < b for a, b in zip(starts, starts[1:])), "plant order")
        n = len(src) - starts[0]
        check(np.array_equal(order[split-n:split], np.arange(starts[0], len(src))),
              "plant loops out of order")
    ids = np.asarray(db["table"]).reshape(3, -1, 4)[2, :, 0]
    uv = src[:, 16:18].view("<f2")[:, 0]
    v = src[:, 18:].view("<f2")[:, 0]
    marked = (((ids >= 74) & (ids <= 94))[src[:, 15]]
              & (uv >= 4) & (uv <= 17) & (v >= 0) & (v <= 1))
    check(not marked[order[split:]].any(), "missing first-frame leaf carriers")
    tags = (uv[marked] // 4).astype("i4").reshape(-1, 4)
    check((tags == tags[:, :1]).all(), "incomplete leaf quad")
    kind = tags[:, 0]
    check(((kind >= 1) & (kind <= 4)).all(), "invalid leaf carrier")
    check(np.array_equal(np.flatnonzero((kind == 2) | (kind == 3)) + 1,
                         np.flatnonzero(kind == 4)), "unpaired leaf fold")

    data = binary("shoots")
    offset = 0
    for i in range(12):
        n, count, blades = map(int, np.frombuffer(data, "<u4", 3, offset))
        offset += 12
        vertices = np.frombuffer(data, "<f4", n * 9, offset).reshape(n, 9)
        offset += vertices.nbytes
        triangles = np.frombuffer(data, "<u2", count, offset).reshape(-1, 3)
        offset = (offset + triangles.nbytes + 3) & ~3
        check(np.isfinite(vertices).all() and triangles.max() < n, "invalid twig mesh")
        leaf = vertices[triangles, 8] < 8
        check((leaf == leaf[:, :1]).all(), "mixed stem and leaf triangle")
        check(blades > 0 and leaf[:, 0].sum() == blades * (32, 4, 2)[i // 4],
              "incomplete individual leaves")
    check(offset == len(data), "twig payload size")


check_shoots()
check(len(binary("surface")) == 192 * 192 * 2 * len(db["names"]), "primer maps")
check(len(binary("ambient")) == 121 * 198 * 13, "primer volume")
check(binary("mask") == restored("mask"), "picking mask")
idx = np.cumsum(np.frombuffer(binary("tri"), "<i4"), dtype="i4").reshape(-1, 3)
old = np.cumsum(np.frombuffer(restored("tri"), "<i4"), dtype="i4").reshape(-1, 3)
check(
    idx.min() >= 0 and idx.max() < len(order) and np.array_equal(order[idx], old),
    "triangle order changed",
)
mask = np.unpackbits(np.frombuffer(binary("mask"), "u1"), bitorder="little")[
    : db["main"]
].astype(bool)
check(
    (idx[: db["main"]][mask] < split).all() and (idx[db["main"] :] < split).all(),
    "incomplete collision or plant vertices",
)
total = 0
for key in ("vtx", "detail"):
    for name, size, start, n in manifest["files"][key]:
        check(total == start, "noncontiguous vertices")
        raw = gzip.decompress((SITE / name).read_bytes())
        a = np.frombuffer(raw, dtype="uint8").reshape(20, n)
        decoded = np.cumsum(a, axis=1, dtype="uint8").T
        check(
            np.array_equal(src[order[total : total + n]], decoded), "vertex round trip"
        )
        total += n
check(total == len(order) == db["vertices"], "missing vertices")
actual = {p.relative_to(SITE).as_posix() for p in SITE.rglob("*") if p.is_file()}
check(expected <= actual, "missing files")
if os.environ.get("GITHUB_ACTIONS") == "true":
    check(
        not manifest["local"] and release["version"] == os.environ["GITHUB_SHA"],
        "build ID",
    )
    check(expected == actual, "unexpected site assets")
    check(
        not any(
            p.is_symlink() or p.stat().st_nlink > 1
            for p in SITE.rglob("*")
            if p.is_file()
        ),
        "linked file",
    )
print(
    "Verified",
    len(expected),
    "site files,",
    total,
    "packed vertices and",
    len(refs.ids),
    "HTML IDs",
)
