# Blender 现成资产库调研 · 不再自己捏角色

> 调研日期 2026-12-25。目标：回答「有没有官方/第三方资产库可以直接用」，并实测沙盒能否拉到、能否接进主编台流水线。
> 机器可读版：`assets/3d/asset_sources.json`；授权台账：`assets/3d/LICENSES.md`；已跑通 demo：`sample/asset/`。

## 一、结论先说

**有，而且不少。** Blender 3.0 起自带 **Asset Browser（资产浏览器）**，资产库就是「在偏好设置里注册一个目录/在线库」，里面放带标记的 `.blend` 数据块；注册后扫描索引，资产浏览器里直接拖。[citation:1] 但**它是管理机制，不自带角色库**——要装内容，得靠下面几类来源。

分三层：

| 层 | 代表 | 授权 | 对我们有没有用 |
| --- | --- | --- | --- |
| **官方内置** | Essentials（`blender/blender-assets`）、官方 Demo Files | CC0 / 以文件说明为准 | 笔刷、节点、几何节点为主，**没有可直接用的角色** [citation:10][citation:6] |
| **官方扩展/开源电影** | Blender Extensions 平台、Blender Studio *Charge Open Movie Library* | 扩展平台要求资产库 **CC0**；Charge 库 2026 年由 CC BY 调整为 **CC0** | 工业场景、材质、几何节点、烟雾/爆炸特效；需 Blender 5.3+ 扩展分发，3.0.1 得手动下文件 [citation:3][citation:2] |
| **第三方 CC0 / 免费库** | Kenney、Quaternius、KayKit、Poly Pizza、Poly Haven、ambientCG、Gobkit、BlenderKit、Mixamo | CC0 为主，逐站/逐模型核对 | **这才是角色来源**，下面细说 [citation:4][citation:14] |

## 二、按我们的场景挑（财经/商业短视频、A6 暖金暗影、要可脚本化、要能商用）

### 角色（最缺的一块）

| 库 | 内容 | 授权 | 格式 | 适配度 |
| --- | --- | --- | --- | --- |
| **Kenney**（Mini Characters / Animated Characters） | 统一色板低模角色，单角色可带 32 个 clips（idle/walk/sprint…） | CC0，无需署名 | GLB / GLTF / FBX / OBJ | ★★★★★ 最贴我们的低模知识片；**下载走签名链接，无稳定 URL 可脚本化**，人工下 zip [citation:8][citation:14] |
| **Quaternius** | ~84 packs / 约 4000 模型，含 animated characters | 82/84 packs CC0，2 个 QAL | FBX + .blend 全有，glTF 仅 28 packs | ★★★★ 量大；QAL 禁止把资产本身当资产包再分发 [citation:12][citation:14] |
| **KayKit** | 17 个统一风格低模角色/地牢包 | CC0 | FBX / glTF | ★★★★ 风格统一 |
| **Poly Pizza** | 10700+ 低模单件，一键 GLB、无需登录、有 API | 逐模型 CC0 或 CC BY 3.0 | GLB / FBX | ★★★★ 找单个道具最快，但**逐模型看许可** [citation:9] |
| **Gobkit Free Minions** | 8 个 CC0 带骨骼动画低模角色，动作烘焙在一条 track（需切片） | CC0 | GLB，无 Draco/Meshopt | ★★★ 小体量、无解码依赖 [citation:18][citation:24] |
| **Mixamo (Adobe)** | 自动绑定 + 大型动作库，成片可商用、无需署名 | 免费可商用 | FBX / DAE | ★★★★ 动作最全；**不得把原始文件分发给客户或非团队成员**，禁止用于训练 ML 模型 [citation:15] |
| **BlenderKit / Blendkit** | Blender 内直接搜/拖的在线库，支持 **Blender 3.0+**（含 3.0.1 补丁版） | Royalty Free 或 CC0，两者都可商用、无需署名 | blend（插件内） | ★★★ 交互最顺；Royalty Free **不允许转售 3D 模型本身**，且需登录 [citation:7][citation:19][citation:21] |

### 场景 / 材质 / 特效

- **Poly Haven**：CC0，522 个写实 PBR 模型 + HDRI，人物少，适合地面/环境光 [citation:4][citation:14]
- **ambientCG**：CC0 PBR 贴图，不是模型库 [citation:11]
- **KhronosGroup/glTF-Sample-Assets**：169 个模型，**逐模型授权混合**（CC0 / CC BY 4.0 / Poser EULA），专门用来验证导入器、材质、动画特性；必须逐个读 `README.md` 的 `## Legal` 段 [citation:11][citation:13]
  - 例：CesiumMan = CC BY 4.0（可用）；Fox = 模型 CC0 但 **Rigging & Animation 是 CC BY**；BrainStem = **Poser EULA，不可用**
- **Blender Studio Charge Open Movie Library**：CC0，模型/材质/几何节点/烟雾爆炸火花，2026 年上架官方扩展平台 [citation:2]

### 授权红线（比"能不能下载"重要得多）

1. **free download ≠ license**。CC0 最省心；CC BY 要在片尾或页面可见处署名并说明是否修改 [citation:11]
2. 混合授权要拆开看：Fox 模型 CC0，但绑定与动画是 CC BY 4.0 [citation:8 相关 Legal 实测]
3. **Mixamo / Quaternius QAL / BlenderKit Royalty Free 都允许成片商用，但不允许把 GLB/FBX 原始文件再分发**。我们的开源主工程若放 GLB，必须选 CC0 或 CC BY 项 [citation:15][citation:12][citation:7]
4. Sketchfab / OpenGameArt / itch.io 逐模型授权差异大，只作最后兜底 [citation:4][citation:14]
5. 素材需求单的 `evidence`（`publisher + url + asOf`）纪律同样适用于 3D 资产

## 三、沙盒可达性实测（2026-12-25）

| 端点 | 结果 |
| --- | --- |
| `raw.githubusercontent.com` / `api.github.com` | ✅ 200 |
| polyhaven.com / poly.pizza / kenney.nl / quaternius.com / gobkit.com / 3dvalley.com / extensions.blender.org / blenderkit.com | ❌ **403 `policy_default_denied`**（出口策略，不是站点故障） |

**含义**：沙盒里能拉到的只有 **GitHub 上的资产仓库**；其余得在你本机下载后放进 `assets/3d/`。这跟之前 `finance.baidu.com`、视频号取流的限制是同一类，不是工程问题。用户本机网络不受此限。

## 四、已经接进流水线跑通了（不是只给清单）

用 GitHub 上授权明确的 **CesiumMan.glb**（CC BY 4.0，438KB）做端到端验证：

```
assets/3d/CesiumMan.glb
  → pipeline/probe_asset_import.py     # 只导入 + 打印结构
  → pipeline/render_asset_demo.py      # 导入 → Root Empty 归一化 → a6 取景照明 → 渲动画
  → pipeline/make_asset_delivery.py    # 成片 / 拼版 / 质感对照 / 帧差验证
  → sample/asset/ 交付页
```

实测：

- Blender **3.0.1** 内置 glTF 导入器 1.7.33 一次导入成功：3 objects / **19 骨骼** / 19 顶点组 / 1 mesh（3273 顶点）/ **1 个自带 Action（0–48 帧 @24fps，190 F-Curve）** / 1 PBR 材质 / 1024² 贴图 / 无扩展 [citation:22][citation:27]
- 角色几何、蒙皮、动画**全部来自 GLB**，本工程没写任何 F-Curve；只挂 Root Empty 按 bbox 归一化到 1.75m 并套用已标定的 a6 取景/照明
- 48 帧 @960×540 / EEVEE 8 samples，渲染 194.6s（4.055s/帧）；抽样 11 对帧间平均绝对差 **1.647**，动作确实在播放
- 逐帧目视过 f0000 / f0012 / f0036：暗紫底、地平线、全身入画居中、贴图清晰、关节平滑、姿态各不相同
- 交付页 https://carrychonglee.github.io/vibecoding-live-board/sample/asset/ ，署名落在页面底部与 `assets/3d/LICENSES.md`

**结论**：换资产这件事在技术上已经不是问题——`--asset` 指到任意 GLB 就能跑。真正剩下的工作是**选一个气质对的角色**和**重新标定自检阈值**。

## 五、必须说清的两个边界

1. **自检闸门是风格特定的**。`pipeline/check_render_frames.py` 的「恰好 2 个白色高光块 / 暗调占比 ≥.85」是为 A6 哑光黑火柴人标定的。换成带贴图的 CesiumMan 或 Kenney 彩色低模，这些断言会失效，必须按新资产重新标定，不能 `--no-fail` 蒙过去。
2. **风格不自动对齐**。CesiumMan 有 Cesium logo 头和绿条纹，是 CC BY 样本，不是 A6 暖金暗影角色。要 A6 气质得二选一：找 CC0 的极简/火柴人风格绑定角色（3D Valley 的 rigged 目录里有 7646 个 CC0 条目可筛 [citation:26]），或把现成角色当基底，在 Blender 里换材质/重绘贴图（属于"改资产"，不是"不自己弄了"）。

## 六、复跑命令

```bash
cd /data/workspace/vibecoding_video
cp /data/workspace/bin_blender /usr/local/bin/blender && chmod +x /usr/local/bin/blender

# 只导入看结构
xvfb-run -a -s "-screen 0 1280x720x24" blender -b -P pipeline/probe_asset_import.py -- \
    --asset assets/3d/CesiumMan.glb

# 试片 1 帧先目视，再跑全动作
xvfb-run -a -s "-screen 0 1280x720x24" blender -b -P pipeline/render_asset_demo.py -- \
    --asset assets/3d/CesiumMan.glb --frames 1 --out out/_asset_trial
xvfb-run -a -s "-screen 0 1280x720x24" blender -b -P pipeline/render_asset_demo.py -- \
    --asset assets/3d/CesiumMan.glb --frames 48 --out out/asset_cesiumman
python3 pipeline/make_asset_delivery.py
```

从本机下载的新资产放进 `assets/3d/`，在 `assets/3d/LICENSES.md` 登记授权，再改 `--asset` 即可。参数 `--yaw / --target-height / --cam-x / --cam-y / --cam-z / --lens` 用来对齐朝向与构图。
