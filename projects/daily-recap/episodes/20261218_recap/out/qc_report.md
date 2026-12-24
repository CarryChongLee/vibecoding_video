# QC 报告 · recap_1218
成片：D:\今日头条\episodes\20261218_recap\out\recap_1218.mp4
时长 67.33s

## 流

- `Stream #0:0[0x1](und): Video: h264 (High) (avc1 / 0x31637661), yuv420p(progressive), 1080x1920, 285 kb/s, 30 fps, 30 tbr, 15360 tbn (default)`
- `Stream #0:1[0x2](und): Audio: aac (LC) (mp4a / 0x6134706D), 44100 Hz, mono, fltp, 158 kb/s (default)`
✓ 视频流 h264
- 成片时长 67.33s

## 时长对齐（两级时钟口径）

- layout 期望：视频 67.35s / 2020 帧 · 音轨 67.35s
- ✓ 与期望差 0.02s
- ✓ 实测视频流 2020 帧 = 期望 2020 帧
- 音轨 67.35s，成片 67.33s（-0.02s，片尾留白，正常）

## 音量

- 成片 mean_volume -23.2 dB · 基准音轨 audio\narration-full.mp3 -23.2 dB

## 抽帧体检

- 抽了 12 帧 → out/qc_frames/（本片抽帧体积中位数 38KB，可疑线 13KB）
  -   0.25s    36KB
  -   2.83s    36KB
  -   8.04s    46KB
  -  15.85s    33KB
  -  21.16s    41KB
  -  28.18s    52KB
  -  34.30s    38KB
  -  37.75s    51KB
  -  46.56s    37KB
  -  54.05s    34KB
  -  56.94s    41KB
  -  63.64s    35KB

## 速览图

- out/qc_sheet.jpg（2×6，时间点见 qc_frames 文件名）

## 结论：全部通过 ✓（速览图仍需肉眼过一遍字幕带与构图）