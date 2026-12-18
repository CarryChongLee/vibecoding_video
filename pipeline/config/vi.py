# -*- coding: utf-8 -*-
"""【vi.py】频道 VI 主题库：4 套可渲染 + 6 套骨架（来源：VI 手册 2026-12-18 版 + 评审报告）。

主题库并存、按频道选用（同一频道同时只生效一套）：
  ready（可渲染）
    amber      基础 · 琥珀黄   黑底米白 + 琥珀黄，思源黑体（现役默认）
    ink_gold   A · 墨金        墨绿黑 + 暖纸白 + 古金，思源宋体
    paper      B · 纸笺        宣纸 + 浓墨 + 朱砂，马善政楷书
    terminal   C · 终端        夜黑 + 冷白 + 薄荷霓虹，思源黑体 + JetBrains Mono
  skeleton（骨架，仅记录评审报告原文信息，缺色值/字号标"待补"，不可直接渲染）
    newspaper  D · 报刊 / minimal E · 极简白 / warm F · 暖光
    aurora     G · 极光 / film H · 胶片 / manifesto I · 宣言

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
        "mark": "D", "name": "报刊", "en": "Newspaper",
        "status": "skeleton", "renderable": False,
        "desc": "报头双线 + 衬线粗标（纸78/墨18/红4）。评审结论：降级为封面版式参考，浅底与图表冲突。",
        "colors": {"ground": "待补", "ink": "待补", "accent": "待补", "muted": "待补"},
        "fonts": {"title": {"stack": "待补", "weight": 900, "label": "衬线粗标（未给字体名）"},
                  "subtitle": {"stack": "待补", "weight": 700, "label": "待补"}},
        "rules": {"ratio": "纸 78% · 墨 18% · 红 4%（评审报告口径）",
                  "subtitle_bar": "待补", "keyword": "待补", "corner_tag": "待补",
                  "logo": "A1·深度 版位（未给坐标）", "cover": "报头双线，仅作封面版式参考",
                  "type": "待补", "forbid": "浅底：与 deep-dark 图表冲突，禁用于内页图表帧",
                  "review": "降级为封面版式参考"},
        "missing": ["ground", "ink", "accent", "muted", "字体", "坐标", "字号"],
    },
    "minimal": {
        "mark": "E", "name": "极简白", "en": "Minimal White",
        "status": "skeleton", "renderable": False,
        "desc": "超大字号 + 大留白 + 克莱因蓝。评审结论：淘汰（不适合信息密度高、多图多表）；“超大字号+留白”思路可吸收进标题区规则。",
        "colors": {"ground": "待补（浅底）", "ink": "待补",
                   "accent": "待补（克莱因蓝，报告未给 hex）", "muted": "待补"},
        "fonts": {"title": {"stack": "待补", "weight": 900, "label": "超大字号（未给字体名）"},
                  "subtitle": {"stack": "待补", "weight": 700, "label": "待补"}},
        "rules": {"ratio": "待补", "subtitle_bar": "待补", "keyword": "待补",
                  "corner_tag": "待补", "logo": "待补", "cover": "待补", "type": "待补",
                  "forbid": "慎用于信息密度极高、多图多表", "review": "淘汰；思路可吸收进标题区规则"},
        "missing": ["ground", "ink", "accent", "muted", "字体", "字号", "坐标"],
    },
    "warm": {
        "mark": "F", "name": "暖光", "en": "Warm Light",
        "status": "skeleton", "renderable": False,
        "desc": "奶油便签 + 手写批注 + 圆角胶囊；育儿/美食情感向。评审结论：淘汰（强调色面积 6% 超标）。",
        "colors": {"ground": "待补", "ink": "待补", "accent": "待补", "muted": "待补"},
        "fonts": {"title": {"stack": "待补", "weight": 700, "label": "手写批注（未给字体名）"},
                  "subtitle": {"stack": "待补", "weight": 700, "label": "待补"}},
        "rules": {"ratio": "强调色 6%（报告：超标，>5% 上限）", "subtitle_bar": "待补",
                  "keyword": "待补", "corner_tag": "待补", "logo": "待补", "cover": "待补",
                  "type": "待补", "forbid": "便签弹入过冲 4px / 逐笔出现（无关键帧定义）",
                  "review": "淘汰：情感向，与财经数据频道不符"},
        "missing": ["ground", "ink", "accent", "muted", "字体", "关键帧", "坐标"],
    },
    "aurora": {
        "mark": "G", "name": "极光", "en": "Aurora",
        "status": "skeleton", "renderable": False,
        "desc": "渐变光斑 + 玻璃卡（夜84/字12/渐变4）。评审结论：淘汰——#7CF7E0 与既有 #61DDAA 同类、星紫 #A26BFF 造成双强调、渐变污染图表。",
        "colors": {"ground": "待补（夜色 84%）", "ink": "待补",
                   "accent": "待补（报告给 #7CF7E0；另提星紫 #A26BFF，双强调未裁决）",
                   "muted": "待补"},
        "fonts": {"title": {"stack": "待补", "weight": 900, "label": "渐变填充标题（无色标）"},
                  "subtitle": {"stack": "待补", "weight": 700, "label": "待补"}},
        "rules": {"ratio": "夜 84% · 字 12% · 渐变 4%", "subtitle_bar": "待补",
                  "keyword": "薄荷霓虹 #7CF7E0（与 #61DDAA 冲突）", "corner_tag": "玻璃卡（模糊半径/透明度未给）",
                  "logo": "待补", "cover": "待补", "type": "待补",
                  "forbid": "双强调色；光斑 12s 循环干扰数据读数", "review": "淘汰；未来感由 C 终端承担"},
        "missing": ["ground", "ink", "accent 单值裁决", "渐变色标", "字体", "模糊半径", "坐标"],
    },
    "film": {
        "mark": "H", "name": "胶片", "en": "Film",
        "status": "skeleton", "renderable": False,
        "desc": "齿孔 + 时间码 + 暖调颗粒（暗80/暖字16/橙4）。评审结论：淘汰——颗粒降低图表可读性、暖橙 #E8873A 与 #61DDAA 冲突。",
        "colors": {"ground": "待补（暗调 80%）", "ink": "待补",
                   "accent": "待补（报告提暖橙 #E8873A，未确认角色）", "muted": "待补"},
        "fonts": {"title": {"stack": "待补", "weight": 900, "label": "待补"},
                  "subtitle": {"stack": "待补", "weight": 700, "label": "待补"}},
        "rules": {"ratio": "暗 80% · 暖字 16% · 橙 4%", "subtitle_bar": "待补",
                  "keyword": "暖橙 #E8873A", "corner_tag": "齿孔 + 时间码（00:01:24 / 00:00:08 两种写法并存）",
                  "logo": "待补", "cover": "待补", "type": "待补",
                  "forbid": "慎用数据密集；颗粒强度未给", "review": "淘汰"},
        "missing": ["ground", "ink", "accent", "颗粒强度", "时间码唯一格式", "字体", "坐标"],
    },
    "manifesto": {
        "mark": "I", "name": "宣言", "en": "Manifesto",
        "status": "skeleton", "renderable": False,
        "desc": "超大斜体 -6° + 红色硬边块（黑78/白18/红4）。评审结论：淘汰——情绪向、斜体与结论式标题冲突；#FF3B1F 只能作警示色。",
        "colors": {"ground": "待补", "ink": "待补",
                   "accent": "待补（报告提 #FF3B1F，注明不可作强调）", "muted": "待补"},
        "fonts": {"title": {"stack": "待补", "weight": 900, "label": "超大斜体 -6°（未给字体名）"},
                  "subtitle": {"stack": "待补", "weight": 700, "label": "待补"}},
        "rules": {"ratio": "黑 78% · 白 18% · 红 4%", "subtitle_bar": "待补",
                  "keyword": "#FF3B1F（仅警示）", "corner_tag": "待补", "logo": "待补",
                  "cover": "待补", "type": "待补", "forbid": "2 帧白闪（无实现定义）",
                  "review": "淘汰；硬切与色块思路可吸收进转场"},
        "missing": ["ground", "ink", "accent", "字体", "白闪关键帧", "坐标"],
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
