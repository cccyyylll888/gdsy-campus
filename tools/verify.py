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
check(len(release["parts"]) == len(manifest["zones"]) == 15, "zones")
check(
    len(manifest["cameras"]) >= 116
    and manifest["cameras"] == json.loads((ROOT / "tour/cameras.json").read_bytes()),
    "camera index",
)
size = 0
for key, item in manifest["files"].items():
    for chunk in item if key == "vtx" else [item]:
        path = use(chunk[0])
        size += path.stat().st_size
        check(path.stat().st_size == chunk[1], "binary size mismatch")
check(size == manifest["bytes"], "payload")
with gzip.open(ROOT / ".build/data/vtx.gz", "rb") as stream:
    total = 0
    for name, size, start, n in manifest["files"]["vtx"]:
        check(total == start, "noncontiguous vertices")
        raw = gzip.decompress((SITE / name).read_bytes())
        a = np.frombuffer(raw, dtype="uint8").reshape(20, n)
        decoded = np.cumsum(a, axis=1, dtype="uint8").T.tobytes()
        check(stream.read(20 * n) == decoded, "vertex round trip")
        total += n
    check(not stream.read(1), "missing vertices")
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
