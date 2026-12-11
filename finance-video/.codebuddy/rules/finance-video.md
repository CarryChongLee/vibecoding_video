# finance-video 项目硬约束

- **固定代码不改**：`src/` 下组件代码一旦生成，后续不再修改。样式切换只允许替换 `themes/*.json`。
- **样式全靠 JSON 注入**：组件内部不得硬编码任何颜色、字号、圆角、阴影值。所有视觉参数从 `theme` 或组件 `style` prop 读取。
- **词级字幕**：`captions` 必须是词级粒度（每个发音词一个对象 `{text,startMs,endMs}`），来自 WordBoundary，不允许句子级。
- **动态帧数**：`durationInFrames` 必须由 `calculateMetadata()` 从 `props.scenes` 的 `durationMs` 计算，不允许在脚本或组件中硬编码固定帧数。
- **禁止调用 AI**：日常生成流程（`node generate.mjs`）禁止调用任何模型或 AI 服务；除既定的 Edge TTS 语音合成外，不引入 LLM、图像生成等外部智能服务，不部署服务器。
