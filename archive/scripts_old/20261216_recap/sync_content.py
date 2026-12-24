# -*- coding: utf-8 -*-
"""读 content.json，把数字写回 frames/* 里带 data-k 的叶子元素。幂等，可反复跑。
注意：配音与字幕不改；百分号读法由 narration.json 的「百分之…」负责。"""
import json,os,re
root=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
cfg=json.load(open(os.path.join(root,'content.json'),encoding='utf-8'))
for fn in os.listdir(os.path.join(root,'frames')):
    if not fn.endswith('.html') or fn.startswith('cover'): continue
    p=os.path.join(root,'frames',fn); s=open(p,encoding='utf-8').read(); orig=s
    for k,v in cfg.items():
        if k.startswith('_'): continue
        pat=r'(<[^>]+\bdata-k="'+re.escape(k)+r'"[^>]*>)([^<]*)(</)'
        s=re.sub(pat,lambda m:m.group(1)+str(v)+m.group(3),s)
    if s!=orig: open(p,'w',encoding='utf-8').write(s); print('synced',fn)
