#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""兴趣卡自有素材库校验：把平台口径转成可执行检查。
用法：python3 tools/check_assets.py [库根目录]  默认当前目录的上一级（含 assets/REGISTRY.json）
"""
import json, os, sys
from pathlib import Path

ROOT = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(__file__).resolve().parent.parent
REG = ROOT / 'assets' / 'REGISTRY.json'
errors, warns, notes = [], [], []

def e(m): errors.append(m)
def w(m): warns.append(m)

if not REG.exists():
    print('FAIL 找不到', REG); sys.exit(1)
d = json.loads(REG.read_text(encoding='utf-8'))
r = d.get('rules', {})
assets = d.get('assets', [])
fmt_img = set(x.split('(')[0] for x in r.get('image_format', ['png','webp']))
max_edge = r.get('max_edge_px', 2048)
max_mib = r.get('max_file_mib', 10)
max_tex = r.get('max_textures', 100)
max_audio = r.get('max_audio', 15)
required = set(r.get('required_fields', []))

ids, files = set(), set()
ims, auds = 0, 0
for a in assets:
    aid = a.get('id','?')
    miss = required - set(a)
    if miss: e(f'{aid}: 缺字段 {sorted(miss)}')
    if aid in ids: e(f'{aid}: id 重复')
    ids.add(aid)
    f = a.get('file','')
    if f in files: e(f'{aid}: 输出文件重复 {f}')
    files.add(f)
    p = ROOT / f
    if not p.exists():
        e(f'{aid}: 文件不存在 {f}'); continue
    real = p.stat().st_size
    if real != a.get('bytes'): e(f'{aid}: bytes 与实文件不符（清单 {a.get("bytes")} / 实际 {real}）')
    if real > max_mib*1024*1024: e(f'{aid}: 超过 {max_mib} MiB')
    suf = p.suffix.lower().lstrip('.')
    if suf in fmt_img or suf == 'png':
        ims += 1
        try:
            from PIL import Image
            im = Image.open(p)
            w0,h0 = im.size
            if max(w0,h0) > max_edge: e(f'{aid}: 边长 {max(w0,h0)} > {max_edge}')
            if list(a.get('size',[])) != [w0,h0]: e(f'{aid}: size 与实图不符 {[w0,h0]}')
            has = im.mode in ('RGBA','LA') or (im.mode=='P' and 'transparency' in im.info)
            if has != bool(a.get('alpha')): e(f'{aid}: alpha 字段与实图不符（实图 {has}）')
            if has: notes.append(f'{aid}: 带 Alpha，接入平台后须按最终地址复核透明边缘')
        except Exception as ex:
            w(f'{aid}: 无法读图 {ex}')
    elif suf in ('mp3','wav','ogg','m4a','aac','flac'):
        auds += 1
        if suf != 'mp3': w(f'{aid}: 音频建议统一 MP3（当前 {suf}）')
    elif suf == 'glb':
        notes.append(f'{aid}: GLB 须核对自包含（内嵌 PNG），禁 Draco/KTX2')
    else:
        e(f'{aid}: 格式不在白名单 {suf}')
    if not a.get('source') or not a.get('license') or not a.get('used_by'):
        e(f'{aid}: 来源/许可/引用位置必填')
    if a.get('license') in ('CC BY 3.0','CC BY 4.0','CC BY-SA','OGA-BY') and not d.get('credits'):
        w(f'{aid}: 许可需署名，但 credits 为空')

if ims > max_tex: e(f'全库纹理 {ims} > {max_tex}')
if auds > max_audio: e(f'全库音频 {auds} > {max_audio}')

for t in d.get('third_party', []):
    if t.get('redistribute_as_assets') is False and t.get('url'):
        notes.append(f'第三方 {t["name"]}: 禁再分发，仅登记链接，勿推原文件')
    if '冲突' in str(t.get('license','')):
        w(f'第三方 {t["name"]}: 许可口径冲突，按最严处理')

print(f'=== 素材库校验 ===\n根目录 {ROOT}\n归档 {len(assets)} 项 / 图片 {ims} / 音频 {auds} / 排除 {len(d.get("excluded",[]))} / 第三方登记 {len(d.get("third_party",[]))}')
for n in notes[:20]: print('  NOTE', n)
for x in warns: print('  WARN', x)
for x in errors: print('  FAIL', x)
print(('FAILED: '+str(len(errors))+' 项错误') if errors else 'OK：全部检查通过')
sys.exit(1 if errors else 0)
