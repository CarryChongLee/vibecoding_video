# 每日视频流水线 · 脚本接口

> **2026-12-21 结构迁移**：所有期（历史 + 新）已统一到 `projects/daily-recap/episodes/`；
> **2026-12-23 引擎切换**：每日复盘新期统一走 Remotion（`engines/remotion` 的 `recap` 模板）；HyperFrames 旧线退役，下方 HyperFrames 步骤仅为历史期只读回放记录。
> 路径统一从 `pipeline/config/paths.py` 取。

整理后的结构：`pipeline/`（总控 `daily.py`、stage 脚本 `pipeline/stages/`、配置 `pipeline/config/`）、
全部期 `projects/daily-recap/episodes/<YYYYMMDD>_<slug>/`（历史期只读）、
B-roll 截图 `projects/daily-recap/assets/broll/`、
当前模板 `engines/remotion/`（两个项目共用）；历史 HyperFrames 骨架 `engines/hyperframes/` 只读归档、不再新用；参考 `references/`、归档 `archive/`。

## 当前操作顺序（HyperFrames 成片）

```bash
# 1) 建期目录骨架（data/ audio/ script/ out/）+ 从上一期复制 groups.json、scenes.json、content.json（作起点，不覆盖）
python pipeline/daily.py new 20261218
# 2) 拉盘面 + 股评情绪 → projects/daily-recap/episodes/20261218_recap/data/
python pipeline/daily.py pull 20261218
# 3) 读上期稿提承诺，出写稿简报 → projects/daily-recap/episodes/20261218_recap/data/brief_20261218.json
python pipeline/daily.py brief 20261218
# 4) 模型读简报写稿 → output/voice_prompt_20261218.md（脚本不写稿）
# 5) 用户配音（豆包 seedvoice1.0）→ wav + SRT（人工提供）
# 6) 读稿判 B-roll 并截图 → projects/daily-recap/assets/broll/mobile/20261218/
python pipeline/daily.py broll 20261218
# 7) 备成片素材 → projects/daily-recap/episodes/20261218_recap/hf/assets/{subs.json, voice.wav, breadth_crop.png}
python pipeline/stages/prep_hf.py --date 20261218 --srt <SRT> --wav <WAV> --breadth <breadth截图.png>
# 8) 装配 HyperFrames index.html → projects/daily-recap/episodes/20261218_recap/hf/index.html
python pipeline/build_video.py --date 20261218
# 9) 渲染（在期工程 hf 目录下跑）
cd projects/daily-recap/episodes/20261218_recap/hf
npx --yes hyperframes@0.10.46 check
npx --yes hyperframes@0.10.46 render --quality looks --output ../out/close_1218.mp4
# 10) 任意时点校验（目录/脚本/期目录/数据/上期稿解析/文案提示），不拉数不渲染
python pipeline/daily.py check 20261218
```

- `all <date>` = pull + brief。`check <date>` 只检查。
- `--date` 必须显式传入；`build_video.py` 拒绝在 `engines/` 之下运行（engines/ 只放 template）。

## 每期人工提供 / 修改的文件（主线只需三项人工素材）

| 项 | 说明 |
|---|---|
| **SRT** | 豆包导出字幕（`00:00:00,800 --> ...` 格式；`prep_hf` 直接转 subs.json 并打印条数） |
| **wav** | 豆包 seedvoice1.0 录音（`prep_hf` 复制为 `hf/assets/voice.wav`） |
| **截图** | breadth 手机行情截图（`projects/daily-recap/assets/broll/mobile/<date>/breadth.png`；`prep_hf` 裁顶部 670px 去掉下方个股名，`--crop-h` 可调） |

模型/人工写：`output/voice_prompt_<date>.md`（口播稿）。

> `new` 复制的 `groups.json` / `scenes.json` / `content.json` 是**旧线（stages）**用的起点，主线 HyperFrames 不读它们；
> 若直接跑旧线必须先按本期改写（见下方防旧稿规则）。

## 防旧稿规则

- **`build_video.py`（主线）**：本期 `hf/assets/subs.json`、`voice.wav` 与上一期 recap 任一**哈希相同即中止**（防旧稿）；另校验 `voice.wav` 时长 vs `subs.json` 末条结束时间（默认容差 1 秒，`--tol` 可调）。
- **`build_from_srt.py` / `make_frames.py`（旧线）**：`scenes.json` 与上一期 recap 完全相同 → 中止；`groups.json`、`content.json` 相同 → 仅警告。
- 所有拦截都可用 `--force` 绕过（打印「⚠⚠ --force 已忽略拦截」醒目警告）。
- `daily.py check`：对「文案是否改过」**只输出提示、不判 FAIL**；`new` 骨架模板缺 `groups/scenes/content` 才判 FAIL。

## 遗留线（stages，不维护）

`build_from_srt.py → make_frames.py → sync_content.py → fit_subs.py`（素白场景帧）。
需要 segments 版 `subs.json` 与 `frames/*.beats.js`，其生成器（subs.py）已不在仓库；**不维护**，仅保留脚本。
所有脚本已参数化：`--project <期目录>`（`build_from_srt` 另需 `--srt --wav [--groups]`，`make_frames` 用 `<期>/scenes.json`）。

## 阶段脚本（pipeline/stages/）

| 脚本 | 作用 | 用法 |
|---|---|---|
| `prep_hf.py` | SRT→subs.json、复制 wav、裁 breadth 截图 → `projects/daily-recap/episodes/<期>/hf/assets/` | `--date <date> --srt <srt> --wav <wav> --breadth <png> [--crop-h 670]` |
| `build_from_srt.py` | 旧线：外部录音+SRT 对齐（分段音频/narration/project/layout） | `--project <期目录> --srt <srt> --wav <wav> [--groups groups.json] [--force]` |
| `make_frames.py` | 旧线：按 `scenes.json` 生成 `frames/*.html`、`cover_916.html` | `--project <期目录> [--scenes scenes.json] [--force]` |
| `sync_content.py` | 旧线：按 `content.json` 把数字写回 frames 的 `data-k` | `--project <期目录>` |
| `fit_subs.py` | 旧线：按块长重设 `subs.json` 字号 | `--project <期目录>` |

## 产出文件

| 步骤 | 文件 | 内容 |
|---|---|---|
| new | `projects/daily-recap/episodes/<期>/{data,audio,script,out}/` + 复制 `groups/scenes/content.json` | 期骨架 |
| pull | `projects/daily-recap/episodes/<期>/data/close_<date>.json`、`sentiment_<date>.json` | 盘面/情绪快照 |
| brief | `projects/daily-recap/episodes/<期>/data/brief_<date>.json` | 写稿简报（市场+情绪+上期承诺+写稿规则） |
| 模型写稿 | `output/voice_prompt_<date>.md` | 论点+论据+voice-prompt |
| broll | `projects/daily-recap/episodes/<期>/data/broll_<date>.json`；`projects/daily-recap/assets/broll/mobile/<date>/*.png` + `*.txt` + `manifest.json` | 命中词与截图 |
| prep_hf | `projects/daily-recap/episodes/<期>/hf/assets/{subs.json, voice.wav, breadth_crop.png}` | 成片素材 |
| build_video | `projects/daily-recap/episodes/<期>/hf/index.html`（含 `package.json`/`hyperframes.json` 模板骨架） | 成片工程 |
| render | `projects/daily-recap/episodes/<期>/out/close_<date>.mp4` | 成片 |
| check | stdout JSON（通过/失败清单） | 校验 |

## 写稿规则（模型读 brief 后必须遵守）

1. 第一句抛论点，不铺垫
2. 回执上一期的承诺/判断，兑现或认事实（认事实不硬认错）
3. 情绪来自股评高赞原话，不自己编
4. 引入现实世界的生活细节，不是纯盘面术语
5. 鸡腿是信号灯：能吃=好，吃不着=亏，可不出现，说法每次换
6. 每天现写，句式结构全随机，不套模板
7. 说一半，不下满结论
8. 短句+句末标点制造气口，不手写斜杠
9. 不点具体标的/代码

## voice-prompt 格式

```
近距离麦克风，安静室内，无背景音乐。说话人是参考我上传的语音音色，用 seedvoice1.0。
模拟真人股民对着镜头即兴聊天，拒绝顺滑机械朗读；允许自然吸气、短叹气、
淡淡的气声轻笑，允许短暂放空停顿，不要戏剧化表演。

[声音动作] (情绪状态) "句子"
...
```

## B-roll 判定规则（脚本内置，可改 `BRULE`）

| 稿中词 | 截哪 |
|---|---|
| 涨跌/上涨/下跌/跌停/涨停/红/绿 | `s02_baidu_breadth` |
| 资金/净流入/主力/抱团 | `s03_baidu_flow` |
| 行业/板块/消费/科技/分化 | `s04_baidu_boards` |
| 接力/连板/排名/热搜 | `s05_baidu_rank` |

取命中次数最多的前 2 张。

## 边界

- 15:00 前跑是盘中快照，正式发布须收盘后重跑
- 配音由用户拿 voice-prompt 去豆包生成，脚本不碰
- 封面、抖音标题、发布：未进链路
- 录屏/鼠标指针：未做

## 待办

- `20261216_recap` 无 sentiment 数据（历史缺口，不补，见该期 `NOTE.md`）。

---

## Remotion 新线（每日复盘 · 2026-12-22 起，新期一律走这条）

`project.json.engine` 已改为 `remotion`（theme=`amber`、template=`recap`）。**上方 HyperFrames 章节只用于历史期只读回放，不再用于新期。**
Remotion 源码只在 `engines/remotion/src/templates/recap/`；期私有数据/素材/props/交付物只在 `projects/daily-recap/episodes/<YYYYMMDD>_recap/`。

```bash
# 0) 一次性令牌校验（唯一来源 themes.json，生成 tokens.ts；改色只改 themes.json）
python shared/vi/gen_tokens.py

# 1) 15:30 一键拉起（无人值守由 schedule_1530.py 注册；打样期可手动跑）
python pipeline/run_episode.py --date 20261222 --stage all

# 2) 只跑某一段（失败后按 state.json 从失败段重试）
python pipeline/run_episode.py --date 20261222 --stage pull
python pipeline/run_episode.py --date 20261222 --stage script
python pipeline/run_episode.py --date 20261222 --retry

# 3) 稿审批闸（AI 只生成稿，人工校验后审批；未审批台账不提交）
python projects/daily-recap/kit/generate_script.py 20261222 --validate-only
python projects/daily-recap/kit/generate_script.py 20261222 --approve

# 4) 人工拿 approved 稿出 wav+srt，导入 <期>/assets/voice.wav + voice.srt（不固化任何 TTS 厂商）
python pipeline/align_srt.py projects/daily-recap/episodes/20261222_recap
#    强校验：稿句数=SRT cue 数=align 句数 / 零重叠 / |音频时长-SRT 末句|<200ms；
#    任一失败 status=placeholder、报错退出，禁止写"已对齐"。

# 5) 切点全部取 align 句帧号 → props.json
python pipeline/build_props.py projects/daily-recap/episodes/20261222_recap

# 6) 10 秒样片闸（约 300 帧）：确认风格后写 out/sample_confirm.json {"approved":true} 才铺整片
python pipeline/run_episode.py --date 20261222 --stage sample
python pipeline/run_episode.py --date 20261222 --stage full

# 7) 调度（Windows 任务计划 15:30 无人值守）
python pipeline/schedule_1530.py register
python pipeline/schedule_1530.py query
python pipeline/schedule_1530.py trigger

# 8) 逐条合规验收 → out/qc_report.md
python pipeline/qc_episode.py projects/daily-recap/episodes/20261222_recap
```

`python pipeline/daily.py remotion 20261222 [--stage sample|full|all]` 等价于第 1/6 步的转发入口；旧命令（pull/brief/broll/new/check/all）全部保留、不动。

5 项交付物：`out/video.mp4`（1080×1920/30fps/H.264）、`out/cover.png`（RecapCover 2x still）、`out/title.txt`、`out/body.txt`、`out/tag.txt`；另附 `sample_10s.mp4`、`qc_report.md`、`qc_frames/`。

### 新线硬约束（违反即返工）

- 动效只用 `useCurrentFrame()` + `interpolate/spring`；禁 CSS `transition/animation/@keyframes`、`Math.random`、`Date.now`、`setTimeout/setInterval`、`repeat:-1`。
- 字幕轨独立、落 `SAFE.bottom=400`、一行一句≤16 字，切点跟 SRT/align 句帧号；装帧层（项目条/AI 标识/片尾资料卡）代码叠加，不交给生成图。
- 整图 `objectFit:cover` 零裁切、不加 `scale`、不造 `overflow:hidden` 展示区；VI 只读 `getTheme(props.theme)`，`aurora` 由 `isSkeleton` 拦截。
- 稿是唯一源头；数字/事实带 `source`+`as_of`；不点具体标的/代码，涨红跌绿只用于涨跌数字与方向；情绪仅雪球 + 东财股吧，无抖音。
