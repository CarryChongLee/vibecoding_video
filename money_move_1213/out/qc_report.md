# QC 报告 · money_move_1213
成片：D:\今日头条\money_move_1213\out\money_move_1213.mp4
时长 70.13s

## 流

- `Stream #0:0[0x1](und): Video: h264 (High) (avc1 / 0x31637661), yuv420p(progressive), 1080x1920, 302 kb/s, 30 fps, 30 tbr, 15360 tbn (default)`
- `Stream #0:1[0x2](und): Audio: aac (LC) (mp4a / 0x6134706D), 44100 Hz, mono, fltp, 139 kb/s (default)`
✓ 视频流 h264
- 成片时长 70.13s

## 时长对齐（两级时钟口径）

- layout 期望：视频 70.15s / 2104 帧 · 音轨 70.16s
- ✓ 与期望差 0.02s
- ✓ 实测视频流 2104 帧 = 期望 2104 帧
- 音轨 70.16s，成片 70.13s（-0.03s，片尾留白，正常）

## 音量

- 成片 mean_volume -25.3 dB · 基准音轨 audio\narration-full.mp3 -25.3 dB

## 抽帧体检

- 抽了 12 帧 → out/qc_frames/（本片抽帧体积中位数 40KB，可疑线 14KB）
  -   0.25s    39KB
  -   4.32s    45KB
  -  10.91s    42KB
  -  15.31s    40KB
  -  21.73s    40KB
  -  28.47s    50KB
  -  34.12s    38KB
  -  40.68s    52KB
  -  46.26s    34KB
  -  52.30s    45KB
  -  58.46s    39KB
  -  64.34s    32KB

## 速览图

- out/qc_sheet.jpg（2×6，时间点见 qc_frames 文件名）

## 结论：全部通过 ✓（速览图仍需肉眼过一遍字幕带与构图）