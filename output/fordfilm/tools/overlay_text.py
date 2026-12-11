# tools/overlay_text.py —— 在 papercraft 静帧上叠加画面文字（车票/1913/Highland Park/价格等）
# 用法：python tools/overlay_text.py <still.png> <shot_id> <overlay_json> <out.png>
import json
import sys
from PIL import Image, ImageDraw, ImageFont

still, shot, overlay_json, out = sys.argv[1:5]
try:
    overlays = json.loads(overlay_json)
except json.JSONDecodeError:
    # PowerShell 会吃掉原生命令参数中的双引号；直接传 timeline.json 路径更稳。
    with open(overlay_json, encoding='utf-8') as fh:
        overlays = json.load(fh)[shot]['overlay']
im = Image.open(still).convert('RGB')
d = ImageDraw.Draw(im)

FONT = 'C:/Windows/Fonts/STZHONGS.TTF'
try:
    f72 = ImageFont.truetype(FONT, 72)
    f56 = ImageFont.truetype(FONT, 56)
except OSError:
    f72 = f56 = ImageFont.load_default()

POS = {
    '01': [(540, 300)],
    '03': [(540, 270)],
    '04': [(540, 260)],
    '05': [(540, 300)],
    '10': [(540, 300)],
    '12': [(300, 430), (780, 430)],
    '13': [(540, 300)],
    '16': [(300, 420), (780, 420)],
    '17': [(540, 300)],
    '19': [(540, 300)],
}


def place(i, n):
    if shot in POS and i < len(POS[shot]):
        return POS[shot][i]
    if n == 2:
        return [(300, 420), (780, 420)][i]
    return (540, 300)


for i, text in enumerate(overlays):
    x, y = place(i, len(overlays))
    font = f72 if len(text) <= 8 else f56
    w = d.textbbox((0, 0), text, font=font)[2]
    x -= w / 2
    d.text((x + 3, y + 3), text, font=font, fill=(20, 16, 10), stroke_width=0)
    d.text((x, y), text, font=font, fill=(255, 244, 214))

if shot == '28':
    dark = Image.new('RGB', im.size, (10, 8, 6))
    im = Image.blend(im, dark, 0.35)

im.save(out)
print('OK', out)
