# -*- coding: utf-8 -*-
"""频道 VI 设计规范 · 四套主题令牌（来源：短视频频道 VI 手册 2026-12-18 更新版）。

四套并存、按频道选用（后期不同频道各用一套，勿混用）：
  amber    基础 · 琥珀黄   黑底米白 + 琥珀黄，思源黑体（现役默认）
  ink_gold A · 墨金        墨绿黑 + 暖纸白 + 古金，思源宋体（财经杂志式克制质感）
  paper    B · 纸笺        宣纸 + 浓墨 + 朱砂，标题马善政楷书（日记账/手写感）
  terminal C · 终端        夜黑 + 冷白 + 薄荷霓虹，思源黑体 + JetBrains Mono（数据感/科技感）

切换：环境变量 VI_THEME=<key>，或改 DEFAULT_THEME；未识别的 key 回落 amber 并告警。
渲染脚本只读本文件取色/字/规则，不写死。
"""

import os
from urllib.parse import quote  # noqa: F401  (保留给将来的字体/资源 URL 拼接)

CANVAS = {"w": 1080, "h": 1920, "fps": 30}

# ── 安全区（手册 2026-12-18 版：上 160 / 右 150 / 下 400 / 左 60 px）
#    状态=初始值，需真机发测试视频校准后才能去掉 "initial" 标记。
SAFE = {"top": 160, "bottom": 400, "left": 60, "right": 150}
SAFE_STATUS = "initial"
SAFE_NOTE = "初始值，需真机校准（上160 右150 下400 左60，1080×1920 px）"

# A 股语义色：四套主题共用（涨红 / 跌绿），只用于涨跌数字与方向，不参与画面强调。
SEMANTIC = {"up": "#E24B4A", "down": "#3D9B7A"}

# 通用节奏约束（A/B/C 手册明文，amber 沿用）
RHYTHM = {
    "intro_max_s": 1.5,      # 片头 ≤1.5 秒，第一句直接抛钩子
    "sfx_s": 0.5,            # 0.5 秒标志音效（片头或转折）
    "voice": "固定一个声线，不随画面更换",
    "bgm": "低音量氛围类，同一情绪区间",
    "ending": "一句提问 + 关注引导，句式固定",
    "subtitle_max_chars": 16,  # 每屏 ≤16 字，下三分之一
    "keyword_max": 2,          # 关键词每屏 ≤2 个，用强调色
}

FONT_STACK_SANS = ('"Source Han Sans SC","Noto Sans SC","思源黑体",'
                   '"Microsoft YaHei","PingFang SC",sans-serif')
FONT_STACK_SERIF = ('"Source Han Serif SC","Noto Serif SC","思源宋体",'
                    '"Songti SC","SimSun",serif')
FONT_STACK_HAND = ('"Ma Shan Zheng","马善政楷书","STKaiti","KaiTi",serif')
FONT_STACK_MONO = '"JetBrains Mono","Source Code Pro","Consolas",monospace'


def _rgba(hex6, alpha):
    hex6 = hex6.lstrip("#")
    r, g, b = int(hex6[0:2], 16), int(hex6[2:4], 16), int(hex6[4:6], 16)
    return "rgba(%d,%d,%d,%.2f)" % (r, g, b, alpha)


THEMES = {
    # ── 0 基础 · 琥珀黄（现役默认）──────────────────────────────────────
    "amber": {
        "mark": "-",
        "name": "基础 · 琥珀黄",
        "en": "Amber / 基础规范 v1",
        "desc": "黑底米白 + 琥珀黄，思源黑体。快节奏数据解读、通用财经资讯。",
        "colors": {"ground": "#14161A", "ink": "#F4F1EA", "accent": "#FFB400",
                   "muted": "#8A8F98"},
        "fonts": {"title": {"stack": FONT_STACK_SANS, "weight": 900, "label": "思源黑体 Heavy"},
                  "subtitle": {"stack": FONT_STACK_SANS, "weight": 700, "label": "思源黑体 Bold"}},
        "rules": {
            "ratio": "—",
            "subtitle_bar": "顶部 10px 琥珀条；字幕 52 Bold 居中",
            "keyword": "琥珀黄",
            "corner_tag": "—（未定义）",
            "logo": "字标 + 图形符号；缩到 40px 仍可辨认；头像只用图形符号",
            "cover": "大标题 8–12 字，主体放中央 3:4 区",
            "forbid": "新增颜色 · 更换字体 · 移动字幕位置 · 拉伸或换色标志",
        },
    },
    # ── A · 墨金 ────────────────────────────────────────────────────────
    "ink_gold": {
        "mark": "A",
        "name": "墨金",
        "en": "Ink & Gold",
        "desc": "墨绿黑 + 暖纸白 + 古金，思源宋体。财经杂志式的克制与质感：可信、高级、耐看。",
        "colors": {"ground": "#0E1512", "ink": "#E9E2D0", "accent": "#C9A45C",
                   "muted": "#8FA095"},
        "fonts": {"title": {"stack": FONT_STACK_SERIF, "weight": 900, "label": "思源宋体 Black"},
                  "subtitle": {"stack": FONT_STACK_SERIF, "weight": 700, "label": "思源宋体 Bold"}},
        "rules": {
            "ratio": "背景 60% · 文字 30% · 强调 10%；鼠尾草灰只用于次要信息，不计比例",
            "subtitle_bar": "墨绿底条 + 金色下划线",
            "keyword": "古金（每屏 ≤2 个）",
            "corner_tag": "金色细框方标签，左上常驻",
            "logo": "圆环加一点，留白 ≥ 环半径；最小 24px；头像只用图形符号",
            "cover": "大标题 8–12 字，主体放中央 3:4 区",
            "type": "标题 80–96px · 字幕 56–60px（1080 宽）",
            "forbid": "新增颜色 · 更换字体 · 移动字幕位置 · 拉伸或换色标志",
        },
    },
    # ── B · 纸笺 ────────────────────────────────────────────────────────
    "paper": {
        "mark": "B",
        "name": "纸笺",
        "en": "Paper Ledger",
        "desc": "宣纸 + 浓墨 + 朱砂印章，标题马善政楷书。像一本摊开的日记账，手写感、个人叙事。",
        "colors": {"ground": "#F1E8D8", "ink": "#1F1A17", "accent": "#C23B22",
                   "muted": "#6B5F52"},
        "fonts": {"title": {"stack": FONT_STACK_HAND, "weight": 400, "label": "马善政楷书（手写感）"},
                  "subtitle": {"stack": FONT_STACK_SERIF, "weight": 700, "label": "思源宋体 Bold"}},
        "rules": {
            "ratio": "背景 60% · 文字 30% · 强调 10%；茶灰只用于次要信息，不计比例",
            "subtitle_bar": "宣纸底条 + 墨色细边框",
            "keyword": "朱砂（每屏 ≤2 个）",
            "corner_tag": "朱砂实心小标签，左上常驻",
            "logo": "“记”字印章微旋转 -6°，每屏最多一枚；最小 24px；头像只用图形符号",
            "cover": "大标题 8–12 字，主体放中央 3:4 区",
            "type": "标题 80–96px · 字幕 56–60px（1080 宽）",
            "forbid": "新增颜色 · 更换字体 · 移动字幕位置 · 拉伸或换色标志",
        },
    },
    # ── C · 终端 ────────────────────────────────────────────────────────
    "terminal": {
        "mark": "C",
        "name": "终端",
        "en": "Night Terminal",
        "desc": "夜黑 + 冷白 + 薄荷霓虹，思源黑体 + JetBrains Mono 标注。数据感、科技感、一眼抓人。",
        "colors": {"ground": "#0B0E14", "ink": "#E6EAF2", "accent": "#3DF5C8",
                   "muted": "#7C879A"},
        "fonts": {"title": {"stack": FONT_STACK_SANS, "weight": 900, "label": "思源黑体 Black"},
                  "subtitle": {"stack": FONT_STACK_SANS, "weight": 700, "label": "思源黑体 Bold"},
                  "label": {"stack": FONT_STACK_MONO, "weight": 700, "label": "JetBrains Mono"}},
        "rules": {
            "ratio": "背景 60% · 文字 30% · 强调 10%；钢灰只用于次要信息，不计比例",
            "subtitle_bar": "黑色半透明底条 + 荧光左边线",
            "keyword": "薄荷霓虹（每屏 ≤2 个）",
            "corner_tag": "荧光细框等宽字标签，左上常驻",
            "logo": "括号加光标块，留白 ≥ 括号宽度；最小 24px；头像只用图形符号",
            "cover": "大标题 8–12 字，主体放中央 3:4 区",
            "type": "标题 80–96px · 字幕 56–60px（1080 宽）",
            "forbid": "新增颜色 · 更换字体 · 移动字幕位置 · 拉伸或换色标志",
        },
    },
}

ORDER = ["amber", "ink_gold", "paper", "terminal"]
DEFAULT_THEME = "amber"


def active_name():
    n = os.environ.get("VI_THEME", DEFAULT_THEME).strip().lower()
    if n not in THEMES:
        print("[vi] 未知 VI_THEME=%r，回落 %s（可选：%s）" % (n, DEFAULT_THEME, ", ".join(ORDER)))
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
TYPE = {"display": 112, "h1": 84, "h2": 64, "lead": 52,
        "body": 40, "caption": 30, "micro": 24}
LEADING = {"display": 1.12, "h1": 1.18, "h2": 1.25, "lead": 1.45,
           "body": 1.5, "caption": 1.4, "micro": 1.4}
SPACE = {"xs": 8, "sm": 16, "md": 24, "lg": 32, "xl": 48, "xxl": 64, "xxxl": 96}
RADIUS = {"sm": 8, "md": 16, "lg": 24, "pill": 999}
MOTION = {"fade_ms": 180, "card_in_ms": 240, "ease": "power2.out", "cut": "hard"}


def css_vars(theme=None):
    """build_video 内联 :root 用；未指定用当前主题。"""
    t = get_theme(theme) if isinstance(theme, str) else (theme or _T)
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
