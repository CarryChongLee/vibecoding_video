# -*- coding: utf-8 -*-
"""VI 设计令牌：短视频频道《个人炒股日记》可执行规范 v1.1。

来源：
- 基础规范 v1（用户 2026-12-18 选定作为主 VI）：墨黑底 / 米白字 / 琥珀黄唯一强调 / 中灰次要，思源黑体 Heavy/Bold
- A 股语义色（用户 2026-12-18 同意追加）：涨红 / 跌绿，只用于涨跌数字与方向，不参与画面强调
所有渲染脚本（build_video.py / 组件库 docs/vi）从这里取色取字，不再写死色值。
"""

CANVAS = {"w": 1080, "h": 1920, "fps": 30}

COLORS = {
    "ground": "#14161A",  # 墨黑：主背景
    "ink": "#F4F1EA",     # 米白：主文字
    "accent": "#FFB400",  # 琥珀黄：唯一强调色（关键词 / 关键数据 / 强调贴片）
    "muted": "#8A8F98",   # 中灰：次要信息（仅深底）
    "up": "#E24B4A",      # 涨红：语义色，仅涨跌数字与方向
    "down": "#3D9B7A",    # 跌绿：语义色，仅涨跌数字与方向
}
# 派生（不新增品牌色，只是透明度的线/卡片底）
LINE = "rgba(244,241,234,.14)"
LINE_SOFT = "rgba(244,241,234,.08)"
CARD = "rgba(244,241,234,.05)"

FONT_STACK = ('"Source Han Sans SC","Noto Sans SC","思源黑体",'
              '"Microsoft YaHei","PingFang SC",sans-serif')
FONT = {"title": {"family": FONT_STACK, "weight": 900},   # 思源黑体 Heavy
        "body": {"family": FONT_STACK, "weight": 700}}    # 思源黑体 Bold

# 字号（1080 宽画布 px）
TYPE = {"display": 112, "h1": 84, "h2": 64, "lead": 52,
        "body": 40, "caption": 30, "micro": 24}
LEADING = {"display": 1.12, "h1": 1.18, "h2": 1.25, "lead": 1.45,
           "body": 1.5, "caption": 1.4, "micro": 1.4}

SPACE = {"xs": 8, "sm": 16, "md": 24, "lg": 32, "xl": 48, "xxl": 64, "xxxl": 96}
RADIUS = {"sm": 8, "md": 16, "lg": 24, "pill": 999}

# 安全区：抖音竖屏 1080×1920 保守估算（顶部页签 / 底部文案区 / 右侧交互栏）；
# 尚未真机校准——需发一条测试视频后按实际遮挡回填。
SAFE = {"top": 160, "bottom": 380, "left": 60, "right": 60, "right_rail": 140}

MOTION = {"fade_ms": 180, "card_in_ms": 240, "ease": "power2.out", "cut": "hard"}


def css_vars():
    """build_video 内联 :root 用。返回 CSS 变量声明串。"""
    c = COLORS
    return (
        "--ground:%s;--ink:%s;--accent:%s;--muted:%s;--up:%s;--down:%s;"
        "--line:%s;--font:%s"
        % (c["ground"], c["ink"], c["accent"], c["muted"], c["up"], c["down"],
           LINE, FONT_STACK)
    )
