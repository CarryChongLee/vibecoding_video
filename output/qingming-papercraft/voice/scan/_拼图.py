# 把 scan/ 下的 24 张截图拼成 4 张 6 联对比图
import os
from PIL import Image, ImageDraw, ImageFont

D = os.path.dirname(os.path.abspath(__file__))
W, H = 360, 640
pts = ['u0.05 卷首街市', 'u0.22 汴河行船', 'u0.43 虹桥前',
       'u0.62 虹桥／桥市', 'u0.80 城中街市', 'u0.97 城门']
keys = ['0.05', '0.22', '0.43', '0.62', '0.8', '0.97']
groups = [
    ('A', 72, 45, 1.33, 0, '近站·默认俯角·放大 1.33'),
    ('B', 88, 42, 1.15, 0, '中站·略降俯角·1.15'),
    ('C', 96, 38, 1.00, 0, '远站·低俯角·1.00（视野最广）'),
    ('D', 84, 40, 1.15, 6, '中站·低俯角·横向移目标 +6'),
]

font = small = None
for f in [r'C:/Windows/Fonts/msyh.ttc', r'C:/Windows/Fonts/simhei.ttf', r'C:/Windows/Fonts/simsun.ttc']:
    if os.path.exists(f):
        try:
            font = ImageFont.truetype(f, 30)
            small = ImageFont.truetype(f, 24)
            break
        except Exception:
            pass
if font is None:
    font = small = ImageFont.load_default()

for gid, dist, pitch, closer, txoff, note in groups:
    ims = []
    for k in keys:
        f = os.path.join(D, '%s_u%s.png' % (gid, k))
        ims.append(Image.open(f).convert('RGB').resize((W, H), Image.LANCZOS))
    sheet = Image.new('RGB', (W * 6, H + 62), (250, 246, 236))
    for i, im in enumerate(ims):
        sheet.paste(im, (i * W, 62))
    d = ImageDraw.Draw(sheet)
    d.text((10, 8), '%s   dist=%d  pitch=%d  closer=%.2f  txoff=%d   — %s'
           % (gid, dist, pitch, closer, txoff, note), fill=(60, 45, 30), font=font)
    for i, p in enumerate(pts):
        d.text((i * W + 10, 36), p, fill=(130, 60, 40), font=small)
    for i in range(1, 6):
        d.line([(i * W, 62), (i * W, H + 62)], fill=(210, 190, 160), width=2)
    out = os.path.join(D, 'sheet-%s.png' % gid)
    sheet.save(out)
    print('sheet-%s.png  %dx%d' % (gid, sheet.width, sheet.height))
