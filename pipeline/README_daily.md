# 每日视频流水线 · 脚本接口

整理后的结构：脚本 `pipeline/`（总控 `daily.py`、stage 脚本 `pipeline/stages/`）、
期工程 `episodes/<YYYYMMDD>_<slug>/`、B-roll 截图 `assets/broll/`、
HyperFrames 工程 `engines/`、参考 `references/`、归档 `archive/`。
路径统一从 `pipeline/config/paths.py` 取。

## 新一期操作顺序

```bash
# 1) 建期目录骨架（data/ audio/ script/ out/）+ 从上一期复制 groups.json、scenes.json 作起点；已存在则不覆盖
python pipeline/daily.py new 20261218
# 2) 拉盘面 + 股评情绪 → episodes/20261218_recap/data/
python pipeline/daily.py pull 20261218
# 3) 读上期稿提承诺，出写稿简报 → episodes/20261218_recap/data/brief_20261218.json
python pipeline/daily.py brief 20261218
# 4) 模型读简报写稿 → output/voice_prompt_20261218.md（脚本不写稿）
# 5) 用户用豆包配音（seedvoice1.0）→ wav + SRT（人工提供）
# 6) 读稿判 B-roll 并截图 → assets/broll/mobile/20261218/
python pipeline/daily.py broll 20261218
# 7) 装配 + 渲染成片：
#    a. python pipeline/build_video.py <期工程>  → 生成 engines/hyperframes_sample/index.html
#    b. 在 engines/hyperframes_sample 里用 hyperframes render 出 MP4
# 8) 任意时点校验路径/文件/上期解析：python pipeline/daily.py check 20261218
```

`all <date>` = pull + brief。`check <date>` 只检查、不拉数不渲染。

## 阶段脚本（pipeline/stages/，均已参数化）

| 脚本 | 作用 | 用法 |
|---|---|---|
| `build_from_srt.py` | 外部录音+SRT 对齐：分段音频、narration、project、layout | `--project <期目录> --srt <srt> --wav <wav> --groups <groups.json>` |
| `make_frames.py` | 按 `<期>/scenes.json` 生成 `frames/*.html` 与 `cover_916.html` | `--project <期目录> --scenes <scenes.json>` |
| `sync_content.py` | 按 `content.json` 把数字写回 frames 的 `data-k` 元素 | `--project <期目录>` |
| `fit_subs.py` | 按字幕块长度重设 `subs.json` 字号 | `--project <期目录>` |

## 每期目录

```
episodes/<YYYYMMDD>_<slug>/
  data/      close_*.json, sentiment_*.json, brief_*.json, broll_*.json
  audio/     分段 mp3（build_from_srt 产出）
  script/    期相关手动产物（如 storyboard.md）
  out/       SRT/VTT、manifest、报告
  assets/ frames/ render/ theme.css subs.json content.json groups.json scenes.json ...
```

## 产出文件

| 阶段 | 文件 | 内容 |
|---|---|---|
| pull | `episodes/<期>/data/close_<date>.json` | 指数/均线/涨跌家数/涨停跌停/接力 |
| pull | `episodes/<期>/data/sentiment_<date>.json` | 股吧原话、词频 |
| brief | `episodes/<期>/data/brief_<date>.json` | 写稿简报：市场+情绪+上期承诺+写稿规则 |
| 模型写稿 | `output/voice_prompt_<date>.md` | 论点+论据+voice-prompt |
| broll | `episodes/<期>/data/broll_<date>.json` | B-roll 命中词与截图结果 |
| broll | `assets/broll/mobile/<date>/` | 手机模式截图 |

## 每期需要人工提供 / 修改的文件

**人工提供（脚本不生成）**
- 配音 `wav` 与 `SRT`：豆包 seedvoice1.0 出音频+字幕（用户提供）

**模型 / 人工写（每期按当期改）**
- `output/voice_prompt_<YYYYMMDD>.md`：当天口播稿（模型写）
- `episodes/<期>/groups.json`：SRT cue 分场索引（`new` 从上一期复制，**必须按当期 SRT 改**）
- `episodes/<期>/scenes.json`：每场文案 / 封面 HTML（`new` 从上一期复制，**必须按当期改**）
- `episodes/<期>/content.json`：可替换数字表（`data-k` 的键值，按当期数据改）
- `episodes/<期>/theme.css`：主题样式（素白，可改）
- B-roll 命中/截图确认：`broll <date>` 跑完看 `assets/broll/mobile/<date>/`

**脚本自动生成（无需手改）**
- `audio/*.mp3`、`audio-manifest.json`、`narration.json`、`project.json`、`layout.json`（build_from_srt）
- `frames/*.html`、`frames/cover_916.html`（make_frames）
- `subs.json`（字幕分块/字号）、`out/*.srt/.vtt/.manifest.json`、`交付说明.md`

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

- `pipeline/build_video.py`、`pipeline/build_video_fast.py` 缺少 `if __name__ == "__main__":` 保护，import 即执行装配逻辑，后续需修。
- `20261216_recap` 无 sentiment 数据（历史缺口，不补，见该期 `NOTE.md`）。
