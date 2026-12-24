# QC 报告 · recap_1221
成片：D:\今日头条\projects\daily-recap\episodes\20261221_recap\out\recap_1221.mp4
时长 85.07s

## 流

- `Stream #0:0[0x1](und): Video: h264 (High) (avc1 / 0x31637661), yuv420p(progressive), 1080x1920, 327 kb/s, 30 fps, 30 tbr, 15360 tbn (default)`
- `Stream #0:1[0x2](und): Audio: aac (LC) (mp4a / 0x6134706D), 44100 Hz, mono, fltp, 162 kb/s (default)`
✓ 视频流 h264
- 成片时长 85.07s

## 时长对齐（两级时钟口径）

- layout 期望：视频 85.08s / 2552 帧 · 音轨 85.08s
- ✓ 与期望差 0.01s
- ✓ 实测视频流 2552 帧 = 期望 2552 帧
- 音轨 85.08s，成片 85.07s（-0.01s，片尾留白，正常）

## 音量

- 成片 mean_volume -20.3 dB · 基准音轨 audio\narration-full.mp3 -20.3 dB

## 抽帧体检

- 抽了 12 帧 → out/qc_frames/（本片抽帧体积中位数 47KB，可疑线 16KB）
  -   0.25s    43KB
  -   9.01s    35KB
  -  17.42s    47KB
  -  23.45s    35KB
  -  28.72s    52KB
  -  36.06s    57KB
  -  44.16s    67KB
  -  48.71s    40KB
  -  54.59s    69KB
  -  65.66s    63KB
  -  72.58s    35KB
  -  78.74s    34KB

## 速览图

- out/qc_sheet.jpg（2×6，时间点见 qc_frames 文件名）

## 结论：全部通过 ✓（速览图仍需肉眼过一遍字幕带与构图）