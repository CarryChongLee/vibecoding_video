# -*- coding: utf-8 -*-
"""现成 GLB 资产导入探针：只导入 + 打印结构，不渲染。

验证 Blender 3.0.1 内置 glTF 1.7.33 导入器能否吃下第三方 CC 资产。
用法：xvfb-run -a -s "-screen 0 1280x720x24" blender -b -P pipeline/probe_asset_import.py -- --asset assets/3d/CesiumMan.glb
"""
import argparse
import json
import sys
from pathlib import Path

import bpy
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[1]


def main():
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    ap = argparse.ArgumentParser()
    ap.add_argument('--asset', default='assets/3d/CesiumMan.glb')
    a = ap.parse_args(argv)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    f = ROOT / a.asset
    bpy.ops.import_scene.gltf(filepath=str(f))
    sc = bpy.context.scene
    objs = list(bpy.data.objects)
    arm = [o for o in objs if o.type == 'ARMATURE']
    meshes = [o for o in objs if o.type == 'MESH']
    actions = list(bpy.data.actions)
    # 世界包围盒（评估当前帧）
    deps = bpy.context.evaluated_depsgraph_get()
    pts = []
    for o in meshes:
        e = o.evaluated_get(deps)
        m = e.to_mesh()
        for v in m.vertices:
            pts.append(e.matrix_world @ v.co)
        e.to_mesh_clear()
    lo = [min(v[i] for v in pts) for i in range(3)]
    hi = [max(v[i] for v in pts) for i in range(3)]
    info = {
        'asset': a.asset, 'blender': bpy.app.version_string,
        'objects': len(objs), 'armatures': [o.name for o in arm],
        'bones': [len(o.data.bones) for o in arm],
        'boneNames': [b.name for b in arm[0].data.bones] if arm else [],
        'meshes': [(o.name, len(o.data.vertices), len(o.data.polygons),
                    len(o.vertex_groups), [m.name for m in o.data.materials]) for o in meshes],
        'actions': [(x.name, int(x.frame_range[0]), int(x.frame_range[1]),
                     len(x.fcurves)) for x in actions],
        'sceneFps': sc.render.fps, 'frameStart': sc.frame_start, 'frameEnd': sc.frame_end,
        'bbox': [round(x, 4) for x in lo], 'bboxHi': [round(x, 4) for x in hi],
        'images': [(i.name, i.size[:]) for i in bpy.data.images],
        'materials': [m.name for m in bpy.data.materials],
    }
    print('[probe] ' + json.dumps(info, ensure_ascii=False), flush=True)
    json.dump(info, open(ROOT / 'out' / 'asset_probe.json', 'w', encoding='utf-8'),
              ensure_ascii=False, indent=2)


if __name__ == '__main__':
    main()
