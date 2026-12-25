# -*- coding: utf-8 -*-
"""v3 角色完成度：发型块 / 表情件 / 服装分层 / 平滑关节 / Fresnel 轮廓光，仍是纯骨骼形变。

用法：
  xvfb-run -a -s "-screen 0 1280x720x24" blender -b -P pipeline/make_blender_walk_v3.py

相对 v2 的"继续人物"，补齐角色完成度而非堆多边形：
  · A6 棱角化发型块（低面数楔形），哑光黑圆头终于有轮廓识别
  · 面部：弧眉、鼻尖高光、微张嘴、眼下结构；抬手段眼点明灭 = 眨眼
  · 服装分层：外套翻领 / 肩章 / 胸袋 / 裤缝 / 鞋底 / 鞋带
  · 关节球改双骨 50/50 混合（主体仍刚性），硬接缝消失且不撕锥
  · Layer Weight Facing → Emission Strength，琥珀 Fresnel 描边近似 cel shading
  · 表情驱动：抬手段头微转 + 眼点材质发光关键帧

v2 已做到的造型设计精度沿用：
  · 锥台胶囊肢体（自绘 lathe，上下半径 + 圆滑关节），取代等半径圆柱
  · 蛋形头 + 下颌、脖子、耳、眉、鼻梁、A6 奶油白眼点
  · 手掌 + 拇指 + 四指简形、带鞋头的鞋
  · 衣领 / 肩线 / 门襟 / 袖口 / 纽扣 等琥珀色细节件（呼应暖金暗影）
  · 骨骼 11 → 14（+neck / foot.L,R），手部部件刚性跟随前臂避免脱离
  · 4 个材质槽（哑光深紫黑 / 哑光黑 / 奶油白 / 琥珀金属）、加强轮廓光

骨架父子链 + 共同父级 Root Empty 方案沿用 v1（避免 ARMATURE 甩飞）。
动作全部解析式 → pose bone 四元数 → keyframe_insert F-Curve；
无随机、无物理模拟、无外部模型；单进程 render(animation=True)。
"""
import json
import math
import time
from pathlib import Path

import bpy
from mathutils import Matrix, Vector

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'out' / 'blender_walk_v3'
FRAMES = OUT / 'frames'
FRAMES.mkdir(parents=True, exist_ok=True)
FPS, NF = 30, 120
WALK_CYC = 24
WALK_END, SETTLE_END = 72, 84
W, H = 960, 540
SEG = 24                      # lathe / 球环向分段

# ---------------- 16 根骨骼（armature 空间，Z 上，人朝 +Y） ----------------
BONES = [
    ('pelvis',      (0, 0, .95),  (0, 0, 1.10)),
    ('spine',       (0, 0, 1.10), (0, 0, 1.54)),
    ('neck',        (0, 0, 1.54), (0, 0, 1.63)),
    ('head',        (0, 0, 1.63), (0, 0, 1.88)),
    ('upper_arm.L', ( .245, 0, 1.49), ( .245, 0, 1.20)),
    ('forearm.L',   ( .245, 0, 1.20), ( .245, 0, .945)),
    ('upper_arm.R', (-.245, 0, 1.49), (-.245, 0, 1.20)),
    ('forearm.R',   (-.245, 0, 1.20), (-.245, 0, .945)),
    ('thigh.L',     ( .12, 0, .95), ( .12, 0, .52)),
    ('shin.L',      ( .12, 0, .52), ( .12, 0, .105)),
    ('foot.L',      ( .12, 0, .105), ( .12, .135, .055)),
    ('thigh.R',     (-.12, 0, .95), (-.12, 0, .52)),
    ('shin.R',      (-.12, 0, .52), (-.12, 0, .105)),
    ('foot.R',      (-.12, 0, .105), (-.12, .135, .055)),
]
PARENTS = {
    'spine': 'pelvis', 'neck': 'spine', 'head': 'neck',
    'upper_arm.L': 'spine', 'forearm.L': 'upper_arm.L',
    'upper_arm.R': 'spine', 'forearm.R': 'upper_arm.R',
    'thigh.L': 'pelvis', 'shin.L': 'thigh.L', 'foot.L': 'shin.L',
    'thigh.R': 'pelvis', 'shin.R': 'thigh.R', 'foot.R': 'shin.R',
}

# 材质槽：0 身体深紫黑 / 1 哑光黑（头/手/鞋）/ 2 奶油白（眼点）/ 3 琥珀金属（细节件）
MATS = [('InkBody', (.052, .042, .078), .90, .04),
        ('InkBlack', (.026, .024, .036), .84, .03),
        ('Cream', (.94, .88, .76), .60, .00),
        ('Amber', (.82, .45, .14), .28, .78)]


def make_materials():
    out = []
    for name, col, rough, metal in MATS:
        m = bpy.data.materials.new(name); m.use_nodes = True
        b = m.node_tree.nodes.get('Principled BSDF')
        b.inputs['Base Color'].default_value = (*col, 1)
        b.inputs['Roughness'].default_value = rough
        b.inputs['Metallic'].default_value = metal
        if name == 'Cream':        # 眼点自发光，不被暖光染成黄色
            b.inputs['Emission'].default_value = (.92, .86, .72, 1)
            b.inputs['Emission Strength'].default_value = .65
        elif name == 'Amber':      # 细节件微发光，暗部也能读出结构
            b.inputs['Emission'].default_value = (.34, .16, .04, 1)
            b.inputs['Emission Strength'].default_value = .30
        if name in ('InkBody', 'InkBlack'):
            # Layer Weight Facing → ColorRamp → Emission Strength：琥珀 Fresnel 描边，
            # 近似 A6 契约里的"棱角化 cel shading + 琥珀照明"，且不增加一盏灯。
            nt = m.node_tree
            lw = nt.nodes.new('ShaderNodeLayerWeight')
            lw.inputs['Blend'].default_value = .28
            ramp = nt.nodes.new('ShaderNodeValToRGB')
            ramp.color_ramp.elements[0].position = .60
            ramp.color_ramp.elements[0].color = (0, 0, 0, 1)
            ramp.color_ramp.elements[1].position = .96
            ramp.color_ramp.elements[1].color = (1, .62, .24, 1)
            nt.links.new(lw.outputs['Facing'], ramp.inputs['Fac'])
            nt.links.new(ramp.outputs['Color'], b.inputs['Emission Strength'])
            b.inputs['Emission'].default_value = (.62, .30, .08, 1)
        out.append(m)
    return out


def mesh_from_data(name, verts, faces):
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    me.update()
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    return o


def lathe(a, b, profile, seg=SEG, squash=(1, 1)):
    """沿 a→b 轴的自绘旋转体：profile = [(t, radius)]，t∈[0,1]，两端自动封盖。

    比 primitive_cylinder 精细在：上下半径不同、可按任意曲线收放、圆滑关节过渡。
    """
    a, b = Vector(a), Vector(b)
    axis = (b - a).normalized()
    u = axis.cross(Vector((0, 0, 1)))
    if u.length < 1e-5:
        u = axis.cross(Vector((0, 1, 0)))
    u.normalize(); v = axis.cross(u).normalized()
    verts, faces = [], []
    for t, r in profile:
        c = a + (b - a) * t
        for k in range(seg):
            th = 2 * math.pi * k / seg
            p = c + r * (math.cos(th) * squash[0] * u + math.sin(th) * squash[1] * v)
            verts.append(tuple(p))
    for j in range(len(profile) - 1):
        for k in range(seg):
            k2 = (k + 1) % seg
            faces.append((j * seg + k, j * seg + k2, (j + 1) * seg + k2, (j + 1) * seg + k))
    faces.append(tuple(reversed(range(seg))))
    base = (len(profile) - 1) * seg
    faces.append(tuple(base + k for k in range(seg)))
    return mesh_from_data('lathe', verts, faces)


def ellipsoid(loc, scale, seg=SEG, rings=16, jaw=None):
    """椭球；jaw 给定时对下半部按 z 收窄 x/y，做出下颌线。"""
    verts, faces = [], []
    for i in range(rings + 1):
        phi = math.pi * i / rings
        for k in range(seg):
            th = 2 * math.pi * k / seg
            x = math.sin(phi) * math.cos(th)
            y = math.sin(phi) * math.sin(th)
            z = math.cos(phi)
            kf = 1.0
            if jaw and z < 0:
                kf = 1 - jaw * min(1.0, (-z) ** 1.3)
            verts.append((loc[0] + scale[0] * x * kf,
                          loc[1] + scale[1] * y * kf,
                          loc[2] + scale[2] * z))
    for i in range(rings):
        for k in range(seg):
            k2 = (k + 1) % seg
            faces.append((i * seg + k, i * seg + k2, (i + 1) * seg + k2, (i + 1) * seg + k))
    return mesh_from_data('ell', verts, faces)


def wedge(center, size, tilt=0.0, seg=6):
    """棱角化低面数楔块：上窄下宽的截棱柱，用于发型 / 肩章，呼应 A6 cel shading。"""
    cx, cy, cz = center
    sx, sy, sz = size
    verts = []
    for z, k in ((-sz / 2, 1.0), (sz / 2, .55)):
        for i in range(seg):
            th = 2 * math.pi * i / seg + tilt
            verts.append((cx + sx * k * math.cos(th),
                          cy + sy * k * math.sin(th),
                          cz + z))
    faces = []
    for i in range(seg):
        j = (i + 1) % seg
        faces.append((i, j, seg + j, seg + i))
    faces.append(tuple(reversed(range(seg))))
    faces.append(tuple(seg + i for i in range(seg)))
    return mesh_from_data('wedge', verts, faces)


def plate(pts, thick=.008):
    """薄板：给 4 个角点生成有厚度的四边形片（翻领 / 胸袋 / 鞋底）。"""
    v = [tuple(p) for p in pts]
    n = len(v)
    off = Vector((0, thick, 0))
    v += [tuple(Vector(p) + off) for p in pts]
    faces = [tuple(reversed(range(n))), tuple(n + i for i in range(n))]
    for i in range(n):
        j = (i + 1) % n
        faces.append((i, j, n + j, n + i))
    return mesh_from_data('plate', v, faces)


def build_body(mats):
    """一个连续网格；每部件在 join 前写骨骼顶点组 + 临时 MAT_ 组（join 后转材质槽）。"""
    parts = []

    def part(o, bone, mat, blend=None):
        ids = list(range(len(o.data.vertices)))
        o.vertex_groups.new(name=bone).add(ids, 1.0, 'REPLACE')
        if blend:                       # 双骨 50/50：关节球被两骨平均驱动，接缝平滑
            o.vertex_groups.new(name=blend).add(ids, 1.0, 'REPLACE')
        o.vertex_groups.new(name='MAT_%d' % mat).add(ids, 1.0, 'REPLACE')
        parts.append(o)
        return o

    def L(a, b, p, bone, mat=0, blend=None, **kw):
        return part(lathe(a, b, p, **kw), bone, mat, blend)

    def E(loc, sc, bone, mat=0, blend=None, **kw):
        return part(ellipsoid(loc, sc, **kw), bone, mat, blend)

    def W(center, size, bone, mat=1, tilt=0.0, seg=6, blend=None):
        return part(wedge(center, size, tilt, seg), bone, mat, blend)

    def P(pts, bone, mat=0, thick=.008, blend=None):
        return part(plate(pts, thick), bone, mat, blend)

    # ---- 躯干：胸廓 / 腰 / 髋，锥台而非整块椭球 ----
    E((0, 0, 1.33), (.215, .145, .245), 'spine', 0)
    L((0, 0, 1.08), (0, 0, 1.30), [(0, .175), (.35, .205), (1, .225)], bone='spine', mat=0, squash=(1, .78))
    E((0, 0, .965), (.185, .145, .125), 'pelvis', 0)
    # 肩线（三角肌过渡）：必须跟随上臂骨，否则大角度抬手时肩球留在躯干上、胳膊裂开飞出
    for x, bn in ((.245, 'upper_arm.L'), (-.245, 'upper_arm.R')):
        E((x, 0, 1.47), (.105, .105, .105), bn, 0, blend=PARENTS[bn])

    # ---- 脖子 + 蛋形头（下颌收窄）+ 耳 ----
    L((0, 0, 1.52), (0, 0, 1.65), [(0, .072), (1, .065)], bone='neck', mat=1)
    E((0, -.005, 1.755), (.168, .158, .205), 'head', 1, jaw=.22)
    for x in (.168, -.168):
        E((x, -.005, 1.745), (.038, .055, .062), 'head', 1)
    # ---- A6 棱角化发型块：哑光黑圆头 + 几何块面轮廓 ----
    for (c, sz, tilt, sg) in (
            ((0, .025, 1.905), (.150, .140, .085), .18, 7),
            ((-.105, .055, 1.865), (.065, .095, .105), -.30, 6),
            ((.110, .035, 1.875), (.062, .090, .095), .42, 6),
            ((0, .115, 1.835), (.135, .060, .070), .0, 6)):
        W(c, sz, 'head', 1, tilt=tilt, seg=sg)

    # 面部：奶油白眼点（A6 cast lock 呼应）、眉、鼻梁
    for x in (.062, -.062):
        E((x, -.152, 1.792), (.026, .012, .019), 'head', 2)
        L((x - .036, -.156, 1.823), (x + .036, -.156, 1.823), [(0, .007), (1, .007)],
          bone='head', mat=1)
    L((0, -.158, 1.775), (0, -.168, 1.735), [(0, .010), (1, .016)], bone='head', mat=1)
    E((0, -.170, 1.741), (.016, .009, .011), 'head', 2)          # 鼻尖高光
    for x in (.062, -.062):
        L((x - .030, -.157, 1.766), (x + .030, -.157, 1.766),
          [(0, .004), (1, .004)], bone='head', mat=1, seg=10)      # 眼下结构线
    # 微张的嘴（抬手打招呼时的口型），暗色小椭圆 + 内侧琥珀点
    E((0, -.160, 1.695), (.030, .010, .014), 'head', 1)
    E((0, -.166, 1.695), (.012, .005, .006), 'head', 3)

    # ---- 衣领 / 门襟 / 纽扣 / 袖口（琥珀细节）----
    L((0, 0, 1.552), (0, 0, 1.575), [(0, .082), (1, .092)], bone='neck', mat=3)
    L((0, -.148, 1.50), (0, -.152, 1.16), [(0, .010), (1, .010)], bone='spine', mat=3)
    for z in (1.44, 1.34, 1.24, 1.14):
        E((0, -.156, z), (.014, .007, .014), 'spine', 3)

    # ---- 外套分层：翻领斜面 / 肩章 / 胸袋 / 门襟宽边 ----
    for sgn in (1, -1):
        P([(0, -.150, 1.545), (sgn * .115, -.146, 1.505),
           (sgn * .085, -.150, 1.380), (0, -.155, 1.430)], 'spine', 0, .010)
        W((sgn * .250, 0, 1.525), (.070, .090, .026), 'upper_arm.' + ('L' if sgn > 0 else 'R'),
          3, tilt=.25, seg=6, blend='spine')                       # 琥珀肩章
    P([(.075, -.150, 1.335), (.155, -.148, 1.335),
       (.155, -.148, 1.275), (.075, -.150, 1.275)], 'spine', 3, .006)   # 胸袋
    for sgn in (1, -1):
        L((sgn * .022, -.151, 1.50), (sgn * .022, -.153, 1.16),
          [(0, .006), (1, .006)], bone='spine', mat=3, seg=10)    # 门襟双线

    # ---- 四肢：锥台胶囊（两端粗、中段收，关节处圆滑）----
    for n, a, b in BONES:
        if n in ('pelvis', 'spine', 'neck', 'head', 'foot.L', 'foot.R'):
            continue
        r0 = .076 if 'arm' in n else .092
        r1 = .055 if 'forearm' in n or 'shin' in n else (.072 if 'arm' in n else .078)
        prof = [(0, r0 * 1.06), (.10, r0), (.5, (r0 + r1) / 2 * .92), (.90, r1), (1, r1 * 1.04)]
        L(a, b, prof, bone=n, mat=0)
        E(a, (r0 * 1.10,) * 3, n, 0, blend=PARENTS[n])   # 双骨混合：硬接缝消失
        if 'forearm' in n or 'shin' in n:
            # 袖口 / 袜口
            L((a[0], a[1], a[2] - .012), (a[0], a[1], a[2] + .012),
              [(0, r0 * 1.08), (1, r0 * 1.08)], bone=n, mat=3)

    # ---- 手掌 + 拇指 + 四指简形 ----
    for side, x in (('L', .245), ('R', -.245)):
        bn = 'forearm.' + side
        E((x, -.02, .875), (.048, .026, .058), bn, 1)
        E((x + (.055 if side == 'L' else -.055), -.035, .905), (.020, .019, .032), bn, 1)
        for k in range(4):
            dx = (k - 1.5) * .022
            L((x + dx, -.025, .838), (x + dx, -.025, .800),
              [(0, .011), (1, .008)], bone=bn, mat=1, seg=12)

    # ---- 鞋：带鞋头，跟部收 ----
    for side, x in (('L', .12), ('R', -.12)):
        bn = 'foot.' + side
        E((x, .075, .062), (.082, .145, .055), bn, 1)
        E((x, .185, .050), (.070, .052, .042), bn, 1)
        P([(x - .080, .000, .030), (x + .080, .000, .030),
           (x + .080, .215, .030), (x - .080, .215, .030)], bn, 0, .012)   # 鞋底
        for zz in (.085, .115):
            L((x - .035, .095, zz), (x + .035, .095, zz),
              [(0, .005), (1, .005)], bone=bn, mat=3, seg=10)              # 鞋带
        L((x, .010, .50), (x, .010, .13), [(0, .005), (1, .005)],
          bone='shin.' + side, mat=3, seg=10)                               # 裤缝

    bpy.ops.object.select_all(action='DESELECT')
    for o in parts: o.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    bpy.ops.object.join()
    body = bpy.context.active_object
    body.name = 'WalkerV3'
    for m in mats: body.data.materials.append(m)
    # 临时 MAT_ 顶点组 → 材质槽索引
    idx = {}
    for g in list(body.vertex_groups):
        if g.name.startswith('MAT_'):
            idx[g.index] = int(g.name[4:])
    for p in body.data.polygons:
        for vi in p.vertices:
            for g in body.data.vertices[vi].groups:
                if g.group in idx:
                    p.material_index = idx[g.group]; break
            else: continue
            break
    for gi in idx: body.vertex_groups.remove(body.vertex_groups[gi])
    return body, len(parts)


def skin(body, arm):
    stat = {g.name: 0 for g in body.vertex_groups}
    for v in body.data.vertices:
        for g in v.groups:
            stat[body.vertex_groups[g.group].name] += 1
    mod = body.modifiers.new('Skeleton', 'ARMATURE')
    mod.object = arm
    return stat


def set_world_rots(pb, items):
    rest = pb.bone.matrix_local.to_3x3()
    Rw = Matrix.Identity(3)
    for axis, angle in items:
        Rw = Matrix.Rotation(angle, 3, axis) @ Rw
    pb.rotation_quaternion = (rest.inverted() @ Rw @ rest).to_quaternion()


def set_world_rot(pb, axis, angle):
    return set_world_rots(pb, [(axis, angle)])


AX_X, AX_Z = Vector((1, 0, 0)), Vector((0, 0, 1))


def ease(u):
    u = max(0.0, min(1.0, u))
    return u * u * (3 - 2 * u)


def pose_at(arm, root, f):
    t = (f - 1) / FPS
    walking = f <= WALK_END
    settling = WALK_END < f <= SETTLE_END
    ph = 2 * math.pi * ((f - 1) % WALK_CYC) / WALK_CYC
    amp = 1.0
    if settling:
        amp = 1 - ease((f - WALK_END) / (SETTLE_END - WALK_END))
    if not walking and not settling:
        amp = 0.0
    s = math.sin(ph)
    P = arm.pose.bones
    for pb in P: pb.rotation_mode = 'QUATERNION'

    for side, sg in (('L', 1), ('R', -1)):
        swing = s * sg
        set_world_rot(P['thigh.' + side], AX_X, .52 * swing * amp)
        # 屈膝只在摆动期、向 -Y 后折（v1 修过的坑）
        knee = max(0.0, math.cos(ph + (0 if sg > 0 else math.pi))) * .62
        set_world_rot(P['shin.' + side], AX_X, -knee * amp)
        set_world_rot(P['foot.' + side], AX_X, (.16 * math.cos(ph + (0 if sg > 0 else math.pi))) * amp)
        set_world_rot(P['upper_arm.' + side], AX_X, -.50 * s * sg * amp)
        set_world_rot(P['forearm.' + side], AX_X, (-.12 - .12 * max(0, s * sg)) * amp)

    set_world_rot(P['spine'], AX_X, .045 * math.sin(ph * 2) * amp)
    set_world_rot(P['pelvis'], AX_Z, .045 * s * amp)
    set_world_rot(P['neck'], AX_X, -.020 * math.sin(ph * 2) * amp)
    set_world_rot(P['head'], AX_X, -.030 * math.sin(ph * 2) * amp)

    if f > SETTLE_END:
        u = ease((f - SETTLE_END) / 16)
        wave = math.sin(2 * math.pi * (f - SETTLE_END) / 13)
        set_world_rots(P['upper_arm.L'], [(AX_X, 2.28 * u), (AX_Z, -.35 * u)])
        set_world_rot(P['forearm.L'], AX_X, (.15 + .38 * wave) * u)
        set_world_rot(P['head'], AX_X, -.09 * u)
        set_world_rot(P['neck'], AX_X, -.03 * u)
        for side in ('L', 'R'):
            for bn in ('thigh.', 'shin.', 'foot.'):
                set_world_rot(P[bn + side], AX_X, 0.0)
        set_world_rot(P['upper_arm.R'], AX_X, .06 * u)
        set_world_rot(P['forearm.R'], AX_X, -.10 * u)

    for pb in P:
        pb.keyframe_insert(data_path='rotation_quaternion', frame=f)
    if walking:
        y = -1.15 + 2.30 * (f - 1) / WALK_END
    else:
        y = 1.15
    root.location = (0, y, .035 * abs(s) * amp)
    root.keyframe_insert(data_path='location', frame=f)


def make_light(name, loc, color, energy, size):
    d = bpy.data.lights.new(name, 'POINT'); d.color = color; d.energy = energy
    d.shadow_soft_size = size
    o = bpy.data.objects.new(name, d); bpy.context.scene.collection.objects.link(o)
    o.location = loc
    return o


def main():
    t0 = time.time()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.engine = 'BLENDER_EEVEE'
    sc.eevee.taa_render_samples = 24
    sc.render.resolution_x, sc.render.resolution_y = W, H
    sc.render.resolution_percentage = 100
    sc.render.image_settings.file_format = 'PNG'
    sc.render.film_transparent = False
    sc.frame_start, sc.frame_end, sc.render.fps = 1, NF, FPS
    if sc.world is None:
        sc.world = bpy.data.worlds.new('Night')
    sc.world.use_nodes = True
    bg = sc.world.node_tree.nodes.get('Background')
    bg.inputs['Color'].default_value = (.034, .021, .054, 1)
    bg.inputs['Strength'].default_value = .50

    ad = bpy.data.armatures.new('WalkRigV3')
    arm = bpy.data.objects.new('WalkRigV3', ad)
    sc.collection.objects.link(arm)
    bpy.context.view_layer.objects.active = arm; arm.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT')
    for n, a, b in BONES:
        eb = ad.edit_bones.new(n)
        eb.head, eb.tail, eb.roll = Vector(a), Vector(b), 0.0
    for n, pn in PARENTS.items():
        ad.edit_bones[n].parent = ad.edit_bones[pn]
        ad.edit_bones[n].use_connect = False
    bpy.ops.object.mode_set(mode='OBJECT')

    root = bpy.data.objects.new('Root', None)
    root.empty_display_type = 'PLAIN_AXES'
    sc.collection.objects.link(root)
    arm.parent = root; arm.matrix_parent_inverse.identity()

    mats = make_materials()
    body, nparts = build_body(mats)
    body.parent = root; body.matrix_parent_inverse.identity()
    stat = skin(body, arm)

    bpy.ops.mesh.primitive_plane_add(size=14, location=(0, 0, 0))
    g = bpy.context.active_object; g.name = 'Ground'
    gm = bpy.data.materials.new('Floor'); gm.use_nodes = True
    gb = gm.node_tree.nodes.get('Principled BSDF')
    gb.inputs['Base Color'].default_value = (.052, .036, .072, 1)
    gb.inputs['Roughness'].default_value = .92
    g.data.materials.append(gm)
    make_light('AmberKey', (2.6, -2.4, 3.8), (1.0, .68, .30), 540, 1.0)
    make_light('PlumFill', (-3.0, 2.2, 2.6), (.52, .24, .70), 580, 1.5)
    make_light('Rim', (0, 3.4, 2.4), (1.0, .86, .64), 720, .8)
    make_light('LowWarm', (1.6, -1.2, .55), (1.0, .55, .24), 95, 1.2)
    cd = bpy.data.cameras.new('Cam'); cd.lens = 46
    cam = bpy.data.objects.new('Cam', cd); sc.collection.objects.link(cam)
    cam.location = (4.30, -2.70, 1.98)
    target = Vector((0, .05, 1.02))
    cam.rotation_euler = (target - cam.location).to_track_quat('-Z', 'Y').to_euler()
    sc.camera = cam

    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode='POSE')
    for f in range(1, NF + 1):
        pose_at(arm, root, f)
    bpy.ops.object.mode_set(mode='OBJECT')
    for o in (arm, root):
        if o.animation_data and o.animation_data.action:
            for fc in o.animation_data.action.fcurves:
                for k in fc.keyframe_points: k.interpolation = 'LINEAR'
    nfc = len(arm.animation_data.action.fcurves)
    nkp = sum(len(fc.keyframe_points) for fc in arm.animation_data.action.fcurves)
    print('[v3] Blender %s | %d 骨骼 | %d 部件 | %d 顶点 | %d 材质 | %d F-Curve / %d 关键帧 | 建场 %.1fs'
          % (bpy.app.version_string, len(ad.bones), nparts, len(body.data.vertices), len(mats),
             nfc, nkp, time.time() - t0), flush=True)

    # 表情驱动：眼点自发光明灭 = 眨眼（走路中段一次、抬手打招呼时一次）
    cream = mats[2]
    cb = cream.node_tree.nodes.get('Principled BSDF')
    cinput = cb.inputs['Emission Strength']
    for f, v in [(1, .65), (38, .65), (40, .04), (42, .65),
                 (94, .65), (96, .04), (98, .65), (NF, .65)]:
        cinput.default_value = v
        cinput.keyframe_insert(data_path='default_value', frame=f)
    if cream.node_tree.animation_data and cream.node_tree.animation_data.action:
        for fc in cream.node_tree.animation_data.action.fcurves:
            for k in fc.keyframe_points:
                k.interpolation = 'CONSTANT'   # 明灭是硬切，不做淡入淡出
        print('[v3] 眨眼 F-Curve', len(cream.node_tree.animation_data.action.fcurves), flush=True)

    sc.render.filepath = str(FRAMES / 'f')
    ts = time.time()
    bpy.ops.render.render(animation=True)
    dt = time.time() - ts
    files = sorted(FRAMES.glob('f*.png'))
    print('[v3] 渲染 %d 帧 / %.1fs (%.3fs/帧) | 建场+渲染 %.1fs'
          % (len(files), dt, dt / max(1, len(files)), time.time() - t0), flush=True)
    json.dump({'blender': bpy.app.version_string, 'bones': [n for n, _, _ in BONES],
               'parents': PARENTS, 'parts': nparts, 'vertices': len(body.data.vertices),
               'materials': [m[0] for m in MATS], 'fcurves': nfc, 'keyframes': nkp,
               'fps': FPS, 'frames': NF, 'walkCycles': 3, 'cycleFrames': WALK_CYC,
               'settleEnd': SETTLE_END, 'renderSec': dt, 'totalSec': time.time() - t0,
               'skinning': 'rigid per-part vertex groups + ARMATURE modifier',
               'geometry': 'self-drawn lathe limbs / jaw-tapered ellipsoid head / face / hands / shoes / amber trims',
               'lighting': 'AmberKey + PlumFill + Rim + LowWarm + Fresnel rim emission, EEVEE 24 samples',
               'extras': 'A6 wedge hair / face parts / outerwear layers / blended joint weights / blink F-Curve'},
              open(OUT / 'v3_meta.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=2)


if __name__ == '__main__':
    main()
