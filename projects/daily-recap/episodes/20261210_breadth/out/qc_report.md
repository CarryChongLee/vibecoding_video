# QC 报告 · breadth_1210
成片：D:\今日头条\breadth_1210\out\breadth_1210.mp4
时长 110.73s

## 流

- `Stream #0:0[0x1](und): Video: h264 (High) (avc1 / 0x31637661), yuv420p(progressive), 1080x1920, 279 kb/s, 30 fps, 30 tbr, 15360 tbn (default)`
- `Stream #0:1[0x2](und): Audio: aac (LC) (mp4a / 0x6134706D), 44100 Hz, mono, fltp, 137 kb/s (default)`
✓ 视频流 h264
- 成片时长 110.73s

## 时长对齐（两级时钟口径）

- layout 期望：视频 110.73s / 3322 帧 · 音轨 110.73s
- ✓ 与期望差 0.00s
- ✓ 实测视频流 3322 帧 = 期望 3322 帧
- 音轨 110.73s，成片 110.73s（+0.00s，片尾留白，正常）

## 音量

- 成片 mean_volume -25.0 dB · 基准音轨 audio\narration-full.mp3 -25.0 dB

## 抽帧体检

- 抽了 12 帧 → out/qc_frames/（本片抽帧体积中位数 47KB，可疑线 16KB）
  -   0.25s    39KB
  -   8.02s    44KB
  -  15.53s    49KB
  -  27.65s    38KB
  -  36.83s    46KB
  -  46.57s    45KB
  -  56.44s    47KB
  -  66.44s    49KB
  -  76.23s    49KB
  -  85.55s    47KB
  -  94.89s    52KB
  - 103.48s    39KB

## 速览图

- out/qc_sheet.jpg（2×6，时间点见 qc_frames 文件名）

## 结论：全部通过 ✓（速览图仍需肉眼过一遍字幕带与构图）