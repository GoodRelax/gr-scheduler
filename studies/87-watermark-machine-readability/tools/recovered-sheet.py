"""Shows what the machine recovers: for chosen trials, the folded label band (M2's median fold), one per row.

Usage: python -I recovered-sheet.py <degraded-dir> <out.png> <stem> [<stem> ...]
  stem: e.g. light-s0.0135-o0.04-p1 (theme-sSIZE-oOPACITY-PROFILE)
"""

import importlib.util
import os
import sys

import cv2
import numpy as np

here = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location("decode", os.path.join(here, "decode.py"))
decode = importlib.util.module_from_spec(spec)
spec.loader.exec_module(decode)

WIDTH = 900


def band_of(path, theme, size):
    gray = cv2.cvtColor(cv2.imread(path), cv2.COLOR_BGR2GRAY).astype(np.float32)
    text_px = size * decode.WIDTH
    signal, weight = decode.faint_layer(gray, theme, text_px)
    folded = decode.fold(signal, weight, decode.STEP * text_px)
    band = decode.text_bands(folded, text_px, 1)[0]
    page = decode.to_page(band, 1.0)
    return cv2.resize(page, (WIDTH, int(page.shape[0] * WIDTH / page.shape[1])), interpolation=cv2.INTER_AREA)


def main(src, out, stems):
    rows = []
    for stem in stems:
        theme = stem.split("-")[0]
        size = float(stem.split("-s")[1].split("-o")[0])
        band = band_of(os.path.join(src, stem + ".png"), theme, size)
        label = np.full((22, WIDTH), 136, np.uint8)
        cv2.putText(label, stem, (6, 16), cv2.FONT_HERSHEY_SIMPLEX, 0.5, 255, 1, cv2.LINE_AA)
        rows += [label, band]
    cv2.imwrite(out, np.vstack(rows))


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2], sys.argv[3:])
