"""Package only renderable data and named web source. No .blend, working paths, originals or Git history."""

from pathlib import Path
import os, sys, time, json, gzip, re, hashlib, zlib
import numpy as np
from glsl import getgl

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
parts = load(root / ".build/partitions.json")
zones = load(src / "zones.json")
cameras = load(src / "cameras.json")
assert [z["file"] for z in zones] == sorted(parts) and [z["id"] for z in zones] == list(
    range(1, 16)
)
assert [c["frame"] for c in cameras] == list(range(1, len(cameras) + 1))
for z in zones:
    z.update(parts[z["file"]])
    assert 1 <= z["spot"] <= 55 and all(1 <= n <= 55 for n in z["spots"])
for c in cameras:
    assert c["zones"] and all(1 <= i <= 15 for i in c["zones"]) and len(c["pose"]) == 8
assert db["sourceRanges"] and db["colliders"] > 0
# Delta-code the 20 bytes of each packed vertex separately. Smaller transfers
# can be retried and decoded independently on machines with limited memory.
blocks = []
chunk_size = 400000
with gzip.open(data / "vtx.gz", "rb") as f:
    written = 0
    while b := f.read(20 * chunk_size):
        v = np.frombuffer(b, dtype="uint8").reshape(-1, 20)
        d = np.diff(v, axis=0, prepend=np.zeros((1, 20), dtype="uint8"))
        blocks.append(asset(gzip_bytes(d.T.tobytes()), "bin") + [written, len(d)])
        written += len(d)
assert written == db["vertices"]
files = {"vtx": blocks}
for key, file in [
    ("path", "path.gz"),
    ("tri", "tri.gz"),
    ("mask", "mask.gz"),
    ("ao", "ao.gz"),
    ("sun", "sun.webp"),
    ("pano", "probes.webp"),
] + [("t" + str(i), "tex%02d.webp" % i) for i in range(len(db["names"]))]:
    files[key] = asset(
        (data / file).read_bytes(), "webp" if file.endswith("webp") else "bin"
    )
size = sum(b[1] for b in blocks) + sum(v[1] for k, v in files.items() if k != "vtx")
print(
    "Lossless vertex chunks",
    len(blocks),
    sum(b[1] for b in blocks),
    "bytes, scene assets",
    size,
    flush=True,
)
map_file = asset((data / "campus.webp").read_bytes(), "webp")[0]
cover = asset((src / "cover.webp").read_bytes(), "webp")[0]
icon = asset(textfile("icon.svg"), "svg")[0]
css = textfile("campus.css") + "\n" + textfile("collab.css")
style = asset(css.replace("@@COVER@@", Path(cover).name), "css")[0]
js = ["engine", "walk", "nav", "path", "menu", "road", "links", "collab", "viewer"]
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
    parts={k: v["digest"] for k, v in parts.items()},
)
manifest = dict(
    files=files,
    bytes=size,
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
print("Ready", version, "camera views", len(cameras), "zones", len(zones), flush=True)
