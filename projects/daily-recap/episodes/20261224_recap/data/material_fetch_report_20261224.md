# 素材抓取报告 · 20261224_recap

时间：2026-12-24T17:25:46+08:00 ｜ 来源登记：`projects/daily-recap/episodes/20261224_recap/data/material_sources_20261224.json`
产物落点：`assets/material/`（期私有，不推公开看板仓库）

## 下载结果

| 来源 | 文件 | 结果 |
|---|---|---|
| src-ndrc-oil | `assets/material/ndrc_oil_20261224.html` | ✓ 5721B |
| src-ndrc-oil | `assets/material/ndrc_price_table.jpeg` | ✓ skip(exists) |
| src-ce-oil | `assets/material/ce_oil_20261224.html` | ✓ 24102B |
| src-ce-oil | `assets/material/oil_price_ce.jpeg` | ✓ skip(exists) |
| src-10jqka-figure | `assets/material/figure_cost_compare.png` | ✓ skip(exists) |
| src-10jqka-figure | `assets/material/figure_revenue_sim.png` | ✓ skip(exists) |
| src-10jqka-figure | `assets/material/figure_loop_params.png` | ✓ skip(exists) |

## 需求状态变化

| 需求 | 状态 | 已核来源 / 落盘文件 |
|---|---|---|
| MN-20261224-01-01 | 待找 | 财联社 (2026-12-24) ｜ — |
| MN-20261224-02-01 | 待找 | —  ｜ — |
| MN-20261224-02-02 | 待找 | —  ｜ — |
| MN-20261224-03-01 | 已找到 | 国家发展和改革委员会 (2026-12-24) ｜ `assets/material/ndrc_oil_20261224.html`, `assets/material/ndrc_price_table.jpeg`, `assets/material/ce_oil_20261224.html`, `assets/material/oil_price_ce.jpeg` |
| MN-20261224-04-01 | 待找 | 同花顺财经 (2026-12-24) ｜ `assets/material/figure_cost_compare.png`, `assets/material/figure_revenue_sim.png`, `assets/material/figure_loop_params.png` |
| MN-20261224-04-02 | 已找到 | 国家发展和改革委员会 (2026-12-24) ｜ `assets/material/ndrc_oil_20261224.html`, `assets/material/ndrc_price_table.jpeg` |
| MN-20261224-05-01 | 待找 | 财联社 (2026-12-24) ｜ — |
| MN-20261224-06-01 | 待找 | —  ｜ — |
| MN-20261224-07-01 | 待找 | —  ｜ — |
| MN-20261224-07-02 | 待找 | —  ｜ — |
| MN-20261224-08-01 | 待找 | 财联社 (2026-12-24) ｜ — |
| MN-20261224-09-01 | 待找 | —  ｜ — |

## 受阻（需本机执行）

- **breadth / industry_rank / flow_rank / s02_baidu_breadth**：finance.baidu.com 与 wap.eastmoney.com 从沙盒直连均 403；capture_screenshots.py 依赖 win32api + Edge CDP 9222，需本机 Windows 执行
  - 动作：行情界面被出口策略挡（403），已用 close 快照 + 财联社收评核对文字口径；本机执行 python pipeline/capture_screenshots.py --date 20261224 --out <期>/assets/screenshots --flat --broll-date 20261224
- **stock_broll_library / a_roll_capture**：通用空镜授权库尚未建立；自拍与授权登记需本机完成
  - 动作：授权库未建，暂用纯色/渐变底 + 字幕静止帧占位，标『占位·不可发布』
- **remotion_explainer**：自研 MG / 时间线属打板阶段，需在 10 秒样片确认风格后生成；本次只抓素材不越界渲染
  - 动作：待打板：remotion_explainer 的 timeline / nodeDiagram 版式，帧号由 align.json 回填

## 合规

- 新闻配图/媒体图表默认「需授权登记，默认不可商用」，落盘仅作参考件，进成片前须登记授权或改自研重绘。
- 官方文件引用保留 publisher + url + asOf 与出处抬头，不裁切、不断章取义。
- 未取得可核验 URL 的来源（如央行公告）留空 evidence.url，不编造。
- 行情界面 403 被挡时不编盘面数字，文字口径另以 close 快照 + 财联社收评核对。
- 全部下载件留在期私有目录，不推送公开 Pages 仓库。
