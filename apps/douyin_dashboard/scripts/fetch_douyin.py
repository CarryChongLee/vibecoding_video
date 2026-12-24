"""【fetch_douyin.py】抖音创作者中心作品数据抓取（只读）。
通道优先级（实测）：
  1) 内容管理页「导出数据」→ 作品列表导出.xlsx   16 列 / 全量 67 条 / 含主页访问量+粉丝增量  ★ 采用
  2) 列表 DOM 解析                                只有首屏 12 条 / 字段少                     兜底
  3) 数据中心页「导出数据」                        6 列 / 仅统计周期内                        不用

为什么不走接口：需要签名与风控，第一版不做。

用法：
  python scripts/fetch_douyin.py            # 抓一次，写快照
  python scripts/fetch_douyin.py --dry      # 只打印不落盘
安全：不保存密码；会话在 Edge 独立 profile（%LOCALAPPDATA%\douyin_dashboard\edge_profile，
      可用环境变量 DOUYIN_EDGE_PROFILE 覆盖）；
      遇未登录/风控立即停并返回「需人工登录」，不尝试绕过。
账号级粉丝日序列不在这里抓，见 scripts/fetch_fans.py。
"""
import argparse
import csv
import glob
import json
import os
import re
import shutil
import subprocess
import sys
import time
from datetime import datetime

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SNAP_DIR = os.path.join(ROOT, "data", "douyin")
RAW_DIR = os.path.join(SNAP_DIR, "raw")
LOG_PATH = os.path.join(ROOT, "data", "fetch_log.csv")
MANAGE_URL = "https://creator.douyin.com/creator-micro/content/manage"
DL_DIR = os.path.join(os.path.expanduser("~"), "Downloads")

NODE = os.environ.get("NODE_BIN") or r"C:/Users/HUAWEI/.workbuddy/binaries/node/versions/22.23.4-6/node.exe"
CDP = r"C:/Users/HUAWEI/.workbuddy/skills/edge-visible-control/scripts/cdp.mjs"
EDGE = r"C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe"
# 登录态目录：必须是固定的本地目录，且不能在同步盘 / 知识库目录 / git 仓库里（里面有 cookie）。
# 旧版放在 C:\temp\edge_scs，可能被系统清理导致反复掉登录，已迁到 LOCALAPPDATA。
USERDATA = os.environ.get("DOUYIN_EDGE_PROFILE") or os.path.join(
    os.environ.get("LOCALAPPDATA", os.path.expanduser("~")), "douyin_dashboard", "edge_profile")

XLSX_MAP = {
    "作品名称": "作品标题", "发布时间": "发布时间", "体裁": "体裁", "审核状态": "状态",
    "播放量": "播放量", "完播率": "完播率", "5s完播率": "5s完播率", "封面点击率": "封面点击率",
    "2s跳出率": "2秒跳出率", "平均播放时长": "平均播放时长",
    "点赞量": "点赞", "分享量": "分享", "评论量": "评论", "收藏量": "收藏",
    "主页访问量": "主页访问量", "粉丝增量": "粉丝增量",
}
NUM_FIELDS = {"播放量", "点赞", "评论", "分享", "收藏", "主页访问量", "粉丝增量", "平均播放时长"}
RATE_FIELDS = {"完播率", "5s完播率", "2秒跳出率", "封面点击率"}
COLUMNS = ["抓取日期", "作品标题", "发布时间", "体裁", "状态", "播放量", "完播率", "5s完播率",
           "2秒跳出率", "封面点击率", "平均播放时长", "点赞", "评论", "分享", "收藏",
           "主页访问量", "粉丝增量", "作品ID", "来源"]

EXTRACT_JS = r"""
(() => {
  const all = [...document.querySelectorAll('[class*="creator-work-card"]')]
    .filter(c => c.querySelector('[class*="creator-work-card__metrics"]'));
  const cards = all.filter(c => !all.some(o => o !== c && o.contains(c)));
  const pick = (card, key) => {
    const el = card.querySelector('[class*="creator-work-card__' + key + '"]');
    return el ? (el.innerText || '').trim() : '';
  };
  const CUT = ['编辑作品', '设置权限', '作品置顶', '分享', '删除作品', '拍同款', '私密', '公开'];
  const clean = (s) => {
    let t = (s || '').split('\n')[0].trim();
    for (const w of CUT) { const i = t.indexOf(w); if (i > 0) t = t.slice(0, i); }
    return t.trim();
  };
  return cards.map(card => {
    const m = {};
    card.querySelectorAll('[class*="metric-item"]').forEach(it => {
      const lab = it.querySelector('[class*="metric-label"]');
      if (!lab) return;
      const k = (lab.innerText || '').trim();
      if (k && !(k in m)) m[k] = (it.innerText || '').replace(k, '').trim();
    });
    return { heading: clean(pick(card, 'heading')), publish: pick(card, 'publish'),
             metrics: m, flags: (card.innerText || '').includes('私密') ? '私密' : '公开' };
  });
})()
"""


def cdp(cmd, payload=None, timeout=120):
    args = [NODE, CDP, cmd]
    if payload:
        args.append(json.dumps(payload, ensure_ascii=False))
    r = subprocess.run(args, capture_output=True, text=True, encoding="utf-8",
                       errors="replace", timeout=timeout)
    out = (r.stdout or "").strip()
    if not out:
        raise RuntimeError(f"cdp {cmd} 无输出: {(r.stderr or '').strip()[:300]}")
    try:
        return json.loads(out)
    except json.JSONDecodeError:
        raise RuntimeError(f"cdp {cmd} 返回非 JSON: {out[:300]}")


def ensure_browser():
    if cdp("status").get("running"):
        return
    if not os.path.exists(EDGE):
        raise RuntimeError(f"找不到 Edge: {EDGE}")
    os.makedirs(USERDATA, exist_ok=True)
    subprocess.Popen([EDGE, "--remote-debugging-port=9222", f"--user-data-dir={USERDATA}",
                      "--no-first-run", "--no-default-browser-check",
                      "--window-size=1500,950", MANAGE_URL],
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
    return cdp("newtab", {"url": MANAGE_URL})["targetId"]


def need_login(txt):
    return ("扫码登录" in txt or "验证码登录" in txt) and "导出数据" not in txt


def wait_download(before, timeout=90):
    t0 = time.time()
    while time.time() - t0 < timeout:
        time.sleep(2)
        new = [p for p in glob.glob(os.path.join(DL_DIR, "*.xlsx")) if p not in before]
        if new:
            newest = max(new, key=os.path.getmtime)
            if os.path.getsize(newest) > 2000:
                return newest
    return None


def to_num(v):
    if v is None:
        return None
    s = str(v).strip().replace(",", "")
    if s in ("", "-", "--"):
        return None
    try:
        return float(s)
    except ValueError:
        return None


def parse_xlsx(path, today):
    import openpyxl
    wb = openpyxl.load_workbook(path, data_only=True)
    ws = wb.active
    rows = list(ws.iter_rows(values_only=True))
    if not rows:
        raise RuntimeError("导出文件为空")
    hdr = [str(h).strip() if h else "" for h in rows[0]]
    idx = {h: i for i, h in enumerate(hdr)}
    missing = [k for k in ("作品名称", "发布时间", "播放量") if k not in idx]
    if missing:
        raise RuntimeError(f"导出表头缺关键列 {missing}，判定页面结构变更")

    recs = []
    for r in rows[1:]:
        rec = {"抓取日期": today, "来源": "导出xlsx", "作品ID": None}
        for src, dst in XLSX_MAP.items():
            i = idx.get(src)
            v = r[i] if i is not None and i < len(r) else None
            if dst in NUM_FIELDS:
                rec[dst] = to_num(v)
            elif dst in RATE_FIELDS:
                rec[dst] = to_num(v)
            else:
                rec[dst] = (str(v).replace("\n", " ").strip() if v is not None else None)
        recs.append(rec)
    if not any(x.get("播放量") is not None for x in recs):
        raise RuntimeError("全部作品缺播放量，判定导出异常")
    return recs


def parse_dom(target, today):
    rows = cdp("eval", {"target": target, "js": EXTRACT_JS})["value"] or []
    out = []
    for r in rows:
        m = r.get("metrics") or {}
        mt = re.match(r"(\d{4})年(\d{1,2})月(\d{1,2})日\s*(\d{1,2}):(\d{2})", (r.get("publish") or ""))
        def rate(key):
            s = (m.get(key) or "").replace("%", "").strip()
            v = to_num(s)
            return None if v is None else round(v / 100, 6)
        out.append({
            "抓取日期": today, "来源": "列表DOM", "作品ID": None,
            "作品标题": r.get("heading"), "体裁": None,
            "发布时间": (f"{mt.group(1)}-{int(mt.group(2)):02d}-{int(mt.group(3)):02d} "
                     f"{int(mt.group(4)):02d}:{mt.group(5)}" if mt else None),
            "状态": r.get("flags"),
            "播放量": to_num(m.get("播放")), "点赞": to_num(m.get("点赞")),
            "评论": to_num(m.get("评论")), "分享": to_num(m.get("分享")),
            "收藏": to_num(m.get("收藏")),
            "完播率": rate("完播率"), "2秒跳出率": rate("2秒跳出率"),
            "粉丝增量": to_num(m.get("吸粉量")),
            "主页访问量": None, "5s完播率": None, "平均播放时长": None,
        })
    return out


def log(status, count, elapsed, err=""):
    os.makedirs(os.path.dirname(LOG_PATH), exist_ok=True)
    new = not os.path.exists(LOG_PATH)
    with open(LOG_PATH, "a", encoding="utf-8-sig", newline="") as f:
        w = csv.writer(f)
        if new:
            w.writerow(["时间", "状态", "抓到作品数", "耗时秒", "错误信息"])
        w.writerow([datetime.now().strftime("%Y-%m-%d %H:%M:%S"), status, count,
                    round(elapsed, 1), err[:300]])


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--dry", action="store_true")
    a = ap.parse_args()
    t0 = time.time()
    today = datetime.now().strftime("%Y%m%d")
    os.makedirs(RAW_DIR, exist_ok=True)

    try:
        ensure_browser()
        target = pick_target()
        cdp("goto", {"target": target, "url": MANAGE_URL})
        time.sleep(3.5)

        # 页面刚 goto 时还没渲染完，body 里可能同时出现「扫码登录」字样（登录弹窗/水印），
        # 旧逻辑直接判「需登录」——实测 12-14 已登录却被误判，整轮抓取被拦死。
        # 改成：轮询等「导出数据」出现（说明内容管理页已渲染）再判定登录态。
        txt = ""
        for _ in range(12):
            txt = cdp("eval", {"target": target, "js": "(document.body.innerText||'').slice(0,800)"})["value"] or ""
            if "导出数据" in txt:
                break
            time.sleep(1.5)
        if need_login(txt):
            log("需登录", 0, time.time() - t0, "页面出现登录界面")
            print("[需人工登录] 在 Edge 窗口扫码后重跑")
            return 2

        before = set(glob.glob(os.path.join(DL_DIR, "*.xlsx")))
        clicked = cdp("eval", {"target": target, "js":
                               "(()=>{const e=[...document.querySelectorAll('*')]"
                               ".filter(x=>x.children.length===0&&(x.textContent||'').trim()==='导出数据');"
                               "if(!e.length)return 0;"
                               "(e[0].closest('button')||e[0].parentElement).click();return e.length})()"})["value"]
        recs, err = None, ""
        if clicked:
            path = wait_download(before)
            if path:
                try:
                    recs = parse_xlsx(path, today)
                    shutil.move(path, os.path.join(RAW_DIR, f"作品列表导出_{today}.xlsx"))
                except Exception as e:
                    err = f"导出解析失败: {e}"
            else:
                err = "点击导出后 90 秒内未见文件落地"
        else:
            err = "页面未找到「导出数据」按钮"

        if recs is None:
            recs = parse_dom(target, today)
            if not recs:
                log("失败", 0, time.time() - t0, err or "导出与 DOM 均无数据")
                print(f"[失败] {err or '无数据'}")
                return 1

        if a.dry:
            print(json.dumps(recs[:3], ensure_ascii=False, indent=2))
            print(f"... 共 {len(recs)} 条")
            return 0

        out = os.path.join(SNAP_DIR, f"snapshot_{today}.csv")
        with open(out, "w", encoding="utf-8-sig", newline="") as f:
            w = csv.DictWriter(f, fieldnames=COLUMNS)
            w.writeheader()
            w.writerows(recs)
        log("成功", len(recs), time.time() - t0, err)
        print(f"[成功] {len(recs)} 条 -> {out}  耗时 {time.time()-t0:.1f}s  通道={recs[0]['来源']}")
        if err:
            print(f"[降级] {err}")
        return 0
    except Exception as e:
        log("失败", 0, time.time() - t0, str(e))
        print(f"[失败] {e}")
        return 1


if __name__ == "__main__":
    sys.exit(main())
