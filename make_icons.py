import json, os
from PIL import Image, ImageDraw

S = 1024
C1 = (255, 138, 61)   # 橙
C2 = (255, 77, 109)   # 玫红
CREAM = (255, 247, 232)

# 对角渐变
img = Image.new('RGB', (S, S), C1)
px = img.load()
for y in range(S):
    for x in range(S):
        t = (x + y) / (2.0 * (S - 1))
        t = t ** 0.92
        px[x, y] = (
            int(C1[0] + (C2[0] - C1[0]) * t),
            int(C1[1] + (C2[1] - C1[1]) * t),
            int(C1[2] + (C2[2] - C1[2]) * t),
        )

# 圆角遮罩
mask = Image.new('L', (S, S), 0)
ImageDraw.Draw(mask).rounded_rectangle([0, 0, S - 1, S - 1], radius=int(S * 0.225), fill=255)
img.putalpha(mask)

d = ImageDraw.Draw(img)

# 手柄左：十字方向键
cx, cy = S * 0.395, S * 0.5
arm, thick = S * 0.105, S * 0.088
r = int(thick * 0.32)
d.rounded_rectangle([cx - thick / 2, cy - arm, cx + thick / 2, cy + arm], radius=r, fill=CREAM)
d.rounded_rectangle([cx - arm, cy - thick / 2, cx + arm, cy + thick / 2], radius=r, fill=CREAM)

# 手柄右：两个按键
br = S * 0.058
d.ellipse([S * 0.655 - br, S * 0.400 - br, S * 0.655 + br, S * 0.400 + br], fill=CREAM)
d.ellipse([S * 0.700 - br, S * 0.605 - br, S * 0.700 + br, S * 0.605 + br], fill=CREAM)

os.makedirs('icons', exist_ok=True)
for size in (512, 192, 180):
    out = img.resize((size, size), Image.LANCZOS)
    # 180 用于 apple-touch-icon，去掉透明度铺深底
    if size == 180:
        bg = Image.new('RGB', (size, size), (8, 10, 16))
        bg.paste(out, (0, 0), out)
        bg.save(f'icons/icon-{size}.png')
    else:
        out.save(f'icons/icon-{size}.png')
print('icons:', sorted(os.listdir('icons')))
