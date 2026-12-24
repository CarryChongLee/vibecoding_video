# -*- coding: utf-8 -*-
"""align_srt.py 契约测试：帧号数学 / 三项强校验 / 坏 SRT 硬闸。"""
import json
import sys

import pytest

import align_srt
from conftest import write_spoken_script

FPS = 30


def _cues(n, step_ms=1000, start_ms=0, overlap=False):
    """构造 n 句 SRT cue；overlap=True 时让 cue 时间轴互相重叠。"""
    out = []
    for i in range(n):
        s = start_ms + i * step_ms
        e = s + step_ms
        if overlap and i > 0:
            s = start_ms + i * step_ms - step_ms // 2  # 与前一句重叠半个 step
        out.append((s, e, "第%d句" % (i + 1)))
    return out


# ── 正常路径：帧号数学 ────────────────────────────────────────────────
def test_normal_align_frame_math(make_episode):
    # Arrange
    cues = [(0, 1000, "第一句"), (1000, 2000, "第二句"), (2000, 3000, "第三句")]
    ep, script = make_episode(cues, ["第一句", "第二句", "第三句"], 3000)

    # Act
    contract = align_srt.build(ep, script_path=script)

    # Assert
    assert contract["status"] == "aligned", contract.get("error")
    assert contract["checks"]["passed"] is True
    assert contract["checks"]["sentenceCountMatch"] is True
    assert contract["checks"]["zeroOverlap"] is True
    assert contract["checks"]["durationDiffMs"] == 0
    sents = contract["sentences"]
    for i, s in enumerate(sents):
        assert s["toFrame"] == round(s["endMs"] / 1000.0 * FPS), "toFrame 必须由 endMs 量化"
        assert s["fromFrame"] == (0 if i == 0 else sents[i - 1]["toFrame"]), "前句 toFrame = 后句 fromFrame"
    assert [s["toFrame"] for s in sents] == [30, 60, 90]
    assert [s["fromFrame"] for s in sents] == [0, 30, 60]


def test_gap_between_srt_cues_belongs_to_previous_sentence(make_episode):
    """句间静音空隙帧归前一句：帧区间必须零空隙。"""
    cues = [(0, 1000, "A"), (1500, 2500, "B"), (3000, 4000, "C")]
    ep, script = make_episode(cues, ["A", "B", "C"], 4000)
    contract = align_srt.build(ep, script_path=script)
    sents = contract["sentences"]
    assert [s["toFrame"] for s in sents] == [30, 75, 120]
    assert [s["fromFrame"] for s in sents] == [0, 30, 75]
    assert all(sents[i]["toFrame"] == sents[i + 1]["fromFrame"] for i in range(2))


# ── 坏 SRT：三项强校验必须拦住 ───────────────────────────────────────
def test_bad_sentence_count_is_placeholder(make_episode):
    cues = [(0, 1000, "A"), (1000, 2000, "B"), (2000, 3000, "C")]
    ep, _ = make_episode(cues, ["A", "B", "C"], 3000)
    short = write_spoken_script(ep / "assets" / "script_short.md", ["A", "B"])

    contract = align_srt.build(ep, script_path=short)
    assert contract["status"] == "placeholder"
    assert contract["checks"]["sentenceCountMatch"] is False
    assert contract["checks"]["passed"] is False
    assert "已对齐" not in json.dumps(contract, ensure_ascii=False)


def test_bad_duration_diff_is_placeholder(make_episode):
    cues = [(0, 1000, "A"), (1000, 2000, "B"), (2000, 3000, "C")]
    ep, script = make_episode(cues, ["A", "B", "C"], 4000)  # wav 4000ms vs SRT 3000ms

    contract = align_srt.build(ep, script_path=script)
    assert contract["status"] == "placeholder"
    assert contract["checks"]["durationDiffMs"] == 1000
    assert contract["checks"]["durationDiffMs"] >= contract["checks"]["durationDiffLimitMs"]
    assert "已对齐" not in json.dumps(contract, ensure_ascii=False)


def test_overlapping_srt_cues_must_be_rejected(make_episode):
    """P0-8 / CODEBUDDY 工作流：坏 SRT（句间重叠）必须拦住，不得写 aligned。

    输入 cue 时间轴重叠（A 0-2000 / B 1000-3000 / C 2000-3000），稿句数一致、
    wav 时长与末句一致。若实现仅检查『输出帧相邻』（构造上恒真），
    则此坏 SRT 会被误判为 aligned —— 这是硬闸实效性缺陷。
    """
    cues = [(0, 2000, "A"), (1000, 3000, "B"), (2000, 3000, "C")]
    ep, script = make_episode(cues, ["A", "B", "C"], 3000)

    contract = align_srt.build(ep, script_path=script)
    assert contract["status"] == "placeholder", (
        "重叠 SRT 被判为 aligned：zeroOverlap 判据恒真，未校验原始 cue 时间轴单调性；"
        "contract=%s" % json.dumps(contract["checks"], ensure_ascii=False)
    )


# ── BUG-01 回归：SRT cue 时间轴单调性 + 50ms 容差边界 ────────────────
def _overlap_cues(overlap_ms):
    """构造 3 句 cue，唯一重叠发生在 cue1.end=1000 与 cue2.start=1000-overlap_ms。"""
    return [
        (0, 1000, "A"),
        (1000 - overlap_ms, 2000, "B"),
        (2000, 3000, "C"),
    ]


@pytest.mark.parametrize("overlap_ms, expected_status, expected_monotonic", [
    (0, "aligned", True),       # 正好首尾相接，零重叠
    (40, "aligned", True),      # 略小于 50ms 容差：放行
    (50, "aligned", True),      # 恰好等于容差（<= 语义）：放行
    (60, "placeholder", False),  # 略大于 50ms 容差：拦住
    (1000, "placeholder", False),  # 原第1轮重叠用例：拦住
])
def test_cue_timeline_monotonic_tolerance_boundary(
        make_episode, overlap_ms, expected_status, expected_monotonic):
    """硬闸必须按 CUE_OVERLAP_TOLERANCE_MS 精确判定，不得被容差放宽到放过真实重叠。"""
    ep, script = make_episode(_overlap_cues(overlap_ms), ["A", "B", "C"], 3000)
    contract = align_srt.build(ep, script_path=script)
    checks = contract["checks"]
    assert contract["status"] == expected_status, (
        "overlap=%dms 应判 %s，实得 %s；checks=%s"
        % (overlap_ms, expected_status, contract["status"], checks))
    assert checks["cueTimelineMonotonic"] is expected_monotonic
    assert checks["cueOverlapMs"] == overlap_ms
    assert checks["cueOverlapToleranceMs"] == align_srt.CUE_OVERLAP_TOLERANCE_MS
    assert checks["frameAdjacent"] is True, "输出帧相邻由构造保证，应恒真"


def test_normal_gap_keeps_zero_cue_overlap(make_episode):
    """正常句间空隙：cueOverlapMs=0、单调性通过、空隙帧归前句不变。"""
    cues = [(0, 1000, "A"), (1500, 2500, "B"), (3000, 4000, "C")]
    ep, script = make_episode(cues, ["A", "B", "C"], 4000)
    contract = align_srt.build(ep, script_path=script)
    assert contract["status"] == "aligned"
    assert contract["checks"]["cueOverlapMs"] == 0
    assert contract["checks"]["cueTimelineMonotonic"] is True
    sents = contract["sentences"]
    assert [s["toFrame"] for s in sents] == [30, 75, 120]
    assert [s["fromFrame"] for s in sents] == [0, 30, 75]


# ── CLI：退出码 + 产物不得出现「已对齐」 ──────────────────────────────
def test_cli_bad_srt_exit_code_and_no_aligned_word(make_episode, monkeypatch):
    cues = [(0, 1000, "A"), (1000, 2000, "B")]
    ep, script = make_episode(cues, ["A", "B"], 3000)  # 时长差 1000ms -> 失败
    monkeypatch.setattr(align_srt.paths, "episode_script", lambda d: script)
    monkeypatch.setattr(sys, "argv", ["align_srt.py", str(ep)])

    rc = align_srt.main()
    assert rc != 0, "坏 SRT 必须非 0 退出"
    text = (ep / "data" / "align.json").read_text(encoding="utf-8")
    assert "已对齐" not in text
    assert json.loads(text)["status"] == "placeholder"


def test_cli_missing_wav_writes_placeholder_and_exit2(make_episode, monkeypatch):
    cues = [(0, 1000, "A")]
    ep, script = make_episode(cues, ["A"], 1000)
    (ep / "assets" / "voice.wav").unlink()
    monkeypatch.setattr(align_srt.paths, "episode_script", lambda d: script)
    monkeypatch.setattr(sys, "argv", ["align_srt.py", str(ep)])

    rc = align_srt.main()
    assert rc == 2
    data = json.loads((ep / "data" / "align.json").read_text(encoding="utf-8"))
    assert data["status"] == "placeholder"
    assert data["checks"]["passed"] is False
