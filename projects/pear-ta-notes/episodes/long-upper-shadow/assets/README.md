# assets/（期私有）

本目录放**这一期**的口播配音与画面直接引用的原始素材，绝不放进 `shared/`。

## 当前状态（EP01 · long-upper-shadow）

| 文件 | 状态 | 说明 |
|---|---|---|
| `voice.wav` | **已产出（正式）** | 口播配音：edge-tts `zh-CN-YunjianNeural`，`rate=+5%`，18 句逐句合成后按 24 kHz / 16-bit / 单声道 PCM 拼接，逐句独立合成 + 拼接额外 120 ms 静音（计入句尾）；edge-tts 自身在每句首尾还带有静音，实测每句末静音约 0.85–0.98 s、句首起音延迟 0.12–0.18 s，最终句间空白约 1.0–1.15 s；所有字幕切换均落在静音段内，未截断语音，是否需要收紧节奏由作者听检后决定。总时长 **57.264 s**。已跑 `engines/remotion/scripts/sync_assets.py <期目录> --clean --data` 同步到 `public/pear-ta-notes/long-upper-shadow/assets/`；`props.json` 的 `audioSrc = pear-ta-notes/long-upper-shadow/assets/voice.wav`。 |
| `subtitles.srt`（在 `data/`） | **已产出（正式）** | 由逐句 PCM 采样数精确换算得到 18 条时间码，零重叠首尾相接；`kit/make_captions.py <期目录> --srt data/subtitles.srt` 已重出 `captions[]`，`alignStatus = aligned`。 |

> 口播稿以 `data/script.md` 为正式稿（与 `data/script.draft.md` 逐字一致，草稿稿保留备查），
> 作者确认以 edge-tts `zh-CN-YunjianNeural` 合成。
> 画面底部「字幕为草稿占位 · 待接 SRT 后重出」小字在 `alignStatus=aligned` 后不再渲染。
