"""【fetch_fans.py】抖音创作者中心 · 账号级粉丝日序列抓取（只读）
通道：数据中心（/creator-micro/data-center/operation）→ 粉丝数据卡片 → 导出数据
      → 下载「数据表现_粉丝全量指标.xlsx」→ 解析成 data/account_daily.csv

为什么单独一个脚本：
  作品快照（fetch_douyin.py）只给作品级数据，没有账号级「吸粉/脱粉/净增」。
  口径校验（判定作品「粉丝增量」是毛涨粉还是净增）必须有账号级数据。

实测结论（2026-12-11）：
  · 字段：日期 / 总粉丝量 / 粉丝净增 / 吸粉量 / 脱粉量 / 回访粉丝量 —— 按日，可直接算净增
  · 历史深度：从 2026-12-04 起（平台提示「获取权限后次日起生产数据」），窗口最长 30 天
  · 因此历史不可回溯补抓，只能每次抓取往后追加

用法：
  python scripts/fetch_fans.py           # 抓一次并合并进 account_daily.csv
  python scripts/fetch_fans.py --parse-only <xlsx>   # 只解析已下载的文件
"""
import argparse
import csv
import glob
import json
import os
import shutil
import subprocess
import sys
import time
from datetime import datetime

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW_DIR = os.path.join(ROOT, "data", "douyin", "raw")
ACCOUNT_CSV = os.path.join(ROOT, "data", "account_daily.csv")
CENTER_URL = "https://creator.douyin.com/creator-micro/data-center/operation"
DL_DIR = os.path.join(os.path.expanduser("~"), "Downloads")

NODE = os.environ.get("NODE_BIN") or r"C:/Users/HUAWEI/.workbuddy/binaries/node/versions/22.23.4-6/node.exe"
CDP = r"C:/Users/HUAWEI/.workbuddy/skills/edge-visible-control/scripts/cdp.mjs"
# 登录态目录必须放在固定的本地目录：不能是 C:\temp（会被清理），
# 也不能在同步盘 / 知识库 / git 仓库里（里面有登录 cookie）。
USERDATA = os.path.join(os.environ.get("LOCALAPPDATA", os.path.expanduser("~")), "douyin_dashboard", "edge_profile")
EDGE = r"C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe"

COLUMNS = ["日期", "总粉丝量", "粉丝净增", "吸粉量", "脱粉量", "回访粉丝量"]


def cdp(cmd, payload=None, timeout=180):
    args = [NODE, CDP, cmd]
    if payload:
        args.append(json.dumps(payload, ensure_ascii=False))
    r = subprocess.run(args, capture_output=True, text=True, encoding="utf-8",
                       errors="replace", timeout=timeout)
    out = (r.stdout or "").strip()
    if not out:
        raise RuntimeError(f"cdp {cmd} 无输出: {(r.stderr or '').strip()[:300]}")
    return json.loads(out)


def ensure_browser():
    if cdp("status").get("running"):
        return
    if not os.path.exists(EDGE):
        raise RuntimeError(f"找不到 Edge: {EDGE}")
    os.makedirs(USERDATA, exist_ok=True)
    subprocess.Popen([EDGE, "--remote-debugging-port=9222", f"--user-data-dir={USERDATA}",
                      "--no-first-run", "--no-default-browser-check",
                      "--window-size=1500,950", CENTER_URL],
                     stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    for _ in range(30):
        time.sleep(2)
        if cdp("status").get("running"):
            return
    raise RuntimeError("Edge 启动后 60 秒内调试端口未就绪")


def pick_target():
    for t in cdp("tabs").get("tabs") or []:
        if "creator.douyin.com" in (t.get("url") or ""):
            return t["targetId"]
    return cdp("newtab", {"url": CENTER_URL})["targetId"]


CLICK_FANS_EXPORT = r"""(()=>{
  const card=[...document.querySelectorAll('[class*="dashboardCard"]')]
    .find(x=>(x.innerText||'').includes('总粉丝量'));
  if(!card) return 'no-card';
  const btn=[...card.querySelectorAll('*')]
    .find(e=>e.children.length===0 && (e.textContent||'').trim()==='导出数据');
  if(!btn) return 'no-btn';
  (btn.closest('button')||btn.parentElement).click();
  return 'ok';
})()"""


def wait_download(before, timeout=90):
    """注意：平台导出文件名固定（数据表现_粉丝全量指标.xlsx），重复导出会覆盖同名文件，
    所以不能靠「出现新文件名」判断，要按 mtime 判断。"""
    t0 = time.time()
    while time.time() - t0 < timeout:
        time.sleep(2)
        cand = [p for p in glob.glob(os.path.join(DL_DIR, "数据表现_粉丝全量指标*.xlsx"))]
        cand += [p for p in glob.glob(os.path.join(DL_DIR, "*.xlsx")) if p not in before]
        fresh = [p for p in cand if p not in before or os.path.getmtime(p) > t0 - 3]
        if fresh:
            newest = max(fresh, key=os.path.getmtime)
            if os.path.getsize(newest) > 500:
                return newest
    return None


def parse_fans(path):
    import openpyxl
    wb = openpyxl.load_workbook(path, data_only=True)
    ws = wb.active
    rows = list(ws.iter_rows(values_only=True))
    if not rows:
        raise RuntimeError("粉丝数据导出为空")
    hdr = [str(h).strip() if h else "" for h in rows[0]]
    idx = {h: i for i, h in enumerate(hdr)}
    missing = [k for k in COLUMNS if k not in idx]
    if missing:
        raise RuntimeError(f"粉丝数据表头缺列 {missing}，判定页面结构变更")
    out = []
    for r in rows[1:]:
        d = r[idx["日期"]]
        if not d:
            continue
        rec = {"日期": str(d)[:10]}
        for k in COLUMNS[1:]:
            v = r[idx[k]]
            rec[k] = None if v in (None, "", "-") else v
        out.append(rec)
    return out


def merge_account(rows):
    """按日期合并：同一天以最新抓取为准；不清空历史。"""
    old = {}
    if os.path.exists(ACCOUNT_CSV):
        with open(ACCOUNT_CSV, encoding="utf-8-sig") as f:
            for row in csv.DictReader(f):
                d = (row.get("日期") or "").strip()
                if d and not d.startswith("#"):
                    old[d] = row
    for r in rows:
        old[r["日期"]] = r
    os.makedirs(os.path.dirname(ACCOUNT_CSV), exist_ok=True)
    with open(ACCOUNT_CSV, "w", encoding="utf-8-sig", newline="") as f:
        w = csv.DictWriter(f, fieldnames=COLUMNS)
        w.writeheader()
        for d in sorted(old):
            w.writerow({k: old[d].get(k) for k in COLUMNS})
    return len(old)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--parse-only")
    a = ap.parse_args()

    if a.parse_only:
        rows = parse_fans(a.parse_only)
        n = merge_account(rows)
        print(f"[ok] 解析 {len(rows)} 天，account_daily.csv 共 {n} 天")
        return 0

    ensure_browser()
    target = pick_target()
    cdp("goto", {"target": target, "url": CENTER_URL})
    time.sleep(5)

    txt = cdp("eval", {"target": target, "js": "(document.body.innerText||'').slice(0,800)"})["value"]
    if ("扫码登录" in txt or "验证码登录" in txt) and "总粉丝量" not in txt:
        print("[需人工登录] 在 Edge 窗口扫码后重跑")
        return 2

    # 切近 30 天，尽量拿满历史
    cdp("eval", {"target": target, "js": r"""(()=>{
      const card=[...document.querySelectorAll('[class*="dashboardCard"]')]
        .find(x=>(x.innerText||'').includes('总粉丝量'));
      if(!card) return 'no';
      const b=[...card.querySelectorAll('*')].find(e=>e.children.length===0&&(e.textContent||'').trim()==='近30天');
      if(!b) return 'no-30d'; b.click(); return 'ok';
    })()"""})
    time.sleep(3)

    before = set(glob.glob(os.path.join(DL_DIR, "*.xlsx")))
    r = cdp("eval", {"target": target, "js": CLICK_FANS_EXPORT})["value"]
    if r != "ok":
        print(f"[失败] 未找到粉丝数据导出按钮（{r}）")
        return 1
    path = wait_download(before)
    if not path:
        print("[失败] 点击导出后 90 秒内未见文件落地")
        return 1

    os.makedirs(RAW_DIR, exist_ok=True)
    today = datetime.now().strftime("%Y%m%d")
    dst = os.path.join(RAW_DIR, f"粉丝全量指标_{today}.xlsx")
    shutil.move(path, dst)
    rows = parse_fans(dst)
    n = merge_account(rows)
    print(f"[成功] 粉丝日序列 {len(rows)} 天 -> account_daily.csv 共 {n} 天；原件 {dst}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
