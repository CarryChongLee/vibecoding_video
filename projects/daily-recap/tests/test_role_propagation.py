# -*- coding: utf-8 -*-
"""稿 role 贯通性测试：高赞原话卡 / 回执·引用·钩子锚点是否真正到达 props。

ARCHITECTURE §3.3 SentenceFrame.role 与 §3.6 recap.quote 场景要求：
稿中 role=quote/receipt/hook 的句子应一路传到 align.json 与 props.json，
否则高赞原话卡永不渲染、anchors 的 quoteFrame/hookFrame/receiptFrame 恒为 null。
"""
import json

import generate_script as gs

SMOKE = gs.paths.EPISODES / "20261222_recap"


def test_parse_spoken_no_role_marker_does_not_invent_role():
    """无 #role 标记的行不应凭空产生 role 字段（保持旧版极简稿兼容）。

    工程师采用『有 #role 才写 role』的条件设计：既满足 role 贯通（见下条正向测试），
    又让不含标记的历史稿解析结果不带 role 键。本测试锁定该兼容性边界。
    """
    lines = [
        '[随口] (自嘲) "论点。"',
        '[轻吸气] (随意) "我认。"',
        '[随口接] (念出来) "高赞原话"',
    ]
    parsed = gs.parse_spoken("\n".join(lines))
    assert len(parsed) == 3
    assert all("role" not in s for s in parsed), (
        "无 #role 标记的行不应凭空产生 role 字段"
    )


def test_parse_spoken_with_role_marker_carries_role():
    """有 #role 标记的行必须把 role 原样带回（role 贯通的正向契约）。"""
    lines = [
        '[随口] (自嘲) "论点。" #thesis',
        '[轻吸气] (随意) "我认。" #receipt',
        '[随口接] (念出来) "高赞原话" #quote',
    ]
    parsed = gs.parse_spoken("\n".join(lines))
    assert [s.get("role") for s in parsed] == ["thesis", "receipt", "quote"]


def test_smoke_align_roles_are_populated():
    """align.json 的 role 必须来自稿句，不能全空。"""
    align = json.loads((SMOKE / "data" / "align.json").read_text(encoding="utf-8"))
    roles = [s.get("role") for s in align["sentences"]]
    assert any(r == "quote" for r in roles), "高赞原话句应标 role=quote，实际 roles=%s" % roles
    assert any(r == "receipt" for r in roles), "回执句应标 role=receipt"
    assert any(r == "hook" for r in roles), "钩子句应标 role=hook"


def test_smoke_anchors_have_quote_hook_frames():
    anchors = json.loads((SMOKE / "data" / "anchors.json").read_text(encoding="utf-8"))["anchors"]
    assert anchors.get("quoteFrame") is not None, "引用句首帧锚点缺失"
    assert anchors.get("hookFrame") is not None, "钩子句首帧锚点缺失"
    assert anchors.get("receiptFrame") is not None, "回执句首帧锚点缺失"


def test_smoke_props_has_quote_scene():
    """props 必须至少有一个 recap.quote 场景带 quote 字段，才能渲染高赞原话卡。"""
    props = json.loads((SMOKE / "props.json").read_text(encoding="utf-8"))
    quote_scenes = [s for s in props["scenes"] if s.get("quote")]
    assert quote_scenes, (
        "props 无高赞原话卡场景（全部 scene=%s）；"
        "ARCHITECTURE §2.4/§3.6 要求 recap.quote 场景由稿派生"
        % [s.get("type") for s in props["scenes"]]
    )
