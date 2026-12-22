# QC Report · 20261222

- 生成时间：2026-12-22T09:16:43+08:00
- 期目录：D:\今日头条\projects\daily-recap\episodes\20261222_recap
- 结论：**PASS**（PASS 19 / FAIL 0 / WARN 0）

| 检查项 | 结果 | 说明 |
|---|---|---|
| 交付物 video.mp4 | PASS | D:\今日头条\projects\daily-recap\episodes\20261222_recap\out\video.mp4 (4402749 bytes) |
| 交付物 cover.png | PASS | D:\今日头条\projects\daily-recap\episodes\20261222_recap\out\cover.png (244689 bytes) |
| 交付物 title.txt | PASS | D:\今日头条\projects\daily-recap\episodes\20261222_recap\out\title.txt (26 bytes) |
| 交付物 body.txt | PASS | D:\今日头条\projects\daily-recap\episodes\20261222_recap\out\body.txt (321 bytes) |
| 交付物 tag.txt | PASS | D:\今日头条\projects\daily-recap\episodes\20261222_recap\out\tag.txt (81 bytes) |
| ffprobe 解码/1080x1920/H.264 | PASS | 1080x1920 h264 fps=30 |
| 抽帧目检素材 | PASS | 5 帧 → out/qc_frames/ |
| 稿唯一源头存在且 approved | PASS | D:\今日头条\projects\daily-recap\episodes\20261222_recap\assets\script_20261222.md status=approved |
| align 三项强校验通过 | PASS | status=aligned checks={'sentenceCountMatch': True, 'scriptCount': 9, 'srtCueCount': 9, 'alignCount': 9, 'zeroOverlap': True, 'frameAdjacent': True, 'cueTimelineMonotonic': True, 'cueOverlapMs': 0, 'cueOverlapToleranceMs': 50, 'durationDiffMs': 0, 'durationDiffLimitMs': 200, 'frameCoverage': True, 'passed': True, 'checkedAt': '2026-12-22T00:39:13+08:00'} |
| 未对齐不得写已对齐 | PASS | placeholder 稿/契约中禁止出现『已对齐』 |
| captions 切点取 align 句帧号 | PASS | 9 captions / 9 句帧 |
| props.alignStatus | PASS | aligned |
| 素材期私有 | PASS | D:\今日头条\projects\daily-recap\episodes\20261222_recap\assets |
| R8 不点标的/代码 | PASS | codes=0 blacklist=[] |
| 情绪仅雪球+东财（无抖音） | PASS | ['雪球公开帖', '东方财富股吧公开帖'] |
| 数字带 source/as_of | PASS | sources=['index', 'ma_sh', 'activity', 'sectors', 'capital_flow'] |
| 盘后口径分层（Q1） | PASS | full_day_with_after_hours_pricing |
| 禁用动效 API 静态检查 | PASS | hits=[] |
| isSkeleton 拦截 + getTheme 唯一读令牌 | PASS | D:\今日头条\engines\remotion\src\templates\recap\RecapTemplate.tsx |

## 复现命令

```bash
python pipeline/qc_episode.py D:\今日头条\projects\daily-recap\episodes\20261222_recap
```
