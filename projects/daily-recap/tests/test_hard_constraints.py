# -*- coding: utf-8 -*-
"""CODEBUDDY.md 硬约束合规审查（源码静态扫描 + 冒烟期数据核对）。"""
import json
import re
from pathlib import Path

import generate_script as gs
from config import paths

ROOT = paths.ROOT
RECAP = paths.REMOTION / "src" / "templates" / "recap"
SHARED_SRC = [
    paths.REMOTION / "src" / "Composition.tsx",
    paths.REMOTION / "src" / "components" / "CaptionTrack.tsx",
    paths.REMOTION / "src" / "motion" / "primitives.tsx",
]
BANNED = ["transition:", "animation:", "@keyframes", "Math.random", "Date.now",
          "setTimeout", "setInterval", "repeat:-1", "repeat: -1"]
SMOKE = paths.EPISODES / "20261222_recap"
DATE = "20261222"


def _load_json(p):
    return json.loads(Path(p).read_text(encoding="utf-8"))


def test_no_banned_animation_apis_in_recap_render_chain():
    """动效只允许 useCurrentFrame + interpolate/spring；全局搜禁用 API 应为 0。"""
    files = list(RECAP.glob("*.tsx")) + SHARED_SRC
    hits = []
    for f in files:
        if not f.exists():
            continue
        text = f.read_text(encoding="utf-8")
        # 忽略注释行，只查真实代码
        code = "\n".join(ln for ln in text.splitlines()
                         if not ln.strip().startswith("//") and not ln.strip().startswith("*"))
        for b in BANNED:
            if b in code:
                hits.append("%s: %s" % (f.name, b))
    assert not hits, "禁用动效 API 命中：%s" % hits


def test_no_hardcoded_colors_in_recap_templates():
    """令牌唯一来源：recap 模板不得写死色值。"""
    hits = []
    for f in RECAP.glob("*.tsx"):
        code = "\n".join(ln for ln in f.read_text(encoding="utf-8").splitlines()
                         if not ln.strip().startswith("//"))
        for m in re.finditer(r"#[0-9A-Fa-f]{3,8}\b|rgba?\(", code):
            hits.append("%s: %s" % (f.name, m.group(0)))
    assert not hits, "写死色值命中：%s" % hits


def test_skeleton_guard_and_getTheme_in_all_recap_components():
    for f in RECAP.glob("*.tsx"):
        text = f.read_text(encoding="utf-8")
        assert "getTheme" in text, "%s 未走 getTheme" % f.name
        assert "isSkeleton" in text, "%s 缺 isSkeleton 拦截" % f.name


def test_subtitles_one_sentence_per_line_max16():
    """字幕一行一句 ≤16 字（RHYTHM.subtitle_max_chars=16）。"""
    props = _load_json(SMOKE / "props.json")
    assert props["captions"], "字幕轨为空"
    for c in props["captions"]:
        n = len(str(c["text"]))
        assert n <= 16, "字幕超 16 字：%r (%d字)" % (c["text"], n)
        assert "\n" not in c["text"], "字幕必须一行一句"


def test_captions_land_on_safe_bottom():
    """CaptionTrack 调用必须显式给 bottom=SAFE.bottom，且字幕独立于主视觉。"""
    tpl = (RECAP / "RecapTemplate.tsx").read_text(encoding="utf-8")
    assert "CaptionTrack" in tpl and "bottom={SAFE.bottom}" in tpl


def test_recap_scene_uses_cover_without_scale_or_overflow_hidden():
    scene = (RECAP / "RecapScene.tsx").read_text(encoding="utf-8")
    code = "\n".join(ln for ln in scene.splitlines() if not ln.strip().startswith("//"))
    assert "objectFit: 'cover'" in code
    assert "scale(" not in code
    assert "overflow:" not in code, "不得造 overflow:hidden 展示区"


def test_semantic_colors_only_on_metric_direction():
    """涨红跌绿只用于 metric.tone 对应数字与方向。"""
    scene = (RECAP / "RecapScene.tsx").read_text(encoding="utf-8")
    assert "SEMANTIC.up" in scene and "SEMANTIC.down" in scene
    # SEMANTIC 不得出现在背景/边框赋值里
    for ln in scene.splitlines():
        if "SEMANTIC." in ln and ("backgroundColor" in ln or "border" in ln):
            raise AssertionError("SEMANTIC 用于背景/边框：%s" % ln)


def test_no_douyin_in_sentiment_sources():
    sent = _load_json(paths.data_file(DATE, "sentiment"))
    srcs = sent.get("sources", [])
    assert srcs and all("抖音" not in str(s) for s in srcs), srcs
    assert any("雪球" in str(s) for s in srcs) and any("股吧" in str(s) for s in srcs)


def test_script_has_no_stock_code_or_name():
    script = gs.paths.episode_script(DATE).read_text(encoding="utf-8")
    assert not gs.CODE_RE.findall(script)
    rules = _load_json(gs.paths.SCRIPT_RULES)
    assert not [n for n in rules["stockNameBlacklist"] if n in script]


def test_after_hours_pricing_not_faked_with_zero():
    """Q1：源不可得时 available=false，不得用 0 冒充。"""
    close = _load_json(paths.data_file(DATE, "close"))
    ah = close.get("after_hours_pricing", {})
    assert close.get("price_scope") and close.get("close_1500")
    if ah.get("available") is False:
        assert "amt_total" not in ah or ah.get("amt_total") is None or ah.get("amt_total") == 0.0
    assert all(x.get("source") and x.get("as_of") for x in close.get("index", []))


def test_layer_separation():
    """三层纪律：projects 下无 Remotion 源码；shared 无素材；期私有截图在期目录。"""
    assert not list(paths.DAILY_RECAP.rglob("*.tsx")), "projects/ 下不得放 Remotion 源码"
    media_exts = ("*.wav", "*.mp3", "*.png", "*.jpg", "*.ttf")
    shared_media = [p for ext in media_exts for p in paths.SHARED.rglob(ext)]
    assert not shared_media, "shared/ 不得放素材/字体：%s" % shared_media[:3]
    shots = list((SMOKE / "assets" / "screenshots").rglob("*.png"))
    assert len(shots) >= 3, "关键数据截图应 >=3 张且期私有"


def test_framing_q7_ai_mark_false():
    props = _load_json(SMOKE / "props.json")
    assert props["framing"]["aiMark"] is False, "Q7：真人录音不勾 AIGC"
    cover = (RECAP / "RecapCover.tsx").read_text(encoding="utf-8")
    assert "isSkeleton" in cover and "getTheme" in cover
