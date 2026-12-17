# engines/ 说明

两个 HyperFrames 工程（原始项目名都是 hf_*，整理时迁入 engines/）。
`index.html` 由 `pipeline/build_video.py` / `pipeline/build_video_fast.py` 按 SRT+音频+B-roll 生成，素材放各自 `assets/`。

## hyperframes_sample

- **用途**：标准竖屏成片工程——SRT 逐句字幕 + 2 处 B-roll（东财手机行情图，裁掉个股名）+ 品牌条/免责声明；`pipeline/build_video.py` 的默认工程目录。
- **对应**：`20261217_recap` 期（产物 `close_1217.mp4`，64.34s，1080×1920，2.59MB）。
- **当前是否在用**：**在用**（成片主路径）。

## hyperframes_fast

- **用途**：高频切镜实验版——15 个镜头、平均 4.1s 一镜、4 张手机界面（breadth/industry_rank/concept_rank/flow_rank）轮换，每镜微推近；`pipeline/build_video_fast.py` 的默认工程目录。
- **对应**：`20261217_recap` 期的备选实验（产物 `close_1217_fast.mp4`，64.34s，1080×1920，44.7MB）。
- **当前是否在用**：**不在用**（审片后未采纳，作实验/备选保留）。
