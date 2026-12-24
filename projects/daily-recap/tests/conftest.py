# -*- coding: utf-8 -*-
"""QA 测试公共夹具：路径注入 + 临时 wav/srt/稿 构造器。

所有测试用 stdlib wave 合成极短 PCM wav，不依赖真实配音/SRT，保证独立、快速、可重复。
"""
import sys
import wave
from pathlib import Path

import pytest

# tests -> daily-recap -> projects -> <ROOT>
ROOT = Path(__file__).resolve().parents[3]
PIPELINE = ROOT / "pipeline"
KIT = ROOT / "projects" / "daily-recap" / "kit"

for _p in (ROOT, PIPELINE, KIT):
    if str(_p) not in sys.path:
        sys.path.insert(0, str(_p))


def write_wav(path, duration_ms, rate=8000, channels=1):
    """写一段全零 PCM wav（无声即可，只需时长可探测）。"""
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    nframes = max(1, int(round(duration_ms / 1000.0 * rate)))
    with wave.open(str(path), "wb") as w:
        w.setnchannels(channels)
        w.setsampwidth(2)
        w.setframerate(rate)
        w.writeframes(b"\x00\x00" * nframes * channels)
    return path


def _srt_ts(ms):
    h, rem = divmod(int(ms), 3600000)
    m, rem = divmod(rem, 60000)
    s, x = divmod(rem, 1000)
    return "%02d:%02d:%02d,%03d" % (h, m, s, x)


def write_srt(path, cues):
    """cues: [(startMs, endMs, text), ...]，标准 SRT。"""
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    blocks = []
    for i, (start, end, text) in enumerate(cues, 1):
        blocks.append("%d\n%s --> %s\n%s\n" % (i, _srt_ts(start), _srt_ts(end), text))
    path.write_text("\n".join(blocks), encoding="utf-8")
    return path


def write_spoken_script(path, texts, breaths=None):
    """写只有气口行的极简稿，供 parse_spoken 读取句数。"""
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    lines = []
    for i, text in enumerate(texts):
        breath = breaths[i] if breaths else "随口气口%d" % i
        lines.append('[%s] (情绪) "%s"' % (breath, text))
    path.write_text("\n".join(lines), encoding="utf-8")
    return path


@pytest.fixture
def make_episode(tmp_path):
    """返回工厂：构造一个期目录（assets/voice.wav + voice.srt + script_*.md）。"""
    def _make(cues, script_texts, wav_ms, breaths=None, date="20261222", name=None):
        ep = tmp_path / (name or ("%s_recap" % date))
        (ep / "assets").mkdir(parents=True, exist_ok=True)
        (ep / "data").mkdir(parents=True, exist_ok=True)
        write_wav(ep / "assets" / "voice.wav", wav_ms)
        write_srt(ep / "assets" / "voice.srt", cues)
        script = write_spoken_script(
            ep / "assets" / ("script_%s.md" % date), script_texts, breaths)
        return ep, script
    return _make
