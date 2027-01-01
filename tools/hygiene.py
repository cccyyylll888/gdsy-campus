"""Check packed Blender paths and remove file browser history in copies for sharing. Update no geometry, textures, or live relative link."""

import struct, re, gzip, zstandard, sys
from pathlib import Path


def unpacked(p):
    with p.open("rb") as f:
        sig = f.read(4)
        f.seek(0)
        if sig[:2] == b"\x1f\x8b":
            b = gzip.decompress(f.read())
        elif sig == b"BLEN":
            b = f.read()
        else:
            with zstandard.ZstdDecompressor().stream_reader(f) as fr:
                b = fr.read()
    if b[:9] != b"BLENDER-v":
        raise RuntimeError("Requires Blender 4.5, 64-bit little endian")
    return b


def blocks(b):
    i = 12
    while i < len(b):
        tag, n, old, index, count = struct.unpack_from("<4sIQII", b, i)
        yield tag, i + 24, n, index, count
        i += 24 + n
    if i != len(b):
        raise ValueError("Truncated blend blocks")


def dna(b):
    i = b.rindex(b"SDNANAME") + 8
    base = i

    def get(fmt):
        nonlocal i
        t = struct.unpack_from("<" + fmt, b, i)
        i += struct.calcsize("<" + fmt)
        return t[0] if len(t) == 1 else t

    def strings():
        nonlocal i
        out = []
        for _ in range(get("I")):
            j = b.index(b"\0", i)
            out.append(b[i:j].decode())
            i = j + 1
        i += (base - i) % 4
        return out

    names = strings()
    assert get("4s") == b"TYPE"
    types = strings()
    assert get("4s") == b"TLEN"
    sizes = [get("H") for t in types]
    i += (base - i) % 4
    assert get("4s") == b"STRC"
    ds = []
    for _ in range(get("I")):
        ti, n = get("HH")
        fields = []
        off = 0
        for j in range(n):
            k, q = get("HH")
            name = names[q]
            size = 8 if name.startswith(("*", "(*")) else sizes[k]
            for t in re.findall(r"\[(\d+)\]", name):
                size *= int(t)
            fields.append((types[k], name, off, size))
            off += size
        ds.append((types[ti], fields, off, sizes[ti]))
    return ds


# Select fields by DNA name and field length. No fixed offsets or geometry edits.
def scrub(original):
    styles = dna(original)
    data = bytearray(original)
    counts = {}
    for tag, offset, count, sdi, n in blocks(original):
        if sdi == 0 or sdi >= len(styles):
            continue
        kind, attributes, calc, unit = styles[sdi]
        if kind not in (
            "FileSelectParams",
            "Image",
            "ImagePackedFile",
            "Library",
            "FileGlobal",
            "FileAssetSelectParams",
        ):
            continue
        if calc != unit or count != n * unit:
            raise ValueError("Unexpected DNA struct " + kind)
        for row in range(n):
            rec = offset + row * unit
            textfields = attributes
            typ = kind
            if kind == "FileAssetSelectParams":
                off = next(i for f, nm, i, k in attributes if f == "FileSelectParams")
                rec += off
                typ = "FileSelectParams"
                textfields = next(fs for tn, fs, x, y in styles if tn == typ)
            for k, nm, i, size in textfields:
                if k != "char" or size < 101:
                    continue
                field = nm.split("[")[0]
                src = original[rec + i : rec + i + size]
                current = src.split(b"\0", 1)[0]
                if typ == "FileSelectParams" and field in ("dir", "file", "renamefile"):
                    target = b"//" if field == "dir" else b""
                elif typ in ("Image", "ImagePackedFile", "Library") and field in ("name", "filepath"):
                    if current and not current.startswith(b"//"):
                        raise ValueError(
                            "Use File > External Data > Make Paths Relative before sharing."
                        )
                    target = current
                elif typ == "FileGlobal" and field == "filename":
                    target = b""
                else:
                    continue
                if len(target) >= size:
                    raise ValueError("File path is too long")
                dst = target.ljust(size, b"\0")
                if src != dst:
                    data[rec + i : rec + i + size] = dst
                    counts[typ] = counts.get(typ, 0) + 1
    if len(data) != len(original):
        raise AssertionError("Unexpected length change")
    return bytes(data), counts


def audit(b):
    if b[:9] != b"BLENDER-v":
        raise ValueError("Expected Blender 4.5 file")
    lower = b.lower()
    if any(
        s in lower
        for s in (
            b"\\users\\",
            b"/users/",
            b"\\appdata\\",
            b"/home/",
            b"github_pat_",
            b"-----begin openssh private key",
            b"-----begin rsa private key",
            b"@gmail.",
            b".webm\0",
            b".mp4\0",
            b".mp3\0",
            b".mov\0",
        )
    ):
        raise ValueError("Local metadata or embedded media path")
    del lower
    for match in re.finditer(
        rb"(?i)(?<![A-Za-z0-9])[a-z]:[\\/](?!/)[A-Z0-9_. -]{2,98}[\\/][^\\/\x00-\x1f]{2,120}",
        b,
    ):
        # Three consecutive float coordinates can contain the byte pattern
        # of a drive letter and separators. Blender stores paths as UTF-8.
        # Reject every text match. Ignore invalid UTF-8 only inside an
        # entirely numeric vec3f array identified by this file's own DNA.
        try:
            match.group().decode("utf-8")
        except UnicodeDecodeError:
            types = dna(b)
            if any(
                tag == b"DATA"
                and 0 < sdi < len(types)
                and types[sdi][0] == "vec3f"
                and types[sdi][2] == types[sdi][3] == 12
                and length == count * 12
                and start <= match.start() < match.end() <= start + length
                for tag, start, length, sdi, count in blocks(b)
            ):
                continue
        raise ValueError("Drive path in the Blender file")


def export_copy(p, dst):
    b = unpacked(p)
    clean, counts = scrub(b)
    audit(clean)
    if dst.exists():
        raise FileExistsError(dst)
    dst.parent.mkdir(exist_ok=True, parents=True)
    payload = (
        zstandard.ZstdCompressor(level=5, threads=2).compress(clean)
        if counts
        else p.read_bytes()
    )
    with dst.open("xb") as f:
        f.write(payload)
    if unpacked(dst) != clean:
        raise ValueError("Copy check failed")
    print(p.name, len(payload), counts, flush=True)


def check(p):
    b = unpacked(p)
    audit(b)
    if scrub(b)[1]:
        raise ValueError(
            "Contains a file browser folder or stale absolute path in padding. Use the share command to save a cleaned copy."
        )


if __name__ == "__main__":
    for name in sys.argv[1:]:
        check(Path(name))
        print("OK", Path(name).name)
