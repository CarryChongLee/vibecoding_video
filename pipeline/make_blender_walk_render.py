# -*- coding: utf-8 -*-
"""可脚本化的双档渲染入口：复用 v3 角色与动作，只换渲染参数。

用法（blender 的 -- 之后是本脚本参数）：
  xvfb-run -a -s "-screen 0 1280x720x24" blender -b -P pipeline/make_blender_walk_render.py \
      -- --samples 8 --pct 75 --frames 120 --out out/blender_walk_preview

  # 精修档（等价于 v3 原脚本）
  xvfb-run -a -s "-screen 0 1280x720x24" blender -b -P pipeline/make_blender_walk_render.py \
      -- --samples 24 --pct 100 --frames 120 --out out/blender_walk_final

参数：
  --samples  EEVEE TAA 采样数（24=精修 / 8=预览）
  --pct      分辨率百分比（100 / 75）
  --frames   渲染帧数（默认 120）
  --out      相对 ROOT 的输出目录（帧序列落 <out>/frames，meta 落 <out>/render_meta.json）
  --engine   BLENDER_EEVEE（默认）或 BLENDER_WORKBENCH（仅量速度，丢节点材质）

设计：不改 v3 原脚本（保证已交付产物可复现），用 importlib 复用其造型/骨架/动作/材质函数；
      单进程、无并行、无随机、不导模型，仅 bpy.ops.render.render(animation=True)。
"""
import argparse
import importlib.util
import json
import sys
import time
from pathlib import Path

import bpy
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[1]
V3 = ROOT / 'pipeline' / 'make_blender_walk_v3.py'
spec = importlib.util.spec_from_file_location('v3mod', str(V3))
v3 = importlib.util.module_from_spec(spec)
spec.loader.exec_module(v3)


def args():
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    ap = argparse.ArgumentParser()
    ap.add_argument('--samples', type=int, default=24)
    ap.add_argument('--pct', type=int, default=100)
    ap.add_argument('--frames', type=int, default=120)
    ap.add_argument('--out', default='out/blender_walk_render')
    ap.add_argument('--engine', default='BLENDER_EEVEE')
    # 取景 / 照明旋钮：默认 = v3 原值（保证已交付产物可复现）；--preset a6 覆盖为修正档
    ap.add_argument('--preset', default='v3', choices=['v3', 'a6'])
    ap.add_argument('--cam-x', type=float, default=None)
    ap.add_argument('--cam-y', type=float, default=None)
    ap.add_argument('--cam-z', type=float, default=None)
    ap.add_argument('--lens', type=float, default=None)
    ap.add_argument('--light-scale', type=float, default=None)
    ap.add_argument('--bg-strength', type=float, default=None)
    ap.add_argument('--floor-size', type=float, default=None)
    ap.add_argument('--floor-scale', type=float, default=None)
    a = ap.parse_args(argv)
    if a.preset == 'a6':
        # 角色正面朝 -Y；v3 相机 x=4.30/y=-2.70 几乎是正侧面，只看到侧脸两个白点，
        # 正面的门襟/胸袋被身体挡住，读成"背后贴金条"。改到 -Y 为主的 3/4 正面并拉近。
        defaults = {'cam_x': 1.60, 'cam_y': -5.60, 'cam_z': 2.10, 'lens': 36.0,
                    'light_scale': .34, 'bg_strength': .18,
                    'floor_size': 10.0, 'floor_scale': .45}
        for k, v in defaults.items():
            if getattr(a, k) is None:
                setattr(a, k, v)
    for k, v in [('cam_x', 4.30), ('cam_y', -2.70), ('cam_z', 1.98), ('lens', 46.0),
                 ('light_scale', 1.0), ('bg_strength', .50),
                 ('floor_size', 14.0), ('floor_scale', 1.0)]:
        if getattr(a, k) is None:
            setattr(a, k, v)
    return a


def main():
    a = args()
    t0 = time.time()
    OUT = ROOT / a.out
    FRAMES = OUT / 'frames'
    FRAMES.mkdir(parents=True, exist_ok=True)
    NF = a.frames

    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.engine = a.engine
    if a.engine == 'BLENDER_EEVEE':
        sc.eevee.taa_render_samples = a.samples
    else:
        sc.display.shading.light = 'STUDIO'
        sc.display.shading.color_type = 'MATERIAL'
        sc.display.shading.show_shadows = True
        sc.display.shading.show_cavity = True
    sc.render.resolution_x, sc.render.resolution_y = v3.W, v3.H
    sc.render.resolution_percentage = a.pct
    sc.render.image_settings.file_format = 'PNG'
    sc.render.film_transparent = False
    sc.frame_start, sc.frame_end, sc.render.fps = 1, NF, v3.FPS
    if sc.world is None:
        sc.world = bpy.data.worlds.new('Night')
    sc.world.use_nodes = True
    bg = sc.world.node_tree.nodes.get('Background')
    bg.inputs['Color'].default_value = (.034, .021, .054, 1)
    bg.inputs['Strength'].default_value = a.bg_strength

    ad = bpy.data.armatures.new('WalkRigRender')
    arm = bpy.data.objects.new('WalkRigRender', ad)
    sc.collection.objects.link(arm)
    bpy.context.view_layer.objects.active = arm
    arm.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT')
    for n, p, q in v3.BONES:
        eb = ad.edit_bones.new(n)
        eb.head, eb.tail, eb.roll = Vector(p), Vector(q), 0.0
    for n, pn in v3.PARENTS.items():
        ad.edit_bones[n].parent = ad.edit_bones[pn]
        ad.edit_bones[n].use_connect = False
    bpy.ops.object.mode_set(mode='OBJECT')

    root = bpy.data.objects.new('Root', None)
    sc.collection.objects.link(root)
    arm.parent = root
    arm.matrix_parent_inverse.identity()
    mats = v3.make_materials()
    body, nparts = v3.build_body(mats)
    body.parent = root
    body.matrix_parent_inverse.identity()
    v3.skin(body, arm)

    bpy.ops.mesh.primitive_plane_add(size=a.floor_size, location=(0, 0, 0))
    g = bpy.context.active_object
    gm = bpy.data.materials.new('Floor')
    gm.use_nodes = True
    gm.node_tree.nodes.get('Principled BSDF').inputs['Base Color'].default_value = (
        .052 * a.floor_scale, .036 * a.floor_scale, .072 * a.floor_scale, 1)
    gm.node_tree.nodes.get('Principled BSDF').inputs['Roughness'].default_value = .92
    g.data.materials.append(gm)
    v3.make_light('AmberKey', (2.6, -2.4, 3.8), (1.0, .68, .30), 540 * a.light_scale, 1.0)
    v3.make_light('PlumFill', (-3.0, 2.2, 2.6), (.52, .24, .70), 580 * a.light_scale, 1.5)
    v3.make_light('Rim', (0, 3.4, 2.4), (1.0, .86, .64), 720 * a.light_scale, .8)
    v3.make_light('LowWarm', (1.6, -1.2, .55), (1.0, .55, .24), 95 * a.light_scale, 1.2)
    cd = bpy.data.cameras.new('Cam')
    cd.lens = a.lens
    cam = bpy.data.objects.new('Cam', cd)
    sc.collection.objects.link(cam)
    cam.location = (a.cam_x, a.cam_y, a.cam_z)
    cam.rotation_euler = (Vector((0, .05, 1.02)) - cam.location).to_track_quat('-Z', 'Y').to_euler()
    sc.camera = cam

    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode='POSE')
    for f in range(1, v3.NF + 1):
        v3.pose_at(arm, root, f)
    bpy.ops.object.mode_set(mode='OBJECT')
    for o in (arm, root):
        if o.animation_data and o.animation_data.action:
            for fc in o.animation_data.action.fcurves:
                for k in fc.keyframe_points:
                    k.interpolation = 'LINEAR'

    # 眨眼关键帧（与 v3 一致，Cream 材质 Emission Strength）
    cream = mats[2]
    ci = cream.node_tree.nodes.get('Principled BSDF').inputs['Emission Strength']
    for f, v in [(1, .65), (38, .65), (40, .04), (42, .65),
                 (94, .65), (96, .04), (98, .65), (v3.NF, .65)]:
        ci.default_value = v
        ci.keyframe_insert(data_path='default_value', frame=f)
    if cream.node_tree.animation_data and cream.node_tree.animation_data.action:
        for fc in cream.node_tree.animation_data.action.fcurves:
            for k in fc.keyframe_points:
                k.interpolation = 'CONSTANT'

    nfc = len(arm.animation_data.action.fcurves)
    build_sec = time.time() - t0
    print('[render] 建场 %.1fs | %d 部件 | %d 顶点 | %d F-Curve | engine=%s samples=%s pct=%s'
          % (build_sec, nparts, len(body.data.vertices), nfc, a.engine, a.samples, a.pct), flush=True)

    sc.render.filepath = str(FRAMES / 'f')
    ts = time.time()
    bpy.ops.render.render(animation=True)
    dt = time.time() - ts
    files = sorted(FRAMES.glob('f*.png'))
    json.dump({'blender': bpy.app.version_string, 'engine': a.engine,
               'samples': a.samples if a.engine == 'BLENDER_EEVEE' else None,
               'resolution_pct': a.pct,
               'px': '%dx%d' % (v3.W * a.pct // 100, v3.H * a.pct // 100),
               'fps': v3.FPS, 'frames': NF, 'rendered': len(files),
               'preset': a.preset, 'cam': [a.cam_x, a.cam_y, a.cam_z], 'lens': a.lens,
               'lightScale': a.light_scale, 'bgStrength': a.bg_strength,
               'floorSize': a.floor_size, 'floorScale': a.floor_scale,
               'buildSec': round(build_sec, 2), 'renderSec': round(dt, 2),
               'secPerFrame': round(dt / max(1, len(files)), 3),
               'totalSec': round(time.time() - t0, 2),
               'parts': nparts, 'vertices': len(body.data.vertices), 'fcurves': nfc,
               'source': 'pipeline/make_blender_walk_v3.py（造型/骨架/动作/材质复用）'},
              open(OUT / 'render_meta.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=2)
    print('[render] %d 帧 / %.1fs (%.3fs/帧) | 全程 %.1fs | → %s'
          % (len(files), dt, dt / max(1, len(files)), time.time() - t0, OUT), flush=True)


if __name__ == '__main__':
    main()
