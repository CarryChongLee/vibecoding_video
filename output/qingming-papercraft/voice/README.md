# 清明上河图 · 纸艺口播版

把口播句子以纸艺气泡叠在 Three.js 纸艺场景上，沿汴河逐句推进，输出竖屏 1080×1920 / 30fps 的 mp4 与字幕时间轴。

**原文件 `清明上河图·纸艺.html` 只读，构建时校验 sha256，全程零改动。**

---

## 1. 依赖

| 依赖 | 说明 |
|---|---|
| Node.js ≥ 18 | 已装 v24 |
| `playwright-core` | 驱动本机 Chrome，**不下载浏览器**（`npm i playwright-core`） |
| Chrome | 复用 `C:/Program Files/Google/Chrome/Application/chrome.exe` |
| ffmpeg | 已在 `../bin/ffmpeg-9.1-essentials_build/bin/ffmpeg.exe` |

```bash
cd voice
npm i playwright-core@1.49.1 --registry=https://registry.npmmirror.com
```

## 2. 跑起来

```bash
# ① 生成 voice.html（含合规扫描 + 原文件哈希校验）
node build_voice.js --script sample_script.json

# ② 录小样：只录前 90 帧，额外存每句首/中/末 PNG
node record.js --frames 90 --no-encode --shots

# ③ 录整条（断点续录，中断后重跑自动跳过已渲染帧）
node record.js --dist 84 --pitch 40 --closer 1.15 --txoff 0 --shots
```

预览（肉眼检查节奏）：

```
file:///…/voice/out/voice.html?capture=1&size=1080x1920&aspect=9:16&u=0.05&dist=84&pitch=40&closer=1.15
```

页面上有播放/暂停按钮（空格键也行）。**预览必须带 `u=` 等参数**，因为相机参数在页面加载时一次性读取。

## 3. 参数

### build_voice.js

| 参数 | 默认 | 说明 |
|---|---|---|
| `--script` | `sample_script.json` | 口播脚本 |
| `--out` | `out/voice.html` | 输出路径 |
| `--op` | `0.90` | 气泡不透明度 |
| `--top` | `10vh` | 气泡顶端位置 |
| `--left` `--right` | `6vw` `14vw` | 左右边距（右侧留 14% 给抖音 UI） |

### record.js

| 参数 | 默认 | 说明 |
|---|---|---|
| `--w` `--h` | `1080` `1920` | 画布尺寸（会硬校验，不符即中止） |
| `--fps` | `30` | 帧率 |
| `--frames` | 0（全片） | 只录前 N 帧，小样用 |
| `--dist` | 跟 u 变化 | 相机距离。**一旦指定就锁死全程** |
| `--pitch` | 跟 u 变化 | 俯角 |
| `--closer` | `1.33` | 竖屏放大系数，越小视野越广 |
| `--txoff` | `0` | target 横向偏移，让小地标偏出画面中线 |
| `--shots` | 关 | 存每句首/中/末 PNG |
| `--no-encode` | 关 | 跳过 ffmpeg |
| `--dir` | `frames/` | 帧目录 |

### 脚本 JSON

```jsonc
{
  "start_u": 0.05,          // 起始沿河进度
  "total_advance": 0.85,    // 总推进量，终点不得越出 [0,1]，否则构建中止
  "direction": 1,           // -1 = 反向（start_u 要相应抬高）
  "fps": 30,
  "lines": [{
    "tag": "收盘速递 · 12月7日",
    "text": "三大指数收跌，成交缩量逾4500亿",   // ≤28 字，超过会警告
    "chips": [{"label":"沪指 −0.50%","tone":"down"}],  // tone: up红 / down绿 / neutral褐
    "seconds": 5.2,
    "audio": "audio/01.mp3",   // 可选；文件不存在则本句静音
    "advance": 0.3             // 可选；不写则按时长占比分配
  }]
}
```

末句必须一字不差是 `以上内容仅为信息整理，不构成投资建议。`，否则构建中止。

## 4. 机制说明

- **镜头推进**：向 canvas 派发 `wheel` 事件，`deltaY = du / 42e-5`。每句的推进量拆成 `(句帧数 − 2)` 等份，最后 2 帧不推，留给相机缓动收敛。
- **确定性**：`__papercraft.step(1/fps, fps)` 按固定步长推进并渲染；同一脚本两次录制，镜头路径一致（落叶飞鸟随时间走，不可复现）。
- **气泡动画**：不用 CSS animation/transition，每帧按当前时刻直接写 `transform` / `opacity`。录制与预览共用同一个 `stateAt()` 函数。
- **取帧**：CDP `Page.captureScreenshot`（jpeg 92, fromSurface），**DOM 气泡层直接合成进画面**，不用二次叠加。

## 5. 已知限制

| # | 限制 | 说明 |
|---|---|---|
| 1 | **竖屏会横向裁掉地标** | 9:16 下水平视野只有 16:9 的约 32%。虹桥、城门在部分 u 点会贴边甚至只露一角。靠 `dist`/`closer`/`txoff` 一组参数折中，无法逐点优化（URL 参数全程锁死） |
| 2 | 需要调俯角时只能合成键盘事件 | `ArrowUp/Down` 每次 ±1.4°，范围 40–55，且受 keydown 监听影响，未启用 |
| 3 | 气泡两行上限 | 超过 `-webkit-line-clamp:2` 会被截断。`word-break: keep-all` 保证只在标点处断，不拆词，但可能出现「第一行短、第二行长」 |
| 4 | 音频需自备 | 本工具不生成 TTS。`audio` 缺省即静音，`timeline.json` 给到每句起止秒供后期对齐 |
| 5 | 软件渲染极慢 | 若渲染器命中 SwiftShader/Software，record.js 会显著警告。软渲染实测 step 212ms/帧，比 GPU 慢 14 倍 |
| 6 | `--shots` 会拖慢 | 每张 PNG 整页截图约 300ms，仅调试用，成片不要开 |

## 6. 耗时实测（Intel UHD Graphics D3D11，1080×1920）

| 环节 | 耗时 |
|---|---|
| 页面就绪（建 226 件纸片 + 554 次印刷） | 6.5s |
| `step(1/30)` | 15ms |
| 每帧（双重 rAF + CDP 截图 + 写盘） | **146ms** |
| 438 帧小样（14.6s 成片） | **约 64s** |
| 2400 帧整条（80s 成片） | **约 5.8 分钟** |

软件渲染下同口径约 900ms/帧，整条约 36 分钟。
