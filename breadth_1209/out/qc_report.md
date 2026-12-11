# QC 报告 · breadth_1209
成片：D:\今日头条\breadth_1209\out\breadth_1209.mp4
时长 152.17s

## 流

- `Stream #0:0[0x1](und): Video: h264 (High) (avc1 / 0x31637661), yuv420p(progressive), 1080x1920, 296 kb/s, 30 fps, 30 tbr, 15360 tbn (default)`
- `Stream #0:1[0x2](und): Audio: aac (LC) (mp4a / 0x6134706D), 44100 Hz, mono, fltp, 139 kb/s (default)`
✓ 视频流 h264
- 成片时长 152.17s

## 时长对齐（两级时钟口径）

- layout 期望：视频 152.16s / 4565 帧 · 音轨 152.16s
- ✓ 与期望差 0.01s
- ✓ 实测视频流 4565 帧 = 期望 4565 帧
- 音轨 152.16s，成片 152.17s（+0.01s，片尾留白，正常）

## 音量

- 成片 mean_volume -24.9 dB · 基准音轨 audio\narration-full.mp3 -24.9 dB

## 抽帧体检

- 抽了 12 帧 → out/qc_frames/（本片抽帧体积中位数 57KB，可疑线 20KB）
  -   0.25s    36KB
  -  11.51s    42KB
  -  25.59s    45KB
  -  35.59s    66KB
  -  49.22s    57KB
  -  60.20s    57KB
  -  72.15s    66KB
  -  87.06s    58KB
  - 100.39s    61KB
  - 111.62s    51KB
  - 124.69s    49KB
  - 138.67s    68KB

## 速览图

- out/qc_sheet.jpg（2×6，时间点见 qc_frames 文件名）

## 结论：全部通过 ✓（速览图仍需肉眼过一遍字幕带与构图）