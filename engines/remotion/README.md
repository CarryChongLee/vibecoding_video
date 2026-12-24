# engines/remotion · 共用 Remotion 工程

**唯一代码工程。** 每日复盘（`recap` 模板）与一城一产（`map` 模板）共用这一份代码；HyperFrames 旧线已退役（历史只读）。`projects/` 下的期目录只放素材、数据和 props，不放 Remotion 源码。

## 结构

```text
src/
├─ index.ts              registerRoot
├─ Root.tsx              Composition id="Episode" + calculateMetadata
├─ Composition.tsx       按 props.template 分发到项目模板
├─ types.ts              EpisodeProps 契约
├─ explainer/            信息图解说共享版式插件（ExplainerStage + 7 layouts + registry + box/palette/curve）
├─ components/           跨项目共用组件（字幕轨…）
├─ motion/               帧号驱动动效原语（确定性，无 CSS transition）
└─ templates/
   ├─ recap/             每日复盘（当前启用）
   └─ map/               中国产业电子地图册・一城一产（当前启用）
scripts/
├─ sync_assets.py        期素材 → public/<项目>/<期>/assets/
├─ validate_explainer_spec.mjs   信息图解说契约校验（examples / invalid / 各期 props）
└─ qa_paper_explainer_check.mjs  一城一产数据卡与共享插件回归
shared/explainer/        引擎无关契约（schema + validate.mjs + examples/invalid）
public/                  渲染期临时素材（由 sync_assets.py 写，不入源码）
```

## 令牌来源

VI 令牌在 `shared/vi/themes.json`，TS 侧 import `shared/vi/tokens.ts`（由 `gen_tokens.py` 生成）。
模板只读 `getTheme(props.theme)`，不写死色值。骨架主题 `aurora` 用 `isSkeleton()` 拦截。

## 一期怎么渲染

```bash
# 1) 把期私有素材同步到 public（只复制，不改期目录）
python engines/remotion/scripts/sync_assets.py projects/china-industry-map/episodes/yichang --clean

# 2) 准备好该期 props.json（template/theme/brand/audioSrc/captions/scenes/durationInFrames…）

# 3) 列 composition / 渲染
npx remotion compositions src/index.ts --props=../../projects/china-industry-map/episodes/yichang/props.json
npx remotion render src/index.ts Episode ../../projects/china-industry-map/episodes/yichang/out/episode.mp4 \
  --props=../../projects/china-industry-map/episodes/yichang/props.json
```

`props.json` 里 `audioSrc` / `scenes[].visual` 用 public 下相对路径：`<项目>/<期>/assets/xxx`。

## 硬约束

- 切点取 SRT/align 的句帧号，不按秒硬分、不估算时间窗
- 动效只用 `useCurrentFrame()` + `interpolate/spring`；禁用 CSS transition/animation/@keyframes、Math.random、Date.now、setTimeout/setInterval
- 字幕轨独立、落安全区底部（`SAFE.bottom`），不压主视觉
- 整图 `objectFit:cover` 铺满，不造 `overflow:hidden` 展示区、不加 scale（零裁切）
- 装帧层（项目条/AI 标识/片尾资料卡）由代码叠加，不交给生成图
