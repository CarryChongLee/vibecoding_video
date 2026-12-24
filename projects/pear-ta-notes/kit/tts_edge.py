# -*- coding: utf-8 -*-
"""edge-tts 逐句配音 -> 精确 PCM 拼接 WAV + SRT + 发音台账（20 期通用）。

用法（在仓库任意目录执行，命令行只传 ASCII 参数，避免 PowerShell stdin 中文变 '?'）：
  python projects/pear-ta-notes/kit/tts_edge.py projects/pear-ta-notes/episodes/long-upper-shadow
  python projects/pear-ta-notes/kit/tts_edge.py projects/pear-ta-notes/episodes/long-upper-shadow \
      --voice zh-CN-YunjianNeural --rate +5% --gap-ms 120 --no-write

产物：
  <期>/assets/voice.wav       24 kHz / mono / s16le，逐句 MP3 转 PCM 后拼接，句尾含 gap-ms 静音
  <期>/data/subtitles.srt     18 条，零重叠首尾相接，文本取自原 script.md（一字不改）
  <期>/data/tts_notes.json    逐句台账：scriptText / ttsText / replaced / 起止毫秒，供 QA 核对

发音修正原理：
  edge-tts 不支持直接传拼音或 SSML 音素，故采用「仅作用于 TTS 输入文本的同音字替换」。
  「常」只有 cháng 一个读音，作为同音字替换多音字「长」的 cháng 读音，可确定性保证发音；
  「长在什么位置」的「长」应读 zhǎng，不命中任何规则，保持原字原音。
  字幕、口播稿、SRT 文本、props.captions[].text 一律不改字。
"""
from __future__ import annotations

import argparse
import asyncio
import json
import os
import sys
import tempfile
import time
import wave
from typing import Any

import edge_tts

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))
DEFAULT_FFMPEG = os.path.join(
    ROOT, "engines", "remotion", "node_modules",
    "@remotion", "compositor-win32-x64-msvc", "ffmpeg.exe",
)
SAMPLE_RATE = 24000
CHANNELS = 1
SAMPLE_WIDTH = 2  # s16le
SENTENCE_SLEEP_SEC = 0.3
MAX_RETRIES = 3
RETRY_DELAY_SEC = 1.0

# 可维护的发音词典：(TTS 原字串, TTS 同音替换串)
# 「常」为「长」(cháng) 的同音字，用于修正云健等中文音色把「长上影线」读成 zhǎng 的多音字错误；
# 规则按最长匹配优先逐句替换，仅替换 TTS 输入文本，不改写字幕/口播稿。
PRONUNCIATION_RULES: list[tuple[str, str]] = [
    ("长上影线", "常上影线"),  # cháng shàng yǐng xiàn（非 zhǎng）
    ("多长", "多常"),          # duō cháng
    ("越长", "越常"),          # yuè cháng
    # 注意：「长在什么位置」应读 zhǎng，故不加入任何规则。
]


def resolve_episode(arg: str) -> str:
    """解析期目录（支持绝对路径或相对仓库根的路径）。"""
    cand = os.path.abspath(arg)
    if os.path.isdir(cand):
        return cand
    cand2 = os.path.join(ROOT, arg)
    if os.path.isdir(cand2):
        return cand2
    raise SystemExit("找不到期目录：%s" % arg)


def parse_script(path: str) -> list[str]:
    """逐行读取口播稿：一行一句，'#' / '>' 开头及空行不进字幕。"""
    with open(path, "r", encoding="utf-8-sig") as f:
        lines = [ln.strip() for ln in f.read().replace("\r\n", "\n").replace("\r", "\n").split("\n")]
    sentences: list[str] = []
    for ln in lines:
        if not ln or ln[0] in "#>|`":
            continue
        text = "".join(ln.lstrip("-·• ").strip().split())
        if text:
            sentences.append(text)
    if not sentences:
        raise SystemExit("口播稿解析后没有句子：%s" % path)
    return sentences


def apply_pronunciation_rules(text: str) -> tuple[str, list[tuple[str, str]]]:
    """按最长匹配优先逐条替换，返回 (tts_text, 本句命中的规则列表)。"""
    ordered = sorted(PRONUNCIATION_RULES, key=lambda kv: len(kv[0]), reverse=True)
    out = text
    hits: list[tuple[str, str]] = []
    for src, dst in ordered:
        if src in out:
            count = out.count(src)
            out = out.replace(src, dst)
            hits.extend([(src, dst)] * count)
    return out, hits


def detect_proxy(explicit: str = "") -> str | None:
    """解析代理：显式 --proxy > HTTPS_PROXY/https_proxy > Windows 系统代理。"""
    if explicit:
        return explicit
    for key in ("HTTPS_PROXY", "https_proxy"):
        val = (os.environ.get(key) or "").strip()
        if val:
            return val
    if os.name == "nt":
        try:
            import winreg
            with winreg.OpenKey(
                winreg.HKEY_CURRENT_USER,
                r"Software\Microsoft\Windows\CurrentVersion\Internet Settings",
            ) as key:
                enabled, _ = winreg.QueryValueEx(key, "ProxyEnable")
                server, _ = winreg.QueryValueEx(key, "ProxyServer")
            if int(enabled) == 1 and server:
                server = str(server).strip()
                return server if "://" in server else "http://" + server
        except (OSError, ValueError):
            pass
    return None


async def synth_sentence(text: str, voice: str, rate: str, mp3_path: str, proxy: str | None = None) -> int:
    """逐句调用 edge_tts.Communicate 合成 MP3，返回字节数（0 = 失败）。"""
    comm = edge_tts.Communicate(
        text,
        voice,
        rate=rate,
        proxy=proxy,
        max_retries=MAX_RETRIES,
        retry_delay=RETRY_DELAY_SEC,
    )
    with open(mp3_path, "wb") as f:
        async for chunk in comm.stream():
            if chunk.get("type") == "audio":
                data = chunk.get("data") or b""
                if data:
                    f.write(data)
    return os.path.getsize(mp3_path) if os.path.isfile(mp3_path) else 0


def mp3_to_pcm_frames(mp3_path: str, wav_path: str, ffmpeg: str) -> bytes:
    """ffmpeg 转 24 kHz/mono/s16le WAV，用 wave 读取精确帧数据。"""
    cmd = [
        ffmpeg, "-y", "-loglevel", "error", "-i", mp3_path,
        "-ar", str(SAMPLE_RATE), "-ac", str(CHANNELS),
        "-c:a", "pcm_s16le", wav_path,
    ]
    import subprocess
    proc = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE)
    if proc.returncode != 0 or not os.path.isfile(wav_path):
        raise RuntimeError("ffmpeg 转换失败：%s" % proc.stderr.decode("utf-8", "replace"))
    with wave.open(wav_path, "rb") as wf:
        if wf.getnchannels() != CHANNELS or wf.getsampwidth() != SAMPLE_WIDTH \
                or wf.getframerate() != SAMPLE_RATE:
            raise RuntimeError("PCM 参数不符：ch=%d width=%d rate=%d" % (
                wf.getnchannels(), wf.getsampwidth(), wf.getframerate()))
        nframes = wf.getnframes()
        pcm = wf.readframes(nframes)
    if len(pcm) != nframes * CHANNELS * SAMPLE_WIDTH:
        raise RuntimeError("wave 帧数与字节数不一致：%d frames / %d bytes" % (nframes, len(pcm)))
    if not pcm:
        raise RuntimeError("PCM 音频为空：%s" % mp3_path)
    return pcm


def fmt_srt_ms(ms: int) -> str:
    """毫秒 -> SRT 时间戳 HH:MM:SS,mmm。"""
    h, rem = divmod(max(0, int(ms)), 3600000)
    m, rem = divmod(rem, 60000)
    s, milli = divmod(rem, 1000)
    return "%02d:%02d:%02d,%03d" % (h, m, s, milli)


def write_srt(sentences: list[str], bounds_ms: list[int], path: str) -> None:
    """由累计 PCM 时长写 SRT：18 条零重叠首尾相接，文本来自原 script.md。"""
    blocks: list[str] = []
    for i, text in enumerate(sentences):
        blocks.append("%d\n%s --> %s\n%s" % (
            i + 1, fmt_srt_ms(bounds_ms[i]), fmt_srt_ms(bounds_ms[i + 1]), text))
    with open(path, "w", encoding="utf-8", newline="\n") as f:
        f.write("\n\n".join(blocks) + "\n")


def write_wav(pcm: bytes, path: str) -> None:
    """写 24 kHz / mono / s16le WAV。"""
    with wave.open(path, "wb") as wf:
        wf.setnchannels(CHANNELS)
        wf.setsampwidth(SAMPLE_WIDTH)
        wf.setframerate(SAMPLE_RATE)
        wf.writeframes(pcm)


async def run(args: argparse.Namespace) -> int:
    ep = resolve_episode(args.episode)
    script_path = os.path.abspath(args.script) if args.script else os.path.join(ep, "data", "script.md")
    if not os.path.isfile(script_path):
        raise SystemExit("找不到口播稿：%s" % script_path)
    if not os.path.isfile(args.ffmpeg):
        raise SystemExit("找不到 ffmpeg：%s" % args.ffmpeg)

    sentences = parse_script(script_path)
    proxy = detect_proxy(args.proxy)
    gap_frames = int(round(args.gap_ms * SAMPLE_RATE / 1000.0))
    gap_pcm = b"\x00\x00" * gap_frames
    ordered_rules = sorted(PRONUNCIATION_RULES, key=lambda kv: len(kv[0]), reverse=True)
    rule_counts: dict[tuple[str, str], int] = {r: 0 for r in ordered_rules}

    chunks: list[bytes] = []
    records: list[dict[str, Any]] = []
    bounds_frames: list[int] = [0]
    total_frames = 0

    with tempfile.TemporaryDirectory(prefix="ep_tts_edge_") as tmp:
        for i, script_text in enumerate(sentences):
            tts_text, hits = apply_pronunciation_rules(script_text)
            for rule in hits:
                rule_counts[rule] += 1
            mp3_path = os.path.join(tmp, "s%02d.mp3" % (i + 1))
            wav_path = os.path.join(tmp, "s%02d.wav" % (i + 1))

            audio_bytes = 0
            for attempt in range(1, MAX_RETRIES + 1):
                audio_bytes = await synth_sentence(tts_text, args.voice, args.rate, mp3_path, proxy)
                if audio_bytes > 0:
                    break
                print("[retry %d/%d] 第 %d 句空音频" % (attempt, MAX_RETRIES, i + 1), file=sys.stderr)
                await asyncio.sleep(RETRY_DELAY_SEC * attempt)
            if audio_bytes <= 0:
                raise RuntimeError("第 %d 句合成失败（音频为空）：%s" % (i + 1, script_text))

            pcm = mp3_to_pcm_frames(mp3_path, wav_path, args.ffmpeg)
            # 句间 gap 静音计入该句尾部，不留 SRT 空隙
            chunks.append(pcm)
            chunks.append(gap_pcm)
            total_frames += len(pcm) // (CHANNELS * SAMPLE_WIDTH) + gap_frames
            bounds_frames.append(total_frames)

            records.append({
                "index": i + 1,
                "scriptText": script_text,
                "ttsText": tts_text,
                "replaced": script_text != tts_text,
                "startMs": int(round(bounds_frames[-2] / SAMPLE_RATE * 1000)),
                "endMs": int(round(bounds_frames[-1] / SAMPLE_RATE * 1000)),
            })
            flag = "REPLACED" if script_text != tts_text else "kept"
            print("[%02d/%02d] %-8s %s" % (i + 1, len(sentences), flag, script_text))
            if i < len(sentences) - 1:
                await asyncio.sleep(SENTENCE_SLEEP_SEC)

    bounds_ms = [int(round(f / SAMPLE_RATE * 1000)) for f in bounds_frames]
    total_ms = bounds_ms[-1]
    total_duration_sec = round(total_frames / SAMPLE_RATE, 3)
    rules_applied = [
        {"from": src, "to": dst, "count": cnt}
        for (src, dst), cnt in rule_counts.items() if cnt > 0
    ]
    notes = {
        "voice": args.voice,
        "rate": args.rate,
        "gapMs": args.gap_ms,
        "totalDurationSec": total_duration_sec,
        "rulesApplied": rules_applied,
        "sentences": records,
    }

    print("voice=%s rate=%s gap=%dms sentences=%d total=%.3fs (%d ms)" % (
        args.voice, args.rate, args.gap_ms, len(sentences), total_duration_sec, total_ms))
    print("rulesApplied: %s" % json.dumps(rules_applied, ensure_ascii=False))

    if args.no_write:
        print("[no-write] 未写回产物")
        return 0

    voice_path = os.path.join(ep, "assets", "voice.wav")
    srt_path = os.path.join(ep, "data", "subtitles.srt")
    notes_path = os.path.join(ep, "data", "tts_notes.json")
    os.makedirs(os.path.dirname(voice_path), exist_ok=True)
    os.makedirs(os.path.dirname(srt_path), exist_ok=True)
    write_wav(b"".join(chunks), voice_path)
    write_srt(sentences, bounds_ms, srt_path)
    with open(notes_path, "w", encoding="utf-8", newline="\n") as f:
        json.dump(notes, f, ensure_ascii=False, indent=2)
        f.write("\n")
    print("[ok] %s" % voice_path)
    print("[ok] %s" % srt_path)
    print("[ok] %s" % notes_path)
    return 0


def main() -> int:
    ap = argparse.ArgumentParser(description="edge-tts 逐句配音 + 同音字发音修正 + 精确 SRT/台账")
    ap.add_argument("episode", help="期目录")
    ap.add_argument("--voice", default="zh-CN-YunjianNeural", help="edge-tts 音色（默认 zh-CN-YunjianNeural）")
    ap.add_argument("--rate", default="+5%", help="语速（默认 +5%%）")
    ap.add_argument("--gap-ms", type=int, default=120, help="句间静音毫秒（默认 120，计入该句尾部）")
    ap.add_argument("--script", default="", help="口播稿路径（默认 <期>/data/script.md）")
    ap.add_argument("--ffmpeg", default=DEFAULT_FFMPEG, help="ffmpeg 路径（默认 Remotion 自带）")
    ap.add_argument("--proxy", default="", help="代理地址（默认自动取 HTTPS_PROXY 或 Windows 系统代理）")
    ap.add_argument("--no-write", action="store_true", help="只合成打印，不写回 WAV/SRT/台账")
    args = ap.parse_args()
    if args.gap_ms < 0:
        raise SystemExit("--gap-ms 不能为负")
    try:
        sys.stdout.reconfigure(encoding="utf-8")
    except (AttributeError, ValueError):
        pass
    return asyncio.run(run(args))


if __name__ == "__main__":
    sys.exit(main())
