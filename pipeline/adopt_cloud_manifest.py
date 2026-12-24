"""【adopt_cloud_manifest.py】把云电脑上产出的旧版（v1.0.0）manifest 收编进本工作区。
只做三件事，不重算任何生产字段：
  1) 补齐「发布后才知道」的字段：published_at / published_title / title.*（标题特征按规则算，style 留 null）
  2) 打溯源标记：backfilled=True、labels_source 全 none、_adopted_from_schema / _origin_file / _link_evidence
  3) 落到 cloud_history/<slug>/<video_id>.manifest.json，让 pipeline.scan_manifests 能扫到

为什么不调 manifest_build 重建：云电脑只给了 manifest，没有 project.json / layout.json / subs.json
等源文件，重算等于凭想象补。旧 manifest 里的时长、句子时间轴、镜头、剪辑节奏都是当时真实产出，直接用。

判断类标签（hook_type / cta_type / topic.label / title.style / 句子 role）旧 manifest 本身就没有，
本文一律留 null，不按规则反推。要真值只能在 labels_review.html 里人工标。

用法：
  python pipeline/adopt_cloud_manifest.py --dry     # 只打印，不写盘
  python pipeline/adopt_cloud_manifest.py
"""
import argparse
import csv
import json
import os
import re
import shutil
from datetime import datetime

import sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "config"))
from paths import ROOT, ARCHIVE, APPS
DASH = os.path.join(APPS, "douyin_dashboard")
SNAPSHOT = os.path.join(DASH, "data", "douyin", "snapshot_20261211.csv")
OUT_ROOT = str(ARCHIVE / "cloud_history")

HASHTAG = re.compile(r"#[^\s#]{1,30}")
DIGIT = re.compile(r"\d")
CN_NUM = re.compile(r"[一二三四五六七八九十百千万零两]")
Q_WORDS = ("？", "?", "吗", "呢", "怎么", "为什么", "多少", "是不是", "有没有", "凭什么")

# 云 manifest 文件 → 抖音发布信息。对应关系已用「口播稿内容 + 时长体裁 + created_at 早于发布」三路互证，
# 不是按文件名猜的。要改这里，必须同时改 evidence 字段，留痕。
MAPPING = [
    {
        "src": r"C:\Users\HUAWEI\Downloads\ashare-review.manifest.json",
        "slug": "ashare-review",
        "series_id": "ashare_review",
        "published_at": "2026-12-06 23:31",
        "evidence": "口播稿开头「大盘在涨 / 你的账户却在亏 / 问题出在哪」+ 全篇三组背离/宏观消息面 "
                    "↔ 抖音标题「本周消息面 #周末消息面」；created_at 12-06 22:44 早于发布 23:31；"
                    "时长 314.04s 与快照体裁「5min+视频」一致",
    },
    {
        "src": r"C:\Users\HUAWEI\Downloads\ashare-diary-1207_百分数汉字版.manifest.json",
        "slug": "ashare-diary-1207",
        "series_id": "ashare_diary",
        "published_at": "2026-12-07 21:00",
        "evidence": "口播稿「指数没怎么跌 / 我却高兴不起来」↔ 抖音标题「大盘在涨 你却在亏」；"
                    "created_at 12-07 20:50 早于发布 21:00；时长 92.27s 与「1-3min视频」一致",
    },
    {
        "src": r"C:\Users\HUAWEI\Downloads\ashare-diary-1208_个人日记.manifest.json",
        "slug": "ashare-diary-1208",
        "series_id": "ashare_diary",
        "published_at": "2026-12-08 18:27",
        "evidence": "口播稿「今天这根阳线 / 我越看越不对 / 卖方突然消失了」↔ 抖音标题"
                    "「普涨，但没有量 卖方消失，买方没回」；created_at 12-08 16:38 早于发布 18:27；"
                    "时长 166.95s 与「1-3min视频」一致",
    },
]


def jload(p, default=None):
    if not os.path.exists(p):
        return default
    with open(p, encoding="utf-8") as f:
        return json.load(f)


def title_features(t):
    t = t or ""
    return {
        "text": t,
        "chars": len(re.sub(r"\s", "", t)),
        "has_number": bool(DIGIT.search(t) or CN_NUM.search(t)),
        "has_question": any(w in t for w in Q_WORDS),
        "has_hashtag_count": len(HASHTAG.findall(t)),
        "style": None,          # 判断类标签，旧 manifest 无此值，不推断
    }


def load_snapshot(path):
    rows = list(csv.DictReader(open(path, encoding="utf-8-sig")))
    return {r["发布时间"][:16]: r for r in rows}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--dry", action="store_true")
    args = ap.parse_args()

    snap = load_snapshot(SNAPSHOT)
    now = datetime.now().strftime("%Y-%m-%d %H:%M")
    report = []

    for cfg in MAPPING:
        if not os.path.exists(cfg["src"]):
            report.append((cfg["slug"], "源文件缺失", "-", "-", "-"))
            continue
        m = jload(cfg["src"])
        pub = cfg["published_at"]
        row = snap.get(pub)
        if not row:
            report.append((cfg["slug"], "快照里找不到该发布时间", pub, "-", "-"))
            continue

        real_title = (row.get("作品标题") or "").strip()
        m["_schema_version"] = "3"
        m["_adopted_from_schema"] = "1.0.0"
        m["_adopted_at"] = now
        m["_origin_file"] = cfg["src"].replace("\\", "/")
        m["_project_slug"] = cfg["slug"]
        m["_project_dir"] = None          # 本机没有该项目目录，只有 manifest
        m["_link_evidence"] = cfg["evidence"]
        # analytics：这些是真实发布作品，必须继续纳入看板统计。
        # 云端 manifest 没有 meta.json，缺省也是纳入；这里显式写 True 保持结构一致。
        m["analytics"] = True
        m["published_at"] = pub + ":00"
        m["published_title"] = real_title
        m["title_source"] = "douyin_actual"
        m["title"] = title_features(real_title)
        m["backfilled"] = True
        m["labels_source"] = {
            "hook_type": "none",
            "cta_type": "none",
            "topic": "none",
            "title_style": "none",
            "note": "云电脑 v1.0.0 manifest 无写稿阶段标签，事后不按规则推断；人工标注后改成 hindsight",
        }
        # 旧 topic 是空 dict，补成显式 null，避免下游把 {} 当有效值
        m["topic"] = {"label": None, "source": None, "core_fit": None}
        m["lineage"] = {"series_id": cfg["series_id"], "parent_video_id": None}
        m.setdefault("experiment", None)
        m.setdefault("douyin", {
            "publish_time": pub,
            "genre": (row.get("体裁") or "").strip(),
            "status": (row.get("状态") or "").strip(),
            "snapshot": os.path.basename(SNAPSHOT),
        })

        dst_dir = os.path.join(OUT_ROOT, cfg["slug"])
        dst = os.path.join(dst_dir, f"{m['video_id']}.manifest.json")
        if not args.dry:
            os.makedirs(dst_dir, exist_ok=True)
            with open(dst, "w", encoding="utf-8") as f:
                json.dump(m, f, ensure_ascii=False, indent=2)
        report.append((cfg["slug"], m.get("video_id"), pub, round(float(m.get("duration_sec") or 0), 2),
                       len((m.get("script") or {}).get("sentences") or [])))

    print(f"{'slug':22s} {'video_id':14s} {'published_at':18s} {'dur':>7s} {'sent':>5s}")
    for r in report:
        print(f"{str(r[0]):22s} {str(r[1]):14s} {str(r[2]):18s} {str(r[3]):>7s} {str(r[4]):>5s}")
    print("\n目标目录：", OUT_ROOT, "" if not args.dry else "（dry，未写盘）")


if __name__ == "__main__":
    main()
