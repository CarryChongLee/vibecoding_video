# QC 报告 · up_not_breakeven_1214
成片：D:\今日头条\up_not_breakeven_1214\out\up_not_breakeven_1214.mp4
时长 83.53s

## 流

- `Stream #0:0[0x1](und): Video: h264 (High) (avc1 / 0x31637661), yuv420p(progressive), 1080x1920, 312 kb/s, 30 fps, 30 tbr, 15360 tbn (default)`
- `Stream #0:1[0x2](und): Audio: aac (LC) (mp4a / 0x6134706D), 44100 Hz, mono, fltp, 139 kb/s (default)`
✓ 视频流 h264
- 成片时长 83.53s

## 时长对齐（两级时钟口径）

- layout 期望：视频 83.53s / 2506 帧 · 音轨 83.53s
- ✓ 与期望差 0.00s
- ✓ 实测视频流 2506 帧 = 期望 2506 帧
- 音轨 83.53s，成片 83.53s（+0.00s，片尾留白，正常）

## 音量

- 成片 mean_volume -25.6 dB · 基准音轨 audio\narration-full.mp3 -25.6 dB

## 抽帧体检

- 抽了 12 帧 → out/qc_frames/（本片抽帧体积中位数 44KB，可疑线 15KB）
  -   0.25s    37KB
  -   5.55s    54KB
  -  13.97s    44KB
  -  21.40s    42KB
  -  27.84s    47KB
  -  35.13s    43KB
  -  41.78s    39KB
  -  46.18s    50KB
  -  55.89s    47KB
  -  61.27s    38KB
  -  70.86s    46KB
  -  76.16s    44KB

## 速览图

- out/qc_sheet.jpg（2×6，时间点见 qc_frames 文件名）

## 结论：全部通过 ✓（速览图仍需肉眼过一遍字幕带与构图）