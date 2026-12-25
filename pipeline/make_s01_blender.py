# -*- coding: utf-8 -*-
"""S01 Blender 复刻版：Object = 元件/实例，F-Curve = 补间，正交相机 = 舞台。

用法：
  xvfb-run -a -s "-screen 0 1280x720x24" blender -b -P make_s01_blender.py

与 numpy 复刻共用 out/s01_blender/sprites/ 与 scene_spec.json（含 23 点
s01_person_track.json 曲线），唯一差别是合成器：这里是 Blender 的
Object 层级 + keyframe_insert F-Curve + EEVEE 渲染序列，不是 PIL 逐像素贴。

不建灯光、不用 Cycles、不调用任何物理/粒子模拟；纯无光照贴图合成。
单进程 render(animation=True)，不并行开第二个 blender。
"""
import json
import math
import time
from pathlib import Path

import bpy

ROOT = Path(__file__).resolve().parents[1]
BASE = ROOT / 'out' / 's01_blender'
SPR = BASE / 'sprites'
FRAMES = BASE / 'frames'
FRAMES.mkdir(parents=True, exist_ok=True)
SPEC = json.load(open(BASE / 'scene_spec.json', encoding='utf-8'))
ST = SPEC['stage']
CW, CH, FPS, DUR = ST['w'], ST['h'], ST['fps'], ST['duration']
PERIOD = ST['period']
TRACK = SPEC['track']
NF = int(DUR * FPS) + 1          # 70 帧 (1..70) 对应 0..2.3s


def px2u(px, py):
    """像素中心 → Blender 世界坐标（相机 ortho_scale=2，宽度覆盖 [-1,1]）。"""
    return ((px / CW - 0.5) * 2.0, (CH / 2 - py) * 2.0 / CW, 0.0)


def uv_box(box):
    x0, y0, x1, y1 = box
    return ((x1 - x0) / CW, (y1 - y0) / CW, (x0 + x1) / 2, (y0 + y1) / 2)


def tex_material(name, png):
    """Image Texture → MixShader(Transparent, Emission)，Alpha 作 factor（无光照）。"""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    m.blend_method = 'BLEND'
    nt = m.node_tree
    nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputMaterial'); out.location = (420, 0)
    mix = nt.nodes.new('ShaderNodeMixShader'); mix.location = (220, 0)
    trans = nt.nodes.new('ShaderNodeBsdfTransparent'); trans.location = (-20, 120)
    emi = nt.nodes.new('ShaderNodeEmission'); emi.location = (-20, -80)
    tex = nt.nodes.new('ShaderNodeTexImage'); tex.location = (-300, 0)
    tex.image = bpy.data.images.load(str(SPR / png), check_existing=True)
    tex.interpolation = 'Linear'
    val = nt.nodes.new('ShaderNodeValue'); val.location = (-300, -220)
    val.name = 'Alpha'; val.label = 'Alpha'; val.outputs[0].default_value = 1.0
    mul = nt.nodes.new('ShaderNodeMath'); mul.operation = 'MULTIPLY'; mul.location = (0, -220)
    nt.links.new(tex.outputs['Color'], emi.inputs['Color'])
    nt.links.new(tex.outputs['Alpha'], mul.inputs[0])
    nt.links.new(val.outputs[0], mul.inputs[1])
    nt.links.new(mul.outputs[0], mix.inputs[0])
    nt.links.new(trans.outputs[0], mix.inputs[1])
    nt.links.new(emi.outputs[0], mix.inputs[2])
    nt.links.new(mix.outputs[0], out.inputs['Surface'])
    return m, val


def plane(name, png, box, z, coll=None):
    m, val = tex_material(name + '_mat', png)
    sx, sy, cx, cy = uv_box(box)
    bpy.ops.mesh.primitive_plane_add(size=2, location=(0, 0, 0))
    o = bpy.context.active_object
    o.name = name
    o.scale = (sx, sy, 1.0)
    x, y, _ = px2u(cx, cy)
    o.location = (x, y, z)
    o.data.materials.append(m)
    if coll is not None:
        for c in list(o.users_collection):
            c.objects.unlink(o)
        coll.objects.link(o)
    return o, val


def set_alpha(val, obj, frame, a):
    """给材质 Value 节点打关键帧，实现真正的 alpha 淡入淡出（非 scale 形变）。"""
    val.outputs[0].default_value = a
    val.outputs[0].keyframe_insert(data_path='default_value', frame=frame)


def linearize(obj, data_path='location'):
    """F-Curve 插值改 LINEAR：锯齿型实测曲线不能被 BEZIER 平滑掉。"""
    ad = obj.animation_data
    if ad and ad.action:
        for fc in ad.action.fcurves:
            if data_path in fc.data_path:
                for k in fc.keyframe_points:
                    k.interpolation = 'LINEAR'


def constantize(obj, data_path):
    ad = obj.animation_data
    if ad and ad.action:
        for fc in ad.action.fcurves:
            if data_path in fc.data_path:
                for k in fc.keyframe_points:
                    k.interpolation = 'CONSTANT'


def hide_at(obj, frame, hidden):
    obj.hide_render = hidden
    obj.keyframe_insert(data_path='hide_render', frame=frame)


def kf_track(key, t):
    a = TRACK[key]; dt = TRACK['sampleDt']
    p = min(max(t / dt, 0), len(a) - 1)
    i = int(p); f = p - i
    return a[i] * (1 - f) + a[min(i + 1, len(a) - 1)] * f


def note_path(p):
    x, y, rot = SPEC['notePath']['x'], SPEC['notePath']['y'], SPEC['notePath']['rot']
    return (x[0] + x[1] * p + x[2] * math.sin(math.pi * p),
            y[0] + y[1] * p, rot[0] + rot[1] * p)


def main():
    t0 = time.time()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.engine = 'BLENDER_EEVEE'
    sc.eevee.taa_render_samples = 8
    sc.render.resolution_x, sc.render.resolution_y = CW, CH
    sc.render.resolution_percentage = 100
    sc.render.image_settings.file_format = 'PNG'
    sc.render.film_transparent = False
    if sc.world is None:
        sc.world = bpy.data.worlds.new('Black')
    sc.world.color = (0, 0, 0)
    sc.frame_start, sc.frame_end = 1, NF
    sc.render.fps = FPS

    cd = bpy.data.cameras.new('Stage'); cd.type = 'ORTHO'
    cd.ortho_scale = SPEC['camera']['ortho_scale']
    cam = bpy.data.objects.new('Stage', cd); sc.collection.objects.link(cam)
    cam.location = (0, 0, SPEC['camera']['z'])
    sc.camera = cam

    # Collection = 图层（Flash 语义）
    colls = {}
    for L in SPEC['layers']:
        c = bpy.data.collections.new(L['name']); sc.collection.children.link(c); colls[L['name']] = c

    print('[blender] Blender %s | %dx%d | %d 帧 | 单进程串行' % (bpy.app.version_string, CW, CH, NF), flush=True)

    # --- 静态层：墙/台灯/柜子/沙发/角标（锁死，无任何关键帧） ---
    bg, _ = plane('bg', 'bg.png', SPEC['layers'][0]['box'], 0.00, colls['bg'])

    # --- 日历：6 个状态帧 + 翻页中间态，用 hide_render 的 CONSTANT 关键帧切换 ---
    cbox = SPEC['layers'][1]['box']
    cal_objs = []
    for k, fn in enumerate(SPEC['layers'][1]['sprites']):
        o, _ = plane('cal_%02d' % k, fn, cbox, 0.10, colls['cal'])
        cal_objs.append(o)
        hide_at(o, 1, True)
    for k in range(6):
        f0 = 1 + int(round(k * PERIOD * FPS))
        f1 = 1 + int(round((k + 1) * PERIOD * FPS)) if k < 5 else NF + 1
        hide_at(cal_objs[k], max(1, f0), False)
        if f1 <= NF:
            hide_at(cal_objs[k], f1, True)
    flip, _ = plane('flip', 'flip.png', cbox, 0.11, colls['flip'])
    hide_at(flip, 1, True)
    for k in range(6):
        f0 = 1 + int(round(k * PERIOD * FPS))
        f1 = f0 + int(PERIOD * .18 * FPS)
        hide_at(flip, f0, False); hide_at(flip, min(NF, f1), True)
        if f1 < NF: hide_at(flip, min(NF, f1) + 1, True)
    for o in cal_objs + [flip]:
        constantize(o, 'hide_render')

    # --- 便签：3 个独立 sprite 沿曲线路径，逐 0.1s 打关键帧 ---
    notes = []
    nb = SPEC['layers'][3]['sprites']
    for i in range(3):
        fn = nb[i % len(nb)]
        box = [0, 0, 30, 32]
        o, _ = plane('note_%d' % i, fn, box, 0.20, colls['notes'])
        notes.append(o)
        for j in range(0, NF, 3):
            t = (j) / FPS
            p = (t / DUR * .85 * 6 + i / 3) % 1.0
            x, y, rot = note_path(p)
            ox, oy, _ = px2u(x, y)
            o.location = (ox, oy, 0.20)
            o.rotation_euler[2] = math.radians(rot)
            o.keyframe_insert(data_path='location', frame=1 + j)
            o.keyframe_insert(data_path='rotation_euler', frame=1 + j)
        linearize(o)

    # --- 左下纸片堆：轻微翻动 ---
    papers = []
    for i, (x, y, r0) in enumerate(SPEC['papers']):
        o, val = plane('paper_%d' % i, nb[i % len(nb)], [x - 15, y - 16, x + 15, y + 16],
                       0.21, colls['papers'])
        set_alpha(val, o, 1, .40)
        for j in range(0, NF, 3):
            t = j / FPS
            o.rotation_euler[2] = math.radians(r0 + 5 * math.sin(t * 3 + i))
            o.keyframe_insert(data_path='rotation_euler', frame=1 + j)
        linearize(o, 'rotation_euler')
        papers.append(o)

    # --- 人物：23 点实测曲线 → F-Curve（LINEAR，保留 0.4s 锯齿） ---
    pbox = SPEC['layers'][5]['box']
    person, _ = plane('person', 'person.png', pbox, 0.30, colls['person'])
    cx, cy = (pbox[0] + pbox[2]) / 2, (pbox[1] + pbox[3]) / 2
    bx, by, _ = px2u(cx, cy)
    for i in range(len(TRACK['headX'])):
        t = i * TRACK['sampleDt']
        f = 1 + int(round(t * FPS))
        dx = (kf_track('headX', t) - TRACK['headX'][0]) * 2.4
        dy = (kf_track('headY', t) - TRACK['headY'][0]) * 2.4
        person.location = (bx + dx * 2 / CW, by - dy * 2 / CW, 0.30)
        person.keyframe_insert(data_path='location', frame=f)
    linearize(person)

    # --- 手中光斑：白→蓝渐变（材质 Value 节点 alpha 关键帧） ---
    gb = SPEC['layers'][6]['box']
    dw, vw = plane('dot_white', 'dot_white.png', gb, 0.40, colls['dot_white'])
    db, vb = plane('dot_blue', 'dot_blue.png', gb, 0.41, colls['dot_blue'])
    for j in range(0, NF, 2):
        t = j / FPS
        blue = min(max(t / .28, 0), 1)
        set_alpha(vw, dw, 1 + j, 1 - blue)
        set_alpha(vb, db, 1 + j, blue)

    # --- 星尘常驻层 + 慢横移 ---
    dust, _ = plane('dust', 'dust.png', [0, 0, CW, CH], 0.50, colls['dust'])
    dust.location.x = 0
    dust.keyframe_insert(data_path='location', frame=1)
    dust.location.x = .04
    dust.keyframe_insert(data_path='location', frame=NF)
    linearize(dust)

    # --- 独立字幕层：alpha 淡入 → 换句 ---
    sbox = SPEC['layers'][9]['box']
    sw = SPEC['subtitleSwitch']
    sa, va = plane('sub_a', 'sub_a.png', sbox, 0.60, colls['sub_a'])
    sb, vb2 = plane('sub_b', 'sub_b.png', sbox, 0.61, colls['sub_b'])
    for j in range(0, NF):
        t = j / FPS; f = 1 + j
        if t < sw['fadeIn']:
            aa, bb = (t / sw['fadeIn']) ** .7, 0.0
        elif t < sw['outStart']:
            aa, bb = 1.0, 0.0
        elif t < sw['switch']:
            aa, bb = (sw['switch'] - t) / (sw['switch'] - sw['outStart']), 0.0
        else:
            aa, bb = 0.0, min(max((t - sw['bFade']) / .08, 0), 1)
        set_alpha(va, sa, f, aa)
        set_alpha(vb2, sb, f, bb)

    # 计数：Object / F-Curve / 关键帧
    objs = [o for o in bpy.data.objects if o.type == 'MESH']
    fcs = sum(len(o.animation_data.action.fcurves) for o in objs if o.animation_data and o.animation_data.action)
    kps = sum(sum(len(fc.keyframe_points) for fc in o.animation_data.action.fcurves)
              for o in objs if o.animation_data and o.animation_data.action)
    print('[blender] 场景: %d Object / %d Collection / %d F-Curve / %d 关键帧 (建场 %.1fs)'
          % (len(objs), len(colls), fcs, kps, time.time() - t0), flush=True)

    sc.render.filepath = str(FRAMES / 'f')
    ts = time.time()
    bpy.ops.render.render(animation=True)
    dt = time.time() - ts
    files = sorted(FRAMES.glob('f*.png'))
    print('[blender] 渲染 %d 帧 / %.2fs (%.3fs/帧) | 建场+渲染共 %.1fs'
          % (len(files), dt, dt / max(1, len(files)), time.time() - t0), flush=True)
    print('[blender] 无灯光、无 Cycles、无物理模拟；纯贴图合成 + VSE 无关的序列输出', flush=True)


if __name__ == '__main__':
    main()
