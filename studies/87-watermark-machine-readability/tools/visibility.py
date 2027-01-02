"""How strongly each trial watermark shows to the eye, measured on the lossless PNG.

For each theme and opacity: the two commonest lane colours of the clean picture, the ink (S-223),
the colour a fully covered glyph pixel takes, and the lightness step dL* (CIELAB) and CIEDE2000 between them.
Also the measured step in 8-bit levels: the largest per-pixel change against the clean picture.

Usage: python -I visibility.py <work-dir>   (the dir make-variants.mjs wrote)
"""

import glob
import json
import os
import sys

import cv2
import numpy as np

INK = {"light": (0x5B, 0x60, 0x68), "dark": (0x9A, 0xA1, 0xAB)}
AREA = (188, 73, 1714, 989)


def lab(rgb):
    pixel = np.array([[rgb]], np.float32) / 255.0
    return cv2.cvtColor(pixel, cv2.COLOR_RGB2Lab)[0, 0]


def de2000(lab1, lab2):
    L1, a1, b1 = lab1
    L2, a2, b2 = lab2
    C1, C2 = np.hypot(a1, b1), np.hypot(a2, b2)
    Cm = (C1 + C2) / 2
    G = 0.5 * (1 - np.sqrt(Cm**7 / (Cm**7 + 25**7)))
    a1p, a2p = (1 + G) * a1, (1 + G) * a2
    C1p, C2p = np.hypot(a1p, b1), np.hypot(a2p, b2)
    h1p, h2p = np.degrees(np.arctan2(b1, a1p)) % 360, np.degrees(np.arctan2(b2, a2p)) % 360
    dLp, dCp = L2 - L1, C2p - C1p
    dhp = h2p - h1p
    if C1p * C2p == 0:
        dhp = 0
    elif dhp > 180:
        dhp -= 360
    elif dhp < -180:
        dhp += 360
    dHp = 2 * np.sqrt(C1p * C2p) * np.sin(np.radians(dhp) / 2)
    Lm, Cmp = (L1 + L2) / 2, (C1p + C2p) / 2
    hm = (h1p + h2p) / 2 if abs(h1p - h2p) <= 180 else (h1p + h2p + 360) / 2
    if C1p * C2p == 0:
        hm = h1p + h2p
    T = 1 - 0.17 * np.cos(np.radians(hm - 30)) + 0.24 * np.cos(np.radians(2 * hm)) + 0.32 * np.cos(np.radians(3 * hm + 6)) - 0.20 * np.cos(np.radians(4 * hm - 63))
    SL = 1 + 0.015 * (Lm - 50) ** 2 / np.sqrt(20 + (Lm - 50) ** 2)
    SC, SH = 1 + 0.045 * Cmp, 1 + 0.015 * Cmp * T
    RT = -2 * np.sqrt(Cmp**7 / (Cmp**7 + 25**7)) * np.sin(np.radians(60 * np.exp(-(((hm - 275) / 25) ** 2))))
    return float(np.sqrt((dLp / SL) ** 2 + (dCp / SC) ** 2 + (dHp / SH) ** 2 + RT * (dCp / SC) * (dHp / SH)))


def lane_colours(png):
    image = cv2.cvtColor(cv2.imread(png), cv2.COLOR_BGR2RGB)
    x, y, w, h = AREA
    pixels = image[y : y + h, x : x + w].reshape(-1, 3)
    colours, counts = np.unique(pixels, axis=0, return_counts=True)
    return [tuple(int(v) for v in colours[i]) for i in np.argsort(-counts)[:2]]


def main(work):
    rows = []
    for theme in ("light", "dark"):
        clean_png = os.path.join(work, "png", f"{theme}-s0.01125-o0.png")
        clean = cv2.imread(clean_png).astype(np.int16)
        lanes = lane_colours(clean_png)
        for png in sorted(glob.glob(os.path.join(work, "png", f"{theme}-s0.01125-o*.png"))):
            opacity = float(png.rsplit("-o", 1)[1][:-4])
            if opacity == 0:
                continue
            shown = cv2.imread(png).astype(np.int16)
            x, y, w, h = AREA
            step = np.abs(shown - clean)[y : y + h, x : x + w].max(axis=2)
            for lane in lanes:
                covered = tuple(lane[i] * (1 - opacity) + INK[theme][i] * opacity for i in range(3))
                l1, l2 = lab(lane), lab(covered)
                rows.append({
                    "theme": theme, "opacity": opacity, "lane": "#%02x%02x%02x" % lane,
                    "dL": round(float(abs(l1[0] - l2[0])), 2), "dE2000": round(de2000(l1, l2), 2),
                    "max_level_step": int(step.max()),
                    "changed_pixels": int((step > 0).sum()),
                })
    for row in rows:
        print(json.dumps(row))


if __name__ == "__main__":
    main(sys.argv[1])
