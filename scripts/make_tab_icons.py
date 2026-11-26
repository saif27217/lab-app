#!/usr/bin/env python3
"""Generate crisp, supersampled PNG tab-bar icons (transparent bg) for the lab app.
Draws at 4x then downscales to a clean antialiased 256px output."""
from PIL import Image, ImageDraw
import math
import os

S = 4                     # supersampling factor
W = H = 256 * S
BG = (0, 0, 0, 0)         # transparent
INK = (103, 232, 249, 255)  # cyan accent #67E8F9
GOLD = (251, 191, 36, 255)   # gold accent #FBBF24
STROKE = int(30 * S / 4)     # ~7.5% of canvas

out_dir = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "assets", "icons"))
os.makedirs(out_dir, exist_ok=True)


def new():
    img = Image.new("RGBA", (W, H), BG)
    return img, ImageDraw.Draw(img)


def save(img, name):
    img = img.resize((256, 256), Image.LANCZOS)
    path = os.path.join(out_dir, name)
    img.save(path, "PNG")
    print("wrote", path, img.size)


def circle(d, cx, cy, r, fill=None, outline=None, width=STROKE):
    d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=fill, outline=outline, width=width)


def thick_line(d, pts, fill=INK, width=STROKE):
    d.line(pts, fill=fill, width=width, joint="curve")
    # round caps via filled circles at endpoints
    r = width // 2
    for p in (pts[0], pts[-1]):
        d.ellipse([p[0] - r, p[1] - r, p[0] + r, p[1] + r], fill=fill)


def rounded_rect(d, box, radius, fill=None, outline=None, width=STROKE):
    d.rounded_rectangle(box, radius=radius, fill=fill, outline=outline, width=width)


def house():
    img, d = new()
    # roof (filled triangle) with rounded joins: draw thick line apex->eaves
    cx = W / 2
    roof_apex = (cx, int(58 * S))
    left_eave = (int(38 * S), int(128 * S))
    right_eave = (int(218 * S), int(128 * S))
    thick_line(d, [left_eave, roof_apex, right_eave], width=int(44 * S))
    # body: two vertical walls + baseline (outline, not filled -> strokes with rounded corners)
    body_top = int(128 * S)
    left_x, right_x, bot = int(78 * S), int(178 * S), int(208 * S)
    thick_line(d, [(left_x, body_top + 4), (left_x, bot)], width=int(30 * S))
    thick_line(d, [(right_x, body_top + 4), (right_x, bot)], width=int(30 * S))
    thick_line(d, [(left_x - 6, bot), (right_x + 6, bot)], width=int(30 * S))
    # door: rounded-top rectangle in gold (accent, readable at small size)
    d.rounded_rectangle([int(118 * S), int(150 * S), int(138 * S), bot],
                        radius=int(14 * S), fill=GOLD)
    return img


def flask():
    img, d = new()
    cx = W / 2
    # neck (two vertical strokes) + top rim
    thick_line(d, [(cx - 26 * S // 4 * 2, int(40 * S)), (cx - 26 * S // 4 * 2, int(108 * S))], width=int(24 * S))
    thick_line(d, [(cx + 26 * S // 4 * 2, int(40 * S)), (cx + 26 * S // 4 * 2, int(108 * S))], width=int(24 * S))
    thick_line(d, [(cx - 40 * S // 2, int(42 * S)), (cx + 40 * S // 2, int(42 * S))], width=int(22 * S))
    # body: trapezoid outline (neck -> wide base, rounded bottom corners approximated by two angled strokes + baseline)
    left_neck = (cx - int(26 * S / 2 + 12), int(108 * S))
    right_neck = (cx + int(26 * S / 2 + 12), int(108 * S))
    left_base = (int(48 * S), int(188 * S))
    right_base = (int(208 * S), int(188 * S))
    thick_line(d, [left_neck, left_base], width=int(28 * S))
    thick_line(d, [right_neck, right_base], width=int(28 * S))
    thick_line(d, [left_base, right_base], width=int(28 * S))
    # liquid: gold fill inside lower body (trapezoid region), clipped to flask interior
    liquid_top = int(148 * S)
    d.polygon([(int(58 * S), int(188 * S) - 4), (int(198 * S), int(188 * S) - 4),
               (int(176 * S), liquid_top), (int(80 * S), liquid_top)], fill=GOLD)
    # bubbles: two small cyan circles in the liquid
    for (bx, by, br) in [(int(100 * S), int(172 * S), 9), (int(148 * S), int(162 * S), 7)]:
        d.ellipse([bx - br * S, by - br * S, bx + br * S, by + br * S], fill=INK)
    return img


def stats():
    img, d = new()
    # baseline (thick)
    thick_line(d, [(int(42 * S), int(204 * S)), (int(214 * S), int(204 * S))], width=int(26 * S))
    # three bars ascending (rounded tops), heights 60 / 96 / 132
    bar_w = int(34 * S)
    gap = int(22 * S)
    heights = [int(64 * S), int(102 * S), int(142 * S)]
    x = int(52 * S)
    base_y = int(204 * S) - 4
    for h in heights:
        y0 = base_y - h
        d.rounded_rectangle([x, y0, x + bar_w, base_y], radius=int(12 * S), fill=INK)
        x += bar_w + gap
    # trend arrow over bars (gold), simple polyline with arrowhead
    p1 = (int(66 * S), int(128 * S))
    p2 = (int(116 * S), int(86 * S))
    p3 = (int(168 * S), int(60 * S))
    thick_line(d, [p1, p2, p3], fill=GOLD, width=int(16 * S))
    # arrowhead at the end (small gold triangle)
    d.polygon([p3, (int(168 * S) - int(26 * S), int(58 * S) + 4), (int(160 * S) - 6, int(60 * S) + 22)], fill=GOLD)
    return img


def chat():
    img, d = new()
    cx = W / 2
    # rounded speech bubble (filled cyan) with a small tail pointing down-left
    d.rounded_rectangle([int(34 * S), int(56 * S), int(222 * S), int(176 * S)],
                        radius=int(38 * S), fill=INK)
    d.polygon([(int(86 * S), int(170 * S)), (int(116 * S), int(208 * S)), (int(136 * S), int(168 * S))], fill=INK)
    # three dark dots (typing / chat glyph) in the bubble
    for i, dx in enumerate([-38, 0, 38]):
        d.ellipse([cx + int(dx * S) - 9 * S, int(108 * S) - 9 * S, cx + int(dx * S) + 9 * S, int(108 * S) + 9 * S], fill=(7, 13, 26, 255))
    return img

save(house(), "tab_home.png")
save(flask(), "tab_tests.png")
save(stats(), "tab_stats.png")
save(chat(), "fab_chat.png")
print("done ->", out_dir)
