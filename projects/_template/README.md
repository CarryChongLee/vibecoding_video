# 新期模板（复制前先确认项目：每日复盘按日期 / 一城一产按地区）

复制本目录到 projects/<栏目>/episodes/<期>/，然后：
1. assets/ 放该期私有素材（口播.wav / 分镜图 / 截图）
2. data/ 放 subs.json / align.json / anchors.json / 数据快照
3. props.json 填 template/theme/brand/audioSrc/captions/scenes/durationInFrames
4. python engines/remotion/scripts/sync_assets.py projects/<栏目>/episodes/<期> --clean
5. npx remotion render（见 engines/remotion/README.md）
