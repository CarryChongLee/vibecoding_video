# 【make_sample.py】用真实网页截图做 B-roll、口播配音和字幕，合成一条竖版样片。
"""用法：python pipeline/make_sample.py --date 20261217
配音用 edge-tts（免费临时音色）；豆包 Key 配好后可直接替换 audio 目录里的 mp3。
"""
import argparse
import asyncio
import json
import os
import re
import subprocess
import sys
from pathlib import Path

import imageio_ffmpeg
from PIL import Image, ImageDraw, ImageFont

sys.path.insert(0, str(Path(__file__).resolve().parent))
from config import paths

ROOT = str(paths.ROOT)
SHOTS = str(paths.BROLL)
OUT = str(paths.episode_dir("20261216", "sample"))
W, H = 1080, 1920
VOICE = "zh-CN-YunxiNeural"
FPS = 30

FONT_B = r"C:/Windows/Fonts/msyhbd.ttc"
FONT_R = r"C:/Windows/Fonts/msyh.ttc"
BG = (12, 16, 22)
FG = (245, 246, 248)
SUB = (176, 186, 198)
ACC = (232, 75, 74)

# crop: 百度财经 page.png 内关键区域 (left, top, right, bottom)，按 1850x1075 原图坐标
SEGS = [
    {"id": "01_hook", "role": "A", "shot": None,
     "screen": ["指数没怎么跌", "你的账户呢"],
     "text": "指数没怎么跌，但我猜你打开账户，今天没那么平静。"},
    {"id": "02_feel", "role": "B", "shot": "s02_baidu_breadth",
     "crop": (20, 55, 910, 330),
     "screen": ["上涨2994", "下跌1797"],
     "text": "上涨2994只，下跌1797只。指数红的，个股也多数在涨，但涨幅集中在少数几个方向。你手里的没动，不是你一个人的问题。"},
    {"id": "03_volume", "role": "B", "shot": "s02_baidu_breadth",
     "crop": (920, 50, 1830, 335),
     "screen": ["成交额3040亿", "热点抱团"],
     "text": "钱在哪？成交额3040亿，半导体、元件、自动化这三个方向吸走了最多资金。指数是权重撑住的，热点在抱团。"},
    {"id": "04_board", "role": "B", "shot": "s04_baidu_boards",
     "crop": (20, 495, 1830, 780),
     "screen": ["热门板块", "看资金在哪"],
     "text": "热门板块前排是消费电子、医疗服务、元件、软件开发。说白了，钱还是在科技和医药里打转。别把一个板块的涨，当成全面回暖。"},
    {"id": "05_journal", "role": "A", "shot": None,
     "screen": ["我的账本", "【待填：你的真实动作】"],
     "text": "我今天没追。缩量分化的日子，我只看不动，手里有的方向也不加。这只是我的记录，不是建议。"},
    {"id": "06_watch", "role": "A", "shot": None,
     "screen": ["明天只盯三个数", "量能 / 涨跌家数 / 3632"],
     "text": "明天我盯三个数：量能能不能续，上涨家数能不能守住三千，上证能不能站稳3632。三个没确认之前，我只当这是结构性抱团。"},
    {"id": "07_cta", "role": "A", "shot": None,
     "screen": ["这波热点", "能接力吗？"],
     "text": "你觉得这波科技和医药，是接力还是见顶？评论区打1或者2。"},
]


def font(path, size):
    return ImageFont.truetype(path, size)


def wrap(text, f, maxw, draw):
    lines, cur = [], ""
    for ch in text:
        t = cur + ch
        if draw.textlength(t, font=f) > maxw and cur:
            lines.append(cur)
            cur = ch
        else:
            cur = t
    if cur:
        lines.append(cur)
    return lines


def load_snapshot(date):
    mp = os.path.join(SHOTS, date, "manifest.json")
    data = json.load(open(mp, encoding="utf-8"))
    for s in data["shots"]:
        if s.get("snapshot"):
            return s["snapshot"]
    return {}


def fill(text, snap):
    if not snap:
        return text
    if re.fullmatch(r"成交额[0-9]+亿", text) and snap.get("amount") is not None:
        return "成交额%.0f亿" % snap["amount"]
    if text.startswith("上涨") and snap.get("up") is not None:
        return "上涨%d" % snap["up"]
    if text.startswith("下跌") and snap.get("down") is not None:
        return "下跌%d" % snap["down"]
    v = {"amount": snap.get("amount"), "up": snap.get("up"), "down": snap.get("down"),
         "sh": snap.get("sh"), "boards": "、".join(snap.get("boards", [])[:4])}
    for k, val in v.items():
        if val is None:
            continue
        if k == "amount":
            text = re.sub(r"成交额[0-9.]+亿", "成交额%.0f亿" % val, text)
        elif k == "up":
            text = re.sub(r"上涨[0-9]+", "上涨%d" % val, text)
        elif k == "down":
            text = re.sub(r"下跌[0-9]+", "下跌%d" % val, text)
        elif k == "sh":
            text = re.sub(r"3632", str(val), text)
        elif k == "boards" and val:
            text = re.sub(r"热门板块前排是[^。]+。", "热门板块前排是" + val + "。", text)
    return text


def make_frame(seg, date, path, snap):
    im = Image.new("RGB", (W, H), BG)
    d = ImageDraw.Draw(im)
    fbig = font(FONT_B, 92 if seg["role"] == "A" else 76)
    fsub = font(FONT_R, 40)
    fcap = font(FONT_R, 34)

    if seg["role"] == "B" and seg["shot"]:
        sp = os.path.join(SHOTS, date, seg["shot"], "page.png")
        d.text((80, 55), "B-ROLL / 百度财经 FinScope", font=fcap, fill=ACC)
        if os.path.exists(sp):
            shot = Image.open(sp).convert("RGB")
            c = seg.get("crop")
            detail = shot.crop(c) if c else shot
            dh = int(detail.height * W / detail.width)
            detail = detail.resize((W, dh))
            top = 110
            im.paste(detail, (0, top))
            d.rectangle((0, top, W, top + dh), outline=(70, 80, 95), width=3)
            y = top + dh + 80
        else:
            y = 430
        for i, line in enumerate(seg["screen"]):
            d.text((80, y + i * 92), fill(seg["id"] + "|" + line, snap).split("|", 1)[1], font=fbig, fill=FG)
    else:
        d.text((80, 120), "A-ROLL / 我的判断", font=fcap, fill=ACC)
        for i, line in enumerate(seg["screen"]):
            d.text((80, 520 + i * 130), line, font=fbig, fill=FG)

    # 字幕区：底部深色条 + 分段文字
    box_y = H - 430
    d.rectangle((0, box_y, W, H), fill=(8, 11, 16))
    lines = wrap(fill(seg["text"], snap), fsub, W - 140, d)
    y = box_y + 50
    for line in lines[:5]:
        d.text((70, y), line, font=fsub, fill=SUB)
        y += 66
    im.save(path)


def synth_wav(text, path):
    """本机 SAPI 语音合成，离线可用；音色仅用于样片占位。"""
    import pythoncom
    import win32com.client
    pythoncom.CoInitialize()
    try:
        sp = win32com.client.Dispatch("SAPI.SpVoice")
        voices = sp.GetVoices()
        for i in range(voices.Count):
            if "Chinese" in voices.Item(i).GetDescription():
                sp.Voice = voices.Item(i)
                break
        sp.Rate = 1
        stream = win32com.client.Dispatch("SAPI.SpFileStream")
        stream.Open(path, 3, False)
        sp.AudioOutputStream = stream
        sp.Speak(text, 0)
        stream.Close()
    finally:
        pythoncom.CoUninitialize()


def synth_all(audio_dir, snap):
    os.makedirs(audio_dir, exist_ok=True)
    for s in SEGS:
        p = os.path.join(audio_dir, s["id"] + ".wav")
        if os.path.exists(p) and os.path.getsize(p) > 4000:
            continue
        synth_wav(fill(s["text"], snap), p)
        print("tts", s["id"], os.path.getsize(p))


def dur(ff, path):
    p = subprocess.run([ff, "-i", path], capture_output=True, text=True, encoding="utf-8", errors="ignore")
    import re
    m = re.search(r"Duration: (\d+):(\d+):(\d+\.\d+)", p.stderr)
    if not m:
        return 3.0
    return int(m[1]) * 3600 + int(m[2]) * 60 + float(m[3])


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--date", default="20261217")
    ap.add_argument("--out", default=OUT)
    a = ap.parse_args()
    os.makedirs(a.out, exist_ok=True)
    img_dir = os.path.join(a.out, "img")
    audio_dir = os.path.join(a.out, "audio")
    os.makedirs(img_dir, exist_ok=True)

    snap = load_snapshot(a.date)
    synth_all(audio_dir, snap)
    ff = imageio_ffmpeg.get_ffmpeg_exe()

    chunks, total = [], 0.0
    for s in SEGS:
        ip = os.path.join(img_dir, s["id"] + ".png")
        ap_ = os.path.join(audio_dir, s["id"] + ".wav")
        make_frame(s, a.date, ip, snap)
        sec = dur(ff, ap_) + 0.45
        total += sec
        cp = os.path.join(a.out, s["id"] + ".mp4")
        subprocess.run([ff, "-y", "-loop", "1", "-framerate", str(FPS), "-i", ip, "-i", ap_,
                        "-c:v", "libx264", "-tune", "stillimage", "-preset", "veryfast",
                        "-c:a", "aac", "-b:a", "192k", "-pix_fmt", "yuv420p",
                        "-t", "%.3f" % sec, "-shortest", cp],
                       capture_output=True, text=True, encoding="utf-8", errors="ignore")
        chunks.append((cp, sec))
        print("chunk", s["id"], round(sec, 2))

    lst = os.path.join(a.out, "concat.txt")
    with open(lst, "w", encoding="utf-8") as f:
        for cp, _ in chunks:
            f.write("file '%s'\n" % cp.replace("\\", "/"))
    final = os.path.join(a.out, "sample_1216.mp4")
    subprocess.run([ff, "-y", "-f", "concat", "-safe", "0", "-i", lst, "-c", "copy", final],
                   capture_output=True, text=True, encoding="utf-8", errors="ignore")
    meta = {"date": a.date, "voice": VOICE, "duration_sec": round(total, 2),
            "segments": [{"id": s["id"], "role": s["role"], "shot": s["shot"], "text": fill(s["text"], snap)} for s in SEGS],
            "note": "第05段文案为占位，必须替换为你的真实操作；配音为 edge-tts 临时音色"}
    with open(os.path.join(a.out, "meta.json"), "w", encoding="utf-8") as f:
        json.dump(meta, f, ensure_ascii=False, indent=1)
    print(json.dumps({"final": final, "duration": round(total, 2)}, ensure_ascii=False))


if __name__ == "__main__":
    sys.exit(main())
