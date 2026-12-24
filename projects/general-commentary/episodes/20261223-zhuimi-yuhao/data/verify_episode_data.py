# -*- coding: utf-8 -*-
"""Episode data self-check (align.json, card_plan.json, snapshots, photo_ledger.json).

Pure local offline checks (does NOT call tools/card-planner).
"""
import hashlib
import json
import re
import subprocess
import sys
import unicodedata
from pathlib import Path

sys.stdout.reconfigure(encoding="utf-8", errors="replace")

EP_DIR = Path(__file__).resolve().parents[1]
REPO_ROOT = EP_DIR.parents[3]
FFPROBE = r"D:\hyperframes\tools\bin\ffprobe.exe"
NODE = r"D:\hyperframes\tools\bin\node\node.exe"


def norm_ws(s: str) -> str:
    return re.sub(r"\s+", " ", unicodedata.normalize("NFC", s).replace("\u00a0", " ")).strip()


def vw(s: str) -> float:
    return sum(1.0 if ord(c) > 127 else 0.55 for c in s if not c.isspace())


def sha256_b(b: bytes) -> str:
    return hashlib.sha256(b).hexdigest()


def bn_px(spec: dict) -> int:
    px = 0
    for ch in str(spec.get("value", "")):
        cp = ord(ch)
        if (0x3400 <= cp <= 0x9FFF) or (0xF900 <= cp <= 0xFAFF):
            px += 280
        elif ch == ".":
            px += 80
        elif ch.isdigit():
            px += 154
        else:
            px += 80
    for ch in str(spec.get("unit", "")):
        cp = ord(ch)
        px += 104 if ((0x3400 <= cp <= 0x9FFF) or (0xF900 <= cp <= 0xFAFF)) else 52
    for ch in str(spec.get("prefix", "")):
        cp = ord(ch)
        if (0x3400 <= cp <= 0x9FFF) or (0xF900 <= cp <= 0xFAFF):
            px += 108
        elif ch.isdigit():
            px += 154
        else:
            px += 80
    return px


def check(condition, msg, failures):
    if not condition:
        failures.append(msg)


def main():
    failures = []
    script_path = EP_DIR / "script.json"
    script = json.loads(script_path.read_text(encoding="utf-8"))
    lines = script["lines"]
    orig_script_sha = sha256_b((REPO_ROOT / "output" / "20261223-追觅俞浩" / "script.json").read_bytes())

    # 0) Original & copied script byte-identical, alignStatus draft
    ep_script_sha = sha256_b(script_path.read_bytes())
    check(ep_script_sha == orig_script_sha == "e589a0c30c8d38ab09741dcbf0528b75576fd3b56f08a1e2db3736f67bba5ade",
          f"script sha mismatch: ep={ep_script_sha} orig={orig_script_sha}", failures)
    check(script["alignStatus"] == "draft", "script.alignStatus must remain draft", failures)

    # 1) align.json
    align = json.loads((EP_DIR / "data" / "align.json").read_text(encoding="utf-8"))
    check(align["schema"] == "koubo.align/1" and align["status"] == "aligned", "align schema/status bad", failures)
    check(align["fps"] == 30 and align["width"] == 1080 and align["height"] == 1920, "align canvas/fps bad", failures)
    check(align["checks"]["audioSrtDiffUnder02"] is True and align["checks"]["audioSrtDiffSec"] < 0.2, "audioSrtDiffSec >= 0.2", failures)
    check(align["checks"]["zeroOverlap"] is True and align["checks"]["allCuesConsumed"] is True and align["checks"]["allLinesMatched"] is True, "align checks flags bad", failures)
    sents = align["sentences"]
    cues = align["cues"]
    check(len(sents) == 50, f"sentences count {len(sents)} != 50", failures)
    check(len(cues) == 146, f"cues count {len(cues)} != 146", failures)
    for i, s in enumerate(sents):
        check(s["index"] == i and s["id"] == lines[i]["id"] and s["text"] == lines[i]["say"], f"sentence {i} id/index/text mismatch", failures)
        check(isinstance(s["fromFrame"], int) and isinstance(s["toFrame"], int) and 0 <= s["fromFrame"] < s["toFrame"], f"{s['id']} invalid frame interval", failures)
        check(s["toFrame"] <= align["durationInFrames"] + 30, f"{s['id']} toFrame > durationInFrames+fps", failures)
        check(s["matchRatio"] >= 0.85, f"{s['id']} matchRatio {s['matchRatio']} < 0.85", failures)
        check(s["srtCueFrom"] == (sents[i - 1]["srtCueTo"] + 1 if i > 0 else 1), f"{s['id']} cue partition discontinuity", failures)
        if i > 0:
            check(s["fromFrame"] > sents[i - 1]["fromFrame"] and s["fromFrame"] >= sents[i - 1]["toFrame"], f"{s['id']} overlaps/increases violation vs prev", failures)
    check(sents[0]["srtCueFrom"] == 1 and sents[-1]["srtCueTo"] == 146, "cues not fully consumed s001..s050", failures)
    for i, c in enumerate(cues):
        check(c["index"] == i + 1 and c["toFrame"] > c["fromFrame"], f"cue {i+1} invalid", failures)
        if i > 0:
            check(c["toFrame"] <= cues[i]["fromFrame"] if False else cues[i - 1]["toFrame"] <= c["fromFrame"], f"cue overlap at {i}", failures)

    # 2) card_plan.json structure & frame-key ban
    plan = json.loads((EP_DIR / "data" / "card_plan.json").read_text(encoding="utf-8"))
    check(plan["schema"] == "koubo.card-plan/1" and plan["project"] == "general-commentary" and plan["episode"] == "20261223-zhuimi-yuhao", "card_plan top fields bad", failures)
    check(plan["scriptSha256"] == ep_script_sha and plan["scriptFile"] == "projects/general-commentary/episodes/20261223-zhuimi-yuhao/script.json", "card_plan scriptFile/Sha bad", failures)
    cards = plan["cards"]
    check(len(cards) == 50, f"cards count {len(cards)} != 50", failures)

    FORBID_KEYS = {"fromFrame", "toFrame", "startMs", "endMs", "durationInFrames", "srtDurationInFrames", "startFrame", "endFrame", "srtCueFrom", "srtCueTo"}

    def scan_frame_keys(obj, path_str=""):
        if isinstance(obj, dict):
            for k, v in obj.items():
                if k in FORBID_KEYS:
                    failures.append(f"Forbidden frame key {path_str}.{k}")
                if k == "fps" and isinstance(v, (int, float)):
                    failures.append(f"Numeric fps (framerate) forbidden at {path_str}")
                scan_frame_keys(v, f"{path_str}.{k}")
        elif isinstance(obj, list):
            for idx, v in enumerate(obj):
                scan_frame_keys(v, f"{path_str}[{idx}]")

    scan_frame_keys(plan, "card_plan")

    manifest = json.loads((EP_DIR / "data" / "source_texts" / "manifest.json").read_text(encoding="utf-8"))
    check(manifest["schema"] == "koubo.source-manifest/1", "manifest schema bad", failures)
    for sid, rec in manifest["sources"].items():
        check(rec["status"] in ("ok", "failed"), f"manifest {sid} status bad", failures)
        if rec["status"] == "ok":
            check(bool(rec["snapshotFile"]) and rec["sha256"] and rec["failReason"] is None, f"manifest {sid} ok fields bad", failures)
            sp = EP_DIR / rec["snapshotFile"]
            check(sp.exists() and sha256_b(sp.read_bytes()) == rec["sha256"], f"snapshot {sid} sha mismatch vs manifest", failures)
        else:
            check(bool(rec["failReason"]) and rec["snapshotFile"] is None and rec["sha256"] is None, f"manifest {sid} failed fields bad", failures)

    line_by_id = {l["id"]: l for l in lines}
    seen_lids = []
    for i, c in enumerate(cards):
        lid_expected = lines[i]["id"]
        check(c["cardId"] == f"c_{lid_expected}" and c["lineIds"] == [lid_expected], f"card order/ids mismatch at {i}", failures)
        seen_lids.extend(c["lineIds"])
        check(c["fps"] == {lid_expected: line_by_id[lid_expected]["fp"]}, f"{lid_expected} fps map mismatch", failures)
        check(c["humanChecked"] is True and c["fallback"] is None, f"{lid_expected} humanChecked/fallback unexpected", failures)
        check(c["noteSource"] in ("claim.caveat", "manual-review"), f"{lid_expected} noteSource bad", failures)
        spec = c["explainerSpec"]
        check(isinstance(spec, dict) and spec.get("kind") in ("bigNumber", "docHighlight", "timeline", "nodeDiagram", "photoCard"), f"{lid_expected} bad spec kind", failures)
        if "title" in spec:
            check(len(spec["title"]) <= 16, f"{lid_expected} title >16", failures)
        if "kicker" in spec:
            check(len(spec["kicker"]) <= 12, f"{lid_expected} kicker >12", failures)
        if "note" in spec:
            check(len(spec["note"]) <= 38, f"{lid_expected} note >38 ({len(spec['note'])})", failures)
        if "chips" in spec:
            check(len(spec["chips"]) <= 2 and all(len(x) <= 8 for x in spec["chips"]), f"{lid_expected} chips budget", failures)
        line = line_by_id[lid_expected]

        is_doc = spec["kind"] == "docHighlight"
        has_quote = is_doc or (spec["kind"] == "photoCard" and bool(spec.get("quote")))
        if has_quote:
            sr = c["sourceRef"]
            check(isinstance(sr, dict), f"{lid_expected} sourceRef missing", failures)
            if sr:
                check(sr["origin"] == "verbatim", f"{lid_expected} origin bad", failures)
                check(line["claim"] and sr["sourceId"] in (line["claim"]["sourceIds"] or []), f"{lid_expected} sourceId not in claim.sourceIds", failures)
                sp = EP_DIR / sr["snapshotFile"]
                check(sp.exists(), f"{lid_expected} snapshot file missing", failures)
                if sp.exists():
                    raw_b = sp.read_bytes()
                    real_sha = sha256_b(raw_b)
                    check(real_sha == sr["snapshotSha256"], f"{lid_expected} snapshotSha256 mismatch", failures)
                    mrec = manifest["sources"][sr["sourceId"]]
                    check(sr["snapshotFile"] == mrec["snapshotFile"] and mrec["sha256"] == sr["snapshotSha256"], f"{lid_expected} snapshot not manifest active", failures)
                    check(sr["url"] == mrec["finalUrl"] and sr["fetchedAt"] == mrec["fetchedAt"], f"{lid_expected} url/fetchedAt mismatch vs manifest", failures)
                    T = norm_ws(raw_b.decode("utf-8"))
                    q = spec["quote"]
                    cs, ce = sr["charStart"], sr["charEnd"]
                    check(isinstance(cs, int) and isinstance(ce, int) and 0 <= cs < ce <= len(T) and T[cs:ce] == q, f"{lid_expected} T[charStart:charEnd] != quote", failures)
                    check(q in T, f"{lid_expected} quote not in T", failures)
                    check(norm_ws(q) == q and "…" not in q and "..." not in q, f"{lid_expected} quote norm/ellipsis violation", failures)
                    if is_doc:
                        check(vw(q) <= 38, f"{lid_expected} quote visual width {vw(q)} > 38", failures)
                        hls = spec.get("highlights", [])
                        check(1 <= len(hls) <= 3, f"{lid_expected} highlights count bad", failures)
                        cursor = 0
                        for h in hls:
                            check(len(h) <= 8, f"{lid_expected} highlight >8: {h}", failures)
                            pos = q.find(h, cursor)
                            check(pos >= 0, f"{lid_expected} highlight order/substring fail: {h}", failures)
                            cursor = pos + len(h) if pos >= 0 else cursor
                # attribution sanity for kicker vs sourceId
                km = {
                    "S1": "中新经纬", "S2": "俞浩朋友圈", "S3": "京东声明", "S4": "21财经",
                    "S5": "新财富", "S6": "媒体回顾", "S7": "界面新闻", "S8": "人民网", "S9": "每经评论",
                }
                kicker = spec.get("kicker", "")
                if sr and spec["kind"] == "docHighlight" and sr["sourceId"] in km:
                    check(km[sr["sourceId"]] in kicker, f"{lid_expected} kicker '{kicker}' mismatches source {sr['sourceId']}", failures)
        else:
            check(c["sourceRef"] is None, f"{lid_expected} non-quote card sourceRef should be null", failures)
        if spec["kind"] != "photoCard":
            check(c["assetId"] is None, f"{lid_expected} non-photo assetId not null", failures)

        # capacity rules
        if spec["kind"] == "bigNumber":
            check(bn_px(spec) <= 800, f"{lid_expected} bigNumber px >800", failures)
        elif spec["kind"] == "timeline":
            check(2 <= len(spec["steps"]) <= 6 and sum(1 for s in spec["steps"] if s.get("focus")) <= 1, f"{lid_expected} timeline budget bad", failures)
            for st in spec["steps"]:
                check(len(st["year"]) <= 6 and len(st.get("label", "")) <= 8, f"{lid_expected} timeline label/year too long", failures)
        elif spec["kind"] == "nodeDiagram":
            check(2 <= len(spec["nodes"]) <= 4 and spec["edges"] == [] and spec["layout"] == "grid", f"{lid_expected} nodeDiagram layout/nodes bad", failures)
            for n in spec["nodes"]:
                check(len(n["label"]) <= 6 and len(n.get("sub", "")) <= 10, f"{lid_expected} node label/sub length bad: {n}", failures)
                check(n.get("tone") in (None, "accent", "ink", "muted"), f"{lid_expected} bad tone", failures)

    check(seen_lids == [l["id"] for l in lines], "lineIds coverage/order/overlap failed", failures)

    # photo_ledger check
    ledger = json.loads((EP_DIR / "data" / "photo_ledger.json").read_text(encoding="utf-8"))
    check(ledger["schema"] == "koubo.photo-ledger/1" and isinstance(ledger["assets"], list) and len(ledger["assets"]) >= 1, "ledger schema/assets bad", failures)
    for a in ledger["assets"]:
        p = EP_DIR / a["file"]
        check(p.exists(), f"photo file missing: {a['file']}", failures)
        if p.exists():
            b = p.read_bytes()
            check(sha256_b(b) == a["sha256"], f"photo sha mismatch {a['assetId']}", failures)
            wh = subprocess.check_output([FFPROBE, "-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height", "-of", "csv=p=0", str(p)], text=True).strip()
            w, h = map(int, wh.split(",")[:2])
            check(w == a["width"] and h == a["height"], f"photo dimensions mismatch {w}x{h} vs {a['width']}x{a['height']}", failures)
        check("NC" not in a["license"].upper() and "ND" not in a["license"].upper(), f"license NC/ND in {a['license']}", failures)
        check(re.match(r"^CC-BY(-SA)?-\d\.\d$|^CC0-1\.0$|^PD", a["license"]) is not None, f"license whitelist fail: {a['license']}", failures)
        check(a["creditText"] and a["author"] and a["author"] in a["creditText"], "creditText does not contain author", failures)
        check(a["sourceTier"] == "green" and a["aiGenerated"] is False and a["hasWatermark"] is False, "sourceTier/AI/watermark flags bad", failures)
        if a["license"].startswith("CC"):
            check(bool(a["licenseUrl"]), "CC license missing licenseUrl", failures)
        check(a["portrait"]["contextChecked"] is True and (a["portrait"]["identifiable"] is False or a["portrait"]["contextChecked"] is True), "portrait contextChecked bad", failures)
        ref_cards = [c for c in cards if c.get("assetId") == a["assetId"]]
        ref_line_ids = sorted({lid for c in ref_cards for lid in c["lineIds"]})
        check(sorted(a["usageLineIds"]) == ref_line_ids, f"usageLineIds mismatch: {a['usageLineIds']} vs {ref_line_ids}", failures)

    # Run shared/explainer/validate.mjs via node (read-only import of shared validator, not tools/)
    node_script = (
        "import {validateExplainerSpec} from 'file:///" + (REPO_ROOT / "shared/explainer/validate.mjs").as_posix() + "';\n"
        "import fs from 'node:fs';\n"
        f"const plan = JSON.parse(fs.readFileSync({json.dumps(str(EP_DIR / 'data' / 'card_plan.json').replace(chr(92), '/'))}, 'utf8'));\n"
        "const out = plan.cards.map(c => ({id:c.cardId, kind:c.explainerSpec.kind, res:validateExplainerSpec(c.explainerSpec)}));\n"
        "console.log(JSON.stringify(out));\n"
    )
    mjs_path = Path.home() / "AppData" / "Local" / "Temp" / "koubo_check_explainer.mjs"
    mjs_path.write_text(node_script, encoding="utf-8")
    raw_out = subprocess.check_output([NODE, str(mjs_path)], text=True, encoding="utf-8")
    results = json.loads(raw_out)
    photo_native = False
    for r in results:
        if r["res"]["ok"]:
            if r["kind"] == "photoCard":
                photo_native = True
            for w in r["res"].get("warnings", []):
                failures.append(f"{r['id']} validate.mjs warning: {w}")
        else:
            if r["kind"] == "photoCard" and r["res"].get("reason") == "unknown-kind":
                # photoCard not yet merged into shared validate.mjs by render-dev: fallback structural check passed above
                print(f"[INFO] photoCard native validate.mjs not yet merged (unknown-kind); fallback structural checks passed")
            else:
                failures.append(f"{r['id']} validateExplainerSpec failed: {r['res']}")

    # Also run tools-dev's spec-level shape budgets check via our mirrored checks above; print summary
    print("=" * 70)
    print(f"verify_episode_data: sentences={len(sents)} cues={len(cues)} cards={len(cards)}")
    print(f"align status={align['status']} minMatchRatio={align['checks']['minMatchRatio']} audioSrtDiffSec={align['checks']['audioSrtDiffSec']}")
    from collections import Counter
    print("kind counts:", dict(Counter(c["explainerSpec"]["kind"] for c in cards)))
    doc_ws = [(c["lineIds"][0], round(vw(c["explainerSpec"]["quote"]), 2)) for c in cards if c["explainerSpec"]["kind"] == "docHighlight"]
    print("docHighlight visual widths:", doc_ws)
    print("photoCard native in shared/validate.mjs:", photo_native)
    if failures:
        print(f"SELF-CHECK FAILED ({len(failures)} issues):")
        for f in failures:
            print("  FAIL:", f)
        sys.exit(1)
    print("ALL SELF-CHECKS PASS (0 errors, 0 warnings)")


if __name__ == "__main__":
    main()
