"""【backfill_manifest.py】给历史项目补建 manifest 并回写「发布后才知道」的字段。
分工：
  - 技术参数（时长/句子时间轴/镜头/配音/视觉版本/文字密度）由 manifest_build.py 算，本脚本不重算。
  - 本脚本只做两件事：
      1) 调 manifest_build.build() 生成基础 manifest（若不存在）
      2) 用抖音实际发布数据覆盖 published_at / published_title / title.*
         并打上 backfilled=true、labels_source，标明哪些字段是「事后才知道」的。

为什么不推断判断标签：hook_type / cta_type / topic.* / title.style 是写稿阶段的判断，
历史项目当时没写进 meta.json，事后按规则推断等于编造。一律留 null，等人工标注。

用法：
  python pipeline/backfill_manifest.py --project projects/daily-recap/episodes/20261209_breadth --snapshot data/douyin/snapshot_20261211.csv
  python pipeline/backfill_manifest.py --all --snapshot data/douyin/snapshot_20261211.csv --dry
"""
import argparse
import csv
import glob
import json
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import manifest_build as MB

HASHTAG = re.compile(r"#[^\s#]{1,30}")
DIGIT = re.compile(r"\d")
CN_NUM = re.compile(r"[一二三四五六七八九十百千万零两]")
Q_WORDS = ("？", "?", "吗", "呢", "怎么", "为什么", "多少", "是不是", "有没有", "凭什么")

# 已确认的「项目目录 -> 抖音发布时间」对应关系。
# 依据：标题内容与口播稿互证 + 体裁桶一致（见 README「关联与人工确认」）。
# 没有写在这里的项目不会被自动回写发布时间，必须走 title_map.csv 人工确认。
PUBLISHED_AT = {
    "20261209_breadth": "2026-12-09 17:36",
    "20261210_breadth": "2026-12-10 16:16",
    "20261211_breadth": "2026-12-11 16:06",
    # 2026-12-16 补：自制视频四期（依据：标题与口播稿互证 + 发布时间唯一对应快照行）
    "20261212_money_shift": "2026-12-12 17:57",
    "20261213_fomo_anxiety": "2026-12-13 21:06",
    "20261214_up_not_breakeven": "2026-12-14 16:19",
    "20261215_recap": "2026-12-15 16:56",
}


def title_features(t):
    t = t or ""
    return {
        "text": t,
        "chars": len(re.sub(r"\s", "", t)),
        "has_number": bool(DIGIT.search(t) or CN_NUM.search(t)),
        "has_question": any(w in t for w in Q_WORDS),
        "has_hashtag_count": len(HASHTAG.findall(t)),
        # 需要判断的标签：历史项目没有写稿阶段的原始值，不推断
        "style": None,
    }


def load_snapshot(path):
    rows = list(csv.DictReader(open(path, encoding="utf-8-sig")))
    return {r["发布时间"][:16]: r for r in rows}


def find_manifest(proj):
    pj = MB.jload(os.path.join(proj, "project.json"), {}) or {}
    slug = pj.get("slug") or os.path.basename(proj)
    hits = glob.glob(os.path.join(proj, "out", "*.manifest.json"))
    return slug, (hits[0] if hits else None)


def backfill_one(proj, snap, workspace, dry=False, snap_name=None):
    slug = os.path.basename(proj)
    pub_at = PUBLISHED_AT.get(slug)
    if not pub_at:
        return {"slug": slug, "ok": False, "why": "未登记发布时间，需人工确认（title_map.csv）"}

    row = snap.get(pub_at)
    if not row:
        return {"slug": slug, "ok": False, "why": f"快照里找不到发布时间 {pub_at}"}
    if row.get("状态") != "公开":
        return {"slug": slug, "ok": False, "why": f"{pub_at} 状态为「{row.get('状态')}」，非公开作品不回写"}

    slug2, mpath = find_manifest(proj)
    created_now = not mpath
    if created_now:
        if dry:
            return {"slug": slug, "ok": True, "why": "dry：将新建 manifest"}
        out, _ = MB.build(os.path.abspath(proj), os.path.abspath(workspace), False)
        mpath = out

    m = MB.jload(mpath)
    before = {
        "published_title": m.get("published_title"),
        "title": dict(m.get("title") or {}),
        "backfilled": m.get("backfilled"),
    }

    actual_title = (row.get("作品标题") or "").strip()
    m["published_at"] = pub_at + ":00" if len(pub_at) == 16 else pub_at
    m["published_title"] = actual_title
    m["title"] = title_features(actual_title)
    # 标题一律以抖音实际发布为准，与计划标题无关；记下来源，避免以后又拿计划标题当特征
    m["title_source"] = "douyin_actual"

    # backfilled 只标记「manifest 本身是事后补建的」，不标记「标题事后修正」。
    # 两者性质不同：补建的片子连判断标签都没有，修正标题的片子标签是当时写的。
    m["backfilled"] = bool(created_now) or bool(before["backfilled"])

    if m["backfilled"]:
        # 判断类标签的来源：none = 从来没有过；hindsight = 事后人工补
        m["labels_source"] = {
            "hook_type": "none",
            "cta_type": "none",
            "topic": "none",
            "title_style": "none",
            "note": "写稿阶段未落 meta.json，事后不按规则推断；人工标注后改成 hindsight",
        }
    else:
        # 当时就写了标签，只是标题被修正过；标签本身仍有效
        m["labels_source"] = {
            "hook_type": "original",
            "cta_type": "original",
            "topic": "original",
            "title_style": "none",
            "note": "标题已按抖音实际值重算，title.style 需人工重标",
        }
    # 抖音侧可核对的事实值，留着做交叉校验
    m["douyin"] = {
        "publish_time": pub_at,
        "genre": row.get("体裁"),
        "status": row.get("状态"),
        "snapshot": snap_name,
    }

    if dry:
        print(json.dumps({"slug": slug, "before": before,
                          "after": {"published_title": actual_title, "title": m["title"]}},
                         ensure_ascii=False, indent=1))
        return {"slug": slug, "ok": True, "why": "dry"}

    with open(mpath, "w", encoding="utf-8", newline="\n") as f:
        json.dump(m, f, ensure_ascii=False, indent=2)

    invalidated = []
    if before["published_title"] != actual_title:
        invalidated.append("published_title")
    for k, v in m["title"].items():
        if (before["title"] or {}).get(k) != v:
            invalidated.append("title." + k)
    return {"slug": slug, "ok": True, "video_id": m["video_id"], "path": mpath,
            "invalidated": invalidated, "title": actual_title}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--project")
    ap.add_argument("--all", action="store_true")
    ap.add_argument("--snapshot", required=True)
    ap.add_argument("--workspace", default=os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
    ap.add_argument("--dry", action="store_true")
    a = ap.parse_args()

    snap = load_snapshot(a.snapshot)
    snap_name = os.path.basename(a.snapshot)
    if a.all:
        cand = glob.glob(os.path.join(a.workspace, "*"))
        ep_dir = os.path.join(a.workspace, "episodes")
        if os.path.isdir(ep_dir):
            cand += glob.glob(os.path.join(ep_dir, "*"))
        projs = sorted(p for p in cand
                       if os.path.isdir(os.path.join(p, "out"))
                       and os.path.exists(os.path.join(p, "layout.json")))
    else:
        projs = [os.path.abspath(a.project)]

    for p in projs:
        r = backfill_one(p, snap, a.workspace, a.dry, snap_name)
        if r["ok"]:
            print(f"[OK]   {r['slug']:16s} {r.get('video_id','')} -> {r.get('title','')[:34]}")
            if r.get("invalidated"):
                print(f"       失效字段: {', '.join(r['invalidated'])}")
        else:
            print(f"[SKIP] {r['slug']:16s} {r['why']}")


if __name__ == "__main__":
    main()
