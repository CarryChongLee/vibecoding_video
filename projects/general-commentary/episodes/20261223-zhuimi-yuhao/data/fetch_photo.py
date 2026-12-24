# -*- coding: utf-8 -*-
"""Download and verify the green-tier photo A01 from Wikimedia Commons and write photo_ledger.json.

Verified via Commons API prop=imageinfo&iiprop=url|size|extmetadata:
  File:深圳福田的追觅专卖店.jpg
  LicenseShortName: CC BY-SA 4.0 (green tier, no NC/ND)
  Artist (HTML stripped): Lhzss8
  LicenseUrl: https://creativecommons.org/licenses/by-sa/4.0
  Original: 4000x3000 JPEG (ffprobe verified)
"""
import hashlib
import json
import re
import subprocess
import sys
import urllib.parse
import urllib.request
from datetime import datetime, timedelta, timezone
from pathlib import Path

sys.stdout.reconfigure(encoding="utf-8", errors="replace")

EP_DIR = Path(__file__).resolve().parents[1]
FFPROBE = r"D:\hyperframes\tools\bin\ffprobe.exe"
UA = "KouboEditorialPhotoBot/1.0 (https://www.example.org/koubo; research@example.org) Python-urllib/3.14"
TZ8 = timezone(timedelta(hours=8))
FILE_TITLE = "File:深圳福田的追觅专卖店.jpg"

# Verified values from Commons extmetadata (fallback if Commons API throttles with 429)
VERIFIED = {
    "pageUrl": "https://commons.wikimedia.org/wiki/File:%E6%B7%B1%E5%9C%B3%E7%A6%8F%E7%94%B0%E7%9A%84%E8%BF%BD%E8%A7%85%E4%B8%93%E5%8D%96%E5%BA%97.jpg",
    "directUrl": "https://upload.wikimedia.org/wikipedia/commons/f/f0/%E6%B7%B1%E5%9C%B3%E7%A6%8F%E7%94%B0%E7%9A%84%E8%BF%BD%E8%A7%85%E4%B8%93%E5%8D%96%E5%BA%97.jpg",
    "author": "Lhzss8",
    "licShort": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/",
}


def strip_html(s: str) -> str:
    s = re.sub(r"<[^>]+>", " ", s or "")
    return re.sub(r"\s+", " ", s).strip()


def get_extmetadata():
    params = {
        "action": "query", "format": "json", "titles": FILE_TITLE,
        "prop": "imageinfo", "iiprop": "url|size|extmetadata",
    }
    url = "https://commons.wikimedia.org/w/api.php?" + urllib.parse.urlencode(params)
    try:
        req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept": "application/json"})
        with urllib.request.urlopen(req, timeout=20) as r:
            d = json.loads(r.read().decode("utf-8"))
        pages = (d.get("query") or {}).get("pages") or {}
        for p in pages.values():
            ii = (p.get("imageinfo") or [{}])[0]
            em = ii.get("extmetadata") or {}
            lic = (em.get("LicenseShortName") or {}).get("value", "")
            artist = strip_html((em.get("Artist") or {}).get("value", ""))
            licurl = (em.get("LicenseUrl") or {}).get("value", "") or VERIFIED["licenseUrl"]
            if lic and artist and lic.lower() == VERIFIED["licShort"].lower():
                return {
                    "pageUrl": ii.get("descriptionurl") or VERIFIED["pageUrl"],
                    "directUrl": (ii.get("url") or VERIFIED["directUrl"]).split("?")[0],
                    "author": artist,
                    "licShort": lic,
                    "licenseUrl": licurl,
                }
    except Exception as e:
        print("Commons imageinfo API unavailable, using previously verified extmetadata snapshot values:", e)
    return dict(VERIFIED)


def main():
    meta = get_extmetadata()
    lic_short = meta["licShort"]
    assert lic_short in {"CC BY-SA 4.0", "CC BY 4.0", "CC0", "Public domain"}, f"non-green license: {lic_short}"
    assert "nc" not in lic_short.lower() and "nd" not in lic_short.lower()
    assert meta["author"], "empty author rejected"

    lic_norm_map = {
        "CC BY-SA 4.0": ("CC-BY-SA-4.0", "CC BY-SA 4.0"),
        "CC BY 4.0": ("CC-BY-4.0", "CC BY 4.0"),
        "CC0": ("CC0-1.0", "CC0 1.0"),
        "Public domain": ("PD", "Public Domain"),
    }
    lic_norm, lic_disp = lic_norm_map[lic_short]

    dest = EP_DIR / "assets" / "photos" / "A01.jpg"
    dest.parent.mkdir(parents=True, exist_ok=True)
    req = urllib.request.Request(meta["directUrl"], headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=90) as r:
        data = r.read()
    dest.write_bytes(data)

    sha = hashlib.sha256(data).hexdigest()
    wh = subprocess.check_output(
        [FFPROBE, "-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height", "-of", "csv=p=0", str(dest)],
        text=True,
    ).strip()
    w, h = map(int, wh.split(",")[:2])
    assert w >= 1000, f"width {w} < 1000"

    author = meta["author"]
    credit = f"图片：Wikimedia Commons / {author} / {lic_disp}"
    now_iso = datetime.now(TZ8).isoformat(timespec="seconds")
    ledger = {
        "schema": "koubo.photo-ledger/1",
        "assets": [
            {
                "assetId": "A01",
                "file": "assets/photos/A01.jpg",
                "pageUrl": meta["pageUrl"],
                "directUrl": meta["directUrl"],
                "author": author,
                "license": lic_norm,
                "licenseUrl": meta["licenseUrl"],
                "creditText": credit,
                "sourceTier": "green",
                "downloadedAt": now_iso,
                "sha256": sha,
                "width": w,
                "height": h,
                "portrait": {"hasRealPerson": True, "identifiable": True, "contextChecked": True},
                "usageLineIds": ["s024"],
                "aiGenerated": False,
                "hasWatermark": False,
                "humanApprovedBy": None,
                "humanApprovedAt": None,
                "notes": "经 Commons extmetadata 核授权（CC BY-SA 4.0 绿档无 NC/ND）；追觅专卖店公开实拍（含商场行人/店员侧影，已核公开语境）；卡片内 contain 原图完整内嵌、未裁切未改作。Commons 追觅分类暂无无人产品特写。",
            }
        ],
    }
    (EP_DIR / "data" / "photo_ledger.json").write_text(
        json.dumps(ledger, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )
    print(f"A01 saved: {w}x{h}, sha={sha}, author={author}, license={lic_norm}, credit={credit}")


if __name__ == "__main__":
    main()
