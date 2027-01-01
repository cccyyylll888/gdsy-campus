"""Prepare the self-contained Campus.blend for a public commit."""

import argparse
import hashlib
import os
import shutil
import subprocess
import tempfile
from pathlib import Path
from datetime import datetime
from hygiene import export_copy, check

ROOT = Path(__file__).resolve().parents[1]


def git(*args):
    return subprocess.check_output(["git", *args], cwd=ROOT).decode("utf-8").strip()


def digest(p):
    with p.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


def prepare():
    if Path(git("rev-parse", "--show-toplevel")).resolve() != ROOT:
        raise ValueError("请从项目的 Git 工作目录运行。")
    work = ROOT / "Campus.blend"
    if work.resolve() != work or not work.is_file() or work.stat().st_size < 1024:
        raise ValueError("请先用 git lfs pull 取得完整的 Campus.blend。")
    name = work.relative_to(ROOT).as_posix()
    git("ls-files", "--error-unmatch", "--", name)
    if git("ls-files", "-u", "--", name):
        raise ValueError("请先处理 Campus.blend 的合并冲突。")
    if git("diff", "--cached", "--name-only"):
        raise ValueError("已有暂存的改动，请先核对并提交，用空的暂存区准备整校模型。")
    git("lfs", "version")
    if not git("check-attr", "filter", "--", name).endswith("filter: lfs"):
        raise ValueError("请检查 .gitattributes 的 LFS 选项。")
    home = ROOT / ".local" / "backups"
    if home.resolve() != home:
        raise ValueError("请检查本地备份目录。")
    home.mkdir(parents=True, exist_ok=True)
    before = digest(work)
    backup = home / (datetime.now().strftime("%Y%m%d-%H%M%S-%f-") + work.name)
    with backup.open("xb") as out, work.open("rb") as src:
        shutil.copyfileobj(src, out)
    if digest(backup) != before:
        raise ValueError("文件仍在保存，请稍后重试。")
    print("本地备份", backup.relative_to(ROOT))
    with tempfile.TemporaryDirectory(dir=home) as tmp:
        dst = Path(tmp) / work.name
        export_copy(backup, dst)
        check(dst)
        if digest(work) != before:
            raise ValueError("准备时检测到模型有改动，请保存并关闭 Campus.blend 后重试。")
        if digest(dst) != before:
            os.replace(dst, work)
    git("add", "--", name)
    size = int(git("cat-file", "-s", ":" + name))
    if size > 512 or ("oid sha256:" + digest(work)) not in git("show", ":" + name):
        git("restore", "--staged", "--", name)
        raise RuntimeError("未生成正确的 LFS 指针。请运行 git lfs install 再试。")
    print(
        "已暂存" if git("diff", "--cached", "--name-only") else "未发现内容变化", name
    )
    print("请检查 git lfs status。尚未提交或推送。")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.parse_args()
    prepare()
