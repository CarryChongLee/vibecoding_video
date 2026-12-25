# Blender 渲染档位 · 从「卡半天」到可脚本化双档

## 一、这次回答的问题

v3 精修档渲 120 帧用了 **698s（5.82s/帧），全程 709.7s ≈ 11.8 分钟**，迭代一轮要等太久。用户中断后恢复任务，目标不是再堆角色细节，而是把**渲染成本量化 + 参数化**，让以后的迭代有快档可跑。

- 交付页：https://carrychonglee.github.io/vibecoding-live-board/sample/blender-walk/preview/
- 脚本：`pipeline/bench_blender_render.py`、`pipeline/make_blender_walk_render.py`、`pipeline/make_render_delivery.py`
- 数据：`out/render_bench/report.json`、`out/blender_walk_preview/render_meta.json` / `delivery.json`

## 二、控制变量

**不改 v1/v2/v3 任何脚本**。新脚本用 `importlib` 复用 `make_blender_walk_v3.py` 的 `make_materials / build_body / skin / pose_at / make_light / BONES / PARENTS`，造型、14 骨骼、80 部件、15074 顶点、4 材质、56 F-Curve、Fresnel 描边、眨眼关键帧、相机机位、音轨全部与 v3 一致。**唯一变量是渲染参数**（engine / samples / resolution_percentage / frames）。

已交付的 v3 产物仍按原命令 `blender -b -P pipeline/make_blender_walk_v3.py` 可复现，不受影响。

## 三、档位 benchmark（同一进程、8 帧样本 × 4 配置）

| 档 | 引擎 / 采样 | 分辨率 | 单帧 | 120 帧外推 | 说明 |
| --- | --- | --- | --- | --- | --- |
| final_24 | EEVEE / 24 | 960×540 | 12.82s | 25.6 分 | 首配置含 shader 编译；v3 全片实测 5.82s/帧更可靠 |
| draft_8 | EEVEE / 8 | 960×540 | 4.24s | 8.5 分 | 采样降到 8 |
| **draft_8_p75** | EEVEE / 8 | 720×405 | 2.77s | **5.5 分** | 本次预览档 |
| workbench | Workbench | 960×540 | 1.48s | 3.0 分 | 丢节点材质/灯光/Fresnel，仅量速度 |

benchmark 与全片实跑的绝对值有差异（8 帧短样本含一次性初始化开销、机器负载不同），**相对比例可信**：采样 24→8 省约 67%，再降分辨率到 75% 省约 78%。

## 四、全片实测（120 帧）

| 档 | 建场 | 渲染 | 全程 | 单帧 |
| --- | --- | --- | --- | --- |
| v3 精修档 | 11.6s | 698.1s | 709.7s | 5.82s |
| **预览档** | 4.3s | 301.6s | **306.0s** | **2.51s** |

**省 57%，约 5.1 分钟。**

画质代价量化：8 个同帧抽样（f1/7/13/25/73/91/97/109），统一放大到 480×270 后平均绝对差 **0.47 / 255**。即采样与分辨率的削减只带来极轻微噪点/细节损失，肉眼几乎看不出；交付页有上排精修档、下排预览档的并排对照图。

## 五、两个排掉的坑

### 1 · yuv420p 奇数高

720×405 的高是奇数，`libx264` 直接报 `height not divisible by 2`。修法：ffmpeg 加 `-vf pad=ceil(iw/2)*2:ceil(ih/2)*2`，只补 1 行像素，不缩放、不动画面内容。

### 2 · 便携 wrapper 跨会话丢失

`/usr/local/bin/blender` 在沙盒会话间可能消失，`blender -b -P ...` 直接 `command not found`。备份 wrapper 在 `blender_headless_pipeline.zip` 的 `bin/blender`，内容为设置 `LD_LIBRARY_PATH` / `BLENDER_SYSTEM_RESOURCES` / `BLENDER_SYSTEM_SCRIPTS` 后 exec `/data/workspace/blender-dist/usr/bin/blender`。恢复：

```bash
cp /data/workspace/bin_blender /usr/local/bin/blender && chmod +x /usr/local/bin/blender
```

## 六、复跑

```bash
cd /data/workspace/vibecoding_video

# ① 量化档位（同一进程 8 帧 × 4 配置）
xvfb-run -a -s "-screen 0 1280x720x24" blender -b -P pipeline/bench_blender_render.py

# ② 预览档全片（本次交付）
xvfb-run -a -s "-screen 0 1280x720x24" blender -b -P pipeline/make_blender_walk_render.py -- \
    --samples 8 --pct 75 --frames 120 --out out/blender_walk_preview
python3 pipeline/make_render_delivery.py --out out/blender_walk_preview

# ③ 精修档全片
xvfb-run -a -s "-screen 0 1280x720x24" blender -b -P pipeline/make_blender_walk_render.py -- \
    --samples 24 --pct 100 --frames 120 --out out/blender_walk_final
```

`--` 之后是脚本自己的参数（blender 会把 `--` 后内容留给 `-P` 脚本的 `sys.argv`）；支持 `--samples / --pct / --frames / --out / --engine`。

## 七、接进流水线

双档的意义是**迭代节奏**：改造型/骨骼/动作后先跑预览档（5 分钟）看动作与构图，确认无误再跑精修档（12 分钟）出交付版。与「稿是唯一源头」「切点只取 align 句帧号」不冲突——这里是渲染后端，动作仍由解析式 F-Curve 决定，无随机、无物理、无外部模型、单进程 `render(animation=True)`。

## 八、边界

- Blender **3.0.1**（便携无 root 安装，内置 Python 3.10.12），必须 `xvfb-run`，无 X 直接 `blender -b` 会 SIGABRT 134。
- 缺 OCIO 配置，色彩管理回退 `Standard`，暗部偏暖棕，与 A6 官方分层全彩插画质感仍有距离；双档都吃这个回退，所以对照公平。
- 仍是造型与动作原理验证 demo：无口型同步、无布料物理、无手指动画；眨眼是材质发光明灭而非眼皮几何。
- 离线烘焙 PNG 再 ffmpeg 混流，非实时播放器；音轨为与 v1/v2/v3 逐字节相同的 75 BPM 程序化节拍，不是成品 BGM。
- 帧序列 PNG（120 张 / 各档）体量大，不进公开仓库；仓库只放成片、对照图、拼版、报告图与 JSON。

## 九、补记：视觉自检缺失与取景照明修正（重要）

**交付后由用户截图指出画面不可用，复盘确认：之前只做了数值自检，没做视觉自检。** 帧数 120、同帧差 0.47/255、JS 语法、Pages `built` 只能证明「双档数值接近」，不能证明画面能看；而交付页却写了「画面几乎没变」，属于把前者当后者用。

逐帧目视（`out/blender_walk_v3/frames/f0001,f0025,f0109`）查出四个问题：

1. **相机看的是侧后方**：角色正面朝 −Y（眼点 y=−.152），v3 相机 x=4.30 / y=−2.70 ≈ 正侧面，只见侧脸边缘两个白点，像「后脑勺长眼睛」；−Y 正面的门襟/胸袋被身体挡住，读成「背后贴金条」。
2. **暖光把哑光黑烧成棕灰**：4 盏灯 1935 能量 + 世界 .50 + 14m 地面，A6 的哑光黑/深梅紫/琥珀照明变成棕糊糊一片，Fresnel 描边被淹没。诊断里把「暗部偏暖棕」当边界轻描淡写了。
3. **构图偏小偏左**，大量空白地面与天空。
4. 抬手段胳膊像棍子，手掌读不出来（**仍未解决**）。

修正档 `--preset a6`（`pipeline/make_blender_walk_render.py`）：相机 (1.60, −5.60, 2.10) / 36mm → 3/4 正面全身入画；灯光 ×0.34、世界 .18、地面 10m 且基色 ×.45 → 暗紫底色 + 琥珀轮廓，Fresnel 描边显出来。全片 261.3s（2.145s/帧）。试片阶段先用 `--frames 1` / `8` 目视取景，再跑全片。

**强制视觉自检**：`pipeline/check_render_frames.py`，抽 8 帧做像素级断言——非眨眼帧恰好 2 个白色高光块且同一水平线、眼点质心 x∈[.40,.60]、暗调占比 ≥.85、暖棕区上边界 ≥.15。阈值在「v3 坏画面 / a6 目视确认画面」两档上标定，是**回归闸门**而非通用审美裁判，不通过返回 2。实测 v3 挂 3 项（高光块 4 / 暗调 .517 / 暖棕顶 .080），a6 五项全过（2 / .990 / .210）。交付页 https://carrychonglee.github.io/vibecoding-live-board/sample/blender-walk/a6/ ，产物与逐帧数据在 `out/blender_walk_a6/`。

```bash
python3 pipeline/check_render_frames.py --frames out/blender_walk_a6/frames --label 'a6 修正档'
python3 pipeline/check_render_frames.py --frames out/blender_walk_v3/frames --no-fail   # 对照：应挂 3 项
python3 pipeline/make_a6_delivery.py
```

**流程约定（写进流水线）**：改造型/取景/照明后 → 先 `--frames 1|8` 试片并目视 → 全片渲染 → `check_render_frames.py` → 出交付。自检不通过不得进交付页。
