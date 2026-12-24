# -*- coding: utf-8 -*-
"""【vi.py】频道 VI 主题库（Python 侧读取器）。

令牌唯一来源：shared/vi/themes.json（10 套主题：9 ready + 1 skeleton）。
本文件只负责把 JSON 令牌转成 Python 变量与 CSS 变量字符串，供 build_video.py 等脚本使用。
改令牌请改 shared/vi/themes.json，不要在本文件里写死色值/字体。

切换：环境变量 VI_THEME=<key>；未识别或骨架 key 回落 amber 并告警。
"""
import json
import os
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
TOKENS_PATH = ROOT / "shared" / "vi" / "themes.json"

with open(TOKENS_PATH, encoding="utf-8") as _f:
    _TOKENS = json.load(_f)

CANVAS = _TOKENS["canvas"]
SAFE = _TOKENS["safe"]
SAFE_STATUS = _TOKENS["safe_status"]
SAFE_NOTE = _TOKENS["safe_note"]
SEMANTIC = _TOKENS["semantic"]
RHYTHM = _TOKENS["rhythm"]

FONT_STACK_SANS = _TOKENS["font_stacks"]["sans"]
FONT_STACK_SERIF = _TOKENS["font_stacks"]["serif"]
FONT_STACK_HAND = _TOKENS["font_stacks"]["hand"]
FONT_STACK_MONO = _TOKENS["font_stacks"]["mono"]

THEMES = _TOKENS["themes"]
ORDER = _TOKENS["order"]
DEFAULT_THEME = _TOKENS["default_theme"]

TYPE = _TOKENS["type"]
LEADING = _TOKENS["leading"]
SPACE = _TOKENS["space"]
RADIUS = _TOKENS["radius"]
MOTION = _TOKENS["motion"]


def _rgba(hex6, alpha):
    hex6 = hex6.lstrip("#")
    r, g, b = int(hex6[0:2], 16), int(hex6[2:4], 16), int(hex6[4:6], 16)
    return "rgba(%d,%d,%d,%.2f)" % (r, g, b, alpha)


def active_name():
    n = os.environ.get("VI_THEME", DEFAULT_THEME).strip().lower()
    if n not in THEMES:
        print("[vi] 未知 VI_THEME=%r，回落 %s（可选：%s）" % (n, DEFAULT_THEME, ", ".join(ORDER)))
        return DEFAULT_THEME
    if THEMES[n].get("status") == "skeleton":
        print("[vi] VI_THEME=%s 是骨架（不可直接渲染；缺 %s），回落 %s"
              % (n, ", ".join(THEMES[n]["missing"]), DEFAULT_THEME))
        return DEFAULT_THEME
    return n


ACTIVE_THEME = active_name()


def get_theme(name=None):
    n = (name or ACTIVE_THEME).strip().lower()
    return THEMES.get(n, THEMES[DEFAULT_THEME])


def _line_colors(theme):
    c = theme["colors"]
    return {"line": _rgba(c["ink"], 0.14), "line_soft": _rgba(c["ink"], 0.08),
            "card": _rgba(c["ink"], 0.05)}


# ── 当前主题的便捷导出（build_video.py 等旧引用无需改）───────────────────
_T = get_theme()
COLORS = _T["colors"]
_L = _line_colors(_T)
LINE, LINE_SOFT, CARD = _L["line"], _L["line_soft"], _L["card"]
FONT_STACK = _T["fonts"]["subtitle"]["stack"]
FONT = {"title": {"family": _T["fonts"]["title"]["stack"], "weight": _T["fonts"]["title"]["weight"]},
        "body": {"family": _T["fonts"]["subtitle"]["stack"], "weight": _T["fonts"]["subtitle"]["weight"]}}


def css_vars(theme=None):
    """build_video 内联 :root 用；未指定用当前主题。骨架主题拒绝渲染。"""
    t = get_theme(theme) if isinstance(theme, str) else (theme or _T)
    if t.get("status") == "skeleton":
        raise ValueError("主题 %s 为骨架（缺 %s），不可渲染；补齐令牌后再切换"
                         % (t["name"], ", ".join(t["missing"])))
    c = t["colors"]
    lc = _line_colors(t)
    sub = t["fonts"]["subtitle"]["stack"]
    return (
        "--ground:%s;--ink:%s;--accent:%s;--muted:%s;--up:%s;--down:%s;"
        "--line:%s;--line-soft:%s;--card:%s;--font:%s"
        % (c["ground"], c["ink"], c["accent"], c["muted"],
           SEMANTIC["up"], SEMANTIC["down"],
           lc["line"], lc["line_soft"], lc["card"], sub)
    )
