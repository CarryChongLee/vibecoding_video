# -*- coding: utf-8 -*-
"""Build episode-private DataV world map geometry, Dreame market points and source ledger.

Inputs:
  - world-atlas@2.0.2 countries-110m.json fetched in-memory from npmmirror tarball
    (Natural Earth 110m, public domain); TopoJSON decoded with stdlib only.
  - Four publicly named Dreame market sources verified by WebSearch; this script
    additionally attempts a direct urllib fetch and records the honest status.

Outputs (all inside this episode directory):
  data/world_map_paths.json
  data/dreame_map_points.json
  data/map_demo_sources.json
"""
import hashlib
import html
import io
import json
import re
import sys
import tarfile
import urllib.error
import urllib.request
from datetime import datetime, timedelta, timezone
from pathlib import Path

sys.stdout.reconfigure(encoding="utf-8", errors="replace")

EP_DIR = Path(__file__).resolve().parents[1]
DATA_DIR = EP_DIR / "data"
ATLAS_URL = "https://registry.npmmirror.com/world-atlas/-/world-atlas-2.0.2.tgz"
ATLAS_MEMBER = "package/countries-110m.json"
VIEW_W, VIEW_H = 1000.0, 500.0
ANTIMERIDIAN_JUMP = 500.0
TZ8 = timezone(timedelta(hours=8))
UA = (
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
    "(KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
)

SOURCES = [
    {
        "id": "D1",
        "label": "追觅官网 About（ dreametech.com.hk ）",
        "url": "https://www.dreametech.com.hk/pages/about-dreame",
        "quote": "目前在...120多个国家地区，包括中国、美国、德国、法国、韩国等",
        "checkTerms": ["120", "中国", "美国", "德国", "法国", "韩国"],
    },
    {
        "id": "D2",
        "label": "追觅商城发展历程（ mall.dreame.tech ）",
        "url": "https://mall.dreame.tech/introDetail/9",
        "quote": "覆盖中国、美国、德国、日本等100余个国家和地区；2023年进驻中东非、印度、南美等新兴市场；2025年将在北美、法国、西班牙、日本、韩国、澳大利亚、东南亚、中东等国家和地区开设全新的销售和服务中心",
        "checkTerms": ["中国", "美国", "德国", "日本", "印度", "西班牙", "澳大利亚", "韩国", "法国"],
    },
    {
        "id": "D3",
        "label": "华商网 2026-06-24 达沃斯报道（来源追觅科技）",
        "url": "https://news.hsw.cn/system/2026/0624/1939120.shtml",
        "quote": "旗下产品覆盖120余个国家和地区，包括中国、美国、德国、法国、韩国等；2025年海外营收占比近80%",
        "checkTerms": ["120", "中国", "美国", "德国", "法国", "韩国", "80%"],
    },
    {
        "id": "D4",
        "label": "追觅介绍页（ dreametechcn.com ）",
        "url": "https://dreametechcn.com/about.html",
        "quote": "在德国、美国、日本、韩国等国家设立了海外分公司或办事处",
        "checkTerms": ["德国", "美国", "日本", "韩国"],
    },
]

# 9 countries explicitly named in the public sources above (not the full 120-country list).
# lon/lat are country-center or major-city coordinates; cross-checked against decoded bboxes.
POINTS = [
    {"iso3": "CHN", "nameZh": "中国", "name": "China",
     "lon": 104.0, "lat": 35.0, "sourceIdx": [0, 1, 2],
     "evidence": "官网 About 与华商网报道均点名中国，商城发展历程亦列中国为重点覆盖市场"},
    {"iso3": "USA", "nameZh": "美国", "name": "United States of America",
     "lon": -98.0, "lat": 39.0, "sourceIdx": [0, 1, 2, 3],
     "evidence": "四份公开资料均点名美国，介绍页称在当地设海外分公司或办事处"},
    {"iso3": "DEU", "nameZh": "德国", "name": "Germany",
     "lon": 10.4, "lat": 51.2, "sourceIdx": [0, 1, 2, 3],
     "evidence": "官网与报道点名德国，介绍页称设海外分公司或办事处"},
    {"iso3": "FRA", "nameZh": "法国", "name": "France",
     "lon": 2.2, "lat": 46.6, "sourceIdx": [0, 1, 2],
     "evidence": "官网 About 与华商网点名法国，商城发展历程称 2025 年将在法国开设销售和服务中心"},
    {"iso3": "KOR", "nameZh": "韩国", "name": "South Korea",
     "lon": 127.8, "lat": 36.5, "sourceIdx": [0, 1, 2, 3],
     "evidence": "官网与报道点名韩国，介绍页称设海外分公司或办事处"},
    {"iso3": "JPN", "nameZh": "日本", "name": "Japan",
     "lon": 138.3, "lat": 36.2, "sourceIdx": [1, 3],
     "evidence": "商城发展历程列日本为覆盖市场，介绍页称在当地设海外分公司或办事处"},
    {"iso3": "ESP", "nameZh": "西班牙", "name": "Spain",
     "lon": -3.7, "lat": 40.4, "sourceIdx": [1],
     "evidence": "商城发展历程称 2025 年将在西班牙开设全新销售和服务中心"},
    {"iso3": "AUS", "nameZh": "澳大利亚", "name": "Australia",
     "lon": 134.0, "lat": -25.0, "sourceIdx": [1],
     "evidence": "商城发展历程称 2025 年将在澳大利亚开设全新销售和服务中心"},
    {"iso3": "IND", "nameZh": "印度", "name": "India",
     "lon": 79.0, "lat": 22.0, "sourceIdx": [1],
     "evidence": "商城发展历程称 2023 年进驻印度等新兴市场"},
]


def project(lon, lat):
    """Equirectangular projection into viewBox 1000 x 500 (y downward)."""
    return (lon + 180.0) / 360.0 * VIEW_W, (90.0 - lat) / 180.0 * VIEW_H


def fetch_bytes(url, timeout=30):
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return resp.status, resp.read()


def decode_topojson(topo):
    """Decode quantized TopoJSON arcs into [lon, lat] point lists (stdlib only)."""
    tr = topo.get("transform")
    arcs = topo["arcs"]

    def decode_arc(arc):
        x = y = 0
        out = []
        for dx, dy in arc:
            x += dx
            y += dy
            if tr:
                lon = x * tr["scale"][0] + tr["translate"][0]
                lat = y * tr["scale"][1] + tr["translate"][1]
            else:
                lon, lat = float(x), float(y)
            out.append((lon, lat))
        return out

    decoded = [decode_arc(a) for a in arcs]

    def stitch(arc_indices):
        pts = []
        for idx in arc_indices:
            seg = decoded[idx] if idx >= 0 else list(reversed(decoded[~idx]))
            if pts and seg and pts[-1] == seg[0]:
                pts.extend(seg[1:])
            else:
                pts.extend(seg)
        return pts

    def rings_of(geom):
        t = geom.get("type")
        if t == "GeometryCollection":
            for g in geom.get("geometries", []):
                yield from rings_of(g)
        elif t == "Polygon":
            for ring in geom.get("arcs", []):
                yield stitch(ring)
        elif t == "MultiPolygon":
            for poly in geom.get("arcs", []):
                for ring in poly:
                    yield stitch(ring)

    return rings_of


def clean_points(pts):
    """Round to 1 decimal and drop consecutive duplicates / invalid coords."""
    out = []
    for lon, lat in pts:
        if not (-180.0001 <= lon <= 180.0001 and -90.0001 <= lat <= 90.0001):
            continue
        x, y = project(lon, lat)
        p = (round(x, 1), round(y, 1))
        if not out or out[-1] != p:
            out.append(p)
    return out


def ring_area(pts):
    """Shoelace area of a projected ring (used to filter degenerate slivers)."""
    if len(pts) < 3:
        return 0.0
    s = 0.0
    for i in range(len(pts) - 1):
        s += pts[i][0] * pts[i + 1][1] - pts[i + 1][0] * pts[i][1]
    return abs(s) * 0.5


def unwrap_ring(pts):
    """Unwrap x across the +/-180 deg seam using shortest raw delta."""
    ux = [pts[0][0]]
    for i in range(1, len(pts)):
        d = pts[i][0] - pts[i - 1][0]
        if d > ANTIMERIDIAN_JUMP:
            d -= VIEW_W
        elif d < -ANTIMERIDIAN_JUMP:
            d += VIEW_W
        ux.append(ux[-1] + d)
    return [(ux[i], pts[i][1]) for i in range(len(pts))]


def clip_x(poly, bound, keep_greater):
    """Sutherland-Hodgman clip of a polygon against a vertical line."""
    out = []
    n = len(poly)
    for i in range(n):
        a, b = poly[i - 1], poly[i]
        ain = a[0] >= bound if keep_greater else a[0] <= bound
        bin_ = b[0] >= bound if keep_greater else b[0] <= bound
        if bin_:
            if not ain:
                t = (bound - a[0]) / (b[0] - a[0])
                out.append((bound, a[1] + t * (b[1] - a[1])))
            out.append(b)
        elif ain:
            t = (bound - a[0]) / (b[0] - a[0])
            out.append((bound, a[1] + t * (b[1] - a[1])))
    return out


def ring_to_path(pts):
    """Build SVG path for one ring, clipping antimeridian-wrapping rings to the map.

    Natural Earth 110m rings that touch +/-180 deg contain artificial jumps
    between x=0 and x=1000. Unwrapping x into continuous cylinder coordinates
    and Sutherland-Hodgman clipping against each 1000-wide world strip yields
    clean polygons closed along the map border, with no cross-map chord.
    """
    if len(pts) >= 2 and pts[0] == pts[-1]:
        pts = pts[:-1]
    if len(pts) < 3 or ring_area(pts + [pts[0]]) < 0.6:
        return "", None

    poly = unwrap_ring(pts)
    drift = poly[-1][0] - poly[0][0]
    if abs(drift) > 0.05 and abs(abs(drift) - VIEW_W) < 10.0:
        # Full cylinder wrap (e.g. Antarctica): append a shifted copy to close.
        poly = poly + [(x - drift, y) for x, y in poly]

    min_x = min(p[0] for p in poly)
    max_x = max(p[0] for p in poly)
    k0 = int(min_x // VIEW_W)
    k1 = int(max_x // VIEW_W)
    parts = []
    bboxes = []
    for k in range(k0, k1 + 1):
        clipped = clip_x(clip_x(poly, k * VIEW_W, True), (k + 1) * VIEW_W, False)
        clean = []
        for x, y in clipped:
            p = (round(x - k * VIEW_W, 1), round(y, 1))
            if not clean or clean[-1] != p:
                clean.append(p)
        if len(clean) > 1 and clean[0] == clean[-1]:
            clean.pop()
        if len(clean) < 3 or ring_area(clean + [clean[0]]) < 0.6:
            continue
        if any(abs(b[0] - a[0]) > ANTIMERIDIAN_JUMP for a, b in zip(clean, clean[1:])):
            continue
        parts.append("M" + "L".join(f"{x:g},{y:g}" for x, y in clean) + "Z")
        bboxes.append((min(p[0] for p in clean), min(p[1] for p in clean),
                       max(p[0] for p in clean), max(p[1] for p in clean)))
    if not parts:
        return "", None
    bb = (min(b[0] for b in bboxes), min(b[1] for b in bboxes),
          max(b[2] for b in bboxes), max(b[3] for b in bboxes))
    return "".join(parts), bb


def build_geometry():
    status, blob = fetch_bytes(ATLAS_URL, timeout=45)
    sha = hashlib.sha256(blob).hexdigest()
    print(f"[atlas] HTTP {status}, {len(blob)} bytes, sha256={sha[:16]}")
    with tarfile.open(fileobj=io.BytesIO(blob), mode="r:gz") as tf:
        topo = json.loads(tf.extractfile(ATLAS_MEMBER).read().decode("utf-8"))
    print(f"[atlas] objects={list(topo['objects'].keys())}, arcs={len(topo['arcs'])}")

    geoms = topo["objects"]["countries"]["geometries"]
    rings_of = decode_topojson(topo)
    countries = []
    bboxes = {}
    jump_countries = []
    for g in geoms:
        name = g.get("properties", {}).get("name") or ""
        cid = str(g.get("id", ""))
        direct_rings = list(rings_of(g))
        ds = []
        cbb = None
        for raw in direct_rings:
            pts = clean_points(raw)
            d, bb = ring_to_path(pts)
            if d:
                ds.append(d)
                if bb:
                    cbb = bb if cbb is None else (
                        min(cbb[0], bb[0]), min(cbb[1], bb[1]),
                        max(cbb[2], bb[2]), max(cbb[3], bb[3]))
            raw_jumps = sum(1 for i in range(1, len(pts)) if abs(pts[i][0] - pts[i - 1][0]) > ANTIMERIDIAN_JUMP)
            if raw_jumps:
                jump_countries.append((name, raw_jumps))
        if ds:
            countries.append({"id": cid, "name": name, "d": "".join(ds)})
            bboxes[name] = cbb
    print(f"[atlas] countries={len(countries)}, antimeridian-jump rings={len(jump_countries)}")
    if jump_countries:
        print("[atlas] jump countries:", jump_countries[:20])

    world = {
        "schema": "koubo.world-map-paths/1",
        "viewBox": [0, 0, 1000, 500],
        "source": {
            "url": ATLAS_URL,
            "dataset": "world-atlas@2.0.2 countries-110m (Natural Earth, public domain)",
            "projection": "equirectangular",
            "sha256": sha,
        },
        "countries": countries,
    }
    (DATA_DIR / "world_map_paths.json").write_text(
        json.dumps(world, ensure_ascii=False, separators=(",", ":")), encoding="utf-8", newline="\n")
    return world, bboxes


def strip_html(text):
    text = re.sub(r"<(script|style)[^>]*>.*?</\1>", " ", text, flags=re.S | re.I)
    text = re.sub(r"<[^>]+>", " ", text)
    return re.sub(r"\s+", " ", html.unescape(text)).strip()


def verify_sources():
    now = datetime.now(TZ8).strftime("%Y-%m-%dT%H:%M:%S+08:00")
    records = []
    for s in SOURCES:
        rec = {
            "id": s["id"],
            "label": s["label"],
            "url": s["url"],
            "quote": s["quote"],
            "retrievedAt": now,
            "verifiedBy": "lead WebSearch 核对（公开网页原文表述）",
        }
        try:
            st, blob = fetch_bytes(s["url"], timeout=12)
            try:
                text = blob.decode("utf-8")
            except UnicodeDecodeError:
                text = blob.decode("gb18030", errors="replace")
            plain = strip_html(text)
            hits = [t for t in s["checkTerms"] if t in plain]
            rec["directFetchStatus"] = "ok" if hits else "ok_no_keyword_hit"
            rec["httpStatus"] = st
            rec["matchedTerms"] = hits
            m = re.search(r".{0,40}(?:120|100余|印度|西班牙).{0,60}", plain)
            if m:
                rec["matchedSnippet"] = m.group(0)
        except Exception as e:
            rec["directFetchStatus"] = "failed"
            rec["reason"] = f"{type(e).__name__}: {str(e)[:160]}"
        print(f"[source] {s['id']} {rec['directFetchStatus']} "
              f"{rec.get('httpStatus', '')} {rec.get('matchedTerms', rec.get('reason', ''))}")
        records.append(rec)
    return records


def build_points(bboxes):
    out = []
    for p in POINTS:
        x, y = project(p["lon"], p["lat"])
        bb = bboxes.get(p["name"])
        item = {
            "iso3": p["iso3"],
            "nameZh": p["nameZh"],
            "name": p["name"],
            "lon": p["lon"],
            "lat": p["lat"],
            "x": round(x, 1),
            "y": round(y, 1),
            "evidence": p["evidence"],
            "sourceIdx": p["sourceIdx"],
        }
        out.append(item)
        if bb:
            in_bbox = bb[0] <= x <= bb[2] and bb[1] <= y <= bb[3]
            dx = max(bb[0] - x, 0, x - bb[2])
            dy = max(bb[1] - y, 0, y - bb[3])
            dist = round((dx * dx + dy * dy) ** 0.5, 1)
            print(f"[point] {p['nameZh']:<5} {p['name']:<28} "
                  f"({x:6.1f},{y:6.1f}) bbox={tuple(round(v, 1) for v in bb)} "
                  f"inside={in_bbox} distOut={dist}")
        else:
            print(f"[point] MISSING BBOX for {p['name']}")
    return {
        "schema": "koubo.map-points/1",
        "claim": {"text": "覆盖 120 多个国家", "sourceId": "S3", "note": "京东声明援引第三方数据"},
        "disclaimer": "公开资料点名的重点市场示意（非 120 国完整名单）",
        "points": out,
    }


def main():
    world, bboxes = build_geometry()
    pts = build_points(bboxes)
    sources = verify_sources()
    sources.append({
        "id": "ICON",
        "label": "追觅地图示意标记图标",
        "iconNote": (
            "assets/photos/dreame_pin.svg 为自制「示意标记，非官方商标文件，可替换」；"
            "Wikimedia Commons 检索到 File:Logo of Dreame.svg（CC BY-SA 4.0，"
            "https://commons.wikimedia.org/wiki/File:Logo_of_Dreame.svg ，作者 Dreame Technology，"
            "需署名且相同方式共享），但当前网络无法下载 upload.wikimedia.org 文件，"
            "且该图为 120x16 文字标而非地图圆徽，故未直接嵌入。用户如需官方商标请自行替换并遵守 CC BY-SA 4.0 署名要求。"
        ),
        "commonsSearch": {
            "api": "https://commons.wikimedia.org/w/api.php?action=query&format=json&generator=search&gsrnamespace=6&gsrlimit=10&gsrsearch=Dreame%20logo&prop=imageinfo&iiprop=url|extmetadata",
            "reachable": "via WebFetch",
            "candidate": "File:Logo of Dreame.svg (CC BY-SA 4.0, 120x16)",
            "directDownload": "failed (upload.wikimedia.org unreachable from local urllib/WebFetch)",
        },
    })
    (DATA_DIR / "dreame_map_points.json").write_text(
        json.dumps(pts, ensure_ascii=False, indent=2), encoding="utf-8", newline="\n")
    (DATA_DIR / "map_demo_sources.json").write_text(
        json.dumps({"schema": "koubo.map-demo-sources/1", "sources": sources},
                   ensure_ascii=False, indent=2), encoding="utf-8", newline="\n")

    # Self-check: reload all three JSON files, verify path syntax and point geometry.
    for fname in ("world_map_paths.json", "dreame_map_points.json", "map_demo_sources.json"):
        reloaded = json.loads((DATA_DIR / fname).read_text(encoding="utf-8"))
        assert isinstance(reloaded, dict)
    assert world["viewBox"] == [0, 0, 1000, 500]
    by_name = {c["name"]: c for c in world["countries"]}
    max_seg = 0.0
    for c in world["countries"]:
        d = c["d"]
        assert d and d.startswith("M") and "NaN" not in d and "Infinity" not in d
        for sub in d.split("M")[1:]:
            coords = [tuple(map(float, pair.split(","))) for pair in sub.rstrip("Z").split("L")]
            for (x0, y0), (x1, y1) in zip(coords, coords[1:]):
                max_seg = max(max_seg, abs(x1 - x0))
                assert abs(x1 - x0) <= ANTIMERIDIAN_JUMP, f"cross-map segment in {c['name']}"
            assert all(-1 <= x <= 1001 and -1 <= y <= 501 for x, y in coords)
    print(f"[check] max intra-path |dx| = {max_seg:.1f} (no cross-map chord)")
    for p in pts["points"]:
        assert p["name"] in by_name, f"missing country: {p['name']}"
        assert 0 <= p["x"] <= 1000 and 0 <= p["y"] <= 500
        inside = False
        for sub in by_name[p["name"]]["d"].split("M")[1:]:
            poly = [tuple(map(float, pair.split(","))) for pair in sub.rstrip("Z").split("L")]
            j = len(poly) - 1
            for i in range(len(poly)):
                xi, yi = poly[i]
                xj, yj = poly[j]
                if (yi > p["y"]) != (yj > p["y"]) and p["x"] < (xj - xi) * (p["y"] - yi) / (yj - yi) + xi:
                    inside = not inside
                j = i
        print(f"[check] {p['nameZh']} inside_polygon={inside}")
        assert inside, f"point not inside {p['name']} polygon"
    print(f"[check] OK: {len(world['countries'])} countries, {len(pts['points'])} points")


if __name__ == "__main__":
    main()
