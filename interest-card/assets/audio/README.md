# 音效与配乐位

**当前没有本地音频文件入库**，位子与登记规则先立好。

## 已登记的平台侧引用

- 卡面 `BgMusicUrl` 与落地页 BGM 目前是同一首平台侧配乐地址（由宿主在卡面播放）
- 规范：卡面 BGM 由宿主播放，**不计入**全游戏 15 个音频上限，也不在游戏内重复播放；落地页自己起歌，首次点击补播兜底
- 地址属平台资源，**不把地址或任何凭证写进本仓库**

## 第三方 → 我方可用的转化路径

1. 从 **Kenney · Interface Sounds / Impact Sounds / UI Audio**（CC0，成套、风格统一）或 **Freesound 过滤到 CC0** 取样本
2. 离线转成 **MP3**，核对时长、循环点、音量、触发时机
3. 连续触发时核对叠音、BGM 循环与离场释放；加工（变调/拉伸/过插件）后再交付，降低 Content ID 误认领
4. 按 `sfx.<语义名>` / `bgm.<语义名>` 命名，登记进 `assets/REGISTRY.json`（source / license / credits / used_by）
5. 跑 `python3 tools/check_assets.py`，确认总数 ≤ 15
6. 接入运行工程时按平台口径转存回填，归档不等于已上线

## 不入库

- 许可禁止"以音效形式再供应"的来源（如 Sonniss GDC Bundle）：只登记链接
- CC BY 类需署名的，必须同时写 `credits`
- CC BY-NC、ND 一律不取
