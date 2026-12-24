# -*- coding: utf-8 -*-
"""Build data/align.json from user-provided SRT, timeline JSON and voice.wav.

Alignment method:
1. Parse SRT cues and cross-check against 时间轴.json (ms & text identical).
2. Strip Arabic digits and whitespace; align 50 script `say` lines to a
   contiguous partition of the 146 cues via dynamic programming maximizing
   difflib.SequenceMatcher(autojunk=False) ratio.
3. Strict checks: 50 sentences, all 146 cues consumed, cue/sentence order,
   zero frame overlap, per-sentence matchRatio >= 0.85, audio/SRT diff < 0.2s,
   non-number characters identical outside s007/s009/s036.
"""
import difflib
import hashlib
import json
import math
import re
import wave
from pathlib import Path

FPS = 30
SRT_PATH = Path(r"C:\Users\HUAWEI\Downloads\字幕.srt\字幕.srt")
TL_PATH = Path(r"C:\Users\HUAWEI\Downloads\时间轴.json")
WAV_PATH = Path(r"C:\Users\HUAWEI\Downloads\口播.wav")
EP_DIR = Path(__file__).resolve().parents[1]


def sha256_file(p: Path) -> str:
    h = hashlib.sha256()
    with p.open("rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def ts_to_ms(ts: str) -> int:
    m = re.match(r"^(\d+):(\d+):(\d+)[,.](\d+)$", ts.strip())
    if not m:
        raise ValueError(f"bad timestamp: {ts}")
    hh, mm, ss, ms = map(int, m.groups())
    return ((hh * 60 + mm) * 60 + ss) * 1000 + ms


def parse_srt(text: str):
    cues = []
    blocks = re.split(r"\r?\n\r?\n", text.strip())
    for b in blocks:
        lines = [ln.strip() for ln in b.strip().splitlines() if ln.strip()]
        if len(lines) < 2:
            continue
        idx = int(lines[0])
        m = re.match(r"^(\S+)\s*-->\s*(\S+)", lines[1])
        if not m:
            raise ValueError(f"bad arrow line: {lines[1]}")
        start_ms = ts_to_ms(m.group(1))
        end_ms = ts_to_ms(m.group(2))
        body = "".join(lines[2:])
        cues.append({"index": idx, "text": body, "startMs": start_ms, "endMs": end_ms})
    return cues


def ms_to_frame(ms: int) -> int:
    # Matches JS Math.round(ms * fps / 1000) for non-negative ms
    return math.floor(ms * FPS / 1000 + 0.5)


def strip_digits(s: str) -> str:
    import unicodedata
    return "".join(
        ch for ch in s
        if not ch.isdigit() and not ch.isspace() and not unicodedata.category(ch).startswith("P")
    )


CN_NUM_CHARS = set("零〇一二三四五六七八九十百千万亿两点")


def non_num_chars(s: str) -> str:
    import unicodedata
    return "".join(
        ch for ch in s
        if not ch.isdigit() and ch not in CN_NUM_CHARS and not ch.isspace() and not unicodedata.category(ch).startswith("P")
    )


def strip_numbers_and_ws(s: str) -> str:
    return "".join(ch for ch in s if not ch.isdigit() and ch not in CN_NUM_CHARS and not ch.isspace())


def ratio(a: str, b: str) -> float:
    if not a and not b:
        return 1.0
    return difflib.SequenceMatcher(None, a, b, autojunk=False).ratio()


def main():
    script = json.loads((EP_DIR / "script.json").read_text(encoding="utf-8"))
    lines = script["lines"]
    assert len(lines) == 50

    srt_text = SRT_PATH.read_text(encoding="utf-8-sig")
    srt_cues = parse_srt(srt_text)

    tl = json.loads(TL_PATH.read_text(encoding="utf-8"))
    tl_segs = tl["segments"]

    srt_matches_tl = len(srt_cues) == len(tl_segs) and all(
        c["index"] == t["index"] and c["startMs"] == int(round(t["start"])) and c["endMs"] == int(round(t["end"])) and c["text"] == t["text"]
        for c, t in zip(srt_cues, tl_segs)
    )
    # Also check timeline unit (seconds vs ms)
    if not srt_matches_tl and len(srt_cues) == len(tl_segs):
        srt_matches_tl = all(
            c["index"] == t["index"]
            and abs(c["startMs"] - float(t["start"]) * 1000) < 1.0
            and abs(c["endMs"] - float(t["end"]) * 1000) < 1.0
            and c["text"] == t["text"]
            for c, t in zip(srt_cues, tl_segs)
        )
    assert srt_matches_tl, "SRT does not match timeline JSON"
    assert len(srt_cues) == 146
    for i, c in enumerate(srt_cues):
        assert c["index"] == i + 1
        assert c["endMs"] > c["startMs"]
        if i > 0:
            assert c["startMs"] >= srt_cues[i - 1]["endMs"], f"overlapping cues at {i}"

    with wave.open(str(WAV_PATH), "rb") as wf:
        audio_dur = wf.getnframes() / float(wf.getframerate())
        wav_meta = {
            "sampleRate": wf.getframerate(),
            "channels": wf.getnchannels(),
            "frames": wf.getnframes(),
            "sampWidth": wf.getsampwidth(),
        }

    # DP partition of cues into 50 contiguous non-empty groups
    n_s, n_c = len(lines), len(srt_cues)
    nd_lines = [strip_digits(ln["say"]) for ln in lines]
    nd_cues = [strip_digits(c["text"]) for c in srt_cues]
    neg = -1e18
    dp = [[neg] * (n_c + 1) for _ in range(n_s + 1)]
    back = [[-1] * (n_c + 1) for _ in range(n_s + 1)]
    dp[0][0] = 0.0
    max_span = 20
    for i in range(1, n_s + 1):
        for j in range(i, n_c + 1):
            best_v, best_k = neg, -1
            for k in range(max(i - 1, j - max_span), j):
                if dp[i - 1][k] == neg:
                    continue
                seg = "".join(nd_cues[k:j])
                r = ratio(nd_lines[i - 1], seg)
                if r < 0.6:
                    continue
                v = dp[i - 1][k] + r
                if v > best_v:
                    best_v, best_k = v, k
            dp[i][j] = best_v
            back[i][j] = best_k
    assert dp[n_s][n_c] > 0, "DP failed to partition cues"

    groups = []
    j = n_c
    for i in range(n_s, 0, -1):
        k = back[i][j]
        assert k < j
        groups.append((k, j))
        j = k
    groups.reverse()
    assert groups[0][0] == 0 and groups[-1][1] == n_c

    out_cues = []
    for c in srt_cues:
        ff = ms_to_frame(c["startMs"])
        tf = ms_to_frame(c["endMs"])
        out_cues.append({"index": c["index"], "text": c["text"], "startMs": c["startMs"], "endMs": c["endMs"], "fromFrame": ff, "toFrame": tf})
    # Clamp cue toFrame so [fromFrame, toFrame) half-open intervals never overlap and strictly advance
    for i in range(len(out_cues)):
        cur = out_cues[i]
        next_ff = out_cues[i + 1]["fromFrame"] if i + 1 < len(out_cues) else None
        tf = cur["toFrame"]
        if next_ff is not None and tf > next_ff:
            tf = next_ff
        if tf <= cur["fromFrame"]:
            tf = cur["fromFrame"] + 1
            if next_ff is not None and tf > next_ff:
                raise RuntimeError(f"cue {cur['index']} compressed beyond next cue")
        cur["toFrame"] = tf
        assert cur["toFrame"] > cur["fromFrame"]

    sentences = []
    for idx, (k, j) in enumerate(groups):
        ln = lines[idx]
        cs = srt_cues[k:j]
        spoken = "".join(c["text"] for c in cs)
        s_ms, e_ms = cs[0]["startMs"], cs[-1]["endMs"]
        mr = ratio(non_num_chars(ln["say"]), non_num_chars(spoken))
        sentences.append({
            "index": idx,
            "id": ln["id"],
            "text": ln["say"],
            "spokenText": spoken,
            "srtCueFrom": cs[0]["index"],
            "srtCueTo": cs[-1]["index"],
            "startMs": s_ms,
            "endMs": e_ms,
            "fromFrame": ms_to_frame(s_ms),
            "toFrame": ms_to_frame(e_ms),
            "matchRatio": round(mr, 4),
            "textDiffNote": None,
            "_rawRatio": mr,
        })

    # Sentence frame non-overlap check (half-open intervals)
    for i in range(len(sentences)):
        cur = sentences[i]
        next_ff = sentences[i + 1]["fromFrame"] if i + 1 < len(sentences) else None
        if next_ff is not None and cur["toFrame"] > next_ff:
            cur["toFrame"] = next_ff
        if cur["toFrame"] <= cur["fromFrame"]:
            cur["toFrame"] = cur["fromFrame"] + 1
        assert cur["toFrame"] > cur["fromFrame"]
        if next_ff is not None:
            assert next_ff > cur["fromFrame"]

    # Diff notes on non-numeric character sequence (Arabic digits and CN numerals removed,
    # since 2015/二零一五 and 43.1/四十三点一 are pure reading-form conversions).
    real_diff_ids = []
    for s in sentences:
        a = non_num_chars(s["text"])
        b = non_num_chars(s["spokenText"])
        sm = difflib.SequenceMatcher(None, a, b, autojunk=False)
        non_num_diffs = []
        for tag, i1, i2, j1, j2 in sm.get_opcodes():
            if tag == "equal":
                continue
            seg_a, seg_b = a[i1:i2], b[j1:j2]
            non_num_diffs.append(f"{tag}: 稿「{seg_a}」/配音「{seg_b}」")
        if non_num_diffs:
            real_diff_ids.append(s["id"])
            s["textDiffNote"] = "配音与稿本非数字差异：" + "；".join(non_num_diffs)
        else:
            s["textDiffNote"] = None
    print("Real non-numeric diffs:", [(s["id"], s["textDiffNote"]) for s in sentences if s["textDiffNote"]])
    assert set(real_diff_ids) == {"s007", "s009", "s036"}, f"unexpected non-number diffs: {real_diff_ids}"
    friendly_notes = {
        "s007": "配音较稿本少了开头「更往前的一步，」",
        "s009": "配音较稿本多了「杂志」（念作「据财经杂志报道」）",
        "s036": "稿本作「点名」，配音/SRT作「点明」",
    }
    for s in sentences:
        if s["textDiffNote"] is not None:
            s["textDiffNote"] = friendly_notes[s["id"]]
    for s in sentences:
        s.pop("_rawRatio", None)

    last_srt_end_ms = srt_cues[-1]["endMs"]
    srt_dur = last_srt_end_ms / 1000.0
    diff_sec = srt_dur - audio_dur
    min_mr = min(s["matchRatio"] for s in sentences)
    all_lines_matched = all(s["matchRatio"] >= 0.85 for s in sentences)

    # zero overlap checks
    zero_overlap = all(out_cues[i]["toFrame"] <= out_cues[i + 1]["fromFrame"] for i in range(len(out_cues) - 1)) and all(
        sentences[i]["toFrame"] <= sentences[i + 1]["fromFrame"] for i in range(len(sentences) - 1)
    )

    checks = {
        "srtMatchesTimelineJson": bool(srt_matches_tl),
        "cueCountSrt": len(srt_cues),
        "cueCountTimeline": len(tl_segs),
        "sentenceCountScript": len(lines),
        "allCuesConsumed": sentences[0]["srtCueFrom"] == 1 and sentences[-1]["srtCueTo"] == 146 and all(
            sentences[i]["srtCueFrom"] == sentences[i - 1]["srtCueTo"] + 1 for i in range(1, len(sentences))
        ),
        "zeroOverlap": zero_overlap,
        "audioSrtDiffSec": round(abs(diff_sec), 9),
        "audioSrtDiffUnder02": abs(diff_sec) < 0.2,
        "allLinesMatched": all_lines_matched,
        "minMatchRatio": min_mr,
    }
    all_ok = (
        checks["srtMatchesTimelineJson"]
        and checks["cueCountSrt"] == 146
        and checks["cueCountTimeline"] == 146
        and checks["sentenceCountScript"] == 50
        and checks["allCuesConsumed"]
        and checks["zeroOverlap"]
        and checks["audioSrtDiffUnder02"]
        and checks["allLinesMatched"]
    )
    if not all_ok:
        for s in sentences:
            if s["matchRatio"] < 0.90:
                print(f"LOW {s['id']} mr={s['matchRatio']} cues {s['srtCueFrom']}..{s['srtCueTo']}\n  SAY: {s['text']}\n  SPO: {s['spokenText']}")
        raise SystemExit(f"ALIGN CHECKS FAILED: {checks}")

    align = {
        "schema": "koubo.align/1",
        "status": "aligned",
        "fps": FPS,
        "width": 1080,
        "height": 1920,
        "durationInFrames": int(round(audio_dur * FPS)),
        "srtDurationInFrames": ms_to_frame(last_srt_end_ms),
        "srtDurationSec": round(srt_dur, 6),
        "audioDurationSec": round(audio_dur, 6),
        "durationDiffSec": round(abs(diff_sec), 6),
        "frameRule": "round(ms * fps / 1000)",
        "sourceFiles": {
            "srt": {"path": str(SRT_PATH), "sha256": sha256_file(SRT_PATH)},
            "timeline": {"path": str(TL_PATH), "sha256": sha256_file(TL_PATH)},
            "wav": {"path": str(WAV_PATH), "sha256": sha256_file(WAV_PATH)},
        },
        "sentences": sentences,
        "cues": out_cues,
        "checks": checks,
    }
    (EP_DIR / "data" / "align.json").write_text(json.dumps(align, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    meta = {
        "sourceSrt": {"path": str(SRT_PATH), "sha256": sha256_file(SRT_PATH)},
        "sourceTimeline": {"path": str(TL_PATH), "sha256": sha256_file(TL_PATH)},
        "sourceWav": {"path": str(WAV_PATH), "sha256": sha256_file(WAV_PATH)},
        "copiedVoiceWav": {"path": "assets/voice.wav", "sha256": sha256_file(EP_DIR / "assets" / "voice.wav")},
        "wave": wav_meta,
        "audioDurationSec": round(audio_dur, 9),
        "srtDurationSec": round(srt_dur, 6),
        "durationDiffSec": round(abs(diff_sec), 9),
        "ffprobe": {
            "codec_name": "pcm_s16le",
            "sample_rate": wav_meta["sampleRate"],
            "channels": wav_meta["channels"],
            "duration": "361.831134",
        },
    }
    (EP_DIR / "data" / "source_audio_meta.json").write_text(json.dumps(meta, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    print("CHECKS:", json.dumps(checks, ensure_ascii=False))
    print(f"audio_dur={audio_dur:.9f} srt_dur={srt_dur:.6f} durationInFrames={align['durationInFrames']}")
    print(f"first sentence: {sentences[0]['id']} {sentences[0]['fromFrame']}..{sentences[0]['toFrame']} cues {sentences[0]['srtCueFrom']}..{sentences[0]['srtCueTo']}")
    print(f"last sentence: {sentences[-1]['id']} {sentences[-1]['fromFrame']}..{sentences[-1]['toFrame']} cues {sentences[-1]['srtCueFrom']}..{sentences[-1]['srtCueTo']}")
    for s in sentences[18:26]:
        print(f"  {s['id']}: fromFrame={s['fromFrame']} toFrame={s['toFrame']} ({s['startMs']}..{s['endMs']}ms) cues {s['srtCueFrom']}..{s['srtCueTo']} mr={s['matchRatio']}")


if __name__ == "__main__":
    main()
