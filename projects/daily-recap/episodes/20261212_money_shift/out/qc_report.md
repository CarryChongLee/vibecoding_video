# QC 报告 · money_shift_1212
成片：D:\今日头条\money_shift_1212\out\money_shift_1212.mp4
时长 85.53s

## 流

- `Stream #0:0[0x1](und): Video: h264 (High) (avc1 / 0x31637661), yuv420p(progressive), 1080x1920, 302 kb/s, 30 fps, 30 tbr, 15360 tbn (default)`
- `Stream #0:1[0x2](und): Audio: aac (LC) (mp4a / 0x6134706D), 44100 Hz, mono, fltp, 139 kb/s (default)`
✓ 视频流 h264
- 成片时长 85.53s

## 时长对齐（两级时钟口径）

- layout 期望：视频 85.53s / 2566 帧 · 音轨 85.53s
- ✓ 与期望差 0.00s
- ✓ 实测视频流 2566 帧 = 期望 2566 帧
- 音轨 85.53s，成片 85.53s（+0.00s，片尾留白，正常）

## 音量

- 成片 mean_volume -25.2 dB · 基准音轨 audio\narration-full.mp3 -25.2 dB

## 抽帧体检

- 抽了 12 帧 → out/qc_frames/（本片抽帧体积中位数 43KB，可疑线 15KB）
  -   0.25s    37KB
  -   6.62s    43KB
  -  11.12s    53KB
  -  17.05s    44KB
  -  27.37s    43KB
  -  36.09s    39KB
  -  42.71s    53KB
  -  47.80s    34KB
  -  56.23s    41KB
  -  62.53s    40KB
  -  70.25s    47KB
  -  76.64s    38KB

## 速览图

- out/qc_sheet.jpg（2×6，时间点见 qc_frames 文件名）

## 结论：全部通过 ✓（速览图仍需肉眼过一遍字幕带与构图）