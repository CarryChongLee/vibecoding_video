# QC 报告 · recap_1216
成片：D:\今日头条\recap_1216\out\recap_1216.mp4
时长 93.23s

## 流

- `Stream #0:0[0x1](und): Video: h264 (High) (avc1 / 0x31637661), yuv420p(progressive), 1080x1920, 293 kb/s, 30 fps, 30 tbr, 15360 tbn (default)`
- `Stream #0:1[0x2](und): Audio: aac (LC) (mp4a / 0x6134706D), 44100 Hz, mono, fltp, 170 kb/s (default)`
✓ 视频流 h264
- 成片时长 93.23s

## 时长对齐（两级时钟口径）

- layout 期望：视频 93.24s / 2797 帧 · 音轨 93.24s
- ✓ 与期望差 0.01s
- ✓ 实测视频流 2797 帧 = 期望 2797 帧
- 音轨 93.24s，成片 93.23s（-0.01s，片尾留白，正常）

## 音量

- 成片 mean_volume -20.3 dB · 基准音轨 audio\narration-full.mp3 -20.2 dB

## 抽帧体检

- 抽了 12 帧 → out/qc_frames/（本片抽帧体积中位数 45KB，可疑线 15KB）
  -   0.25s    37KB
  -   5.59s    49KB
  -  11.97s    43KB
  -  19.20s    43KB
  -  25.85s    35KB
  -  32.98s    37KB
  -  43.15s    50KB
  -  48.84s    38KB
  -  59.05s    53KB
  -  68.39s    45KB
  -  75.25s    51KB
  -  85.46s    52KB

## 速览图

- out/qc_sheet.jpg（2×6，时间点见 qc_frames 文件名）

## 结论：全部通过 ✓（速览图仍需肉眼过一遍字幕带与构图）