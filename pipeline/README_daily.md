# 每日视频流水线 · 脚本接口

搭 skill 时按此调用。脚本只做机械活，写稿由模型完成。

## 命令

```bash
python D:/今日头条/pipeline/daily.py pull 20261217   # 拉盘面+股评情绪
python D:/今日头条/pipeline/daily.py brief 20261217  # 读上期稿提承诺，出写稿简报
python D:/今日头条/pipeline/daily.py broll 20261217  # 读当日稿判B-roll并截图
python D:/今日头条/pipeline/daily.py all 20261217    # pull + brief
```

## 产出文件

| 阶段 | 文件 | 内容 |
|---|---|---|
| pull | `data/close_YYYYMMDD.json` | 指数/均线/涨跌家数/涨停跌停/接力 |
| pull | `data/sentiment_YYYYMMDD.json` | 股吧原话、词频 |
| brief | `data/brief_YYYYMMDD.json` | 写稿简报：市场+情绪+上期承诺+写稿规则 |
| 模型写稿 | `output/voice_prompt_YYYYMMDD.md` | 论点+论据+voice-prompt（模型产出，脚本不写） |
| broll | `data/broll_YYYYMMDD.json` | B-roll 命中词与截图结果 |
| broll | `shots/YYYYMMDD/` | 截图 |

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

## skill 化建议

把本目录作为 skill 的 `scripts/`，SKILL.md 里写：
1. 收盘后调 `daily.py all <date>`
2. 模型读 `brief_*.json`，按规则写 `output/voice_prompt_<date>.md`
3. 调 `daily.py broll <date>`
4. 提示用户配音并合成发布
