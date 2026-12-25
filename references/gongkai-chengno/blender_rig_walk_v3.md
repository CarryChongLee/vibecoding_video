# v3 角色完成度 · 从「精细造型」到「能看的角色」

## 一、这次回答的问题

用户要求「继续人物」。v2 已有锥台胶囊肢体、蛋形头、手/鞋和琥珀细节件，但四个缺口明显：头上没有轮廓识别、身上没有衣服层次、关节有硬接缝、暗部缺描边，而且完全没有表情驱动。v3 补齐这四块，并第一次加表情。

- 脚本：`pipeline/make_blender_walk_v3.py`、`pipeline/make_walk_v3_delivery.py`
- 交付页：https://carrychonglee.github.io/vibecoding-live-board/sample/blender-walk/v3/
- 产物：`out/blender_walk_v3/walk_v3_4s.mp4`、`walk_v3_contact.png`、`v2_v3_compare.png`、`v3_rig_diagram.png`、`v3_meta.json`

## 二、规格（控制变量）

动作解析式、0.8s 步周期、三段节奏、相机机位、14 骨骼、4 材质、音轨与 v2 完全一致（音轨逐字节相同），只改角色几何、材质节点与表情关键帧。

| 项 | v2 | v3 |
| --- | --- | --- |
| 部件 | 56 | **80** |
| 顶点 | 13536 | **15074** |
| 骨骼 / F-Curve | 14 / 56 | 14 / 56（+1 眨眼 F-Curve） |
| 关节权重 | 全部件刚性单骨 | **关节球双骨 50/50**，主体仍刚性 |
| 轮廓光 | 4 盏点光 | 4 盏灯 + **Fresnel Emission 描边** |
| 表情 | 无 | **眨眼 F-Curve（CONSTANT）+ 抬手段头微转 + 微张嘴** |

## 三、四块补齐

### A6 棱角化发型块

`wedge()` 自绘低面数截棱楔形：上下两圈顶点（上圈缩放 0.55）、6–7 边形、带 tilt 旋转。4 块绑 `head`，哑光黑：顶部主块 (0,.025,1.905) / 左右侧块 / 后脑块。圆头终于有棱角化轮廓，呼应 A6 契约的「哑光黑圆头 + 棱角化 cel shading」。

### 面部表情件

弧眉（细 lathe）、眼下结构线（每段 10 分段细 lathe）、鼻尖奶油白高光、微张嘴（暗色扁椭球 + 内侧琥珀点）。嘴在抬手段配合头微转 −0.09 / neck −0.03，读作打招呼口型。

### 外套分层

`plate()` 有厚度薄板做两片斜翻领；琥珀肩章楔块（`upper_arm.*` 骨 + `spine` 双骨混合）、胸袋、门襟双线、裤缝细线、鞋底板、鞋带。身上有前后层次与材质分区。

### 平滑关节（关键）

v1/v2 用部件级刚性单骨，关节靠球遮缝；大角度时是几何遮挡而非平滑过渡。v3 让**关节球**同时写两根骨骼组各 1.0（`part(..., blend=PARENTS[n])`），ARMATURE modifier 归一化后即 50/50 混合；肢体主体仍 100% 单骨。

这是刻意的折中：v1 早期试过全肢体「顶点到骨骼距离反比」软权重，肩/肘大角度会把圆柱撕成锥状；只在关节球局部混合，既消硬接缝又不撕锥。

### Fresnel 描边

`ShaderNodeLayerWeight.Facing → ValToRGB(.60→.96, 黑→(1,.62,.24)) → Principled.Emission Strength`，`Emission` 设 (.62,.30,.08)。只加到 InkBody / InkBlack；Cream（眼点）和 Amber（细节件）保留常量自发光，其中 Cream 的输入留给眨眼关键帧，互不冲突。不额外加灯，暗部就有琥珀轮廓光。

### 眨眼（不新增对象）

对 Cream 材质的 `Emission Strength` 输入直接 `keyframe_insert('default_value', frame=f)`，8 个关键点、插值全 CONSTANT（明灭是硬切）：f1 .65 → f38 .65 → **f40 .04** → f42 .65 → f94 .65 → **f96 .04** → f98 .65 → f120 .65。走路中段一次、抬手打招呼时一次。

保持**一个连续网格**，没有为了表情拆出独立眼对象——避免退回「图层在动」。

## 四、沿用 v1/v2 已排掉的坑

| 坑 | 修法（v3 沿用） |
| --- | --- |
| ARMATURE 把 `arm⁻¹·body` 位移当相对偏移，关节旋转甩飞胳膊 | 共同父级 Root Empty 承载位移 |
| 距离反比软权重撕成锥状 | 主体刚性，仅关节球双骨混合 |
| 肩球绑 spine，抬手时肩缝裂开 | 肩三角球跟随 `upper_arm.*` |
| 独立 hand 腕骨的父链累积旋转把手掌甩出 | 取消腕骨，手部刚性跟随 `forearm.*` |
| 屈膝反关节、相位落在支撑期 | `max(0,cos(ph+左右偏移))` + 角度取负 |

## 五、边界

- 仍是**造型与动作原理验证 demo**，不是成片：无口型同步、无布料物理、无手指动画、无表情肌；眨眼是发光强度明灭而非眼皮几何；发型是低面数楔块不是头发丝。
- 刚性主体 + 双骨关节球在极端关节角下仍有轻微形变。
- 缺 OCIO 回退 `Standard`，暗部偏暖棕，与 A6 官方分层全彩插画质感仍有距离。
- 无 X 直接 `blender -b` 会 SIGABRT 134，必须 `xvfb-run`；离线烘焙 120 帧 PNG 再 ffmpeg 混流，非实时播放器。
- 便携 wrapper `/usr/local/bin/blender` 在沙盒会话间可能丢失，可用 `/data/workspace/blender-dist/usr/bin/blender` 绝对路径 + 三个环境变量复跑。

## 六、复跑

```bash
cd /data/workspace/vibecoding_video
xvfb-run -a -s "-screen 0 1280x720x24" blender -b -P pipeline/make_blender_walk_v3.py
python3 pipeline/make_walk_v3_delivery.py
```
