# v2 精细角色 · 造型精度升级

## 一、这次回答的问题

用户要求「人物再精细一点」。v1（`pipeline/make_blender_walk.py`）是球头 + 椭球躯干 + 等半径圆柱四肢的简笔关节人，3554 顶点、2 材质槽。v2 把**造型设计精度**做上去，而不是堆多边形做写实人。

- 脚本：`pipeline/make_blender_walk_v2.py`、`pipeline/make_walk_v2_delivery.py`
- 交付页：https://carrychonglee.github.io/vibecoding-live-board/sample/blender-walk/v2/
- 产物：`out/blender_walk_v2/walk_v2_4s.mp4`、`walk_v2_contact.png`、`v1_v2_compare.png`、`v2_rig_diagram.png`、`v2_meta.json`

## 二、规格对比（控制变量）

动作解析式、0.8s 步周期、三段节奏（走路 3 周期 → 站稳 → 抬手挥手）、相机机位、音轨与 v1 一致（音轨逐字节相同），只换造型、材质与灯光。

| 项 | v1 | v2 |
| --- | --- | --- |
| 骨骼 | 11 | **14**（+neck / foot.L,R） |
| 部件 | 约 22 | **56** |
| 顶点 | 3554 | **13536**（×3.8） |
| 材质槽 | 2 | **4** |
| F-Curve / 关键帧 | 44 / 5280 | 56 / 6720 |
| EEVEE samples | 16 | 24 |
| 输出 | 960×540 / 30fps / 120 帧 / 4.0s | 同 |

**4 材质**：InkBody 哑光深紫黑 (.052,.042,.078)、InkBlack 哑光黑、Cream 奶油白（眼点自发光，不被暖光染黄）、Amber 琥珀金属（衣领/门襟/纽扣/袖口/袜口，微发光）。灯光 4 盏：AmberKey 540、PlumFill 580（暗部转紫）、Rim 720（勾轮廓）、LowWarm 95。

## 三、造型清单

| 部位 | 做法 |
| --- | --- |
| 肢体 | 自绘 `lathe()` 旋转体：5 段 `[(t,r)]` profile、上下半径不同、24 环向分段，取代 primitive_cylinder |
| 躯干 | 胸廓椭球 + 腰段锥台（squash 压扁）+ 髋椭球 + 两侧肩三角 |
| 头 | `ellipsoid(jaw=.22)` 下半部按 z 收窄做下颌线；脖子 lathe；双耳；眉/鼻梁细 lathe；**A6 奶油白眼点** |
| 手 | 手掌椭球 + 拇指 + 4 根手指锥台（12 分段） |
| 脚 | 带鞋头的鞋 + 跟部收分椭球 |
| 服装细节 | 衣领环、门襟细线、4 颗纽扣、袖口环、袜口环，全部琥珀金属件 |

**材质分配技巧**：每个部件在 `join()` 前写两个顶点组——骨骼名组（蒙皮）+ `MAT_<索引>` 临时组；join 后遍历 polygon，按 `MAT_` 组回填 `material_index`，再删掉临时组。避免 join 合并材质槽时的索引错位。

## 四、精修过程排掉的两个瑕疵

### 1 · 肩缝裂开、胳膊飞出

肩三角球原本绑 `spine`。抬手角度 2.28 rad 时肩球留在躯干上、上臂转走，接缝断开，画面出现一条漂浮的胳膊。改成跟随对应 `upper_arm.L/R` 骨骼后，肩球随上臂转，接缝被盖住。

### 2 · 手掌飞到画面右上

放大 f97 看到右上有一块带拇指形状的小碎片，抬起的胳膊末端却是空的。按顶点组打印 evaluated mesh 世界包围盒，定位到 `hand.L` 组质心跑到 (0.43, 1.64, 1.80)，与前臂末端不一致。

根因：独立 `hand.*` 骨骼的 rest 方向不是纯 −Z（从 (.245,0,.945) 斜向 (.245,−.02,.865)），而 `set_world_rot()` 的 `R_rest⁻¹ @ R_world @ R_rest` 换算在有父子链时会叠加父级旋转，非纯 −Z 的 rest 把这个偏差放大，手掌与前臂末端分离。

**修法**：保留全部手部造型（手掌/拇指/四指），取消独立腕骨，手部部件刚性跟随 `forearm.*`；骨骼数 16 → 14。牺牲腕部摆动，换回不穿帮。

## 五、边界

- 仍是**造型与动作原理验证 demo**，不是成片：无表情、无口型、无布料物理、无手指动画；面部只有眼点/眉/鼻简形。
- 刚性蒙皮在极端关节角下仍会有硬接缝（关节球遮缝是几何遮挡，不是平滑权重）。
- 缺 OCIO 配置回退 `Standard`，暖金主光把深紫身体照成偏暖棕，暗部偏紫但不如 A6 官方分层全彩插画。
- 无 X 直接 `blender -b` 会 SIGABRT 134，必须 `xvfb-run`；离线烘焙 120 帧 PNG 再 ffmpeg 混流，非实时播放器。
- 便携安装的 `/usr/local/bin/blender` wrapper 在沙盒会话间可能丢失，复跑可用绝对路径 + 三个环境变量（`LD_LIBRARY_PATH` / `BLENDER_SYSTEM_RESOURCES` / `BLENDER_SYSTEM_SCRIPTS`）。

## 六、复跑

```bash
cd /data/workspace/vibecoding_video
xvfb-run -a -s "-screen 0 1280x720x24" blender -b -P pipeline/make_blender_walk_v2.py
python3 pipeline/make_walk_v2_delivery.py
```
