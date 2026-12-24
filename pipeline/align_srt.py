# -*- coding: utf-8 -*-
"""音频-SRT-句帧对齐契约（P0-8 / P1-2 桥接唯一入口，唯一帧号真源）。

用法：
  python pipeline/align_srt.py projects/daily-recap/episodes/20261222_recap
  python pipeline/align_srt.py --date 20261222 [--srt ... --wav ... --fps 30]

输入人工导入的 assets/voice.wav + assets/voice.srt（任何能出 wav+srt 的来源都可接入，
**不调用任何 TTS 厂商 API**），输出 data/align.json + data/subs.json + data/anchors.json。

冻结契约：
  toFrame[i] = max(fromFrame[i]+1, round(endMs[i]/1000*fps))
  fromFrame[i] = 0 (i==0) else toFrame[i-1]      → 零重叠零空隙，空隙归前句
  强校验：稿句数 = SRT cue 数 = align 句数 / 零重叠 / |音频时长 - SRT 末句时长| < 200ms
  任一失败：status=placeholder、报错退出（exit 2），严禁出现"已对齐"字样。
"""
import argparse
import hashlib
import json
import os
import re
import struct
import sys
import wave
from datetime import datetime, timezone, timedelta
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from config import paths
sys.path.insert(0, str(paths.KIT))
from generate_script import parse_frontmatter, parse_spoken

FPS = 30
DURATION_DIFF_LIMIT_MS = 200
# SRT cue 时间轴单调性容差：允许 SRT 导出时的毫秒级取整误差，超过即视为真实重叠。
CUE_OVERLAP_TOLERANCE_MS = 50


def now_iso():
    return datetime.now(timezone(timedelta(hours=8))).isoformat(timespec="seconds")


def sha256(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def parse_srt(path):
    """SRT 解析：UTF-8 BOM / CRLF、多行 cue 合并为一句。"""
    raw = Path(path).read_text(encoding="utf-8-sig")
    raw = raw.replace("\r\n", "\n").replace("\r", "\n")
    blocks = re.split(r"\n\s*\n", raw.strip())
    cue_re = re.compile(r"(\d{2}):(\d{2}):(\d{2})[,.](\d{1,3})\s*-->\s*(\d{2}):(\d{2}):(\d{2})[,.](\d{1,3})")
    out = []

    def ms(h, m, s, frac):
        return int(h) * 3600000 + int(m) * 60000 + int(s) * 1000 + int(frac.ljust(3, "0")[:3])

    for block in blocks:
        lines = [ln.strip() for ln in block.split("\n") if ln.strip()]
        if not lines:
            continue
        time_idx = next((i for i, ln in enumerate(lines) if cue_re.search(ln)), None)
        if time_idx is None:
            continue
        m = cue_re.search(lines[time_idx])
        start = ms(m.group(1), m.group(2), m.group(3), m.group(4))
        end = ms(m.group(5), m.group(6), m.group(7), m.group(8))
        text = "".join(lines[time_idx + 1:])
        if not text:
            continue
        cue_index = int(lines[0]) if time_idx == 1 and lines[0].isdigit() else len(out) + 1
        out.append({"index": len(out), "srtCueIndex": cue_index,
                    "text": text, "startMs": start, "endMs": end})
    return out


def probe_wav(path):
    """wav 时长（ms）/采样率/声道；wave 模块失败时读头，再失败用 npx remotion ffprobe。"""
    try:
        with wave.open(str(path), "rb") as w:
            frames, rate, channels = w.getnframes(), w.getframerate(), w.getnchannels()
            return {"durationMs": int(round(frames / rate * 1000)),
                    "sampleRate": rate, "channels": channels, "probe": "wave"}
    except Exception:
        pass
    try:
        with open(path, "rb") as f:
            head = f.read(64)
        if head[:4] == b"RIFF" and head[8:12] == b"WAVE":
            rate = struct.unpack_from("<I", head, 24)[0]
            channels = struct.unpack_from("<H", head, 22)[0]
            size = os.path.getsize(path)
            data_bytes = max(0, size - 44)
            return {"durationMs": int(round(data_bytes / max(1, rate * channels * 2) * 1000)),
                    "sampleRate": rate, "channels": channels, "probe": "header"}
    except Exception:
        pass
    raise RuntimeError("无法读取 wav 时长：%s（请提供标准 PCM wav）" % path)


def build(episode_dir, srt_path=None, wav_path=None, fps=FPS, script_path=None):
    """构建 AlignContract；校验失败时 status=placeholder，绝不写 '已对齐'。"""
    ep = Path(episode_dir).resolve()
    date_m = re.search(r"(\d{8})_recap", ep.name)
    date = date_m.group(1) if date_m else datetime.now().strftime("%Y%m%d")
    srt = Path(srt_path) if srt_path else ep / "assets" / "voice.srt"
    wav = Path(wav_path) if wav_path else ep / "assets" / "voice.wav"
    script = Path(script_path) if script_path else paths.episode_script(date)

    if not srt.exists():
        raise FileNotFoundError("缺 SRT：%s" % srt)
    if not wav.exists():
        raise FileNotFoundError("缺 wav：%s" % wav)

    cues = parse_srt(srt)
    audio = probe_wav(wav)
    audio.update({"path": os.path.relpath(wav, ep).replace("\\", "/"),
                  "sha256": sha256(wav)})
    srt_info = {"path": os.path.relpath(srt, ep).replace("\\", "/"),
                "cueCount": len(cues),
                "firstStartMs": cues[0]["startMs"] if cues else 0,
                "lastEndMs": cues[-1]["endMs"] if cues else 0,
                "sha256": sha256(srt)}

    # 稿句（若有）提供 role/breath；缺失时仍构建但 sentenceCountMatch 判失败。
    # role 双通道：frontmatter.sentenceRoles 优先，行尾 #role 标记兜底（人工改稿不丢角色）。
    script_text = script.read_text(encoding="utf-8") if script.exists() else ""
    script_sents = parse_spoken(script_text) if script_text else []
    script_meta, _ = parse_frontmatter(script_text) if script_text else ({}, "")
    sentence_roles = script_meta.get("sentenceRoles") or []

    def role_of(i):
        if i < len(sentence_roles) and sentence_roles[i]:
            return str(sentence_roles[i])
        if i < len(script_sents):
            return script_sents[i].get("role", "")
        return ""

    sentences = []
    from_frame = 0
    for i, c in enumerate(cues):
        to_frame = max(from_frame + 1, round(c["endMs"] / 1000 * fps))
        role = role_of(i)
        breath = script_sents[i].get("breath", "") if i < len(script_sents) else ""
        sentences.append({
            "index": i, "id": "s%02d" % (i + 1), "text": c["text"],
            "startMs": c["startMs"], "endMs": c["endMs"],
            "fromFrame": from_frame, "toFrame": to_frame,
            "srtCueIndex": c["srtCueIndex"], "breath": breath,
            "role": role, "sceneId": "",
        })
        from_frame = to_frame

    duration_frames = max(sentences[-1]["toFrame"] if sentences else 0,
                          round(audio["durationMs"] / 1000 * fps))
    # 每 3 句一段（切点仍是句帧号），最后一段补齐到末句帧号
    scenes = []
    for start in range(0, len(sentences), 3):
        group = sentences[start:start + 3]
        sid = "sc%02d" % (len(scenes) + 1)
        for s in group:
            s["sceneId"] = sid
        scenes.append({"id": sid, "fromFrame": group[0]["fromFrame"],
                       "toFrame": group[-1]["toFrame"],
                       "sentenceIndices": [s["index"] for s in group],
                       "brollId": None})
    anchors = {
        "firstFrame": sentences[0]["fromFrame"] if sentences else 0,
        "receiptFrame": next((s["fromFrame"] for s in sentences if s["role"] == "receipt"), None),
        "quoteFrame": next((s["fromFrame"] for s in sentences if s["role"] == "quote"), None),
        "hookFrame": next((s["fromFrame"] for s in sentences if s["role"] == "hook"), None),
        "lastFrame": sentences[-1]["toFrame"] if sentences else 0,
    }

    # 输出帧相邻由构造保证（恒真），真正的「零重叠」必须校验输入 SRT cue 时间轴单调性。
    frame_adjacent = all(sentences[i]["toFrame"] == sentences[i + 1]["fromFrame"]
                         for i in range(len(sentences) - 1))
    overlap_ms = max([0] + [cues[i - 1]["endMs"] - cues[i]["startMs"]
                            for i in range(1, len(cues))])
    cue_monotonic = overlap_ms <= CUE_OVERLAP_TOLERANCE_MS
    zero_overlap = frame_adjacent and cue_monotonic
    diff_ms = abs(audio["durationMs"] - srt_info["lastEndMs"])
    script_count_ok = bool(script_sents) and len(script_sents) == len(cues) == len(sentences)
    coverage_ok = all(s["toFrame"] <= duration_frames for s in sentences)
    passed = script_count_ok and zero_overlap and diff_ms < DURATION_DIFF_LIMIT_MS and coverage_ok
    checks = {
        "sentenceCountMatch": script_count_ok,
        "scriptCount": len(script_sents),
        "srtCueCount": len(cues),
        "alignCount": len(sentences),
        "zeroOverlap": zero_overlap,
        "frameAdjacent": frame_adjacent,
        "cueTimelineMonotonic": cue_monotonic,
        "cueOverlapMs": overlap_ms,
        "cueOverlapToleranceMs": CUE_OVERLAP_TOLERANCE_MS,
        "durationDiffMs": diff_ms,
        "durationDiffLimitMs": DURATION_DIFF_LIMIT_MS,
        "frameCoverage": coverage_ok,
        "passed": passed,
        "checkedAt": now_iso(),
    }

    contract = {
        "schema": "daily-recap.align/1",
        "date": date,
        "status": "aligned" if passed else "placeholder",
        "fps": fps,
        "durationInFrames": duration_frames,
        "audio": audio,
        "srt": srt_info,
        "checks": checks,
        "sentences": sentences,
        "scenes": scenes,
        "anchors": anchors,
    }
    if not passed:
        reason = []
        if not script_count_ok:
            reason.append("稿句数=%d / SRT cue=%d / align=%d 不一致" %
                          (len(script_sents), len(cues), len(sentences)))
        if not cue_monotonic:
            reason.append("SRT cue 时间轴重叠 %dms（容差 %dms）" %
                          (overlap_ms, CUE_OVERLAP_TOLERANCE_MS))
        if not frame_adjacent:
            reason.append("输出句帧非零相邻")
        if diff_ms >= DURATION_DIFF_LIMIT_MS:
            reason.append("音频与 SRT 末句时长差 %dms ≥ %dms" % (diff_ms, DURATION_DIFF_LIMIT_MS))
        if not coverage_ok:
            reason.append("句帧超出 durationInFrames")
        contract["error"] = "；".join(reason)
    return contract


def write_outputs(episode_dir, contract):
    """落 align.json（真源）+ subs.json（旧线兼容）+ anchors.json。"""
    ep = Path(episode_dir).resolve()
    data = ep / "data"
    data.mkdir(parents=True, exist_ok=True)
    align_path = data / "align.json"
    json.dump(contract, open(align_path, "w", encoding="utf-8"), ensure_ascii=False, indent=1)

    subs = []
    for s in contract["sentences"]:
        subs.append({"start": round(s["startMs"] / 1000, 3), "end": round(s["endMs"] / 1000, 3),
                     "text": s["text"], "startMs": s["startMs"], "endMs": s["endMs"],
                     "fromFrame": s["fromFrame"], "toFrame": s["toFrame"],
                     "srtCueIndex": s["srtCueIndex"], "breath": s["breath"], "role": s["role"]})
    json.dump(subs, open(data / "subs.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    json.dump({"date": contract["date"], "status": contract["status"],
               "anchors": contract["anchors"], "scenes": contract["scenes"]},
              open(data / "anchors.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    return align_path, data / "subs.json", data / "anchors.json"


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("episode", nargs="?", default=None)
    ap.add_argument("--date", default=None)
    ap.add_argument("--srt", default=None)
    ap.add_argument("--wav", default=None)
    ap.add_argument("--fps", type=int, default=FPS)
    ap.add_argument("--script", default=None)
    a = ap.parse_args()
    ep = Path(a.episode) if a.episode else paths.episode_dir(a.date or datetime.now().strftime("%Y%m%d"))
    try:
        contract = build(ep, a.srt, a.wav, a.fps, a.script)
    except Exception as e:
        # 连 SRT/wav 都缺时也要落 placeholder，禁止对外称已对齐
        fallback = {"schema": "daily-recap.align/1", "status": "placeholder",
                    "date": a.date or "", "error": str(e)[:300],
                    "checks": {"sentenceCountMatch": False, "zeroOverlap": False,
                               "durationDiffMs": None, "durationDiffLimitMs": DURATION_DIFF_LIMIT_MS,
                               "passed": False, "checkedAt": now_iso()},
                    "sentences": [], "scenes": [], "audio": {}, "srt": {}}
        p = Path(ep) / "data" / "align.json"
        p.parent.mkdir(parents=True, exist_ok=True)
        json.dump(fallback, open(p, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
        print("placeholder:", e)
        return 2

    paths_written = write_outputs(ep, contract)
    print(json.dumps({"status": contract["status"], "checks": contract["checks"],
                      "error": contract.get("error"), "outputs": [str(p) for p in paths_written]},
                     ensure_ascii=False, indent=1))
    return 0 if contract["status"] == "aligned" else 2


if __name__ == "__main__":
    sys.exit(main())
