# QC 报告 · recap_1222
成片：D:\今日头条\projects\daily-recap\episodes\20261222_recap\out\recap_1222.mp4
时长 82.00s

## 流

- `Stream #0:0[0x1](und): Video: h264 (High) (avc1 / 0x31637661), yuv420p(progressive), 1080x1920, 370 kb/s, 30 fps, 30 tbr, 15360 tbn (default)`
- `Stream #0:1[0x2](und): Audio: aac (LC) (mp4a / 0x6134706D), 44100 Hz, mono, fltp, 167 kb/s (default)`
✓ 视频流 h264
- 成片时长 82.00s

## 时长对齐（两级时钟口径）

- layout 期望：视频 81.99s / 2460 帧 · 音轨 81.99s
- ✓ 与期望差 0.01s
- ✓ 实测视频流 2460 帧 = 期望 2460 帧
- 音轨 81.99s，成片 82.00s（+0.01s，片尾留白，正常）

## 音量

- 成片 mean_volume -20.7 dB · 基准音轨 audio\narration-full.mp3 -20.7 dB

## 抽帧体检

- 抽了 12 帧 → out/qc_frames/（本片抽帧体积中位数 45KB，可疑线 16KB）
  -   0.25s    36KB
  -   6.15s    52KB
  -  14.72s    40KB
  -  19.68s    50KB
  -  27.60s    42KB
  -  33.35s    37KB
  -  40.42s    45KB
  -  45.91s    56KB
  -  55.05s    52KB
  -  60.74s    57KB
  -  67.90s    43KB
  -  74.71s    32KB

## 速览图

- out/qc_sheet.jpg（2×6，时间点见 qc_frames 文件名）

## 结论：全部通过 ✓（速览图仍需肉眼过一遍字幕带与构图）