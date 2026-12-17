# QC 报告 · recap_1217
成片：D:\今日头条\recap_1217\out\recap_1217.mp4
时长 63.00s

## 流

- `Stream #0:0[0x1](und): Video: h264 (High) (avc1 / 0x31637661), yuv420p(progressive), 1080x1920, 312 kb/s, 30 fps, 30 tbr, 15360 tbn (default)`
- `Stream #0:1[0x2](und): Audio: aac (LC) (mp4a / 0x6134706D), 44100 Hz, mono, fltp, 162 kb/s (default)`
✓ 视频流 h264
- 成片时长 63.00s

## 时长对齐（两级时钟口径）

- layout 期望：视频 62.99s / 1890 帧 · 音轨 62.99s
- ✓ 与期望差 0.01s
- ✓ 实测视频流 1890 帧 = 期望 1890 帧
- 音轨 62.99s，成片 63.00s（+0.01s，片尾留白，正常）

## 音量

- 成片 mean_volume -20.5 dB · 基准音轨 audio\narration-full.mp3 -20.5 dB

## 抽帧体检

- 抽了 12 帧 → out/qc_frames/（本片抽帧体积中位数 39KB，可疑线 13KB）
  -   0.25s    36KB
  -   4.69s    36KB
  -   8.77s    39KB
  -  16.17s    56KB
  -  23.13s    40KB
  -  27.09s    49KB
  -  32.81s    40KB
  -  36.69s    45KB
  -  42.57s    32KB
  -  48.17s    32KB
  -  50.65s    39KB
  -  56.17s    35KB

## 速览图

- out/qc_sheet.jpg（2×6，时间点见 qc_frames 文件名）

## 结论：全部通过 ✓（速览图仍需肉眼过一遍字幕带与构图）