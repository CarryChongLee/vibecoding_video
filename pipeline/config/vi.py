# -*- coding: utf-8 -*-
"""【vi.py】频道 VI 主题库：9 套可渲染 + 1 套骨架（来源：VI 手册 2026-12-18 版 + v2 手册 s09 原文）。

主题库并存、按频道选用（同一频道同时只生效一套）：
  ready（可渲染）
    amber      基础 · 琥珀黄   黑底米白 + 琥珀黄，思源黑体（现役默认）
    ink_gold   A · 墨金        墨绿黑 + 暖纸白 + 古金，思源宋体
    paper      B · 纸笺        宣纸 + 浓墨 + 朱砂，马善政楷书
    terminal   C · 终端        夜黑 + 冷白 + 薄荷霓虹，思源黑体 + JetBrains Mono
  ready（D/E/F/H/I 按 v2 手册 s09 原文补齐色值、字体、面积比）
    newspaper  D · 报刊 / minimal E · 极简白 / warm F · 暖光手账
    film       H · 胶片 / manifesto I · 宣言
  skeleton（不可渲染）
    aurora     G · 极光（缺次要色 + 青/紫双强调未裁决）

切换：环境变量 VI_THEME=<key>；未识别或骨架 key 回落 amber 并告警。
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
    # ── 以下 6 套为评审报告提到的风格卡骨架：只记录报告原文给出的信息，
    #    缺失项一律写"待补"，不推测色值/字号；status=skeleton 不可直接渲染。 ──
    "newspaper": {
        "mark": "D", "name": "报刊", "en": "The Daily Press",
        "desc": "报头双线 + 衬线粗标（纸78/墨18/红4）。适配时评、深度报道、观点输出。",
        "colors": {"ground": "#FBF9F3", "ink": "#141210", "accent": "#D7261E",
                   "muted": "#6E6A63"},
        "fonts": {"title": {"stack": FONT_STACK_SERIF, "weight": 900, "label": "思源宋体 900"},
                  "subtitle": {"stack": FONT_STACK_SANS, "weight": 700, "label": "思源黑体 700"},
                  "label": {"stack": FONT_STACK_MONO, "weight": 700, "label": "等宽页码"}},
        "rules": {"ratio": "纸 78% · 墨 18% · 红 4%",
                  "subtitle_bar": "通用字幕（64px/700，下三分之一）",
                  "keyword": "印泥红 #D7261E", "corner_tag": "A1·深度 版位 + 等宽页码",
                  "logo": "通用标志：三条横杠 + 字标；最小 24px，距边 ≥64px",
                  "cover": "报头双线 + 印泥红头条标，主体进 3:4",
                  "type": "标题 思源宋体900 / 字幕 思源黑体700 / 页码 等宽",
                  "forbid": "慎用 颜值、轻娱乐、生活类",
                  "motion": "报纸翻页 0.3s 硬切",
                  "fit": "时评、行业观察、深度解读",
                  "memory": "报头双线 + 印泥红头条标 + 宋体粗标",
                  "review": "评审建议降级封面；用户决定保留可渲染"},
        "missing": [],
    },
    "minimal": {
        "mark": "E", "name": "极简白", "en": "Minimal White",
        "desc": "大留白 + 超大字号 + 克莱因蓝（白82/墨15/蓝3）。适配设计、审美、职场、品牌。",
        "colors": {"ground": "#FFFFFF", "ink": "#101010", "accent": "#1B4DFF",
                   "muted": "#9A9A9A"},
        "fonts": {"title": {"stack": FONT_STACK_SANS, "weight": 900, "label": "思源黑体 900（字距 -2%）"},
                  "subtitle": {"stack": FONT_STACK_SANS, "weight": 500, "label": "思源黑体 500"}},
        "rules": {"ratio": "白 82% · 墨 15% · 蓝 3%",
                  "subtitle_bar": "通用字幕（64px/700，下三分之一）",
                  "keyword": "克莱因蓝 #1B4DFF", "corner_tag": "01 — EFFICIENCY 等宽小标",
                  "logo": "通用标志：三条横杠 + 字标；最小 24px，距边 ≥64px",
                  "cover": "超大字号 + 巨大留白 + 单点蓝",
                  "type": "标题 思源黑体900（字距 -2%）/ 字幕 思源黑体500",
                  "forbid": "慎用 信息密度极高、多图多表",
                  "motion": "淡入 + 位移 8px",
                  "fit": "设计、审美、职场、品牌、观点密度不高",
                  "memory": "超大字号 + 巨大空 + 一点克莱因蓝",
                  "review": "评审建议淘汰；用户决定保留可渲染"},
        "missing": [],
    },
    "warm": {
        "mark": "F", "name": "暖光手账", "en": "Warm Journal",
        "desc": "奶油底 + 圆角便签 + 手写批注（奶油76/可可18/橙6）。适配育儿、美食、情感、生活记录。",
        "colors": {"ground": "#FFF6EC", "ink": "#33241C", "accent": "#F26B38",
                   "muted": "#A08C7C"},
        "fonts": {"title": {"stack": FONT_STACK_SANS, "weight": 900, "label": "思源黑体 900"},
                  "subtitle": {"stack": FONT_STACK_SANS, "weight": 700, "label": "思源黑体 700"},
                  "label": {"stack": FONT_STACK_HAND, "weight": 400, "label": "马善政毛笔（批注）"}},
        "rules": {"ratio": "奶油 76% · 可可 18% · 橙 6%（超通用 ≤5% 上限，启用时须压到 5% 内）",
                  "subtitle_bar": "圆角胶囊字幕（通用半径 6–8px）",
                  "keyword": "暖橙 #F26B38", "corner_tag": "第 37 篇",
                  "logo": "通用标志：三条横杠 + 字标；最小 24px，距边 ≥64px",
                  "cover": "奶油圆角卡 + 手写批注",
                  "type": "标题 思源黑体900 / 批注 马善政毛笔 / 字幕 思源黑体700",
                  "forbid": "慎用 硬核数据、严肃财经、需权威感题材",
                  "motion": "便签弹入轻微过冲 4px，手写字逐笔出现",
                  "fit": "育儿、美食、情感、日常生活、陪伴型口播",
                  "memory": "奶油便签 + 手写批注 + 圆角胶囊字幕",
                  "review": "评审建议淘汰（6% 超标）；用户决定保留可渲染"},
        "missing": [],
    },
    "aurora": {
        "mark": "G", "name": "极光", "en": "Aurora",
        "status": "skeleton", "renderable": False,
        "desc": "深空底 + 渐变光斑 + 玻璃卡（夜84/字12/渐变4）。适配 AI、数码、未来概念。",
        "colors": {"ground": "#0A0A18", "ink": "#F2F2FA", "accent": "#7CF7E0",
                   "muted": "待补（原文未给次要色）"},
        "fonts": {"title": {"stack": FONT_STACK_SANS, "weight": 900, "label": "思源黑体 900（渐变填充）"},
                  "subtitle": {"stack": FONT_STACK_SANS, "weight": 500, "label": "思源黑体 500"}},
        "rules": {"ratio": "夜 84% · 字 12% · 渐变 4%",
                  "subtitle_bar": "通用字幕（64px/700，下三分之一）",
                  "keyword": "极光青 #7CF7E0（主强调）；星紫 #A26BFF 为渐变副色——双强调待裁决",
                  "corner_tag": "FUTURE / IN PROGRESS ▍ 等宽小标",
                  "logo": "通用标志：三条横杠 + 字标；最小 24px，距边 ≥64px",
                  "cover": "渐变光斑 + 玻璃卡",
                  "type": "标题 思源黑体900（渐变填充）/ 字幕 思源黑体500",
                  "forbid": "双强调色与『唯一强调色』铁律冲突；慎用严肃财经、历史",
                  "motion": "光斑 12s 循环 + 玻璃卡上浮 6px",
                  "fit": "AI、数码、未来概念、产品发布",
                  "memory": "渐变光斑 + 玻璃卡 + 等宽小标",
                  "review": "评审建议淘汰；缺次要色 + 双强调，保留骨架"},
        "missing": ["muted 次要色", "accent 单值裁决（青 vs 紫）"],
    },
    "film": {
        "mark": "H", "name": "胶片 FILM 35MM", "en": "Film 35MM",
        "desc": "齿孔 + 时间码 + 暖调颗粒（暗80/暖字16/橙4）。适配旅行、纪实、生活 vlog。",
        "colors": {"ground": "#17120D", "ink": "#F0E4CE", "accent": "#E8873A",
                   "muted": "#9C8A72"},
        "fonts": {"title": {"stack": FONT_STACK_SERIF, "weight": 900, "label": "思源宋体 900"},
                  "subtitle": {"stack": FONT_STACK_SANS, "weight": 700, "label": "思源黑体 700"},
                  "label": {"stack": FONT_STACK_MONO, "weight": 700, "label": "等宽时间码"}},
        "rules": {"ratio": "暗 80% · 暖字 16% · 橙 4%",
                  "subtitle_bar": "通用字幕（64px/700，下三分之一）",
                  "keyword": "灯橙 #E8873A", "corner_tag": "00:00:08 / 35MM 等宽时间码",
                  "logo": "通用标志：三条横杠 + 字标；最小 24px，距边 ≥64px",
                  "cover": "齿孔 + 时间码 + 暖调颗粒",
                  "type": "标题 思源宋体900 / 字幕 思源黑体700 / 时间码 等宽",
                  "forbid": "慎用 数据密集、需精确图表的干货",
                  "motion": "轻微手持抖动 + 胶片划过转场 0.2s",
                  "fit": "旅行、纪实、vlog、有真实场景素材",
                  "memory": "齿孔 + 时间码 + 暖调颗粒 + 宋体标题",
                  "review": "评审建议淘汰；用户决定保留可渲染"},
        "missing": [],
    },
    "manifesto": {
        "mark": "I", "name": "宣言", "en": "Bold Manifesto",
        "desc": "超大斜体 -6° + 红色硬边块（黑78/白18/红4）。适配观点、情绪、励志、辩论型口播。",
        "colors": {"ground": "#0F0F0F", "ink": "#F5F1EA", "accent": "#FF3B1F",
                   "muted": "#8C8C8C"},
        "fonts": {"title": {"stack": FONT_STACK_SANS, "weight": 900, "label": "思源黑体 900（倾斜 -6°）"},
                  "subtitle": {"stack": FONT_STACK_SANS, "weight": 700, "label": "思源黑体 700"}},
        "rules": {"ratio": "黑 78% · 白 18% · 红 4%",
                  "subtitle_bar": "通用字幕（64px/700，下三分之一）",
                  "keyword": "信号红 #FF3B1F", "corner_tag": "NO.037 / 宣言、EP.037",
                  "logo": "通用标志：三条横杠 + 字标；最小 24px，距边 ≥64px",
                  "cover": "超大斜体 -6° + 红色硬边块",
                  "type": "标题 思源黑体900 倾斜 -6° / 字幕 思源黑体700",
                  "forbid": "慎用需严谨可信的专业领域；2 帧白闪每期 ≤2 次",
                  "motion": "硬切 + 2 帧白闪（每期最多 2 次）",
                  "fit": "观点输出、情绪共鸣、励志、辩论型口播",
                  "memory": "倾斜超大标题 + 红色硬边块",
                  "review": "评审建议淘汰；用户决定保留可渲染"},
        "missing": [],
    },
}

ORDER = ["amber", "ink_gold", "paper", "terminal",
         "newspaper", "minimal", "warm", "aurora", "film", "manifesto"]
DEFAULT_THEME = "amber"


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
TYPE = {"display": 112, "h1": 84, "h2": 64, "lead": 52,
        "body": 40, "caption": 30, "micro": 24}
LEADING = {"display": 1.12, "h1": 1.18, "h2": 1.25, "lead": 1.45,
           "body": 1.5, "caption": 1.4, "micro": 1.4}
SPACE = {"xs": 8, "sm": 16, "md": 24, "lg": 32, "xl": 48, "xxl": 64, "xxxl": 96}
RADIUS = {"sm": 8, "md": 16, "lg": 24, "pill": 999}
MOTION = {"fade_ms": 180, "card_in_ms": 240, "ease": "power2.out", "cut": "hard"}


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
