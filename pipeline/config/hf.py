# -*- coding: utf-8 -*-
"""HyperFrames 期工程初始化：从 engines/template 复制最小骨架（不覆盖已有文件）。"""
import shutil
from pathlib import Path

from config import paths

TEMPLATE_FILES = ["package.json", "hyperframes.json"]


def ensure_project(project):
    """确保 project 目录存在且有模板文件与 assets/（缺什么补什么，不覆盖已有）。"""
    project = Path(project)
    project.mkdir(parents=True, exist_ok=True)
    tpl = Path(paths.ENGINES) / "template"
    copied = []
    for rel in TEMPLATE_FILES:
        dst = project / rel
        if not dst.exists() and (tpl / rel).exists():
            shutil.copy2(tpl / rel, dst)
            copied.append(rel)
    (project / "assets").mkdir(exist_ok=True)
    return copied
