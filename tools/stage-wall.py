"""磁台の二次元版（写実）の壁を作る。磁砲の背景（steel/bg_day*.webp）から、磁石・ケーブル・ランプ・操作盤を消す。
使い方: python3 tools/stage-wall.py（Pillow と numpy が必要）→ steel/wall_{iron,rust,paint,furnace}.webp
明るさ（大きなむら）と模様（細かいむら）に分け、消す所には、同じ絵のほかの場所の模様を写す"""
import os
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
D = os.path.join(os.path.dirname(__file__), '..', 'steel')
W, H = 1920, 1080
# 写す所: (左, 上, 右, 下, 写し元までの x, y)
FILL = [(735, 215, 945, 343, -390, 0), (945, 195, 976, 343, 0, -195), (976, 0, 1390, 343, -630, 0), (1390, 0, 1600, 343, -1030, 0),
        (735, 343, 1125, 354, -390, 0), (1125, 343, 1420, 354, -780, 0), (735, 354, 1150, 720, 450, 0), (1150, 354, 1200, 610, 0, 290),
        (40, 90, 230, 290, 310, 0), (1690, 90, 1900, 290, -1330, 0)]
def blur(a, r):  # 箱ぼかしを3回
    for _ in range(3):
        for ax in (0, 1):
            p = np.concatenate([np.repeat(a.take([0], ax), r + 1, ax), a, np.repeat(a.take([-1], ax), r, ax)], ax).cumsum(ax)
            n = a.shape[ax]
            a = (p.take(range(2 * r + 1, 2 * r + 1 + n), ax) - p.take(range(n), ax)) / (2 * r + 1)
    return a
mask = Image.new('L', (W, H))
d = ImageDraw.Draw(mask)
d.ellipse((722, 236, 1198, 712), fill=255)
d.line([(1090, 350), (1200, 270), (1400, 240), (1510, 130), (1590, -20)], fill=255, width=120, joint='curve')
for x, y in ((133, 188), (1788, 188)):
    d.rounded_rectangle((x - 88, y - 88, x + 96, y + 92), 40, fill=255)
hard = np.asarray(mask, float)[..., None] / 255
soft = np.asarray(mask.filter(ImageFilter.GaussianBlur(7)), float)[..., None] / 255
for src, name in (('', 'iron'), ('_rust', 'rust'), ('_paint', 'paint'), ('_furnace', 'furnace')):
    im = Image.open(f'{D}/bg_day{src}.webp').convert('RGB')
    bare = Image.open(f'{D}/bare_day{src}.webp').convert('RGBA')
    im.paste(bare, (440, 880), bare)
    a = np.asarray(im, float) + 1
    keep = 1 - hard
    light = blur(a * keep, 60) / np.maximum(blur(keep, 60), 1e-3)
    wide = blur(a * keep, 170) / np.maximum(blur(keep, 170), 1e-3)
    k = np.clip(blur(keep, 60) * 1.6 - .3, 0, 1)
    light = light * k + wide * (1 - k)
    tone = a / light
    new = tone.copy()
    for l, t, r, b, dx, dy in FILL:
        new[t:b, l:r] = tone[t + dy:b + dy, l + dx:r + dx]
    out = a * (1 - soft) + light * new * soft - 1
    Image.fromarray(np.clip(out, 0, 255).astype('uint8')).save(f'{D}/wall_{name}.webp', quality=82, method=6)
