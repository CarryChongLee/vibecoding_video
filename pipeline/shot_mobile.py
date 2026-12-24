# 【shot_mobile.py】用 CDP 手机模式截东方财富 wap 行情页，字大、贴短视频口径。
"""用法：python pipeline/shot_mobile.py [输出名] [url] [滚动y]
默认：https://wap.eastmoney.com/quote/index.html
"""
import base64
import json
import os
import sys
import time
import urllib.request

import websocket
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from config import paths
import capture_screenshots as cs

PORT = 9222
UA = ("Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 "
      "(KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1")
W, H, DPR = 390, 844, 3  # iPhone 视口，3倍图 = 1170x2532


def cdp_conn():
    v = json.load(urllib.request.urlopen("http://127.0.0.1:%d/json/version" % PORT, timeout=5))
    return websocket.create_connection(v["webSocketDebuggerUrl"], timeout=30)


def send(ws, mid, method, params, session=None):
    p = {"id": mid, "method": method, "params": params}
    if session:
        p["sessionId"] = session
    ws.send(json.dumps(p))
    while True:
        r = json.loads(ws.recv())
        if r.get("id") == mid:
            return r


def main():
    name = sys.argv[1] if len(sys.argv) > 1 else "em_quote_top"
    url = sys.argv[2] if len(sys.argv) > 2 else "https://wap.eastmoney.com/quote/index.html"
    scroll = int(sys.argv[3]) if len(sys.argv) > 3 else 0
    cs.ensure_edge(PORT)
    ws = cdp_conn()
    # 找受控标签：优先指针文件，失效则取第一个 page
    tid = ""
    try:
        tid = open(os.path.join(cs.USERDATA, ".cdp_target"), encoding="utf-8").read().strip()
    except Exception:
        pass
    pages = json.load(urllib.request.urlopen("http://127.0.0.1:%d/json/list" % PORT, timeout=5))
    pages = [t for t in pages if t.get("type") == "page"]
    ids = [t["id"] for t in pages]
    if tid not in ids:
        tid = pages[0]["id"] if pages else ""
        os.makedirs(cs.USERDATA, exist_ok=True)
        open(os.path.join(cs.USERDATA, ".cdp_target"), "w").write(tid)
    r = send(ws, 1, "Target.attachToTarget", {"targetId": tid, "flatten": True})
    sid = r["result"]["sessionId"]
    # 手机模式
    send(ws, 2, "Emulation.setDeviceMetricsOverride",
         {"width": W, "height": H, "deviceScaleFactor": DPR, "mobile": True}, sid)
    send(ws, 3, "Emulation.setTouchEmulationEnabled", {"enabled": True, "maxTouchPoints": 1}, sid)
    send(ws, 4, "Emulation.setUserAgentOverride", {"userAgent": UA}, sid)
    # 导航
    send(ws, 5, "Page.navigate", {"url": url}, sid)
    time.sleep(4)
    # 直接删掉 fixed 定位且面积大的遮罩 + 含"开户/立即/下载"广告
    send(ws, 51, "Runtime.evaluate", {
        "expression": "(()=>{let n=0;"
        "for(const e of [...document.querySelectorAll('div,section')]){"
        "const s=getComputedStyle(e),r=e.getBoundingClientRect();"
        "if(s.position==='fixed'&&r.width>250&&r.height>250){e.remove();n++;} "
        "else if(r.width>250&&r.height>250&&/开户|立即|下载|APP/.test(e.innerText||'')){e.remove();n++;}"
        "if(n>12)break;}"
        "return n})()"
    }, sid)
    time.sleep(0.5)
    if scroll:
        send(ws, 6, "Runtime.evaluate", {"expression": "window.scrollTo(0,%d);'ok'" % scroll}, sid)
        time.sleep(1)
    r = send(ws, 7, "Page.captureScreenshot", {"format": "png", "captureBeyondViewport": False}, sid)
    data = r.get("result", {}).get("data")
    if not data:
        print("截图失败", json.dumps(r, ensure_ascii=False)[:300]); return 2
    outdir = str(paths.BROLL / "mobile")
    os.makedirs(outdir, exist_ok=True)
    path = os.path.join(outdir, name + ".png")
    open(path, "wb").write(base64.b64decode(data))
    # 同时记录页面文字，便于核准
    t = send(ws, 8, "Runtime.evaluate", {"expression": "document.body.innerText", "returnByValue": True}, sid)
    txt = t.get("result", {}).get("result", {}).get("value", "")
    open(os.path.join(outdir, name + ".txt"), "w", encoding="utf-8").write(txt)
    ws.close()
    print(json.dumps({"path": path, "size": os.path.getsize(path), "text_len": len(txt),
                      "preview": txt[:300]}, ensure_ascii=False, indent=1))
    return 0


if __name__ == "__main__":
    sys.exit(main())
