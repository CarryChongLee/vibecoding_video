# QC 报告 · fomo_anxiety_1213
成片：D:\今日头条\fomo_anxiety_1213\out\fomo_anxiety_1213.mp4
时长 81.67s

## 流

- `Stream #0:0[0x1](und): Video: h264 (High) (avc1 / 0x31637661), yuv420p(progressive), 1080x1920, 307 kb/s, 30 fps, 30 tbr, 15360 tbn (default)`
- `Stream #0:1[0x2](und): Audio: aac (LC) (mp4a / 0x6134706D), 44100 Hz, mono, fltp, 137 kb/s (default)`
✓ 视频流 h264
- 成片时长 81.67s

## 时长对齐（两级时钟口径）

- layout 期望：视频 81.65s / 2450 帧 · 音轨 81.66s
- ✓ 与期望差 0.02s
- ✓ 实测视频流 2450 帧 = 期望 2450 帧
- 音轨 81.66s，成片 81.67s（+0.01s，片尾留白，正常）

## 音量

- 成片 mean_volume -25.2 dB · 基准音轨 audio\narration-full.mp3 -25.2 dB

## 抽帧体检

- 抽了 12 帧 → out/qc_frames/（本片抽帧体积中位数 40KB，可疑线 14KB）
  -   0.25s    39KB
  -   6.06s    37KB
  -  15.06s    34KB
  -  20.81s    56KB
  -  29.37s    40KB
  -  35.09s    49KB
  -  41.68s    33KB
  -  47.59s    35KB
  -  55.37s    43KB
  -  63.29s    30KB
  -  70.81s    42KB
  -  75.71s    49KB

## 速览图

- out/qc_sheet.jpg（2×6，时间点见 qc_frames 文件名）

## 结论：全部通过 ✓（速览图仍需肉眼过一遍字幕带与构图）