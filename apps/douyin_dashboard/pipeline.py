"""【pipeline.py】抖音作品数据分析看板 · 数据管道
读全部快照 → 按口径取分析值 → 关联 manifest → 算派生指标/基线/失败标签 → 输出 latest.json

设计约束（来自需求规格，改动前请先读）：
  · 只分析「公开」且「视频」作品；自见（含 2024 老内容）、图文一律排除。
  · 成熟期 N 可配置；页面上必须能看出当前用的是测试口径还是正式口径。
  · 基线严禁用该作品发布之后的作品数据（防前视偏差）。
  · 作品级只有「粉丝增量」，没有取关；取关只在账号级（account_daily.csv）。
  · 缺字段一律 null，不猜；判断类标签（hook_type/cta_type/topic/title.style）不从规则推断。
  · 样本不足时明确标注，不渲染空白图表（页面侧负责，这里负责给出 sample_status）。

用法：
  python pipeline.py                  # 用 CONFIG 里的 N
  python pipeline.py --n-days 7       # 临时切正式口径
  python pipeline.py --n-days 3 --out out/latest_test.json
"""
import argparse
import csv
import glob
import json
import os
import re
import statistics
import sys
from datetime import datetime, timedelta

# analytics 过滤的唯一判定入口（见 analytics_gate.py）。不要在本文件里手写
# m.get("analytics", True) is False —— 过滤必须发生在进入任何统计之前，
# 判定口径只保留一份。
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from douyin_dashboard.analytics_gate import is_analytics_enabled

ROOT = os.path.dirname(os.path.abspath(__file__))                    # douyin_dashboard/
WORKSPACE = os.path.dirname(ROOT)                                    # D:/今日头条
# 额外扫描根：HyperFrames 视频工作台（D:/hyperframes）产出的看板原生 manifest。
# 该仓库在 build 阶段自动生成 <project_id>.manifest.json，字段与口径与本目录的 manifest 一致，
# 因此可以直接被扫到、参与归因分组。路径可用环境变量 HF_WORKSPACE_ROOTS 覆盖（分号分隔）。
EXTRA_WORKSPACES = [p for p in os.environ.get(
    "HF_WORKSPACE_ROOTS", r"D:\hyperframes").split(";") if p.strip()]
SNAP_DIR = os.path.join(ROOT, "data", "douyin")
DETAIL_DIR = os.path.join(SNAP_DIR, "detail")
WORK_ID_MAP = os.path.join(ROOT, "data", "work_id_map.csv")
DATA_DIR = os.path.join(ROOT, "data")
ACCOUNT_CSV = os.path.join(DATA_DIR, "account_daily.csv")
TITLE_MAP = os.path.join(DATA_DIR, "title_map.csv")
EVENTS_CSV = os.path.join(DATA_DIR, "events.csv")
FETCH_LOG = os.path.join(DATA_DIR, "fetch_log.csv")

# ============ 配置区（页面顶部配置区读的是这份，改这里即可）============
CONFIG = {
    # 成熟期：发布后第 N 天及之后、距第 N 天最近的那份快照，作为该作品的分析值
    "n_days": 7,            # 正式口径（默认）。页面上可手动切到 3 做代码验证
    "n_days_formal": 7,     # 正式口径基准值（用来判断当前是否为测试口径）
    "n_days_test": 3,       # 页面手动开关的测试口径
    "maturity_slack_days": 7,   # 快照距第 N 天超过 N+slack → 标注精度不足

    # 基线
    "baseline_window": 20,  # 取发布前最近 20 条已成熟公开作品
    "baseline_min": 5,      # 少于 5 条 → 「基线不足」，不做失败诊断
    # 基线只取同体裁桶的作品：5min+ 的那条不进 1-3min 作品的基线
    "baseline_same_genre": True,

    # 失败诊断阈值（页面配置区可改）
    "fail_distribution_ratio": 0.5,   # 相对播放量 < 0.5 → 没被分发
    "fail_retention_ratio": 0.8,      # 相对 5 秒完播率 < 0.8 → 进来就走
    "fail_jump_ratio": 1.3,           # 2 秒跳出率 > 基线 × 1.3 → 进来就走
    "fail_follow_ratio": 0.5,         # 相对每千播放涨粉 < 0.5 → 看了不转化

    # 派生指标的最小分母：低于这个数不计算，标「样本不足」
    "min_home_views_for_conv": 20,

    # 分组对比：backfilled（事后补建 manifest）默认不进
    "include_backfilled_in_groups": False,

    # 样本门槛：分组对比/好坏对比/失败分布/A-B 页开不开
    "group_unlock_min": 20,
}

METRIC_KEYS = ["播放量", "粉丝增量", "点赞", "评论", "分享", "收藏",
               "主页访问量", "完播率", "5s完播率", "2秒跳出率", "平均播放时长", "封面点击率"]
NUM_FIELDS = {"播放量", "粉丝增量", "点赞", "评论", "分享", "收藏", "主页访问量", "平均播放时长"}

GENRE_BUCKETS = [("1min-视频", 0, 60), ("1-3min视频", 60, 180),
                 ("3-5min视频", 180, 300), ("5min+视频", 300, 10 ** 6)]


# ---------------- 通用小工具 ----------------
def jload(p, default=None):
    if not os.path.exists(p):
        return default
    with open(p, encoding="utf-8") as f:
        return json.load(f)


def to_num(v):
    if v is None:
        return None
    s = str(v).strip().replace(",", "")
    if s in ("", "-", "--", "None", "nan"):
        return None
    try:
        return float(s)
    except ValueError:
        return None


def rnd(v, n=4):
    return None if v is None else round(v, n)


def median(vals):
    vals = [v for v in vals if v is not None]
    return statistics.median(vals) if vals else None


def ratio(a, b):
    """a / b，任一为空或 b<=0 时返回 None（不编数）。"""
    if a is None or b is None or b <= 0:
        return None
    return a / b


def parse_dt(s):
    s = (s or "").strip()
    for fmt in ("%Y-%m-%d %H:%M:%S", "%Y-%m-%d %H:%M", "%Y-%m-%d", "%Y%m%d"):
        try:
            return datetime.strptime(s, fmt)
        except ValueError:
            pass
    return None


def genre_bucket_ok(genre, duration_sec):
    """体裁桶与 manifest 时长是否一致；任一缺失返回 None（无法判断，不当作不符）。"""
    if not genre or duration_sec is None:
        return None
    for name, lo, hi in GENRE_BUCKETS:
        if name == genre:
            return lo <= duration_sec < hi
    return None


# ---------------- 1. 读快照 ----------------
def load_snapshots():
    """返回 {作品key: [每次快照的记录, ...]}，按抓取日期升序。
    作品key = 发布时间（精确到分钟）。抖音导出没有作品ID，只能用发布时间做主键。"""
    files = sorted(glob.glob(os.path.join(SNAP_DIR, "snapshot_*.csv")))
    works = {}
    for p in files:
        with open(p, encoding="utf-8-sig") as f:
            for row in csv.DictReader(f):
                pub = (row.get("发布时间") or "").strip()[:16]
                if not pub:
                    continue
                rec = {"snapshot_date": (row.get("抓取日期") or "").strip(), "source": row.get("来源")}
                for k in METRIC_KEYS:
                    rec[k] = to_num(row.get(k))
                rec["状态"] = (row.get("状态") or "").strip()
                rec["体裁"] = (row.get("体裁") or "").strip()
                rec["作品标题"] = (row.get("作品标题") or "").strip()
                works.setdefault(pub, []).append(rec)
    for k in works:
        works[k].sort(key=lambda r: r["snapshot_date"])
    return works, [os.path.basename(p) for p in files]


def is_public_video(rec):
    """只留公开视频。自见（含 2024 老内容）与图文一律排除——
    注意：自见作品播放量为 0 但粉丝增量可能非 0，不能按播放量判，必须按状态字段判。"""
    return rec["状态"] == "公开" and "视频" in (rec["体裁"] or "")


# ---------------- 2. 取分析值 ----------------
def pick_analysis_value(series, pub_dt, cfg):
    """按成熟期口径取分析值。
    规则：在「抓取日期 >= 发布日 + N 天」的快照里，取距第 N 天最近的一份。
    没有这样的快照 → 未成熟，用最新一份并标记。
    比较一律按「日期」而非「时刻」：快照只记到日，按时刻比会平白少算一天。"""
    n = cfg["n_days"]
    target = (pub_dt + timedelta(days=n)).date()
    candidates = []
    for r in series:
        sd = parse_dt(r["snapshot_date"])
        if not sd:
            continue
        candidates.append((sd, r))
    if not candidates:
        return None, None, "无有效快照"

    mature = [(sd, r) for sd, r in candidates if sd.date() >= target]
    if mature:
        sd, rec = min(mature, key=lambda x: abs((x[0].date() - target).days))
        gap = (sd.date() - target).days
        precision = "ok" if gap <= cfg["maturity_slack_days"] else "low"
        return rec, sd, precision
    sd, rec = max(candidates, key=lambda x: x[0])
    return rec, sd, "immature"


# ---------------- 3. manifest 关联 ----------------
def scan_manifests():
    """扫全部工作区的 manifest。

    analytics 过滤在这里做（进入任何统计、分组、基线计算之前）：
      manifest.analytics 明确为 false 的不纳入统计；
      缺省视为纳入（.get 默认 True），老 manifest 与云端收编的 manifest 不受影响。
      判定口径见 analytics_gate.is_analytics_enabled，全项目只有这一份。
    """
    out = []
    for workspace in [WORKSPACE] + EXTRA_WORKSPACES:
        if not os.path.isdir(workspace):
            continue
        for root, dirs, files in os.walk(workspace):
            dirs[:] = [d for d in dirs if d not in {".workbuddy", "node_modules", "render", "__pycache__", ".obsidian"}]
            for fn in files:
                if fn.endswith(".manifest.json"):
                    p = os.path.join(root, fn)
                    m = jload(p)
                    if m:
                        if not is_analytics_enabled(m):
                            continue
                        m["_path"] = p.replace("\\", "/")
                        out.append(m)
    return out


def load_title_map():
    """人工对应表：发布时间 -> video_id。"""
    mp = {}
    if not os.path.exists(TITLE_MAP):
        return mp
    with open(TITLE_MAP, encoding="utf-8-sig") as f:
        for row in csv.DictReader(f):
            pub = (row.get("发布时间") or "").strip()[:16]
            vid = (row.get("video_id") or "").strip()
            if pub and vid:
                mp[pub] = vid
    return mp


def link_works(works, manifests, title_map, cfg):
    """关联规则（按顺序）：
      a. manifest.published_at 精确匹配（精确到分钟）
      b. 发布日期 + 体裁桶与 duration_sec 一致；同日多条按发布先后与 manifest 生成顺序对应
      c. title_map.csv 人工指定
    匹配不上时区分两类：
      · 待人工对应：有 manifest 但没匹配上（可修）
      · 无生产清单：工作区根本没有 manifest（永久不可分析，填 title_map 也没用）
    """
    by_pub_at = {}
    for m in manifests:
        pa = (m.get("published_at") or "").strip()[:16]
        if pa:
            by_pub_at.setdefault(pa, []).append(m)

    linked = {}      # pub -> manifest
    method = {}      # pub -> 关联方式
    used = set()     # 已被认领的 manifest video_id

    # a. published_at 精确匹配
    for pub in works:
        for m in by_pub_at.get(pub, []):
            vid = m.get("video_id")
            if vid in used:
                continue
            ok = genre_bucket_ok(works[pub][-1]["体裁"], m.get("duration_sec"))
            if ok is False:
                continue  # 体裁桶明显不符，不硬关联
            linked[pub] = m
            method[pub] = "published_at"
            used.add(vid)
            break

    # b. 发布日期 + 体裁桶
    for pub in sorted(works):
        if pub in linked:
            continue
        pub_dt = parse_dt(pub)
        if not pub_dt:
            continue
        genre = works[pub][-1]["体裁"]
        cands = []
        for m in manifests:
            if m.get("video_id") in used:
                continue
            created = parse_dt((m.get("created_at") or "")[:16])
            if not created or created.date() != pub_dt.date():
                continue
            if genre_bucket_ok(genre, m.get("duration_sec")) is False:
                continue
            cands.append(m)
        if not cands:
            continue
        # 同日多条：发布先后 ↔ manifest 生成顺序
        same_day = sorted([p for p in works if p[:10] == pub[:10]])
        cands.sort(key=lambda m: (m.get("created_at") or ""))
        idx = same_day.index(pub)
        pick = cands[idx] if idx < len(cands) else cands[0]
        if len(cands) > 1 and len(same_day) != len(cands):
            # 数量对不上就不硬凑，留给人工
            continue
        linked[pub] = pick
        method[pub] = "date+genre"
        used.add(pick.get("video_id"))

    # c. 人工指定
    for pub, vid in title_map.items():
        if pub in linked or pub not in works:
            continue
        m = next((x for x in manifests if x.get("video_id") == vid), None)
        if m:
            linked[pub] = m
            method[pub] = "title_map"
            used.add(vid)

    # 分类清单
    pending = []     # 有 manifest 但没匹配上
    no_manifest = []  # 根本没有 manifest
    for pub in sorted(works):
        if pub in linked:
            continue
        pub_dt = parse_dt(pub)
        genre = works[pub][-1]["体裁"]
        near = [m for m in manifests
                if m.get("video_id") not in used
                and (parse_dt((m.get("created_at") or "")[:16]) or datetime(1970, 1, 1)).date() ==
                    (pub_dt.date() if pub_dt else datetime(1970, 1, 1).date())]
        rec = {"publish_time": pub, "genre": genre,
               "title": works[pub][-1]["作品标题"][:60],
               "play": works[pub][-1]["播放量"]}
        if near:
            rec["candidate_video_ids"] = [m.get("video_id") for m in near]
            rec["reason"] = "同日有 manifest，但体裁桶或数量对不上"
            pending.append(rec)
        else:
            rec["reason"] = "工作区无对应项目目录 / manifest"
            no_manifest.append(rec)
    return linked, method, pending, no_manifest


# ---------------- 4. 派生指标 ----------------
def derive(rec, cfg):
    pv = rec.get("播放量")
    f = rec.get("粉丝增量")
    home = rec.get("主页访问量")
    inter = sum(v for v in (rec.get("点赞"), rec.get("评论"),
                            rec.get("分享"), rec.get("收藏")) if v is not None) or None
    if all(rec.get(k) is None for k in ("点赞", "评论", "分享", "收藏")):
        inter = None
    d = {
        "play": pv,
        "fans": f,
        # 作品级只有「粉丝增量」，没有取关/净增 → 明确叫「作品归因粉丝增量」
        "fans_per_1k": rnd(f / pv * 1000, 3) if (f is not None and pv) else None,
        "interactions": inter,
        "interaction_rate": rnd(ratio(inter, pv), 6),
        "home_views": home,
        "home_view_rate": rnd(ratio(home, pv), 6),
        # 分母太小算出来的转化率全是噪声，低于阈值不计算
        "home_conv_rate": (rnd(ratio(f, home), 4)
                           if (home is not None and home >= cfg["min_home_views_for_conv"]) else None),
        "home_conv_note": ("样本不足" if (home is not None and home < cfg["min_home_views_for_conv"])
                           else (None if home is not None else "缺数据")),
        "finish_rate": rec.get("完播率"),
        "finish_5s": rec.get("5s完播率"),
        "jump_2s": rec.get("2秒跳出率"),
        "avg_play_sec": rec.get("平均播放时长"),
        "cover_ctr": rec.get("封面点击率"),
    }
    return d


# ---------------- 4b. 详情页数据（留存曲线 / 流量来源 / 弹幕）----------------
# 注意：这些都是「发布后」数据，只用于单条复盘，绝不进入基线、失败诊断或任何预测特征。
# 流量来源中文名只对页面上真出现过的那几个 key 做映射，其余保留 key 原文，不猜。
PLAY_SOURCE_LABEL = {
    "homepage_hot": "推荐页",
    "homepage": "个人主页",
    "message": "消息页",
    "other": "其他",
}


def load_id_map_by_pub():
    """抖音作品ID映射。键统一截到「精确到分钟」，与快照主键对齐。"""
    out = {}
    if not os.path.exists(WORK_ID_MAP):
        return out
    with open(WORK_ID_MAP, encoding="utf-8-sig") as f:
        for r in csv.DictReader(f):
            pub = (r.get("发布时间") or "").strip()[:16]
            wid = (r.get("作品ID") or "").strip()
            if pub and wid.isdigit():
                out[pub] = wid
    return out


def parse_mmss(k):
    """'01:23' / '00:00' → 秒；'3' / '9'（弹幕的秒数）→ 秒。"""
    s = str(k or "").strip()
    if ":" in s:
        parts = s.split(":")
        try:
            if len(parts) == 2:
                return int(parts[0]) * 60 + int(parts[1])
            if len(parts) == 3:
                return int(parts[0]) * 3600 + int(parts[1]) * 60 + int(parts[2])
        except ValueError:
            return None
        return None
    try:
        return int(float(s))
    except (TypeError, ValueError):
        return None


def load_detail(work_id, n_days):
    """取该作品已抓到的详情页数据。优先「满 N 天」那份，没有再退到别天龄。"""
    if not work_id:
        return None
    files = glob.glob(os.path.join(DETAIL_DIR, f"{work_id}_*.json"))
    if not files:
        return None
    cands = []
    for p in files:
        try:
            d = jload(p)
        except (json.JSONDecodeError, OSError):
            continue
        if d:
            cands.append((d.get("age_target"), p, d))
    if not cands:
        return None
    pick = next((c for c in cands if c[0] == n_days), None) or min(cands, key=lambda c: c[0] or 99)
    _, path, d = pick

    raw = d.get("raw") or {}
    trend = ((raw.get("retain") or {}).get("analysis_trend") or {})
    cur = trend.get("current_item") or []
    sim = trend.get("similar_author") or []

    def to_points(arr):
        out = []
        for x in arr:
            sec = parse_mmss(x.get("key"))
            v = x.get("value")
            if sec is None or v is None:
                continue
            out.append({"sec": sec, "v": rnd(float(v), 4)})
        out.sort(key=lambda z: z["sec"])
        return out

    ps_raw = (raw.get("play_source") or {}).get("play_source") or []
    sources = []
    for x in ps_raw:
        k = x.get("key")
        if x.get("value") is None:
            continue
        sources.append({
            "key": k,
            "label": PLAY_SOURCE_LABEL.get(k),
            "value": rnd(float(x.get("value")) * 100, 2),      # 转成百分比
            "hist_diff": (rnd(float(x["history_difference"]) * 100, 2)
                          if x.get("history_difference") is not None else None),
        })
    sources.sort(key=lambda z: -(z["value"] or 0))

    bullet = (raw.get("bullet") or {})
    return {
        "file": os.path.basename(path),
        "age_target": d.get("age_target"),
        "age_actual": d.get("age_actual"),
        "captured_at": d.get("captured_at"),
        "duration_text": d.get("duration_text"),
        "retention": to_points(cur),
        "retention_similar": to_points(sim),
        "play_source": sources,
        "bullet": to_points(bullet.get("current_item") or []),
        "bullet_similar": to_points(bullet.get("similar_author") or []),
        "has_metrics_trend": bool(raw.get("metrics_trend")),
        "page_text_audience": ((d.get("page_text") or {}).get("audience") or "")[:600],
        "note": ("留存曲线是 2 秒粒度、同类创作者对比来自平台。"
                 "这些是发布后数据，只用于单条复盘，不进入基线或任何预测特征。"),
    }


# ---------------- 5. 基线 ----------------
def build_baselines(items, cfg):
    """items 需已按发布时间升序。每条作品的基线 = 它之前、已成熟、公开、**同体裁桶**的
    最近 N 条作品各指标中位数。

    · 不同体裁的完播率/跳出率不可比，所以 5min+ 的作品不进 1-3min 作品的基线。
    · 中位数为 0 的指标，相对值留空并标「基线为0」——不改成均值来凑数。
    """
    key_metrics = ["play", "fans_per_1k", "interaction_rate", "home_view_rate",
                   "finish_rate", "finish_5s", "jump_2s", "avg_play_sec", "fans"]
    pool = []
    for it in items:
        prior_all = [p for p in pool if p["mature"]]
        if cfg.get("baseline_same_genre", True):
            prior = [p for p in prior_all if p.get("genre") == it.get("genre")]
        else:
            prior = prior_all
        dropped_genre = len(prior_all) - len(prior)
        prior = prior[-cfg["baseline_window"]:]

        base = {k: median([p["m"][k] for p in prior]) for k in key_metrics}
        it["baseline"] = {k: rnd(v, 6) for k, v in base.items()}
        it["baseline_n"] = len(prior)
        it["baseline_genre"] = it.get("genre")
        it["baseline_dropped_other_genre"] = dropped_genre
        it["baseline_status"] = ("基线不足" if len(prior) < cfg["baseline_min"] else "ok")

        # 相对指标 = 该作品 / 基线；基线缺失或为 0 时留空并说明，不除零、不编数
        it["rel"] = {}
        it["rel_notes"] = {}
        for k in key_metrics:
            b = base[k]
            if b is None:
                it["rel"][k] = None
                it["rel_notes"][k] = "基线缺失"
            elif b == 0:
                it["rel"][k] = None
                it["rel_notes"][k] = "基线为0"
            else:
                it["rel"][k] = rnd(ratio(it["m"][k], b), 4)
        pool.append(it)
    return items


# ---------------- 6. 失败诊断 ----------------
def diagnose(it, events_by_pub, cfg):
    """只保留三类 + 正常。命中第一条即停。
    文案层面一律说「线索」，不说「原因」。"""
    if it["baseline_status"] != "ok":
        return None, "基线不足，不做诊断"
    if it["publish_time"] in events_by_pub:
        return "非内容因素", "作品在事件日志中，不参与失败原因统计"

    rel = it["rel"]
    r_play = rel.get("play")
    r_5s = rel.get("finish_5s")
    r_fin = rel.get("finish_rate")
    jump = it["m"].get("jump_2s")
    base_jump = it["baseline"].get("jump_2s")
    r_follow = rel.get("fans_per_1k")

    if r_play is not None and r_play < cfg["fail_distribution_ratio"]:
        return "没被分发", f"相对播放量 {r_play:.2f} < {cfg['fail_distribution_ratio']}"

    if r_5s is not None and base_jump:
        if r_5s < cfg["fail_retention_ratio"]:
            return "进来就走", f"相对5秒完播率 {r_5s:.2f} < {cfg['fail_retention_ratio']}"
        if jump is not None and jump > base_jump * cfg["fail_jump_ratio"]:
            return "进来就走", f"2秒跳出率 {jump:.3f} > 基线×{cfg['fail_jump_ratio']}"
    elif r_fin is not None and r_fin < cfg["fail_retention_ratio"]:
        return "进来就走", f"相对完播率 {r_fin:.2f} < {cfg['fail_retention_ratio']}（缺5秒完播率/2秒跳出率）"

    if r_play is not None and r_play >= cfg["fail_distribution_ratio"]:
        if r_follow is not None and r_follow < cfg["fail_follow_ratio"]:
            return "看了不转化", f"相对每千播放涨粉 {r_follow:.2f} < {cfg['fail_follow_ratio']}"

    return "表现正常或优秀", "以上均未命中"


# ---------------- 7. 账号级 ----------------
def load_account_daily():
    if not os.path.exists(ACCOUNT_CSV):
        return []
    out = []
    with open(ACCOUNT_CSV, encoding="utf-8-sig") as f:
        for row in csv.DictReader(f):
            d = (row.get("日期") or "").strip()
            if not d or d.startswith("#"):
                continue
            out.append({
                "date": d,
                "total_fans": to_num(row.get("总粉丝量")),
                "net": to_num(row.get("粉丝净增")),
                "gained": to_num(row.get("吸粉量")),
                "lost": to_num(row.get("脱粉量")),
                "returning": to_num(row.get("回访粉丝量")),
            })
    out.sort(key=lambda r: r["date"])
    return out


def caliber_check(items, account, cfg):
    """口径校验：作品「粉丝增量」之和 vs 账号同期「吸粉量」/「净增」。
    结论用来判定这列是毛涨粉还是净增，以及作品可归因比例。
    注意：作品值是累计归因（跨天），不能按单日对齐，只能按区间合计对比。"""
    if not account:
        return {"status": "缺账号级数据", "note": "data/account_daily.csv 为空，无法校验"}
    a0, a1 = account[0]["date"], account[-1]["date"]
    span = [r for r in account]
    sum_gained = sum(r["gained"] or 0 for r in span)
    sum_lost = sum(r["lost"] or 0 for r in span)
    sum_net = sum(r["net"] or 0 for r in span)

    # 只取发布时间落在账号数据覆盖区间内的作品
    in_span = [it for it in items if a0 <= it["publish_time"][:10] <= a1]
    sum_work = sum(it["m"]["fans"] or 0 for it in in_span)

    return {
        "status": "ok",
        "account_range": [a0, a1],
        "account_gained": sum_gained,
        "account_lost": sum_lost,
        "account_net": sum_net,
        "work_sum": sum_work,
        "work_count": len(in_span),
        "attributable_ratio_vs_gained": rnd(sum_work / sum_gained, 4) if sum_gained else None,
        "attributable_ratio_vs_net": rnd(sum_work / sum_net, 4) if sum_net else None,
        "verdict": ("作品「粉丝增量」≈ 毛涨粉（吸粉量）口径，不是净增"
                    if sum_net and sum_work >= sum_net else "无法判定"),
        "note": ("作品级涨粉是累计归因值（可跨多天），不能按单日与账号日增对齐，"
                 "只能按区间合计对比。区间外作品不计入。"),
        "excluded_count": len(items) - len(in_span),
    }


# ---------------- 8. 事件与日志 ----------------
def load_events():
    if not os.path.exists(EVENTS_CSV):
        return []
    out = []
    with open(EVENTS_CSV, encoding="utf-8-sig") as f:
        for row in csv.DictReader(f):
            d = (row.get("日期") or "").strip()
            if not d or d.startswith("#"):
                continue
            out.append({"date": d, "event": (row.get("事件") or "").strip(),
                        "work": (row.get("涉及作品发布时间") or "").strip()[:16],
                        "note": (row.get("备注") or "").strip()})
    return out


def load_fetch_log():
    if not os.path.exists(FETCH_LOG):
        return []
    out = []
    with open(FETCH_LOG, encoding="utf-8-sig") as f:
        for row in csv.DictReader(f):
            out.append({"time": row.get("时间"), "status": row.get("状态"),
                        "count": to_num(row.get("抓到作品数")),
                        "elapsed": to_num(row.get("耗时秒")),
                        "error": (row.get("错误信息") or "").strip()})
    return out


# ---------------- 口播稿标注队列 ----------------
# labels_source 词表（与 scripts/make_labels_review.py 同口径，判定只此一份）：
#   none     = 判断类标签从没写过（人工从未介入）            -> 进队列，优先级 0
#   write    = 机器已写入、待人工复核（factory 产出）        -> 进队列，优先级 1
#   original = 写稿阶段人工填的原值                          -> 不复核
#   hindsight= 事后人工补标                                  -> 不复核
LABEL_KEYS = ("hook_type", "cta_type", "topic", "title_style")
LABEL_NEED_PRIORITY = {"none": 0, "write": 1}


def build_labels(manifests, linked=None):
    """输出待人工标注/复核的口播稿队列。只含稿件内容，不含任何播放/涨粉数据。

    linked：只保留已关联到公开作品的 manifest（link_works 的返回值）。
    EXTRA_WORKSPACES 里没对应作品的孤儿 manifest（如 hyperframes 侧）不进队列，
    避免把看板里根本不参与分析的项目混进标注待办。
    """
    allowed = None
    if linked is not None:
        allowed = {m.get("video_id") for m in linked.values() if m}
    out = []
    for m in manifests:
        if allowed is not None and m.get("video_id") not in allowed:
            continue
        ls = m.get("labels_source") or {}
        need = [k for k in LABEL_KEYS if ls.get(k) in LABEL_NEED_PRIORITY]
        if not need:
            continue
        st = m.get("structure") or {}
        out.append({
            "video_id": m.get("video_id"),
            "published_at": m.get("published_at") or m.get("created_at"),
            "duration_sec": m.get("duration_sec"),
            "published_title": m.get("published_title"),
            "hook_text": st.get("hook_text") or "",
            "full_text": (m.get("script") or {}).get("full_text") or "",
            "need": need,
            "need_sources": sorted({ls[k] for k in need}),
            "priority": min(LABEL_NEED_PRIORITY[ls[k]] for k in need),
        })
    out.sort(key=lambda x: (x["priority"], x.get("published_at") or ""))
    return out


# ---------------- 主流程 ----------------
def build(cfg):
    works, snap_files = load_snapshots()
    manifests = scan_manifests()
    title_map = load_title_map()
    events = load_events()
    events_by_pub = {e["work"] for e in events if e["work"]}
    account = load_account_daily()

    latest_snap = max((parse_dt(w[0]["snapshot_date"]) for w in works.values()
                       if w and w[0]["snapshot_date"]), default=None)

    items = []
    excluded = {"自见": 0, "图文": 0}
    pv_works = {}   # 只装「公开视频」，后续关联与清单都在这个子集里算
    for pub, series in works.items():
        last = series[-1]
        if last["状态"] != "公开":
            excluded["自见"] += 1
            continue
        if "视频" not in (last["体裁"] or ""):
            excluded["图文"] += 1
            continue
        pv_works[pub] = series
        pub_dt = parse_dt(pub)
        if not pub_dt:
            continue
        rec, snap_dt, precision = pick_analysis_value(series, pub_dt, cfg)
        if rec is None:
            continue
        mature = precision in ("ok", "low")
        it = {
            "publish_time": pub,
            "publish_date": pub[:10],
            "title": last["作品标题"],
            "genre": last["体裁"],
            "status": last["状态"],
            "mature": mature,
            "maturity_precision": precision,
            # 天数按「日期」相减：快照只记到日，按时刻算会得出负数或半天
            "age_days": ((latest_snap.date() - pub_dt.date()).days if latest_snap else None),
            "analysis_snapshot": snap_dt.strftime("%Y-%m-%d") if snap_dt else None,
            "m": derive(rec, cfg),
            "series": [{"date": r["snapshot_date"], "play": r["播放量"], "fans": r["粉丝增量"]}
                       for r in series],
        }
        items.append(it)

    items.sort(key=lambda x: x["publish_time"])

    linked, method, pending, no_manifest = link_works(pv_works, manifests, title_map, cfg)
    id_map = load_id_map_by_pub()
    for it in items:
        m = linked.get(it["publish_time"])
        it["link_status"] = ("linked" if m else
                             ("pending_manual" if any(p["publish_time"] == it["publish_time"] for p in pending)
                              else "no_manifest"))
        it["link_method"] = method.get(it["publish_time"])
        it["video_id"] = m.get("video_id") if m else None
        it["backfilled"] = bool(m.get("backfilled")) if m else None
        if m:
            it["manifest"] = {
                "video_id": m.get("video_id"),
                "duration_sec": m.get("duration_sec"),
                "template_version": m.get("template_version"),
                "style_version": (m.get("visual") or {}).get("style_version"),
                "visual_style": (m.get("visual") or {}).get("style"),
                "cuts_per_min": (m.get("visual") or {}).get("cuts_per_min"),
                "screen_text_density": (m.get("visual") or {}).get("screen_text_density"),
                "voice": m.get("voice"),
                "structure": m.get("structure"),
                "topic": m.get("topic"),
                "title": m.get("title"),
                "published_title": m.get("published_title"),
                "labels_source": m.get("labels_source"),
                "backfilled": m.get("backfilled"),
                "experiment": m.get("experiment"),
                "lineage": m.get("lineage"),
                "sentences": (m.get("script") or {}).get("sentences") or [],
                "scenes": (m.get("visual") or {}).get("scenes") or [],
                "total_chars": (m.get("script") or {}).get("total_chars"),
                # 云电脑收编的旧版 manifest：字段口径与 v3 不完全一致（无 role / 无文字密度 / 无写稿标签）
                "adopted_from_schema": m.get("_adopted_from_schema"),
                "origin_file": m.get("_origin_file"),
            }
        else:
            it["manifest"] = None

        # 来源：本机项目目录产出的 manifest = pipeline；云电脑收编的旧版 = pipeline·云端；其余 = 未知
        if it["link_status"] == "linked" and (it["manifest"] or {}).get("adopted_from_schema"):
            it["source"] = "pipeline·云端"
        elif it["link_status"] == "linked":
            it["source"] = "pipeline"
        else:
            it["source"] = "未知"
        # video_id 是生产清单号（如 20261211-01）；work_id 是抖音作品ID（纯数字，只在详情页URL里）
        it["work_id"] = id_map.get(it["publish_time"])
        it["detail"] = load_detail(it["work_id"], cfg["n_days"])

    build_baselines(items, cfg)

    for it in items:
        if it["mature"]:
            label, why = diagnose(it, events_by_pub, cfg)
        else:
            label, why = None, "数据未成熟"
        it["fail_label"] = label
        it["fail_reason"] = why

    # ---- 漏斗（三条并列，不是串联）----
    funnel = build_funnel(items, cfg)

    # ---- 分组对比派生（页面暂不渲染，先算好）----
    groups = build_groups(items, cfg)

    # ---- 汇总 ----
    mature_items = [it for it in items if it["mature"]]
    linked_mature = [it for it in mature_items if it["link_status"] == "linked"]

    # 未来 7 天内将满 N 天的作品
    upcoming = []
    if latest_snap:
        for it in items:
            if it["mature"]:
                continue
            due = parse_dt(it["publish_time"]) + timedelta(days=cfg["n_days"])
            days_left = (due - latest_snap).days
            if 0 <= days_left <= 7:
                upcoming.append({"publish_time": it["publish_time"], "mature_on": due.strftime("%Y-%m-%d"),
                                 "days_left": days_left, "title": it["title"][:40]})

    total_play = sum(it["m"]["play"] or 0 for it in items)
    total_fans = sum(it["m"]["fans"] or 0 for it in items)
    per_work = [it["m"]["fans_per_1k"] for it in items if it["m"]["fans_per_1k"] is not None]
    top = max(items, key=lambda x: x["m"]["play"] or 0) if items else None

    latest = {
        "meta": {
            "generated_at": datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
            "n_days": cfg["n_days"],
            "n_days_formal": cfg["n_days_formal"],
            "n_days_test": cfg.get("n_days_test", 3),
            "is_test_caliber": cfg["n_days"] != cfg["n_days_formal"],
            "caliber_banner": (f"测试口径 N={cfg['n_days']} 天，仅用于验证代码，不用于判断"
                               if cfg["n_days"] != cfg["n_days_formal"]
                               else f"正式口径 N={cfg['n_days']} 天"),
            "config": cfg,
            "snapshot_files": snap_files,
            "latest_snapshot": latest_snap.strftime("%Y-%m-%d") if latest_snap else None,
            "days_since_fetch": (datetime.now() - latest_snap).days if latest_snap else None,
            "works_total": len(works),
            "excluded": excluded,
            "analyzable": len(mature_items),
            "analyzable_linked": len(linked_mature),
            "sample_status": ("样本不足" if len(linked_mature) < cfg["group_unlock_min"] else "ok"),
            "group_unlock_min": cfg["group_unlock_min"],
            # 指标叫法：作品级只有「粉丝增量」，是累计归因的毛涨粉，不是净增
            "labels": {
                "fans": "作品归因粉丝增量（累计）",
                "fans_short": "归因粉丝（累计）",
                "fans_note": ("作品级只有「粉丝增量」这一列，它是平台累计归因给该作品的毛涨粉，"
                              "扣除取关只在账号级可见。不同天龄的作品不能直接比，"
                              "必须取同一天龄（第 N 天）的值。"),
            },
            "detail_stats": {
                "works_with_detail": sum(1 for it in items if it.get("detail")),
                "works_missing_id": sum(1 for it in items if not it.get("work_id")),
            },
        },
        "account": {
            "daily": account,
            "caliber": caliber_check(items, account, cfg),
        },
        "overview": {
            "total_play": total_play,
            "total_fans": total_fans,
            "fans_per_1k_aggregate": rnd(total_fans / total_play * 1000, 3) if total_play else None,
            # 北极星默认用分条中位数：汇总值会被单条爆款主导
            "fans_per_1k_median": rnd(median(per_work), 3),
            "aggregate_dominated_by": ({"publish_time": top["publish_time"],
                                        "share_of_fans": rnd((top["m"]["fans"] or 0) / total_fans, 3)}
                                       if top and total_fans else None),
            "works": [{
                "publish_time": it["publish_time"], "title": it["title"][:40],
                "play": it["m"]["play"], "fans": it["m"]["fans"],
                "fans_per_1k": it["m"]["fans_per_1k"],
                "mature": it["mature"], "link_status": it["link_status"],
                "source": it["source"], "genre": it["genre"],
            } for it in items],
        },
        "works": items,
        "funnel": funnel,
        "groups": groups,
        "pending_manual": pending,
        "no_manifest": no_manifest,
        "labels": build_labels(manifests, linked),
        "events": events,
        "fetch_log": load_fetch_log(),
        "upcoming_maturity": upcoming,
    }
    return latest


def build_funnel(items, cfg):
    """播放→互动 / 播放→涨粉 / 播放→主页访问，三条并列。
    观众可以在视频页直接点关注，不经过主页，所以不是串联漏斗。"""
    stages = [
        ("互动", "interaction_rate", "互动率", "播放 → 互动"),
        ("涨粉", "fans_per_1k", "每千播放涨粉（归因粉丝·累计口径）", "播放 → 涨粉"),
        ("主页访问", "home_view_rate", "主页访问率", "播放 → 主页访问"),
    ]
    out = []
    for name, key, label, title in stages:
        rows = []
        for it in items:
            if not it["mature"]:
                continue
            rows.append({
                "publish_time": it["publish_time"],
                "title": it["title"][:30],
                "value": it["m"][key],
                "baseline": it["baseline"].get(key),
                "rel": it["rel"].get(key),
                "rel_note": (it.get("rel_notes") or {}).get(key),
                "low": (it["rel"].get(key) is not None and it["rel"][key] < 0.8),
            })
        vals = [r["value"] for r in rows if r["value"] is not None]
        out.append({
            "stage": name, "title": title, "metric": key, "metric_label": label,
            "rows": rows,
            "median": rnd(median(vals), 6),
            "baseline_median": rnd(median([r["baseline"] for r in rows if r["baseline"] is not None]), 6),
            "sample": len(vals),
            "note": "样本不足，仅列出数值不做判断" if len(vals) < cfg["baseline_min"] else None,
        })
    return out


def build_groups(items, cfg):
    """分组对比 / 好坏对比 / 失败类型分布 / A-B 的派生字段。页面暂不渲染。"""
    usable = [it for it in items
              if it["mature"] and it["link_status"] == "linked"
              and (cfg["include_backfilled_in_groups"] or not it["backfilled"])]

    def q(vals, p):
        vals = sorted(v for v in vals if v is not None)
        if not vals:
            return None
        i = min(len(vals) - 1, int(round(p * (len(vals) - 1))))
        return vals[i]

    plays = [it["m"]["play"] for it in usable]
    best_cut, worst_cut = q(plays, 0.75), q(plays, 0.25)

    by_dim = {}
    for it in usable:
        m = it["manifest"] or {}
        st = m.get("structure") or {}
        vis = m.get("visual") or {}
        # 注意：cuts_per_min / screen_text_density 在 manifest 里挂在 visual 下，不是顶层。
        # 早前这里读顶层，导致这两个分组维度永远是 "None"，分组对比等于没做。
        dims = {
            "hook_type": st.get("hook_type"),
            "cta_type": st.get("cta_type"),
            "topic_label": (m.get("topic") or {}).get("label"),
            "title_style": (m.get("title") or {}).get("style"),
            "title_has_number": (m.get("title") or {}).get("has_number"),
            "cuts_per_min": vis.get("cuts_per_min"),
            "screen_text_density": vis.get("screen_text_density"),
            "duration_sec": m.get("duration_sec"),
        }
        for k, v in dims.items():
            by_dim.setdefault(k, {}).setdefault(str(v), []).append(it["m"]["fans_per_1k"])

    group_stats = {k: {g: {"n": len(v), "fans_per_1k_median": rnd(median(v), 3)}
                       for g, v in groups.items()}
                   for k, groups in by_dim.items()}

    labels = {}
    for it in items:
        if it["mature"]:
            labels[it["fail_label"] or "未诊断"] = labels.get(it["fail_label"] or "未诊断", 0) + 1

    return {
        "usable_n": len(usable),
        "unlocked": len(usable) >= cfg["group_unlock_min"],
        "locked_note": (f"可分析（成熟且已关联）作品 {len(usable)} 条 < {cfg['group_unlock_min']} 条，"
                        "分组对比/好坏对比/失败类型分布/A-B 页暂不开放"),
        "by_dimension": group_stats,
        "best_quartile_cut": best_cut,
        "worst_quartile_cut": worst_cut,
        "best": [{"publish_time": it["publish_time"], "play": it["m"]["play"],
                  "fans_per_1k": it["m"]["fans_per_1k"]}
                 for it in usable if it["m"]["play"] is not None and plays and it["m"]["play"] >= best_cut],
        "worst": [{"publish_time": it["publish_time"], "play": it["m"]["play"],
                   "fans_per_1k": it["m"]["fans_per_1k"]}
                  for it in usable if it["m"]["play"] is not None and plays and it["m"]["play"] <= worst_cut],
        "fail_label_dist": labels,
        "ab_ready": [{"publish_time": it["publish_time"],
                      "experiment": (it["manifest"] or {}).get("experiment")}
                     for it in usable if ((it["manifest"] or {}).get("experiment") or {}).get("experiment_id")],
    }


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--n-days", type=int, default=None)
    ap.add_argument("--out", default=os.path.join(ROOT, "latest.json"))
    ap.add_argument("--include-backfilled", action="store_true")
    ap.add_argument("--emit-both", action="store_true",
                    help="同时输出测试口径（N=n_days_test）的一份，供页面开关切换")
    a = ap.parse_args()

    cfg = dict(CONFIG)
    if a.n_days is not None:
        cfg["n_days"] = a.n_days
    if a.include_backfilled:
        cfg["include_backfilled_in_groups"] = True

    def dump(latest, path):
        os.makedirs(os.path.dirname(os.path.abspath(path)), exist_ok=True)
        with open(path, "w", encoding="utf-8", newline="\n") as f:
            json.dump(latest, f, ensure_ascii=False, indent=1)
        # 同时写一份 .js：index.html 直接用 file:// 打开时 fetch 会被 CORS 拦，
        # 用 <script> 载入这份即可。两份内容完全一致，以 .json 为准。
        with open(os.path.splitext(path)[0] + ".js", "w", encoding="utf-8", newline="\n") as f:
            f.write("window.__LATEST__ = ")
            json.dump(latest, f, ensure_ascii=False)
            f.write(";\n")

    latest = build(cfg)
    dump(latest, a.out)

    # 页面上的 N 开关要切两份，所以两份都在这里生成（不靠页面自己重算）
    if a.emit_both:
        cfg_t = dict(cfg)
        cfg_t["n_days"] = CONFIG.get("n_days_test", 3)
        latest_t = build(cfg_t)
        p_t = os.path.join(os.path.dirname(os.path.abspath(a.out)), "latest_n3.json")
        dump(latest_t, p_t)
        # 变量名要和正式口径区分，否则两份会互相覆盖
        with open(os.path.splitext(p_t)[0] + ".js", "w", encoding="utf-8", newline="\n") as f:
            f.write("window.__LATEST_N3__ = ")
            json.dump(latest_t, f, ensure_ascii=False)
            f.write(";\n")

    m = latest["meta"]
    print(f"[pipeline] N={m['n_days']}（{'测试口径' if m['is_test_caliber'] else '正式口径'}）")
    print(f"  快照 {len(m['snapshot_files'])} 份，最新 {m['latest_snapshot']}，距上次抓取 {m['days_since_fetch']} 天")
    print(f"  作品 {m['works_total']} 条 → 排除自见 {m['excluded']['自见']}、图文 {m['excluded']['图文']}"
          f" → 可分析（成熟）{m['analyzable']} 条，其中已关联 {m['analyzable_linked']} 条")
    print(f"  待人工对应 {len(latest['pending_manual'])} 条，无生产清单 {len(latest['no_manifest'])} 条")
    print(f"  详情页数据 {m['detail_stats']['works_with_detail']} 条，缺作品ID {m['detail_stats']['works_missing_id']} 条")
    if a.emit_both:
        print(f"  另外输出测试口径 N={CONFIG.get('n_days_test',3)} → latest_n3.json")
    print(f"  -> {a.out}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
