# QC 报告 · breadth_1211
成片：D:\今日头条\breadth_1211\out\breadth_1211.mp4
时长 108.80s

## 流

- `Stream #0:0[0x1](und): Video: h264 (High) (avc1 / 0x31637661), yuv420p(progressive), 1080x1920, 284 kb/s, 30 fps, 30 tbr, 15360 tbn (default)`
- `Stream #0:1[0x2](und): Audio: aac (LC) (mp4a / 0x6134706D), 44100 Hz, mono, fltp, 133 kb/s (default)`
✓ 视频流 h264
- 成片时长 108.80s

## 时长对齐（两级时钟口径）

- layout 期望：视频 108.81s / 3264 帧 · 音轨 108.83s
- ✓ 与期望差 0.01s
- ✓ 实测视频流 3264 帧 = 期望 3264 帧
- 音轨 108.83s，成片 108.80s（-0.03s，片尾留白，正常）

## 音量

- 成片 mean_volume -25.2 dB · 基准音轨 audio\narration-full.mp3 -25.2 dB

## 抽帧体检

- 抽了 12 帧 → out/qc_frames/（本片抽帧体积中位数 50KB，可疑线 17KB）
  -   0.25s    37KB
  -   8.51s    38KB
  -  15.82s    47KB
  -  25.22s    39KB
  -  35.23s    53KB
  -  43.81s    54KB
  -  53.79s    57KB
  -  63.47s    50KB
  -  72.85s    50KB
  -  82.84s    46KB
  -  91.43s    58KB
  - 100.52s    46KB

## 速览图

- out/qc_sheet.jpg（2×6，时间点见 qc_frames 文件名）

## 结论：全部通过 ✓（速览图仍需肉眼过一遍字幕带与构图）