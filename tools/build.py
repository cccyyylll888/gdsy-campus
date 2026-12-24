"""Rebuild the public WebGL viewer from the linked Blender files. No Git writes or uploads."""

import argparse
from pathlib import Path
import os
import sys
import shutil
import subprocess
import time
import json
import threading
import webbrowser
from serve import server

ROOT = Path(__file__).resolve().parents[1]
TOOLS = ROOT / "tools"
DATA = ROOT / ".build/data"
SITE = ROOT / ".build/site"
PYTHON = sys.executable
log = lambda *s: print(*s, flush=True)


def blender_path(requested):
    value = requested or os.environ.get("BLENDER_BIN") or shutil.which("blender")
    if not value:
        raise SystemExit(
            "找不到 Blender。请指定 Blender 4.5 可执行程序的路径，见 BUILD.md。"
        )
    return value


def run(*command):
    log(
        "·", Path(command[0]).name, " ".join(Path(str(arg)).name for arg in command[1:])
    )
    subprocess.run(command, cwd=ROOT, check=True)


def sources():
    files = [ROOT / "Campus.blend", ROOT / "Review.blend", ROOT / "reference.json"]
    for folder in ("shared", "parts", "textures", "tour", "tools"):
        files.extend(
            p
            for p in (ROOT / folder).rglob("*")
            if p.is_file()
            and p.suffix
            in {
                ".blend",
                ".js",
                ".py",
                ".json",
                ".css",
                ".html",
                ".webp",
                ".frag",
                ".vert",
                ".png",
                ".jpg",
                ".hdr",
                ".svg",
            }
        )
    return sorted(files)


def stamp():
    return [
        (p.relative_to(ROOT).as_posix(), p.stat().st_size, p.stat().st_mtime_ns)
        for p in sources()
    ]


def stage(args):
    node = shutil.which("node")
    if not node:
        sys.exit("请先安装 Node.js 22 或更新版本。")
    bpy_python = os.environ.get("BLENDER_PYTHON") if not args.blender else None
    blender = None if bpy_python else blender_path(args.blender)
    before = stamp()
    files = [p for p in sources() if p.suffix == ".blend"]
    if len(files) != 18 or any(p.stat().st_size <= 1024 for p in files):
        raise ValueError("请检查 18 个 Blender 文件是否齐全。先运行 git lfs pull。")
    if not args.preview:
        run(PYTHON, TOOLS / "hygiene.py", *files)
    if bpy_python:
        run(bpy_python, TOOLS / "export_scene.py")
    else:
        run(
            blender,
            "--background",
            "--factory-startup",
            "--disable-autoexec",
            "-t",
            "6",
            "--python-exit-code",
            "1",
            "-P",
            TOOLS / "export_scene.py",
        )
    run(PYTHON, TOOLS / "pack.py")
    run(node, ROOT / "tour/tests/run.js", "grid")
    if not args.preview:
        for step in ["roads", "passages", "routes"]:
            run(node, ROOT / "tour/tests/run.js", step)
    # Bake the current map, reflections and sky visibility. The viewer renders
    # geometry, perspective and directional shadows on the user's GPU.
    run(PYTHON, TOOLS / "bake.py")
    if before != stamp():
        raise RuntimeError("构建时源文件有变化。正在预览时会重新读取。")
    run(PYTHON, TOOLS / "assemble.py")
    run(PYTHON, TOOLS / "verify.py")
    version = json.loads((SITE / "version.json").read_text("utf8"))["version"]
    log("完成。校园版本", version[:10])
    return before


def watch(args):
    origin = stamp()
    if not args.preview:
        raise ValueError("本机监听需要 --preview。")
    try:
        origin = stage(args)
    except (OSError, ValueError, RuntimeError, subprocess.CalledProcessError) as e:
        log("构建失败。请检查上面提示，修正后保存文件，或按 Ctrl+C 结束。", e)
    if not (SITE / "index.html").is_file():
        log("正在等待可以成功构建的文件。")
    with server(args.port) as http:
        addr = "http://127.0.0.1:" + str(http.server_address[1]) + "/"
        threading.Thread(target=http.serve_forever, daemon=True).start()
        log("本机预览", addr, "。保存分区后自动重建，按 Ctrl+C 退出。")
        opened = False
        try:
            while True:
                if args.open and not opened and (SITE / "index.html").is_file():
                    webbrowser.open(addr)
                    opened = True
                time.sleep(1.2)
                try:
                    current = stamp()
                    if current == origin:
                        continue
                    time.sleep(1.2)
                    if current != stamp():
                        continue
                    origin = current
                    log("读取修改后的分区…")
                    origin = stage(args)
                except (
                    OSError,
                    ValueError,
                    RuntimeError,
                    subprocess.CalledProcessError,
                ) as e:
                    log("构建未完成，请检查上面提示。保留上一次可用的预览。", e)
        finally:
            http.shutdown()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--blender", help="Path to Blender 4.5")
    parser.add_argument(
        "--preview",
        action="store_true",
        help="Local only. Skip public path and full walking checks.",
    )
    parser.add_argument(
        "--watch",
        action="store_true",
        help="Rebuild after saving files, on localhost only",
    )
    parser.add_argument(
        "--open", action="store_true", help="Open in the default browser while watching"
    )
    parser.add_argument("--port", type=int, default=8186)
    args = parser.parse_args()
    if args.preview and os.environ.get("GITHUB_ACTIONS") == "true":
        parser.error("CI requires a complete build")
    cache = ROOT / ".build"
    cache.mkdir(parents=True, exist_ok=True)
    scratch = cache / "scratch"
    scratch.mkdir(exist_ok=True)
    os.environ.update(
        TMP=str(scratch),
        TEMP=str(scratch),
        TMPDIR=str(scratch),
        OPENBLAS_NUM_THREADS="1",
        OMP_NUM_THREADS="2",
        PYTHONUTF8="1",
        PYTHONDONTWRITEBYTECODE="1",
    )
    for key, folder in (
        ("CONFIG", "config"),
        ("SCRIPTS", "scripts"),
        ("DATAFILES", "datafiles"),
    ):
        os.environ["BLENDER_USER_" + key] = str(scratch / folder)
    if args.watch:
        try:
            watch(args)
        except KeyboardInterrupt:
            log("已结束本机预览。")
    else:
        stage(args)


if __name__ == "__main__":
    main()
