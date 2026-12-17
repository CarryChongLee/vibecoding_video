# QC 报告 · recap_1215
成片：D:\今日头条\recap_1215\out\recap_1215.mp4
时长 103.93s

## 流

- `Stream #0:0[0x1](und): Video: h264 (High) (avc1 / 0x31637661), yuv420p(progressive), 1080x1920, 313 kb/s, 30 fps, 30 tbr, 15360 tbn (default)`
- `Stream #0:1[0x2](und): Audio: aac (LC) (mp4a / 0x6134706D), 44100 Hz, mono, fltp, 160 kb/s (default)`
✓ 视频流 h264
- 成片时长 103.93s

## 时长对齐（两级时钟口径）

- layout 期望：视频 103.95s / 3118 帧 · 音轨 103.95s
- ✓ 与期望差 0.02s
- ✓ 实测视频流 3118 帧 = 期望 3118 帧
- 音轨 103.95s，成片 103.93s（-0.02s，片尾留白，正常）

## 音量

- 成片 mean_volume -20.2 dB · 基准音轨 audio\narration-full.mp3 -20.2 dB

## 抽帧体检

- 抽了 12 帧 → out/qc_frames/（本片抽帧体积中位数 47KB，可疑线 16KB）
  -   0.25s    37KB
  -   5.53s    54KB
  -  14.89s    48KB
  -  24.21s    35KB
  -  35.25s    41KB
  -  41.09s    56KB
  -  52.09s    51KB
  -  62.37s    47KB
  -  68.85s    38KB
  -  79.33s    56KB
  -  87.65s    46KB
  -  95.81s    47KB

## 速览图

- out/qc_sheet.jpg（2×6，时间点见 qc_frames 文件名）

## 结论：全部通过 ✓（速览图仍需肉眼过一遍字幕带与构图）