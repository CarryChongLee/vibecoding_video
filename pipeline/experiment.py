"""【experiment.py】A/B 实验入口：同一条视频生成 A、B 两个 manifest，并自动校验单变量。
用法：
  python pipeline/experiment.py --project projects/daily-recap/episodes/20261211_breadth \
      --id EXP-20261211-01 --variable title.text \
      --a "12/11 钱在跑，人气没跑：指数全线跌，宽度反创新高" \
      --b "12/11 指数跌了，人气反而涨了：68.7% 的股票还在线上"

只支持「不触发重渲」的元数据变量（标题 / 标签 / 结构标签）。
音色、语速、开场文案、模板这类变量会改时长与字幕时间，两个版本除该变量外不可能一致，
单变量前提直接破产 —— 这种需求要重渲两遍，本入口不做，也不假装能做。
"""
import argparse
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from manifest_build import build, jload  # noqa: E402

# 变量 -> (meta 覆盖, 允许存在差异的 manifest 路径集合)
VARIANTS = {
    "title.text":        (lambda v: {"published_title": v},
                          {"published_title", "title.text", "title.chars",
                           "title.has_number", "title.has_question", "title.has_hashtag_count"}),
    "title.style":       (lambda v: {"title_style": v}, {"title.style"}),
    "topic.label":       (lambda v: {"topic": {"label": v}}, {"topic.label"}),
    "topic.source":      (lambda v: {"topic": {"source": v}}, {"topic.source"}),
    "topic.core_fit":    (lambda v: {"topic": {"core_fit": v}}, {"topic.core_fit"}),
    "structure.hook_type": (lambda v: {"hook_type": v}, {"structure.hook_type"}),
    "structure.cta_type":  (lambda v: {"cta_type": v}, {"structure.cta_type"}),
}

# 身份字段：两版本来就该不同，不算「变量以外的差异」
IDENTITY = {"video_id", "experiment.variant"}


def flatten(obj, pre=""):
    out = {}
    for k, v in obj.items():
        if k.startswith("_") and k != "_schema_version":
            continue
        path = f"{pre}{k}"
        if isinstance(v, dict):
            out.update(flatten(v, path + "."))
        elif isinstance(v, list) and v and all(isinstance(x, dict) for x in v):
            # 逐元素展开，差异能定位到第几句 / 第几场，而不是"整段 sentences 变了"
            for i, x in enumerate(v):
                out.update(flatten(x, f"{path}[{i}]."))
        elif isinstance(v, list):
            out[path] = json.dumps(v, ensure_ascii=False, sort_keys=True)
        else:
            out[path] = v
    return out


def diff_manifests(a, b, allowed):
    fa, fb = flatten(a), flatten(b)
    diffs = []
    for k in sorted(set(fa) | set(fb)):
        if k in IDENTITY or k in allowed:
            continue
        if fa.get(k, "<missing>") != fb.get(k, "<missing>"):
            diffs.append((k, fa.get(k, "<missing>"), fb.get(k, "<missing>")))
    return diffs


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--project", required=True)
    ap.add_argument("--workspace", default=os.path.dirname(HERE))
    ap.add_argument("--id", required=True, help="experiment_id")
    ap.add_argument("--variable", required=True, choices=sorted(VARIANTS))
    ap.add_argument("--a", required=True)
    ap.add_argument("--b", required=True)
    a = ap.parse_args()
    proj = os.path.abspath(a.project)
    ws = os.path.abspath(a.workspace)
    patch_fn, allowed = VARIANTS[a.variable]

    results = {}
    for variant, val in (("A", a.a), ("B", a.b)):
        path, m = build(proj, ws, overrides=patch_fn(val), reuse_id=False,
                        experiment={"experiment_id": a.id, "variant": variant,
                                    "changed_variable": a.variable})
        results[variant] = (path, m)
        print(f"[{variant}] {m['video_id']}  {m['published_title']}")

    diffs = diff_manifests(results["A"][1], results["B"][1], allowed)
    summary = {
        "experiment_id": a.id,
        "changed_variable": a.variable,
        "a": {"video_id": results["A"][1]["video_id"], "value": a.a},
        "b": {"video_id": results["B"][1]["video_id"], "value": a.b},
        "single_variable_check": "pass" if not diffs else "fail",
        "unexpected_diffs": [{"path": k, "A": x, "B": y} for k, x, y in diffs],
        "manifests": [results["A"][0], results["B"][0]],
    }
    out = os.path.join(proj, "out", f"experiment_{a.id}.json")
    with open(out, "w", encoding="utf-8", newline="\n") as f:
        json.dump(summary, f, ensure_ascii=False, indent=2)

    if diffs:
        print(f"\n✗ 单变量校验失败：除 {a.variable} 外还有 {len(diffs)} 处差异")
        for k, x, y in diffs[:20]:
            print(f"   {k}\n     A={x!r}\n     B={y!r}")
        print(f"\n实验记录 -> {out}")
        raise SystemExit(1)
    print(f"\n✓ 单变量校验通过：两版仅 {a.variable} 不同（身份字段 video_id / variant 除外）")
    print(f"实验记录 -> {out}")


if __name__ == "__main__":
    main()
