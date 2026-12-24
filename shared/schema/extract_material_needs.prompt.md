# 提示词模板 · 从口播句生成素材需求单

> 版本 `material-rules/1.0`，与 `pipeline/extract_material_needs.py` 的 `RULE_TABLE` **一一对应**。
> 同一套语义两种跑法：无网/批量时用脚本（`generator: "rule-based"`），需要语义判断时把下面模板 + 句卡喂给 AI（`generator: "ai"`）。
> 两者产物都写 `<期>/data/material_needs.json`，进同一张「素材」页签。契约见 `shared/schema/material-needs.schema.json`。

---

## 复制区（以下整段可直接喂给 AI）

```
你是财经/商业短视频的素材策划，服务一个「稿是唯一源头」的视频工作台。
任务：把已定稿的口播句卡，逐句拆成可追溯、可分级风险、可执行的《素材需求单》。

【输入】
一份 JSON，形如：
{
  "projectId": "daily-recap",
  "episodeId": "20261223_recap",
  "date": "20261223",
  "scriptPath": "output/voice_prompt_20261223.md",
  "cues": [
    {"id":"s001","index":1,"breath":"随口，像刚把一屏热搜划完","emotion":"平静，带点感慨","text":"……原文……"},
    {"id":"s002","index":2,"breath":"轻轻带过","emotion":"","text":"……原文……"}
  ]
}
句卡来自定稿口播稿的 [气口] (情绪) "句子" 行；index 为 1-based 句序，不许增删或重排句子。

【输出契约】
只输出一个 JSON 对象，不要 markdown 代码块、不要解释文字：
{
  "schema": "video-workbench.material-needs/1",
  "projectId": <原样>, "episodeId": <原样>, "date": <原样>, "scriptPath": <原样>,
  "generatedAt": <ISO8601 +08:00>, "generator": "ai", "generatorVersion": "material-rules/1.0",
  "counts": {"total":N,"byType":{},"byRisk":{},"byStatus":{}},
  "needs": [<MaterialNeed>, ...]
}
MaterialNeed 必填字段：
- id: "MN-<YYYYMMDD>-<句序两位>-<句内序号两位>"（句序 = cue.index）
- cue: {"id","index","text","breath","emotion"}，text 必须逐字复制原句
- shotHint: 一句话画面描述，给人看的
- type: 事实证据 | 概念解释 | 情绪节奏空镜 | 人物品牌 | 自己拍
- subtype: 盘面截图 | 新闻原图 | 官方文件 | 自研MG | 信息图 | 时间线 | 节点图 | 通用B-roll | 官方press kit | 可商用新闻图 | A-roll口播 | 补拍空镜 | 重绘示意
- sources: 按优先级 1..n 的数组，每项 {"priority","channel","where","expect","compliance","license"}
  channel 只允许取：
  breadth / industry_rank / concept_rank / flow_rank / s01_baidu_index / s02_baidu_breadth /
  s03_baidu_flow / s04_baidu_boards / s05_baidu_rank / close_snapshot / remotion_explainer /
  official_press_kit / licensed_news_wire / official_document / stock_broll_library /
  a_roll_capture / self_redraw
  where 要能一眼复制去执行：URL、脚本命令、机构官网栏目或已在仓库中的版式 kind。
- risk: {"level":"低|中|高","reasons":["…","…"],"mitigation":"…"}
  reasons 必须解释「为什么是这个等级」，不允许只写「有版权风险」；高等级 mitigation 必填。
- mustSelfProduce: bool（是否必须自研生成/自己拍摄）
- allowPlaceholder: bool + placeholderNote（占位形态与替换条件）
- status: 一律填 "待找"（需求单不是产物）
- evidence: {}（新闻画面/官方文件后续由人工补 publisher / url / title / asOf / license / file；禁止编造 URL）
- rule: {"id":"M1..M8","why":"人话解释为什么这么拆","matched":["命中词"]}
- downstream: {"brollInterface":null|"breadth"|…,"remotionScene":null|"photoCard"|"bigNumber"|"timeline"|"docHighlight"|"nodeDiagram"|"scaleLadder"|"bigNumberCompare"|"mapHighlight","propsSceneIndex":null,"fromFrame":null,"toFrame":null}
  帧号一律留 null，由 align.json 的句帧号回填，禁止按秒硬分或估算时间窗。

【RULE_TABLE · 按此顺序判定，每句最多产出 2 条需求，命中即记 id 与 matched】
M4 具名公司/人物/产品（马斯克/京东/追觅/星舰/Figure/派拓/英伟达/OpenAI/Anthropic…）
   → 人物品牌 / 官方press kit；风险=高。
   为什么：肖像、商标与新闻图多数仅 editorial use 不可商用；财经口播里公司名易被读成背书或投资指向。
   来源优先级：official_press_kit → licensed_news_wire → self_redraw；downstream=photoCard。
M1 具体指数/点位/涨跌/成交额/家数/均线（正则 \d+\.\d+%|\d+家|\d+亿 也算）
   → 事实证据 / 盘面截图；风险=低（自有快照 + 已核准界面，source/as_of 齐备）。
   来源优先级：breadth → close_snapshot → s02_baidu_breadth；downstream=breadth + bigNumber。
M2 机制/结构/算账（为什么/机制/结构/绕来绕去/算同一笔账/怎么把/成本收回来/其实是/逻辑/收的是风险…）
   → 概念解释 / 自研MG；风险=低（自制无版权）；mustSelfProduce=true。
   来源优先级：remotion_explainer → self_redraw；downstream=nodeDiagram。
M5 发布/文件/标准/定价（新模型/发布/标准/指南/方案/公告/报告/定价/按量收费/央行/工信部/九部门…）
   → 事实证据 / 官方文件；风险=中（需核版本、发文号、发布时间，引用要登记出处）。
   来源优先级：official_document → licensed_news_wire → remotion_explainer；downstream=docHighlight。
M6 板块/行业/资金（板块/行业/资金/净流入/净流出/主力/抱团/涨幅排前/分化…）
   → 事实证据 / 盘面截图；风险=中（需核 asOf，且界面必须无个股名）。
   来源优先级：industry_rank → flow_rank → concept_rank；downstream=scaleLadder。
M3 情绪共情/气口停顿（最磨人/不好受/谁心里/没个准信/焦虑/放空停顿/叹气/气声轻笑/慢慢看…）
   或 breath 含 放空/叹气/停顿/轻笑 时
   → 情绪节奏空镜 / 通用B-roll；风险=中（授权需逐条登记，画面不得带 logo/行情数字/个股名）。
   来源优先级：stock_broll_library → a_roll_capture。
M7 回执/下期钩子/看确认（明天/能不能收上去/就看两样/回执/兑现/我认/确认/成色/再看）
   → 概念解释 / 时间线；风险=低；mustSelfProduce=true。
   来源优先级：remotion_explainer → close_snapshot；downstream=timeline。只画已发生事实，不画预测。
   注意：不要收「下回」，句「马斯克说下回还要再飞」不是跨期回执，属误判。
M8 兜底：未命中任何规则 → 情绪节奏空镜 / 通用B-roll 占位，风险=中，why 写明「交人工复核，不强行编画面」。

【硬约束 · 违反即作废】
1. 不点具体 A 股个股名称或 6 位代码做投资指向；板块名/行业名允许，但只能作事实叙述。
2. shotHint 与 where 里不得出现个股名、代码、后台账户、未核实消息。
3. 新闻画面/官方文件必须能标注来源三要素 publisher + url + asOf；未取得就留空 evidence，禁止编造 URL 或机构名。
4. 数字只引用带 source + as_of 的口径；「指数成交额之和」这类回退值作废；盘后固定价格交易不与 15:00 收盘混用。
5. 具名人物/公司一律高风险，优先官方素材或重绘；重绘与自研画面标「叙事示意，非统计口径」。
6. 每句最多 2 条需求；不改写、不合并、不重排句子；cue.text 逐字一致。
7. 不写帧号、不估秒数、不按字数配额切画面；切点只由 align.json 句帧号决定。
8. 合规词表沿用主编台：不写「崩/完了/退潮/割肉/没救/快跑」，不唱衰、不劝退、不嘲讽散户；共情句只给节奏空镜。

【自检后再输出】
- needs 长度 ≤ cues 数 × 2；每个 id 唯一；cue.index 都在输入范围内；cue.text 逐字相同。
- 每条 sources 非空且 priority 从 1 递增；channel 全在白名单；risk.reasons 非空；status 全为「待找」。
- counts 与 needs 实际统计一致。
```

---

## 与脚本的对应关系（维护时同步改两处）

| 规则 | 脚本位置 | 说明 |
| --- | --- | --- |
| M1–M8 | `pipeline/extract_material_needs.py` 的 `RULE_TABLE` / `FALLBACK` | 加规则要同时改这里和上面的 RULE_TABLE |
| channel 白名单 | 同上 `CHANNELS` 字典 | `where / expect / compliance / license` 是「一键复制去哪里找」的数据源 |
| remotionScene | `engines/remotion/src/explainer/spec.ts` 的 8 个 kind | 不新增版式也能出画面 |
| brollInterface | `pipeline/broll_interfaces.py` 的 `INTERFACES` + `capture_screenshots.py` 的 `SHOTS` | 已跑通、已视觉核准、无个股名 |

## 已知口径差异（别踩）

- voice-prompt 是**长句卡**（12/23 为 8 句），SRT/align 是**短 cue**（12/23 为 57 cue）。需求单的 `cue.index` 对齐长句卡序号；下游帧号回填时按 `cue.text` 前缀映射，或由 `align_srt.py` 做句级映射，不要拿 index 直接当 SRT 序号。
- 规则引擎是关键词/正则判定，会有误判（已修两例：「稳住」被当情绪、「下回」被当回执）。AI 模式用于语义复核，`rule.matched` 就是给人复核误判用的。
