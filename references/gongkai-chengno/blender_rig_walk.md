# Blender 骨骼角色动画验证 · 走路 + 抬手挥手

## 一、这次回答的问题

用户指出前几轮「图层在动」不对：S01 那版把 2D 贴图 plane 当元件、用 Object 位置关键帧做整块平移，本质上仍是 Flash 图层语义，不是角色动画。本 demo 用 Blender 做**真正的骨架形变**：一个 3D 连续网格，关节旋转驱动，层级跟随。

- 脚本：`pipeline/make_blender_walk.py`（建场 + 关键帧 + 渲染）、`pipeline/make_walk_delivery.py`（合成 mp4 / 拼版 / 骨架图）
- 交付页：https://carrychonglee.github.io/vibecoding-live-board/sample/blender-walk/
- 产物：`out/blender_walk/walk_raise_hand.mp4`、`walk_contact.png`、`rig_diagram.png`、`walk_meta.json`

## 二、场景规格

| 项 | 值 |
| --- | --- |
| Blender | 3.0.1（jammy 便携解包），内置 Python 3.10.12 |
| 引擎 | EEVEE 16 samples，需 `xvfb-run -a -s "-screen 0 1280x720x24"` |
| 输出 | 960×540 / 30fps / 120 帧 / 4.0s / H.264 + 75 BPM 程序化节拍 |
| 角色 | 1 个连续网格 **3554 顶点**（头/躯干/髋/四肢圆柱 + 关节球 join 而成） |
| 骨架 | **11 根 edit_bone**：pelvis / spine / head / upper_arm.L,R / forearm.L,R / thigh.L,R / shin.L,R |
| 蒙皮 | 部件级刚性顶点组（每部件一根骨骼）+ `ARMATURE` modifier，关节球遮缝 |
| 关键帧 | **44 F-Curve / 5280 关键帧**，全部 LINEAR |
| 灯光 | AmberKey(琥珀) / PlumFill(梅紫) / Rim 三盏点光 + Principled BSDF + 地面阴影 |
| 相机 | 42mm 透视，固定机位 (4.55, −2.85, 2.05) 看向 (0, .05, 1.02) |
| 性能 | 建场 3.6s，渲染 472.2s（3.94s/帧），合计 475.9s；单进程 `render(animation=True)` |

**父子链**：`pelvis→spine→head`、`spine→upper_arm.*→forearm.*`、`pelvis→thigh.*→shin.*`。`use_connect=False`，关节球遮缝。

## 三、动作设计（全部解析式，无随机/物理/外部模型）

`t = (f−1)/30`，走路相位 `ph = 2π·((f−1) mod 24)/24`（0.8s 步周期 = 75 BPM）。

- **0–2.4s（f1–72）走路 3 个周期**：髋绕 X 摆 ±0.52·sin(ph)，左右反相；膝只在摆动期**向后**屈（`max(0,cos(ph + 左右偏移))·0.62`，取负号），支撑期恒伸直；手臂与同侧腿反相摆 ±0.50、肘微屈；躯干 2 倍频起伏 0.045、骨盆侧倾 0.045、头部补偿 −0.035；整体沿 +Y 从 −1.15 走到 1.15，垂直起伏 0.035·|sin(ph)|
- **2.4–2.8s（f73–84）站稳**：`amp = 1 − ease(u)` 把走路幅度收到 0
- **2.8–4.0s（f85–120）抬手挥手**：相机侧 L 臂肩绕 X 转 1.95 rad（≈112°）+ 绕 Z 外展 −0.35，用 `set_world_rots` 复合两轴；肘按 13 帧周期摆 `(0.15+0.38·wave)·u`；头微低 −0.09；腿归零、另一侧手臂微收

**核心换算**：`set_world_rot()` 把「绕 armature 世界轴旋转 θ」换算成骨骼局部四元数 `R_local = R_rest⁻¹ @ R_world @ R_rest`，避开 bone roll 轴不确定性；`set_world_rots()` 处理多轴复合（后给的先作用），避免逐次赋值互相覆盖。

## 四、屈膝方向修正（反了两处）

用户指出「屈膝动作搞反了」，实测确认**方向和相位同时反了**。

原版：`knee = max(0, -cos(ph + 左右偏移)) * .62`，`set_world_rot(shin, AX_X, knee * amp)`。

1. **方向反**：人物朝 +Y，肢体沿 −Z；绕世界 X 的**正**角把小腿往 +Y（前）折，等于膝盖前弯的反关节（鸵鸟腿）。人类膝只能向 −Y 后折，角度必须取负。
2. **相位反**：`thigh = .52 sin(ph)`，ph ∈ (π/2, 3π/2) 时大腿由最前摆到最后 = 支撑期（脚着地），`sin` 递增段 = 摆动期（脚离地）。`-cos(ph)` 峰值恰在 `cos<0` 的**支撑期**，摆动期反而绷直：该撑地时乱弯、该抬脚时不抬。

**修法**：相位改 `max(0, cos(ph + (0 if sg>0 else π))) * .62`（只在摆动期屈膝，R 侧偏移 π 反相），角度取负 `set_world_rot(shin, AX_X, -knee * amp)`。

量化验证（`pipeline/_diag_knee_rel.py` 思路，相对膝角 = 小腿世界方向相对大腿世界方向的绕 X 偏角，排除大腿本身前摆干扰）：

| 相位 | 大腿角 | 小腿角 | 相对膝角 | 阶段 | 判定 |
| --- | --- | --- | --- | --- | --- |
| 0.00 | +0.000 | −0.620 | −0.620 | 摆动期 | 正确（后折） |
| 0.79 | +0.368 | −0.438 | −0.438 | 摆动期 | 正确（后折） |
| 1.57 | +0.520 | 0.000 | 0.000 | 摆动期 | 伸直（准备落地） |
| 3.14 | 0.000 | 0.000 | 0.000 | 支撑期 | 伸直承重 |
| 5.50 | −0.368 | −0.438 | −0.438 | 摆动期 | 正确（后折） |

修后相对膝角全程 **≤ 0**，支撑期恒 0，无任何正值。修前峰值 `+0.620` 出现在 `ph=π` 支撑期，按顶点组量得踝位于膝前 **+0.244**。

## 五、排掉的两个工程坑（关键）

### 1 · 部件飞出去

最初 11 根骨骼全是根骨骼（无 parent），且整体位移打在 `arm.location` 上。表现为：走路幅度小没暴露，抬手 112° 时前臂不跟随，画面出现独立小圆柱甩到远处地平线。

诊断路径：打印每根 pose bone 的世界矩阵（确认父子链修好后骨骼位置正常）→ 再按顶点组打印 evaluated mesh 的世界包围盒，定位到 `upper_arm.L` 顶点组跑到 y≈3.3（人物在 y≈1.15）。

根因：`ARMATURE` modifier 用 `arm.matrix_world⁻¹ @ body.matrix_world @ v_local` 把顶点转到骨架空间；把位移放在 arm 上会让这个相对矩阵随帧变化，modifier 把它当成「人物相对骨架的偏移」，关节旋转时连这段偏移一起转，于是把整条胳膊甩飞。

**修法**：建骨架父子链；新建 `Root` Empty，`arm` 与 `body` 都 parent 到它，整体位移打在 `root.location`。这样 `arm⁻¹·body` 恒为常量 `Translation(0,0,1.76)`，位移在左边被约掉。

### 2 · 软边蒙皮撕成锥状

最早用「顶点到骨骼线段距离反比、最近两根混合」自动分配权重，肩/肘大角度旋转时圆柱被拉成锥状。改成**部件级刚性顶点组**：每个部件在 join 前写自己的骨骼组，`join()` 自动合并同名组；关节处用球形部件遮缝。

## 六、和「图层在动」的本质区别

| 维度 | S01 之前 | 本 demo |
| --- | --- | --- |
| 角色 | 代表帧抠出的 2D 贴图 plane | 3D 连续网格 3554 顶点 |
| 动作来源 | Object 位置关键帧（整块平移） | 骨骼关节旋转 → 蒙皮形变 |
| 父子跟随 | 无，各 sprite 独立贴回 | 骨架父子链，前臂跟随上臂 |
| 光影 | Emission 无光照贴图 | 3 盏点光 + BSDF + 地面阴影 |
| 相机 | 正交平面 | 42mm 透视 |
| 整体位移 | — | 共同父级 Empty |

## 七、边界

- 这是**动作原理验证 demo**，不是成片：简笔关节人、无脸无衣无表情无叙事；抬手只有肩+肘两段，无手指动画；音轨是程序化 75 BPM 节拍。
- 便携安装缺 OCIO 配置，回退 `Standard` 色彩管理，暖金/深梅紫灯光偏灰。
- 无 X 直接 `blender -b` 渲染会 `Unable to open a display` → SIGABRT 134，必须 `xvfb-run`。
- 渲染是离线烘焙 120 帧 PNG 再 ffmpeg 混流，不是实时播放器。

## 八、复跑

```bash
cd /data/workspace/vibecoding_video
xvfb-run -a -s "-screen 0 1280x720x24" blender -b -P pipeline/make_blender_walk.py
python3 pipeline/make_walk_delivery.py
```
