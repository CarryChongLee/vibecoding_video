# 追觅俞浩 · 30 秒卡片样片验收记录（可复现）

## 1. 交付物（绝对路径）

- 样片 MP4：`D:\今日头条\projects\general-commentary\episodes\20261223-zhuimi-yuhao\out\zhuimi_yuhao_30s_sample.mp4`
- 成片抽帧 3×3 拼版：`D:\今日头条\projects\general-commentary\episodes\20261223-zhuimi-yuhao\out\contact_sheet_30s.png`
- 样片关键静帧（含入场/稳定态/复检）：`D:\今日头条\projects\general-commentary\episodes\20261223-zhuimi-yuhao\out\frames\`
- 渲染入参：`D:\今日头条\projects\general-commentary\episodes\20261223-zhuimi-yuhao\props.json`
- 强校验对齐：`D:\今日头条\projects\general-commentary\episodes\20261223-zhuimi-yuhao\data\align.json`（`status:"aligned"`，`fps:30`）
- 卡片计划：`D:\今日头条\projects\general-commentary\episodes\20261223-zhuimi-yuhao\data\card_plan.json`（50 卡覆盖 50 句，无帧号字段）
- 照片授权台账：`D:\今日头条\projects\general-commentary\episodes\20261223-zhuimi-yuhao\data\photo_ledger.json`
- 来源快照与清单：`D:\今日头条\projects\general-commentary\episodes\20261223-zhuimi-yuhao\data\source_texts\`（9/9 `status:"ok"`，`manifest.json`）
- 机器 QA 指标：`D:\今日头条\projects\general-commentary\episodes\20261223-zhuimi-yuhao\out\qa_metrics.json`

## 2. 配音对齐事实与已知差异

- 输入三件套：`C:\Users\HUAWEI\Downloads\字幕.srt\字幕.srt`（146 cue）、`C:\Users\HUAWEI\Downloads\时间轴.json`（146 段，与 SRT 逐字逐毫秒一致）、`C:\Users\HUAWEI\Downloads\口播.wav`（44.1kHz 双声道，361.831134s）。
- SRT 末条结束 361.986s，与音频差 0.154866s（<0.2s）；146 cue 与 50 个稿句全部一一连续映射、零重叠、零遗漏，`status` 才写为 `aligned`。
- 配音与 `script.json` 存在 3 处非数字小差异（已写进 `align.json` 各句 `textDiffNote`，不影响前段样片，做后半段前需留意）：
  - `s007`：配音/SRT 少了「更往前的一步，」；
  - `s009`：配音/SRT 多了「杂志」（「据财经杂志报道」）；
  - `s036`：稿本「点名」，配音/SRT「点明」。
- `script.json` 保持原字节不变，`alignStatus` 仍为 `"draft"`（与原件 sha256 一致）；「已对齐」只由期 `data/align.json` 承载。

## 3. 样片时间线与切点纪律

- 选段：`s023`–`s026` 连续 4 句，对应全片时间轴帧区间 **4288–5212**（左闭右闭渲染共 925 帧 = **30.833s** @30fps），渲染用全片 `props.json` + `--frames=4288-5212`，音频由 `<Audio src={staticFile(props.audioSrc)}>` 同步裁出。
- 相邻 `scenes` 区间首尾相接（`toFrame == 下一 scene.fromFrame`），不写 `subFrames`；三次换卡切点 4531、4770、5006 全部取自 `align.sentences` 句首 `fromFrame`，不截半句。

| 句 | scene 帧区间 | 版式 | 内容 |
|---|---|---|---|
| s023 | 4288–4531 | `docHighlight` | 京东声明原文切片「追觅确有失误」（S3 快照哈希锁定、T.slice 生成） |
| s024 | 4531–4770 | `photoCard` | 深圳追觅专卖店公开授权实拍（CC BY-SA 4.0）+ S3 声明原句 quote，`contain` 内嵌无裁切、署名随卡 |
| s025 | 4770–5006 | `bigNumber` | `120 多国` + 营收占比近八成 chip，note 标「声明援引第三方数据口径」 |
| s026 | 5006–5213 | `nodeDiagram` | 「承认失误 / 认可产品」两面对照词卡，`edges:[]`，note 注明对照概括 |

全片 `card_plan` 50 卡分布：`docHighlight:20`、`nodeDiagram:17`、`bigNumber:7`、`timeline:5`、`photoCard:1`（`s030`「283 亿元」因 S5 快照无「283」字样，主动用非引文数字卡而非编造引文；`mapHighlight` 与 `bigNumberCompare` 0 使用）。

## 4. 复现命令

Node 环境（PowerShell 执行策略禁 `.ps1` shim，直接调 node / `.cmd`）：

```powershell
$nd='C:\Users\HUAWEI\.workbuddy\binaries\node\versions\22.23.4-6'
$env:Path="$nd;$env:Path"; $env:NODE_OPTIONS=''
cd D:\今日头条
$ep='projects/general-commentary/episodes/20261223-zhuimi-yuhao'
python -B "$ep/data/verify_episode_data.py"
node tools/card-planner/selftest.mjs
node tools/card-planner/validate_card_plan.mjs --ep $ep --script "$ep/script.json"
node tools/card-planner/build_props.mjs --ep $ep --script "$ep/script.json" --out "$ep/props.json" --theme paper --brand 商业观察
python -B engines/remotion/scripts/sync_assets.py $ep --clean
node engines/remotion/scripts/validate_explainer_spec.mjs
node engines/remotion/node_modules/typescript/bin/tsc --noEmit -p engines/remotion/tsconfig.json
node engines/remotion/scripts/qa_paper_explainer_check.mjs
cd engines/remotion
.\node_modules\.bin\remotion.cmd render src/index.ts Episode "D:\今日头条\$ep\out\zhuimi_yuhao_30s_sample.mp4" --props="D:\今日头条\$ep\props.json" --frames=4288-5212 --concurrency=8 --codec=h264 --crf=20 --overwrite
```

## 5. 实测验收结果

- `verify_episode_data.py`：PASS（0 errors / 0 warnings）。
- `card-planner/selftest.mjs`：79 断言全过（含篡改引文/快照、高亮乱序、fp 失效、NC/ND 授权、未对齐 exit=2 且不写 props 等负例）。
- `validate_card_plan.mjs`：ok=true，0 error / 0 warning。
- `validate_explainer_spec.mjs`：PASS 75 / FAIL 0（覆盖 4 期 props、57 张 explainer 卡）。
- `tsc --noEmit`：0 error。
- `qa_paper_explainer_check.mjs`：PASS 145 / FAIL 0（为 photoCard 契约新增 `staticFile(spec.src)` 白名单及 `contain`/无 `scale`/无 `overflow:hidden` 三项断言，其余版式禁项不变；宜昌基线 diff 0）。
- 旧模板回归：`recap`（20261222_recap）、`ta`（long-upper-shadow）、`map`（yichang）各渲 1 张静帧全部 exit 0。
- `ffprobe -count_frames`：h264 1080×1920、30/1 fps、`nb_read_frames=925`、视频时长 30.833333s；AAC 音频流 30.848s；容器时长 30.848s（文件 2.26 MB）。
- 音画同步（成片音轨与原始 `voice.wav` 对应段 FFT 互相关）：偏移 **+0.02 ms**，峰值归一化相关系数 **0.9928**（判据 ≤35ms 且 corr>0.85）。
- 切点与黑帧检查（MP4 解码全部 925 帧缩略灰度逐帧差分）：最大 3 处硬切实测恰为本地帧 **243 / 482 / 718**（对应全局 4531 / 4770 / 5006），精确匹配期望；最低平均亮度 213.3，零黑帧/空底帧。
- 目检：已查看关键静帧与 MP4 抽帧拼版——无「记」字印章、无全局固定「叙事示意，非统计口径」字样，字幕独立落底部安全区不压卡片，photoCard 原图完整不裁切、`credit` 与「图非声明原图」标注清晰。
- 声明/来源统一左下角（主编要求）：`CommentaryTemplate.tsx` 与 `DreameMapDemo.tsx` 均把 `note`/来源/示意声明统一画在画面左下角（`left:SAFE.left, bottom:40`，字幕 `bottom:130` 下方，24px 茶灰，最多两行），传给 `ExplainerStage` 的 spec 剥离 `note` 以免卡内重复；`photoCard.credit` 属 CC 署名义务仍随卡显示。复渲后 30s 样片与 5s 地图原型的音画/切点 QA 仍全 PASS。

## 6. 待主编裁决与边界声明

1. `card_plan.humanChecked:true` 是 AI 编辑预检标记，尚未经主编真人终审；A01 照片 `portrait.identifiable:true`（店内有行人侧影，`contextChecked:true`，`humanApprovedBy:null`），如希望零人物或换产品特写需换图改台账。
2. 既有 `DocHighlightLayout` 在多分段引文折行时标点/高亮块断行较敏感（本次 s023 已用单行 6 字切片避开，未改旧版式代码）；后续铺全片 20 张 docHighlight 前建议逐张出静帧过目或评估换行小优化（属 P1 改动）。
3. 样片只覆盖 `s023`–`s026`（30.83s）4 种版式；全片其它 `timeline` 卡及 S5/S6 等非样片来源已做契约校验但未逐张出全片视频，铺整片前建议先确认样片风格与配音 3 处文本差异怎么处理（改稿对齐配音或重配这 3 句）。
4. 项目通用边界仍未结：`SAFE` 安全区为 `initial` 未真机校准；CC BY-SA 4.0 照片仅等比展示未改色，成片按相同方式共享义务随卡完整署名与 license（台账已记 `licenseUrl`）。
