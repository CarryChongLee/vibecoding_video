# 【shot_broll_all.py】按 broll_interfaces 清单批量截全部 B-roll 界面（手机模式）。
"""用法：python pipeline/shot_broll_all.py [YYYYMMDD]
输出 shots/mobile/<date>/<id>.png + manifest.json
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
from broll_interfaces import INTERFACES

PORT = 9222
UA = ("Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 "
      "(KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1")
CLEAN = """(()=>{let n=0;
for(const e of [...document.querySelectorAll('div,section')]){
const s=getComputedStyle(e),r=e.getBoundingClientRect();
if(s.position==='fixed'&&r.width>250&&r.height>250){e.remove();n++;}
else if(r.width>250&&r.height>250&&/开户|立即|下载|APP内/.test(e.innerText||'')){e.remove();n++;}
if(n>12)break;}return n})()"""


def conn():
    v = json.load(urllib.request.urlopen("http://127.0.0.1:%d/json/version" % PORT, timeout=5))
    return websocket.create_connection(v["webSocketDebuggerUrl"], timeout=30)


def send(ws, mid, m, p, s=None):
    d = {"id": mid, "method": m, "params": p}
    if s:
        d["sessionId"] = s
    ws.send(json.dumps(d))
    while True:
        r = json.loads(ws.recv())
        if r.get("id") == mid:
            return r


def main():
    day = sys.argv[1] if len(sys.argv) > 1 else time.strftime("%Y%m%d")
    outdir = str(paths.BROLL / "mobile" / day)
    os.makedirs(outdir, exist_ok=True)
    cs.ensure_edge(PORT)
    ws = conn()
    pages = [t for t in json.load(urllib.request.urlopen("http://127.0.0.1:%d/json/list" % PORT)) if t["type"] == "page"]
    sid = send(ws, 1, "Target.attachToTarget", {"targetId": pages[0]["id"], "flatten": True})["result"]["sessionId"]
    send(ws, 2, "Emulation.setDeviceMetricsOverride", {"width": 390, "height": 844, "deviceScaleFactor": 3, "mobile": True}, sid)
    send(ws, 3, "Emulation.setTouchEmulationEnabled", {"enabled": True, "maxTouchPoints": 1}, sid)
    send(ws, 4, "Emulation.setUserAgentOverride", {"userAgent": UA}, sid)

    mid = 10
    results = []
    for it in INTERFACES:
        send(ws, mid, "Page.navigate", {"url": it["url"]}, sid)
        time.sleep(4)
        send(ws, mid + 1, "Runtime.evaluate", {"expression": CLEAN}, sid)
        time.sleep(0.4)
        if it.get("click"):
            send(ws, mid + 2, "Runtime.evaluate", {
                "expression": "(()=>{for(const e of document.querySelectorAll('*')){"
                              "if((e.innerText||'').trim()==='%s'&&e.getBoundingClientRect().width>0)"
                              "{e.click();return 'clicked'}}return 'none'})()" % it["click"]}, sid)
            time.sleep(1.5)
            send(ws, mid + 3, "Runtime.evaluate", {"expression": CLEAN}, sid)
            time.sleep(0.3)
            mid += 4
        else:
            mid += 2
        if it.get("scroll"):
            send(ws, mid, "Runtime.evaluate", {"expression": "window.scrollTo(0,%d);'ok'" % it["scroll"]}, sid)
            time.sleep(0.8)
            mid += 1
        r = send(ws, mid, "Page.captureScreenshot", {"format": "png", "captureBeyondViewport": False}, sid)
        p = os.path.join(outdir, it["file"])
        open(p, "wb").write(base64.b64decode(r["result"]["data"]))
        t = send(ws, mid + 1, "Runtime.evaluate", {"expression": "document.body.innerText", "returnByValue": True}, sid)
        txt = t["result"]["result"]["value"]
        open(os.path.join(outdir, it["id"] + ".txt"), "w", encoding="utf-8").write(txt)
        results.append({"id": it["id"], "name": it["name"], "file": p,
                        "bytes": os.path.getsize(p), "text_len": len(txt)})
        mid += 2
    ws.close()
    mp = os.path.join(outdir, "manifest.json")
    json.dump({"date": day, "mode": "mobile CDP 390x844 DPR3", "interfaces": results},
              open(mp, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print(json.dumps({"manifest": mp, "interfaces": results}, ensure_ascii=False, indent=1))


if __name__ == "__main__":
    main()
