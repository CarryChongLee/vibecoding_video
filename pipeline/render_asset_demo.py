# -*- coding: utf-8 -*-
"""第三方 GLB 资产接入 demo：导入现成角色 → 套主编台 a6 取景/照明 → 渲动画帧。

不自己捏模型：只用 Blender 3.0.1 内置 glTF 导入器读 .glb（含 skin + action + PBR 贴图），
再复用我们已标定的 a6 取景与照明参数；角色缩放按 bbox 自动归一化，动作取资产自带 Action。

用法：
  xvfb-run -a -s "-screen 0 1280x720x24" blender -b -P pipeline/render_asset_demo.py -- \
      --asset assets/3d/CesiumMan.glb --frames 48 --out out/asset_cesiumman
  # 试片先看 1 帧
  xvfb-run -a -s "-screen 0 1280x720x24" blender -b -P pipeline/render_asset_demo.py -- \
      --asset assets/3d/CesiumMan.glb --frames 1 --out out/_asset_trial
"""
import argparse
import json
import sys
import time
from pathlib import Path

import bpy
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[1]


def args():
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    ap = argparse.ArgumentParser()
    ap.add_argument('--asset', default='assets/3d/CesiumMan.glb')
    ap.add_argument('--frames', type=int, default=48)
    ap.add_argument('--out', default='out/asset_cesiumman')
    ap.add_argument('--samples', type=int, default=8)
    ap.add_argument('--pct', type=int, default=100)
    ap.add_argument('--cam-x', type=float, default=1.35)
    ap.add_argument('--cam-y', type=float, default=-4.60)
    ap.add_argument('--cam-z', type=float, default=1.95)
    ap.add_argument('--lens', type=float, default=42.0)
    ap.add_argument('--target-height', type=float, default=1.75)
    ap.add_argument('--yaw', type=float, default=0.0, help='角色绕 Z 额外旋转（度），用于对齐朝向')
    return ap.parse_args(argv)


def make_light(name, loc, color, energy, size):
    ld = bpy.data.lights.new(name, 'POINT')
    ld.energy, ld.color, ld.shadow_soft_size = energy, color, size
    o = bpy.data.objects.new(name, ld)
    bpy.context.scene.collection.objects.link(o)
    o.location = loc


def main():
    a = args()
    t0 = time.time()
    OUT = ROOT / a.out
    FRAMES = OUT / 'frames'
    FRAMES.mkdir(parents=True, exist_ok=True)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene

    # ① 导入现成资产（唯一来源：GLB 文件）
    f = ROOT / a.asset
    bpy.ops.import_scene.gltf(filepath=str(f))
    arm = [o for o in bpy.data.objects if o.type == 'ARMATURE'][0]
    meshes = [o for o in bpy.data.objects if o.type == 'MESH']
    act = arm.animation_data.action if arm.animation_data else None
    fr0, fr1 = (int(act.frame_range[0]), int(act.frame_range[1])) if act else (1, a.frames)

    # ② 归一化：按世界包围盒把角色缩放到 target-height 并把脚底放到 z=0、水平居中
    deps = bpy.context.evaluated_depsgraph_get()
    pts = []
    for o in meshes:
        e = o.evaluated_get(deps)
        m = e.to_mesh()
        for v in m.vertices:
            pts.append(e.matrix_world @ v.co)
        e.to_mesh_clear()
    lo = Vector([min(v[i] for v in pts) for i in range(3)])
    hi = Vector([max(v[i] for v in pts) for i in range(3)])
    h = hi.z - lo.z
    k = a.target_height / h
    center = (lo + hi) * .5
    # 所有导入对象挂到一个 Root Empty，统一缩放/位移，不动骨架本身
    root = bpy.data.objects.new('AssetRoot', None)
    sc.collection.objects.link(root)
    for o in list(bpy.data.objects):
        if o is root or o.parent is not None:
            continue
        o.parent = root
        o.matrix_parent_inverse.identity()
    root.scale = (k, k, k)
    root.location = (-center.x * k, -center.y * k, -lo.z * k)
    root.rotation_euler.z = a.yaw * 3.141592653589793 / 180

    # ③ 复用已标定的 a6 取景 / 照明（暗紫底 + 琥珀轮廓）
    sc.render.engine = 'BLENDER_EEVEE'
    sc.eevee.taa_render_samples = a.samples
    sc.render.resolution_x, sc.render.resolution_y = 960, 540
    sc.render.resolution_percentage = a.pct
    sc.render.image_settings.file_format = 'PNG'
    sc.render.film_transparent = False
    sc.render.fps = 24
    sc.frame_start, sc.frame_end = fr0, min(fr1, fr0 + a.frames - 1)
    if sc.world is None:
        sc.world = bpy.data.worlds.new('Night')
    sc.world.use_nodes = True
    bg = sc.world.node_tree.nodes.get('Background')
    bg.inputs['Color'].default_value = (.034, .021, .054, 1)
    bg.inputs['Strength'].default_value = .18
    bpy.ops.mesh.primitive_plane_add(size=20, location=(0, 0, 0))
    g = bpy.context.active_object
    gm = bpy.data.materials.new('Floor')
    gm.use_nodes = True
    gm.node_tree.nodes.get('Principled BSDF').inputs['Base Color'].default_value = (.0234, .0162, .0324, 1)
    gm.node_tree.nodes.get('Principled BSDF').inputs['Roughness'].default_value = .92
    g.data.materials.append(gm)
    make_light('AmberKey', (2.6, -2.4, 3.8), (1.0, .68, .30), 183.6, 1.0)
    make_light('PlumFill', (-3.0, 2.2, 2.6), (.52, .24, .70), 197.2, 1.5)
    make_light('Rim', (0, 3.4, 2.4), (1.0, .86, .64), 244.8, .8)
    make_light('LowWarm', (1.6, -1.2, .55), (1.0, .55, .24), 32.3, 1.2)
    cd = bpy.data.cameras.new('Cam')
    cd.lens = a.lens
    cam = bpy.data.objects.new('Cam', cd)
    sc.collection.objects.link(cam)
    cam.location = (a.cam_x, a.cam_y, a.cam_z)
    cam.rotation_euler = (Vector((0, 0, a.target_height * .55)) - cam.location).to_track_quat('-Z', 'Y').to_euler()
    sc.camera = cam

    print('[asset] 导入 %s | 骨骼 %d | Action %s 帧%d-%d | bbox高 %.3f → 缩放 %.3f | 渲染 %d 帧'
          % (a.asset, len(arm.data.bones), act.name if act else 'None', fr0, fr1,
             h, k, sc.frame_end - fr0 + 1), flush=True)

    sc.render.filepath = str(FRAMES / 'f')
    ts = time.time()
    bpy.ops.render.render(animation=True)
    dt = time.time() - ts
    files = sorted(FRAMES.glob('f*.png'))
    json.dump({'asset': a.asset, 'blender': bpy.app.version_string,
               'bones': len(arm.data.bones), 'action': act.name if act else None,
               'actionRange': [fr0, fr1], 'meshes': [o.name for o in meshes],
               'materials': [m.name for m in bpy.data.materials],
               'bboxHeight': round(h, 4), 'scale': round(k, 4),
               'yaw': a.yaw, 'cam': [a.cam_x, a.cam_y, a.cam_z], 'lens': a.lens,
               'fps': sc.render.fps, 'frames': len(files), 'samples': a.samples,
               'pct': a.pct, 'renderSec': round(dt, 2), 'totalSec': round(time.time() - t0, 2),
               'style': '主编台 a6 取景/照明（暗紫底 + 琥珀轮廓），角色几何与动作全部来自 GLB'},
              open(OUT / 'asset_meta.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=2)
    print('[asset] %d 帧 / %.1fs (%.3fs/帧) | 全程 %.1fs | → %s'
          % (len(files), dt, dt / max(1, len(files)), time.time() - t0, OUT), flush=True)


if __name__ == '__main__':
    main()
