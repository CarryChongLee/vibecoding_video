# -*- coding: utf-8 -*-
"""build_props.py 契约测试：captions/scenes 切点必须来自 align 句帧号，禁止秒估算。"""
import json
import shutil
from types import SimpleNamespace

import pytest

import build_props

SMOKE = build_props.paths.EPISODES / "20261222_recap"
DATE = "20261222"


@pytest.fixture
def props_fixture(tmp_path, monkeypatch):
    """把冒烟期数据复制到临时目录，并重定向 build_props.paths，避免污染真实期。"""
    ep = tmp_path / "episode"
    (ep / "data").mkdir(parents=True)
    (ep / "assets").mkdir(parents=True)
    for name in ("align.json", "close_%s.json" % DATE, "sentiment_%s.json" % DATE,
                 "broll_%s.json" % DATE):
        shutil.copy(SMOKE / "data" / name, ep / "data" / name)
    shutil.copy(SMOKE / "assets" / ("script_%s.md" % DATE),
                ep / "assets" / ("script_%s.md" % DATE))
    (tmp_path / "project.json").write_text(
        json.dumps({"theme": "amber", "series": "个人炒股日记", "id": "daily-recap"},
                   ensure_ascii=False), encoding="utf-8")

    fake = SimpleNamespace(
        episode_align=lambda d: ep / "data" / "align.json",
        DAILY_RECAP=tmp_path,
        data_file=lambda d, k: ep / "data" / ("%s_%s.json" % (k, d)),
        episode_script=lambda d: ep / "assets" / ("script_%s.md" % d),
        episode_props=lambda d: ep / "props.json",
    )
    monkeypatch.setattr(build_props, "paths", fake)
    return ep


def test_caption_cutpoints_come_from_align_sentence_frames(props_fixture):
    props, _ = build_props.build(props_fixture)
    align = json.loads((props_fixture / "data" / "align.json").read_text(encoding="utf-8"))
    sents = align["sentences"]

    actual = [(c["fromFrame"], c["toFrame"]) for c in props["captions"]]
    expected = [(s["fromFrame"], s["toFrame"]) for s in sents]
    assert actual == expected, "captions 切点必须逐句等于 align 句帧号"

    # 文本也必须逐字来自 align（而非稿的二次改写/估算）
    assert [c["text"] for c in props["captions"]] == [s["text"] for s in sents]


def test_scene_cutpoints_come_from_align_spans(props_fixture):
    props, broll = build_props.build(props_fixture)
    align = json.loads((props_fixture / "data" / "align.json").read_text(encoding="utf-8"))
    sents = align["sentences"]

    assert len(props["scenes"]) == len(align["scenes"])
    for scene, span in zip(props["scenes"], align["scenes"]):
        group = [sents[j] for j in span["sentenceIndices"]]
        assert (scene["fromFrame"], scene["toFrame"]) == (
            group[0]["fromFrame"], group[-1]["toFrame"]), "scene 切点必须取 align 组内句帧号"
        assert scene["id"] == span["id"]

    # broll 清单的句帧号应被 align 场景跨度回填（组首句 fromFrame / 组末句 toFrame）
    for shot, span in zip(broll["shots"], align["scenes"]):
        group = [sents[j] for j in span["sentenceIndices"]]
        assert (shot["fromFrame"], shot["toFrame"]) == (
            group[0]["fromFrame"], group[-1]["toFrame"])


def test_sample_gate_and_align_status(props_fixture):
    props, _ = build_props.build(props_fixture)
    assert props["sample"] == {"enabled": True, "fromFrame": 0, "toFrame": 300}
    assert props["alignStatus"] == "aligned"
    assert props["fps"] == 30 and props["width"] == 1080 and props["height"] == 1920
    assert props["framing"]["aiMark"] is False, "Q7：真人录音不勾 AIGC"


def test_build_props_rejects_placeholder_align(props_fixture):
    align_path = props_fixture / "data" / "align.json"
    data = json.loads(align_path.read_text(encoding="utf-8"))
    data["status"] = "placeholder"
    align_path.write_text(json.dumps(data, ensure_ascii=False), encoding="utf-8")

    with pytest.raises(ValueError, match="未通过强校验"):
        build_props.build(props_fixture)
