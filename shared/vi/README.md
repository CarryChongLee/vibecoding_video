# shared/vi · VI 令牌唯一来源

**唯一来源：`themes.json`。** Python 与 TypeScript 两侧都只读它，不要在各自代码里写死色值/字体/安全区。

- `themes.json` — 十套主题（9 ready + 1 skeleton `aurora`）、`CANVAS`、`SAFE`、`SEMANTIC`、`RHYTHM`、`FONT_STACKS`、字号/间距/动效基线
- `gen_tokens.py` — 从 JSON 生成 `tokens.ts`
- `tokens.ts` — 供 Remotion 工程（`engines/remotion`）import 的 TS 令牌

## 改令牌流程

1. 编辑 `shared/vi/themes.json`
2. `python shared/vi/gen_tokens.py`
3. `python pipeline/config/vi.py` 无需改（它运行时读 JSON）
4. 重建 Remotion 工程验证

## 读取方

| 消费端 | 入口 |
|---|---|
| Python（HyperFrames 旧线 / 历史期） | `pipeline/config/vi.py` → `css_vars()` / `get_theme()` |
| TypeScript（Remotion 新线） | `engines/remotion/src/...` → `import { THEMES, getTheme } from '../../../../shared/vi/tokens'` |

## 铁律

- 一个项目同一时间只生效一套主题；主题在 `projects/<项目>/project.json` 里指定（如 `daily-recap` = amber、一城一产 = paper）
- 骨架主题（`aurora`）不可渲染：Python 侧 `css_vars()` 抛错，TS 侧 `isSkeleton()` 返回 true
- `SEMANTIC`（涨红 `#E24B4A` / 跌绿 `#3D9B7A`）只用于涨跌数字与方向，不算入品牌色
- 安全区 `SAFE` 状态为 `initial`（上160/右150/下400/左60），真机校准前不得当作最终值
