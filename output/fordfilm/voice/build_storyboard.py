# voice/build_storyboard.py —— 28 镜配音、字幕与 papercraft 场景（精修版）
# 场景按 s01/s02/s03 的标准制作：近景、灯、重复工件、分层零件、暖/冷光与镜头运动。
import asyncio
import copy
import json
import math
import os
import subprocess
import wave
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PROXY = 'http://127.0.0.1:7897'
for k in ('HTTP_PROXY', 'HTTPS_PROXY', 'ALL_PROXY', 'http_proxy', 'https_proxy', 'all_proxy'):
    os.environ.pop(k, None)

import edge_tts  # noqa: E402
import imageio_ffmpeg  # noqa: E402

FF = imageio_ffmpeg.get_ffmpeg_exe()
VOICE = 'zh-CN-YunjianNeural'
PITCH = '-2Hz'
CPM = 200.0
RATE = f'{(CPM - 213) / 2.11:+.0f}%'
SB = json.loads((ROOT / 'voice' / 'storyboard.json').read_text(encoding='utf-8'))


def stage(kind='ford'):
    base = {
        'bounds': {'x0': -14, 'x1': 14, 'z0': -16, 'z1': 8},
        'stock': '#e8dfc6', 'autoOpen': False,
        'lens': {
            'greenDesat': 0.1, 'haze': '#4a4238', 'hazeStart': 20, 'hazeEnd': 56,
            'hazeAmount': 0.1, 'exposure': 1.14, 'contrast': 1.16,
            'saturation': 0.74, 'focusBand': 1.05, 'maxBlur': 3.0,
            'aoTint': '#241c14',
        },
        'light': {
            'key': '#f4ead4', 'keyIntensity': 2.65, 'fill': '#73695a',
            'fillIntensity': 0.9, 'leak': '#33291f', 'softness': 0.38,
        },
    }
    if kind == 'modern':
        base.update({
            'ground': '#8a8c87', 'focus': [0.05, 1.42, 0.1],
            'view': {'portrait': {'pitch': 12, 'dist': 7.2, 'target': [0.05, 1.44, 0.1]}},
            'testView': {'dist': 7.0, 'target': [0.05, 1.44, 0.1]},
            'lens': {**base['lens'], 'haze': '#39404a', 'aoTint': '#1b2026', 'saturation': 0.8},
            'light': {'key': '#e6eef8', 'keyIntensity': 2.55, 'fill': '#5d6c80',
                      'fillIntensity': 0.95, 'leak': '#2a323b', 'softness': 0.34},
        })
    elif kind == 'clean':
        base.update({
            'ground': '#a8aca8', 'focus': [0, 1.25, -2],
            'view': {'portrait': {'pitch': 14, 'dist': 8.2, 'target': [0, 1.25, -2]}},
            'testView': {'dist': 8.2, 'target': [0, 1.25, -2]},
            'lens': {**base['lens'], 'haze': '#aeb6b4', 'hazeAmount': 0.06, 'saturation': 0.45,
                     'exposure': 1.2, 'aoTint': '#4a5554'},
            'light': {'key': '#f4f7f4', 'keyIntensity': 2.8, 'fill': '#98a6b0',
                      'fillIntensity': 1.0, 'leak': '#5a6668', 'softness': 0.3},
        })
    elif kind == 'end':
        base.update({
            'ground': '#6b6257', 'focus': [0, 1.1, -3],
            'view': {'portrait': {'pitch': 17, 'dist': 9.4, 'target': [0, 1.1, -3]}},
            'testView': {'dist': 9.4, 'target': [0, 1.1, -3]},
            'lens': {**base['lens'], 'haze': '#3a3128', 'saturation': 0.55, 'exposure': 0.98},
            'light': {'key': '#d7c5a8', 'keyIntensity': 2.1, 'fill': '#5c5348',
                      'fillIntensity': 0.7, 'leak': '#241e18', 'softness': 0.45},
        })
    else:
        base.update({
            'ground': '#7e7d75', 'focus': [0.05, 1.1, -3.4],
            'view': {'portrait': {'pitch': 18, 'dist': 9.6, 'target': [0.05, 1.1, -3.6]}},
            'testView': {'dist': 9.6, 'target': [0.05, 1.1, -3.6]},
        })
    return base


def gnd(kind='ford', ropes=None, spot_z=-1.2):
    base = (['#8a8c87', '#989a94', '#82847f', '#989a94', '#787a75'] if kind == 'modern' else
            ['#7e7d75', '#8a897f', '#74736b', '#8a897f', '#6b6a62'] if kind == 'ford' else
            ['#a8aca8', '#b4b8b4', '#a0a4a0', '#b4b8b4', '#989d99'] if kind == 'clean' else
            ['#6b6257', '#787066', '#655d53', '#787066', '#5a534a'])
    p = {
        'base': base, 'stains': 24, 'scratches': 34,
        'lines': [
            {'z': -0.6, 'h': 0.1, 'color': '#c2a038', 'alpha': 0.58},
            {'z': 2.35, 'h': 0.1, 'color': '#c2a038', 'alpha': 0.52},
        ],
        'spot': {'x': 0.1, 'z': spot_z, 'color': '#e8d8b4', 'alpha': 0.3},
    }
    if ropes:
        p['ropes'] = ropes
    return {'part': 'ground', 'p': p}


def wall(color='#5f666c', windows=True, z=-9.5):
    p = {'w': 14, 'h': 7.5, 'color': color}
    if windows:
        p['windows'] = {'n': 4, 'w': 1.32, 'h': 1.2, 'y': 3.15, 'gap': 1.7}
    return {'part': 'wall', 'x': 0, 'z': z, 'order': 60, 'level': True,
            'res': 1.6, 'edge': 0.07, 'p': p}


def lamp(x=0, z=-3.4, y=3.36, top=5.6):
    return {'part': 'lamp', 'x': x, 'z': z, 'order': 52, 'level': True,
            'p': {'y': y, 'top': top, 'w': 0.52, 'glow': '#fff2d4', 'warm': '#e6bd77'}}


def belt(z=0, length=18):
    return {'part': 'belt', 'x': 0, 'z': z, 'order': 41, 'level': True,
            'p': {'len': length, 'y': 0.95, 'legGap': 1.4,
                  'surface': '#2f3439', 'edgeColor': '#20242a', 'legColor': '#474c51'}}


def plates(z=-0.04, count=17, group='parts', axis='x'):
    return {'part': 'plate', 'z': z, 'order': 34, 'group': group, 'level': True,
            'repeat': {'count': count, 'gap': 0.95, 'span': 16}, 'p': {'y': 0.95}}


def figure(x, z, pose='stand', cloth='#3d5b78', order=13, group=None, scale=1.06, yaw=0.0):
    o = {'part': 'figure', 'x': x, 'z': z, 'order': order, 'scale': scale, 'yaw': yaw,
         'p': {'pose': pose, 'cloth': cloth,
               'clothPale': '#527795' if cloth.startswith('#3d') else '#8a7c60',
               'legColor': '#33506e' if cloth.startswith('#3d') else '#38332c'}}
    if group:
        o['group'] = group
    return o


def driver(x=0.31, z=0.53, tip_y=0.86, group='driver'):
    return {'part': 'driver', 'x': x, 'z': z, 'order': 11, 'scale': 1.06,
            'group': group, 'edge': 0.03, 'p': {'tipY': tip_y, 'color': '#3a4046'}}


def frame(z=-8, half_w=1.55, h=2.85, color='#43403a'):
    return {'part': 'frame', 'x': 0, 'z': z, 'order': 50, 'level': True,
            'p': {'halfW': half_w, 'h': h, 'cw': 0.15, 'beamH': 0.22,
                  'braceH': 0, 'rod': 0.1, 'color': color, 'beamColor': color}}


def chassis(x=0, z=-6, order=30, seed=3700):
    return {'part': 'chassis', 'x': x, 'z': z, 'order': order, 'level': True,
            'p': {'y': 0.12, 'L': 2.3, 'railColor': '#a4aeb6', 'rail': 0.24,
                  'hubR': 0.32, 'hubF': 0.28, 'seed': seed}}


def overhead(z=-7, y=3.32, color='#434a50'):
    return {'part': 'overhead', 'x': 0, 'z': z, 'order': 34, 'level': True,
            'p': {'y': y, 'halfW': 1.3, 'color': color}}


def carcass(x=-0.45, z=-6, seed=3684, color='#6e3a30'):
    return {'part': 'carcass', 'x': x, 'z': z, 'order': 24, 'level': True,
            'group': 'meat', 'p': {'top': 3.2, 'len': 1.12, 'w': 0.46,
                                   'color': color, 'seam': '#b08a72', 'seed': seed}}


def card(x, z, y, w, h, color, order=20, group=None, seed=3800):
    o = {'part': 'card', 'x': x, 'z': z, 'order': order,
         'p': {'y': y, 'w': w, 'h': h, 'color': color, 'seed': seed}}
    if group:
        o['group'] = group
    return o


def objects_for(recipe):
    G = gnd()
    W = wall()
    L = lamp()
    if recipe == 'ticket':
        return [G, W, L, card(-0.6, -1.2, 1.35, 2.0, 1.25, '#e6cf9a', 18),
                card(0.95, -2.4, 1.1, 0.9, 0.6, '#b08a72', 22),
                figure(-1.7, 0.6, 'stand', '#6a5c46', 14, scale=0.9),
                figure(1.7, 0.6, 'stand', '#8a7c60', 15, scale=0.9)]
    if recipe == 'question':
        return [G, W, L, figure(0, -1.2, 'stand', '#3d5b78', 12, scale=1.1),
                card(0, -1.2, 2.5, 0.7, 0.7, '#e6cf9a', 10),
                belt(1.2, 16), plates(1.16, 13)]
    if recipe == 'calendar':
        return [G, W, L, card(0, -2, 1.6, 2.2, 1.6, '#d8c9a4', 16),
                figure(-1.6, 0.3, 'stand', '#6a5c46', 13, scale=0.95),
                card(1.7, -2, 1.4, 0.9, 0.7, '#8fa6b8', 20)]
    if recipe == 'gate':
        return [G, W, L, frame(-5.5, 1.9, 3.5), frame(-2.0, 1.9, 3.5),
                figure(-1.5, -3.0, 'stand', '#6a5c46', 14),
                figure(1.5, -3.0, 'stand', '#8a7c60', 15),
                card(0, -5.4, 2.4, 2.0, 0.9, '#b08a72', 20)]
    if recipe == 'crowd_chassis':
        return [G, W, L, frame(-10, 1.55, 2.85), frame(-5, 1.55, 2.85),
                chassis(-0.2, -9.5, 34, 3711), chassis(0.1, -5.5, 30, 3722),
                chassis(-0.1, -1.5, 26, 3733),
                figure(-1.4, -7.2, 'stand', '#6a5c46', 18, scale=0.9),
                figure(1.35, -3.6, 'screw', '#8a7c60', 14, scale=0.94),
                figure(-1.3, 0.4, 'stand', '#3d5b78', 11, scale=1.02)]
    if recipe == 'search_parts':
        return [G, W, L, figure(0, -0.6, 'stand', '#3d5b78', 12, scale=1.06),
                belt(1.0, 16)] + [
            card(x, 0.95 + (i % 2) * 0.5, 1.0, 0.3, 0.24, '#a4aeb6', 18 + i, 'parts', 3810 + i)
            for i, x in enumerate([-1.8, -1.1, -0.4, 0.4, 1.1, 1.8])]
    if recipe == 'ford_point':
        return [G, W, L, figure(0, -1.0, 'stand', '#2f3337', 12, scale=1.08),
                card(1.1, -2.0, 1.35, 1.8, 0.12, '#2f3337', 16),
                chassis(-0.2, -5.5, 30, 3744)]
    if recipe == 'clock':
        return [G, W, L, card(0, -2.2, 1.5, 2.6, 1.7, '#d8c9a4', 16),
                figure(-1.8, -0.2, 'stand', '#6a5c46', 13, scale=0.92),
                card(1.9, -2.2, 1.2, 0.9, 0.7, '#8fa6b8', 20)]
    if recipe == 'hiring':
        return [G, W, L, frame(-7.5, 1.55, 2.85)] + [
            figure(x, z, 'stand' if i % 2 else 'screw',
                   ['#6a5c46', '#8a7c60', '#3d5b78', '#a89e8a'][i % 4], 14 + i,
                   scale=0.88 + (i % 3) * 0.04)
            for i, (x, z) in enumerate([(-1.8, -6), (-0.6, -4.4), (0.7, -2.8), (1.9, -1.2)])] + [
            card(-1.7, -7.5, 2.1, 1.2, 0.7, '#b08a72', 22),
            card(1.6, -7.5, 2.3, 1.2, 0.7, '#8fa6b8', 23)]
    if recipe == 'five_dollar':
        return [G, W, L, card(0, -2.0, 1.7, 2.8, 1.35, '#4f7a5a', 16),
                figure(-1.8, 0.2, 'stand', '#3d5b78', 12, scale=1.0),
                figure(1.8, 0.2, 'stand', '#6a5c46', 13, scale=0.96)]
    if recipe == 'ford_watch':
        return [G, W, L, belt(0.4, 18), plates(0.36, 17),
                figure(0, -1.2, 'stand', '#2f3337', 12, scale=1.08),
                card(1.9, -2.0, 1.4, 1.0, 0.7, '#b08a72', 20)]
    if recipe == 'scissors':
        return [G, W, L, figure(0, 0.2, 'stand', '#3d5b78', 12),
                card(-0.8, -1.8, 1.5, 0.1, 1.4, '#a4aeb6', 16),
                card(-0.3, -1.8, 1.5, 1.3, 0.1, '#a4aeb6', 17)] + [
            card(x, 0.95 + (i % 2) * 0.4, 1.0, 0.32, 0.25, '#b08a72', 20 + i, 'parts', 3820 + i)
            for i, x in enumerate([-1.9, -1.2, -0.5, 0.3, 1.0, 1.7])]
    if recipe == 'price':
        return [G, W, L, card(-1.2, -2.0, 1.5, 1.8, 1.5, '#9a4b3a', 18),
                card(1.2, -2.0, 1.5, 1.8, 1.15, '#6f8a62', 19),
                chassis(0, -5.0, 30, 3755)]
    if recipe == 'cars_1500':
        return [G, W, L, frame(-11, 1.55, 2.85), frame(-6, 1.55, 2.85),
                chassis(-0.3, -10.5, 36, 3761), chassis(0.1, -7.0, 32, 3762),
                chassis(-0.2, -3.5, 28, 3763), chassis(0.2, 0.0, 24, 3764),
                figure(-1.7, -5.0, 'stand', '#6a5c46', 20, scale=0.86),
                card(1.8, -6.0, 2.1, 1.2, 0.8, '#e6cf9a', 22)]
    if recipe == 'rich_vs_ford':
        return [G, W, L, chassis(-1.3, -3.2, 26, 3771), chassis(1.3, -3.2, 26, 3772),
                card(-1.3, -3.2, 1.5, 1.3, 0.7, '#8a6538', 22),
                card(1.3, -3.2, 1.5, 1.3, 0.7, '#6f8a62', 23),
                figure(-1.9, 0.3, 'stand', '#8a6538', 13, scale=0.95),
                figure(1.9, 0.3, 'stand', '#3d5b78', 12, scale=1.0)]
    if recipe == 'car_1927':
        return [G, W, L, frame(-6.5, 1.55, 2.85), chassis(0, -3.0, 28, 3781),
                figure(-1.6, -0.6, 'stand', '#6a5c46', 14, scale=0.96),
                figure(1.6, -5.0, 'stand', '#8a7c60', 18, scale=0.9),
                card(1.8, -3.0, 2.2, 0.9, 1.1, '#9a4b3a', 20)]
    if recipe == 'line_continue':
        return [G, W, L, belt(0.4, 18), plates(0.36, 17),
                figure(-1.1, -0.8, 'screw', '#3d5b78', 12, scale=1.05),
                figure(1.4, -4.5, 'stand', '#6a5c46', 18, scale=0.92),
                driver(-0.8, 0.2, 0.86)]
    if recipe == 'electronics':
        return [G, W, L, belt(0.4, 18)] + [
            card(x, 0.36, 1.0, 0.34, 0.22, '#2f3337', 20 + i, 'parts', 3830 + i)
            for i, x in enumerate([-2.4, -1.4, -0.4, 0.6, 1.6, 2.6])] + [
            figure(-1.2, -0.8, 'screw', '#4a5b6b', 12, scale=1.04),
            driver(-0.9, 0.1, 0.86)]
    if recipe == 'cleanroom':
        return [gnd('clean'), wall('#8d9698', False, -9), lamp(0, -3, 3.5, 5.2),
                belt(0.2, 16), plates(0.16, 13),
                figure(0, -1.2, 'stand', '#e2e5e0', 12, scale=1.05)]
    if recipe == 'parcels':
        return [G, W, L, belt(0.4, 18)] + [
            card(x, 0.36, 1.0, 0.55, 0.45, '#b9a889', 22 + i, 'parts', 3840 + i)
            for i, x in enumerate([-2.6, -0.9, 0.9, 2.6, 4.0, -4.0])] + [
            figure(-1.5, -0.8, 'stand', '#3d5b78', 12, scale=1.0),
            figure(1.6, -4.0, 'stand', '#6a5c46', 16, scale=0.9)]
    if recipe == 'gear':
        return [G, W, L, figure(0, -0.8, 'stand', '#2f3337', 12, scale=1.08),
                card(0.9, -1.8, 1.45, 1.2, 1.2, '#a4aeb6', 16),
                chassis(-0.2, -5.0, 30, 3791), plates(0.36, 9)]
    if recipe == 'pieces_100':
        return [G, W, L, belt(0.6, 18)] + [
            card(x, 0.56 + (i % 3) * 0.4, 1.05 + (i % 4) * 0.22, 0.34, 0.26,
                 ['#b08a72', '#8fa6b8', '#e6cf9a'][i % 3], 20 + i, 'parts', 3850 + i)
            for i, x in enumerate([-2.4, -1.6, -0.8, 0, 0.8, 1.6, 2.4, -2.0, 0, 2.0])] + [
            figure(-1.5, -0.5, 'stand', '#3d5b78', 12, scale=1.0),
            figure(1.5, -0.5, 'stand', '#6a5c46', 13, scale=0.98)]
    if recipe == 'back_worker':
        return [G, W, L, belt(0.4, 18), plates(0.36, 17),
                figure(0, -0.8, 'stand', '#6a5c46', 12, scale=1.04),
                card(0, -2.2, 2.4, 0.7, 0.7, '#e6cf9a', 10)]
    if recipe == 'split':
        return [G, W, L, figure(-1.25, -0.8, 'stand', '#4a5b6b', 12, scale=1.02),
                figure(1.25, -0.8, 'screw', '#6a5c46', 12, scale=1.02),
                card(-1.25, -0.8, 1.35, 0.8, 0.9, '#e6cf9a', 10),
                card(1.25, -0.8, 1.35, 0.8, 0.9, '#a4aeb6', 11)]
    if recipe == 'fade':
        return [G, W, L, figure(-1.0, -1.2, 'stand', '#4a5b6b', 12, scale=0.96),
                figure(1.0, -1.2, 'stand', '#6a5c46', 13, scale=0.96),
                belt(1.0, 14), plates(0.96, 9)]
    return [G, W, L]


SPECIAL = {
    'worker_belt': 'scenes/s01.scene.json',
    'rope_line': 'scenes/s02.scene.json',
    'slaughter': 'scenes/s03.scene.json',
}


def motion_for(recipe, objects):
    groups = {o.get('group') for o in objects if o.get('group')}
    drives = []
    if 'parts' in groups:
        drives.append({'do': 'conveyor', 'target': 'parts', 'gap': 0.95, 'span': 16})
    if 'meat' in groups:
        drives.append({'do': 'conveyor', 'target': 'meat', 'axis': 'z',
                       'gap': 4.5, 'lo': -15, 'hi': 2.5, 'slope': 0.05})
    if 'driver' in groups:
        drives.append({'do': 'screw', 'target': 'driver', 'angle': 0.42, 'press': 0.05})
    if not drives:
        return None
    return {'beat': 0.9 if 'parts' in groups else 2.4,
            'move': 0.45, 'drives': drives}


def camera_for(stage_spec):
    base = stage_spec['view']['portrait']
    return {
        'from': {'dist': base['dist'], 'pitch': base['pitch'], 'target': list(base['target'])},
        'to': {'dist': round(base['dist'] * 0.94, 3), 'pitch': round(base['pitch'] + 1.2, 3),
               'target': [round(base['target'][0] + 0.08, 3), base['target'][1], base['target'][2]]},
        'ease': 'smooth',
    }


def make_scene(row, dur):
    recipe = row['recipe']
    title = f"{row['n']:02d} · {row['screen']}"
    if recipe in SPECIAL:
        scene = json.loads((ROOT / SPECIAL[recipe]).read_text(encoding='utf-8'))
        scene['title'] = title
        scene['duration'] = math.ceil(dur)
        scene['camera'] = camera_for(scene['stage'])
        return scene
    kind = ('modern' if recipe in ('ticket', 'worker_belt', 'search_parts', 'line_continue',
                                   'electronics', 'parcels', 'pieces_100', 'back_worker', 'split', 'fade')
            else 'clean' if recipe == 'cleanroom'
            else 'end' if recipe == 'fade' else 'ford')
    st = stage(kind)
    objs = objects_for(recipe)
    scene = {
        'title': title,
        'stage': st,
        'objects': objs,
        'duration': math.ceil(dur),
        'camera': camera_for(st),
    }
    m = motion_for(recipe, objs)
    if m:
        scene['motion'] = m
    return scene


def dur_of(p):
    out = subprocess.run([FF, '-i', p], capture_output=True, text=True, errors='ignore').stderr
    for line in out.splitlines():
        if 'Duration:' in line:
            t = line.split('Duration:')[1].split(',')[0].strip()
            h, m, s = t.split(':')
            return round(int(h) * 3600 + int(m) * 60 + float(s), 3)
    return 0.0


def ts(t):
    h, m, s = int(t // 3600), int(t % 3600 // 60), t % 60
    return f'{h:02d}:{m:02d}:{s:06.3f}'.replace('.', ',')


async def main():
    (ROOT / 'voice' / 'sb').mkdir(parents=True, exist_ok=True)
    (ROOT / 'scenes' / 'sb').mkdir(parents=True, exist_ok=True)
    timeline = {}
    for row in SB:
        n = f"{row['n']:02d}"
        dur = row['dur']
        wav = ROOT / 'voice' / 'sb' / f'{n}.wav'
        if row['text']:
            if not wav.exists():
                mp3 = ROOT / 'voice' / 'sb' / f'{n}.mp3'
                await edge_tts.Communicate(row['text'], VOICE, rate=RATE, pitch=PITCH, proxy=PROXY).save(str(mp3))
                subprocess.run([FF, '-y', '-i', str(mp3), '-ar', '22050', '-ac', '1', str(wav)],
                               capture_output=True, check=True)
            real = dur_of(str(wav))
            sr = 22050
            lead = 0.25
            buf = bytearray(int(sr * max(dur, real + lead + 0.3)) * 2)
            with wave.open(str(wav)) as w:
                data = w.readframes(w.getnframes())
            off = int(sr * lead) * 2
            buf[off:off + len(data)] = data
            outw = ROOT / 'voice' / 'sb' / f'{n}_narr.wav'
            with wave.open(str(outw), 'wb') as w:
                w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr); w.writeframes(bytes(buf))
            shot_dur = max(dur, round(real + lead + 0.3, 1))
            srt = f'1\n{ts(lead)} --> {ts(lead + real - 0.06)}\n{row["text"]}\n'
            (ROOT / 'voice' / 'sb' / f'{n}.srt').write_text(srt, encoding='utf-8')
        else:
            shot_dur = dur
            outw = None
            real = 0
            (ROOT / 'voice' / 'sb' / f'{n}.srt').write_text('', encoding='utf-8')
        scene = make_scene(row, shot_dur)
        (ROOT / 'scenes' / 'sb' / f'sb{n}.scene.json').write_text(
            json.dumps(scene, ensure_ascii=False, indent=1), encoding='utf-8')
        timeline[n] = {'duration': shot_dur, 'target': row['dur'], 'voice': real,
                       'narr': f'voice/sb/{n}_narr.wav' if outw else None,
                       'text': row['text'], 'overlay': row['overlay'], 'recipe': row['recipe']}
        print(n, f'target={row["dur"]} voice={real} final={shot_dur}', row['recipe'], flush=True)
    (ROOT / 'voice' / 'sb' / 'timeline.json').write_text(
        json.dumps(timeline, ensure_ascii=False, indent=1), encoding='utf-8')
    print('TOTAL', round(sum(v['duration'] for v in timeline.values()), 1), 's')


asyncio.run(main())
