# 第三方资产授权台账

> 规则：**不打开资产页确认授权的文件，不进仓库、不进成片。** "free download" 不是 license。
> 每个 GLB 只记自己这一条；CC BY 的署名要出现在成片片尾或页面可见位置。

## CesiumMan.glb

| 项 | 内容 |
| --- | --- |
| 文件 | `assets/3d/CesiumMan.glb`（438,044 B，sha256 `b7001eaeea8254bd…`） |
| 来源 | KhronosGroup/glTF-Sample-Assets · `Models/CesiumMan/glTF-Binary/CesiumMan.glb` |
| 原始 URL | https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Assets/main/Models/CesiumMan/glTF-Binary/CesiumMan.glb |
| 许可 | **CC BY 4.0 International**（© 2017, Cesium） |
| 署名 | "Cesium Man by Cesium, CC BY 4.0, via Khronos glTF Sample Assets" |
| 商用 | 允许（含商业项目），需署名、标注是否修改 |
| 内容 | 1 mesh / 1 skin（19 joints）/ 1 animation（0–48 帧 @24fps，walk）/ 1 PBR material / 1×1024² texture；无扩展 |
| 修改 | 本工程未修改 GLB 本体；仅在 Blender 里按 bbox 归一化缩放、挂到 Root Empty、套 a6 取景与照明 |

署名落点：`sample/asset/` 交付页底部、以及本文件。成片若有片尾，也带一行。

## 待选库（**未下载、未进仓库**，仅登记调研结论）

完整对比见 `references/gongkai-chengno/asset_libraries.md`，机器可读版见 `assets/3d/asset_sources.json`。

| 库 | 授权 | 备注 |
| --- | --- | --- |
| KhronosGroup/glTF-Sample-Assets | 逐模型（CC0 / CC BY / Poser EULA 混合） | **必须逐个读 README 的 Legal 段**；BrainStem 是 Poser EULA，不可用；Fox 模型 CC0 但绑定/动画是 CC BY |
| Blender/blender-assets（Essentials） | CC0 | 随发行版内置的笔刷/节点资产，不是角色 |
| Blender Studio · Charge Open Movie Library | CC0（2026 年从 CC BY 调整） | 模型、材质、几何节点、特效；通过 Blender 5.3+ 扩展平台分发 |
| Kenney / KayKit / Quaternius / Poly Pizza / Poly Haven / ambientCG / Gobkit | CC0 为主（Poly Pizza 逐模型 CC0 或 CC BY） | 低模角色/道具/材质；多数站从沙盒出口 403 |
| BlenderKit (Blendkit) | Royalty Free / CC0 两种，均可商用 | Royalty Free 不允许把 3D 模型本身转售/再分发；插件支持 Blender 3.0.1+ |
| Mixamo (Adobe) | 免费、可商用、无需署名 | **不得把原始文件分发给客户或非团队成员**；禁止用于训练 ML 模型；成片可用 |

## 使用纪律

1. 下载前打开资产页的 License / Legal，截图或复制一份到本文件。
2. CC BY 逐条保留署名 + 是否修改；CC0 无需署名但照样登记来源。
3. 只把**成片/渲染帧/元数据**推到公开看板仓库；GLB 本体是否公开按授权判断（CC0/CC BY 可，Mixamo / Royalty Free 不可再分发）。
4. 素材需求单的 `evidence` 三要素（`publisher + url + asOf`）同样适用于 3D 资产。
