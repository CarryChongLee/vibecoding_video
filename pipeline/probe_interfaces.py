# 【probe_interfaces.py】批量探测并截图东财 wap 各候选界面，供确认 B-roll 界面清单。
"""用法：python pipeline/probe_interfaces.py
输出 shots/mobile/probe_*.png + 每张的页面文字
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
OUT = str(paths.BROLL / "mobile")
URL = "https://wap.eastmoney.com/quote/index.html"


def conn():
    v = json.load(urllib.request.urlopen("http://127.0.0.1:%d/json/version" % PORT))
    return websocket.create_connection(v["webSocketDebuggerUrl"], timeout=30)


def send(ws, mid, method, params, sid=None):
    p = {"id": mid, "method": method, "params": params}
    if sid:
        p["sessionId"] = sid
    ws.send(json.dumps(p))
    while True:
        r = json.loads(ws.recv())
        if r.get("id") == mid:
            return r


CLEAN = """(()=>{let n=0;
for(const e of [...document.querySelectorAll('div,section')]){
const s=getComputedStyle(e),r=e.getBoundingClientRect();
if(s.position==='fixed'&&r.width>250&&r.height>250){e.remove();n++;}
else if(r.width>250&&r.height>250&&/开户|立即|下载|APP内/.test(e.innerText||'')){e.remove();n++;}
if(n>12)break;}return n})()"""


def shot(ws, mid, sid, name, scroll=0, click=None):
    if click:
        send(ws, mid, "Runtime.evaluate", {
            "expression": "(()=>{for(const e of document.querySelectorAll('div,span,a,li')){"
                          "if((e.innerText||'').trim()==='%s'&&e.getBoundingClientRect().width>0){e.click();return 'clicked'}}return 'none'})()" % click,
            "returnByValue": True}, sid)
        time.sleep(1.5)
        send(ws, mid + 1, "Runtime.evaluate", {"expression": CLEAN}, sid)
        time.sleep(0.4)
        m = mid + 2
    else:
        m = mid
    if scroll:
        send(ws, m, "Runtime.evaluate", {"expression": "window.scrollTo(0,%d);'ok'" % scroll}, sid)
        time.sleep(0.8)
        m += 1
    r = send(ws, m, "Page.captureScreenshot", {"format": "png", "captureBeyondViewport": False}, sid)
    data = r.get("result", {}).get("data")
    if not data:
        return None
    p = os.path.join(OUT, "probe_" + name + ".png")
    open(p, "wb").write(base64.b64decode(data))
    t = send(ws, m + 1, "Runtime.evaluate", {"expression": "document.body.innerText", "returnByValue": True}, sid)
    txt = t.get("result", {}).get("result", {}).get("value", "")
    open(os.path.join(OUT, "probe_" + name + ".txt"), "w", encoding="utf-8").write(txt)
    return {"path": p, "bytes": os.path.getsize(p), "text": txt[:200]}


def main():
    os.makedirs(OUT, exist_ok=True)
    cs.ensure_edge(PORT)
    ws = conn()
    pages = [t for t in json.load(urllib.request.urlopen("http://127.0.0.1:%d/json/list" % PORT)) if t["type"] == "page"]
    tid = pages[0]["id"]
    sid = send(ws, 1, "Target.attachToTarget", {"targetId": tid, "flatten": True})["result"]["sessionId"]
    send(ws, 2, "Emulation.setDeviceMetricsOverride", {"width": 390, "height": 844, "deviceScaleFactor": 3, "mobile": True}, sid)
    send(ws, 3, "Emulation.setTouchEmulationEnabled", {"enabled": True, "maxTouchPoints": 1}, sid)
    send(ws, 4, "Emulation.setUserAgentOverride", {"userAgent": UA}, sid)
    send(ws, 5, "Page.navigate", {"url": URL}, sid)
    time.sleep(4)
    send(ws, 6, "Runtime.evaluate", {"expression": CLEAN}, sid)
    time.sleep(0.5)

    results = {}
    # 界面1：首页上半屏
    results["home_top"] = shot(ws, 10, sid, "home_top", scroll=0)
    # 界面2：首页中屏（行业+概念板块，无个股）
    results["home_sector"] = shot(ws, 20, sid, "home_sector", scroll=560)
    # 界面3：沪深京市场净流入榜（点净流入）
    results["flow_rank"] = shot(ws, 30, sid, "flow_rank", scroll=1050, click="净流入")
    # 界面4：行业板块页（点板块tab）
    results["board_tab"] = shot(ws, 50, sid, "board_tab", scroll=0, click="板块")
    ws.close()
    print(json.dumps(results, ensure_ascii=False, indent=1))


if __name__ == "__main__":
    main()
