# -*- coding: utf-8 -*-
"""真角色动画：Armature 骨骼 + 蒙皮网格形变，走路循环 → 站稳 → 抬手挥手。

用法：
  xvfb-run -a -s "-screen 0 1280x720x24" blender -b -P pipeline/make_blender_walk.py

与「图层在动」的根本区别：
  · 角色是**一个连续网格**（头/躯干/四肢 join 后按骨骼距离自动分配顶点权重）
  · 11 根 edit_bone 组成骨架，ARMATURE modifier 做**形变**
  · 走路是髋/膝/踝绕世界 X 轴的关节旋转，抬手是肩/肘旋转
  · 没有任何 2D 贴图 plane、没有图层平移、没有 PIL 合成

动作全部由 t 解析式 → pose bone 四元数 → keyframe_insert F-Curve，
无随机、无物理模拟、无外部模型；单进程 render(animation=True)。
"""
import json
import math
import time
from pathlib import Path

import bpy
from mathutils import Matrix, Vector

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'out' / 'blender_walk'
FRAMES = OUT / 'frames'
FRAMES.mkdir(parents=True, exist_ok=True)
FPS, NF = 30, 120                 # 4.0s
WALK_CYC = 24                    # 0.8s 一个步周期 = 75 BPM
WALK_END, SETTLE_END = 72, 84    # 3 个走步周期 → 12 帧站稳 → 36 帧抬手挥手
W, H = 960, 540

# ---------------- 骨架定义（armature 空间，Z 上，人朝 +Y 走） ----------------
BONES = [
    ('pelvis',      (0, 0, .95),  (0, 0, 1.10)),
    ('spine',       (0, 0, 1.10), (0, 0, 1.55)),
    ('head',        (0, 0, 1.55), (0, 0, 1.86)),
    ('upper_arm.L', ( .24, 0, 1.50), ( .24, 0, 1.20)),
    ('forearm.L',   ( .24, 0, 1.20), ( .24, 0, .93)),
    ('upper_arm.R', (-.24, 0, 1.50), (-.24, 0, 1.20)),
    ('forearm.R',   (-.24, 0, 1.20), (-.24, 0, .93)),
    ('thigh.L',     ( .12, 0, .95), ( .12, 0, .52)),
    ('shin.L',      ( .12, 0, .52), ( .12, 0, .10)),
    ('thigh.R',     (-.12, 0, .95), (-.12, 0, .52)),
    ('shin.R',      (-.12, 0, .52), (-.12, 0, .10)),
]


def add_primitive(kind, **kw):
    if kind == 'sphere':
        bpy.ops.mesh.primitive_uv_sphere_add(segments=20, ring_count=12, radius=kw['r'], location=kw['loc'])
        o = bpy.context.active_object
        o.scale = kw.get('scale', (1, 1, 1))
    elif kind == 'cyl':
        a, b = Vector(kw['a']), Vector(kw['b'])
        mid = (a + b) / 2
        d = b - a
        bpy.ops.mesh.primitive_cylinder_add(vertices=14, radius=kw['r'], depth=d.length, location=mid)
        o = bpy.context.active_object
        o.rotation_euler = d.to_track_quat('Z', 'Y').to_euler()
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    return o


def build_body():
    """一个连续网格：每个部件在 join 前先写入自己的骨骼顶点组（刚性蒙皮）。

    按「顶点到骨骼距离自动混合权重」在肩/肘大角度旋转时会把圆柱撕成锥状，
    所以对简笔角色改用部件级刚性绑定，关节处的缝用关节球遮住。
    """
    parts = []

    def part(kind, bone, **kw):
        o = add_primitive(kind, **kw)
        o.vertex_groups.new(name=bone).add(list(range(len(o.data.vertices))), 1.0, 'REPLACE')
        parts.append(o)
        return o

    # 头（略亮，动作可读）/ 躯干 / 髋
    part('sphere', 'head', r=.185, loc=(0, 0, 1.76), scale=(1, .95, 1.06))
    part('sphere', 'spine', r=1, loc=(0, 0, 1.32), scale=(.225, .155, .30))
    part('sphere', 'pelvis', r=1, loc=(0, 0, .96), scale=(.19, .15, .13))
    for name, a, b in BONES:
        if name in ('pelvis', 'spine', 'head'):
            continue
        r = .068 if 'arm' in name else .082
        part('cyl', name, a=a, b=b, r=r)
        part('sphere', name, r=r * 1.12, loc=a)      # 关节球，遮缝
    # 手 / 脚
    for x, bn in ((.24, 'forearm.L'), (-.24, 'forearm.R')):
        part('sphere', bn, r=.075, loc=(x, 0, .90))
    for x, bn in ((.12, 'shin.L'), (-.12, 'shin.R')):
        part('sphere', bn, r=.10, loc=(x, .055, .075), scale=(1, 1.5, .6))
    bpy.ops.object.select_all(action='DESELECT')
    for o in parts: o.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    bpy.ops.object.join()                       # 同名顶点组合并，权重保留
    body = bpy.context.active_object
    body.name = 'Walker'
    return body


def skin(body, arm):
    """刚性蒙皮：顶点组已在 build_body 里逐部件写好，这里只挂 ARMATURE modifier。"""
    stat = {g.name: 0 for g in body.vertex_groups}
    for v in body.data.vertices:
        for g in v.groups:
            stat[body.vertex_groups[g.group].name] += 1
    mod = body.modifiers.new('Skeleton', 'ARMATURE')
    mod.object = arm
    return stat


def set_world_rot(pb, axis, angle):
    """把「绕 armature 世界轴旋转 angle」换算到骨骼局部四元数。
    R_local = R_rest^-1 @ R_world @ R_rest —— 避免 bone roll 轴向不确定性。"""
    return set_world_rots(pb, [(axis, angle)])


def set_world_rots(pb, items):
    """多个世界轴旋转复合（后给的先作用），避免逐次赋值互相覆盖。"""
    rest = pb.bone.matrix_local.to_3x3()
    Rw = Matrix.Identity(3)
    for axis, angle in items:
        Rw = Matrix.Rotation(angle, 3, axis) @ Rw
    pb.rotation_quaternion = (rest.inverted() @ Rw @ rest).to_quaternion()


AX_X = Vector((1, 0, 0))   # 绕 X 转 = Y-Z 平面前后摆（走步/抬手）
AX_Z = Vector((0, 0, 1))   # 绕 Z 转 = 侧向外展


def ease(u):
    u = max(0.0, min(1.0, u))
    return u * u * (3 - 2 * u)


def pose_at(arm, root, f):
    """t → 各关节角度（解析式，无随机）。走路 = 髋/膝/踝反相周期 + 躯干起伏。"""
    t = (f - 1) / FPS
    walking = f <= WALK_END
    settling = WALK_END < f <= SETTLE_END
    ph = 2 * math.pi * ((f - 1) % WALK_CYC) / WALK_CYC
    amp = 1.0
    if settling:
        amp = 1 - ease((f - WALK_END) / (SETTLE_END - WALK_END))
    if not walking and not settling:
        amp = 0.0

    s, c = math.sin(ph), math.cos(ph)
    P = arm.pose.bones
    for pb in P: pb.rotation_mode = 'QUATERNION'

    # 腿：左右反相；膝只在摆动期弯（不反屈）
    for side, sg in (('L', 1), ('R', -1)):
        swing = s * sg
        set_world_rot(P['thigh.' + side], AX_X, .52 * swing * amp)
        # 屈膝只在摆动期（cos>0，大腿由后向前抬）；且小腿必须向 -Y 后折，
        # 取负号才是人类膝，取正号会变成膝盖前弯的反关节。
        knee = max(0.0, math.cos(ph + (0 if sg > 0 else math.pi))) * .62
        set_world_rot(P['shin.' + side], AX_X, -knee * amp)
    # 手臂：与同侧腿反相
    for side, sg in (('L', 1), ('R', -1)):
        set_world_rot(P['upper_arm.' + side], AX_X, -.50 * s * sg * amp)
        set_world_rot(P['forearm.' + side], AX_X, (-.12 - .12 * max(0, s * sg)) * amp)

    # 躯干起伏 / 轻微侧倾（走路时）
    set_world_rot(P['spine'], AX_X, .045 * math.sin(ph * 2) * amp)
    set_world_rot(P['pelvis'], AX_Z, .045 * s * amp)
    set_world_rot(P['head'], AX_X, -.035 * math.sin(ph * 2) * amp)

    # 抬手挥手：右臂（相机侧）肩抬起 + 前臂摆两次
    if f > SETTLE_END:
        u = ease((f - SETTLE_END) / 16)
        wave = math.sin(2 * math.pi * (f - SETTLE_END) / 13)
        # 抬靠近相机的 L 臂（相机在 +X 侧），向 +Y 前上方举并朝镜头外展
        set_world_rots(P['upper_arm.L'], [(AX_X, 1.95 * u),
                                         (AX_Z, -.35 * u)])
        set_world_rot(P['forearm.L'], AX_X, (.15 + .38 * wave) * u)
        set_world_rot(P['head'], AX_X, -.09 * u)
        for side in ('L', 'R'):
            set_world_rot(P['thigh.' + side], AX_X, 0.0)
            set_world_rot(P['shin.' + side], AX_X, 0.0)
        set_world_rot(P['upper_arm.R'], AX_X, .06 * u)
        set_world_rot(P['forearm.R'], AX_X, -.10 * u)

    for pb in P:
        pb.keyframe_insert(data_path='rotation_quaternion', frame=f)

    # 整体位移给共同父级 Empty：arm 与 body 的相对矩阵恒定，
    # ARMATURE modifier 才不会把位移误当成"人物相对骨架的偏移"而在关节旋转时甩飞。
    if walking:
        y = -1.15 + 2.30 * (f - 1) / WALK_END
    else:
        y = 1.15
    z = .035 * abs(math.sin(ph)) * amp
    root.location = (0, y, z)
    root.keyframe_insert(data_path='location', frame=f)


def make_light(name, typ, loc, color, energy, size=None):
    d = bpy.data.lights.new(name, typ); d.color = color; d.energy = energy
    if size: d.shadow_soft_size = size
    o = bpy.data.objects.new(name, d); bpy.context.scene.collection.objects.link(o)
    o.location = loc
    return o


def main():
    t0 = time.time()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.engine = 'BLENDER_EEVEE'
    sc.eevee.taa_render_samples = 16
    sc.render.resolution_x, sc.render.resolution_y = W, H
    sc.render.resolution_percentage = 100
    sc.render.image_settings.file_format = 'PNG'
    sc.render.film_transparent = False
    sc.frame_start, sc.frame_end, sc.render.fps = 1, NF, FPS
    if sc.world is None:
        sc.world = bpy.data.worlds.new('Night')
    sc.world.use_nodes = True
    bg = sc.world.node_tree.nodes.get('Background')
    bg.inputs['Color'].default_value = (.022, .018, .030, 1)
    bg.inputs['Strength'].default_value = .55

    # --- 骨架（纯 data API，避免 ops 在无头下卡住） ---
    ad = bpy.data.armatures.new('WalkRig')
    arm = bpy.data.objects.new('WalkRig', ad)
    sc.collection.objects.link(arm)
    bpy.context.view_layer.objects.active = arm; arm.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT')
    PARENTS = {
        'spine': 'pelvis', 'head': 'spine',
        'upper_arm.L': 'spine', 'forearm.L': 'upper_arm.L',
        'upper_arm.R': 'spine', 'forearm.R': 'upper_arm.R',
        'thigh.L': 'pelvis', 'shin.L': 'thigh.L',
        'thigh.R': 'pelvis', 'shin.R': 'thigh.R',
    }
    for n, a, b in BONES:
        eb = ad.edit_bones.new(n)
        eb.head, eb.tail, eb.roll = Vector(a), Vector(b), 0.0
    for n, pn in PARENTS.items():
        ad.edit_bones[n].parent = ad.edit_bones[pn]
        ad.edit_bones[n].use_connect = False   # 关节球遮缝，不强行连到父骨 tail
    bpy.ops.object.mode_set(mode='OBJECT')

    root = bpy.data.objects.new('Root', None)     # 共同父级承担整体位移
    root.empty_display_type = 'PLAIN_AXES'
    sc.collection.objects.link(root)
    arm.parent = root
    arm.matrix_parent_inverse.identity()

    body = build_body()
    body.parent = root
    body.matrix_parent_inverse.identity()
    stat = skin(body, arm)
    mat = bpy.data.materials.new('Ink'); mat.use_nodes = True
    bs = mat.node_tree.nodes.get('Principled BSDF')
    bs.inputs['Base Color'].default_value = (.145, .125, .175, 1)
    bs.inputs['Roughness'].default_value = .86
    bs.inputs['Metallic'].default_value = .05
    body.data.materials.append(mat)
    # 头单独亮一点（可读）
    hm = bpy.data.materials.new('Cream'); hm.use_nodes = True
    hb = hm.node_tree.nodes.get('Principled BSDF')
    hb.inputs['Base Color'].default_value = (.86, .80, .70, 1)
    hb.inputs['Roughness'].default_value = .78
    body.data.materials.append(hm)
    # 按顶点 z 把头部区域分到第二个材质槽
    for p in body.data.polygons:
        if body.data.vertices[p.vertices[0]].co.z > 1.60:
            p.material_index = 1

    # --- 地面 / 灯光 / 相机 ---
    bpy.ops.mesh.primitive_plane_add(size=14, location=(0, 0, 0))
    g = bpy.context.active_object; g.name = 'Ground'
    gm = bpy.data.materials.new('Floor'); gm.use_nodes = True
    gb = gm.node_tree.nodes.get('Principled BSDF')
    gb.inputs['Base Color'].default_value = (.055, .040, .070, 1)
    gb.inputs['Roughness'].default_value = .96
    g.data.materials.append(gm)
    make_light('AmberKey', 'POINT', (2.6, -2.4, 3.8), (1.0, .70, .34), 620, 1.2)
    make_light('PlumFill', 'POINT', (-3.0, 2.2, 2.6), (.48, .24, .60), 380, 1.6)
    make_light('Rim', 'POINT', (0, 3.4, 2.2), (1.0, .84, .60), 260, 1.0)
    cd = bpy.data.cameras.new('Cam'); cd.lens = 42
    cam = bpy.data.objects.new('Cam', cd); sc.collection.objects.link(cam)
    cam.location = (4.55, -2.85, 2.05)
    target = Vector((0, .05, 1.02))
    cam.rotation_euler = (target - cam.location).to_track_quat('-Z', 'Y').to_euler()
    sc.camera = cam

    # --- 打关键帧 ---
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode='POSE')
    for f in range(1, NF + 1):
        pose_at(arm, root, f)
    bpy.ops.object.mode_set(mode='OBJECT')
    # 全部 LINEAR，避免 BEZIER 把解析式周期抹平
    for o in (arm, root):
        if o.animation_data and o.animation_data.action:
            for fc in o.animation_data.action.fcurves:
                for k in fc.keyframe_points: k.interpolation = 'LINEAR'
    nfc = len(arm.animation_data.action.fcurves)
    nkp = sum(len(fc.keyframe_points) for fc in arm.animation_data.action.fcurves)
    print('[walk] Blender %s | %d 骨骼 | %d 顶点 | %d F-Curve / %d 关键帧 | 建场 %.1fs'
          % (bpy.app.version_string, len(ad.bones), len(body.data.vertices), nfc, nkp, time.time() - t0), flush=True)
    print('[walk] 顶点组分布', stat, flush=True)

    sc.render.filepath = str(FRAMES / 'f')
    ts = time.time()
    bpy.ops.render.render(animation=True)
    dt = time.time() - ts
    files = sorted(FRAMES.glob('f*.png'))
    print('[walk] 渲染 %d 帧 / %.1fs (%.3fs/帧) | 建场+渲染 %.1fs'
          % (len(files), dt, dt / max(1, len(files)), time.time() - t0), flush=True)
    json.dump({'blender': bpy.app.version_string, 'bones': [n for n, _, _ in BONES], 'parents': PARENTS,
               'vertices': len(body.data.vertices), 'fcurves': nfc, 'keyframes': nkp,
               'fps': FPS, 'frames': NF, 'rootParent': 'common Empty carries translation', 'walkCycles': 3, 'cycleFrames': WALK_CYC,
               'settleEnd': SETTLE_END, 'renderSec': dt, 'totalSec': time.time() - t0,
               'skinning': 'rigid per-part vertex groups (one bone per primitive) + ARMATURE modifier',
               'motion': 'world-X joint rotations (hip/knee/ankle/shoulder/elbow), no plane layers'},
              open(OUT / 'walk_meta.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=2)


if __name__ == '__main__':
    main()
