# -*- coding: utf-8 -*-
# 【fetch_material_assets.py】按来源登记抓素材 → 期私有落盘 → 回写需求单 evidence/status → 出报告。
"""用法：
  python pipeline/fetch_material_assets.py projects/daily-recap/episodes/20261224_recap
  python pipeline/fetch_material_assets.py --episode <期目录> --dry-run

数据驱动：<期>/data/material_sources_<date>.json 是来源登记（人工/检索核验后写），
本脚本不内嵌任何业务 URL，也不推公开仓库（CODEBUDDY：素材期私有）。

纪律：
- 只下载登记里明列 url 的图片/原文页；不猜测、不编造 URL。
- 新闻配图默认「需授权登记」，落盘只作参考件，不自动标「已生成/可发布」。
- 只回写 material_needs.json 的 evidence / evidence.files / status / statusNote；
  不改稿、不渲染、不写帧号。
"""
import argparse
import json
import os
import re
import sys
import urllib.request
from datetime import datetime, timezone, timedelta
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
UA = {'User-Agent': 'Mozilla/5.0'}


def now_iso():
    return datetime.now(timezone(timedelta(hours=8))).isoformat(timespec="seconds")


def download(url, dest, dry=False):
    """已存在则跳过（幂等）；失败不中断整批，返回 (ok, 说明)。"""
    if dest.exists() and dest.stat().st_size > 0:
        return True, 'skip(exists)'
    if dry:
        return True, 'dry-run'
    dest.parent.mkdir(parents=True, exist_ok=True)
    try:
        req = urllib.request.Request(url, headers=UA)
        d = urllib.request.urlopen(req, timeout=30).read()
        if len(d) < 512:
            return False, 'too small %dB' % len(d)
        dest.write_bytes(d)
        return True, '%dB' % len(d)
    except Exception as e:
        return False, str(e)[:120]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("episode", nargs="?", help="期目录")
    ap.add_argument("--episode", dest="episode_opt")
    ap.add_argument("--dry-run", action="store_true")
    a = ap.parse_args()
    raw = a.episode_opt or a.episode
    if not raw:
        ap.error("需给期目录")
    ep = Path(raw)
    if not ep.is_absolute():
        ep = ROOT / ep
    ep = ep.resolve()
    date = (re.search(r"(\d{8})", ep.name) or [None, datetime.now().strftime("%Y%m%d")])[1]

    src_path = ep / ("data/material_sources_%s.json" % date)
    need_path = ep / "data/material_needs.json"
    if not src_path.exists() or not need_path.exists():
        print("缺 %s 或 %s；先跑 extract_material_needs.py 并写来源登记" % (need_path.name, src_path.name))
        return 2
    reg = json.load(open(src_path, encoding="utf-8"))
    doc = json.load(open(need_path, encoding="utf-8"))
    needs = {n["id"]: n for n in doc["needs"]}

    log = []
    # 1) 抓取：图片 + 原文 HTML 快照，全部落期私有 assets/material/
    for s in reg.get("sources", []):
        if s.get("htmlSnapshot") and s.get("url"):
            ok, msg = download(s["url"], ep / s["htmlSnapshot"], a.dry_run)
            log.append((s["id"], s["htmlSnapshot"], ok, msg))
        for im in s.get("images", []):
            ok, msg = download(im["url"], ep / im["file"], a.dry_run)
            log.append((s["id"], im["file"], ok, msg))

    # 2) 回写需求单：evidence 三要素 + 落盘文件 + 状态/说明
    touched = set()
    for s in reg.get("sources", []):
        files = ([s["htmlSnapshot"]] if s.get("htmlSnapshot") else []) + [i["file"] for i in s.get("images", [])]
        for nid in s.get("for", []):
            n = needs.get(nid)
            if not n:
                print("WARN 需求单里没有", nid)
                continue
            ev = n.setdefault("evidence", {})
            # 主 evidence 取「权威性最高且有可核验 url」的来源；多条来源在 statusNote 里列全
            if not ev.get("publisher") or (s.get("url") and not ev.get("url")):
                ev.update({k: s.get(k, "") for k in ("publisher", "url", "title", "asOf", "license")})
                ev["capturedAt"] = now_iso()
                if files:
                    ev["file"] = files[0]
            ev.setdefault("files", [])
            for f in files:
                if f not in ev["files"] and (ep / f).exists():
                    ev["files"].append(f)
            notes = [n.get("statusNote", "").strip(), s.get("statusNote", "").strip()]
            n["statusNote"] = " ｜ ".join(x for x in notes if x)
            if s.get("status") == "已找到" and n["status"] == "待找":
                n["status"] = "已找到"
            touched.add(nid)

    for b in reg.get("blocked", []):
        for nid in b.get("for", []):
            n = needs.get(nid)
            if not n:
                continue
            n["statusNote"] = " ｜ ".join(x for x in
                [n.get("statusNote", "").strip(), "受阻：" + b["reason"], b.get("statusNote", "").strip()] if x)
            touched.add(nid)

    # 3) counts 重算（byStatus 变了）
    c = doc["counts"]
    c["byStatus"] = {}
    for n in doc["needs"]:
        c["byStatus"][n["status"]] = c["byStatus"].get(n["status"], 0) + 1
    doc["fetchedAt"] = now_iso()
    doc["fetchSource"] = str(src_path.relative_to(ROOT)).replace("\\", "/")
    if not a.dry_run:
        need_path.write_text(json.dumps(doc, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")

    # 4) 抓取报告（人看，落 data/）
    lines = ["# 素材抓取报告 · %s" % ep.name, "",
             "时间：%s ｜ 来源登记：`%s`" % (now_iso(), src_path.relative_to(ROOT)),
             "产物落点：`%s`（期私有，不推公开看板仓库）" % "assets/material/", "",
             "## 下载结果", "", "| 来源 | 文件 | 结果 |", "|---|---|---|"]
    for sid, f, ok, msg in log:
        lines.append("| %s | `%s` | %s %s |" % (sid, f, "✓" if ok else "✕", msg))
    lines += ["", "## 需求状态变化", "", "| 需求 | 状态 | 已核来源 / 落盘文件 |", "|---|---|---|"]
    for nid in sorted(touched):
        n = needs[nid]
        ev = n.get("evidence", {})
        files = ", ".join("`%s`" % x for x in ev.get("files", [])) or "—"
        lines.append("| %s | %s | %s %s ｜ %s |" % (
            nid, n["status"], ev.get("publisher", "—"), ("(" + ev.get("asOf", "") + ")") if ev.get("asOf") else "", files))
    lines += ["", "## 受阻（需本机执行）", ""]
    for b in reg.get("blocked", []):
        lines.append("- **%s**：%s" % (b["channel"], b["reason"]))
        if b.get("statusNote"):
            lines.append("  - 动作：%s" % b["statusNote"])
    lines += ["", "## 合规", "",
              "- 新闻配图/媒体图表默认「需授权登记，默认不可商用」，落盘仅作参考件，进成片前须登记授权或改自研重绘。",
              "- 官方文件引用保留 publisher + url + asOf 与出处抬头，不裁切、不断章取义。",
              "- 未取得可核验 URL 的来源（如央行公告）留空 evidence.url，不编造。",
              "- 行情界面 403 被挡时不编盘面数字，文字口径另以 close 快照 + 财联社收评核对。",
              "- 全部下载件留在期私有目录，不推送公开 Pages 仓库。", ""]
    report = ep / ("data/material_fetch_report_%s.md" % date)
    if not a.dry_run:
        report.write_text("\n".join(lines), encoding="utf-8")

    ok_n = sum(1 for _, _, o, _ in log if o)
    print("saved", need_path, "| report", report)
    print(json.dumps({"downloads": len(log), "ok": ok_n, "failed": len(log) - ok_n,
                      "needsTouched": len(touched), "byStatus": c["byStatus"],
                      "dryRun": a.dry_run}, ensure_ascii=False, indent=1))
    return 0 if ok_n == len(log) else 2


if __name__ == "__main__":
    sys.exit(main())
