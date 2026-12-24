# -*- coding: utf-8 -*-
"""防旧稿 / 同源检查工具。

约定：期目录名 projects/daily-recap/episodes/<YYYYMMDD>_<slug>；上一期 = 日期早于本期、slug=="recap" 的最近一期。
"""
import hashlib
import re
import wave
from pathlib import Path

from config import paths

EP_RE = re.compile(r"^(\d{8})_(\w+)$")


def episode_meta(p):
    """返回 (date, slug)，不是期目录则 (None, None)。"""
    m = EP_RE.match(Path(p).name)
    return (m.group(1), m.group(2)) if m else (None, None)


def prev_recap(day, slug="recap"):
    """上一期 recap 期目录：(date, Path)，无则 (None, None)。"""
    base = Path(paths.EPISODES)
    if not base.is_dir():
        return None, None
    cands = []
    for d in base.iterdir():
        m = EP_RE.match(d.name)
        if d.is_dir() and m and m.group(2) == slug and m.group(1) < str(day):
            cands.append((m.group(1), d))
    return max(cands) if cands else (None, None)


def sha256(p):
    h = hashlib.sha256()
    with open(p, "rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def compare_with_prev(ep_dir, rel_names):
    """逐文件与上一期 recap 同名文件比哈希。

    返回 {rel: True 完全相同 / False 不同 / None 任一缺失或无上期}。
    """
    ep_dir = Path(ep_dir)
    out = {n: None for n in rel_names}
    day, _ = episode_meta(ep_dir)
    if not day:
        return out
    _, prev = prev_recap(day)
    if prev is None:
        return out
    for n in rel_names:
        a, b = ep_dir / n, prev / n
        if a.is_file() and b.is_file():
            out[n] = sha256(a) == sha256(b)
    return out


def wav_duration(p):
    """wav 文件时长（秒）。"""
    with wave.open(str(p), "rb") as w:
        return w.getnframes() / float(w.getframerate())
