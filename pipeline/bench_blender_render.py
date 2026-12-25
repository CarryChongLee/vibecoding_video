# -*- coding: utf-8 -*-
"""渲染档位 benchmark：同一进程建场一次，切换引擎/采样/分辨率测每帧成本。

用法：
  xvfb-run -a -s "-screen 0 1280x720x24" blender -b -P pipeline/bench_blender_render.py

目的：v3 精修档 120 帧 698s（5.82s/帧），迭代一轮要等 12 分钟。
      量化"预览档"能省多少、画质损失在哪，给流水线一个可复跑的双档参数。
只测渲染，不导模型、不并行开 blender、不写外部资产。
"""
import importlib.util
import json
import time
from pathlib import Path

import bpy
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[1]
V3 = ROOT / 'pipeline' / 'make_blender_walk_v3.py'
OUT = ROOT / 'out' / 'render_bench'
OUT.mkdir(parents=True, exist_ok=True)

spec = importlib.util.spec_from_file_location('v3mod', str(V3))
v3 = importlib.util.module_from_spec(spec)
spec.loader.exec_module(v3)


def build_scene():
    """复刻 v3 建场（不含眨眼材质关键帧，与渲染成本无关）。"""
    t0 = time.time()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.resolution_x, sc.render.resolution_y = v3.W, v3.H
    sc.render.image_settings.file_format = 'PNG'
    sc.render.film_transparent = False
    sc.frame_start, sc.frame_end, sc.render.fps = 1, 8, v3.FPS
    if sc.world is None:
        sc.world = bpy.data.worlds.new('Night')
    sc.world.use_nodes = True
    bg = sc.world.node_tree.nodes.get('Background')
    bg.inputs['Color'].default_value = (.034, .021, .054, 1)
    bg.inputs['Strength'].default_value = .50

    ad = bpy.data.armatures.new('WalkRigBench')
    arm = bpy.data.objects.new('WalkRigBench', ad)
    sc.collection.objects.link(arm)
    bpy.context.view_layer.objects.active = arm
    arm.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT')
    for n, a, b in v3.BONES:
        eb = ad.edit_bones.new(n)
        eb.head, eb.tail, eb.roll = Vector(a), Vector(b), 0.0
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

    bpy.ops.mesh.primitive_plane_add(size=14, location=(0, 0, 0))
    g = bpy.context.active_object
    gm = bpy.data.materials.new('Floor')
    gm.use_nodes = True
    gm.node_tree.nodes.get('Principled BSDF').inputs['Base Color'].default_value = (.052, .036, .072, 1)
    gm.node_tree.nodes.get('Principled BSDF').inputs['Roughness'].default_value = .92
    g.data.materials.append(gm)
    v3.make_light('AmberKey', (2.6, -2.4, 3.8), (1.0, .68, .30), 540, 1.0)
    v3.make_light('PlumFill', (-3.0, 2.2, 2.6), (.52, .24, .70), 580, 1.5)
    v3.make_light('Rim', (0, 3.4, 2.4), (1.0, .86, .64), 720, .8)
    v3.make_light('LowWarm', (1.6, -1.2, .55), (1.0, .55, .24), 95, 1.2)
    cd = bpy.data.cameras.new('Cam')
    cd.lens = 46
    cam = bpy.data.objects.new('Cam', cd)
    sc.collection.objects.link(cam)
    cam.location = (4.30, -2.70, 1.98)
    cam.rotation_euler = (Vector((0, .05, 1.02)) - cam.location).to_track_quat('-Z', 'Y').to_euler()
    sc.camera = cam

    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode='POSE')
    for f in range(1, v3.NF + 1):
        v3.pose_at(arm, root, f)
    bpy.ops.object.mode_set(mode='OBJECT')
    print('[bench] 建场 %.1fs | %d 部件 | %d 顶点' % (time.time() - t0, nparts, len(body.data.vertices)), flush=True)
    return sc


CONFIGS = [
    {'name': 'final_24', 'engine': 'BLENDER_EEVEE', 'samples': 24, 'pct': 100,
     'desc': 'v3 精修档（基线）'},
    {'name': 'draft_8', 'engine': 'BLENDER_EEVEE', 'samples': 8, 'pct': 100,
     'desc': '预览档：采样降到 8，分辨率不变'},
    {'name': 'draft_8_p75', 'engine': 'BLENDER_EEVEE', 'samples': 8, 'pct': 75,
     'desc': '预览档：采样 8 + 分辨率 75%'},
    {'name': 'workbench', 'engine': 'BLENDER_WORKBENCH', 'samples': 0, 'pct': 100,
     'desc': '对照：Workbench（丢节点材质/灯光/Fresnel，仅量速度）'},
]


def main():
    sc = build_scene()
    report = {'blender': bpy.app.version_string, 'scene': 'v3 角色 / 8 帧 / 同一进程切换配置',
              'baseline_120f_sec': 698.12, 'configs': []}
    for cf in CONFIGS:
        sc.render.engine = cf['engine']
        if cf['engine'] == 'BLENDER_EEVEE':
            sc.eevee.taa_render_samples = cf['samples']
        else:
            sc.display.shading.light = 'STUDIO'
            sc.display.shading.color_type = 'MATERIAL'
            sc.display.shading.show_shadows = True
            sc.display.shading.show_cavity = True
        sc.render.resolution_percentage = cf['pct']
        fd = OUT / ('frames_' + cf['name'])
        fd.mkdir(parents=True, exist_ok=True)
        sc.render.filepath = str(fd / 'f')
        ts = time.time()
        bpy.ops.render.render(animation=True)
        dt = time.time() - ts
        files = sorted(fd.glob('f*.png'))
        rec = dict(cf, sec=round(dt, 2), frames=len(files),
                   secPerFrame=round(dt / max(1, len(files)), 3),
                   est120fSec=round(dt / max(1, len(files)) * 120, 1),
                   px='%dx%d' % (v3.W * cf['pct'] // 100, v3.H * cf['pct'] // 100))
        report['configs'].append(rec)
        print('[bench] %-14s %6.2fs / %d 帧 = %.3fs/帧 → 120 帧约 %.0fs'
              % (cf['name'], dt, len(files), rec['secPerFrame'], rec['est120fSec']), flush=True)
    json.dump(report, open(OUT / 'report.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=2)
    print('[bench] report → %s' % (OUT / 'report.json'), flush=True)


if __name__ == '__main__':
    main()
