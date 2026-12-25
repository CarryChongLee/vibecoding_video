# S01 双引擎复刻对比 · numpy(PIL) vs Blender 3.0.1

## 一、对比设置（控制变量）

两版**共用同一套输入**，唯一变量是合成器：

| 共用项 | 内容 |
| --- | --- |
| sprite 集合 | `out/s01_blender/sprites/` 17 张（`bg / person / cal_00..05 / flip / note_0..2 / sub_a / sub_b / dot_white / dot_blue / dust`） |
| 场景规格 | `out/s01_blender/scene_spec.json`（层序、box、路径、字幕切换、节拍） |
| 动作曲线 | `s01_person_track.json` 23 点实测 `headX / headY / headPixels / headLuma / lampLuma` |
| 音轨 | 从 numpy 成片抽出的 `out/s01_blender/_audio.wav`，两版逐字节一致 |
| 输出 | 960×540 / 30fps / 2.30s / 69 帧 / H.264+AAC |

- **A · numpy**：`pipeline/make_s01_full_replica.py`，Python 里 `画面 = f(t)`，手工 `heal()` 补背景 + 软边 alpha 贴回 → PIL → ffmpeg
- **B · Blender**：`pipeline/make_s01_blender.py`，`xvfb-run -a -s "-screen 0 1280x720x24" blender -b -P`，Collection=图层、Object=元件、`keyframe_insert()`=补间，正交相机 + EEVEE 8 samples（无光照，Image Texture → MixShader(Transparent, Emission)）→ PNG 序列 → ffmpeg

B 版场景统计：**20 Object / 11 Collection / 40 F-Curve / 757 关键帧**；建场 11.5s、渲染 37.1s（0.531s/帧）、合计 48.7s。无灯光、无 Cycles、无物理模拟、无第二个 blender 进程。

## 二、Blender 版替掉了哪些手工土办法

| numpy 版为绕开「位图无图层」造的 | Blender 原生 |
| --- | --- |
| `heal()` 局部模糊补背景消残影 | 独立 Object，本来就不在同一张图上 |
| 软边羽化 alpha + **2.4 倍位移标定补偿** | Image Texture 的 Alpha 属性，无羽化衰减 |
| tiles 内侧不羽化消拼接暗缝 | 无拼接，每个便签是自己的 plane |
| Python 手算曲线线性插值 | `keyframe_insert()` F-Curve，**LINEAR** 保 0.4s 锯齿、**CONSTANT** 管日历状态帧 |
| 手工层序（先全抠出再统一贴回） | Collection 层序 + Z 微偏移 |

**关键实现点**：F-Curve 默认 BEZIER 会把实测的锯齿型周期曲线平滑掉，脚本用 `linearize()` 把所有 location/rotation F-Curve 改成 LINEAR；日历 6 个状态帧与翻页中间态用 `hide_render` 的 CONSTANT 关键帧；字幕与光斑的淡入淡出走材质 `ShaderNodeValue` 的 `default_value` 关键帧（真 alpha，不是 scale 形变）。

## 三、量化结果（`pipeline/s01_compare_engines.py`）

8 个时间点（0.0/0.3/0.6/0.9/1.2/1.5/1.8/2.1s）三行拼版 `out/s01_engine_compare.png`，完整指标 `out/s01_engine_compare.json`。

| 指标 | 原片 | A · numpy | B · Blender | 谁赢 |
| --- | --- | --- | --- | --- |
| 头部质心 x 相关 | — | **0.973** | 0.944 | A |
| 头 x 峰峰值 | 3.00 px | 2.22 | 1.79 | A（更接近） |
| 暗像素数相关 | — | **0.969** | 0.944 | A |
| **累计差图相关** | — | 0.442 | **0.484** | **B** |
| 平均绝对差（对原帧） | — | **7.65** | 10.18 | A |
| 建场 / 渲染 | — | ≈ 秒级 | 11.5s / 37.1s | A（速度） |
| 可编辑性 | — | 改 Python 重渲 | **.blend 时间轴直接改** | **B** |

**结论：像素贴合 A 略胜，工程价值 B 明显更高。**
A 直接在像素数组上算，没有二次采样；B 的贴图要经 UV 采样 → EEVEE 光栅化 → Lanczos 缩放，位移幅度再削约 20%（峰峰 1.79 vs 2.22），整体偏亮（平均绝对差 10.18 vs 7.65），这是因为便携安装缺 OCIO 配置、回退 `Standard` 色彩管理。
但 B 的**累计差图相关更高（0.484 vs 0.442）**——"哪些区域在动"的空间分布复现得更准，符合"独立 Object 天然可寻址"的预期。而且上述差距全是**可调参数**（采样插值、色彩管理、位移标定系数、曝光），不需要换引擎或重写合成逻辑。

## 四、推广判断

- **档 A（只换出片后端）**：VSE 已实测可用（`sequence_editor_create()` + `FFMPEG` 格式），可把现有 PNG 序列 + BGM 收进一个 `.blend` 工程做时间轴编辑，零重做风险。
- **档 B（推荐）**：把 `shot_spec.json` 的 25 镜 + 各镜关键帧曲线翻译成 Object/Camera/F-Curve，替代区域块近似版。本次 S01 已验证「静态层 + 状态帧 + 路径精灵 + 关键帧曲线」四类语法都能一一映射。
- **档 C**：3D 字柱粒子 / 景深 / 体积光，`gen_assets.py` 的 GLB 可作元件入口；属新质感，不叫复刻。

## 五、诚实边界

- 两版都是**规律级复刻，不是像素级还原**：日历撕页透视形变、运动模糊、粒子密度、字幕交叉过渡、台灯光晕真实渐变曲线仍缺。
- B 版需 `xvfb-run`（`blender -b` 直连会 `Unable to open a display` → SIGABRT 134）；缺 OCIO 导致 `Filmic→Standard` 回退，与 PIL 线性合成有色差。
- 70 帧渲染用的是 490×276 再 Lanczos 放大到 960×540，与 A 版放大方式一致；960×540 直渲未测，耗时不能直接外推。
- 25 镜成片 `gongkai_dynamic_60s.mp4` 仍是区域块近似版，本次只验证 S01 单镜。

## 六、复跑命令

```bash
cd /data/workspace/vibecoding_video
python3 pipeline/make_s01_blender_assets.py
xvfb-run -a -s "-screen 0 1280x720x24" blender -b -P pipeline/make_s01_blender.py
python3 pipeline/make_s01_full_replica.py
ffmpeg -y -loglevel error -i out/s01_full_replica_2s.mp4 -vn -acodec pcm_s16le out/s01_blender/_audio.wav
ffmpeg -y -loglevel error -framerate 30 -i out/s01_blender/_seq/f%04d.png \
  -vf scale=960:540:flags=lanczos -c:v libx264 -pix_fmt yuv420p out/s01_blender/_silent.mp4
ffmpeg -y -loglevel error -i out/s01_blender/_silent.mp4 -i out/s01_blender/_audio.wav \
  -c:v copy -c:a aac -shortest out/s01_blender_replica_2s.mp4
python3 pipeline/s01_compare_engines.py
```

交付页：https://carrychonglee.github.io/vibecoding-live-board/sample/gongkai/s01/compare.html
