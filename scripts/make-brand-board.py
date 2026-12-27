#!/usr/bin/env python3
"""برند بورد سیستم طراحی v3 رادار جهان — خروجی PNG برای Canva/Figma"""
from PIL import Image, ImageDraw, ImageFont
import arabic_reshaper
from bidi.algorithm import get_display

W, H = 1600, 1000
BG = (4, 6, 11)
PANEL = (10, 15, 25)
PANEL2 = (15, 22, 38)
LINE = (27, 37, 55)
INK = (238, 242, 249)
INK2 = (154, 166, 189)
INK3 = (101, 114, 141)
BRAND = (52, 211, 153)
TEAL = (45, 212, 191)
LIVE = (56, 189, 248)
GOLD = (251, 191, 36)

def fa(text: str) -> str:
    """شکل‌دهی فارسی برای PIL (RTL + اتصال حروف)"""
    return get_display(arabic_reshaper.reshape(text))

F_BOLD = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
F_REG = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"
def font(sz, bold=True):
    return ImageFont.truetype(F_BOLD if bold else F_REG, sz)

img = Image.new("RGB", (W, H), BG)
d = ImageDraw.Draw(img)

# — خط شفق بالای بورد —
for x in range(W):
    t = x / W
    if t < 0.25: c = (0, 0, 0)
    elif t < 0.45: c = BRAND
    elif t < 0.7: c = LIVE
    else: c = (0, 0, 0)
    d.line([(x, 0), (x, 3)], fill=c)

# — پس‌زمینهٔ شفق ملایم —
glow = Image.new("RGB", (W, H), BG)
gd = ImageDraw.Draw(glow)
gd.ellipse([W-620, -300, W+80, 240], fill=(9, 30, 28))
gd.ellipse([-260, H-320, 200, H+180], fill=(8, 26, 22))
img = Image.blend(img, glow, 0.55)
d = ImageDraw.Draw(img)

# — نشان رادار (سمت راست بالا) —
cx, cy, r = W - 130, 130, 74
for rr, col in [(r, (52, 211, 153)), (int(r*0.68), (52, 211, 153, 120))]:
    d.ellipse([cx-rr, cy-rr, cx+rr, cy+rr], outline=col, width=3)
d.ellipse([cx-6, cy-6, cx+6, cy+6], fill=BRAND)
# پرتو
import math
ang = math.radians(-35)
d.line([cx, cy, cx + r*math.cos(ang), cy + r*math.sin(ang)], fill=(110, 231, 183), width=4)
# پینگ‌ها
d.ellipse([cx+18, cy-52, cx+30, cy-40], fill=BRAND)
d.ellipse([cx-44, cy+22, cx-32, cy+34], fill=LIVE)

# — عنوان —
d.text((W - 250, 52), fa("رادار جهان"), font=font(64), fill=INK, anchor="ra")
d.text((W - 250, 130), fa("سیستم طراحی — نسخهٔ ۳ «شفق رادار»"), font=font(24), fill=BRAND, anchor="ra")
d.text((W - 250, 170), "Aurora Radar · Design System v3 · RTL-first · Vazirmatn", font=font(15, False), fill=INK3, anchor="ra")

# — پنل رنگ‌ها —
def panel(x, y, w, h, title_fa, title_en):
    d.rounded_rectangle([x, y, x+w, y+h], radius=16, fill=PANEL, outline=LINE, width=1)
    d.text((x+w-20, y+16), fa(title_fa), font=font(18), fill=INK, anchor="ra")
    d.text((x+w-20, y+44), title_en, font=font(11, False), fill=INK3, anchor="ra")

panel(40, 220, W-80, 330, "پالت رنگ معنایی", "Semantic palette — tokens: design/tokens.json")
colors = [
    ("bg", "#04060B", BG), ("panel", "#0A0F19", PANEL), ("panel2", "#0F1626", PANEL2),
    ("line", "#1B2537", LINE), ("ink", "#EEF2F9", INK), ("ink2", "#9AA6BD", INK2),
    ("brand", "#34D399", BRAND), ("brand2", "#2DD4BF", TEAL), ("live", "#38BDF8", LIVE),
    ("gold", "#FBBF24", GOLD), ("gamer", "#E879F9", (232, 121, 249)), ("danger", "#F87171", (248, 113, 113)),
]
sw, sh, gap = 108, 88, 12
x0, y0 = W - 80 - 13*(sw+gap) + gap, 292
for i, (name, hexv, col) in enumerate(colors):
    sx = x0 + i*(sw+gap)
    d.rounded_rectangle([sx, y0, sx+sw, y0+52], radius=10, fill=col, outline=LINE, width=1)
    d.text((sx+sw-8, y0+58), name, font=font(12), fill=INK2, anchor="ra")
    d.text((sx+sw-8, y0+74), hexv, font=font(10, False), fill=INK3, anchor="ra")

# — پنل اجزا —
panel(40, 580, 700, 390, "اجزای واحد", "Core components")
bx, by = 70, 660
# دکمهٔ اصلی + فرعی
d.rounded_rectangle([bx+430, by, bx+620, by+44], radius=12, fill=BRAND)
d.text((bx+525, by+22), fa("دکمهٔ اصلی"), font=font(14), fill=(5, 46, 34), anchor="mm")
d.rounded_rectangle([bx+430, by+58, bx+620, by+102], radius=12, fill=(16, 22, 36), outline=LINE, width=1)
d.text((bx+525, by+80), fa("دکمهٔ فرعی"), font=font(14), fill=INK2, anchor="mm")
# چیپ‌ها
d.rounded_rectangle([bx+430, by+118, bx+620, by+150], radius=999, fill=(16, 22, 36), outline=LINE, width=1)
d.text((bx+525, by+134), fa("چیپ فیلتر"), font=font(12), fill=INK2, anchor="mm")
d.rounded_rectangle([bx+430, by+162, bx+620, by+194], radius=999, fill=(16, 60, 46), outline=(52, 211, 153, 110), width=1)
d.text((bx+525, by+178), fa("چیپ فعال"), font=font(12), fill=(110, 231, 183), anchor="mm")
# کاشی آیکون + کارت
d.rounded_rectangle([bx+430, by+210, bx+478, by+258], radius=12, fill=(16, 22, 36), outline=LINE, width=1)
d.ellipse([bx+446, by+226, bx+462, by+242], fill=BRAND)
d.rounded_rectangle([bx+430, by+272, bx+620, by+330], radius=16, fill=(13, 18, 30), outline=LINE, width=1)
d.text((bx+610, by+290), fa("کارت پایه — خط مویی"), font=font(13), fill=INK, anchor="ra")
d.text((bx+610, by+312), "panel · line · shadow e1", font=font(10, False), fill=INK3, anchor="ra")
# تایپوگرافی
d.text((bx+408, by+6), fa("عنوان نمایشی"), font=font(26), fill=INK, anchor="ra")
d.text((bx+408, by+50), fa("عنوان بخش"), font=font(18), fill=INK, anchor="ra")
d.text((bx+408, by+90), fa("متن بدنه — وزیرمتن، ارقام ۱۲۳۴۵۶۷۸۹۰"), font=font(14, False), fill=INK2, anchor="ra")
d.text((bx+408, by+122), fa("زیرنویس کوچک · ۱۲px"), font=font(11, False), fill=INK3, anchor="ra")
d.text((bx+408, by+154), "Aa 1234567890 — tabular nums", font=font(12, False), fill=INK3, anchor="ra")
# شعاع‌ها
for i, (rr, lbl) in enumerate([(8, "8"), (12, "12"), (16, "16"), (24, "24")]):
    rx = bx + 40 + i*64
    d.rounded_rectangle([rx, by+210, rx+48, by+258], radius=rr, fill=(16, 22, 36), outline=BRAND, width=2)
    d.text((rx+24, by+272), lbl+"px", font=font(11, False), fill=INK3, anchor="mm")
d.text((bx+40, by+196), fa("شعاع‌ها"), font=font(13), fill=INK2, anchor="ra")

# — پنل حرکت و شبکه —
panel(770, 580, W-810, 390, "حرکت و شبکهٔ فاصله", "Motion & 8pt spacing grid")
mx, my = 800, 660
rows = [
    ("۱۴۰ms", "hover چیپ/دکمه", "micro"),
    ("۲۲۰ms", "کارت و شیت", "standard"),
    ("۳۲۰ms", "ورود بخش‌ها", "emphasis"),
    ("Swift-Out", "cubic-bezier(0.22,1,0.36,1)", "easing"),
]
for i, (a, b, c) in enumerate(rows):
    yy = my + i*44
    d.text((mx+430, yy), fa(a), font=font(15), fill=BRAND, anchor="ra")
    d.text((mx+420, yy+2), fa(b), font=font(13, False), fill=INK2, anchor="ra")
    d.text((mx, yy+3), c, font=font(11, False), fill=INK3, anchor="la")
d.text((mx+430, my+196), fa("شبکهٔ ۸pt — گام‌ها: 4 · 8 · 12 · 16 · 20 · 24 · 32 · 40"), font=font(14), fill=INK2, anchor="ra")
# نوار گام‌ها
for i, g in enumerate([4, 8, 12, 16, 20, 24, 32, 40]):
    bx2 = mx + 20 + i*46
    d.rounded_rectangle([bx2, my+230, bx2+g*1.6, my+280], radius=4, fill=(16, 22, 36), outline=LINE, width=1)
    d.text((bx2, my+292), str(g), font=font(10, False), fill=INK3, anchor="mm")

# — امضا —
d.text((W-80, H-56), fa("رادار جهان · اخبار زندهٔ جهان + تقویم همهٔ تمدن‌ها"), font=font(16), fill=INK2, anchor="ra")
d.text((40, H-56), "v3 · 2026-12 · aurora/radar identity", font=font(12, False), fill=INK3, anchor="la")

out = "/home/z/my-project/download/radar-jahan-design-v3/radar-jahan-brand-board.png"
img.save(out)
print("saved", out, img.size)
