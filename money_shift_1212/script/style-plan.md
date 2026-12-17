# 分镜画面指引（style_director 生成）

- 主题：（未填，见 brief.json）
- 情绪：auto · 节奏：auto · 受众：general · 画幅：16:9
- 全片风格：4 种（上限 4）→ frame-build-minimal, frame-data-chart-nyt, frame-liquid-bg-hero, frame-logo-outro
- 开场变体：**light-leak-rise**（由主题哈希轮换，不是固定开场）
- 多样性调整：
  - 多样性：breadth 的 frame-warm-grain → frame-build-minimal（同类合并，评分 −7.5）

## 每场画面

| # | 场 | 角色 | 时长 | 动效强度 | 主风格 | 次风格（局部） | 出场转场 |
|---|---|---|---|---|---|---|---|
| 1 | hook | 开场钩子 | 13.4s | 0.72 | `frame-liquid-bg-hero` | — | `cut` |
| 2 | numbers | 数据 | 13.92s | 0.52 | `frame-data-chart-nyt` | — | `fade-through-black` |
| 3 | breadth | 陈述 | 8.37s | 0.50 | `frame-build-minimal` | — | `cut` |
| 4 | policy | 数据 | 11.36s | 0.58 | `frame-data-chart-nyt` | — | `cut` |
| 5 | fed | 陈述 | 6.76s | 0.50 | `frame-build-minimal` | — | `cut` |
| 6 | metaphor | 陈述 | 4.5s | 0.50 | `frame-build-minimal` | — | `match-cut` |
| 7 | calendar | 数据 | 15.3s | 0.52 | `frame-data-chart-nyt` | — | `cut` |
| 8 | question | 结尾落版 | 10.36s | 0.46 | `frame-logo-outro` | — | `iris-out` |

<details><summary>为什么这么选（可解释）</summary>

**hook**（开场钩子｜frame-liquid-bg-hero）
- 类别 marketing 命中角色「开场钩子」首选
- 子类别 hero 命中角色「开场钩子」画面语法（+14）
- 时长 13.4s 偏离风格区间 4–12s（−6）
- 单文件 + CSS keyframes，改编成本低

**numbers**（数据｜frame-data-chart-nyt）
- 类别 data-viz 命中角色「数据」首选
- 子类别 bar-chart 命中角色「数据」画面语法（+14）
- 时长 13.9s 落在风格区间 5–20s 内
- 单文件 + CSS keyframes，改编成本低

**breadth**（陈述｜frame-build-minimal）
- 多样性合并（同类 presentation）：frame-warm-grain → frame-build-minimal，评分仅降 7.5
- 类别 presentation 命中角色「陈述」首选
- 子类别 hero 命中角色「陈述」画面语法（+14）
- 时长 8.4s 落在风格区间 3–30s 内

**policy**（数据｜frame-data-chart-nyt）
- 类别 data-viz 命中角色「数据」首选
- 子类别 bar-chart 命中角色「数据」画面语法（+14）
- 时长 11.4s 落在风格区间 5–20s 内
- 单文件 + CSS keyframes，改编成本低

**fed**（陈述｜frame-build-minimal）
- 类别 presentation 命中角色「陈述」首选
- 子类别 hero 命中角色「陈述」画面语法（+14）
- 时长 6.8s 落在风格区间 4–7s 内
- 目录推荐度高（7）

**metaphor**（陈述｜frame-build-minimal）
- 容差带内 3 个候选（≤5 分差），按主题哈希选中（同题材换期=换画面语法）
- 类别 presentation 命中角色「陈述」首选
- 子类别 hero 命中角色「陈述」画面语法（+14）
- 时长 4.5s 落在风格区间 4–7s 内

**calendar**（数据｜frame-data-chart-nyt）
- 类别 data-viz 命中角色「数据」首选
- 子类别 bar-chart 命中角色「数据」画面语法（+14）
- 时长 15.3s 落在风格区间 5–20s 内
- 单文件 + CSS keyframes，改编成本低

**question**（结尾落版｜frame-logo-outro）
- 类别 intro-outro 命中角色「结尾落版」首选
- 子类别 outro 命中角色「结尾落版」画面语法（+14）
- 时长 10.4s 偏离风格区间 3–10s（−1）
- 目录推荐度高（8）

</details>

## 怎么用这份计划
1. 每个场景一个 `frames/<id>.html`，按下表的**主风格**改编模板（改编细则见 `references/template-guide.md`）；
2. 有**次风格**的场，只在指定局部用它的排版 DNA（`accent_use` 那行），不要整屏套用；
3. 开场场用 `opener_variant` 指定的动效语法（见 `references/motion-library.md`）；
4. `motion_intensity` 是该场的动效强度（0–1）——按它校准画面动势的轻重；
5. 转场写在该场**画面尾部**（`transition_out`），渲染器靠帧序列呈现，不需要额外代码。
