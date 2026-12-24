# 【capture_screenshots.py】按日期目录批量截取真实行情网页，输出带浏览器窗口的截图、页面截图与校验清单。
"""用法：
python pipeline/capture_screenshots.py --date 20261217
python pipeline/capture_screenshots.py --only s02_breadth_legu
"""
import argparse
import json
import os
import re
import subprocess
import sys
import time
import urllib.request
from datetime import datetime
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from config import paths
import websocket
import win32api
import win32con
import win32gui
from PIL import Image

NODE = r"C:/Users/HUAWEI/.workbuddy/binaries/node/versions/24.14.0/node"
CDP = r"C:/Users/HUAWEI/.workbuddy/skills/edge-visible-control/scripts/cdp.mjs"
EDGE = r"C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe"
USERDATA = r"C:/temp/edge_scs"
ROOT = str(paths.BROLL)

BAIDU = "https://finance.baidu.com/"
SHOTS = [
    {"id": "s01_baidu_index", "label": "指数行情（顶部）", "url": BAIDU,
     "expect": ["上证指数", "深证指数"], "scroll": 0},
    {"id": "s02_baidu_breadth", "label": "A股涨跌分布与成交额", "url": BAIDU,
     "expect": ["A股涨跌分布", "成交额", "上涨"], "scroll": 790},
    {"id": "s03_baidu_flow", "label": "A股主力净流入", "url": BAIDU,
     "expect": ["A股主力净流入"], "scroll": 1120},
    {"id": "s04_baidu_boards", "label": "A股热门板块", "url": BAIDU,
     "expect": ["A股热门板块"], "scroll": 1120},
    {"id": "s05_baidu_rank", "label": "A股排行（当日变量）", "url": BAIDU,
     "expect": ["A股排行"], "scroll": 1450},
]


def cdp(cmd, payload, port):
    p = subprocess.run([NODE, CDP, cmd, json.dumps(payload, ensure_ascii=False)],
                       capture_output=True, text=True, encoding="utf-8", timeout=60)
    if p.returncode != 0:
        raise RuntimeError("%s 失败: %s" % (cmd, (p.stderr or p.stdout).strip()[:500]))
    out = p.stdout.strip()
    try:
        return json.loads(out[out.index("{"):])
    except Exception:
        return {"raw": out}


def ensure_edge(port):
    st = cdp("status", {"port": port}, port)
    if st.get("running"):
        return
    subprocess.Popen([
        EDGE, "--remote-debugging-port=%d" % port, "--user-data-dir=%s" % USERDATA,
        "--no-first-run", "--no-default-browser-check", "--window-size=1500,950", "about:blank"
    ], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, creationflags=subprocess.CREATE_NEW_PROCESS_GROUP)
    for _ in range(30):
        time.sleep(1)
        try:
            if cdp("status", {"port": port}, port).get("running"):
                return
        except Exception:
            pass
    raise RuntimeError("Edge 调试端口未就绪")


def cdp_window(port):
    """拿到受控标签所属 Edge 窗口的边界（不让标题/其它 Edge 窗口干扰）。"""
    for k in ("HTTP_PROXY", "http_proxy", "HTTPS_PROXY", "https_proxy", "ALL_PROXY", "all_proxy"):
        os.environ.pop(k, None)
    os.environ["NO_PROXY"] = "127.0.0.1,localhost"
    v = json.load(urllib.request.urlopen("http://127.0.0.1:%d/json/version" % port, timeout=5))
    ws = websocket.create_connection(v["webSocketDebuggerUrl"], timeout=5)
    tid = open(os.path.join(USERDATA, ".cdp_target"), encoding="utf-8").read().strip()
    ws.send(json.dumps({"id": 1, "method": "Browser.getWindowForTarget", "params": {"targetId": tid}}))
    while True:
        r = json.loads(ws.recv())
        if r.get("id") == 1:
            break
    # 让受控标签成为当前窗口的活动标签并置前
    ws.send(json.dumps({"id": 2, "method": "Target.activateTarget", "params": {"targetId": tid}}))
    while True:
        if json.loads(ws.recv()).get("id") == 2:
            break
    ws.close()
    if "error" in r:
        raise RuntimeError(r["error"].get("message", "getWindowForTarget 失败"))
    return r["result"]["windowId"], r["result"]["bounds"]


def activate_window(hwnd):
    win32gui.ShowWindow(hwnd, win32con.SW_RESTORE)
    for _ in range(3):
        try:
            win32gui.SetForegroundWindow(hwnd)
            break
        except Exception:
            win32api.keybd_event(win32con.VK_MENU, 0, 0, 0)
            win32api.keybd_event(win32con.VK_MENU, 0, win32con.KEYEVENTF_KEYUP, 0)
            time.sleep(0.2)
    win32gui.BringWindowToTop(hwnd)
    time.sleep(0.4)


def find_edge_window(bounds):
    """按 CDP 返回的窗口边界找 HWND，完全避开标题匹配。"""
    bl, bt = bounds["left"], bounds["top"]
    bw, bh = bounds["width"], bounds["height"]
    hits = []
    def cb(hwnd, _):
        if not win32gui.IsWindowVisible(hwnd):
            return
        t = win32gui.GetWindowText(hwnd).replace("\u200b", "")
        if "Microsoft Edge" not in t:
            return
        x0, y0, x1, y1 = win32gui.GetWindowRect(hwnd)
        score = abs(x0 - bl) + abs(y0 - bt) + abs((x1 - x0) - bw) + abs((y1 - y0) - bh)
        hits.append((score, hwnd, t, (x0, y0, x1, y1)))
    win32gui.EnumWindows(cb, None)
    if not hits:
        return None
    hits.sort(key=lambda x: x[0])
    return hits[0][1], hits[0][2], hits[0][3]


def grab_window(hwnd, path):
    """PrintWindow 直接取窗口位图，不依赖它是否在前台；失败再退回屏幕抓取。"""
    import win32ui
    from PIL import ImageGrab
    activate_window(hwnd)
    x0, y0, x1, y1 = win32gui.GetWindowRect(hwnd)
    w, h = x1 - x0, y1 - y0
    img = None
    try:
        hwndDC = win32gui.GetWindowDC(hwnd)
        mfcDC = win32ui.CreateDCFromHandle(hwndDC)
        saveDC = mfcDC.CreateCompatibleDC()
        bmp = win32ui.CreateBitmap()
        bmp.CreateCompatibleBitmap(mfcDC, w, h)
        saveDC.SelectObject(bmp)
        r = win32gui.PrintWindow(hwnd, saveDC.GetSafeHdc(), 2)
        if r:
            img = Image.frombuffer("RGB", (w, h), bmp.GetBitmapBits(True), "raw", "BGRX", 0, 1)
        saveDC.DeleteDC()
        mfcDC.DeleteDC()
        win32gui.ReleaseDC(hwnd, hwndDC)
    except Exception:
        pass
    if img is not None:
        img.save(path)
    if not os.path.exists(path) or os.path.getsize(path) < 30000:
        for attempt in range(3):
            activate_window(hwnd)
            time.sleep(0.8 + attempt * 0.6)
            img = ImageGrab.grab(bbox=(x0, y0, x1, y1), all_screens=True)
            img.save(path)
            if os.path.getsize(path) > 30000:
                break
    if img is None:
        img = Image.open(path)
    return {"width": img.width, "height": img.height, "bytes": os.path.getsize(path)}


def wait_text(expect, port, timeout=20):
    end = time.time() + timeout
    text = ""
    while time.time() < end:
        r = cdp("eval", {"js": "document.body.innerText"}, port)
        text = r.get("value", "") or ""
        if all(w in text for w in expect):
            return text, True
        time.sleep(0.5)
    return text, False


def shot_one(s, daydir, port):
    """截一张界面到 daydir/<id>/；daydir 由 main 决定（旧线 BROLL/<date> 或期私有 screenshots）。"""
    out = {"id": s["id"], "label": s["label"], "url": s["url"],
           "sourceUrl": s["url"],
           "capturedAt": datetime.now().astimezone().isoformat(timespec="seconds"),
           "expect": s["expect"]}
    try:
        cdp("goto", {"url": s["url"], "timeout": 20000}, port)
        text, ok = wait_text(s["expect"], port)
        title_r = cdp("eval", {"js": "document.title"}, port)
        title = title_r.get("value", "")
        out.update(title=title, expect_ok=ok, text_len=len(text))
        m = re.search(r"20\d{2}-\d{2}-\d{2}(?: \d{2}:\d{2}:\d{2})?", text)
        if m:
            out["as_of"] = m.group(0)
        if "baidu" in s["id"]:
            def grab(pat, cast=str):
                mm = re.search(pat, text)
                return cast(mm.group(1)) if mm else None
            snap = {
                "amount": grab(r"成交额\s*([0-9.]+)亿", float),
                "up": grab(r"上涨\s*([0-9]+)只", int),
                "down": grab(r"([0-9]+)只下跌", int),
                "sh": grab(r"上证指数[\s\S]{0,40}?([0-9]{4}\.[0-9]{2})"),
                "sz": grab(r"深证指数[\s\S]{0,40}?([0-9]{4,5}\.[0-9]{2})"),
            }
            br = cdp("eval", {"js": "JSON.stringify([...document.querySelectorAll('[data-name=hotBlocks] .cos-line-clamp-1.name')].filter(e=>String(e.className).trim().startsWith('cos-line-clamp-1')).map(e=>e.innerText.trim()).filter(t=>t&&t.length<=6))"}, port)
            try:
                snap["boards"] = json.loads(br.get("value", "[]"))[:5]
            except Exception:
                snap["boards"] = []
            out["snapshot"] = snap
        if s.get("scroll", 0):
            cdp("eval", {"js": "window.scrollTo(0,%d);'ok'" % s["scroll"]}, port)
            time.sleep(0.6)
        if s.get("clean"):
            cdp("eval", {"js": s["clean"] + ";'ok'"}, port)
            time.sleep(0.5)
        d = os.path.join(daydir, s["id"])
        os.makedirs(d, exist_ok=True)
        wpath = os.path.join(d, "window.png")
        ppath = os.path.join(d, "page.png")
        out["file"] = os.path.relpath(ppath, paths.ROOT).replace("\\", "/")
        _, bounds = cdp_window(port)
        w = find_edge_window(bounds)
        if not w:
            raise RuntimeError("未找到受控 Edge 窗口")
        win = grab_window(w[0], wpath)
        cdp("screenshot", {"path": ppath, "full": False}, port)
        out["window"] = dict(win, path=wpath, bytes=os.path.getsize(wpath) if os.path.exists(wpath) else 0)
        out["page"] = {"path": ppath, "bytes": os.path.getsize(ppath) if os.path.exists(ppath) else 0}
        reasons = []
        if not ok:
            reasons.append("页面未出现预期文字")
        # 用 page.png 作为素材；window.png 仅作参考，白屏不影响可用性
        if out["page"]["bytes"] < 10000:
            reasons.append("页面截图过小")
        out["status"] = "ok" if not reasons else "fail"
        out["reason"] = " / ".join(reasons)
    except Exception as e:
        out["status"] = "fail"
        out["reason"] = str(e)[:500]
    return out


BRULE = [
    ("s02_baidu_breadth", ["涨跌", "上涨", "下跌", "家", "跌停", "涨停", "红", "绿", " breadth"]),
    ("s03_baidu_flow", ["资金", "净流入", "净流出", "主力", "抱团"]),
    ("s04_baidu_boards", ["行业", "板块", "消费", "科技", "分化", "旅游"]),
    ("s05_baidu_rank", ["接力", "连板", "排名", "热搜", "高开"]),
]


def write_broll_manifest(date, daydir, results):
    """期私有 broll_<date>.json：路径写相对期目录，切点先留空，由 build_props 从 align 句帧号回填。"""
    ep = paths.episode_dir(date)
    script = paths.episode_script(date)
    body = ""
    if script.exists():
        body = re.sub(r"\[[^\]]*\]\s*\([^)]*\)\s*", "", script.read_text(encoding="utf-8"))
    hits = {sid: sum(body.count(w) for w in words) for sid, words in BRULE}
    shots = []
    for r in results:
        if r.get("status") != "ok":
            continue
        page = os.path.join(daydir, r["id"], "page.png")
        if not os.path.exists(page):
            continue
        shots.append({
            "id": r["id"],
            "label": r["label"],
            "file": os.path.relpath(page, ep).replace("\\", "/"),
            "sourceUrl": r.get("sourceUrl", r.get("url", "")),
            "capturedAt": r.get("capturedAt", datetime.now().astimezone().isoformat(timespec="seconds")),
            "scriptSentenceIndex": None,
            "fromFrame": None,
            "toFrame": None,
            "hits": hits.get(r["id"], 0),
        })
    shots.sort(key=lambda s: -s["hits"])
    manifest = {"date": date, "scriptPath": os.path.relpath(script, ep).replace("\\", "/"),
                "shots": shots, "count": len(shots),
                "note": "fromFrame/toFrame 由 build_props.py 从 align.json 句帧号回填，禁止按秒硬分"}
    p = paths.data_file(date, "broll")
    p.parent.mkdir(parents=True, exist_ok=True)
    json.dump(manifest, open(p, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    return p, manifest


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--date", default=datetime.now().strftime("%Y%m%d"))
    ap.add_argument("--out", default=ROOT,
                    help="落点根目录。旧线默认 BROLL；新线传 <期>/assets/screenshots")
    ap.add_argument("--port", type=int, default=9222)
    ap.add_argument("--only", nargs="*")
    ap.add_argument("--flat", action="store_true",
                    help="新线：截图直接落 --out/<id>/，不再套一层 <date>/")
    ap.add_argument("--broll-date", default=None,
                    help="新线：额外写该期 data/broll_<date>.json（需 --flat 且 --out 为期私有 screenshots）")
    a = ap.parse_args()

    ensure_edge(a.port)
    daydir = a.out if a.flat else os.path.join(a.out, a.date)
    os.makedirs(daydir, exist_ok=True)
    targets = [s for s in SHOTS if not a.only or s["id"] in a.only]
    results = [shot_one(s, daydir, a.port) for s in targets]
    manifest = {
        "date": a.date,
        "generated_at": datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
        "root": daydir,
        "counts": {"ok": sum(r["status"] == "ok" for r in results), "fail": sum(r["status"] == "fail" for r in results)},
        "shots": results,
    }
    mp = os.path.join(daydir, "manifest.json")
    with open(mp, "w", encoding="utf-8") as f:
        json.dump(manifest, f, ensure_ascii=False, indent=1)

    broll = None
    if a.broll_date:
        broll, bm = write_broll_manifest(a.broll_date, daydir, results)
        print("broll", broll, "shots", bm["count"])

    print(json.dumps({"manifest": mp, "counts": manifest["counts"],
                      "failed": [r["id"] + ":" + r.get("reason", "") for r in results if r["status"] == "fail"]},
                     ensure_ascii=False, indent=1))
    return 0 if manifest["counts"]["fail"] == 0 else 2


if __name__ == "__main__":
    sys.exit(main())
