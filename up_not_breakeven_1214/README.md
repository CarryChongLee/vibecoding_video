# up_not_breakeven_1214（html-explainer 项目）

## ★ 先挑画面风格（别从零设计）
`<skill>/references/style-catalog.md` —— **23 个模板风格 / 8 个类别**
（大胆信号卡、奢华极简、NYT 数据图表、瑞士网格、故障艺术、胶片漏光、流体 Hero、
Logo 收尾、东方柔和有机、VFX 文字光标…），每种含画布/字体/时间轴/配色规范。

两类模板改编成本不同：
- **★ rich（12 个）**：单文件 + 纯 CSS @keyframes → 换系统字体栈 + 让出字幕带 + 填内容，即可用
- **gsap（11 个）**：多 composition + CDN GSAP → **不要搬代码**，只取视觉 DNA 用 CSS 重写

改编细则见 `<skill>/references/template-guide.md`。
建议全片轮换 2–4 种风格，避免每场景一个样。

## 流程速查（详情见技能 SKILL.md）
1. research/调研.md —— 按 reference/workflow-guide.md 派研究员，事实带 URL
2. narration.json —— 解说词定稿（`|` 切字幕块，中文每块 ≤16 字）
3. project.json 的 order 填场景顺序（= narration.json 的 id 顺序）
4. 分镜 script/storyboard.md —— **每场景先指定用哪个模板风格**
5. 配音与时间轴：
   python <skill>/scripts/tts_build.py --project .
   python <skill>/scripts/timeline_build.py --project .
   python <skill>/scripts/subs.py --project .
6. 每个场景一个 frames/<id>.html（改编挑中的模板，或从 _template.html 复制；节拍用 B()）
7. 渲染：node <skill>/scripts/render_video.mjs . [--preview 30]
8. QC：python <skill>/scripts/qc_check.py --project .

## ★ 封面（成片后必做）
默认出**两张独立排版**的封面：
  frames/cover_169.html  1920x1080  -> 抖音主封面（信息流/播放页）
  frames/cover_34.html   1440x1080  -> 兼容主页 3:4 栅格（防切字）
**竖版投放再加第三张** frames/cover_916.html（1080x1920，竖版全屏信息流 / 小红书 / 视频号竖版）。
**不是裁切关系**：16:9 裁 3:4 丢掉 57.8% 画面宽、裁 9:16 丢掉 43.7% 画面高，大字钩子必被切。
各张共享配色/主视觉/钩子文案，但各自重排（悖论视觉从右侧并置改成上方竖排、
钩子从两行改成三行；9:16 还要把上边距让到 >=180px、下边距 >=160px、禁止左右两栏）。
详规见 `<skill>/references/cover-guide.md`。
渲染（缺哪张跳过哪张）：node <skill>/scripts/cover_build.mjs .

主题：violet（make_theme.py --topic ... --use 可换）
