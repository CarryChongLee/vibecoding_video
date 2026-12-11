"""【fetch_detail.py】作品详情页数据抓取调度

职责：
  决定「该读哪几条」，调用 detail_capture.mjs 真人在页面上打开详情页读取数据，
  落盘为 data/douyin/detail/{作品ID}_{天龄}.json，并维护 data/work_id_map.csv。

规则（来自需求规格，改动前先读）：
  · 每条作品在满 N 天时读一次；最多再在满 14 天时读一次。不重复读。
  · 每次最多读 3 条作品；页面操作间随机 4~10 秒。
  · 只读页面自己加载并返回的数据；不构造请求、不伪造签名。
  · 出现验证码 / 风控 / 登录失效：立即停止并报「需要人工登录」，不重试、不绕过。
  · 读不到或结构变了：记 fetch_log，不写残缺文件。

用法：
  python scripts/fetch_detail.py                # 自动挑最多 3 条
  python scripts/fetch_detail.py --dry          # 只看会读哪几条
  python scripts/fetch_detail.py --work-id 7717235730015178022 --force  # 手动指定
  python scripts/fetch_detail.py --n-days 3     # 临时用测试口径
"""
import argparse
import csv
import glob
import json
import os
import random
import shutil
import subprocess
import sys
import time
from datetime import datetime

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)                       # douyin_dashboard/
WORKSPACE = os.path.dirname(ROOT)
DATA = os.path.join(ROOT, "data")
DETAIL_DIR = os.path.join(DATA, "douyin", "detail")
SNAP_DIR = os.path.join(DATA, "douyin")
WORK_ID_MAP = os.path.join(DATA, "work_id_map.csv")
FETCH_LOG = os.path.join(DATA, "fetch_log.csv")
CAPTURE = os.path.join(HERE, "detail_capture.mjs")

NODE = os.environ.get("NODE_BIN") or r"C:/Users/HUAWEI/.workbuddy/binaries/node/versions/22.23.4-6/node.exe"

DEFAULT_N = 7
LATE_AGE = 14          # 第二次读取的天龄
MAX_PER_RUN = 3
GAP = (4, 10)          # 页面操作间随机间隔（秒）

ID_MAP_HEADER = ["发布时间", "标题前12字", "作品ID", "取得时间", "取得方式"]


# ---------------- 基础 ----------------
def to_num(v):
    s = str(v or "").strip().replace(",", "")
    if s in ("", "-", "--"):
        return None
    try:
        return float(s)
    except ValueError:
        return None


def parse_dt(s):
    s = (s or "").strip()
    for fmt in ("%Y-%m-%d %H:%M:%S", "%Y-%m-%d %H:%M", "%Y-%m-%d"):
        try:
            return datetime.strptime(s, fmt)
        except ValueError:
            pass
    return None


def load_snapshot_latest():
    """取最新快照里的「公开视频」作品列表：[{publish_time, title, genre}]"""
    files = sorted(glob.glob(os.path.join(SNAP_DIR, "snapshot_*.csv")))
    if not files:
        return [], None
    path = files[-1]
    rows = []
    with open(path, encoding="utf-8-sig") as f:
        for r in csv.DictReader(f):
            if (r.get("状态") or "").strip() != "公开":
                continue
            if "视频" not in (r.get("体裁") or ""):
                continue
            pub = (r.get("发布时间") or "").strip()
            if not pub:
                continue
            rows.append({"publish_time": pub, "title": (r.get("作品标题") or "").strip(),
                         "genre": (r.get("体裁") or "").strip()})
    rows.sort(key=lambda x: x["publish_time"])
    return rows, os.path.basename(path)


def load_id_map():
    """{发布时间: 作品ID}；同时按「标题前12字」建索引"""
    by_pub, by_title = {}, {}
    if not os.path.exists(WORK_ID_MAP):
        return by_pub, by_title
    with open(WORK_ID_MAP, encoding="utf-8-sig") as f:
        for r in csv.DictReader(f):
            pub = (r.get("发布时间") or "").strip()
            wid = (r.get("作品ID") or "").strip()
            if not wid or not wid.isdigit():
                continue
            by_pub[pub] = wid
            by_title[(r.get("标题前12字") or "").strip()] = wid
    return by_pub, by_title


def save_id_map(by_pub, title_of=None):
    """按发布时间排序重写；保留已有行的取得时间/方式。"""
    old = {}
    if os.path.exists(WORK_ID_MAP):
        with open(WORK_ID_MAP, encoding="utf-8-sig") as f:
            for r in csv.DictReader(f):
                old[(r.get("发布时间") or "").strip()] = r
    os.makedirs(DATA, exist_ok=True)
    with open(WORK_ID_MAP, "w", encoding="utf-8-sig", newline="") as f:
        w = csv.writer(f)
        w.writerow(ID_MAP_HEADER)
        for pub in sorted(by_pub):
            prev = old.get(pub) or {}
            title = (title_of or {}).get(pub) or prev.get("标题前12字") or ""
            w.writerow([pub, title, by_pub[pub],
                        prev.get("取得时间") or datetime.now().strftime("%Y-%m-%d %H:%M"),
                        prev.get("取得方式") or "详情页URL"])


def append_fetch_log(status, count, elapsed, err=""):
    new = not os.path.exists(FETCH_LOG)
    with open(FETCH_LOG, "a", encoding="utf-8-sig", newline="") as f:
        w = csv.writer(f)
        if new:
            w.writerow(["时间", "状态", "抓到作品数", "耗时秒", "错误信息"])
        w.writerow([datetime.now().strftime("%Y-%m-%d %H:%M:%S"), status, count,
                    round(elapsed, 1), err])


def existing_detail(work_id):
    """{天龄: 文件路径}"""
    out = {}
    for p in glob.glob(os.path.join(DETAIL_DIR, f"{work_id}_*.json")):
        base = os.path.basename(p)[:-5]
        try:
            age = int(base.split("_")[1])
        except (IndexError, ValueError):
            continue
        out[age] = p
    return out


def plan(works, id_map, n_days, max_per_run, force_ids=None, today=None):
    """挑出该读的作品。返回 [{publish_time, title, work_id, target_age, actual_age, need_id}]"""
    today = today or datetime.now()
    tasks = []
    for w in works:
        pub_dt = parse_dt(w["publish_time"])
        if not pub_dt:
            continue
        actual_age = (today.date() - pub_dt.date()).days
        wid = id_map.get(w["publish_time"])
        have = existing_detail(wid) if wid else {}

        targets = []
        if actual_age >= n_days and n_days not in have:
            targets.append(n_days)
        if actual_age >= LATE_AGE and LATE_AGE not in have:
            targets.append(LATE_AGE)
        if force_ids and wid not in force_ids:
            continue
        if not targets and not force_ids:
            continue
        # 一次只做一个天龄，优先正式口径那次
        target_age = targets[0] if targets else n_days
        tasks.append({
            "publish_time": w["publish_time"],
            "title": w["title"],
            "work_id": wid,
            "target_age": target_age,
            "actual_age": actual_age,
            "need_id": wid is None,
            "_has_target": bool(targets),
        })
    # 没 ID 的排后面（要先从 TOP3 找 ID）；已到期待读的排前面
    tasks.sort(key=lambda t: (0 if t["_has_target"] else 1, 0 if t["work_id"] else 1,
                              t["publish_time"]))
    return tasks[:max_per_run]


# ---------------- 调用采集器 ----------------
def run_capture(args, timeout=180):
    cmd = [NODE, CAPTURE] + args
    r = subprocess.run(cmd, capture_output=True, text=True, encoding="utf-8",
                       errors="replace", timeout=timeout, cwd=ROOT)
    out = (r.stdout or "").strip()
    if not out:
        return {"ok": False, "reason": "no-output", "stderr": (r.stderr or "")[:400]}
    try:
        return json.loads(out.splitlines()[-1])
    except json.JSONDecodeError:
        return {"ok": False, "reason": "bad-json", "raw": out[:400]}


def title_key(t, n=12):
    return "".join((t or "").split())[:n]


def save_detail(res, task):
    os.makedirs(DETAIL_DIR, exist_ok=True)
    wid = res["work_id"]
    path = os.path.join(DETAIL_DIR, f"{wid}_{task['target_age']}.json")
    payload = {
        "work_id": wid,
        "age_target": task["target_age"],
        "age_actual": task["actual_age"],
        "captured_at": datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
        "publish_time": task["publish_time"],
        "title": task["title"],
        "duration_text": res.get("duration_text"),
        "publish_text": res.get("publish_text"),
        "source_url": res.get("url"),
        "raw_urls": res.get("raw_urls"),
        "raw": res.get("raw"),
        "page_text": res.get("page_text"),
    }
    with open(path, "w", encoding="utf-8", newline="\n") as f:
        json.dump(payload, f, ensure_ascii=False, indent=1)
    return path


# ---------------- 主流程 ----------------
def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--n-days", type=int, default=DEFAULT_N)
    ap.add_argument("--max", type=int, default=MAX_PER_RUN)
    ap.add_argument("--dry", action="store_true")
    ap.add_argument("--force", action="store_true", help="忽略「已读过」判断")
    ap.add_argument("--work-id", action="append", default=[], help="手动指定作品ID")
    a = ap.parse_args()

    works, snap_name = load_snapshot_latest()
    if not works:
        print("[detail] 没有快照，先跑 fetch_douyin.py")
        return 1
    id_map, _ = load_id_map()
    title_of = {w["publish_time"]: title_key(w["title"]) for w in works}

    if a.force and a.work_id:
        tasks = []
        for wid in a.work_id:
            hit = next((w for w in works if id_map.get(w["publish_time"]) == wid), None)
            pub = hit["publish_time"] if hit else ""
            dt = parse_dt(pub) or datetime.now()
            tasks.append({"publish_time": pub, "title": hit["title"] if hit else "",
                          "work_id": wid, "target_age": a.n_days,
                          "actual_age": (datetime.now().date() - dt.date()).days,
                          "need_id": False, "_has_target": True})
    else:
        tasks = plan(works, id_map, a.n_days, a.max, None)
        if a.force:
            tasks = plan(works, id_map, a.n_days, a.max, None) or []
            for t in tasks:
                t["_has_target"] = True

    if not tasks:
        print(f"[detail] 没有该读的作品（N={a.n_days}，快照 {snap_name}）")
        return 0

    print(f"[detail] 本次计划读 {len(tasks)} 条（N={a.n_days}，快照 {snap_name}）")
    for t in tasks:
        print(f"  - {t['publish_time']} 天龄{t['actual_age']} 目标天龄{t['target_age']} "
              f"ID={t['work_id'] or '（未知，需从页面取）'} | {t['title'][:24]}")

    if a.dry:
        return 0

    started = time.time()
    ok_n, fail_n, need_human = 0, 0, False
    for i, t in enumerate(tasks):
        if i:
            gap = random.uniform(*GAP)
            print(f"[detail] 等 {gap:.1f}s")
            time.sleep(gap)

        # 没 ID 的先从数据中心 TOP3 点进去取 ID
        if not t["work_id"]:
            kw = title_key(t["title"], 8) or t["publish_time"][5:10].replace("-", "/")
            print(f"[detail] 无ID，尝试从数据中心 TOP3 找：「{kw}」")
            res = run_capture(["--from-top3", "--match", kw])
            if res.get("reason") == "need-human":
                need_human = True
                print(f"[detail] 需要人工介入：{res.get('signal')}")
                break
            if not res.get("ok") and res.get("reason") == "top3-no-match":
                print("[detail] TOP3 没找到，跳过（该作品 ID 暂时取不到）")
                fail_n += 1
                continue
        else:
            url = f"https://creator.douyin.com/creator-micro/work-management/work-detail/{t['work_id']}"
            res = run_capture(["--url", url])

        if res.get("reason") == "need-human":
            need_human = True
            print(f"[detail] 需要人工介入：{res.get('signal')}（{res.get('url')}）")
            break

        if not res.get("ok"):
            fail_n += 1
            print(f"[detail] 读取失败：{res.get('reason')}")
            continue

        path = save_detail(res, t)
        ok_n += 1
        print(f"[detail] 已存 {os.path.basename(path)}")

        # 回写 ID 映射
        wid = res["work_id"]
        if wid:
            id_map[t["publish_time"]] = wid
            save_id_map(id_map, title_of)

    elapsed = time.time() - started
    if need_human:
        append_fetch_log("需要人工登录", ok_n, elapsed, "验证码/风控/登录失效，已停止")
        print("[detail] 【需要人工登录】已停止，未重试、未绕过。")
        return 2
    append_fetch_log("详情页读取", ok_n, elapsed, f"失败 {fail_n} 条" if fail_n else "")
    print(f"[detail] 完成：成功 {ok_n} 条，失败 {fail_n} 条，耗时 {elapsed:.1f}s")
    return 0


if __name__ == "__main__":
    sys.exit(main())
