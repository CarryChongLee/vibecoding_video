# engines/ 说明

**engines/ 只保留模板，不放任何一期成片工程。**

## template/

HyperFrames 期工程的最小骨架：

```
template/
  package.json       hyperframes CLI 脚本（check/render/preview）
  hyperframes.json   框架配置（assets 路径等）
  assets/            占位（.gitkeep）
```

每期工程不再写进 engines/。`pipeline/build_video.py --date <YYYYMMDD>`（或 `stages/prep_hf.py`）会在
`episodes/<date>_recap/hf/` 下**从 template 复制骨架**再生成 `index.html` 与 `assets/`。
`build_video.py` 拒绝在 engines/ 之下运行。

## 历史工程去哪了

| 原目录 | 现位置 |
|---|---|
| `engines/hyperframes_sample`（1217 标准成片工程：`close_1217.mp4`，64.34s，1080×1920） | `episodes/20261217_recap/hf/`（复制保存，2026-12-17 迁入） |
| `engines/hyperframes_fast`（1217 高频切镜实验版：`close_1217_fast.mp4`，44.7MB，未采纳） | `archive/engines_old/hyperframes_fast/` |

`archive/engines_old/hyperframes_sample/` 是归档原件（同 `episodes/20261217_recap/hf` 的复制），保留不删。
